// The walking engine on the real Bay Area network: node test/real.test.js   (ROOT=<dir> tests another copy)
// Gunzips d/graph.wasm and runs the checks docs/SPEC.md lists for Build 1. Thresholds are the spec's own except where a ruling is noted beside the line.
// A red line is reported to Chad with its numbers. It is never fixed by tuning the engine or loosening the line.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
const MI = 1609.344;
let fails = 0;
const ok = (c, msg) => { if (c) console.log('  ok  ', msg); else { fails++; console.log('  FAIL', msg); } };
const stop = (msg) => { console.log('  FAIL ' + msg + '\nNothing was tested.'); process.exit(1); };

const gz = path.join(ROOT, 'd', 'graph.wasm');
if (!fs.existsSync(gz)) stop('d/graph.wasm is missing');
const eng = require(path.join(ROOT, 'js', 'engine.js'));
let raw; try { raw = zlib.gunzipSync(fs.readFileSync(gz)); } catch (e) { stop('d/graph.wasm did not gunzip: ' + e.message); }
const info = eng.loadGraph(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), G = eng.G;
if (!info.ne || !info.nv) stop('the graph loaded with no edges');
console.log(`network: ${info.nv} junctions, ${info.ne} edges, ${Math.round(info.km)} km`);

// ---- edge classes and direction bits (reported; the spec asks for the numbers)
const cls = new Array(16).fill(0); let noDir = 0;
for (let e = 0; e < G.NE; e++) { const a = G.eattr[e]; cls[a & 15]++; if (!((a >> 9) & 1) && !((a >> 10) & 1)) noDir++; }
console.log('edges per class: ' + cls.map((n, i) => (n ? `${i}:${n}` : '')).filter(Boolean).join('  '));
console.log(`edges with both direction bits clear: ${noDir}`);

const walker = { flatKmh: 3 * 1.609344 }; // a 3 mph walker
const plan = async (profile, req) => { eng.setProfile(profile); const msgs = []; await eng.plan(Object.assign({ id: 1, vias: [], end: -1, count: 3, seed: 0 }, req), (m) => msgs.push(m)); const top = msgs.filter((m) => m.t === 'top').pop(); return top ? top.routes : msgs.filter((m) => m.t === 'cand').map((m) => m.route); };
const mph = (r) => r.stats.dist / r.stats.time * 3.6 / 1.609344;
const legLen = (leg) => leg.reduce((s, x) => s + ((G.eattr[x >> 1] & 15) === 8 ? 0 : G.elen[x >> 1]), 0);
const metres = (a, b) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos(b[1] * Math.PI / 180), (a[1] - b[1]) * 110540);

