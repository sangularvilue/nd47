// The windows of the hand-built halls, each its own. The far level of a hall holds one flat sheet of glass per real window: that gives a table of
// windows (place, size, a number of its own). Every vertex of glass learns which window it belongs to, and one shader furnishes them all:
// room, blinds, curtains, things on the sill, a sash left open, old wavy panes, dirt. What stands in a window is invented; the windows are not.
import { cavanaughAt } from './signature/north.js';
import { setEdwardAt } from './signature/sted.js';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { patch } from './materials.js';
import { GLASS_GLSL, glassUniforms, MAS } from './masonry.js';
import { treeOpposite } from './opposite.js';

const DORM = /^(Sorin|Walsh|StEdwards|ZahmCavanaugh)/, HUNG = /^(Sorin|MainBuilding|LaFortune|StEdwards|Washington|Crowley)/, // frames modelled as two sashes one above the other; the others are casements
  tables = new Map(), hallOf = (name) => name.split('.')[0];
const hash = (a, b, c) => { let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
const CELL = 4, key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);

// p: the far pack of a hall. One rectangle per window: triangles in one plane that touch
export function findWindows(p, lift = null) { // lift: heights moved after the bake (Main Building)
  const by = new Map();
  for (const m of p.m) {
    if (m.l !== 2 || !/^glass/.test(m.c)) continue;
    const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4), q = m.s / 65535; MeshoptDecoder.decodeVertexBuffer(v, m.n, 20, p.b.subarray(m.v[0], m.v[0] + m.v[1])); MeshoptDecoder.decodeIndexBuffer(ix, m.i, 4, p.b.subarray(m.x[0], m.x[0] + m.x[1]));
    const cut = p.name.startsWith('ZahmCav'), moved = p.name.startsWith('StEdwards');
    const u = new Uint16Array(v.buffer), I = new Uint32Array(ix.buffer), P = (k) => { const t = [m.lo[0] + u[k * 10] * q, m.lo[1] + u[k * 10 + 1] * q, m.lo[2] + u[k * 10 + 2] * q]; return moved ? setEdwardAt(t) : t; };
    for (let i = 0; i < I.length; i += 3) {
      if (cut && cavanaughAt(P(I[i]))) continue; const [a, b, c] = [P(I[i]), P(I[i + 1]), P(I[i + 2])], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let nx = e[1] * f[2] - e[2] * f[1], nz = e[0] * f[1] - e[1] * f[0]; const ny = e[2] * f[0] - e[0] * f[2], L = Math.hypot(nx, ny, nz); if (L < 1e-6 || Math.abs(ny) > 0.3 * L) continue;
      const h = Math.hypot(nx, nz); nx /= h; nz /= h; const us = [a, b, c].map((t) => t[0] * nz - t[2] * nx), ys = [a[1], b[1], c[1]], k = Math.round((Math.atan2(nz, nx) + 7) / 0.0873);
      let l = by.get(k); if (!l) by.set(k, l = []); l.push({ u0: Math.min(...us), u1: Math.max(...us), y0: Math.min(...ys), y1: Math.max(...ys), nx, nz, d: a[0] * nx + a[2] * nz });
    }
  }
  const grid = new Map(), list = [];
  for (const l of by.values()) {
    l.sort((a, b) => a.u0 - b.u0); const par = l.map((_, i) => i), root = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].u0 < l[i].u1 + 0.12; j++) if (Math.abs(l[i].d - l[j].d) < 0.12 && l[j].y0 < l[i].y1 + 0.12 && l[i].y0 < l[j].y1 + 0.12) par[root(i)] = root(j);
    const all = new Map(); l.forEach((t, i) => { const r = root(i), w = all.get(r); if (!w) all.set(r, { ...t }); else { w.u0 = Math.min(w.u0, t.u0); w.u1 = Math.max(w.u1, t.u1); w.y0 = Math.min(w.y0, t.y0); w.y1 = Math.max(w.y1, t.y1); } });
    for (const w of all.values()) {
      if (w.u1 - w.u0 < 0.35 || w.y1 - w.y0 < 0.45) continue;
      const um = (w.u0 + w.u1) / 2, x = w.d * w.nx + um * w.nz, z = w.d * w.nz - um * w.nx; w.x = x; w.z = z; w.s = hash(Math.round(x * 2), Math.round((w.y0 + w.y1) * 2), Math.round(z * 2)) % 3989; list.push(w);
      const r = (w.u1 - w.u0) / 2 + 0.3; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const k = i * 4096 + j; let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(w); }
    }
  }
  if (lift) for (const w of list) { w.y0 = lift(w.y0, w.x, w.z); w.y1 = lift(w.y1, w.x, w.z); }
  tables.set(hallOf(p.name), grid); return list;
}

// the smallest window whose opening holds this point, off: how far in front of or behind the glass still counts, (nx, nz): which way it must face, if given
function windowAt(grid, x, y, z, off, nx = 0, nz = 0) {
  let best = null, area = 1e9; const l = grid.get(key(x, z)); if (l) for (const w of l) {
    if (y < w.y0 - 0.15 || y > w.y1 + 0.15 || Math.abs(x * w.nx + z * w.nz - w.d) > off || ((nx || nz) && nx * w.nx + nz * w.nz < 0.95)) continue;
    const u = x * w.nz - z * w.nx, a = (w.u1 - w.u0) * (w.y1 - w.y0); if (u > w.u0 - 0.1 && u < w.u1 + 0.1 && a < area) { best = w; area = a; }
  } return best;
}

