// Where things stand. Mapped points (benches, bollards, stop signs) are used as surveyed; everything else follows rules along the mapped
// walks, roads, doors and lots, and only where the ground is clear of paving, walls, water, trees and other furniture.
import { closures, shut } from '../../traffic_plan.js';
import { barriers as gateBarriers } from '../stadium/gateplan.js';
import { inPoly, mulberry, area } from '../../geo.js';
import { gqPaved, inGQ } from '../../godquad.js';
import { SIZE } from './solid.js';
import { BENCH, DAIS, COURT, FLIGHTS, onFlight, toPlan } from '../../grotto/plan.js';

const C = 12;
export class Site {
  constructor(data) {
    this.data = data; this.grid = new Map(); this.rng = mulberry(4711);
    const put = (kind, x0, y0, x1, y1, o) => { for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++) { const k = i * 100003 + j; let c = this.grid.get(k); if (!c) this.grid.set(k, c = { way: [], wall: [], tree: [], item: [], area: [] }); c[kind].push(o); } }; this.put = put;
    const seg = (kind, a, b, w, foot) => put(kind, Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + w, [a, b, w, foot]);
    for (const r of data.roads) for (let i = 0; i + 1 < r.p.length; i++) seg('way', r.p[i], r.p[i + 1], r.w / 2, r.f);
    for (const b of data.buildings) { const o = b.o; for (let i = 0; i < o.length; i++) seg('wall', o[i], o[(i + 1) % o.length], 0); const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]); put('area', Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), { o, t: 'building' }); }
    for (const b of data.barriers) for (let i = 0; i + 1 < b.p.length; i++) seg('wall', b.p[i], b.p[i + 1], 0);
    for (const t of data.trees) put('tree', t[0], t[1], t[0], t[1], t);
    for (const a of data.areas) if (['water', 'fountain', 'parking', 'asphalt', 'pitch', 'turf', 'court', 'track', 'sand', 'cemetery', 'plaza', 'paved', 'playground'].includes(a.t)) { const xs = a.o.map((p) => p[0]), ys = a.o.map((p) => p[1]); put('area', Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), a); }
    this.ld = data.libDoor; this.campus = data.campus;
  }
  *near(kind, x, y, r) { const seen = new Set(); for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((y - r) / C); j <= Math.floor((y + r) / C); j++) { const c = this.grid.get(i * 100003 + j); if (c) for (const o of c[kind]) if (!seen.has(o)) { seen.add(o); yield o; } } }
  static d(x, y, a, b) { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t); }
  way(x, y, r = 8, foot = null) { let m = r; for (const [a, b, w, f] of this.near('way', x, y, r)) if (foot === null || !!f === foot) m = Math.min(m, Site.d(x, y, a, b) - w); return m; } // clearance to the nearest paving edge
  wall(x, y, r = 6) { let m = r; for (const [a, b] of this.near('wall', x, y, r)) m = Math.min(m, Site.d(x, y, a, b)); return m; }
  tree(x, y, r = 4) { let m = r; for (const t of this.near('tree', x, y, r)) m = Math.min(m, Math.hypot(t[0] - x, t[1] - y)); return m; }
  item(x, y, r = 4) { let m = r; for (const t of this.near('item', x, y, r + 2)) m = Math.min(m, Math.hypot(t[0] - x, t[1] - y) - t[2]); return m; }
  on(x, y) { const s = []; for (const a of this.near('area', x, y, 0.01)) if (inPoly([x, y], a.o) && !(a.hl || []).some((h) => inPoly([x, y], h))) s.push(a.t); return s; }
  onCampus(x, y) { return this.campus.some((r) => inPoly([x, y], r)); }
  axis(x, y) { const l = this.ld; if (!l) return false; const dx = x - l.face[0], dy = y - l.face[1], u = dx * l.dir[0] + dy * l.dir[1], v = dx * l.out[0] + dy * l.out[1]; return Math.abs(u) < 10 && v > -2 && v < 90; } // photographs show none on the mural's axis
  clear(x, y, r, { way = r, paved = false, wall = r + 0.3, tree = r + 0.35 } = {}) {
    if (this.axis(x, y) || (!paved && this.way(x, y, way + 1) < way) || this.wall(x, y, wall + 0.5) < wall || this.tree(x, y, tree + 0.5) < tree || this.item(x, y, r + 0.6) < r) return false;
    const on = this.on(x, y); if (on.includes('building') || on.some((t) => ['water', 'fountain', 'pitch', 'turf', 'court', 'track', 'cemetery', 'sand', 'playground'].includes(t)) || (!paved && on.some((t) => t === 'parking' || t === 'asphalt'))) return false;
    if (!paved && inGQ(x, y)) for (let k = 0; k < 8; k++) if (gqPaved(x + Math.cos(k * 0.785) * r, y + Math.sin(k * 0.785) * r)) return false;
    return true;
  }
  free(x, y, r) { for (const o of this.near('item', x, y, r)) if (Math.hypot(o[0] - x, o[1] - y) <= r) o[2] = -9; } // forget what was taken here
  take(x, y, r) { this.put('item', x - r, y - r, x + r, y + r, [x, y, r]); }
}
// points every `gap` metres along a polyline: [x, y, tx, ty]
export function* along(p, gap, first = gap / 2) { let s = first; for (let i = 0; i + 1 < p.length; i++) { const [ax, ay] = p[i], [bx, by] = p[i + 1], L = Math.hypot(bx - ax, by - ay); if (L < 1e-6) continue; while (s <= L) { yield [ax + (bx - ax) * s / L, ay + (by - ay) * s / L, (bx - ax) / L, (by - ay) / L]; s += gap; } s -= L; } }

