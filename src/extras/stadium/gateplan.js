// What stands before the four corner gates on a home Saturday: long white frame tents, three bays each, where the public-domain aerial of 2022 shows them
// (ends of the ridge, width). Under them the check on the way in, outside them queue lanes: how many and which things is assumed.
export const TENTS = [
  { gate: 'B', a: [519.5, -612.7], b: [535, -589], w: 6.2 }, { gate: 'D', a: [346, -594], b: [362.5, -616.6], w: 6.5 },
  { gate: 'E', a: [343.8, -427.4], b: [358, -401.8], w: 6.4 }, { gate: 'A', a: [532, -402.8], b: [535.7, -427], w: 6 },
  { gate: null, a: [452, -667.8], b: [430, -667.8], w: 6.5 }, // before O'Neill Hall: no check
];
const C = [438, -506], LANES = 5;
for (const t of TENTS) { const l = t.L = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]); t.u = [(t.b[0] - t.a[0]) / l, (t.b[1] - t.a[1]) / l]; t.n = [t.u[1], -t.u[0]]; const m = [(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2]; if (t.n[0] * (m[0] - C[0]) + t.n[1] * (m[1] - C[1]) < 0) t.n = [-t.n[0], -t.n[1]]; t.at = (s, o) => [t.a[0] + t.u[0] * s + t.n[0] * o, t.a[1] + t.u[1] * s + t.n[1] * o]; } // s along the ridge, o away from the stadium
// middles of the lanes along a tent, and the crowd barriers between them: x, y, direction
export const lanes = (t) => (t.gate ? Array.from({ length: LANES }, (_, i) => t.L * (i + 0.5) / LANES) : []);
export const barriers = () => TENTS.flatMap((t) => (t.gate ? Array.from({ length: LANES + 1 }, (_, i) => i).flatMap((i) => [0, 1, 2].slice(0, i % LANES ? 3 : 2).map((k) => { const s = 0.35 + (t.L - 0.7) * i / LANES, p = t.at(s, t.w / 2 + 1.35 + k * 2.36); return [...p, Math.atan2(t.n[1], t.n[0])]; })) : []));
