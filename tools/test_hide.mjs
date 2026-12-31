// src/hide.js on a made-up campus: node tools/test_hide.mjs
import assert from 'node:assert/strict'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s, c, n) { return s === 'three' ? { url: 'data:text/javascript,export {}', shortCircuit: true } : n(s, c); }"));
const { heightMap, makeHide } = await import('../src/hide.js');
const box = (x0, y0, x1, y1, h) => ({ o: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h, bt: '' }), buildings = [box(0, 0, 60, 16, 18), box(68, 0, 130, 16, 18), box(0, 300, 40, 340, 15), box(270, 380, 290, 400, 9)];
const tops = (x0, y0, w, h) => { const a = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (const b of buildings) if (x0 + i + 0.5 > b.o[0][0] && x0 + i + 0.5 < b.o[2][0] && y0 + j + 0.5 > b.o[0][1] && y0 + j + 0.5 < b.o[2][1]) a[j * w + i] = b.h; return a; };
const H = makeHide(await heightMap({ buildings, ground: (x, y) => (y > 200 && y < 240 && x > 200 ? 12 : 0), tops })), T = (n, v) => { assert.ok(v, n); console.log('ok  ' + n); };
const lamp = H.spot(30, 80, 2, 0.5, 4), wide = H.spot(64, 80, 2, 12, 4), tall = H.spot(30, 80, 20, 3, 40), inside = H.spot(30, 8, 5, 6, 10), hall = H.spot(20, 320, 7, 28, 15);
T('a lamp behind a hall', H.hidden(lamp, 30, -40, 1.7)); T('seen from beside the hall', !H.hidden(lamp, -30, 80, 1.7)); T('seen from the air', !H.hidden(lamp, 30, -40, 60)); T('a tower looks over it', !H.hidden(tall, 30, -40, 1.7));
T('something wide shows in the gap', !H.hidden(wide, 64, -40, 1.7)); T('what stands in the hall itself is never hidden by it', !H.hidden(inside, 30, -40, 1.7)); T('nor anything from within the hall', !H.hidden(lamp, 30, 8, 1.7));
T('near the corner it is seen before it comes into view', !H.hidden(lamp, -1.5, -40, 1.7) || !H.hidden(lamp, -8, -20, 1.7)); T('behind a hill', H.hidden(H.spot(230, 330, 2, 2, 4), 230, 100, 1.7)); T('no hill, no cover', !H.hidden(H.spot(180, 330, 2, 2, 4), 180, 100, 1.7));
// against single lines: whatever is called hidden must be hidden point by point, from everywhere within two metres
let n = 0, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, solid = (x, y, z) => buildings.some((b) => x > b.o[0][0] && x < b.o[2][0] && y > b.o[0][1] && y < b.o[2][1] && z < b.h) || (y > 200 && y < 240 && x > 200 && z < 12);
for (let k = 0; k < 4000; k++) { const s = H.spot(rnd() * 260 - 60, rnd() * 460 - 60, 0, 0.5 + rnd() * 9, 2 + rnd() * 16), x = rnd() * 260 - 60, y = rnd() * 460 - 60; if (solid(x, y, 1.7) || !H.hidden(s, x, y, 1.7)) continue; n++;
  for (let j = 0; j < 12; j++) { const a = rnd() * 6.28, q = rnd() * s.r, X = s.x + Math.cos(a) * q, Y = s.y + Math.sin(a) * q, Z = rnd() * s.t, b = rnd() * 6.28, ex = x + Math.cos(b) * 2, ey = y + Math.sin(b) * 2, d = Math.hypot(X - ex, Y - ey); let hit = false; for (let t = 0.2; t < d; t += 0.2) if (solid(ex + (X - ex) * t / d, ey + (Y - ey) * t / d, 1.7 + (Z - 1.7) * t / d)) { hit = true; break; } assert.ok(hit, `seen after all: ${[x, y, X, Y, Z]}`); } }
T(`${n} of 4000 chance pairs hidden, none of them wrongly`, n > 50); console.log('all good');
