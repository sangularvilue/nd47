// Cards for the stands: people of the campus cast, photographed at load in the poses of a game, on the graphics card and from their own meshes, so nothing is downloaded.
// Layout as src/crowd/sheet.js (premultiplied by coverage, so every mip is exact):
//   A  skin, shoes, phone and cup | coverage      B  normal x, y | light and shade of the top | of the trousers
//   C  sleeve, or on the head how light the hair is | long sleeve worn under a short one, or a shoe | peak of a cap | hat (drawn over the body; only counts for people who wear one)
// Cells: five directions (mirrored: eight), or all eight where bodies change into cards near the eye (a body cannot be mirrored) x poses x three heights: from below as from the field, level, and from above as across the bowl.
import * as THREE from 'three';
import { VERT_HEAD } from '../../avatars.js';
import { ROWS, plainRow } from '../clothing/outfits.js';
import { SPAN, MID, AZ, TURN, bakeOutlines, strips, HAIRY, skinOf, hairOf } from '../../crowd/sheet.js';
import { settle } from '../../baked.js';

export { SPAN, MID };
export const RISE = [-0.32, 0.14, 0.75];
// what the pictures show; the bodies take turns with the clips. hand: 3 phone, 4 cup
export const POSES = [
  { clips: ['sit_chair_idle_neutral_01', 'sit_chair_idle_relaxed_01', 'sit_chair_idle_neutral_02', 'sit_chair_idle_look_around', 'sit_chair_idle_waiting_01'] }, { clips: ['sit_lean', 'sit_talk', 'sit_lean'] }, { clips: ['sit_text'], hand: 3 }, { clips: ['sit_drink', 'sit_lean_drink'], hand: 4 }, { clips: ['sit_clap'] },
  { clips: ['stand_pockets', 'stand_fold', 'stand_hip', 'idle_waiting_02', 'listen_fold', 'stand_pockets2'] }, { clips: ['claphands_01', 'claphands_02'] }, { clips: ['cheer_01', 'cheer_03', 'cheer_02', 'cheer_05', 'cheer_04'] }];
export const clipOf = (A, pose, u) => { const C = A.anim.clips, l = POSES[pose].clips.filter((n) => C[n]); return C[l[Math.min(l.length - 1, (u * l.length) | 0)]] || C[pose < 5 ? 'sit_chair_idle_neutral_01' : 'idle_neutral_01'] || Object.values(C)[0]; };
// the clip and the moment a card shows for body b; bodies about to become a card go to it
export const stillOf = (A, b, pose) => { const C = clipOf(A, pose, (b * 0.37 + 0.1) % 1); return [C, (pose === 7 ? 0.45 : pose === 3 ? 0.35 : pose === 4 || pose === 6 ? 0.5 : 0.2) * C.frames]; };
const N = POSES.length;

