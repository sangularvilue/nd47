// At the Grotto nobody chats in a ring: people stand quietly behind the kneeler or a little way back, each for themselves or a family together, and look at
// the candles or up at the niche; two have gone in to light one. Places in the Grotto's own metres (grotto/plan.js). No three.js here.
import { toPlan } from '../grotto/plan.js';
const NICHE = [4.5, 0], RACK = [-3.4, -1.2], WHO = [ // x, z, looks at, act, child
  [-6.9, 4.95, RACK, 'still'], [-5.85, 5.05, RACK, 'still'], [-5.3, 5.0, RACK, 'still', 1], [-3.05, 5.15, NICHE, 'still'], [-0.75, 4.95, RACK, 'still'], [0.0, 5.1, NICHE, 'still'], // at the kneeler
  [-5.35, 1.75, [-5.4, -1.2], 'still'], [-4.55, 1.95, [-5.0, -1.2], 'still', 1], // inside, at the racks
  [3.55, 8.3, NICHE, 'still'], [4.25, 8.1, NICHE, 'still'], [-3.9, 8.7, NICHE, 'still'], [-7.5, 7.9, RACK, 'still'], [-6.85, 8.2, NICHE, 'listen', 1], [-6.25, 7.8, NICHE, 'still'], [5.9, 10.6, NICHE, 'photo'], [6.75, 10.9, NICHE, 'wait'], // further back
];
export const HUSH = [[-8.6, 7.4, 11.4], [0, 7.4, 11.4]]; // nobody else gathers here: the court before the rock, local x, z, radius
export const hush = (x, y) => HUSH.some(([a, b, r]) => { const [p, q] = toPlan(a, b); return Math.hypot(x - p, y - q) < r; });
export const devout = () => WHO.map(([x, z, to, act, child]) => { const [a, b] = toPlan(x, z), [c, d] = toPlan(...to); return { set: true, x: a, y: b, h: Math.atan2(c - a, -(d - b)), act, role: child ? 'child' : '' }; });
export const ENCLOSURE = [[-8.4, -5], [4.2, -5], [4.2, 4.3], [-8.4, 4.3]].map(([x, z]) => toPlan(x, z)); // fence, kneeler and the statue on her knees
