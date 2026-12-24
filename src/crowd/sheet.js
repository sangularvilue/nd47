// The card sheet: our own people, photographed on the graphics card at load from the same meshes, textures and clips as the near ones, so
// nothing is downloaded and a new avatar gets its cards by itself. Two textures, both premultiplied by coverage so that every mip is exact:
//   A  skin, hair and shoes in rgb (linear light, stored as sRGB), coverage in alpha
//   B  normal x, y | light and shade of the top | of the trousers: the outfit colour is multiplied in per person
// Cells: directions seen x poses x two heights. A walk is symmetric, so four pictures of half a stride, mirrored, make eight;
// someone standing is mirrored for the directions 5 to 7.
import * as THREE from 'three';
import { VERT_HEAD } from '../avatars.js';
import { ROWS } from '../extras/clothing/outfits.js';

export const STILL = ['idle', 'talk', 'drink', 'sit', 'cheer', 'clap'], SPAN = 2.24, MID = SPAN / 2 - 0.05, HIGH = 0.7, LOW = 0.06;
const CLIP = { walk: ['walk_neutral_02', 0], idle: ['idle_neutral_01', 0.3], talk: ['gestic_talk_relaxed_01', 0.4], drink: ['drink_drinking', 0.35], sit: ['sit_chair_idle_neutral_01', 0.2], cheer: ['cheer_01', 0.45], clap: ['claphands_01', 0.5] };
const WALK = 4 * 8, EL = WALK + STILL.length * 5, PER = EL * 2; // cells per height, per body

