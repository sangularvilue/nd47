// God Quad: the hand-modelled quad (Main Building, Basilica, ten halls, walks, beds), baked to compressed
// meshes in assets/godquad and streamed by distance. The bake frame is already campus plan coordinates.
import { mainTrees } from './signature/mainplants.js';
import { brickTint, HALLS } from './halls.js';
import * as THREE from 'three';
import { PLAZA, CAVE_END, plantWood } from './grotto/plan.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { patch, installMaterial, G } from './materials.js';
import { TER } from './terrain.js';
import { brickSkin as wallBrick, stoneAge, sandSkin, edgeWear, rainStains, loadWalls } from './extras/walls.js';
import { roofSkin, MAS } from './masonry.js';
import { findWindows, tagGlass, wearFrames, dropBlinds, hallGlass, oldPaint } from './hallwindows.js';
import { inPoly } from './geo.js';
import { align, axisShift } from './axis.js';
import { release } from './memory.js';
import { robedFigure } from './figures.js';
import { carve, bayRain } from './extras/doors/basilica_carve.js';
import { noBikes, BAKED_RACKS } from './signature/north.js';
import { frontStone } from './signature/mainfront.js'; import { shiftY } from './signature/mainroof.js'; // Main Building: heights changed after the bake
import { EDIT, ADD, ironOut, loadHallFixes } from './extras/doors/halls.js';

const DIR = 'assets/godquad/';
const TH = 0.0412241, A0 = [19.4, -28.5], CS = Math.cos(TH), SN = Math.sin(TH), REG = [-128, -125, 168, 290];
export const toHero = (x, y) => { const dx = x - A0[0], dy = y - A0[1]; return [dx * CS + dy * SN, dx * SN - dy * CS]; };
export const toPlan = (x, z) => [A0[0] + x * CS + z * SN, A0[1] + x * SN - z * CS];
export const inGQ = (x, y) => { const [a, b] = toHero(x, y); return a > REG[0] && a < REG[2] && b > REG[1] && b < REG[3]; };
const MODELS = {
  MainBuilding1: ['Main Building'], Basilica2: ['Basilica of the Sacred Heart'], Sorin3: ['Sorin Hall'], Washington4: ['Washington Hall'], KofC5: ['Knights of Columbus Council Hall'],
  LaFortune6: ['LaFortune Student Center'], Crowley8: ['Crowley Hall of Music'], HayesHurley9: ['Hayes-Healy Center'] /* Hurley: src/signature/midquad.js */, StEdwards10: ["Saint Edward's Hall"], // Walsh, Zahm and Cavanaugh are drawn from measured walls: src/signature/walsh.js, zahm.js, easthalls.js
};
let MASK = null;
// paving under a plan point: 0 none, 1 walk or bed, 2 asphalt
export function gqPaved(x, y) {
  if (!MASK) return 0;
  const [a, b] = toHero(x - axisShift(x, y), y), i = Math.floor((a - REG[0]) * 2), j = Math.floor((b - REG[1]) * 2);
  if (i < 0 || j < 0 || i >= MASK.width || j >= MASK.height) return 0;
  const k = (j * MASK.width + i) * 4; return MASK.data[k] ? 1 : MASK.data[k + 1] ? 2 : 0;
}

// Take the generic versions out of the survey before anything is built from it.
export async function prepareGodQuad(data) {
  const [img, trees] = await Promise.all([
    new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = DIR + 'mask.png'; }),
    fetch(DIR + 'trees.json').then((r) => r.json()),
  ]);
  { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); MASK = g.getImageData(0, 0, img.width, img.height); data.gqMask = c; }
  const names = new Set(Object.values(MODELS).flat());
  for (const b of data.buildings) if (names.has(b.n)) b.gq = true; else if (b.n === 'Hurley Hall') b.baked = true; // drawn like the other quads' halls, but its beds are the model's
  // paths inside the quad stay in the data (people walk them) but are no longer drawn; roads yield only where the quad has its own asphalt
  const roads = [];
  for (const r of data.roads) {
    const own = (p) => r.f ? inGQ(p[0], p[1]) : gqPaved(p[0], p[1]) === 2;
    const pts = [];
    for (let i = 0; i < r.p.length; i++) { if (i) { const a = r.p[i - 1], b = r.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5); if (inGQ(...a) || inGQ(...b)) for (let k = 1; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } pts.push(r.p[i]); }
    if (!pts.some(own)) { roads.push(r); continue; }
    let run = [pts[0]], g = own(pts[0]);
    for (let i = 1; i < pts.length; i++) { run.push(pts[i]); const h = own(pts[i]); if (h !== g) { roads.push({ ...r, p: run, gq: g }); run = [pts[i]]; g = h; } }
    if (run.length > 1) roads.push({ ...r, p: run, gq: g });
  }
  data.roads = roads;
  data.areas = data.areas.filter((a) => !(['plaza', 'paved'].includes(a.t) && Math.hypot(a.o[0][0] + 108.9, a.o[0][1] + 7.3) > 2 && a.o.filter((p) => inGQ(p[0], p[1])).length > a.o.length / 2));
  data.props = data.props.filter((p) => !(['bench', 'lamp', 'street_lamp', 'waste_basket'].includes(p.k) && inGQ(p.x, p.y)));
  for (const q of BAKED_RACKS) { const [x, y] = toPlan(...q); data.props.push({ k: 'bicycle_parking', x, y, a: TH - Math.PI / 2 }); }
  data.barriers = data.barriers.filter((b) => !b.p.every((p) => inGQ(p[0], p[1])));
  // the quad's own tree list: LiDAR stems with species; heights from the survey where the same tree is there
  const old = data.trees.filter((t) => inGQ(t[0], t[1])), tall = { small: 6, crabapple: 5, redbud: 6, sapling: 4, magnolia: 7, purpleleaf: 6, pear: 9 };
  data.trees = data.trees.filter((t) => !inGQ(t[0], t[1]));
  for (const t of trees) {
    if (!t.r || !inGQ(t.x, t.y)) continue;
    let h = 0, bd = 20; for (const o of old) { const d = (o[0] - t.x) ** 2 + (o[1] - t.y) ** 2; if (d < bd) { bd = d; h = o[2]; } }
    if (!h || tall[t.sp]) h = (tall[t.sp] || 15) * t.sy / 16;
    if (t.h) h = t.h / 16;
    data.trees.push([t.x, t.y, Math.max(t.h ? 0.1 : 0.2, h), /pine|spruce|redwood|weepconifer|evergreen/.test(t.sp) ? 1 : 0, t.sp]);
  }
  mainTrees(data);
  { const court = data.areas.find((a) => a.t === 'plaza' && Math.hypot(a.o[0][0] + 108.9, a.o[0][1] + 7.3) < 2); if (court) court.o = PLAZA.map((p) => (p[0] === CAVE_END ? [CAVE_END + 2.2, p[1]] : [...p])); }
  data.trees = plantWood(data.trees); // no stem stands on the steps or the flags; the wood behind the Grotto is a list of its own
}

