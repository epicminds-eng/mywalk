// Live check, run after a push: node test/live.test.js [url]
// Fetches every file the deployed app serves and compares its sha256 with the committed file. Default url is the Pages site.
// Not part of the commit gate: it needs the network and a finished deploy. Run it only on Chad's word.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
const URL0 = (process.argv[2] || 'https://epicminds-eng.github.io/mywalk/').replace(/\/?$/, '/');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

// what a visitor's browser can be asked for: every committed file except tests, docs and the repo's own notes
const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
const files = tracked.filter((f) => !/^(test|docs)\//.test(f) && !/\.md$/.test(f) && !f.startsWith('.'));
if (!files.includes('index.html') || !files.some((f) => f.startsWith('d/'))) { console.error('FAIL nothing to check: git lists no index.html or no d/ files in ' + ROOT); process.exit(1); }

(async () => {
  const bad = []; let done = 0;
  const one = async (f) => {
    const want = sha(fs.readFileSync(path.join(ROOT, f)));
    try {
      const r = await fetch(URL0 + f + '?cb=' + Date.now(), { cache: 'no-store' });
      if (r.status !== 200) return bad.push(`${f}: HTTP ${r.status}`);
      const got = sha(Buffer.from(await r.arrayBuffer()));
      if (got !== want) bad.push(`${f}: served bytes differ from the commit`);
    } catch (e) { bad.push(`${f}: ${String(e.cause || e).slice(0, 120)}`); } finally { done++; }
  };
  const queue = files.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));
  const root = await fetch(URL0, { cache: 'no-store' }).then((r) => r.status, () => 0);
  if (root !== 200) bad.push(`${URL0}: HTTP ${root}`);
  console.log(`${URL0}: ${done} files fetched, ${bad.length} wrong`); bad.slice(0, 20).forEach((b) => console.log('  FAIL', b));
  console.log(bad.length ? 'LIVE CHECK FAILED' : 'live site serves the committed files byte for byte');
  process.exit(bad.length ? 1 : 0);
})();
