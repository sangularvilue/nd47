// The ground: one terrain surface whose material is chosen per pixel. Two campus-wide maps hold, for every point, the distance to the
// nearest walk, road, paving and shoreline (so edges stay crisp at any zoom and nothing floats or fights for depth), the direction a
// walk runs in (joints), what grows there and how worn it is. Scanned layers (Poly Haven / ambientCG, CC0) supply the close-up detail.
import { small, SMALL } from './small.js';
import { level } from './ranges.js';
import * as THREE from 'three';
import { patch, G } from './materials.js';
import { TER } from './terrain.js';
import { axisMove } from './axis.js';
import { mulberry, inPoly } from './geo.js';
import { turfLit, loadTurf, TURF } from './extras/turf.js';
import { lotBays } from './bays.js';
import { onCampus } from './signature/edge.js';
import { sunVector } from './sun.js';
import { aniso, filmImage } from './level.js';

const SUNDIR = sunVector();
const LAYERS = ['lawn', 'leaves', 'concrete', 'asphalt', 'pavers', 'soil', 'pebbles', 'straw'];
const GQ = { x: -116, y: -328 }; // south-west corner of assets/godquad/ground_sdf.png, 0.5 m a pixel, row 0 = south
export const CURB = { w: 0.16, h: 0.11, back: 0.75 };

