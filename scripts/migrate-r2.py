#!/usr/bin/env python3
"""Copy published story media to R2; never deletes or changes source files."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import mimetypes
import os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import quote, urlsplit
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
EXTENSIONS = {'.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.webm', '.mov',
              '.png', '.jpg', '.jpeg', '.webp', '.svg', '.vtt'}
ORIGIN = 'https://familytime365.pages.dev'


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def inventory(root=ROOT):
    result = []
    for path in sorted((root / 'stories').rglob('*')):
        if path.is_symlink():
            raise ValueError(f'Symlink not allowed: {path}')
        if path.is_file() and path.suffix.lower() in EXTENSIONS:
            result.append({'key': path.relative_to(root).as_posix(),
                           'bytes': path.stat().st_size, 'sha256': digest(path),
                           'type': mimetypes.guess_type(path.name)[0] or 'application/octet-stream'})
    if not result:
        raise ValueError('No story media found; run in a complete repository checkout')
    return result


def upload(s3, bucket, item, allow_overwrite=False):
    from botocore.exceptions import ClientError
    try:
        head = s3.head_object(Bucket=bucket, Key=item['key'])
    except ClientError as error:
        if str(error.response['Error']['Code']) not in {'404', 'NoSuchKey', 'NotFound'}:
            raise
        head = None
    condition = {'IfNoneMatch': '*'}
    if head:
        if head.get('Metadata', {}).get('sha256') == item['sha256'] and head['ContentLength'] == item['bytes']:
            return 'unchanged'
        if not allow_overwrite:
            raise ValueError(f"Existing object differs; refusing overwrite: {item['key']}")
        etag = head.get('ETag')
        if not etag:
            raise ValueError(f"Existing object has no ETag; refusing overwrite: {item['key']}")
        stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        backup_key = f"_backup/{stamp}-{uuid4().hex}/{item['key']}"
        s3.copy_object(Bucket=bucket, Key=backup_key,
                       CopySource={'Bucket': bucket, 'Key': item['key']},
                       CopySourceIfMatch=etag)
        condition = {'IfMatch': etag}
    with (ROOT / item['key']).open('rb') as stream:
        s3.put_object(Bucket=bucket, Key=item['key'], Body=stream,
                      ContentType=item['type'], CacheControl='public, max-age=3600',
                      Metadata={'sha256': item['sha256']}, **condition)
    verify_stored(s3, bucket, item)
    return 'overwritten-and-verified' if head else 'uploaded-and-verified'


def verify_stored(s3, bucket, item):
    response = s3.get_object(Bucket=bucket, Key=item['key'])
    h = hashlib.sha256()
    try:
        for chunk in iter(lambda: response['Body'].read(1024 * 1024), b''):
            h.update(chunk)
    finally:
        response['Body'].close()
    if h.hexdigest() != item['sha256']:
        raise ValueError(f"Uploaded hash mismatch: {item['key']}")


def verify_public(base, item):
    request = Request(base.rstrip('/') + '/' + quote(item['key']), headers={'Origin': ORIGIN})
    with urlopen(request, timeout=60) as response:
        if response.headers.get('Access-Control-Allow-Origin') not in {ORIGIN, '*'}:
            raise ValueError(f"Missing CORS for {item['key']}")
        h = hashlib.sha256()
        for chunk in iter(lambda: response.read(1024 * 1024), b''):
            h.update(chunk)
        if h.hexdigest() != item['sha256']:
            raise ValueError(f"Public hash mismatch: {item['key']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['inventory', 'upload', 'verify-public'])
    parser.add_argument('--media-prefix', default='', help='Only basenames starting with this prefix')
    parser.add_argument('--report', type=Path, default=Path('/tmp/family365-r2-report.json'))
    parser.add_argument('--allow-overwrite', action='store_true',
                        help='Back up differing objects to _backup/<UTC timestamp>-<unique id>/ and replace them')
    args = parser.parse_args()
    items = [item for item in inventory() if Path(item['key']).name.startswith(args.media_prefix)]
    if not items:
        raise SystemExit('No media match the selected prefix')
    report = {'action': args.action, 'files': len(items), 'bytes': sum(i['bytes'] for i in items),
              'complete': False, 'items': items}
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    if args.action == 'upload':
        import boto3
        from botocore.config import Config
        required = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']
        missing = [key for key in required if not os.environ.get(key)]
        if missing:
            raise SystemExit('Missing environment variables: ' + ', '.join(missing))
        account = os.environ['R2_ACCOUNT_ID']
        if len(account) != 32 or any(c not in '0123456789abcdef' for c in account):
            raise SystemExit('Invalid R2_ACCOUNT_ID')
        s3 = boto3.client('s3', endpoint_url=f'https://{account}.r2.cloudflarestorage.com',
                          aws_access_key_id=os.environ['R2_ACCESS_KEY_ID'],
                          aws_secret_access_key=os.environ['R2_SECRET_ACCESS_KEY'], region_name='auto',
                          config=Config(retries={'max_attempts': 5, 'mode': 'standard'}))
        bucket = os.environ['R2_BUCKET']
        s3.head_bucket(Bucket=bucket)
        for index, item in enumerate(items, 1):
            print(index, len(items), upload(s3, bucket, item, allow_overwrite=args.allow_overwrite), item['key'], flush=True)
    elif args.action == 'verify-public':
        base = os.environ.get('R2_PUBLIC_BASE_URL', '')
        parsed = urlsplit(base)
        if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.query or parsed.fragment:
            raise SystemExit('Set R2_PUBLIC_BASE_URL to the HTTPS public media origin')
        for index, item in enumerate(items, 1):
            verify_public(base, item)
            print(index, len(items), 'public-verified', item['key'], flush=True)
    report['complete'] = True
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f"{args.action}: {len(items)} files, {report['bytes'] / 1_000_000:.2f} MB; report: {args.report}")


if __name__ == '__main__':
    main()

