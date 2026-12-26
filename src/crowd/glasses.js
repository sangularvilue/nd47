// Glasses for the crowd: sunglasses and plain ones, laid on every figure's own head and drawn in the one draw of that figure (src/avatars.js). Two bits of iLook.w say
// who wears which: 0 none, 1 sunglasses, 2 plain. Who does follows from the outfit row and the skin tone, so the cards know it without being told.
import * as THREE from 'three';
import { patch } from '../materials.js';

const KIND = 30, SUN = 26, PLAIN = 38; // of 101 adults on a sunny Saturday: a guess
export const specsOf = (A, look, tone) => { if (A.child) return 0; const h = (look * 37 + tone * 11) % 101; return h < SUN ? 1 : h < PLAIN ? 2 : 0; };
// the same on a card, for its row and tone
export const SPECS = (row, tone) => `(mod(${row} * 37.0 + ${tone} * 11.0, 101.0) < ${SUN}.0 ? 1.0 : 0.0)`;

// metres from the point between the eyes: right, up, forward
function build(H, level) {
  const p = [], n = [], part = [], ix = [], put = (x, y, z, a, b, c, w) => { const l = Math.hypot(a, b, c) || 1; p.push(x, y, z); n.push(a / l, b / l, c / l); part.push(w); return p.length / 3 - 1; }, quad = (a, b, c, d) => ix.push(a, b, c, a, c, d);
  const N = [22, 14, 8, 6][level], W = 0.0248, T = 0.0205, tilt = 0.12, at = (s, x, y) => { const X = s * (0.0325 * H.k) + x, d = H.front - X * X / 0.19 - tilt * y; return [X, y - 0.003, d]; };
  const rim = (t, grow) => { const c = Math.cos(t), s = Math.sin(t), e = (v, k) => Math.sign(v) * Math.abs(v) ** k; return [e(c, 0.72) * (W + grow) * (1 + 0.07 * s), e(s, 0.78) * (T + grow) * (s < 0 ? 1 : 0.92)]; };
  for (const s of [-1, 1]) {
    const loop = (grow, dz, no, w) => Array.from({ length: N }, (_, i) => { const t = (i + 0.5) / N * 2 * Math.PI, [x, y] = rim(t, grow), [X, Y, Z] = at(s, x, y), v = no(t, X); return put(X, Y, Z + dz, v[0], v[1], v[2], w); }), join = (a, b) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; quad(a[i], a[j], b[j], b[i]); } };
    const front = (t, X) => [X * 6, tilt, 1], out = (t) => [Math.cos(t), Math.sin(t), 0], inn = (t) => [-Math.cos(t), -Math.sin(t), 0], lens = loop(level > 1 ? 0 : 0.0004, -0.0006, front, 255), [X, Y, Z] = at(s, 0, 0), mid = put(X, Y, Z - 0.0002, X * 6, tilt, 1, 255);
    for (let i = 0; i < N; i++) ix.push(mid, lens[i], lens[(i + 1) % N]); if (level === 3) continue;
    const g = 0.0031; join(loop(0, 0.0013, front, 0), loop(g, 0.0009, front, 0)); if (level > 1) continue; // the front of the frame, then its edges
    join(loop(g, 0.0009, out, 0), loop(g, -0.0024, out, 0)); join(loop(0, -0.0024, inn, 0), loop(0, 0.0013, inn, 0)); join(loop(g, -0.0024, () => [0, 0, -1], 0), loop(0, -0.0024, () => [0, 0, -1], 0));
  }
  // a bar through these places: height and depth of its section
  const bar = (l, hy, hx, flat) => { let was = null; for (let i = 0; i < l.length; i++) { const [x, y, z] = l[i], a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = Math.hypot(...d), side = flat ? [0, 0, 1] : [Math.sign(x), 0, 0], u = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]].map((v) => v / m), q = [];
    for (const [e, f] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) q.push(put(x + side[0] * hx * e + u[0] * hy * f, y + side[1] * hx * e + u[1] * hy * f, z + side[2] * hx * e + u[2] * hy * f, side[0] * e + u[0] * f, side[1] * e + u[1] * f, side[2] * e + u[2] * f, 0)); if (was) for (let k = 0; k < 4; k++) quad(was[k], was[(k + 1) % 4], q[(k + 1) % 4], q[k]); was = q; } };
  if (level < 3) { const [bx, , bz] = at(-1, W, 0); bar(level > 1 ? [[bx, 0.004, bz], [-bx, 0.004, bz]] : [[bx - 0.001, 0.003, bz], [bx * 0.5, 0.0062, bz + 0.0022], [-bx * 0.5, 0.0062, bz + 0.0022], [-bx + 0.001, 0.003, bz]], 0.0018, 0.0014, true); }
  if (level < 3) for (const s of [-1, 1]) { const [hx, , hz] = at(s, s * (W + 0.0028), 0), side = s * H.side, e = H.ear; bar(level > 1 ? [[hx, 0.009, hz], [side, 0.007, e]] : [[hx, 0.0095, hz], [hx + (side - hx) * 0.55, 0.0095, hz - 0.007], [side, 0.0085, hz - 0.03], [side, 0.0065, e], [side * 0.985, -0.006, e - 0.016], [side * 0.965, -0.024, e - 0.026]], 0.0021, 0.0011, false); }
  return { p, n, part, ix };
}

