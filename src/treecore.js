// Tree growth. Broadleaves: twig ends are spread evenly in the outer shell of a species-shaped crown and joined back to the stems on short ways, so the crown is closed by leaves
// and the wood inside is bare. Conifers: whorls on a straight leader.
// Every tree gives wood tubes and leaf cards (small leafy sprays from assets/tex/sprays.webp) in two levels of detail.
import { mulberry } from './rand.js';

let THREE; export const use = (t) => { THREE = t; }; // nothing is imported by name here: this file also runs in a worker (src/treework.js), which has no import map

export const KEEP = 0.55, GROW = 1.22, CAST = 0.3;             // the simplified level keeps this share of the sprays and enlarges them; shadows are cast by the share CAST, larger still
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// h height, cb crown base, r crown radius, prof(t) radius along the crown (0 base .. 1 top), rt trunk radius, tw spray size, n sprays
const dome = (a, b) => (t) => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.94 + 0.06), a)), b);
// Broadleaves: fine length of a growth step, shell distance between twig ends, leaders stems the trunk divides into, fork height of the first division (share of cb), out how far
// the stems lean out, vase they rise first and arch over later, droop of the lowest twigs, open extra gaps, lean of the trunk, imp pixels of one far view
export const VARIANTS = [
  { id: 'mapleS', sp: 'maple', h: 6.5, cb: 1.6, r: 2.5, prof: dome(0.8, 0.6), rt: 0.095, tw: 0.44, cells: [0, 1], bark: 'maple', fine: 0.26, shell: 0.557, leaders: 2, mid: 1340, bough: 0.4, fork: 0.7, lean: 0.03, sweep: [0.1, 0.6], point: 0.25, imp: 80 },
  { id: 'mapleM', sp: 'maple', h: 13, cb: 2.8, r: 5.3, prof: dome(0.74, 0.54), rt: 0.22, tw: 0.5, cells: [0, 1], bark: 'maple', fine: 0.32, shell: 0.748, leaders: 3, mid: 2960, bough: 0.31, fork: 0.92, lean: 0.02, sweep: [0.45, 0.3], point: 0.38, imp: 144 },
  { id: 'mapleM2', sp: 'maple', h: 13.6, cb: 2.7, r: 5.1, prof: dome(0.66, 0.6), rt: 0.23, tw: 0.5, cells: [1, 0], bark: 'maple', fine: 0.32, shell: 0.748, leaders: 2, mid: 2850, bough: 0.33, fork: 0.58, lean: 0.1, seed: 5311, sweep: [0.45, 0.3], point: 0.38, imp: 128 },
  { id: 'mapleL', sp: 'maple', h: 20, cb: 3.6, r: 8.2, prof: dome(0.74, 0.52), rt: 0.38, tw: 0.61, cells: [0, 1], bark: 'maple', fine: 0.42, shell: 0.896, leaders: 4, mid: 3920, bough: 0.27, sweep: [0.45, 0.3], point: 0.38, imp: 160 },
  { id: 'mapleL2', sp: 'maple', h: 20.6, cb: 4.4, r: 7.4, prof: dome(0.86, 0.56), rt: 0.4, tw: 0.61, cells: [1, 0], bark: 'maple', fine: 0.42, shell: 0.896, leaders: 3, mid: 3430, bough: 0.28, fork: 1.0, lean: 0.09, seed: 7703, sweep: [0.45, 0.3], point: 0.38, imp: 160 },
  // wide, with low limbs that leave the trunk almost level
  { id: 'oakM', sp: 'oak', h: 14, cb: 3.0, r: 6.1, prof: dome(0.68, 0.5), rt: 0.28, tw: 0.56, cells: [2, 3], bark: 'oak', fine: 0.34, shell: 0.827, leaders: 3, mid: 3120, bough: 0.32, flat: 0.62, rise: 0.25, fork: 0.85, out: 1.45, droop: 0.09, lean: 0.05, sweep: [0.1, 0.35], point: 0.2, imp: 144 },
  { id: 'oakL', sp: 'oak', h: 23, cb: 4.2, r: 8.9, prof: dome(0.72, 0.48), rt: 0.5, tw: 0.66, cells: [2, 3], bark: 'oak', fine: 0.44, shell: 0.979, leaders: 4, mid: 4540, bough: 0.27, flat: 0.6, rise: 0.25, fork: 0.9, out: 1.4, droop: 0.1, lean: 0.03, sweep: [0.1, 0.35], point: 0.2, imp: 160 },
  // pin oak: one straight stem and a cone of many thin limbs, the lowest hanging, the middle ones level, the top ones rising
  { id: 'pinoakM', sp: 'pinoak', h: 15, cb: 2.8, r: 4.9, prof: (t) => Math.min(1, 0.8 + t * 2) * Math.pow(1 - t * 0.97, 0.72), rt: 0.23, tw: 0.52, cells: [2, 3], bark: 'oak', fine: 0.32, shell: 0.731, leaders: 1, droop: 0.12, lean: 0.01, mid: 2420, bough: 0.29, flat: 0.5, cone: 1, imp: 128 },
  // a vase: steep stems from one height that arch over at the top, the outermost twigs hanging
  { id: 'elmM', sp: 'elm', h: 14, cb: 4.0, r: 5.0, prof: dome(1.9, 0.72), rt: 0.23, tw: 0.52, cells: [4], bark: 'oak', fine: 0.32, shell: 0.739, leaders: 4, mid: 2380, bough: 0.32, rise: 1.1, fork: 0.8, vase: 1, droop: 0.12, lean: 0.03, sweep: [0.5, -1.0], point: 0.35, imp: 144 },
  { id: 'elmL', sp: 'elm', h: 22, cb: 6.2, r: 8.2, prof: dome(2.0, 0.72), rt: 0.42, tw: 0.62, cells: [4], bark: 'oak', fine: 0.44, shell: 0.905, leaders: 5, mid: 3210, bough: 0.27, rise: 1.1, fork: 0.8, vase: 1, droop: 0.12, lean: 0.02, sweep: [0.5, -1.0], point: 0.35, imp: 160 },
  // dense and oval, one stem to the top
  { id: 'lindenS', sp: 'linden', h: 6.5, cb: 1.8, r: 2.15, prof: dome(0.8, 0.46), rt: 0.085, tw: 0.42, cells: [6], bark: 'maple', fine: 0.26, shell: 0.557, leaders: 1, mid: 1030, bough: 0.4, droop: 0.08, lean: 0.02, sweep: [-0.05, 0.6], point: 0, lumpy: 0.35, ragged: 0.15, imp: 80 },
  { id: 'lindenM', sp: 'linden', h: 15, cb: 2.9, r: 4.5, prof: dome(0.72, 0.5), rt: 0.24, tw: 0.52, cells: [6], bark: 'maple', fine: 0.32, shell: 0.783, leaders: 1, mid: 2730, bough: 0.31, droop: 0.13, lean: 0.02, sweep: [-0.3, 1.1], point: 0.1, lumpy: 0.45, ragged: 0.15, imp: 128 },
  { id: 'sycamoreL', sp: 'sycamore', h: 23, cb: 5.2, r: 8.5, prof: dome(0.85, 0.5), rt: 0.45, tw: 0.7, cells: [7], bark: 'smooth', fine: 0.46, shell: 0.972, leaders: 3, mid: 3890, bough: 0.29, air: 0.92, rise: 0.35, fork: 1.0, out: 1.2, lean: 0.06, imp: 160 },
  // feathery and open, the top broad and flat
  { id: 'locustM', sp: 'locust', h: 13.5, cb: 3.6, r: 6.2, prof: dome(1.15, 0.55), rt: 0.2, tw: 0.6, cells: [8], bark: 'oak', fine: 0.34, shell: 1.0, leaders: 3, mid: 2600, bough: 0.29, flat: 0.44, air: 1.02, rise: 0.6, fork: 0.8, out: 1.2, lean: 0.035, open: 0.06, sweep: [0.3, 0.1], point: 0.45, imp: 128 },
  { id: 'birchM', sp: 'birch', h: 11.5, cb: 2.9, r: 2.85, prof: dome(0.66, 0.75), rt: 0.12, tw: 0.46, cells: [9], bark: 'smooth', foot: 0.8, tint: 0xf6f2ea, fine: 0.28, shell: 0.574, leaders: 1, mid: 1680, bough: 0.36, droop: 0.13, lean: 0.05, open: 0.04, imp: 128 },
  { id: 'beechM', sp: 'beech', h: 12, cb: 2.3, r: 5.6, prof: dome(0.66, 0.58), rt: 0.2, tw: 0.52, cells: [5], bark: 'smooth', fine: 0.32, shell: 0.835, leaders: 2, mid: 2360, bough: 0.31, flat: 0.55, rise: 0.3, fork: 1.0, droop: 0.09, lean: 0.03, imp: 128 },
  { id: 'multiS', sp: 'multi', h: 5, cb: 1.15, r: 2.6, prof: dome(0.95, 0.55), rt: 0.075, tw: 0.38, cells: [5], bark: 'maple', stems: 5, fine: 0.22, shell: 0.539, leaders: 5, mid: 1120, bough: 0.42, fork: 0.08, out: 0.9, droop: 0.06, imp: 80 },
  // conifers. gap between whorls, arms in a whorl, len(t) length of a branch, slope(t) how it leaves the trunk, tip how far its end lifts, sag of the middle, hang share of shoots that hang, side spacing and length of the side twigs
  { id: 'weepL', sp: 'weep', con: 1, h: 23, cb: 1.6, r: 6.0, rt: 0.42, tw: 0.56, cells: [12], bark: 'pine', gap: 1.05, arms: 4.4, len: (t) => Math.pow(1 - t, 0.6), slope: (t) => 0.1 + 0.4 * t, tip: 0.1, sag: 0.5, hang: 0.85, veil: 1.3, side: [0.85, 0.36], mid: 6000, imp: 160, needle: 1 },
  // pines are grown by pines(): few unequal limbs, bare inside, feathery at the end. side: how unequal the quarters of the crown are, bare: how far a low limb is naked, bend: how the trunk wanders, dead: stubs under the crown, black: a black pine, its tufts upright at the twig ends
  { id: 'pineM', seed: 5184, cones: [22, 0.15, 0.016, 0.5], sp: 'pine', con: 1, h: 14, cb: 2.5, r: 4.6, rt: 0.21, tw: 0.56, cells: [10], bark: 'pine', tint: 0x8a827a, gap: 1.12, arms: 4.8, len: (t) => Math.min(1, 0.7 + 1.5 * t) * Math.pow(1 - t, 0.6), slope: (t) => 0.02 + 0.9 * t * t, quarters: 0.55, bare: 0.34, bend: 0.35, dead: 9, mid: 3300, imp: 208, needle: 1 },
  { id: 'pineL', seed: 5184, cones: [34, 0.16, 0.017, 0.5], sp: 'pine', con: 1, h: 23, cb: 4.2, r: 7.2, rt: 0.36, tw: 0.72, cells: [10], bark: 'pine', tint: 0x8a827a, gap: 1.46, arms: 5.1, len: (t) => Math.min(1, 0.66 + 1.4 * t) * Math.pow(1 - t, 0.52), slope: (t) => -0.04 + 0.85 * t * t, quarters: 0.7, bare: 0.4, bend: 0.6, dead: 14, mid: 4600, imp: 224, needle: 1 },
  { id: 'spruceS', sp: 'spruce', con: 1, h: 7, cb: 0.1, r: 2.0, rt: 0.09, tw: 0.33, cells: [12, 13], bark: 'pine', gap: 0.3, arms: 5.5, len: (t) => Math.pow(1 - t, 0.86), slope: (t) => -0.12 + 0.85 * t, tip: 0.3, sag: 0.1, hang: 0.3, side: [0.24, 0.46], mid: 2500, imp: 80, needle: 1 },
  { id: 'spruceM', cones: [70, 0.15, 0.025, 0.45], sp: 'spruce', con: 1, h: 15, cb: 0.12, r: 3.4, rt: 0.2, tw: 0.5, cells: [12], bark: 'pine', gap: 0.62, arms: 5.6, len: (t) => Math.pow(1 - t, 0.84), slope: (t) => -0.3 + 1.05 * t, tip: 0.5, sag: 0.18, hang: 0.6, side: [0.29, 0.42], mid: 4600, imp: 144, needle: 1 },
  // the same limbed up as groundskeepers do it where a crown reaches over a kerb or a walk: a clear trunk of head height and more
  { id: 'spruceU', cones: [40, 0.14, 0.024, 0.5], sp: 'spruce', set: 'limbed', con: 1, h: 10.5, cb: 2.85, r: 2.75, rt: 0.17, tw: 0.44, cells: [12], bark: 'pine', gap: 0.5, arms: 5.6, len: (t) => Math.min(1, 0.8 + 1.2 * t) * Math.pow(1 - t, 0.8), slope: (t) => -0.16 + 0.9 * t, tip: 0.45, sag: 0.14, hang: 0.5, side: [0.28, 0.42], mid: 3600, imp: 128, needle: 1 },
  { id: 'spruceL', cones: [110, 0.16, 0.027, 0.4], sp: 'spruce', con: 1, h: 22, cb: 0.3, r: 4.5, rt: 0.3, tw: 0.62, cells: [12], bark: 'pine', gap: 0.84, arms: 5.4, len: (t) => Math.pow(1 - t, 0.82), slope: (t) => -0.34 + 1.1 * t, tip: 0.52, sag: 0.2, hang: 0.62, side: [0.37, 0.42], mid: 4600, imp: 144, needle: 1 },
  { id: 'bspruceM', cones: [45, 0.085, 0.015, 0.6], sp: 'bspruce', con: 1, h: 10, cb: 0.12, r: 2.7, rt: 0.17, tw: 0.34, cells: [13], bark: 'pine', gap: 0.38, arms: 6, len: (t) => Math.pow(1 - t, 0.92), slope: (t) => 0.02 + 0.5 * t, tip: 0.12, sag: 0.05, hang: 0, stiff: 1, side: [0.24, 0.46], mid: 5000, imp: 128, needle: 1 },
  { id: 'hemlockM', sp: 'hemlock', con: 1, h: 15, cb: 1.2, r: 4.2, rt: 0.2, tw: 0.48, cells: [12], bark: 'pine', gap: 0.54, arms: 4.4, len: (t) => Math.min(1, 0.85 + t) * Math.pow(1 - t, 0.72), slope: (t) => 0.05 + 0.45 * t, tip: -0.25, sag: 0, hang: 0.25, side: [0.32, 0.5], mid: 4600, imp: 128, needle: 1 },
  // arborvitae: a narrow flame of upright fans, green to the ground
  { id: 'arborS', sp: 'arbor', con: 1, h: 5, cb: 0.05, r: 0.8, rt: 0.07, tw: 0.34, cells: [11], bark: 'pine', fans: 4600, mid: 2100, imp: 112, needle: 1 },
  // a young one beside a walk, its lower limbs taken off
  { id: 'mapleU', set: 'youngmaple', sp: 'maple', h: 6.3, cb: 2.45, r: 1.95, prof: dome(0.8, 0.62), rt: 0.075, tw: 0.42, cells: [0, 1], bark: 'maple', fine: 0.25, shell: 0.53, leaders: 2, mid: 760, bough: 0.4, fork: 0.7, lean: 0.03, sweep: [0.1, 0.6], point: 0.25, imp: 80 },
  // other individuals of the pines, so that neighbours differ: a black pine with a rounded head on bare arching limbs, a white one that lost a side, an old one with two leaders
  { id: 'pineB', seed: 5147, cones: [40, 0.07, 0.018, 0.5], sp: 'pine', con: 1, h: 14.6, cb: 4.3, r: 5.0, rt: 0.23, tw: 0.58, cells: [10], bark: 'pine', tint: 0x8a827a, gap: 1.22, arms: 4.1, len: (t) => Math.min(1, 0.72 + 1.2 * t) * Math.pow(1 - t ** 2.4, 0.6), slope: (t) => 0.16 + 0.75 * t * t, quarters: 0.6, bare: 0.46, bend: 0.7, dead: 12, black: 1, mid: 3300, imp: 208, needle: 1 },
  { id: 'pineW', seed: 7182, cones: [26, 0.15, 0.016, 0.5], sp: 'pine', con: 1, h: 17, cb: 2.7, r: 5.6, rt: 0.27, tw: 0.62, cells: [10], bark: 'pine', tint: 0x8a827a, gap: 1.28, arms: 4.2, len: (t) => Math.min(1, 0.8 + 1.0 * t) * Math.pow(1 - t, 0.5), slope: (t) => 0.8 * t * t, quarters: 0.7, bare: 0.4, bend: 0.6, dead: 14, mid: 3700, imp: 208, needle: 1 },
  { id: 'pineT', cones: [34, 0.16, 0.017, 0.5], sp: 'pine', con: 1, h: 20, cb: 4.0, r: 6.8, rt: 0.33, tw: 0.68, cells: [10], bark: 'pine', tint: 0x8a827a, gap: 1.2, arms: 4.8, len: (t) => Math.min(1, 0.7 + 1.4 * t) * Math.pow(1 - t, 0.5), slope: (t) => -0.02 + 0.8 * t * t, quarters: 0.7, bare: 0.4, bend: 0.6, dead: 14, twin: 0.5, mid: 4300, imp: 208, needle: 1 },
  // hemlocks and a spruce of a dark wood (the Grotto), each another age: an old one, bare for a third of its height; one half grown that has lost its shaded side; an old one that hangs out over a path;
  // a young slender one; a low spreading one under the others. tilt: how far it leans, dead: dead limbs on the trunk, poor: the share of branches it has lost
  { id: 'hemlockO', sp: 'hemlock', set: 'wood', con: 1, h: 14, cb: 4.4, r: 3.7, rt: 0.2, tw: 0.46, cells: [12], bark: 'pine', gap: 0.62, arms: 4, len: (t) => Math.min(1, 0.6 + 1.6 * t) * Math.pow(1 - t, 0.66), slope: (t) => -0.12 + 0.5 * t, tip: -0.3, sag: 0.1, hang: 0.4, side: [0.36, 0.5], tilt: 0.03, dead: 26, poor: 0.42, mid: 3600, imp: 128, needle: 1 },
  { id: 'hemlockE', sp: 'hemlock', set: 'wood', con: 1, h: 11.5, cb: 3.3, r: 3.0, rt: 0.15, tw: 0.44, cells: [12], bark: 'pine', gap: 0.52, arms: 4.2, len: (t) => Math.min(1, 0.7 + 1.4 * t) * Math.pow(1 - t, 0.74), slope: (t) => 0.02 + 0.5 * t, tip: -0.2, sag: 0, hang: 0.3, side: [0.32, 0.5], tilt: 0.06, dead: 16, poor: 0.44, mid: 3200, imp: 112, needle: 1 },
  { id: 'hemlockF', sp: 'hemlock', set: 'wood', con: 1, h: 11, cb: 3.0, r: 3.9, rt: 0.17, tw: 0.46, cells: [12], bark: 'pine', gap: 0.66, arms: 3.8, len: (t) => Math.min(1, 0.85 + t) * Math.pow(1 - t, 0.6), slope: (t) => 0.12 + 0.35 * t, tip: -0.5, sag: -0.12, hang: 0.55, side: [0.36, 0.52], tilt: 0.09, dead: 10, poor: 0.4, mid: 3400, imp: 112, needle: 1 },
  { id: 'hemlockY', sp: 'hemlock', set: 'wood', con: 1, h: 6.8, cb: 0.5, r: 1.75, rt: 0.075, tw: 0.36, cells: [12], bark: 'pine', gap: 0.4, arms: 3.6, len: (t) => Math.pow(1 - t, 0.8), slope: (t) => 0.1 + 0.6 * t, tip: -0.25, sag: 0, hang: 0.25, side: [0.28, 0.5], tilt: 0.04, dead: 5, poor: 0.36, mid: 1800, imp: 80, needle: 1 },
  { id: 'hemlockD', sp: 'hemlock', set: 'wood', con: 1, h: 4.4, cb: 0.25, r: 2.2, rt: 0.075, tw: 0.36, cells: [12], bark: 'pine', gap: 0.42, arms: 3.8, len: (t) => Math.pow(1 - t, 0.5), slope: (t) => 0.2 + 0.4 * t, tip: -0.35, sag: -0.1, hang: 0.35, side: [0.3, 0.52], tilt: 0.1, dead: 3, poor: 0.3, mid: 1500, imp: 80, needle: 1 },
  { id: 'spruceO', cones: [50, 0.15, 0.025, 0.55], sp: 'spruce', set: 'wood', con: 1, h: 13, cb: 3.0, r: 2.7, rt: 0.17, tw: 0.46, cells: [12], bark: 'pine', gap: 0.62, arms: 4.6, len: (t) => Math.min(1, 0.8 + t) * Math.pow(1 - t, 0.8), slope: (t) => -0.35 + 1.0 * t, tip: 0.45, sag: 0.15, hang: 0.55, side: [0.3, 0.42], tilt: 0.03, dead: 20, poor: 0.4, mid: 3200, imp: 112, needle: 1 },
];

