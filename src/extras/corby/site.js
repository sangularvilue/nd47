// Round the hall: benches on the front walk, the split boulder and name sign at the drive, hydrant, stone edging of the statue garden.
import * as THREE from 'three';
import { TER } from '../../terrain.js';
import { toSite, dirSite } from './plan.js';
import { benchUnit, pack, STONE } from './kit.js';
import { Geo } from '../doors/geo.js';
import { fieldstone } from '../streetscape/rock.js';
import { hydrant } from '../streetscape/models.js';
import { furnitureMaterial } from '../streetscape/kit.js';
import { installMaterial } from '../../materials.js';

// inner line of the garden, survey (the meadow round the Father Corby statue)
const GARDEN = [[-139.2, -88.1], [-138, -88.6], [-134.8, -87.4], [-132.6, -86.8], [-132.4, -85.4], [-131.8, -84.2], [-131.3, -83.4], [-131.1, -81.2], [-131.8, -79.7], [-133.1, -78.9], [-134.8, -78.5], [-136.6, -79], [-137.4, -80], [-138.1, -81.3], [-138.3, -82.6], [-141, -84.2], [-143.5, -86], [-144.8, -87.7]];
const rnd = (i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

function signFace() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#0d1a33'; g.fillRect(0, 0, 512, 400); g.strokeStyle = '#a98d50'; g.lineWidth = 5; g.strokeRect(16, 16, 480, 368);
  g.fillStyle = '#e9e4d6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 74px Georgia, "Times New Roman", serif'; g.fillText('Corby Hall', 256, 196); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export async function dressSite(ctx, root, M) {
  const { stage, lite, T, colliders } = ctx, g = new THREE.Group(); root.add(g); const own = (m) => { if (stage) installMaterial(m, null); return m; };
  const put = (o, x, y, turn = 0, dy = 0) => { const [X, Y] = toSite(x, y); o.position.set(X, TER.h(X, Y) + dy, -Y); o.rotation.y = turn; o.traverse((q) => { q.castShadow = q.receiveShadow = true; }); g.add(o); return o; };
  const face = (x, y) => { const d = dirSite(x, y); return Math.atan2(d[0], -d[1]); }, block = (x, y, r) => { const [X, Y] = toSite(x, y); colliders.push({ low: true, o: [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [X + a, Y + b]) }); };
  const bench = pack(benchUnit(0).metal); for (const x of [-8.2, 4.7]) { put(new THREE.Mesh(bench, M.metal), x, -17.2, face(0, -1)); block(x, -17.2, 0.55); }
  const rock = put(fieldstone(T, { size: [2.6, 1.55, 1.8], sunk: 0.35, seed: 61, lite }), -54.9, 10.1, 1.75, -0.33); rock.traverse((o) => { if (o.material) own(o.material).color.setRGB(1.55, 1.55, 1.6); }); block(-54.9, 10.1, 0.9);
  { const s = new Geo(), N = { c: [0.012, 0.022, 0.05], e: [0, 0.4, 0, 0] }; s.box(-0.62, 0.62, 0.95, 1.95, -0.05, 0.05, N, 0.01); for (const x of [-0.68, 0.68]) s.box(x - 0.06, x + 0.06, -0.3, 2.03, -0.06, 0.06, N, 0.01); const o = new THREE.Group(); o.add(new THREE.Mesh(pack(s), M.metal)); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.96), own(new THREE.MeshStandardMaterial({ map: signFace(), roughness: 0.5 }))); f.position.set(0, 1.45, 0.053); o.add(f); put(o, -53.1, 11.0, face(-1, -0.35)); block(-53.1, 11, 0.35); }
  put(new THREE.Mesh(hydrant(0), own(furnitureMaterial(lite))), -44.0, 3.4, face(-1, 0)); block(-44, 3.4, 0.2);
  // edging: dry-laid blocks, each its own size, following the ground
  const e = new Geo(); let k = 0;
  const lay = (P, rows, H, D, size) => { for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1], L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax); for (let c = 0; c < rows; c++) { const n = Math.max(1, Math.round(L / size + (c & 1) * 0.5)); for (let j = 0; j < n; j++) {
    const t = (j + 0.5) / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, w = L / n / 2 - 0.008, h = c === rows - 1 ? H + rnd(++k) * 0.07 : H, d = D + rnd(k * 3 + c + 99) * 0.05 + (c === rows - 1 ? 0.03 : 0), y0 = c ? 0.012 : -0.2, q = new Geo(), v = 0.72 + rnd(k * 7 + j + c * 5) * 0.4, col = [STONE.c[0] * v, STONE.c[1] * v * 0.97, STONE.c[2] * v * 0.92];
    q.box(-w, w, y0, h, -d, d, { c: col, arris: 1.08 }, 0.022, 'b'); q.quad([w, y0, -d], [-w, y0, -d], [-w, h, -d], [w, h, -d], { c: col }); e.merge(q, new THREE.Matrix4().makeRotationY(a + (rnd(k + 31) - 0.5) * 0.05 / rows).setPosition(x, TER.h(x, y) + c * H, -y)); } } } colliders.push({ low: true, segs: P.slice(0, -1).map((p, i) => [p, P[i + 1]]) }); };
  lay(GARDEN, 1, 0.24, 0.16, 0.62); for (const P of ctx.data.buildings.find((b) => b.hand && b.garden)?.garden || []) if (P.length > 1) lay(P, 3, 0.2, 0.17, 0.7);
  const o = new THREE.Mesh(pack(e), M.stone); o.castShadow = o.receiveShadow = true; g.add(o);
  return { update(d) { g.visible = d < 170; } };
}
