// UI assertions at 390 and 1194 wide: node test/ui.test.js
// ONLY=home,startSearch runs just the named passes (for a quick look or a mutant; the gate runs them all).
// SHOTS=1 also writes test/shots/ui-<width>.png and export-<width>.png. ROOT=<dir> tests another copy of the app (a mutant in the scratchpad).
const fs = require('fs'), path = require('path');
const { serve, BASE } = require('./serve');
const { launch, VIEWS } = require('./pw');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
const MI = 1609.344, TARGET_MI = 2;

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const VERSION = (html.match(/const VERSION = '(v\d+\.\d\d)'/) || [])[1];
let fails = 0;
const ok = (c, msg) => { if (c) console.log('  ok  ', msg); else { fails++; console.log('  FAIL', msg); } };
const shot = async (page, name) => { if (!process.env.SHOTS) return; await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))); const dir = path.join(__dirname, 'shots'); fs.mkdirSync(dir, { recursive: true }); await page.screenshot({ path: path.join(dir, name) }); console.log('  shot ', path.join('test', 'shots', name)); };

// open the app in a fresh context with a 2 mi loop stored, and wait for the first plan
async function open(browser, server, view, init, before) {
  const ctx = await browser.newContext(view), page = await ctx.newPage(), errs = [], away = [];
  if (before) await before(ctx, page);
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('page error: ' + String(e).slice(0, 200)));
  const origin = new URL(server.url).origin;
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin + '/') && !/^(data|blob|about):/.test(u)) away.push(u.slice(0, 120)); });
  await ctx.addInitScript((d) => { try { localStorage.setItem('fogline:plan', JSON.stringify({ v: 4, dist: d })); } catch (e) {} }, TARGET_MI * MI);
  if (init) await ctx.addInitScript(init);
  await page.goto(server.url, { waitUntil: 'domcontentloaded' });
  // wait for a condition in the page; give up early once the page has logged an error, since it will not recover
  const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; if (errs.length) return false; await page.waitForTimeout(250); } return false; };
  const loaded = await until(() => document.querySelector('#loading').hidden, 120000);
  const planned = loaded && await until(() => /^\d+ routes? from /.test(document.querySelector('#rlab').textContent) && document.querySelectorAll('#cards .card').length > 0, 45000);
  return { ctx, page, errs, away, loaded, planned };
}

// controls whose tap target is under the page's --tap size. A target is the drawn box or the invisible hit box (marked --hit) around it.
const smallTargets = () => {
  const tap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tap')) || 0, out = [];
  for (const e of document.querySelectorAll('button, summary, [role=switch]')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') continue;
    let w = r.width, h = r.height, hit = false;
    for (const p of ['::before', '::after']) { const ps = getComputedStyle(e, p); if (ps.getPropertyValue('--hit').trim() === '1' && ps.content !== 'none') { hit = true; w = Math.max(w, parseFloat(ps.width) || 0); h = Math.max(h, parseFloat(ps.height) || 0); } }
    if (w < tap - 0.5 || h < tap - 0.5) out.push(`${e.id ? '#' + e.id : e.className || e.tagName} ${Math.round(w)}x${Math.round(h)}`);
    else if (hit) out.hits = (out.hits || 0) + 1;
  }
  return { tap, small: out, hits: out.hits || 0 };
};