(async () => {
  eng.setProfile({});
  // ---- loops: at least two routes, within 10% of the target, 2.0 to 3.1 mph door to door for a 3 mph walker (time includes signal waits)
  console.log('\n== loops');
  for (const [name, lon, lat] of [['Ferry Building', -122.3937, 37.7955], ['Alamo Square', -122.4346, 37.7764]]) {
    const s = eng.snap(lon, lat, 2500); ok(!!s, `${name} is on the network`); if (!s) continue;
    for (const mi of [1, 2, 4, 8]) {
      const rs = await plan(walker, { start: s.v, shape: 'loop', targetType: 'distance', target: mi * MI });
      console.log(`   ${name} ${mi} mi: ` + rs.map((r) => `${(r.stats.dist / MI).toFixed(2)} mi, ${mph(r).toFixed(2)} mph, ${r.stats.signals} signals`).join(' | '));
      ok(rs.length >= 2, `${name} ${mi} mi loop gives at least two routes (${rs.length})`);
      ok(rs.length > 0 && rs.every((r) => Math.abs(r.stats.dist / (mi * MI) - 1) <= 0.10), `${name} ${mi} mi loop: every route within 10% of the target`);
      // Chad's ruling, 2026-12-19: the floor is 2.0 on the real network, not the spec's 2.4, which was set before real signal counts were known
      ok(rs.length > 0 && rs.every((r) => mph(r) >= 2.0 && mph(r) <= 3.1), `${name} ${mi} mi loop: every route between 2.0 and 3.1 mph (${rs.map((r) => mph(r).toFixed(2)).join(', ')})`);
    }
  }

  // ---- Golden Gate Bridge: what the west-sidewalk rule marks, and a there-and-back on one sidewalk
  console.log('\n== Golden Gate Bridge');
  let marked = 0, markedM = 0, bridgeEdges = 0; const names = new Set();
  for (let e = 0; e < G.NE; e++) { if (((G.eattr[e] >> 13) & 7) === 1) bridgeEdges++; if (G.westGG[e]) { marked++; markedM += G.elen[e]; names.add(G.names[G.ename[e]] || '(unnamed)'); } }
  console.log(`   bridge edges: ${bridgeEdges}; west-sidewalk rule marks ${marked} of them, ${Math.round(markedM)} m` + (marked ? ` (${[...names].join(', ')})` : ''));
  if (!marked) console.log('   NOTE the west-sidewalk rule marks nothing on the real network. Reported, not fixed.');
  eng.setProfile(walker);
  const wc = eng.snap(-122.4750, 37.8078, 1500), vp = eng.snap(-122.4795, 37.8325, 1500);
  const legs = wc && vp ? eng.routeVia([wc.v, vp.v, wc.v]) : null;
  ok(!!legs, 'the Welcome Center to Vista Point and back routes');
  if (legs) {
    const be = legs.map((l) => [...new Set(l.map((x) => x >> 1).filter((e) => ((G.eattr[e] >> 13) & 7) === 1))].sort((a, b) => a - b));
    const side = [...new Set(be.flat().map((e) => G.names[G.ename[e]] || '(unnamed)'))];
    console.log(`   there-and-back: ${((legLen(legs[0]) + legLen(legs[1])) / MI).toFixed(2)} mi, crossing on ${side.join(' and ') || 'no bridge edge'}`);
    ok(be[0].length > 0 && be[0].length === be[1].length && be[0].every((e, i) => e === be[1][i]), 'the crossing uses one sidewalk both ways');
  }
  if (marked) {
    // the two junctions where the barred stretch of the west sidewalk meets open paths; a walk between them has to go round by the east side
    const ends = new Set(), open = new Set();
    for (let e = 0; e < G.NE; e++) { const a = G.eattr[e]; if ((a & 15) === 8) continue; for (const v of [G.eu[e], G.ev[e]]) (G.westGG[e] ? ends : open).add(v); }
    const junc = [...ends].filter((v) => open.has(v)).sort((a, b) => G.vy[a] - G.vy[b]);
    const round = junc.length >= 2 ? eng.routeVia([junc[0], junc[junc.length - 1]]) : null, used = round ? round[0].map((x) => x >> 1) : [];
    if (round) console.log(`   between the ends of the barred west sidewalk: ${(legLen(round[0]) / MI).toFixed(2)} mi, crossing on ${[...new Set(used.filter((e) => ((G.eattr[e] >> 13) & 7) === 1).map((e) => G.names[G.ename[e]]))].join(' and ') || 'no bridge edge'}`);
    ok(!!round && used.some((e) => ((G.eattr[e] >> 13) & 7) === 1) && !used.some((e) => G.westGG[e]), 'a walk between the two ends of the barred west sidewalk goes round by the east sidewalk');
  }

  // ---- the classics: each routes, lands within 25% of its listed miles, and its control points sit on the network
  console.log('\n== classics');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), src = (html.match(/const CLASSICS = (\[[\s\S]*?\n\]);/) || [])[1];
  const classics = src ? new Function('return ' + src)() : [];
  ok(classics.length > 0, `index.html lists ${classics.length} classics`);
  for (const c of classics) {
    eng.setProfile(Object.assign({}, walker, { ferries: !!c.ferries }));
    const snaps = c.pts.map((p) => eng.snap(p[0], p[1], 1500));
    const ctrl = snaps.every(Boolean) ? snaps.map((s) => s.v) : null, lg = ctrl ? eng.routeVia(ctrl) : null, r = lg ? eng.reroute({ ctrl, meta: { shape: 'custom', name: c.name } }) : null;
    ok(!!r, `${c.name}: routes`);
    if (!r) continue;
    const mi = r.stats.dist / MI, off = snaps.map((s, i) => Math.round(metres([s.lon, s.lat], c.pts[i])));
    // a stub: at a control point that is not the turnaround of a there-and-back, the route walks in and straight back out the same way
    const stubs = []; for (let i = 0; i + 1 < lg.length; i++) { if (ctrl[i] === ctrl[i + 2]) continue; const a = lg[i], b = lg[i + 1]; let k = 0, len = 0; while (k < a.length && k < b.length && (a[a.length - 1 - k] >> 1) === (b[k] >> 1)) { len += G.elen[b[k] >> 1]; k++; } stubs.push(Math.round(len)); }
    console.log(`   ${c.name}: ${mi.toFixed(2)} mi against ${c.mi} listed (${mi >= c.mi ? '+' : ''}${Math.round((mi / c.mi - 1) * 100)}%), ${Math.round(r.stats.time / 60)} min, points ${off.join('/')} m from the network` + (stubs.length ? `, stub ${stubs.join('/')} m` : '') + (c.ferries ? `, ${r.fl.length} boat` : ''));
    ok(Math.abs(mi / c.mi - 1) <= 0.25, `${c.name}: within 25% of its listed ${c.mi} mi (${mi.toFixed(2)})`);
    ok(Math.max(...off) <= 150 && stubs.every((m) => m <= 150), `${c.name}: no control point more than 150 m off the network or on a stub over 150 m`);
    if (c.ferries) ok(r.fl.length === c.ferries, `${c.name}: takes ${c.ferries} boat`);
  }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
