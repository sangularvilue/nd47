// statues: the outdoor sculpture. Meshes in assets/statues are sculpted by tools/statues (posed bodies, simulated cloth, distance-field clay);
// poses and dress follow published descriptions, faces are not likenesses. This file adds bronze, granite, bases, lettering and the war memorial fountain.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, finalize, G } from '../materials.js';
import { TER } from '../terrain.js';
import { lyonsStatue } from '../signature.js';

const NOISE = `
  float stH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float stN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(stH(i), stH(i + vec3(1, 0, 0)), f.x), mix(stH(i + vec3(0, 1, 0)), stH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(stH(i + vec3(0, 0, 1)), stH(i + vec3(1, 0, 1)), f.x), mix(stH(i + vec3(0, 1, 1)), stH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float stF(vec3 p) { return stN(p) * 0.55 + stN(p * 2.13 + 7.1) * 0.3 + stN(p * 4.7 + 3.3) * 0.15; }
  vec3 stBump(vec3 n, vec3 vp, float h, float k) { vec3 dx = dFdx(vp), dy = dFdy(vp), r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1); return normalize((abs(d) + 1e-12) * n - k * sign(d) * (dFdx(h) * r1 + dFdy(h) * r2)); }`;
const vary = (sh, occ) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
  varying vec3 vStP; varying vec3 vStN; varying vec2 vStO; ${occ ? 'attribute vec2 aOcc;' : ''}`).replace('#include <fog_vertex>', `#include <fog_vertex>
  vStP = (modelMatrix * vec4(transformed, 1.0)).xyz; vStN = normalize(mat3(modelMatrix) * objectNormal); vStO = ${occ ? 'aOcc' : 'vec2(1.0, 0.5)'};`); };

const LIFT = '2.6'; // of bronze in the shade, set on Corby with tools/stage.html: its bright parts lie about 2.4 stops under those in the sun, in the picture
// Cast metal. body: the metal where it is rubbed clean, dark: its brown film, green: corrosion salts; amt: how far the corrosion has gone.
function metal({ body = 0x8a5a2c, dark = 0x2e2118, green = 0x5f9184, amt = 0.35, rough = 0.42, metalness = 0.9, env = 1.9, paint = 0, key = '' }) {
  const C = [body, dark, green].map((c) => new THREE.Color(c)), m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness, roughness: rough, envMapIntensity: env });
  return patch(m, 'stMetal', (sh) => {
    Object.assign(sh.uniforms, { cBody: { value: C[0] }, cDark: { value: C[1] }, cGreen: { value: C[2] }, uAmt: { value: amt }, uPaint: { value: paint } }); vary(sh, true);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vStP; varying vec3 vStN; varying vec2 vStO; uniform vec3 cBody, cDark, cGreen; uniform float uAmt, uPaint; float stPat, stNr, stFine; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 p = mod(vStP, 512.0); float dist = length(vStP - cameraPosition); stNr = 1.0 - smoothstep(5.0, 22.0, dist);
        float cav = 1.0 - vStO.y, ao = vStO.x, up = clamp(vStN.y, 0.0, 1.0), wall = 1.0 - abs(vStN.y);
        // rain runs down the vertical folds: long thin noise, wandering a little
        float wob = stN(p * 2.5) * 0.12, st = stN(vec3((p.x + wob) * 21.0, p.y * 0.9, (p.z + wob) * 21.0)) * 0.4 + stN(vec3((p.x + wob) * 52.0, p.y * 1.7, (p.z + wob) * 52.0)) * 0.35 + stN(vec3(p.x * 130.0, p.y * 4.0, p.z * 130.0)) * 0.25;
        float blot = stF(p * 3.1); stFine = stF(p * 46.0);
        float streak = smoothstep(0.46, 0.8, st) * wall, shelter = smoothstep(0.75, 0.3, ao);
        stPat = clamp(uAmt * 1.55 * smoothstep(0.5 - uAmt * 0.62, 1.15 - uAmt * 0.55, blot * 0.42 + up * 0.5 + streak * 0.42 + (stFine - 0.5) * 0.25) , 0.0, 1.0);
        stPat *= 1.0 - shelter * 0.45;
        float rub = smoothstep(0.56, 0.78, vStO.y) * (0.35 + 0.65 * stN(p * 9.0));
        vec3 c = mix(cDark, cBody, clamp(0.38 + (blot - 0.5) * 0.7 + rub * 0.7, 0.0, 1.0)); c = mix(c, cGreen * (0.72 + 0.55 * stFine), stPat);
        c *= 1.0 - smoothstep(0.52, 0.8, cav) * 0.55; c = mix(c, c * vec3(0.5, 0.52, 0.55), smoothstep(0.62, 0.85, st) * wall * 0.5 * (1.0 - uPaint * 0.3)); c *= mix(1.0, 0.86 + 0.28 * stFine, stNr);
        diffuseColor.rgb *= c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(mix(roughnessFactor + (stFine - 0.5) * 0.22 + (1.0 - vStO.x) * 0.15, 0.86, stPat), 0.12, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= 1.0 - stPat * 0.88;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (stNr > 0.0) { vec3 q = mod(vStP, 512.0); normal = stBump(normal, -vViewPosition, stN(q * 21.0) * 0.0016 + stN(q * 95.0) * 0.00055, stNr); }')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float o = mix(0.25, 1.0, smoothstep(0.05, 0.85, vStO.x)); reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o * o; reflectedLight.directSpecular *= mix(0.6, 1.0, o);
        // where the sun does not strike: dark bronze mirrors a surrounding of 0.15 with an albedo of 0.05, five stops below where the film still draws. Walls and people have their lift for open shade in src/gi.js, this is that of cast metal: what lies
        // open to the sky most, the folds keep their dark; and the film of wax over the brown, which mirrors without colour and more so along the edges. Faces in the sun stay as they are
        const vec3 Y = vec3(0.2126, 0.7152, 0.0722); float lit = dot(reflectedLight.directDiffuse, Y) / max(dot(material.diffuseColor, Y), 1e-5), k = 1.0 - smoothstep(0.02, 0.45, lit), up = clamp(vStN.y * 0.5 + 0.5, 0.0, 1.0);
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        float e = 1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0); reflectedLight.indirectSpecular += k * radiance * o * o * (0.012 + 0.10 * e * e * e * e);
        vec3 li = mix(vec3(1.0), mix(vec3(1.22, 0.96, 0.64), vec3(0.95, 1.12, 0.9), clamp(stPat * 1.6, 0.0, 1.0)) * (${LIFT} * (0.5 + 0.8 * up) * (1.0 - 0.35 * smoothstep(0.12, 0.4, dot(radiance, Y)))), k); /* warm: off lawn, leaves and walks, not the blue of the open sky */ reflectedLight.indirectDiffuse *= li; reflectedLight.indirectSpecular *= li;
        #endif
      }`);
  });
}
// Gold leaf: warm, slightly crumpled, dull only in the deepest folds.
function gold() { return patch(new THREE.MeshStandardMaterial({ color: 0xffbf52, metalness: 1, roughness: 0.27, envMapIntensity: 1.7 }), 'stGold', (sh) => { vary(sh, true); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
  varying vec3 vStP; varying vec3 vStN; varying vec2 vStO; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(0.62, 0.4, 0.22), vec3(1.0), smoothstep(0.15, 0.7, vStO.x) * (1.0 - smoothstep(0.55, 0.85, 1.0 - vStO.y) * 0.5));')
  .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor += (stF(mod(vStP, 512.0) * 6.0) - 0.5) * 0.2;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectSpecular *= mix(0.3, 1.0, smoothstep(0.1, 0.8, vStO.x));'); }); }
// Granite: three minerals, sharp close up, average colour far away. soil: darkening up from the ground and rain runs under ledges.
export function granite(hex, { rough = 0.62, grain = 1, polish = 0, occ = false, lime = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0 });
  return patch(m, 'stGran' + (occ ? 'o' : ''), (sh) => { sh.uniforms.uGr = { value: new THREE.Vector3(grain, polish, lime) }; vary(sh, occ);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vStP; varying vec3 vStN; varying vec2 vStO; uniform vec3 uGr; float gNr, gSp, gH; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 p = mod(vStP, 512.0); float d = length(vStP - cameraPosition), fw = max(length(fwidth(vStP)), 1e-5); gNr = 1.0 - smoothstep(6.0, 26.0, d); float cr = 1.0 - smoothstep(0.35, 1.1, fw * 260.0);
        float a = stN(p * 260.0), b = stN(p * 170.0 + 31.0), c = stN(p * 420.0 + 5.0); gSp = 0.0; vec3 k = vec3(1.0);
        if (uGr.z < 0.5) { k = mix(k, vec3(0.3, 0.3, 0.33), smoothstep(0.62, 0.7, a) * 0.85); k = mix(k, vec3(1.35, 1.3, 1.25), smoothstep(0.62, 0.7, b) * 0.7); k *= 0.88 + 0.24 * c; gSp = smoothstep(0.7, 0.78, c); k = mix(vec3(0.97), k, cr * uGr.x); }
        else { float pit = smoothstep(0.68, 0.8, stN(p * vec3(60.0, 90.0, 60.0))); k *= mix(1.0, 0.9 + 0.2 * a - pit * 0.22, cr); k *= 0.94 + 0.12 * stN(vec3(p.x * 1.3, p.y * 9.0, p.z * 1.3)); }
        float bl = stF(p * 1.7), wall = 1.0 - abs(vStN.y), wx = stN(p * 1.9) * 0.35, st = (stN(vec3(p.x * 6.0 + wx, p.y * 0.45, p.z * 6.0 + wx)) * 0.5 + stF(vec3(p.x * 19.0 + wx * 4.0, p.y * 1.3, p.z * 19.0 + wx * 4.0)) * 0.5) * (0.75 + 0.5 * bl);
        k *= 0.86 + 0.28 * bl; k *= 1.0 - (0.18 + 0.02 * uGr.z) * smoothstep(0.42, 0.78, st) * wall * (1.0 - uGr.y * 0.8); k = mix(k, k * vec3(0.8, 0.84, 0.72), smoothstep(0.55, 0.8, bl) * 0.35 * clamp(vStN.y, 0.0, 1.0));
        gH = a * 0.5 + b * 0.5; diffuseColor.rgb *= k * mix(0.5, 1.0, vStO.x); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - gSp * 0.25 * gNr, 0.06, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (gNr > 0.0 && uGr.y < 0.5) { vec3 q = mod(vStP, 512.0); normal = stBump(normal, -vViewPosition, gH * 0.0007 + stN(q * 24.0) * 0.0018, gNr); }')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n { float o = mix(0.35, 1.0, vStO.x); reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o; }'); });
}

