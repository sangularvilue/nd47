// Probe signed crew-rim clearance in the headless Film, Studio or Game rig.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Ray, Vector3 } from 'three';
import { faceRig } from '../../src/character/face.mjs';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';
import { makeRig } from '../../src/character/rig.mjs';

const growth = process.argv.includes('--growth');
const name = process.argv.slice(3).find(arg => !arg.startsWith('--'));
assert.ok(process.argv[2], 'Supply a take path and optionally one actor for the full reading');
const read = (path) => readFileSync(new URL('../../assets/character/' + path, import.meta.url));
const pack = (name) => readPack(Uint8Array.from(gunzipSync(read(name + '.bin.gz'))).buffer);
const level = process.argv.find(arg => arg.startsWith('--level='))?.slice(8) ?? 'film';
assert.ok(['film','studio','game'].includes(level), 'Mobile has no continuous crew rim');
const tier = tiers[level];
const head = pack('face' + tier.face);
const body = pack('outfit' + tier.outfit);
const take = checkPerformance(JSON.parse(readFileSync(process.argv[2])), head.keys);
const actors = JSON.parse(read(growth ? 'ages.json' : 'audition.json'));
assert.ok(actors.length === 10 && (growth || actors.every(({ growth }) => growth === 'Adult')));

if (name) assert.ok(actors.some(a => a.name === name), name);
const frames = name ? Array.from({length: 186}, (_, i) => i + 50) : [55, 90, 126, 167, 211, 220];
const edge = Array.from({ length: body.count }, (_, i) => i).filter((i) =>
  Math.abs(body.uv[2 * i + 1] / 65535 - 0.254375) < 1e-5 && body.knit[2 * i] === 255);
assert.equal(edge.length, level === 'game' ? 29 : 57, 'Expected the crew neckline chart');
edge.pop(); // The final entry duplicates the seam vertex.

const triangles = [];
const skinVertices = new Map();
for (let i = 0; i < head.groups.skin; i += 3) {
  const triangle = head.ix.subarray(i, i + 3);
  if (!triangle.some((k) => head.pos[3 * k + 1] < -0.103 && head.pos[3 * k + 2] < -0.02)) continue;
  triangles.push(Array.from(triangle, (k) => {
    if (!skinVertices.has(k)) skinVertices.set(k, new Vector3());
    return skinVertices.get(k);
  }));
}
assert.ok(triangles.length > 0, 'Expected neck skin triangles');

const ray = new Ray();
const hit = new Vector3();
const round = (n) => Number.isFinite(n) ? +n.toFixed(3) : null;
const report = [];
for (const input of actors) {
  if (name && name !== input.name) continue;
  const recipe = validate(growth ? input : { ...input, maturity: 1 });
  const rig = makeRig(body, recipe);
  const face = faceRig(recipe, { ...tiers.mobile, face: tier.face }, { ...head, eyes: [] }, null, null);
  let min = Infinity, max = -Infinity, missing = 0, negative = 0, above12 = 0;
  let minAt = null, maxAt = null;
  for (const frame of frames) {
    const time = frame / 24;
    const values = sample(take, time);
    const state = rig.pose('Talk', time, values);
    face.head.position.copy(state.eye);
    face.head.quaternion.copy(state.rotation);
    face.animate(values, time, state, recipe.eyeSmile, recipe.crownRound, recipe.lidWeight);
    face.head.updateMatrixWorld(true);

    const positions = face.mesh.geometry.attributes.position;
    for (const [k, target] of skinVertices) {
      target.fromBufferAttribute(positions, k).applyMatrix4(face.mesh.matrixWorld);
    }
    // Use rig-space coordinates. The shared world floor translation cancels,
    // and the character's height scales both the ray offset and reported gap.
    const originOffset = 0.04 / state.height;
    const rim = edge.map((k) => new Vector3().fromArray(state.positions, 3 * k));
    const center = rim.reduce((sum, v) => sum.add(v), new Vector3()).divideScalar(rim.length);
    const up = new Vector3(0, 1, 0).applyQuaternion(state.collar.orientation);
    for (const [i, vertex] of rim.entries()) {
      ray.direction.copy(vertex).sub(center).projectOnPlane(up).normalize();
      ray.origin.copy(vertex).addScaledVector(ray.direction, -originOffset);
      let distance = Infinity;
      for (const [a, b, c] of triangles) {
        if (ray.intersectTriangle(a, b, c, false, hit)) {
          distance = Math.min(distance, hit.distanceTo(ray.origin));
        }
      }
      if (!Number.isFinite(distance)) {
        missing++;
        continue;
      }
      const gap = 1000 * state.height * (originOffset - distance);
      if (gap < min) {
        min = gap;
        minAt = [frame, edge[i]];
      }
      if (gap > max) {
        max = gap;
        maxAt = [frame, edge[i]];
      }
      if (gap < 0) negative++;
      if (gap > 12) above12++;
    }
  }
  face.head.traverse((object) => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) material?.dispose();
  });
  report.push({
    name: recipe.name, min: round(min), max: round(max), minAt, maxAt,
    hits: edge.length * frames.length - missing, missing, negative, above12,
  });
}
console.log(JSON.stringify({ level, frames, units: 'world mm', locations: ['frame', 'vertex'], actors: report }));
if (process.argv.includes('--check')) {
  for (const row of report) {
    assert.equal(row.missing + row.negative + row.above12, 0, 'Check collar clearance ' + JSON.stringify(row));
  }
}
