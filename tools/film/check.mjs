// Flies every shot against the survey: clearance to ground, roofs and tree crowns, speed, climb and turn rates.
// Needs three on node's path (it is only used by the terrain module). node tools/film/check.mjs
import fs from 'node:fs';
import { fly } from './flight.mjs';
import { SHOTS, SECONDS } from './shots.mjs';
import { Terrain } from '../../src/terrain.js';
import { inPoly } from '../../src/geo.js';
const R = new URL('../../', import.meta.url), d = JSON.parse(fs.readFileSync(new URL('data/campus.json', R))), T = new Terrain(Uint8Array.from(Buffer.from(fs.readFileSync(new URL('data/dtm.b64.txt', R), 'utf8'), 'base64')).buffer, d.bounds), DEG = 180 / Math.PI;
const wall = (o, x, y) => { let m = 1e9; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const [ax, ay] = o[j], ex = o[i][0] - ax, ey = o[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); m = Math.min(m, Math.hypot(x - ax - ex * t, y - ay - ey * t)); } return m; };
let bad = 0;
for (const [n, S] of Object.entries(SHOTS)) {
  const F = fly(S); let tree = [1e9], roof = [1e9], low = 1e9, high = 0, v0 = 1e9, v1 = 0, yaw = 0, tilt = 0, climb = 0, acc = 0, roll = 0, off = 0; const h = 0.05;
  for (let t = 0; t <= S.sec; t += h) {
    const p = F.at(t), q = F.at(t + 0.1), o = F.at(Math.max(0, t - 0.1)), g = p.z - T.h(p.x, p.y), v = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) * 10;
    if (t > 0.1 && t < S.sec - 0.1) { v0 = Math.min(v0, v); v1 = Math.max(v1, v); yaw = Math.max(yaw, Math.abs(q.yaw - p.yaw) * 10 * DEG); tilt = Math.max(tilt, Math.abs(q.pitch - p.pitch) * 10 * DEG); climb = Math.max(climb, Math.abs(q.z - p.z) * 10); acc = Math.max(acc, Math.hypot(q.x - 2 * p.x + o.x, q.y - 2 * p.y + o.y, q.z - 2 * p.z + o.z) * 100); }
    roll = Math.max(roll, Math.abs(p.roll) * DEG); low = Math.min(low, g); high = Math.max(high, g); const w = F.want(t); off = Math.max(off, Math.hypot(w[0] - p.x, w[1] - p.y, w[2] - p.z));
    for (const k of d.trees) { const H = k[2] * 16, r = 0.33 * H, top = T.h(k[0], k[1]) + H, c = top - H * 0.45, e = Math.hypot(Math.max(0, Math.hypot(k[0] - p.x, k[1] - p.y) - r), Math.max(0, Math.abs(p.z - c) - H * 0.45)); if (e < tree[0]) tree = [e, +t.toFixed(1), k[0], k[1], Math.round(H)]; }
    for (const b of d.buildings) { if (Math.abs(b.c[0] - p.x) > 250 || Math.abs(b.c[1] - p.y) > 250) continue; const top = b.g - 223 + (b.h || 0), e = Math.hypot(inPoly([p.x, p.y], b.o, b.hl || []) ? 0 : wall(b.o, p.x, p.y), Math.max(0, p.z - top)); if (e < roof[0]) roof = [e, +t.toFixed(1), b.n || b.id]; }
  }
  const f = (x) => x.toFixed(1), ok = tree[0] > 2.5 && roof[0] > 5 && low > 3 && v1 < 14 && yaw < 15 && climb < 6 && acc < 2.5; if (!ok) bad++;
  console.log(`${ok ? 'ok ' : 'BAD'} ${n.padEnd(6)} ${S.sec}s  above ground ${f(low)}-${f(high)} m  speed ${f(v0)}-${f(v1)}  climb ${f(climb)}  accel ${f(acc)}  turn ${f(yaw)}°/s  tilt ${f(tilt)}°/s  roll ${f(roll)}°  strays ${f(off)} m  tree ${f(tree[0])} m ${JSON.stringify(tree.slice(1))}  building ${f(roof[0])} m ${roof.slice(1)}`);
}
console.log(`${SECONDS} s in all`); process.exit(bad ? 1 : 0);
