// Static file server for the tests. The app is served under /mywalk/ so a URL that is not relative breaks here the way it would on GitHub Pages.
// Run alone: node test/serve.js [port]. ROOT=<dir> serves another folder (mutants live in the scratchpad, never in the repo).
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };
const BASE = '/mywalk/';

function serve(root, port) {
  root = path.resolve(root || process.env.ROOT || path.join(__dirname, '..'));
  const hits = [];
  const srv = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const send = (code, body, type) => { hits.push({ url, code }); res.writeHead(code, { 'Content-Type': type || 'text/plain', 'Cache-Control': 'no-store' }); res.end(body); };
    if (!url.startsWith(BASE)) return send(404, 'outside ' + BASE);
    let rel = url.slice(BASE.length) || 'index.html'; if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(root, rel);
    if (file !== root && !file.startsWith(root + path.sep)) return send(403, 'no');
    fs.readFile(file, (err, buf) => err ? send(404, 'not found: ' + rel) : send(200, buf, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'));
  });
  return new Promise((resolve) => srv.listen(port || 0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${srv.address().port}${BASE}`, root, hits,
    close: () => new Promise((r) => { srv.closeAllConnections && srv.closeAllConnections(); srv.close(r); }),
  })));
}
module.exports = { serve, BASE };

if (require.main === module) serve(null, +process.argv[2] || 8123).then((s) => console.log('serving', s.root, 'at', s.url));
