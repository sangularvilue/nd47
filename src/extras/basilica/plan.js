// Plan of the Basilica interior in its own frame: u east, v south, y up (campus datum), metres. The frame is the one the exterior model
// was baked in (see toPlan in godquad.js); outer walls follow the surveyed footprint and that model's inner wall faces.
import { toHero, toPlan } from '../../godquad.js';
import { sunVector } from '../../sun.js';
export const CX = -64.9, FLOOR = 0.9, ID = 16131678;
export const toUV = (x, y) => { const [a, b] = toHero(x, y); return [a - CX, b]; };
export const fromUV = (u, v) => toPlan(u + CX, v);
export const NAVE = [17.9, 22.18, 27.36, 32.54, 37.72, 42.2];               // pier lines of the nave
export const WIN = [19.59, 24.77, 29.95, 35.13, 40.3];                      // bay centres of the nave
export const AISLE_WINDOWS = 4;                                             // the fifth aisle bay is a blank wall: the stair turret stands behind it
// Known difference: outside, the four aisle windows are at 21.0, 26.5, 32.0 and 37.5 (ZONES in ../doors/basilica_carve.js), the last one close to the turret. In here they
// keep the even 5.18 m bays of the arcade, up to 2.4 m further north; the inside and outside of a window are never seen together.
export const CHOIR = [6.1, 0.6, -5.9, -12.3, -16.8];                        // pier lines of the chancel aisles
export const SHADE = { u: -17, v: -29, step: 0.1, nx: 340, nz: 790, y: [4.3, 10.5] };  // plan of the corner shade (tools/basilica/pack.py shade)
export const CHOIR_BENCHES = [[-4.65, -0.12], [1.32, 4.55]];                // along the chancel, in front of the piers
export const P = {
  w: 4.9, wo: 5.7, aisle: 9.25, glass: 9.55,                                // half-widths: vessel wall, its back, aisle wall, glazing plane
  arcS: 8.9, arcH: 2.8, ailH: 3.6, vS: 10.8, vH: 6.7,                       // springings and rises
  tr: 16.3, tv0: 6.1, tv1: 17.9, tc: 12, apV: -5.9, amb: -16.8,
  end: -11.7, back: -12.1, open: -12.6,                                     // the gilded arch: its face, the end of the chancel vault (the great roof ends at -12.2), its back
  lady: { w: 4.6, v0: -12.6, vc: -23.4, S: 11, H: 4.9, side: { v: -14.75, hw: 1.65, S: 6.4, H: 2.4 } }, // cornice and rise of the ceiling; the arches to the ambulatory
  chap: { w: 2.1, S: 6.4, H: 3.6 }, chapV: [-2.55, -9.15],
  door: { w: 1.5, top: 4.8, v: 47.75 }, vest: { w: 3.4, v0: 42.9, v1: 47.7 },
  gal: { v: 37.9, y: 5.9 },
};
export const DOOR = { hw: 1.47, spring: 5.8, rise: 2.45, u: 1.5, y: 0.93, v: 47.8, h0: 3.55, h1: 3.87 };  // the pointed opening, and where the leaves of extras/doors/basilica_leaf.js hang
export const RUNNER = { w: 2.9, v0: 42.6, v1: 47.55 };
export const chapelRing = (s, vc) => [[9.25, vc + 2.85], [12.5, vc + 2.85], [14.3, vc + 1.4], [14.3, vc - 1.4], [12.5, vc - 2.85], [9.25, vc - 2.85]].map(([u, v]) => [s * u, v]);
export const ladyEnd = (n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [Math.cos(a) * P.lady.w, P.lady.vc - Math.sin(a) * P.lady.w]; });
export const pierSpots = () => {
  const l = [];
  for (const s of [-1, 1]) { for (const v of NAVE.slice(1, 5)) l.push([s * 5.3, v, 0.56]); for (const v of [17.4, 6.4]) l.push([s * 5.3, v, 0.85]); for (const v of [0.6, P.apV, P.back - 0.2]) l.push([s * 5.3, v, 0.62]); }
  return l;
};
export const PEWS = [];                                                     // u centre, v, length, facing (0 = north, +-90 deg = towards the crossing)
for (let i = 0; i < 17; i++) { const v = 19.1 + i * 1.02, clear = NAVE.every((p) => Math.abs(p - v) > 1.15); for (const s of [-1, 1]) { PEWS.push(clear ? [s * 3.44, v, 4.26, 0] : [s * 2.79, v, 2.96, 0]); if (v < 36) PEWS.push([s * 8.02, v, 2.2, 0]); } } // between the piers the nave pews run on into the arcade
for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (const v of [9.35, 14.55]) PEWS.push([s * (7.4 + i * 1.05), v, 4.0, -s * Math.PI / 2]);

