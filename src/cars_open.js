// The same pickup with its tailgate down, the same SUV with its hatch up: the panel's triangles are taken out of the model and turned about their hinge.
// The SUV gets a dark load space behind it. One more draw per model and level, and only where such cars are asked for.
import * as THREE from 'three';
const DOOR = {
  pickup: { in: (x, y, z) => z < -2.50 && y > 0.66 && y < 1.27 && Math.abs(x) < 0.775, at: [0.70, -2.55], turn: (y, z) => [0.70 + (z + 2.55), -2.55 - (y - 0.70)], n: (y, z) => [z, -y] },
  suv: { in: (x, y, z) => z < -1.99 && y > 0.74 && y < 1.66 && Math.abs(x) < 0.73, at: [1.62, -2.02], turn: (y, z) => { const c = Math.cos(1.75), s = Math.sin(1.75), a = y - 1.62, b = z + 2.02; return [1.62 + a * c - b * s, -2.02 + a * s + b * c]; }, n: (y, z) => { const c = Math.cos(1.75), s = Math.sin(1.75); return [y * c - z * s, y * s + z * c]; }, box: [0.68, 0.72, 1.60, -2.24, -0.95] },
};
export const canOpen = (name) => !!DOOR[name];
export function openCar(car) {
  const D = DOOR[car.name], A = car.attrs, P = Array.from(A.position.array), N = Array.from(A.normal.array), U = Array.from(A.uv.array), K = Array.from(A.aKind.array), us = A.uv.itemSize, ks = A.aKind.itemSize, src = A.position.array;
  const copy = new Map(), moved = (i) => { let j = copy.get(i); if (j == null) { j = P.length / 3; copy.set(i, j); const [y, z] = D.turn(src[i * 3 + 1], src[i * 3 + 2]), [ny, nz] = D.n(N[i * 4 + 1], N[i * 4 + 2]); P.push(src[i * 3], y, z); N.push(N[i * 4], Math.round(ny), Math.round(nz), N[i * 4 + 3]); for (let c = 0; c < us; c++) U.push(U[i * us + c]); for (let c = 0; c < ks; c++) K.push(K[i * ks + c]); } return j; };
  const lods = car.lods.map((ix, l) => { const o = []; for (let t = 0; t < ix.length; t += 3) { const v = [ix[t], ix[t + 1], ix[t + 2]]; if (l < 3 && v.every((i) => D.in(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]))) o.push(...v.map(moved)); else o.push(...v); } return o; });
  if (D.box) { let low = 0; for (let i = 1; i < src.length / 3; i++) if (N[i * 4 + 1] < -90 && (src[i * 3 + 1] > 0.15) && src[i * 3 + 1] < src[low * 3 + 1] + (N[low * 4 + 1] < -90 ? 0 : 9)) low = i; // underside: as dark as it gets
    const [w, y0, y1, z0, z1] = D.box, face = (q, n) => { const b = P.length / 3; for (const v of q) { P.push(...v); N.push(...n.map((e) => e * 127), 0); for (let c = 0; c < us; c++) U.push(U[low * us + c]); K.push(0); } for (const L of lods.slice(0, 3)) L.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    face([[-w, y0, z0], [w, y0, z0], [w, y0, z1], [-w, y0, z1]].reverse(), [0, 1, 0]); face([[-w, y1, z0], [w, y1, z0], [w, y1, z1], [-w, y1, z1]], [0, -1, 0]); face([[-w, y0, z1], [w, y0, z1], [w, y1, z1], [-w, y1, z1]].reverse(), [0, 0, -1]); face([[-w, y0, z0], [-w, y0, z1], [-w, y1, z1], [-w, y1, z0]].reverse(), [1, 0, 0]); face([[w, y0, z0], [w, y0, z1], [w, y1, z1], [w, y1, z0]], [-1, 0, 0]); }
  const Ix = P.length / 3 > 65535 ? Uint32Array : Uint16Array, size = [...car.size];
  return { ...car, name: car.name + 'Open', size, lods: lods.map((l) => new Ix(l)), attrs: { position: new THREE.BufferAttribute(new Float32Array(P), 3), normal: new THREE.BufferAttribute(new Int8Array(N), 4, true), uv: new THREE.BufferAttribute(new A.uv.array.constructor(U), us, true), aKind: new THREE.BufferAttribute(new Uint8Array(K), ks) } };
}