const vnoise = (() => {                             // smooth 3D value noise 0..1
  const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, f = (t) => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = f(x - i), v = f(y - j), w = f(z - k);
    return L(L(L(h(i, j, k), h(i + 1, j, k), u), L(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), u), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w); };
})();

// Trees with shell: planned from the outside in. Twig ends stand evenly, a set distance apart, in the outer layer of the crown where the light is,
// and the few steep stems the trunk forks into send limbs, branches and twigs out to reach every one of them.
// So every twig carries leaves, the outline is closed by leaves and not by masses, and the wood inside is bare and rises steeply, as on a maple in a lawn.
function outsideIn(s, rng) {
  const cH = s.h - s.cb, R = s.r, D = s.fine, lumpy = s.lumpy ?? 1, sd = rng() * 50, lean = rng() * 6.283, N = [], add = (x, y, z, k) => N.push({ x, y, z, to: -1, w: 1, ...k }) - 1;
  const env = (a, t) => R * s.prof(t) * (1 + 0.44 * lumpy * (vnoise(Math.cos(a) * 1.6 + sd, t * 3.4, Math.sin(a) * 1.6 + sd) - 0.5) + 0.4 * lumpy * (vnoise(Math.cos(a) * 4 + sd, t * 9, Math.sin(a) * 4) - 0.5) + (0.07 + (s.lean || 0)) * Math.cos(a - lean));
  // trunk, and the stems it forks into one above the other
  let last = -1; const stem = [], put = (x, y, z, p) => { const i = add(x, y, z, { stem: 1 }); N[i].to = p; stem.push(i); return i; }, fork = s.cb * (s.fork ?? 0.82), tilt = (y) => (s.lean || 0) * Math.min(y, s.cb * 1.5) * Math.min(1, y), top = s.cb + cH * 0.86, foot = [];
  for (let y = 0; y < fork + (s.leaders - 2) * D * 1.3 + 0.01; y += D) { const k = y / s.h; last = put(Math.cos(lean) * tilt(y) + Math.cos(lean) * R * (s.vase ? 0.02 : 0.05) * Math.sin(k * 9) + (vnoise(y * 0.5, sd, 1) - 0.5) * R * (s.vase ? 0.045 : 0.11) * Math.min(1, k * 5), y, Math.sin(lean) * tilt(y) + Math.sin(lean) * R * (s.vase ? 0.02 : 0.05) * Math.sin(k * 9) + (vnoise(y * 0.5, 3, sd) - 0.5) * R * (s.vase ? 0.045 : 0.11) * Math.min(1, k * 5), last); foot.push(last); }
  for (let k = 0; k < s.leaders; k++) {      // no pole to the top: the trunk itself divides, and every stem leans out before it turns up; one of them, chance decides which, stays steeper
    const a = lean + 2 + k * (6.283 / s.leaders) + (rng() - 0.5) * 0.7, b = foot[Math.min(foot.length - 1, foot.length - s.leaders + 1 + Math.min(k, s.leaders - 2))], steep = k === s.leaders - 2 ? 0.55 : 1, L = (top - N[b].y) * (0.8 + 0.18 * rng()) / (steep < 1 ? 0.95 : 1); let p = b, x = N[b].x, y = N[b].y, z = N[b].z;
    for (let d = 0; d < L; d += D) { const f = d / L, out = (s.leaders < 2 ? 0.07 : s.vase ? 0.2 + 0.75 * f * f : 0.8 * (1 - f) * (s.out || 1) + 0.2) * (0.8 + 0.4 * rng()) * steep, l = Math.hypot(out, 1), aa = a + 0.9 * (vnoise(d * 0.6, k * 9, sd) - 0.5); x += Math.cos(aa) * out / l * D; z += Math.sin(aa) * out / l * D; y += D / l; if (Math.hypot(x, z) > 0.62 * env(aa, (y - s.cb) / cH)) break; p = put(x, y, z, p); }
  }
  // boughs: the crown is not one shell but some dozens of leafy masses, each on a limb of its own, with hollows and sky between them
  const B = [], bs = s.bough || 0.3, flat = s.flat || 0.74, air = s.air || 0.84, sag = (f, t) => (s.droop || 0.13) * f * f * cH * (1 - t) ** 2;
  // the underside is no shelf: here a limb hangs, there the crown opens as high as a third of its height
  const under = (a, q) => s.cb + (s.ragged ?? 0.3) * cH * q * Math.max(0, 1.7 * (vnoise(Math.cos(a) * 1.9 + sd + 20, sd, Math.sin(a) * 1.9) - 0.32));
  for (let i = 0; i < 1500 && B.length < 64; i++) {
    const t = i ? (s.vase ? 0.15 + 0.83 * Math.pow(rng(), 0.92) : 0.02 + 0.96 * Math.pow(rng(), 0.92)) : 0.94, a = rng() * 6.283, m = s.prof(t), e = env(a, t), k = R * bs * (0.72 + 0.5 * rng()) * (0.6 + 0.45 * Math.min(1, m)); if (rng() > m + 0.12) continue;
    const q = Math.max(0, e - k * (0.7 + 0.3 * rng())) * (i ? 1 : 0.3), x = Math.cos(a) * q, z = Math.sin(a) * q, y = Math.min(s.h - k * flat * 0.9, Math.max(under(a, q / R) + k * flat * (0.15 + 0.8 * rng()), s.cb + t * cH) - sag(q / R, t));
    if (B.every((o) => (o.x - x) ** 2 + ((o.y - y) / flat) ** 2 + (o.z - z) ** 2 > ((o.k + k) * air) ** 2)) B.push({ x, y, z, k, t });
  }
  const W = [], to = (i) => { const n = N[i], q = N[n.to]; if (!q) return [0, 1, 0]; const l = Math.hypot(n.x - q.x, n.y - q.y, n.z - q.z) || 1; return [(n.x - q.x) / l, (n.y - q.y) / l, (n.z - q.z) / l]; };
  for (const j of stem) if (N[j].y > fork) W.push({ i: j, d: to(j), L: 0, k: 0, c: -1 });
  // thin wood never runs straight: it turns a little at every bud, sags under its leaves and lifts its tip
  const grow = (b, i, own, bend, zigs) => {
    const n = N[i], q = N[b.i], l = Math.hypot(n.x - q.x, n.y - q.y, n.z - q.z), m = Math.max(1, Math.round(l / D)), c = [q.x + b.d[0] * l * bend, q.y + b.d[1] * l * bend, q.z + b.d[2] * l * bend]; b.k++; let p = b.i, L = b.L;
    const hx = n.z - q.z, hz = q.x - n.x, hl = Math.hypot(hx, hz) || 1, zig = Math.min(0.055, 0.03 * l + 0.012) * zigs, vz = rng() - 0.5, low = 0.1 * l * Math.min(1, hl / (l || 1));
    for (let k = 1; k <= m; k++) { const t = k / m, u = 1 - t, x = u * u * q.x + 2 * u * t * c[0] + t * t * n.x, y = u * u * q.y + 2 * u * t * c[1] + t * t * n.y, z = u * u * q.z + 2 * u * t * c[2] + t * t * n.z, e = k === m ? 0 : ((k >> 1) % 2 ? 1 : -1) * zig * (0.6 + 0.8 * rng()), j = k === m ? i : add(x, y, z, { zx: hx / hl * e, zy: vz * e - low * Math.sin(Math.PI * t ** 1.6), zz: hz / hl * e }); N[j].to = p; L += l / m; W.push({ i: j, d: to(j), L, k: 0, c: t > own ? n.c : -1 }); p = j; }
  };
  // a limb to every bough, the near ones first; the outer ones may fork off a limb that already goes their way
  const gapTo = (o) => { let m = 1e9; for (const j of stem) if (N[j].y > fork) m = Math.min(m, Math.hypot(o.x - N[j].x, o.y - N[j].y, o.z - N[j].z)); return m; };
  B.map((o) => [o, gapTo(o)]).sort((a, b) => a[1] - b[1]).forEach(([o], c) => {
    o.c = c; const h = Math.hypot(o.x, o.z) || 1, i = add(o.x * (1 - 0.3 * o.k / h), o.y - o.k * flat * 0.25, o.z * (1 - 0.3 * o.k / h), { c }), n = N[i], rise = s.cone ? 1.5 * o.t - 0.45 : s.rise ?? 0.55; let b = null, bd = 1e9;
    for (const w of W) { const q = N[w.i], x = n.x - q.x, y = n.y - q.y, z = n.z - q.z, l = Math.hypot(x, y, z) || 0.01, f = Math.hypot(x, z), cs = (x * w.d[0] + y * w.d[1] + z * w.d[2]) / l, cost = l * (1 + 1.3 * Math.max(0, 0.45 - cs)) + 0.5 * w.L + 0.6 * w.k + 1.1 * Math.abs(y - rise * f); if (cost < bd) { bd = cost; b = w; } }
    grow(b, i, Math.max(0.3, 1 - 1.1 * o.k / (Math.hypot(n.x - N[b.i].x, n.y - N[b.i].y, n.z - N[b.i].z) || 1)), s.cone ? 0.12 : 0.3, 0.5);
  });
  // twig ends fill the outer part of every bough, close on its upper and outer side, thin below; what would lie inside a neighbour is left out
  const ends = [], cs = s.shell, G = new Map(), key = (x, y, z) => Math.floor(x / cs) * 73856093 ^ Math.floor(y / cs) * 19349663 ^ Math.floor(z / cs) * 83492791;
  for (const o of B) {
    const h = Math.hypot(o.x, o.z) || 1, ox = o.x / h * 0.8, oz = o.z / h * 0.8, mine = [], hx = o.x / h, hz = o.z / h, far = Math.min(1, h / (R * 0.35)), [s0, s1] = s.sweep || [0.15, 0.2], rise = (s0 + s1 * o.t) * far, long = (s.point ?? 0.25) * far; // a bough lies along its limb: longer that way, narrower at the end, and rising or hanging with it
    for (let i = 0, miss = 0; i < 700 && miss < 110; i++) {
      const u = rng() * 2 - 1, a = rng() * 6.283, w = Math.sqrt(1 - u * u), dx = Math.cos(a) * w, dz = Math.sin(a) * w, out = dx * ox + dz * oz + u * 0.55, f = Math.cbrt(0.3 + 0.7 * rng()) * (0.74 + 0.55 * vnoise(dx * 1.7 + o.c * 5, u * 1.7, dz * 1.7 + sd)); if ((out < -0.3 && rng() < 0.7) || (u < -0.45 && rng() < 0.55)) { miss += 0.2; continue; }
      const e = dx * hx + dz * hz, thin = 1 - 1.5 * long * Math.max(0, e), x = o.x + ((dx - hx * e) * thin + hx * e * (1 + long)) * f * o.k, y = o.y + (u * flat * thin + rise * e) * f * o.k, z = o.z + ((dz - hz * e) * thin + hz * e * (1 + long)) * f * o.k; if (y < s.cb * 0.72 || y > s.h + 0.1 || rng() < (s.open || 0) * 2) { miss += 0.2; continue; }
      if (B.some((e) => e !== o && ((e.x - x) ** 2 + ((e.y - y) / flat) ** 2 + (e.z - z) ** 2) < (e.k * 0.62) ** 2)) { miss += 0.3; continue; }
      let ok = true; for (let u = -1; u <= 1 && ok; u++) for (let v = -1; v <= 1 && ok; v++) for (let w = -1; w <= 1 && ok; w++) for (const e of G.get(key(x + u * cs, y + v * cs, z + w * cs)) || []) if ((e[0] - x) ** 2 + (e[1] - y) ** 2 * 1.5 + (e[2] - z) ** 2 < cs * cs * 0.62) { ok = false; break; }
      if (!ok) { miss++; continue; } miss = 0; const g = key(x, y, z); (G.get(g) || G.set(g, []).get(g)).push([x, y, z]); mine.push(add(x, y, z, { end: 1, deep: f * (0.8 + 0.4 * Math.max(0, out)), c: o.c }));
    }
    // inside a bough: nearest first, on short ways without sharp turns
    const own = W.filter((w) => w.c === o.c), dist = (i) => Math.min(...own.map((w) => Math.hypot(N[w.i].x - N[i].x, N[w.i].y - N[i].y, N[w.i].z - N[i].z))), n0 = W.length; W.push(...own); let from = n0;
    for (const [i] of mine.map((i) => [i, dist(i)]).sort((a, b) => a[1] - b[1])) {
      const n = N[i]; let b = null, bd = 1e9;
      for (let e = from; e < W.length; e++) { const w = W[e], q = N[w.i], x = n.x - q.x, y = n.y - q.y, z = n.z - q.z, l2 = x * x + y * y + z * z; if (l2 >= bd * bd) continue; const l = Math.sqrt(l2), c = (x * w.d[0] + y * w.d[1] + z * w.d[2]) / (l || 1), rise = y / (l || 1), cost = (l + 0.05) * (1 + 2.2 * Math.max(0, 0.62 - c) + 0.8 * Math.max(0, -0.15 - rise)) + 0.12 * w.L + w.k * 0.35; if (cost < bd) { bd = cost; b = w; } }
      N[i].c = o.c; grow(b, i, 0, 0.4, 1); ends.push(i);
    }
    from = W.length;
  }
  // parents first
  const kids = N.map(() => []); N.forEach((n, i) => { if (n.to >= 0) kids[n.to].push(i); }); const nodes = [], st = [[0, -1]];
  while (st.length) { const [i, p] = st.pop(), n = N[i], at = nodes.length; nodes.push({ x: n.x, y: n.y, z: n.z, p, kids: kids[i].length, end: n.end, deep: n.deep, zx: n.zx || 0, zy: n.zy || 0, zz: n.zz || 0 }); for (const k of kids[i]) st.push([k, at]); }
  // a stem ends where its last branch leaves it
  const has = nodes.map((n) => !!n.end); for (let i = nodes.length; i--;) if (has[i] && nodes[i].p >= 0) has[nodes[i].p] = true; const map = new Int32Array(nodes.length).fill(-1), out = []; nodes.forEach((n, i) => { if (!has[i]) return; map[i] = out.length; out.push({ ...n, p: n.p < 0 ? -1 : map[n.p] }); }); return out;
}
// Sprigs of a few large leaves: one ends the twig, the others stand in opposite pairs down the last half metre, each pair turned against the next
// The height below which a limb has lost two thirds of its foliage when the crown is lifted over a walk: then it is sawn off, leaves and all. Never higher than that of the limb it grows from.
function limbHeights(nodes, kid) {
  const N = 48, H = new Uint32Array(nodes.length * N), b = nodes[0], ends = nodes.map((n) => (n.end ? 1 : 0)); for (let i = nodes.length; --i > 0;) ends[nodes[i].p] += ends[i];
  const big = ends.map((n) => n > ends[0] * 0.12), low = nodes.map((n, i) => (!big[i] && Math.hypot(n.x - b.x, n.z - b.z) > 0.9 ? n.y + 0.3 : 12));          // a limb that itself hangs in the way goes too; a fork that carries much of the crown stays
  nodes.forEach((n, i) => { if (n.p >= 0) low[i] = Math.min(low[i], low[n.p]); if (n.end) H[i * N + Math.min(N - 1, Math.max(0, Math.floor(Math.min(n.y, low[i]) * 8)))] = 1; });
  for (let i = nodes.length; --i > 0;) for (let k = 0, p = nodes[i].p * N; k < N; k++) H[p + k] += H[i * N + k];
  const trunk = new Set(); for (let i = 0; i >= 0; i = kid[i]) trunk.add(i);
  nodes.forEach((n, i) => { let all = 0, k = N, m = 0; for (let q = 0; q < N; q++) all += H[i * N + q]; while (k > 0 && m < all * 0.35) m += H[i * N + --k]; const own = all ? k / 8 + 0.06 : n.y, q = (v) => Math.round(Math.min(1, v / 12) * 255) / 255 * 12; n.hi = trunk.has(i) || big[i] ? 12 : q(Math.min(low[i], k >= N - 1 ? 12 : own)); if (n.p >= 0 && !trunk.has(i)) n.hi = Math.min(n.hi, nodes[n.p].hi); });
}
function sprigs(s, nodes, rng, share, cards) {
  const d = V3(0, 0, 0), n = V3(0, 0, 0), u = V3(0, 0, 0), v = V3(0, 0, 0), e = V3(0, 0, 0), rd = () => rng() * 2 - 1, cy = s.cb + 0.42 * (s.h - s.cb);
  nodes.forEach((q) => {
    if (!q.end || rng() > share) return; const a = nodes[q.p], b = a.p >= 0 ? nodes[a.p] : a, L1 = Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z), on = (t) => (t < L1 ? [q.x + (a.x - q.x) * t / L1, q.y + (a.y - q.y) * t / L1, q.z + (a.z - q.z) * t / L1] : (t = Math.min(1, (t - L1) / (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) || 1)), [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t]));
    d.set(q.x - b.x, q.y - b.y, q.z - b.z).normalize(); e.set(q.x, (q.y - cy) * 0.9, q.z).normalize(); u.set(-d.z, 0, d.x); if (u.lengthSq() < 0.02) u.set(1, 0, 0); u.normalize(); v.crossVectors(d, u);
    const roll = rng() * 0.6 - 0.3, bx = rd() * 0.45, by = rd() * 0.4, bz = rd() * 0.45, pairs = q.deep > 0.62 ? 3 : 2;
    for (let k = 0; k <= pairs * 2; k++) {
      const i = k ? (k + 1) >> 1 : 0, side = k % 2 ? 1 : -1, sz = s.tw * (0.82 + 0.36 * rng()) * (k ? 1 : 1.05), pt = on(i * s.shell * 0.3 - (i ? s.shell * 0.12 : 0) + rng() * 0.05), tw = roll + (i % 2 ? 0.1 : 0.55) * (rng() < 0.5 ? 1 : -1), out = k ? 0.75 + 0.45 * rng() : 0;
      const D2 = d.clone().multiplyScalar(Math.cos(out)).addScaledVector(u, side * Math.sin(out) * Math.cos(tw)).addScaledVector(v, side * Math.sin(out) * Math.sin(tw)); D2.y -= k ? 0.22 + 0.3 * rng() : 0.05 + 0.2 * rng(); D2.x += rd() * 0.15; D2.z += rd() * 0.15; D2.normalize();      // leaves are heavy: the last wood bows
      n.set(e.x * 0.75 + bx + rd() * 0.35, e.y * 0.5 + 0.55 + by + rd() * 0.35, e.z * 0.75 + bz + rd() * 0.35); n.addScaledVector(D2, -n.dot(D2)); if (n.lengthSq() < 0.03) n.set(rd(), rd(), rd()).addScaledVector(D2, 0); n.normalize();
      cards.push({ hi: q.hi, x: pt[0] - D2.x * sz * 0.02, y: pt[1] - D2.y * sz * 0.02, z: pt[2] - D2.z * sz * 0.02, d: D2.toArray(), n: n.toArray(), sz, cell: s.cells[(rng() * s.cells.length) | 0], flip: rng() < 0.5, rank: 0, turn: (((k * 3) % (pairs * 2 + 1)) + rng()) / (pairs * 2 + 1) });
    }
  });
}
// Conifers by habit: branches in whorls with shorter ones between them, each bent by its own weight and carrying flat rows of side twigs; shoots along all of these, on some species hanging like a curtain.
function conifer(s, rng) {
  const nodes = [], cards = [], add = (x, y, z, p, w) => { if (p >= 0) nodes[p].kids++; return nodes.push({ x, y, z, p, kids: 0, w }) - 1; }, rd = () => rng() * 2 - 1, D = V3(0, 0, 0), N = V3(0, 0, 0), sd = rng() * 50; let tip = 0.5;
  const card = (x, y, z, dx, dy, dz, nx, ny, nz, sz, turn = rng()) => { D.set(dx, dy, dz).normalize(); N.set(nx, ny, nz).addScaledVector(D, -(nx * D.x + ny * D.y + nz * D.z)); if (N.lengthSq() < 1e-4) return; N.normalize(); cards.push({ x: x - D.x * sz * 0.1, y: y - D.y * sz * 0.1, z: z - D.z * sz * 0.1, d: D.toArray(), n: N.toArray(), sz, cell: s.cells[(rng() * s.cells.length) | 0], flip: rng() < 0.5, rank: 0, turn, tip }); };
  const spine = [], st = (s.gap || 0.4) / 3; for (let y = 0, last = -1; y <= s.h * (s.fans ? 0.6 : 1) - 0.05; y += st) { const o = (s.tilt || 0) * y * (1 - 0.4 * y / s.h); last = add((vnoise(y * 0.3, 1, sd) - 0.5) * 0.25 + o, y, (vnoise(y * 0.3, 7, sd) - 0.5) * 0.25, last); spine.push(last); }
  if (s.fans) { // arborvitae: upright sprays edge outwards, in uneven tongues
    const R = (a, t) => s.r * Math.min(1, 0.72 + 1.5 * t) * Math.pow(1 - t, 0.72) * (0.86 + 0.34 * vnoise(Math.cos(a) * 2.2 + sd, t * 5, Math.sin(a) * 2.2)) * (0.92 + 0.2 * vnoise(Math.cos(a) * 6 + sd, t * 16, Math.sin(a) * 6));
    for (let i = 0; i < s.fans; i++) { const t = 1 - Math.pow(1 - rng(), 0.6), a = i * 2.39996 + rd() * 0.3, f = i % 4 === 0 ? 0.4 + 0.3 * rng() : 0.84 + 0.18 * rng(), q = R(a, t) * f, c = Math.cos(a), z = Math.sin(a), sz = s.tw * (0.75 + 0.5 * rng()) * (1 - 0.35 * t), w = a + 1.571 + rd() * 0.8; card(c * q, Math.max(0.02, s.cb + t * (s.h - s.cb) - sz * 0.5), z * q, c * (0.42 - 0.2 * t) + rd() * 0.16, 1, z * (0.42 - 0.2 * t) + rd() * 0.16, Math.cos(w), 0.1, Math.sin(w), sz); }
    return { nodes, cards };
  }
  const shoot = s.tw, stubs = [];
  const branch = (y, a, L, t, big) => {
    if (s.poor && t < 0.85) { const u = vnoise(Math.cos(a) * 1.5 + sd, t * 5, Math.sin(a) * 1.5 + 30); if (u < s.poor) { stubs.push([y, a, L]); return; } }  // an old one in a wood has lost branches, whole quarters of a storey at a time
    if (L < 0.12) return; let p = spine[Math.min(spine.length - 1, Math.round(y / st))]; const b = nodes[p], step = Math.max(0.16, L / 9), up0 = s.slope(t) + rd() * 0.1, bend = rd() * 0.35, pts = []; let x = b.x, z = b.z, h = b.y;
    for (let d = 0; d < L; d += step) { const f = d / L, up = up0 - s.sag * Math.sin(f * 2.6) * (1 - t) + s.tip * f * f * 1.8 * (1 - 0.5 * t), aa = a + bend * f, l = Math.hypot(1, up); x += Math.cos(aa) * step / l; z += Math.sin(aa) * step / l; h += up * step / l; if (h < 0.12) h = 0.12; p = add(x, h, z, p); nodes[p].out = f; pts.push([p, f, Math.cos(aa), up, Math.sin(aa)]); }
    const at = (d) => { const g = Math.max(0, Math.min(pts.length - 1.001, d / step - 1)), i = Math.floor(g), u = g - i, A = nodes[pts[i][0]], C = nodes[pts[Math.min(pts.length - 1, i + 1)][0]]; return [A.x + (C.x - A.x) * u, A.y + (C.y - A.y) * u, A.z + (C.z - A.z) * u, pts[i]]; };
    const row = (P, dx, dy, dz, len, from, to) => { // shoots along one twig from P
      const gap = shoot * 0.74, m = Math.max(1, Math.round(len / gap));
      for (let k = 0; k <= m; k++) {
        const f = k / m, q = f * len; tip = Math.min(1, from + (to - from) * f); const X = P[0] + dx * q, Y = P[1] + dy * q - 0.1 * f * f * len, Z = P[2] + dz * q, e = k % 2 ? 1 : -1, sz = shoot * (0.8 + 0.45 * rng()) * (1 - 0.25 * t - 0.3 * t ** 5), sx = -dz * e, szz = dx * e;
        const w = k === m ? 0.1 : 0.62, r = s.stiff ? 0.35 : 0.2; card(X, Y, Z, dx + sx * w + rd() * 0.12, dy - (s.stiff ? 0.08 : 0.26) + rd() * 0.12, dz + szz * w + rd() * 0.12, dx * 0.25 + rd() * r, 1, dz * 0.25 + rd() * r, sz * (rng() < 0.12 ? 1.25 : 1)); if (cards.length) cards[cards.length - 1].slim = s.stiff ? 0.85 : 0.72;      // the shoots of a bough lie in one layer and take the light together
        if (rng() < s.hang) { const g = s.sp === 'weep' ? rng() * 6.283 : Math.atan2(dz, dx) + (rng() < 0.6 ? 0 : 1.571) + rd() * 0.5, v = s.veil || 1, hz = sz * (0.75 + 0.35 * v * rng()); for (let u = 0; u < v; u += 0.8) { const w = s.sp === 'weep' ? 0.3 : 0.62, o = w * 0.7; card(X + rd() * 0.05, Y - u * hz * 0.8, Z + rd() * 0.05, dx * w + rd() * o, -0.85, dz * w + rd() * o, Math.cos(g), 0.3, Math.sin(g), hz * (s.sp === 'weep' ? 1 : 0.8)); const q = cards[cards.length - 1]; q.slim = s.sp === 'weep' ? 0.8 : 0.6; q.under = s.sp === 'weep' ? 1 : 0.62; } }
        else if (rng() < (s.stiff ? 0.34 : 0.25)) card(X, Y, Z, dx + rd() * 0.5, s.stiff ? 0.15 + 0.5 * rd() : 0.35, dz + rd() * 0.5, rd(), 0.3, rd(), sz * 0.85);
      }
    };
    const bare = 0.12, [gap, share] = s.side; let e = rng() < 0.5 ? 1 : -1;
    for (let d = L * bare + rng() * gap; d < L - 0.05; d += gap * (big ? 0.5 : 0.62) * (0.8 + 0.4 * rng())) { // side twigs left and right, longest in the middle of the branch
      e = -e; const f = d / L, P = at(d), [, , dx, up, dz] = P[3], len = Math.min((L - d) * 0.75 + 0.1, L * share * (0.75 + 0.5 * rng())) * Math.min(1, 0.55 + 1.3 * f), an = 0.85 + rd() * 0.2, c = Math.cos(an), q = Math.sin(an) * e, X = dx * c - dz * q, Z = dz * c + dx * q, Y = up * 0.6 + (-0.1 + 0.1 * rd()), l = Math.hypot(X, Y, Z); if (len < 0.1) continue;
      if (len > 0.3) { const o = pts[Math.min(pts.length - 1, Math.max(0, Math.round(d / step) - 1))][0], j = add(P[0] + X / l * len * 0.5, P[1] + Y / l * len * 0.5, P[2] + Z / l * len * 0.5, o); nodes[j].out = f; const g = add(P[0] + X / l * len, P[1] + Y / l * len - 0.1 * len, P[2] + Z / l * len, j); nodes[g].out = f; }
      row(P, X / l, Y / l, Z / l, len, 0.55 * f, 0.55 + 0.45 * f);
    }
    const P = at(L * 0.3), T = at(L), l = Math.hypot(T[0] - P[0], T[1] - P[1], T[2] - P[2]) || 1; row(P, (T[0] - P[0]) / l, (T[1] - P[1]) / l, (T[2] - P[2]) / l, l, 0.4, 1);
  };
  let turn = rng() * 6.283; const H = s.h - s.cb;
  for (let y = s.cb + 0.1; y < s.h - 0.25;) {
    const t = (y - s.cb) / H, n = Math.max(3, Math.round(s.arms + rd() * 0.9)); turn += 2.4 + rd() * 0.4;
    const len = (a, t) => s.r * s.len(t) * (0.8 + 0.42 * vnoise(Math.cos(a) * 1.3 + sd, t * 3, Math.sin(a) * 1.3)) * Math.min(1, 0.25 + (1 - t) * 6) + 0.08;
    for (let k = 0; k < n; k++) { const a = turn + k / n * 6.283 + rd() * 0.28, v = (rng() < 0.16 ? 0.98 : 0.7) + 0.3 * rng(), yy = Math.max(0.12, y + rd() * s.gap * 0.16); branch(yy, a, len(a, t) * v, t, true); }
    for (let k = 0; k < n * (s.stiff ? 0.7 : 0.45); k++) { const a = turn + 0.6 + k * 2.4 + rd() * 0.5, yy = y + s.gap * (0.3 + 0.45 * rng()), u = Math.min(0.99, (yy - s.cb) / H); branch(yy, a, len(a, u) * (0.42 + 0.35 * rng()), u, false); }         // short branches between the whorls: no steps
    y += s.gap * (0.85 + 0.3 * rng()) * (1 - 0.5 * t * t);
  }
  // dead wood: thin grey limbs that stayed on the trunk where the light gave out, most under the crown, with a few bare twigs
  if (s.dead) { for (let k = 0; k < s.dead; k++) stubs.push([s.cb * (0.18 + 1.0 * rng() ** 0.7), rng() * 6.283, s.r * (0.25 + 0.6 * rng())]);
    for (const [y, a, l] of stubs) { let p = spine[Math.min(spine.length - 1, Math.round(y / st))], { x, y: h, z } = nodes[p]; const L = Math.min(l, 2.4) * (0.35 + 0.65 * rng()), n = 5, up = 0.1 - 0.35 * rng(); let aa = a;
      for (let i = 1; i <= n; i++) { aa += 0.25 * rd(); x += Math.cos(aa) * L / n; z += Math.sin(aa) * L / n; h = Math.max(0.2, h + (up - 0.3 * i / n + 0.2 * rd()) * L / n); p = add(x, h, z, p, 0.011 + 0.014 * (1 - i / n)); if (i > 1 && i < n && rng() < 0.7) { const b = aa + (rng() < 0.5 ? 0.9 : -0.9), q = L * (0.12 + 0.2 * rng()); add(x + Math.cos(b) * q, h - 0.25 * q, z + Math.sin(b) * q, p, 0.009); } } } }
  // the leader, a year's growth, stands clear with a few shoots round it
  const e = nodes[spine[spine.length - 1]], m = 30, lt = Math.min(1.3, s.h * 0.1); for (let i = 0; i < m; i++) { const f = (i + 0.5) / m, a = i * 2.39996, w = 0.08 + 0.5 * (1 - f); card(e.x, e.y + 0.35 * lt - lt * 1.35 * (1 - f), e.z, Math.cos(a) * w, 1, Math.sin(a) * w, -Math.sin(a), 0.2, Math.cos(a), shoot * (0.4 + 0.35 * (1 - f))); }
  return { nodes, cards };
}

