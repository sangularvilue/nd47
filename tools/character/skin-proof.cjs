// Compare matching head studies before the Cycles render. Run on exported folders.
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join } = require('node:path');
const assert = require('node:assert/strict');
function inspect(dir) {
  const read = (name) => readFileSync(join(dir, name));
  const scene = JSON.parse(read('scene.json'));
  const skin = scene.meshes.find((m) => m.name === 'head').mats[0];
  const { age, wisps = 0, separation = 0, maturity = 0, cheekDetail = 0, ...recipe } = scene.recipe;
  scene.recipe = { ...recipe, wisps, separation, cheekDetail, maturity };
  const hash = (data) => createHash('sha256').update(data).digest('hex');
  const files = readdirSync(dir)
    .filter((f) => /\.(png|bin)$/.test(f))
    .sort();
  const inputs = Object.fromEntries(files.map((f) => [f, hash(read(f))]));
  const maps = { color: inputs[skin.map], normal: inputs[skin.normal] };
  assert.ok(maps.color && maps.normal);
  delete inputs[skin.map];
  delete inputs[skin.normal];
  return { age, maps, shared: { scene: hash(JSON.stringify(scene)), ...inputs } };
}
const [before, after, stronger] = process.argv.slice(2).map(inspect);
assert.equal(before.age, after.age);
assert.ok(stronger.age > after.age);
const { shared } = before;
const takes = [before, after, stronger].map(({ age, maps, shared: current }) => {
  assert.deepEqual(shared, current);
  return { age, maps };
});
for (const key of ['color', 'normal']) assert.equal(new Set(takes.map((t) => t.maps[key])).size, 3);
console.log(JSON.stringify({ shared, takes }, null, 2));