// the model's boulder on the lawn at (28.8, -48.4) is a plain grey lump: its triangles are left out and a fieldstone takes its place
export function noBoulder(m, v, ix) {
  const u = new Uint16Array(v.buffer), k = m.s / 65535, inside = (i) => { const x = m.lo[0] + u[i * 10] * k, z = m.lo[2] + u[i * 10 + 2] * k; return x > 28 && x < 29.7 && z > 47.7 && z < 49.1; }, r = [];
  for (let i = 0; i < ix.length; i += 3) if (!(inside(ix[i]) && inside(ix[i + 1]) && inside(ix[i + 2]))) r.push(ix[i], ix[i + 1], ix[i + 2]); return new Uint32Array(r);
}
async function loadPack(name) {
  const buf = await (await fetch(DIR + name)).arrayBuffer(), n = new DataView(buf).getUint32(0, true);
  const p = { name, ...JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), b: new Uint8Array(buf, 4 + n) };
  if (name.startsWith('HayesHurley9')) for (const m of p.m) if (m.c === 'brickH') m.c = 'brickB'; // flashed bricks in light and dark, not the even tan of the 1930s halls
  return p;
}
// Old sandstone among the baked limestone and plain parts, and where rain runs off the sills (stone.bin, made by tools/godquad/stone.mjs)
let stone = null;
async function loadStone() {
  const r = await fetch(DIR + 'stone.bin'); if (!r.ok) return; const b = await r.arrayBuffer(), [h, n] = new Uint32Array(b, 0, 2);
  stone = { ...JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, h))), runs: new Uint16Array(b, 8 + h, n / 2), rain: new Float32Array(b, 8 + h + n) };
}
// Marks the sandstone of one mesh: the unused metalness of its vertices takes the height within the stone, the roughness the height of a coursed plinth over 4 m (0: a single stone). Gives back the flags, or null
function sandstone(p, m, v, m0) { // m0: the mesh as listed in the pack, whose numbers the runs refer to
  const s = stone?.s[p.name + ':' + p.m.indexOf(m0)]; if (!s || s[0] !== m.n) return null;
  const R = stone.runs, u = new Uint16Array(v.buffer), f = new Uint8Array(m.n), main = p.name.startsWith('MainBuilding1'); let i = 0, at = null; const lift = (y) => (main ? shiftY(y, ...at) : y);
  for (let k = s[1]; k < s[1] + s[2]; k += 4) { i += R[k]; if (main) at = toHero(m.lo[0] + u[i * 10] / 65535 * m.s, -(m.lo[2] + u[i * 10 + 2] / 65535 * m.s)); const y0 = (y) => (lift(y / 65535 * m0.s + m0.lo[1]) - m.lo[1]) / m.s * 65535, lo = y0(R[k + 2]), d = Math.max(1, y0(R[k + 3]) - lo), c = R[k + 1], tall = c >> 15 ? Math.round(Math.min(1, d / 65535 * m.s / 4) * 255) : 0; for (let e = i + (c & 32767); i < e; i++) { f[i] = 1; v[i * 20 + 19] = tall; v[i * 20 + 11] = Math.max(0, Math.min(127, Math.round((u[i * 10 + 1] - lo) / d * 127))); } }
  if (p.name.startsWith('Basilica2')) { // the plinth: the bake has a long splay from 0.15 m up; the real one stands upright to a short bevel
    const q = m.s / 65535, n8 = new Int8Array(v.buffer), z74 = (74 - m.lo[2]) / q;
    for (let j = 0; j < m.n; j++) { if (!f[j] || u[j * 10 + 2] > z74) continue; const y = m.lo[1] + u[j * 10 + 1] * q; if (y < 0.1 || y > 0.8) continue;
      u[j * 10 + 1] = Math.round(((y < 0.15 ? y + 0.52 : 0.67 + (y - 0.15) * 0.34) - m.lo[1]) / q); const o = j * 20 + 8; let a = n8[o], b = n8[o + 1], c = n8[o + 2]; if (y > 0.152 && b > 12 && b < 122) { b /= 0.34; const l = 127 / Math.hypot(a, b, c); n8[o] = a * l; n8[o + 1] = b * l; n8[o + 2] = c * l; } } }
  const c = STONE_OF[p.name.split('.')[0]].map((x) => Math.round(Math.sqrt(x / 4) * 255)); for (let j = 0; j < m.n; j++) if (f[j]) v.set(c, j * 20 + 16);
  if (main) for (let j = 0; j < m.n; j++) if (f[j]) { const q = m.s / 65535, k = frontStone(...toHero(m.lo[0] + u[j * 10] * q, -(m.lo[2] + u[j * 10 + 2] * q)), m.lo[1] + u[j * 10 + 1] * q); if (k) v.set(k.map((x) => Math.round(Math.sqrt(x / 4) * 255)), j * 20 + 16); }
  return f;
}
const STONE_OF = { Basilica2: [0.185, 0.157, 0.118], MainBuilding1: [0.47, 0.425, 0.355], Washington4: [0.25, 0.205, 0.15], StEdwards10: [0.26, 0.215, 0.16], Sorin3: [0.46, 0.41, 0.32], LaFortune6: [0.44, 0.365, 0.25] };   // linear albedo
// Hayes-Healy (science.nd.edu/about/facilities, by eye): cream, tan and two browns laid at random, far apart in tone
const FLASHED = { tint: [[0.68, 0.51, 0.31, 0.42], [0.52, 0.355, 0.205, 0.24], [0.29, 0.16, 0.09, 0.20], [0.18, 0.10, 0.06, 0.14]], mortar: [0.40, 0.36, 0.29], jitter: 0.08, hue: 0.04, header: 0 }, FLASHED_MEAN = [0.494, 0.345, 0.206];
// one colour for the brick of each hall, over the measured blend
const HUE = Object.fromEntries(Object.entries({ Basilica2: 16131678, MainBuilding1: 16131680, Washington4: 16137625, LaFortune6: 16135449, StEdwards10: 16214784, Sorin3: 16518932, Walsh7: 16460773, Crowley8: 16135456 }).map(([k, id]) => [k, brickTint(id, 'buff')])); HUE.HayesHurley9 = HALLS[152169664].brick.map((v, i) => v / FLASHED_MEAN[i]); HUE.KofC5 = brickTint(595099291); // these two on the mix of the 1930s halls // halls.js
const EVEN = { tile: 'buff', tint: [[0.60, 0.485, 0.31, 0.42], [0.66, 0.56, 0.385, 0.28], [0.52, 0.405, 0.245, 0.20], [0.44, 0.34, 0.20, 0.10]], mortar: [0.17, 0.13, 0.09], jitter: 0.11, hue: 0.04, header: 8 }; // spread brick to brick 0.09 to 0.18 of the mean by eye against the page at tour.nd.edu
const hueOf = (p, c) => { const h = /^brick[BR]?$/.test(c) && HUE[p.name.split('.')[0]]; return h && h.map((x) => Math.round(Math.sqrt(x / 4) * 255)); };
const hue = (p, m, v) => { const b = hueOf(p, m.c); if (b) { for (let i = 0; i < m.n; i++) v.set(b, i * 20 + 16); } };
// Arrises of the two closest levels (edges/<hall>.bin and <hall>.near.bin, made by tools/godquad/edges.mjs): four bits a triangle
async function loadEdges(p, name) {
  const r = await fetch(DIR + 'edges/' + name + '.bin').catch(() => null); if (!r?.ok) return p; const b = await r.arrayBuffer(), [k] = new Uint32Array(b, 0, 1), h = new Uint32Array(b, 4, k * 4); p.edges = new Map();
  for (let i = 0; i < k; i++) { const m = p.m[h[i * 4]]; if (m && m.n === h[i * 4 + 1] && m.i === h[i * 4 + 2]) p.edges.set(m, new Uint8Array(b, 4 + k * 16 + h[i * 4 + 3], Math.ceil(m.i / 6))); }
  return p;
}
// Tells every triangle with an arris how far its corners lie from it: 1 - metres / 32 for each side, 0 where the side is no arris; w = 1 where the bake has a bevel there already. Those triangles need corners of their own.
function arrises(m, v, ix, bits, src, sf) {
  const n = m.n, T = ix.length / 3, first = new Int32Array(n).fill(-1), bev = new Int32Array(n).fill(-1), paint = /^plain/.test(m.c), from = []; let next = n;
  const at = (t) => { const q = src ? src[t] : t, b = bits[q >> 1] >> ((q & 1) * 4) & 15; return b & 8 && paint && !(sf && sf[ix[t * 3]]) ? 0 : b; }; // paint does not chip
  for (let t = 0; t < T; t++) if (!at(t)) for (let k = 0; k < 3; k++) first[ix[t * 3 + k]] = -2;
  // corners: plain triangles keep theirs, a bevel's facets share one set, every triangle with an arris has its own
  for (let t = 0; t < T; t++) { const b = at(t); if (b) for (let k = 0; k < 3; k++) { const i = ix[t * 3 + k]; if (b === 8 && bev[i] >= 0) { ix[t * 3 + k] = bev[i]; continue; } let o = i; if (first[i] !== -1) { o = next++; from.push(i); } else first[i] = t; if (b === 8) bev[i] = o; ix[t * 3 + k] = o; } }
  const w = new Uint32Array(next * 5), ed = new Uint16Array(next * 4), f = sf && new Uint8Array(next), u = new Uint16Array(w.buffer), q = m.s / 65535, len = (x, y, z) => Math.sqrt(x * x + y * y + z * z); w.set(new Uint32Array(v.buffer, 0, n * 5)); if (f) f.set(sf);
  from.forEach((i, k) => { for (let j = 0; j < 5; j++) w[(n + k) * 5 + j] = w[i * 5 + j]; if (f) f[n + k] = f[i]; });
  const orig = (i) => (i < n ? i : from[i - n]);
  for (let t = 0; t < T; t++) { const i0 = ix[t * 3], q0 = src ? src[t] : t; let b = bits[q0 >> 1] >> ((q0 & 1) * 4) & 15; if (b & 8 && paint && !(sf && sf[orig(i0)])) b = 0; if (!b) continue;
    if (b === 8) { for (let k = 0; k < 3; k++) { const i = ix[t * 3 + k] * 4; ed[i] = ed[i + 3] = 65535; } continue; }
    const a = i0 * 10, c = ix[t * 3 + 1] * 10, e = ix[t * 3 + 2] * 10, x1 = u[c] - u[a], y1 = u[c + 1] - u[a + 1], z1 = u[c + 2] - u[a + 2], x2 = u[e] - u[a], y2 = u[e + 1] - u[a + 1], z2 = u[e + 2] - u[a + 2];
    const A = len(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2) * q, h = [A / (len(x1, y1, z1) || 1), A / (len(x2 - x1, y2 - y1, z2 - z1) || 1), A / (len(x2, y2, z2) || 1)];  // height over side 0-1, 1-2, 2-0
    for (let k = 0; k < 3; k++) { const i = ix[t * 3 + k] * 4; if (b & 8) ed[i + 3] = 65535; for (let j = 0; j < 3; j++) if (b >> j & 1) ed[i + j] = Math.round((1 - Math.min(31, (k === (j + 2) % 3 ? h[j] : 0)) / 32) * 65535); } }
  return { n: next, v: new Uint8Array(w.buffer), ed, sf: f };
}
async function geometry(p, m0, edit, rest) { // rest(): takes a break if the frame is used up
  const m = { ...m0 }; // own copy: an edit may change the range of the packed numbers
  let v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4), n = m.n, ed = null, src = null; const bits = p.edges?.get(m0);
  MeshoptDecoder.decodeVertexBuffer(v, m.n, 20, p.b.subarray(m.v[0], m.v[0] + m.v[1]));
  MeshoptDecoder.decodeIndexBuffer(ix, m.i, 4, p.b.subarray(m.x[0], m.x[0] + m.x[1]));
  await rest();
  if (edit) { const k = await edit(m, v, new Uint32Array(ix.buffer)); if (!k.length) return null;
    if (bits) { const o = new Uint32Array(ix.buffer); src = new Uint32Array(k.length / 3); for (let t = 0, s = 0; t < src.length; t++, s++) { while (o[s * 3] !== k[t * 3] || o[s * 3 + 1] !== k[t * 3 + 1] || o[s * 3 + 2] !== k[t * 3 + 2]) if (++s * 3 >= o.length) { src = null; break; } if (!src) break; src[t] = s; } }
    ix = new Uint8Array(k.slice().buffer); }
  await rest(); hue(p, m, v); wearFrames(p, m, v); let sand = null, sf = sandstone(p, m, v, m0);
  await rest();
  if (bits && (!edit || src)) { const a = new Uint32Array(ix.buffer), e = arrises(m, v, a, bits, src, sf); ({ n, v, ed, sf } = e); }
  if (sf) { const a = new Uint32Array(ix.buffer), r = []; sand = []; for (let i = 0; i < a.length; i += 3) (sf[a[i]] ? sand : r).push(a[i], a[i + 1], a[i + 2]); ix = new Uint8Array(new Uint32Array(r).buffer); }
  ix = dropBlinds(p, m, v, ix); await rest();
  // one tight buffer per number format: three uploads a view by its bytes, so three views of the packed vertices would go up three times
  const g = new THREE.BufferGeometry(), w = new Uint32Array(v.buffer), pos = new Uint16Array(n * 4), nor = new Uint32Array(n), col = new Uint32Array(n), pw = new Uint32Array(pos.buffer);
  for (let i = 0; i < n; i++) { pw[i * 2] = w[i * 5]; pw[i * 2 + 1] = w[i * 5 + 1]; nor[i] = w[i * 5 + 2]; col[i] = w[i * 5 + 4]; }
  const at = (a) => new THREE.InterleavedBuffer(a, 4), u16 = at(pos), i8 = at(new Int8Array(nor.buffer)), u8 = at(new Uint8Array(col.buffer)), I = (b, n2, o) => new THREE.InterleavedBufferAttribute(b, n2, o, true);
  g.setAttribute('position', I(u16, 3, 0)); g.setAttribute('normal', I(i8, 3, 0)); g.setAttribute('aMetal', I(i8, 1, 3));
  g.setAttribute('color', I(u8, 3, 0)); g.setAttribute('aRough', I(u8, 1, 3));
  const s = new Uint16Array(v.buffer), uv = new Float32Array(n * 2), k = m.us / 65535;
  for (let i = 0; i < n; i++) { uv[i * 2] = m.u[0] + s[i * 10 + 6] * k; uv[i * 2 + 1] = m.u[1] + s[i * 10 + 7] * k; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.m = m; if (ed) g.setAttribute('aEg', new THREE.BufferAttribute(ed, 4, true));
  const idx = new Uint32Array(ix.buffer); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(idx) : idx, 1));
  const e = [0, 1, 2].map((q) => (m.h[q] - m.lo[q]) / m.s);
  if (/^glass/.test(m.c)) tagGlass(g, p, m);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(...e)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  if (sand?.length) { const s = g.userData.sand = new THREE.BufferGeometry(); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(sand) : new Uint32Array(sand), 1)); s.boundingBox = g.boundingBox; s.boundingSphere = g.boundingSphere; }
  return g;
}

