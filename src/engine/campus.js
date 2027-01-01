// What the engine knows about this campus: library doors, entrance steps, benches, Grotto candles, the elevator, and who visits what.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { findPath, segDist } from './solid.js';
import { ownsDoor } from '../extras/doors.js';
import { facadeOf } from '../buildings.js';

const rot = (p, th) => [p[0] * Math.cos(th) - p[1] * Math.sin(th), p[0] * Math.sin(th) + p[1] * Math.cos(th)];

// Clean gaps in the surveyed floor plan where a door leaf belongs: between two pieces of one wall, open floor on both sides.
export function planDoors(walls, solids, th) {
  const F = (r) => { const [u, v] = rot(r, -th); return [u - r[2] / 2, u + r[2] / 2, v - r[3] / 2, v + r[3] / 2]; }, W = walls.map(F), S = W.concat(solids.map(F)), out = [];
  for (const ax of [0, 1]) {
    const sw = (r) => (ax ? [r[2], r[3], r[0], r[1]] : r), A = W.map(sw).filter((r) => r[3] - r[2] < 0.5 && r[1] - r[0] > 0.3), B = S.map(sw);
    for (const a of A) {
      let b = null; for (const q of A) { const d = q[0] - a[1]; if (d < 0.2 || d > 2.3 || Math.abs(a[2] + a[3] - q[2] - q[3]) > 0.4) continue; if (!b || d < b[0] - a[1]) b = q; }
      if (!b) continue; const w = b[0] - a[1], v = (a[2] + a[3]) / 2, m = (a[1] + b[0]) / 2; if (w < 0.8 || w > 2.1) continue;
      if (B.some((r) => r[0] < b[0] - 0.02 && r[1] > a[1] + 0.02 && r[2] < v + 1 && r[3] > v - 1) || out.some((o) => Math.hypot(o.uv[0] - (ax ? v : m), o.uv[1] - (ax ? m : v)) < 1.2)) continue;
      const uv = ax ? [v, m] : [m, v], c = rot(uv, th); out.push({ uv, x: c[0], y: c[1], out: rot(ax ? [1, 0] : [0, -1], th), width: w, deep: Math.min(0.3, a[3] - a[2]) });
    }
  }
  return out;
}

// the steps before a plain survey door d of building b; height(x, y): the ground. null for doors that bring their own
export function plainSteps(d, b, height) {
  const [x, y, nx, ny, main] = d; if (!b?.m || b.k === 1 || b.gq || d.own || ownsDoor(d, b)) return null; const base = b.base ?? (b.g != null ? b.g - 223 : null); if (base == null) return null;
  const g = (d) => height(x + nx * d, y + ny * d), y0 = Math.max(base, g(1) - 0.1), n = Math.min(8, Math.max(1, Math.round(Math.max(0, y0 + 0.16 - g(1.6)) / 0.16))), w = (b.k !== 0 || facadeOf(b) === 7 ? 1.5 : main === 2 ? 1.35 : 1.05) * 2 + 1.4, D = 1.5 + (n - 1) * 0.34;
  return { x: x + nx * D, y: y + ny * D, dir: [-nx, -ny], width: w, n, rise: 0.16, run: 0.34, landing: 1.5 - 0.34 + 0.1, z: y0 + 0.14 - n * 0.16 };
}

