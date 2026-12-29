// How a party stands: a loose horseshoe, never a ring. The open side looks to what there is to see, or to nothing. No three.js here.
const TURN = Math.PI * 2;
export const facing = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y)); // heading of somebody at x, y who looks at tx, ty
/** n places round 0, 0: [{ x, y, h }]. look: a heading the open side has, more often than not; near: how close they stand, 1 = as friends do; speaks: whom the others face */
export function horseshoe(rnd, n, { look = null, near = 1, speaks = 0 } = {}) {
  const mid = look != null && rnd() < 0.7 ? look + Math.PI + (rnd() - 0.5) * 0.9 : rnd() * TURN, P = []; // mid: the heading from the centre to the middle of the shoe
  if (n === 1) return [{ x: 0, y: 0, h: mid + Math.PI }];
  const arc = n === 2 ? 1.5 + rnd() * 1.2 : 2.9 + rnd() * 1.15 + (n > 5 ? 0.35 : 0), gaps = Array.from({ length: n - 1 }, () => 0.8 + rnd() * 0.65), sum = gaps.reduce((a, b) => a + b, 0), tight = Math.min(...gaps) / sum * arc;
  const r = Math.max((0.60 + n * 0.055 + rnd() * 0.2) * near, 0.34 / Math.sin(Math.min(1.5, tight / 2))) * (n === 2 ? 0.9 : 1), back = n > 3 && rnd() < 0.3 ? (rnd() * n) | 0 : -1; let a = mid - arc / 2;
  for (let k = 0; k < n; k++) { if (k) a += gaps[k - 1] / sum * arc; const q = r * (1 + rnd() * 0.2) + (k === back ? 0.4 : 0); P.push({ x: Math.sin(a) * q, y: -Math.cos(a) * q }); }
  const s = P[speaks], fx = -Math.sin(mid) * r * 0.3, fy = Math.cos(mid) * r * 0.3; // the ends of a shoe look a little out of it
  for (const p of P) { const w = p === s ? 0 : 0.3 + rnd() * 0.45; p.h = facing(p.x, p.y, fx + (s.x - fx) * w, fy + (s.y - fy) * w) + (rnd() - 0.5) * 0.3; } return P;
}
// what people on the campus turn to when nothing else happens: the Main Building from the quad before it, the stadium from around it (plan metres)
export function sight(x, y) { if (x > -70 && x < 112 && y < -28 && y > -235) return [21, -5]; const d = Math.hypot(x - 438, y + 509); return d > 118 && d < 250 ? [438, -509] : null; }
