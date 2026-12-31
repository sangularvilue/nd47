// Lettering and flat colour for every sign, plate and label: one 8-bit coverage atlas and one mesh. Each layer is a quad with its own colour,
// painted in order over the object it belongs to, so text stays a crisp coloured edge instead of a texture per sign.
import { small } from '../../small.js';
import * as THREE from 'three';
import { patch } from '../../materials.js';

const SERIF = '"Libre Caslon Text", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "DejaVu Serif", serif', SANS = '"Highway Gothic", "Arial Narrow", "Helvetica Neue", Arial, "DejaVu Sans Condensed", "Liberation Sans Narrow", sans-serif', SLAB = 'Rockwell, "Roboto Slab", "Rockwell Nova", "Courier Prime", Georgia, "DejaVu Serif", serif';
export const FONT = { serif: SERIF, sans: SANS, slab: SLAB };
export class Print {
  constructor(lite) { this.k = small(lite) ? 0.5 : 1; this.W = 4096 * this.k; this.H = 4096 * this.k; this.cv = document.createElement('canvas'); this.cv.width = this.W; this.cv.height = this.H; this.g = this.cv.getContext('2d', { willReadFrequently: true }); this.g.fillStyle = '#000'; this.g.fillRect(0, 0, this.W, this.H); this.shelves = []; this.y = 0; this.cells = new Map(); this.quads = []; }
  // draws into a new cell of w x h pixels (at full size); returns its uv rectangle
  cell(key, w, h, draw) {
    if (this.cells.has(key)) return this.cells.get(key); const k = this.k, W = Math.ceil(w * k) + 8, H = Math.ceil(h * k) + 8;
    let q = this.shelves.find((v) => v.h >= H && v.h <= H * 1.25 + 4 && v.x + W <= this.W); if (!q) { if (this.y + H > this.H) { if (!this.full) console.warn('sign atlas full', this.cells.size); this.full = (this.full || 0) + 1; return [0, 0, 0, 0]; } this.shelves.push(q = { x: 0, y: this.y, h: H }); this.y += H; }
    const g = this.g; g.save(); g.beginPath(); g.rect(q.x, q.y, W, H); g.clip(); g.translate(q.x + 4, q.y + 4); g.scale(k, k); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, w, h); g.restore();
    const uv = [(q.x + 4) / this.W, 1 - (q.y + 4 + h * k) / this.H, (q.x + 4 + w * k) / this.W, 1 - (q.y + 4) / this.H]; q.x += W; this.cells.set(key, uv); return uv;
  }
  text(str, w, h, { font = SANS, weight = 700, size = 0.8, track = 0, lines = String(str).split('\n') } = {}) { // fits the lines to the cell
    return this.cell([str, w, h, font, weight, size, track].join('|'), w, h, (g) => { const lh = h / lines.length; let px = lh * size; g.letterSpacing = track * px + 'px'; const set = () => { g.font = `${weight} ${px}px ${font}`; g.letterSpacing = track * px + 'px'; }; set(); const mw = Math.max(...lines.map((l) => g.measureText(l).width)); if (mw > w * 0.97) { px *= w * 0.97 / mw; set(); } lines.forEach((l, i) => g.fillText(l, w / 2 + track * px / 2, lh * (i + 0.53))); });
  }
  solid(r = 0) { return this.cell('solid' + r, 64, 64, (g) => { g.beginPath(); g.roundRect(0, 0, 64, 64, r); g.fill(); }); }
  octagon() { return this.cell('oct', 256, 256, (g) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; g.lineTo(128 + 128 / Math.cos(Math.PI / 8) * Math.cos(a), 128 + 128 / Math.cos(Math.PI / 8) * Math.sin(a)); } g.fill(); }); }
  arrow(dir) { return this.cell('arrow' + dir, 96, 96, (g) => { g.translate(48, 48); g.rotate({ up: 0, right: Math.PI / 2, left: -Math.PI / 2, back: Math.PI, upright: Math.PI / 4, upleft: -Math.PI / 4 }[dir]); g.beginPath(); for (const p of [[0, -42], [30, -8], [11, -8], [11, 42], [-11, 42], [-11, -8], [-30, -8]]) g.lineTo(...p); g.fill(); }); }
  // frame: matrix whose local +z is the printed face. x, y centre and w, h size in metres.
  put(M, uv, x, y, w, h, z, colour, rough = 0.5) { this.quads.push([M, uv, x, y, w, h, z, colour, rough]); }
  build(scene, chunk = 260) {
    const d = this.g.getImageData(0, 0, this.W, this.H).data, A = new Uint8Array(this.W * this.H); for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) A[(this.H - 1 - y) * this.W + x] = d[(y * this.W + x) * 4]; this.cv.width = this.cv.height = 1;
    const t = new THREE.DataTexture(A, this.W, this.H, THREE.RedFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
    const mat = this.mat = patch(new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.5, transparent: true, depthWrite: false }), 'streetPrint', (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aR; varying float vR;').replace('#include <project_vertex>', '#include <project_vertex>\n vR = aR; gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 - min(0.003, 0.02 / max(1.0, -mvPosition.z))), 1.0);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR;').replace('#include <map_fragment>', 'diffuseColor.a = texture2D(map, vMapUv).r; if (diffuseColor.a < 0.02) discard;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vR;');
    });
    const groups = new Map(), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(); this.meshes = [];
    for (const q of this.quads) { const e = q[0].elements, k = Math.floor(e[12] / chunk) + ',' + Math.floor(e[14] / chunk); (groups.get(k) || groups.set(k, []).get(k)).push(q); }
    for (const list of groups.values()) {
      const P = [], N = [], U = [], C = [], R = [], I = [];
      for (const [M, uv, x, y, w, h, z, colour, rough] of list) { const b = P.length / 3; n.set(0, 0, 1).transformDirection(M); c.set(colour);
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x + sx * w / 2, y + sy * h / 2, z).applyMatrix4(M); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(sx < 0 ? uv[0] : uv[2], sy < 0 ? uv[1] : uv[3]); C.push(c.r, c.g, c.b); R.push(rough); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3], ['aR', R, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'streetPrint'; m.renderOrder = 1; scene.add(m); this.meshes.push(m);
    }
  }
  update(x, y, far = 220) { for (const m of this.meshes) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - x, s.center.z + y) < far + s.radius; } }
}
