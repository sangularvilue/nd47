// Test the actual mobile hair shell against crown samples in head-local metres.
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from 'three';
import { cast, styles } from '../../src/character/recipe.mjs';
import { character } from '../../src/character/nd47.mjs';

globalThis.fetch = async (url) => new Response(readFileSync(url));
const centre = new Vector3(0, 0.004, -0.074);
const results = [];
for (const r of cast) {
  for (const style of Object.values(styles)) {
    const actor = await character({ ...r, ...style }, 'mobile');

    const { mesh, hair } = actor.actor;
    const p = mesh.geometry.attributes.position;
    const shell = hair.mesh.clone();
    shell.updateMatrixWorld(true);
    const rays = [];
    for (let frame = 0; frame < 16; frame++) {
      actor.seek(frame / 12, 'Walk', true);
      for (let i = 0; i < p.count; i++) {
        const v = new Vector3().fromBufferAttribute(p, i).sub(centre);
        if (v.y < 0.07) continue;
        const distance = v.length();
        const hits = new Raycaster(centre, v.normalize()).intersectObject(shell, false);
        rays.push(hits.length ? Math.max(...hits.map((h) => h.distance - distance)) * 1000 : null);
      }
    }
    const covered = rays.filter((x) => x !== null);
    results.push({
      who: r.name,
      cut: style.cut,
      samples: rays.length,
      uncovered: rays.length - covered.length,
      inside: covered.filter((x) => x < 0).length,
      minMm: Math.round(Math.min(...covered) * 100) / 100,
    });
    actor.dispose();
  }
}
const bad = results.filter((r) => r.inside || r.uncovered);
console.log(
  JSON.stringify(
    {
      mode: 'Walk',
      fps: 12,
      frames: 16,
      region: 'above 70 mm from the scalp centre',
      samples: results.reduce((n, r) => n + r.samples, 0),
      combinations: results.length,
      minimumMm: Math.min(...results.map((r) => r.minMm)),
      failed: bad.length,
      issues: bad,
    },
    null,
    2,
  ),
);
if (bad.length) process.exitCode = 1;
