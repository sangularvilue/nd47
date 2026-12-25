// The character system, one door: bodies, clothes, faces, hair and movement of people who are nobody in particular.
//   const C = createCharacters({ scene, renderer, sun: Vector3, groundHeight: (x, z) => y, wind: { speed, dir, gust }, patchMaterial: (m) => {} });
//   const id = C.add(recipe, { x, z, heading });  await C.ready();   // again after every later add()
//   C.play(id, 'st_a');  C.walk(id, { x, z }, 'walk_stroll');  C.look(id, Vector3 | otherId | [yaw, pitch] | null);  C.say(id, makeSpeech(...));  C.mood(id, { smile, laugh, nod });
//   each frame: C.update(dt, camera);   C.at(id) -> { position, eyes, heading, clip, sway }
// A recipe is plain JSON, and the same recipe is the same person:
//   { seed, sex: 'woman', height: 1, face: { age, tone, hairColour, slots: { hair: 'Female_Adult_08' }, ... }, garments: { bottom: { item: 'jeans', a: [r, g, b], b, fab, mix }, top: {...}, outer: {...}, shoes: {...} } }
// Metres, y up, heading 0 looks along +z. Clips: motion.js; faces: face/recipe.js; colours are linear.
import * as THREE from 'three';
import { loadRig, makeCast } from './kit.js';
import { addMotion, makeMover } from './motion.js';
import { openFaces } from './face/index.js';
import { wearFace, fitFace } from './wear.js';
import { makeSway, makeWind, hairChains, swayShader } from './sway.js';
import { patch, install } from './patch.js';
import { loadFabrics } from '../extras/clothing/fabric.js'; // still outside the folder, like the shoe textures
const A = (d) => new URL('../../assets/' + d, import.meta.url).href;
// neck, shoulders and upper back as hair meets them, seen from the eyes; the last number: goes with the body
const BUST = { woman: [[0, -0.10, -0.075, 0.052, 0, -0.21, -0.09, 0.062, 1], [0.03, -0.265, -0.12, 0.055, 0.155, -0.285, -0.115, 0.058, 1], [-0.03, -0.265, -0.12, 0.055, -0.155, -0.285, -0.115, 0.058, 1], [0, -0.27, -0.12, 0.085, 0, -0.50, -0.12, 0.105, 1]], man: [[0, -0.11, -0.075, 0.062, 0, -0.22, -0.09, 0.072, 1], [0.03, -0.275, -0.12, 0.062, 0.18, -0.295, -0.115, 0.066, 1], [-0.03, -0.275, -0.12, 0.062, -0.18, -0.295, -0.115, 0.066, 1], [0, -0.28, -0.12, 0.095, 0, -0.52, -0.12, 0.118, 1]] };