// ---------------- loading ----------------
const image = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { console.warn('missing', u); res(null); }; i.src = u; });
// distances to the God Quad's walks, from its own plan
export async function quadMap() {
  const gq = await image('assets/godquad/ground_sdf.png'); if (!gq) return null; const c = document.createElement('canvas'); c.width = gq.width; c.height = gq.height;
  const h = c.getContext('2d'); h.drawImage(gq, 0, 0); const m = h.getImageData(0, 0, c.width, c.height); toAxis(m); return m;
}
export async function loadGround(renderer, lite) {
  const N = small(lite) ? 512 : 1024, dir = `assets/tex/${small(lite) ? '512/' : ''}ground/`, n = LAYERS.length;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d', { willReadFrequently: true });
  let drawn = null; // colours first, slopes over them: with whichever came first the lawn was a sixth brighter or darker from one visit to the next. On phones the slopes are laid over the opaque colours and lose their height channel (it reads 1; so do the packed layers made from that). Elsewhere each picture replaces the last, height and all.
  const stack = async (k, srgb) => {
    const px = new Uint8Array(N * N * 4 * n), load = Promise.all(LAYERS.map((l) => image(dir + l + '_' + k + '.webp'))), before = drawn; let done; drawn = new Promise((r) => { done = r; }); const im = await load; await before;
    im.forEach((i, l) => { g.globalCompositeOperation = lite ? 'source-over' : 'copy'; if (i) { g.drawImage(i, 0, 0, N, N); px.set(g.getImageData(0, 0, N, N).data, l * N * N * 4); } else px.fill(124, l * N * N * 4, (l + 1) * N * N * 4); }); done();
    const t = new THREE.DataArrayTexture(px, N, N, n);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.anisotropy = aniso(renderer, lite ? 4 : 8); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const lot = async () => { // 30 x 30 m of a car park photographed from above (Poly Haven aerial_asphalt_01, CC0): R tone, G roughness, 0.5 = unchanged
    if (lite) return null; const im = (await filmImage('lot.webp')) || (await image('assets/tex/ground/lot.webp')); if (!im) return null;
    const t = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso(renderer, 8); t.needsUpdate = true; return t;
  };
  // Phones: ETC2 made by tools/ground/etc2.py, 1 byte a pixel instead of 4. c = colour and height, n = slope (x in alpha, y in the colours); roughness is a number per layer.
  const phone = async () => {
    if (!renderer.extensions.has('WEBGL_compressed_texture_etc') || typeof DecompressionStream === 'undefined') return null;
    try { return await Promise.all(['c', 'n'].map(async (k) => {
      const r = await fetch(`${dir}layers_${k}.bin`); if (!r.ok) throw new Error(r.status); const px = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), mips = []; let o = 0;
      for (let s = N; s >= 4; s >>= 1) { mips.push({ data: px.subarray(o, o += s * s * n), width: s, height: s }); } if (o !== px.length) throw new Error('size');
      const t = new THREE.CompressedArrayTexture(mips, N, N, n, THREE.RGBA_ETC2_EAC_Format, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.anisotropy = aniso(renderer, 4); if (k === 'c') t.colorSpace = THREE.SRGBColorSpace; t.onUpdate = () => { for (const m of t.mipmaps) m.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t; })); } catch (e) { console.warn('ground layers', e.message); return null; }
  };
  const plain = async () => { // the same from the single pictures, where ETC2 cannot be read
    const [c, m] = await Promise.all([stack('c', true), stack('n', false)]); if (!lite) return [c, m]; const p = c.image.data, q = m.image.data;
    for (let i = 0; i < p.length; i += 4) { p[i + 3] = q[i + 3]; q[i + 3] = q[i]; q[i] = q[i + 2] = q[i + 1]; } return [c, m]; };
  const [[col, nor], gqs, turf, lotT] = await Promise.all([(async () => (lite && (await phone())) || plain())(), quadMap(), loadTurf(lite), lot()]);
  return { col, nor, gqs, lite, turf, lot: lotT };
}
// the map comes from the baked quad, whose axis lies beside that of the hall: its middle walk, beds and round garden move over (axis.js)
function toAxis(m) {
  const o = m.data.slice(), W = m.width, x0 = 6, x1 = 42, y0 = -148, y1 = -51;
  for (let j = (y0 - GQ.y) * 2; j < (y1 - GQ.y) * 2; j++) for (let i = (x0 - GQ.x) * 2; i < (x1 - GQ.x) * 2; i++) { const [a, b] = axisMove(GQ.x + (i + 0.5) / 2, GQ.y + (j + 0.5) / 2); if (!a && !b) continue; const u = i - a * 2, v = j + b * 2, k = Math.floor(u), l = Math.floor(v), f = u - k, g = v - l; for (let c = 0; c < 3; c++) { const at = (p, q) => o[((l + q) * W + k + p) * 4 + c]; m.data[(j * W + i) * 4 + c] = (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g; } }
}
// four independent tiling noise fields; R and G are smooth, B is billowy, A is fine
function noiseTexture() {
  const N = 256, px = new Uint8Array(N * N * 4), rng = mulberry(1842);
  [[4, 5], [6, 4], [5, 5], [16, 3]].forEach(([f0, oct], ch) => {
    const h = new Float32Array(N * N); let amp = 1;
    for (let o = 0; o < oct; o++, amp *= 0.52) {
      const f = f0 << o, L = Float32Array.from({ length: f * f }, () => rng() * 2 - 1);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * f, v = y / N * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); const i1 = (i + 1) % f, j1 = (j + 1) % f;
        const q = (L[j * f + i] * (1 - a) + L[j * f + i1] * a) * (1 - b) + (L[j1 * f + i] * (1 - a) + L[j1 * f + i1] * a) * b; h[y * N + x] += amp * (ch === 2 ? Math.abs(q) * 2 - 0.7 : q);
      }
    }
    const s = Float32Array.from(h).sort(), lo = s[(N * N * 0.005) | 0], hi = s[(N * N * 0.995) | 0]; // stretched so thresholds mean the same everywhere
    for (let i = 0; i < N * N; i++) px[i * 4 + ch] = Math.max(0, Math.min(255, (h[i] - lo) / (hi - lo) * 255));
  });
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// ---------------- maps ----------------
// Heights of the ground at the middle of square metre (i, j) of the maps (o[8]) and at eight places 5 m round it: what TER.h says, but where such a place lies in the
// cells of the survey repeats every two metres, so its shares are worked out once. Asked for every metre of paving.
function circle(t, X0, Y0) {
  if (!t || t.cs !== 2 || t.x0 !== X0 || t.y0 !== Y0) return (i, j, o) => { const x = X0 + i + 0.5, y = Y0 + j + 0.5; o[8] = TER.h(x, y); for (let k = 0; k < 8; k++) o[k] = TER.h(x + Math.cos(k * 0.7854) * 5, y + Math.sin(k * 0.7854) * 5); };
  const d = t.d, W = t.W, at = new Int32Array(108), w = new Float64Array(108);
  for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) for (let k = 0; k < 9; k++) {
    const fx = (p + 0.5 + (k < 8 ? Math.cos(k * 0.7854) * 5 : 0)) / 2 - 0.5, fy = (q + 0.5 + (k < 8 ? Math.sin(k * 0.7854) * 5 : 0)) / 2 - 0.5, c = Math.floor(fx), r = Math.floor(fy), tx = fx - c, ty = fy - r, n = ((q * 2 + p) * 9 + k) * 3, i = r * W + c, low = tx + ty <= 1;
    at.set(low ? [i, i + 1, i + W] : [i + W + 1, i + W, i + 1], n); w.set(low ? [0, tx, ty] : [0, 1 - tx, 1 - ty], n);
  }
  return (i, j, o) => { const b = (j >> 1) * W + (i >> 1); let n = ((j & 1) * 2 + (i & 1)) * 27; for (let k = 0; k < 9; k++, n += 3) { const a = d[b + at[n]]; o[k] = a + (d[b + at[n + 1]] - a) * w[n + 1] + (d[b + at[n + 2]] - a) * w[n + 2]; } };
}
const R = 2, SH = 8; // distance range of the paving channels and of the shoreline channel [m]
export class GroundMaps {
  constructor(data, kit) {
    const [X0, Y0, X1, Y1] = data.bounds, S = this.S = kit.lite || SMALL.on ? 1 : 2;
    Object.assign(this, { X0, Y0, W: (X1 - X0) * S, H: (Y1 - Y0) * S, W1: X1 - X0, H1: Y1 - Y0 });
    this.A = new Uint8Array(this.W * this.H * 4); this.B = new Uint8Array(this.W1 * this.H1 * 4);
    for (let i = 0; i < this.B.length; i += 4) this.B[i] = this.B[i + 1] = 128;
    this.bounds = new THREE.Vector4(X0, Y0, X1 - X0, Y1 - Y0);
    const cover = (types, v) => { for (const a of data.areas) if (types.includes(a.t)) this.fill1(a.o, a.hl, (k) => { this.B[k + 2] = v; }); };
    cover(['meadow', 'farm'], 128); cover(['grass', 'cemetery', 'residential'], 0); cover(['wood'], 255);
    for (const r of data.roads) if (r.p.length > 1) {
      if (r.gq && r.f) continue; // drawn from the quad's own plan below
      if (r.t === 'path') { this.trail(r); continue; }
      for (let i = 0; i + 1 < r.p.length; i++) this.seg(r.f ? 0 : 1, r.p[i], r.p[i + 1], r.w / 2);
    }
    for (const a of data.areas) {
      if (a.t === 'parking' || a.t === 'asphalt') this.poly(1, a.o, a.hl); else if (a.t === 'plaza') this.poly(2, a.o, a.hl); else if (a.t === 'sand' || a.t === 'track') this.poly(2, a.o, a.hl, 0.15); /* no grass through the sand */ else if (a.t === 'paved') this.poly(0, a.o, a.hl);
      else if (a.t === 'water' && a.level != null && a.o.length > 20) this.poly(3, a.o, a.hl, 0, SH);
    }
    for (const b of data.buildings) if (b.bt !== 'roof' && !b.part) for (const o of b.foot || [b.o]) this.poly(2, o, b.foot || b.n === 'Notre Dame Stadium' ? [] : b.hl, 0.15); // foot: outlines of its wings, where the surveyed outline lies metres off the walls. Never seen: keeps grass out of the rooms
    if (kit.gqs) { const m = kit.gqs, k = 2 / S; for (let j = 0; j < m.height; j += k) for (let i = 0; i < m.width; i += k) { const d = ((((GQ.y - Y0) * 2 + j) / k | 0) * this.W + (((GQ.x - X0) * 2 + i) / k | 0)) * 4, s = (j * m.width + i) * 4; for (let c = 0; c < 3; c++) if (m.data[s + c] > this.A[d + c]) this.A[d + c] = m.data[s + c]; } }
    this.trees = data.trees; this.dry = data.dry || []; this.wear(data.trees); this.corners(data.roads); this.lows(kit.lite); this.feet(data.buildings); if (!kit.lite) this.fall(data.trees); this.soften(); if (!kit.lite) { this.drips(data); this.pools(data); }
    const mk = (px, w, h, aniso) => { const t = new THREE.DataTexture(px, w, h); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.userData.exact = true; t.needsUpdate = true; return t; };
    if (kit.lite) this.slim(); else { this.texA = mk(this.A, this.W, this.H, 4); this.texB = mk(this.B, this.W1, this.H1, 1); }
  }
  // Phones: 19 of 42 MB. What draws edges stays at 1 m: walks and roads (A), paving (E). What changes slowly goes to 2 m: cover and shore (B), wear (F).
  // MAPS_GLSL puts the two maps together again. Packed at each upload from A and B, which stay what everybody writes to.
  slim() {
    const { W, H } = this, w = W >> 1, h = H >> 1, tex = (ww, hh, format, fill) => {
      const src = { width: ww, height: hh, get data() { if (!this.px || this.v !== t.version) { this.v = t.version; this.px = fill(); } return this.px; } };
      const t = new THREE.DataTexture(null, ww, hh, format); t.source.data = src; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.onUpdate = () => { src.px = null; }; t.needsUpdate = true; return t; };
    const pick = (...c) => () => { const A = this.A, m = c.length, o = new Uint8Array(W * H * m); for (let i = 0, k = 0; k < A.length; k += 4) for (let q = 0; q < m; q++) o[i++] = A[k + c[q]]; return o; }, mips = { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 };
    this.texA = Object.assign(tex(W, H, THREE.RGFormat, pick(0, 1)), mips); this.texE = Object.assign(tex(W, H, THREE.RedFormat, pick(2)), mips);
    const half = (n, f) => () => { const o = new Uint8Array(w * h * n); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * 2 * W + i * 2) * 4; f(o, (j * w + i) * n, k, k + 4, k + W * 4, k + W * 4 + 4); } return o; };
    this.texB = tex(w, h, THREE.RGFormat, half(2, (o, d, a, b, c, e) => { const { A, B } = this; o[d] = (B[a + 2] + B[b + 2] + B[c + 2] + B[e + 2] + 2) >> 2; o[d + 1] = (A[a + 3] + A[b + 3] + A[c + 3] + A[e + 3] + 2) >> 2; }));
    this.texF = tex(w, h, THREE.RedFormat, half(1, (o, d, a, b, c, e) => { const { B } = this, r = [B[a + 3], B[b + 3], B[c + 3], B[e + 3]]; o[d] = (r[0] + r[1] + r[2] + r[3]) / 8 + Math.max(...r) / 2; }));
    const twin = (t, n) => Object.defineProperty(t, 'needsUpdate', { set(v) { if (v) { for (const x of n) { x.version++; x.source.needsUpdate = true; } } } }); twin(this.texB, [this.texB, this.texF]); twin(this.texA, [this.texA, this.texB, this.texE]);
    // once memory.js lets go of B everything is built: distances at 2 m will do for whoever still asks
    let B = this.B; Object.defineProperty(this, 'B', { get: () => B, set: (v) => { B = v; if (v || this.S < 1) return; const o = new Uint8Array(w * h * 4), A = this.A; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * 2 * W + i * 2) * 4; for (let c = 0; c < 4; c++) o[(j * w + i) * 4 + c] = (A[k + c] + A[k + 4 + c] + A[k + W * 4 + c] + A[k + W * 4 + 4 + c] + 2) >> 2; } Object.assign(this, { A: o, W: w, H: h, S: 0.5 }); } });
  }
  // beds and other late additions: grass stays off them
  bed(o) { this.poly(2, o, [], 0.1); this.texA.needsUpdate = true; }
  seg(ch, a, b, hw) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 9)), { S, X0, Y0, W, H, A } = this;
    for (let q = 0; q < n; q++) {
      const ax = a[0] + (b[0] - a[0]) * q / n, ay = a[1] + (b[1] - a[1]) * q / n, ex = (b[0] - a[0]) / n, ey = (b[1] - a[1]) / n, ll = ex * ex + ey * ey || 1e-6, m = hw + R;
      const i0 = Math.max(0, Math.floor((Math.min(ax, ax + ex) - m - X0) * S)), i1 = Math.min(W - 1, Math.ceil((Math.max(ax, ax + ex) + m - X0) * S)), j0 = Math.max(0, Math.floor((Math.min(ay, ay + ey) - m - Y0) * S)), j1 = Math.min(H - 1, Math.ceil((Math.max(ay, ay + ey) + m - Y0) * S));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = X0 + (i + 0.5) / S - ax, py = Y0 + (j + 0.5) / S - ay, t = Math.max(0, Math.min(1, (px * ex + py * ey) / ll)), dx = px - ex * t, dy = py - ey * t, d = Math.sqrt(dx * dx + dy * dy) - hw;
        if (d < R) { const v = Math.min(255, (0.5 - d / (2 * R)) * 255 + 0.5), k = (j * W + i) * 4 + ch; if (v > A[k]) A[k] = v; }
      }
    }
  }
  spans(rings, y) { const xs = []; for (const r of rings) { const n = r.length; let p = r[n - 1], up = n && p[1] > y; for (let i = 0; i < n; i++) { const q = r[i], is = q[1] > y; if (is !== up) { xs.push(q[0] + (y - q[1]) * (p[0] - q[0]) / (p[1] - q[1])); up = is; } p = q; } } return xs.length > 1 ? xs.sort((p, q) => p - q) : xs; }
  poly(ch, o, hl, shrink = 0, range = R) {
    const { S, X0, Y0, A } = this, rings = [o, ...(hl || [])]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of o) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const i0 = Math.max(0, Math.floor((x0 - range - X0) * S)), i1 = Math.min(this.W - 1, Math.ceil((x1 + range - X0) * S)), j0 = Math.max(0, Math.floor((y0 - range - Y0) * S)), j1 = Math.min(this.H - 1, Math.ceil((y1 + range - Y0) * S)), w = i1 - i0 + 1, h = j1 - j0 + 1; if (w < 1 || h < 1) return;
    const D = new Float32Array(w * h).fill(range * range);
    for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
      const L = Math.hypot(r[i][0] - r[k][0], r[i][1] - r[k][1]), n = Math.max(1, Math.ceil(L / 12));
      for (let q = 0; q < n; q++) {
        const ax = r[k][0] + (r[i][0] - r[k][0]) * q / n, ay = r[k][1] + (r[i][1] - r[k][1]) * q / n, ex = (r[i][0] - r[k][0]) / n, ey = (r[i][1] - r[k][1]) / n, ll = ex * ex + ey * ey || 1e-6;
        const a0 = Math.max(i0, Math.floor((Math.min(ax, ax + ex) - range - X0) * S)), a1 = Math.min(i1, Math.ceil((Math.max(ax, ax + ex) + range - X0) * S)), b0 = Math.max(j0, Math.floor((Math.min(ay, ay + ey) - range - Y0) * S)), b1 = Math.min(j1, Math.ceil((Math.max(ay, ay + ey) + range - Y0) * S));
        for (let j = b0; j <= b1; j++) for (let c = a0; c <= a1; c++) { const px = X0 + (c + 0.5) / S - ax, py = Y0 + (j + 0.5) / S - ay, t = Math.max(0, Math.min(1, (px * ex + py * ey) / ll)), dx = px - ex * t, dy = py - ey * t, d = dx * dx + dy * dy, z = (j - j0) * w + c - i0; if (d < D[z]) D[z] = d; }
      }
    }
    for (let j = j0; j <= j1; j++) {
      const xs = this.spans(rings, Y0 + (j + 0.5) / S); let s = 0;
      for (let i = i0; i <= i1; i++) { const x = X0 + (i + 0.5) / S; while (s < xs.length && xs[s] < x) s++; const d = Math.sqrt(D[(j - j0) * w + i - i0]) * (s & 1 ? -1 : 1) + shrink, v = Math.max(0, Math.min(255, (0.5 - d / (2 * range)) * 255 + 0.5)), k = (j * this.W + i) * 4 + ch; if (v > A[k]) A[k] = v; }
    }
  }
  fill1(o, hl, fn) {
    let y0 = 1e9, y1 = -1e9; for (const p of o) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let j = Math.max(0, Math.floor(y0 - this.Y0)); j < Math.min(this.H1, Math.ceil(y1 - this.Y0)); j++) { const xs = this.spans([o, ...(hl || [])], this.Y0 + j + 0.5); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil(xs[k] - this.X0 - 0.5)); i <= Math.min(this.W1 - 1, xs[k + 1] - this.X0 - 0.5); i++) fn((j * this.W1 + i) * 4); }
  }
  near1(a, b, r, fn) { // texels of the 1 m map within r of a segment
    const ex = b[0] - a[0], ey = b[1] - a[1], ll = ex * ex + ey * ey || 1e-6;
    for (let j = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r - this.Y0)); j <= Math.min(this.H1 - 1, Math.ceil(Math.max(a[1], b[1]) + r - this.Y0)); j++) for (let i = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r - this.X0)); i <= Math.min(this.W1 - 1, Math.ceil(Math.max(a[0], b[0]) + r - this.X0)); i++) {
      const px = this.X0 + i + 0.5 - a[0], py = this.Y0 + j + 0.5 - a[1], t = (px * ex + py * ey) / ll, c = Math.max(0, Math.min(1, t)), d = Math.hypot(px - ex * c, py - ey * c); if (d < r) fn(j * this.W1 + i, d, t);
    }
  }
  trail(r) { for (let i = 0; i + 1 < r.p.length; i++) this.near1(r.p[i], r.p[i + 1], r.w / 2 + 1.2, (k, d) => { const v = 255 * Math.min(1, (r.w / 2 + 1.2 - d) / 1.2); if (v > this.B[k * 4 + 3]) this.B[k * 4 + 3] = v; }); }
  wear(trees) { // a ring of thinner, shaded turf round a trunk, no two alike; soil only shows right at its foot
    for (const [x, y, s, needles, kind] of trees) { const fir = needles && !kind && s > 0.25; // under a fir hardly any grass: old needles and cones as far as the skirt reaches
      const own = (k) => { const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.7) * 43758.5453; return v - Math.floor(v); }, r = (0.55 + Math.min(1.15, s * 0.75)) * (0.75 + 0.5 * own(1)) + (fir ? 0.5 + Math.min(1.1, s * 0.9) : 0), str = fir ? 0.86 + 0.1 * own(2) : 0.70 + 0.30 * own(2), t1 = own(3) * 6.283, t2 = own(4) * 6.283, i0 = Math.floor(x - this.X0), j0 = Math.floor(y - this.Y0);
      if (!fir) { const R = Math.min(8, 1.2 + 4.2 * s) * (0.9 + 0.3 * own(5)), m = Math.ceil(R * 1.3); for (let j = Math.max(0, j0 - m); j <= Math.min(this.H1 - 1, j0 + m); j++) for (let i = Math.max(0, i0 - m); i <= Math.min(this.W1 - 1, i0 + m); i++) { const u = this.X0 + i + 0.5 - x, w = this.Y0 + j + 0.5 - y, v = 41 * Math.exp(-1.1 * (u * u + w * w) / (R * R)), k = (j * this.W1 + i) * 4 + 3; if (v > this.B[k]) this.B[k] = v; } } // under the crown (up to 0.16): dry shade, a thinner sward
      for (let j = j0 - 4; j <= j0 + 4; j++) for (let i = i0 - 4; i <= i0 + 4; i++) { if (i < 0 || j < 0 || i >= this.W1 || j >= this.H1) continue; const d = Math.hypot(this.X0 + i + 0.5 - x, this.Y0 + j + 0.5 - y); if (d > r * 3.8) continue; /* nothing of it arrives there */ const q = Math.atan2(this.Y0 + j + 0.5 - y, this.X0 + i + 0.5 - x), v = 255 * str * Math.exp(-((d / (r * (1 + 0.38 * Math.sin(q + t1) + 0.22 * Math.sin(2 * q + t2)))) ** 2)), k = (j * this.W1 + i) * 4 + 3; if (v > this.B[k]) this.B[k] = v; }
    }
  }
  feet(buildings) { // along a wall the mower stops short and the eaves drip: turf thins into old leaves and earth over the last hand's breadths, here more, there less. Beds and paving lie over it
    const val = (s) => { const i = Math.floor(s), f = s - i, r = (q) => { const v = Math.sin(q * 127.1) * 43758.5453; return v - Math.floor(v); }; return r(i) + (r(i + 1) - r(i)) * f * f * (3 - 2 * f); };
    for (const b of buildings) if (b.bt !== 'roof' && !b.gq && (b.w || !b.part)) for (const [x0, y0, x1, y1, z0] of b.w ? [...b.w, ...(b.cut || []).map((q) => [...q.slice(0, 4), 0])] : b.o.map((p, i) => [...p, ...b.o[(i + 1) % b.o.length], 0])) {
      if (z0 > 0) continue; const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.8) continue; const nx = (y1 - y0) / L, ny = (x0 - x1) / L, turn = b.w ? 1 : 0;
      this.near1([x0, y0], [x1, y1], 1.7, (k, d, t) => { const j = Math.floor(k / this.W1), i = k - j * this.W1; if (turn && (this.X0 + i + 0.5 - x0) * nx + (this.Y0 + j + 0.5 - y0) * ny < -1.2) return; if (this.a1(i, j, 0) > 110 || this.a1(i, j, 1) > 110 ) return; const o = this.at(this.X0 + i + 0.5 + nx * turn * 0.9, this.Y0 + j + 0.5 + ny * turn * 0.9); if (o[2] < 0.15 || Math.min(o[0], o[1]) < -0.2 || (d > 0.4 && this.a1(i, j, 2) > 127)) return; // paving comes up to the wall
        const s = t * L + x0 + y0, v = 255 * (0.52 + 0.31 * val(s / 2.3)) * Math.max(0, 1 - Math.max(0, d - 0.45) / (0.7 + 0.6 * val(s / 5 + 40))); if (v > this.B[k * 4 + 3]) this.B[k * 4 + 3] = v; });
    }
  }
  // where walks meet at a corner people step across it: thinner grass over a pace or so, seldom bare (the state's aerial shows no trodden paths on the quads, only worn tips)
  corners(roads) {
    const at = new Map(); for (const r of roads) if (r.f && r.t !== 'path') r.p.forEach((p, i) => { const k = Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2), l = at.get(k) || at.set(k, []).get(k); for (const q of [r.p[i - 1], r.p[i + 1]]) if (q) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > 0.5) l.push([(q[0] - p[0]) / L, (q[1] - p[1]) / L, r.w / 2, p]); } });
    for (const l of at.values()) for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) {
      const [ax, ay, wa, p] = l[i], [bx, by, wb] = l[j], c = ax * bx + ay * by; if (c < -0.4 || c > 0.93) continue; const h = Math.sin(p[0] * 12.99 + p[1] * 78.23 + i * 5 + j) * 43758.5453, own = h - Math.floor(h); if (own < 0.3) continue;
      const bl = Math.hypot(ax + bx, ay + by), sh = Math.sqrt((1 - c) / 2), d = Math.max(wa, wb) / sh + 0.5, x = p[0] + (ax + bx) / bl * d, y = p[1] + (ay + by) / bl * d, R = 1.5 + own; // a little inside the tip
      this.near1([x, y], [x, y + 0.01], R, (k, e) => { const v = 255 * (0.30 + 0.45 * own) * (1 - e / R); if (v > this.B[k * 4 + 3]) this.B[k * 4 + 3] = v; });
    }
  }
  // How thickly leaves lie, in the second channel of B from 128 up: under every broadleaf tree of the survey and downwind of it (east-south-east), gone some twenty metres past the crown
  fall(trees) {
    const wx = 0.936, wy = -0.351, d = new Float32Array(this.W1 * this.H1);
    for (const [x, y, s, con] of trees || []) {
      if (con) continue; const r = 4.8 * Math.max(0.5, Math.min(1.5, s)), F = r + 22, i0 = Math.max(0, Math.floor(x - r * 1.5 - this.X0)), i1 = Math.min(this.W1 - 1, Math.ceil(x + F - this.X0)), j0 = Math.max(0, Math.floor(y - F * 0.40 - r * 1.9 - this.Y0)), j1 = Math.min(this.H1 - 1, Math.ceil(y + r * 1.9 - this.Y0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = this.X0 + i + 0.5 - x, v = this.Y0 + j + 0.5 - y, a = u * wx + v * wy, b = v * wx - u * wy, q = Math.max(0, a), g = r * 0.75 + q * 0.22, f = a < 0 ? Math.exp(-((a / (0.75 * r)) ** 2)) : 1; if (q > F) continue; d[j * this.W1 + i] += Math.exp(-((b / g) ** 2)) * f * (0.75 * Math.exp(-((q / (1.2 * r)) ** 2)) + 0.60 * (1 - q / F) ** 1.3); }
    }
    for (let k = 0; k < d.length; k++) if (d[k] > 0.004) this.B[k * 4 + 1] = 128 + 127 * (1 - Math.exp(-1.3 * d[k]));
  }
  a1(i, j, ch) { const S = this.S; return this.A[((j * S + (S >> 1)) * this.W + i * S + (S >> 1)) * 4 + ch]; }
  // feet of those who stand about on a lawn press it down; called once everybody has a place (crowd/campus.js), before the maps go to the graphics card for good
  tread(list) {
    if (!this.B || this.texE) return; const was = new Map(); for (const P of list) { if (P.up || P.seat || P.z !== undefined && P.z !== null) continue; const d = this.at(P.x, P.y); if (Math.min(d[0], d[1], d[2]) < 0.2) continue;
      this.near1([P.x, P.y], [P.x, P.y + 0.01], 1.5, (k, e) => { const i = k * 4 + 3; if (!was.has(i)) was.set(i, this.B[i]); if (this.B[i] < 97) this.B[i] = Math.min(97, this.B[i] + 62 * (1 - e / 1.5)); }); }
    if (was.size) this.texB.needsUpdate = true; return was.size;
  }
  lows(lite) { // on paving the wear channel means "holds water": the spot sits below its surroundings. With puddles of their own (pools, below) it is never more than damp there
    const { A, S, W, X0, Y0 } = this, dry = this.dry.map((r) => [r, Math.min(...r.map((p) => p[0])), Math.max(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[1]))]), ring = circle(TER.t, X0, Y0), v = new Float64Array(9);
    if (!lite) this.hollow = []; for (let j = 6; j < this.H1 - 6; j++) for (let i = 6; i < this.W1 - 6; i++) {
      const c = ((j * S + (S >> 1)) * W + i * S + (S >> 1)) * 4; if (A[c] < 128 && A[c + 1] < 128 && A[c + 2] < 128) continue;
      const x = X0 + i + 0.5, y = Y0 + j + 0.5; if (dry.some(([r, x0, x1, y0, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && inPoly([x, y], r))) { this.B[(j * this.W1 + i) * 4 + 3] = 0; continue; } ring(i, j, v); const h = v[8]; let m = 0, rim = 1e9; for (let k = 0; k < 8; k++) { m += v[k] / 8; if (v[k] < rim) rim = v[k]; }
      const low = Math.max(0, Math.min(1, (m - h) / 0.09)); this.B[(j * this.W1 + i) * 4 + 3] = 255 * (lite ? low : low * 0.6); if (!lite && rim - h > 0.018 && rim - h < 0.14 && m - h < 0.4) this.hollow.push([i, j, h, rim - h]); // more than 14 cm: a step in the survey, no hollow
    }
  }
  // Puddles: the best hollows of the survey, each filled until it is a few metres across or would run over. The oil channel holds them below its middle: height of the water over the ground, -4 .. 4 cm.
  pools(data) {
    const { W1, H1, X0, Y0 } = this, N = 6, found = [], walls = data.buildings.filter((b) => !b.part && b.bt !== 'roof'), loose = data.areas.filter((a) => a.t === 'sand' || a.t === 'track' || a.t === 'paved'), hs = new Float32Array(169), at = (i, j) => TER.h(X0 + i + 0.5, Y0 + j + 0.5);
    for (const [ci, cj, h0] of this.hollow.sort((a, b) => b[3] - a[3])) {
      if (ci < 8 || cj < 8 || ci > W1 - 9 || cj > H1 - 9 || found.some((f) => Math.hypot(f.i - ci, f.j - cj) < 9)) continue;
      const ok = new Uint8Array(169), seen = new Uint8Array(169), wet = []; for (let k = 0; k < 169; k++) { const i = ci + k % 13 - N, j = cj + (k / 13 | 0) - N; hs[k] = at(i, j); ok[k] = Math.max(this.a1(i, j, 0), this.a1(i, j, 1), this.a1(i, j, 2)) > 152; }
      let L = h0, edge = [84]; seen[84] = 1;
      while (edge.length && wet.length < 13) { let b = 0; for (let e = 1; e < edge.length; e++) if (hs[edge[e]] < hs[edge[b]]) b = e; const k = edge.splice(b, 1)[0], u = k % 13, v = k / 13 | 0; if (!ok[k] || hs[k] > h0 + 0.05 || Math.hypot(u - N, v - N) > 4.5) { L = Math.min(Math.max(L, hs[k] - 0.002), h0 + 0.05); break; }
        L = Math.max(L, hs[k]); wet.push(k); for (const n of [k - 1, k + 1, k - 13, k + 13]) if (!seen[n]) { seen[n] = 1; edge.push(n); } }
      const area = wet.filter((k) => hs[k] < L - 0.001).length; if (area < 4 || L - h0 < 0.014) continue; const x = X0 + ci + 0.5, y = Y0 + cj + 0.5; if (!onCampus(data, x, y) || loose.some((a) => inPoly([x, y], a.o))) continue;
      if (walls.some((b) => inPoly([x, y], b.o) || b.o.some((p, n) => { const q = b.o[(n + 1) % b.o.length], ex = q[0] - p[0], ey = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(p[0] + ex * t - x, p[1] + ey * t - y) < 7; }))) continue; // close to a wall the water would have to mirror it
      found.push({ i: ci, j: cj, x, y, L, area, deep: L - h0, hs: hs.slice(), wet: new Set(wet), score: area * Math.min(1, (L - h0) / 0.03) });
    }
    this.hollow = null; const kept = this.puddles = []; for (const f of found.sort((a, b) => b.score - a.score)) { if (kept.length >= 70) break; if (kept.some((q) => Math.hypot(q.x - f.x, q.y - f.y) < 28)) continue; kept.push(f); }
    for (const f of kept) { for (let k = 0; k < 169; k++) { const c = ((f.j + (k / 13 | 0) - N) * W1 + f.i + k % 13 - N) * 4, w = Math.max(-0.04, Math.min(f.wet.has(k) ? 0.04 : -0.003, f.L - f.hs[k])); if (w > -0.04) this.B[c] = Math.min(this.B[c], Math.round(128 - (w + 0.04) / 0.16 * 255)); } f.at = [...f.wet].filter((k) => f.hs[k] < f.L).map((k) => [f.i + k % 13 - N, f.j + (k / 13 | 0) - N]); delete f.hs; delete f.wet; }
  }
  // nobody stands, sits or has put up a grill in the water: once everybody has a place (crowd/campus.js), a puddle that somebody or something would stand in is left out
  drain(spots, rings) {
    if (!this.B || !this.puddles?.length) return []; const { X0, Y0, W1 } = this, near = (f, x, y, r = 0.95) => Math.abs(x - f.x) < 7 && Math.abs(y - f.y) < 7 && f.at.some(([i, j]) => Math.hypot(X0 + i + 0.5 - x, Y0 + j + 0.5 - y) < r), dry = [];
    for (const s of spots) for (const f of this.puddles) if (!f.by && near(f, s.x, s.y, s.t === 'tent' ? 2.2 : 0.95)) f.by = s.t || 'people';
    for (const { o } of rings) for (let n = 0; n < o.length; n++) { const p = o[n], q = o[(n + 1) % o.length], x0 = Math.min(p[0], q[0]) - 7, x1 = Math.max(p[0], q[0]) + 7, y0 = Math.min(p[1], q[1]) - 7, y1 = Math.max(p[1], q[1]) + 7; for (const f of this.puddles) { if (f.by || f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1) continue; const m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.6) || 1; for (let k = 0; k <= m && !f.by; k++) if (near(f, p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m)) f.by = 'thing'; } }
    for (const f of this.puddles) if (f.by) { dry.push(f); for (let j = f.j - 6; j <= f.j + 6; j++) for (let i = f.i - 6; i <= f.i + 6; i++) { const c = (j * W1 + i) * 4; if (this.B[c] < 128) this.B[c] = 128; } }
    this.puddles = this.puddles.filter((f) => !f.by); if (dry.length) this.texB.needsUpdate = true; return dry;
  }
  soften() { // woodland edges wander instead of following the survey line
    const n = this.W1 * this.H1, a = new Uint8Array(n), b = new Uint8Array(n), W = this.W1; for (let i = 0; i < n; i++) a[i] = this.B[i * 4 + 2];
    for (let i = W + 2; i < n - W - 2; i++) b[i] = (a[i - 2] + a[i - 1] + a[i] + a[i + 1] + a[i + 2]) / 5; for (let i = 2 * W; i < n - 2 * W; i++) this.B[i * 4 + 2] = (b[i - 2 * W] + b[i - W] + b[i] + b[i + W] + b[i + 2 * W]) / 5;
  }
  drips(data) { // where engines stand and drip: on asphalt the first channel, raised above 128
    for (const bays of lotBays(data).values()) for (const [x, y, hx, hy] of bays) for (const [s, v] of [[1.5, 52], [-1.3, 26]]) {
      const u = x + hx * s - this.X0 - 0.5, w = y + hy * s - this.Y0 - 0.5, i = Math.floor(u), j = Math.floor(w); if (i < 0 || j < 0 || i > this.W1 - 2 || j > this.H1 - 2) continue;
      for (const [a, b, k] of [[0, 0, (1 - u + i) * (1 - w + j)], [1, 0, (u - i) * (1 - w + j)], [0, 1, (1 - u + i) * (w - j)], [1, 1, (u - i) * (w - j)]]) { const o = ((j + b) * this.W1 + i + a) * 4; if (this.a1(i + a, j + b, 1) > 140) this.B[o] = Math.min(180, this.B[o] + v * k); }
    }
  }
  h(x, y) { return TER.h(x, y); }
  // signed distances at a plan point: walk, road, paving, shore (negative inside)
  at(x, y) {
    const u = (x - this.X0) * this.S - 0.5, v = (y - this.Y0) * this.S - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = [2, 2, 2, 8]; if (i < 0 || j < 0 || i >= this.W - 1 || j >= this.H - 1) return o;
    const k = (j * this.W + i) * 4, A = this.A, w = this.W * 4; for (let c = 0; c < 4; c++) o[c] = (0.5 - ((A[k + c] * (1 - f) + A[k + 4 + c] * f) * (1 - g) + (A[k + w + c] * (1 - f) + A[k + w + 4 + c] * f) * g) / 255) * (c === 3 ? 2 * SH : 2 * R); return o;
  }
}
export const curbAt = (d) => { const s = (v) => { const t = Math.max(0, Math.min(1, (v - 0.15) / 1.35)); return t * t * (3 - 2 * t); }; return s(d[0]) * s(d[2]); };

