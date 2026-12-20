// UI assertions at 390 and 1194 wide: node test/ui.test.js
// SHOTS=1 also writes test/shots/ui-<width>.png. ROOT=<dir> tests another copy of the app (a mutant in the scratchpad).
const fs = require('fs'), path = require('path');
const { serve, BASE } = require('./serve');
const { launch, VIEWS } = require('./pw');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
const MI = 1609.344, TARGET_MI = 2;

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const VERSION = (html.match(/const VERSION = '(v\d+\.\d\d)'/) || [])[1];
let fails = 0;
const ok = (c, msg) => { if (c) console.log('  ok  ', msg); else { fails++; console.log('  FAIL', msg); } };

async function run(width, browser, server) {
  console.log(`\n== ${width} wide`);
  const ctx = await browser.newContext(VIEWS[width]), page = await ctx.newPage(), errs = [];
  // the browser asks for /favicon.ico on its own while the page names no icon; that probe is not the app's request
  const probe = (u) => /\/favicon\.ico$/.test(u || '');
  page.on('console', (m) => { if (m.type() === 'error' && !probe((m.location() || {}).url)) errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('page error: ' + String(e).slice(0, 200)));
  const origin = new URL(server.url).origin, away = [];
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin + '/') && !/^(data|blob|about):/.test(u)) away.push(u.slice(0, 120)); });
  await ctx.addInitScript((d) => { try { localStorage.setItem('fogline:plan', JSON.stringify({ v: 4, dist: d })); } catch (e) {} }, TARGET_MI * MI);
  await page.goto(server.url, { waitUntil: 'domcontentloaded' });

  const head = await page.evaluate(() => ({ inHead: !!document.head.querySelector('title'), stray: document.body.querySelectorAll('title, meta, link[rel=stylesheet]').length, lang: document.documentElement.lang }));
  ok(head.inHead && head.stray === 0 && head.lang === 'en', 'the title, meta tags and stylesheet links sit in a proper <head>');

  // wait for a condition in the page; give up early once the page has logged an error, since it will not recover
  const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; if (errs.length) return false; await page.waitForTimeout(250); } return false; };
  const loaded = await until(() => document.querySelector('#loading').hidden, 120000);
  ok(loaded, 'the street network loads and the loading panel goes away');
  const planned = loaded && await until(() => /^\d+ routes? from /.test(document.querySelector('#rlab').textContent) && document.querySelectorAll('#cards .card').length > 0, 45000);
  const dists = planned ? await page.evaluate(() => [...document.querySelectorAll('#cards .card .nums > div:first-child')].map((d) => parseFloat(d.textContent))) : [];
  ok(dists.length >= 2, `a ${TARGET_MI} mi loop from the default start gives at least two routes (got ${dists.length})`);
  ok(dists.length > 0 && dists.every((d) => Math.abs(d - TARGET_MI) <= TARGET_MI * 0.1), `every route card is within 10% of ${TARGET_MI} mi (${dists.join(', ')})`);

  const v = await page.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { text: e.textContent, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, w: r.width, shown: s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 }; };
    const fine = document.querySelector('details.fine'), credit = [...fine.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Fogline');
    const cv = document.querySelector('#map canvas.maplibregl-canvas');
    return {
      stamp: box(document.querySelector('.brand h1 [data-ver]')), iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth,
      fine: fine.textContent, credit: credit ? credit.href : '', manUrl: (window.FOG_MANIFEST || {}).url || '',
      attrib: [...document.querySelectorAll('#attrib a')].map((a) => a.textContent.trim()), fineLinks: [...fine.querySelectorAll('a')].map((a) => a.textContent.trim()),
      canvas: cv ? [cv.clientWidth, cv.clientHeight] : null,
    };
  });
  ok(!!VERSION, 'index.html holds one VERSION constant');
  ok(v.stamp && v.stamp.shown && v.stamp.text === VERSION && v.stamp.x0 >= 0 && v.stamp.x1 <= v.iw && v.stamp.y0 >= 0 && v.stamp.y1 <= v.ih, `the header shows ${VERSION} beside the title, inside the screen`);
  ok(v.fine.includes('MyWalk ' + VERSION), `the About fine print reads "MyWalk ${VERSION}"`);
  ok(/^https:\/\/claude\.ai\/artifact\/\w+$/.test(v.credit) && v.credit !== v.manUrl, 'the About fine print credits Fogline with a link to the original artifact, not the manifest\'s own URL');
  ok(v.attrib.includes('OpenStreetMap') && v.attrib.includes('Protomaps') && v.fineLinks.includes('OpenStreetMap') && v.fineLinks.includes('Protomaps'), 'OpenStreetMap and Protomaps are credited on the map and in About');
  ok(v.sw <= v.iw, `no sideways scroll (${v.sw} wide in a ${v.iw} window)`);
  ok(v.canvas && v.canvas[0] > 0 && v.canvas[1] > 0, 'the map canvas is on the page with a size');
  const fams = await page.evaluate(async () => { await document.fonts.ready; return [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')))]; });
  ok(['Barlow', 'Barlow Condensed', 'Barlow Semi Condensed'].every((f) => fams.includes(f)), `Barlow, Barlow Condensed and Barlow Semi Condensed are loaded (${fams.join(', ') || 'none'})`);
  ok(away.length === 0, 'the page asks no other host for anything' + (away.length ? ': ' + [...new Set(away)].slice(0, 3).join(' | ') : ''));

  if (process.env.SHOTS) { const dir = path.join(__dirname, 'shots'); fs.mkdirSync(dir, { recursive: true }); await page.screenshot({ path: path.join(dir, `ui-${width}.png`) }); console.log('  shot ', path.join('test', 'shots', `ui-${width}.png`)); }
  ok(errs.length === 0, 'no console or page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}

(async () => {
  const server = await serve(ROOT), browser = await launch();
  try { for (const w of Object.keys(VIEWS)) await run(+w, browser, server); } finally { await browser.close(); await server.close(); }
  const bad = server.hits.filter((h) => h.code !== 200 && h.url !== '/favicon.ico');
  console.log('\n== requests');
  ok(server.hits.some((h) => h.url.startsWith(BASE + 'd/') && h.code === 200), 'the app fetched its data from d/ under ' + BASE);
  const got = (re) => server.hits.some((h) => h.code === 200 && h.url.startsWith(BASE) && re.test(h.url.slice(BASE.length)));
  ok(got(/^js\/engine\.js$/), 'the routing worker was started from js/engine.js');
  ok(got(/^vendor\/.*maplibre.*\.js$/) && got(/^vendor\/.*\.woff2$/), 'the map library and the fonts were served from vendor/');
  ok(bad.length === 0, 'every request the app made was answered under ' + BASE + (bad.length ? ': ' + bad.slice(0, 4).map((h) => h.code + ' ' + h.url).join(' | ') : ''));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
