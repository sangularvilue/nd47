import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { groom } from '../../src/character/groom.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';

const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const cast = JSON.parse(load('ages.json'));
const actor = name => cast.find(a => a.name === name);

test('old recipes preserve the cut and reject invalid amounts', () => {
  const { frontLayers, ...old } = actor('Celia');
  assert.equal(validate(old).frontLayers, 0);
  assert.throws(() => validate({ ...old, frontLayers: 101 }), /frontLayers/);
});

for (const [name, tier] of Object.entries(tiers)) {
  test('long locks at ' + name + ' fidelity', () => {
    const a = readPack(Uint8Array.from(gunzipSync(load('face' + tier.face + '.bin.gz'))).buffer);
    const cut = (r, frontLayers) => groom({ ...r, frontLayers }, tier, null, a.pos, a.src);
    const positions = g => g.mesh.geometry.attributes.position.array;
    const short = { ...actor('Imani'), length: 8 };
    assert.deepEqual(positions(cut(short, 0)), positions(cut(short, 100)));
    for (const r of [actor('Imani'), actor('Celia')]) {
      const before = cut(r, 0), after = cut(r, 100);
      const p = positions(after);
      assert.ok(p.every(Number.isFinite));
      assert.equal(p.length, positions(before).length);
      assert.equal(p.some((v,i) => v !== positions(before)[i]), tier.hairs > 0);
      if (tier.face !== 0) continue;
      const half = cut(r, 50);
      let middle = 0, total = 0;
      before.guides.forEach((line,i) => {
        const target = after.guides[i], partial = half.guides[i];
        assert.deepEqual(line.slice(0,3), target.slice(0,3));
        if (line.some((v,j) => v !== target[j])) total++;
        if (line.some((v,j) => v !== partial[j])) {
          middle++;
          assert.deepEqual(partial, target);
        }
      });
      assert.ok(middle > 0 && middle < total && total < before.guides.length / 5);
    }
  });
}

test('a centre part changes sides gradually and preserves reserved wisps', async () => {
  const { frontLayers } = await import('../../src/character/curtain.mjs');
  function sweep(part) {
    const strokes = Array.from({ length: 160 }, (_, i) => ({
      h: 0.98,
      line: [0.029, 0.052, 0.012 + i * 0.0001, ...Array(54).fill(0)],
    }));
    const active = frontLayers(strokes, { ...actor('Imani'), part, frontLayers: 100 }, new Set([0]));
    assert.ok(!active.has(0));
    assert.ok(strokes.every(s => s.line.every(Number.isFinite)));
    return { strokes, active };
  }
  const left = sweep(-1), right = sweep(1);
  const shared = [...left.active].filter(i => right.active.has(i));
  assert.ok(shared.length > 80 && shared.length > 0.93 * left.active.size);
  for (const i of shared) {
    const jump = left.strokes[i].line.map((v,j) => Math.abs(v - right.strokes[i].line[j]));
    assert.ok(Math.max(...jump) < 0.005);
  }
  for (const part of [-100,100]) sweep(part);
});

for (const [name, tier] of Object.entries(tiers)) {
  test('crown variation preserves follicles and topology at ' + name, () => {
    const a = readPack(Uint8Array.from(gunzipSync(load('face' + tier.face + '.bin.gz'))).buffer);
    const cut = (recipe, crownBreak) => groom(
      { ...recipe, frontLayers: 100, crownBreak }, { ...tier, hairs: Math.min(500, tier.hairs) },
      null, a.pos, a.src);
    const positions = g => g.mesh.geometry.attributes.position.array;
    for (const recipe of [actor('Imani'), actor('Celia')]) {
      const plain = cut(recipe, 0), varied = cut(recipe, 100);
      assert.deepEqual(plain.roots, varied.roots);
      assert.deepEqual(plain.mesh.geometry.index.array, varied.mesh.geometry.index.array);
      const original = positions(plain), next = positions(varied);
      assert.ok(next.every(Number.isFinite));
      assert.ok(next.some((v,i) => Math.abs(v - original[i]) > .0001));
      varied.guides.forEach((line, i) => {
        assert.deepEqual(line.slice(0, 3), plain.guides[i].slice(0, 3));
        assert.deepEqual(line.slice(-3), plain.guides[i].slice(-3));
        assert.ok(line.every((v,j) => Math.abs(v - plain.guides[i][j]) < .012));
      });
    }
    for (const recipe of [actor('Reed'), { ...actor('Celia'), curl: 20 }])
      assert.deepEqual(positions(cut(recipe, 0)), positions(cut(recipe, 100)));
  });
}