// ---------------- shader ----------------
const U = { uGA: { value: null }, uGB: { value: null }, uGE: { value: null }, uGF: { value: null }, uTNM: { value: new THREE.Vector2() }, uGN: { value: null }, uGC: { value: null }, uGM: { value: null }, uGBd: { value: new THREE.Vector4(0, 0, 1, 1) }, uTfC: { value: null }, uTfN: { value: null }, uTfMean: { value: new THREE.Vector3(1, 1, 1) }, uGL: { value: null } };
export const groundUniforms = (sh) => { if (U.uGE.value) sh.defines = { ...sh.defines, GSLIM: 1 }; Object.assign(sh.uniforms, U); sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB; sh.uniforms.uTime = G.time; };
export const GROUND = { maps: null, seams: null }; // the maps in use, for whoever lays things on the ground
export function setGround(kit, maps) { GROUND.maps = maps; U.uGA.value = maps.texA; U.uGB.value = maps.texB; U.uGE.value = maps.texE || null; U.uGF.value = maps.texF || null; U.uGBd.value.copy(maps.bounds); U.uGN.value = noiseTexture(); U.uGC.value = kit.col; U.uGM.value = kit.nor; U.uTfC.value = kit.turf.c; U.uTfN.value = kit.turf.n; U.uTfMean.value = kit.turf.mean; U.uGL.value = kit.lot || null; }