async function run(width, browser, server) {
  console.log(`\n== ${width} wide`);
  const { ctx, page, errs, away, loaded, planned } = await open(browser, server, VIEWS[width]);

  const head = await page.evaluate(() => ({ inHead: !!document.head.querySelector('title'), stray: document.body.querySelectorAll('title, meta, link[rel=stylesheet]').length, lang: document.documentElement.lang }));
  ok(head.inHead && head.stray === 0 && head.lang === 'en', 'the title, meta tags and stylesheet links sit in a proper <head>');
  ok(loaded, 'the street network loads and the loading panel goes away');
  const dists = planned ? await page.evaluate(() => [...document.querySelectorAll('#cards .card .nums > div:first-child')].map((d) => parseFloat(d.textContent))) : [];
  ok(dists.length >= 2, `a ${TARGET_MI} mi loop from the default start gives at least two routes (got ${dists.length})`);
  ok(dists.length > 0 && dists.every((d) => Math.abs(d - TARGET_MI) <= TARGET_MI * 0.1), `every route card is within 10% of ${TARGET_MI} mi (${dists.join(', ')})`);

  const v = await page.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { text: e.textContent, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, w: r.width, shown: s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 }; };
    const fine = document.querySelector('details.fine'), credit = [...fine.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Fogline');
    const cv = document.querySelector('#map canvas.maplibregl-canvas'), cs = (e) => getComputedStyle(e);
    return {
      stamp: box(document.querySelector('.brand h1 [data-ver]')), iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth,
      fine: fine.textContent, credit: credit ? credit.href : '', manUrl: (window.FOG_MANIFEST || {}).url || '',
      attrib: [...document.querySelectorAll('#attrib a')].map((a) => a.textContent.trim()), fineLinks: [...fine.querySelectorAll('a')].map((a) => a.textContent.trim()),
      canvas: cv ? [cv.clientWidth, cv.clientHeight] : null,
      bounce: cs(document.documentElement).overscrollBehaviorY, bodyH: document.body.getBoundingClientRect().height,
      selectable: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width && (cs(b).userSelect || cs(b).webkitUserSelect) !== 'none').length,
      coarse: matchMedia('(pointer: coarse)').matches, zin: document.querySelector('#zin').getBoundingClientRect().width,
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

  // home-screen behaviour
  ok(v.bounce === 'none' && Math.abs(v.bodyH - v.ih) <= 1, `the page is exactly one screen tall and does not rubber-band (${Math.round(v.bodyH)} of ${v.ih})`);
  ok(v.selectable === 0, 'no button can be text-selected' + (v.selectable ? `: ${v.selectable} can` : ''));
  await shot(page, `ui-${width}.png`);

  // export: open the sheet from the selected route, save the file, read it back
  let opened = false;
  if (planned) { await page.click('[data-act="export"]'); opened = await page.waitForSelector('#ex-zip', { timeout: 10000 }).then(() => true, () => false); }
  ok(opened, 'the export sheet opens from the selected route');
  const t = await page.evaluate(smallTargets);
  if (v.coarse) {
    ok(t.tap >= 44 && t.small.length === 0 && t.hits > 0, `touch: every button on screen and in the export sheet offers a ${t.tap} px target` + (t.small.length ? ': too small ' + t.small.slice(0, 6).join(', ') : ''));
  } else {
    ok(t.hits === 0 && v.zin < t.tap, 'mouse: no touch hit boxes are added and the map buttons keep their drawn size');
  }
  let zip = null, zname = '';
  if (opened) {
    const dl = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#ex-zip')]).then((a) => a[0], () => null);
    if (dl) { zname = dl.suggestedFilename(); const p = await dl.path(); zip = p ? fs.readFileSync(p) : null; }
  }
  const txt = zip ? zip.toString('latin1') : '';
  ok(zip && zip.slice(0, 2).toString() === 'PK' && /\.zip$/.test(zname), `"Download GPX + TCX" saves a real .zip file (${zname || 'nothing saved'})`);
  ok(/\.gpx/.test(txt) && /\.tcx/.test(txt) && /-cues\.csv/.test(txt) && txt.includes('<gpx') && txt.includes('<trkpt') && txt.includes('<TrainingCenterDatabase'), 'the saved file holds the route as GPX with track points, a TCX course and the cue sheet');
  await shot(page, `export-${width}.png`);

  ok(away.length === 0, 'the page asks no other host for anything' + (away.length ? ': ' + [...new Set(away)].slice(0, 3).join(' | ') : ''));
  ok(errs.length === 0, 'no console or page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}

// the share sheet: offered only where the phone can share files, and it is handed a .gpx
async function share(browser, server) {
  console.log('\n== share sheet (390 wide, phone stubbed)');
  const stub = (can) => { window.__shared = null; Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d) => can && !!(d && d.files && d.files.length) }); Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { const f = d.files[0]; window.__shared = { name: f.name, type: f.type, text: await f.text() }; } }); };
  const yes = await open(browser, server, VIEWS[390], `(${stub})(true)`);
  let got = null, msg = '';
  if (yes.planned) {
    await yes.page.click('[data-act="export"]');
    if (await yes.page.waitForSelector('#ex-share', { timeout: 10000 }).then(() => true, () => false)) { await yes.page.click('#ex-share'); await yes.page.waitForFunction(() => window.__shared, null, { timeout: 10000 }).catch(() => {}); got = await yes.page.evaluate(() => window.__shared); msg = await yes.page.evaluate(() => document.querySelector('#ex-msg').textContent); }
  }
  ok(got && /\.gpx$/.test(got.name) && got.text.includes('<trkpt') && /share sheet/i.test(msg), 'where the phone can share files, "Share GPX" hands the share sheet a .gpx with the track' + (got ? ` (${got.name})` : ''));
  await yes.ctx.close();
  const no = await open(browser, server, VIEWS[390], `(${stub})(false)`);
  let absent = false;
  if (no.planned) { await no.page.click('[data-act="export"]'); await no.page.waitForSelector('#ex-zip', { timeout: 10000 }).catch(() => {}); absent = await no.page.evaluate(() => !!document.querySelector('#ex-zip') && !document.querySelector('#ex-share')); }
  ok(absent, 'where it cannot, the share button is not shown and the download still is');
  await no.ctx.close();
}

