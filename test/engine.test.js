// Assertions for the walking engine, run against the synthetic grid: node test/engine.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..')); // ROOT=<dir> tests another copy of the engine (a mutant)
const eng = require(path.join(ROOT, 'js', 'engine.js'));
const raw = fs.readFileSync(path.join(__dirname, 'graph.bin'));
const info = eng.loadGraph(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const G = eng.G, MI = 1609.344;
console.log('loaded', info.nv, 'vertices', info.ne, 'edges', Math.round(info.km), 'km');
let fails = 0; const ok = (c, msg) => { if (!c) { fails++; console.log('  FAIL', msg); } else console.log('  ok  ', msg); };

// west sidewalk found, east one left alone
const west = [], east = [];
for (let e = 0; e < G.NE; e++) if (((G.eattr[e] >> 13) & 7) === 1) (G.names[G.ename[e]].includes('West') ? west : east).push(e);
ok(west.length === 1 && east.length === 1 && G.westGG[west[0]] === 1 && G.westGG[east[0]] === 0, 'Golden Gate: west sidewalk barred, east open');

const run = async (profile, req) => {
  eng.setProfile(profile); const msgs = [];
  await eng.plan(Object.assign({ id: 1, vias: [], end: -1, count: 3, seed: 0 }, req), (m) => msgs.push(m));
  const top = msgs.filter((m) => m.t === 'top').pop(), cands = msgs.filter((m) => m.t === 'cand').map((m) => m.route);
  return { routes: top ? top.routes : cands, done: msgs.find((m) => m.t === 'done') };
};
const show = (r) => `${(r.stats.dist / MI).toFixed(2)} mi, ${Math.round(r.stats.time / 60)} min, +${Math.round(r.stats.asc)} m, err ${(r.err * 100).toFixed(1)}%, kinds ${Array.from(r.stats.kind).map((k) => Math.round(k / r.stats.dist * 100)).join('/')}, ${r.climbs.length} hills, ${r.cues.length} cues, overlap ${(r.overlap * 100).toFixed(0)}%`;

(async () => {
  eng.setProfile({});
  const S = eng.snap(-122.42, 37.78).v, base = { flatKmh: 3 * 1.609344 };
  ok(G.minCpm >= 0.12 && G.minCpm < 0.6, `walking heuristic slope ${G.minCpm.toFixed(3)} s/m`);

  for (const mi of [1, 2, 4, 8, 15]) {
    const t0 = Date.now(), { routes, done } = await run(base, { start: S, shape: 'loop', targetType: 'distance', target: mi * MI });
    console.log(`loop ${mi} mi: ${routes.length} routes in ${Date.now() - t0} ms (${done.n} candidates)`); routes.forEach((r) => console.log('   ', show(r)));
    ok(routes.length >= 2, `loop ${mi} mi gives at least two routes`);
    ok(routes.every((r) => Math.abs(r.err) < 0.12), `loop ${mi} mi lands within 12% of the target`);
    const sp = routes[0].stats.dist / routes[0].stats.time * 3.6 / 1.609344;
    ok(sp > 2.0 && sp < 3.3, `loop ${mi} mi averages ${sp.toFixed(2)} mph for a 3 mph walker`);
  }
  for (const mi of [1, 3, 6]) {
    const { routes } = await run(base, { start: S, shape: 'outback', targetType: 'distance', target: mi * MI });
    console.log(`out and back ${mi} mi: ${routes.length} routes`); routes.slice(0, 2).forEach((r) => console.log('   ', show(r)));
    ok(routes.length >= 2 && routes.every((r) => Math.abs(r.err) < 0.1), `out and back ${mi} mi within 10%`);
  }
  for (const min of [30, 60, 120]) {
    const { routes } = await run(base, { start: S, shape: 'loop', targetType: 'time', target: min * 60 });
    console.log(`loop ${min} min: ${routes.length} routes`); routes.slice(0, 2).forEach((r) => console.log('   ', show(r)));
    ok(routes.length >= 2 && routes.every((r) => Math.abs(r.stats.time / 60 - min) < min * 0.12), `timed loop ${min} min within 12%`);
  }
  // one way, against a one-way street grid: walkers ignore one-way rules, so the return leg is the same length
  const A = eng.snap(-122.45, 37.76).v, B = eng.snap(-122.40, 37.80).v;
  const ab = (await run(base, { start: A, end: B, shape: 'oneway', targetType: 'distance', target: 1 })).routes[0], ba = (await run(base, { start: B, end: A, shape: 'oneway', targetType: 'distance', target: 1 })).routes[0];
  console.log('one way A to B:', show(ab)); console.log('one way B to A:', show(ba));
  ok(Math.abs(ab.stats.dist - ba.stats.dist) < ab.stats.dist * 0.03, 'one-way streets do not lengthen a walk');
  ok(ab.stats.kind[4] / ab.stats.dist < 0.2, 'a balanced walk keeps mostly off the busy roads');

  // paved only keeps off the park trails; trails first seeks them out
  eng.setProfile(Object.assign({}, base, { surface: 0 })); const P0 = eng.snap(-122.444, 37.7845).v;
  const paved = (await run(Object.assign({}, base, { surface: 0 }), { start: P0, shape: 'loop', targetType: 'distance', target: 3 * MI })).routes;
  const trails = (await run(Object.assign({}, base, { surface: 2 }), { start: P0, shape: 'loop', targetType: 'distance', target: 3 * MI })).routes;
  const dirt = (r) => (r.stats.kind[5] + r.stats.kind[6]) / r.stats.dist;
  console.log('paved:', paved.map((r) => dirt(r).toFixed(2)).join(' '), 'trails first:', trails.map((r) => dirt(r).toFixed(2)).join(' '));
  ok(paved.length >= 2 && paved.every((r) => dirt(r) === 0), 'paved only never touches dirt');
  ok(Math.max(...trails.map(dirt)) > 0.3, 'trails first finds the park trails');

  // hills: flattest climbs less than summit-hungry
  const flat = (await run(Object.assign({}, base, { hills: -1 }), { start: S, shape: 'loop', targetType: 'distance', target: 4 * MI })).routes[0];
  const hilly = (await run(Object.assign({}, base, { hills: 1 }), { start: S, shape: 'loop', targetType: 'distance', target: 4 * MI })).routes[0];
  console.log('flattest +' + Math.round(flat.stats.asc) + ' m, hilliest +' + Math.round(hilly.stats.asc) + ' m');
  ok(flat.stats.asc < hilly.stats.asc, 'the hills setting changes the climbing');

  // faster walker, same route length, less time
  const brisk = (await run({ flatKmh: 3.6 * 1.609344 }, { start: A, end: B, shape: 'oneway', targetType: 'distance', target: 1 })).routes[0];
  ok(brisk.stats.time < ab.stats.time * 0.9, `brisk pace is quicker (${Math.round(brisk.stats.time / 60)} vs ${Math.round(ab.stats.time / 60)} min)`);

  // across the stand-in bridge and back: both crossings use the east sidewalk
  const plaza = eng.snap(-122.4775, 37.8085).v, vista = eng.snap(-122.4797, 37.8320).v;
  eng.setProfile(base); const r = eng.reroute({ ctrl: [plaza, vista, plaza], meta: { name: 'bridge' } });
  ok(r && !r.st.some((x) => /West/.test(x[1])), 'bridge there-and-back stays on the east sidewalk: ' + (r ? [...new Set(r.st.map((x) => x[1]))].join(' > ') : 'no route'));
  ok(r && r.br.length >= 1 && r.br[0].id === 1, 'bridge crossing is reported for the hours check');
  const tmin = r.stats.time / 60, dmi = r.stats.dist / MI; console.log(`   bridge and back: ${dmi.toFixed(2)} mi in ${Math.round(tmin)} min`);

  // transit: with a train allowed a far one-way trip uses it and A* still finds it
  const far0 = eng.snap(X(5), Y(5)).v, far1 = eng.snap(X(62), Y(62)).v;
  function X(i) { return -122.462 + i * 0.0012; } function Y(j) { return 37.747 + j * 0.00095; }
  const walkOnly = (await run(base, { start: far0, end: far1, shape: 'oneway', targetType: 'distance', target: 1 })).routes[0];
  const withTrain = (await run(Object.assign({}, base, { trains: true }), { start: far0, end: far1, shape: 'oneway', targetType: 'distance', target: 1 })).routes;
  console.log('walk only:', show(walkOnly)); withTrain.forEach((x) => console.log('with train:', show(x), 'transit legs', x.fl.length));
  ok(withTrain[0].fl.length === 1 && withTrain[0].stats.time < walkOnly.stats.time * 0.5, 'a train leg is found and used when trains are allowed');
  ok(withTrain.some((x) => !x.fl.length), 'a walk-the-whole-way option is still offered');

  // imported track analysis uses walking speed
  eng.setProfile(base);
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
