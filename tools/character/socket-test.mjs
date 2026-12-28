import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as lids from '../../src/character/lids.mjs';
import { smooth } from '../../src/character/performance.mjs';
import { readPack } from '../../src/character/recipe.mjs';

const root = new URL('../../', import.meta.url);
const packed = gunzipSync(readFileSync(new URL('assets/character/face0.bin.gz', root)));
const face = readPack(Uint8Array.from(packed).buffer);
const cast = JSON.parse(readFileSync(new URL('assets/character/audition.json', root), 'utf8'));
import { identities } from '../../src/character/identities.mjs';

function neutralPositions(recipe) {
  assert.equal(recipe.growth, 'Adult');
  const key = identities[recipe.identity];
  const positions = Float64Array.from(face.pos);
  face[key + '$'].forEach((vertex, index) => {
    for (let axis = 0; axis < 3; axis++)
      positions[3 * vertex + axis] += recipe.strength * 1e-7 * face[key][3 * index + axis];
  });
  // Match the adult neutral X and Y shape in faceRig for the rims and socket.
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    const cheek = Math.exp(
      -(((x - 0.041) / 0.032) ** 2 + ((y + 0.038) / 0.026) ** 2 + ((z - 0.008) / 0.04) ** 2),
    );
    const lips =
      Math.exp(-(((y + 0.068) / 0.016) ** 2)) * smooth(-0.01, 0.016, z) * smooth(0.052, 0.026, Math.abs(x));
    const width = 1 + recipe.width * 0.001 + recipe.jaw * 0.0016 * smooth(-0.032, -0.1, y) +
      recipe.lipWidth * 0.0015 * lips;
    const spacing = Math.sign(x) * 0.00004 * recipe.eyeSpacing * smooth(0, 0.025, Math.abs(x)) *
      smooth(0.046, 0.019, Math.abs(y)) * smooth(-0.035, 0.001, z);
    positions[i] = x * width + spacing;
    positions[i + 1] = y + 0.000047 * recipe.asymmetry * cheek - 0.055 * smooth(-0.12, -0.196, y);
  }
  return positions;
}

function lidHeight(positions, ids, sign, socketX) {
  const edge = ids.map((id) => {
    const index = face.src.indexOf(id);
    assert.ok(index >= 0, `Missing lid landmark ${id}`);
    return [sign * positions[3 * index], positions[3 * index + 1]];
  }).sort(([a], [b]) => a - b);
  const x = socketX * sign;
  const right = edge.findIndex(([edgeX]) => edgeX >= x);
  assert.ok(right > 0, 'Socket is outside the neutral lid rim');
  const [a, lower] = edge[right - 1];
  const [b, upper] = edge[right];
  return lower + (upper - lower) * (x - a) / (b - a);
}

function requiredLift(positions, [baseX, baseY]) {
  const sign = Math.sign(baseX);
  let dx = 0;
  let dy = 0;
  let count = 0;
  face.src.forEach((id, i) => {
    if (id < 13294 || id >= 14062 || Math.sign(face.pos[i * 3]) !== sign) return;
    dx += positions[i * 3] - face.pos[i * 3];
    dy += positions[i * 3 + 1] - face.pos[i * 3 + 1];
    count++;
  });
  assert.ok(count, 'Missing eye socket vertices');
  const socketX = baseX + dx / count;
  const oldY = baseY + dy / count - 0.00194;
  const offset = sign > 0 ? 2214 : 0;
  const upper = lidHeight(positions, Array.from({ length: 13 }, (_, j) => offset + 1533 + j), sign, socketX);
  const lower = lidHeight(positions, Array.from({ length: 16 }, (_, j) => offset + 1523 - j), sign, socketX);
  return (upper + lower) / 2 - oldY;
}

const report = process.argv.includes('--report');
for (const recipe of cast) {
  for (const strength of report ? [0, recipe.strength, 100] : [recipe.strength]) {
    const sample = { ...recipe, strength };
    const positions = neutralPositions(sample);
    for (const eye of face.eyes) {
      const sign = Math.sign(eye[0]);
      const expected = requiredLift(positions, eye);
      const label = `${recipe.identity} at ${strength}% with X sign ${sign}`;
      if (report) {
        console.log(`${label} requires ${(expected * 1000).toFixed(3)} mm`);
      } else {
        const gap = (lids.socketLift(sample, sign) - expected) * 1000;
        assert.ok(Math.abs(gap) <= 0.5, `${label} has a ${gap.toFixed(3)} mm midpoint offset`);
      }
    }
  }
}
if (!report) console.log('All audition eye sockets are within 0.5 mm of the neutral lid midpoint.');