// Pines. A trunk that wanders, whorls with one or two great limbs among short ones and whole quarters nearly empty; a limb runs out bare, forks, and only its outer part carries
// foliage: plumes that sweep up at the end and break up into single tufts at the edge. Under the crown and inside it dead stubs stay on the trunk.
function pines(s, rng) {
  const nodes = [], cards = [], rd = () => rng() * 2 - 1, D = V3(0, 0, 0), N = V3(0, 0, 0), sd = rng() * 50, H = s.h - s.cb, black = s.black || 0, shoot = s.tw;
  const add = (x, y, z, p, w) => { if (p >= 0) nodes[p].kids++; return nodes.push({ x, y, z, p, kids: 0, w }) - 1; };
  const card = (x, y, z, dx, dy, dz, sz, tip) => { D.set(dx, dy, dz).normalize(); // half of the sprays stand on edge: lying flat they made shelves with sky between them
    if (rng() < 0.5) N.set(rd() * 0.5, 1, rd() * 0.5); else N.set(-D.z + rd() * 0.6, 0.35 * rd(), D.x + rd() * 0.6); N.addScaledVector(D, -N.dot(D)); if (N.lengthSq() < 1e-3) return; N.normalize(); sz *= 1.22; // long narrow brushes: as wide as they are long the tufts ran together into round balls
    cards.push({ x: x - D.x * sz * 0.22, y: y - D.y * sz * 0.22, z: z - D.z * sz * 0.22, d: D.toArray(), n: N.toArray(), sz, slim: 0.55 + 0.2 * rng(), cell: s.cells[(rng() * s.cells.length) | 0], flip: rng() < 0.5, rank: 0, turn: rng(), tip }); };
  // trunk, on some with a second leader
  const st = s.gap / 4, way = (y, k) => (vnoise(y * 0.2, 1 + k * 5, sd) - 0.5) * s.bend * Math.min(1, y / 3) + (vnoise(y * 0.75, 7 + k * 5, sd) - 0.5) * 0.16, stems = [[]];
  let last = -1; for (let y = 0; y <= s.h - 0.05; y += st) { last = add(way(y, 0), y, way(y, 1), last); stems[0].push(last); }
  if (s.twin) { const a = rng() * 6.283, from = Math.round((s.cb + H * s.twin) / st), T = [], top = s.h * 0.93; last = stems[0][from]; const b = nodes[last]; for (let y = b.y + st, k = 1; y < top; y += st, k++) { const d = 1.25 * (1 - Math.exp(-k * st / 1.3)) + 0.05 * k * st; last = add(b.x + Math.cos(a) * d + way(y, 3) - way(b.y, 3), y, b.z + Math.sin(a) * d + way(y, 4) - way(b.y, 4), last); T.push(last); } stems.push(T); }
  // empty quarters: somewhere a neighbour stood or a limb came down
  const holes = []; for (let k = 0; k < 3; k++) holes.push([rng() * 6.283, 0.45 + 0.55 * rng(), k * 0.3 + 0.1 * rd(), 0.13 + 0.12 * rng()]);
  const full = (a, t) => { let m = 1; for (const [b, w, u, v] of holes) { const d = Math.atan2(Math.sin(a - b), Math.cos(a - b)); m *= 1 - s.quarters * 0.8 * Math.exp(-((d / w) ** 2) - ((t - u) / v) ** 2); } return m * (0.72 + 0.56 * vnoise(Math.cos(a) * 1.2 + sd, t * 3.5, Math.sin(a) * 1.2)); };
  // one stretch of wood: order 0 a limb, 1 its forks, 2 the twigs on those
  const grow = (p, a, up, L, order, t, out0) => {
    const n = order ? 5 - order : 10, bare = order === 0 ? s.bare * Math.max(0.1, 1 - 2.2 * t) : order === 1 ? 0.22 : 0, turn = rd() * (order ? 0.5 : 0.35), zig = rng() * 40, gap = shoot * (order ? 0.62 : 0.74); let { x, y, z } = nodes[p], e = rng() < 0.5 ? 1 : -1, next = Math.max(0.12, L * bare) + rng() * gap * 0.6;
    for (let i = 1; i <= n; i++) {
      const f = i / n, d = f * L, u = up - (order ? 0 : (black ? -0.1 : 0.16) * Math.sin(f * 2.7) * (1 - t)) + (black ? 0.35 : 0.5) * f * f * (1 - 0.6 * t), aa = a + turn * f + 1.1 * (vnoise(d * 0.9, zig, sd) - 0.5) * (order ? 1.2 : 0.7), l = Math.hypot(1, u), cx = Math.cos(aa), cz = Math.sin(aa), out = out0 + (1 - out0) * f;
      x += cx * L / n / l; z += cz * L / n / l; y += u * L / n / l + 0.12 * (vnoise(d * 1.4, zig + 9, sd) - 0.5) * (L / n); p = add(x, y, z, p); nodes[p].out = out;
      while (order < 2 && next < d && next < L * 0.96) { // forks left and right, longest in the middle, pointing forward and up
        e = -e; const q = next / L, len = Math.min((L - next) * 0.85 + shoot * 0.4, L * (order ? 0.55 : 0.5)) * (0.55 + 0.6 * rng()) * Math.min(1, 0.5 + 1.4 * q); if (len > shoot * 0.5) grow(p, aa + e * (0.62 + 0.3 * rng()), u * 0.55 + (black ? 0.3 : 0.12) + 0.22 * rd(), len, order + 1, t, out); next += gap * (0.7 + 0.6 * rng());
      }
      if (order === 2 || f > (order ? 0.55 : 0.8)) for (let k = 0, m = i === n ? 2 + (order > 1) : 2; k < m; k++) { const w = i === n ? 0.5 * (k - (m - 1) / 2) + 0.2 * rd() : (k ? 0.55 : -0.55) + 0.3 * rd(), c = Math.cos(w), q = Math.sin(w), sz = shoot * (0.78 + 0.45 * rng()) * (1 + 0.12 * t); card(x, y, z, cx * c - cz * q, u * 0.6 + (black ? 0.35 + 0.5 * rng() : 0.12 + 0.4 * rng()), cz * c + cx * q, sz, out); }
    }
  };
  let turn = rng() * 6.283;
  for (let y = s.cb + 0.1; y < s.h - 0.35;) {
    const t = (y - s.cb) / H, n = Math.max(2, Math.round(s.arms + rd() * 1.5)), great = Math.floor(rng() * n); turn += 1.9 + rd();
    for (let k = 0; k < n; k++) {
      const a = turn + k / n * 6.283 + rd() * 0.5, v = k === great ? 1 + 0.22 * rng() : rng() < 0.4 ? 0.35 + 0.25 * rng() : 0.65 + 0.35 * rng(), yy = Math.min(s.h - 0.3, Math.max(s.cb * 0.9, y + rd() * s.gap * 0.42)), two = stems[1] && yy > nodes[stems[1][0]].y + 0.4 && yy < s.h * 0.92 && rng() < 0.5 ? stems[1] : stems[0], L = s.r * s.len(t) * v * full(a, t) + 0.15;
      const p = two === stems[0] ? two[Math.min(two.length - 1, Math.round(yy / st))] : two[Math.min(two.length - 1, Math.max(0, Math.round((yy - nodes[two[0]].y) / st)))]; if (L > 0.45) grow(p, a, s.slope(t) + 0.16 * rd(), L * (two === stems[0] ? 1 : 0.85), 0, t, 0); }
    y += s.gap * (0.6 + 0.8 * rng()) * (1 - 0.35 * t);
  }
  for (let k = 0; k < s.dead; k++) { const y = s.cb * (0.5 + 0.1 * rng()) + (H * 0.42 + s.cb * 0.4) * rng(), a = rng() * 6.283, L = (0.25 + 1.3 * rng() ** 2) * Math.min(1.3, s.h / 16), up = -0.25 + 0.5 * rng(); let p = stems[0][Math.round(y / st)], { x, y: h, z } = nodes[p]; for (let i = 0; i < 3; i++) { const aa = a + 0.4 * rd(); x += Math.cos(aa) * L / 3; z += Math.sin(aa) * L / 3; h += (up + 0.3 * rd()) * L / 3; p = add(x, h, z, p, 0.014 + 0.012 * (1 - i / 3)); } }
  for (const T of stems) { const e = nodes[T[T.length - 1]]; for (let i = 0; i < 12; i++) { const f = (i + 0.5) / 12, a = i * 2.39996, w = 0.12 + 0.8 * (1 - f); card(e.x, e.y - Math.min(1.1, s.h * 0.07) * (1 - f), e.z, Math.cos(a) * w, 1, Math.sin(a) * w, shoot * (0.5 + 0.35 * (1 - f)), 1); } }
  return { nodes, cards };
}