const CALLS = [[753.2, -605.7], [121.5, -935.0], [145.8, 448.4], [-263.2, -183.4], [915.7, -44.1], [914.4, 66.6], [908.3, -91.3], [1007.2, 53.0], [987.3, -52.9], [808.9, -147.8], [742.2, 99.0], [843.1, 109.9], [1024.7, -395.5], [-530.0, 282.4], [662.4, 397.0], [-693.8, -360.4], [-558.5, -249.5], [-813.1, -380.7], [616.6, 665.4], [351.8, 861.5], [-54.1, 1198.5], [207.0, 1127.0], [496.6, 277.9], [796.4, 51.4], [830.0, -1032.4], [983.2, 695.5], [164.8, -775.2], [-406.6, -794.4], [664.4, -772.2], [-675.6, -289.2], [354.1, -837.1], [289.2, -904.1], [720.7, -127.8], [882.5, -342.3], [8.9, -613.4], [320.9, -1087.9], [789.2, -192.7], [548.2, -1102.7], [-819.7, 98.8], [178.0, -1252.9], [-300.3, 381.4], [549.5, -1005.9], [480.4, -1055.3], [412.1, -1065.3], [223.7, -1052.6], [81.4, -1073.4], [303.7, 594.3], [299.1, 442.5], [-889.1, 292.6], [-180.2, 53.0], [1059.7, 135.3], [927.7, 617.5], [1049.6, -903.5], [1096.9, -197.6], [1129.6, -537.3], [1016.0, -489.2], [-725.0, 597.4], [774.7, -249.4]];
export const face = (dx, dy) => Math.atan2(dx, -dy); // turn an object so that its front (+z) looks along plan direction (dx, dy)
const NAMES = {}, SKIP = /Stadium|Fire Station|construction|Boat House|Gate|Batting|WNDU|Innovation Park|Holy Cross House|Fatima|Bookstore|Province|Moreau|Columba|Maintenance|Utilities|Facilities|Sacred Heart|Corbett|O'Neill Hall|Duncan Student|Log Chapel|Old College|Presbytery|Corby|Visitation|Carole|Golden/;

// The rules above know the outlines of the survey. What is built on them knows better (solid.js): a rack that would stand in a porch, on a stoop or in a bed goes along the
// wall, out in front of the bed or to the other side of the door; anything else steps aside, along its walk first. Only what finds no room at all is left out.
// This comes after all rules, so that one rack moved does not deal every other place anew.
const ROOM = { lamp: [0.32, { way: 0.38, wall: 0.8, tree: 0.7 }], bin: [0.38, { way: 0.12, wall: 0.6 }], recycle: [0.36, { way: 0.12, wall: 0.6 }], benchIron: [0.65, { way: 0.6, wall: 1.2, tree: 1.0 }], hydrant: [0.35, { way: 0.5, wall: 1.2 }], transformer: [1.3, { way: 1.2, wall: 1.3 }],
  hallSign: [1.0, { way: 1.0 }], panelSign: [1.0, { way: 1.0 }], wayPanel: [0.75, { way: 0.6 }], callPost: [0.35, { way: 0.4 }] };
