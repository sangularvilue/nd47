// Neck and chest of a rigged face under clothes: what lies below the collar of the top is not drawn. Everything is measured in the rest pose of the kit body.
import * as THREE from 'three';
/** after fitFace(F). collar: [front, back] points of the garment (marks.collar of its file: x, minus z, y), eye: H.eye of the kit rig, fit as given to wearFace. slit: half width of an open front, deep: how far down it is open, over: metres of skin kept below the rim */
export function coverNeck(F, eye, collar, { fit = [0, 0, 0], slit = 0, deep = 0.06, over = 0.004, ring = 0.012 } = {}) {
  const N = F.rig.N, r2g = F.r2g, k = new Float32Array(r2g.length), [a, b] = collar.map((c) => [-c[1], c[2]]), mid = (a[0] + b[0]) / 2, half = Math.abs(a[0] - b[0]) / 2;
  for (let v = 0; v < k.length; v++) { const i = r2g[v] * 3, x = N[i] + eye[0] + fit[0], y = N[i + 1] + eye[1] + fit[1], z = N[i + 2] + eye[2] + fit[2], t = Math.min(1.2, Math.max(-0.2, (a[0] - z) / (a[0] - b[0]))), rim = a[1] + (b[1] - a[1]) * t, out = Math.hypot(x / (half * 0.92), (z - mid) / half) - 1; let h = y - rim + over - Math.max(0, out) * half * 1.6 * (y < rim + 0.05 ? 1 : 0) + (out < 0 ? ring * Math.min(1, -out * 3) : 0); if (slit && z > mid) h = Math.max(h, Math.min(slit - Math.abs(x), y - rim + deep)); k[v] = h; }
  F.geo.setAttribute('aCut', new THREE.BufferAttribute(k, 1)); return F;
}