export async function loadStatue(url) {
  const [buf] = await Promise.all([fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }), MeshoptDecoder.ready]), n = new Uint32Array(buf, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
  return { h, geo: h.lods.map((l) => {
    const src = [o, o + l.vl]; o += l.vl + l.il; let g = null;
    return () => { if (g) return g; const vb = new Uint8Array(l.v * 12), ix = new Uint8Array(l.i * 4); MeshoptDecoder.decodeVertexBuffer(vb, l.v, 12, new Uint8Array(buf, src[0], l.vl)); MeshoptDecoder.decodeIndexBuffer(ix, l.i, 4, new Uint8Array(buf, src[1], l.il));
      const u = new Uint16Array(vb.buffer), s = new Int16Array(vb.buffer), P = new Uint16Array(l.v * 4), N = new Int16Array(l.v * 4), O = new Uint8Array(l.v * 4);
      for (let i = 0; i < l.v; i++) { P[i * 4] = u[i * 6]; P[i * 4 + 1] = u[i * 6 + 1]; P[i * 4 + 2] = u[i * 6 + 2]; O[i * 4] = vb[i * 12 + 6]; O[i * 4 + 1] = vb[i * 12 + 7]; let x = s[i * 6 + 4] / 32760, y = s[i * 6 + 5] / 32760; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); } const k = 32767 / (Math.hypot(x, y, z) || 1); N[i * 4] = x * k; N[i * 4 + 1] = y * k; N[i * 4 + 2] = z * k; }
      g = new THREE.BufferGeometry(); const at = (A, c, C) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(A, 4), c, 0, C); g.setAttribute('position', at(P, 3, true)); g.setAttribute('normal', at(N, 3, true)); g.setAttribute('aOcc', at(O, 2, true)); g.setIndex(new THREE.BufferAttribute(l.v < 65536 ? new Uint16Array(new Uint32Array(ix.buffer)) : new Uint32Array(ix.buffer), 1));
      g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), 0.87); return g; };
  }) };
}