// Colour, roughness and metalness ride on the vertices, so one material covers every untextured part.
function basePatch(mat, key, weather) {
  return patch(mat, 'gq' + key, (sh) => {
    sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB; sh.uniforms.uWeather = { value: new THREE.Vector3(...weather) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRough, aMetal, aFade; varying vec2 vRM; varying vec3 vGP, vGN; flat varying float vFade;')
      .replace('#include <color_vertex>', `vColor = color * color * 4.0;
        #ifdef USE_INSTANCING_COLOR
          vColor *= instanceColor;
        #endif
        vRM = vec2(aRough, aMetal); vFade = aFade;`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        #ifdef USE_INSTANCING
          vGP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vGP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        vGN = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vRM; varying vec3 vGP, vGN; flat varying float vFade; uniform vec3 uWeather; uniform sampler2D uTerr; uniform vec4 uTB;
      float qh(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float qn(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
        return mix(mix(mix(qh(i), qh(i + vec3(1,0,0)), f.x), mix(qh(i + vec3(0,1,0)), qh(i + vec3(1,1,0)), f.x), f.y), mix(mix(qh(i + vec3(0,0,1)), qh(i + vec3(1,0,1)), f.x), mix(qh(i + vec3(0,1,1)), qh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <clipping_planes_fragment>', `if (vFade != 0.0) { float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (vFade > 0.0 ? dz >= vFade : dz < -vFade) discard; } // see dissolve()
      #include <clipping_planes_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 rd = vec2(vGP.x - 23.76, -vGP.z + 134.18); float rr = length(rd); if (rr > 6.2 && rr < 7.8) { // the wall round the Sacred Heart: rain runs off the coping, soil splashes at the foot, lichen on top
        float rg = vGP.y - texture2D(uTerr, (vec2(vGP.x, -vGP.z) - uTB.xy) / uTB.zw).r; if (rg < 1.0) { float an = atan(rd.y, rd.x) * 7.2, run = qn(vec3(an * 3.3, vGP.y * 0.5, 2.0)) * 0.6 + qn(vec3(an * 11.0, vGP.y * 1.1, 5.0)) * 0.4, blot = qn(vGP * 5.0) * 0.6 + qn(vGP * 19.0) * 0.4, side = 1.0 - smoothstep(0.4, 0.8, abs(vGN.y));
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.59, 0.53), side * smoothstep(0.48, 0.80, run)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.092, 0.062), 0.60 * side * smoothstep(0.26, 0.0, rg - 0.16 * blot)); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.73, 0.66), (1.0 - side) * smoothstep(0.42, 0.72, blot)); } } }
      if (uWeather.x + uWeather.y > 0.0) {
        // broad patches, rain streaks down the wall, damp and grime above grade
        float gy = vGP.y - texture2D(uTerr, (vec2(vGP.x, -vGP.z) - uTB.xy) / uTB.zw).r;
        float broad = qn(vGP * 0.35 + 7.0) * 0.6 + qn(vGP * 1.7) * 0.4, streak = qn(vec3(vGP.x * 3.1, vGP.y * 0.22, vGP.z * 3.1));
        diffuseColor.rgb *= 1.0 + (broad - 0.5) * 2.0 * uWeather.x + (0.5 - streak) * uWeather.y * 0.7 * (1.0 - abs(vGN.y));
        diffuseColor.rgb *= mix(1.0 - uWeather.y * 1.4, 1.0, smoothstep(0.0, 1.1 + broad, gy));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.94, 0.97, 0.9), uWeather.y * 3.0 * smoothstep(0.62, 0.8, broad));
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(0.03, vRM.x);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
  });
}

