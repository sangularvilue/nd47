// Corby Hall (rebuilt 2018 to 2020) and the low wing that joins it to the Basilica. Dimensions and their sources: corby/plan.js; shapes: corby/hall.js.
// Three levels of detail. The far one is built with the campus; the others when somebody comes near, a few milliseconds a frame.
import * as THREE from 'three';
import { ID, LINK, ZERO, RING, WING_RING, PORCH, TERRACE, DOORS, toSite, dirSite, toHall, prepareCorby, grade, terraceAt } from './corby/plan.js';
import { LIFT, pack, UNITS, windowUnit, doorUnit, balusterUnit, rockerUnit, armchairUnit } from './corby/kit.js';
import { buildHall } from './corby/hall.js';
import { dressSite } from './corby/site.js';
import { loadDoorTextures, carvedStone, stainedOak, metalwork, doorGlass } from './doors/materials.js';
import { glassMaterial } from '../windows.js';
import { wallSkin, loadWalls } from './walls.js';
import { roofMetals } from './roofs.js';
import { loadStatue, granite } from './statues.js';
import { installMaterial } from '../materials.js';

// read by eye off the photographs: even buff brick, joints a little lighter than the shadows between
const MIX = { tint: [[0.52, 0.385, 0.235, 0.5], [0.58, 0.45, 0.295, 0.25], [0.455, 0.325, 0.185, 0.2], [0.39, 0.27, 0.155, 0.05]], mortar: [0.46, 0.385, 0.28], jitter: 0.06, hue: 0.03, header: 0 };

