// Entrances of the halls: carved limestone portals, oak and glazed doors, stoops with rails, lanterns. One kit of parts per family, instanced
// at the survey's door points (data.doors: x, y, outward normal, rank, building). See doors/kits.js for the parts and doors/windows.js for the window units.
import * as THREE from 'three';
import { installMaterial } from '../materials.js';
import { facadeOf } from '../buildings.js';
import { baseOf } from '../terrain.js';
import { Geo } from './doors/geo.js';
import { KITS, stoop } from './doors/kits.js';
import { loadDoorTextures, carvedStone, stainedOak, metalwork, doorGlass } from './doors/materials.js';

const HERO = /Hesburgh Library|Basilica|Notre Dame Stadium|Main Building|Washington Hall/, SASH = 8, MODERN = 7;
// The doors this module builds; everything else keeps its own entrance. world.js asks the same question before drawing the plain ones.
export function ownsDoor(d, b) { return !!b && !!b.m && b.k !== 1 && !b.gq && !HERO.test(b.n); }
export function kitFor(d, b) { const k = facadeOf(b), main = d[4]; if (b.k !== 0 || k === MODERN) return main ? 'modernGrand' : 'modern'; if (k === SASH) return 'sash'; return main ? 'gothicGrand' : 'gothic'; }

const H = 0.15, TREAD = 0.34;
export function placeDoors(data, TER) {
  const byId = new Map(data.buildings.map((b) => [b.id, b])), walks = [], out = [], cell = new Map(), key = (x, y) => (x >> 4) + ',' + (y >> 4);
  for (const r of data.roads) if (r.f && !r.br && r.t !== 'steps') for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L)); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, q = key(x, y); if (!cell.has(q)) cell.set(q, []); cell.get(q).push([x, y, (b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1), (r.w || 2) / 2]); } }
  const near = (x, y) => { const l = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) l.push(...(cell.get(((x >> 4) + i) + ',' + ((y >> 4) + j)) || [])); return l; };
  for (const d of data.doors || []) {
    const b = byId.get(d[5]); if (!ownsDoor(d, b)) continue; let [x, y, nx, ny] = d; const name = kitFor(d, b), t = [-ny, nx];
    // onto the nearest ground-floor wall that faces the same way, clear of its corners when it is long enough
    let best = null; for (const [x0, y0, x1, y1, z0, z1] of b.w || []) { if (z0 > 0 || z1 < 3) continue; const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.5) continue; const ux = (x1 - x0) / L, uy = (y1 - y0) / L; if (uy * nx - ux * ny < 0.96) continue; const s = (x - x0) * ux + (y - y0) * uy, o = (x - x0) * uy - (y - y0) * ux; if (Math.abs(o) > 1.2 || s < -1 || s > L + 1) continue; if (!best || Math.abs(o) < Math.abs(best.o)) best = { o, s, L, ux, uy, x0, y0, z1 }; }
    let kit = name, hw = KITS[kit].hw; if (!best) continue; { const lift = TER.h(x + nx * 1.2, y + ny * 1.2) + 0.05 - baseOf(b), low = (k) => best.z1 < Math.max(0.05, lift) + KITS[k].top; // a portal must fit its wall
      if ((best.L < hw * 2 || low(kit)) && (kit === 'gothicGrand' || kit === 'modernGrand')) { kit = kit === 'gothicGrand' ? 'gothic' : 'modern'; hw = KITS[kit].hw; } if (low(kit)) continue; const right = KITS[kit].right || hw, s = best.L < hw * 2 ? best.L / 2 : best.L < hw + right ? hw : Math.min(best.L - right, Math.max(hw, best.s)); x = best.x0 + best.ux * s; y = best.y0 + best.uy * s; nx = best.uy; ny = -best.ux; t[0] = -ny; t[1] = nx; }
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < o.hw + hw + 0.2)) continue; // two survey points for one doorway
    const g = (o, s = 0) => TER.h(x + nx * o + t[0] * s, y + ny * o + t[1] * s), depth = KITS[kit].depth, sw = Math.min(hw - 0.1, kit === 'gothicGrand' ? 1.62 : hw - 0.1);
    let hi = -1e9; for (const o of [depth, 1.2, 1.7]) for (const s of [-sw, 0, sw]) hi = Math.max(hi, g(o, s)); let floor = Math.max(baseOf(b) + 0.05, hi + 0.05), land = Math.max(1.45, depth + 0.95);
    // a walk that passes along the wall instead of ending at the door: keep the threshold level with it and put no steps in the way
    let pass = false; for (const [px, py, ux, uy, hwid] of near(x, y)) { const s = (px - x) * t[0] + (py - y) * t[1], o = (px - x) * nx + (py - y) * ny; if (Math.abs(ux * nx + uy * ny) < 0.5 && Math.abs(s) < sw + 0.5 && o > 0 && o - hwid < land + 0.4) pass = true; }
    let n = 0; if (pass) floor = Math.min(floor, hi + 0.03); else for (n = 1; n < 8; n++) if (floor - 0.02 - n * H <= g(land + (n - 1) * TREAD + 0.1) + 0.03) break; const foot = n ? land + (n - 1) * TREAD : land;
    let low = 0.3; for (const s of [-sw, sw]) for (const o of [0.4, land, foot]) low = Math.max(low, floor - 0.02 - n * H - g(o, s) + 0.25);
    out.push({ kit, x, y, nx, ny, t, hw, sw, half: KITS[kit].half, right: KITS[kit].right || hw, top: KITS[kit].top, up: floor - baseOf(b), floor, land, n, low: Math.min(low, 2.5), rails: n >= 3, pass, id: b.id, m: new THREE.Matrix4().set(t[0], 0, nx, x, 0, 1, 0, floor, -t[1], 0, -ny, -y, 0, 0, 0, 1) });
  }
  return out;
}