// Two levels of a hall cross-fade by dissolve: the new one shows f of its pixels, the old one the others. The meshes have no aFade attribute, so the shader reads the
// constant that is set here for the length of one draw; it is 0 (whole) for everything else.
function dissolve(g, f) {
  g.traverse((o) => {
    if (!o.isMesh) return; if (o.userData.cast === undefined) o.userData.cast = o.castShadow; o.castShadow = f >= 0 && o.userData.cast;
    if (f === 0) { delete o.onBeforeRender; delete o.onAfterRender; return; }
    const at = (r, m) => r.properties.get(m).currentProgram?.getAttributes().aFade?.location;
    o.onBeforeRender = (r, s, c, q, m) => { const l = at(r, m); if (l !== undefined) r.getContext().vertexAttrib1f(l, f); }; o.onAfterRender = (r, s, c, q, m) => { const l = at(r, m); if (l !== undefined) r.getContext().vertexAttrib1f(l, 0); };
  });
}

export const LEAF = { value: 0.50 }; // how matt the gold of the Dome is: laid leaf spreads the sun, only burnished gold mirrors it
export async function buildGodQuad(data, scene, renderer, { quality, lite, csm, lawn }) {
  const man = await (await fetch(DIR + 'tex.json')).json(), tl = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), mats = {};
  const tex = (n, srgb, flip) => new Promise((r) => tl.load(DIR + (lite ? 'tex512/' : 'tex/') + n + '.webp', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.flipY = flip; if (srgb) t.colorSpace = THREE.SRGBColorSpace; r(t); }, undefined, () => r(null)));
  await Promise.all([loadWalls(renderer, 'assets/', lite, quality, ['buff', 'lime', 'brick', 'conc']), stone || loadStone().catch(() => null), loadHallFixes(DIR)]);
  const mk = async (c) => {
    const e = man[c], o = { vertexColors: true, color: 0xffffff }, brick = /^brick/.test(c);
    if (e && !brick) { const [a, b] = await Promise.all([tex(c, true, e.flip), e.n ? tex(c + '_n', false, e.flip) : null]); o.map = a; if (b) { o.normalMap = b; o.normalScale = new THREE.Vector2(e.ns, e.ns); } if (e.at) o.alphaTest = e.at; if (e.side) o.side = THREE.DoubleSide; }
    if (c === 'plain' || c === 'sand') o.side = THREE.DoubleSide;
    const m = new THREE.MeshStandardMaterial(o);
    if (/^gold/.test(c)) { m.envMapIntensity = 1.15; MAS.metals.push(m); m.normalScale.setScalar(0.45); }
    basePatch(m, c, brick ? [0, 0, 0] : c === 'lime' || c === 'ashlar' ? [0.09, 0.2, 0] : e?.w || (c === 'plain' ? [0.05, 0.08, 0] : [0, 0, 0]));
    // 'brick' = Main Building, Basilica, Washington, LaFortune, St Edward's, Sorin, Walsh, Crowley: hand-pressed buff brick. The 1930s halls: the even tan one of the other quads.
    if (c === 'sand') sandSkin(m, lite ? 'l' : '');
    if (c === 'brick') wallBrick(m, { mix: 'buff', algae: 0.2, scale: [2.1333, 2.032], world: false, key: c });
    else if (c === 'brickL') wallBrick(m, { mix: EVEN, algae: 0.05, scale: [2.1333, 2.032], world: false, key: c }); // LaFortune: the same bricks sorted to one even warm buff (its page at tour.nd.edu)
    else if (brick) wallBrick(m, { mix: c === 'brickB' ? FLASHED : 'south', scale: [1.0667, 1.016], /* these packs count two to the metre: at the scale of the others their bricks came out half as long and blurred */ world: false, key: c });
    if (/^gold/.test(c)) patch(m, 'leafgold', (sh) => { // sheets of leaf: faint laps, a little more or less burnished from sheet to sheet
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n vec3 lf = texture2D(map, vMapUv).rgb; diffuseColor.rgb *= mix(vec3(0.94), lf, 0.38);\n#endif')
        .replace('float roughnessFactor = max(0.03, vRM.x);', 'float lfA = qn(vGP * 1.3) * 0.6 + qn(vGP * 4.7) * 0.4; diffuseColor.rgb *= mix(vec3(0.93, 0.88, 0.76), vec3(1.0), smoothstep(0.25, 0.6, lfA)); float roughnessFactor = uLeaf + 0.16 * lfA;').replace('#include <common>', '#include <common>\n uniform float uLeaf;'); sh.uniforms.uLeaf = LEAF; });
    if (c === 'lime' || c === 'ashlar') stoneAge(m, c === 'ashlar' ? 1 : 0.8, c);
    if (/^slate/.test(c)) roofSkin(m, 'slate', c);
    if (c === 'plain') oldPaint(m); if (/^glass/.test(c)) hallGlass(m, c, 0); if (c === 'd39') hallGlass(m, c, 1); // d39 = the Basilica's leaded lights
    if (!lite && (brick || c === 'sand' || /^(lime|ashlar|plain)/.test(c))) edgeWear(m, brick ? 2 : c === 'plain' ? 0 : 1, c);
    installMaterial(m, csm); return m;
  };
  const own = (hall, c) => (hall === 'LaFortune6' && c === 'brick' ? 'brickL' : c);
  const matOf = (c) => mats[c] || (mats[c] = mk(c));
  const root = new THREE.Group(); root.name = 'godquad'; root.userData.matOf = matOf; scene.add(root);
  // sends a mesh to the graphics card as soon as it is made (one triangle into a single pixel), or a whole level, up to 80 MB, would go up in the frame that first shows it
  const up = { s: new THREE.Scene(), c: new THREE.Camera(), t: new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), m: new THREE.MeshBasicMaterial() };
  const upload = (me) => {
    const g = me.geometry, n = g.drawRange.count, o = new THREE.Mesh(g, up.m), was = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(); o.frustumCulled = false;
    if (!g.boundingSphere) g.computeBoundingSphere(); up.s.add(o); g.setDrawRange(0, 3); renderer.setRenderTarget(up.t); renderer.render(up.s, up.c); renderer.setRenderTarget(was, face, mip); g.setDrawRange(0, n); up.s.remove(o);
  };
  // Then the copy in main memory goes, for the streamed levels. The Basilica keeps its own (the doorway is cut out of it when somebody comes near, extras/basilica.js), and
  // what may lie under the new walks stays until they have been cut out (extras/walks/front.js, in the frames after a level arrives). A lost context reloads the page (main.js).
  const bare = new WeakSet(), drop = (g) => { for (const a of [g.index, ...Object.values(g.attributes).map((q) => q.data || q)]) if (!bare.has(a)) { bare.add(a); release(a); } };
  const letGo = (g, c) => { if (/^(plain|lime)$/.test(c)) setTimeout(drop, 8000, g); else drop(g); };
  const EDITS = { ...EDIT, Basilica2: carve, site: (m, v, ix) => (m.c === 'gran' ? noBoulder(m, v, ix) : m.c === 'plain' ? noBikes(m, v, ix) : ix) };
  const barM = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.50, 0.49, 0.46), roughness: 0.5, side: THREE.DoubleSide }); // LaFortune's glazing bars
  const build = async (p, list, { cast = true } = {}) => {
    const g = new THREE.Group(), hall = p.name.split('.')[0], level = (m) => (/\.hi\./.test(p.name) ? 0 : /\.near\./.test(p.name) ? 1 : m.l), edit = async (m, v, ix) => { if (site) Object.assign(m, align(m, v)); const k = EDITS[hall] ? await EDITS[hall](m, v, ix, level(m), rest) : ix; ironOut(m, v); return k; }, site = /^(site|sacredheart)/.test(p.name);
    const streamed = level(list[0] || {}) < 2 && hall in MODELS && hall !== 'Basilica2'; let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 > 7) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } };
    for (let m of list) {
      if (m.f && (m.c === 'conc' || m.c === 'asphalt')) continue; // walks and drive are part of the ground (ground.js)
      const geo = await geometry(p, m, edit, rest); if (!geo) continue; m = geo.userData.m;
      for (const [q, c] of [[geo, m.c], [geo.userData.sand, 'sand']]) { if (!q?.index.count) continue; const me = new THREE.Mesh(q, await matOf(own(hall, c))); me.position.set(...m.lo); me.scale.setScalar(m.s); me.castShadow = cast && !m.f; me.receiveShadow = true; me.userData.l = m.l; me.matrixAutoUpdate = false; me.updateMatrix(); g.add(me); upload(me); }
      if (geo.userData.bars) { const me = new THREE.Mesh(geo.userData.bars, barM); me.position.set(...m.lo); me.scale.setScalar(m.s); me.receiveShadow = true; me.userData.l = m.l; me.matrixAutoUpdate = false; me.updateMatrix(); g.add(me); upload(me); }
      if (streamed) for (const [q, c] of [[geo, m.c], [geo.userData.sand, 'sand']]) if (q) letGo(q, geo.userData.sand ? 'lime' : c); // the two share their corners
      await rest();
    }
    if (list.length && ADD[hall]) for (const q of ADD[hall](level(list[0]))) {
      if (q) { const b = hueOf(p, q[0]), c = q[1].attributes.color; if (b) for (let i = 0; i < c.count; i++) c.setXYZ(i, b[0] / 255, b[1] / 255, b[2] / 255); /* the hall's own brick */ const me = new THREE.Mesh(q[1], await matOf(own(hall, q[0]))); me.castShadow = cast && (level(list[0]) < 2 || !/^(plain|lime|glass|gold)/.test(q[0])); /* far away the walls and roofs make the whole shadow */ me.receiveShadow = true; me.matrixAutoUpdate = false; g.add(me); upload(me); if (streamed) letGo(q[1], ''); }
      await rest();
    }
    root.add(g); return g;
  };
  const free = (g) => { root.remove(g); g.traverse((o) => o.geometry?.dispose()); }; // other modules hang groups in here (the Basilica's cut portal)
  await MeshoptDecoder.ready;
  // --- halls: two far levels resident, the near ones streamed in
  const K = lite ? 0.45 : quality === 'low' ? 0.6 : 1, items = [];
  await Promise.all(Object.keys(MODELS).map(async (n) => {
    const p = await loadPack(n + '.far.bin'); findWindows(p, n === 'MainBuilding1' ? (y, x, z) => shiftY(y, ...toHero(x, -z)) : null); const g2 = await build(p, p.m.filter((m) => m.l === 2)), g3 = await build(p, p.m.filter((m) => m.l === 3));
    const box = new THREE.Box3(); for (const m of p.m) if (m.l === 2) { box.expandByPoint(new THREE.Vector3(...m.lo)); box.expandByPoint(new THREE.Vector3(...m.h)); }
    items.push({ n, box, lv: [null, null, g2, g3], busy: [0, 0] });
  }));
  // Main Building: heights as changed; its brick is even in every photograph, so a third of the stains, and shorter ones
  const mainRain = (l) => { const o = []; for (let i = 0; i < l.length; i += 18) { const r = [...l.slice(i, i + 6)]; if (r[1] > 19) continue; r[1] = shiftY(r[1], ...toHero(r[0], -r[2])); r[5] *= 0.7; o.push(...r); } return new Float32Array(o); };
  const evenRain = (l) => { const o = []; for (let i = 0; i < l.length; i += 30) { const r = [...l.slice(i, i + 6)]; r[5] *= 0.6; o.push(...r); } return new Float32Array(o); }; // LaFortune's brick is one even buff in its picture: a fifth of the runs
  const rain = []; if (stone && quality !== 'low') for (const [n, [a, k]] of Object.entries(stone.r)) if (k) { const me = rainStains(n === 'LaFortune6' ? evenRain(stone.rain.slice(a * 6, (a + k) * 6)) : n === 'MainBuilding1' ? mainRain(stone.rain.slice(a * 6, (a + k) * 6)) : n === 'Basilica2' ? bayRain(stone.rain.slice(a * 6, (a + k) * 6)) : stone.rain.slice(a * 6, (a + k) * 6), lite ? { near: 14, far: 34 } : {}), it = items.find((i) => i.n === n); root.add(me); if (it) rain.push([me, it.box]); }
  const sf = await loadPack('site.far.bin'), site = { near: null, far: await build(sf, sf.m), busy: 0 };
  // the beds are planted by extras/planting.js, from the places in assets/planting/quad.json
  // --- sculpture: the Sacred Heart scan, Our Lady on the Dome, St Edward on his pedestal
  { const p = await loadPack('sacredheart.bin'), bronze = p.m.map((m) => m); const a = await build(p, bronze.filter((m) => m.l === 0)), b = await build(p, bronze.filter((m) => m.l === 2)); items.push({ n: 'sacredheart', box: new THREE.Box3().setFromObject(a), pair: [a, b] }); }
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc04d, metalness: 1, roughness: 0.30, envMapIntensity: 1.25 }), bronze = new THREE.MeshStandardMaterial({ color: 0x4a3a28, metalness: 0.75, roughness: 0.5 });
  MAS.metals.push(gold);
  const put = (o, hx, hz, y, turn = 0) => { const [x, py] = toPlan(hx, hz); o.position.set(x, y, -py); o.rotation.y = TH + turn; o.traverse((q) => { q.castShadow = q.receiveShadow = true; }); root.add(o); return o; };
  put(robedFigure(gold, { height: 4.9, crown: true, arms: 'open' }), 0, -32.8, 56.05 + 0.2 + 0.95);
  put(robedFigure(bronze, { height: 2.2, arms: 'model', veil: false }), 64.75, -32.7, 1.7 + 0.09 + 0.84);

  const BIG = new Set(['MainBuilding1', 'Basilica2', 'LaFortune6']); // these fill the view from across the quad and keep their detail to 130 m, the others to 95
  const T = [22 * K, 130 * K, 430 * K], OUT = [22 * K * 3 + 60, 95 * K * 3 + 60], FADE = 0.6, last = new THREE.Vector3(1e6); let acc = 1; // OUT: a level is let go beyond this
  const settle = (it) => { const [a, b] = it.fade; it.fade = null; dissolve(it.lv[a], 0); dissolve(it.lv[b], 0); it.lv[a].visible = false; it.lv[b].visible = true; };
  function update(dt, cam) {
    for (const it of items) if (it.fade) { const q = it.fade; q[2] += dt / FADE; if (q[2] >= 1) settle(it); else { dissolve(it.lv[q[0]], -q[2]); dissolve(it.lv[q[1]], q[2]); } }
    acc += dt; if (acc < 0.2) return; acc = 0; const jump = last.distanceToSquared(cam) > 900; last.copy(cam);
    for (const it of items) {
      const d = it.box.distanceToPoint(cam);
      if (it.pair) { it.pair[0].visible = d < 60; it.pair[1].visible = d >= 60; continue; }
      const max = lite || quality === 'low' ? 1 : 0; let want = d < T[0] ? 0 : d < (BIG.has(it.n) ? T[1] : 95 * K) ? 1 : d < T[2] ? 2 : 3; want = Math.max(want, max);
      for (const l of [0, 1]) {
        if ((l === want || (l === 1 && want === 0)) && !it.lv[l] && !it.busy[l]) { it.busy[l] = 1; loadPack(`${it.n}.${l ? 'near' : 'hi'}.bin`).then((p) => lite ? p : loadEdges(p, l ? it.n + '.near' : it.n)).then((p) => build(p, p.m)).then((g) => { g.visible = false; it.lv[l] = g; it.busy[l] = 0; }).catch(() => { setTimeout(() => { it.busy[l] = 0; }, 5000); }); }
        if (it.lv[l] && d > OUT[l]) { if (it.fade) settle(it); free(it.lv[l]); it.lv[l] = null; }
      }
      let show = want; while (show < 2 && !it.lv[show]) show++;
      if (show !== it.show) { if (it.fade) settle(it); const old = it.show; it.show = show; if (old !== undefined && it.lv[old] && !jump && !lite) { it.fade = [old, show, 0.02]; dissolve(it.lv[old], -0.02); dissolve(it.lv[show], 0.02); } }
      it.lv.forEach((g, i) => { if (g) g.visible = i === show || (!!it.fade && i === it.fade[0]); });
    }
    const [hx, hz] = toHero(cam.x, -cam.z), dx = Math.max(REG[0] - hx, 0, hx - REG[2]), dz = Math.max(REG[1] - hz, 0, hz - REG[3]), ds = Math.hypot(dx, dz, Math.max(0, cam.y - 40));
    if (ds < 40 && !site.near && !site.busy && !lite) { site.busy = 1; loadPack('site.near.bin').then((p) => build(p, p.m)).then((g) => { site.near = g; }); }
    if (site.near) site.near.visible = ds < 40; site.far.visible = !(site.near && site.near.visible);
    for (const [me, box] of rain) me.visible = box.distanceToPoint(cam) < (lite ? 34 : 75);
  }
  return { root, update, items, site, ready: () => items.every((i) => !i.busy || !(i.busy[0] || i.busy[1])) && (lite || site.near || !site.busy) };
}