const inside = (ring, u, v) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > v) !== (e > v) && u < (d - a) * (v - b) / (e - b) + a) c = !c; } return c; };
const box = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const WALK = [box(-9.25, -16.8, 9.25, 42.2), box(-16.3, 6.1, 16.3, 17.9), box(-3.4, 42, 3.4, 47.7), box(-1.5, 47.6, 1.5, 49.75), box(-4.6, -23.4, 4.6, -16.7), ladyEnd(),
  ...[-1, 1].flatMap((s) => P.chapV.map((v) => chapelRing(s, v)))];
const all = WALK.flat(), U0 = Math.min(...all.map((p) => p[0])), U1 = Math.max(...all.map((p) => p[0])), V0 = Math.min(...all.map((p) => p[1])), V1 = Math.max(...all.map((p) => p[1])); // nearly every question while the crowd is laid out is about somewhere else on campus
export const inRoom = (u, v) => u >= U0 && u <= U1 && v >= V0 && v <= V1 && WALK.some((r) => inside(r, u, v));
export const roomOf = (v) => (v < -17 ? 2 : v < 18 ? 1 : 0);                  // 0 nave, 1 transept and chancel, 2 Lady Chapel: drawn apart, so that what cannot be seen is left out
export const inStep = (u, v) => Math.abs(u) < 2.2 && v >= 49.75 && v < 51.6; // the flight in front of the portal

