// Serve the checkout on port 4173 for the cache-only browser session.
import test from 'node:test';
import assert from 'node:assert/strict';
import browser from './browser.cjs';

test('signed contour sliders shape the face and preserve eye, dental and jaw motion', async () => {
  await browser.runCache(async (page) => {
    const results = await page.evaluate(async () => {
      const { pack } = await import('./src/character/nd47.mjs');
      const { faceRig } = await import('./src/character/face.mjs');
      const { tiers, validate } = await import('./src/character/recipe.mjs');
      const [recipe] = await (await fetch('./assets/character/audition.json')).json();
      const controls = ['cheekVolume', 'chinDepth', 'noseWidth'];
      for (const control of controls) delete recipe[control];
      const zero = Object.fromEntries(controls.map((control) => [control, 0]));
      const defaults = validate(recipe);
      const invalid = {};
      for (const control of controls) {
        invalid[control] = [-101, 101, '50', NaN].every((value) => {
          try {
            validate({ ...recipe, [control]: value });
            return false;
          } catch {
            return true;
          }
        });
      }

      const results = [];
      for (const tier of [tiers.film, tiers.studio]) {
        const asset = await pack('face' + tier.face);
        const protectedVertices = new Set();
        let start = 0;
        for (const [name, count] of Object.entries(asset.groups)) {
          if (['teeth', 'eyes', 'iris', 'lashes'].includes(name)) {
            for (const index of asset.ix.subarray(start, start + count)) protectedVertices.add(index);
          }
          start += count;
        }
        for (const [index, source] of asset.src.entries()) {
          const right = source % 2214;
          if ((source < 4428 && ((right >= 1508 && right <= 1523) ||
              (right >= 1533 && right <= 1545))) || (source >= 13294 && source < 14062)) {
            protectedVertices.add(index);
          }
        }

        function readPose(overrides) {
          const actor = faceRig(validate({ ...recipe, ...overrides }), tier, asset, null, null);
          const positions = actor.mesh.geometry.attributes.position.array;
          actor.animate({ gazeX: 0, gazeY: 0 }, 0);
          const rest = positions.slice();
          actor.animate({ gazeX: 0.1, gazeY: 0.04, jawOpen: 0.65, eyeBlink_L: 0.7 }, 1 / 24);
          const motion = positions.slice();
          actor.head.traverse((object) => {
            object.geometry?.dispose();
            for (const material of [object.material].flat()) material?.dispose();
          });
          return { rest, motion };
        }

        const baseline = readPose({});
        const explicit = readPose(zero);
        const same = (a, b) => a.every((value, i) => value === b[i]);
        const defaultGeometry = same(baseline.rest, explicit.rest) &&
          same(baseline.motion, explicit.motion);
        for (const control of controls) {
          const plus = readPose({ [control]: 100 });
          const minus = readPose({ [control]: -100 });
          let positive = 0, negative = 0, opposed = 0, jawMotion = 0;
          let contacts = true;
          for (let k = 0; k < baseline.rest.length; k++) {
            const p = plus.rest[k] - baseline.rest[k];
            const n = minus.rest[k] - baseline.rest[k];
            positive = Math.max(positive, Math.abs(p));
            negative = Math.max(negative, Math.abs(n));
            opposed = Math.max(opposed, -p * n);
            if ((k % 3) === 1 && asset.pos[k] < -0.065) {
              jawMotion = Math.max(jawMotion, Math.abs(plus.motion[k] - plus.rest[k]));
            }
            if (protectedVertices.has(Math.floor(k / 3))) {
              contacts &&= [plus, minus].every(({ rest, motion }) =>
                rest[k] === baseline.rest[k] && motion[k] === baseline.motion[k]);
            }
          }
          results.push({
            face: tier.face, control, defaultValue: defaults[control], invalid: invalid[control],
            defaultGeometry, protectedCount: protectedVertices.size,
            positive, negative, opposed, contacts, jawMotion,
          });
        }
      }
      return results;
    });

    for (const result of results) {
      const label = result.control + ' at face LOD ' + result.face;
      assert.equal(result.defaultValue, 0, label);
      assert.equal(result.invalid, true, label);
      assert.equal(result.defaultGeometry, true, label);
      assert.ok(result.protectedCount > 0, label);
      assert.ok(result.positive > 0.0005 && result.negative > 0.0005, label);
      assert.ok(result.opposed > 0.0005 ** 2, label);
      assert.equal(result.contacts, true, label);
      assert.ok(result.jawMotion > 0.001, label);
    }
  });
});
