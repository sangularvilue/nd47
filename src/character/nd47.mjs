import { furrows } from './furrows.mjs';
import { skinFolds, foldNormals } from './skin.mjs';
import * as T from 'three';
import { validate, tiers, readPack, fields } from './recipe.mjs';
import { sample, checkPerformance } from './performance.mjs';
import { tipOffset } from './groom.mjs';
import { makeRig } from './rig.mjs';
import { faceRig, geometry, skinMap } from './face.mjs';
const root = new URL('../../assets/character/', import.meta.url);
const cache = new Map();
function once(key, load) {
  if (!cache.has(key))
    cache.set(
      key,
      load().catch((e) => {
        cache.delete(key);
        throw e;
      }),
    );
  return cache.get(key);
}
function lashGuides() {
  return once('lashGuides', async () => {
    const response = await fetch(new URL('lash-guides.json', root));
    if (!response.ok) throw Error('Lash guides ' + response.status);
    return response.json();
  });
}
export async function pack(name) {
  return once(name, async () => {
    const response = await fetch(new URL(name + '.bin.gz', root));
    if (!response.ok) throw Error(name + ' ' + response.status);
    let data = await response.arrayBuffer();
    if (new Uint8Array(data)[0] === 31)
      data = await new Response(
        new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer();
    return readPack(data);
  });
}
export const narration = () =>
  once('cart', async () =>
    checkPerformance(await (await fetch(new URL('cart.json', root))).json(), (await pack('face2')).keys),
  );
// Share the phone timing and staging with the original reading. Only the
// derived relative pitch cues are loaded on demand. Never mutate the base.
export const recital = () =>
  once('cart-pitch', async () => {
    const [clip, response, face] = await Promise.all([
      narration(),
      fetch(new URL('cart-pitch.json', root)),
      pack('face2'),
    ]);
    if (!response.ok) throw Error('Pitch cues unavailable');
    const inflection = await response.json();
    return checkPerformance({ ...clip, delivery: { ...clip.delivery, inflection } }, face.keys);
  });
// The film preset only owns its additional direction. Keep the recording,
// focus beats, phone boundaries and pitch source shared with the other takes.
export const filmTake = () =>
  once('cart-film', async () => {
    const [clip, response, face] = await Promise.all([
      recital(),
      fetch(new URL('cart-film.json', root)),
      pack('face2'),
    ]);
    if (!response.ok) throw Error('Film cues unavailable');
    const { phrasing, eyeKeys } = await response.json();
    return checkPerformance({ ...clip, delivery: { ...clip.delivery, phrasing, eyeKeys } }, face.keys);
  });
export const voiceURL = new URL('cart.ogg', root).href;
const image = (name) =>
  once(name, () => new T.ImageLoader().loadAsync(new URL('../people2/' + name + '.webp', root).href));
// The four tiles of man_d are stored with V increasing upwards. The first
// contains the rest folds and their crevice shading, the last the rib profile.
// All channels here are linear data, independent of the recipe's fabric dye.
function fabricMaps(detail, scale, variant) {
  const key = 'textile.' + scale + '.' + variant;
  if (cache.has(key)) return cache.get(key);
  const size = detail.width / 2;
  function tile(x, y) {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    ctx.canvas.width = ctx.canvas.height = size;
    ctx.drawImage(detail, x, y, size, size, 0, 0, size, size);
    return [ctx, ctx.getImageData(0, 0, size, size)];
  }
  const [map, base] = tile(0, size);
  const [normals, aux] = tile(size, 0);
  const px = base.data,
    nm = aux.data;
  for (let i = 0; i < px.length; i += 4) {
    const x = (i / 4) % size,
      y = Math.floor(i / 4 / size);
    const print = variant === 'Bands' ? y % 95 < 16 : variant === 'Pinstripe' && x % 17 < 2;
    const u = x / (scale * size),
      v = (size - y) / (scale * size);
    // The separately added crew neck occupies its own small strip of UVs.
    const crew = variant === 'tee' && u > 0.249 && u < 0.36 && v > 0.246 && v < 0.257;
    const z = nm[i + 2] / 255;
    const band = (0.75 - z) / 0.6;
    const knit = crew || (variant !== 'tee' && variant !== 'denim' && z > 0.09 && z < 0.774);
    const edge = knit && !crew ? Math.exp(-(((band - 0.22) / 0.065) ** 2)) : 0;
    const shade = crew ? 0.92 : Math.max(0.32, Math.min(1, px[i + 3] / 214));
    const value = (print && !knit ? 0.4 : 1) * shade * (1 - 0.47 * edge);
    const dx = crew ? 0 : (px[i] - 127.5) / 108;
    const dy = crew ? 0 : (px[i + 1] - 127.5) / 108;
    nm[i] = 127.5 * (1 + dx);
    nm[i + 1] = 127.5 * (1 + dy);
    nm[i + 2] = 127.5 * (1 + Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)));
    nm[i + 3] = 255;
    px[i] = px[i + 1] = px[i + 2] = value * 255;
    px[i + 3] = 255;
  }
  map.putImageData(base, 0, 0);
  normals.putImageData(aux, 0, 0);
  const data = [map.canvas, normals.canvas];
  cache.set(key, data);
  return data;
}
function cloth(r, asset, detail) {
  const colors = {
    hands: r.tone,
    tee: r.tee,
    varsity: r.jacket,
    sleeves: r.sleeves,
    denim: r.jeans,
    trainers: '#d5d4c9',
  };
  const names = Object.keys(asset.groups);
  const g = geometry(
    asset,
    new Float32Array(asset.count * 3),
    Float32Array.from(asset.uv, (x) => (x / 65535) * (asset.detailScale || 1)),
  );
  const mats = names.map(
    (name) =>
      new T.MeshStandardMaterial({
        color: colors[name],
        roughness: name === 'hands' ? 0.64 : 0.84,
        side: T.DoubleSide,
        vertexColors: true,
      }),
  );
  const color = new Float32Array(asset.count * 3);
  for (const [i, group] of g.groups.entries()) {
    const key = names[i];
    for (let n = group.start; n < group.start + group.count; n++) {
      const j = asset.ix[n];
      const v = 0.19 + (0.81 * asset.ao[j]) / 255;
      color.fill(v, j * 3, j * 3 + 3);
    }
    if (['hands', 'trainers'].includes(key) || !detail) continue;
    const [map, folds] = fabricMaps(detail, asset.detailScale || 1, key === 'varsity' ? r.print : key);
    mats[i].map = new T.CanvasTexture(map);
    mats[i].normalMap = new T.CanvasTexture(folds);
  }
  if (asset.knit) g.setAttribute('knit', new T.BufferAttribute(asset.knit, 2, true));
  g.setAttribute('color', new T.BufferAttribute(color, 3));
  const mesh = new T.Mesh(g, mats);
  mesh.name = 'outfit';
  return mesh;
}
export function dispose(root) {
  const release = new Set();
  root.traverse((o) => {
    if (!o.geometry) return;
    release.add(o.geometry);
    for (const m of [o.material].flat()) {
      release.add(m);
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.specularColorMap]) if (t) release.add(t);
    }
  });
  for (const v of release) v.dispose();
  root.removeFromParent();
}
export async function character(recipe, level = 'studio', performance = null, { strain = false } = {}) {
  let r = validate(recipe);
  const tier = tiers[level];
  if (!tier) throw Error('Unknown tier ' + level);
  const [body, face, skin, normal, detail, clip, pigment, specular] = await Promise.all([
    pack('outfit' + tier.outfit),
    pack('face' + tier.face),
    tier.atlas && image('man_c'),
    tier.face < 2 && image('man_n'),
    tier.face < 2 && image('man_d'),
    performance || narration(),
    tier.face < 2 &&
      once('pigment', () =>
        new T.ImageLoader().loadAsync(new URL('../../assets/character/pigment.png', import.meta.url).href),
      ),
    tier.face < 2 &&
      once('reflectance', () =>
        new T.ImageLoader().loadAsync(new URL('../../assets/character/reflectance.png', import.meta.url).href),
      ),
  ]);
  if (performance) checkPerformance(clip, (await pack('face0')).keys);
  const root = new T.Group();
  let rig = makeRig(body, r);
  const outfit = cloth(r, body, detail);
  const normalMap = normal
    ? await once('normalData', async () => {
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.canvas.width = normal.width;
        ctx.canvas.height = normal.height;
        ctx.drawImage(normal, 0, 0);
        const data = ctx.getImageData(0, 0, normal.width, normal.height);
        const rough = document.createElement('canvas').getContext('2d');
        rough.canvas.width = normal.width;
        rough.canvas.height = normal.height;
        const scalar = rough.createImageData(normal.width, normal.height);
        // The third channel of people2's atlas is roughness. Reconstruct tangent Z.
        for (let i = 0; i < data.data.length; i += 4) {
          const p = data.data;
          const v = Math.max(72, Math.min(176, p[i + 2]));
          scalar.data[i] = scalar.data[i + 1] = scalar.data[i + 2] = v;
          scalar.data[i + 3] = 255;
          p[i + 2] =
            128 + 127 * Math.sqrt(Math.max(0, 1 - (p[i] / 127.5 - 1) ** 2 - (p[i + 1] / 127.5 - 1) ** 2));
        }
        ctx.putImageData(data, 0, 0);
        rough.putImageData(scalar, 0, 0);
        return { normal: ctx.canvas, rough: rough.canvas };
      })
    : null;
  // Never write age-specific roughness back into the shared scan.
  let surface = normalMap?.rough;
  if (surface && r.maturity && r.growth === 'Adult') {
    const copy = document.createElement('canvas');
    copy.width = surface.width;
    copy.height = surface.height;
    const ctx = copy.getContext('2d');
    ctx.drawImage(surface, 0, 0);
    ctx.globalAlpha = 0.31 * r.maturity;
    ctx.fillStyle = '#b0b0b0';
    ctx.fillRect(0, 0, copy.width, copy.height);
    surface = copy;
  }
  const folds = skin && skinFolds(r);
  const wear = skin && r.weathering && r.growth === 'Adult' ? furrows(r.identity) : null;
  const tangent = normalMap
    ? new T.CanvasTexture(foldNormals(normalMap.normal, folds, wear, r.weathering)) : null;
  // Only materialize a second atlas when exporting animated film relief.
  if (strain && level === 'film' && wear && tangent)
    tangent.userData.restSurface = () => foldNormals(normalMap.normal, folds);
  const actor = faceRig(
    r,
    tier,
    face,
    skin ? skinMap(r, skin, tier.atlas, pigment, folds, wear) : null,
    tangent,
    normalMap ? new T.CanvasTexture(surface) : null,
    specular,
  );
  root.add(outfit, actor.head);
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = o.name !== 'reflection';
      o.receiveShadow = true;
    }
  });
  let last, updateLashes;
  function seek(seconds, mode = 'Talk', force = false) {
    if (!force && last === mode + Math.floor(seconds * tier.hz)) return;
    last = mode + Math.floor(seconds * tier.hz);
    const values = sample(clip, seconds, mode === 'Talk');
    const state = rig.pose(mode, seconds, values);
    root.position.y = -state.floor * state.height;
    root.scale.setScalar(state.height);
    actor.head.position.copy(state.eye);
    actor.head.quaternion.copy(state.rotation);
    if (mode === 'Talk') state.hairOffset = tipOffset(clip, seconds, r.length);
    actor.animate(values, seconds, state, r.eyeSmile, r.crownRound, r.lidWeight, r.restraint, r.smileBias, r.cornerSupport);
    updateLashes?.(r.lashFan);
    const g = outfit.geometry;
    g.attributes.position.array.set(state.positions);
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    root.updateMatrixWorld(true);
    return state;
  }
  seek(0);
  if (tier.face === 0 && face.groups.lashes) {
    const [{ bindLashes }, guides] = await Promise.all([import('./lashes.mjs'), lashGuides()]);
    updateLashes = bindLashes(actor, face, guides);
    updateLashes(r.lashFan);
  }
  const contours = ['cheekVolume', 'chinDepth', 'noseWidth'];
  const inPlace = new Set([...contours, 'name', 'frontLayers', 'crownBreak', 'lidWeight', 'lashFan', 'eyeSmile', 'restraint', 'smileBias', 'cornerSupport', 'dentalShade', 'crownRound']);
  function refit(next) {
    const candidate = validate(next);
    const changes = Object.keys(candidate).filter((k) => candidate[k] !== r[k]);
    if (changes.includes('growth')) return false;
    const bodyChanges = changes.filter((key) => !inPlace.has(key));
    if (bodyChanges.some((k) => !(k in fields.Build || k in fields.Proportions || k === 'fit')))
      return false;
    if (changes.length) {
      if (changes.includes('frontLayers') || changes.includes('crownBreak')) actor.reframe(candidate);
      if (contours.some(key => changes.includes(key))) actor.reshape(candidate);
      if (changes.includes('dentalShade')) actor.shadeMouth(candidate.dentalShade);
      if (bodyChanges.length) rig = makeRig(body, candidate);
      r = candidate;
      last = null;
    }
    return true;
  }
  return {
    root,
    actor,
    outfit,
    get rig() {
      return rig;
    },
    get recipe() {
      return r;
    },
    level,
    clip,
    seek,
    refit,
    dispose: () => dispose(root),
  };
}
