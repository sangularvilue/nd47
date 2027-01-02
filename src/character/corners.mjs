import { Matrix3, Vector3 } from 'three';

// The two turns of the ICT oral commissure contain short, nearly coincident
// edges. Preserve their scan offsets under the local motion of the lip tissue.
// Each side gets its own affine displacement fit. No previous frame is needed.
function bind(asset, landmarks) {
  const { src, ix, pos } = asset;
  const distance = new Uint8Array(src.length).fill(6);
  for (const id of landmarks) {
    const i = src.indexOf(id);
    if (i < 0) throw Error('Missing ICT mouth corner ' + id);
    distance[i] = 0;
  }
  // Expand by topology, never Euclidean distance across the open mouth.
  for (let ring = 1; ring < 6; ring++) {
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t], b = ix[t + 1], c = ix[t + 2];
      if (Math.min(distance[a], distance[b], distance[c]) >= ring) continue;
      for (const i of [a, b, c]) distance[i] = Math.min(distance[i], ring);
    }
  }
  const points = [];
  const center = new Vector3();
  for (let i = 0; i < src.length; i++) {
    if (distance[i] === 6) continue;
    const local = new Vector3().fromArray(pos, 3 * i).multiplyScalar(1000);
    center.add(local);
    points.push({ k: 3 * i, local, weight: 0.9 * (1 - distance[i] / 6) ** 1.6 });
  }
  center.divideScalar(points.length);
  // Fit in mm, with 0.75 mm² ridge regularization on the gradient only.
  // This keeps translations exact even in a nearly planar patch.
  const gram = new Matrix3().multiplyScalar(0.75);
  for (const { local } of points) {
    const { x, y, z } = local.sub(center);
    const e = gram.elements;
    e[0] += x*x; e[1] += x*y; e[2] += x*z;
    e[3] += y*x; e[4] += y*y; e[5] += y*z;
    e[6] += z*x; e[7] += z*y; e[8] += z*z;
  }
  gram.invert();
  for (const point of points) point.coeff = point.local.clone().applyMatrix3(gram);
  return (p, gain) => {
    for (let axis = 0; axis < 3; axis++) {
      let mean = 0, dx = 0, dy = 0, dz = 0;
      for (const { k, coeff } of points) {
        const d = p[k + axis] - pos[k + axis];
        mean += d;
        dx += coeff.x * d;
        dy += coeff.y * d;
        dz += coeff.z * d;
      }
      mean /= points.length;
      for (const { k, local, weight } of points) {
        const j = k + axis;
        const fit = mean + local.x * dx + local.y * dy + local.z * dz;
        p[j] += gain * weight * (fit - (p[j] - pos[j]));
      }
    }
  };
}

export function cornerRig(asset) {
  const right = bind(asset, [5674, 5700, 5702, 5727, 5728]);
  const left = bind(asset, [6179, 6205, 6207, 6232, 6233]);
  return (positions, amount) => {
    if (!amount) return;
    right(positions, amount / 100);
    left(positions, amount / 100);
  };
}
