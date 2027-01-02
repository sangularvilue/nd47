// The way to the stadium as it is since the halls beside it were built (public-domain aerial of 2022): the lidar behind the tree survey is of 2017, and saw the
// building site. Young trees in the strips along the drive, in the mulch beds before the gates and in front of the Joyce Center stand where the aerial has their
// crowns; the older survey's trees on what is asphalt, drive or square today are gone. Kinds of shrub are assumed, their beds are not.
import { inPoly, closer } from '../geo.js';
import { STRIPS as NEWER } from './paving.data.js';

const MULCH = 0x4a3a2a;
// strips along the drive: both ends of the bark, then the trees in it (each where its shadow on the aerial begins), with a low hedge from end to end
const STRIPS = [
  [[330.2, -679.3], [345.7, -670.6], [331.2, -678.4], [337.6, -674.6], [344.2, -671.4]], [[353.2, -670], [363, -672.5], [355.2, -670.5], [361.3, -671.9]], [[367.5, -674.6], [383, -680.2], [368.6, -675], [375.6, -677.5], [381.4, -679.6]], [[374.2, -663.3], [390.4, -668.8], [376.4, -664], [382.3, -666.1], [388, -668]],
  [[393, -683.4], [409.2, -687.2], [394.2, -683.7], [400.4, -685.2], [407, -686.7]], [[399.6, -671.1], [420, -675.4], [400.9, -671.4], [408.3, -673], [417, -674.8]], [[416.8, -688.2], [434, -689.6], [418.2, -688.3], [425.4, -688.9], [432, -689.4]], [[448, -689.4], [463.7, -687.9], [454.2, -688.8], [462.3, -688]],
  [[461, -674.4], [481.6, -670.6], [462.4, -674.1], [471.4, -672.5], [480.2, -670.9]], [[486.8, -682.7], [502.3, -677.3], [487.9, -682.3], [494.4, -680.1], [500.5, -677.9]], [[490.3, -668.2], [510.4, -659.9], [500.4, -664.1], [508.2, -660.8]], [[508.9, -674.6], [524.3, -667], [510.3, -673.9], [516.5, -670.8], [522.6, -667.9]],
  [[533.5, -652.4], [548.6, -652.1], [535.6, -652.4], [544.8, -652.2]], [[531, -665.6], [548, -665.4], [537, -665.5], [544.7, -665.4]], [[555.3, -665.5], [573.3, -665.3], [556.5, -665.5], [564, -665.4], [571.4, -665.3]],
];
const TREES = [
  [557, -608, 0.36], [546.3, -621, 0.36], [544, -627.6, 0.36], [592, -623.5], [597, -629.4], [592.4, -634.4], // beds before the south-east gate
  [371, -625.4], // the stadium's south-west corner
  [545, -396.6, 0.36], [551.2, -395.4, 0.36], [558.8, -396.6, 0.36], [565.8, -400, 0.36], [550.5, -381.2], [559.4, -381.4], // north-east
  [593.8, -570], [595.6, -565.5], [593.8, -577], [593.8, -585.6], [584.2, -560.2], [583.5, -464.6], // between the stadium and the Joyce Center
  [464, -378.8], [475.4, -380.6], [486.3, -383.2], [494.6, -386.6], [500.4, -388.8], [503.6, -391.6], [413.6, -370.2], [412.4, -355], [408, -360.5], [479, -360, 0.36], [491.3, -369.6], // along the north wall and its lawns
  [628.7, -646], [636.3, -645.4], [675, -645.5], [685, -646], [691.7, -646.6], [709, -628], [713.5, -634.8], [719.5, -645], [720.6, -630], [612.8, -624.6], // before the Joyce Center
  [500.6, -697.3], [395.2, -702.8], [394, -709.2], [394.2, -715], [577.8, -702], // islands of the lots
];
const BALLS = [[345.6, -706.2], [358, -706], [363.6, -706.3], [376.4, -706.2], [382.2, -705.8], [412.6, -705.8], [427.8, -707], [452, -706.6], [464.6, -705], [471, -705], [481.8, -701.8], [427.6, -670.6], [453, -670.8]]; // round evergreens, two metres and more across, on the islands of the lots and beside O'Neill's door (yew assumed)
const STALE = [[341, -413], [349, -402], [428, -368]]; // on asphalt or on the square today
const near = (a, b, r) => closer(a[0], a[1], b[0], b[1], r), mid = (o) => [0, 1].map((k) => o.reduce((s, p) => s + p[k], 0) / o.length);