function radii(nodes, rt, straight) {
  const E = 2.35, r0 = 0.012, a = nodes.map(() => 0), kid = nodes.map(() => -1);
  for (let i = nodes.length; i--;) { if (!a[i]) a[i] = (nodes[i].w || r0) ** E; const p = nodes[i].p; if (p >= 0) a[p] += a[i]; }
  const rb = a[0] ** (1 / E), pw = Math.log(rt / 0.008) / Math.log(rb / r0);
  nodes.forEach((n, i) => { n.r = rt * Math.pow(a[i] ** (1 / E) / rb, pw); });
  for (let i = 1; i < nodes.length; i++) { const p = nodes[i].p; if (kid[p] < 0 || nodes[kid[p]].r < nodes[i].r) kid[p] = i; }
  for (let k = 0; k < (straight ? 4 : 3); k++) { const q = nodes.map((n, i) => (n.p < 0 || kid[i] < 0 || n.y < 0.8 ? null : [n, nodes[n.p], nodes[kid[i]]])); const w = q.map((t) => t && ['x', 'y', 'z'].map((c) => t[0][c] * 0.5 + (t[1][c] + t[2][c]) * 0.25)); nodes.forEach((n, i) => { if (w[i]) [n.x, n.y, n.z] = w[i]; }); }
  if (!straight) for (const n of nodes) { // limbs are never straight: they kink and bow between forks
    const a = Math.min(1, Math.max(0, (n.y - 1.2) * 0.6)) * Math.min(1, 0.05 / n.r + 0.15), w = (k, f, o) => vnoise(n.x * f + o, n.y * f + k, n.z * f - o) - 0.5;
    n.dx = a * (0.3 * w(3, 1.1, 7) + 0.13 * w(9, 3.1, 1)); n.dy = a * (0.22 * w(17, 1.1, 4) + 0.12 * w(23, 3.1, 8)); n.dz = a * (0.3 * w(31, 1.1, 2) + 0.13 * w(37, 3.1, 5));
  }
  if (!straight) for (const n of nodes) { const k = Math.min(1, 0.02 / n.r); n.x += n.dx + n.zx * k; n.y += n.dy + n.zy * k; n.z += n.dz + n.zz * k; }
  return kid;
}