// collision: every wall as segments, with the main door open
export function segments() {
  const L = [], line = (...p) => { for (let i = 0; i + 1 < p.length; i++) L.push([p[i], p[i + 1]]); }, ring = (r) => line(...r, r[0]);
  const { door, vest, lady, chap } = P;
  for (const s of [-1, 1]) {
    // outside skin, then the inside one
    line([s * 1.55, 47.9], [s * 2.4, 49.5], [s * 4.3, 49.5], [s * 4.3, 42.95], [s * 10.3, 42.95], [s * 10.3, 18.5], [s * 17.3, 18.5], [s * 17.3, 5.5], [s * 10.3, 5.5], [s * 10.2, 0.4], [s * 12.8, 0.5], [s * 14.9, -1.5], [s * 14.9, -4.4], [s * 13.2, -6], [s * 14.8, -7.7], [s * 14.8, -10.6], [s * 12.9, -12.3], [s * 12.9, -15.2], [s * 10.6, -17.2], [s * 5.8, -17.2], [s * 5.9, -25.5], [s * 2.8, -28.6], [0, -28.7]);
    line([s * door.w, 47.9], [s * door.w, vest.v1], [s * vest.w, vest.v1], [s * vest.w, vest.v0], [s * 1.6, vest.v0], [s * 1.6, 42.2], [s * 9.25, 42.2], [s * 9.25, 17.9], [s * 16.3, 17.9], [s * 16.3, 6.1], [s * 9.25, 6.1], [s * 9.25, P.chapV[0] + chap.w]);
    line([s * 9.25, P.chapV[0] - chap.w], [s * 9.25, P.chapV[1] + chap.w]); line([s * 9.25, P.chapV[1] - chap.w], [s * 9.25, P.amb], [s * P.wo, P.amb]); { const { v, hw } = lady.side; line([s * lady.w, lady.vc], [s * lady.w, v - hw], [s * P.wo, v - hw], [s * P.wo, P.amb]); line([s * lady.w, P.open], [s * lady.w, v + hw], [s * P.wo, v + hw], [s * P.wo, P.open]); ring(box(s * 4.35, P.open, s * P.w, P.end + 0.2)); }
    for (const v of P.chapV) { const r = chapelRing(s, v); line([s * 9.25, v + chap.w], ...r, [s * 9.25, v - chap.w]); ring(box(s * 13.9, v - 1, s * 12.6, v + 1)); }
    line([s * 7.3, 36], [s * 7.3, 36.01]); if (s > 0) ring(box(s * 6.3, -16.6, s * 8.7, -15.5));
  }
  line(...ladyEnd());
  for (const [u, v, r] of pierSpots()) ring(Array.from({ length: 8 }, (_, i) => [u + Math.cos(i * Math.PI / 4) * r, v + Math.sin(i * Math.PI / 4) * r]));
  return L.map(([a, b]) => [fromUV(...a), fromUV(...b)]);
}
// what the camera may look over: pews, altars, the font, chapel furniture. Solid enough to walk round
export function lowSegments() {
  const L = [], ring = (r) => r.forEach((p, i) => L.push([p, r[(i + 1) % r.length]]));
  ring(box(-2.1, -27.4, 2.1, -25.6)); ring(box(-0.74, -21.87, 0.74, -20.93)); ring(box(3.0, -25.75, 4.0, -24.95)); ring(box(2.7, -26.4, 3.3, -25.9)); ring(box(-3.75, -25.8, -3.15, -25.2)); ring([[-4.7, -5.0], [-2.75, -3.75], [-1.5, -2.65], [0, -2.25], [1.5, -2.65], [2.75, -3.75], [4.7, -5.0], ...Array.from({ length: 9 }, (_, i) => [Math.cos(i * Math.PI / 8) * 4.25, P.apV + 0.2 - Math.sin(i * Math.PI / 8) * 4.25])]); /* the high altar with its round steps: one can walk round it */ ring(box(-1.55, 6.9, 1.55, 8.2)); ring(box(-3.1, 3.3, -2.3, 4.0)); for (const s of [-1, 1]) { ring(box(s * 3.06, -23.15, s * 4.6, -17.85)); ring(box(s * 0.7, -19.8, s * 2.88, -18.2)); ring(box(s * 1.7, 7.5, s * 2.15, 8.0)); ring(box(s * 0.95, -2.25, s * 2.85, 1.25)); for (const [a, c] of CHOIR_BENCHES) ring(box(s * 3.36, a, s * 4.74, c)); ring(box(s * 0.85, 8.2, s * 1.25, 8.6)); ring(box(s * 2.75, 44.6, s * 3.4, 46.0)); }
  ring(Array.from({ length: 8 }, (_, i) => [-3.45 + Math.sin(i * Math.PI / 4) * 0.6, 40.4 + Math.cos(i * Math.PI / 4) * 0.6])); // the font, beside the way in
  for (const s of [-1, 1]) { ring(box(s * 8.58, -15.36, s * 9.2, -13.84)); /* votive stand */ ring(box(s * 1.31, 18.7, s * 4.27, 35.9)); ring(box(s * 6.9, 18.7, s * 9.2, 35.9)); ring(box(s * 7, 7.35, s * 13.1, 11.35)); ring(box(s * 7, 12.55, s * 13.1, 16.55)); let run = []; for (const [u, v, l] of PEWS) if (l === 4.26 && u * s > 0) { if (run.length && v - run[run.length - 1] > 1.5) { ring(box(s * 4.2, run[0] - 0.35, s * 5.58, run[run.length - 1] + 0.4)); run = []; } run.push(v); } ring(box(s * 4.2, run[0] - 0.35, s * 5.58, run[run.length - 1] + 0.4)); }
  return L.map(([a, b]) => [fromUV(...a), fromUV(...b)]);
}
// ---- light, shared by the bake and the live shaders
export const GRID = { lo: [-17, 0.4, -29.5], step: 0.5, n: [68, 36, 154] }; // to u 17, y 18.4, v 47.5
export const SUN = [19, 16.4, 12.8], LAMP = [2.9, 2.3, 1.65], GI_SCALE = 6;
export function sunLocal(d = null) { // campus sun turned into the building's frame
  const [x, y, z] = d || sunVector(), t = 0.0412241;
  return [x * Math.cos(t) - z * Math.sin(t), y, x * Math.sin(t) + z * Math.cos(t)];
}