// after the head has its final shape and its hats (extras/faces.js)
export function fitGlasses(A, eye, { light = false } = {}) {
  const at = A.attrs, P = at.position.array, K = at.aK.array, n0 = at.position.count, k = A.child ? 0.86 : A.sex === 'f' ? 0.96 : 1, H = { k, front: -9, side: 0, ear: -0.082 * k }; let nose = -9;
  for (let i = 0; i < n0; i++) { if (K[i * 4] !== 1) continue; const x = Math.abs(P[i * 3]), u = P[i * 3 + 2] - eye[2], f = eye[1] - P[i * 3 + 1]; if (x > 0.012 && x < 0.056 && Math.abs(u) < 0.022) H.front = Math.max(H.front, f + x * x / 0.19 + 0.12 * u); if (x < 0.005 && Math.abs(u - 0.006) < 0.005) nose = Math.max(nose, f); if (Math.abs(u - 0.006) < 0.012 && f < -0.035 && f > -0.062) H.side = Math.max(H.side, x); }
  H.front = Math.max(H.front + 0.0035, nose + 0.0005); H.side = Math.min(H.side, 0.080 * k) + 0.0016; A.glasses = H;
  const add = { p: [], n: [], u: [], k: [] }, ix = [[], [], [], []]; for (let l = light ? 2 : 0; l < 4; l++) { const B = build(H, l), o = n0 + add.p.length / 3; for (let i = 0; i < B.part.length; i++) { const [x, y, z] = B.p.slice(i * 3, i * 3 + 3), [a, b, c] = B.n.slice(i * 3, i * 3 + 3); add.p.push(x, eye[1] - z, eye[2] + y); add.n.push(Math.round(a * 127), Math.round(-c * 127), Math.round(b * 127), 0); add.u.push(x * 10, y * 10); add.k.push(3, KIND, B.part[i], 255); } for (const i of B.ix) ix[l].push(i + o); }
  const n = add.p.length / 3, big = n0 + n > 65535 ? Uint32Array : Uint16Array, grow = (k, more) => { const a = at[k], o = new a.array.constructor((n0 + n) * a.itemSize); o.set(a.array); o.set(more, n0 * a.itemSize); at[k] = new THREE.BufferAttribute(o, a.itemSize, a.normalized); }, J = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { J[i * 4] = 5; W[i * 4] = 255; }
  if (!(P instanceof Float32Array)) throw new Error('glasses: positions are not in metres'); A.lods = A.lods.map((l, j) => { const o = new big(l.length + ix[light ? 3 : Math.min(3, j)].length); o.set(l); o.set(ix[light ? 3 : Math.min(3, j)], l.length); return o; });
  grow('position', add.p); grow('normal', add.n); grow('uv', add.u); grow('aJ', J); grow('aW', W); grow('aK', add.k); for (const q in at) if (at[q].count !== n0 + n) grow(q, []);
}
// after the faces have changed the materials
export function glassesPatch(A) {
  const sub = (s, a, b) => { if (!s.includes(a)) console.warn('glasses: hook not found:', a.slice(0, 50)); return s.split(a).join(b); };
  const on = (s) => sub(s, 'vec3 transformed = cwPos(', `if (aK.y == ${KIND}.0) { float w = mod(floor(iLook.w / 4.0), 4.0); cwOff = w < 0.5 || (w > 1.5 && aK.z > 128.0); } vec3 transformed = cwPos(`); // the lenses of plain ones are not drawn
  for (const m of [A.near, A.far]) { patch(m, 'glasses', (s) => {
    s.vertexShader = on(s.vertexShader); s.vertexShader = sub(s.vertexShader, 'cwFace(fP, fNn);', `cwFace(fP, fNn); if (aK.y == ${KIND}.0) fP += (fgE[0] + fgE[1]) * 0.5; /* a face of their own has its eyes elsewhere */`);
    let f = s.fragmentShader; f = f.split('vK.y > 19.5').join(`(vK.y > 19.5 && vK.y < ${KIND - 0.5})`); f = sub(f, '} else if (vK.y < 2.5 ||', `} else if (vK.y > ${KIND - 0.5}) { float h = fract(vCW.y * 517.13), g = fract(h * 7.3); cwN = vec3(0.0, 0.0, 1.0);
        if (vK.z > 128.0) { cc = h < 0.55 ? vec3(0.008) : h < 0.8 ? vec3(0.022, 0.011, 0.005) : vec3(0.007, 0.011, 0.016); cwRough = 0.07; } else { cc = g < 0.55 ? vec3(0.010) : g < 0.8 ? mix(vec3(0.075, 0.028, 0.010), vec3(0.016, 0.007, 0.004), smoothstep(0.35, 0.65, cwH(floor(vCuv * 26.0)))) : vec3(0.23, 0.22, 0.20); cwRough = 0.42; }
      } else if (vK.y < 2.5 ||`); s.fragmentShader = f; }); m.needsUpdate = true; }
}