// safe areas: the phone layout with the insets an installed iPhone app reports (status bar on top, home indicator below).
// Chromium is told the insets through its own safe-area override; if it refuses, nothing here is tested and the run fails.
async function safeAreas(browser, server, width, INSET) {
  console.log(`\n== safe areas (${width} wide, ${INSET.top} px top and ${INSET.bottom} px bottom insets)`);
  const overlays = ['#mapctl', '#attrib', '#layers', '#toast', '#fly', '#coach'];
  const measure = async (inset) => {
    let set = !inset;
    const o = await open(browser, server, VIEWS[width], null, inset ? async (ctx, page) => { const cdp = await ctx.newCDPSession(page); set = await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: inset }).then(() => true, () => false); } : null);
    const m = o.loaded ? await o.page.evaluate(async (sel) => {
      const tops = {}; for (const s of sel) { const e = document.querySelector(s), was = e.hidden; e.hidden = false; for (const an of e.getAnimations()) an.finish(); /* measure at rest, not mid-entrance */ tops[s] = Math.round(e.getBoundingClientRect().top); e.hidden = was; }
      const de = document.documentElement, app = document.querySelector('#app').getBoundingClientRect(), panel = document.querySelector('#panel'), pr = panel.getBoundingClientRect();
      const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;padding-top:env(safe-area-inset-top,0px)'; document.body.appendChild(probe); const seen = parseFloat(getComputedStyle(probe).paddingTop); probe.remove();
      window.scrollTo(0, 999); document.scrollingElement.scrollTop = 999; await new Promise((r) => setTimeout(r, 200)); const scrolled = Math.max(scrollY, document.scrollingElement.scrollTop); window.scrollTo(0, 0); document.scrollingElement.scrollTop = 0;
      return { tops, seen, sh: de.scrollHeight, ch: de.clientHeight, ih: innerHeight, scrolled, appTop: Math.round(app.top), appBottom: Math.round(app.bottom), panelBottom: Math.round(pr.bottom), panelPad: parseFloat(getComputedStyle(panel).paddingBottom) };
    }, overlays) : null;
    await o.ctx.close(); return { set, m };
  };
  const flat = await measure(null), inset = await measure(INSET);
  const a = flat.m, b = inset.m;
  // an environment guard: it says the browser honoured the override. No change to the page can make it fail, so it has no mutant.
  ok(inset.set && !!b && b.seen === INSET.top, `the browser reports a ${INSET.top} px top inset to the page` + (inset.set ? '' : ': the safe-area override was refused, nothing below is meaningful'));
  if (!a || !b) { ok(false, 'the page loaded with and without insets'); return; }
  ok(b.sh <= b.ch && b.scrolled === 0, `with insets the page is one screen tall and cannot be scrolled (${b.sh} tall in ${b.ch}, scrolls ${b.scrolled})`);
  ok(b.appTop === INSET.top && b.appBottom === b.ih && b.panelBottom === b.ih, `the app starts under the status bar and ends at the bottom of the screen (${b.appTop} to ${b.appBottom} of ${b.ih})`);
  const moved = overlays.map((s) => `${s} ${a.tops[s]}→${b.tops[s]}`);
  ok(overlays.every((s) => b.tops[s] - a.tops[s] === INSET.top), `map controls, attribution, layers, toast, flyover bar and coach each move down by the inset exactly once (${moved.join(', ')})`);
  ok(b.panelPad >= INSET.bottom && a.panelPad === 0, `the sheet pads itself above the home indicator (${b.panelPad} px) and not when there is none`);
}

