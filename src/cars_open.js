// The same pickup with its tailgate down (the SUV's hatch: openGate in src/cars_near.js): the panel's triangles are taken out of the model and turned about their hinge.
// One more draw per model and level, and only where such cars are asked for.
import * as THREE from 'three';
const DOOR = {
  pickup: { in: (x, y, z) => z < -2.50 && y > 0.66 && y < 1.27 && Math.abs(x) < 0.775, at: [0.70, -2.55], turn: (y, z) => [0.70 + (z + 2.55), -2.55 - (y - 0.70)], n: (y, z) => [z, -y] },
};
export const canOpen = (name) => !!DOOR[name];
export function openCar(car) {
  const D = DOOR[car.name], A = car.attrs, P = Array.from(A.position.array), N = Array.from(A.normal.array), U = Array.from(A.uv.array), K = Array.from(A.aKind.array), us = A.uv.itemSize, ks = A.aKind.itemSize, src = A.position.array;
  const copy = new Map(), moved = (i) => { let j = copy.get(i); if (j == null) { j = P.length / 3; copy.set(i, j); const [y, z] = D.turn(src[i * 3 + 1], src[i * 3 + 2]), [ny, nz] = D.n(N[i * 4 + 1], N[i * 4 + 2]); P.push(src[i * 3], y, z); N.push(N[i * 4], Math.round(ny), Math.round(nz), N[i * 4 + 3]); for (let c = 0; c < us; c++) U.push(U[i * us + c]); for (let c = 0; c < ks; c++) K.push(K[i * ks + c]); } return j; };
  const lods = car.lods.map((ix, l) => { const o = []; for (let t = 0; t < ix.length; t += 3) { const v = [ix[t], ix[t + 1], ix[t + 2]]; if (l < 3 && v.every((i) => D.in(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]))) o.push(...v.map(moved)); else o.push(...v); } return o; });
  const Ix = P.length / 3 > 65535 ? Uint32Array : Uint16Array, size = [...car.size];
  return { ...car, name: car.name + 'Open', size, lods: lods.map((l) => new Ix(l)), attrs: { position: new THREE.BufferAttribute(new Float32Array(P), 3), normal: new THREE.BufferAttribute(new Int8Array(N), 4, true), uv: new THREE.BufferAttribute(new A.uv.array.constructor(U), us, true), aKind: new THREE.BufferAttribute(new Uint8Array(K), ks) } };
}
