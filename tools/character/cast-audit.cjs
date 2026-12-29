// Serve the checkout on port 4173 before running this audit.
// The signed gaps use the same film landmarks as measure.py.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runCache } = require('./browser.cjs');

const assets = resolve(__dirname, '../../assets/character');
const load = (name) => JSON.parse(readFileSync(resolve(assets, name)));
const ages = process.argv.includes('--ages');
const recipes = load(ages ? 'ages.json' : 'audition.json');
if (process.argv.includes('--mature')) {
  assert.ok(!ages, 'Use --mature with the adult audition');
  for (const recipe of recipes) recipe.maturity = 1;
}
const take = process.argv.includes('--story') ? 'story' : process.argv.includes('--quiet') ? 'quiet' : 'audition';
const clip = load(take + '-track.json');
const fps = 24;
const closures = clip.phones.flatMap(([start, end, phone]) =>
  /^[BMP]$/.test(phone) ? [{ frame: Math.round((start + end) * fps / 2), phone }] : [],
);
const blinks = clip.delivery.blinks.map((second) => Math.round(second * fps));
const frames = [...new Set([
  0, Math.ceil(clip.duration * fps) - 1,
  ...Array.from({ length: 24 }, (_, i) => 110 + i),
  ...closures.map(({ frame }) => frame),
  ...blinks.flatMap((frame) => [frame - 4, frame, frame + 5]),
])].sort((a, b) => a - b);

async function audit() {
  assert.equal(recipes.length, 10, 'Expected ten audition recipes');
  assert.equal(new Set(recipes.map(({ name }) => name)).size, recipes.length, 'Duplicate actor names');
  assert.equal(new Set(recipes.map(({ identity }) => identity)).size, recipes.length, 'Duplicate face identities');
  for (const { name, growth, age } of recipes) {
    if (!ages) assert.equal(growth, 'Adult', name);
    else if (growth !== 'Adult') assert.equal(age, 0, name);
  }
  const actors = [];
  await runCache(async (page) => {
    for (const recipe of recipes) {
      const report = await page.evaluate(async ({ recipe, clip, frames, fps, closures, blinks }) => {
        const { character, pack } = await import('./src/character/nd47.mjs');
        const { src, pos } = await pack('face0');
        const actor = await character(recipe, 'film', clip);
        try {
          const vertex = (id) => {
            const i = src.indexOf(id);
            if (i < 0) throw Error('Missing film landmark ' + id);
            return i;
          };
          const pairs = [
            [5533, 5517], [6216, 6470], [5711, 5966],
            [3751, 3732], [3756, 3725], [1542, 1511], [1537, 1518],
          ].map((pair) => pair.map(vertex));
          const neck = Array.from(src.keys()).filter((i) => src[i] < 11248 && pos[3 * i + 1] < -0.135);
          if (!neck.length) throw Error('Missing neck vertices');
          const xyz = actor.actor.mesh.geometry.attributes.position.array;
          const samples = new Map();
          // Compare the same surface vertices in the moving collar frame.
          // A rigid extension of the jaw would drag the entire neck with it.
          const local = actor.actor.head.position.clone();
          const inverse = actor.actor.head.quaternion.clone();
          const reference = new Map();
          let maxBase = 0, maxThroat = 0, maxAngle = 0, firstRotation;
          const headScale = actor.actor.head.scale.x;
          let neckDepthMin = Infinity;
          let neckDepthMax = -Infinity;
          for (const frame of frames) {
            const state = actor.seek(frame / fps, 'Talk', true);
            if (!xyz.every(Number.isFinite)) throw Error('Nonfinite face or neck mesh at frame ' + frame);
            if (![...state.collar.origin.toArray(), ...state.collar.orientation.toArray(),
              ...actor.actor.mesh.matrixWorld.elements].every(Number.isFinite))
              throw Error('Nonfinite head or collar transform at frame ' + frame);
            inverse.copy(state.collar.orientation).invert();
            const relative = inverse.clone().multiply(state.rotation);
            firstRotation ??= relative.clone();
            maxAngle = Math.max(maxAngle, firstRotation.angleTo(relative));
            for (const i of neck) {
              local.fromArray(xyz, 3 * i).multiplyScalar(headScale).applyQuaternion(state.rotation)
                .add(state.eye).sub(state.collar.origin).applyQuaternion(inverse);
              if (!frame) reference.set(i, local.clone());
              const start = reference.get(i);
              const delta = start.distanceTo(local) * 1000 * state.height;
              if (start.y < 0.001) maxBase = Math.max(maxBase, delta);
              if (start.z > 0.035 && start.y > 0.015 && start.y < 0.055)
                maxThroat = Math.max(maxThroat, delta);
              neckDepthMin = Math.min(neckDepthMin, xyz[i * 3 + 1]);
              neckDepthMax = Math.max(neckDepthMax, xyz[i * 3 + 1]);
            }
            const [center, left, right, leftA, leftB, rightA, rightB] = pairs.map(([upper, lower]) =>
              (xyz[upper * 3 + 1] - xyz[lower * 3 + 1]) * 1000,
            );
            samples.set(frame, { lips: [center, left, right], eyes: [(leftA + leftB) / 2, (rightA + rightB) / 2] });
          }
          const round = (value) => +value.toFixed(3);
          return {
            name: actor.recipe.name,
            identity: actor.recipe.identity,
            closures: closures.map(({ frame, phone }) => ({ frame, phone, gapsMm: samples.get(frame).lips.map(round) })),
            blinks: blinks.map((frame) => ({
              frame,
              beforeMm: samples.get(frame - 4).eyes.map(round),
              atMm: samples.get(frame).eyes.map(round),
              afterMm: samples.get(frame + 5).eyes.map(round),
            })),
            openVowel: { frame: 115, gapsMm: samples.get(115).lips.map(round) },
            neck: {
              finite: true,
              vertices: neck.length,
              maxHeadAngleDeg: round(maxAngle * 180 / Math.PI),
              maxBaseDisplacementMm: round(maxBase),
              maxThroatDisplacementMm: round(maxThroat),
              yExtentMm: [round(neckDepthMin * 1000), round(neckDepthMax * 1000)],
            },
          };
        } finally {
          actor.dispose();
        }
      }, { recipe, clip, frames, fps, closures, blinks });
      actors.push(report);
    }
  });
  console.log(JSON.stringify({
    fps, frames, lipGapOrder: ['center', 'left', 'right'], lidGapOrder: ['left', 'right'], actors,
  }, null, 2));
  // These checks detect failed transfer at shared landmarks. They do not
  // measure the interior visible from a particular camera.
  for (const actor of actors) {
    assert.ok(actor.neck.maxHeadAngleDeg > 1 && actor.neck.maxThroatDisplacementMm > 0,
      actor.name + ' has a static neck or head');
    assert.ok(actor.openVowel.gapsMm[0] > 4, actor.name + ' open vowel did not articulate');
    for (const { frame, phone, gapsMm } of actor.closures) {
      assert.ok(gapsMm[0] <= 0.5, actor.name + ' ' + phone + ' center gap at frame ' + frame);
    }
    for (const { frame, atMm, beforeMm, afterMm } of actor.blinks) {
      for (const side of [0, 1]) {
        assert.ok(
          atMm[side] < 0.5 * Math.min(beforeMm[side], afterMm[side]),
          actor.name + ' blink gap at frame ' + frame + ', eye ' + side,
        );
      }
    }
  }
}

audit().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