// page width on the phone: whatever is tapped, the page stays exactly as wide as the screen and nothing in the panel passes its edge.
// The map's tap menu is the known way to break it: centred on the tap, it used to run past the right edge and widen the whole page.
async function pageWidth(browser, server, width) {
  const W = VIEWS[width].viewport.width;
  console.log(`\n== page width (${W} wide, map tapped near each edge)`);
  const { ctx, page, planned } = await open(browser, server, VIEWS[width]);
  const look = () => page.evaluate(() => {
    const cw = document.documentElement.clientWidth, vv = window.visualViewport, past = [];
    for (const e of document.querySelectorAll('#panel *')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') continue; let clipped = false; for (let a = e.parentElement; a && a.id !== 'panel'; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { clipped = true; break; } if (!clipped && (r.right > cw + 0.5 || r.left < -0.5)) past.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
    const m = document.querySelector('#ctx'), mr = m.getBoundingClientRect(), pr = document.querySelector('#panel').getBoundingClientRect();
    return { inner: innerWidth, cw, sw: document.documentElement.scrollWidth, scale: vv.scale, vw: Math.round(vv.width), past, menu: m.hidden ? null : [Math.round(mr.left), Math.round(mr.right)], panel: [Math.round(pr.left), Math.round(pr.right)], sx: Math.round(Math.max(scrollX, document.scrollingElement.scrollLeft)) };
  });
  const seen = [];
  if (planned) {
    if (await page.$('#coach:not([hidden])')) await page.tap('#coach-ok');
    seen.push(['at launch', await look()]);
    for (const x of [Math.round(W * 0.77), 24]) { // right of centre but clear of the map buttons, then hard against the left edge
      await page.tap('#map', { position: { x, y: 220 } }); await page.waitForSelector('#ctx:not([hidden])', { timeout: 5000 }).catch(() => {});
      seen.push([`menu open at x=${x}`, await look()]);
      if (x > W / 2) await shot(page, `menu-${width}.png`);
      await page.evaluate(() => { document.querySelector('#ctx').hidden = true; }); seen.push([`menu closed after x=${x}`, await look()]);
    }
  }
  const bad = (f) => seen.filter(([, s]) => f(s)).map(([n, s]) => `${n}: inner ${s.inner}, page ${s.sw}, panel ${s.panel.join('..')}, menu ${s.menu ? s.menu.join('..') : 'closed'}`);
  ok(seen.length === 5 && seen.filter(([, s]) => s.menu).length === 2, `the map's tap menu opened at both edges (${seen.filter(([, s]) => s.menu).length} of 2)`);
  let b = bad((s) => s.inner !== W || s.cw !== W || s.sw !== W || s.vw !== W || s.scale !== 1 || s.sx !== 0);
  ok(seen.length > 0 && b.length === 0, `the page stays exactly ${W} px wide, unzoomed and unscrolled, in every state` + (b.length ? ': ' + b.join(' | ') : ''));
  b = bad((s) => s.menu && (s.menu[0] < 0 || s.menu[1] > W));
  ok(seen.length > 0 && b.length === 0, 'the tap menu sits wholly on the screen' + (b.length ? ': ' + b.join(' | ') : ''));
  b = seen.filter(([, s]) => s.past.length || s.panel[0] !== 0 || s.panel[1] !== W).map(([n, s]) => `${n}: panel ${s.panel.join('..')} ${s.past.slice(0, 4).join(', ')}`);
  ok(seen.length > 0 && b.length === 0, 'the panel spans the screen and no child of it passes either edge' + (b.length ? ': ' + b.join(' | ') : ''));
  await ctx.close();
}

// start search (v1.06): a quiet no-match note that points at pick-on-map, and a leading house number dropped only when nothing else matched.
// Landmarks and public street names only.
async function startSearch(browser, server, width) {
  console.log(`\n== start search (${width} wide)`);
  const { ctx, page, planned, errs } = await open(browser, server, VIEWS[width]);
  const type = async (q) => {
    await page.click('#in-start'); await page.fill('#in-start', q); await page.waitForTimeout(250);
    return page.evaluate(() => {
      const b = document.querySelector('#sugg'), p = document.querySelector('#panel').getBoundingClientRect(); if (!b) return { open: false, rows: [], none: false, hd: '' };
      const r = b.getBoundingClientRect(), n = b.querySelector('.none');
      return { open: true, rows: [...b.querySelectorAll('button')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()), hd: (b.querySelector('.hd') || {}).textContent || '', none: !!n, pick: !!(n && n.querySelector('use[href="#i-pick"]')), noneIsButton: !!(n && n.closest('button')), whole: !n || [...n.querySelectorAll('span')].every((sp) => sp.scrollWidth <= sp.clientWidth + 1), inside: r.left >= p.left - 0.5 && r.right <= p.right + 0.5 && (!n || n.getBoundingClientRect().height > 0) };
    });
  };
  const startValue = () => page.evaluate(() => document.querySelector('#in-start').value);
  if (!planned) { ok(false, 'the page planned its first routes'); await ctx.close(); return; }
  const before = await startValue();
  const a = await type('zzzq');
  await shot(page, `nomatch-${width}.png`);
  ok(a.open && a.none && a.rows.length === 0 && a.pick && !a.noneIsButton && a.inside, 'text that matches nothing shows one note with the pick-on-map glyph, inside the panel, and it is not a button');
  ok(a.none && a.whole, 'the whole note can be read: it wraps and is not cut off with an ellipsis');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok(errs.length === 0, 'arrow keys and Return on the note do nothing and log no error' + (errs.length ? ': ' + errs[0] : ''));
  const n = await type('123');
  ok(n.none && n.rows.length === 0, 'a number alone shows the note');
  const b = await type('123 Market St');
  await shot(page, `search-${width}.png`);
  ok(b.rows.length > 0 && b.rows.every((r) => /market/i.test(r)) && !b.none, `"123 Market St" finds Market Street (${b.rows.length} rows)`);
  ok(b.rows.length > 0 && b.rows.every((r) => !r.includes('123')) && /no house numbers/i.test(b.hd), 'those rows never show the house number, and the box says the match is the street only');
  const c = await type('16th Street');
  ok(c.rows.length > 0 && /16th/i.test(c.rows[0]) && !/no house numbers/i.test(c.hd), '"16th Street" is searched as typed: a numbered street keeps its number');
  const d = await type('7 Leaves');
  ok(d.rows.length > 0 && /^7 Leaves/i.test(d.rows[0]) && !/no house numbers/i.test(d.hd), 'a place whose name begins with a number is found as typed');
  const e = await type('');
  ok(e.rows.length > 0 && !e.none, 'an empty field still offers the popular starts and no note');
  const typed = '123 Market St'; await type(typed);
  if (await page.$('#sugg button')) await page.click('#sugg button');
  // the field keeps the typed text until the start is set; wait for the label that replaces it
  const picked = await page.waitForFunction(([was, t]) => { const v = document.querySelector('#in-start').value; return v && v !== was && v !== t ? v : false; }, [before, typed], { timeout: 15000 }).then((h) => h.jsonValue(), () => '');
  ok(/market/i.test(picked) && !picked.includes('123'), `picking that row starts the walk on the street, with no number in the field ("${picked}")`);
  await ctx.close();
}

// the classics, opened one by one in the page itself: each becomes a route close to the miles its own row promises
async function classics(browser, server) {
  console.log('\n== classics (390 wide)');
  const { ctx, page, planned, errs } = await open(browser, server, VIEWS[390]);
  const got = [];
  if (planned) {
    const list = async () => { await page.click('#open-saved'); await page.waitForSelector('[data-tab="classics"]', { timeout: 10000 }); if (!await page.$('[data-classic]')) await page.click('[data-tab="classics"]'); await page.waitForSelector('[data-classic]', { timeout: 10000 }); };
    await list().catch(() => {});
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-classic]')].map((r) => ({ name: r.querySelector('b').textContent, mi: parseFloat(r.querySelector('.cs b').textContent.replace(/[^0-9.]/g, '')) })));
    for (let i = 0; i < rows.length; i++) {
      if (i) await list();
      await page.click(`[data-classic="${i}"]`);
      const shown = await page.waitForFunction((n) => { const t = document.querySelector('#cards .card .ttl'); return t && t.textContent === n && document.querySelectorAll('#cards .card').length === 1; }, rows[i].name, { timeout: 30000 }).then(() => true, () => false);
      const mi = shown ? await page.evaluate(() => parseFloat(document.querySelector('#cards .card .nums > div:first-child').textContent)) : NaN;
      got.push({ name: rows[i].name, listed: rows[i].mi, mi });
      if (i === 1) await shot(page, 'classic-390.png');
    }
  }
  got.forEach((g) => console.log(`   ${g.name}: ${Number.isFinite(g.mi) ? g.mi + ' mi' : 'no route'} against ~${g.listed} listed`));
  ok(got.length > 0 && got.every((g) => Number.isFinite(g.mi)), `every classic in the list opens as a route in the page (${got.filter((g) => Number.isFinite(g.mi)).length} of ${got.length})`);
  const off = got.filter((g) => !(Math.abs(g.mi / g.listed - 1) <= 0.25));
  ok(got.length > 0 && off.length === 0, 'each classic lands within 25% of the miles its row shows' + (off.length ? ': ' + off.map((g) => `${g.name} ${g.mi} vs ~${g.listed}`).join(' | ') : ''));
  ok(errs.length === 0, 'opening the classics logs no errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  await ctx.close();
}

// A page whose storage is seeded once only: a reload afterwards finds whatever the app itself wrote, the way a relaunch does.
// A value of { minutesAgo: n } becomes a time stamp n minutes before the page's own clock, so no test names a date.
async function seeded(browser, server, view, storage, init) {
  const ctx = await browser.newContext(view), page = await ctx.newPage(), errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('page error: ' + String(e).slice(0, 200)));
  await ctx.addInitScript((s) => { try { if (!localStorage.getItem('test:seeded')) { localStorage.setItem('test:seeded', '1'); for (const k of Object.keys(s)) { const v = s[k]; localStorage.setItem(k, JSON.stringify(v && v.minutesAgo !== undefined ? Date.now() - v.minutesAgo * 60000 : v)); } } } catch (e) {} }, storage || {});
  if (init) await ctx.addInitScript(init);
  const ready = async () => { const t0 = Date.now(); while (Date.now() - t0 < 120000) { if (await page.evaluate(() => document.querySelector('#loading').hidden && /routes? from |^Your route$/.test(document.querySelector('#rlab').textContent) && document.querySelectorAll('#cards .card').length > 0).catch(() => false)) return true; if (errs.length) return false; await page.waitForTimeout(250); } return false; };
  await page.goto(server.url, { waitUntil: 'domcontentloaded' });
  return { ctx, page, errs, ready };
}
// what the start row and this browser's storage hold right now
const look = (page) => page.evaluate(() => {
  const g = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, b = document.querySelector('[data-home]'), pk = document.querySelector('.stop[data-slot="start"] [data-pick]'), inp = document.querySelector('#in-start');
  const br = b ? b.getBoundingClientRect() : null, pr = pk.getBoundingClientRect(), card = document.querySelector('#stops').getBoundingClientRect();
  return { field: inp.value, fieldW: Math.round(inp.getBoundingClientRect().width), btn: b ? b.dataset.state : null, home: g('fogline:home'), plan: g('fogline:plan'), seen: g('fogline:seen'), now: Date.now(), vias: document.querySelectorAll('.stop[data-slot^="v"]').length, shape: (document.querySelector('#shape button[aria-pressed="true"]') || { dataset: {} }).dataset.shape, toast: document.querySelector('#toast').textContent, hash: location.hash, inRow: !!br && br.left >= card.left && br.right <= pr.left + 0.5 && pr.right <= card.right };
});
const LANDMARK = { ferry: [-122.3937, 37.7955], alamo: [-122.4346, 37.7764], union: [-122.4075, 37.7880], sea: [-123.2, 37.5] }; // public places only; "sea" is open water, far from any street
const metres = (p, lon, lat) => (p ? Math.hypot((p.lon - lon) * 111320 * Math.cos(lat * Math.PI / 180), (p.lat - lat) * 110540) : Infinity);
const spot = (k, label) => ({ v: 0, lon: LANDMARK[k][0], lat: LANDMARK[k][1], label });

