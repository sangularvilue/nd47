// atmosphere: the living layer of air and water. Dust, pollen, gnats and gossamer in the low sun, grill haze, kitchen steam, lake mist;
// starlings round the Dome, geese in skeins, mallards, swans and geese on the lakes, sparrows on the walks, squirrels at the big trees.
// See src/extras.js for the interface. Parts live in src/extras/atmosphere/.
import * as THREE from 'three';
import { G } from '../materials.js';
import { TER } from '../terrain.js';
import { inPoly } from '../geo.js';
import { AIR_LAYER, airUniforms, buildMotes, buildSilk, buildPuffs, puffSources, buildMist } from './atmosphere/air.js';
import { lakesOf, buildWaterfowl, buildContacts, buildSparrows, buildSquirrels, buildFlock, buildSkeins, buildZoo, Spots } from './atmosphere/life.js';

const LEVELS = {
  ultra: { motes: 3000, silk: 60, mist: 46, smoke: 1, flock: 700, sparrows: [5, 8], squirrels: 12, shells: 9, fowl: 1.4 },
  film: { motes: 5000, silk: 90, mist: 60, smoke: 1.6, flock: 900, sparrows: [6, 9], squirrels: 14, shells: 14, fowl: 1.6 },
  high: { motes: 1600, silk: 34, mist: 30, smoke: 0.7, flock: 450, sparrows: [4, 7], squirrels: 8, shells: 6, fowl: 1 },
  low: { motes: 0, silk: 0, mist: 14, smoke: 0.35, flock: 220, sparrows: [2, 6], squirrels: 4, shells: 0, fowl: 0.6 },
  phone: { motes: 350, silk: 0, mist: 10, smoke: 0.3, flock: 200, sparrows: [2, 5], squirrels: 3, shells: 0, fowl: 0.5 },
};

