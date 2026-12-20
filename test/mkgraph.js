// Builds a synthetic street grid in the planner's graph format, for engine tests only. Writes test/graph.bin; never deploy it.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const N = 72, X0 = -122.462, Y0 = 37.747, DX = 0.0012, DY = 0.00095;
const V = [], E = [], names = [''];
const nameId = (n) => { let i = names.indexOf(n); if (i < 0) { i = names.length; names.push(n); } return i; };
const elev = (lon, lat) => { const x = (lon - X0) * 88000, y = (lat - Y0) * 111000; return Math.max(1, 35 + 45 * Math.sin(x / 700) * Math.cos(y / 900) + 70 * Math.exp(-((x - 2600) ** 2 + (y - 2400) ** 2) / 500000)); };
const addV = (lon, lat, z) => { V.push({ x: Math.round(lon * 1e5), y: Math.round(lat * 1e5), z: z === undefined ? elev(lon, lat) : z }); return V.length - 1; };
const attr = (o) => (o.cls | (o.surf || 0) << 4 | (o.inf || 0) << 6 | (o.onr || 0) << 8 | (o.fwd === 0 ? 0 : 1) << 9 | (o.back === 0 ? 0 : 1) << 10 | (o.bid || 0) << 13 | (o.spb || 5) << 16 | (o.nsig || 0) << 20 | (o.lanes || 0) << 24 | (o.tech || 0) << 26);
const addE = (u, v, o, name, mids) => { let m = mids || []; if (u > v) { [u, v] = [v, u]; m = m.slice().reverse(); if (o.fwd === 0 || o.back === 0) { const f = o.fwd; o = Object.assign({}, o, { fwd: o.back, back: f }); } } E.push({ u, v, a: attr(o), n: nameId(name || ''), mids: m }); return E[E.length - 1]; };
const id = (i, j) => j * N + i;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) addV(X0 + i * DX, Y0 + j * DY);
const inPark = (i, j) => i >= 8 && i <= 22 && j >= 30 && j <= 44;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  for (const [di, dj] of [[1, 0], [0, 1]]) {
    const i2 = i + di, j2 = j + dj; if (i2 >= N || j2 >= N) continue;
    const horiz = di === 1, line = horiz ? j : i;
    let o, nm = horiz ? `${['Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm', 'Fir', 'Grove', 'Hazel'][j % 8]} St ${j}` : `${i}th Ave`;
    if (inPark(i, j) && inPark(i2, j2)) { if ((horiz ? j : i) % 2) continue; o = { cls: 7, surf: 2, tech: (i + j) % 9 === 0 ? 1 : 0 }; nm = horiz ? 'Meadow Trail' : 'Ridge Trail'; }
    else if (horiz && j === N - 1) { o = { cls: 0 }; nm = 'Bay Promenade'; }
    else if (!horiz && i === 40) { o = { cls: 5, spb: 11, lanes: 3 }; nm = 'Highway 1'; }
    else if (line % 6 === 0) { o = { cls: line % 12 === 0 ? 4 : 3, lanes: 1, spb: 7, nsig: 1, inf: line % 12 === 0 ? 0 : 2 }; }
    else if (line % 6 === 3) { o = { cls: 2 }; }
    else { o = { cls: 1 }; if ((i * 7 + j * 3) % 5 === 0) o.back = 0; }
    if (!horiz && i === 50 && j >= 20 && j < 24) { o = { cls: 9 }; nm = 'Filbert Steps'; }
    const a = V[id(i, j)], b = V[id(i2, j2)], mid = { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2), z: (a.z + b.z) / 2 };
    addE(id(i, j), id(i2, j2), o, nm, [mid]);
  }
}
// a stand-in Golden Gate Bridge: two parallel sidewalks under bridge id 1
const plaza = addV(-122.4775, 37.8085, 60), vista = addV(-122.4797, 37.8320, 60), marin = addV(-122.4830, 37.8370, 20);
addE(id(0, N - 1), plaza, { cls: 0 }, 'Presidio Promenade', []);
const side = (off, nm) => { const pts = []; for (let k = 1; k < 30; k++) { const t = k / 30; pts.push({ x: Math.round((-122.4775 + (-0.0022) * t) * 1e5 + off), y: Math.round((37.8085 + 0.0235 * t) * 1e5), z: 67 }); } addE(plaza, vista, { cls: 0, bid: 1 }, nm, pts); };
side(15, 'Golden Gate Bridge East Sidewalk'); side(-15, 'Golden Gate Bridge West Sidewalk');
addE(vista, marin, { cls: 1 }, 'Alexander Ave', []);
// a ferry and a train
const isle = addV(X0 + 80 * DX, Y0 + 60 * DY, 3), isle2 = addV(X0 + 82 * DX, Y0 + 61 * DY, 3);
addE(id(N - 1, 60), isle, { cls: 8, surf: 0 }, 'Ferry: Test Line', []); const ferryE = E[E.length - 1];
addE(isle, isle2, { cls: 1 }, 'Island Rd', []);
addE(id(5, 5), id(60, 60), { cls: 8, surf: 1 }, 'BART', []); const trainE = E[E.length - 1];

E.sort((p, q) => p.u - q.u || p.v - q.v);
const ZS = 10, out = [];
const vint = (n) => { n >>>= 0; while (n >= 128) { out.push((n & 127) | 128); n >>>= 7; } out.push(n); };
const zz = (n) => vint((n << 1) ^ (n >> 31));
let px = 0, py = 0, pz = 0;
for (const v of V) { zz(v.x - px); zz(v.y - py); px = v.x; py = v.y; }
for (const v of V) { const z = Math.round(v.z * ZS); zz(z - pz); pz = z; }
let pu = 0, npts = 0;
for (const e of E) { vint(e.u - pu); pu = e.u; vint(e.v - e.u); vint(e.a); vint(e.n); vint(e.mids.length); npts += e.mids.length; }
for (const e of E) { let cx = V[e.u].x, cy = V[e.u].y, cz = Math.round(V[e.u].z * ZS); for (const m of e.mids) { const z = Math.round(m.z * ZS); zz(m.x - cx); zz(m.y - cy); zz(z - cz); cx = m.x; cy = m.y; cz = z; } }
const hdr = Buffer.from(JSON.stringify({ nv: V.length, ne: E.length, npts, zscale: ZS, ferries: [[E.indexOf(ferryE), 20, 'Ferry: Test Line'], [E.indexOf(trainE), 9, 'BART']], bridges: [] }));
const len = Buffer.alloc(4); len.writeUInt32LE(hdr.length);
const buf = Buffer.concat([len, hdr, Buffer.from(out), Buffer.from(names.slice(1).join('\n'))]);
fs.writeFileSync(path.join(__dirname, 'graph.bin'), buf);
console.log('graph', V.length, 'vertices', E.length, 'edges', buf.length, 'bytes; ferry edge', E.indexOf(ferryE), 'train edge', E.indexOf(trainE));