export function pickBodies(kit, n) { // a mix of both sexes, every child and guard, plain looks first
  const all = Object.values(kit.avatars).sort((a, b) => (a.name < b.name ? -1 : 1)), kids = all.filter((a) => a.child), rest = all.filter((a) => !a.child && !/Security/.test(a.name)), f = rest.filter((a) => a.sex === 'f'), m = rest.filter((a) => a.sex !== 'f'), out = kids.slice(0, n > 8 ? 2 : 1);
  for (let i = 0; out.length < n && i < all.length; i++) { if (f[i]) out.push(f[i]); if (m[i] && out.length < n) out.push(m[i]); } return out;
}
export function bakeSheet(renderer, kit, { bodies = 12, cell = 48 } = {}) {
  const list = pickBodies(kit, bodies), W = cell, H = cell * 2, cols = Math.floor(2048 / W), rows = Math.ceil(list.length * PER / cols), w = 2048, h = rows * H;
  const rt = new THREE.WebGLRenderTarget(w, h, { count: 2, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  rt.textures[0].colorSpace = THREE.SRGBColorSpace; for (const t of rt.textures) t.anisotropy = 2; rt.textures[0].name = 'crowd-cards'; rt.textures[1].name = 'crowd-cards-cloth';
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), trash = []; let tris = 0; scene.matrixWorldAutoUpdate = false;
  list.forEach((A, b) => {
    const n = PER, iA = new Float32Array(n * 4), iB = new Float32Array(n * 4), iLook = new Uint8Array(n * 4), iCell = new Float32Array(n * 4), clips = A.anim.clips, plain = ROWS - 1;
    const pose = (k, c, el, az, name, t) => { let C = clips[CLIP[name][0]] || clips[CLIP[name][0].replace('_01', '_02')]; if (!C) C = clips.idle_neutral_01; const i = b * PER + el * EL + k; const o = (el * EL + k) * 4; iA.set([C.row, C.frames, 0, (t ?? CLIP[name][1]) * C.frames], o); iB.set([0, 0, 1, 1], o); iLook.set([plain & 255, plain >> 8, 0, 0], o); iCell.set([i % cols, Math.floor(i / cols), az * Math.PI / 4, el ? HIGH : LOW], o); };
    for (let el = 0; el < 2; el++) { for (let p = 0; p < 4; p++) for (let d = 0; d < 8; d++) pose(p * 8 + d, 0, el, d, 'walk', p / 8); STILL.forEach((name, p) => { for (let d = 0; d < 5; d++) pose(WALK + p * 5 + d, 0, el, d, name); }); }
    const g = new THREE.InstancedBufferGeometry(); for (const k in A.attrs) g.setAttribute(k, A.attrs[k]); g.setIndex(new THREE.BufferAttribute(A.lods[cell > 40 ? 1 : 2], 1)); g.instanceCount = n; tris += n * g.index.count / 3;
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 4)); g.setAttribute('iLook', new THREE.InstancedBufferAttribute(iLook, 4)); g.setAttribute('iCell', new THREE.InstancedBufferAttribute(iCell, 4));
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...A.u, uGrid: { value: new THREE.Vector4(cols, rows, cols * W / w, 1) } },
      vertexShader: VERT_HEAD + `
        in vec4 iCell; uniform vec4 uGrid; out vec3 vN; out vec2 vL, vCuv; flat out float vWhat; flat out float vAsh;
        void main() { cwSkin(); vec3 p = cwPos(position), n = mat3(cwM) * normal; float a = iCell.z, e = iCell.w; vec3 d = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)), x = vec3(cos(a), 0.0, -sin(a)), y = cross(d, x);
          vec3 q = p - vec3(0.0, ${MID.toFixed(4)}, 0.0); vL = vec2(dot(q, x) / ${(SPAN / 4).toFixed(4)}, dot(q, y) / ${(SPAN / 2).toFixed(4)}); vN = vec3(dot(n, x), dot(n, y), dot(n, d)); vCuv = uv; vWhat = aK.x; vAsh = aK.z;
          vec2 c = (iCell.xy + vL * 0.5 + 0.5) / uGrid.xy; c.x *= uGrid.z; gl_Position = vec4(c * 2.0 - 1.0, -dot(q, d) * 0.2, 1.0); if (cwOff) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `precision highp float; layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB; in vec3 vN; in vec2 vL, vCuv; flat in float vWhat; flat in float vAsh; uniform sampler2D tBody, tHead, tBodyN; uniform vec4 uGain;
        void main() { if (abs(vL.x) > 0.97 || abs(vL.y) > 0.985 || vWhat > 2.5) discard; vec3 c; float t = 0.0, b = 0.0, L = 0.0;
          if (vWhat < 0.5) { c = texture(tBody, vCuv).rgb; float m = texture(tBodyN, vCuv).b; L = dot(c, vec3(0.2126, 0.7152, 0.0722)); t = smoothstep(0.62, 0.88, m); b = 1.0 - smoothstep(0.12, 0.38, m); if (vAsh < 60.0) { t = 0.0; b = 0.0; } }
          else { bool card = vWhat > 1.5; vec4 h = texture(tHead, vec2((clamp(vCuv.x, 0.003, 0.997) + (card ? 1.0 : 0.0)) * 0.5, vCuv.y)); if (card && h.a < 0.42) discard; c = h.rgb; }
          vec3 n = normalize(vN); if (n.z < 0.0) n = -n;
          oA = vec4(c * (1.0 - t - b), 1.0); oB = vec4(n.xy * 0.5 + 0.5, t * min(L / uGain.y, 1.9) / 1.9, b * min(L / uGain.w, 1.9) / 1.9); }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); trash.push(g, m);
  });
  const old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, log = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.autoClear = true;
  renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = log; for (const t of trash) t.dispose();
  const index = new Map(list.map((a, i) => [a, i])), same = (a) => { if (index.has(a)) return index.get(a); const l = list.map((q, i) => [q, i]).filter(([q]) => q.sex === a.sex && q.child === a.child), p = l.length ? l : list.map((q, i) => [q, i]); let k = 0; for (const c of a.name) k = (k * 31 + c.charCodeAt(0)) >>> 0; return p[k % p.length][1]; };
  return { a: rt.textures[0], b: rt.textures[1], rt, cols, rows, w, h, used: cols * W / w, cell: W, bodies: list, bodyOf: new Map(Object.values(kit.avatars).map((a) => [a, same(a)])), bytes: Math.round(w * h * 8 * 4 / 3), tris };
}
// which cell: view direction d in world axes (towards the eye), heading, pose (0..5 still, 8 walking), stride 0..1 -> cell x, y, mirrored
export const CELL = `
  uniform vec4 uGrid;
  vec3 cwCell(vec3 d, float head, float body, float pose, float stride) {
    float s = sin(head), c = cos(head), k = mod(floor(atan(d.x * c - d.z * s, d.x * s + d.z * c) / 0.7853982 + 0.5), 8.0), el = step(0.37, d.y), flip = 0.0, i;
    if (pose > 7.5) { float p = floor(mod(stride, 1.0) * 8.0); if (p > 3.5) { p -= 4.0; k = mod(8.0 - k, 8.0); flip = 1.0; } i = p * 8.0 + k; }
    else { if (k > 4.5) { k = 8.0 - k; flip = 1.0; } i = ${WALK}.0 + pose * 5.0 + k; }
    i += body * ${PER}.0 + el * ${EL}.0; float row = floor((i + 0.5) / uGrid.x); return vec3(i - row * uGrid.x, row, flip); }`;