function makeRoom(out, site, solid, racks) {
  const log = { moved: {}, gone: {}, shy: [] }, note = (k, t) => { log[k][t] = (log[k][t] || 0) + 1; }, bad = (t, x, y, a) => { const [l, w, f] = SIZE[t]; return solid.hits(x, y, a, l, w, f); };
  for (const r of racks) if (r.d[5] === 152170433) { const cut = r.hoops.splice(4), far = (b) => cut.some((h) => Math.hypot(b.x - h.x, b.y - h.y) < 0.36); for (const i of [...cut, ...r.bikes.filter(far)]) i.gone = true; r.bikes = r.bikes.filter((b) => !far(b)); } // Keenan: between the door and Stanford's bed there is room for four
  for (const r of racks) {
    const all = [...r.hoops, ...r.bikes]; if (!all.some((i) => bad(i.t, i.x, i.y, i.a))) continue; for (const h of r.hoops) site.free(h.x, h.y, 0.1);
    const n = r.hoops.length, tries = []; r.ds.slice(0, 3).forEach((d, q) => { for (const s of [r.s, -r.s]) for (const v of [2.15, 2.6, 3.1, 3.6, 4.2]) for (let u = 3.2; u <= 16; u += 0.4) tries.push([d, s, u, v, Math.abs(u - 3.6) + 1.6 * (v - 2.15) + (s === r.s ? 0 : 1.2) + (d === r.d ? 0 : 4 + q)]); }); tries.sort((p, q) => p[4] - q[4]);
    let to = null; for (const [d, s, u0, v] of tries) { // six hoops with a bike's length on either side, all free
      const a = Math.atan2(d[3], d[2]); let ok = true; for (let k = 0; k < n && ok; k++) { const u = (u0 + k * 0.92) * s, x = d[0] + d[2] * v - d[3] * u, y = d[1] + d[3] * v + d[2] * u; ok = site.clear(x, y, 0.5, { way: 0.5, wall: 1.0, tree: 1.1 }) && !solid.hits(x, y, a, 1.1, 0.46, 0.35) && site.way(x + d[2], y + d[3], 2) > 0; } if (ok) { to = [d, s, u0, v, a]; break; } }
    if (!to) { for (const i of all) { i.gone = true; note('gone', i.t); } continue; }
    const [d, s, u0, v, a] = to; r.hoops.forEach((h, k) => { const u = (u0 + k * 0.92) * s, x = d[0] + d[2] * v - d[3] * u, y = d[1] + d[3] * v + d[2] * u, t = a - h.a, c = Math.cos(t), e = Math.sin(t); for (const b of r.bikes) if (!b.done && Math.hypot(b.x - h.x, b.y - h.y) < 0.36) { const p = b.x - h.x, q = b.y - h.y; b.x = x + p * c - q * e; b.y = y + p * e + q * c; b.a += t; b.done = true; } h.x = x; h.y = y; h.a = a; site.take(x, y, 0.9); });
    for (const i of all) { delete i.done; note('moved', i.t); }
  }
  const flags = new Map(); for (const i of out) if (i.t === 'banner') flags.set(i.x + ',' + i.y, i);
  for (const i of out) {
    if (!ROOM[i.t] || i.set || i.gone) continue; const why = bad(i.t, i.x, i.y, i.a); if (!why) continue; const [r, o] = ROOM[i.t], c = Math.cos(i.a), s = Math.sin(i.a), bench = i.t === 'benchIron', x0 = i.x, y0 = i.y, own = bench ? 0.72 : 0.1; site.free(x0, y0, own); let to = null;
    for (let d = 0.3; d < (bench ? 9 : /Sign/.test(i.t) ? 8 : 5) && !to; d += 0.3) for (let k = 0; k < (bench ? 2 : 16) && !to; k++) { const g = k * (bench ? Math.PI : Math.PI / 8), x = x0 + (Math.cos(g) * c - Math.sin(g) * s) * d, y = y0 + (Math.cos(g) * s + Math.sin(g) * c) * d; if (bad(i.t, x, y, i.a) || (why === 'shrub' && solid.crosses(x0, y0, x, y)) || !site.clear(x, y, r, o) || (i.t === 'lamp' && site.way(x, y, 4, true) > 1.6) || (bench && Math.abs(site.way(x, y, 4, true) - site.way(x0, y0, 4, true)) > 0.12)) continue; to = [x, y]; }
    const f = flags.get(x0 + ',' + y0); if (!to) { i.gone = true; if (f && i.t === 'lamp') f.gone = true; note('gone', i.t); continue; }
    [i.x, i.y] = to; if (f && i.t === 'lamp') [f.x, f.y] = to; note('moved', i.t); if (bench) for (const e of [1, -1]) site.take(i.x + c * 0.6 * e, i.y + s * 0.6 * e, 0.8); else site.take(i.x, i.y, r);
  }
  for (const i of out) if (SIZE[i.t] && !ROOM[i.t] && !i.set && !i.gone && !/hoop|bike/.test(i.t) && bad(i.t, i.x, i.y, i.a) && bad(i.t, i.x, i.y, i.a) !== 'slope') { if (/chair|table|aBoard/.test(i.t)) { i.gone = true; note('gone', i.t); } else if (i.t !== 'benchTimber') log.shy.push(i.t + ' ' + i.x.toFixed(1) + ',' + i.y.toFixed(1)); } // surveyed points stay where they are
  return log;
}

