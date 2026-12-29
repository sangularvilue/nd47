import test from 'node:test';
import { curlShape } from './curl-shape.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { groom } from '../../src/character/groom.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';

const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const actors = JSON.parse(load('audition.json'));
const imani = actors.find(a => a.name === 'Imani');
const reed = actors.find(a => a.name === 'Reed');
function checkDistribution(guides) {
  const { rearCrossings, radiansPerMetre } = curlShape(guides);
  assert.ok(Math.min(...rearCrossings) >= 25, 'sparse rear crown ' + rearCrossings);
  const [slow, median, fast] = radiansPerMetre;
  assert.ok(median > 35 && median < 65 && fast - slow >= 16, 'curl rates ' + radiansPerMetre);
}

for (const [name, tier] of Object.entries(tiers)) {
  test('long curls drape from the shared scalp at ' + name + ' fidelity', () => {
    const a = readPack(Uint8Array.from(gunzipSync(load('face' + tier.face + '.bin.gz'))).buffer);
    const cut = r => groom(r, tier, null, a.pos, a.src);
    const curls = cut(imani);
    const positions = curls.mesh.geometry.attributes.position.array;
    assert.ok(positions.every(Number.isFinite));
    let min = Infinity;
    for (let i = 1; i < positions.length; i += 3) min = Math.min(min, positions[i]);
    assert.ok(min < -0.17 && min > -0.41);
    const short = cut(reed);
    const cap = tier.hairs ? 65 * 15 : 109;
    const count = (r, steps) => cap + 2 * Math.ceil(tier.hairs * r.density / 100) * (steps + 1);
    assert.equal(short.mesh.geometry.attributes.position.count, count(reed, tier.segments));
    assert.equal(curls.mesh.geometry.attributes.position.count, count(imani, (tier.face === 1 ? 4 : 2) * tier.segments));
    if (tier.face < 2) {
      const g = curls.mesh.geometry;
      assert.ok(g.drawRange.start > 0);
      assert.equal(g.drawRange.count + g.drawRange.start, g.index.count);
      for (const key of ['flowAxis', 'halfStrip'])
        assert.equal(g.attributes[key].count, g.attributes.position.count);
      assert.equal(cut({ ...imani, density: 20 }).mesh.geometry.drawRange.start, 0);
    }
    if (tier.face !== 0) return;
    checkDistribution(curls.guides);
    const straight = cut({ ...imani, curl: 0 });
    const lengths = [];
    let turns = 0;
    for (const [i, guide] of curls.guides.entries()) {
      assert.deepEqual(guide.slice(0, 3), straight.guides[i].slice(0, 3));
      assert.ok(guide.at(-2) < -0.12);
      let length = 0, turn = 0;
      for (let j = 3; j < guide.length; j += 3) {
        const [x, y, z] = guide.slice(j, j + 3);
        const dx = x - guide[j - 3], dz = z - guide[j - 1];
        length += Math.hypot(dx, y - guide[j - 2], dz);
        // Do not let hanging locks run across the eyes or mouth.
        assert.ok(y > 0.025 || y < -0.09 || z < -0.009 || Math.abs(x) > 0.065);
        if (y > -0.03 || j < 6) continue;
        const ax = guide[j - 3] - guide[j - 6], az = guide[j - 1] - guide[j - 4];
        turn += Math.atan2(dx * az - dz * ax, dx * ax + dz * az);
      }
      if (Math.abs(turn) >= 2 * Math.PI) turns++;
      lengths.push(length);
    }
    const median = lengths.sort((a, b) => a - b)[Math.floor(lengths.length / 2)];
    assert.ok(Math.abs(median - imani.length / 100) < 0.04, 'median length ' + median);
    assert.ok(turns > 0.7 * lengths.length, 'complete turns in ' + turns + ' strands');
  });
}

test('beach waves and intermediate curls clear the canonical scalp', () => {
  const a = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
  const celia = actors.find(actor => actor.name === 'Celia');
  for (const curl of [34, celia.curl]) {
    const { guides } = groom({ ...celia, curl }, tiers.film, null, a.pos, a.src);
    if (curl === celia.curl) checkDistribution(guides);
    let below = 0;
    for (const path of guides) {
      if (path.at(-2) < -0.09) below++;
      // The radius-field ellipsoid catches long chord cuts through the
      // canonical skull. Use the posed mesh audit for actor-specific fit.
      for (let k = 6; k < path.length; k += 3) {
        if (path[k + 1] < -0.09) continue;
        const radius = Math.hypot(path[k] / 0.078, (path[k + 1] - 0.004) / 0.102, (path[k + 2] + 0.074) / 0.095);
        assert.ok(radius > 1, 'buried lock at curl ' + curl);
      }
    }
    if (curl === celia.curl) assert.ok(below > 0.9 * guides.length);
  }
});

test('lock separation edits the hanging sweep while pinning the same roots', () => {
  const a = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
  const tier = { ...tiers.film, hairs: 320 };
  for (const r of [imani, actors.find(actor => actor.name === 'Celia')]) {
    const cut = separation => groom({ ...r, separation }, tier, null, a.pos, a.src).guides;
    const plain = cut(0), grouped = cut(100);
    let moved = 0;
    for (const [i, line] of grouped.entries()) {
      const other = plain[i];
      assert.deepEqual(line.slice(0, 3), other.slice(0, 3));
      assert.ok(line.every(Number.isFinite));
      const shift = Math.hypot(line.at(-3) - other.at(-3), line.at(-1) - other.at(-1));
      if (shift > 0.002) moved++;
      assert.ok(shift < 0.026, 'excessive lateral motion ' + shift);
    }
    assert.ok(moved > 0.5 * grouped.length);
  }
});