// The two maps at a place: gMapA = distances (walk, road, paving, shore), gMapB = oil on asphalt, unused, cover, wear; as painted into GroundMaps.A and .B. The slim form (phones) is explained there.
export const MAPS_GLSL = `
  uniform sampler2D uGA, uGB; uniform vec4 uGBd;
  #ifndef GSLIM
    #define poolW(r) ((0.50196 - (r)) * 0.16 - 0.04) /* height of a puddle over the ground, GroundMaps.pools */
  #endif
  #ifdef GSLIM
    uniform sampler2D uGE, uGF;
    #define gMaps(uv, A, B) { vec2 mB = textureLod(uGB, uv, 0.0).rg; A = vec4(texture2D(uGA, uv).rg, texture2D(uGE, uv).r, mB.g); B = vec4(0.5, 0.5, mB.r, textureLod(uGF, uv, 0.0).r); }
    #define gMaps0(uv, A, B) { vec2 mB = textureLod(uGB, uv, 0.0).rg; A = vec4(textureLod(uGA, uv, 0.0).rg, textureLod(uGE, uv, 0.0).r, mB.g); B = vec4(0.5, 0.5, mB.r, textureLod(uGF, uv, 0.0).r); }
  #else
    #define gMaps(uv, A, B) { A = texture2D(uGA, uv); B = texture2D(uGB, clamp(uv, 0.0008, 0.9992)); }
    #define gMaps0(uv, A, B) { A = textureLod(uGA, uv, 0.0); B = textureLod(uGB, uv, 0.0); }
  #endif`;
// shared by the ground and the blades standing on it, so the two always match in colour
// what still water shows: F0 = 0.02, the sky it is lit by (scene.environment, tree line and all), and the crowns that stand in the way, looked up along the mirrored ray in the map of fallen leaves. wB = colour and share of the crowns
export const WATER_GLSL = `
  #ifndef GSLIM
  vec4 waterSees(vec3 P, sampler2D gb, sampler2D gn, vec4 bd) {
    vec3 V = normalize(P - cameraPosition), R = vec3(V.x, max(-V.y, 0.03), V.z); vec2 d = vec2(R.x, -R.z) / R.y, q = vec2(P.x, -P.z); float hit = 0.0;
    for (int k = 0; k < 3; k++) { vec2 g = d * (5.0 + 4.0 * float(k)); float far = length(g); if (far > 90.0) break; float f = clamp(textureLod(gb, (q + g - bd.xy) / bd.zw, 0.0).g * 2.0 - 1.004, 0.0, 1.0), leaf = textureLod(gn, vec2(atan(R.x, R.z) * 1.3, R.y * 1.9) + float(k) * 0.31, 0.0).r; hit = max(hit, smoothstep(0.0, 0.10, f - 0.28 - 0.62 * leaf)); }
    return vec4(mix(vec3(0.030, 0.028, 0.016), vec3(0.150, 0.098, 0.036), 0.5 - 0.5 * dot(normalize(R.xz + 1e-5), normalize(vec2(SUNX, SUNZ)))), hit * 0.92);
  }
  float waterF(vec3 P) { float c = 1.0 - clamp(normalize(cameraPosition - P).y, 0.0, 1.0), c2 = c * c; return 0.02 + 0.98 * c2 * c2 * c; }
  #endif`.replace('SUNX', SUNDIR[0].toFixed(4)).replace('SUNZ', SUNDIR[2].toFixed(4));
export const LAWN_GLSL = `
  ${MAPS_GLSL}
  uniform sampler2D uGN;
  const vec3 STRAW = vec3(0.300, 0.235, 0.120);
  #ifdef TURF_VERTEX
    #define GN(p) textureLod(uGN, p, 0.0)
  #else
    #define GN(p) texture2D(uGN, p)
  #endif
  // Everything that varies from place to place in a lawn, decided once. tint: mean canopy colour; dry: share of straw; live: is there turf;
  // thin: thatch showing between the plants; hgt: height factor; clo / fes: clover and coarse fescue patches; lay: which way it is combed (east, north)
  struct Sward { vec3 tint; float dry, live, thin, bare, hgt, clo, fes, wood, mead, fall; vec2 lay; }; // fall: how thickly leaves lie, none 0 .. 1 under a crown
  float gAloft = 0.0; // 1 where the eye is so high that repeats of a few metres would line up into a checker
  float gMow = 1.0; // the mower's passes, 3 m up and back, fade before a pixel spans them: from a height they beat against the raster
  Sward sward(vec2 q, float sW, float sP, float sH, float sS, vec4 B, vec4 n1, vec4 n2, vec4 n3, vec4 n4) {
    Sward s; float hard = min(sW, sP); vec4 n5 = GN(mat2(0.8, 0.6, -0.6, 0.8) * q / 3.1); if (gAloft > 0.0) n5 = mix(n5, textureLod(uGN, vec2(0.5), 14.0), gAloft * 0.9); // tussocks, 5 to 20 cm: what a lawn is made of from ten metres up
    s.fall = clamp(B.g * 2.0 - 1.004, 0.0, 1.0); float treed = smoothstep(0.03, 0.30, s.fall);
    s.wood = smoothstep(0.50, 0.85, B.b + (n3.r - 0.5) * 0.35); s.mead = smoothstep(0.12, 0.42, B.b) * (1.0 - s.wood);
    // feet cut corners and walk beside the slabs; the shade of a crown thins the sward
    float worn = B.a * 1.1 + smoothstep(0.12 + 0.55 * n2.b, 0.0, hard) * (0.18 + 0.85 * smoothstep(0.46, 0.66, n2.g * 0.55 + n3.b * 0.45)) + smoothstep(1.3, 0.1, hard) * 0.45 * smoothstep(0.45, 0.75, n2.b * 0.5 + n1.g * 0.5);
    s.bare = smoothstep(0.72, 1.30, worn + (n3.r - 0.5) * 0.45 + (n4.g - 0.5) * 0.45) * (1.0 - s.wood);
    float spot = n3.b * 0.55 + n4.b * 0.45, brd = n1.r * 0.6 + n2.g * 0.4;
    s.dry = 0.04 + smoothstep(0.58, 0.85, n1.g * 0.55 + n2.r * 0.45) * 0.24 + smoothstep(0.60, 0.95, n2.b) * 0.14 + smoothstep(0.60, 0.76, n3.g * 0.42 + n4.r * 0.26 + n5.a * 0.32) * 0.22 + s.mead * 0.25 + treed * 0.34 * smoothstep(0.40, 0.68, n2.a * 0.45 + n3.r * 0.40 + n1.b * 0.15); /* among trees the lawn is patched olive and dun, in the open an even green (aerial) */ // watered and mown: evenly green, tired only in places
    float crown = smoothstep(0.03, 0.15, B.a) * (1.0 - s.wood);
    s.thin = clamp(smoothstep(0.46, 0.72, spot) * (0.35 + 0.5 * s.dry) + smoothstep(0.34, 1.05, worn + (n3.g - 0.5) * 0.4) * 0.6 + s.mead * 0.35 + crown * (0.10 + 0.55 * smoothstep(0.35, 0.65, n3.g * 0.6 + n5.b * 0.4)), 0.0, 1.0);
    float rim = smoothstep(0.42, 0.06, sH + (n4.r - 0.5) * 0.30 + (n3.g - 0.5) * 0.20) * step(-0.2, sH) * (1.0 - s.wood); // beside a slab the soil is shallow, warm and trodden: a hand's breadth or two of drier, shorter, thinner grass
    s.dry = min(1.0, s.dry + 0.60 * rim); s.thin = min(1.0, s.thin + rim * (0.28 + 0.45 * n3.b));
    s.clo = smoothstep(0.515, 0.575, n3.b * 0.32 + n2.a * 0.40 + n4.r * 0.12 + n5.a * 0.16) * (1.0 - s.mead) * (1.0 - s.wood) * (1.0 - s.bare);
    s.fes = smoothstep(0.60, 0.70, n3.r * 0.6 + n4.g * 0.25 + n2.r * 0.15) * (1.0 - s.clo);
    // the mower: 1.52 m passes, up and back, wandering a little, east and west as the aerial shows them on the South Quad, and only on open lawn; and the lie that feet, rain and growth leave
    vec2 w = q + (n1.rg - 0.5) * 1.6 + (n2.rg - 0.5) * 0.35; float pass = w.y * 2.067, bar = smoothstep(-0.3, 0.3, sin(pass)) * 2.0 - 1.0, open = (1.0 - s.mead) * (1.0 - s.wood) * (1.0 - treed) * gMow, wheel = smoothstep(0.93, 1.0, sin(pass * 2.0 + 0.6)) * smoothstep(0.35, 0.65, n2.g) * open; bar *= 0.55 * (1.0 - treed) * (1.0 - s.mead) * (1.0 - s.wood) * (1.0 - 0.75 * crown) * smoothstep(0.7, 1.9, min(sH, 2.0)) * gMow; /* none in meadows, woods, under crowns or along the slabs, where the trimmer goes */
    s.dry = min(1.0, s.dry + 0.10 * wheel); s.lay = vec2(1.0, 0.0) * bar * 0.50 + (n3.rg - 0.5) * 0.8 + (n5.rg - 0.5) * 0.5 + (n2.gr - 0.5) * 0.4;
    s.hgt = (0.58 + 0.84 * (n3.r * 0.45 + n4.r * 0.55)) * (1.0 + 0.45 * s.fes) * (1.0 - 0.40 * s.thin) * (1.0 - 0.25 * s.clo) * (1.0 - 0.30 * rim + 0.55 * smoothstep(0.10, 0.0, sH) * step(-0.2, sH) * smoothstep(0.55, 0.70, n4.b * 0.6 + n3.r * 0.4)) * mix(1.0, 3.4, s.mead * (0.4 + 0.6 * n4.b));
    #ifndef GSLIM
    { float press = smoothstep(0.17, 0.36, B.a) * (1.0 - s.wood); s.hgt *= 1.0 - 0.45 * press; s.lay *= 1.0 + 0.9 * press; } /* where people stand and cut corners the blades lie down */
    #endif
    s.live = smoothstep(-0.055, 0.015, sH + (n3.g - 0.3) * 0.075 + (n4.r - 0.5) * 0.045) * (1.0 - 0.55 * s.thin) * (1.0 - 0.95 * s.bare) * (1.0 - 0.94 * s.wood) * smoothstep(0.7, 1.9, sS);
    vec3 c = mix(vec3(0.101, 0.150, 0.046), vec3(0.118, 0.161, 0.050), smoothstep(0.30, 0.72, brd)); // watered cool-season grass in late October: an even mid green
    c = mix(c, vec3(0.235, 0.205, 0.090), s.dry * 0.62); c *= mix(vec3(1.0), vec3(0.80, 0.91, 0.82), s.clo * 0.85); c *= mix(vec3(1.0), vec3(0.78, 0.90, 0.95), s.fes * 0.8);
    s.tint = c * (0.94 + 0.12 * n2.r) * (0.93 + 0.14 * n3.g) * (0.89 + 0.22 * n4.r) * (0.86 + 0.28 * n5.a) * mix(vec3(1.03, 1.0, 0.96), vec3(0.97, 1.0, 1.04), smoothstep(0.35, 0.65, n5.g)); return s;
  }
  // colour alone, for plants that are not part of the turf fields (tufts in the joints of a walk)
  vec3 lawnTint(vec2 q, vec4 n1, vec4 n2, out float dry) { Sward s = sward(q, 2.0, 2.0, 2.0, 8.0, vec4(0.5, 0.5, 0.0, 0.0), n1, n2, GN(q / 4.1), GN(q / 0.9)); dry = s.dry; return s.tint; }
  // Hollows and tussocks the 2 m lidar grid cannot see, as a slope (east, north)
  vec2 swardSlope(vec2 q) { vec2 e = vec2(0.035, 0.0); vec4 b = GN(q / 6.7), a = GN(q / 41.0); return vec2(b.r - GN(q / 6.7 + e).r, b.r - GN(q / 6.7 + e.yx).r) * 0.23 + vec2(a.g - GN(q / 41.0 + e).g, a.g - GN(q / 41.0 + e.yx).g) * 0.32; }`;
export const TERR_GLSL = `
  uniform sampler2D uTerr; uniform vec4 uTB;
  vec2 terrG = vec2(0.0); // gradient (east, north) where terrH was last asked
  float terrH(vec2 p) { // same triangles as the mesh
    vec2 f = (p - uTB.xy) * 0.5 - 0.5; ivec2 m = textureSize(uTerr, 0) - 2, i = clamp(ivec2(floor(f)), ivec2(0), m); f = clamp(f - vec2(i), 0.0, 1.0);
    float a = texelFetch(uTerr, i, 0).r, b = texelFetch(uTerr, i + ivec2(1, 0), 0).r, c = texelFetch(uTerr, i + ivec2(0, 1), 0).r, d = texelFetch(uTerr, i + ivec2(1, 1), 0).r; terrG = vec2(b - a + d - c, c - a + d - b) * 0.25;
    if (f.x + f.y <= 1.0) return a + (b - a) * f.x + (c - a) * f.y;
    return d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y);
  }`;
