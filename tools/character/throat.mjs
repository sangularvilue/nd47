// Probe the Film skin and collar in Node. Skip browser-only eye and hair
// rendering with the mobile shading options. Read head-local millimetres.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readPack, tiers } from '../../src/character/recipe.mjs';
import { sample } from '../../src/character/performance.mjs';
import { faceRig } from '../../src/character/face.mjs';
import { makeRig } from '../../src/character/rig.mjs';
import { withContour } from '../../src/character/contour.mjs';

const read = path => readFileSync(new URL('../../assets/character/' + path, import.meta.url));
const pack = file => readPack(Uint8Array.from(gunzipSync(read(file + '.bin.gz'))).buffer);
const take = JSON.parse(readFileSync(process.argv[2]));
const a = pack('face0'), outfit = pack('outfit0');
const rows = [1611,1596,1595,1594].map(id => a.src.indexOf(id));
if (rows.includes(-1)) throw Error('Missing centerline');
const report = [];
for (const actor of JSON.parse(read('ages.json')).slice(0, 3)) {
  const r = withContour(actor);
  const rig = makeRig(outfit, r), face = faceRig(r, tiers.mobile, a, null, null);
  let min = Infinity, worst, reversed = 0, held;
  for (let frame = 50; frame < 236; frame++) {
    const t = frame / 24, values = sample(take, t, true);
    face.animate(values, t, rig.pose('Talk', t, values));
    const p = face.mesh.geometry.attributes.position.array;
    const depths = rows.map(i => -1000 * p[3 * i + 1]);
    const step = Math.min(...depths.slice(1).map((y, j) => y - depths[j]));
    if (step < min) { min = step; worst = frame; }
    if (step <= 0) reversed++;
    if (frame === 165) held = depths;
  }
  report.push({ actor:r.name, min, worst, reversed, held });
}
console.log(JSON.stringify(report, null, 2));
if (report.some(r => !(r.min > 0))) process.exitCode = 1;
