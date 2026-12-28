// People who have stopped along a busy way or in front of a gate: families counting heads, friends who meet, somebody waiting with a phone, a photograph.
// They keep out of the way: never on the lines others walk (circuits of routes.js and flow.js), and not closer to anybody else than people like. No three.js here.
const TURN = Math.PI * 2;
export const facing = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y)); // heading of somebody at x, y who looks at tx, ty

/** One party as [{ x, y, act, child, sex, h }] round 0, 0. look: where everybody is going, a heading */
export function knot(rnd, look, kind = '') {
  if (kind === 'ring' || kind === 'sit') { // round a grill or an open tailgate with something in the hand; or down in the grass
    const n = 3 + (rnd() * rnd() * 5 | 0), a0 = rnd() * TURN, r = (kind === 'sit' ? 0.62 : 0.46) + n * 0.105, talks = (rnd() * n) | 0, gap = 0.7 + rnd() * 1.1, all = [];
    for (let k = 0; k < n; k++) { const a = a0 + k / n * (TURN - gap) + (rnd() - 0.5) * 0.24, q = r * (0.9 + rnd() * 0.3), x = Math.cos(a) * q, y = Math.sin(a) * q, u = rnd(); all.push({ x, y, h: facing(x, y, 0, 0) + (rnd() - 0.5) * 0.7, child: k !== talks && rnd() < 0.08, act: kind === 'sit' ? 'ground' : k === talks ? 'talk' : u < 0.36 ? 'drink' : u < 0.52 ? 'eat' : u < 0.62 ? 'laugh' : u < 0.86 ? 'listen' : u < 0.93 ? 'phone' : 'idle' }); }
    return all; }
  if (kind === 'row') { // side by side at the edge of the way, looking at who comes past
    const n = 1 + (rnd() * 4 | 0), c = Math.cos(look), s = Math.sin(look), all = []; for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * (0.68 + rnd() * 0.14), b = (rnd() - 0.5) * 0.3, u = rnd(); all.push({ x: c * o + s * b, y: s * o - c * b, h: look + (rnd() - 0.5) * 0.9, child: n > 2 && k === 1 && rnd() < 0.5, act: u < 0.3 ? 'idle' : u < 0.48 ? 'wait' : u < 0.6 ? 'talk' : u < 0.72 ? 'listen' : u < 0.82 ? 'drink' : u < 0.9 ? 'photo' : u < 0.95 ? 'wave' : 'cheer' }); }
    return all; }
  const u = rnd(), j = (k) => (rnd() - 0.5) * k, any = (l) => l[(rnd() * l.length) | 0], quiet = () => any(['listen', 'listen', 'idle', 'wait', 'drink', 'phone']);
  if (u < 0.16) return [{ x: 0, y: 0, act: any(['phone', 'phone', 'wait', 'call', 'drink']), h: look + j(2.4) }]; // waiting for the others
  if (u < 0.26) { const a = rnd() * TURN, n = 2 + (rnd() * 3 | 0), d = 2.3 + rnd() * 0.6, c = Math.cos(a), s = Math.sin(a), at = [c * d, s * d], out = [{ x: at[0], y: at[1], act: 'photo', h: facing(at[0], at[1], 0, 0) }]; // somebody takes a picture of the others, who stand side by side
    for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * 0.66; out.push({ x: -s * o + j(0.1), y: c * o + j(0.1), act: rnd() < 0.2 ? 'wave' : 'idle', child: n > 2 && k === 1 && rnd() < 0.6, h: 0 }); } for (const p of out.slice(1)) p.h = facing(p.x, p.y, at[0], at[1]); return out; }
  const family = u < 0.58, n = family ? 3 + (rnd() * 2 | 0) : 2 + (rnd() * rnd() * 4.5 | 0), r = n < 3 ? 0.42 : 0.40 + n * 0.115, open = n < 3 ? 0 : 0.8 + rnd() * 1.4, a0 = rnd() * TURN, who = [], speaks = family ? 0 : (rnd() * n) | 0;
  for (let k = 0; k < n; k++) { const a = a0 + (n < 3 ? k * (2.2 + rnd() * 0.9) : (k / (n - 1)) * (TURN - open - TURN / (n + 2))) + j(0.2), q = r * (0.92 + rnd() * 0.24); who.push({ x: Math.cos(a) * q, y: Math.sin(a) * q, child: family && k > 1, sex: family && k < 2 && rnd() < 0.8 ? 'mf'[k] : null, act: k === speaks ? 'talk' : quiet() }); }
  const s = who[speaks]; for (const p of who) { p.h = facing(p.x, p.y, p === s ? 0 : s.x * 0.5, p === s ? 0 : s.y * 0.5) + j(0.26); if (p.child) { p.act = any(['idle', 'idle', 'listen', 'wave']); if (rnd() < 0.12) p.h = rnd() * TURN; } } return who;
}

/** put(spots, rnd): parties at the wished places, moved a little where they are in the way; free(x, y): ground somebody may stand on; others: [{ x, y }] who are there already */
export function makeGather({ lines, others, free, room = 0.75 }) {
  const cell = new Map(), key = (x, y) => Math.floor(x / 3) * 65536 + Math.floor(y / 3), add = (x, y, r) => { const k = key(x, y); if (!cell.has(k)) cell.set(k, []); cell.get(k).push([x, y, r]); };
  const clear = (x, y) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of cell.get(key(x + a * 3, y + b * 3)) || []) if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < q[2] * q[2]) return false; return true; };
  for (const c of lines) { const d = c.samples; for (let k = 0; k < c.len; k++) { const w = d[k * 4 + 3]; if (w < 0) continue; const i = Math.max(0, k - 1) * 4, j = Math.min(c.len - 1, k + 1) * 4, ux = d[j] - d[i], uy = d[j + 1] - d[i + 1], l = Math.hypot(ux, uy) || 1; for (let o = c.open ? 0 : -w; ; o += 0.8) { const e = Math.min(o, w); add(d[k * 4] + uy / l * e, d[k * 4 + 1] - ux / l * e, 0.85); if (e >= w) break; } } } // open lines: room to the right only
  for (const p of others) add(p.x, p.y, room);
  return (x, y, look, rnd, reach = 3, kind = '') => {
    const P = knot(rnd, look, kind); for (let t = 0; t < 26; t++) { const a = rnd() * TURN, r = reach * Math.sqrt(t / 26), X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (!P.every((p) => free(X + p.x, Y + p.y) && clear(X + p.x, Y + p.y))) continue; for (const p of P) { p.x += X; p.y += Y; } for (const p of P) add(p.x, p.y, room); return P; } return [];
  };
}