// Home (v1.07): one place kept in this browser only; the start row's button sets it, returns to it and, with two taps, forgets it;
// a launch opens on Home unless a plan was being made in the last half hour. Landmarks stand in for a home throughout.
async function home(browser, server, width) {
  console.log(`\n== Home (${width} wide)`);
  const view = VIEWS[width], tap = async (page) => { if (await page.$('[data-home]')) { await page.click('[data-home]'); await page.waitForTimeout(700); } return look(page); }; // no button: the assertions below say so
  const elsewhere = (minutesAgo, extra) => Object.assign({ 'fogline:home': { lon: LANDMARK.ferry[0], lat: LANDMARK.ferry[1] }, 'fogline:seen': { minutesAgo }, 'fogline:plan': Object.assign({ v: 4, dist: TARGET_MI * MI, start: spot('alamo', 'Alamo Square'), vias: [spot('union', 'Union Square')] }, extra || {}) });

  // set, then forget
  let o = await seeded(browser, server, view, { 'fogline:plan': { v: 4, dist: TARGET_MI * MI } });
  if (!await o.ready()) { ok(false, 'the page planned its first routes'); await o.ctx.close(); return; }
  const s0 = await look(o.page), hits0 = server.hits.length, s1 = await tap(o.page);
  ok(s0.btn === 'none' && !s0.home && s0.inRow && s0.fieldW >= 120, `with no Home the button sits in the start row before pick-on-map, and the field keeps ${s0.fieldW} px`);
  ok(!!s1.home && Object.keys(s1.home).sort().join() === 'lat,lon' && metres(s1.home, ...LANDMARK.ferry) < 250, 'one tap saves Home at the current start as a longitude and a latitude and nothing else');
  ok(s1.field === 'Home' && s1.btn === 'here' && /this phone only/i.test(s1.toast), 'the field then reads "Home", the button shows the at-Home state, and a sentence says it stays on this phone');
  ok(server.hits.length === hits0 && s1.hash === '', 'setting Home sends nothing anywhere and puts nothing in the address');
  await shot(o.page, `home-${width}.png`);
  const s2 = await tap(o.page), s3 = await tap(o.page);
  ok(!!s2.home && s2.btn === 'here' && /again/i.test(s2.toast), 'one tap at Home does not forget it; it says to tap again');
  ok(!s3.home && s3.btn === 'none' && s3.field !== 'Home', `a second tap forgets Home and the field goes back to a place name ("${s3.field}")`);
  ok(o.errs.length === 0, 'setting and forgetting Home logs no error' + (o.errs.length ? ': ' + o.errs[0] : ''));
  await o.ctx.close();

  // a plan made less than half an hour ago is kept; the button returns to Home without touching the stops
  o = await seeded(browser, server, view, elsewhere(29)); await o.ready();
  const k0 = await look(o.page);
  ok(k0.field === 'Alamo Square' && k0.vias === 1 && k0.btn === 'away', `launched 29 minutes after the last use, the plan is kept: start "${k0.field}", ${k0.vias} stop`);
  ok(k0.now - k0.seen < 20000, 'the launch renews the last-used stamp');
  await o.page.evaluate(() => { localStorage.setItem('fogline:seen', '1'); window.dispatchEvent(new Event('pagehide')); });
  const k1 = await look(o.page);
  ok(k1.now - k1.seen < 20000, 'putting the app away renews the stamp too');
  await o.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await o.page.waitForTimeout(700);
  ok((await look(o.page)).field === 'Alamo Square', 'coming straight back to the app changes nothing');
  await o.page.evaluate(() => { localStorage.setItem('fogline:seen', JSON.stringify(Date.now() - 31 * 60000)); document.dispatchEvent(new Event('visibilitychange')); }); await o.page.waitForTimeout(1500);
  const k2 = await look(o.page);
  ok(k2.field === 'Home' && k2.vias === 0, 'coming back after 31 minutes without a reload opens on Home as a launch would');
  await o.ctx.close();
  o = await seeded(browser, server, view, elsewhere(29)); await o.ready();
  const k3 = await tap(o.page); await o.ready();
  ok(k3.field === 'Home' && k3.btn === 'here' && k3.vias === 1 && metres(k3.plan && k3.plan.start, ...LANDMARK.ferry) < 250 && metres(k3.home, ...LANDMARK.ferry) < 1, 'with the start elsewhere the button returns to Home: Home itself is unchanged and the stops stay');
  await o.ctx.close();

  // a launch after half an hour opens on Home as a fresh walk
  o = await seeded(browser, server, view, elsewhere(31, { shape: 'oneway', end: spot('union', 'Union Square') })); await o.ready(); await o.page.waitForTimeout(600);
  const f0 = await look(o.page);
  ok(f0.field === 'Home' && f0.btn === 'here' && metres(f0.plan && f0.plan.start, ...LANDMARK.ferry) < 250, 'launched 31 minutes after the last use, the walk starts from Home');
  ok(f0.vias === 0 && f0.shape === 'loop' && f0.plan && !f0.plan.end, 'the last walk\'s stops and one-way finish are cleared');
  await o.page.reload({ waitUntil: 'domcontentloaded' }); await o.ready();
  ok((await look(o.page)).field === 'Home', 'a second launch a moment later still starts from Home');
  ok(o.errs.length === 0, 'opening on Home logs no error' + (o.errs.length ? ': ' + o.errs[0] : ''));
  await o.ctx.close();

  // a Home that is nowhere near a street, and storage that refuses to save
  o = await seeded(browser, server, view, Object.assign(elsewhere(31), { 'fogline:home': { lon: LANDMARK.sea[0], lat: LANDMARK.sea[1] } })); await o.ready();
  const u = await look(o.page);
  ok(u.field === 'Alamo Square' && /home/i.test(u.toast) && o.errs.length === 0, 'a Home far from any street is left alone with one sentence, and the last start is kept');
  await o.ctx.close();
  o = await seeded(browser, server, view, { 'fogline:plan': { v: 4, dist: TARGET_MI * MI } }, () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'fogline:home') throw new Error('storage is full'); return set.call(this, k, v); }; });
  await o.ready(); const x = await tap(o.page);
  ok(x.btn === 'none' && !x.home && /could not be saved/i.test(x.toast) && x.field !== 'Home' && o.errs.length === 0, 'when the browser will not save it, Home is not set and one sentence says so');
  await o.ctx.close();
}