export async function build(ctx) {
  const { scene, data, TER, renderer, lite, quality, stage, engine } = ctx; if (stage) { grade(TER.t); prepareCorby(data); await loadWalls(renderer, new URL('../../assets/', import.meta.url).href, lite, quality, ['buff', 'lime', 'brick']); }
  if (!data.buildings.some((b) => b.id === ID && b.hand)) return null;
  const [tex, roofs, mary] = await Promise.all([loadDoorTextures(renderer, lite), roofMetals(ctx), loadStatue(new URL('../../assets/statues/mary.bin', import.meta.url).href).catch(() => null)]);
  const M = { brick: wallSkin(new THREE.MeshStandardMaterial(), { kind: 'brick', mix: MIX, weather: false, key: 'corby' }), stone: carvedStone(tex, { lite }), metal: metalwork(tex), slate: roofs.slate, wood: stainedOak(tex, 0xa8743f), chair: stainedOak(tex, 0x8a5a30), pane: doorGlass(tex, [3.2, 3.6, 5, 5], 0.4),
    screen: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }), white: granite('#d8d6cf', { rough: 0.7, grain: 0.4, occ: true }) };
  for (const u of Object.values(UNITS)) M['g' + u.kind] ||= glassMaterial(u.kind);
  const root = new THREE.Group(); root.name = 'corby'; scene.add(root); for (const m of Object.values(M)) if (stage) installMaterial(m, null); else { const o = new THREE.Mesh(new THREE.BufferGeometry(), m); o.visible = false; root.add(o); } // seen by finalize(), so levels made later wear finished materials
  const FURN = new Set(['R', 'A']), geo = (g) => (g.isBufferGeometry ? g : pack(g)), T0 = performance.now(), stats = {};

  function* level(q) {
    const g = new THREE.Group(), { bin, inst } = yield* buildHall(q); let tris = 0; const put = (o, cast = true) => { o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); g.add(o); tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); return o; };
    for (const [k, p] of Object.entries(bin)) { if (!p.p.length) continue; const o = new THREE.Mesh(pack(p, { ext: k === 'slate' ? 'aRoof' : k === 'brick' || k === 'screen' ? null : 'aExt', color: k !== 'brick' && k !== 'slate' && k !== 'screen' }), M[k]); o.position.y = -LIFT; o.name = k; put(o, k !== 'screen'); p.p = p.n = p.c = p.u = p.e = null; yield; }
    for (const [t, l] of Object.entries(inst)) {
      const many = (gm, m, cast = true) => { const o = new THREE.InstancedMesh(geo(gm), m, l.length); l.forEach((x, i) => o.setMatrixAt(i, x)); o.computeBoundingSphere(); o.name = t; put(o, cast); };
      if (t === 'mary') { if (mary) { const L = mary.h.lods.length, gm = mary.geo[Math.min(L - 1, q + 1)](), o = new THREE.InstancedMesh(gm, M.white, l.length), s = 2.0 / mary.h.s, k = new THREE.Matrix4().makeScale(mary.h.s, mary.h.s, mary.h.s).setPosition(...mary.h.lo); l.forEach((x, i) => o.setMatrixAt(i, x.clone().scale(new THREE.Vector3(s, s, s)).multiply(k))); o.computeBoundingSphere(); put(o); } continue; }
      const u = UNITS[t] ? windowUnit(t, q) : t === 'D' ? doorUnit(q) : t === 'B' ? balusterUnit(q) : t === 'R' ? rockerUnit(q) : armchairUnit(q);
      for (const [k, gm] of Object.entries(u)) if (gm && (gm.isBufferGeometry || gm.p.length)) many(gm, k === 'glass' ? M['g' + UNITS[t].kind] : k === 'pane' ? M.pane : k === 'wood' ? (t === 'R' ? M.chair : M.wood) : M[k], k !== 'glass' && k !== 'pane' && !(UNITS[t] && k === 'metal') || (q === 0 && FURN.has(t))); yield;
    }
    stats['tris' + q] = Math.round(tris); g.updateMatrixWorld(true); return g;
  }
  const run = (it) => { let r; do r = it.next(); while (!r.done); return r.value; };
  const lv = [null, null, run(level(2))]; root.add(lv[2]); const site = await dressSite(ctx, root, M);

  // --- walls, porch and steps
  const seg = (P, closed) => P.slice(0, closed ? P.length : -1).map((p, i) => [toSite(...p), toSite(...P[(i + 1) % P.length])]), p = PORCH;
  ctx.replaceWalls(ID, seg(RING, true)); ctx.replaceWalls(LINK, seg(WING_RING, true));
  const zf = p.y0 + 0.2; ctx.colliders.push({ low: true, segs: [...seg([[p.x0 + 0.2, p.y1], [p.x0 + 0.2, zf], [p.mid - 1.3, zf]]), ...seg([[p.mid + 1.3, zf], [p.x1 - 0.2, zf], [p.x1 - 0.2, p.y1]])] });
  ctx.colliders.push({ low: true, segs: seg([[-29.5, 20.4], [-32.0, 20.4], [-32.0, 17.3], [-32.0, 10.6], [-29.5, 10.6]]) }, { low: true, segs: seg(TERRACE) });
  const c = [p.x0, p.x1].flatMap((x) => [p.y0 - 0.05, p.y1].map((y) => toSite(x, y))), xs = c.map((q) => q[0]), ys = c.map((q) => q[1]);
  engine?.addGround({ climb: true, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), h: (x, y) => { const [a, b] = toHall(x, y); return a > p.x0 && a < p.x1 && b > p.y0 - 0.05 && b < p.y1 ? ZERO : null; } });
  { const c = TERRACE.map((q) => toSite(...q)); engine?.addGround({ climb: true, x0: Math.min(...c.map((q) => q[0])) - 3, x1: Math.max(...c.map((q) => q[0])) + 3, y0: Math.min(...c.map((q) => q[1])) - 3, y1: Math.max(...c.map((q) => q[1])) + 1, h: (x, y) => { const h = terraceAt(...toHall(x, y)); return h == null ? null : ZERO + h; } }); }
  { const [x, y] = toSite(51.4, 14.9); engine?.addSteps({ x, y, dir: dirSite(0, 1), width: 2.1, n: 4, rise: 0.15, run: 0.3, landing: 0.7, z: ZERO - 0.62 }); } // up to the door of the link
  for (const [x, y, nx, ny] of DOORS) engine?.registerDoor({ x: toSite(x, y)[0], y: toSite(x, y)[1], out: dirSite(nx, ny), width: 1.9, height: 2.3, leaves: [], locked: true, wallGap: false });

  // --- levels by distance to the outline; whoever arrives by a jump gets the finished hall at once
  const NEAR = lite ? 0 : quality === 'ultra' ? 30 : 22, MID = lite ? 45 : quality === 'ultra' ? 130 : 95, jobs = [null, null], box = [-33, 53, -4, 32.5];
  const dist = (cam) => { const [a, b] = toHall(cam.x, -cam.z); return Math.hypot(Math.max(box[0] - a, 0, a - box[1]), Math.max(box[2] - b, 0, b - box[3]), Math.max(0, cam.y - 20)); };
  if (stage) for (const q of [0, 1]) { lv[q] = run(level(q)); root.add(lv[q]); }
  stats.ms = Math.round(performance.now() - T0); console.log('corby', JSON.stringify(stats));
  let shown = -1; const forced = stage ? new URLSearchParams(location.search).get('lod') : null;
  const show = (d) => { let q = forced != null ? +forced : d < NEAR ? 0 : d < MID ? 1 : 2; while (q < 2 && !lv[q]) q++; if (q === shown) return; shown = q; lv.forEach((g, i) => { if (g) g.visible = i === q; }); };
  let was = 1e9; show(1e9);
  return { stats, levels: lv, update(dt, cam) { const d = dist(cam), jump = Math.abs(d - was) > 15; was = d; for (const q of [1, 0]) { if (lv[q] || d > [NEAR + 25, MID + 40][q] || (q === 0 && !NEAR)) continue; const j = jobs[q] ||= level(q), t = performance.now(); let r; do r = j.next(); while (!r.done && (jump || performance.now() - t < 5)); if (r.done) { lv[q] = r.value; lv[q].visible = false; root.add(lv[q]); shown = -1; } if (!jump) break; } show(d); site.update(d); } };
}
