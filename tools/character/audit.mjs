// Collision report for the actual skinned garment triangles. Use a spatial hash
// and segment/triangle intersections so nearby layers are not counted as clipping.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Box3, Ray, Vector3 } from 'three';
import { cast, readPack, validate } from '../../src/character/recipe.mjs';
import { makeRig } from '../../src/character/rig.mjs';
import { sample } from '../../src/character/performance.mjs';
const data = (k) => readFileSync(new URL('../../assets/character/' + k, import.meta.url));
const pack = (k) => readPack(Uint8Array.from(gunzipSync(data(k + '.bin.gz'))).buffer);
const body = pack('outfit0'),
  collider = pack('collider'),
  clip = JSON.parse(data('cart.json'));
const recipes =
  process.argv.length > 2 ? process.argv.slice(2).map((f) => validate(JSON.parse(readFileSync(f)))) : cast;
const box = new Box3(),
  ray = new Ray(),
  hit = new Vector3(),
  cell = 0.045;
function cells(vertices, visit) {
  box.setFromPoints(vertices);
  const lo = box.min.multiplyScalar(1 / cell).floor(),
    hi = box.max.multiplyScalar(1 / cell).floor();
  for (let x = lo.x; x <= hi.x; x++)
    for (let y = lo.y; y <= hi.y; y++) for (let z = lo.z; z <= hi.z; z++) visit((x * 256 + y) * 256 + z);
}
function intersects(a, b) {
  for (let i = 0; i < 3; i++) {
    ray.origin.copy(a[i]);
    ray.direction.subVectors(a[(i + 1) % 3], a[i]);
    const length = ray.direction.length();
    ray.direction.normalize();
    if (ray.intersectTriangle(...b, false, hit)) {
      const d = hit.distanceTo(ray.origin);
      if (d > 1e-5 && d < length - 1e-5) return true;
    }
  }
  return false;
}
function collisions(positions, skin) {
  const at = (a, k) => new Vector3().fromArray(a, 3 * k);
  const layers = {},
    grid = new Map();
  let start = 0;
  for (const [name, n] of Object.entries(body.groups)) {
    const triangles = (layers[name] = []);
    for (let j = start; j < start + n; j += 3)
      triangles.push([
        at(positions, body.ix[j]),
        at(positions, body.ix[j + 1]),
        at(positions, body.ix[j + 2]),
      ]);
    start += n;
  }
  const report = {};
  for (const [inner, outer] of [
    ['tee', 'varsity'],
    ['denim', 'varsity'],
    ['denim', 'tee'],
    ['hands', 'sleeves'],
    ['sleeves', 'denim'],
  ]) {
    grid.clear();
    for (const tri of layers[inner])
      cells(tri, (key) => {
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(tri);
      });
    let count = 0;
    for (const tri of layers[outer]) {
      let crosses = false;
      cells(tri, (key) => {
        if (crosses || !grid.has(key)) return;
        for (const q of grid.get(key))
          if (intersects(tri, q) || intersects(q, tri)) {
            crosses = true;
            break;
          }
      });
      count += Number(crosses);
    }
    if (count) report[inner + '/' + outer] = count;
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
  return { crossedTriangles: report, bodyWarnings: warnings };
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
    ...Array.from({ length: 8 }, (_, i) => ['Walk', i / 6]),
  ]) {
    const state = rig.pose(mode, seconds, sample(clip, seconds, false));
    const skin = rig.skin(rest, collider.J, collider.W, new Float32Array(rest.length));
    rows.push({ name: recipe.name, mode, seconds, ...collisions(state.positions, skin) });
  }
}
console.log(JSON.stringify(rows, null, 2));
