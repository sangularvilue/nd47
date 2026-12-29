// Optionally provide prior film caches with the same rig, with the new
// maturation parameter held at zero, via LID_REFERENCE=path1:path2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

const root = process.env.LID_STUDY
  ? pathToFileURL(process.env.LID_STUDY + '/')
  : new URL('../../', import.meta.url);
const { lidFold } = await import(new URL('src/character/lids.mjs', root));
const { readPack } = await import(new URL('src/character/recipe.mjs', root));
const { sample } = await import(new URL('src/character/performance.mjs', root));
const file = readFileSync(new URL('assets/character/face0.bin.gz', root));
const face = readPack(Uint8Array.from(gunzipSync(file)).buffer);
const base = lidFold(face);
const mature = lidFold(face, 1);

function posed(fold, blink) {
  const p = face.pos.slice();
  fold(p, blink);
  return p;
}

function checkWinding(before, after) {
  const normal = (p, a, b, c) => {
    const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
    const u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2];
    return [y * w - z * v, z * u - x * w, x * v - y * u];
  };
  for (let i = 0; i < face.groups.skin; i += 3) {
    const ids = [3 * face.ix[i], 3 * face.ix[i + 1], 3 * face.ix[i + 2]];
    if (ids.every(k => before[k + 1] === after[k + 1] && before[k + 2] === after[k + 2])) continue;
    const a = normal(before, ...ids);
    const b = normal(after, ...ids);
    const dot = a.reduce((s, value, axis) => s + value * b[axis], 0);
    assert.ok(dot > 0, 'Reversed or collapsed skin triangle ' + i / 3);
  }
}

test('mature upper hood stays clear of contact strips and relaxes on each blink', () => {
  const zero = posed(base, {});
  assert.deepEqual(zero, posed(lidFold(face, 0), {}));
  const half = posed(lidFold(face, 0.5), {});
  const full = posed(mature, {});
  const leftClosed = posed(mature, { eyeBlink_L: 1 });
  const soft = posed(mature, { eyeBlink_L: 0.52, eyeBlink_R: 0.52 });
  assert.deepEqual(posed(mature, { eyeBlink_L: 1, eyeBlink_R: 1 }), face.pos);
  checkWinding(zero, full);
  checkWinding(zero, half);
  const peaks = [0, 0];
  for (let i = 0; i < face.src.length; i++) {
    const k = 3 * i;
    const drop = zero[k + 1] - full[k + 1];
    const forward = full[k + 2] - zero[k + 2];
    assert.equal(full[k], zero[k]);
    if (!drop && !forward) continue;
    assert.ok(drop >= 0 && drop < 0.00115 && forward >= 0 && forward < 0.0008);
    assert.ok(face.src[i] < 11248 && (1 - face.uv[2 * i + 1]) * 1024 < 269);
    const left = face.uv[2 * i] > 0.333333;
    peaks[+left] = Math.max(peaks[+left], drop);
    for (const axis of [k + 1, k + 2]) {
      assert.ok(Math.abs(half[axis] - (zero[axis] + full[axis]) / 2) < 1e-8);
      assert.ok(Math.abs(soft[axis] - (face.pos[axis] + full[axis]) / 2) < 1e-8);
      assert.equal(leftClosed[axis], left ? face.pos[axis] : full[axis]);
    }
  }
  for (const peak of peaks) assert.ok(peak > 0.00085);
});

for (const path of (process.env.LID_REFERENCE || '').split(delimiter).filter(Boolean)) {
  test('posed film hood preserves local winding on ' + path, () => {
    const scene = JSON.parse(readFileSync(join(path, 'scene.json')));
    const head = scene.meshes.find(m => m.name === 'head');
    assert.deepEqual(head.sourceIds, Array.from(face.src));
    const data = readFileSync(join(path, 'face.bin'));
    const points = new Float32Array(data.buffer, data.byteOffset, data.length / 4);
    assert.equal(points.length, face.pos.length * scene.frames.length);
    for (const [i, source] of scene.sourceFrames.entries()) {
      const values = sample(scene.clip, source / scene.fps);
      const oldFold = posed(base, values);
      const newFold = posed(mature, values);
      const prior = points.subarray(i * face.pos.length, (i + 1) * face.pos.length);
      const updated = prior.map((value, j) => value + (newFold[j] - oldFold[j]));
      checkWinding(prior, updated);
    }
  });
}
