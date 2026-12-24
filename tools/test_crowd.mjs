// node tools/test_crowd.mjs : circuits on the real campus data stay on the walks and out of everything solid
import fs from 'node:fs'; import { makeBlocked, buildCircuits, where } from '../src/crowd/routes.js';
let bad = 0; const ok = (n, v, note = '') => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n + (note ? '  ' + note : '')); };
const data = JSON.parse(fs.readFileSync(new URL('../data/campus.json', import.meta.url))), water = data.areas.filter((a) => a.t === 'water' || a.t === 'fountain');
const blocked = makeBlocked({ rings: [...data.buildings, ...water.map((w) => ({ ...w, m: 0.8 }))], posts: data.trees.map((t) => ({ x: t[0], y: t[1], r: 0.45 })) }), D = (x, y) => Math.hypot(x - 438, y + 509);
const t0 = performance.now(), R = buildCircuits(data, { blocked, layers: [{ within: (x, y) => D(x, y) < 380 }, { within: (x, y) => D(x, y) < 900 }, { within: () => true }] }), ms = performance.now() - t0;
ok('circuits', R.circuits.length > 3, `${R.circuits.length} circuits, ${(R.count / 1000).toFixed(1)} km, ${(R.count * 16 / 1e6).toFixed(1)} MB, ${ms.toFixed(0)} ms, layers ${[0, 1, 2].map((l) => (R.circuits.filter((c) => c.layer === l).reduce((s, c) => s + c.len, 0) / 1000).toFixed(1)).join(' / ')} km, left out ${R.dropped.toFixed(0)} m`);
const o = [0, 0, 0, 0], p = [0, 0, 0, 0]; let hit = 0, n = 0, jump = 0, turn = 0, back = 0, narrow = 0;
for (const c of R.circuits) for (let s = 0; s < c.len; s += 0.5) { for (const off of [0, 0.5, 1.2, 2]) { where(R, c.base, c.len, s, off, o); n++; if (blocked(o[0], o[1])) hit++; } where(R, c.base, c.len, s, 0.6, o); where(R, c.base, c.len, s + 0.5, 0.6, p); jump = Math.max(jump, Math.hypot(o[0] - p[0], o[1] - p[1])); let dh = p[3] - o[3]; dh -= Math.round(dh / 6.2832) * 6.2832; if (Math.abs(dh) > 1.2) turn++; if (R.data[(c.base + (s | 0)) * 4 + 3] < 0.4) narrow++; }
ok('nobody in walls, water or trunks', hit / n < 0.002, `${hit} of ${n}`); ok('no jumps', jump < 1.6, `largest step ${jump.toFixed(2)} m per 0.5 m`); ok('no about-turns', turn / (n / 4) < 0.002, `${turn}`); console.log('narrow samples', (narrow / (n / 4) * 100).toFixed(1) + '%');
process.exit(bad ? 1 : 0);
