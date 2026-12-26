import { Box3, Ray, Vector3 } from 'three';
const box = new Box3();
export const ray = new Ray(),
  hit = new Vector3(),
  cell = 0.02;
export function cells(vertices, visit) {
  box.setFromPoints(vertices);
  const lo = box.min.multiplyScalar(1 / cell).floor(),
    hi = box.max.multiplyScalar(1 / cell).floor();
  for (let x = lo.x; x <= hi.x; x++)
    for (let y = lo.y; y <= hi.y; y++) for (let z = lo.z; z <= hi.z; z++) visit((x * 256 + y) * 256 + z);
}
export function intersects(a, b) {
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

export function countCrossings(inner, outer, visit) {
  const grid = new Map();
  for (const tri of inner)
    cells(tri, (key) => {
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(tri);
    });
  const crossed = [];
  for (const tri of outer) {
    let crosses = false;
    cells(tri, (key) => {
      if (crosses || !grid.has(key)) return;
      for (const q of grid.get(key))
        if (intersects(tri, q) || intersects(q, tri)) {
          // One example per crossed outer triangle. hit is shared scratch
          // storage, so readers needing the point later must copy it.
          visit?.(tri, q, hit);
          crosses = true;
          break;
        }
    });
    if (crosses) crossed.push(tri);
  }
  return crossed;
}
