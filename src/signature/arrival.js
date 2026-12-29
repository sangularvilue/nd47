// The way to the stadium as it is since the halls beside it were built (public-domain aerial of 2022): the lidar behind the tree survey is of 2017, and saw the
// building site. Young trees in the strips along the drive, in the mulch beds before the gates and in front of the Joyce Center stand where the aerial has their
// crowns; the older survey's trees on what is asphalt, drive or square today are gone. Kinds of shrub are assumed, their beds are not.
import { inPoly } from '../geo.js';
import { STRIPS as NEWER } from './paving.data.js';

const MULCH = 0x4a3a2a;
// strips along the drive: trees of one strip, with a low hedge from the first to the last
const STRIPS = [
  [[374.3, -663], [377, -664.6], [384.8, -666.3]], [[398.3, -670.7], [402, -672], [416.7, -674.3]], [[466.3, -672.8], [472, -671.3], [480.4, -670]], [[494, -665.9], [498.7, -664.6], [510, -659.8]], [[538.5, -651.7], [547.4, -651.3]], [[534, -664.6], [541.3, -664], [547.8, -664.6]], [[560.2, -664.3], [565.7, -664.3], [573, -664.3]],
  [[329.3, -677], [333.5, -675]], [[340.7, -670], [346.5, -669.6]], [[353, -670], [358.7, -670.7]], [[366.7, -674.6], [370.4, -676], [379.8, -678.3]], [[392.4, -683.7], [396.5, -684.8], [404.8, -686.3]], [[415, -687.6], [421, -688], [429.8, -688.5]], [[450, -688.5], [457.4, -688], [467.8, -687.6]], [[489.6, -682], [502, -677.6]], [[505.9, -676], [516.7, -671.7], [524.3, -668]],
  [[552, -380], [556, -380], [561, -380]], [[572.4, -380], [578, -379.4], [583, -379.4]], [[588.4, -379.4], [594.6, -379.4]],
];
const TREES = [
  [427.6, -663.7], [427.6, -669], [453.7, -663.7], [453.7, -669], [371, -632.6], [374.3, -640], [377, -651], [385, -657.6], [391.7, -662], [503.7, -651], [485, -663.5], [472, -664], // round O'Neill Hall
  [561.4, -606.6, 0.36], [550, -612.7, 0.36], [546.5, -627.5, 0.36], [551.6, -635], [562, -620], [587.5, -611], [584.5, -619.5], [582.6, -627.5], [593.6, -632.3], [596.4, -625.6], [588.5, -625], // beds before the south-east gate
  [338, -618.5], [341, -624], [344.8, -631], [349, -637], [333.6, -615.4], // before the south-west gate
  [546, -395.7, 0.36], [553.8, -393.8, 0.36], [562, -395, 0.36], [568.2, -400.8, 0.36], [533, -381.6], [540, -379.6], [583, -388], // north-east
  [589.4, -572.5], [593.8, -570], [595.6, -565.5], [593.8, -577], [588.4, -580], [593.8, -585.6], [585.4, -552.5], [585, -557], [571, -571, 0.36], [567, -450, 0.36], [583.5, -464], [584, -471], // between the stadium and the Joyce Center
  [388, -380.6], [393, -378.6], [406, -376.2], [411, -374.8], [456.4, -374.6, 0.42], [467, -374.8], [478.4, -376.4], [489, -378.6], [494, -380.4], [499, -382.4], [412.4, -355], [408, -360.5], [472, -354.5, 0.36], [479, -360, 0.36], [493, -370], // along the north wall and its lawns
  [621, -647.2], [628.7, -646], [636.3, -645.4], [641.7, -644.4], [672, -644.4], [678.7, -645], [685, -646], [691.7, -646.6], [709, -628], [713.5, -634.8], [717.6, -641], [720.6, -630], [707, -641], [711.3, -646.2], [613.5, -620.6], // before the Joyce Center
  [541.7, -682.6, 0.36], [524, -687], [559, -683], [504.8, -695.7], [485, -701], [470, -705], [451.5, -706.5], [433, -707], [412, -705.4], [341.7, -689.6], [359, -690], [375.4, -689.6], [341.7, -706], [359, -706], [377, -706], [394, -703], [394.6, -715], [654.3, -692.4, 0.34], [578.7, -696.7], [579.8, -708.7], [594.3, -683.7], [594, -695.7], // islands of the lots, Leahy Drive
];
const STALE = [[341, -413], [349, -402], [428, -368]]; // on asphalt or on the square today
const near = (a, b, r) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r, mid = (o) => [0, 1].map((k) => o.reduce((s, p) => s + p[k], 0) / o.length);