// ---------- stonework ----------
const box = (w, h, d, x = 0, y = 0, z = 0, r = 0.012) => { const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, h * 0.3)); g.translate(x, y + h / 2, z); return g; };
function frustum(w0, d0, w1, d1, h, y = 0, r = 0.01) { const g = new RoundedBoxGeometry(1, h, 1, 2, r), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + 0.5; p.setXYZ(i, p.getX(i) * (w0 + (w1 - w0) * t), p.getY(i) + h / 2 + y, p.getZ(i) * (d0 + (d1 - d0) * t)); } g.computeVertexNormals(); return g; }
function moulding(w, prof, y = 0) { // square moulding: prof = [[out, up], ...] mitred round a block of width w
  const P = [], I = []; prof.forEach(([o, u]) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(a * (w / 2 + o), y + u, b * (w / 2 + o)); });
  for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = k * 4 + i, b = k * 4 + j, c = a + 4, d = b + 4; I.push(a, c, b, b, c, d); }
  const n = (prof.length - 1) * 4; I.push(n, n + 3, n + 1, n + 1, n + 3, n + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
const join = (l) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q; }));
const OGEE = [[0, 0], [0.012, 0.0], [0.012, 0.03], [0.02, 0.05], [0.045, 0.075], [0.075, 0.09], [0.085, 0.1], [0.085, 0.17], [0.07, 0.185], [0, 0.2]];
const TORUS = [[0.1, 0], [0.1, 0.09], [0.095, 0.1], [0.075, 0.125], [0.04, 0.14], [0.03, 0.17], [0, 0.2]];

