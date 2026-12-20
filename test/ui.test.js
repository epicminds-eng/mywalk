// UI assertions at 390 and 1194 wide: node test/ui.test.js
// ONLY=home,startSearch runs just the named passes (for a quick look or a mutant; the gate runs them all). WIDTH=390 with ONLY=walk runs that pass at one width.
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
// Landmarks and public street names only. "Start from my location" (v1.08) is not a search result and is left out of the rows here.
async function startSearch(browser, server, width) {
  console.log(`\n== start search (${width} wide)`);
  const { ctx, page, planned, errs } = await open(browser, server, VIEWS[width]);
  const type = async (q) => {
    await page.click('#in-start'); await page.fill('#in-start', q); await page.waitForTimeout(250);
    return page.evaluate(() => {
      const b = document.querySelector('#sugg'), p = document.querySelector('#panel').getBoundingClientRect(); if (!b) return { open: false, rows: [], none: false, hd: '' };
      const r = b.getBoundingClientRect(), n = b.querySelector('.none');
      return { open: true, rows: [...b.querySelectorAll('button:not([data-here])')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()), hd: (b.querySelector('.hd') || {}).textContent || '', none: !!n, pick: !!(n && n.querySelector('use[href="#i-pick"]')), noneIsButton: !!(n && n.closest('button')), whole: !n || [...n.querySelectorAll('span')].every((sp) => sp.scrollWidth <= sp.clientWidth + 1), inside: r.left >= p.left - 0.5 && r.right <= p.right + 0.5 && (!n || n.getBoundingClientRect().height > 0) };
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
  // punctuation (v1.09): a full stop or a comma is not part of a name, an apostrophe closes up, and a typed coordinate still works
  for (const q of ['123 market st.', '123 Market St,', '123, Market St.']) { const p = await type(q); ok(p.rows.length > 0 && p.rows.every((r) => /market/i.test(r)) && /no house numbers/i.test(p.hd), `"${q}" finds Market Street (${p.rows.length} rows)`); }
  const ms = await type('Market St.');
  ok(ms.rows.length > 0 && ms.rows.every((r) => /market/i.test(r)) && !/no house numbers/i.test(ms.hd), '"Market St." with no house number finds Market Street as an ordinary match');
  const fw = await type('fishermans wharf');
  ok(fw.rows.some((r) => /Fisherman.s Wharf/.test(r)), 'a name written with an apostrophe is found when typed without one');
  const co = await type('37.7955, -122.3937');
  ok(co.rows.length === 1 && /37\.7955/.test(co.rows[0]), 'a typed latitude and longitude still reads as one map point');
  const e = await type('');
  ok(e.rows.length > 0 && !e.none, 'an empty field still offers the popular starts and no note');
  const typed = '123 Market St'; await type(typed);
  if (await page.$('#sugg button:not([data-here])')) await page.click('#sugg button:not([data-here])');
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

// Where I am (v1.08): a locate button in the map buttons, a dot with an accuracy ring, follow on a second tap, and "Start from my location".
// The browser is handed a landmark as its position; no real position is ever read.
async function whereIAm(browser, server, width) {
  console.log(`\n== where I am (${width} wide)`);
  Object.assign(LANDMARK, { coit: [-122.4058, 37.8024] });
  const geo = (k, accuracy) => ({ longitude: LANDMARK[k][0], latitude: LANDMARK[k][1], accuracy: accuracy === undefined ? 40 : accuracy });
  const storage = { 'fogline:plan': { v: 4, dist: TARGET_MI * MI }, 'fogline:ui': { hint: true } };
  const counted = () => { const g = navigator.geolocation, w = g.watchPosition.bind(g), c = g.clearWatch.bind(g); window.__geo = { watch: 0, clear: 0 }; g.watchPosition = (...a) => { window.__geo.watch++; return w(...a); }; g.clearWatch = (id) => { window.__geo.clear++; return c(id); }; };
  const see = (page) => page.evaluate(() => {
    const b = document.querySelector('#bhere'), m = document.querySelector('.mk.here'), pin = document.querySelector('.mk.s'), mid = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
    const mw = document.querySelector('#mapwrap').getBoundingClientRect(), p = document.querySelector('#panel').getBoundingClientRect(), phone = matchMedia('(max-width: 820px)').matches, fit = document.querySelector('#bfit');
    const g = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    return { state: b ? b.dataset.state : null, pressed: b ? b.getAttribute('aria-pressed') : null, afterFit: !!b && b.previousElementSibling === fit && !!b.closest('#mapctl'), size: b ? mid(b) : null, fitSize: mid(fit), coarse: matchMedia('(pointer: coarse)').matches, tap: parseFloat(css('--tap')),
      dot: m ? mid(m) : null, ring: m ? m.querySelector('i').getBoundingClientRect().width : 0, pin: pin ? mid(pin) : null,
      want: phone ? { x: mw.left + mw.width / 2, y: mw.top + (mw.height - Math.min(p.height, mw.height * 0.6)) / 2 } : { x: p.right + (mw.right - p.right) / 2, y: mw.top + mw.height / 2 },
      geo: window.__geo || null, toast: document.querySelector('#toast').textContent, field: document.querySelector('#in-start').value, plan: g('fogline:plan'), cards: document.querySelectorAll('#cards .card').length, here: css('--here'), bg: css('--bg') };
  });
  const until = async (page, f, ms) => { const t0 = Date.now(); let s; while (Date.now() - t0 < (ms || 10000)) { s = await see(page); if (f(s)) return s; await page.waitForTimeout(200); } return s; };
  const near = (a, b, px) => !!a && !!b && Math.abs(a.x - b.x) <= px && Math.abs(a.y - b.y) <= px;

  let o = await seeded(browser, server, Object.assign({}, VIEWS[width], { geolocation: geo('ferry'), permissions: ['geolocation'] }), storage, counted);
  if (!await o.ready() || !(await see(o.page)).state) { ok(false, 'the page planned its first routes and has a locate button'); await o.ctx.close(); return; }
  const page = o.page, a = await see(page);
  ok(a.afterFit && a.state === 'idle' && a.pressed === 'false' && !a.dot && (a.coarse ? a.size.w >= a.tap && a.size.h >= a.tap : a.size.w === a.fitSize.w && a.size.h === a.fitSize.h), 'the locate button sits in the map buttons straight after "fit", idle, the size of its neighbours, and no dot shows');
  await page.emulateMedia({ colorScheme: 'dark' }); const dark = await see(page); await page.emulateMedia({ colorScheme: 'light' });
  ok(!!a.here && !!dark.here && a.here !== dark.here && a.here !== a.bg && dark.here !== dark.bg, `the dot has its own colour in the light and the dark theme (${a.here}, ${dark.here})`);

  await page.click('#bhere'); const b = await until(page, (s) => s.state === 'on' && !!s.dot); await page.waitForTimeout(900); const b2 = await see(page);
  ok(b.state === 'on' && near(b2.dot, b2.want, 40) && b2.pressed === 'false', `one tap shows the dot and centres the map on it in the part the sheet leaves showing (dot ${b2.dot ? Math.round(b2.dot.x) + ',' + Math.round(b2.dot.y) : 'none'}, wanted ${Math.round(b2.want.x)},${Math.round(b2.want.y)})`);
  ok(b2.ring > 20 && b2.ring < 90, `a ring shows how rough the fix is, drawn to the map's scale (${Math.round(b2.ring)} px for 40 m)`);
  await shot(page, `here-${width}.png`);
  await o.ctx.setGeolocation(geo('coit')); await until(page, (s) => !!s.dot && !near(s.dot, b2.dot, 25), 8000);
  await page.waitForTimeout(1200); const c = await see(page); // read again once any map movement would have finished
  ok(c.state === 'on' && !!c.dot && !near(c.dot, b2.dot, 25) && near(c.pin, b2.pin, 2), 'while only showing, the dot moves with the phone and the map stays where it was (the browser reports "position unavailable" between the two fixes; the dot must survive that)');
  await page.click('#bhere'); const d = await until(page, (s) => s.pressed === 'true' && near(s.dot, s.want, 40), 8000);
  await o.ctx.setGeolocation(geo('ferry')); await page.waitForTimeout(700); const e = await until(page, (s) => near(s.dot, s.want, 40) && !near(s.pin, d.pin, 25), 8000);
  ok(d.pressed === 'true' && near(d.dot, d.want, 40) && near(e.dot, e.want, 40) && !near(e.pin, d.pin, 25), 'a second tap follows: the map re-centres on the dot each time the phone moves');
  const mx = Math.round(e.want.x), my = Math.round(e.want.y) - 60;
  await page.mouse.move(mx, my); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(mx - i * 12, my - i * 6); await page.mouse.up();
  const f = await until(page, (s) => s.pressed === 'false', 5000);
  ok(f.state === 'on' && f.pressed === 'false' && !!f.dot, 'dragging the map stops the following and keeps the dot');
  await page.click('#bhere'); await until(page, (s) => s.pressed === 'true', 5000); await page.click('#bhere'); const g = await until(page, (s) => s.state === 'idle', 5000);
  ok(g.state === 'idle' && !g.dot && g.geo && g.geo.watch >= 1 && g.geo.clear === g.geo.watch, `a tap while following puts the dot away and stops asking the phone where it is (${g.geo ? g.geo.watch + ' started, ' + g.geo.clear + ' stopped' : 'not counted'})`);

  await page.click('#in-start'); await page.waitForSelector('#sugg', { timeout: 5000 }).catch(() => {});
  const lead = await page.evaluate(() => { const first = document.querySelector('#sugg > *'); return { here: !!first && first.matches('button[data-here]'), text: first ? first.textContent.trim() : '' }; });
  if (lead.here) await page.click('#sugg [data-here]');
  const h = await until(page, (s) => s.field === 'My location', 10000); await page.waitForTimeout(600); const h2 = await see(page);
  ok(lead.here && /^Start from my location$/.test(lead.text), '"Start from my location" is the first thing in the start field\'s box');
  ok(h.field === 'My location' && metres(h2.plan && h2.plan.start, ...LANDMARK.ferry) < 300 && h2.plan.start.label === 'My location', 'picking it starts the walk at the phone\'s position under the label "My location", never a street name');
  await o.ready();
  await page.click('#in-start'); await page.fill('#in-start', 'market str'); await page.waitForTimeout(250); await page.keyboard.press('Enter');
  const k = await until(page, (s) => s.field !== 'market str' && s.field !== 'My location', 10000);
  ok(/market street/i.test(k.field), `Return picks the first place found, never "Start from my location" by itself ("${k.field}")`);
  await o.ready();
  await page.keyboard.press('Escape'); await page.waitForTimeout(250); // close any box left open, so it cannot sit over the button
  await page.click('#addstop'); await page.waitForSelector('#sugg', { timeout: 5000 }).catch(() => {});
  const via = await page.evaluate(() => ({ rows: document.querySelectorAll('#sugg button').length, here: document.querySelectorAll('#sugg [data-here]').length }));
  ok(via.rows > 0 && via.here === 0, 'a stop along the way is not offered "Start from my location"');
  ok(o.errs.length === 0, 'showing, following and starting from the position log no error' + (o.errs.length ? ': ' + o.errs[0] : ''));
  await o.ctx.close();

  // location refused, no fix, and a fix too rough to use: each is one sentence, and planning carries on
  const fake = (code, acc) => `(() => { const err = (ok, bad) => setTimeout(() => (${code} ? bad && bad({ code: ${code}, message: 'test' }) : ok({ coords: { latitude: ${LANDMARK.ferry[1]}, longitude: ${LANDMARK.ferry[0]}, accuracy: ${acc || 0} } })), 30); Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { watchPosition: (ok, bad) => { err(ok, bad); return 7; }, getCurrentPosition: err, clearWatch: () => {} } }); })()`;
  o = await seeded(browser, server, VIEWS[width], storage, fake(1)); await o.ready(); const before = (await see(o.page)).field;
  await o.page.click('#bhere'); const r1 = await until(o.page, (s) => /Location is off/.test(s.toast), 5000);
  await o.page.click('#in-start'); await o.page.click('#sugg [data-here]').catch(() => {}); await o.page.waitForTimeout(500); const r2 = await see(o.page);
  ok(/Location is off/.test(r1.toast) && r1.state === 'idle' && !r1.dot && r1.cards > 0 && r2.field === before && o.errs.length === 0, 'with location refused, one sentence says so, the button goes back to idle, the start is untouched and the routes stay');
  await o.ctx.close();
  o = await seeded(browser, server, VIEWS[width], storage, fake(3)); await o.ready();
  await o.page.click('#bhere'); const n1 = await until(o.page, (s) => /No location fix/.test(s.toast), 5000);
  ok(/No location fix/.test(n1.toast) && n1.state === 'idle' && !n1.dot && o.errs.length === 0, 'with no fix to be had, a different sentence says so and the button goes back to idle');
  await o.ctx.close();
  o = await seeded(browser, server, VIEWS[width], storage, fake(0, 500)); await o.ready(); const was = (await see(o.page)).field;
  await o.page.click('#in-start'); await o.page.click('#sugg [data-here]').catch(() => {}); const q = await until(o.page, (s) => /500 m/.test(s.toast), 5000);
  ok(/only good to about 500 m/.test(q.toast) && q.field === was, 'a fix good only to 500 m is refused as a start, with the figure in the sentence');
  await o.ctx.close();
}

// Start walk / End walk (v1.10): one button in the selected route's pane that swaps in place. A walk in progress is kept on the device,
// turns the dot and follow on, keeps the screen awake where it can, holds the plan still, and ends by two taps, on arrival, or once it
// has run to twice its planned time. The browser is handed points along the planned route as its position, the screen lock is a stand-in,
// and the clock is moved, never waited on.
async function walk(browser, server, width) {
  console.log(`\n== walk (${width} wide)`);
  const NOLOCK = "MyWalk can't keep the screen awake on this phone. It will lock on its usual timer.";
  const rig = (geo, lock, extra) => `(() => {
    const subs = new Map(); let id = 0; window.__geo = { watch: 0, clear: 0 };
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
      watchPosition(ok, bad) { window.__geo.watch++; const k = ++id; subs.set(k, ok); const code = ${geo === 'refused' ? 1 : geo === 'nofix' ? 3 : 0}; if (code) setTimeout(() => bad && bad({ code, message: 'test' }), 30); return k; },
      getCurrentPosition(ok, bad) { if (bad) bad({ code: 2, message: 'test' }); }, clearWatch(k) { window.__geo.clear++; subs.delete(k); } } });
    window.__fix = (lon, lat, acc) => { for (const f of [...subs.values()]) f({ coords: { longitude: lon, latitude: lat, accuracy: acc === undefined ? 10 : acc } }); };
    const real = Date.now.bind(Date); window.__skew = 0; window.__real = real; Date.now = () => real() + window.__skew;
    // leaving a page renews the app's last-used stamp, so "away for two hours" is set here, as the next page starts
    try { if (localStorage.getItem('test:away')) { localStorage.removeItem('test:away'); localStorage.setItem('fogline:seen', JSON.stringify(real() - 120 * 60000)); } } catch (e) {}
    window.__lock = { req: 0, rel: 0, held: [] };
    Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => (${lock === 'missing'} ? undefined : { request: async () => { window.__lock.req++; if (${lock === 'refused'}) throw new DOMException('refused', 'NotAllowedError'); const t = new EventTarget(); t.release = async () => { if (t.done) return; t.done = true; window.__lock.rel++; t.dispatchEvent(new Event('release')); }; window.__lock.held.push(t); return t; } }) });
    window.__plans = 0; const pm = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { if (m && m.t === 'plan') window.__plans++; return pm.call(this, m, ...r); };
    ${extra || ''}
  })()`;
  const see = (page) => page.evaluate(() => {
    const g = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, $ = (s) => document.querySelector(s);
    const pane = $('#detail .pane'), wb = $('#detail [data-act="walk"]'), ex = $('#detail [data-act="export"]'), wide = pane ? [...pane.querySelectorAll('.btn.wide')] : [], bh = $('#bhere'), line = $('#detail [data-walk-line]'), note = $('#detail [data-walk-note]'), sel = $('#cards .card.sel'), turns = $('#detail [data-tab="cues"]');
    const probe = document.createElement('i'); probe.style.background = 'var(--here)'; document.body.append(probe); const blue = getComputedStyle(probe).backgroundColor; probe.remove();
    const w = g('fogline:walk'), rt = w && w.route, mw = $('#mapwrap').getBoundingClientRect(), p = $('#panel').getBoundingClientRect(), phone = matchMedia('(max-width: 820px)').matches, areas = ['#where', '#targetsec', '#cards', '.rhead'];
    return { btn: wb ? wb.dataset.walk : null, text: wb ? wb.textContent.trim() : '', count: document.querySelectorAll('[data-act="walk"]').length, first: !!wb && wide[0] === wb, exportNext: !!wb && !!ex && wide[wide.indexOf(wb) + 1] === ex,
      line: line ? line.textContent : '', peek: ($('#peek span') || { textContent: '' }).textContent, note: note ? note.textContent.trim() : '', noteAfter: !!note && !!wb && wb.nextElementSibling === note,
      here: bh.dataset.state, pressed: bh.getAttribute('aria-pressed'), title: bh.title, solid: getComputedStyle(bh).backgroundColor === blue, dot: !!$('.mk.here'),
      rec: w ? { startedAt: w.startedAt, planned: w.planned, dist: w.dist, route: !!(rt && rt.xs && rt.ds && rt.cues), start: w.plan && w.plan.start ? w.plan.start.label : '', bytes: JSON.stringify(w).length } : null, prog: g('fogline:walkp'),
      geo: window.__geo, lock: { req: window.__lock.req, rel: window.__lock.rel }, plans: window.__plans, real: window.__real(),
      toast: $('#toast').textContent, field: $('#in-start').value, cards: document.querySelectorAll('#cards .card').length, card: sel ? sel.textContent.replace(/\s+/g, ' ').trim().replace(/^[A-Z] /, '') : '', colour: pane ? pane.style.getPropertyValue('--c') : '', turns: turns ? turns.textContent.trim() : '',
      held: areas.every((s) => $(s).inert === true), free: areas.every((s) => !$(s).inert), shape: ($('#shape button[aria-pressed="true"]') || { dataset: {} }).dataset.shape, slider: $('#tslider').value, home: g('fogline:home'), sideways: document.documentElement.scrollWidth > window.innerWidth,
      map: phone ? { x: mw.left + mw.width / 2, y: mw.top + (mw.height - Math.min(p.height, mw.height * 0.6)) / 2 - 70 } : { x: p.right + (mw.right - p.right) / 2, y: mw.top + mw.height / 2 - 70 } };
  });
  const until = async (page, f, ms) => { const t0 = Date.now(); let s; while (Date.now() - t0 < (ms || 10000)) { s = await see(page); if (f(s)) return s; await page.waitForTimeout(200); } return s; };
  // a point on the walked route, read from the record the app itself stored: "fr" of the way along and "off" metres north of there
  const POINT = `(fr, off) => { const rt = JSON.parse(localStorage.getItem('fogline:walk')).route, xs = rt.xs.a, ys = rt.ys.a, ds = rt.ds.a, n = ds.length, d = Math.max(0, Math.min(ds[n - 1], fr * ds[n - 1])); let i = 0; while (i < n - 2 && ds[i + 1] < d) i++; const t = ds[i + 1] > ds[i] ? (d - ds[i]) / (ds[i + 1] - ds[i]) : 0; return [(xs[i] + t * (xs[i + 1] - xs[i])) / 1e5, (ys[i] + t * (ys[i + 1] - ys[i])) / 1e5 + (off || 0) / 110540]; }`;
  const fixAt = async (page, fr, off, acc) => { await page.evaluate(`(() => { try { const p = (${POINT})(${fr}, ${off || 0}); window.__fix(p[0], p[1], ${acc === undefined ? 10 : acc}); } catch (e) {} })()`); await page.waitForTimeout(200); return see(page); };
  // walk it: a fix every 60 m from one fraction of the route to another
  const stride = async (page, from, to) => { await page.evaluate(`(() => { try { const at = ${POINT}, L = JSON.parse(localStorage.getItem('fogline:walk')).route.ds.a.slice(-1)[0]; for (let d = ${from} * L; d < ${to} * L; d += 60) { const p = at(d / L, 0); window.__fix(p[0], p[1], 10); } const p = at(${to}, 0); window.__fix(p[0], p[1], 10); } catch (e) {} })()`); await page.waitForTimeout(250); return see(page); };
  // move the page's clock so that the walk has been going for this long
  const elapse = (page, ms) => page.evaluate((ms) => { try { window.__skew = JSON.parse(localStorage.getItem('fogline:walk')).startedAt + ms - window.__real(); } catch (e) {} }, ms);
  const backdate = (page, ms) => page.evaluate((ms) => { try { const w = JSON.parse(localStorage.getItem('fogline:walk')); w.startedAt = window.__real() - ms; localStorage.setItem('fogline:walk', JSON.stringify(w)); } catch (e) {} localStorage.setItem('test:away', '1'); }, ms);
  const back = async (page) => { await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(900); return see(page); };
  const tap = async (page) => { if (await page.$('#detail [data-act="walk"]')) { await page.click('#detail [data-act="walk"]'); await page.waitForTimeout(350); } return see(page); }; // no button: the assertions below say so
  const poke = async (page, sel, fx) => { const b = await page.evaluate((sel) => { const e = document.querySelector(sel); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, sel); await page.waitForTimeout(250); await page.mouse.click(b.x + b.w * (fx === undefined ? 0.5 : fx), b.y + b.h / 2); await page.waitForTimeout(350); return see(page); };
  const storage = { 'fogline:home': { lon: LANDMARK.ferry[0], lat: LANDMARK.ferry[1] }, 'fogline:seen': { minutesAgo: 0 }, 'fogline:plan': { v: 4, dist: TARGET_MI * MI, start: spot('alamo', 'Alamo Square') }, 'fogline:ui': { hint: true } };
  const view = VIEWS[width], WALKING = /^Walking · [\d.]+ mi$/, ALONG = /^Walking · ([\d.]+) of ([\d.]+) mi$/, miles = (s) => { const m = ALONG.exec(s.line); return m ? +m[1] * MI : NaN; }, hw = (s) => (s.prog ? s.prog.hw : NaN), far = (s) => (s.rec ? s.rec.dist : NaN); // NaN when the walk has gone, so a comparison fails instead of the test stopping

  // ---- start, follow, the held plan, the way back to following, progress, restore at launch, arrival
  let o = await seeded(browser, server, view, storage, rig('ok', 'ok'));
  if (!await o.ready() || (await see(o.page)).btn === null) { ok(false, 'the page planned its first routes and the selected route has a walk button'); await o.ctx.close(); return; }
  let page = o.page;
  if ((await see(page)).cards > 1) { await page.click('#cards .card:nth-child(2)'); await page.waitForTimeout(500); } // not the first route, so a restore that renames or recolours shows
  const a = await see(page);
  ok(a.btn === 'off' && a.text === 'Start walk' && a.count === 1 && a.first && a.exportNext && !/^Walking/.test(a.peek) && a.free && !a.rec, 'the selected route\'s pane leads with one "Start walk" button, the export button straight after it, and nothing is walking');
  const s1 = await tap(page);
  ok(s1.btn === 'on' && s1.text === 'End walk' && s1.count === 1 && s1.first && s1.exportNext, 'tapping it swaps the same button to "End walk" in place');
  ok(WALKING.test(s1.line) && s1.peek === s1.line, `the walking state shows above the button and in the collapsed sheet's summary line ("${s1.peek}")`);
  ok(!!s1.rec && s1.rec.route && s1.rec.start === 'Alamo Square' && Math.abs(s1.rec.startedAt - s1.real) < 20000 && s1.rec.planned > 0 && s1.rec.dist > 0 && s1.rec.bytes < 100000 && !!s1.prog, `the walk is kept on the device: the whole route, its plan, when it began and its planned time (${s1.rec ? Math.round(s1.rec.bytes / 1024) : '?'} KB)`);
  ok(s1.here === 'wait' && s1.geo.watch === 1, 'starting a walk asks the phone where it is without a tap on the arrow');
  ok(s1.lock.req === 1 && s1.note === '', 'starting a walk asks for the screen to stay awake, and says nothing when the phone agrees');
  ok(s1.plans === a.plans, 'starting a walk plans nothing');
  const s2 = await fixAt(page, 0); const s3 = await until(page, (s) => s.dot && s.pressed === 'true', 5000);
  ok(s3.dot && s3.here === 'follow' && s3.pressed === 'true', 'the first fix shows the dot and follows it');
  ok(s3.btn === 'on' && ALONG.test(s3.line) && miles(s3) < 80 && s3.peek === s3.line, `standing at the door of a loop does not end it; the line now counts from there ("${s3.line}")`);
  await shot(page, `walk-${width}.png`);

  const h1 = await poke(page, '#shape [data-shape="outback"]');
  ok(s3.held && h1.shape === a.shape && h1.toast === 'End the walk to change the plan.' && h1.plans === a.plans && h1.btn === 'on', 'while walking the plan is held: a tap on the walk shape changes nothing and one sentence says why');
  const h2 = await poke(page, '#tslider', 0.9);
  ok(h2.slider === a.slider && h2.plans === a.plans && h2.btn === 'on', 'a brush against the distance slider changes nothing');
  const h3 = await poke(page, '#cards .card:not(.sel)');
  ok(h3.card === a.card && h3.btn === 'on' && h3.plans === a.plans, 'a tap on another route\'s card does not switch routes');

  const f0 = await until(page, (s) => s.pressed === 'true', 3000);
  await page.mouse.move(f0.map.x, f0.map.y); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(f0.map.x - i * 10, f0.map.y - i * 5); await page.mouse.up();
  await until(page, (s) => s.here === 'on', 5000); await page.waitForTimeout(500); const f1 = await see(page); // read once the button's colour has settled
  ok(!f0.solid && f1.here === 'on' && f1.dot && f1.solid && f1.title === 'Follow me again' && /Tap the blue arrow/.test(f1.toast), 'dragging the map during a walk turns the locate button solid blue, names it "Follow me again" and says so once');
  await shot(page, `walk-moved-${width}.png`);
  await page.click('#bhere'); await until(page, (s) => s.pressed === 'true', 5000); await page.waitForTimeout(500); const f2 = await see(page); // read once the button's colour has settled
  await page.click('#bhere'); await page.waitForTimeout(400); const f3 = await see(page);
  ok(f2.pressed === 'true' && !f2.solid && f3.here === 'on' && f3.dot && f3.geo.clear === 0, 'one tap follows again; another only stops following: during a walk the button never puts the dot away');
  await page.click('#bhere'); await until(page, (s) => s.pressed === 'true', 5000); await page.click('#bfit'); await until(page, (s) => s.here === 'on', 5000); await page.waitForTimeout(500); const f4 = await see(page);
  ok(f4.here === 'on' && f4.solid, 'fitting the route to the screen leaves follow as a drag does, so the next fix does not pull the map back');
  await page.click('#bhere'); await until(page, (s) => s.pressed === 'true', 5000);

  const p1 = await stride(page, 0, 0.3);
  ok(Math.abs(hw(p1) - 0.3 * far(p1)) < 60 && Math.abs(miles(p1) - hw(p1)) < 0.06 * MI && p1.peek === p1.line, `walking 30% of the way moves the mark there ("${p1.line}")`);
  const p2 = await fixAt(page, 0);
  ok(p2.btn === 'on' && Math.abs(hw(p2) - hw(p1)) < 1, 'a fix back at the door does not read as the finish: the mark stays and the walk goes on');
  const p3 = await fixAt(page, 0.85);
  ok(p3.btn === 'on' && Math.abs(hw(p3) - hw(p1)) < 1, 'a fix far ahead on the route does not carry the mark with it');

  let late = null; await page.route(/pois\.wasm/, (route) => { late = route; }); // the place names are held back until the walk is on screen again
  await page.evaluate(() => localStorage.setItem('test:away', '1'));
  await page.reload({ waitUntil: 'domcontentloaded' }); const r1 = await until(page, (s) => s.btn === 'on' || s.btn === 'off', 120000);
  ok(r1.btn === 'on' && r1.text === 'End walk' && !!r1.rec && !!p3.rec && r1.rec.startedAt === p3.rec.startedAt, 'a relaunch finds the walk still on');
  ok(r1.field === 'Alamo Square' && !!r1.home, `a relaunch two hours later does not open on Home: the walk's own start stays ("${r1.field}")`);
  ok(r1.plans === 0 && r1.cards === 1 && r1.card === a.card && r1.colour === a.colour && r1.turns === a.turns && r1.turns !== '', `the walked route comes back as it was, name, colour and turns, and nothing is planned (${r1.plans} plans sent)`);
  ok(r1.here === 'wait' && r1.geo.watch === 1 && r1.lock.req === 1 && r1.held && WALKING.test(r1.line), 'the relaunch asks for the position and the screen lock again and holds the plan');
  if (late) await late.continue(); await page.unroute(/pois\.wasm/); await page.waitForTimeout(1500); const r1b = await see(page);
  ok(!!late && r1b.card === a.card && r1b.colour === a.colour && r1b.btn === 'on', 'place names that arrive after the walk is back on screen do not rename or recolour it');
  const r2 = await fixAt(page, 0.3);
  ok(Math.abs(hw(r2) - hw(p1)) < 1 && ALONG.test(r2.line) && Math.abs(miles(r2) - hw(p1)) < 0.06 * MI, `the mark is where it was before the relaunch ("${r2.line}")`);
  await page.evaluate(() => localStorage.setItem('fogline:seen', JSON.stringify(window.__real() - 31 * 60000))); const r3 = await back(page);
  ok(r3.field === 'Alamo Square' && r3.btn === 'on' && r3.plans === 0, 'coming back to the app after half an hour mid-walk does not reset the start to Home or plan again');
  await page.evaluate(() => { const h = window.__lock.held; if (h.length) h[h.length - 1].release(); }); const r4 = await until(page, (s) => s.lock.req === r3.lock.req + 1, 4000);
  ok(r4.lock.req === r3.lock.req + 1, 'when the phone lets the screen lock go, the walk asks for it again');

  await stride(page, 0.3, 0.79); const e1 = await fixAt(page, 1);
  ok(e1.btn === 'on' && hw(e1) < 0.8 * far(e1), 'at the finish with 79% of the route covered the walk does not end');
  await stride(page, 0.79, 0.805); const e2 = await fixAt(page, 1, 26), e3 = await fixAt(page, 1, 0, 80);
  ok(e2.btn === 'on' && hw(e2) >= 0.8 * far(e2), 'with 80% covered, a fix 26 m from the finish does not end it');
  ok(e3.btn === 'on', 'nor does a fix at the finish that is only good to 80 m');
  await fixAt(page, 1, 24); const e4 = await until(page, (s) => s.btn === 'off', 4000);
  ok(e4.btn === 'off' && e4.text === 'Start walk' && /^You've arrived\. Walk ended after /.test(e4.toast), `a fix 24 m from the finish ends the walk and says so ("${e4.toast}")`);
  ok(!e4.rec && !e4.prog && e4.lock.rel === e3.lock.rel + 1 && e4.here === 'idle' && !e4.dot && e4.geo.clear === e4.geo.watch && e4.free, 'ending forgets the walk, lets the screen lock go, puts the dot away and frees the plan');
  ok(e4.cards >= 1 && e4.field === 'Alamo Square' && e4.plans === 0 && !/^Walking/.test(e4.peek), 'the route and its plan stay on screen afterwards, and nothing is planned');
  ok(o.errs.length === 0 && !e4.sideways, 'a walk from start to arrival logs no error and the page stays its own width' + (o.errs.length ? ': ' + o.errs[0] : ''));
  await o.ctx.close();

  // ---- ending by two taps, a dot that was already on, the two time rules, the backstop on return and at launch
  o = await seeded(browser, server, view, storage, rig('ok', 'ok')); await o.ready(); page = o.page;
  await page.click('#bhere'); await page.waitForTimeout(200); await page.evaluate((p) => window.__fix(p[0], p[1], 10), LANDMARK.alamo); await until(page, (s) => s.here === 'on', 5000);
  const t1 = await tap(page);
  ok(t1.btn === 'on' && t1.here === 'follow' && t1.pressed === 'true' && t1.geo.watch === 1, 'with the dot already showing, starting a walk goes straight to following it');
  const t2 = await tap(page); await fixAt(page, 0); const t3 = await see(page);
  ok(t2.btn === 'armed' && t2.text === 'Tap again to end' && !!t2.rec && t3.btn === 'armed' && t3.text === 'Tap again to end', 'one tap on "End walk" does not end it; it asks for a second, and a fix arriving in between does not undo the first');
  const t4 = await tap(page);
  ok(t4.btn === 'off' && !t4.rec && !/arrived/.test(t4.toast) && t4.lock.rel === 1, 'the second tap ends the walk');
  ok(t4.here !== 'idle' && t4.dot && t4.geo.clear === 0, 'a dot that was on before the walk stays on after it');
  await tap(page); const t5 = await tap(page); await page.waitForTimeout(4400); const t6 = await see(page);
  ok(t5.btn === 'armed' && t6.btn === 'on' && t6.text === 'End walk' && !!t6.rec, 'a single tap left alone goes back to "End walk" and the walk carries on');

  const half = (t6.rec ? t6.rec.planned : 0) * 500, fr = 0.06, m1 = await stride(page, 0, fr);
  ok(half > 0 && !!m1.prog && m1.prog.left === true && hw(m1) < 0.2 * far(m1), 'fixture: a short way out, the start has been left and little of the route is covered');
  // each time the clock is moved, a fix where the walker last was comes first: the mark then has no time to catch up, and only the time rule can end the walk
  await elapse(page, half - 60000); await fixAt(page, fr); const m2 = await fixAt(page, 1);
  ok(m2.btn === 'on' && hw(m2) < 0.8 * far(m2), 'back at the finish a minute short of half the planned time, with little of the route covered, the walk does not end');
  await elapse(page, half + 60000); await fixAt(page, fr); await fixAt(page, 1); const m3 = await until(page, (s) => s.btn === 'off', 4000);
  ok(m3.btn === 'off' && /^You've arrived\./.test(m3.toast), 'a minute past half the planned time it does: a walk cut short ends at the door');
  const n1 = await tap(page); await elapse(page, half + 60000); const n2 = await fixAt(page, 0);
  ok(n1.btn === 'on' && n2.btn === 'on' && !!n2.prog && n2.prog.left === false, 'standing at the door for over half the planned time without ever leaving does not end it');
  await elapse(page, 4 * half - 60000); const b1 = await back(page);
  ok(b1.btn === 'on' && b1.field === 'Alamo Square', 'coming back a minute short of twice the planned time, the walk is still on');
  await elapse(page, 4 * half + 60000); await page.evaluate(() => localStorage.setItem('fogline:seen', JSON.stringify(Date.now() - 120 * 60000))); const b2 = await back(page); // and the app was last used two hours before that, by the page's clock
  ok(b2.btn === 'off' && !b2.rec && /twice its planned time/.test(b2.toast) && b2.field === 'Alamo Square' && b2.cards >= 1, 'coming back a minute past it, the walk has ended itself, says so, and keeps its plan instead of opening on Home');

  await page.evaluate(() => { window.__skew = 0; }); const l0 = await tap(page);
  await backdate(page, 4 * half - 60000); await page.reload({ waitUntil: 'domcontentloaded' }); const l1 = await until(page, (s) => s.btn === 'on' || s.btn === 'off', 120000);
  ok(l0.btn === 'on' && l1.btn === 'on' && l1.field === 'Alamo Square', 'launched a minute short of twice the planned time, the walk is restored');
  await backdate(page, 4 * half + 60000); await page.reload({ waitUntil: 'domcontentloaded' }); await o.ready(); const l2 = await see(page);
  ok(l2.btn === 'off' && !l2.rec && !l2.prog && /twice its planned time/.test(l2.toast), 'launched a minute past it, the walk has ended itself and says so');
  ok(l2.field === 'Alamo Square' && l2.plans >= 1 && l2.cards >= 1 && l2.free && l2.here === 'idle', `that launch keeps the walk's plan and plans from it, instead of opening on Home ("${l2.field}")`);
  await page.evaluate(() => localStorage.setItem('fogline:walk', JSON.stringify({ junk: 1 }))); await page.reload({ waitUntil: 'domcontentloaded' }); await o.ready(); const l3 = await see(page);
  ok(l3.btn === 'off' && !l3.rec && l3.cards >= 1 && o.errs.length === 0, 'a walk record that cannot be read is dropped without an error' + (o.errs.length ? ': ' + o.errs[0] : ''));
  await o.ctx.close();

  // ---- location refused, no fix yet, a phone that will not keep the screen awake, storage that will not save
  o = await seeded(browser, server, view, storage, rig('refused', 'refused')); await o.ready();
  await tap(o.page); const d1 = await until(o.page, (s) => /Location is off/.test(s.toast), 4000);
  ok(d1.btn === 'on' && !!d1.rec && d1.here === 'idle' && !d1.dot && /Location is off/.test(d1.toast), 'with location refused the walk still starts, with one sentence and no dot');
  ok(d1.note === NOLOCK && d1.noteAfter && d1.lock.req >= 1, 'when the phone refuses to keep the screen awake, one line under "End walk" says so in these words');
  await tap(o.page); const d2 = await tap(o.page);
  ok(d2.btn === 'off' && d2.note === '' && o.errs.length === 0, 'that walk ends by two taps like any other, and the line goes with it' + (o.errs.length ? ': ' + o.errs[0] : ''));
  await o.ctx.close();
  o = await seeded(browser, server, view, storage, rig('nofix', 'missing')); await o.ready();
  await tap(o.page); await o.page.waitForTimeout(500); const q1 = await see(o.page);
  ok(q1.btn === 'on' && q1.here === 'wait' && q1.geo.clear === 0, 'with no fix to be had yet, the walk starts and keeps listening for one');
  ok(q1.note === NOLOCK, 'a phone with no screen lock to ask for gets the same line');
  await fixAt(o.page, 0); const q2 = await until(o.page, (s) => s.pressed === 'true', 4000);
  ok(q2.dot && q2.pressed === 'true' && o.errs.length === 0, 'when the fix does come, the dot shows and is followed');
  await o.ctx.close();
  o = await seeded(browser, server, view, storage, rig('ok', 'ok', `const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'fogline:walk') throw new Error('storage is full'); return set.call(this, k, v); };`)); await o.ready();
  const x1 = await tap(o.page);
  ok(x1.btn === 'off' && x1.text === 'Start walk' && !x1.rec && !x1.prog && /was not started/.test(x1.toast) && x1.here === 'idle' && x1.geo.watch === 0 && x1.free && o.errs.length === 0, 'when the browser will not save the walk, it is not started and one sentence says so');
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
    if (want('whereIAm')) await whereIAm(browser, server, 390);
    if (want('whereIAm')) await whereIAm(browser, server, 1194);
    for (const w of [390, 1194]) if (want('walk') && (!process.env.WIDTH || +process.env.WIDTH === w)) await walk(browser, server, w);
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