export function prepareArrival(data, lay) {
  data.trees = data.trees.filter((t) => !(t[0] > 320 && t[0] < 600 && t[1] < -600 && t[1] > -722) && !STALE.some((p) => near(t, p, 4)));
  const add = ([x, y, s = 0.3]) => { if (!data.trees.some((t) => near(t, [x, y], 2.6))) data.trees.push([x, y, s, 0]); };
  // where the state's sharper aerial has the strip (paving.data.js) this reading of it, a few metres off, gives way
  const newer = (p, r) => NEWER.some(([x0, y0, x1, y1]) => { const t = Math.max(0, Math.min(1, ((p[0] - x0) * (x1 - x0) + (p[1] - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2))); return near(p, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], r); }), strips = STRIPS.filter((s) => !newer(mid(s), 9));
  strips.forEach((s) => s.slice(2).forEach(add)); TREES.filter((t) => !newer(t, 3)).forEach(add);
  const plant = data.plants, h = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); }, put = (t, x, y, a = 0, s = 1, long = 1) => plant.push([t, x, y, a, s, long, -1, h(x, y)]);
  BALLS.filter((t) => !newer(t, 3)).forEach(([x, y]) => put('round', x, y, h(y, x) * 6.28, 1.5 + 0.35 * h(x, y)));
  data.mulch ||= []; // where nobody sets foot: the crowd keeps to it
  for (const s of strips) { // mulch the length of the strip, a clipped low row in it
    const [a, b, ...row] = s, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], P = (e, w) => [a[0] + u[0] * e + n[0] * w, a[1] + u[1] * e + n[1] * w], E = 0;
    const Q = [P(-E, -0.75), P(L + E, -0.75), P(L + E, 0.75), P(-E, 0.75)]; data.mulch.push(Q); lay(Q, MULCH, [], { len: 5, lift: 0.05 }); for (let e = -E + 0.6; e < L + E - 0.3; e += 0.95) if (row.every((t) => !near(P(e, 0), t, 0.55))) put('low', ...P(e, 0), Math.atan2(u[1], u[0]), 0.95); }
  for (const b of data.barriers) if (b.t === 'retaining_wall' && b.p.every((p) => near(p, [438, -506], 190))) b.h = 0.55; // round the beds before the gates: a wall to sit on (height assumed; the ground is level on both sides)
  // the beds before the gates: bark, shrubs and grasses in drifts, none under a trunk
  for (const a of data.areas) { if (a.t !== 'meadow' && a.t !== 'grass') continue; const c = mid(a.o); if (![[555, -621], [588, -623], [341, -628], [556, -401], [595, -572], [584, -555], [582, -389], [593, -422]].some((q) => near(q, c, 2.5))) continue;
    lay(a.o, MULCH, a.hl || [], { len: 4, lift: 0.05 }); data.mulch.push(Object.assign(a.o.slice(), { hl: a.hl })); const X = a.o.map((p) => p[0]), Y = a.o.map((p) => p[1]), edge = (x, y, m) => [[m, 0], [-m, 0], [0, m], [0, -m]].every(([i, j]) => inPoly([x + i, y + j], a.o, a.hl || []));
    const x0 = Math.min(...X) - 2, x1 = Math.max(...X) + 2, y0 = Math.min(...Y) - 2, y1 = Math.max(...Y) + 2, trees = data.trees.filter((t) => t[0] > x0 && t[0] < x1 && t[1] > y0 && t[1] < y1);
    for (let y = Math.min(...Y); y < Math.max(...Y); y += 1.25) for (let x = Math.min(...X); x < Math.max(...X); x += 1.35) { const px = x + (h(x, y) - 0.5) * 0.7, py = y + (h(y, x) - 0.5) * 0.7, drift = 0.5 + 0.3 * Math.sin(px * 0.42 + 1.4 * Math.sin(py * 0.31)) + 0.2 * Math.sin(py * 0.7 + px * 0.2); if (!edge(px, py, 0.75) || h(px, py) > 0.72 || trees.some((t) => near(t, [px, py], 0.8))) continue;
      put(drift > 0.72 ? 'grass' : drift > 0.5 ? 'viburnum' : drift > 0.3 ? 'low' : 'sedum', px, py, h(py, px) * 6.28, 0.75 + 0.4 * h(px * 1.7, py)); } }
}
