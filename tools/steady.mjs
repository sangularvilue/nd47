// A walk through the streams to the gates, without a browser: how steadily people keep their pace, how close they come to one another and to the
// eyes of the visitor. node tools/steady.mjs [module with makeSteer] ; used by tools/test_crowd.mjs.
// A reversal: somebody's pace, as a share of their own, turns round by more than 0.05 (slower, then quicker again, or the other way about).
import fs from 'node:fs'; import { makeBlocked, where, random } from '../src/crowd/routes.js'; import { buildFlow } from '../src/crowd/flow.js'; import { party } from '../src/crowd/party.js'; import { share, stream } from '../src/crowd/streams.js'; import { abreast } from '../src/crowd/steer.js';
let W = null; const PATH = [[431, -245], [437, -256], [442, -267], [447, -278], [451, -289], [456, -301], [460, -312], [470, -335], [480, -352]]; // library to gate A
function world() {
  const data = JSON.parse(fs.readFileSync(new URL('../data/campus.json', import.meta.url))), water = data.areas.filter((a) => a.t === 'water' || a.t === 'fountain'), S = [438, -509], blocked = makeBlocked({ rings: [...data.buildings, ...water.map((w) => ({ ...w, m: 0.8 }))], posts: data.trees.map((t) => ({ x: t[0], y: t[1], r: 0.45 })) });
  const gates = [['A', 50], ['N', 88], ['E', 138], ['D', 229], ['B', 312]].map(([k, a]) => { const c = Math.cos(a * Math.PI / 180), q = Math.sin(a * Math.PI / 180); let r = 160; while (r > 60 && !blocked(S[0] + c * r, S[1] + q * r)) r -= 0.5; r += 1.6; return [k, S[0] + c * r, S[1] + q * r, c, q]; });
  const R = buildFlow(data, { blocked, gates, centre: S, lines: 170, pulls: [{ x: 425, y: -253, w: 26 }, { x: 410, y: -235, w: 9 }] }), M = buildFlow(data, { blocked, gates, centre: S, base0: R.count, lines: 26, back: 0.1, seed: 47, pulls: [[21, -72], [19, -120], [18, -160]].map(([x, y]) => ({ x, y, w: 1e4 })) });
  const D = new Float32Array(R.data.length + M.data.length); D.set(R.data); D.set(M.data, R.data.length); const C = [...R.circuits, ...M.circuits]; for (const c of C) c.samples = D.subarray(c.base * 4, (c.base + c.len) * 4); return { D, C, gates, blocked, routes: { data: D } };
}
export function walk(makeSteer, { dt = 1 / 15, back = false, stay = 0, seconds = 0, seed = 47, many = 2.5 } = {}) {
  const { D, C, gates, routes, blocked } = W ||= world(), path = back ? [...PATH].reverse() : PATH, rnd = random(seed), N = 30000, iP = new Float32Array(N * 4), lane = new Float32Array(N), lead = new Int32Array(N), behind = new Float32Array(N), acts = []; let n = 0, t = 0;
  const go = (c, s, p) => { const first = n, l = abreast(rnd, c, p); for (const q of p.who) { if (n >= N) break; const i = n++; lead[i] = first; acts[i] = q.act; behind[i] = q.back; lane[i] = l + q.side; iP.set([c.base, c.len, s - q.back, p.speed], i * 4); } return first; };
  const taken = new Map(), all = 7540 * many; for (const home of [false, true]) { const l = C.filter((c) => !!c.home === home); stream(l, share(l, all * (home ? 0.12 : 1), { gates, most: many * (home ? 0.54 : 3.6) }), { rnd, party, walk: go, taken, home }); }
  const live = new Map(), o = [0, 0, 0, 0, 0], along = (i) => { const a = i * 4, L = iP[a + 1]; return (iP[a] + ((((iP[a + 2] + iP[a + 3] * t) % L) + L) % L | 0)) * 4; };
  const put = (P) => { const a = P.i * 4; where(routes, iP[a], iP[a + 1], iP[a + 2] + iP[a + 3] * t, P.lane, o); P.way = o[3]; P.x = o[0] + Math.cos(P.way) * P.off; P.y = o[1] + Math.sin(P.way) * P.off; P.h = P.way + P.turn; P.gone = o[4]; };
  const steer = makeSteer({ max: N, iP, lead, behind, live, put, room: (P) => D[along(P.i) + 3], time: () => t, blocked });
  const record = (i) => { let P = live.get(i); if (!P) { const v = iP[i * 4 + 3], rate = 24 * v; live.set(i, P = { i, act: acts[i], w: {}, speed: v, lane: lane[i], home: lane[i], slow: 1, wait: 0, off: 0, step: 0, drift: 0, turn: 0, round: 0, met: -9, frames: 30, clip: { strides: 1 }, rate, rate0: rate, phase: (i * 7.3) % 30, dir: 0, lo: 1, hi: 1 }); } return P; };
  const legs = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1])), at = (s) => { let i = 0; while (i < legs.length - 1 && s > legs[i]) s -= legs[i++]; const a = path[i], b = path[i + 1], l = legs[i]; return [a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const m = { seconds: 0, turns: 0, close: 0, through: 0, jump: 0, slide: 0, pairs: 0, solid: 0 }, by = new Set(), who = new Set(), around = new Set(), end = seconds || legs.reduce((a, b) => a + b) / 1.5;
  for (let k = 0, e = -4; e < end; k++, e += dt) {
    t += dt; const [x, y, ux, uy] = at(stay || Math.max(0, e) * 1.5), cx = x - ux * 4.2, cy = y - uy * 4.2;
    if (k % Math.round(1 / dt) === 0) { around.clear(); for (let i = 0; i < n; i++) { const q = along(i); if (Math.abs(D[q] - cx) < 34 && Math.abs(D[q + 1] - cy) < 34) around.add(i); } for (const [i] of live) if (!around.has(i)) live.delete(i); }
    const out = []; for (const i of around) { const P = record(i); P.ox = P.x; P.oy = P.y; P.cycle = (t - dt) * P.rate + P.phase; put(P); if (!P.gone) out.push(P); }
    for (const P of out) { P.rate1 = P.rate; } steer(out, dt, cx, cy, [cx, cy], { x, y, level: null }); for (const P of out) put(P);
    if (e < 0) continue; const seen = out.filter((P) => !P.gone && Math.hypot(P.x - cx, P.y - cy) < 9);
    for (const P of seen) {
      m.seconds += dt; who.add(P.i); if (Math.hypot(P.x - cx, P.y - cy) < 0.45) m.through += dt; if (P.ox != null) m.jump = Math.max(m.jump, Math.hypot(P.x - P.ox, P.y - P.oy) - P.speed * dt); m.slide = Math.max(m.slide, Math.abs(P.rate - P.rate0 * P.slow));
      P.lo = Math.min(P.lo, P.slow); P.hi = Math.max(P.hi, P.slow); const turn = (d) => { if (P.dir) { m.turns++; by.add(P.i); } P.dir = d; P.lo = P.hi = P.slow; }; if (P.dir >= 0 && P.slow < P.hi - 0.05) turn(-1); else if (P.dir <= 0 && P.slow > P.lo + 0.05) turn(1);
      for (const O of seen) if (lead[O.i] !== lead[P.i] && Math.hypot(O.x - P.x, O.y - P.y) < 0.35) { m.close += dt; break; }
      if (P.off && blocked(P.x, P.y)) m.solid += dt; if (!/Hand|Kid/.test(P.act)) for (const O of seen) if (O !== P && lead[O.i] === lead[P.i] && !/Hand|Kid/.test(O.act) && Math.hypot(O.x - P.x, O.y - P.y) < 0.3) { m.pairs += dt; break; } }
  }
  return { ...m, people: who.size, by: by.size };
}
// one walker crosses the way of a visitor who walks on at 2.1 m/s, from every side and at every moment: the share of times they touch the eyes behind the visitor
export function crossing(makeSteer) {
  let n = 0, hit = 0; for (let g = 0; g < 360; g += 30) for (let ph = -6; ph <= 6; ph += 0.25) {
    const A = g * Math.PI / 180, D = new Float32Array(400); for (let k = 0; k < 100; k++) D.set([Math.sin(A) * (k - 50), -Math.cos(A) * (k - 50), 0, 2], k * 4); const iP = new Float32Array([0, 100, 38 - ph, 1.2]), live = new Map(), o = [0, 0, 0, 0, 0]; let t = 0, l = 9;
    const P = { i: 0, act: 'walk', w: {}, speed: 1.2, lane: 0.5, home: 0.5, slow: 1, wait: 0, off: 0, step: 0, drift: 0, turn: 0, round: 0, met: -9, frames: 30, clip: { strides: 1 }, rate: 29, rate0: 29, phase: 0 }; live.set(0, P);
    const put = () => { where({ data: D }, 0, 100, iP[2] + iP[3] * t, P.lane, o); P.way = o[3]; P.x = o[0] + Math.cos(P.way) * P.off; P.y = o[1] + Math.sin(P.way) * P.off; P.h = P.way + P.turn; }, steer = makeSteer({ max: 1, iP, lead: [0], behind: [0], live, put, room: () => 2, time: () => t });
    for (let k = 0; k < 300; k++) { t += 1 / 15; const y = (10 - t) * 2.1; put(); steer([P], 1 / 15, 0, y + 4.3, [0, y + 4.3], { x: 0, y, level: null }); put(); l = Math.min(l, Math.hypot(P.x, P.y - y - 4.3)); } n++; if (l < 0.45) hit++; }
  return hit / n;
}
// walks a metre wide with a hedge beside them and lamps on the other side, a visitor who stands in the way: the share of time anybody is in the hedge or a lamp
export function hedge(makeSteer) {
  let n = 0, hit = 0, least = 9; for (const side of [1, -1]) for (let k = 0; k < 40; k++) {
    const D = new Float32Array(400); for (let j = 0; j < 100; j++) D.set([0, 50 - j, 0, 1.2], j * 4); const iP = new Float32Array([0, 100, 30, 1.2]), live = new Map(), o = [0, 0, 0, 0, 0], blocked = (x, y) => x * side > 1.4 || Math.hypot(x + side * 1.3, y - 4 - k * 0.1) < 0.35; let t = 0;
    const P = { i: 0, act: 'walk', w: {}, speed: 1.2, lane: 0.5 + k * 0.015, slow: 1, wait: 0, off: 0, step: 0, drift: 0, turn: 0, round: 0, met: -9, frames: 30, clip: { strides: 1 }, rate: 29, rate0: 29, phase: 0 }; P.home = P.lane; live.set(0, P);
    const put = () => { where({ data: D }, 0, 100, iP[2] + iP[3] * t, P.lane, o); P.way = o[3]; P.x = o[0] + Math.cos(P.way) * P.off; P.y = o[1] + Math.sin(P.way) * P.off; P.h = P.way + P.turn; }, steer = makeSteer({ max: 1, iP, lead: [0], behind: [0], live, put, room: () => 1.2, time: () => t, blocked }), X = (k % 8 - 3) * 0.2;
    for (let j = 0; j < 300; j++) { t += 1 / 15; put(); steer([P], 1 / 15, X, 6, [X, 9], { x: X, y: 6, level: null }); put(); n++; if (blocked(P.x, P.y)) hit++; least = Math.min(least, P.y); } if (P.y > 5) least = 99; }
  return { hit: hit / n, stuck: least > 90 };
}
export const RUNS = [{}, { dt: 1 / 60 }, { many: 1 }, { seed: 5 }, { seed: 9 }, { stay: 40, seconds: 60 }, { stay: 60, seconds: 60, seed: 5 }, { back: true }, { back: true, seed: 5 }];
export function steady(makeSteer, say) { const s = { seconds: 0, turns: 0, close: 0, through: 0, jump: 0, slide: 0, pairs: 0, solid: 0 }; for (const r of RUNS) { const m = walk(makeSteer, r); for (const k in s) s[k] = k === 'jump' || k === 'slide' ? Math.max(s[k], m[k]) : s[k] + m[k]; say?.(`${JSON.stringify(r).padEnd(34)} ${m.seconds.toFixed(0)} walker-seconds, ${m.turns} reversals by ${m.by} of ${m.people} = ${(m.turns / m.seconds * 417).toFixed(1)} in 417; under 35 cm ${(m.close / m.seconds * 100).toFixed(1)} %; through the eyes ${m.through.toFixed(1)} s; jump ${(m.jump * 100).toFixed(1)} cm`); }
  return { turns: s.turns / s.seconds * 417, close: s.close / s.seconds * 100, through: s.through / s.seconds * 417, jump: s.jump, slide: s.slide, pairs: s.pairs / s.seconds * 100, solid: s.solid / s.seconds * 100 }; }
if (process.argv[1]?.endsWith('steady.mjs')) { const { makeSteer } = await import(process.argv[2] ? new URL(process.argv[2], 'file://') : '../src/crowd/steer.js'); console.log(steady(makeSteer, console.log)); }
