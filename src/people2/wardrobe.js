// Mix-and-match people: a body of any build, separate garments (tools/people2/ward_*.py) and a short code that says who wears what.
//   const W = await loadWardrobe('man', shared), P = dress(W, outfit(rng, { sex: 'man' })); place(P, [{ x, y, z, h, pose, row: P.row }], scene)   (place, setPose: extras/people2.js)
// Joining takes a few milliseconds: hidden parts of the lower layers are left out and what is left at the edges is tucked under the layer above.
import * as THREE from 'three';
import { personMaterial, personDepth } from './material.js';
import { STYLES, WARD } from './clothes.js';
import { PALROWS, paint, rng, vet } from './outfit.js';
import { over, headSeat, skullOf, hat, hair, beard, hairStyles } from './extras.js';
import { makeHead } from './head.js';

const DIR = new URL('../../assets/people2/', import.meta.url).href, TYPES = { Int16Array, Int8Array, Uint16Array, Uint8Array, Float32Array, Uint32Array };
export const palette = new THREE.DataTexture(new Float32Array(16 * PALROWS * 4), 16, PALROWS, THREE.RGBAFormat, THREE.FloatType); let rows = 0;
async function unzip(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); let b = await r.arrayBuffer(); const h = new Uint8Array(b, 0, 2); if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return b; }
// tiles of the detail sheet -> layers of an array, v up; T: texels per layer
async function tiles(url, n, T) {
  const im = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), S = im.width / 4, c = new OffscreenCanvas(T, T), g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }), D = new Uint8Array(T * T * 4 * n); g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'copy';
  for (let i = 0; i < n; i++) { g.setTransform(1, 0, 0, -1, 0, T); g.drawImage(im, (i % 4) * S, (i >> 2) * S, S, S, 0, 0, T, T); D.set(g.getImageData(0, 0, T, T).data, i * T * T * 4); } im.close?.();
  const t = new THREE.DataArrayTexture(D, T, T, n); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let shoeTex = null, hairTex = null;
