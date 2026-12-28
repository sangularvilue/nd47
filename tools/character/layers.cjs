// Compare the same triangles at the collar across a rig change. The skin
// clearance audit lives in neckline.cjs. This tests cloth against cloth.
const { runCache } = require('./browser.cjs');
const { execFileSync } = require('node:child_process');
const { resolve } = require('node:path');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');

runCache(async (page) => {
  const base = '3e5850e';
  const file = 'src/character/rig.mjs';
  const root = resolve(__dirname, '../..');
  const game = process.argv.includes('--game');
  const current = readFileSync(resolve(root, file));
  const previous = execFileSync('git', ['show', base + ':' + file], { cwd: root });
  const result = {
    base,
    tier: game ? 'game' : 'film',
    rigSha256: createHash('sha256').update(current).digest('hex'),
    unit: 'distinct varsity triangles crossing tee triangles at the collar',
  };
  let source = previous;
  await page.route('**/src/character/rig.mjs', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: source }),
  );
  async function audit() {
    return page.evaluate(async (game) => {
      const { Vector3 } = await import('three');
      const { countCrossings } = await import('./tools/character/intersections.mjs');
      const { makeRig } = await import('./src/character/rig.mjs');
      const { sample } = await import('./src/character/performance.mjs');
      const { narration, filmTake, pack } = await import('./src/character/nd47.mjs');
      const { cast } = await import('./src/character/recipe.mjs');
      const body = await pack(game ? 'outfit1' : 'outfit0');
      const voice = await narration();
      const settled = await filmTake();
      // Use the neutral drape, independent of pose, height and rig edits.
      // Follow the sloped cut to include the low placket and higher nape.
      function nearCollar(i) {
        const x = body.drape[3 * i] / 12000;
        const y = body.drape[3 * i + 1] / 12000;
        const z = body.drape[3 * i + 2] / 12000;
        return Math.hypot(x, z - 0.02) < 0.135 && y + 0.39 * z > 1.44;
      }
      const layers = {};
      let offset = body.groups.hands;
      for (const name of ['tee', 'varsity']) {
        const triangles = [];
        for (let j = 0; j < body.groups[name]; j += 3) {
          const ids = body.ix.subarray(offset + j, offset + j + 3);
          if (ids.some(nearCollar)) triangles.push({ id: j / 3, ids });
        }
        if (!triangles.length) throw Error('Missing neckline triangles for ' + name);
        layers[name] = triangles;
        offset += body.groups[name];
      }
      const poses = [];
      for (const recipe of cast.flatMap((actor) =>
        ['Regular', 'Tailored', 'Loose'].map((fit) => ({ ...actor, fit })),
      )) {
        const rig = makeRig(body, recipe);
        for (const [mode, time, track = voice] of [
          ['Talk', 2.63],
          ['Talk', 106 / 24],
          ['Talk', 7.21],
          ['Turn', 0.78],
          ['Sit', 0],
          ['Reach', 0],
          ['Walk', 0.2],
          ['Walk', 0.8],
          ['Talk', 132 / 24, settled],
        ]) {
          const state = rig.pose(mode, time, sample(track, time, mode === 'Talk'));
          const verts = ({ ids }) =>
            Array.from(ids, (i) =>
              new Vector3().fromArray(state.positions, 3 * i).multiplyScalar(state.height),
            );
          const tee = layers.tee.map(verts);
          const varsity = layers.varsity.map(verts);
          const hits = countCrossings(tee, varsity);
          const ids = hits.map((tri) => layers.varsity[varsity.indexOf(tri)].id);
          poses.push({
            name: recipe.name,
            fit: recipe.fit,
            mode,
            time,
            take: track === settled ? 'Settled' : mode,
            ids,
          });
        }
      }
      return { tee: layers.tee.length, varsity: layers.varsity.length, poses };
    }, game);
  }
  const before = await audit();
  source = current;
  await page.reload();
  const after = await audit();
  result.triangles = { tee: before.tee, varsity: before.varsity };
  result.poses = after.poses.map(({ ids, ...pose }, i) => {
    const earlier = before.poses[i].ids;
    return { ...pose, before: earlier, after: ids, added: ids.filter((id) => !earlier.includes(id)) };
  });
  const total = (key) => result.poses.reduce((sum, pose) => sum + pose[key].length, 0);
  result.counts = { before: total('before'), after: total('after'), added: total('added') };
  console.log(JSON.stringify(result, null, 2));
  if (result.counts.added) process.exitCode = 1;
});