export function wireCampus({ engine, data, scene, lib, L, people, world, lite, onElevator }) {
  const visits = [];
  // ---- entrance steps of the ordinary buildings, as built in buildings.js: a 1.5 m landing, then 16 cm risers on 34 cm treads
  const byId = new Map(data.buildings.map((b) => [b.id, b]));
  for (const d of data.doors || []) { const s = plainSteps(d, byId.get(d[5]), (x, y) => engine.ground.base(x, y, null)); if (s) engine.addSteps(s); }
  // ---- benches: solid, and somewhere to sit
  for (const p of data.props) if (p.k === 'bench') {
    const h = p.a + Math.PI / 2, f = [Math.sin(h), -Math.cos(h)], s = [f[1], -f[0]], at = (u, v) => [p.x + s[0] * u + f[0] * v, p.y + s[1] * u + f[1] * v];
    world.colliders.push({ o: [at(-0.9, -0.3), at(0.9, -0.3), at(0.9, 0.2), at(-0.9, 0.2)], hl: [], n: 'bench' }); const [x, y] = at(0, -0.02), q = at(0, 0.6);
    engine.addUse({ x: q[0], y: q[1], r: 1.1, label: 'Sit', when: (P) => (P.x - p.x) * f[0] + (P.y - p.y) * f[1] > 0.1, act: (P) => engine.sit(x, y, h, P) });
  }
  // ---- Grotto: light a candle
  const cn = L.grotto?.candles; if (cn) engine.addProbe((P) => { if (P.level != null || Math.hypot(P.x - L.grotto.x, P.y - L.grotto.y) > 14) return null; const c = cn.unlit(P.x, P.y, 1.3); return c < 0 ? null : { label: 'Light a candle', act: () => cn.light(c) }; });
  for (const q of L.grotto?.grounds || []) engine.addGround({ climb: true, ...q }); // the altar steps
  if (!lib) return { update() {} };

  // ---- library: the sliding doors under the mural
  const d = lib.door, W = Math.hypot(d.p1[0] - d.p0[0], d.p1[1] - d.p0[1]);
  const entrance = engine.registerDoor({ name: 'Hesburgh Library', type: 'sliding', x: d.mid[0], y: d.mid[1], out: d.out, width: W, height: d.height, sense: 3.4, inside: 1, meshes: lib.doorLeaves, travel: W / 2 - 0.1, wallGap: false });
  engine.addProbe((P) => (P.level != null && lib.nearCore(P.x, P.y, P.level) ? { label: 'Elevator', act: onElevator } : null));
  // ---- library: oak doors in the gaps of the floor plans, made and dropped with each floor
  const rnd = engine.rnd, oak = grain(), wood = new THREE.MeshStandardMaterial({ map: oak, roughness: 0.5, envMapIntensity: 0.3, emissive: 0xffffff, emissiveMap: oak, emissiveIntensity: 0.16 }), frame = new THREE.MeshStandardMaterial({ color: 0x4a4641, roughness: 0.5, metalness: 0.2, emissive: 0x4a4641, emissiveIntensity: 0.15 }), steel = new THREE.MeshStandardMaterial({ color: 0xb9b9b6, roughness: 0.28, metalness: 0.9, emissive: 0x333333 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfd0d2, roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false });
  const live = new Map();
  lib.onFloor = (lv, f, wallMat, walls, cores, grp, y0, room, segs) => {
    const barred = (p) => segs.some(([a, b]) => [-0.9, -0.5, 0.5, 0.9].some((k) => segDist(p.x + p.out[0] * k, p.y + p.out[1] * k, a[0], a[1], b[0], b[1]) < 0.31)); // furniture right behind it
    const list = [];
    for (const p of planDoors(walls, cores, f.th)) {
      if (barred(p)) continue;
      const two = p.width > 1.35, H = 2.13, clear = p.width - 0.08, hinge = rnd() < 0.5 ? 'left' : 'right', len = (two ? clear / 2 : clear) - 0.006, a = Math.atan2(p.out[0], -p.out[1]), root = new THREE.Group(); root.position.set(p.x, y0, -p.y); root.rotation.y = a; grp.add(root); // local +x = to the right seen from outside, +z = out
      const box = (w, h, t, x, y, z = 0) => new THREE.BoxGeometry(w, h, t).translate(x, y, z), D = p.deep + 0.05, add = (g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; root.add(q); return q; };
      add(mergeGeometries([box(0.05, H + 0.05, D, -p.width / 2 + 0.015, (H + 0.05) / 2), box(0.05, H + 0.05, D, p.width / 2 - 0.015, (H + 0.05) / 2), box(p.width, 0.05, D, 0, H + 0.03)]), frame); if (room > H + 0.1) add(box(p.width, room - H - 0.05, p.deep, 0, (room + H + 0.05) / 2), wallMat);
      const meshes = (two ? [1, -1] : [hinge === 'right' ? -1 : 1]).map((s) => {
        const o = new THREE.Group(); o.position.set(-s * clear / 2, 0, 0); root.add(o); const X = s * len / 2, put = (g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = m !== glass; q.receiveShadow = true; o.add(q); }, vx = s * (len - 0.2), vw = 0.13, vy = 1.45, vh = 0.7;
        const sh = new THREE.Shape(), hole = new THREE.Path(), rect = (q, x0, y0, x1, y1) => { q.moveTo(x0, y0); q.lineTo(x1, y0); q.lineTo(x1, y1); q.lineTo(x0, y1); q.closePath(); }; rect(sh, Math.min(0.003 * s, s * len), 0.008, Math.max(0.003 * s, s * len), H - 0.004); rect(hole, vx - vw / 2, vy - vh / 2, vx + vw / 2, vy + vh / 2); sh.holes.push(hole);
        const slab = new THREE.ExtrudeGeometry(sh, { depth: 0.044, bevelEnabled: false }).translate(0, 0, -0.022); { const q = slab.attributes.position, uv = slab.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, (q.getX(i) + q.getZ(i)) / 0.9 + p.x, q.getY(i) / 2.2); }
        put(slab, wood); put(box(vw, vh, 0.008, vx, vy), glass);
        put(mergeGeometries([-1, 1].flatMap((e) => [box(0.05, 0.2, 0.008, s * (len - 0.07), 1.0, e * 0.026).toNonIndexed(), new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8).rotateX(Math.PI / 2).translate(s * (len - 0.07), 1.02, e * 0.05).toNonIndexed(), new RoundedBoxGeometry(0.12, 0.018, 0.014, 2, 0.006).translate(s * (len - 0.12), 1.02, e * 0.072)]).concat(box(len - 0.05, 0.22, 0.048, X, 0.13).toNonIndexed())), steel); return o;
      });
      list.push(engine.registerDoor({ name: 'Library ' + lv, x: p.x, y: p.y, out: p.out, width: clear, height: H, leaves: two ? 2 : 1, hinge, level: lv, meshes, prompt: true, wallGap: false }));
    }
    live.set(lv, list);
  };
  lib.onFree = (lv) => { for (const q of live.get(lv) || []) engine.removeDoor(q); live.delete(lv); };

  // ---- visitors: people of the footpath crowd are borrowed, walk in, look round, come out and go back to the paths
  const F = () => (people?.edges ? lib : null); let tree = null, rooms = null, t = 0; const max = lite ? 5 : 12, near = 170, out = (o, v) => [d.mid[0] + d.dir[0] * o + d.out[0] * v, d.mid[1] + d.dir[1] * o + d.out[1] * v];
  function footways() { // shortest walks from the foot of the library aisle over the mapped footpaths
    const from = out(1.5, 31), nodes = new Set(); for (const e of people.edges) { nodes.add(e.A); nodes.add(e.B); } const solid = engine.solid(null); let hub = null, hd = 60; for (const n of nodes) { const l = Math.hypot(n.x - from[0], n.y - from[1]); if (l < hd && solid.clear(n.x, n.y, ...from)) { hd = l; hub = n; } } if (!hub) return null;
    const dist = new Map([[hub, 0]]), up = new Map(), open = [hub]; while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[k])) k = i; const n = open.splice(k, 1)[0]; for (const e of n.e) { const m = e.A === n ? e.B : e.A, c = dist.get(n) + e.len; if (c < near && c < (dist.get(m) ?? 1e9)) { if (!dist.has(m)) open.push(m); dist.set(m, c); up.set(m, [n, e]); } } } return { hub, dist, up };
  }
  function indoors() { // places to go on the ground floor, with a way there and back
    const S = engine.solid(1), a = out(1.4, -4.5), b = out(-1.4, -4.5), l = []; if (!S) return null;
    for (const [u, v] of [[-9, -9], [8, -10], [0, -14], [-5, -20], [6, -22], [12, -16], [-13, -15], [2, -30], [-8, -32], [10, -34]]) { const p = out(u, v); if (S.depth(p[0], p[1], 0.45) > 0 || !lib.contains(p[0], p[1], 1)) continue; const go = findPath(S, a, p, 0.4), back = findPath(S, p, b, 0.4); if (go && back) l.push([go, back]); } return l.length ? l : null;
  }
  const wp = ([x, y]) => ({ x, y }), jig = (x, y) => ({ x: x + (rnd() - 0.5) * 1.1, y: y + (rnd() - 0.5) * 1.1 });
  function walkOut(P) { // from the aisle to a random node of the tree, then let go
    const far = [...tree.dist].filter(([n, c]) => c > 45 && n.e.length > 1); if (!far.length) return null; let n = far[(rnd() * far.length) | 0][0]; const end = n, path = []; let e = null; while (n !== tree.hub) { const [m, q] = tree.up.get(n); if (n === end) e = q; path.push(jig(n.x, n.y)); n = m; } path.push(jig(n.x, n.y)); return [path.reverse(), e, end, P];
  }
  function borrow() {
    const leads = new Set(); for (const P of people.people) if (P.w?.lead) leads.add(P.w.lead); let best = null, bs = 1e9;
    for (const P of people.people) { const w = P.w; if (!w || !w.e || P.eng || leads.has(P)) continue; const n = w.fwd ? w.e.B : w.e.A, c = tree.dist.get(n); if (c == null || c < 8) continue; const v = c + rnd() * 90; if (v < bs) { bs = v; best = [P, n]; } }
    if (!best) return; const [P, n0] = best, route = [], go = rooms[(rnd() * rooms.length) | 0], end = walkOut(P); if (!end) return; let n = n0; route.push(jig(n.x, n.y)); while (n !== tree.hub) { n = tree.up.get(n)[0]; route.push(jig(n.x, n.y)); }
    const lane = rnd() * 0.9, dw = 8 + rnd() * 30, p = go[0][go[0].length - 1], q = jig(p[0], p[1]), stand = engine.solid(1).depth(q.x, q.y, 0.4) > 0 || !engine.solid(1).clear(p[0], p[1], q.x, q.y) ? wp(p) : q; // not all on the same spot
    route.push(wp(out(1.35 + lane * 0.5, 30)), wp(out(1.5, 4)), { door: entrance, side: 1 }, ...go[0].slice(0, -1).map(wp), stand, { wait: dw, face: [p[0] + rnd() - 0.5, p[1] + rnd() - 0.5] }, ...go[1].map(wp), { door: entrance, side: -1 }, wp(out(-1.5, 4)), wp(out(-1.35 - lane * 0.5, 30)), ...end[0]);
    P.eng = engine.walkers.add({ x: P.x, y: P.y, h: P.h, speed: P.w.speed, route, person: P, done: (w) => { engine.walkers.remove(w); P.eng = null; P.z = undefined; P.w.e = end[1]; P.w.fwd = end[1].A === end[2]; people.aim(P.w); people.crowd?.gait?.(P, P.w.speed); } });
  }
  return {
    entrance, visits,
    meet(crowd) { people = crowd; }, // they come after the first picture
    update(dt, player) {
      if (!F() || !(t -= dt < 0 ? 0 : dt, t <= 0)) return; t = 1.2; if (Math.hypot(player.x - d.mid[0], player.y - d.mid[1]) > 140 || !lib.levels[1].built) return;
      tree ||= footways(); rooms ||= indoors(); if (tree && rooms && engine.walkers.list.length < max) borrow();
    },
    warm(n) { lib.ensure(1); tree ||= footways(); rooms ||= indoors(); if (tree && rooms) for (let i = 0; i < n; i++) borrow(); return { hub: !!tree, reach: tree?.dist.size, rooms: rooms?.length, walkers: engine.walkers.list.length }; },
  };
}
// straight-grained oak veneer
function grain() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#a57a4a'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 900; i++) { const x = r() * 256, l = 60 + r() * 400, y = r() * 512; g.strokeStyle = r() < 0.6 ? `rgba(96,62,30,${0.05 + r() * 0.14})` : `rgba(214,172,118,${0.05 + r() * 0.12})`; g.lineWidth = 0.4 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + r() * 5 - 2.5, y + l * 0.3, x + r() * 5 - 2.5, y + l * 0.6, x + r() * 4 - 2, y + l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