function wood(nodes, kid, lod, seed, low = 1.4, minR = lod ? 0.022 : 0.0085, thrift = false, tileM = 0.8, near = null) {      // thrift: thin wood in few long pieces
  const pos = [], nor = [], uv = [], hiA = [], idx = [], done = new Uint8Array(nodes.length), forks = new Uint8Array(nodes.length), order = nodes.map((_, i) => i).filter((i) => i === 0 || kid[nodes[i].p] !== i);
  if (thrift && !lod) nodes.forEach((n, i) => { if (n.p >= 0 && kid[n.p] !== i) forks[n.p] = 1; });      // where something branches off, the long pieces must pass through
  // roots: a few buttresses of unequal strength at unequal distances, each running out into the ground
  const foot = near?.foot ?? 1, roots = [], rq = mulberry(Math.round(seed * 100) + 5); if (thrift) for (let k = 0, n = 4 + Math.floor(rq() * 2.4), a = rq() * 6.283; k < n; k++) { roots.push([a, 0.17 + 0.15 * rq(), (1.0 + 1.3 * rq()) * foot * Math.min(1, (nodes[0].r / 0.24) ** 0.6), 0.9 + 1.2 * rq()]); a += 6.283 / n * (0.65 + 0.7 * rq()); }
  const flare = (an, y, r) => { let f = 0.17 * Math.exp(-Math.max(0, y) / (r * 1.7)) + 0.07 * Math.max(0, 1 - y / 3); for (const [a, w, st, hi] of roots) { const d = Math.atan2(Math.sin(an - a), Math.cos(an - a)), t = Math.max(0, y) / (r * hi); f += st * Math.exp(-((d / (w * (1 + 0.5 * t))) ** 2)) * (0.72 * Math.exp(-t * 3) + 0.28 * Math.exp(-t * 1.0)) * (1 + 0.6 * Math.max(0, -y)); } return f; };
  let cut = -1; if (thrift && !lod) for (let i = 0; i >= 0; i = kid[i]) if (nodes[i].y > 3.2 && nodes[i].r < nodes[0].r * 0.8) { cut = i; order.push(i); break; }      // above the fork the trunk's many sides are not needed
  const X = V3(0, 0, 0), T = V3(0, 0, 0), U = V3(0, 0, 0), W = V3(0, 0, 0), q = V3(0, 0, 0);
  if (near?.fine) { let g = null; build(0, (ch, r0) => { g = sleeve(ch, r0); }); return g; }
  for (const s0 of order) build(s0);
  function build(s0, only) {
    const r0 = nodes[s0].r; if (r0 < minR) return;
    const ch = []; if (s0) { const p = nodes[nodes[s0].p]; ch.push([p.x, p.y, p.z, s0 === cut ? r0 * 1.02 : Math.min(r0 * 1.9, p.r), nodes[s0].hi]); }
    for (let i = s0, k = 0; i >= 0 && nodes[i].r >= minR * 0.8; i = kid[i], k++) { const n = nodes[i], end = kid[i] < 0 || nodes[kid[i]].r < minR * 0.8, skip = thrift && !lod ? (n.r < 0.018 ? 2 : n.r < 0.045 ? 3 : n.r < 0.09 ? 2 : 1) : n.r < 0.03 ? (lod ? 3 : 2) : lod ? 2 : 1; if (s0 === 0 && n.y < low) continue; if (i === cut && s0 !== cut) { ch.push([n.x, n.y, n.z, n.r]); break; } if (k === 0 && s0 && s0 !== cut && !lod && n.r > 0.035) { const p = nodes[n.p], l = Math.hypot(n.x - p.x, n.y - p.y, n.z - p.z) || 1; for (const [d, w] of [[p.r * 0.95, 1.5], [p.r * 1.35, 1.2]]) if (d < l * 0.85) ch.push([p.x + (n.x - p.x) * d / l, p.y + (n.y - p.y) * d / l, p.z + (n.z - p.z) * d / l, n.r * w]); }
      if (forks[i] || (k % skip === 0 && !(thrift && !lod && s0 && k === 0 && n.r < 0.025)) || end) ch.push([n.x, n.y, n.z, end ? n.r * 0.5 : n.r, n.hi]); }
    if (s0 === 0) { const b = nodes[0], hi = ch[0]; for (const y of (lod ? [1.0, 0.45, 0.15, 0.02, -0.4] : thrift ? [1.2, 0.85, 0.6, 0.42, 0.29, 0.19, 0.11, 0.04, -0.03, -0.12, -0.4] : [1.25, 0.9, 0.62, 0.42, 0.26, 0.13, 0.02, -0.12, -0.5])) { if (y > low * 0.9) continue; const f = Math.max(0, y) / Math.max(low, hi[1]); ch.unshift([b.x + (hi[0] - b.x) * f, y, b.z + (hi[2] - b.z) * f, b.r]); } }
    if (only) { if (ch.length > 1) only(ch, r0); return; }
    if (ch.length > 1) tube(ch, s0, r0);
  }
  // roots that break the surface: each leaves a buttress, winds out through the turf and dives half a metre to a metre from the trunk
  if (thrift && nodes[0].r > 0.075 && !(foot < 0.5)) for (const [a, w, st, hi] of roots) { if (nodes[0].r < 0.11 && rq() < 0.4) continue;       // young trees show few
    const r0 = nodes[0].r, b = nodes[0], L = (0.6 + 0.35 * st * rq()) * Math.min(1.25, (r0 / 0.3) ** 0.6), bend = (rq() - 0.5) * 1.3, ch = [], m = lod ? 3 : 7;
    for (let i = 0; i <= m; i++) { const t = i / m, d = r0 * 0.75 + t * (r0 * 0.75 + L), an = a + bend * t * t + (i ? (rq() - 0.5) * 0.16 : 0), r = r0 * (0.2 + 0.09 * st) * (1 - t) ** 0.65 + 0.018, up = 0.075 + r0 * 0.9 * hi * (1 - t) ** 3 + 0.085 * (1 - t) * (0.6 + 0.7 * rq()) - 0.05 * t * t; ch.push([b.x + Math.cos(an) * d, up - r, b.z - Math.sin(an) * d, r]); }
    tube(ch, -1, r0 * 0.4, lod ? 4 : 7);
  }
  function girth(c, an, s0, r0, r) { // how far the bark stands from the middle on this side
    if (s0 === 0 && thrift) r *= 1 + flare(an, c[1], r0) + 0.05 * Math.sin(an * 3 + c[1] * 0.9 + seed); else if (s0 === 0) { const y = Math.max(0, c[1]), fl = Math.exp(-y / (r0 * 1.5)); r *= 1 + fl * (0.42 + 0.5 * Math.pow(0.5 + 0.5 * Math.cos(an * 5 + seed + Math.sin(an * 2 + seed) * 0.9), 1.6)) + 0.05 * Math.sin(an * 3 + y * 0.9 + seed); }
    if (c[3] > 0.05) r *= 1 + 0.2 * (vnoise(Math.cos(an) * 1.6 + seed, c[1] * 1.7, Math.sin(an) * 1.6 + s0) - 0.5) + (lod ? 0 : 0.09 * (vnoise(Math.cos(an) * 4 + seed, c[1] * 3.1, Math.sin(an) * 4 + s0) - 0.5)); // swellings and flutes
    return r;
  }
  function normal(P, ch, i, k, sides, o) { const A = P[Math.max(0, i - 1)], B = P[Math.min(P.length - 1, i + 1)], ring = P[i], p = ring[k], l = ring[sides < 2 ? 0 : k ? k - 1 : sides - 1], m = ring[sides < 2 ? 1 : k < sides ? k + 1 : 1]; X.set(m[0] - l[0], m[1] - l[1], m[2] - l[2]); T.set(B[k][0] - A[k][0], B[k][1] - A[k][1], B[k][2] - A[k][2]); o.crossVectors(T, X).normalize(); if (o.lengthSq() < 0.5) o.set(p[0] - ch[i][0], p[1] - ch[i][1], p[2] - ch[i][2]).normalize(); if (o.x * (p[0] - ch[i][0]) + o.y * (p[1] - ch[i][1]) + o.z * (p[2] - ch[i][2]) < 0) o.negate(); return o; }
  // The first five metres of a trunk for whoever stands beside it: the same tube in rings a hand apart. position and normal lie exactly on the simple tube, aTo leads from there to the full shape
  // (bends without corners, swellings, healed-over scars of lost limbs), aNd is the normal there: the shader goes from one to the other with the distance. aTo.w: how near the middle of a scar, 0.4 on its lip.
  function sleeve(ch, r0) {
    const last = trunkRings(ch), sides = Math.min(84, Math.max(36, Math.round(r0 * 170))), rep = Math.max(1, Math.round(6.283 * r0 / tileM)), tile = 6.283 * r0 / rep, C = ch.slice(0, last + 1), end = C[last][1], rs = mulberry(Math.round(seed * 100) + 77), F = [];
    const S = 36, ang = (k, n) => k / n * 6.28319; const rings = (L, n, full) => { U.set(1, 0, 0); return L.map((c, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U.addScaledVector(T, -U.dot(T)); U.normalize(); W.crossVectors(T, U); const o = []; for (let k = 0; k <= n; k++) { const an = ang(k, n), r = full ? full(c, an, girth(c, an, 0, r0, c[3])) : girth(c, an, 0, r0, c[3]); o.push([c[0] + (U.x * Math.cos(an) + W.x * Math.sin(an)) * r, c[1] + (U.y * Math.cos(an) + W.y * Math.sin(an)) * r, c[2] + (U.z * Math.cos(an) + W.z * Math.sin(an)) * r]); } return o; }); };
    const all = rings(ch, S), P0 = all.slice(0, last + 1), N0 = P0.map((r, i) => r.map((_, k) => normal(all, ch, i, k, S, q).toArray()));
    const V0 = [(0 * 0.71) % 1]; for (let i = 1; i <= last; i++) V0.push(V0[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1], C[i][2] - C[i - 1][2]) / tile);
    // healed scars: a lip of new bark round a hollow where a limb was, taller than wide, the uppermost under the first fork; now and then only a swelling
    const scars = [], top = Math.min(4.2, end - 0.5); let sa = rs() * 6.283; for (let k = 0, n = near.scars ?? 3; k < n && top > 1.3; k++) { sa += 2.1 + 1.3 * rs(); scars.push([sa % 6.283, 0.95 + (top - 0.95) * (k + 0.2 + 0.6 * rs()) / n, Math.min(0.13, r0 * (0.2 + 0.16 * rs())), rs() < 0.75 ? 1 : 0]); }
    const bump = (y, an, r) => { let d = 0, w = 0; for (const [a, h, s, open] of scars) { const u = Math.atan2(Math.sin(an - a), Math.cos(an - a)) * r / s, v = (y - h) / (s * 1.3), e = Math.hypot(u, v); if (e > 3.2) continue; d += open ? s * (0.3 * Math.exp(-(((e - 1) / 0.42) ** 2)) - 0.2 * Math.exp(-((e / 0.62) ** 2)) + 0.16 * Math.exp(-((e / 1.7) ** 2))) : s * 0.42 * Math.exp(-((e / 1.25) ** 2)); if (open) w = Math.max(w, 1 - e / 1.8); } return [d, w]; };
    const amp = near.wave ?? 0.05, full = (c, an, r) => { const x = Math.cos(an), z = Math.sin(an), y = c[1], b = bump(y, an, r); return r * (1 + amp * (vnoise(x * 2.6 + seed, y * 0.9, z * 2.6) - 0.5) + 0.7 * amp * (vnoise(x * 6.5 + seed, y * 2.3, z * 6.5 + 9) - 0.5) + 0.45 * amp * (vnoise(x * 15 + seed, y * 6, z * 15 + 4) - 0.5)) + b[0]; };
    // curved between the rings of the simple tube
    const at = []; for (let i = 0; i < last; i++) { const L = C[i + 1][1] - C[i][1], m = Math.max(1, Math.round(L / (C[i][1] < 1 ? 0.085 : 0.11))); for (let k = 0; k < m; k++) { const f = k / m, y = C[i][1] + L * f, d = L / m; at.push([i, f]); if (d > 0.06 && scars.some(([, h, s]) => y + d > h - s * 1.5 && y < h + s * 1.5)) at.push([i, f + 0.5 / m]); } } at.push([last - 1, 1]);
    const tan = (i, c) => { const a = ch[Math.max(0, i - 1)], b = ch[Math.min(ch.length - 1, i + 1)]; return (b[c] - a[c]) / Math.max(1e-3, b[1] - a[1]); };
    for (const [i, f] of at) { const a = C[i], b = C[i + 1], h = b[1] - a[1], f2 = f * f, f3 = f2 * f, H = (c) => a[c] * (2 * f3 - 3 * f2 + 1) + tan(i, c) * h * (f3 - 2 * f2 + f) + b[c] * (3 * f2 - 2 * f3) + tan(i + 1, c) * h * (f3 - f2), y = a[1] + h * f; F.push([H(0), y, H(2), H(3), 12]); }
    const P1 = rings(F, sides, full), to = [], nd = [], mixv = (A, i, f, u) => { const g = Math.min(S - 1, Math.floor(u)), e = u - g, r = [0, 0, 0]; for (let c = 0; c < 3; c++) { const a = A[i][g][c] + (A[i][g + 1][c] - A[i][g][c]) * e, b = A[i + 1][g][c] + (A[i + 1][g + 1][c] - A[i + 1][g][c]) * e; r[c] = a + (b - a) * f; } return r; };
    at.forEach(([i, f], j) => { const y = F[j][1], w = Math.min(1, Math.max(0, (end - y) / 0.6)), e = w * w * (3 - 2 * w); for (let k = 0; k <= sides; k++) {
      const u = k / sides * S, a = mixv(P0, i, f, u), n = mixv(N0, i, f, u), l = Math.hypot(...n) || 1, d = normal(P1, F, j, k, sides, q); pos.push(...a); nor.push(n[0] / l, n[1] / l, n[2] / l); uv.push(k / sides * rep, V0[i] + (V0[i + 1] - V0[i]) * f); hiA.push(12); const p = P1[j][k]; to.push((p[0] - a[0]) * e, (p[1] - a[1]) * e, (p[2] - a[2]) * e, 0.9 * bump(y, ang(k, sides), F[j][3])[1]); nd.push(d.x, d.y, d.z);
      if (j && k < sides) { const a = (j - 1) * (sides + 1) + k, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } } });
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['aHi', hiA, 1], ['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aTo', to, 4], ['aNd', nd, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(new THREE.Uint16BufferAttribute(idx, 1)); g.userData.end = end; return g;
  }
  function trunkRings(ch) { let j = 1; while (j < ch.length - 1 && ch[j][1] < 5) j++; return j; } // the ring the near trunk ends at
  function tube(ch, s0, r0, n) {
    const sides = n || (thrift && !lod ? (s0 === 0 ? 36 : r0 > 0.12 ? 9 : r0 > 0.05 ? 6 : r0 > 0.03 ? 4 : r0 > 0.022 ? 3 : 1) : r0 > 0.12 ? (lod ? 8 : 28) : r0 > 0.05 ? (lod ? 5 : 10) : r0 > 0.02 ? (lod ? 3 : 4) : 3), rep = Math.max(1, Math.round(6.283 * r0 / tileM)), tile = 6.283 * r0 / rep, base = pos.length / 3, u0 = (s0 * 0.37) % 1; let v = (s0 * 0.71) % 1;
    U.set(1, 0, 0);
    const P = ch.map((c, i) => {
      const a = ch[Math.max(0, i - 1)], b = ch[Math.min(ch.length - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U.addScaledVector(T, -U.dot(T)); if (U.lengthSq() < 1e-4) U.set(0, 0, 1).addScaledVector(T, -T.z); U.normalize(); W.crossVectors(T, U);
      const ring = []; for (let k = 0; k <= sides; k++) { const an = k / sides * (sides < 2 ? 3.14159 : 6.28319); let r = c[3];
        r = girth(c, an, s0, r0, r);
        ring.push([c[0] + (U.x * Math.cos(an) + W.x * Math.sin(an)) * r, c[1] + (U.y * Math.cos(an) + W.y * Math.sin(an)) * r, c[2] + (U.z * Math.cos(an) + W.z * Math.sin(an)) * r]); }
      return ring; });
    const cutAt = near && !lod && s0 === 0 ? trunkRings(ch) : -9;
    P.forEach((ring, i) => {
      if (i) v += Math.hypot(ch[i][0] - ch[i - 1][0], ch[i][1] - ch[i - 1][1], ch[i][2] - ch[i - 1][2]) / tile;
      const put = (hi) => ring.forEach((p, k) => { hiA.push(hi); normal(P, ch, i, k, sides, q); pos.push(...p); nor.push(q.x, q.y, q.z); uv.push(u0 + k / sides * rep, v); });
      if (i <= cutAt) put(13); else put(ch[i][4] ?? 12);
      if (i) for (let k = 0; k < sides; k++) { const a = base + (i - 1 + (cutAt >= 0 && i > cutAt ? 1 : 0)) * (sides + 1) + k, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      if (i === cutAt) put(ch[i][4] ?? 12); // that ring twice: below it the shader can put the near trunk in the place of this one
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('aHi', new THREE.Float32BufferAttribute(hiA, 1)); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  return g;
}

let DENSE = null; // empty between two trees; 17 MB, so it goes when the last one has grown
export const grown = () => { DENSE = null; };
// Leafy sprays on the thin wood
function sprays(s, nodes, rng, share, cards) {
  const top = s.h, cy = (s.cb + top) / 2; if (!s.con) sprigs(s, nodes, rng, share, cards); else if (share < 1) cards = cards.filter(() => rng() < share);
  // light reaching each spray: march a coarse density grid towards the sky
  const cs = s.r / 6.5, G = (DENSE ||= new Float64Array(1 << 21)), used = [], key = (x, y, z) => (((x + 64) << 14) | ((y + 8) << 7) | (z + 64)) & 0x1fffff, at = (v) => Math.floor(v / cs);
  for (const c of cards) { c.cx = c.x + c.d[0] * c.sz * 0.5; c.cy = c.y + c.d[1] * c.sz * 0.5; c.cz = c.z + c.d[2] * c.sz * 0.5; const k = key(at(c.cx), at(c.cy), at(c.cz)); if (!G[k]) used.push(k); G[k] += c.sz * c.sz; }
  const dirs = [[0, 1, 0, 1.4]]; for (let i = 0; i < 6; i++) dirs.push([Math.cos(i * 1.047) * 0.88, 0.47, Math.sin(i * 1.047) * 0.88, 1]); for (let i = 0; i < 4; i++) dirs.push([Math.cos(i * 1.57 + 0.4) * 0.94, -0.34, Math.sin(i * 1.57 + 0.4) * 0.94, 0.45]);
  const wsum = dirs.reduce((a, b) => a + b[3], 0), sd = rng() * 90;
  for (const c of cards) {
    let a = 0; for (const [x, y, z, w] of dirs) { let m = 0; for (let k = 1; k <= 7; k++) m += G[key(at(c.cx + x * cs * k), at(c.cy + y * cs * k), at(c.cz + z * cs * k))]; a += w * Math.exp(-m * 0.42 * share ** -1 / (cs * cs)); }
    c.ao = Math.min(1, 0.12 + 1.15 * a / wsum) * (c.under || 1);
    const t = (c.cy - s.cb) / (s.h - s.cb), out = Math.min(1.1, Math.hypot(Math.hypot(c.cx, c.cz) / s.r, (c.cy - cy) / (top - cy)));   // colour turns first at the top and on the outside, and works its way in
    if (s.con) c.mix = s.fans ? 0.25 + 0.6 * rng() * c.ao : Math.min(1, Math.max(0, 0.05 + 0.8 * (c.tip ?? 0.5) ** 1.6 * (0.45 + 0.6 * c.ao) * (s.sp === 'pine' ? 1 - 0.6 * Math.max(0, c.cy / s.h - 0.5) * 2 : 1) + 0.2 * rng())); else c.mix = Math.min(1, Math.max(0, 0.42 * t + 0.55 * out * out + 0.24 * (vnoise(c.cx / s.r * 1.3 + sd, c.cy / s.r * 1.3, c.cz / s.r * 1.3) - 0.5) + (rng() - 0.5) * 0.1));
  }
  for (const k of used) G[k] = 0;
  if (s.shell) for (const c of cards) { const q = s.r * 0.42, patch = vnoise(c.cx / q + sd, c.cy / q, c.cz / q + 7) * 0.7 + 0.3 * vnoise(c.cx / q * 2.7, c.cy / q * 2.7 + sd, c.cz / q * 2.7); c.mix = Math.min(1, Math.max(0, 0.4 * c.mix + 0.75 * Math.min(1, Math.max(0, (c.ao - 0.3) / 0.5)) - 0.12 + 1.5 * (patch - 0.5))); }      // green lasts longest inside, and whole boughs turn before others
  // the simplified level keeps an even sample: of every twig its share, so that the outline stays where it is
  cards.sort((a, b) => a.turn - b.turn).forEach((c, i) => { c.rank = (i + 0.5) / cards.length; });
  return cards;
}
// How much sun gets through the rest of the crown to each spray, for a sun at its real height standing in each of the tree's own four quarters
// (instances are turned, the shader mixes the two nearest). A fine grid, read between cells, so that leaf masses shade each other softly.
function sunDepth(s, cards, sunY) {
  const cs = Math.max(s.r / 11, (s.h - s.cb) / 40), N = 48, g = new Float32Array(N * N * N), y0 = s.cb - 2 * cs, ix = (v) => v / cs + N / 2;
  const put = (cx, cy, cz, v) => { const x = ix(cx) - 0.5, y = (cy - y0) / cs - 0.5, z = ix(cz) - 0.5, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); for (let k = 0; k < 8; k++) { const a = X + (k & 1), b = Y + (k >> 1 & 1), d = Z + (k >> 2), w = (k & 1 ? x - X : 1 - x + X) * (k >> 1 & 1 ? y - Y : 1 - y + Y) * (k >> 2 ? z - Z : 1 - z + Z); if (a >= 0 && b >= 0 && d >= 0 && a < N && b < N && d < N) g[(b * N + d) * N + a] += v * w; } };
  for (const c of cards) put(c.cx, c.cy, c.cz, c.sz * c.sz);
  const ch = Math.sqrt(1 - sunY * sunY), k = (s.shell ? 0.15 : 0.13 * Math.min(1, 5200 / cards.length * (s.r / 5) ** 2 * (0.58 / s.tw) ** 2)) / (cs * cs), soft = s.shell ? 0.35 : 0.88;       // shell: leaf area 0.3 of the card, half of it across the ray
  const A = [1, 0, -1, 0], C = [0, 1, 0, -1], ray = (X, Y, Z) => { // the eight cells round each of 13 points, written out: this is asked for some 60,000 sprays
    const out = [0, 0, 0, 0]; for (let e = 0; e < 4; e++) { let m = 0; for (let q = 1; q <= 13; q++) {
      const l = cs * (q + 0.1), x = ix(X + A[e] * ch * l) - 0.5, y = (Y + sunY * l - y0) / cs - 0.5, z = ix(Z + C[e] * ch * l) - 0.5, a = Math.floor(x), b = Math.floor(y), d = Math.floor(z); if (a < -1 || b < -1 || d < -1 || a >= N || b >= N || d >= N) continue;
      const x1 = x - a, x0 = 1 - x + a, y1 = y - b, v0 = 1 - y + b, z1 = z - d, z0 = 1 - z + d, i = (b * N + d) * N + a, l0 = a >= 0, l1 = a + 1 < N, b0 = b >= 0, b1 = b + 1 < N, d0 = d >= 0, d1 = d + 1 < N;
      if (d0) { if (b0) { if (l0) m += g[i] * (x0 * v0 * z0); if (l1) m += g[i + 1] * (x1 * v0 * z0); } if (b1) { if (l0) m += g[i + N * N] * (x0 * y1 * z0); if (l1) m += g[i + N * N + 1] * (x1 * y1 * z0); } }
      if (d1) { if (b0) { if (l0) m += g[i + N] * (x0 * v0 * z1); if (l1) m += g[i + N + 1] * (x1 * v0 * z1); } if (b1) { if (l0) m += g[i + N * N + N] * (x0 * y1 * z1); if (l1) m += g[i + N * N + N + 1] * (x1 * y1 * z1); } } }
      out[e] = Math.exp(-m * k); } return out; };
  for (const c of cards) { const e = c.sz * 0.45; c.sun0 = ray(c.cx - c.d[0] * e, c.cy - c.d[1] * e, c.cz - c.d[2] * e); c.sun = ray(c.cx + c.d[0] * e, c.cy + c.d[1] * e, c.cz + c.d[2] * e); }     // at the foot and at the tip
  // light changes gently through a crown: spread every value over the sprays within about 2 m, and set the brightest tenth to 1
  const hs = Math.max(0.6, s.r / 5.5, (s.h - s.cb) / 18), M = 24, H = new Float32Array(M * M * M * 6), B = new Float32Array(M * M * M * 6), near = (c, fn) => { const x = c.cx / hs + M / 2 - 0.5, y = (c.cy - s.cb) / hs + 2.5, z = c.cz / hs + M / 2 - 0.5, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); for (let k = 0; k < 8; k++) { const a = X + (k & 1), b = Y + (k >> 1 & 1), d = Z + (k >> 2); if (a >= 0 && b >= 0 && d >= 0 && a < M && b < M && d < M) fn(((b * M + d) * M + a) * 6, (k & 1 ? x - X : 1 - x + X) * (k >> 1 & 1 ? y - Y : 1 - y + Y) * (k >> 2 ? z - Z : 1 - z + Z)); } };
  for (const c of cards) near(c, (i, w) => { for (let q = 0; q < 4; q++) H[i + q] += w * (c.sun[q] + c.sun0[q]) / 2; H[i + 4] += w * c.ao; H[i + 5] += w; });
  for (const st of [6, M * 6, M * M * 6]) { B.set(H); for (let i = st; i < H.length - st; i++) H[i] = B[i] * 0.5 + (B[i - st] + B[i + st]) * 0.25; }
  const read = (x, y, z) => { const v = [0, 0, 0, 0, 0, 0]; near({ cx: x, cy: y, cz: z }, (i, w) => { for (let q = 0; q < 6; q++) v[q] += H[i + q] * w; }); return v.map((q) => q / (v[5] || 1)); };
  for (const c of cards) { const e = c.sz * 0.45, a = read(c.cx - c.d[0] * e, c.cy - c.d[1] * e, c.cz - c.d[2] * e), b = read(c.cx + c.d[0] * e, c.cy + c.d[1] * e, c.cz + c.d[2] * e); c.ao = (0.75 * b[4] + 0.25 * c.ao) * (s.sp === 'pine' ? 1 - 0.38 * Math.max(0, c.cy / s.h - 0.55) / 0.45 : 1); for (let q = 0; q < 4; q++) { c.sun0[q] = soft * a[q] + (1 - soft) * c.sun0[q]; c.sun[q] = soft * b[q] + (1 - soft) * c.sun[q]; } }
  if (s.set === 'wood') for (const c of cards) c.ao = 0.15 + 0.85 * c.ao; // among others light also comes back from the neighbours
  const all = cards.flatMap((c) => c.sun).sort((a, b) => a - b), hi = all[Math.floor(all.length * 0.9)] || 1; for (const c of cards) for (const v of [c.sun, c.sun0]) for (let q = 0; q < 4; q++) v[q] = Math.min(1, v[q] / hi);
}
// What a phone grows of them: one tree a shape (a maple more, for the many young ones). Whoever is missing borrows a shape, a beech a lime made wider.
export const PHONE = new Set(['mapleS', 'mapleL', 'oakL', 'pinoakM', 'elmL', 'lindenM', 'sycamoreL', 'locustM', 'birchM', 'multiS', 'weepL', 'pineL', 'spruceM', 'spruceU', 'bspruceM', 'hemlockM', 'arborS']), BORROW = { youngmaple: ['maple', 0.8], beech: ['linden', 1.3], wood: ['hemlock', 0.85] };
// Vertices at half the size: 16 bit floats are true to 1 mm at 2 m and 8 mm at 16 m from the foot of the tree, normals need no more than 8 bits. whole: attributes that keep their 32 bits
export function pack(g, whole = []) {
  for (const k in g.attributes) {
    const a = g.attributes[k], n = a.count, w = a.itemSize; if (!(a.array instanceof Float32Array) || whole.includes(k)) continue; const W = w === 3 ? 4 : w; let b;
    if (k === 'normal') { b = new THREE.BufferAttribute(new Int8Array(n * 4), 4, true); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) b.array[i * 4 + c] = Math.round(a.array[i * 3 + c] * 127); }
    else if (k === 'uv') { b = new THREE.BufferAttribute(new Uint16Array(n * 2), 2, true); for (let i = 0; i < n * 2; i++) b.array[i] = Math.round(Math.min(1, Math.max(0, a.array[i])) * 65535); }
    else { b = new THREE.Float16BufferAttribute(new Uint16Array(n * W), W); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) b.array[i * W + c] = THREE.DataUtils.toHalfFloat(a.array[i * w + c]); }
    g.setAttribute(k, b);
  } return g;
}
// The first n sprays of a crown: the same vertices, fewer of them drawn
const first = (g, n) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(g.index.array.slice(0, n * 6), 1)); o.userData.verts = n * 4; return o; };
// The darkest tenth of the sprays, deep in the crown, is never seen: leave it out
const seen = (cards) => { const a = cards.map((c) => c.ao).sort((x, y) => x - y)[Math.floor(cards.length * 0.12)]; const k = cards.filter((c) => c.ao >= a); k.forEach((c, i) => { c.rank = (i + 0.5) / k.length; }); return k; };
// Ripe cones, hanging from the outer twigs of the upper crown: spindles of six triangles, told from wood by their place in the texture
function cones(g, nodes, s, seed) {
  const [n, len, wide, low] = s.cones, rq = mulberry(seed), ok = nodes.filter((q) => q.out > 0.8 && q.y > s.h * low), H = s.near ? [...g.attributes.aHi.array] : null; g.deleteAttribute('aHi'); if (!ok.length) return g;
  const P = [...g.attributes.position.array], N = [...g.attributes.normal.array], T = [...g.attributes.uv.array], I = [...g.index.array];
  for (let i = 0; i < n; i++) { const q = ok[(rq() ** 0.8 * ok.length) | 0], L = len * (0.75 + 0.45 * rq()), w = wide * (0.85 + 0.3 * rq()), a = rq() * 6.283, b = P.length / 3, o = 0.16 / Math.max(0.2, Math.hypot(q.x, q.z)), x = q.x * (1 + o) + (rq() - 0.5) * 0.14, z = q.z * (1 + o) + (rq() - 0.5) * 0.14, y = q.y - 0.05, lx = (rq() - 0.5) * 0.3 * L, lz = (rq() - 0.5) * 0.3 * L;
    P.push(x, y, z, x + lx, y - L, z + lz); N.push(0, 1, 0, 0, -1, 0); T.push(50.5, 0, 50.5, 1); for (let k = 0; k < 4; k++) { const c = Math.cos(a + k * 2.0944), e = Math.sin(a + k * 2.0944); P.push(x + lx * 0.42 + c * w, y - L * 0.42, z + lz * 0.42 + e * w); N.push(c, 0, e); T.push(50 + k / 3, 0.42); }
    if (H) H.push(12, 12, 12, 12, 12, 12);
    for (let k = 0; k < 3; k++) I.push(b, b + 3 + k, b + 2 + k, b + 1, b + 2 + k, b + 3 + k); }
  if (H) g.setAttribute('aHi', new THREE.Float32BufferAttribute(H, 1)); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); return g;
}
export function cardGeometry(cards, crown, fold) {
  const n = cards.length, nv = fold ? 6 : 4, pos = new Float32Array(n * nv * 3), nor = new Int8Array(n * nv * 4), uv = new Float32Array(n * nv * 2), aC = new Float32Array(n * nv * 4), aV = new Uint8Array(n * nv * 4), aS = cards[0]?.sun && new Uint8Array(n * nv * 4), aD = aS && new Int8Array(n * nv * 4), aN = aS && new Int8Array(n * nv * 4), idx = new Uint32Array(n * (fold ? 12 : 6)), e = V3(0, 0, 0), N = V3(0, 0, 0), D = V3(0, 0, 0), b = V3(0, 0, 0); let v = 0, ii = 0;
  cards.forEach((c) => {
    D.fromArray(c.d); N.fromArray(c.n); e.crossVectors(D, N); const two = c.cell === 10 /* two pine plumes stand side by side in one cell */, uw = two ? 0.125 : 0.25, w = c.sz * 0.5 * (two ? 0.77 : 1) * (c.slim || 1), base = v, u0 = (c.cell % 4) / 4 + (two && (c.turn * 13) % 1 < 0.5 ? 0.125 : 0), v0 = 1 - Math.floor(c.cell / 4) / 4 - 0.25, m = 0.004, lift = fold ? 0.16 : 0;
    const col = fold ? [[-1, lift], [0, -lift], [1, lift]] : [[-1, 0], [1, 0]];
    for (const [a, l] of col) for (const h of [0, 1]) {
      const x = c.x + D.x * c.sz * h + e.x * w * a + N.x * w * l, y = c.y + D.y * c.sz * h + e.y * w * a + N.y * w * l - (h ? c.sz * 0.05 : 0), z = c.z + D.z * c.sz * h + e.z * w * a + N.z * w * l;
      const i3 = v * 3, i4 = v * 4; pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z; b.set((x - crown.x) / crown.r, (y - crown.y) / crown.ry, (z - crown.z) / crown.r).normalize(); nor[i4] = b.x * 127; nor[i4 + 1] = b.y * 127; nor[i4 + 2] = b.z * 127;
      uv[v * 2] = u0 + m + (uw - 2 * m) * ((c.flip ? -a : a) * 0.5 + 0.5); uv[v * 2 + 1] = v0 + m + (0.25 - 2 * m) * h; aC[i4] = c.cx; aC[i4 + 1] = c.cy; aC[i4 + 2] = c.cz; aC[i4 + 3] = c.rank; aV[i4] = c.mix * 255; aV[i4 + 1] = c.ao * 255; aV[i4 + 2] = (c.rank * 7919 % 1) * 255; aV[i4 + 3] = (c.hi ?? 12) / 12 * 255; if (aS) { const l = h > 0.5 ? c.sun : c.sun0; for (let q = 0; q < 4; q++) aS[i4 + q] = l[q] * 255; aD[i4] = D.x * 127; aD[i4 + 1] = D.y * 127; aD[i4 + 2] = D.z * 127; aN[i4] = N.x * 127; aN[i4 + 1] = N.y * 127; aN[i4 + 2] = N.z * 127; } v++;
    }
    if (fold) { idx.set([base, base + 2, base + 3, base, base + 3, base + 1, base + 2, base + 4, base + 5, base + 2, base + 5, base + 3], ii); ii += 12; } else { idx.set([base, base + 2, base + 3, base, base + 3, base + 1], ii); ii += 6; }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 4)); g.setAttribute('aV', new THREE.BufferAttribute(aV, 4, true)); if (aS) { g.setAttribute('aS', new THREE.BufferAttribute(aS, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(aD, 4, true)); g.setAttribute('aN', new THREE.BufferAttribute(aN, 4, true)); } g.setIndex(new THREE.BufferAttribute(n * nv > 65535 ? idx : new Uint16Array(idx), 1));
  return g;
}

// the near trunk by species. wave: how uneven its outline is, scars: healed-over scars and swellings in the first metres
const NEAR = { oak: { wave: 0.075, scars: 3 }, pinoak: { wave: 0.05, scars: 4 }, maple: { wave: 0.085, scars: 3 }, elm: { wave: 0.08, scars: 2 }, linden: { wave: 0.06, scars: 3 }, locust: { wave: 0.08, scars: 2 }, sycamore: { wave: 0.06, scars: 3 }, beech: { wave: 0.07, scars: 4 }, birch: { wave: 0.05, scars: 3 }, pine: { wave: 0.05, scars: 3 } };
export function growTree(s, i, share = 1, sunY = 0.5, small = false) {
  const rng = mulberry(s.seed || 1013 + i * 77), con = s.con && (s.sp === 'pine' ? pines : conifer)(s, rng), nodes = con ? con.nodes : outsideIn(s, rng), kid = radii(nodes, s.rt, s.con), lh = s.con || limbHeights(nodes, kid), all = sprays(s, nodes, rng, share, con ? con.cards : []); if (s.fine || s.needle) sunDepth(s, all, sunY); const cards = seen(all), keep = Math.min(KEEP, (s.mid || 1e9) / cards.length); for (const c of cards) c.rank = c.rank < keep ? c.rank / keep * KEEP : KEEP + (c.rank - keep) / (1 - keep) * (1 - KEEP);         // the share kept differs from tree to tree, the shader sees one scale
 
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = 0, z0 = 1e9, z1 = -1e9; for (const c of cards) { x0 = Math.min(x0, c.cx); x1 = Math.max(x1, c.cx); y0 = Math.min(y0, c.cy); y1 = Math.max(y1, c.cy); z0 = Math.min(z0, c.cz); z1 = Math.max(z1, c.cz); }
  const crown = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: (x1 - x0 + z1 - z0) / 4 + s.tw * 0.4, ry: (y1 - y0) / 2 + s.tw * 0.4 };
  // the last twigs are 8 mm thick: on broadleaved trees they are drawn too, or the sprays at the edge of the crown hang in the air
  const own = !small && !s.stems && !s.fans && s.cb > 0.9 && s.rt >= 0.07 ? { foot: s.foot, ...(NEAR[s.sp] || {}) } : null, k0 = [nodes, kid, 0, i * 1.7, s.stems ? 0.12 : 1.4, s.sp === 'pine' ? (s.h < 18 ? 0.017 : 0.021) : s.con ? 0.0115 : 0.0079, true, 0.75 + Math.max(0, s.rt - 0.16) * 2];
  const withCones = (g) => s.cones ? cones(g, nodes, { ...s, near: own }, 71 + i) : g;
  const P = small ? pack : (g) => g, leaf0 = P(cardGeometry(cards, crown, false)); // sprays lie in the order of their rank: the simplified level is the first part of the full one
  return { ...s, baked: true, i, grow: GROW * Math.sqrt(KEEP / keep) * (s.fans ? 1.3 : 1), crown, top: y1 + s.tw * 0.3, wood0: P(withCones(wood(...k0, own)), ['uv', 'aHi']), trunk: own && wood(...k0, { ...own, fine: true }), wood1: P(withCones(wood(nodes, kid, 1, i * 1.7, s.stems ? 0.12 : 1.4, 0.022, true, 0.8, small ? null : { foot: s.foot })), ['uv', 'aHi']), leaf0, leaf1: first(leaf0, cards.filter((c) => c.rank < KEEP).length), nodes: nodes.length };
}

