import {createReadStream, existsSync, statSync} from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8',
  '.zip': 'application/zip'
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const reqPath = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const fullPath = path.resolve(rootDir, `.${reqPath}`);
  if (!fullPath.startsWith(rootDir + path.sep) && fullPath !== rootDir) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!existsSync(fullPath) || !statSync(fullPath).isFile()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, {'Content-Type': mimeTypes[ext] || 'application/octet-stream'});
  createReadStream(fullPath).pipe(res);
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const {port} = server.address();
const baseUrl = `http://127.0.0.1:${port}/`;

try {
  const exitCode = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(rootDir, 'tests', 'http-smoke.mjs'), baseUrl], {
      stdio: 'inherit'
    });
    child.on('error', reject);
    child.on('exit', code => resolve(code ?? 1));
  });
  process.exitCode = exitCode;
} finally {
  await new Promise(resolve => server.close(resolve));
}
