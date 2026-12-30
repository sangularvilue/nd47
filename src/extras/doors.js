// Entrances of the halls: carved limestone portals, oak and glazed doors, stoops with rails, lanterns. One kit of parts per family, instanced
// at the survey's door points (data.doors: x, y, outward normal, rank, building). See doors/kits.js for the parts and doors/windows.js for the window units.
import { mainGround } from '../signature/mainwalk.js';
import { northGround, northDoors } from '../signature/north.js';
import { lewisGround } from '../signature/northquad.js';
import * as THREE from 'three';
import { installMaterial } from '../materials.js';
import { facadeOf } from '../buildings.js';
import { baseOf } from '../terrain.js';
import { Geo } from './doors/geo.js';
import { KITS, stoop } from './doors/kits.js';
import { ownDoor } from './crossroads/table.js';
import { groundRing } from '../libext.js';
import { linkDoor } from './doors/masses.js';
import { lyonsGround } from '../signature/south.js';
import { morrisseyGround } from '../signature/morrissey.js';
import { closeGround } from '../signature/eastclose.js';
import { lawGround } from '../signature/law.js';
import { walshGround } from '../signature/walsh.js';
import { eastGround } from '../signature/east.js';
import { leafGround } from '../signature/drawndoors.js';
import { stoopGround } from '../signature/stoops.js';
import { quadGround } from '../signature/southquad.js';
import { OPENINGS } from '../signature/openings.js';
import { baumerOpening } from '../signature/newdorms.js';
import { Opening, CLEAR as OPENS_BY } from './doors/opening.js';
import { find as listed, opens, ownOpenings } from './doors/doorlist.js';
import { insides } from './doors/inside.js';
import { loadDoorTextures, carvedStone, stainedOak, metalwork, doorGlass } from './doors/materials.js';
const warm = (m) => { m.color.setRGB(1.24, 1.19, 1.09); return m; }; // the stone of the portals came out darker and bluer than the dressed stone round the windows of the same walls

const HERO = /Hesburgh Library|Basilica|Notre Dame Stadium|Main Building|Washington Hall/, SASH = 8, MODERN = 7;
// The doors this module builds; everything else keeps its own entrance. world.js asks the same question before drawing the plain ones.
export function ownsDoor(d, b) { return !!b && !plain.has(d) && !!b.m && b.k !== 1 && !b.gq && !HERO.test(b.n); }
export function kitFor(d, b) { if (d.kit) return d.kit; const k = facadeOf(b), main = d[4]; if (b.k !== 0 || k === MODERN) return main ? 'modernGrand' : 'modern'; if (k === SASH) return 'sash'; return main ? 'gothicGrand' : 'gothic'; }