(async () => {
  const server = await serve(ROOT), browser = await launch();
  // one pass per line, so a build's pass can be added or taken out without touching its neighbours
  const only = (process.env.ONLY || '').split(',').filter(Boolean), want = (name) => !only.length || only.includes(name);
  try {
    if (want('run')) for (const w of Object.keys(VIEWS)) await run(+w, browser, server);
    if (want('share')) await share(browser, server);
    // both phone sizes: the 390 reference and the 440 phone in use; inset sizes are fixtures for each
    if (want('safeAreas')) await safeAreas(browser, server, 390, { top: 59, bottom: 34, left: 0, right: 0 });
    if (want('safeAreas')) await safeAreas(browser, server, 440, { top: 62, bottom: 34, left: 0, right: 0 });
    if (want('pageWidth')) await pageWidth(browser, server, 390);
    if (want('pageWidth')) await pageWidth(browser, server, 440);
    if (want('classics')) await classics(browser, server);
    if (want('startSearch')) await startSearch(browser, server, 390);
    if (want('startSearch')) await startSearch(browser, server, 1194);
    if (want('home')) await home(browser, server, 390);
    if (want('home')) await home(browser, server, 1194);
  } finally { await browser.close(); await server.close(); }
  const bad = server.hits.filter((h) => h.code !== 200);
  console.log('\n== requests');
  ok(server.hits.some((h) => h.url.startsWith(BASE + 'd/') && h.code === 200), 'the app fetched its data from d/ under ' + BASE);
  const got = (re) => server.hits.some((h) => h.code === 200 && h.url.startsWith(BASE) && re.test(h.url.slice(BASE.length)));
  ok(got(/^js\/engine\.js$/), 'the routing worker was started from js/engine.js');
  ok(got(/^vendor\/.*maplibre.*\.js$/) && got(/^vendor\/.*\.woff2$/), 'the map library and the fonts were served from vendor/');
  ok(got(/^icons\/.*\.png$/), 'the browser took its icon from icons/');
  ok(bad.length === 0, 'every request, the icon included, was answered under ' + BASE + (bad.length ? ': ' + bad.slice(0, 4).map((h) => h.code + ' ' + h.url).join(' | ') : ''));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