export function createCharacters({ scene, renderer, sun = new THREE.Vector3(0.4, 0.7, 0.6), groundHeight = () => 0, wind = {}, patchMaterial = install, faceSize = 1024, near = 24, levels = [5, 11, 40] } = {}) {
  const all = [], rigs = {}, casts = {}, breeze = makeWind(wind), air = [0, 0, 0], stats = { sway: 0, joints: 0 }; let common = null, dirty = false, T = 0, faces = null; const eye = new THREE.Vector3(), cam0 = new THREE.Vector3();
  const get = (id) => all[id], load = () => (common ||= (async () => { const L = new THREE.TextureLoader(), [fab, shoe, shoeN, F] = await Promise.all([loadFabrics(false), L.loadAsync(A('pair/shoe_c.webp')), L.loadAsync(A('pair/shoe_n.webp')), openFaces(renderer, A('facerig/'))]); shoe.colorSpace = THREE.SRGBColorSpace; shoe.anisotropy = shoeN.anisotropy = 8; faces = F; return { fab, shoe, shoeN }; })());
  const ready = (group) => group.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial) patchMaterial(m); });
  async function dress(q) { // the face, its hair and what moves
    const r = q.recipe, w = r.sex === 'woman', { slots, hairColour, ...want } = r.face || {}, base = faces.random(r.seed ?? 1, { sex: r.sex, ...want }); if (slots) Object.assign(base.slots, slots); if (hairColour) base.hairColour = hairColour;
    const F = await faces.build(base, { size: faceSize }); fitFace(F, w ? { cut: -0.210, slope: 0.28, wide: 3.2 } : { cut: -0.215 }); F.group.traverse((o) => { o.frustumCulled = false; }); q.p.skin = F.skin.tone.map((v) => Math.min(1, v * 1.4)); q.F = F; q.W = wearFace(F, rigs[r.sex], q.p, { seed: (r.seed ?? 1) % 97, fit: [0, 0, -0.012] });
    if (!('sway' in F)) { const cards = F.hair.filter((m) => m.name !== 'loose'), D = cards.length ? hairChains(cards.map((m) => m.geometry), { THREE, body: BUST[r.sex] }) : null; F.sway = D; if (D) { F.swayOffsets = new Float32Array(D.chains * D.joints * 3); const on = (sh) => swayShader(sh, F.swayOffsets, D.chains, D.joints); for (const m of cards) { patch(m.material, 'sway' + D.chains + 'x' + D.joints, on); const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.material.map, alphaTest: 0.35, side: THREE.DoubleSide }); d.onBeforeCompile = on; d.customProgramCacheKey = () => 'swaydepth' + D.chains + 'x' + D.joints; m.customDepthMaterial = d; } } }
    if (F.sway) { q.sway = makeSway(F.sway, { phase: (r.seed ?? 1) % 13 }).share(F.swayOffsets); }
    scene.add(F.group); ready(F.group);
  }
  const api = { stats, wind: breeze, get faces() { return faces; },
    add(recipe, { x = 0, z = 0, heading = 0, clip = 'st_a', t = 0 } = {}) { const g = recipe.garments, wear = {}, dye = {}; for (const slot in g) { const { item, ...c } = g[slot]; wear[slot] = item; dye[item] = c; } all.push({ recipe, p: { sex: recipe.sex, height: recipe.height ?? 1, wear, dye, head: null, skin: [0.6, 0.32, 0.2], clip, t, x, y: -z, z: groundHeight(x, z), h: heading, fade: 1 }, look: null, say: null, mood: { smile: 0.2, laugh: 0, nod: 0 } }); dirty = true; return all.length - 1; },
    async ready() { if (!dirty) return; dirty = false; const tx = await load(); for (const sex of new Set(all.map((q) => q.recipe.sex))) { const L = all.filter((q) => q.recipe.sex === sex); if (casts[sex]?.n === L.length) continue; const R = (rigs[sex] ||= await loadRig(sex)); await addMotion(R, ['skin', ...new Set(L.flatMap((q) => Object.values(q.p.wear)))]); for (const q of L) if (!q.F) await dress(q); const c = await makeCast(rigs, L.map((q) => q.p), tx, sun, { levels }); if (casts[sex]) scene.remove(casts[sex].c.group); casts[sex] = { c, n: L.length }; ready(c.group); scene.add(c.group); } },
    play(id, clip, t = 0) { const p = get(id).p; p.from = p.clip; p.tFrom = p.t; p.fade = 0; p.clip = clip; p.t = t; },
    walk(id, to, clip = 'walk_neutral', rate = 1) { const q = get(id); q.move ||= makeMover(rigs[q.recipe.sex], q.p, { idle: q.p.clip, rate }); q.move.go(to.x, -to.z, clip); return q.move; },
    look(id, at) { get(id).look = at; }, say(id, speech) { const q = get(id); q.say = speech; q.said = 0; }, mood(id, m) { Object.assign(get(id).mood, m); },
    at(id) { const q = get(id); return { position: new THREE.Vector3(q.p.x, q.p.z, -q.p.y), eyes: q.F?.group.position, heading: q.p.h, clip: q.p.clip, sway: q.sway, face: q.F }; },
    update(dt, camera) { T += dt; camera ? camera.getWorldPosition(cam0) : cam0.set(0, 0, 0); for (const q of all) { q.move?.update(dt); if (q.p.fade < 1 && q.p.from) q.p.tFrom += dt; q.p.z = groundHeight(q.p.x, -q.p.y); } for (const s in casts) casts[s].c.update(dt, cam0);
      const order = all.length > near ? all.map((q) => Math.hypot(q.p.x - cam0.x, q.p.y + cam0.z)).sort((a, b) => a - b)[near] : Infinity; stats.sway = 0;
      for (const q of all) { if (!q.W) continue; const L = q.look, at = Array.isArray(L) ? null : typeof L === 'number' ? eye.copy(get(L).F.group.position) : L; let sp = null; if (q.say) { q.said += dt; sp = q.say.at(q.said); } q.W.update(dt, casts[q.recipe.sex].c, { at, off: Array.isArray(L) ? L : [0, 0.04], say: sp, ...q.mood });
        if (!q.sway) continue; if (Math.hypot(q.p.x - cam0.x, q.p.y + cam0.z) >= order) { q.sway.offsets.fill(0); q.sway.reset(); continue; } q.F.group.updateMatrixWorld(true); breeze.at(T, q.p.x, -q.p.y, air); const t0 = performance.now(); q.sway.update(dt, q.F.head.matrixWorld.elements, q.F.group.matrixWorld.elements, air); stats.sway += performance.now() - t0; } },
  };
  return api;
}
export { makeSway, makeWind, swayLag } from './sway.js'; export { mixStances } from './motion.js'; export { makeSpeech } from './face/speech.js';