// Computers hold the cards in full only near the stadium, elsewhere at half the size (a quarter of the memory): see fanSheet below. Phones draw them once.
export function bakeFans(renderer, list, W, { cell = 48, dirs = 5, small = false, soft = null } = {}) {
  if (!small && !soft) return fanSheet(renderer, list, W, { cell, dirs });
  const DIRS = dirs, EL = N * DIRS, PER = EL * RISE.length;
  const w = 2048, cols = Math.floor(w / cell), rows = Math.ceil(list.length * PER / cols), h = rows * cell * 2, plain = plainRow(W, ROWS - 1); W.tex.needsUpdate = true;
  const rt = strips(w, h, small ? cell * 4 : cell * 2 * Math.ceil(h / cell / 8), soft || [0, 1, 1]);
  rt.textures[0].colorSpace = THREE.SRGBColorSpace; rt.textures.forEach((t, i) => { t.anisotropy = 2; t.name = 'fan-cards-' + i; if (i) t.userData.exact = true; });
  const scene = new THREE.Scene(), trash = [], grid = new THREE.Vector4(cols, rows, cols * cell / w, 1); scene.matrixWorldAutoUpdate = false;
  list.forEach((A, b) => {
    for (const { g, m, gear } of figures(A, b, list, W, { cell, dirs, plain, grid }, 0, PER)) { const o = new THREE.Mesh(g, m); o.renderOrder = gear ? 1 : 0; o.frustumCulled = false; scene.add(o); trash.push(g, m); }
  });
  const old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.autoClear = true;
  rt.draw(renderer, scene, new THREE.OrthographicCamera()); renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = clear; for (const t of trash) t.dispose();
  return { a: rt.textures[0], b: rt.textures[1], c: rt.textures[2], rt, grid, w, h, bytes: Math.round(w * h * 6 * 4 / 3) };
}
// one body in the poses of its cells from..to, bare and once more for what is worn: [{ g, m, gear }]. mats: the two materials, if they are to be used again
function figures(A, b, list, W, { cell, dirs, plain, grid }, from, to, mats = []) {
  const EL = N * dirs, PER = EL * RISE.length, cols = grid.x, n = to - from, out = [], iA = new Float32Array(n * 4), iB = new Float32Array(n * 4), iLook = new Uint8Array(n * 4), iCell = new Float32Array(n * 4), iC = new Float32Array(n * 4);
    for (let e = 0; e < RISE.length; e++) for (let p = 0; p < N; p++) for (let d = 0; d < dirs; d++) {
      const k = e * EL + p * dirs + d, i = b * PER + k, o = (k - from) * 4; if (k < from || k >= to) continue; const [C, at] = stillOf(A, b, p);
      iA.set([C.row, C.frames, 0, at], o); iB.set([0, POSES[p].hand || 0, 1, 1], o); iLook.set([plain & 255, plain >> 8, 0, 0], o); iCell.set([i % cols, Math.floor(i / cols), d * Math.PI / 4, RISE[e]], o); }
    for (const gear of [false, true]) {
      let ix = A.lods[cell > 40 ? 1 : 2]; if (gear && mats.worn) ix = mats.worn; else if (gear) { const K = A.attrs.aK.array, src = A.lods[1]; ix = []; for (let i = 0; i < src.length; i += 3) if (K[src[i] * 4] > 2.5 && K[src[i] * 4 + 1] === 1) ix.push(src[i], src[i + 1], src[i + 2]); mats.worn = ix; } if (!ix.length) continue;
      const g = new THREE.InstancedBufferGeometry(), B = new Float32Array(iB); if (gear) for (let i = 0; i < n; i++) B[i * 4] = 1; for (const k in A.attrs) g.setAttribute(k, A.attrs[k]); if (gear) g.setIndex(ix); else g.setIndex(new THREE.BufferAttribute(ix, 1)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(); /* never asked for: the corners may be gone from main memory by now */
      for (const [k, a] of [['iA', iA], ['iB', B], ['iC', iC], ['iLook', iLook], ['iCell', iCell]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4));
      const m = mats[gear ? 1 : 0] ||= new THREE.ShaderMaterial({ ...(gear ? { defines: { GEAR: 1 }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } : {}), glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...A.u, tLook: { value: W.tex }, uGrid: { value: grid }, uSkinM: { value: skinOf(A) }, uHairM: { value: hairOf(A) } },
        vertexShader: VERT_HEAD + `
          in vec4 iCell; uniform vec4 uGrid; out vec3 vN; out vec2 vL, vCuv; flat out vec3 vWhat; out vec2 vArm; out float vRest;
          void main() { cwSkin(); vec3 p = cwPos(position), n = mat3(cwM) * normal; float a = iCell.z, e = iCell.w; vec3 d = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)), x = vec3(cos(a), 0.0, -sin(a)), y = cross(d, x);
            vec3 q = p - vec3(0.0, ${MID.toFixed(4)}, 0.0); vL = vec2(dot(q, x) / ${(SPAN / 4).toFixed(4)}, dot(q, y) / ${(SPAN / 2).toFixed(4)}); vN = vec3(dot(n, x), dot(n, y), dot(n, d)); vCuv = uv; vWhat = aK.xyz; vArm = aG.yz; vRest = position.z;
            vec2 c = (iCell.xy + vL * 0.5 + 0.5) / uGrid.xy; c.x *= uGrid.z; gl_Position = vec4(c * 2.0 - 1.0, -dot(q, d) * 0.2 - (aK.x > 2.5 && aK.y < 1.5 ? 0.007 : 0.0), 1.0); if (cwOff) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
        fragmentShader: `precision highp float; layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB; layout(location = 2) out vec4 oC; in vec3 vN; in vec2 vArm; in float vRest; in vec2 vL, vCuv; flat in vec3 vWhat; uniform sampler2D tBody, tHead, tBodyN; uniform vec4 uGain; uniform vec3 uSkinM, uHairM; ${HAIRY}
          void main() { if (abs(vL.x) > 0.97 || abs(vL.y) > 0.985) discard; vec3 c, n = normalize(vN); if (n.z < 0.0) n = -n; float hair = 0.0, t = 0.0, b = 0.0, L = 0.0, under = 0.0;
            #ifdef GEAR
              oA = vec4(0.0); oB = vec4(n.xy * 0.5 + 0.5, 0.0, 1.0); oC = vec4(0.0, 0.0, abs(vWhat.z - 1.0) < 0.5 || abs(vWhat.z - 6.0) < 0.5 ? 1.0 : 0.0, 1.0); return; /* the 1 replaces what is there; crowd.js takes it out again */
            #endif
            if (vWhat.x > 2.5) { if (vWhat.y < 2.5 || vWhat.y > 4.5) discard; oA = vec4(vWhat.y < 3.5 ? vec3(0.012) : vec3(0.62), 1.0); oB = vec4(n.xy * 0.5 + 0.5, 0.0, 0.0); oC = vec4(0.0); return; }
            if (vWhat.x < 0.5) { c = texture(tBody, vCuv).rgb; float m = texture(tBodyN, vCuv).b; L = dot(c, vec3(0.2126, 0.7152, 0.0722)); t = smoothstep(0.62, 0.88, m); b = 1.0 - smoothstep(0.12, 0.38, m); if (vWhat.z < 60.0) { t = 0.0; b = 0.0; under = 1.0 - smoothstep(0.13, 0.17, vRest); } else if (t < 0.5 && vArm.x > 0.45 && vRest > 0.6) under = 1.0; }
            else { bool card = vWhat.x > 1.5; vec4 h = texture(tHead, vec2((clamp(vCuv.x, 0.003, 0.997) + (card ? 1.0 : 0.0)) * 0.5, vCuv.y)); if (card && h.a < 0.42) discard; c = h.rgb; hair = hairy(c, card); }
            oA = vec4(c * (1.0 - t - b), 1.0); oB = vec4(n.xy * 0.5 + 0.5, t * min(L / uGain.y, 1.9) / 1.9, b * min(L / uGain.w, 1.9) / 1.9); oC = vec4(hair > 0.0 ? hair : t * smoothstep(0.42, 0.58, vArm.y), under, 0.0, 0.0); }` });
      out.push({ g, m, gear }); }
  return out;
}

// The same cards for a computer. Seen from the God Quad a person in the stands is a few points high, and a hundred metres off the finest level of these pictures is not looked at yet:
// there the cards exist at half the size. want(true) draws them in full, one row of cells in a frame, and takes them when all are done; want(false) makes the half again and lets
// the full ones go. Nothing is downloaded or read back, and the large multisampled picture is never needed.
export function fanSheet(renderer, list, W, { cell = 48, dirs = 5 } = {}) {
  const PER = N * dirs * RISE.length, w = 2048, cols = Math.floor(w / cell), rows = Math.ceil(list.length * PER / cols), h = rows * cell * 2, plain = plainRow(W, ROWS - 1), grid = new THREE.Vector4(cols, rows, cols * cell / w, 1), ROW = 1, high = cell * 2 * ROW, parts = Math.ceil(rows / ROW); W.tex.needsUpdate = true;
  const mats = list.map(() => []), cam = new THREE.OrthographicCamera(), scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false;
  const at = { value: null }, copy = new THREE.ShaderMaterial({ uniforms: { t: at }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main() { gl_FragColor = textureLod(t, v, 0.0); }' }), quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), copy), one = new THREE.Scene(); quad.frustumCulled = false; one.add(quad);
  const make = (k) => [0, 1, 2].map((i) => { const t = new THREE.WebGLRenderTarget(w / k, h / k, { generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), x = t.texture; if (!i) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 2; x.name = 'fan-cards-' + i + (k > 1 ? ' half' : ''); x.userData.whole = true; t.scissorTest = true; return t; });
  const strip = () => { const t = new THREE.WebGLRenderTarget(w, high, { count: 3, samples: 4, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); t.textures[0].colorSpace = THREE.SRGBColorSpace; return t; };
  const out = { a: null, b: null, c: null, grid, w, h, bytes: 0, size: { value: 1 }, full: false, onchange: null };
  const quiet = (f) => { const old = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0); try { f(); } finally { renderer.setRenderTarget(old, face, mip); renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = clear; } };
  // rows of cells s * ROW and on, photographed into `part`, then laid into the three pictures `to`, which are k times smaller
  const shoot = (s, part, to, k) => {
    const c0 = s * ROW * cols, c1 = c0 + ROW * cols, used = []; for (let b = Math.floor(c0 / PER); b < list.length && b * PER < c1; b++) for (const { g, m, gear } of figures(list[b], b, list, W, { cell, dirs, plain, grid }, Math.max(0, c0 - b * PER), Math.min(PER, c1 - b * PER), mats[b])) { const o = new THREE.Mesh(g, m); o.renderOrder = gear ? 1 : 0; o.frustumCulled = false; scene.add(o); used.push([g, list[b]]); }
    part.viewport.set(0, -s * high, w, h); renderer.setRenderTarget(part); renderer.autoClear = true; renderer.render(scene, cam); scene.clear();
    for (const [g, A] of used) { for (const n in A.attrs) g.deleteAttribute(n); g.dispose(); } // without the corners of the body, or everybody else would lose them
    renderer.autoClear = false; to.forEach((t, i) => { t.viewport.set(0, s * high / k, w / k, high / k); t.scissor.copy(t.viewport); at.value = part.textures[i]; renderer.setRenderTarget(t); renderer.render(one, cam); });
  };
  const mips = (t) => { const gl = renderer.getContext(); renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(t.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D); renderer.state.unbindTexture(); };
  const take = (to, k) => { settle(renderer, ...to); const was = out.rt; [out.a, out.b, out.c] = to.map((t) => t.texture); out.rt = to; out.size.value = k; out.full = k === 1; out.bytes = Math.round(w * h / k / k * 12 * 4 / 3); out.onchange?.(); if (was) for (const t of was) t.dispose(); };
  let job = null; const drop = () => { if (!job) return; job.part.dispose(); for (const t of job.to) t.dispose(); job = null; };
  out.want = (yes) => { if (yes === out.full) { drop(); return; } if (yes) { job ||= { s: 0, part: strip(), to: make(1) }; return; }
    const to = make(2); quiet(() => { renderer.autoClear = false; to.forEach((t, i) => { t.viewport.set(0, 0, w / 2, h / 2); t.scissor.copy(t.viewport); at.value = out.rt[i].texture; renderer.setRenderTarget(t); renderer.render(one, cam); }); }); to.forEach(mips); take(to, 2); };
  // one piece of the work, once a frame
  out.step = () => { if (!job) return; const { to, part, s } = job; job.s++; if (s < parts) quiet(() => shoot(s, part, to, 1)); else if (s < parts + 3) mips(to[s - parts]); else { part.dispose(); job = null; take(to, 1); } };
  out.busy = () => !!job; out.finish = () => { while (job) out.step(); }; // for pictures taken by a tool
  { const to = make(2), part = strip(); quiet(() => { for (let s = 0; s < parts; s++) shoot(s, part, to, 2); }); part.dispose(); to.forEach(mips); take(to, 2); }
  return out;
}
// which cell: view direction d (towards the eye), heading, body, pose -> cell x, y, mirrored, height
export const fanCells = (dirs) => `
  uniform vec4 uGrid;
  vec4 fanCell(vec3 d, float head, float body, float pose) {
    float s = sin(head), c = cos(head), k = mod(floor(atan(d.x * c - d.z * s, d.x * s + d.z * c) / 0.7853982 + 0.5), 8.0), e = d.y < -0.09 ? 0.0 : d.y < 0.43 ? 1.0 : 2.0, flip = 0.0; if (k > ${dirs}.0 - 0.5) { k = 8.0 - k; flip = 1.0; }
    float i = body * ${N * dirs * RISE.length}.0 + e * ${N * dirs}.0 + pose * ${dirs}.0 + k, row = floor((i + 0.5) / uGrid.x); return vec4(i - row * uGrid.x, row, flip, e < 0.5 ? ${RISE[0].toFixed(3)} : e < 1.5 ? ${RISE[1].toFixed(3)} : ${RISE[2].toFixed(3)}); }`;

// ---- their shadows: the outline of every picture as the sun sees it, in 48 directions, four to a texel (bakeOutlines in src/crowd/sheet.js)
export const bakeFanShade = (renderer, list, sun, H = 64) => bakeOutlines(renderer, list, sun, { H, name: 'fan-shade', cells: list.length * N * TURN, jobs: (A, b) => POSES.flatMap((q, p) => { const [C, at] = stillOf(A, b, p); return Array.from({ length: AZ }, (_, d) => [C, at, d, (b * N + p) * TURN + (d >> 2), q.hand || 0]); }) });
// which outline -> cell x, y, channel
export const FAN_SHADE = `
  uniform vec4 uShade;
  vec3 fanOutline(vec3 sun, float head, float body, float pose) { float s = sin(head), c = cos(head), k = mod(floor(atan(sun.x * c - sun.z * s, sun.x * s + sun.z * c) * ${(AZ / 2 / Math.PI).toFixed(6)} + .5), ${AZ}.), i = (body * ${N}. + pose) * ${TURN}. + floor(k / 4. + .01), row = floor((i + .5) / uShade.x); return vec3(i - row * uShade.x, row, mod(k, 4.)); }`;