// neighbouring windows were welded together here and there: give every triangle its own three corners
function ownCorners(g) {
  const I = g.index.array, n = I.length, done = new Map(), grow = (src, st) => { const a = new src.constructor(n * st); for (let i = 0; i < n; i++) for (let k = 0; k < st; k++) a[i * st + k] = src[I[i] * st + k]; return a; };
  for (const [name, a] of Object.entries(g.attributes)) {
    if (!a.isInterleavedBufferAttribute) { g.setAttribute(name, new THREE.BufferAttribute(grow(a.array, a.itemSize), a.itemSize, a.normalized)); continue; }
    let b = done.get(a.data); if (!b) done.set(a.data, b = new THREE.InterleavedBuffer(grow(a.data.array, a.data.stride), a.data.stride)); g.setAttribute(name, new THREE.InterleavedBufferAttribute(b, a.itemSize, a.offset, a.normalized));
  }
  g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(n).map((_, i) => i) : new Uint32Array(n).map((_, i) => i), 1));
}

// g: geometry of a mesh m of pack p, still in units of the mesh. aWin: metres from the left and lower edge of the opening, its width and height; aWinS: own number, use (1 = student room, + 2 = sashes that slide up, + 4 = a pale shade in one window of four, about half drawn: the Main Building; its upper panes look pale on the page because they mirror an overcast sky, the nine that mirror trees show one shade, + 8 = white bars across the panes, LaFortune's, + 16 = they are there in relief (barsOf); both by the halls' pages at tour.nd.edu)
export function tagGlass(g, p, m) {
  const grid = tables.get(hallOf(p.name)); if (grid) ownCorners(g);
  const P = g.attributes.position, n = P.count, A = new Float32Array(n * 4), S = new Float32Array(n * 2), use = (DORM.test(p.name) ? 1 : 0) + (HUNG.test(p.name) ? 2 : 0) + (/^MainBuilding/.test(p.name) ? 4 : 0) + (/^LaFortune/.test(p.name) ? (/\.(hi|near)\./.test(p.name) ? 24 : 8) : 0);
  g.setAttribute('aWin', new THREE.BufferAttribute(A, 4)); g.setAttribute('aWinS', new THREE.BufferAttribute(S, 2)); if (!grid) return g;
  const I = g.index.array, at = (i, o) => { o[0] = m.lo[0] + P.getX(i) * m.s; o[1] = m.lo[1] + P.getY(i) * m.s; o[2] = m.lo[2] + P.getZ(i) * m.s; return o; }, a = [], b = [], c = [], seen = use & 8 ? new Map() : null;
  for (let i = 0; i < I.length; i += 3) {
    at(I[i], a); at(I[i + 1], b); at(I[i + 2], c); const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), h = Math.hypot(nx, nz); if (h < 1e-9) continue;
    const w = windowAt(grid, (a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3, 0.25, nx / h, nz / h); if (!w) continue; if (w.bare === undefined) { const u = (w.u0 + w.u1) / 2; w.bare = !treeOpposite(w.nx * w.d + w.nz * u, w.nx * u - w.nz * w.d, w.nx, -w.nz); } if (seen) seen.set(w, Math.max(seen.get(w) ?? -1e9, a[0] * w.nx + a[2] * w.nz));
    for (const [k, q] of [[I[i], a], [I[i + 1], b], [I[i + 2], c]]) { A[k * 4] = q[0] * w.nz - q[2] * w.nx - w.u0; A[k * 4 + 1] = q[1] - w.y0; A[k * 4 + 2] = w.u1 - w.u0; A[k * 4 + 3] = w.y1 - w.y0; S[k * 2] = w.s; S[k * 2 + 1] = use + (w.bare ? 32 : 0); }
  }
  if (seen && /\.(hi|near)\./.test(p.name)) g.userData.bars = barsOf(seen, m); return g;
}