// ---- on the cards: where the eyes are in every picture. frames: [clip, frame] of each pose; a texel per pose and body: the point between the eyes, metres from the feet
export function eyeTable(bodies, frames) {
  const w = Math.max(...bodies.map((A) => frames(A).length)), d = new Float32Array(w * bodies.length * 4), M = new THREE.Matrix4(), v = new THREE.Vector3();
  bodies.forEach((A, b) => { const eye = A.face?.uEye.value, D = A.anim.tex.image.data; if (eye) frames(A).forEach(([C, frame], k) => { const o = A.anim.at(C.row + Math.floor(frame) % C.frames, 5); M.set(...D.subarray(o, o + 12), 0, 0, 0, 1); v.set(0, eye.y, eye.z).applyMatrix4(M); d.set([v.x, v.y, v.z, 1], (b * w + k) * 4); }); });
  const t = new THREE.DataTexture(d, w, bodies.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
// vertex side: where a card shows them: centre x and y in metres on the card, half their width (0: not to be seen from here)
export const EYES_VERT = (mid) => `
  uniform highp sampler2D tEyes; flat varying vec3 vEyes;
  void cwEyes(vec3 X, vec3 Y, vec3 Z, float flip, float head, float body, float pose, float wide, float wears) { vEyes = vec3(0.0); vec4 e = texelFetch(tEyes, ivec2(int(pose + 0.5), int(body + 0.5)), 0); if (wears < 0.5 || e.w < 0.5) return;
    vec3 mx = vec3(cos(head), 0.0, -sin(head)), mz = vec3(sin(head), 0.0, cos(head)), p = mx * e.x + vec3(0.0, e.y - ${mid.toFixed(3)}, 0.0) + mz * (e.z - 0.012); float c = dot(Z, mz) / max(0.2, length(Z.xz)), x = dot(X, p) / wide; if (c < -0.25) return;
    vEyes = vec3(flip > 0.5 ? -x : x, dot(Y, p), 0.057 * max(c, 0.0) + 0.026 * sqrt(max(0.0, 1.0 - c * c))); }`;
// fragment side: how much of this pixel they cover. q: metres on the card
export const EYES_FRAG = `
  flat varying vec3 vEyes; float cwShades(vec2 q, float px) { if (vEyes.z <= 0.0) return 0.0; vec2 e = abs(q - vEyes.xy); float w = vEyes.z * 0.5; e.x = abs(e.x - w); vec2 h = vec2(w - 0.003, 0.0165 - 4.0 * e.x * e.x / w * 0.35), d = (h - e) / px + 0.5; return clamp(d.x, 0.0, 1.0) * clamp(d.y, 0.0, 1.0) * min(0.92, 0.033 / px); }`;
