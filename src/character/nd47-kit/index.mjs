import { repairPanels } from './panels.mjs';
import { bindCollar } from './collar.mjs';
import { fitSleeves } from './sleeves.mjs';
// Adapter for the 96ea68f MHR kit and b6adff1 motion bank. No live campus imports on the editor path.
import { layerWaist } from './layering.mjs';
import { applyPlants } from './shot.mjs';
import * as T from 'three';
import { loadRig, loadGarment, makeCast } from '../../people2/kit.js';
import { addMotion } from '../../people2/motion.js';
import { fitFace } from '../../people2/wear.js';
import { openFaces } from '../../people2/face/index.js';
import { openLight, bakeLight } from '../../people2/face/light.js';
import { CONTROLS, PIVOT, turn } from '../../people2/face/core.js';
import { loadFabrics } from '../../extras/clothing/fabric.js';
import { installMaterial } from '../../materials.js';
import { sample } from '../performance.mjs';

const asset = (s) => new URL('../../../assets/' + s, import.meta.url).href;
const clamp = (v) => Math.max(0, Math.min(1, v));

export function faceSample(v) {
  const c = {};
  for (const [name, value] of Object.entries(v)) {
    const key = name.replace(/_L$/, 'Left').replace(/_R$/, 'Right');
    if (Object.hasOwn(CONTROLS, key)) c[key] = clamp(value);
  }
  c.tongueUp = clamp(v.tongueLift ?? c.tongueUp ?? 0);
  const x = (v.gazeX ?? 0) / 0.62,
    y = v.gazeY ?? 0;
  c.eyeLookOutLeft = c.eyeLookInRight = clamp(x);
  c.eyeLookOutRight = c.eyeLookInLeft = clamp(-x);
  c.eyeLookUpLeft = c.eyeLookUpRight = clamp(y / 0.44);
  c.eyeLookDownLeft = c.eyeLookDownRight = clamp(-y / 0.5);
  return { c, shut: clamp(v.autoSeal || v.mouthClose || 0), teeth: clamp((v.mouthRollLower || 0) / 0.65) };
}

// The audit calls this exact mount with a light mesh decoded from the same source.
export function headMount(R, cast, person) {
  const rotation = new T.Matrix4(),
    head = new T.Euler();
  const pivot = new T.Vector3(...PIVOT);
  const rel = new T.Vector3(...R.H.eye)
    .add(new T.Vector3(0, 0, -0.012))
    .add(pivot)
    .sub(new T.Vector3(...R.H.joints[R.at('head')]));
  const q = new T.Quaternion(),
    n = new T.Quaternion(),
    h = new T.Quaternion(),
    spin = new T.Quaternion(),
    offset = new T.Vector3();
  return (node, pose, level, seat) => {
    q.setFromRotationMatrix(rotation.extractRotation(cast.boneOf(person, 'spine_3')));
    const neckMatrix = cast.boneOf(person, 'neck');
    n.setFromRotationMatrix(rotation.extractRotation(neckMatrix));
    q.slerp(n, 0.6);
    const transform = cast.boneOf(person, 'head');
    h.setFromRotationMatrix(rotation.extractRotation(transform));
    head.setFromQuaternion(spin.copy(q).invert().multiply(h), 'YXZ');
    const angles = [
      head.x + (pose?.neckPitch ?? 0),
      head.y + (pose?.neckYaw ?? 0),
      head.z + (pose?.neckRoll ?? 0),
    ];
    node.scale.setScalar(person.height);
    node.quaternion.copy(q);
    if (level !== 0) node.quaternion.multiply(spin.set(...turn(...angles)));
    node.position
      .copy(rel)
      .applyMatrix4(transform)
      .sub(offset.copy(pivot).multiplyScalar(person.height).applyQuaternion(node.quaternion));
    if (seat) {
      node.updateMatrix();
      seat(node.matrix, neckMatrix);
    }
    return angles;
  };
}

