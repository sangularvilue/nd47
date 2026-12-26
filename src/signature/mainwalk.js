// Main Building for walkers: the front steps, the porch and the two iron stairs carry, the walls stand where the model has them (before: the surveyed outline, which cut through the porch).
// Heights go by the tables of mainroof.js, so steps and feet cannot part. The doors stay shut: there is no inside.
import { shiftY, toHero } from './mainroof.js';

export const MAIN = 16131680;
const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241), site = ([a, b]) => [19.4 + a * CS + b * SN, -28.5 + a * SN - b * CS], box = (a0, a1, b0, b1) => [[a0, b1], [a1, b1], [a1, b0], [a0, b0]].map(site), both = (l) => l.flatMap(([a0, a1, b0, b1]) => [[a0, a1, b0, b1], [-a1, -a0, b0, b1]]);
/** The surveyed outline with the porch opened up to the wall behind it */
export function mainOutline(o) {
  const front = (p) => { const [a, b] = toHero(...p); return Math.abs(a) < 10 && b > -2; }, i = o.findIndex((p, k) => front(p) && !front(o[(k + o.length - 1) % o.length])); if (i < 0) return o;
  const r = [...o.slice(i), ...o.slice(0, i)].filter((p) => !front(p)), W = [[-9.2, 0.05], [-9.2, 2.1], [-3.68, 2.1], [-3.68, 3.08], [3.68, 3.08], [3.68, 2.1], [9.2, 2.1], [9.2, 0.05]], a = toHero(...r[r.length - 1])[0]; return [...r, ...(a < 0 ? W : W.reverse()).map(site)];
}
/** Balustrades, column pairs, cheeks and piers of the steps; bays and rails of the side doors */
export const mainSolids = () => both([[7.42, 7.7, 2.1, 6.12], [2.95, 7.42, 5.4, 6.12], [1.8, 2.95, 5.36, 5.92], [2.25, 2.95, 5.9, 6.7], [2.3, 2.85, 6.1, 13.7], [2.24, 3.2, 9.48, 10.48], [2.3, 3.5, 13.15, 14.45],
  [22.65, 31.3, -20.2, -18.66], [24.5, 29.4, -18.7, -18.14], [24.5, 25.42, -18.7, -17.68], [28.46, 29.4, -18.7, -17.68], [25.42, 25.64, -17.7, -12.62], [28.24, 28.5, -17.7, -12.62]]).map((q) => box(...q));

const steps = (b) => (b > 13.96 ? 0 : b > 10.6 ? Math.min(12, Math.floor((13.96 - b) / 0.3) + 1) : b > 9.41 ? 12 : Math.min(24, 13 + Math.floor((9.41 - b) / 0.3)));
const front = (a, b) => (b > 13.96 ? null : b > 6.05 ? (Math.abs(a) < 2.3 ? shiftY(0.95 + 0.1533 * steps(b), 0, 7) : null) : shiftY(4.63, 0, 4)), iron = (a, b) => (b > -13 ? null : shiftY(1.11 + 0.1883 * Math.min(18, Math.floor((-13.05 - b) / 0.25) + 1), 27, -15));
const ground = (a0, a1, b0, b1, h) => { const P = box(a0, a1, b0, b1), x = P.map((p) => p[0]), y = P.map((p) => p[1]); return { level: null, climb: true, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y), h: (px, py) => { const [a, b] = toHero(px, py); return a < a0 || a > a1 || b < b0 || b > b1 ? null : h(a, b); } }; };
export const mainGround = () => [ground(-7.7, 7.7, 2, 14, front), ground(25.4, 28.5, -18.3, -13, iron), ground(-28.5, -25.4, -18.3, -13, iron)];