export function groundMaterial({ lite = false, cave = null, tiles = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
  return patch(mat, 'ground' + (lite ? 'L' : '') + (cave == null ? '' : 'c') + (tiles ? 'T' : ''), (sh) => {
    groundUniforms(sh);
    if (tiles) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aTile; uniform sampler2D uTerr; uniform vec4 uTB; uniform vec2 uTNM; float tH(vec2 c) { return texelFetch(uTerr, ivec2(clamp(c, vec2(0.0), vec2(textureSize(uTerr, 0) - 1))), 0).r; }')
      .replace('#include <beginnormal_vertex>', 'vec2 tc = min(aTile + position.xz, uTNM); vec3 objectNormal = normalize(vec3((tH(tc - vec2(1.0, 0.0)) - tH(tc + vec2(1.0, 0.0))) / 4.0, 1.0, (tH(tc + vec2(0.0, 1.0)) - tH(tc - vec2(0.0, 1.0))) / 4.0));')
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(uTB.x + (tc.x + 0.5) * 2.0, tH(tc) + position.y, -(uTB.y + (tc.y + 0.5) * 2.0));');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP, vGNw;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vGP = (modelMatrix * vec4(transformed, 1.0)).xyz; vGNw = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      varying vec3 vGP, vGNw; uniform sampler2DArray uGC, uGM; ${LAWN_GLSL} ${WATER_GLSL}
      ${lite ? '#define GLITE' : ''}
      vec3 gNw; float gRoad = 0.0, gPool = 0.0, gRim = 0.0; float gRough, gTurf, gOcc; vec3 gTn, gTu; vec2 gLay; float gTh, gDead = 0.0; // gDead: share of thatch and old leaves, which lie on the soil and let no light through
      float h12(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
      vec2 h22(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
      float turfFar0(float d) { return smoothstep(3.0, 16.0, d); }
      float aa(float s, float w) { return clamp(0.5 - s / w, 0.0, 1.0); }
      // one scan layer; nr = slope (plan east, north) and roughness. With t > 0 a second, turned copy hides the repeat.
      float lH; // height of the layer at this point, 0..1 of the canopy (alpha 0.4 .. 1); without a height channel, as on phones, 1
      // where straw, leaves and soil come through: the same share of the lawn with heights (a mean of 0.48, straw 0.18) as without; DEEP: what the light lost between the blades is given back, so the lawn keeps its tone
      #ifdef GLITE
        #define HSTRAW 0.55
        #define HLEAF 0.62
        #define HSOIL 0.85
        #define DEEP 1.0
      #else
        #define HSTRAW 0.66
        #define HLEAF 1.14
        #define HSOIL 1.21
        #define DEEP 1.35
      #endif
      void lay(float l, vec2 q, vec2 dx, vec2 dy, float t, out vec3 c, out vec3 nr) {
        #ifdef GLITE
        vec4 k = textureGrad(uGC, vec3(q, l), dx, dy); vec2 s = textureGrad(uGM, vec3(q, l), dx, dy).ag; c = k.rgb * 5.0; lH = (k.a - 0.4) / 0.6; nr = vec3(s * 2.0 - 1.0, 0.85);
        #else
        c = textureGrad(uGC, vec3(q, l), dx, dy).rgb * 5.0; vec4 a = textureGrad(uGM, vec3(q, l), dx, dy); nr = a.rgb; lH = (a.a - 0.4) / 0.6; nr.xy = nr.xy * 2.0 - 1.0;
        if (t > 0.01) { const mat2 M = mat2(0.62, 0.55, -0.55, 0.62); vec3 c2 = textureGrad(uGC, vec3(M * q + 0.37, l), M * dx, M * dy).rgb * 5.0; a = textureGrad(uGM, vec3(M * q + 0.37, l), M * dx, M * dy); vec3 n2 = a.rgb; lH = mix(lH, (a.a - 0.4) / 0.6, t); n2.xy = (n2.xy * 2.0 - 1.0) * mat2(0.75, 0.66, -0.66, 0.75); c = mix(c, c2, t); nr = mix(nr, n2, t); }
        #endif
      }
      #ifndef GLITE
      uniform sampler2D uGL;
      // The photographed car park, laid as three overlapping pieces, each turned and shifted at random every 19 m: tyre tracks and stains never come back.
      vec2 lotScan(vec2 q, vec2 dx, vec2 dy) {
        vec2 u = q / 19.0, s = u + (u.x + u.y) * 0.36603, i = floor(s), f = s - i; float up = step(1.0, f.x + f.y); vec3 w = up > 0.5 ? vec3(f.x + f.y - 1.0, 1.0 - f.x, 1.0 - f.y) : vec3(1.0 - f.x - f.y, f.x, f.y);
        w = pow(w, vec3(6.0)); w /= w.x + w.y + w.z; vec2 r = vec2(0.0);
        for (int k = 0; k < 3; k++) { if (w[k] < 0.01) continue; vec2 v = i + (k == 0 ? vec2(up) : k == 1 ? vec2(1.0 - up, up) : vec2(up, 1.0 - up)), h = h22(v + 17.0); float a = floor(h12(v) * 4.0) * 1.5708 + (h.x - 0.5) * 0.5 - 0.041, c = cos(a), e = sin(a); mat2 M = mat2(c, e, -e, c) / 30.0; r += w[k] * (textureGrad(uGL, M * q + h * 7.0, M * dx, M * dy).rg - 0.5); }
        return r / sqrt(dot(w, w)); // blending would wash the marks out
      }
      #endif
      // distance to the joints of an irregular mosaic: cracks
      float shards(vec2 p) { vec2 i = floor(p), f = p - i; float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + h22(i + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else b = min(b, d); } return sqrt(b) - sqrt(a); }`)
      .replace('void main() {', 'void main() {\n' + (cave == null ? '' : ` if (vGP.x > -98.05 && vGP.x < -92.6 && abs(vGP.z + 2.8) < 4.6 && vGP.y > ${cave.toFixed(2)}) discard;`))
      .replace('#include <map_fragment>', `
      {
        vec2 q = vec2(vGP.x, -vGP.z), dx = dFdx(q), dy = dFdy(q), guv = (q - uGBd.xy) / uGBd.zw;
        float dist = distance(cameraPosition, vGP), foot = max(length(dx), length(dy)), fine = min(length(dx), length(dy)), nr = 1.0 - smoothstep(14.0, 40.0, dist);
        float inb = step(abs(guv.x - 0.5), 0.4995) * step(abs(guv.y - 0.5), 0.4995);
        vec4 A, B; gMaps(guv, A, B) A *= inb;
        float sW = (0.5 - A.r) * 4.0, sR = (0.5 - A.g) * 4.0, sP = (0.5 - A.b) * 4.0, sS = (0.5 - A.a) * 16.0;
        float wW = max(fwidth(sW), 0.004), wR = max(fwidth(sR), 0.004), wP = max(fwidth(sP), 0.004);
        vec4 n1 = texture2D(uGN, q / 173.0), n2 = texture2D(uGN, q / 23.0), n3 = texture2D(uGN, q / 4.1), n4 = texture2D(uGN, q / 0.9);
        gAloft = max(smoothstep(0.07, 0.2, fine), smoothstep(30.0, 80.0, cameraPosition.y - vGP.y)); if (gAloft > 0.0) { vec4 nm = textureLod(uGN, vec2(0.5), 14.0); n3 = mix(n3, nm, gAloft * 0.9); n4 = mix(n4, nm, gAloft * 0.9); }
        { float past = length(max(abs(guv - 0.5) - 0.4992, 0.0) * uGBd.zw); B = mix(B, vec4(0.5, 0.5, 0.0, 0.0), smoothstep(0.0, 70.0, past + step(0.01, past) * 45.0 * (n2.g - 0.35))); } // woods and shade run out beyond the survey instead of ending in a line
        // turf creeps over the slab edge, unevenly
        float creep = nr * ((n3.g - 0.3) * 0.075 + (n4.r - 0.5) * 0.045), mW = aa(sW + creep, wW), mP = aa(sP + creep * 0.9, wP), mR = aa(sR, wR); gRoad = mR;
        float cb = smoothstep(0.15, 1.5, sW) * smoothstep(0.15, 1.5, sP), mC = aa(sR - ${CURB.w.toFixed(2)}, wR) * (1.0 - mR) * smoothstep(0.02, 0.12, cb);
        mW *= 1.0 - mR; mP *= 1.0 - mR; mW *= 1.0 - mP; mC *= 1.0 - max(mW, mP);
        float hard = clamp(mW + mP + mR + mC, 0.0, 1.0), sH = min(min(sW, sP), sR);
        vec3 col = vec3(0.0), c, n; vec2 slope = vec2(0.0); gRough = 0.0; gTurf = 0.0; gOcc = 1.0; gTn = gTu = vec3(0.0, 1.0, 0.0); gLay = vec2(0.0); gTh = 1.0;
        float blend = smoothstep(0.35, 0.65, n3.b);
        if (hard < 0.998) {
          float tw = mix(1.0, max(1.0, 1.9 / max(foot, 0.02)), gAloft); gMow = (1.0 - gAloft) * (1.0 - smoothstep(0.35, 1.1, foot)); // from a height the scan's own repeat, 1.9 m, would show as a checker: there only its mean
          Sward w = sward(q, sW, sP, sH, sS, B, n1, n2, n3, n4); vec3 lt = w.tint; float wood = w.wood, mead = w.mead, bare = w.bare, tf = turfFar0(dist);
          lay(0.0, q / 1.9, dx / 1.9 * tw, dy / 1.9 * tw, blend, c, n); // baked from the blades that stand on it (tools/turf)
          vec3 g = lt * c; vec2 gs = n.xy; float gr = mix(0.62, 0.85, tf), gh = lH; gLay = vec2(w.lay.x, -w.lay.y);
          float th = max(w.thin, w.dry * 0.5); if (th > 0.03) { lay(7.0, q / 1.9, dx / 1.9 * tw, dy / 1.9 * tw, blend, c, n); float k = mix(smoothstep(-0.2, 0.2, lH * 0.5 - gh + th * 1.75 - HSTRAW), smoothstep(0.15, 1.0, th), tf); g = mix(g, STRAW * mix(1.0, 0.66, tf) /* from afar as dark as it lies: between the blades */ * c * mix(vec3(1.0), vec3(0.72, 0.8, 0.6), mead) * mix(vec3(1.0), vec3(0.60, 0.56, 0.50), smoothstep(0.10, 0.40, B.a)), k * 0.9); gs = mix(gs, n.xy, k); gh = mix(gh, lH + 0.25, k); gDead = k * 0.8; }
          float ring = smoothstep(0.10, 0.62, B.a + (n3.r - 0.5) * 0.22 + (n4.g - 0.5) * 0.14) * smoothstep(0.98, 0.85, B.a) * (1.0 - wood) * inb; if (ring > 0.02) { lay(1.0, mat2(0.6, 0.8, -0.8, 0.6) * q / 2.3, dx / 2.3, dy / 2.3, blend, c, n); float k = mix(smoothstep(-0.12, 0.12, lH * 0.6 - gh + ring * 1.1 - HLEAF + (n3.g - 0.5) * 0.7), ring * 0.45, tf); g = mix(g, mix(1.0, 0.75, tf) * c * mix(vec3(0.150, 0.098, 0.048), vec3(0.205, 0.150, 0.078), n2.r), k); gs = mix(gs, n.xy, k); gr = mix(gr, 0.93, k); gDead = mix(gDead, 1.0, k); } // what rakes and mowers leave round a trunk: old leaves among thin grass
          if (wood > 0.01) {
            lay(1.0, q / 2.6, dx / 2.6, dy / 2.6, blend, c, n); vec3 lf = c * mix(vec3(0.150, 0.098, 0.048), vec3(0.205, 0.150, 0.078), n2.r); vec2 ls = n.xy;
            float duff = smoothstep(0.55, 0.85, n3.b * 0.5 + n2.g * 0.5) * 0.75; if (duff > 0.02) { lay(5.0, q / 1.7, dx / 1.7, dy / 1.7, 0.0, c, n); lf = mix(lf, c * vec3(0.062, 0.043, 0.028), duff); ls = mix(ls, n.xy, duff); }
            lf = mix(lf, lt * 0.9 * dot(c, vec3(0.333)), smoothstep(0.62, 0.86, n2.b * 0.5 + n3.r * 0.5) * 0.6);
            g = mix(g, lf, wood); gs = mix(gs, ls, wood); gr = mix(gr, 0.93, wood);
          }
          g *= mix(1.0, mix(0.70, 1.0, smoothstep(2.0, 15.0, dist)) * mix(DEEP, 1.0, tf), 1.0 - wood); /* dark between the plants while the blades themselves carry the light */ float turfy = 1.0 - wood; float shore = smoothstep(2.6, 0.7, sS + (n2.r - 0.5) * 2.4 + (n3.g - 0.5) * 1.2); bare = max(bare, shore);
          if (bare > 0.01) { lay(5.0, q / 1.5, dx / 1.5, dy / 1.5, blend, c, n); vec3 g0 = g, so = c * mix(vec3(0.150, 0.108, 0.070), vec3(0.108, 0.080, 0.054), n2.g); float kb = mix(smoothstep(-0.18, 0.18, dot(c, vec3(0.16)) - gh * 0.7 + bare * 1.7 - HSOIL), bare, tf); /* the blades at its rim stay on top */ g = mix(g0, so, kb); gs = mix(gs, n.xy, kb); bare = kb; gr = mix(gr, 0.95, bare); }
          float peb = shore * smoothstep(0.50, 0.62, n2.a * 0.45 + n3.b * 0.55) * smoothstep(2.4, 1.0, sS); if (peb > 0.01) { lay(6.0, q / 1.4, dx / 1.4, dy / 1.4, 0.0, c, n); peb *= smoothstep(0.35, 0.75, dot(c, vec3(0.333)) + peb * 0.5); g = mix(g, c * vec3(0.200, 0.180, 0.155), peb); gs = mix(gs, n.xy, peb); }
          float wet = smoothstep(0.75, 0.12, sS + (n3.r - 0.5) * 0.5); g *= 1.0 - 0.62 * wet; gr = mix(gr, 0.7, wet); float sunk = smoothstep(-0.02, -0.30, sS); g *= 1.0 - 0.45 * sunk; gr = mix(gr, 1.0, sunk); // the bed is matt: only the surface above it shines
          // hollows and tufts: the lidar grade is smooth, real ground is not
          vec2 und = swardSlope(q) * (1.0 - smoothstep(60.0, 260.0, dist)); gTh = gh; gTurf = (1.0 - bare) * turfy;
          gTn = normalize(vec3(gs.x, sqrt(max(0.04, 1.0 - dot(gs, gs))), -gs.y) + vec3(und.x, 0.0, -und.y)); gTu = normalize(vec3(und.x, 1.0, -und.y) + vec3(vGNw.x, 0.0, vGNw.z) / max(vGNw.y, 0.3) * tf);
          gs = mix(gs, gs * 0.3, gTurf) + und;
          // fallen leaves past those that lie there one by one (src/lying.js): single ones as long as a pixel can show them, then the tint they add up to, in clumps with grass between
          float lie = max(w.fall * (1.0 - 0.80 * smoothstep(0.45, 0.85, w.fall)), 0.02 * (1.0 - mead)) /* under the crowns the carpet of src/ambient.js lies already */ * turfy * smoothstep(0.0, 0.10, sH) * smoothstep(13.0, 26.0, dist + gAloft * 30.0); if (lie > 0.004) {
            float cl = smoothstep(0.30, 0.72, n3.r * 0.45 + n4.b * 0.35 + n2.b * 0.20), den = min(1.0, lie * (0.30 + 1.7 * cl) * (1.0 + 0.9 * smoothstep(0.8, 0.05, sH))), one = 1.0 - smoothstep(0.05, 0.16, foot), sp = 0.0; vec3 lc = vec3(0.0);
            if (one > 0.0) for (int i = 0; i < 2; i++) { vec2 st = q / (0.26 + 0.09 * float(i)) + float(i) * 7.3, ce = floor(st), h = h22(ce + 3.0), o = h * 0.5 + 0.25, p = (st - ce - o) * (0.26 + 0.09 * float(i)); float an = h.x * 6.283, r = 0.030 + 0.030 * h.y; p = mat2(cos(an), sin(an), -sin(an), cos(an)) * p * vec2(1.0, 1.5); float in_ = step(h12(ce + 9.0), den * 1.1) * clamp((r - length(p)) / max(foot, 0.008) + 0.5, 0.0, 1.0) * min(1.0, 2.0 * r / max(foot, 0.008)); if (in_ > sp) { sp = in_; lc = mix(mix(vec3(0.330, 0.215, 0.050), vec3(0.300, 0.130, 0.035), step(0.65, h.y)), vec3(0.165, 0.098, 0.040), step(0.6, h12(ce + 21.0))); } }
            g = mix(mix(g, vec3(0.205, 0.158, 0.056), den * 0.42), mix(g, lc, sp), one); float cov = mix(den * 0.55, sp, one); gTurf *= 1.0 - 0.8 * cov; gDead = max(gDead, cov); }
          gOcc = mix(sP < sW ? 0.86 : 0.55, 1.0, smoothstep(0.0, 0.07, sH + (sP < sW ? creep * 0.9 : 0.0))); // beside a slab that stands proud there is a crevice; pavers lie level with the turf
          col = g; slope = gs; gRough = gr; gOcc = mix(gOcc, 0.8, sunk); gs *= 1.0 - 0.6 * sunk; slope = gs;
        }
        if (hard > 0.002) {
          vec3 pc = vec3(0.0); vec2 ps = vec2(0.0); float pr = 0.0;
          float near2 = 1.0 - smoothstep(20.0, 55.0, dist), ck = 1.0; if (near2 > 0.01) { vec2 cq = q + (n4.rg - 0.5) * 0.07 + (n3.rg - 0.5) * 0.36; ck = shards(cq / 3.6) * 3.6; }
          if (mW + mC > 0.002) {
            lay(2.0, q / 2.5, dx / 2.5, dy / 2.5, blend, c, n); vec3 k = mix(vec3(1.0), c, 0.7) * vec3(0.300, 0.272, 0.228); // broomed walk, a few decades old
            k *= 1.0 + 0.22 * (n2.r - 0.5); // joints: walks/store.js, on phones walks/lines.js
            k *= 1.0 - 0.30 * smoothstep(0.62, 0.95, n2.b * 0.55 + n3.r * 0.45) - 0.16 * smoothstep(0.6, 0.9, n4.b) * nr;
            float ed = smoothstep(-0.30, 0.0, sW) * step(mC, 0.5); k *= mix(vec3(1.0), vec3(0.66, 0.64, 0.52), ed * (0.35 + 0.65 * n3.g));
            { vec2 gi = floor(q / 0.31), gf = q / 0.31 - gi - 0.2 - 0.6 * h22(gi); float gum = step(0.86, h12(gi + 3.7)) * (1.0 - smoothstep(0.035, 0.055, length(gf) + (n4.a - 0.5) * 0.02)) * nr; k *= 1.0 - 0.5 * gum; }
            ps += n.xy * 0.45 * (mW + mC);
            float cr = (1.0 - smoothstep(0.002, 0.007 + fine, ck)) * smoothstep(0.56, 0.62, n2.g) * near2 * mW * min(1.0, 0.012 / max(fine, 0.001)); k *= 1.0 - 0.7 * cr;
            if (mC > 0.01) { k = mix(k, k * mix(0.82, 1.05, n3.g), mC); }
            pc += k * (mW + mC); pr += mix(0.86, n.z, 0.5) * (mW + mC);
            vec2 ds = vec2(dFdx(sW), dFdy(sW)); float det = dx.x * dy.y - dx.y * dy.x; if (abs(det) > 1e-9 && nr > 0.01) { vec2 g2 = vec2(ds.x * dy.y - ds.y * dx.y, ds.y * dx.x - ds.x * dy.x) / det; ps += g2 / max(length(g2), 1.0) * 0.8 * smoothstep(-0.045, -0.005, sW) * mW * nr; }
          }
          if (mP > 0.002) { // concrete pavers laid square to the campus grid
            const mat2 M = mat2(0.99915, -0.0412, 0.0412, 0.99915); vec2 u = M * q / 2.0; lay(4.0, u, M * dx / 2.0, M * dy / 2.0, 0.0, c, n);
            vec3 k = mix(vec3(dot(c, vec3(0.333))), c, 0.7) * vec3(0.300, 0.230, 0.156) * (0.84 + 0.34 * n2.r); vec2 pv = floor(u * vec2(10.0, 5.0)); k *= 0.9 + 0.2 * h12(pv); k *= 1.0 - 0.28 * smoothstep(0.6, 0.95, n2.b * 0.5 + n3.r * 0.5);
            float wash = smoothstep(0.42, 0.0, -sP + (n3.g - 0.4) * 0.34 + (n4.r - 0.5) * 0.16) * smoothstep(0.0, 0.3, min(sW, sR)); k = mix(k, vec3(0.128, 0.104, 0.072) * (0.8 + 0.4 * n4.b), 0.62 * wash); // soil and old clippings washed on from the lawn beside it: no ruled line
            pc += k * mP; ps += n.xy * 0.8 * mP; pr += mix(0.92, n.z, 0.4) * mP;
          }
          if (mR > 0.002) {
            lay(3.0, q / 1.15, dx / 1.15, dy / 1.15, blend, c, n); float ro = 0.88;
            #ifdef GLITE
            vec3 k = c * mix(vec3(0.074, 0.071, 0.067), vec3(0.112, 0.107, 0.099), n1.r * 0.5 + n2.r * 0.5); // sun-bleached binder, pale stone
            { vec2 pi = floor(q / 17.0), pf = q - (pi + 0.5) * 17.0 - (h22(pi + 5.0) - 0.5) * 7.0, hs = 0.7 + 2.6 * h22(pi + 9.0); vec2 d2 = abs(pf) - hs; float d = max(d2.x, d2.y) + (n4.r - 0.5) * 0.03, onp = step(0.72, h12(pi)); float pm = aa(d, max(foot, 0.01)) * onp; k *= mix(1.0, 0.66, pm); k *= 1.0 - 0.45 * onp * aa(abs(d) - 0.03, max(foot, 0.01)) * min(1.0, 0.06 / foot); }
            #else
            const mat2 GR = mat2(0.99915, -0.0412, 0.0412, 0.99915); float cls = 1.0 - smoothstep(0.0040, 0.0085, fine); vec2 wide = mix(vec2(1.0), max(vec2(1.0), 0.12 / max(vec2(length(dx), length(dy)), 1e-4)), cls); // near by the photograph gives tone only, the grain is the fine scan's
            vec2 g = GR * q, sc = lotScan(q, dx * wide.x, dy * wide.y); // g: square to the campus grid, as the lots are
            vec3 k = mix(vec3(1.0), c, mix(0.6, 1.0, cls)) * mix(vec3(0.095, 0.0945, 0.0935), vec3(0.125, 0.1235, 0.121), n1.r); // binder bleached by the sun, pale stone showing
            k *= max(1.0 + mix(1.75, 1.3, cls) * sc.x, 0.18); ro += sc.y * 0.8;
            // the paver's passes, 3.7 m wide, each load a little different; the seam between two opens first
            float ln = g.x / 3.7, li = floor(ln + 0.5), ld = abs(ln - li) * 3.7 + (n4.g - 0.5) * 0.02, lane = floor(ln), load1 = floor(g.y / 38.0 + h12(vec2(lane, 3.0)));
            k *= 0.955 + 0.09 * h12(vec2(lane, load1)); float seam = (1.0 - smoothstep(0.006, 0.014 + foot, ld)) * min(1.0, 0.02 / foot) * smoothstep(0.42, 0.60, n2.b * 0.5 + n1.a * 0.2 + h12(vec2(li, 7.0)) * 0.3); k *= 1.0 - 0.55 * seam;
            // square-cut repairs of every age: black when fresh, bleached and sunk into the rest after some years, with a line of tar round them
            for (int e = 0; e < 2; e++) { float C = e == 0 ? 31.0 : 13.0; vec2 pi = floor(g / C + float(e) * 0.37), r1 = h22(pi + 5.0 + float(e) * 40.0), r2 = h22(pi + 9.0 + float(e) * 40.0); if (h12(pi + float(e) * 3.0) < (e == 0 ? 0.66 : 0.80)) continue;
              vec2 hs = e == 0 ? vec2(0.6 + 1.2 * r2.x, 1.5 + 5.5 * r2.y * r2.y) : 0.35 + 0.8 * r2; if (r1.x > 0.5) hs = hs.yx; vec2 pf = g - (pi - float(e) * 0.37 + 0.5) * C - (r1 - 0.5) * (C - 2.0 * hs) * 0.9; float tw = (r2.x - 0.5) * 0.09; pf += vec2(-pf.y, pf.x) * tw;
              vec2 d2 = abs(pf) - hs; float d = max(d2.x, d2.y) + (n4.r - 0.5) * 0.05, age = h12(pi + 21.0), pm = aa(d, max(foot, 0.012)), tr = aa(abs(d) - 0.03 * (0.4 + n3.g), max(foot, 0.01)) * min(1.0, 0.05 / foot);
              k *= mix(1.0, mix(0.64, 1.13, age), pm); k = mix(k, vec3(0.03), tr * 0.6 * (1.0 - 0.6 * age)); }
            // engines have stood here
            { float dr = clamp((B.r - 0.5) * 5.6, 0.0, 1.0) * smoothstep(0.30, 0.75, n4.b * 0.5 + n3.r * 0.35 + n2.g * 0.25); k *= 1.0 - 0.62 * dr; ro -= 0.25 * dr; }
            #endif
            // hairline cracks, and tar where they were sealed
            float seal = smoothstep(0.50, 0.56, n1.b * 0.4 + n2.g * 0.6), wd = mix(0.003, 0.017 + 0.015 * n3.g, seal), tar = (1.0 - smoothstep(wd, wd + 0.004 + foot, ck)) * smoothstep(0.44, 0.52, n2.a * 0.5 + n2.r * 0.5) * near2 * min(1.0, wd * 3.0 / max(foot, 0.001));
            k = mix(k, vec3(0.034, 0.033, 0.032), tar * mix(0.6, 0.8, seal)); /* gone grey with the years */ ro = mix(ro, 0.74, tar * seal); n.xy *= 1.0 - tar * seal;
            k *= 1.0 - 0.35 * smoothstep(0.70, 0.95, n3.r * 0.6 + n4.b * 0.4) * smoothstep(0.4, 0.7, n2.b); // oil
            float gut = smoothstep(-0.55, -0.02, sR + (n3.r - 0.5) * 0.3); k = mix(k, k * vec3(0.80, 0.70, 0.56), gut * 0.8);
            pc += k * mR; ps += n.xy * 0.7 * mR; pr += ro * mR;
          }
          // this morning's shower lingers where the paving dips
          float lw = B.a * 0.72 + (n2.r - 0.5) * 0.55 + (n3.g - 0.5) * 0.16, pud = smoothstep(0.80, 0.86, lw), damp = smoothstep(0.52, 0.80, lw);
          
          #ifndef GLITE
          { damp *= 1.0 - 0.75 * mR; float w0 = poolW(B.r) + (n3.g - 0.5) * 0.009 + (n4.r - 0.5) * 0.004, w = w0 - (lH - 0.5) * 0.010; // asphalt drains and dries first, but for the hollows; at the rim the stones stand out of the water first
            pud = poolW(B.r) < -0.032 ? 0.0 : clamp(w / max(fwidth(w), 0.0007) + 0.5, 0.0, 1.0); gRim = smoothstep(-0.010, -0.002, w0) * hard; gRim = max(gRim, damp * hard); gPool = pud * hard; }
          #endif
          #ifdef GLITE
          pc *= 1.0 - 0.42 * damp - 0.22 * pud; pr = mix(pr, 0.42, damp * 0.6); pr = mix(pr, 0.035 * hard, pud); ps *= 1.0 - 0.985 * pud;
          #else
          pc *= mix(1.0 - max(0.42 * damp, 0.26 * gRim), 0.45, pud); pr = mix(pr, mix(0.42, 0.70, gRim) * hard, max(damp * 0.6, gRim)); pr = mix(pr, 0.03 * hard, step(0.5, pud)); ps *= 1.0 - pud;
          #endif
          col = mix(col, pc / max(hard, 0.01), hard); slope = slope * (1.0 - hard) + ps; gRough = gRough * (1.0 - hard) + pr; gTurf *= 1.0 - hard; gOcc = mix(gOcc, 1.0, hard);
        }
        diffuseColor.rgb = col * gOcc; float sf = 1.0 - 0.6 * smoothstep(40.0, 200.0, dist);
        #ifdef GLITE
          gNw = normalize(normalize(vGNw) + vec3(slope.x, 0.0, -slope.y) * sf);
        #else
          gNw = normalize(mix(normalize(vGNw), vec3(0.0, 1.0, 0.0), gPool) + vec3(slope.x, 0.0, -slope.y) * sf); // water lies level
        #endif
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, 0.03, 1.0);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifndef GLITE\n material.specularColor = mix(material.specularColor, vec3(0.02), max(gPool, gRim)); { float r = 1.0 - 0.75 * gRim * (1.0 - gPool); material.specularColor *= r; material.specularF90 *= r; } /* damp, not wet: darker, with no glare against the sun */\n #endif')
      // open shade on asphalt: buildings, tents and people round it throw sunlight in, a blue sky alone leaves it nearly black and far too blue
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n #ifndef GLITE\n if (gPool > 0.0) { vec4 b = waterSees(vGP, uGB, uGN, uGBd); vec3 s = reflectedLight.indirectSpecular; s = mix(s, dot(s, vec3(0.25, 0.60, 0.15)) * vec3(0.96, 1.0, 1.05), 0.92) * mix(1.0, 1.5, smoothstep(0.30, 0.08, normalize(cameraPosition - vGP).y)); /* the lowest sky is the brightest, and the film curve washes the blue out of the bright sky, not out of its fainter image: done here, so that both match */ reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mix(s, waterF(vGP) * b.rgb, b.a), gPool); }\n #endif\n { float side = 1.0 - smoothstep(0.35, 0.7, dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), road = max(gRoad, side), l = dot(reflectedLight.indirectDiffuse, vec3(0.30, 0.59, 0.11)); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, mix(reflectedLight.indirectDiffuse, l * vec3(1.10, 1.02, 0.94), 0.62) * (1.75 + side * 0.95) /* the face of a kerb sees the sunny road, not the sky */, road); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize((viewMatrix * vec4(gNw, 0.0)).xyz); tfN = gTn; tfT = gTh; tfK = gTurf; tfPen = 0.17 * gTurf; tfTr = 0.7 - 0.6 * gDead; tfUp = gTu; tfLay = gLay; tfFar = turfFar(length(vViewPosition));');
    turfLit(sh);
  });
}

// ---------------- terrain mesh ----------------
// 128 m tiles over the lidar grid, each with four index lists; the near ones use every sample.
// Phones: one grid of 64 x 64 for all of them, laid where aTile says and lifted by the shader out of the height texture that the grass uses too: the same corners, no buffers (22 MB), one draw for each of the four levels.
function gridTiles(mat) {
  const T = TER.t, N = 64, R = N + 1, nx = Math.floor((T.W - 1) / 8) * 8, ny = Math.floor((T.H - 1) / 8) * 8, group = new THREE.Group(), pos = [], tiles = []; U.uTNM.value.set(nx, ny);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push(i, 0, j); for (const k of [0, N]) for (let i = 0; i <= N; i++) pos.push(i, -0.7, k); for (const k of [0, N]) for (let j = 0; j <= N; j++) pos.push(k, -0.7, j);
  const P = new THREE.BufferAttribute(new Float32Array(pos), 3), ball = new THREE.Sphere(new THREE.Vector3(T.x0 + nx, 0, -(T.y0 + ny)), Math.hypot(nx, ny) + 60);
  for (let r = 0; r < ny; r += N) for (let c = 0; c < nx; c += N) { const w = Math.min(N, nx - c), h = Math.min(N, ny - r); tiles.push({ c, r, x0: T.x0 + (c + 0.5) * 2, x1: T.x0 + (c + w + 0.5) * 2, z1: -(T.y0 + (r + 0.5) * 2), z0: -(T.y0 + (r + h + 0.5) * 2), k: -1 }); }
  const V = (i, j) => j * R + i, base = R * R, lv = [1, 2, 4, 8].map((s) => {
    const a = []; for (let j = 0; j < N; j += s) for (let i = 0; i < N; i += s) a.push(V(i, j), V(i + s, j), V(i, j + s), V(i + s, j), V(i + s, j + s), V(i, j + s));
    for (let i = 0; i < N; i += s) { const p = base + i, q = p + s, t = p + R, u = i + base + 2 * R, v = u + R; a.push(V(i, 0), p, V(i + s, 0), V(i + s, 0), p, q, V(i, N), V(i + s, N), t, V(i + s, N), t + s, t, V(0, i), V(0, i + s), u, V(0, i + s), u + s, u, V(N, i), v, V(N, i + s), V(N, i + s), v, v + s); }
    const g = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute(new Float32Array(tiles.length * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('aTile', at); g.setIndex(new THREE.BufferAttribute(new Uint16Array(a), 1)); g.instanceCount = 0; g.boundingSphere = ball; g.boundingBox = new THREE.Box3().setFromCenterAndSize(ball.center, new THREE.Vector3(nx * 2, 120, ny * 2));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; group.add(m); return { g, at }; });
  const put = (cam, near = 150) => { let same = true; for (const t of tiles) { const d = cam ? Math.hypot(Math.max(t.x0 - cam.x, 0, cam.x - t.x1), Math.max(t.z0 - cam.z, 0, cam.z - t.z1)) : 1e9, k = d < near ? 0 : d < near * 2.6 ? 1 : d < near * 6 ? 2 : 3; if (k !== t.k) { t.k = k; same = false; } } if (same) return;
    for (const l of lv) l.g.instanceCount = 0; for (const t of tiles) { const l = lv[t.k]; l.at.setXY(l.g.instanceCount++, t.c, t.r); } for (const l of lv) l.at.needsUpdate = true; };
  put(null); group.userData.update = put; return group;
}
export function terrainTiles(mat) {
  if (/T\b/.test(mat.userData.key || '')) return gridTiles(mat);
  const T = TER.t, N = 64, nx = Math.floor((T.W - 1) / 8) * 8, ny = Math.floor((T.H - 1) / 8) * 8, group = new THREE.Group(), tiles = [], idx = new Map();
  const at = (c, r) => T.d[Math.max(0, Math.min(T.H - 1, r)) * T.W + Math.max(0, Math.min(T.W - 1, c))];
  const index = (w, h) => {
    const key = w + ',' + h; if (idx.has(key)) return idx.get(key);
    const V = (i, j) => j * (w + 1) + i, base = (w + 1) * (h + 1); // skirt vertices follow the rim: bottom, top, left, right
    const out = [1, 2, 4, 8].map((s) => {
      const a = []; for (let j = 0; j < h; j += s) for (let i = 0; i < w; i += s) a.push(V(i, j), V(i + s, j), V(i, j + s), V(i + s, j), V(i + s, j + s), V(i, j + s));
      for (let i = 0; i < w; i += s) { const p = base + i, q = base + i + s, t = base + w + 1; a.push(V(i, 0), p, V(i + s, 0), V(i + s, 0), p, q, V(i, h), V(i + s, h), t + i, V(i + s, h), t + i + s, t + i); }
      for (let j = 0; j < h; j += s) { const l = base + 2 * (w + 1) + j, r = l + h + 1; a.push(V(0, j), V(0, j + s), l, V(0, j + s), l + s, l, V(w, j), r, V(w, j + s), V(w, j + s), r, r + s); }
      return new THREE.BufferAttribute(new Uint16Array(a), 1);
    }); idx.set(key, out); return out;
  };
  for (let R0 = 0; R0 < ny; R0 += N) for (let C0 = 0; C0 < nx; C0 += N) {
    const w = Math.min(N, nx - C0), h = Math.min(N, ny - R0), pos = [], nor = [];
    const put = (i, j, dy) => { const c = C0 + i, r = R0 + j, gx = (at(c + 1, r) - at(c - 1, r)) / 4, gy = (at(c, r + 1) - at(c, r - 1)) / 4, l = 32767 / Math.hypot(gx, gy, 1); pos.push(T.x0 + (c + 0.5) * T.cs, at(c, r) + dy, -(T.y0 + (r + 0.5) * T.cs)); nor.push(-gx * l, l, gy * l, 0); };
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) put(i, j, 0);
    for (let i = 0; i <= w; i++) put(i, 0, -0.7); for (let i = 0; i <= w; i++) put(i, h, -0.7); for (let j = 0; j <= h; j++) put(0, j, -0.7); for (let j = 0; j <= h; j++) put(w, j, -0.7);
    const P = new THREE.Float32BufferAttribute(pos, 3), Q = new THREE.BufferAttribute(new Int16Array(nor), 4, true), geos = index(w, h).map((ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', Q); g.setIndex(ix); return g; });
    geos[0].computeBoundingSphere(); for (const g of geos) g.boundingSphere = geos[0].boundingSphere;
    const m = new THREE.Mesh(geos[2], mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.levels = { geos, at: 2 }; group.add(m); tiles.push({ m, x0: pos[0], x1: pos[0] + w * 2, z1: pos[2], z0: pos[2] - h * 2 });
  }
  group.userData.update = (cam, near = 150) => { for (const t of tiles) { const d = Math.hypot(Math.max(t.x0 - cam.x, 0, cam.x - t.x1), Math.max(t.z0 - cam.z, 0, cam.z - t.z1)), k = d < near ? 0 : d < near * 2.6 ? 1 : d < near * 6 ? 2 : 3; level(t.m, k); } };
  return group;
}

// Things laid flat on the ground (paint, courts): drawn a hair nearer than they are, so coarser far terrain never shows through
export function decal(mat, pull = 0.008) {
  return patch(mat, 'decal' + pull, (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 q = vec4(mvPosition.xyz * ${(1 - pull).toFixed(4)}, 1.0); gl_Position = projectionMatrix * q; }`); });
}

// top of the kerb at a plan point, as curbs() draws it: a flat stone, then the earth heaped against its back
export const kerbTop = (maps) => (x, y, g) => { const d = maps.at(x, y), r = d[1]; if (r < 0.05 || r > CURB.w + CURB.back) return null; const h = curbAt(d) * CURB.h; if (h < 0.012) return null; return g + (r < CURB.w ? h : h - (h + 0.03) * (r - CURB.w) / CURB.back); };

// ---------------- curbs ----------------
// The outline comes from a half-metre grid, simplified to 35 mm. Straight runs stay as they are; where it bends, the points left out are taken back
// to 12 mm, the grid's jitter is averaged away, and what still turns more than 7 degrees at a point is rounded once more.
function bends(P, keep) {
  const K = []; keep.forEach((k, i) => { if (k) K.push(i); }); if (K.length < 3) return K.map((i) => P[i]);
  const turn = (a, b, c) => { const x = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return x > Math.PI ? x - 2 * Math.PI : x < -Math.PI ? x + 2 * Math.PI : x; }, len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const T = K.map((i, k) => (k && k < K.length - 1 ? turn(P[K[k - 1]], P[i], P[K[k + 1]]) : 0)), soft = (t) => Math.abs(t) > 0.03 && Math.abs(t) < 0.8;
  const S = P.map((p, i) => { if (i < 2 || i > P.length - 3 || Math.abs(turn(P[i - 2], p, P[i + 2])) > 0.8) return p; const w = [1, 4, 6, 4, 1]; let x = 0, y = 0; for (let k = 0; k < 5; k++) { x += P[i + k - 2][0] * w[k] / 16; y += P[i + k - 2][1] * w[k] / 16; } return [x, y]; });
  let Q = [], C = [];
  for (let k = 0; k + 1 < K.length; k++) {
    const a = K[k], b = K[k + 1], curve = (soft(T[k]) || soft(T[k + 1])) && len(P[a], P[b]) < 14 && !(T[k] * T[k + 1] < 0 && Math.min(Math.abs(T[k]), Math.abs(T[k + 1])) > 0.03 && len(P[a], P[b]) < 1.2);
    Q.push(soft(T[k]) ? S[a] : P[a]); C.push(soft(T[k])); if (!curve) continue;
    const add = []; const st = [[a, b]]; while (st.length) { const [i, j] = st.pop(), p = S[i], q = S[j], L = len(p, q) || 1e-6; let m = -1, d = 0.012; for (let e = i + 1; e < j; e++) { const v = Math.abs((S[e][0] - p[0]) * (q[1] - p[1]) - (S[e][1] - p[1]) * (q[0] - p[0])) / L; if (v > d) { d = v; m = e; } } if (m > 0) { add.push(m); st.push([i, m], [m, j]); } }
    for (const e of add.sort((x, y) => x - y)) { Q.push(S[e]); C.push(true); }
  }
  Q.push(P[K.at(-1)]); C.push(false);
  const O = [Q[0]]; // corner cutting, only at the soft bends
  for (let i = 1; i + 1 < Q.length; i++) { const [a, p, b] = [Q[i - 1], Q[i], Q[i + 1]], t = Math.abs(turn(a, p, b)), la = len(a, p), lb = len(p, b); if (!C[i] || t < 0.12 || t > 0.9 || la < 0.1 || lb < 0.1) { O.push(p); continue; } const r = Math.min(la, lb, 1.6) * 0.32, e = r * Math.tan(t / 2) * 0.35, m = [(a[0] - p[0]) / la + (b[0] - p[0]) / lb, (a[1] - p[1]) / la + (b[1] - p[1]) / lb], l = Math.hypot(m[0], m[1]) || 1; // pushed out by a third of what the cut takes off, so the kerb keeps its line
    const s = -e / l; O.push([p[0] + (a[0] - p[0]) / la * r + m[0] * s, p[1] + (a[1] - p[1]) / la * r + m[1] * s], [p[0] + (b[0] - p[0]) / lb * r + m[0] * s, p[1] + (b[1] - p[1]) / lb * r + m[1] * s]); }
  O.push(Q.at(-1)); return O;
}
// Outline of everything asphalt (marching squares on the road channel), extruded as a 6-inch curb that ramps down to nothing at walks
const FLUSH = 0.037;
export function curbs(maps, mat, tile = 96, foot = []) { // foot: [x, y, r] where crossings end
  const { W, H, S, X0, Y0, A } = maps, V = (i, j) => A[(j * W + i) * 4 + 1] - 127.5, next = new Map(), pt = new Map();
  const cut = (i, j, v) => { const k = (j * W + i) * 2 + v; if (!pt.has(k)) { const a = V(i, j), b = v ? V(i, j + 1) : V(i + 1, j), t = a / (a - b); pt.set(k, [X0 + (i + 0.5 + (v ? 0 : t)) / S, Y0 + (j + 0.5 + (v ? t : 0)) / S]); } return k; };
  for (let j = 1; j < H - 2; j++) for (let i = 1; i < W - 2; i++) {
    const a = V(i, j) > 0, b = V(i + 1, j) > 0, c = V(i + 1, j + 1) > 0, d = V(i, j + 1) > 0, n = a + b + c + d; if (n === 0 || n === 4) continue;
    const e = [() => cut(i, j, 0), () => cut(i + 1, j, 1), () => cut(i, j + 1, 0), () => cut(i, j, 1)], s = [a, b, c, d];
    for (let k = 0; k < 4; k++) if (!s[k] && s[(k + 1) & 3]) { let m = k; do m = (m + 3) & 3; while (s[m] === s[(m + 1) & 3]); if (s[m] && !s[(m + 1) & 3]) next.set(e[k](), e[m]()); } // asphalt on the left
  }
  // where a walk runs along the street the kerb is flush with its slabs; it goes down where a walk crosses (there the floor ends within a step to one side) and at the ramps
  const beside = (x, y, nx, ny) => maps.at(x, y)[0] < -0.05 && [-2.6, 2.6].every((t) => { const d = maps.at(x - ny * t, y + nx * t); return d[0] < 0.1 && d[1] > -0.3; }) && !foot.some((f) => Math.hypot(f[0] - x, f[1] - y) < f[2]);
  const tiles = new Map(), seen = new Set(), emit = (P) => {
    // straight runs keep only what they need
    const keepPt = new Uint8Array(P.length); keepPt[0] = keepPt[P.length - 1] = 1; const st = [[0, P.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let bd = 0.035, bi = -1; const ex = P[b][0] - P[a][0], ey = P[b][1] - P[a][1], L = Math.hypot(ex, ey) || 1e-6; for (let i = a + 1; i < b; i++) { const d = L < 0.01 ? Math.hypot(P[i][0] - P[a][0], P[i][1] - P[a][1]) : Math.abs((P[i][0] - P[a][0]) * ey - (P[i][1] - P[a][1]) * ex) / L; if (d > bd) { bd = d; bi = i; } } if (bi < 0 && b - a > 1 && L > 3) bi = (a + b) >> 1; if (bi > 0) { keepPt[bi] = 1; st.push([a, bi], [bi, b]); } }
    const Q = bends(P, keepPt), n = Q.length; { const a = Q[0], b = Q[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = -(b[1] - a[1]) / L * 0.3, ny = (b[0] - a[0]) / L * 0.3; if (maps.at(mx + nx, my + ny)[1] < maps.at(mx - nx, my - ny)[1]) Q.reverse(); }
    const closed = Math.hypot(Q[0][0] - Q[n - 1][0], Q[0][1] - Q[n - 1][1]) < 0.01;
    // the face stands 45 mm back from the outline: a chord of a bend never dips into the asphalt, whose colour would show on it
    const row = Q.map((p, i) => {
      const a = Q[i ? i - 1 : closed ? n - 2 : 0], b = Q[i < n - 1 ? i + 1 : closed ? 1 : n - 1], la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1e9, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1e9; // outward, away from the asphalt: square to the bend itself, however unequal the two pieces are
      let nx = -(p[1] - a[1]) / la - (b[1] - p[1]) / lb, ny = (p[0] - a[0]) / la + (b[0] - p[0]) / lb; { const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L; }
      const c = curbAt(maps.at(p[0] + nx * 0.3, p[1] + ny * 0.3)), h = Math.max(c * CURB.h, beside(p[0] + nx * 0.3, p[1] + ny * 0.3, nx, ny) ? FLUSH : 0), sec = [[0.045, -0.05, 0], [0.055, h - 0.02, 0], [0.08, h, 1], [CURB.w, h, 1], [CURB.w + CURB.back, -0.03, 2]];
      return { h, v: sec.map(([o, y, k]) => { const x = p[0] + nx * o, z = p[1] + ny * o; return [x, TER.h(x, z) + y, -z, k ? (k === 2 ? nx * 0.12 : 0) : -nx, k ? 1 : 0.15, k ? (k === 2 ? -ny * 0.12 : 0) : ny]; }) };
    });
    for (let i = 0; i + 1 < n; i++) {
      const a = row[i], b = row[i + 1]; if (Math.max(a.h, b.h) < 0.012 || (Math.max(a.h, b.h) <= FLUSH && Math.min(a.h, b.h) < 0.012)) continue;
      const k = Math.floor(Q[i][0] / tile) + ',' + Math.floor(Q[i][1] / tile); let t = tiles.get(k); if (!t) tiles.set(k, t = { p: [], n: [], x: [] });
      const o = t.p.length / 3; for (const r of [a, b]) for (const v of r.v) { t.p.push(v[0], v[1], v[2]); t.n.push(v[3], v[4], v[5]); } for (let m = 0; m < 4; m++) t.x.push(o + m, o + m + 5, o + m + 1, o + m + 1, o + m + 5, o + m + 6);
    }
  };
  const starts = new Set(next.keys()); for (const v of next.values()) starts.delete(v);
  for (const s0 of [...starts, ...next.keys()]) { if (seen.has(s0)) continue; const P = []; let k = s0; while (k !== undefined && !seen.has(k)) { seen.add(k); P.push(pt.get(k)); k = next.get(k); } if (k === s0) P.push(pt.get(k)); if (P.length > 5) emit(P); }
  const g = new THREE.Group(), list = [];
  for (const t of tiles.values()) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); b.setIndex(t.x); b.computeBoundingSphere(); const m = new THREE.Mesh(b, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); list.push(m); }
  next.clear(); pt.clear(); seen.clear(); starts.clear(); tiles.clear(); // update() below keeps this whole scope alive
  g.userData.update = (cam) => { for (const m of list) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - cam.x, s.center.y - cam.y, s.center.z - cam.z) - s.radius < 125; } };
  return g;
}

// ---------------- paint ----------------
export class Paint {
  constructor(lite) { this.p = []; this.x = []; this.c = []; this.l = lite ? [] : null; }
  // a stripe of width w along a -> b, cut short enough to follow the grade
  line(a, b, w, c = 0) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return; if (this.l) { for (let q = 0, m = Math.ceil(L / 16); q < m; q++) this.l.push(a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m, a[0] + (b[0] - a[0]) * (q + 1) / m, a[1] + (b[1] - a[1]) * (q + 1) / m, w, c); return; } const n = Math.ceil(L / 1), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const x = a[0] + ux * L * i / n - uy * s * w / 2, y = a[1] + uy * L * i / n + ux * s * w / 2; this.p.push(x, TER.h(x, y) + 0.006, -y); this.c.push(c); if (i < n && s < 0) { const o = this.p.length / 3 - 1; this.x.push(o, o + 1, o + 3, o, o + 3, o + 2); } }
  }
  // Phones keep each stripe as its two ends and let the shader find the ground (24 bytes instead of 40 a corner: 14 MB of bays and lanes)
  sheet() {
    const K = 16, pos = [], ix = [], L = this.l, g = new THREE.InstancedBufferGeometry(); for (let i = 0; i <= K; i++) { pos.push(i, -1, 0, i, 1, 0); if (i < K) { const o = i * 2; ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const b = new THREE.InstancedInterleavedBuffer(new Float32Array(L), 6); g.setAttribute('aEnds', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aWide', new THREE.InterleavedBufferAttribute(b, 2, 4)); g.instanceCount = L.length / 6;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < L.length; i += 6) { x0 = Math.min(x0, L[i], L[i + 2]); x1 = Math.max(x1, L[i], L[i + 2]); y0 = Math.min(y0, L[i + 1], L[i + 3]); y1 = Math.max(y1, L[i + 1], L[i + 3]); }
    g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, -40, -y1), new THREE.Vector3(x1, 40, -y0)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); this.l = null;
    const m = new THREE.Mesh(g, paintMaterial(true)); m.userData.treatAsOpaque = true; return m;
  }
  mesh() {
    if (this.l) return this.sheet();
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, nor = new Float32Array(n * 3); for (let i = 1; i < nor.length; i += 3) nor[i] = 1; for (let i = 0; i < this.x.length; i += 3) { const [a, b, c] = [this.x[i] * 3, this.x[i + 1] * 3, this.x[i + 2] * 3], P = this.p; if ((P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]) < 0) { const t = this.x[i + 1]; this.x[i + 1] = this.x[i + 2]; this.x[i + 2] = t; } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aYel', new THREE.Float32BufferAttribute(this.c, 1)); g.setIndex(this.x); g.computeBoundingSphere(); this.p = this.x = this.c = null;
    const m = new THREE.Mesh(g, paintMaterial()); m.userData.treatAsOpaque = true; return m; // else N8AO masks its AO without testing depth and the lines show through cars and walls
  }
}
const PAINT_WET = '\n #ifndef GSLIM\n uniform sampler2D uGB; uniform vec4 uGBd; float gWet = 0.0;\n #define poolW(r) ((0.50196 - (r)) * 0.16 - 0.04)\n #endif';
// thermoplastic that has been driven on: scuffed through to the aggregate
export function paintMaterial(sheet) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, transparent: true, depthWrite: false });
  patch(m, sheet ? 'paintS' : 'paint', (sh) => {
    groundUniforms(sh); if (sheet) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aEnds; attribute vec2 aWide; varying float vYel; varying vec3 vGP;' + TERR_GLSL).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', 'vec2 pe = aEnds.zw - aEnds.xy; float pl = length(pe); vec2 pq = aEnds.xy + pe * min(1.0, position.x / ceil(pl)) + vec2(-pe.y, pe.x) / pl * position.y * aWide.x * 0.5; vec3 transformed = vec3(pq.x, terrH(pq) + 0.006, -pq.y); vYel = aWide.y; vGP = transformed;');
    else sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aYel; varying float vYel; varying vec3 vGP;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vYel = aYel; vGP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vYel; varying vec3 vGP; uniform sampler2D uGN;' + PAINT_WET).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n #ifndef GSLIM\n roughnessFactor = mix(roughnessFactor, 0.03, gWet);\n #endif').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifndef GSLIM\n material.specularColor = mix(material.specularColor, vec3(0.02), gWet);\n #endif').replace('#include <map_fragment>', `{ vec4 a = texture2D(uGN, vGP.xz / 0.55), b = texture2D(uGN, vGP.xz / 5.3); diffuseColor.rgb = mix(vec3(0.60, 0.59, 0.55), vec3(0.58, 0.36, 0.045), vYel) * (0.8 + 0.25 * b.g); float wear = a.b * 0.45 + a.a * 0.25 + b.r * 0.55 - 0.08; diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.30, 0.62, wear)); diffuseColor.a = 0.93 * smoothstep(0.20, 0.50, wear); /* tyres have taken the paint off the stones here and there */
        #ifndef GSLIM
        { vec2 q = vec2(vGP.x, -vGP.z); float p = poolW(texture2D(uGB, (q - uGBd.xy) / uGBd.zw).r), w = p + (texture2D(uGN, q / 4.1).g - 0.5) * 0.009 + (texture2D(uGN, q / 0.9).r - 0.5) * 0.004; gWet = p < -0.032 ? 0.0 : clamp(w / max(fwidth(w), 0.0007) + 0.5, 0.0, 1.0); diffuseColor.rgb *= mix(1.0 - 0.35 * smoothstep(-0.011, -0.003, w), 0.36, gWet); } /* under water */
        #endif
      }`);
  });
  return decal(m);
}