export async function loadWardrobe(sex, shared, { tile = 512 } = {}) {
  const tl = new THREE.TextureLoader(), tex = async (f, srgb) => { const t = await tl.loadAsync(DIR + f); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };
  shoeTex ||= tex('ward_shoes.webp', true); hairTex ||= tex('hair_styles.webp', false); const b = await unzip(DIR + `ward_${sex}.bin.gz`), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), get = ([t, o, l]) => new TYPES[t](b, 4 + n + o, l), num = H.pieces.filter((p) => p.tile >= 0).length;
  const [det, skin, skinN, shoe, fab, hair] = await Promise.all([tiles(DIR + `ward_${sex}.webp`, num, tile), tex(sex + '_c.webp', true), tex(sex + '_n.webp', false), shoeTex, shared.fab, hairTex]), side = new Float32Array(24).fill(1), P = {};
  for (const p of H.pieces) { if (p.tile >= 0) side[p.tile] = p.side; const N = p.n, d = get(p.pos), q = get(p.nrm), ao = get(p.ao), pos = new Float32Array(N * 12), nrm = new Float32Array(N * 12);
    for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) { pos[(k * N + i) * 3 + c] = (d[(k * 3 + c) * N + i] + (k ? d[c * N + i] : 0)) / 12000; nrm[(k * N + i) * 3 + c] = (((q[(k * 3 + c) * N + i] + (k ? q[c * N + i] : 0)) << 24) >> 24) / 127; }
    P[p.name] = { ...p, pos, nrm, ao, uv: get(p.uv), J: get(p.J), W: get(p.W), K: get(p.K), an: get(p.an), mor: get(p.mor), ix: p.ix.map(get), cov: p.cov && get(p.cov) }; }
  const u = { tPal: { value: palette }, tSkin: { value: skin }, tSkinN: { value: skinN }, tShoe: { value: shoe }, tHair: { value: hair }, tDet: { value: null }, uDetS: { value: 1 }, uCap: { value: new THREE.Vector4() }, tDetA: { value: det }, uSide: { value: side }, tFab: { value: fab }, uSunW: { value: shared.sun }, uEye: { value: new THREE.Vector4(0, 0, 0.37, 0.36) }, uIris: { value: new THREE.Vector3() } };
  const anim = {}; for (const [k, a] of Object.entries(H.anim)) { const t = new THREE.DataTexture(new Float32Array(get(a.at)), H.bones * 3, a.rows, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; anim[k] = { ...a, tex: t }; }
  return { sex, H, P, u, anim, styles: await hairStyles() };
}
const SKIN = 12, SLOT = (p) => (p.kind === 0 ? SKIN : p.kind === 5 ? 4 : p.kind === 3 ? 0 : p.name === 'hat' ? 5 : p.name === 'skirt' || p.name === 'pack' ? 7 : p.name === 'scarf' ? 6 : p.layer < 1 ? 1 : p.layer < 2 ? 2 : 3);
// o: an outfit of outfit.js { sex, build, bottom, skirt, top, outer, shoes, scarf, bag, ... }; lod 0..3 (about 12000, 4000, 1400 and 280 triangles); aL.x is the slot, 12 is skin; extra: more pieces of the same shape (hats, scarves, bags fitted at run time)
// loose: the figure will move in many ways, so lower layers stop short of the edge of the upper one and keep more distance; a function (piece, positions, normals) also puts each piece into another rest pose first (near.js)
export function dress(W, o, { lod = 0, extra = [], loose = false } = {}) { o = vet(o);
  const names = ['hands', 'skin', 'shoe' + o.shoes, o.bottom, o.skirt && 'skirt', o.top, o.outer].filter(Boolean), untucked = o.skirt && ['sweater', 'hoodie', 'flannel', 'jersey'].includes(o.top), L = (p) => (p.name === 'skirt' ? (untucked ? 0.8 : 1.5) : p.name === 'shoe6' ? 0.9 : p.kind === 5 ? 0.05 : p.layer), list = names.map((n) => W.P[n]).filter(Boolean).concat(extra).sort((a, b) => L(a) - L(b)), full = o.build ? `${W.sex}_${o.build}` : W.sex, bi = W.H.builds.indexOf(full);
  // each layer in the shape of this build
  const G = list.map((p) => { const N = p.n, pos = new Float32Array(p.pos), nrm = p.nrm; if (bi >= 0 && p.mor) for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) { const d = p.mor[(bi * 3 + c) * N + i] / 12000; for (let k = 0; k < 4; k++) pos[(k * N + i) * 3 + c] += d; } return { p, N, pos, nrm, ao: new Float32Array(p.ao).map((v) => (p.kind === 4 ? 0.28 + 0.72 * v / 255 : v / 255)), ix: p.ix[Math.min(lod, p.ix.length - 1)] }; });
  if (lod < 2 && (o.scarf || o.bag)) for (const p of over(W, G, full, o)) G.push({ p, N: p.n, pos: p.pos, nrm: p.nrm, ao: p.ao.map ? Float32Array.from(p.ao, (v) => v / 255) : p.ao, ix: p.ix[0] });
  if (typeof loose === 'function') for (const g of G) { g.at = g.pos; g.pos = new Float32Array(g.pos); g.nrm = new Float32Array(g.nrm); loose(g.p, g.pos, g.nrm); }
  const shut = ['puffer', 'fleece'].includes(o.outer) && G.find((g) => g.p.name === o.outer); let closed = 0; if (shut) { closed = 9; for (let i = 0; i < shut.N; i++) closed = Math.min(closed, (shut.at || shut.pos)[i * 3 + 1]); closed += 0.035; } // a shut jacket hides the tail of the shirt
  let nv = 0, ni = 0; const keepV = [], keepT = [];
  G.forEach((g, gi) => { const { p } = g, up = G.slice(gi + 1).filter((h) => h.p.cov), shoe = ['skin', 'leggings'].includes(p.name) && G.find((h) => h.p.kind === 5), foot = o.shoes === 6 ? 0.24 : o.shoes === 3 || o.shoes === 4 ? 0.085 : 0.035, tail = p.name === o.top && closed, hid = new Uint8Array(g.N), m = loose ? (p.kind === 0 ? 8 : p.kind === 5 ? 64 : p.layer < 1 ? 130 : 50) : p.kind === 0 ? 24 : p.layer < 1 ? 130 : 90, low = g.at || g.pos; // half millimetres
    for (let i = 0; i < g.N; i++) { const a = p.an[i]; if (a !== 65535) for (const h of up) if (h.p.cov[a] > m && !(closed && h.p.name === o.top && low[i * 3 + 1] < closed)) { hid[i] = 1; break; } if (tail && low[i * 3 + 1] < closed) hid[i] = 1; if (shoe && low[i * 3 + 1] < foot) hid[i] = 1; }
    const T = [], used = new Int32Array(g.N).fill(-1), order = []; for (let t = 0; t < g.ix.length; t += 3) { const a = g.ix[t], b = g.ix[t + 1], c = g.ix[t + 2]; if (hid[a] && hid[b] && hid[c]) continue; for (const v of [a, b, c]) { if (used[v] < 0) { used[v] = nv + order.length; order.push(v); } T.push(used[v]); } }
    if (p.kind === 0) for (let k = 0; k < 4; k++) for (const v of order) { let c = 0; if (p.an[v] !== 65535) for (const h of up) c = Math.max(c, h.p.cov[p.an[v]]); if (c > 0) { const q = Math.min(0.022, 0.005 + c * 0.0009), r = (k * g.N + v) * 3; for (let j = 0; j < 3; j++) g.pos[r + j] -= g.nrm[r + j] * q; } } // skin that is covered but still drawn sinks in
    for (const h of up) tuck(g, order, h, gi, loose && h.p.kind !== 5 ? 0.008 : 0); if (shoe) tuck(g, order, shoe, gi); keepV.push(order); keepT.push(T); nv += order.length; ni += T.length; });
  G.forEach((g, gi) => { if (g.p.kind === 4 || g.p.kind === 0) g.back = under(W, g, G.slice(gi + 1), g.p.kind === 0 ? 95 : g.p.layer < 1 ? 70 : 35); });
  const f = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), J = new Uint8Array(nv * 4), Wt = new Uint8Array(nv * 4), K = new Uint8Array(nv * 4), A = new Uint8Array(nv * 4), ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), R = Math.ceil((nv * 4) / 2048), dP = new Int16Array(2048 * R * 4), dN = new Int8Array(2048 * R * 4); let v = 0, t = 0;
  G.forEach((g, gi) => { const { p, N } = g, st = p.kind === 4 ? Math.max(0, STYLES.indexOf(p.style || p.name)) : 0, s = SLOT(p), su = p.kind === 4 ? (p.side || 4) / 4 / 65535 : 1 / 65535; ix.set(keepT[gi], t); t += keepT[gi].length;
    for (const i of keepV[gi]) { for (let k = 0; k < 4; k++) { const q = (v * 4 + k) * 4, r = (k * N + i) * 3; for (let c = 0; c < 3; c++) { dP[q + c] = Math.round(g.pos[r + c] * 12000); dN[q + c] = Math.round(g.nrm[r + c] * 127); if (!k) f[v * 3 + c] = (g.at || g.pos)[r + c]; } dN[q + 3] = g.back ? g.back[i] : 0; dP[q + 3] = g.ao[(k ? N : 0) + i] * 32767; }
      uv[v * 2] = p.uv[i * 2] * su; uv[v * 2 + 1] = p.uv[i * 2 + 1] * su; for (let c = 0; c < 4; c++) { J[v * 4 + c] = p.J[i * 4 + c]; Wt[v * 4 + c] = p.W[i * 4 + c]; } K[v * 4] = p.kind; K[v * 4 + 1] = st; K[v * 4 + 2] = p.kind === 0 ? (p.name === 'hands' ? 25 : 0) : p.K[i * 4]; K[v * 4 + 3] = p.K[i * 4 + 1]; A[v * 4] = s; A[v * 4 + 1] = p.K[i * 4 + 2]; A[v * 4 + 2] = p.K[i * 4 + 3]; A[v * 4 + 3] = p.tile >= 0 ? p.tile : 255; v++; } });
  const g = new THREE.InstancedBufferGeometry(), at = (k, a, n, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); at('position', f, 3); at('uv', uv, 2); at('aJ', J, 4); at('aW', Wt, 4, true); at('aK', K, 4); at('aL', A, 4); g.setIndex(new THREE.BufferAttribute(ix, 1));
  const itex = (a, type, fmt) => { const x = new THREE.DataTexture(a, 2048, R, THREE.RGBAIntegerFormat, type); x.internalFormat = fmt; x.needsUpdate = true; return x; }, an = W.anim[full] || W.anim[W.sex];
  const arm = new Uint8Array(nv), isArm = W.H.names.map((b) => /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/.test(b)); for (let i = 0; i < nv; i++) { let a = 0; for (let c = 0; c < 4; c++) if (isArm[J[i * 4 + c]]) a += Wt[i * 4 + c]; arm[i] = a > 127 ? 1 : 0; } // sleeves and hands, for cards
  const u = { ...W.u, tAnim: { value: an.tex }, tDrape: { value: itex(dP, THREE.ShortType, 'RGBA16I') }, tDrapeN: { value: itex(dN, THREE.ByteType, 'RGBA8I') }, uHand: { value: new THREE.Vector3(1, 1, 1) }, uSkinG: { value: 0.3 }, uRed: { value: 1 } }, row = colours(o);
  return { name: full, outfit: o, row, tris: ni / 3, arm, H: { walkw: W.H.walkw, anim: an.rows - 1, names: W.H.names, fit: an }, g, u, mat: personMaterial(u, WARD), depth: personDepth(u) };
}
// a whole person: clothes, one of the campus heads (kit.avatars[name] after enhancePeople), hat, hair or beard. -> what place() takes; hand: mean colour of the body's own hands
export function person(W, o, kit, faces, name, hand, { lod = 0, campus = false } = {}) { o = vet(o);
  const A = kit.avatars[name], F = faces[name]; const big = o.hat && skullOf(A, name, F).top > 0.125; if (big) o = { ...o, hat: '' }; // no hat sits on hair this high
  const full = o.build ? `${W.sex}_${o.build}` : W.sex, H = headSeat(W, full, name, F, hand), S = skullOf(A, name, F), extra = [], hatted = !!o.hat, own = !(o.style >= 0) || o.hat && o.style === 3, look = o.face ? kit.gen?.look(o.face) : null; // a generated face brings its own skin and hair colours
  if (hatted) extra.push(...hat(W, o.hat, H, S, o.seed % 5)); if (!own && W.styles) extra.push(hair(W, W.styles[o.style], H, S, hatted)); if (o.beard && !look?.beard) extra.push(beard(W, A, H, S, o.beard, rng(o.seed)));
  const P = dress(W, o, { lod, extra, loose: typeof campus === 'function' ? campus(H) : campus }), c = o.dye || look?.hair || F.hair; palette.image.data.set([c[0], c[1], c[2], 0], P.row * 64); if (o.hat === 'cap') { const m = [H.shift[0], S.C[2] + H.shift[2], -(S.C[1] + H.shift[1])]; P.u.uCap = { value: new THREE.Vector4(m[0], S.at(0, 1.57, 0.0185)[2] + H.shift[2], m[2], 0) }; P.mat = personMaterial(P.u, WARD); }
  P.H.head = H; P.face = o.face || 0; P.look = look; P.head = makeHead(A, P, hatted, null, !own, !!campus); return P;
}
export function colours(o) { const r = rows++ % PALROWS; paint(o, palette.image.data, r * 64); palette.needsUpdate = true; return r; }
// what still shows of a lower layer near the upper one goes under it, in all four drapes
// a leg swings further than the hem in front of it was draped for: cloth beneath the hem of another piece is drawn a little deeper, so that it cannot come through. Millimetres per point
function under(W, g, ups, most) {
  const B = 24, out = new Uint8Array(g.N), arm = W.H.names.map((b) => /^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/.test(b)), sec = (x, z) => ((Math.atan2(z, x) / (Math.PI * 2) + 1) * B) % B | 0;
  for (const h of ups) { if (h.p.kind !== 4 || h.p.layer < 1 && h.p.name !== 'skirt') continue; const hem = new Float32Array(B).fill(9), q = h.at || h.pos; for (let i = 0; i < h.N; i++) if (!arm[h.p.J[i * 4]]) { const s = sec(q[i * 3], q[i * 3 + 2]); if (q[i * 3 + 1] < hem[s]) hem[s] = q[i * 3 + 1]; }
    for (let i = 0; i < g.N; i++) { if (arm[g.p.J[i * 4]]) continue; const at = g.at || g.pos, up = at[i * 3 + 1] - hem[sec(at[i * 3], at[i * 3 + 2])]; if (up > 0.004 && up < 0.4) out[i] = Math.max(out[i], most * Math.min(1, (up - 0.004) / 0.012) * Math.min(1, (0.4 - up) / 0.1)); } }
  return out;
}
function tuck(g, order, h, gi, more = 0) {
  const C = 0.045, near = new Int32Array(4), gap = Math.max(more, g.p.kind === 5 ? 0.016 : g.p.layer < 1 && g.p.kind ? 0.012 : 0) || (h.p.kind === 5 ? 0.006 : g.p.kind === 0 ? 0.004 : 0.0035);
  for (let k = 0; k < 4; k++) { const hs = new Map(), hp = h.pos, o = k * h.N * 3, key = (x, y, z) => (Math.floor(x / C) + 512) * 1048576 + (Math.floor(y / C) + 512) * 1024 + Math.floor(z / C) + 512; for (let i = 0; i < h.N; i++) { if (h.p.K[i * 4 + 3] > 60 || h.p.an[i] === 65535 && h.p.kind !== 5) continue; const q = key(hp[o + i * 3], hp[o + i * 3 + 1], hp[o + i * 3 + 2]); let l = hs.get(q); if (!l) hs.set(q, (l = [])); l.push(i); }
    for (const v of order) { if (g.p.an[v] === 65535 && g.p.kind !== 5) continue; const r = (k * g.N + v) * 3, x = g.pos[r], y = g.pos[r + 1], z = g.pos[r + 2]; let bx = 0, by = 0, bz = 0, nx = 0, ny = 0, nz = 0, sw = 0, bd = C * C;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const l = hs.get(key(x + a * C, y + b * C, z + c * C)); if (l) for (const i of l) { const px = hp[o + i * 3], py = hp[o + i * 3 + 1], pz = hp[o + i * 3 + 2], d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2; if (d < C * C) { const w = 1 / (d + 2e-5) ** 2; sw += w; bx += px * w; by += py * w; bz += pz * w; nx += h.nrm[o + i * 3] * w; ny += h.nrm[o + i * 3 + 1] * w; nz += h.nrm[o + i * 3 + 2] * w; if (d < bd) bd = d; } } }
      if (!sw) continue; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; bx /= sw; by /= sw; bz /= sw; const d = (x - bx) * nx + (y - by) * ny + (z - bz) * nz, tan = Math.sqrt(Math.max(0, (x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2 - d * d)), f = 1 - Math.min(1, Math.max(0, (tan - 0.018 - more) / 0.018)); if (f <= 0) continue;
      const G = gap + (g.p.kind === 0 && h.p.cov ? Math.min(0.014, h.p.cov[g.p.an[v]] * 0.0006) : 0); if (d > -G) { const q = (d + G) * f; g.pos[r] -= nx * q; g.pos[r + 1] -= ny * q; g.pos[r + 2] -= nz * q; } if (k < 2) g.ao[k * g.N + v] *= 1 - 0.5 * f; } }
}
