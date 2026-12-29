// Minimal static server for local play: node serve.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), port = +(process.argv[2] || 5180);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
http.createServer((q, r) => {
  const p = path.normalize(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')));
  if (!p.startsWith(root)) { r.writeHead(403).end(); return; }
  fs.readFile(p, (e, d) => e ? r.writeHead(404).end('Not found') : r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(d));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
