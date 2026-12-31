// Tiny static server for playing in a browser: npm run web
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const port = +process.env.PORT || 5173;
http.createServer(async (q, s) => { const p = path.join(root, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html')); if (!p.startsWith(root)) return s.writeHead(403).end(); try { const b = await readFile(p); s.writeHead(200, { 'content-type': T[path.extname(p)] || 'application/octet-stream' }).end(b); } catch { s.writeHead(404).end(); } }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
