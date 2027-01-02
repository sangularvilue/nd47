// Compare Film face poses with and without corner support across the audition cast.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { cornerRig } from '../../src/character/corners.mjs';
import { faceRig } from '../../src/character/face.mjs';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';

const path = process.argv[2];
assert.ok(path, 'Usage: node tools/character/support-cast.mjs clip.json');
const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const asset = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
const clip = checkPerformance(JSON.parse(readFileSync(path)), asset.keys);
const recipes = JSON.parse(load('audition.json'));
const fps = 24;
const reading = process.argv.includes('--reading');
const restraint = process.argv.includes('--plain') ? 0 : 100;
const speechFrames = Array.from({ length: reading ? 186 : 24 }, (_, i) => (reading ? 50 : 120) + i);
const sealFrame = 211;
const frames = reading ? speechFrames : [...speechFrames, sealFrame];
const contactIds = [5533, 5517, 6216, 6470, 5711, 5966];
const contacts = new Map(contactIds.map(id => [id, []]));
for (const [vertex, id] of asset.src.entries()) contacts.get(id)?.push(vertex * 3);
for (const [id, offsets] of contacts) assert.ok(offsets.length, 'Missing landmark ' + id);
const samples = frames.map(frame => ({
  frame, time: frame / fps, channels: sample(clip, frame / fps),
}));
assert.equal(recipes.length, 10);
assert.equal(samples.find(s => s.frame === sealFrame).channels.autoSeal, 1, 'Expected a full lip seal at frame ' + sealFrame);

const edgeA = new Vector3();
const edgeB = new Vector3();
function normal(target, positions, a, b, c) {
  edgeA.fromArray(positions, b);
  edgeB.fromArray(positions, c);
  target.fromArray(positions, a);
  edgeA.sub(target);
  edgeB.sub(target);
  target.crossVectors(edgeA, edgeB);
}

function countTurns(poses, triangles) {
  const previous = new Vector3();
  const current = new Vector3();
  const counts = { before: 0, after: 0, introduced: [], removed: [] };
  for (let i = 1; i < speechFrames.length; i++) {
    const prior = poses[i - 1];
    const next = poses[i];
    for (const triangle of triangles) {
      const [a, b, c] = asset.ix.subarray(triangle * 3, triangle * 3 + 3);
      normal(previous, prior.before, a * 3, b * 3, c * 3);
      normal(current, next.before, a * 3, b * 3, c * 3);
      const before = previous.dot(current) < 0;
      normal(previous, prior.after, a * 3, b * 3, c * 3);
      normal(current, next.after, a * 3, b * 3, c * 3);
      const after = previous.dot(current) < 0;
      counts.before += Number(before);
      counts.after += Number(after);
      if (before !== after) {
        const changed = after ? counts.introduced : counts.removed;
        changed.push({ frame: next.frame, triangle, sourceIds: [a, b, c].map(v => asset.src[v]) });
      }
    }
  }
  return counts;
}

const support = cornerRig(asset);
const actors = recipes.map(recipe => {
  const rig = faceRig(validate({
    ...recipe, maturity: 1, lipFullness: 100, restraint, cornerSupport: 0,
  }), { ...tiers.mobile, face: tiers.film.face }, { ...asset, eyes: [] }, null, null);
  const posed = rig.mesh.geometry.attributes.position.array;
  const scale = 1000 * rig.head.scale.y * recipe.height / 177;
  const moved = new Set();
  let maximum = { distanceMm: 0, frame: null, sourceId: null };
  const poses = samples.map(({ frame, time, channels }) => {
    rig.animate(channels, time);
    const before = posed.slice();
    const after = before.slice();
    support(after, 100);
    const context = recipe.name + ' frame ' + frame;
    assert.ok(before.every(Number.isFinite) && after.every(Number.isFinite), 'Non-finite geometry for ' + context);
    for (const [id, offsets] of contacts) {
      for (const offset of offsets) {
        assert.deepEqual(after.subarray(offset, offset + 3), before.subarray(offset, offset + 3),
          context + ' moved contact point ' + id);
      }
    }
    for (let offset = 0; offset < before.length; offset += 3) {
      const x = after[offset] - before[offset];
      const y = after[offset + 1] - before[offset + 1];
      const z = after[offset + 2] - before[offset + 2];
      if (!x && !y && !z) continue;
      const vertex = offset / 3;
      moved.add(vertex);
      const distanceMm = Math.hypot(x, y, z) * scale;
      if (distanceMm > maximum.distanceMm) maximum = { distanceMm, frame, sourceId: asset.src[vertex] };
    }
    return { frame, before, after };
  });

  const triangles = [];
  for (let i = 0; i < asset.ix.length; i += 3) {
    if (moved.has(asset.ix[i]) || moved.has(asset.ix[i + 1]) || moved.has(asset.ix[i + 2])) triangles.push(i / 3);
  }
  const turnsOver90 = countTurns(poses, triangles);
  rig.head.traverse(object => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) material?.dispose();
  });
  return { name: recipe.name, maximum, movedVertices: moved.size, incidentTriangles: triangles.length, turnsOver90 };
});

console.log(JSON.stringify({ fps, speechFrames, restraint, sealFrame, contactIds, actors }));
