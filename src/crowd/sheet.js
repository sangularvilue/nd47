// The card sheet: our own people, photographed on the graphics card at load from the same meshes, textures and clips as the near ones, so
// nothing is downloaded and a new avatar gets its cards by itself. Three textures, all premultiplied by coverage so that every mip is exact:
//   A  skin, hair and shoes in rgb (linear light, stored as sRGB), coverage in alpha
//   B  normal x, y | light and shade of the top | of the trousers: the outfit colour is multiplied in per person
//   C  how much is sleeve (and, where there is no cloth: hair) | a long sleeve worn under a short one, or a shoe (told apart by height) | scarf (and the peak of the cap; from behind and the side, below the shoulders: a backpack) | hat. The last two are drawn
//      over the body and only count for people who wear them
// Cells: directions seen x poses, near the ground and from above. A walk is symmetric, so the pictures of half a stride, mirrored, make a whole one; someone standing
// is mirrored for the directions past half a turn. Bodies of src/crowd.js come into the pose of their picture before they give way to it (iD in src/avatars.js).
import * as THREE from 'three';
import { VERT_HEAD } from '../avatars.js';
import { ROWS, ACC, plainRow } from '../extras/clothing/outfits.js';
import { settle } from '../baked.js';
import { breather, turn, PACE } from '../breath.js';

export const STILL = ['idle', 'talk', 'drink', 'sit', 'cheer', 'clap', 'ground', 'fold', 'eat', 'sitEat'], WALK = STILL.length, SPAN = 2.24, MID = SPAN / 2 - 0.05, HIGH = 0.7, LOW = 0.06;
const CLIP = { walk: ['walk_even', 0], idle: ['idle_neutral_01', 0.3], talk: ['gestic_talk_relaxed_01', 0.4], drink: ['drink_drinking', 0.35], sit: ['sit_chair_idle_neutral_01', 0.2], cheer: ['cheer_01', 0.45], clap: ['claphands_01', 0.5], ground: ['sit_ground', 0.3], fold: ['stand_fold', 0.3], eat: ['eat', 0.3], sitEat: ['sit_eat', 0.3], carry: ['walk_carry', 0] };
// how many directions and pictures of half a stride, near the ground and from above; cells per body
export function layout(fine, small = false) { const lay = (az, half) => ({ az, half, turn: az / 2 + 1, walk: az * half, n: az * half + STILL.length * (az / 2 + 1) }), low = fine ? lay(12, 5) : lay(8, 4), high = small ? lay(4, 2) : lay(8, 4); return { low, high, per: low.n + high.n, half: low.half, carry: fine ? low.walk * 2 : 0, base: 0 }; } // carry: cells of one who walks with a load on one side: a whole stride, as it cannot be mirrored, near the ground only