// A clipped shrub as a shell of sprays, 1 m high: outer leaves over a darker layer that hides the middle
export function shrubCards(n, size, cells, seed, loose = 0) {
  const rng = mulberry(seed), out = [], d = V3(0, 0, 0), nn = V3(0, 0, 0), o = V3(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const y = 1 - 1.72 * ((i + 0.5) / n), a = i * 2.39996, e = Math.sqrt(Math.max(0, 1 - y * y)), inner = i % 4 === 0, sq = 1 / Math.max(0.78, Math.max(e, Math.abs(y))) ** 0.55, k = (inner ? 0.62 : 0.84 + rng() * 0.12) * (1 + loose * (rng() - 0.4)) * sq;
    o.set(Math.cos(a) * e, y, Math.sin(a) * e); const x = o.x * 0.5 * k, yy = 0.44 + o.y * 0.42 * k, z = o.z * 0.5 * k; if (yy < 0.03) continue;
    d.copy(o).add(nn.set(rng() - 0.5, rng() * 0.7, rng() - 0.5).multiplyScalar(1.5)).normalize(); nn.copy(o).add(V3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(1.1)); nn.addScaledVector(d, -nn.dot(d)).normalize();
    const sz = size * (0.8 + rng() * 0.45); out.push({ x: x - d.x * sz * 0.5, y: Math.max(0.01, yy - d.y * sz * 0.5), z: z - d.z * sz * 0.5, d: d.toArray(), n: nn.toArray(), sz, cx: x, cy: yy, cz: z, cell: cells[(rng() * cells.length) | 0], flip: rng() < 0.5, rank: (i + 0.5) / n, mix: Math.min(1, Math.max(0, 0.3 + 0.5 * yy + (rng() - 0.5) * 0.5)), ao: inner ? 0.2 : 0.42 + 0.58 * Math.min(1, yy) });
  }
  return out;
}
