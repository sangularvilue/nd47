// Collision report for the actual skinned garment triangles. Use a spatial hash
// and segment/triangle intersections so nearby layers are not counted as clipping.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Triangle, Vector3 } from 'three';
import { cells, ray, hit, countCrossings } from './intersections.mjs';
import { cast, readPack, validate } from '../../src/character/recipe.mjs';
import { makeRig } from '../../src/character/rig.mjs';
import { sample } from '../../src/character/performance.mjs';
const data = (k) => readFileSync(new URL('../../assets/character/' + k, import.meta.url));
const pack = (k) => readPack(Uint8Array.from(gunzipSync(data(k + '.bin.gz'))).buffer);
const body = pack('outfit0'),
  collider = pack('collider'),
  clip = JSON.parse(data('cart.json'));
const regions = process.argv.includes('--regions');
const dense = process.argv.includes('--dense');
const allPairs = process.argv.includes('--check');
const strict = allPairs || process.argv.includes('--check-torso');
const files = process.argv
  .slice(2)
  .filter((f) => !['--regions', '--dense', '--check-torso', '--check'].includes(f));
const recipes = files.length ? files.map((f) => validate(JSON.parse(readFileSync(f)))) : cast;

// Locate a crossing in the rest drape, so a seated pose, a tall character
// and a child use the same garment coordinates. Units of drape are 1/12000 m.
function restPoint(tri, hit) {
  const weights = Triangle.getBarycoord(hit, ...tri, new Vector3());
  if (!weights) throw Error('Degenerate outer triangle at contact');
  const point = new Vector3();
  for (let i = 0; i < 3; ++i) {
    const index = body.ix[tri.offset + i];
    point.addScaledVector(new Vector3().fromArray(body.drape, 3 * index), weights.getComponent(i) / 12);
  }
  return point;
}
function collisions(positions, skin) {
  const at = (a, k) => new Vector3().fromArray(a, 3 * k);
  const layers = {},
    grid = new Map();
  let start = 0;
  for (const [name, n] of Object.entries(body.groups)) {
    const triangles = (layers[name] = []);
    for (let j = start; j < start + n; j += 3) {
      const tri = [at(positions, body.ix[j]), at(positions, body.ix[j + 1]), at(positions, body.ix[j + 2])];
      if (regions) tri.offset = j;
      triangles.push(tri);
    }
    start += n;
  }
  const report = {},
    contacts = {};
  for (const [inner, outer] of [
    ['tee', 'varsity'],
    ['denim', 'varsity'],
    ['denim', 'tee'],
    ['hands', 'sleeves'],
    ['sleeves', 'denim'],
    ['hands', 'denim'],
  ]) {
    const pair = inner + '/' + outer;
    const locate = (outerTri, innerTri, hit) => {
      const p = restPoint(outerTri, hit);
      (contacts[pair] ??= []).push([
        outerTri.offset / 3,
        innerTri.offset / 3,
        ...p.toArray().map(Math.round),
      ]);
    };
    const count = countCrossings(layers[inner], layers[outer], regions ? locate : undefined).length;
    if (count) report[pair] = count;
  }
  // Body samples are a separate one-sided proximity warning. Open edges, folds
  // and hidden surfaces can trigger these. Do not treat the count as proof.
  grid.clear();
  for (let i = 0; i < skin.length / 3; i++) {
    const p = at(skin, i);
    cells([p], (key) => {
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(p);
    });
  }
  const normal = new Vector3(),
    edge = new Vector3(),
    warnings = {};
  for (const name of ['tee', 'denim', 'varsity', 'sleeves']) {
    const flagged = new Set();
    for (const tri of layers[name]) {
      normal.subVectors(tri[1], tri[0]).cross(edge.subVectors(tri[2], tri[0])).normalize();
      cells([...tri, ...tri.map((p) => p.clone().addScaledVector(normal, 0.014))], (key) => {
        for (const p of grid.get(key) || []) {
          ray.origin.copy(p);
          ray.direction.copy(normal).negate();
          if (ray.intersectTriangle(...tri, false, hit)) {
            const d = hit.distanceTo(p);
            if (d > 0.002 && d < 0.014) flagged.add(p);
          }
        }
      });
    }
    if (flagged.size) warnings[name] = flagged.size;
  }
  return { crossedTriangles: report, bodyWarnings: warnings, contacts: regions ? contacts : undefined };
}
const rows = [];
for (const recipe of recipes) {
  const rig = makeRig(body, recipe),
    rest = rig.fitSurface(collider.pos, collider.J, collider.W);
  for (const [mode, seconds] of [
    ['Stand', 0],
    ['Reach', 0],
    ['Sit', 0],
    ['Turn', 0.78],
    ...Array.from({ length: dense ? 32 : 8 }, (_, i) => ['Walk', i / (dense ? 24 : 6)]),
  ]) {
    const state = rig.pose(mode, seconds, sample(clip, seconds, false));
    const skin = rig.skin(rest, collider.J, collider.W, new Float32Array(rest.length));
    rows.push({ name: recipe.name, mode, seconds, ...collisions(state.positions, skin) });
  }
}
console.log(JSON.stringify(rows, null, 2));

if (strict) {
  for (const row of rows) {
    for (const pair of allPairs
      ? Object.keys(row.crossedTriangles)
      : ['tee/varsity', 'denim/varsity', 'denim/tee']) {
      if (row.crossedTriangles[pair])
        throw Error(
          [row.name, row.mode, row.seconds, pair, row.crossedTriangles[pair] + ' crossed triangles'].join(
            ' ',
          ),
        );
    }
  }
}