export async function build(ctx) {
  const { scene, data, TER, renderer, lite, stage, quality } = ctx; if (!stage && !data.doorKits) { console.warn('doors: world.js still draws the plain entrances (see ownsDoor)'); return null; }
  const tex = await loadDoorTextures(renderer, lite), spots = Array.isArray(data.doorKits) ? data.doorKits : placeDoors(data, TER), mats = { stone: carvedStone(tex, { lite }), wood: stainedOak(tex), metal: metalwork(tex) }, NEAR = lite ? 14 : quality === 'ultra' ? 42 : quality === 'high' ? 30 : 20, sets = [], group = new THREE.Group(); group.name = 'doors';
  for (const m of Object.values(mats)) m.shadowSide = THREE.DoubleSide;
  for (const [name, def] of Object.entries(KITS)) {
    const list = spots.filter((s) => s.kit === name); if (!list.length) continue; const glass = doorGlass(tex, def.room), set = { list, lods: [] };
    for (const lod of [0, 1]) {
      const K = def.make(lod), cap = lod ? list.length : Math.min(list.length, 8); let share = null; const ms = [];
      for (const part of ['stone', 'wood', 'metal', 'glass']) { if (!K[part].p.length) continue; const im = new THREE.InstancedMesh(K[part].build(), part === 'glass' ? glass : mats[part], cap); if (share) im.instanceMatrix = share; else share = im.instanceMatrix; im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = part !== 'glass'; im.castShadow = part === 'stone' || (part === 'metal' && !lod && !lite); ms.push(im); group.add(im); }
      set.lods.push({ ms, share, cap, tris: Object.values(K).reduce((s, g) => s + g.tris, 0) });
    }
    sets.push(set);
  }
  // stoops are cut to each site, so they are plain geometry; rails only where there are steps
  const S = new Geo(), M = new Geo(); for (const s of spots) { const k = stoop({ hw: s.sw, land: s.land, n: s.n, h: H, tread: TREAD, low: s.low, rails: s.rails }); S.merge(k.stone, s.m); M.merge(k.metal, s.m); }
  for (const [g, m] of [[S, mats.stone], [M, mats.metal]]) if (g.p.length) { const q = new THREE.Mesh(g.build(), m); q.castShadow = q.receiveShadow = true; group.add(q); }
  scene.add(group); if (stage) group.traverse((o) => o.material && installMaterial(o.material, null));
  for (const s of spots) { // what stands out from the wall stops people; the steps themselves do not
    const P = (a, o) => [s.x + s.t[0] * a + s.nx * o, s.y + s.t[1] * a + s.ny * o], d = KITS[s.kit].depth, w = s.kit === 'gothicGrand' ? 1.87 : s.hw - 0.1; const segs = [[P(-w, 0), P(-w, d)], [P(-w, d), P(w, d)], [P(w, d), P(w, 0)]];
    if (s.rails) for (const e of [-1, 1]) segs.push([P(e * (s.sw - 0.09), 0.78), P(e * (s.sw - 0.09), s.land + (s.n - 1) * TREAD + 0.12)]); ctx.colliders.push({ segs });
  }
  const last = new THREE.Vector3(1e9, 0, 0), order = [];
  if (ctx.engine) for (const s of spots) if (s.n) { const D = s.land + (s.n - 1) * TREAD; ctx.engine.addSteps({ x: s.x + s.nx * D, y: s.y + s.ny * D, dir: [-s.nx, -s.ny], width: s.sw * 2, n: s.n, rise: H, run: TREAD, landing: s.land - TREAD + 0.1, z: s.floor - 0.02 - s.n * H }); }
  function update(dt, cam) {
    if (last.distanceToSquared(cam) < 4) return; last.copy(cam);
    for (const set of sets) {
      order.length = 0; for (const s of set.list) { s.d2 = (s.x - cam.x) ** 2 + (s.y + cam.z) ** 2 + (s.floor - cam.y) ** 2; if (s.d2 < NEAR * NEAR) order.push(s); } order.sort((a, b) => a.d2 - b.d2); order.length = Math.min(order.length, set.lods[0].cap);
      let n0 = 0, n1 = 0; for (const s of set.list) order.includes(s) ? s.m.toArray(set.lods[0].share.array, n0++ * 16) : s.m.toArray(set.lods[1].share.array, n1++ * 16);
      set.lods.forEach((l, i) => { const n = i ? n1 : n0; l.share.needsUpdate = true; for (const q of l.ms) { q.count = n; q.visible = n > 0; } });
    }
  }
  if (stage) (await import('./doors/stage.js')).dress(ctx, spots, tex, mats);
  const count = (k) => spots.filter((s) => s.kit === k).length;
  return { update, spots, stats: { doors: spots.length, kits: Object.fromEntries(Object.keys(KITS).map((k) => [k, count(k)])), passing: spots.filter((s) => s.pass).length, railed: spots.filter((s) => s.rails).length, steps: S.tris, railTris: M.tris, tris: sets.map((s) => [s.list[0].kit, ...s.lods.map((l) => l.tris)]) } };
}