export function plan(data, site, { density = 1, lift, solid = null }) {
  const out = [], rng = site.rng, add = (t, x, y, a, o = {}) => { const it = { t, x, y, a, ...o }; out.push(it); return it; }, names = [], junctions = [];
  const spaced = (list, x, y, d) => !list.some((p) => Math.hypot(p[0] - x, p[1] - y) < d);
  const S = data.buildings.find((b) => b.n === 'Notre Dame Stadium'), sc = S ? S.o.reduce((q, p) => [q[0] + p[0] / S.o.length, q[1] + p[1] / S.o.length], [0, 0]) : [437, -506];

  // Mapped points first
  for (const p of data.props) {
    if (p.k === 'bollard') { add('bollard', p.x, p.y, p.a); site.take(p.x, p.y, 0.15); }
    if (p.k === 'hydrant' || p.k === 'bin') { add(p.k, p.x, p.y, p.a); site.take(p.x, p.y, 0.35); } // set by hand (signature/midquad.js, eastclose.js)
    if (p.k === 'lamp') { add('lamp', p.x, p.y, p.x % 6.283, { s: 1 }); site.take(p.x, p.y, 0.35); }
    if (p.k === 'bench') { add('benchTimber', p.x, p.y, p.a + Math.PI / 2, { mapped: true }); site.take(p.x, p.y, 1.1); }
    if (p.k === 'stop') { const x = p.x + Math.sin(p.a) * (p.w / 2 + 1), y = p.y - Math.cos(p.a) * (p.w / 2 + 1); add('stop', x, y, -p.a); site.take(x, y, 0.3); }
    if (p.k === 'bicycle_parking') site.take(p.x, p.y, 3.4);
  }
  // Hall name signs: beside the walk to the front door, looking out
  const doorsOf = new Map(); for (const d of data.doors) (doorsOf.get(d[5]) || doorsOf.set(d[5], []).get(d[5])).push(d);
  const done = new Set(), dorms = [];
  for (const b of data.buildings) {
    if (!b.n || b.part || done.has(b.n) || (SKIP.test(b.n) && !(b.n === "O'Neill Hall" && b.bt === 'dormitory')) || b.bt === 'construction' || !site.onCampus(b.o[0][0], b.o[0][1])) continue;
    const c = b.o.reduce((q, p) => [q[0] + p[0] / b.o.length, q[1] + p[1] / b.o.length], [0, 0]); let ds = doorsOf.get(b.id) || b.drawn || []; // drawn: doors that are part of the hall's own model
    if (!ds.length) { let best = null, bd = 1e9; const n = b.o.length, s = area(b.o) > 0 ? 1 : -1; for (let i = 0; i < n; i++) { const p = b.o[i], q = b.o[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 8) continue; const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], nx = s * (q[1] - p[1]) / L, ny = -s * (q[0] - p[0]) / L, w = site.way(m[0] + nx * 8, m[1] + ny * 8, 16, true); if (w < bd) { bd = w; best = [m[0], m[1], nx, ny, 1, b.id]; } } if (best) ds = [best]; }
    const kind = b.bt === 'dormitory' ? 'hallSign' : 'panelSign'; let ok = null; if (b.signAt) ok = [b.signAt[0], b.signAt[1], [0, 0, ...b.signAt.slice(2)]]; else // signAt: place and outlook set by the hall

    for (const d of [...ds].sort((p, q) => q[4] - p[4])) { for (const f of [7, 9, 5.5, 11.5, 14]) { for (const s of [4.5, -4.5, 6.5, -6.5, 9, -9, 12, -12]) { const x = d[0] + d[2] * f - d[3] * s, y = d[1] + d[3] * f + d[2] * s; if (site.clear(x, y, 1.0, { way: 1.15 }) && site.way(x, y, 14) < 13) { ok = [x, y, d]; break; } } if (ok) break; } if (ok) break; }
    if (b.bt === 'dormitory' && ds.length) dorms.push([b, ds]);
    if (!ok) continue; done.add(b.n); add(kind, ok[0], ok[1], face(ok[2][2], ok[2][3]), { name: NAMES[b.n] || b.n.replace(/^\(.*?\) /, '') }); site.take(ok[0], ok[1], 1.0);
  }
  // Lamp posts along the campus walks
  const lamps = [], old = (r) => r.f && r.w >= 2.4;
  for (const r of data.roads) {
    if (!old(r)) continue; let side = rng() < 0.5 ? 1 : -1;
    for (const [x0, y0, tx, ty] of along(r.p, 26, 10)) for (const s of [side, -side]) {
      const o = r.w / 2 + 0.75, x = x0 - ty * o * s, y = y0 + tx * o * s; if (!site.onCampus(x, y) || !spaced(lamps, x, y, 19) || (data.noLamps || []).some(([u, v, d]) => Math.hypot(u - x, v - y) < d) || !site.clear(x, y, 0.32, { way: 0.38, wall: 1.2, tree: 0.9 }) || [...site.near('tree', x, y, 4)].some((t) => t[3] === 1 && Math.hypot(t[0] - x, t[1] - y) < 0.8 + 3.2 * t[2])) continue; // nor inside a spruce, whose boughs reach the ground
      lamps.push([x, y, tx, ty, s]); add('lamp', x, y, rng() * 6.283, { s: 0.985 + rng() * 0.03 }); site.take(x, y, 0.35); break;
    }
  }
  // Bins stand next to a lamp, as in the photographs; every third pair has recycling
  let q = 0; lamps.forEach(([x, y, tx, ty, s], i) => { if (i % 5) return; for (const d of [0.95, -0.95]) { const X = x + tx * d, Y = y + ty * d; if (site.clear(X, Y, 0.38, { way: 0.12, wall: 0.8 })) { add('bin', X, Y, rng() * 6.283); site.take(X, Y, 0.4); const Z = x + tx * d * 1.86, V = y + ty * d * 1.86; if (q++ % 3 === 0 && site.clear(Z, V, 0.36, { way: 0.12, wall: 0.8 })) { add('recycle', Z, V, rng() * 6.283); site.take(Z, V, 0.4); } break; } } });
  // Benches face the walk from its edge, on pads poured against it. The kind on two posts stays where the survey marks a bench; these are the quads' cast ones.
  // One stands on the altar steps at the Grotto; none by the rule on that court or round the steps beside it.
  { const [x, y] = toPlan(BENCH.x, BENCH.z); add('benchIron', x, y, face(-1, 0), { z: DAIS.n * DAIS.rise + 0.04, set: true }); }
  const grotto = (x, y) => inPoly([x, y], COURT) || FLIGHTS.some((f) => { const [s, t] = onFlight(f, x, y); return s > -5 && s < f.L + 2 && Math.abs(t) < 7; });
  for (const [t, x, y, dx, dy] of data.seats || []) { add(t, x, y, face(dx, dy), { set: true }); site.take(x, y, t === 'teakChair' ? 0.4 : 0.9); } // where photographs show them (planting/yards.js)
  const seats = out.filter((o) => o.t === 'benchTimber').map((o) => [o.x, o.y]);
  for (const r of data.roads) if (r.f && r.w >= 2.4 && !['steps', 'cycleway', 'path'].includes(r.t)) for (const [x0, y0, tx, ty] of along(r.p, 9, 5)) { const s = rng() < 0.5 ? 1 : -1, o = r.w / 2 + 0.96, x = x0 - ty * o * s, y = y0 + tx * o * s; if (rng() > 0.35 || grotto(x, y) || !site.onCampus(x, y) || !spaced(seats, x, y, 38) || site.item(x, y, 3) < 1.4 || !site.clear(x, y, 0.65, { way: 0.7, wall: 1.6, tree: 1.2 }) || !site.clear(x + tx, y + ty, 0.4, { way: 0.6 }) || !site.clear(x - tx, y - ty, 0.4, { way: 0.6 })) continue; seats.push([x, y]); add('benchIron', x, y, face(ty * s, -tx * s)); site.take(x + tx * 0.6, y + ty * 0.6, 0.8); site.take(x - tx * 0.6, y - ty * 0.6, 0.8); }
  // Hydrants behind the curb
  const hyd = []; for (const r of data.roads) if (!r.f && r.w >= 5) for (const [x0, y0, tx, ty] of along(r.p, 22, 12)) for (const s of [1, -1]) { const o = r.w / 2 + 1.1, x = x0 - ty * o * s, y = y0 + tx * o * s; if (!spaced(hyd, x, y, 105) || !site.clear(x, y, 0.35, { way: 0.7, wall: 2 })) continue; hyd.push([x, y]); add('hydrant', x, y, face(ty * s, -tx * s)); site.take(x, y, 0.4); break; }
  // Emergency telephones stand where the police department's map of safety devices has them (police.nd.edu, "approximate locations"): the nearest free spot within 12 m, turned to its walk
  for (const [x0, y0] of CALLS) { let best = null; for (let r = 0; r <= 12 && !best; r += 1.5) for (let k = 0; k < (r ? 12 : 1) && !best; k++) { const x = x0 + Math.cos(k * 0.5236) * r, y = y0 + Math.sin(k * 0.5236) * r; if (site.clear(x, y, 0.35, { way: 0.4 })) best = [x, y]; } if (!best) continue;
    const [x, y] = best; let d = 40, n = null; for (const [a, b] of site.near('way', x, y, 40)) { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))), q = [a[0] + ex * t - x, a[1] + ey * t - y], l = Math.hypot(...q); if (l < d) { d = l; n = q; } }
    if (n) { add('callPost', x, y, face(n[0], n[1])); site.take(x, y, 0.5); } }
  // Bike racks along the walls beside residence hall doors, hoops square to the wall
  const TINTS = ['#24262a', '#7c1f1f', '#1f3d66', '#2f5a45', '#a9acad', '#8d7430', '#4f7f97', '#5b2d4d', '#17181a', '#c9c5b8', '#3c4a52', '#9a4a1e', '#5f7a4a', '#2b2f45'], racks = [];
  // one bicycle beside a hoop: most lean on it with the top tube, some stand on their own a little further off, a few are pushed in crookedly
  const bikeAt = (x, y, a, e, r, n) => { const own = r() < 0.28, d = own ? 0.22 + r() * 0.05 : 0.15 + r() * 0.05, f = r() * 0.34 - 0.17; return add('bike', x - Math.sin(a) * e * d + Math.cos(a) * f, y + Math.cos(a) * e * d + Math.sin(a) * f, a + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * (r() < 0.2 ? 0.3 : 0.1), { tint: TINTS[r() * TINTS.length | 0], s: 0.93 + r() * 0.12, v: r() * 3 | 0, lean: (own ? 0.045 : Math.atan((d - 0.045) / 0.78)) * e, ...n }); };
  { const r3 = mulberry(77); for (const p of data.props) if (p.k === 'bicycle_parking') { // racks of the survey: seven hoops, moved a few metres where a bed, a stoop or a wall has the mapped place
    const a = p.a || 0, c = Math.cos(a), s = Math.sin(a), at = (u, v, k) => [p.x + c * u - s * (v + k * 0.95), p.y + s * u + c * (v + k * 0.95)], fine = (u, v) => [-3, -2, -1, 0, 1, 2, 3].filter((k) => !solid?.hits(...at(u, v, k), a, 0.95, 0.34) && !(u || v ? site.way(...at(u, v, k), 2) < 0.75 : false));
    let best = [0, 0, fine(0, 0)]; if (best[2].length < 7) { const T = []; for (let u = -5; u <= 5; u += 0.5) for (let v = -9; v <= 9; v += 1) T.push([u, v]); T.sort((q, r) => Math.hypot(...q) - Math.hypot(...r)); for (const [u, v] of T) { const f = fine(u, v); if (f.length > best[2].length + (Math.hypot(u, v) > 4 ? 2 : 0)) best = [u, v, f]; if (f.length === 7) break; } }
    for (const k of best[2]) { const [x, y] = at(best[0], best[1], k); add('hoop', x, y, a, { set: true }); site.take(x, y, 0.9); for (const e of [-1, 1]) if (r3() < 0.6 * density) bikeAt(x, y, a, e, r3, { set: true }); } } }
  { const r2 = mulberry(1842); // where photographs show them (planting/yards.js)
    for (const { a, p } of data.racks || []) for (const [x, y] of p.filter(([x, y]) => !(site.way(x, y, 2) < 0.2 || site.item(x, y, 2) < 0.4 || site.tree(x, y, 2) < 0.8))) { /* looked at before the first one is set, or every second would find its neighbour in the way */ add('hoop', x, y, a); site.take(x, y, 0.9);
      for (const e of [-1, 1]) if (r2() < 0.55 * density) bikeAt(x, y, a, e, r2); } }
  const r4 = mulberry(4218); for (const [, ds] of dorms) for (const d of ds.slice(0, 2)) for (const s of [1, -1]) {
    const L = 6, items = []; let good = true; for (let k = 0; k < L && good; k++) { const u = (3.6 + k * 0.92) * s, v = 2.15, x = d[0] + d[2] * v - d[3] * u, y = d[1] + d[3] * v + d[2] * u; if (!site.clear(x, y, 0.5, { way: 0.5, wall: 1.0, tree: 1.1 })) good = false; items.push([x, y]); }
    if (!good) continue; const a = Math.atan2(d[3], d[2]), rack = { ds, d, s, hoops: [], bikes: [] }; racks.push(rack);
    for (const [x, y] of items) { rack.hoops.push(add('hoop', x, y, a)); site.take(x, y, 0.9); for (const e of [-1, 1]) if (rng() < 0.6 * density) { for (let q = 0; q < 5; q++) rng(); /* the deal of all later places stays as it was */ rack.bikes.push(bikeAt(x, y, a, e, r4)); } } if (d[5] === 16214784) { for (const i of [...rack.hoops, ...rack.bikes]) i.gone = true; racks.pop(); } /* Saint Edward's: its porch opens there, the racks stand beside it (planting/yards.js) */ break;
  }
  // Street names where named roads meet
  const roads = data.roads.filter((r) => !r.f && r.n && r.w >= 5 && !/Bikeway|Trail|Path|Graduate/.test(r.n)), ends = new Map();
  for (const r of roads) for (let i = 0; i < r.p.length; i++) { const k = r.p[i].map((v) => v.toFixed(1)).join(); const e = ends.get(k) || ends.set(k, { p: r.p[i], n: new Map() }).get(k), n = r.p[i + 1] || r.p[i - 1], l = Math.hypot(n[0] - r.p[i][0], n[1] - r.p[i][1]); if (!e.n.has(r.n)) e.n.set(r.n, [(n[0] - r.p[i][0]) / l, (n[1] - r.p[i][1]) / l, r.w]); }
  for (const e of ends.values()) { if (e.n.size < 2 || !spaced(junctions, ...e.p, 45)) continue; const [[n1, d1], [n2, d2]] = [...e.n]; let ok = null; for (let R = 6; R < 17 && !ok; R += 1) for (let k = 0; k < 8 && !ok; k++) { const x = e.p[0] + Math.cos(k * 0.785 + 0.39) * R, y = e.p[1] + Math.sin(k * 0.785 + 0.39) * R; if (site.clear(x, y, 0.3, { way: 0.8 })) ok = [x, y]; } if (!ok) continue; junctions.push(e.p); site.take(...ok, 0.3); add('streetPole', ...ok, 0, { blades: [[n1, d1], [n2, d2]] }); }
  // Direction boards at road junctions near the middle of campus: true bearings to real places
  const places = ['Notre Dame Stadium', 'Hesburgh Library', 'Main Building', 'Basilica of the Sacred Heart', 'Joyce Athletic Center', 'Hammes Bookstore', 'Eck Visitors Center', 'LaFortune Student Center', 'DeBartolo Performing Arts Center', 'Stepan Center', 'Rockne Memorial', 'Morris Inn', 'Jordan Hall of Science'].map((n) => { const b = data.buildings.find((v) => v.n === n); return b && [n, b.o.reduce((s, p) => [s[0] + p[0] / b.o.length, s[1] + p[1] / b.o.length], [0, 0])]; }).filter(Boolean), boards = [];
  for (const r of data.roads) if (!r.f && r.w >= 6 && boards.length < 10) for (const [x0, y0, tx, ty] of along(r.p, 17, 9)) { const o = r.w / 2 + 1.7, x = x0 + ty * o, y = y0 - tx * o; if (!site.onCampus(x, y) || !spaced(boards, x, y, 230) || !site.clear(x, y, 0.75, { way: 0.6 })) continue;
    const near = places.map(([n, c]) => [n, c, Math.hypot(c[0] - x, c[1] - y)]).filter((p) => p[2] > 60 && p[2] < 650).sort((p, w) => p[2] - w[2]).slice(0, 5); if (near.length < 4) continue; boards.push([x, y]); site.take(x, y, 0.8);
    add('wayPanel', x, y, face(-tx, -ty), { rows: near.map(([n, c]) => { const f = (c[0] - x) * tx + (c[1] - y) * ty, s = (c[0] - x) * ty - (c[1] - y) * tx, g = Math.atan2(s, f); return [n, Math.abs(g) < 0.4 ? 'up' : Math.abs(g) > 2.5 ? 'back' : Math.abs(g) < 1.1 ? (g > 0 ? 'upright' : 'upleft') : g > 0 ? 'right' : 'left', g]; }).sort((p, w) => Math.abs(p[2]) - Math.abs(w[2])) }); }
  // Lots: a sign and cones at each entrance
  const gates = []; for (const a of data.areas) if (a.t === 'parking' && Math.abs(area(a.o)) > 900) for (const r of data.roads) if (!r.f) for (let i = 0; i + 1 < r.p.length; i++) { const p = r.p[i], n = r.p[i + 1], A = inPoly(p, a.o), B = inPoly(n, a.o); if (A === B) continue; let lo = p, hi = n; for (let k = 0; k < 12; k++) { const m = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]; if (inPoly(m, a.o) === A) lo = m; else hi = m; } const s = B ? 1 : -1, L = Math.hypot(n[0] - p[0], n[1] - p[1]) * s; if (spaced(gates, ...lo, 28)) gates.push([lo[0], lo[1], (n[0] - p[0]) / L, (n[1] - p[1]) / L, r.w]); }
  gates.forEach(([x, y, tx, ty, w], i) => { if (!site.onCampus(x, y)) return; for (const s of [1, -1]) { const px = x - tx * 2 - ty * (w / 2 + 1.1) * s, py = y - ty * 2 + tx * (w / 2 + 1.1) * s; if (site.clear(px, py, 0.3, { way: 0.6 })) { add('parkSign', px, py, face(-tx, -ty), { kind: i % 3 }); site.take(px, py, 0.4); break; } }
    if (Math.hypot(x - sc[0], y - sc[1]) < 620) for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const e = w / 2 - 0.25 - k * 0.04, X = x + tx * (k * 1.7 - 3) - ty * e * s, Y = y + ty * (k * 1.7 - 3) + tx * e * s; if (site.item(X, Y, 1) > 0.3) add('cone', X + rng() * 0.12, Y + rng() * 0.12, rng() * 6, { z: lift.road }); } });
  // Game day: roads into the stadium blocks are closed with barriers, leaving a gap to walk through; queue lanes at the gates
  const bar = (lo, tx, ty, w) => { const m = Math.floor((w - 1.3) / 2.34); for (let k = 0; k < m; k++) { const u = -w / 2 + 1.3 + k * 2.34, X = lo[0] - ty * u, Y = lo[1] + tx * u; add('barrier', X, Y, face(-tx, -ty) + (rng() - 0.5) * 0.07, { z: lift.road, note: k === (m >> 1) ? 'ROAD CLOSED' : null }); site.take(X, Y, 1.1); } for (const u of [-w / 2 + 0.5, 0, w / 2 - 0.5]) add('cone', lo[0] - tx * (2.2 + rng()) - ty * u, lo[1] - ty * (2.2 + rng()) + tx * u, rng() * 6, { z: lift.road }); };
  let closed = 0; const cl = []; for (const [x, y, tx, ty, w] of closures(data)) { cl.push([x, y]); bar([x, y], tx, ty, w); } for (const r of data.roads) if (!r.f && r.w >= 5 && !shut(r)) for (let i = 0; i + 1 < r.p.length; i++) { const p = r.p[i], n = r.p[i + 1], D = (o) => Math.hypot(o[0] - sc[0], o[1] - sc[1]) - 215; if (D(p) * D(n) > 0 || closed > 7) continue; let lo = p, hi = n; const A = D(p) > 0; for (let k = 0; k < 14; k++) { const m = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]; if (D(m) > 0 === A) lo = m; else hi = m; } if (!spaced(cl, ...lo, 40)) continue; const L = Math.hypot(n[0] - p[0], n[1] - p[1]), tx = (n[0] - p[0]) / L * (A ? 1 : -1), ty = (n[1] - p[1]) / L * (A ? 1 : -1); if (r.w < 3.64) continue; cl.push(lo); closed++; bar(lo, tx, ty, r.w); }
  for (const [x, y, a] of gateBarriers()) { if (site.wall(x, y, 3) > 1.2) add('barrier', x, y, a + (rng() - 0.5) * 0.025, { z: lift.path }); site.take(x, y, 1.2); } // queue lanes before the tents at the corner gates
  // Residence hall food stands on the grass
  dorms.forEach(([b, ds], i) => { if (i % 2) return; const set = b.id === 152170427; /* Stanford: beside the walk east of it, not before the door of the link */ for (const d of set ? [[182.2, 164.1, 0.999, 0.04]] : ds) for (const [f, s] of set ? [[0, 0]] : [[10, -5], [10, 5], [13, 0], [15, 6], [15, -6]]) { const x = d[0] + d[2] * f - d[3] * s, y = d[1] + d[3] * f + d[2] * s; if (!site.clear(x, y, 1.7, { way: 1.4 })) continue; const nx = d[2], ny = d[3], a = face(nx, ny), P = (u, v) => [x + nx * v - ny * u, y + ny * v + nx * u]; add('table', ...P(0, 0), a); for (const [u, v, t] of [[-0.55, -0.75, 0.2], [0.35, -0.85, -0.15], [1.5, -0.2, 0.9]]) add('chair', ...P(u, v), a + t); add('aBoard', ...P(-1.75, 0.7), a + 0.25, { menu: i % 4 ? 0 : 1 }); site.take(x, y, 1.8); return; } });
  // Folding chairs set out for the band's concert on the steps of Bond Hall
  { const b = data.buildings.find((v) => v.n === 'Bond Hall'), d = b && (doorsOf.get(b.id) || []).sort((p, v) => v[4] - p[4])[0]; if (d) for (let r = 0; r < 4; r++) for (let k = -7; k <= 7; k++) { if (!k) continue; const f = 15 + r * 1.05, x = d[0] + d[2] * f - d[3] * k * 0.62 * 1.02, y = d[1] + d[3] * f + d[2] * k * 0.62; if (rng() < 0.94 && site.clear(x, y, 0.28, { way: 0.25 })) add('chair', x + (rng() - 0.5) * 0.06, y + (rng() - 0.5) * 0.06, face(-d[2], -d[3]) + (rng() - 0.5) * 0.12); } }
  // Banners on the lamps of the main walks and around the stadium
  lamps.forEach(([x, y, tx, ty, s], i) => { const near = Math.hypot(x - sc[0], y - sc[1]) < 330 || (Math.abs(x - 25) < 60 && y < -90 && y > -860); if (near && i % 2 === 0) add('banner', x, y, Math.atan2(-tx * s, ty * s), { kind: (i >> 1) % 4, tint: ['#12203f', '#a87c22', '#1b4531', '#d9d2bf'][(i >> 1) % 4], dark: (i >> 1) % 2 === 0 }); });
  // Covers and gutter grates (none in the aisles of a car park, which have no gutter)
  const lots = data.areas.filter((a) => a.t === 'parking'), bars = data.props.filter((p) => p.k === 'crossing'), painted = (x, y) => bars.some((c) => Math.hypot(c.x - x, c.y - y) < Math.hypot(c.w || 7, c.b || 3) / 2 + 0.5); // no lid under the bars of a crossing: it is laid further on
  for (const r of data.roads) if (!r.f && r.w >= 5) { for (const [x0, y0, tx, ty] of along(r.p, 62, 20 + rng() * 25)) { const o = (rng() < 0.5 ? 1 : -1) * r.w * 0.22, go = [0, 6, -6, 11, -11].find((g) => !painted(x0 + tx * g - ty * o, y0 + ty * g + tx * o)), x = x0 + tx * (go || 0) - ty * o, y = y0 + ty * (go || 0) + tx * o; if (go !== undefined && site.onCampus(x, y)) add('manhole', x, y, rng() * 6, { z: lift.road }); } if (r.w >= 6) for (const [x0, y0, tx, ty] of along(r.p, 48, 14)) for (const s of [1, -1]) { const o = r.w / 2 - 0.42, x = x0 - ty * o * s, y = y0 + tx * o * s; let k = 0; for (const [a, b, w] of site.near('way', x, y, 1)) if (Site.d(x, y, a, b) < w) k++; if (k === 1 && site.onCampus(x, y) && !lots.some((a) => inPoly([x, y], a.o, a.hl || []))) add('grate', x, y, Math.atan2(ty, tx), { z: lift.road }); } }
  // Electrical cabinets behind the larger buildings, away from the doors
  data.buildings.forEach((b, i) => { if (!b.n || b.part || b.noGear || Math.abs(area(b.o)) < 1300 || i % 2 || !site.onCampus(b.o[0][0], b.o[0][1])) return; const n = b.o.length, sg = area(b.o) > 0 ? 1 : -1, ds = doorsOf.get(b.id) || []; let best = null, bd = 14; for (let k = 0; k < n; k++) { const p = b.o[k], v = b.o[(k + 1) % n], L = Math.hypot(v[0] - p[0], v[1] - p[1]); if (L < 7) continue; const nx = sg * (v[1] - p[1]) / L, ny = -sg * (v[0] - p[0]) / L, x = (p[0] + v[0]) / 2 + nx * 3.4, y = (p[1] + v[1]) / 2 + ny * 3.4, dd = Math.min(60, ...ds.map((e) => Math.hypot(e[0] - x, e[1] - y))) - Math.min(20, site.way(x, y, 20, true)) * -0.5; if (b.n === 'Eck Visitors Center' && nx > 0.8) continue; /* not in the bed beside its great arch */ if (dd > bd && site.clear(x, y, 1.3, { way: 1.4 })) { bd = dd; best = [x, y, nx, ny]; } } if (best) { add('transformer', best[0], best[1], face(best[2], best[3])); site.take(best[0], best[1], 1.4); } });
  const moved = solid ? makeRoom(out, site, solid, racks) : null;
  // Handrails beside mapped outdoor steps (own: drawn with a hall, signature/east.js)
  const rails = []; for (const r of data.roads) if (r.t === 'steps' && !r.own && !r.gq && !inGQ(...r.p[0])) for (const s of [1, -1]) { const run = [], o = r.w / 2 + 0.08; for (let i = 0; i < r.p.length; i++) { const p = r.p[i], v = r.p[i + 1] || p, u = r.p[i + 1] ? p : r.p[i - 1], L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; run.push([p[0] - (v[1] - u[1]) / L * o * s, p[1] + (v[0] - u[0]) / L * o * s]); } rails.push(run); }
  return { items: out.filter((i) => !i.gone), moved, rails, stadium: sc, count: out.reduce((m, i) => (m[i.t] = (m[i.t] || 0) + 1, m), {}) };
}
