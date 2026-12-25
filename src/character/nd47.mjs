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
export const voiceURL = new URL('cart.ogg', root).href;
const image = (name) =>
  once(name, () => new T.ImageLoader().loadAsync(new URL('../people2/' + name + '.webp', root).href));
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
    Float32Array.from(asset.uv, (x) => x / 65535),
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
    const textureKey = 'cloth.' + (key === 'varsity' ? r.print : 'Plain');
    if (cache.has(textureKey)) {
      mats[i].map = new T.CanvasTexture(cache.get(textureKey));
      continue;
    }
    const ctx = document.createElement('canvas').getContext('2d');
    const width = (ctx.canvas.width = detail.width / 2);
    ctx.canvas.height = width;
    ctx.drawImage(detail, 0, 0, width, width, 0, 0, width, width);
    const img = ctx.getImageData(0, 0, width, width);
    for (let k = 0; k < img.data.length; k += 4) {
      const px = img.data,
        x = (k / 4) % width,
        y = Math.floor(k / 4 / width);
      const print =
        key === 'varsity' && (r.print === 'Bands' ? y % 95 < 16 : r.print === 'Pinstripe' && x % 17 < 2);
      const l = print ? 0.4 : 1;
      const value = l * (0.78 + (0.22 * px[k + 3]) / 255) * (px[k + 2] < 12 ? 0.78 : 1);
      px[k] = px[k + 1] = px[k + 2] = 255 * value;
      px[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    cache.set(textureKey, ctx.canvas);
    mats[i].map = new T.CanvasTexture(ctx.canvas);
  }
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
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) release.add(t);
    }
  });
  for (const v of release) v.dispose();
  root.removeFromParent();
}
export async function character(recipe, level = 'studio', performance = null) {
  let r = validate(recipe);
  const tier = tiers[level];
  if (!tier) throw Error('Unknown tier ' + level);
  const [body, face, skin, normal, detail, clip, pigment] = await Promise.all([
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
  const tangent = normalMap ? new T.CanvasTexture(normalMap.normal) : null;
  const actor = faceRig(
    r,
    tier,
    face,
    skin ? skinMap(r, skin, tier.atlas, pigment) : null,
    tangent,
    normalMap ? new T.CanvasTexture(normalMap.rough) : null,
  );
  root.add(outfit, actor.head);
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = o.name !== 'reflection';
      o.receiveShadow = true;
    }
  });
  let last;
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
    actor.animate(values, seconds, state);
    const g = outfit.geometry;
    g.attributes.position.array.set(state.positions);
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    root.updateMatrixWorld(true);
    return state;
  }
  seek(0);
  function refit(next) {
    const candidate = validate(next);
    const changes = Object.keys(candidate).filter((k) => candidate[k] !== r[k]);
    if (changes.some((k) => !(k in fields.Build || k in fields.Proportions || k === 'fit' || k === 'name')))
      return false;
    if (changes.length) {
      rig = makeRig(body, candidate);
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
