// Signed radial separation between the inside top loop of the crew neck
// and the animated head surface. Sampled clearances are in world mm.
const { runCache } = require('./browser.cjs');
runCache(async (page) => {
  const game = process.argv.includes('--game');
  const report = await page.evaluate(
    async ({ game, growth, fits, excerpt }) => {
      const { Ray, Vector3 } = await import('three');
      const { countCrossings } = await import('./tools/character/intersections.mjs');
      const { character, pack, filmTake } = await import('./src/character/nd47.mjs');
      const { cast, growthCast } = await import('./src/character/recipe.mjs');
      const body = await pack(game ? 'outfit1' : 'outfit0'),
        head = await pack(game ? 'face2' : 'face0');
      const edge = Array.from({ length: body.count }, (_, i) => i).filter(
        (i) => Math.abs(body.uv[i * 2 + 1] / 65535 - 0.254375) < 1e-5 && body.knit[2 * i] === 255,
      );
      if (edge.length !== (game ? 29 : 57)) throw Error('Check varsity.v1 crew neck chart');
      const tri = [];
      for (let i = 0; i < head.groups.skin; i += 3) {
        const f = head.ix.slice(i, i + 3);
        if (f.some((k) => head.pos[3 * k + 1] < -0.103 && head.pos[3 * k + 2] < -0.02)) tri.push(f);
      }
      const report = [];
      const people = excerpt ? cast.slice(0, 1) : growth ? growthCast : cast;
      const recipes = fits
        ? people.flatMap((actor) => ['Regular', 'Tailored', 'Loose'].map((fit) => ({ ...actor, fit })))
        : people;
      const clip = excerpt ? await filmTake() : null;
      for (const recipe of recipes) {
        const a = await character(recipe, game ? 'game' : 'film', clip);
        const poses = excerpt
          ? Array.from({ length: 24 }, (_, i) => ['Talk', (110 + i) / 24])
          : [
              ['Talk', 2.63],
              ['Talk', 106 / 24],
              ['Talk', 7.21],
              ['Turn', 0.78],
              ['Sit', 0],
              ['Reach', 0],
              ['Walk', 0.2],
              ['Walk', 0.8],
            ];
        for (const [mode, time] of poses) {
          const state = a.seek(time, mode, true);
          const p = a.actor.mesh.geometry.attributes.position;
          const neck = a.actor.mesh.matrixWorld;
          const vertices = new Map();
          for (const f of tri)
            for (const k of f)
              if (!vertices.has(k))
                vertices.set(k, new Vector3().fromBufferAttribute(p, k).applyMatrix4(neck));
          const rim = edge.map((i) =>
            new Vector3().fromArray(state.positions, 3 * i).applyMatrix4(a.outfit.matrixWorld),
          );
          const center = rim
            .slice(0, -1)
            .reduce((sum, v) => sum.add(v), new Vector3())
            .divideScalar(rim.length - 1);
          const top = new Vector3(0, 1, 0).applyQuaternion(state.collar.orientation);
          const hit = new Vector3();
          const gaps = rim.slice(0, -1).map((v) => {
            const dir = v.clone().sub(center).projectOnPlane(top).normalize();
            const ray = new Ray(v.clone().addScaledVector(dir, -0.04), dir);
            let distance = Infinity;
            for (const [i, j, k] of tri) {
              if (ray.intersectTriangle(vertices.get(i), vertices.get(j), vertices.get(k), false, hit))
                distance = Math.min(distance, hit.distanceTo(ray.origin));
            }
            if (!Number.isFinite(distance)) return null;
            return Math.round(1000 * (0.04 - distance) * 10) / 10;
          });
          const measured = gaps.filter((v) => v !== null);
          const skin = tri.map((f) => Array.from(f, (k) => vertices.get(k)));
          const crossings = {};
          let start = body.groups.hands;
          for (const name of ['tee', 'varsity']) {
            const layer = [];
            for (let j = start; j < start + body.groups[name]; j += 3) {
              const ids = body.ix.slice(j, j + 3);
              if (ids.some((i) => body.drape[3 * i + 1] > 1.3 * 12000))
                layer.push(
                  Array.from(ids, (i) =>
                    new Vector3().fromArray(state.positions, 3 * i).applyMatrix4(a.outfit.matrixWorld),
                  ),
                );
            }
            start += body.groups[name];
            crossings[name] = countCrossings(skin, layer).length;
          }
          report.push({
            crossings,
            name: recipe.name,
            ...(fits && { fit: recipe.fit }),
            ...(excerpt && { frame: Math.round(time * 24) }),
            mode,
            time,
            hits: measured.length,
            min: Math.min(...measured),
            max: Math.max(...measured),
            front: game ? gaps.slice(12, 17) : gaps.slice(24, 33),
            rear: gaps[0],
          });
        }
        a.dispose();
      }
      return report;
    },
    {
      game,
      growth: process.argv.includes('--growth'),
      fits: process.argv.includes('--fits'),
      excerpt: process.argv.includes('--excerpt'),
    },
  );
  console.log(JSON.stringify(report, null, 2));
  for (const row of report)
    if (
      row.hits !== (game ? 28 : 56) ||
      row.min < 0 ||
      row.max > 12 ||
      row.crossings.tee ||
      row.crossings.varsity
    )
      throw Error('Check inner tee clearance ' + JSON.stringify(row));
});