export async function kitActor({
  recipe,
  clip,
  renderer,
  sun,
  csm = null,
  groundHeight,
  fullDistance = 2.2,
}) {
  if (recipe.version !== 1 || recipe.rig !== 'human.v1' || recipe.body !== 'mhr.man')
    throw Error('Expected a human.v1 MHR man');
  const wear = {},
    dye = {};
  for (const [slot, { item, ...color }] of Object.entries(recipe.garments)) {
    if (!/^[a-z]+$/.test(item)) throw Error('Invalid garment');
    wear[slot] = item;
    dye[item] = color;
  }
  const sex = 'man',
    dir = asset('facerig/'),
    loader = new T.TextureLoader();
  const [R, faces, light, fab, shoe, shoeN] = await Promise.all([
    loadRig(sex),
    openFaces(renderer, dir),
    openLight(dir),
    loadFabrics(false),
    loader.loadAsync(asset('pair/shoe_c.webp')),
    loader.loadAsync(asset('pair/shoe_n.webp')),
  ]);
  shoe.colorSpace = T.SRGBColorSpace;
  const bones = ['spine_3', 'neck', 'head'];
  if (R.B !== 127 || R.F !== 72 || bones.some((name) => R.at(name) < 0))
    throw Error('Unexpected MHR bind set');
  const items = ['skin', ...Object.values(wear)];
  const parts = await Promise.all(items.map((name) => loadGarment(R, name)));
  for (const g of parts)
    if (g.H.frames !== R.F || g.co.length !== R.F * g.S) throw Error('Mismatched drape set ' + g.H.name);
  if (wear.top === 'hoodie') repairPanels(parts[items.indexOf(wear.top)]);
  if (wear.top === 'hoodie' && wear.bottom === 'jeans') {
    layerWaist(parts[items.indexOf(wear.top)], parts[items.indexOf(wear.bottom)]);
  }
  await addMotion(R, items);
  for (const g of parts)
    if (g.co.length !== R.F * g.S || !g.co.every(Number.isFinite)) throw Error('Invalid fold weights');
  const resolved = recipe.resolved || faces.random(recipe.seed, { sex, ...recipe.face });
  const F = await faces.build(resolved, { size: 1024 });
  fitFace(F, { cut: -0.215 });
  const mid = bakeLight(renderer, light, F),
    far = bakeLight(renderer, light, F, { far: true });
  const collars =
    wear.top === 'hoodie' ? [null, bindCollar(mid.geometry, R), bindCollar(far.geometry, R)] : [];
  const root = new T.Group();
  const person = {
    sex,
    seed: recipe.seed,
    wear,
    dye,
    head: null,
    height: recipe.heightScale,
    build: recipe.build,
    skin: F.skin.tone.map((v) => Math.min(1, v * 1.15)),
    clip: 'st_a',
    t: 0,
    x: 0,
    y: 0,
    z: 0,
    h: 0,
    fade: 1,
  };
  const cast = await makeCast({ man: R }, [person], { fab, shoe, shoeN }, sun, { levels: [5, 11, 40] });
  root.add(cast.group, F.group, mid, far);
  // Contact darkening comes from AO on campus. This cast is for one fitted actor.
  for (const o of cast.group.children) if (o.geometry.attributes.iFeet) o.visible = false;
  const palette = cast.swayOf(person);
  const rest = wear.top === 'hoodie' && wear.bottom === 'jeans' ? fitSleeves(palette) : null;
  const materials = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    for (const m of [].concat(o.material))
      if (!materials.has(m)) {
        if (m.isMeshStandardMaterial) installMaterial(m, csm);
        materials.add(m);
      }
  });
  const mount = headMount(R, cast, person);
  const info = {
    name: recipe.name,
    seed: recipe.seed,
    hair: resolved.slots.hair,
    bones: R.B,
    drapes: R.F0,
    motion: R.F - R.F0,
    clips: Object.keys(R.move).length,
    paletteBytes: R.m.byteLength,
    lightHeadBytes: Math.ceil(mid.userData.bytes + far.userData.bytes),
    foldBytes: parts.reduce((a, g) => a + g.bytes, 0),
    walkSpeed: R.move.pal.speed * person.height,
  };
  function seek(
    { seconds, body, t, from = null, fade = 1, tFrom = 0, x, y, heading = 0, talk = true, plants, shotTime },
    camera,
    allowFullFace = true,
  ) {
    if (!R.move[body] || (from && !R.move[from])) throw Error('Unknown motion');
    const d = Math.hypot(camera.x - x, camera.z + y);
    if (
      d > 60 &&
      far.visible &&
      root.userData.sleeping &&
      x === person.x &&
      y === person.y &&
      heading === person.h
    )
      return { level: 2, body: person.clip, faceMs: 0, ground: person.z, sleeping: true };
    root.userData.sleeping = d > 60;
    const level = allowFullFace && d < fullDistance ? 0 : d < 13 ? 1 : 2;
    Object.assign(person, { clip: body, t, from, fade, tFrom, x, y, z: groundHeight(x, y), h: heading });
    cast.update(0, camera);
    if (plants) applyPlants(palette, plants, shotTime);
    if (Number.isFinite(shotTime)) rest?.(shotTime);
    const pose = level === 2 ? null : sample(clip, seconds, talk);
    const sp = pose && faceSample(pose);
    const node = [F.group, mid, far][level];
    F.group.visible = level === 0;
    mid.visible = level === 1;
    far.visible = level === 2;
    const angles = mount(node, pose, level, collars[level]);
    if (level === 0) {
      F.reset();
      Object.assign(F.controls, sp.c);
      F.rig.head = angles;
      F.rig.shut = sp.shut;
      F.rig.bite = sp.teeth;
      F.update();
    } else if (level === 1) mid.userData.say(sp);
    return { level, body, faceMs: level === 0 ? F.cost : 0, ground: person.z };
  }
  function dispose() {
    root.removeFromParent();
    F.dispose();
    mid.userData.dispose();
    far.userData.dispose();
    for (const g of parts) g.fold.dispose();
    for (const m of materials) m.dispose();
    cast.group.traverse((o) => {
      o.geometry?.dispose();
      o.dispose?.();
    });
    for (const t of [fab, shoe, shoeN]) t.dispose();
  }
  return { root, info, seek, dispose, resolved, rig: R, cast, person };
}