const H = 0.15, TREAD = 0.34;
const NARROW = { gothicGrand: ['gothic', 'sash'], modernGrand: ['modern'], gothic: ['sash'] }, CLEAR = 0.3, plain = new WeakSet(); // plain: survey doors left to world.js, no portal fits there
// First kit, and least shift along its wall (up to 4 m), that fits under the eaves and stands CLEAR of every other wall: inner corners, neighbours, hero models.
function fit(data, b, w, lift, kits) {
  const { x0, y0, ux, uy, L } = w, near = [], z = baseOf(b) + lift;
  for (const q of data.buildings) {
    if (Math.abs(q.c[0] - x0) > 250 || Math.abs(q.c[1] - y0) > 250) continue;
    const pad = q === b ? 0 : q.n === 'Basilica of the Sacred Heart' ? 2.5 : q.gq ? 0.5 : 0, ws = q.w?.length ? q.w : q.o.map((p, i) => [...p, ...q.o[(i + 1) % q.o.length], 0]); // hero models have buttresses outside the surveyed outline
    for (const v of ws) { if (baseOf(q) + (v[4] || 0) > z + 4.5) continue; const f = (x, y) => [(x - x0) * ux + (y - y0) * uy, (x - x0) * uy - (y - y0) * ux], a = f(v[0], v[1]), c = f(v[2], v[3]); if (Math.max(a[1], c[1]) + pad > 0.06 && Math.min(a[1], c[1]) - pad < 2 && Math.max(a[0], c[0]) > w.s - 10 && Math.min(a[0], c[0]) < w.s + 10) near.push([a, c, pad]); }
  }
  const hits = (s, hw, right) => near.some(([a, c, pad]) => { let t0 = 0, t1 = 1; for (const [k, lo, hi] of [[0, s - hw - CLEAR - pad, s + right + CLEAR + pad], [1, 0.06 - pad, 1.6 + pad]]) { const e = c[k] - a[k]; if (Math.abs(e) < 1e-6) { if (a[k] <= lo || a[k] >= hi) return false; } else { const u = (lo - a[k]) / e, v = (hi - a[k]) / e; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } } return t0 < t1; });
  for (const kit of kits) {
    const { hw, right = hw, top } = KITS[kit]; if (w.z1 < lift + top || (kit.endsWith('Grand') && L < hw * 2)) continue;
    if (L < hw + right) { const s = L < hw * 2 ? L / 2 : hw; if (!hits(s, hw, right)) return { kit, s }; continue; }
    const s0 = Math.min(L - right, Math.max(hw, w.s));
    for (let k = 0; k <= 40; k++) for (const g of [1, -1]) { const s = s0 + g * k * 0.1; if (s >= hw && s <= L - right && !hits(s, hw, right)) return { kit, s }; }
  }
  return null;
}
// Surveyed entrances (OpenStreetMap) of buildings whose walls are not in the survey's list: [x, y, nx, ny, main, building, kit, wall from, wall to]. The kind of door is assumed.
function handDoors(data) {
  const l = []; if (data.libDoor) { const g = groundRing(data.libDoor), n = data.libDoor.dir; for (const [x, y] of [[469.8, -79.1], [470.1, -85.5], [467.8, -34]]) l.push([x, y, ...n, 0, 16109833, 'modern', g[5], g[6]]); for (const [x, y] of [[416.2, -20.74], [421.6, -20.46]]) l.push([x, y, -n[1], n[0], 0, 16109833, 'modern', g[6], g[7]]); for (const [x, y] of [[372.78, -54.56], [374.26, -86.27]]) l.push([x, y, -n[0], -n[1], 0, 16109833, 'modern', g[7], g[0]]); } // the ground floor stands back under the upper one
  l.push([598.6, -550.9, -0.987, 0.163, 1, 4294967313, 'modernGrand', [599.84, -543.32], [596.92, -560.98]], [720.1, -551.3, 0.979, 0.203, 1, 4294967314, 'modernGrand', [721.87, -559.76], [718.28, -542.43]]); // Joyce, both sides: the walks end there at the low lobbies the aerial shows; the glass doors are a guess
  l.push(linkDoor(), ...northDoors()); return l;
}
export function placeDoors(data, TER, lite = false) {
  const byId = new Map(data.buildings.map((b) => [b.id, b])), walks = [], out = [], cell = new Map(), key = (x, y) => (x >> 4) + ',' + (y >> 4);
  for (const r of data.roads) if (r.f && !r.br && r.t !== 'steps') for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L)); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, q = key(x, y); if (!cell.has(q)) cell.set(q, []); cell.get(q).push([x, y, (b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1), (r.w || 2) / 2]); } }
  const near = (x, y) => { const l = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) l.push(...(cell.get(((x >> 4) + i) + ',' + ((y >> 4) + j)) || [])); return l; };
  for (const d of [...(data.doors || []), ...handDoors(data)]) {
    const b = byId.get(d[5]), hand = d[7]; if (!b || (!hand && (!ownsDoor(d, b) || ownDoor(d, b) || d.own))) continue; let [x, y, nx, ny] = d; const name = hand ? d[6] : kitFor(d, b), t = [-ny, nx];
    // onto the nearest ground-floor wall that faces the same way, clear of its corners when it is long enough
    let best = null; for (const [x0, y0, x1, y1, z0, z1] of hand ? [[...d[7], ...d[8], -1, 7]] : b.w || []) { if (z0 > 0 || z1 < 3) continue; const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.5) continue; const ux = (x1 - x0) / L, uy = (y1 - y0) / L; if (uy * nx - ux * ny < 0.96) continue; const s = (x - x0) * ux + (y - y0) * uy, o = (x - x0) * uy - (y - y0) * ux; if (Math.abs(o) > (hand ? 3.5 : 1.2) || s < -1 || s > L + 1) continue; if (!best || Math.abs(o) < Math.abs(best.o)) best = { o, s, L, ux, uy, x0, y0, z1 }; }
    if (!best) { plain.add(d); continue; }
    const { ux, uy, L } = best, lift = Math.max(0.05, TER.h(x + nx * 1.2, y + ny * 1.2) + 0.05 - baseOf(b)), spot = hand ? { kit: name, s: best.s } : fit(data, b, best, lift, [name, ...(NARROW[name] || [])]);
    if (!spot) { plain.add(d); continue; } const { kit, s } = spot, wide = d.broad && kit === d.kit ? d.broad : 1 /* a doorway drawn out sideways */, hw = KITS[kit].hw * wide; x = best.x0 + ux * s; y = best.y0 + uy * s; nx = uy; ny = -ux; t[0] = ux; t[1] = uy;
    if (d[5] !== 152170433 && out.some((o) => Math.hypot(o.x - x, o.y - y) < o.hw + hw + 0.2)) continue; // two survey points for one doorway; Keenan's two double doors do stand side by side
    const g = (o, s = 0) => TER.h(x + nx * o + t[0] * s, y + ny * o + t[1] * s), depth = KITS[kit].depth, sw = Math.min(hw - 0.1, kit === 'gothicGrand' ? 1.62 : hw - 0.1);
    let hi = -1e9; for (const o of [depth, 1.2, 1.7]) for (const s of [-sw, 0, sw]) hi = Math.max(hi, g(o, s)); let floor = Math.max(baseOf(b) + 0.05, hi + 0.05), land = Math.max(1.45, depth + 0.95);
    // a walk that passes along the wall instead of ending at the door: keep the threshold level with it and put no steps in the way
    let pass = false; for (const [px, py, ux, uy, hwid] of near(x, y)) { const s = (px - x) * t[0] + (py - y) * t[1], o = (px - x) * nx + (py - y) * ny; if (Math.abs(ux * nx + uy * ny) < 0.5 && Math.abs(s) < sw + 0.5 && o > 0 && o - hwid < land + 0.4) pass = true; }
    let n = 0; const own = lite ? null : listed(d[5], x, y)?.[3]; if (own?.level != null) floor = own.level; else if (pass) floor = Math.min(floor, hi + 0.03); if (!pass) for (n = 1; n < 8; n++) if (floor - 0.02 - n * H <= g(land + (n - 1) * TREAD + 0.1) + 0.03) break; const foot = n ? land + (n - 1) * TREAD : land;
    let low = 0.3; for (const s of [-sw, sw]) for (const o of [0.4, land, foot]) low = Math.max(low, floor - 0.02 - n * H - g(o, s) + 0.25);
    out.push({ kit, x, y, nx, ny, t, hw, sw, half: KITS[kit].half * wide, right: (KITS[kit].right || KITS[kit].hw) * wide, top: KITS[kit].top, up: floor - baseOf(b), floor, land, n, side: own?.side, deep: own?.deep, low: Math.min(low, 2.5), rails: n >= 3, pass, id: b.id, m: new THREE.Matrix4().set(t[0] * wide, 0, nx, x, 0, 1, 0, floor, -t[1] * wide, 0, -ny, -y, 0, 0, 0, 1) });
  }
  for (const s of out) for (const o of out) if (o !== s && o.id === s.id && o.nx * s.nx + o.ny * s.ny > 0.99) { const d = (o.x - s.x) * s.t[0] + (o.y - s.y) * s.t[1], e = Math.abs(d) - o.hw; if (e < s.half && e > 0) s.mate = Math.sign(d) * e; } // a portal so close that its side stands across the opening
  // the doors that open, before any wall is built (signature/openings.js); on phones all stay shut
  OPENINGS.length = 0; if (!lite) { for (const s of out) if (opens(s.id, s.x, s.y)) { const [w, h] = OPENS_BY[s.kit]; s.opens = w * s.half / KITS[s.kit].half; OPENINGS.push({ id: s.id, x: s.x, y: s.y, nx: s.nx, ny: s.ny, t: s.t, half: s.opens, high: h, up: s.up, base: s.floor - s.up, side: s.side, deep: s.deep }); } const b = byId.get(726163744); if (b?.m) OPENINGS.push(baumerOpening(b)); OPENINGS.push(...ownOpenings(data, baseOf)); }
  return out;
}

