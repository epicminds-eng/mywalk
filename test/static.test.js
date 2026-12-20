// Checks on the files themselves, no browser: node test/static.test.js   (ROOT=<dir> checks another copy)
// The app must be able to run with no network: everything it loads is in the repo, by relative URL, and the data folder matches the manifest.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
let fails = 0;
const ok = (c, msg) => { if (c) console.log('  ok  ', msg); else { fails++; console.log('  FAIL', msg); } };
const has = (rel) => fs.existsSync(path.join(ROOT, rel));

// every URL the page loads by itself: script src, link href, CSS url(), worker scripts. <a href> is a link for the walker to tap, not a load.
const loads = [];
for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) loads.push(m[1]);
for (const m of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)) loads.push(m[1]);
for (const m of html.matchAll(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/g)) if (!m[1].startsWith('data:') && !m[1].startsWith('#') && !m[1].includes('${')) loads.push(m[1]);
for (const m of html.matchAll(/new Worker\(\s*'([^']+)'/g)) loads.push(m[1]);
const outside = loads.filter((u) => /^(https?:)?\/\//.test(u)), rooted = loads.filter((u) => /^\/(?!\/)/.test(u));
const local = loads.filter((u) => !outside.includes(u) && !rooted.includes(u)).map((u) => u.split(/[?#]/)[0]);
ok(loads.length > 0, `index.html names ${loads.length} files to load`);
ok(outside.length === 0, 'nothing is loaded from another host' + (outside.length ? ': ' + outside.join(', ') : ''));
ok(rooted.length === 0, 'no URL starts at the site root, so the app works under /mywalk/' + (rooted.length ? ': ' + rooted.join(', ') : ''));
const missing = local.filter((u) => !has(u));
ok(missing.length === 0, 'every file the page names is in the repo' + (missing.length ? ': missing ' + missing.join(', ') : ''));

// the engine is one file, shared by the page's worker and the Node tests
ok(!/id="worker-src"/.test(html), 'index.html holds no inline copy of the engine');
ok(local.includes('js/engine.js') && has('js/engine.js'), 'the page starts its worker from js/engine.js');
let eng = null; try { eng = require(path.join(ROOT, 'js', 'engine.js')); } catch (e) { eng = null; }
ok(eng && typeof eng.loadGraph === 'function' && typeof eng.plan === 'function' && typeof eng.reroute === 'function', 'js/engine.js loads under Node with loadGraph, plan and reroute');

// vendored code keeps its licence beside it
const vend = local.filter((u) => u.startsWith('vendor/'));
const dirs = [...new Set(vend.map((u) => path.dirname(u)))];
ok(vend.some((u) => /maplibre/.test(u)) && vend.some((u) => /\.woff2$/.test(u)), 'the map library and the fonts come from vendor/');
const unlicensed = dirs.filter((d) => !fs.existsSync(path.join(ROOT, d)) || !fs.readdirSync(path.join(ROOT, d)).some((n) => /^licen[cs]e/i.test(n)));
ok(dirs.length > 0 && unlicensed.length === 0, 'each vendor folder carries a licence file' + (unlicensed.length ? ': none in ' + unlicensed.join(', ') : ''));
const fams = [...new Set(vend.filter((u) => /\.woff2$/.test(u)).map((u) => path.basename(u).replace(/-latin-.*$/, '')))];
const noLic = fams.filter((f) => !has(`vendor/barlow/LICENSE-${f}.txt`));
ok(fams.length > 0 && noLic.length === 0, `each font family (${fams.join(', ')}) has its own licence text` + (noLic.length ? ': missing for ' + noLic.join(', ') : ''));

// the data folder and the manifest agree in both directions
const man = JSON.parse((html.match(/window\.FOG_MANIFEST = (\{.*?\});\n/s) || [])[1] || 'null');
ok(!!man && !!man.files && Array.isArray(man.chunks) && Array.isArray(man.glyphs), 'index.html carries the data manifest');
if (man) {
  const named = [...Object.values(man.files), ...man.chunks.map((c) => `${man.dir}/c_${c}.wasm`), ...man.glyphs.map((g) => `${man.dir}/g_${g}.wasm`)];
  const gone = named.filter((f) => !has(f)), onDisk = has(man.dir) ? fs.readdirSync(path.join(ROOT, man.dir)).map((n) => `${man.dir}/${n}`) : [];
  const extra = onDisk.filter((f) => !named.includes(f));
  ok(named.length > 0 && gone.length === 0, `all ${named.length} data files the manifest names are in ${man.dir}/` + (gone.length ? ': missing ' + gone.slice(0, 5).join(', ') : ''));
  ok(onDisk.length > 0 && extra.length === 0, `${man.dir}/ holds nothing the manifest does not name` + (extra.length ? ': ' + extra.slice(0, 5).join(', ') : ''));
  const wrong = Object.entries(man.sizes || {}).filter(([f, n]) => !has(f) || fs.statSync(path.join(ROOT, f)).size !== n).map(([f]) => f);
  ok(Object.keys(man.sizes || {}).length > 0 && wrong.length === 0, 'the sizes the manifest gives match the files' + (wrong.length ? ': ' + wrong.join(', ') : ''));
}

// installable from the home screen: web manifest, icons drawn at the sizes they claim, iOS tags, theme colours tied to the page's own
const png = (rel) => { try { const b = fs.readFileSync(path.join(ROOT, rel)); return b.slice(1, 4).toString() === 'PNG' ? `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` : null; } catch (e) { return null; } };
const manHref = (html.match(/<link rel="manifest" href="([^"]+)"/) || [])[1];
let wm = null; try { wm = JSON.parse(fs.readFileSync(path.join(ROOT, manHref), 'utf8')); } catch (e) { wm = null; }
ok(!!wm && wm.name === 'MyWalk' && wm.display === 'standalone', 'the web manifest parses, is named MyWalk and opens standalone');
ok(!!wm && [wm.start_url, wm.scope].every((u) => typeof u === 'string' && !/^(\/|https?:)/.test(u)), 'the manifest start and scope are relative');
const icons = wm && Array.isArray(wm.icons) ? wm.icons : [];
ok(['192x192', '512x512'].every((sz) => icons.some((i) => i.sizes === sz && png(i.src) === sz)), 'the manifest icons at 192 and 512 are PNG files of the size they claim');
// the drawing reaches past the 80% safe circle, so a launcher that crops "maskable" icons would cut into it
ok(icons.length > 0 && icons.every((i) => !/maskable/.test(String(i.purpose || ''))), 'no manifest icon is declared maskable');
const fav = (html.match(/<link rel="icon"[^>]*href="([^"]+)"/) || [])[1];
ok(has('icons/icon.svg') && !!fav && icons.some((i) => i.src === fav) && !!png(fav), 'the favicon is one of the manifest\'s PNGs and the source drawing icons/icon.svg is in the repo');
const touch = (html.match(/<link rel="apple-touch-icon" href="([^"]+)"/) || [])[1];
ok(!!touch && png(touch) === '180x180', 'the apple-touch-icon is a 180 px PNG');
const bgs = [...html.matchAll(/^\s*--bg:\s*(#[0-9A-Fa-f]{6})/gm)].map((m) => m[1].toLowerCase());
const theme = (scheme) => ((html.match(new RegExp(`<meta name="theme-color" media="\\(prefers-color-scheme: ${scheme}\\)" content="([^"]+)"`)) || [])[1] || '').toLowerCase();
ok(bgs.length >= 2 && bgs[0] !== bgs[1] && theme('light') === bgs[0] && theme('dark') === bgs[1], 'the light and dark theme colours are the page\'s own two background colours');
ok(!!wm && String(wm.theme_color).toLowerCase() === bgs[0] && String(wm.background_color).toLowerCase() === bgs[0], 'the manifest colours match the light background');
ok(/<meta name="apple-mobile-web-app-capable" content="yes">/.test(html) && /<meta name="apple-mobile-web-app-title" content="MyWalk">/.test(html) && /<meta name="viewport" content="[^"]*viewport-fit=cover/.test(html), 'the iOS home-screen tags are present and the viewport covers the notch area');

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
