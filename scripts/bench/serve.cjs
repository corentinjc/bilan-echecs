// Serveur local du banc navigateur (Phase 0) : fichiers de web/ et réception des résultats. Local uniquement.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const MAX_RESULT = 1_000_000;

http.createServer((q, s) => {
  if (q.method === 'POST' && q.url === '/result') {
    let b = '', tooBig = false;
    q.on('data', (c) => { if (tooBig) return; b += c; if (b.length > MAX_RESULT) { tooBig = true; s.writeHead(413); s.end(); q.destroy(); } });
    q.on('end', () => { if (tooBig) return; fs.appendFileSync(path.join(__dirname, 'results_browser.jsonl'), b + '\n'); s.writeHead(204); s.end(); });
    return;
  }
  let rel;
  try { rel = decodeURIComponent(q.url.split('?')[0]); } catch { s.writeHead(400); return s.end(); }
  const p = path.join(root, rel === '/' ? '/index.html' : rel);
  if (!p.startsWith(root + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' });
  fs.createReadStream(p).pipe(s);
}).listen(8765, '127.0.0.1', () => console.log('http://localhost:8765'));
