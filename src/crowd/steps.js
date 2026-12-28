// People who wait on steps and rims: the stair of Bond Hall, where the band plays before a game (its own calendar: the concert on the steps, an hour and a half before kick-off;
// at the hour shown here it is in the stadium already, so nobody stands there with an instrument), and the rim of the fountain. No three.js here.
import { STAIR, eastGround } from '../signature/east.js';
const to = (x, y, a, b) => Math.atan2(a - x, -(b - y));

// rim: places on the fountain (src/extras/fountain.js). -> people as gameday.js makes them; z where their feet are, seat over that
export function onSteps(data, rim = []) {
  const out = [], b = data.buildings.find((q) => q.n === 'Bond Hall');
  (rim || []).forEach((p, i) => out.push({ set: true, role: '', x: p.x, y: p.y, h: p.h + [0.25, -0.3, 0, 0.2, -0.25, 0.3, -0.2, 0.1][i % 8], z: null, act: ['sitTalk', 'sit', 'sitText', 'sitTalk', 'sitDrink', 'sitTalk', 'sit', 'sitText'][i % 8], seat: p.z }));
  for (const p of out) delete p.z;
  if (!b || !b.ax) return out;
  const S = STAIR, Q = S.at(b), all = eastGround(data), level = all[all.length - 1].h, o = (i) => S.out(i) - S.tread * 0.5; // middle of tread i
  const add = (s, i, ts, ti, act, more = {}) => { const p = Q(s, o(i)), q = Q(ts, o(ti)), f = more.on ? Q(more.on, o(i)) : p, z = level(f[0], f[1]); if (z == null) return; out.push({ set: true, role: '', x: p[0], y: p[1], h: to(p[0], p[1], q[0], q[1]), z: z + (more.dz || 0), act, seat: more.seat || 0 }); };
  // on the low walls beside the flights, feet on a step
  for (const [k, i, side, act] of [[2, 13, 1, 'sitTalk'], [2, 13, -1, 'sitText'], [1, 6, 1, 'sit'], [1, 6, -1, 'sitTalk'], [0, 0, -1, 'sitDrink']]) { const [a, , w, hc] = S.runs[k], e = side * w; add(e + side * 0.12, i, 0, i + 1.2, act, { on: e - side * 0.35, seat: S.y(a) + hc - S.y(i) }); }
  // on the treads
  for (const [s, i, act] of [[-4.6, 4], [-3.85, 4], [5.1, 6], [5.9, 6], [-6.3, 9], [2.6, 10], [3.4, 10], [7.4, 12], [-2.2, 13]]) add(s, i, s * 0.8, i + 8, act || 'ground', { dz: 0.02 });
  // standing: beside those who sit, and pairs who met on the way
  for (const [s, i, ts, ti, act] of [[7.3, 14, 9.6, 13, 'talk'], [-6.9, 8, -8.3, 6, 'listen'], [-0.6, 0, 0.7, 0, 'talk'], [0.7, 0, -0.6, 0, 'listen'], [-3.1, 7, -4.3, 4, 'talk'], [2.1, 15, 3.1, 13, 'phone'], [-5.4, 15, -4.4, 15, 'laugh'], [-4.4, 15, -5.4, 15, 'talk'], [4.4, 2, 5.1, 6, 'photo']]) add(s, i, ts, ti, act);
  return out;
}