// mean skin colour of a face
export function skinOf(A) {
  if (A.skinMean) return A.skinMean; const c = document.createElement('canvas'), n = 64; c.width = 2 * n; c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), lin = (v) => ((v / 255) ** 2.2), s = [0, 0, 0, 1e-6]; g.drawImage(A.u.tHead.value.image, 0, 0, 2 * n, n); const P = g.getImageData(0, 0, n, n).data;
  for (let i = 0; i < P.length; i += 4) { const r = lin(P[i]), gr = lin(P[i + 1]), b = lin(P[i + 2]), w = Math.max(0, Math.min(1, (r - b) * 3)) * Math.max(0, Math.min(1, (r - 0.04) / 0.1)); s[0] += r * w; s[1] += gr * w; s[2] += b * w; s[3] += w; }
  return (A.skinMean = new THREE.Vector3(s[0], s[1], s[2]).multiplyScalar(1 / s[3]));
}
// hair or skin? Takes hair out of c and gives its light
export const HAIRY = `float hairy(inout vec3 c, bool card) { const vec3 Y = vec3(0.2126, 0.7152, 0.0722); if (!card && distance(log(c + 0.01), log(uHairM + 0.01)) >= distance(log(c + 0.01), log(uSkinM + 0.01))) return 0.0; float l = min(1.0, HAIRLIGHT * clamp(dot(c, Y) / max(0.003, dot(uHairM, Y)), 0.4, 1.35)); c = vec3(0.0); return l; }`.replace('HAIRLIGHT', '0.55');
export const HAIR = 0.55; // hair is on the sheet as light only, this much on average, beside the skin and not mixed with it: masses.js adds it in everybody's own colour
// mean colour of the hair: of the loose strands, and of the scalp where there are few
export function hairOf(A) {
  if (A.hairMean) return A.hairMean; const c = document.createElement('canvas'), w = 256, h = 128; c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), lin = (v) => ((v / 255) ** 2.2); g.drawImage(A.u.tHead.value.image, 0, 0, w, h); const D = g.getImageData(0, 0, w, h).data, P = A.attrs.position, U = A.attrs.uv, K = A.attrs.aK, s = [0, 0, 0, 0], seen = new Set(); let top = -9;
  for (const i of A.lods[1]) if (K.getX(i) === 1) top = Math.max(top, P.getZ(i));
  for (const i of A.lods[1]) { const k = K.getX(i); if (seen.has(i) || (k !== 1 && k !== 2)) continue; seen.add(i); if (k === 1 && P.getZ(i) < top - 0.05) continue; const x = Math.min(w / 2 - 1, Math.max(0, U.getX(i) * w / 2 | 0)) + (k === 2 ? w / 2 : 0), y = Math.min(h - 1, Math.max(0, U.getY(i) * h | 0)), o = (y * w + x) * 4; if (k === 2 && D[o + 3] < 110) continue; for (let q = 0; q < 3; q++) s[q] += lin(D[o + q]); s[3]++; }
  return (A.hairMean = s[3] ? new THREE.Vector3(s[0], s[1], s[2]).multiplyScalar(1 / s[3]).max(new THREE.Vector3(0.002, 0.002, 0.002)) : skinOf(A).clone());
}
// what a face looks like from the front: [skin r, g, b, light of the hair before it], seen on level l. Measured, because the strands, the coarse mesh and the photograph all have a say
export function faceOf(renderer, A, l) {
  const at = (A.faces ||= {}); if (at[l]) return at[l]; const N = 24, rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), C = A.anim.clips[CLIP.idle[0]] || Object.values(A.anim.clips)[0], g = new THREE.InstancedBufferGeometry(), scene = new THREE.Scene(), P = A.attrs.position, K = A.attrs.aK, ix = []; let H = 0;
  for (let i = 0; i < P.count; i++) if (K.getX(i) === 1) H = Math.max(H, P.getZ(i)); const src = A.lods[l] || A.lods[A.lods.length - 1]; for (let i = 0; i < src.length; i += 3) { const k = K.getX(src[i]); if (k === 1 || k === 2) ix.push(src[i], src[i + 1], src[i + 2]); }
  for (const k in A.attrs) g.setAttribute(k, A.attrs[k]); g.setIndex(ix); g.instanceCount = 1; const row = ROWS - 1; for (const [k, a] of [['iA', new Float32Array([C.row, C.frames, 0, CLIP.idle[1] * C.frames])], ['iB', new Float32Array([0, 0, 1, 1])], ['iLook', new Uint8Array([row & 255, row >> 8, 0, 0])]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...A.u, uSkinM: { value: skinOf(A) }, uHairM: { value: hairOf(A) }, uH: { value: H } }, vertexShader: VERT_HEAD + 'uniform float uH; out vec2 vCuv; flat out float vWhat; void main() { cwSkin(); vec3 p = cwPos(position); vCuv = uv; vWhat = aK.x; gl_Position = vec4(p.x / 0.045, (p.y - uH * 0.915) / (uH * 0.02), -p.z * 0.5, 1.0); if (cwOff) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
    fragmentShader: `precision highp float; in vec2 vCuv; flat in float vWhat; uniform sampler2D tHead; uniform vec3 uSkinM, uHairM; layout(location = 0) out vec4 o; ${HAIRY} void main() { bool card = vWhat > 1.5; vec4 h = texture(tHead, vec2((clamp(vCuv.x, 0.003, 0.997) + (card ? 1.0 : 0.0)) * 0.5, vCuv.y)); if (card && h.a < 0.42) discard; vec3 c = h.rgb; float hair = hairy(c, card); o = vec4(sqrt(c), hair); }`, blending: THREE.NoBlending });
  const o = new THREE.Mesh(g, m), old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, px = new Uint8Array(N * N * 4); o.frustumCulled = false; scene.add(o); scene.matrixWorldAutoUpdate = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, new THREE.OrthographicCamera()); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = auto; rt.dispose(); faceOf.last?.dispose(); faceOf.last = m; /* the one before: so its program is there for the next and is built once, not for every face */ g.dispose();
  const s = [0, 0, 0, 0]; for (let i = 0; i < px.length; i += 4) { for (let k = 0; k < 3; k++) s[k] += (px[i + k] / 255) ** 2; s[3] += px[i + 3] / 255; } return (at[l] = s.map((v) => v / (N * N)));
}
// how much of the shins is skin: shorts and skirts stand in for each other, not for trousers
export function bareLegs(A) {
  if (A.bareLegs !== undefined) return A.bareLegs; const c = document.createElement('canvas'), n = c.width = c.height = 128, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(A.u.tBodyN.value.image, 0, 0, n, n); const M = g.getImageData(0, 0, n, n).data, P = A.attrs.position, U = A.attrs.uv, K = A.attrs.aK, H = A.u.uFit.value.x; let bare = 0, all = 0;
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i) / H; if (z < 0.24 || z > 0.42 || K.getX(i) > 0.5 || K.getZ(i) < 60) continue; const m = M[(Math.min(n - 1, U.getY(i) * n | 0) * n + Math.min(n - 1, U.getX(i) * n | 0)) * 4 + 2]; all++; if (m > 80 && m < 175) bare++; }
  return (A.bareLegs = all ? bare / all : 0);
}
// how much of the arms the garment leaves bare: where a vest stands in for a jacket, or the other way round, masses.js dyes the sleeves
export function bareArms(A) {
  if (A.bareArms !== undefined) return A.bareArms; const c = document.createElement('canvas'), n = c.width = c.height = 128, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(A.u.tBodyN.value.image, 0, 0, n, n); const M = g.getImageData(0, 0, n, n).data, P = A.attrs.position, U = A.attrs.uv, K = A.attrs.aK, G = A.attrs.aG; let bare = 0, all = 0;
  for (let i = 0; i < P.count; i++) { if (G.getY(i) < 0.45 || P.getZ(i) < 0.6 || K.getX(i) > 0.5 || K.getZ(i) < 60) continue; const m = M[(Math.min(n - 1, U.getY(i) * n | 0) * n + Math.min(n - 1, U.getX(i) * n | 0)) * 4 + 2]; all++; if (m < 175) bare++; }
  return (A.bareArms = all ? bare / all : 0);
}
export function pickBodies(kit, n) { // a mix of both sexes, every child and guard, plain looks first
  const all = Object.values(kit.avatars).sort((a, b) => (a.name < b.name ? -1 : 1)), kids = all.filter((a) => a.child), rest = all.filter((a) => !a.child && !/Security/.test(a.name)), dark = (a) => { const v = skinOf(a); return 0.3 * v.x + 0.6 * v.y + 0.1 * v.z; }, spread = (l, k) => { l = l.filter((a) => !/_1[78]$|_04$|Male_Adult_1[34]$|Delivery|Wood/.test(a.name)).sort((p, q) => dark(p) - dark(q)); return Array.from({ length: Math.min(k, l.length) }, (_, i) => l[Math.floor((i + 0.5) * l.length / k)]); }, out = kids.slice(0, n > 8 ? 2 : 1), half = (n - out.length) / 2, f = spread(rest.filter((a) => a.sex === 'f'), Math.floor(half)), m = spread(rest.filter((a) => a.sex !== 'f'), Math.ceil(half)); // every complexion
  for (let i = 0; out.length < n && i < all.length; i++) { if (f[i]) out.push(f[i]); if (m[i] && out.length < n) out.push(m[i]); } return out;
}
// For phones: the sheet is drawn a strip at a time, as the smoothed buffers of the whole would take 130 MB for a moment; the third picture, only large soft areas, is kept at half the size, for the stands the second one too (half).
// Stands in for the render target of bakeSheet and of the stands' bakeFans: { textures, draw(renderer, scene, camera), dispose() }
export function strips(w, h, rows, half = [0, 0, 1]) {
  const part = new THREE.WebGLRenderTarget(w, rows, { count: 3, samples: 4, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); part.textures[0].colorSpace = THREE.SRGBColorSpace;
  const part2 = (i) => (half[i] ? 2 : 1), full = [0, 1, 2].map(part2).map((k, i) => { const t = new THREE.WebGLRenderTarget(w / k, h / k, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); if (!i) t.texture.colorSpace = THREE.SRGBColorSpace; return t; });
  const at = { value: null }, mat = new THREE.ShaderMaterial({ uniforms: { t: at }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main() { gl_FragColor = texture2D(t, v); }' }), quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat), one = new THREE.Scene(); quad.frustumCulled = false; one.add(quad);
  return { textures: full.map((t) => t.texture), dispose() { for (const t of full) t.dispose(); }, draw(renderer, scene, cam) {
    const n = Math.ceil(h / rows); for (const t of full) t.scissorTest = true;
    for (let s = 0; s < n; s++) { part.viewport.set(0, -s * rows, w, h); renderer.setRenderTarget(part); renderer.autoClear = true; renderer.render(scene, cam);
      full.forEach((t, i) => { const k = part2(i); t.texture.generateMipmaps = s === n - 1; t.viewport.set(0, s * rows / k, w / k, rows / k); t.scissor.copy(t.viewport); at.value = part.textures[i]; renderer.setRenderTarget(t); renderer.autoClear = false; renderer.render(one, cam); }); }
    renderer.setRenderTarget(null); renderer.autoClear = true; part.dispose(); mat.dispose(); quad.geometry.dispose(); settle(renderer, ...full);
  } };
}
// Every face is measured on the graphics card and read back, which waits for all that was asked of the card before: so before the large sheet is drawn, and with pauses
export async function facesFirst(renderer, kit, levels = [1, 3]) {
  const breath = breather(); plainRow(kit.wardrobe, ROWS - 1); kit.wardrobe.tex.needsUpdate = true; for (const l of levels) for (const A of Object.values(kit.avatars)) { faceOf(renderer, A, l); await (PACE.live ? turn() : breath()); } // reading one back waits for the graphics card: not two in one picture
}
export function bakeSheet(renderer, kit, { bodies = 12, cell = 48, fine = false, small = false, soft = false } = {}) {
  const list = pickBodies(kit, bodies), LAY = layout(fine, small), PER = LAY.per, LOAD = LAY.carry ? ['m', 'f'].map((x) => list.findIndex((a) => a.sex === x && !a.child && bareLegs(a) < 0.5)) : [], W = cell, H = cell * 2, cols = Math.floor(2048 / W), rows = Math.ceil((list.length * PER + LAY.carry * 2) / cols), w = 2048, h = rows * H;
  const rt = small || soft ? strips(w, h, small ? H * 2 : H * Math.ceil(rows / 4)) : new THREE.WebGLRenderTarget(w, h, { count: 3, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  rt.textures[0].colorSpace = THREE.SRGBColorSpace; for (const t of rt.textures) t.anisotropy = 2; rt.textures[0].name = 'crowd-cards'; rt.textures[1].name = 'crowd-cards-cloth'; rt.textures[2].name = 'crowd-cards-worn'; rt.textures[1].userData.exact = rt.textures[2].userData.exact = true; // which cloth, which way it faces: compressed, every block of four points shows
  plainRow(kit.wardrobe, ROWS - 1); plainRow(kit.wardrobe, ROWS - 2); kit.wardrobe.data[((ROWS - 2) * 8 + 7) * 4 + 3] = ACC.scarf | ACC.backpack; kit.wardrobe.tex.needsUpdate = true;
  LAY.base = list.length * PER; const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), trash = []; let tris = 0; scene.matrixWorldAutoUpdate = false;
  list.forEach((A, b) => {
    const load = LOAD.indexOf(b), n = PER + (load < 0 ? 0 : LAY.carry), iA = new Float32Array(n * 4), iB = new Float32Array(n * 4), iLook = new Uint8Array(n * 4), iCell = new Float32Array(n * 4), clips = A.anim.clips, plain = ROWS - 1;
    let k = 0; const put = (pose, stride, l, d) => { const { C, frame } = cardPose(clips, pose, stride, l.half), i = k < PER ? b * PER + k : LAY.base + load * LAY.carry + k - PER, o = k++ * 4; iA.set([C.row, C.frames, 0, frame], o); iB.set([0, 0, 1, 1], o); iLook.set([plain & 255, plain >> 8, 0, 0], o); iCell.set([i % cols, Math.floor(i / cols), (d / l.az + (pose === 3 || pose === 6 || pose === 9 ? 20 : 0)) * 2 * Math.PI /* seated: whole turns more */, l === LAY.high ? HIGH : LOW], o); };
    for (const l of [LAY.low, LAY.high]) { for (let p = 0; p < l.half; p++) for (let d = 0; d < l.az; d++) put(WALK, (p + 0.5) / l.half / 2, l, d); STILL.forEach((_, p) => { for (let d = 0; d < l.turn; d++) put(p, 0, l, d); }); }
    if (load >= 0) for (let p = 0; p < LAY.low.half * 2; p++) for (let d = 0; d < LAY.low.az; d++) put(WALK + 1, (p + 0.5) / LAY.low.half / 2, LAY.low, d);
    const g = new THREE.InstancedBufferGeometry(); for (const k in A.attrs) g.setAttribute(k, A.attrs[k]); g.setIndex(new THREE.BufferAttribute(A.lods[cell > 40 ? 1 : 2], 1)); g.instanceCount = n; tris += n * g.index.count / 3;
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 4)); g.setAttribute('iLook', new THREE.InstancedBufferAttribute(iLook, 4)); g.setAttribute('iCell', new THREE.InstancedBufferAttribute(iCell, 4));
    for (const gear of [0, 1, 2]) { // 1: all of a hat, but not over the hair in red of C, which those without one need; 2: only the red of its normals
    let G = g; if (gear) { const K = A.attrs.aK.array, src = A.lods[1], ix = []; for (let i = 0; i < src.length; i += 3) { const y = K[src[i] * 4 + 1], x = K[src[i] * 4]; if (x > 2.5 && (y === 1 || y === 5 || y === 6)) ix.push(src[i], src[i + 1], src[i + 2]); } if (!ix.length) continue;
      G = g.clone(); for (const k in A.attrs) G.setAttribute(k, A.attrs[k]); G.setIndex(ix); const B = new Float32Array(iB), L = new Uint8Array(iLook); for (let i = 0; i < n; i++) { B[i * 4] = 1; L[i * 4] = (ROWS - 2) & 255; L[i * 4 + 1] = (ROWS - 2) >> 8; } G.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); G.setAttribute('iLook', new THREE.InstancedBufferAttribute(L, 4)); G.instanceCount = n; }
    const m = new THREE.ShaderMaterial({ ...(gear ? { defines: { GEAR: gear, CW_ROUND: 1 }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } : { defines: { CW_ROUND: 1 } }), glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...A.u, uSkinM: { value: skinOf(A) }, uHairM: { value: hairOf(A) }, uGrid: { value: new THREE.Vector4(cols, rows, cols * W / w, 1) } },
      vertexShader: VERT_HEAD + `
        in vec4 iCell; uniform vec4 uGrid; out vec3 vN; out vec2 vL, vCuv; flat out float vWhat; flat out float vAsh; flat out float vKind; out vec2 vArm; out float vRest; flat out float vBack;
        void main() { cwSkin(); vec3 p = cwPos(position), n = mat3(cwM) * cwNormal(normal); float a = iCell.z, e = iCell.w; vec3 d = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)), x = vec3(cos(a), 0.0, -sin(a)), y = cross(d, x);
          vec3 q = p - vec3(0.0, ${MID.toFixed(4)}, 0.0); vL = vec2(dot(q, x) / ${(SPAN / 4).toFixed(4)}, dot(q, y) / ${(SPAN / 2).toFixed(4)}); vN = vec3(dot(n, x), dot(n, y), dot(n, d)); vCuv = uv; vWhat = aK.x; vAsh = aK.z; vKind = aK.y; vArm = aG.yz; vRest = position.z; vBack = iCell.z > 60.0 || iCell.w > 0.37 ? -1.0 : cos(iCell.z) < 0.2 ? uFit.x : 0.0;
          vec2 c = (iCell.xy + vL * 0.5 + 0.5) / uGrid.xy; c.x *= uGrid.z; gl_Position = vec4(c * 2.0 - 1.0, -dot(q, d) * 0.2 - (aK.x > 2.5 && aK.y < 1.5 ? 0.007 : 0.0), 1.0); /* a hat lies over the hair, which is not pressed down here */ if (cwOff) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `precision highp float; layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB; layout(location = 2) out vec4 oC; in vec3 vN; in vec2 vArm; in float vRest; flat in float vBack; uniform vec3 uSkinM, uHairM; flat in float vKind; in vec2 vL, vCuv; flat in float vWhat; flat in float vAsh; uniform sampler2D tBody, tHead, tBodyN; uniform vec4 uGain; ${HAIRY}
        void main() { if (abs(vL.x) > 0.97 || abs(vL.y) > 0.985 ) discard; vec3 c; float hair = 0.0, t = 0.0, b = 0.0, L = 0.0, under = 0.0;
          #ifdef GEAR
            if (vKind > 5.5 && vBack <= 0.0) discard; if (vKind > 1.5 && vKind < 5.5 && vBack > 0.0 && vRest < 1.40 * vBack) discard; if (vKind > 5.5 && vRest > 1.40 * vBack) discard; // see masses.js: one channel for two things
            vec3 hn = normalize(vN); if (hn.z < 0.0) hn = -hn; bool peak = abs(vAsh - 1.0) < 0.5 || abs(vAsh - 6.0) < 0.5; oA = vec4(0.0); oB = vKind < 1.5 && !peak ? vec4(hn.xy * 0.5 + 0.5, 0.0, 1.0) : vec4(0.0); /* the crown of a hat brings its own normals; the 1 only makes it replace what is there, masses.js takes it out again ; the peak does not: it hangs before the eyes of those who wear none */ oC = vKind < 1.5 ? vec4(0.0, 0.0, peak ? 1.0 : 0.0, 1.0) : vec4(0.0, 0.0, 1.0, 0.0);
            #if GEAR == 2
              oC = vec4(0.0);
            #endif
            return;
          #endif
          if (vWhat > 2.5) discard;
          if (vWhat < 0.5) { c = texture(tBody, vCuv).rgb; float m = texture(tBodyN, vCuv).b; L = dot(c, vec3(0.2126, 0.7152, 0.0722)); t = smoothstep(0.62, 0.88, m); b = 1.0 - smoothstep(0.12, 0.38, m); if (vAsh < 60.0) { t = 0.0; b = 0.0; under = 1.0 - smoothstep(0.13, 0.17, vRest); } else if (t < 0.5 && vArm.x > 0.45 && vRest > 0.6) under = 1.0; }
          else { bool card = vWhat > 1.5; vec4 h = texture(tHead, vec2((clamp(vCuv.x, 0.003, 0.997) + (card ? 1.0 : 0.0)) * 0.5, vCuv.y)); if (card && h.a < 0.42) discard; c = h.rgb; hair = hairy(c, card); }
          vec3 n = normalize(vN); if (n.z < 0.0) n = -n;
          oA = vec4(c * (1.0 - t - b), 1.0); oB = vec4(n.xy * 0.5 + 0.5, t * min(L / uGain.y, 1.9) / 1.9, b * min(L / uGain.w, 1.9) / 1.9); oC = vec4(hair > 0.0 ? hair : t * smoothstep(0.42, 0.58, vArm.y), under, 0.0, 0.0); }` });
    const o = new THREE.Mesh(G, m); o.renderOrder = gear; if (gear) { const gl = renderer.getContext(); o.onBeforeRender = () => gl.colorMask(gear === 2, gear === 1, gear === 1, gear === 1); o.onAfterRender = () => gl.colorMask(true, true, true, true); } o.frustumCulled = false; scene.add(o); trash.push(G, m); }
  });
  const old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, log = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt.draw ? null : rt); renderer.setClearColor(0, 0); renderer.autoClear = true;
  if (rt.draw) rt.draw(renderer, scene, cam); else renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = log; for (const t of trash) t.dispose(); if (!rt.draw) settle(renderer, rt);
  const index = new Map(list.map((a, i) => [a, i])), same = (a) => { if (index.has(a)) return index.get(a); const l = list.map((q, i) => [q, i]).filter(([q]) => q.sex === a.sex && q.child === a.child), p = l.length ? l : list.map((q, i) => [q, i]); const y = (q) => { const v = faceOf(renderer, q, 1), k = 1 / Math.max(0.2, 1 - v[3] / HAIR); return Math.log((0.3 * v[0] + 0.6 * v[1] + 0.1 * v[2]) * k + 1e-3); }, near = p.map(([q, i]) => [Math.abs(y(q) - y(a)) + (bareLegs(q) > 0.5 === bareLegs(a) > 0.5 ? 0 : 2), i]).sort((u, v) => u[0] - v[0]), few = near.filter((u) => u[0] < near[0][0] + 0.12); let k = 0; for (const c of a.name) k = (k * 31 + c.charCodeAt(0)) >>> 0; return few[k % few.length][1]; /* closest complexion */ };
  return { load: LOAD, lay: LAY, a: rt.textures[0], b: rt.textures[1], c: rt.textures[2], rt, cols, rows, w, h, used: cols * W / w, cell: W, bodies: list, legs: Object.values(kit.avatars).map((a) => [a.name, +bareLegs(a).toFixed(2)]), bodyOf: new Map(Object.values(kit.avatars).map((a) => [a, same(a)])), bytes: Math.round(w * h * (rt.draw ? 9 : 12) * 4 / 3), tris };
}
// which cell: view direction d in world axes (towards the eye), heading, pose (0..7 still, 8 walking), stride 0..1 -> cell x, y, mirrored
export const CELL = (L) => { const lay = (l, base) => `{ k = mod(floor(a * ${(l.az / 2 / Math.PI).toFixed(6)} + 0.5), ${l.az}.0);
      if (pose > ${WALK - 1}.5) { float p = floor(fract(stride) * ${l.half * 2}.0); if (p > ${l.half - 1}.5) { p -= ${l.half}.0; k = mod(${l.az}.0 - k, ${l.az}.0); flip = 1.0; } i = p * ${l.az}.0 + k; }
      else { if (k > ${l.az / 2}.5) { k = ${l.az}.0 - k; flip = 1.0; } i = ${l.walk}.0 + pose * ${l.turn}.0 + k; } i += ${base}.0; }`; return `
  uniform vec4 uGrid;
  vec3 cwCell(vec3 d, float head, float body, float pose, float stride) {
    float s = sin(head), c = cos(head), a = atan(d.x * c - d.z * s, d.x * s + d.z * c), k, flip = 0.0, i;
    if (d.y < 0.37) ${lay(L.low, 0)} else ${lay(L.high, L.low.n)}
    i += body * ${L.per}.0; ${L.carry ? `if (pose > ${WALK}.5 && d.y < 0.37) { i = ${L.base}.0 + (pose - ${WALK + 1}.0) * ${L.carry}.0 + floor(fract(stride) * ${L.low.half * 2}.0) * ${L.low.az}.0 + mod(floor(a * ${(L.low.az / 2 / Math.PI).toFixed(6)} + 0.5), ${L.low.az}.0); flip = 0.0; }` : ''} float row = floor((i + 0.5) / uGrid.x); return vec3(i - row * uGrid.x, row, flip); }`; };

// ---- the shadows of the cards: outlines only, seen from where the sun stands, at its own height and in 48 directions: the
// four channels of a cell are four neighbouring ones. The poses are those of the cards, so a shadow always belongs to the picture that casts it. Coverage 1: body, hair and shoes, 0.5: only the hat
export const AZ = 48, TURN = AZ / 4; const SPX = 1.12; // the pictures of half a stride, 12 cells each, then 12 cells per pose: a full turn, for a mirrored cup would be in the wrong hand
// the clip and frame in a picture. Of a walk each picture shows the middle of its share of the stride; exact: the very moment instead
export function cardPose(clips, pose, stride, half = 4, exact = false) { const [name, at] = CLIP[pose > WALK ? 'carry' : pose === WALK ? 'walk' : STILL[pose]], C = clips[name] || clips[name.replace('_01', '_02')] || clips.idle_neutral_01, f = stride - Math.floor(stride), n = half * 2; return { C, frame: (pose >= WALK ? (exact ? f : (Math.floor(f * n) + 0.5) / n) : at) * C.frames }; }
// jobs: for one body, a list of [clip, frame, azimuth 0..47, cell], and what is in a hand (3 phone, 4 cup) or 0
export function bakeOutlines(renderer, list, sun, { H = 64, cells, jobs, name }) {
  const W = H / 2, cols = Math.floor(2048 / W), rows = Math.ceil(cells / cols), rt = new THREE.WebGLRenderTarget(2048, rows * H, { samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), el = Math.asin(sun.y), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), trash = []; rt.texture.name = name; rt.texture.userData.exact = true; scene.matrixWorldAutoUpdate = false; let tris = 0;
  list.forEach((A, b) => {
    const J = jobs(A, b), n = J.length, iA = new Float32Array(n * 4), iB = new Float32Array(n * 4), iLook = new Uint8Array(n * 4), iCell = new Float32Array(n * 4), row = ROWS - 1;
    J.forEach(([C, frame, az, i, hand = 0], k) => { const o = k * 4; iA.set([C.row, C.frames, 0, frame], o); iB.set([0, hand, 1, 1], o); iLook.set([row & 255, row >> 8, 0, 0], o); iCell.set([i % cols, Math.floor(i / cols), az * 2 * Math.PI / AZ, az & 3], o); });
    const K = A.attrs.aK.array, src = A.lods[2], held = J.some((j) => j[4]), part = (f) => { const o = []; for (let i = 0; i < src.length; i += 3) if (f(K[src[i] * 4], K[src[i] * 4 + 1])) o.push(src[i], src[i + 1], src[i + 2]); return o; };
    [[(x, y) => x < 2.5 || held && (y === 3 || y === 4), 0, 1], [(x, y) => x > 2.5 && y === 1, 1, 0.5]].forEach(([f, hat, cover]) => {
      const ix = part(f); if (!ix.length) return; const g = new THREE.InstancedBufferGeometry(), B = new Float32Array(iB); for (const n in A.attrs) g.setAttribute(n, A.attrs[n]); g.setIndex(ix); g.instanceCount = n; tris += n * ix.length / 3; if (hat) for (let i = 0; i < n; i++) B[i * 4] = 1;
      for (const [n, a] of [['iA', iA], ['iB', B], ['iLook', iLook], ['iCell', iCell]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, 4));
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...A.u, uGrid: { value: new THREE.Vector4(cols, rows, cols * W / 2048, 1) }, uWhat: { value: cover } },
        vertexShader: VERT_HEAD + `in vec4 iCell; uniform vec4 uGrid; out vec2 vL; flat out vec4 vTo; void main() { cwSkin(); vTo = vec4(equal(vec4(iCell.w), vec4(0.0, 1.0, 2.0, 3.0))); vec3 p = cwPos(position); float a = iCell.z; vec3 d = vec3(sin(a) * ${Math.cos(el).toFixed(5)}, ${Math.sin(el).toFixed(5)}, cos(a) * ${Math.cos(el).toFixed(5)}), x = vec3(cos(a), 0.0, -sin(a)), y = cross(d, x), q = p - vec3(0.0, ${MID.toFixed(4)}, 0.0);
          vL = vec2(dot(q, x) / ${(SPX / 2).toFixed(4)}, dot(q, y) / ${(SPAN / 2).toFixed(4)}); vec2 c = (iCell.xy + vL * 0.5 + 0.5) / uGrid.xy; c.x *= uGrid.z; gl_Position = cwOff ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(c * 2.0 - 1.0, 0.0, 1.0); }`,
        fragmentShader: 'precision highp float; in vec2 vL; flat in vec4 vTo; uniform float uWhat; out vec4 o; void main() { if (abs(vL.x) > 0.96 || abs(vL.y) > 0.98) discard; o = vTo * uWhat; }' }), o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); trash.push(g, m); });
  });
  const old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, log = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.autoClear = true;
  renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = log; for (const t of trash) t.dispose(); settle(renderer, rt);
  return { tex: rt.texture, grid: new THREE.Vector4(cols, rows, cols * W / 2048, 1), bytes: 2048 * rows * H * 4, tris };
}
export function bakeShade(renderer, kit, list, sun, H = 64, half = 4, load = []) {
  const SPER = (half + STILL.length) * TURN, LOAD = half * 2 * TURN;
  return bakeOutlines(renderer, list, sun, { H, name: 'crowd-shade', cells: list.length * SPER + load.length * LOAD, jobs: (A, b) => {
    const l = load.indexOf(b), out = [], put = (pose, stride, az) => { const { C, frame } = cardPose(A.anim.clips, pose, stride, half), c = out.length >> 2; out.push([C, frame, az, c < SPER ? b * SPER + c : list.length * SPER + l * LOAD + c - SPER]); };
    for (let p = 0; p < half; p++) for (let d = 0; d < AZ; d++) put(WALK, (p + 0.5) / half / 2, d); for (let p = 0; p < STILL.length; p++) for (let d = 0; d < AZ; d++) put(p, 0, d); if (l >= 0) for (let p = 0; p < half * 2; p++) for (let d = 0; d < AZ; d++) put(WALK + 1, (p + 0.5) / half / 2, d); return out; } });
}
// which outline: the sun seen from this heading; pose and stride as in cwCell -> cell x, y, mirrored, channel
export const SHADE = (half, bodies = 0) => `
  uniform vec4 uShade;
  vec4 cwOutline(vec3 d, float head, float body, float pose, float stride) {
    float s = sin(head), c = cos(head), k = mod(floor(atan(d.x * c - d.z * s, d.x * s + d.z * c) * ${(AZ / 2 / Math.PI).toFixed(6)} + 0.5), ${AZ}.0), flip = 0.0, i;
    if (pose > ${WALK}.5) i = ${bodies * (half + STILL.length) * TURN}.0 - body * ${(half + STILL.length) * TURN}.0 + (pose - ${WALK + 1}.0) * ${half * 2 * TURN}.0 + floor(fract(stride) * ${half * 2}.0) * ${TURN}.0;
    else if (pose > ${WALK - 1}.5) { float p = floor(fract(stride) * ${half * 2}.0); if (p > ${half - 1}.5) { p -= ${half}.0; k = mod(${AZ}.0 - k, ${AZ}.0); flip = 1.0; } i = p * ${TURN}.0; }
    else i = ${half * TURN}.0 + pose * ${TURN}.0;
    i += floor(k / 4.0 + 0.01) + body * ${(half + STILL.length) * TURN}.0; float row = floor((i + 0.5) / uShade.x); return vec4(i - row * uShade.x, row, flip, mod(k, 4.0)); }`;