// Cut letters: a shaded decal, dark in the upper-left of the V, lit on the far edge
function letters(lines, w, h, { font = 'Georgia, "Times New Roman", serif', bronze = false, spacing = 0.06, px = 512 } = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const g = c.getContext('2d'), row = c.height / lines.length; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (bronze) { g.fillStyle = '#3a2a1a'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#8a6636'; g.lineWidth = px * 0.012; g.strokeRect(px * 0.014, px * 0.014, c.width - px * 0.028, c.height - px * 0.028); }
  lines.forEach((t, i) => { let s = row * 0.68; g.font = `600 ${s}px ${font}`; if ('letterSpacing' in g) g.letterSpacing = s * spacing + 'px'; const m = g.measureText(t).width; if (m > c.width * 0.9) { s *= c.width * 0.9 / m; g.font = `600 ${s}px ${font}`; if ('letterSpacing' in g) g.letterSpacing = s * spacing + 'px'; } const x = c.width / 2, y = row * (i + 0.52), o = Math.max(1, s * 0.035);
    if (bronze) { g.fillStyle = '#1a120a'; g.fillText(t, x + o, y + o); g.fillStyle = '#b98c4e'; g.fillText(t, x, y); } else { g.fillStyle = 'rgba(255,250,240,0.45)'; g.fillText(t, x + o, y + o); g.fillStyle = 'rgba(28,24,22,0.86)'; g.fillText(t, x, y); } });
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: T, transparent: !bronze, roughness: bronze ? 0.45 : 0.9, metalness: bronze ? 0.7 : 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: bronze }));
}

function boulder(seed, w, h, d) { // field stone with a flat standing place
  const g = new THREE.IcosahedronGeometry(1, 28), p = g.attributes.position, v = new THREE.Vector3(), n3 = (x, y, z) => Math.sin(x * 1.7 + seed) * Math.sin(y * 2.1 + seed * 2.3) + Math.sin(z * 1.9 + seed * 0.7) * Math.cos(x * 1.3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.09 * n3(v.x * 1.6, v.y * 1.6, v.z * 1.6) + 0.035 * n3(v.x * 5, v.y * 5, v.z * 5) + 0.012 * n3(v.x * 13, v.y * 13, v.z * 13); let y = v.y * k; const c = 0.62; y = y > c ? c + (y - c) * 0.12 : y; const sq = (a) => Math.sign(a) * Math.abs(a) ** 0.8; p.setXYZ(i, sq(v.x) * k * w / 2, (y / c) * h, sq(v.z) * k * d / 2); }
  g.computeVertexNormals(); return g;
}

