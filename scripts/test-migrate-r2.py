import importlib.util
import io
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('migration', Path(__file__).with_name('migrate-r2.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
class ClientError(Exception):
    def __init__(self, code): self.response = {'Error': {'Code': code}}
class FakeS3:
    def __init__(self, head=None, code='404', data=b''):
        self.head, self.code, self.puts, self.copies, self.data = head, code, [], [], data
        self.backups = {}
    def head_object(self, **kwargs):
        if self.head is None: raise ClientError(self.code)
        return self.head
    def copy_object(self, **kwargs):
        self.copies.append(kwargs)
        self.backups[kwargs['Key']] = self.data
    def put_object(self, **kwargs):
        self.puts.append(kwargs)
        self.data = kwargs['Body'].read()
    def get_object(self, **kwargs): return {'Body': io.BytesIO(self.data)}

class MigrationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / 'stories/demo').mkdir(parents=True)
        (self.root / 'stories/demo/a.mp3').write_bytes(b'example audio')
        (self.root / 'stories/demo/private.zip').write_bytes(b'not media')
        self.item = m.inventory(self.root)[0]
        self.modules = patch.dict(sys.modules, {'botocore': types.ModuleType('botocore'), 'botocore.exceptions': types.SimpleNamespace(ClientError=ClientError)})
        self.modules.start()
        self.rootpatch = patch.object(m, 'ROOT', self.root)
        self.rootpatch.start()
    def tearDown(self):
        self.rootpatch.stop(); self.modules.stop(); self.tmp.cleanup()
    def test_inventory_only_media(self):
        self.assertEqual(len(m.inventory(self.root)), 1)
        self.assertEqual(self.item['key'], 'stories/demo/a.mp3')
    def test_new_upload_verified_and_create_only(self):
        s3 = FakeS3()
        self.assertEqual(m.upload(s3, 'test', self.item), 'uploaded-and-verified')
        self.assertEqual(s3.puts[0]['IfNoneMatch'], '*')
    def test_matching_object_skipped(self):
        s3 = FakeS3({'Metadata': {'sha256': self.item['sha256']}, 'ContentLength': self.item['bytes']})
        self.assertEqual(m.upload(s3, 'test', self.item), 'unchanged')
        self.assertEqual(s3.puts, [])
    def test_mismatch_never_overwritten(self):
        s3 = FakeS3({'Metadata': {}, 'ContentLength': 1})
        with self.assertRaises(ValueError): m.upload(s3, 'test', self.item)
        self.assertEqual(s3.puts, [])
        self.assertEqual(s3.copies, [])
    def stale(self):
        return FakeS3({'Metadata': {'sha256': 'old'}, 'ContentLength': 3, 'ETag': '"old-etag"'}, data=b'old')
    def test_overwrite_backs_up_then_replaces(self):
        s3 = self.stale()
        self.assertEqual(m.upload(s3, 'test', self.item, allow_overwrite=True), 'overwritten-and-verified')
        self.assertEqual(len(s3.copies), 1)
        copy = s3.copies[0]
        self.assertEqual(copy['Bucket'], 'test')
        self.assertEqual(copy['CopySource'], {'Bucket': 'test', 'Key': self.item['key']})
        prefix, stamp, key = copy['Key'].split('/', 2)
        self.assertEqual((prefix, key), ('_backup', self.item['key']))
        self.assertRegex(stamp, r'^\d{8}T\d{6}Z-[0-9a-f]{32}$')
        self.assertEqual(copy['CopySourceIfMatch'], '"old-etag"')
        self.assertEqual(s3.backups[copy['Key']], b'old')
        put = s3.puts[0]
        self.assertNotIn('IfNoneMatch', put)
        self.assertEqual(put['IfMatch'], '"old-etag"')
        self.assertEqual(put['CacheControl'], 'public, max-age=3600')
        self.assertEqual(put['Metadata'], {'sha256': self.item['sha256']})
        self.assertEqual(m.hashlib.sha256(s3.data).hexdigest(), self.item['sha256'])
    def test_overwrite_without_etag_does_not_copy_or_write(self):
        s3 = FakeS3({'Metadata': {}, 'ContentLength': 3}, data=b'old')
        with self.assertRaisesRegex(ValueError, 'no ETag'):
            m.upload(s3, 'test', self.item, allow_overwrite=True)
        self.assertEqual((s3.puts, s3.copies), ([], []))

    def test_source_change_during_backup_prevents_overwrite(self):
        s3 = self.stale()
        def changed_source(**kwargs):
            self.assertEqual(kwargs['CopySourceIfMatch'], '"old-etag"')
            raise ClientError('PreconditionFailed')
        s3.copy_object = changed_source
        with self.assertRaises(ClientError):
            m.upload(s3, 'test', self.item, allow_overwrite=True)
        self.assertEqual(s3.puts, [])

    def test_backup_keys_are_distinct_across_retries(self):
        a, b = self.stale(), self.stale()
        for s3 in (a, b):
            m.upload(s3, 'test', self.item, allow_overwrite=True)
        self.assertNotEqual(a.copies[0]['Key'], b.copies[0]['Key'])

    def test_overwrite_flag_keeps_matching_object(self):
        s3 = FakeS3({'Metadata': {'sha256': self.item['sha256']}, 'ContentLength': self.item['bytes']})
        self.assertEqual(m.upload(s3, 'test', self.item, allow_overwrite=True), 'unchanged')
        self.assertEqual((s3.puts, s3.copies), ([], []))
    def test_overwrite_corruption_fails_verification(self):
        s3 = self.stale()
        s3.get_object = lambda **kwargs: {'Body': io.BytesIO(b'corrupted')}
        with self.assertRaises(ValueError): m.upload(s3, 'test', self.item, allow_overwrite=True)
        self.assertEqual(len(s3.copies), 1)
    def test_access_denied_not_treated_as_missing(self):
        s3 = FakeS3(code='403')
        with self.assertRaises(ClientError): m.upload(s3, 'test', self.item)
        self.assertEqual(s3.puts, [])
    def test_corruption_fails_verification(self):
        s3 = FakeS3()
        s3.get_object = lambda **kwargs: {'Body': io.BytesIO(b'corrupted')}
        with self.assertRaises(ValueError): m.upload(s3, 'test', self.item)

if __name__ == '__main__': unittest.main()