export async function build(ctx) {
  const { data, scene, camera, lite, stage } = ctx, Q = LEVELS[lite ? 'phone' : ctx.film ? 'film' : ctx.quality] || LEVELS.high, clock = { value: 40 }, opts = { shy: true }; // shy: false lets a camera come close without scaring anything (for pictures)
  if (stage) { TER.t.carveWater(data.areas.filter((a) => a.t === 'water')); const t = TER.t.texture(); G.terr.value = t.tex; G.terrB.value.copy(t.bounds); }
  camera.layers.enable(AIR_LAYER);
  const air = airUniforms(ctx, clock, G), U = air.u, stadium = ctx.L?.stadium ? [ctx.L.stadium.x, ctx.L.stadium.y] : [436, -508], dome = ctx.L?.dome ? [ctx.L.dome.x, ctx.L.dome.y] : [20.6, -5], lakes = lakesOf(data);
  const near = []; if (Q.motes) near.push(buildMotes(ctx, U, Q.motes)); if (Q.silk) near.push(buildSilk(ctx, U, Q.silk));
  const wide = [buildPuffs(ctx, U, puffSources(data, stadium, lite, Q.smoke)), buildMist(ctx, U, lakes, Q.mist)].filter(Boolean);
  wide.push(buildFlock(ctx, U, new THREE.Vector3(dome[0], TER.h(...dome) + 62, -dome[1]), Q.flock, AIR_LAYER));
  const skeins = buildSkeins(ctx, U, dome, [{ n: 17, start: 700, span: 2600, dir: -1.15, off: 60, h: 78 }, { n: 11, start: 1900, span: 3100, dir: -1.32, off: -190, h: 104 }], AIR_LAYER);

  // walks to feed on, big trees to live in, and open ground to run over
  const walks = []; for (const r of data.roads) if (r.f && !r.br && r.w >= 1.5) for (let i = 0; i + 1 < r.p.length; i++) { const [a, b] = [r.p[i], r.p[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 0; k < n; k++) walks.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  const solid = new Map(), cell = (x, y) => Math.floor(x / 40) * 8192 + Math.floor(y / 40); for (const b of data.buildings) { if (b.bt === 'roof') continue; const X = b.o.map((p) => p[0]), Y = b.o.map((p) => p[1]); for (let i = Math.floor((Math.min(...X) - 3) / 40); i <= Math.floor((Math.max(...X) + 3) / 40); i++) for (let j = Math.floor((Math.min(...Y) - 3) / 40); j <= Math.floor((Math.max(...Y) + 3) / 40); j++) { const k = i * 8192 + j; (solid.get(k) || solid.set(k, []).get(k)).push(b.o); } }
  const pt = [0, 0], wet = data.areas.filter((a) => a.t === 'water' || a.t === 'fountain').map((a) => { const X = a.o.map((p) => p[0]), Y = a.o.map((p) => p[1]); return { o: a.o, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }; }), open = (x, y) => { pt[0] = x; pt[1] = y; const l = solid.get(cell(x, y)); if (l) for (const o of l) if (inPoly(pt, o)) return false; for (const w of wet) if (x > w.x0 && x < w.x1 && y > w.y0 && y < w.y1 && inPoly(pt, w.o)) return false; return true; };
  const onCampus = (p) => p[0] > -760 && p[0] < 700 && p[1] > -700 && p[1] < 560, homes = data.trees.filter((t) => t[2] > 0.72 && !t[3] && onCampus(t) && open(t[0] + 1.5, t[1]) && open(t[0] - 1.5, t[1]) && open(t[0], t[1] + 1.5) && open(t[0], t[1] - 1.5));
  const contacts = lite ? { begin() {}, put() {}, end() {} } : buildContacts(ctx, U, 64, AIR_LAYER);
  const fowl = buildWaterfowl(ctx, U, lakes, { share: Q.fowl, near: lite ? 4 : 14, layer: AIR_LAYER }), sparrows = buildSparrows(ctx, U, new Spots(walks.filter((p) => open(p[0], p[1]))), contacts, { groups: Q.sparrows[0], size: Q.sparrows[1] }), squirrels = buildSquirrels(ctx, U, new Spots(homes), contacts, open, { count: Q.squirrels, shells: Q.shells, near: lite ? 2 : 5 });
  if (stage) for (const w of lakes) { const s = new THREE.Shape(w.a.o.map((p) => new THREE.Vector2(p[0], p[1]))), m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c1814, roughness: 0.06 })); m.position.y = w.level; scene.add(m); }

  const zoo = stage && new URLSearchParams(location.search).has('zoo') ? buildZoo({ fowl, sparrows, squirrels, skeins }, contacts, 40, -235) : null;
  const last = new THREE.Vector3(1e9, 0, 0);
  function update(dt, cam, player) {
    clock.value += dt; air.update(); const jump = last.distanceToSquared(cam) > 2500; last.copy(cam);
    if (zoo) return zoo();
    const far = opts.shy ? 0 : 1e9, agl = cam.y - TER.h(cam.x, -cam.z), px = player?.x ?? 1e9, py = player?.y ?? 1e9, at = Math.hypot(cam.x - px, cam.z + py) < 14, indoors = at && ((player.level ?? null) !== null || ctx.rooms.some((r) => r.inside(px, py)));
    U.uNear.value = 1 - THREE.MathUtils.smoothstep(agl, 9, 24); for (const m of near) m.visible = !indoors && agl < 24; for (const m of wide) m.visible = !indoors;
    const small = !indoors && agl < 60, run = (d) => { contacts.begin(); if (small) { sparrows.step(d, cam, jump, px + far, py, opts.shy); squirrels.step(d, cam, jump, px + far, py, opts.shy); } fowl.step(d, cam); contacts.end(); };
    if (jump) for (let i = 0; i < 40; i++) run(0.1); // arriving somewhere new: let everyone already be busy
    if (!small) { for (const h of [sparrows.herd, squirrels.herd]) { h.begin(); h.end(); } } run(dt); skeins.step(cam);
  }
  return { update, opts, clock, fowl, sparrows, squirrels, skeins, stats: { walks: walks.length, homes: homes.length, fowl: fowl.birds.length, tris: { squirrel: squirrels.herd.tris, sparrow: sparrows.herd.tris, mallard: fowl.kinds[0].tris, swan: fowl.kinds[1].tris, goose: fowl.kinds[2].tris, skein: skeins.herd.tris } } };
}