export function prepareArrival(data, lay) {
  data.trees = data.trees.filter((t) => !(t[0] > 320 && t[0] < 600 && t[1] < -600 && t[1] > -722) && !STALE.some((p) => near(t, p, 4)));
  const add = ([x, y, s = 0.3]) => { if (!data.trees.some((t) => near(t, [x, y], 2.6))) data.trees.push([x, y, s, 0]); };
  // where the state's sharper aerial has the strip (paving.data.js) this reading of it, a few metres off, gives way
  const newer = (p, r) => NEWER.some(([x0, y0, x1, y1]) => { const t = Math.max(0, Math.min(1, ((p[0] - x0) * (x1 - x0) + (p[1] - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2))); return near(p, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], r); }), strips = STRIPS.filter((s) => !newer(mid(s), 9));
  strips.flat().forEach(add); TREES.filter((t) => !newer(t, 3)).forEach(add);
  const plant = data.plants, h = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); }, put = (t, x, y, a = 0, s = 1, long = 1) => plant.push([t, x, y, a, s, long, -1, h(x, y)]);
  data.mulch ||= []; // where nobody sets foot: the crowd keeps to it
  for (const s of strips) { // mulch the length of the strip, a clipped low row in it
    const a = s[0], b = s.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], P = (e, w) => [a[0] + u[0] * e + n[0] * w, a[1] + u[1] * e + n[1] * w], E = 1.3;
    const Q = [P(-E, -0.75), P(L + E, -0.75), P(L + E, 0.75), P(-E, 0.75)]; data.mulch.push(Q); lay(Q, MULCH, [], { len: 5, lift: 0.05 }); for (let e = -E + 0.6; e < L + E - 0.3; e += 0.95) if (s.every((t) => !near(P(e, 0), t, 0.55))) put('low', ...P(e, 0), Math.atan2(u[1], u[0]), 0.95); }
  for (const b of data.barriers) if (b.t === 'retaining_wall' && b.p.every((p) => near(p, [438, -506], 190))) b.h = 0.55; // round the beds before the gates: a wall to sit on (height assumed; the ground is level on both sides)
  // the beds before the gates: bark, shrubs and grasses in drifts, none under a trunk
  for (const a of data.areas) { if (a.t !== 'meadow' && a.t !== 'grass') continue; const c = mid(a.o); if (![[555, -621], [588, -623], [341, -628], [556, -401], [595, -572], [584, -555], [582, -389], [593, -422]].some((q) => near(q, c, 2.5))) continue;
    lay(a.o, MULCH, a.hl || [], { len: 4, lift: 0.05 }); data.mulch.push(Object.assign(a.o.slice(), { hl: a.hl })); const X = a.o.map((p) => p[0]), Y = a.o.map((p) => p[1]), edge = (x, y, m) => [[m, 0], [-m, 0], [0, m], [0, -m]].every(([i, j]) => inPoly([x + i, y + j], a.o, a.hl || []));
    for (let y = Math.min(...Y); y < Math.max(...Y); y += 1.25) for (let x = Math.min(...X); x < Math.max(...X); x += 1.35) { const px = x + (h(x, y) - 0.5) * 0.7, py = y + (h(y, x) - 0.5) * 0.7, drift = 0.5 + 0.3 * Math.sin(px * 0.42 + 1.4 * Math.sin(py * 0.31)) + 0.2 * Math.sin(py * 0.7 + px * 0.2); if (!edge(px, py, 0.75) || h(px, py) > 0.72 || data.trees.some((t) => near(t, [px, py], 0.8))) continue;
      put(drift > 0.72 ? 'grass' : drift > 0.5 ? 'viburnum' : drift > 0.3 ? 'low' : 'sedum', px, py, h(py, px) * 6.28, 0.75 + 0.4 * h(px * 1.7, py)); } }
}