// what a walker meets at the doors, also asked by tools/test_doors.mjs: walls and rails of a portal, its flight of steps, and the raised floors of the porches
export function portalSegs(s) {
  const P = (a, o) => [s.x + s.t[0] * a + s.nx * o, s.y + s.t[1] * a + s.ny * o], d = KITS[s.kit].depth, w = s.kit === 'gothicGrand' ? 1.87 : s.hw - 0.1, k = s.opens, segs = [[P(-w, 0), P(-w, d)], [P(-w, d), P(w, d)], [P(w, d), P(w, 0)]]; if (k) segs.push([P(-k, d), P(-k, 0)], [P(k, 0), P(k, d)]); // where it opens the engine cuts the front; the crowd keeps out
  if (s.rails) for (const e of [-1, 1]) segs.push([P(e * (s.sw - 0.09), 0.78), P(e * (s.sw - 0.09), s.land + (s.n - 1) * TREAD + 0.12)]); return segs;
}
export const portalSteps = (s) => { const D = s.land + (s.n - 1) * TREAD; return { x: s.x + s.nx * D, y: s.y + s.ny * D, dir: [-s.nx, -s.ny], width: s.sw * 2, n: s.n, rise: H, run: TREAD, landing: s.land - TREAD + 0.1, z: s.floor - 0.02 - s.n * H }; };
export const porchGrounds = (data) => [...lyonsGround(data), ...morrisseyGround(data), ...closeGround(data), ...walshGround(data), ...lawGround(data), ...northGround(), ...lewisGround(data), ...mainGround(), ...eastGround(data), ...quadGround(data), ...leafGround(data), ...stoopGround(data)].map((g) => ({ climb: true, ...g })); // climb: SURF.at finds the top of a flight too, not only its first steps
export async function build(ctx) {
  const { scene, data, TER, renderer, lite, stage, quality } = ctx; if (!stage && !data.doorKits) { console.warn('doors: world.js still draws the plain entrances (see ownsDoor)'); return null; }
  const tex = await loadDoorTextures(renderer, lite), spots = Array.isArray(data.doorKits) ? data.doorKits : placeDoors(data, TER, lite), mats = { stone: warm(carvedStone(tex, { lite })), wood: stainedOak(tex), metal: metalwork(tex) }, NEAR = lite ? 14 : quality === 'ultra' ? 42 : quality === 'high' ? 30 : 20, sets = [], group = new THREE.Group(); group.name = 'doors';
  for (const m of Object.values(mats)) m.shadowSide = THREE.DoubleSide;
  for (const [name, def] of Object.entries(KITS)) {
    const list = spots.filter((s) => s.kit === name); if (!list.length) continue; const glass = doorGlass(tex, def.room), set = { list, lods: [], glass };
    for (const lod of [0, 1]) {
      const K = def.make(lod), cap = lod ? list.length : Math.min(list.length, 8); let share = null; const ms = [];
      for (const part of ['stone', 'wood', 'metal', 'glass']) { if (!K[part].p.length) continue; const im = new THREE.InstancedMesh(K[part].build(), part === 'glass' ? glass : mats[part], cap); if (share) im.instanceMatrix = share; else share = im.instanceMatrix; im.count = 0; im.visible = false; im.frustumCulled = false; im.userData.instances = {}; im.receiveShadow = part !== 'glass'; im.castShadow = part === 'stone' || (part === 'metal' && !lod && !lite); ms.push(im); group.add(im); }
      set.lods.push({ ms, share, cap, tris: Object.values(K).reduce((s, g) => s + g.tris, 0) });
    }
    sets.push(set);
  }
  // stoops are cut to each site, so they are plain geometry; rails only where there are steps
  const S = new Geo(), M = new Geo(); for (const s of spots) { const k = stoop({ hw: s.sw, land: s.land, n: s.n, h: H, tread: TREAD, low: s.low, rails: s.rails }); S.merge(k.stone, s.m); M.merge(k.metal, s.m); }
  for (const [g, m] of [[S, mats.stone], [M, mats.metal]]) if (g.p.length) { const q = new THREE.Mesh(g.build(), m); q.castShadow = q.receiveShadow = true; group.add(q); }
  scene.add(group); if (stage) group.traverse((o) => o.material && installMaterial(o.material, null));
  for (const s of spots) ctx.colliders.push({ segs: portalSegs(s) }); // what stands out from the wall stops people; the steps themselves do not
  // ---- doors that open: near by, and only there, they take the place of their instances
  const doorsOpen = []; if (ctx.engine && !lite) {
    const oak = stainedOak(tex), inner = doorGlass(tex, KITS.modern.room, 0.42, 0.1), all = [inner]; oak.color.multiplyScalar(1.8); oak.emissive.setRGB(0.03, 0.017, 0.009); oak.shadowSide = THREE.DoubleSide; // the oak as the lamp of a vestibule shows it
    const live = []; for (const set of sets) for (const s of set.list) if (s.opens) { s.name = data.buildings.find((b) => b.id === s.id)?.n; live.push(s); } for (const q of OPENINGS) if (q.own) live.push(q); insides(live); // the second door mirrors next to nothing: it stands in the house
    for (const set of sets) for (const s of set.list) if (s.opens) doorsOpen.push(s.live = new Opening({ s, wide: s.opens / OPENS_BY[s.kit][0], make: KITS[s.kit].make, mats, glass: set.glass, inner, oak, engine: ctx.engine, group }));
    const hang = (q, lm) => {
      const base = baseOf(data.buildings.find((b) => b.id === q.id)), floor = base + q.up, s = { ...q, floor, foot: q.foot ?? 0.035 /* its floor lies over the end of the walk that runs up to the leaves */, m: new THREE.Matrix4().set(q.t[0], 0, q.nx, q.x, 0, 1, 0, floor, -q.t[1], 0, -q.ny, -q.y, 0, 0, 0, 1) }, o = new Opening({ s, mats, inner, oak, engine: ctx.engine, group, own: q }); doorsOpen.push(o); o.leaves(q.parts, lm, q.late ? 0 : base); q.parts = null; };
    const lm = ctx.world?.leafMats; if (lm) for (const q of OPENINGS) if (q.own && q.parts && !q.late) hang(q, lm); ctx.hangLate = hang; // late: drawn by another extra, which brings its leaves when it is built (crossroads.js)
    const q = new THREE.InstancedMesh(new THREE.BufferGeometry(), [oak, ...all, ...Object.values(mats)], 1); q.count = 0; q.visible = false; group.add(q); if (stage) for (const m of q.material) installMaterial(m, null); // so that whoever fits out the materials of the scene finds these too
  }
  const last = new THREE.Vector3(1e9, 0, 0), order = [];
  if (ctx.engine && !stage) for (const g of porchGrounds(data)) ctx.engine.addGround(g);
  if (ctx.engine) for (const s of spots) if (s.n) ctx.engine.addSteps(portalSteps(s));
  function update(dt, cam) {
    let swap = false; for (const o of doorsOpen) if (o.near(cam)) swap = true;
    if (!swap && last.distanceToSquared(cam) < 4) return; last.copy(cam);
    for (const set of sets) {
      order.length = 0; for (const s of set.list) { if (s.live?.shown) continue; s.d2 = (s.x - cam.x) ** 2 + (s.y + cam.z) ** 2 + (s.floor - cam.y) ** 2; if (s.d2 < NEAR * NEAR) order.push(s); } order.sort((a, b) => a.d2 - b.d2); order.length = Math.min(order.length, set.lods[0].cap);
      let n0 = 0, n1 = 0; for (const s of set.list) if (!s.live?.shown) order.includes(s) ? s.m.toArray(set.lods[0].share.array, n0++ * 16) : s.m.toArray(set.lods[1].share.array, n1++ * 16);
      set.lods.forEach((l, i) => { const n = i ? n1 : n0; l.share.needsUpdate = true; for (const q of l.ms) { q.count = n; q.visible = n > 0; } });
    }
  }
  if (stage) (await import('./doors/stage.js')).dress(ctx, spots, tex, mats);
  const count = (k) => spots.filter((s) => s.kit === k).length;
  return { update, spots, opening: doorsOpen, stats: { doors: spots.length, opening: doorsOpen.length, kits: Object.fromEntries(Object.keys(KITS).map((k) => [k, count(k)])), passing: spots.filter((s) => s.pass).length, railed: spots.filter((s) => s.rails).length, steps: S.tris, railTris: M.tris, tris: sets.map((s) => [s.list[0].kit, ...s.lods.map((l) => l.tris)]) } };
}
