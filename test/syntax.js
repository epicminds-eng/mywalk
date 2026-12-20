// Syntax check: node test/syntax.js
// Runs `node --check` on every .js file in the repo and compiles (never runs) each inline script in index.html.
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawnSync } = require('child_process');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
let fails = 0, files = 0, inline = 0;

const walk = (dir) => { for (const n of fs.readdirSync(dir)) { if (n === '.git' || n === 'node_modules') continue; const p = path.join(dir, n), st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (n.endsWith('.js')) { files++; const r = spawnSync(process.execPath, ['--check', p], { encoding: 'utf8' }); if (r.status !== 0) { fails++; console.log('  FAIL', path.relative(ROOT, p), '\n' + r.stderr.split('\n').slice(0, 5).join('\n')); } } } };
walk(ROOT);

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  const attrs = m[1], code = m[2];
  if (/\bsrc=/.test(attrs) || !code.trim()) continue;
  const type = (attrs.match(/type="([^"]+)"/) || [])[1] || 'text/javascript';
  if (type !== 'text/javascript' && !/id="worker-src"/.test(attrs)) continue; // the worker source is JavaScript kept in a text/plain block
  inline++;
  try { new vm.Script(code, { filename: 'index.html inline script ' + inline }); } catch (e) { fails++; console.log('  FAIL inline script', inline, String(e).slice(0, 300)); }
}
if (!inline) { fails++; console.log('  FAIL no inline script found in index.html: nothing was checked'); }
console.log(`${files} .js files and ${inline} inline scripts checked` + (fails ? `, ${fails} FAILED` : ', all parse'));
process.exit(fails ? 1 : 0);