export async function build(ctx) {
  const { scene, data, lite, stage, quality } = ctx, root = new THREE.Group(); root.name = 'statues'; scene.add(root);
  const M = {
    bronze: metal({ body: 0x5c4a38, dark: 0x1e1a17, green: 0x55655a, amt: 0.14, rough: 0.4 }), old: metal({ body: 0x55493a, dark: 0x211d1a, green: 0x5f7f73, amt: 0.38, rough: 0.48 }), heart: metal({ body: 0x5d837e, dark: 0x35524f, green: 0x8fbcb4, amt: 0.86, rough: 0.55, metalness: 0.55, env: 1, paint: 1 }),
    moses: metal({ body: 0x4a3c2b, dark: 0x191613, green: 0x4a6e61, amt: 0.3, rough: 0.5 }), plate: metal({ body: 0x4c3a27, dark: 0x1c1610, green: 0x46604f, amt: 0.25, rough: 0.5 }), gold: gold(), marble: granite(0xdcd8ce, { rough: 0.5, lime: 1, occ: true }),
    grey: granite(0x8f8d8a), pink: granite(0x8d6f66, { rough: 0.45 }), lime: granite(0xb9ae97, { rough: 0.85, lime: 1 }), black: granite(0x26272a, { rough: 0.22, polish: 1, grain: 0.6 }), rock: granite(0x7f7a72, { rough: 0.92, grain: 0.5 }),
  };
  { const h = new THREE.Group(), e = new THREE.BufferGeometry(); h.visible = false; for (const m of Object.values(M)) h.add(new THREE.Mesh(e, m)); root.add(h); } // so main.js prepares the materials before the figures stream in
  const add = (g, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const face = ([dx, dy]) => Math.atan2(dx, -dy), items = [], V = new THREE.Vector3();
  const near = (x, y, r, big = 5) => { const l = []; scene.updateMatrixWorld(); scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position?.count) return; for (let q = o; q; q = q.parent) if (q === root) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere; if (s.radius * o.matrixWorld.getMaxScaleOnAxis() > big) return; V.copy(s.center).applyMatrix4(o.matrixWorld); if (Math.hypot(V.x - x, V.z + y) < r) l.push(o); }); return l; };
  const ring = (g, w, d = w) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); ctx.colliders.push({ o: [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => { a /= 2; b /= 2; return [g.position.x + a * c + b * s, -(g.position.z - a * s + b * c)]; }) }); };
  // one figure standing at height y on group g; hgt = height of the figure as sculpted (raw = that height in the file's units)
  function figure(g, name, mat, y, scale, { x = 0, z = 0, turn = 0, old = [] } = {}) { const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = turn; h.scale.setScalar(scale); g.add(h); items.push({ name, mat, h, lv: [], cur: -1, old, d: new THREE.Vector3() }); }
  function place(x, y, dir, old = null) { const g = new THREE.Group(); g.position.set(x, TER.h(x, y), -y); g.rotation.y = face(dir); root.add(g); g.userData.old = old || (stage ? [] : near(x, y, 0.75)); return g; }

  // The Sacred Heart is left alone: God Quad already carries a scan of the real one (src/godquad.js).
  // --- Our Lady on the Dome, facing south
  { const [x, y] = [17.7, 4.5], old = stage ? [] : near(x, y, 2.5, 4).filter((o) => { V.setFromMatrixPosition(o.matrixWorld); return V.y > 54 && o.material.metalness === 1; }), g = place(x, y, [0.04, -1], old); let y0 = stage ? 0.3 : 57.2 - g.position.y; if (old[0]) { V.setFromMatrixPosition(old[0].matrixWorld); g.position.x = V.x; g.position.z = V.z; y0 = V.y - g.position.y; } if (stage || old.length) figure(g, 'mary', M.gold, y0, 4.88 / 1.74, { old }); }
  // --- St Edward by his hall
  { const old = stage ? [] : near(82.6, 6.9, 3.5, 2).filter((o) => o.material.metalness === 0.75); if (old[0]) { V.setFromMatrixPosition(old[0].matrixWorld); const g = place(V.x, -V.z, [0.04, -1], old); figure(g, 'st_edward', M.old, V.y - g.position.y, 2.2 / 1.86, { old }); } else if (stage) figure(place(12, -132, [0, 1]), 'st_edward', M.old, 0, 2.2 / 1.86); }
  // --- Father Sorin: Vermont granite pedestal, looking down the avenue
  {
    const g = place(28.4, -242.1, [0, -1]), y1 = 2.72;
    add(g, join([box(2.15, 0.28, 2.15), box(1.78, 0.34, 1.78, 0, 0.28), moulding(1.36, TORUS, 0.62), frustum(1.3, 1.3, 1.16, 1.16, 1.62, 0.8), moulding(1.16, OGEE, 2.4), box(1.18, 0.12, 1.18, 0, y1 - 0.12)]), M.grey);
    const t = letters(['SORIN'], 1.2, 0.26); t.position.set(0, 0.45, 0.892); g.add(t); const u = letters(['D · O · M', 'HOC IN MEMORIAM', 'EDUARDI SORIN'], 0.86, 0.5); u.position.set(0, 1.62, 0.626); u.rotation.x = -0.043; g.add(u);
    figure(g, 'sorin', M.old, y1, 2.44 / 1.82); ring(g, 2.15);
  }
  // --- Father Corby on his boulder
  { const g = place(-134.5, -82, [0, -1]), rk = add(g, boulder(3.1, 1.75, 0.82, 1.5), ctx.T.scan?.rock_boulder_dry ? new THREE.MeshStandardMaterial(ctx.T.scan.set('rock_boulder_dry', 2, { normalScale: new THREE.Vector2(1.4, 1.4) })) : M.rock); rk.position.y = -0.03; figure(g, 'corby', M.old, 0.79, 2.05 / 1.82); const p = letters(['REV. WILLIAM CORBY, C.S.C.', 'GETTYSBURG', 'JULY 2, 1863'], 0.52, 0.3, { bronze: true }); p.position.set(0, 0.36, 0.8); p.rotation.x = -0.22; g.add(p); ring(g, 1.5, 1.3); }
  // --- Moses, west of the library: about five metres to the fingertip on a low square of granite
  { const g = place(367.6, -58.5, [-1, 0]); add(g, box(2.7, 0.4, 2.9, 0, 0, 0.1, 0.02), M.grey); const pg = new THREE.BoxGeometry(2.35, 0.08, 2.6, 14, 1, 14), pp = pg.attributes.position, o = new Float32Array(pp.count * 2); for (let i = 0; i < pp.count; i++) { const d = Math.max(Math.abs(pp.getX(i)) / 1.175, Math.abs(pp.getZ(i)) / 1.3); o[i * 2] = 0.3 + 0.55 * THREE.MathUtils.smoothstep(d, 0.3, 0.95); o[i * 2 + 1] = d > 0.99 ? 0.66 : 0.5; } pg.setAttribute('aOcc', new THREE.BufferAttribute(o, 2)); pg.translate(0, 0.44, 0.12); add(g, pg, M.plate); // darker under the robe, rubbed along the edge
    figure(g, 'moses', M.moses, 0.48, 2.15, { z: -0.1 }); ring(g, 2.7, 2.9); }
  // --- the coaches at the gates, facing the people coming in
  for (const [name, text, x, y, dir] of [['rockne', 'KNUTE ROCKNE', 419.4, -378, [0, 1]], ['devine', 'DAN DEVINE', 503, -397.9, [0.6, 0.8]], ['parseghian', 'ARA PARSEGHIAN', 545.2, -617.7, [0.75, -0.65]], ['leahy', 'FRANK LEAHY', 461.3, -668.8, [0, -1]], ['holtz', 'LOU HOLTZ', 373.6, -619.4, [-0.8, -0.6]]]) {
    const g = place(x, y, dir); add(g, join([box(2.0, 0.14, 2.0), frustum(1.5, 1.5, 1.42, 1.42, 0.78, 0.14, 0.02)]), M.grey); add(g, box(1.02, 0.05, 0.86, 0, 0.92), M.black); const p = letters([text], 0.92, 0.2, { bronze: true }); p.position.set(0, 0.58, 0.737); p.rotation.x = -0.05; g.add(p); figure(g, name, M.bronze, 0.97, 2.2 / 1.82); ring(g, 2);
  }
  // --- Fathers Hesburgh and Joyce by the library pool
  { const g = place(412.7, -119.8, [0, -1]); add(g, box(2.4, 0.3, 1.5), M.pink); figure(g, 'hesburgh', M.bronze, 0.3, 1.95 / 1.82, { x: -0.5, turn: 0.2 }); figure(g, 'joyce', M.bronze, 0.3, 1.97 / 1.82, { x: 0.52, turn: -0.2 }); ring(g, 2.4, 1.5); }
  // --- the Holy Family by Walsh
  { const g = place(-121.3, -200.2, [0, -1]); add(g, join([box(2.5, 0.2, 1.7), box(2.1, 0.5, 1.35, 0, 0.2)]), M.lime); figure(g, 'st_joseph', M.marble, 0.7, 1.0, { x: 0.5, z: -0.12, turn: -0.35 }); figure(g, 'st_mary', M.marble, 0.7, 0.96, { x: -0.48, z: -0.12, turn: 0.35 }); figure(g, 'child', M.marble, 0.7, 0.62, { z: 0.3 }); ring(g, 2.5, 1.7); }

  // --- Our Lady at Notre Dame Circle, bronze, 2.44 m on a limestone pedestal (ndworks.nd.edu): our own standing figure, not a copy of Father Lauck's
  { const q = !stage && ctx.world?.lady; if (q) { const g = place(...q.p, [0, -1], []); figure(g, 'mary', M.old, q.y - g.position.y, 2.44 / 1.74); } }
  // --- St Joseph the Worker over the arch of Lyons: a plain standing figure for Kormendi's, whose pose and tools we have no picture of
  { const q = !stage && lyonsStatue(data); if (q) { const g = place(...q.at, q.dir, []); figure(g, 'st_joseph', M.lime, q.y - g.position.y, 1.0); } }

  // --- Clarke Memorial Fountain: four post-and-lintel arches of solid limestone round a granite ball, in a raised granite pool
  let water = null;
  const area = data.areas.find((a) => a.n === 'Clark Memorial Fountain');
  if (area && lite) { // the full one: src/extras/fountain.js
    const o = area.o, cx = o.reduce((s, p) => s + p[0], 0) / 4, cy = o.reduce((s, p) => s + p[1], 0) / 4, e = [o[2][0] - o[1][0], o[2][1] - o[1][1]], a = Math.atan2(e[1], e[0]), LX = Math.hypot(...e), LY = Math.hypot(o[1][0] - o[0][0], o[1][1] - o[0][1]), g = new THREE.Group(); g.rotation.y = a; let gy = -1e9; for (const p of o) gy = Math.max(gy, TER.h(cx + (p[0] - cx) * 1.12, cy + (p[1] - cy) * 1.12)); g.position.set(cx, gy, -cy); root.add(g);
    if (!stage) for (const m of near(cx, cy, 9, 9)) { let q = m; while (q.parent && q.parent !== scene) q = q.parent; if (Math.hypot(q.position.x - cx, q.position.z + cy) < 1.5) q.visible = false; }
    const WH = 0.62, w = 0.5, wall = [box(LX, WH + 1.2, w, 0, -1.2, LY / 2 - w / 2, 0.02), box(LX, WH + 1.2, w, 0, -1.2, -LY / 2 + w / 2, 0.02), box(w, WH + 1.2, LY - 2 * w, LX / 2 - w / 2, -1.2, 0, 0.02), box(w, WH + 1.2, LY - 2 * w, -LX / 2 + w / 2, -1.2, 0, 0.02)], cope = [box(LX + 0.08, 0.1, w + 0.1, 0, WH, LY / 2 - w / 2, 0.02), box(LX + 0.08, 0.1, w + 0.1, 0, WH, -LY / 2 + w / 2, 0.02), box(w + 0.1, 0.1, LY - 2 * w - 0.1, LX / 2 - w / 2, WH, 0, 0.02), box(w + 0.1, 0.1, LY - 2 * w - 0.1, -LX / 2 + w / 2, WH, 0, 0.02)];
    add(g, join([...wall, ...cope]), M.black); add(g, new THREE.PlaneGeometry(LX - 2 * w, LY - 2 * w).rotateX(-Math.PI / 2).translate(0, 0.12, 0), M.black).castShadow = false;
    const pier = (x0, x1, m) => { const q = new RoundedBoxGeometry(1, 1, 1, 3, 0.012), p = q.attributes.position, H = 5.3; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, u = p.getX(i) + 0.5, inner = x0 + 0.1 * t, X = inner + (x1 - inner) * u; p.setXYZ(i, X * m, t * H + 0.1, p.getZ(i) * 1.0); } if (m < 0) { const A = p.array; for (let i = 0; i < A.length; i += 9) for (let j = 0; j < 3; j++) { const t = A[i + j]; A[i + j] = A[i + 3 + j]; A[i + 3 + j] = t; } } q.computeVertexNormals(); return q; };
    const R = 2.75, stones = [], words = ['PRO PATRIA ET PACE', 'WORLD WAR II', 'KOREA', 'VIETNAM'];
    for (let k = 0; k < 4; k++) { const rot = k * Math.PI / 2, l = [pier(0.72, 2.2, 1), pier(0.72, 2.2, -1), box(3.35, 0.82, 1.04, 0, 5.4, 0, 0.014)]; l.forEach((q) => { q.translate(0, 0, R); q.rotateY(rot); stones.push(q); }); const t = letters([words[k]], 2.7, 0.36, { spacing: 0.12, px: 1024 }), h = new THREE.Group(); h.rotation.y = rot; t.position.set(0, 5.83, R + 0.524); h.add(t); g.add(h); }
    add(g, join(stones), M.lime); add(g, new THREE.SphereGeometry(0.62, 64, 40).translate(0, 1.12, 0), M.black); add(g, new THREE.CylinderGeometry(0.42, 0.5, 0.5, 40).translate(0, 0.35, 0), M.black);
    const wm = patch(new THREE.MeshStandardMaterial({ color: 0x0e1716, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.88, envMapIntensity: 1.5 }), 'stWater', (sh) => { sh.uniforms.uTime = G.time; vary(sh, false); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vStP; varying vec3 vStN; varying vec2 vStO; uniform float uTime; ${NOISE}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 q = mod(vStP, 512.0); float h = stN(vec3(q.xz * 5.0, uTime * 0.9)) * 0.012 + stN(vec3(q.xz * 13.0 + uTime * 0.7, uTime * 1.7)) * 0.005; normal = stBump(normal, -vViewPosition, h, 1.0 - smoothstep(25.0, 90.0, length(vViewPosition))); }`); });
    const wat = add(g, new THREE.PlaneGeometry(LX - 2 * w, LY - 2 * w).rotateX(-Math.PI / 2).translate(0, WH - 0.12, 0), wm); wat.castShadow = false;
    // jets: soft white plumes made of falling strands; two crossed layers, no particles
    const jet = [], plume = (x, z, h, r) => { for (const [k, s] of [[1, 1], [0.6, 1.12]]) { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(r * k * (0.25 + 0.95 * Math.sqrt(1 - t) + 0.06 * Math.sin(t * 9)), t * h * s)); } const q = new THREE.LatheGeometry(pts, 20); q.translate(x, WH - 0.12, z); jet.push(q); } };
    for (let k = 0; k < 4; k++) plume(Math.sin(k * Math.PI / 2) * R, Math.cos(k * Math.PI / 2) * R, 1.5, 0.2); plume(0, 0, 1.75, 0.12);
    const jm = patch(new THREE.MeshStandardMaterial({ color: 0xeaf2f5, roughness: 0.35, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 }), 'stJet', (sh) => { sh.uniforms.uTime = G.time; vary(sh, false); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vJ;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vJ = uv;').replace('varying vec2 vJ;', 'varying vec2 vJ;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vStP; varying vec3 vStN; varying vec2 vStO; varying vec2 vJ; uniform float uTime; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      { float t = vJ.y, s = stN(vec3(cos(vJ.x * 6.2832) * 7.0, t * 5.0 + uTime * 3.2, sin(vJ.x * 6.2832) * 7.0)) * 0.6 + stN(vec3(cos(vJ.x * 6.2832) * 19.0, t * 16.0 + uTime * 5.0, sin(vJ.x * 6.2832) * 19.0)) * 0.4; diffuseColor.a *= smoothstep(0.36 + 0.16 * t, 0.72, s) * (1.0 - smoothstep(0.86, 1.0, t)) * 0.8; }`); });
    const J = jet.map((q) => { const n = q.toNonIndexed(); return n; }), jg = mergeGeometries(J), jme = new THREE.Mesh(jg, jm); jme.renderOrder = 3; g.add(jme); water = [jme, wat];
    ctx.colliders.push({ o: o.map((p) => [...p]) });
  }

  // ---------- streaming ----------
  const files = new Map(), top = lite || quality === 'low' ? 1 : 0, get = (n) => { if (!files.has(n)) files.set(n, loadStatue(`${stage ? '../' : ''}assets/statues/${n}.bin`).catch((e) => { console.warn('statue', n, e.message); return null; })); return files.get(n); };
  const show = (it, l) => { if (it.cur === l) return; it.cur = l; if (!it.lv[l]) { const m = new THREE.Mesh(it.f.geo[l](), it.mat); m.scale.setScalar(it.f.h.s); m.position.fromArray(it.f.h.lo); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = true; it.lv[l] = m; it.h.add(m); } it.lv.forEach((m, i) => { if (m) m.visible = i === l; }); };
  const wake = (it) => { if (it.busy) return it.busy; return it.busy = get(it.name).then((f) => { if (!f) return; it.f = f; f.geo[2](); for (const o of it.old) { o.visible = false; o.castShadow = false; } show(it, 2); }).catch((e) => console.warn("statue", it.name, e.message)); };
  root.updateMatrixWorld(true); for (const it of items) { it.h.getWorldPosition(it.d); let g = it.h.parent; if (!it.old.length && g) it.old = g.userData.old || []; }
  if (stage) { finalize(root, null); await Promise.all(items.map(wake)); }
  let acc = 1;
  return {
    items, stats: ctx.stats, ready: () => Promise.all([...files.values()]),
    update(dt, cam) {
      acc += dt; if (acc < 0.15 && !stage) return; acc = 0;
      for (const it of items) { const d = it.d.distanceTo(cam) / Math.max(1, it.h.scale.x); if (!it.f) { if (d < 260 || it.name === 'mary') wake(it); continue; } show(it, Math.max(top, d < 14 ? 0 : d < 60 ? 1 : 2)); it.h.visible = d < 700; }
      if (water) { const f = V.setFromMatrixPosition(water[0].matrixWorld).distanceTo(cam) < 160; water[0].visible = f; }
    },
  };
}
