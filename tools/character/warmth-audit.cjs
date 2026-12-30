// Serve the checkout on port 4173, then pass the alternate take JSON.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runCache } = require('./browser.cjs');
const baseline = require('../../assets/character/flow-track.json');
const recipes = require('../../assets/character/audition.json');

const fps = 24;
const frames = [124, 130, 136, 141, 145, 154];
const first = frames[0];
const last = frames.at(-1);
const outside = (frame) => frame <= first || frame >= last;

async function audit() {
  assert.ok(process.argv[2], 'Usage: node tools/character/warmth-audit.cjs alternate-track.json');
  const alternate = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  assert.equal(recipes.length, 10, 'Expected ten audition actors');
  assert.ok(recipes.every(({ growth }) => growth === 'Adult'), 'Expected an adult cast');

  // Compare every authored key outside the window, including subframe keys.
  const { tracks: baselineTracks, ...baselineMetadata } = baseline;
  const { tracks: alternateTracks, ...alternateMetadata } = alternate;
  assert.deepEqual(alternateMetadata, baselineMetadata, 'Take metadata changed');
  assert.deepEqual(Object.keys(alternateTracks).sort(), Object.keys(baselineTracks).sort());
  for (const [key, rows] of Object.entries(baselineTracks)) {
    const edited = alternateTracks[key];
    assert.equal(edited.length, rows.length, key);
    for (const [i, row] of rows.entries()) {
      assert.equal(edited[i][0], row[0], key + ' key time changed at row ' + i);
      if (outside(row[0] * fps)) assert.deepEqual(edited[i], row, key + ' changed at ' + row[0] + ' s');
    }
  }

  await runCache(async (page) => {
    const result = await page.evaluate(async ({ baseline, alternate, recipes, fps, frames }) => {
      const { pack } = await import('./src/character/nd47.mjs');
      const { faceRig } = await import('./src/character/face.mjs');
      const { validate, tiers } = await import('./src/character/recipe.mjs');
      const { sample } = await import('./src/character/performance.mjs');
      const asset = await pack('face0');
      const landmarks = {};
      for (const [side, sign, id] of [['L', 1, 6185], ['R', -1, 5680]]) {
        // Outer commissures from smile-motion.py and a fixed scan patch
        // centered on the cheek pad in cheeks.mjs. Count UV splits once.
        const corner = asset.src.indexOf(id);
        if (corner < 0) throw Error('Missing mouth corner ' + id);
        landmarks['corner' + side] = [corner];
        const patch = new Map();
        for (let i = 0; i < asset.src.length; i++) {
          const x = asset.pos[3 * i], y = asset.pos[3 * i + 1], z = asset.pos[3 * i + 2];
          if (asset.src[i] < 11248 && Math.abs(sign * x - 0.048) < 0.016 &&
              Math.abs(y + 0.039) < 0.010 && z > 0.005) patch.set(asset.src[i], i);
        }
        if (!patch.size) throw Error('Missing cheek patch ' + side);
        landmarks['cheek' + side] = [...patch.values()];
      }

      // Sample the lower rim at the same lateral position as the
      // central upper rim. This is local height, not pupil visibility.
      function gap(p, offset) {
        const at = id => 3 * asset.src.indexOf(id + offset);
        const top = at(1539), x = Math.abs(p[top]);
        for (let j = 1523; j > 1508; j--) {
          const a = at(j), b = at(j - 1);
          const lo = Math.abs(p[a]), hi = Math.abs(p[b]);
          if (x >= lo && x <= hi && hi > lo) {
            const lower = p[a+1] + (p[b+1] - p[a+1]) * (x - lo) / (hi - lo);
            return p[top+1] - lower;
          }
        }
        throw Error('Central lid sample outside lower rim');
      }
      const actors = [];
      const round = (n) => +n.toFixed(4);
      for (const recipe of recipes) {
        const actor = faceRig(validate({ ...recipe, maturity: 1 }), tiers.film, asset, null, null);
        const positions = actor.mesh.geometry.attributes.position.array;
        const millimeters = 1000 * actor.head.scale.x;
        const measurements = frames.map((frame) => {
          const t = frame / fps;
          actor.animate(sample(baseline, t), t);
          const original = positions.slice();
          actor.animate(sample(alternate, t), t);
          if (frame === frames[0] || frame === frames.at(-1)) {
            if (positions.some((value, i) => value !== original[i]))
              throw Error(recipe.name + ' changed at boundary frame ' + frame);
          }
          const regions = {};
          for (const [name, vertices] of Object.entries(landmarks)) {
            const sign = name.endsWith('L') ? 1 : -1;
            let squared = 0, outward = 0, up = 0, forward = 0;
            for (const vertex of vertices) {
              const i = vertex * 3;
              const dx = (positions[i] - original[i]) * millimeters;
              const dy = (positions[i + 1] - original[i + 1]) * millimeters;
              const dz = (positions[i + 2] - original[i + 2]) * millimeters;
              if (![dx, dy, dz].every(Number.isFinite)) throw Error('Nonfinite displacement at ' + name);
              squared += dx * dx + dy * dy + dz * dz;
              outward += sign * dx;
              up += dy;
              forward += dz;
            }
            const count = vertices.length;
            regions[name] = {
              rms: round(Math.sqrt(squared / count)),
              outward: round(outward / count),
              up: round(up / count),
              forward: round(forward / count),
            };
          }
          const lidGapMm = {};
          for (const [side, offset] of [['L', 2214], ['R', 0]]) {
            lidGapMm[side] = [original, positions].map(p => round(gap(p, offset) * millimeters));
          }
          return { frame, regions, lidGapMm };
        });
        actor.head.traverse((object) => {
          object.geometry?.dispose();
          for (const material of [object.material].flat()) material?.dispose();
        });
        actors.push({ name: recipe.name, measurements });
      }
      const sourceIds = Object.fromEntries(Object.entries(landmarks).map(([name, vertices]) =>
        [name, vertices.map((vertex) => asset.src[vertex])],
      ));
      return { units: 'mm', space: 'head-local, scaled for actor', sourceIds, actors };
    }, { baseline, alternate, recipes, fps, frames });

    for (const { name, measurements } of result.actors) {
      for (const region of Object.keys(result.sourceIds)) {
        assert.ok(measurements.some(({ regions }) => regions[region].rms > 0), name + ' has no motion in ' + region);
      }
    }
    console.log(JSON.stringify(result, null, 2));
  });
}

audit().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