// LaFortune's white glazing bars in relief: one upright, meeting rail and cross bars where the shader paints them from afar (rows as in windowLook). In units of the mesh. seen: window -> how far out its glass lies
function barsOf(seen, m) {
  const P = [], N = [], I = [];
  for (const [w, d] of seen) {
    const W = w.u1 - w.u0, H = w.y1 - w.y0; if (W < 0.5 || H < 1) continue; const at = (u, y, o) => [(w.nx * (d + o) + w.nz * u - m.lo[0]) / m.s, (y - m.lo[1]) / m.s, (w.nz * (d + o) - w.nx * u - m.lo[2]) / m.s];
    const quad = (q, n) => { const k = P.length / 3; for (const v of q) { P.push(...at(...v)); N.push(...n); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }, t = [w.nz, 0, -w.nx], f = [w.nx, 0, w.nz];
    const box = (a, b, y, z, o) => { quad([[a, y, o], [b, y, o], [b, z, o], [a, z, o]], f); if (b - a < z - y) { quad([[b, y, o], [b, y, 0], [b, z, 0], [b, z, o]], t); quad([[a, y, 0], [a, y, o], [a, z, o], [a, z, 0]], t.map((v) => -v)); } else { quad([[a, z, o], [b, z, o], [b, z, 0], [a, z, 0]], [0, 1, 0]); quad([[a, y, 0], [b, y, 0], [b, y, o], [a, y, o]], [0, -1, 0]); } };
    const mid = (w.u0 + w.u1) / 2, tall = H > 2.6, rows = tall ? [0.21, 0.63, 0.87] : [0.25, 0.75], rail = w.y0 + H * (tall ? 0.42 : 0.5);
    box(mid - 0.018, mid + 0.018, w.y0, w.y0 + H * (tall ? 0.985 : 0.96), 0.030); box(w.u0, w.u1, rail - 0.034, rail + 0.034, 0.045); for (const r of rows) box(w.u0 + (r > 0.8 ? 0.06 : 0), w.u1 - (r > 0.8 ? 0.06 : 0), w.y0 + H * r - 0.018, w.y0 + H * r + 0.018, 0.028);
  }
  if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}

// Painted window frames among the plain parts, known by their paint: the unused negative half of the metalness says how worn, most at the sill. v: packed vertices
const PAINT = new Set(['76,70,65,128', '80,74,66,128', '50,52,55,128', '56,57,60,115', '67,59,53,150']);
// Frames as the tour pages of the two halls show them (tour.nd.edu, by eye): Sorin's sashes nearly black in pale casings, those of St Edward's dark brown in brown ones. Bytes in the pack (Sorin: as north.js painted them): bytes instead
const REPAINT = { Sorin3: { '29,26,24': [31, 32, 35], edge: [93, 89, 82] }, StEdwards10: { '76,70,65': [26, 24, 22], '74,66,56': [49, 44, 39] } };
export function wearFrames(p, m, v) {
  const grid = tables.get(hallOf(p.name)); if (!grid || m.c !== 'plain') return; const re = REPAINT[p.name.split('.')[0]];
  const u = new Uint16Array(v.buffer), q = m.s / 65535; let last = null, paint = false, to = null, t0 = '';
  for (let i = 0; i < m.n; i++) {
    const o = i * 20 + 16, k = v[o] << 24 | v[o + 1] << 16 | v[o + 2] << 8 | v[o + 3]; if (k !== last) { last = k; const t = v[o] + ',' + v[o + 1] + ',' + v[o + 2]; paint = PAINT.has(t + ',' + v[o + 3]); to = re?.[t]; t0 = t; } if (!paint && !to) continue;
    const y = m.lo[1] + u[i * 10 + 1] * q, w = windowAt(grid, m.lo[0] + u[i * 10] * q, y, m.lo[2] + u[i * 10 + 2] * q, 0.2); if (!w) continue; if (to) { const x = m.lo[0] + u[i * 10] * q, z = m.lo[2] + u[i * 10 + 2] * q, s = x * w.nz - z * w.nx, edge = re.edge && t0 === '29,26,24' && Math.min(s - w.u0, w.u1 - s) < 0.12 && Math.min(y - w.y0, w.y1 - y) < 0.14; v.set(edge ? re.edge : to, o); } if (!paint) continue; // edge: the casing round the sashes, whose corners lie in the corners of the opening
    const own = 0.25 + 0.75 * (hash(w.s, 5, 9) % 100) / 100, low = 1 - Math.min(1, Math.max(0, (y - w.y0) / 0.9)); v[i * 20 + 11] = 256 - Math.max(1, Math.round(127 * own * (0.35 + 0.65 * low)));
  }
}

// The bake also hung one and the same flat blind before many panes; those go, the shader draws better ones behind the glass. Gives back the triangles left (ix: bytes of the index)
const BLIND = new Set(['86,82,70,229', '97,93,84,242']);
export function dropBlinds(p, m, v, ix) {
  if (m.c !== 'plain' || !tables.has(hallOf(p.name))) return ix;
  const I = new Uint32Array(ix.buffer); let n = 0, was = null, blind = false;
  for (let i = 0; i < I.length; i += 3) { const o = I[i] * 20 + 16, k = v[o] << 24 | v[o + 1] << 16 | v[o + 2] << 8 | v[o + 3]; if (k !== was) { was = k; blind = BLIND.has(v[o] + ',' + v[o + 1] + ',' + v[o + 2] + ',' + v[o + 3]); } if (blind) continue; I[n] = I[i]; I[n + 1] = I[i + 1]; I[n + 2] = I[i + 2]; n += 3; }
  return n === I.length ? ix : new Uint8Array(I.slice(0, n).buffer);
}
export const oldPaint = (mat) => patch(mat, 'oldpaint', (sh) => { // follows basePatch of godquad.js
  sh.fragmentShader = sh.fragmentShader.replace('float metalnessFactor = vRM.y;', 'float metalnessFactor = max(vRM.y, 0.0);')
    .replace('float roughnessFactor = max(0.03, vRM.x);', `float roughnessFactor = max(0.03, vRM.x);
      if (vRM.y < -0.004) { float wear = -vRM.y, px = length(fwidth(vGP)), fine = 1.0 - smoothstep(0.004, 0.022, px);
        float grain = qn(vec3(vGP.x * 85.0, vGP.y * 7.0, vGP.z * 85.0)), n = qn(vGP * vec3(61.0, 27.0, 61.0)) * 0.42 + qn(vGP * vec3(17.0, 5.0, 17.0)) * 0.26 + grain * 0.32, chip = smoothstep(0.84 - wear * 0.27, 0.87 - wear * 0.27, n);
        diffuseColor.rgb *= 0.90 + 0.16 * qn(vGP * 2.3) - 0.10 * wear * qn(vGP * vec3(9.0, 2.0, 9.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.20, 0.165, 0.125), vec3(0.30, 0.275, 0.235), grain), mix(wear * wear * 0.22, chip, fine)); roughnessFactor = mix(roughnessFactor + 0.12 * wear, 0.92, chip * fine); }`);
});

const WINDOW_GLSL = `
      uniform vec3 uSunW; varying vec4 vWin; varying vec2 vWinS;
      float wBar = 0.0; // white glazing bars, drawn on the pane
      #define wId floor(vWinS.x + 0.5) // rounded: the last bits of an interpolated number would shake the hash from pixel to pixel
      float wh(float k) { return mH(vec2(wId + 1.5, k * 17.0 + 3.5)); }
      float wbox(vec2 p, vec2 a, vec2 b, float s) { vec2 q = smoothstep(a - s, a + s, p) * (1.0 - smoothstep(b - s, b + s, p)); return q.x * q.y; }
      // V: view ray, N: outward normal, px: metres per pixel. emi: light coming from inside, alb and sun: what a sunbeam through this window falls on,
      // cov: things right behind the pane, lit by the real daylight; open: no glass here (sash pushed up); dirt: share of the pane that is dusty
      void windowLook(vec3 V, vec3 N, float px, out vec3 emi, out vec3 alb, out float sun, out vec4 cov, out float open, out float dirt) {
        vec3 T = vec3(N.z, 0.0, -N.x), v = vec3(dot(V, T), V.y, max(-dot(V, N), 0.03)); v.xy = mix(vec2(-1.0), vec2(1.0), step(0.0, v.xy)) * max(abs(v.xy), vec2(1e-4));
        vec2 p = vWin.xy, sz = vWin.zw; float use = floor(vWinS.y + 0.5), bare = step(31.5, use); glTree = 1.0 - bare; use -= 32.0 * bare; float relief = step(15.5, use), bars = 1.0; use -= 16.0 * relief; bars = step(7.5, use); use -= 8.0 * bars; float shades = step(3.5, use); use -= 4.0 * shades; float hung = step(1.5, use), dorm = use - 2.0 * hung, s = max(px * 0.6, 1e-4), high = step(3.6, sz.y);
        float a1 = wh(1.0), a2 = wh(2.0), a3 = wh(3.0), a4 = wh(4.0), a5 = wh(5.0), a6 = wh(6.0), a7 = wh(7.0), a8 = wh(8.0), a9 = wh(9.0);
        // the room, in metres: wider than its window, the floor below the sill
        float rw = max(sz.x + 1.5, 3.1), x0 = (sz.x - rw) * (0.25 + 0.5 * a1), x1 = x0 + rw, yF = high > 0.5 ? -0.3 : -0.8, yC = sz.y + 0.4, D = mix(5.2, 3.9, dorm);
        vec3 tt = vec3(((v.x > 0.0 ? x1 : x0) - p.x) / v.x, ((v.y > 0.0 ? yC : yF) - p.y) / v.y, D / v.z); float t = min(tt.x, min(tt.y, tt.z)); vec3 h = vec3(p, 0.0) + v * t;
        float lit = step(a2, mix(0.10, 0.18, dorm)), warm = step(mix(0.65, 0.2, dorm), a3), glow = 0.0;
        alb = a4 < 0.5 ? vec3(0.60, 0.56, 0.47) : a4 < 0.8 ? vec3(0.62, 0.63, 0.61) : a4 < 0.9 ? vec3(0.36, 0.43, 0.48) : vec3(0.50, 0.38, 0.28);
        if (t == tt.z) {
          vec2 q = vec2(h.x - x0, h.y - yF); float bs = s * 4.0;
          alb = mix(alb, vec3(0.19, 0.115, 0.07), wbox(q, vec2(rw * 0.08, 0.0), vec2(rw * 0.08 + 0.9, 2.1), bs) * step(a5, 0.55));                                 // door
          float bc = wbox(q, vec2(rw - 1.15, 0.0), vec2(rw - 0.1, 1.9), bs) * step(0.45, a6); vec2 bk = vec2(q.x / 0.045, q.y / 0.36);
          alb = mix(alb, mix(vec3(0.16, 0.10, 0.065), (0.08 + 0.42 * mH(floor(bk) + 3.0)) * mix(vec3(1.0, 0.8, 0.6), vec3(0.65, 0.8, 1.0), mH(floor(bk) + 8.0)), step(0.16, fract(bk.y))), bc);  // bookcase
          vec2 c = q - vec2(rw * (0.40 + 0.2 * a7), 1.55); float po = wbox(c, vec2(-0.32, -0.42), vec2(0.32, 0.42), bs);
          alb = mix(alb, a8 < 0.35 ? mix(vec3(0.04, 0.07, 0.18), vec3(0.62, 0.45, 0.13), step(abs(c.y + 0.05), 0.12)) : a8 < 0.65 ? vec3(0.55, 0.50, 0.40) * (0.6 + 0.6 * mN(c * 9.0 + a1 * 50.0)) : vec3(0.22, 0.09, 0.07), po * step(0.25, a9)); // poster or picture
        } else if (t == tt.y) {
          if (v.y > 0.0) { alb = vec3(0.76); vec2 g = abs(fract(vec2((h.x - x0) / rw * 2.0, h.z / 2.4)) - 0.5); float gs = 0.01 + px * 2.0; glow = lit * (1.0 - warm) * 3.4 * (1.0 - smoothstep(0.11 - gs, 0.11 + gs, g.x)) * (1.0 - smoothstep(0.27 - gs, 0.27 + gs, g.y)); }
          else { alb = a5 < 0.5 ? vec3(0.21, 0.14, 0.085) : vec3(0.23, 0.24, 0.25); if (a6 > 0.4) alb = mix(alb, vec3(0.28, 0.12, 0.09), wbox(h.xz, vec2(x0 + 0.6, 1.0), vec2(x1 - 0.6, 2.8), 0.02)); }
        } else alb *= 0.92;
        if (t != tt.y) { float my = h.y - yF; if (my < 0.72 && h.z > D - 1.7 && a7 > 0.35) alb = vec3(0.24, 0.16, 0.10) * (my > 0.68 ? 1.5 : 0.8); }                       // desk or bed along the wall
        // cornice and picture rail where the walls end, dark corners, a dome lamp on the ceiling of a room with warm light
        vec3 L0 = vec3(x0 + rw * (0.40 + 0.2 * a5), yC, 1.0 + 0.8 * a9); float up = yC - h.y, ls = 0.006 + px * 2.0, ed3 = min(min(h.x - x0, x1 - h.x), D - h.z), shut = 1.0, dl = length((h - L0) * vec3(1.0, 1.5, 1.0));
        if (t == tt.y) { shut = mix(0.62, 1.0, smoothstep(0.0, 0.55, ed3)); if (v.y > 0.0) { alb *= 0.90 + 0.16 * mN(h.xz * 1.7 + a2 * 50.0); alb *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, ls + 0.012, abs(ed3 - 0.11))); float dm = length(h.xz - L0.xz); glow += lit * warm * 5.0 * (1.0 - smoothstep(0.15 - ls, 0.15 + ls, dm)); alb = mix(alb, vec3(0.30, 0.22, 0.12), lit * warm * (1.0 - smoothstep(ls, ls * 2.0 + 0.012, abs(dm - 0.17)))); } }
        else { float c3 = t == tt.z ? min(h.x - x0, x1 - h.x) : min(h.z + 0.3, D - h.z); shut = mix(0.66, 1.0, smoothstep(0.0, 0.5, min(c3, up + 0.05))); alb *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, ls + 0.014, abs(up - 0.42))) - 0.25 * (1.0 - smoothstep(0.0, ls + 0.02, abs(up - 0.09))); }
        // daylight fades into the room, lamps fill the rest
        float day = 0.080 / (1.0 + h.z * h.z * 0.55) * min(1.0, sz.x * sz.y * 0.5) * smoothstep(-0.1, 0.9, h.z + 0.25); vec3 lamp = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.64, 0.32), warm);
        emi = alb * (vec3(0.80, 0.92, 1.05) * day + lamp * lit * (mix(0.25, 0.07 + 0.42 / (1.0 + dl * dl * 0.9), warm) + glow)) * shut;
        vec3 S = vec3(dot(uSunW, T), uSunW.y, -dot(uSunW, N)); vec2 sp = h.xy + S.xy * (h.z / max(-S.z, 0.05)); sun = step(S.z, -0.05) * wbox(sp, vec2(0.06), sz - 0.06, 0.02 + h.z * 0.006) * smoothstep(0.02, 0.05, abs(sp.x - sz.x * 0.5));

        cov = vec4(0.0); vec3 cc; float a;
        // on the sill, a hand's breadth behind the glass
        vec2 q = p + v.xy / v.z * 0.24; float dx = q.x - sz.x * (0.24 + 0.52 * a7), small = 1.0 - high; vec2 halo = vec2(0.0);
        if (small > 0.5 && sz.x > 0.55 && q.x > 0.02 && q.x < sz.x - 0.02) {
          if (a8 < 0.17) {                                                                                          // desk lamp
            float k = clamp((q.y - 0.28) / 0.16, 0.0, 1.0), shade = wbox(q, vec2(-9.0, 0.28), vec2(9.0, 0.44), s) * (1.0 - smoothstep(-s, s, abs(dx) - mix(0.135, 0.085, k))), on = step(a9, 0.75), stem = wbox(vec2(dx, q.y), vec2(-0.009, 0.0), vec2(0.009, 0.3), s) + wbox(vec2(dx, q.y), vec2(-0.07, 0.0), vec2(0.07, 0.022), s);
            cov = mix(cov, vec4(0.10, 0.085, 0.06, 1.0), min(stem, 1.0)); cov = mix(cov, vec4(a3 < 0.35 ? vec3(0.05, 0.16, 0.09) : vec3(0.50, 0.45, 0.35), 1.0), shade);
            float r = length(vec2(dx, (q.y - 0.32) * 0.9)); halo = vec2(on * 0.34 / (1.0 + r * r * 26.0), on * shade * (a3 < 0.35 ? 0.25 : 1.5) * (1.1 - 0.5 * k)); emi += alb * vec3(1.0, 0.62, 0.30) * on * 0.10 / (1.0 + h.z * h.z * 0.2);
          } else if (a8 < 0.36) {                                                                                   // plant
            float R = 0.13 + 0.11 * a9; vec2 l = vec2(dx, q.y - 0.12 - R * 0.75); float an = atan(l.y, l.x + 1e-5), r = length(l), fr = abs(sin(an * (2.5 + floor(a3 * 3.0)) + a1 * 6.0)), leaf = (1.0 - smoothstep(-s, s, r - R * (0.42 + 0.62 * fr) * (0.8 + 0.45 * mN(l * 24.0 + a2 * 40.0)))) * step(0.09, q.y);
            float pot = wbox(vec2(dx, q.y), vec2(-0.055 - q.y * 0.18, 0.0), vec2(0.055 + q.y * 0.18, 0.13), s); cov = mix(cov, vec4(a4 < 0.5 ? vec3(0.36, 0.15, 0.08) : vec3(0.52, 0.51, 0.47), 1.0), pot);
            cov = mix(cov, vec4(mix(vec3(0.035, 0.075, 0.02), vec3(0.15, 0.24, 0.07), fr * 0.5 + 0.5 * mN(l * 40.0)), 1.0), leaf);
          } else if (a8 < 0.47) {                                                                                   // books
            float i = floor(dx / 0.034), w = 4.0 + floor(a9 * 9.0), top = 0.17 + 0.09 * mH(vec2(i + 40.0, wId)); a = step(0.0, i) * step(i, w) * (1.0 - smoothstep(top - s, top + s, q.y)); cov = mix(cov, vec4(mix(vec3(0.30, 0.07, 0.05), vec3(0.07, 0.12, 0.26), mH(vec2(i, wId + 9.0))) * (0.5 + 1.6 * mH(vec2(i + 7.0, wId))) * mix(1.0, smoothstep(0.0, 0.3, fract(dx / 0.034)), step(px, 0.012)), 1.0), a);
          }
        }
        // hanging close behind the glass; wide windows have two of each
        q = p + v.xy / v.z * 0.07; float wide = step(1.7, sz.x), half2 = wide * step(sz.x * 0.5, q.x), w = sz.x / (1.0 + wide), xl = q.x - half2 * w, b1 = mix(a5, a6, half2), kind = mix(a1, fract(a1 * 7.3), 0.5 * half2), fine = 1.0 - smoothstep(0.35, 1.1, px / 0.035);
        float nB = mix(mix(0.52, 0.42, dorm), 0.25, shades), nC = nB + mix(0.07, 0.19, dorm) * small, nF = nC + 0.07 * dorm * small, nP = nF + 0.05 * small; a = 0.0; cc = vec3(0.6); float fold = 1.0;
        if (bars > 0.5) kind = kind < 0.10 ? 0.0 : 1.0; // LaFortune: hardly a blind drawn on its page
        if (kind < nB) {                                                                                            // blind or roller shade
          a3 = mix(a3, a3 * 0.4, shades); a4 = mix(a4, 0.62 + 0.22 * a4, shades); b1 = mix(b1, 0.31 + 0.6 * b1, shades); a9 = mix(a9, 0.45 + 0.55 * a9, shades); float drop = b1 < 0.13 ? 0.90 + 0.085 * a9 : b1 < 0.30 ? 0.10 : 0.12 + 0.70 * a9 * mix(1.0, 0.6 + 0.8 * a7, half2), slope = a8 > 0.7 ? (a7 - 0.5) * 0.09 : 0.0, yb = sz.y * (1.0 - min(drop, 1.0)) + slope * (xl - w * 0.5) / w * 2.0;
          a = smoothstep(yb - s, yb + s, q.y);
          if (a3 > 0.42) { float n = q.y / 0.035, sl = fract(n), i = floor(n), turn = a4, bent = step(abs(i - floor((yb / 0.035) + 6.0 + a2 * 30.0)), 0.5) * step(0.72, a6) * (1.0 - smoothstep(0.0, 0.10, abs(xl - w * a7)));
            fold = mix(0.80, 0.55 + 0.55 * sl, fine); a *= mix(1.0 - 0.45 * turn, max(step(q.y, yb + 0.03), smoothstep(turn * 0.55 - 0.05, turn * 0.55 + 0.05, sl) * (1.0 - bent)), fine); cc = a4 < 0.75 ? vec3(0.62, 0.60, 0.55) : vec3(0.42, 0.33, 0.22);
            fold *= 1.0 - 0.35 * fine * (1.0 - smoothstep(0.004, 0.012, abs(abs(xl - w * 0.5) - w * 0.3))); }          // ladder cords
          else { cc = a4 < 0.62 ? vec3(0.62, 0.56, 0.43) : a4 < 0.85 ? vec3(0.66, 0.65, 0.61) : vec3(0.10, 0.16, 0.11); float ln = xl * 7.0 + 1.4 * mN(vec2(xl * 3.0, q.y * 0.7) + a1 * 30.0); fold = 0.90 + 0.09 * sin(ln) * (0.4 + 0.6 * smoothstep(yb, sz.y, q.y)) + 0.10 * mN(q * vec2(2.0, 5.0) + a1 * 30.0)   // cloth that buckles a little below its roller
              - 0.30 * smoothstep(0.10, 0.02, sz.y - q.y) - 0.22 * (1.0 - smoothstep(0.0, 0.012, abs(q.y - yb - 0.035)));
            float r = abs(length(vec2(xl - w * 0.5, q.y - yb + 0.05)) - 0.017); a = max(a, (1.0 - smoothstep(0.003, 0.003 + s, r)) * fine); }
          float gp = 0.012 + 0.022 * a5, skew = (a6 - 0.5) * 0.02; a *= smoothstep(gp - s, gp + s, xl + skew) * (1.0 - smoothstep(w - gp - s, w - gp + s, xl + skew));   // light shows past both sides
        } else if (kind < nC) {                                                                                     // curtains, some tied back, some thin
          float y = q.y / sz.y, wd = sz.x * (0.13 + 0.34 * a5 * a5) * (1.0 - 0.5 * step(0.6, a6) * exp(-(y - 0.36) * (y - 0.36) * 20.0)), side = q.x < sz.x * 0.5 ? 1.0 : -1.0, off = side > 0.0 ? q.x : sz.x - q.x; off += side * 0.15 * (a7 - 0.5) * sz.x;
          float ph = q.x * 58.0 + 6.6 * mN(vec2(q.x * 9.0, q.y * 0.8) + a2 * 60.0); a = 1.0 - smoothstep(-0.01, 0.012 + s, off - wd - 0.012 * sin(q.y * 5.0 + a3 * 9.0)); float pl = sin(ph); fold = mix(0.74, 0.52 + 0.46 * smoothstep(-0.9, 0.9, pl) - 0.10 * smoothstep(0.75, 1.0, -pl), 1.0 - smoothstep(0.02, 0.07, px)) * (0.92 + 0.16 * mN(vec2(q.x * 5.0, q.y * 0.6) + a3 * 40.0)) * (1.0 - 0.35 * smoothstep(0.16, 0.05, sz.y - q.y));   // deep folds, gathered and dark under the rail
          a *= smoothstep(0.012 - s, 0.012 + s, off - side * 0.15 * (a7 - 0.5) * sz.x) * smoothstep(0.02 - s, 0.02 + s, abs(q.x - sz.x * (0.5 + 0.08 * (a7 - 0.5))));
          cc = a4 < 0.36 ? vec3(0.60, 0.56, 0.47) : a4 < 0.54 ? vec3(0.05, 0.085, 0.19) : a4 < 0.68 ? vec3(0.34, 0.33, 0.31) : a4 < 0.80 ? vec3(0.38, 0.27, 0.10) : a4 < 0.90 ? vec3(0.09, 0.19, 0.11) : vec3(0.22, 0.045, 0.04); a *= a9 < 0.25 ? 0.62 : 1.0;
        } else if (kind < nF) {                                                                                     // game-day flag: plain stripes, hung by two corners
          float top = sz.y * 0.96 - 0.05 * sin(clamp(q.x / sz.x, 0.0, 1.0) * 3.1416), ht = min(sz.y * 0.62, sz.x * 0.75); vec2 f = vec2(q.x / sz.x, (top - q.y) / ht); a = wbox(f, vec2(0.05, 0.0), vec2(0.95 - 0.03 * sin(f.y * 6.0), 1.0 + 0.03 * sin(f.x * 8.0 + a2 * 6.0)), s);
          vec3 navy = vec3(0.022, 0.045, 0.13), gold = vec3(0.58, 0.38, 0.075), green = vec3(0.025, 0.17, 0.075), white = vec3(0.64); float m3 = floor(f.x * 3.0);
          cc = a4 < 0.30 ? (abs(f.y - 0.5) < 0.17 ? gold : navy) : a4 < 0.52 ? (f.x < 0.5 ? navy : gold) : a4 < 0.72 ? (m3 < 0.5 ? green : m3 < 1.5 ? white : gold) : a4 < 0.86 ? (f.y < 0.5 ? green : gold) : (mod(floor(f.y * 5.0), 2.0) < 0.5 ? navy : white); fold = 0.84 + 0.22 * sin(q.x * 11.0 + q.y * 5.0 + a1 * 9.0);
        } else if (kind < nP) {                                                                                     // sheet of paper taped to the pane, its back to the street
          vec2 f = p - sz * vec2(0.25 + 0.4 * a7, 0.42 + 0.2 * a5); f += (a6 - 0.5) * 0.12 * vec2(-f.y, f.x); a = wbox(f, vec2(-0.16, -0.21), vec2(0.16, 0.21), s); cc = vec3(0.60, 0.59, 0.54); fold = 0.9 + 0.1 * mN(f * 14.0) - 0.25 * wbox(f, vec2(-0.12, -0.14), vec2(0.10, 0.12), 0.02) * a4;
        }
        vec2 e2 = max(min(p, sz - p), vec2(0.0)); fold *= (0.62 + 0.38 * smoothstep(0.0, 0.10, min(e2.x, sz.y - p.y))) * (0.70 + 0.30 * smoothstep(0.0, 0.55, (sz.y - p.y) / sz.y));    // shade of the frame, and of the lintel further in
        vec3 gl = vec3(1.0, 0.60, 0.27); emi += gl * halo.x * 0.16; emi = mix(emi, cov.rgb * 0.05 + gl * halo.y, cov.a);
        emi = mix(emi, cc * fold * (lamp * lit * 0.09 + gl * halo.x * 0.5), a); cov = mix(cov, vec4(cc * fold * 0.72, 1.0), a);   // the pane takes its share of the light both ways
        // lower sash pushed up a little: a gap without glass and the bottom rail above it
        open = 0.0; float rail = 0.0; if (hung > 0.5 && sz.x > 0.7 && sz.x < 1.65 && sz.y > 1.5 && sz.y < 3.4 && wh(11.0) < mix(0.08, 0.20, dorm)) { float g = 0.20 + 0.34 * wh(12.0) * wh(13.0); open = 1.0 - smoothstep(g - s, g + s, p.y); rail = wbox(p, vec2(-1.0, g), vec2(99.0, g + 0.055), s); cov = mix(cov, vec4(vec3(0.33, 0.29, 0.24), 1.0), rail); emi *= 1.0 - rail; }
        wBar = 0.0; if (bars > 0.5 && relief < 0.5) { vec4 r = high > 0.5 ? vec4(0.21, 0.42, 0.63, 0.87) : vec4(0.25, 0.5, 0.75, 9.0); vec4 d = abs(p.y - r * sz.y); float half1 = 0.020; vec2 e = vec2(abs(p.x - sz.x * 0.5), min(min(d.x, d.z), min(d.w, d.y - 0.014)));
          e = clamp((half1 - e) / max(px, 1e-4) + 0.5, 0.0, 1.0) * min(vec2(1.0), 2.0 * half1 / max(px, 1e-4)); wBar = max(e.x, e.y); cov = mix(cov, vec4(vec3(0.50, 0.49, 0.46), 1.0), wBar); emi *= 1.0 - wBar; }
        // rain leaves its dust in the corners and along the lower edge
        float own = 0.35 + 0.95 * wh(14.0), n1 = mN(p * 7.0 + a1 * 90.0), n2 = mN(vec2(p.x * 19.0, p.y * 1.3) + a2 * 70.0), cr = exp(-e2.x * 11.0) + exp(-e2.y * 11.0), corner = exp(-e2.x * 5.0) * exp(-e2.y * 5.0);
        dirt = clamp(own * (0.035 + 0.05 * n1 + 0.09 * smoothstep(0.55, 0.9, n2) + cr * (0.06 + 0.16 * n1) + corner * (0.35 + 0.5 * n1) + 0.16 * exp(-max(p.y, 0.0) * 5.0) * n2), 0.0, 0.62) * (1.0 - open) * (1.0 - rail);
      }`;

// stained: figured glass is near black from outside, small pieces of deep colour in grey lead, each set a hair differently
const STAINED = `float lPx = max(length(fwidth(gw)), 1e-4), lNear = 1.0 - smoothstep(0.03, 0.12, lPx), lD1 = 9.0, lD2 = 9.0; vec2 lG = gw / vec2(0.135, 0.165), lC = floor(lG), lA = vec2(0.0), lB = lA, lId = lC;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = lC + vec2(i, j), q = c + 0.5 + 0.42 * (vec2(mH(c), mH(c + 17.3)) * 2.0 - 1.0) - lG; float d = dot(q, q); if (d < lD1) { lD2 = lD1; lB = lA; lD1 = d; lA = q; lId = c; } else if (d < lD2) { lD2 = d; lB = q; } }
        float lZ = mN(gw * vec2(2.1, 1.15)), lH = mH(lId + 5.0), lLn = dot(0.5 * (lA + lB), normalize(lB - lA + 1e-5)) * 0.148, lLead = mix(clamp((0.005 - lLn) / lPx + 0.5, 0.0, 1.0) * min(1.0, 0.009 / lPx), 0.06, smoothstep(0.05, 0.16, lPx));
        vec3 lT = lZ < 0.34 ? (lH < 0.75 ? vec3(0.011, 0.017, 0.046) : vec3(0.046, 0.009, 0.009)) : lZ < 0.50 ? (lH < 0.6 ? vec3(0.046, 0.009, 0.009) : vec3(0.060, 0.036, 0.011)) : lZ < 0.72 ? (lH < 0.75 ? vec3(0.074, 0.066, 0.052) : vec3(0.060, 0.036, 0.011)) : (lH < 0.55 ? vec3(0.013, 0.030, 0.017) : vec3(0.050, 0.047, 0.040));
        diffuseColor.rgb = mix(mix(vec3(0.030, 0.028, 0.028), lT * (0.7 + 0.6 * mH(lId + 2.0)), lNear), vec3(0.050, 0.051, 0.052), lLead);`;
export function hallGlass(mat, c, stained) {
  return patch(mat, 'hallglass' + c, (sh) => {
    glassUniforms(sh); sh.uniforms.uSunW = MAS.sun;
    if (!stained) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aWin; attribute vec2 aWinS; varying vec4 vWin; varying vec2 vWinS;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWin = aWin; vWinS = aWinS;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLASS_GLSL + (stained ? '' : WINDOW_GLSL))
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gV = normalize(vGP - cameraPosition), gW = normalize(vGN), roomCol = vec3(0.0), roomAlb = vec3(0.0); vec4 cover = vec4(0.0); float wOpen = 0.0, wDirt = 0.0, wSun = 0.0; vec2 gw = vec2(dot(vGP.xz, vec2(gW.z, -gW.x)), vGP.y);
        ${stained ? STAINED : `float wPx = length(fwidth(vWin.xy)); diffuseColor.rgb *= 0.2;
        if (vWin.z > 0.3 && abs(gW.y) < 0.5) { windowLook(gV, gW, wPx, roomCol, roomAlb, wSun, cover, wOpen, wDirt); diffuseColor.rgb = max(mix(mix(vec3(0.02), cover.rgb, cover.a), vec3(0.30, 0.275, 0.235), wDirt), vec3(0.02)); }`}`)
      .replace('#include <normal_fragment_maps>', stained ? 'vec3 paneN = abs(gW.y) < 0.5 ? paneNormal(vGP, gW, (vec2(mH(lId), mH(lId + 5.3)) * 2.0 - 1.0) * 4.0 * lNear, 1.4) : gW; normal = normalize((viewMatrix * vec4(paneN, 0.0)).xyz);'
        : `vec3 paneN = gW; if (abs(gW.y) < 0.5) { vec2 sash = wId + vec2(floor(vWin.x / 0.9), step(vWin.w * 0.5, vWin.y) * 7.0) + 0.5; // each sash hangs a little differently; one window in four has new, flat glass
          float old = vWin.z > 0.3 ? (wh(15.0) < 0.25 ? 0.15 : 0.3 + 0.55 * wh(16.0)) : 0.6; paneN = paneNormal(vGP, gW, (vec2(mH(sash), mH(sash + 5.3)) * 2.0 - 1.0) * (0.6 + old * 1.5) * (1.0 - smoothstep(60.0, 120.0, distance(vGP, cameraPosition))) + winTilt(wId) * 0.5, old); } normal = normalize((viewMatrix * vec4(paneN, 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec4 gl = glassAt(vGP, gV, paneN, gW); gl.a += 0.14 * cover.a * (1.0 - gl.a); ${stained ? '' : 'float scr = mod(floor(vWinS.y / 2.0 + 0.25), 4.0) == 1.0 && vWin.y < vWin.w * (vWin.w > 2.6 ? 0.42 : 0.47) && wh(17.0) > 0.25 ? 1.0 : 0.0; gl.a *= (1.0 - 0.62 * scr) * (1.0 - wBar); roomCol = mix(roomCol, vec3(0.012), 0.5 * scr);'} gl.a *= (1.0 - wOpen) * (1.0 - 0.6 * wDirt); totalEmissiveRadiance += ${stained ? '' : 'roomCol * (1.0 - gl.a) * (1.0 - wDirt) + '}gl.rgb * gl.a${stained ? ' * 0.42 * (1.0 - lLead) * (0.75 + 0.5 * mH(lId + 8.0))' : ''};`);
    if (!stained) sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        totalEmissiveRadiance += roomAlb * wSun * (1.0 - cover.a) * (1.0 - wDirt) * 0.75 * reflectedLight.directDiffuse / diffuseColor.rgb; // the sun that reaches this pane, shadows and all, falls into the room`);
  });
}
