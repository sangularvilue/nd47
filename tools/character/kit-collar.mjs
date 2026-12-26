// Front orthographic inspection in root space. Count skin islands separated
// from the throat by visible hoodie pixels, including on the light heads.
import * as T from 'three';
import { readFile } from 'node:fs/promises';
import { headMount } from '../../src/character/nd47-kit/index.mjs';
import { repairPanels } from '../../src/character/nd47-kit/panels.mjs';
import { layerWaist } from '../../src/character/nd47-kit/layering.mjs';
import { fitSleeves } from '../../src/character/nd47-kit/sleeves.mjs';
import { bindCollar } from '../../src/character/nd47-kit/collar.mjs';
import { sample } from '../../src/character/performance.mjs';
import { openLight } from '../../src/people2/face/light.js';
import { openPack, Rig } from '../../src/people2/face/core.js';
import { normal, random, shapeFrom } from '../../src/people2/face/recipe.js';

const side = 200;
function depth(points, ix) {
  const out = new Float32Array(side * side).fill(-Infinity);
  for (let j = 0; j < ix.length; j += 3) {
    const a = points[ix[j]],
      b = points[ix[j + 1]],
      c = points[ix[j + 2]];
    if (Math.max(a.y, b.y, c.y) < 0 || Math.min(a.y, b.y, c.y) >= side) continue;
    const u = b.x - a.x,
      v = b.y - a.y,
      w = c.x - a.x,
      h = c.y - a.y;
    const det = u * h - v * w;
    if (Math.abs(det) < 1e-9) continue;
    const endX = Math.min(side - 1, Math.max(a.x, b.x, c.x)),
      endY = Math.min(side - 1, Math.max(a.y, b.y, c.y));
    for (let y = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))); y <= endY; y++)
      for (let x = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))); x <= endX; x++) {
        const f = ((x - a.x) * h - (y - a.y) * w) / det,
          g = (u * (y - a.y) - v * (x - a.x)) / det;
        if (f < 0 || g < 0 || f + g > 1) continue;
        const k = y * side + x;
        out[k] = Math.max(out[k], a.z + f * (b.z - a.z) + g * (c.z - a.z));
      }
  }
  return out;
}

function islands(face, cloth) {
  const mask = face.map((z, i) => (z > cloth[i] ? 1 : 0));
  const sizes = [],
    queue = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    mask[i] = 0;
    queue.push(i);
    let count = 0;
    while (queue.length) {
      const k = queue.pop();
      count++;
      for (const j of [k - side, k + side, k - 1, k + 1])
        if (mask[j] && Math.abs((j % side) - (k % side)) <= 1) {
          mask[j] = 0;
          queue.push(j);
        }
    }
    sizes.push(count);
  }
  if (!sizes.length) throw Error('Head absent');
  sizes.sort((a, b) => b - a);
  return { mainMm2: 4 * sizes[0], otherMm2: 4 * (sizes[1] || 0) };
}

export async function collarAudit({ url, R, p, cast, palette, recipe, clothes, update, deform }) {
  const dir = url('facerig/').href;
  const P = await openPack(dir + 'face.bin.gz'),
    bank = JSON.parse(await readFile(url('facerig/bank.json'))),
    { V, eyes } = shapeFrom(
      P,
      normal(recipe.resolved || random(P, bank, recipe.seed, { sex: p.sex, ...recipe.face })),
    );
  const rig = new Rig(P, V, eyes);
  rig.solve();
  const levels = await openLight(dir);
  const clip = JSON.parse(await readFile(url('character/cart.json')));
  const [top, bottom] = clothes;
  repairPanels(top);
  layerWaist(top, bottom);
  const rest = fitSleeves(palette),
    mount = headMount(R, cast, p);
  const hz = Number(process.env.COLLAR_HZ || 4);
  const rows = [];
  const local = new T.Matrix4();
  const project = (v) =>
    v
      .sub(new T.Vector3(0, 1.48, 0))
      .multiplyScalar(500)
      .addScalar(side / 2);
  for (const [which, h] of levels.entries()) {
    const node = new T.Object3D();
    const pos = new T.BufferAttribute(new Float32Array(h.verts * 3), 3);
    h.vertsOf.forEach((q, j) => {
      const k = P.r2g[q % P.H.nr] * 3;
      pos.setXYZ(j, rig.X[k], rig.X[k + 1], rig.X[k + 2]);
    });
    const originals = pos.clone();
    const geom = new T.BufferGeometry().setAttribute('position', pos);
    const seat = bindCollar(geom, R);
    const bodyLevel = which ? 2 : 0;
    const level = which + 1;
    for (let i = 0; i <= 11 * hz; i++) {
      update(i, hz, false);
      rest(i / hz);
      const pose = which ? null : sample(clip, p.seconds, p.talk);
      mount(node, pose, level, seat);
      local
        .makeRotationY(p.h)
        .scale(new T.Vector3().setScalar(p.height))
        .setPosition(p.x, p.z, -p.y)
        .invert()
        .multiply(node.matrix);
      const shirt = depth(
        Array.from({ length: top.H.verts }, (_, j) => project(deform(top, 64, j, true, bodyLevel))),
        top.ix[bodyLevel].array,
      );
      const check = (attr) =>
        islands(
          depth(
            Array.from({ length: attr.count }, (_, j) =>
              project(new T.Vector3().fromBufferAttribute(attr, j).applyMatrix4(local)),
            ),
            h.indexOf,
          ),
          shirt,
        );
      rows.push({ s: i / hz, clip: p.clip, level, before: check(originals), after: check(pos) });
    }
  }
  return rows;
}
