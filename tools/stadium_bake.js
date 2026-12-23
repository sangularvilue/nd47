// Bakes the stadium crowd from the Rocketbox avatars (MIT): posed low-poly meshes, one packed texture sheet, and an impostor sheet
// (colour + alpha, normal xy + clothing mask) seen from 8 directions at two heights.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { loadKit } from '../src/avatars.js';

const AV = ['Male_Adult_01', 'Male_Adult_02', 'Male_Adult_05', 'Male_Adult_11', 'Female_Adult_01', 'Female_Adult_02', 'Female_Adult_06', 'Female_Adult_09'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Z = V(0, 0, 1);
const q = new URLSearchParams(location.search), LODS = [1900, 480];
const CW = 64, CH = 128, COLS = 32, ROWS = 16, SPAN = 2.24; // metres covered by a cell's height
const kit = await loadKit(() => {});

function turn(root, name, axis, deg) { // rotate a bone about a world axis through its own joint
  const b = root.getObjectByName(name); if (!b) throw new Error('no bone ' + name);
  root.updateMatrixWorld(true);
  const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()), r = new THREE.Quaternion().setFromAxisAngle(axis, deg * Math.PI / 180);
  b.quaternion.premultiply(pq.clone().invert().multiply(r).multiply(pq)); root.updateMatrixWorld(true);
}
const names = (root) => { const l = []; root.traverse((o) => { if (o.isBone) l.push(o.name); }); return l; };
const bone = (root, re) => names(root).find((n) => re.test(n));
// 0 seated, hands on knees; 1 seated, clapping; 2 standing; 3 standing, arms up
function pose(av, p) {
  const root = SkeletonUtils.clone(av.scene), m = av.sex === 'm', T = { 0: ['idle_neutral_01', 0.5], 1: ['claphands_01', 0.6], 2: ['idle_neutral_03', 1.2], 3: ['idle_neutral_01', 0.9] }[p];
  const clip = kit.clips[(m ? 'm_' : 'f_') + T[0]]; if (clip) { const mx = new THREE.AnimationMixer(root); mx.clipAction(clip).play(); mx.update(T[1]); }
  root.updateMatrixWorld(true);
  const B = (s) => bone(root, new RegExp(s, 'i')), L = { th: B('L_?Thigh$'), ca: B('L_?Calf$'), ua: B('L_?UpperArm$'), fa: B('L_?Forearm$') }, R = { th: B('R_?Thigh$'), ca: B('R_?Calf$'), ua: B('R_?UpperArm$'), fa: B('R_?Forearm$') };
  const wp = (n) => root.getObjectByName(n).getWorldPosition(V());
  const left = Math.sign(wp(L.th).x - wp(R.th).x); // which side is +x
  const aim = (a, b, dir) => { root.updateMatrixWorld(true); const o = root.getObjectByName(a), v = wp(b).sub(wp(a)).normalize(), r = new THREE.Quaternion().setFromUnitVectors(v, dir.clone().normalize()), pq = o.parent.getWorldQuaternion(new THREE.Quaternion()); o.quaternion.premultiply(pq.clone().invert().multiply(r).multiply(pq)); root.updateMatrixWorld(true); };
  const foot = { L: B('L_?Foot$'), R: B('R_?Foot$') }, hand = { L: B('L_?Hand$'), R: B('R_?Hand$') };
  if (p < 2) for (const [S, k, s] of [[L, 'L', left], [R, 'R', -left]]) { aim(S.th, S.ca, V(s * 0.16, -0.12, FWD)); aim(S.ca, foot[k], V(s * 0.02, -1, FWD * 0.1)); }
  if (p === 0) for (const [S, k, s] of [[L, 'L', left], [R, 'R', -left]]) { aim(S.ua, S.fa, V(s * 0.22, -1, FWD * 0.35)); aim(S.fa, hand[k], V(-s * 0.18, -0.35, FWD)); }
  if (p === 3) for (const [S, k, s] of [[L, 'L', left], [R, 'R', -left]]) { aim(S.ua, S.fa, V(s * 0.75, 1, FWD * 0.25)); aim(S.fa, hand[k], V(-s * 0.12, 1, FWD * 0.1)); }
  root.updateMatrixWorld(true); return root;
}
let FWD = -1;
{ const r = SkeletonUtils.clone(kit.avatars[AV[0]].scene); r.updateMatrixWorld(true); const f = r.getObjectByName(bone(r, /L_?Foot$/i)).getWorldPosition(V()), t = r.getObjectByName(bone(r, /L_?Toe0?$/i)).getWorldPosition(V()); FWD = Math.sign(t.z - f.z); console.log('facing z', FWD, names(r).slice(0, 14).join(' ')); }

const torsoRe = /Spine|Clavicle/i, armRe = /UpperArm|UpArm|Forearm|ForeTwist/i; // mask: 1 torso (always cloth), 0.6 arms (cloth unless it looks like skin)
function bakeMesh(root) { // one record per part: positions, uv, clothing mask, index
  const parts = [], v = V(); let total = 0; const ms = []; root.traverse((o) => { if (o.isMesh) ms.push(o); });
  for (const m of ms) total += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  for (const m of ms) {
    const g = m.geometry, n = g.attributes.position.count, P = new Float32Array(n * 3), M = new Float32Array(n), si = g.attributes.skinIndex, sw = g.attributes.skinWeight; m.skeleton?.update();
    for (let i = 0; i < n; i++) { if (m.isSkinnedMesh) { m.getVertexPosition(i, v); for (let k = 0; k < 4; k++) { const nm = m.skeleton.bones[si.getComponent(i, k)].name; M[i] += sw.getComponent(i, k) * (torsoRe.test(nm) ? 1 : armRe.test(nm) ? 0.6 : 0); } } else v.fromBufferAttribute(g.attributes.position, i); v.applyMatrix4(m.matrixWorld); P.set([v.x, v.y, v.z], i * 3); }
    const index = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i), k = m.userData.part || 'body';
    parts.push({ k, P, M: k === 'body' ? M : new Float32Array(n), uv: g.attributes.uv, index, share: index.length / 3 / total, N: null });
  }
  return parts;
}
function normals(P, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); return g.attributes.normal.array; }

// ---- packed sheet: per avatar a 512 x 768 block, body above head | hair
const sheet = document.createElement('canvas'); sheet.width = 2048; sheet.height = 1536; const sg = sheet.getContext('2d', { willReadFrequently: true });
const box = (a, k) => { const x = (a % 4) * 512, y = (a >> 2) * 768; return k === 'body' ? [x, y, 512, 512] : k === 'head' ? [x, y + 512, 256, 256] : [x + 256, y + 512, 256, 256]; };
AV.forEach((n, a) => { for (const k of ['body', 'head', 'opacity']) { const im = kit.avatars[n].mats[k].map?.image; if (im) sg.drawImage(im, ...box(a, k)); } });
const packed = [], posed = [], gain = [];
AV.forEach((n, a) => { for (let p = 0; p < 4; p++) {
  const parts = bakeMesh(pose(kit.avatars[n], p)); let lo = 1e9; for (const q of parts) for (let i = 1; i < q.P.length; i += 3) lo = Math.min(lo, q.P[i]);
  let cz = 0, cx = 0, c = 0; for (const q of parts) for (let i = 0; i < q.P.length; i += 3) { q.P[i + 1] -= lo; if (q.P[i + 1] > 0.75) { cx += q.P[i]; cz += q.P[i + 2]; c++; } } cx /= c; cz /= c;
  for (const q of parts) { for (let i = 0; i < q.P.length; i += 3) { q.P[i] = (q.P[i] - cx) * -FWD; q.P[i + 2] = (q.P[i + 2] - cz) * -FWD; } q.N = normals(q.P, q.index); } // now everyone faces -z, torso over the origin
  posed.push(parts);
  LODS.forEach((TRIS, lod) => { const vtx = [], idx = [];
  for (const q of parts) {
    const want = Math.max(40, Math.floor(TRIS * q.share * (q.k === 'opacity' ? 0.8 : q.k === 'head' ? 1.1 : 1))) * 3; let I = q.index;
    if (want < I.length) { I = MeshoptSimplifier.simplify(q.index, q.P, 3, want, 0.03, [])[0]; if (I.length > want * 1.6) I = MeshoptSimplifier.simplifySloppy(q.index, q.P, 3, null, want, 0.04)[0]; }
    const N = q.N, map = new Map(), [bx, by, bw, bh] = box(a, q.k);
    for (const i of I) { let j = map.get(i); if (j === undefined) { j = vtx.length; map.set(i, j); const fr = (t) => Math.min(0.998, Math.max(0.002, t - Math.floor(t === 1 ? 0 : t))); vtx.push([q.P[i * 3], q.P[i * 3 + 1], q.P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], (bx + fr(q.uv.getX(i)) * bw) / 2048, (by + fr(q.uv.getY(i)) * bh) / 1536, q.M[i], q.k === 'opacity' ? 1 : 0]); } idx.push(j); }
  }
  packed[lod * 32 + a * 4 + p] = { vtx, idx }; });
} });
// mean brightness of the clothed torso, so that every avatar takes a tint equally well
AV.forEach((n, a) => { const d = sg.getImageData(...box(a, 'body')).data, l = []; for (const q of posed[a * 4]) if (q.k === 'body') for (let i = 0; i < q.M.length; i++) if (q.M[i] > 0.9) { const x = Math.min(511, Math.floor(((q.uv.getX(i) % 1) + 1) % 1 * 512)), y = Math.min(511, Math.floor(((q.uv.getY(i) % 1) + 1) % 1 * 512)), k = (y * 512 + x) * 4, lin = (c) => (c / 255) ** 2.2, r = lin(d[k]), g = lin(d[k + 1]), b = lin(d[k + 2]); l.push(0.3 * r + 0.6 * g + 0.1 * b); } l.sort((x, y) => x - y); gain.push(l.length ? +l[l.length >> 1].toFixed(4) : 0.2); });

// ---- impostor sheet
const W = COLS * CW, H = ROWS * CH, SS = 4, r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true }); r.setSize(CW * SS, CH * SS); r.setClearColor(0, 0); r.outputColorSpace = THREE.LinearSRGBColorSpace;
const colC = document.createElement('canvas'), nrmC = document.createElement('canvas'); for (const c of [colC, nrmC]) { c.width = W; c.height = H; }
const cg = colC.getContext('2d', { willReadFrequently: true }), ng = nrmC.getContext('2d', { willReadFrequently: true });
const mat = (map, mode, hair) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map } }, vertexShader: 'attribute float mk; varying vec2 u; varying vec3 n; varying float m; void main(){ u=uv; m=mk; n=normalize(mat3(viewMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 n; varying float m; void main(){ vec4 c=texture2D(map,u); ${hair ? 'if(c.a<.4) discard;' : ''} ${mode ? 'float skin=step(.04,c.r)*step(.34,(c.r-c.g)/max(c.r,.01))*step(m,.8); vec3 k=normalize(n); if(!gl_FrontFacing) k=-k; gl_FragColor=vec4(k.xy*.5+.5, step(.4,m)*(1.-skin), 1.);' : 'gl_FragColor=vec4(pow(c.rgb,vec3(1./2.2)),1.);'} }` });
const cam = new THREE.OrthographicCamera(-SPAN / 4, SPAN / 4, SPAN / 2, -SPAN / 2, 0.1, 20), sc = new THREE.Scene(), out = new Uint8Array(CW * SS * CH * SS * 4), gl = r.getContext();
const grab = () => { gl.readPixels(0, 0, CW * SS, CH * SS, gl.RGBA, gl.UNSIGNED_BYTE, out); return out; };
AV.forEach((n, a) => { for (let p = 0; p < 4; p++) {
  const set = [0, 1].map((mode) => { const grp = new THREE.Group(); for (const q of posed[a * 4 + p]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.N, 3)); g.setAttribute('uv', q.uv); g.setAttribute('mk', new THREE.BufferAttribute(q.M, 1)); g.setIndex(new THREE.BufferAttribute(q.index, 1)); const mp = kit.avatars[n].mats[q.k].map; if (!mp) continue; const me = new THREE.Mesh(g, mat(mp, mode, q.k === 'opacity')); me.frustumCulled = false; grp.add(me); } return grp; });
  for (let e = 0; e < 2; e++) for (let y = 0; y < 8; y++) {
    const yaw = y * Math.PI / 4, el = e ? 0.72 : 0.05, d = V(Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el)); // yaw 0 looks at the face
    const tgt = V(0, SPAN / 2 - 0.05, 0); cam.position.copy(tgt).addScaledVector(d, 6); cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.updateMatrixWorld();
    const cell = a * 64 + p * 16 + e * 8 + y, cx = (cell % COLS) * CW, cy = Math.floor(cell / COLS) * CH;
    const acc = [0, 1].map((mode) => { sc.clear(); sc.add(set[mode]); r.render(sc, cam); const o = grab(), res = new Float32Array(CW * CH * 4); for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { let s = [0, 0, 0], n = 0; for (let v = 0; v < SS; v++) for (let u = 0; u < SS; u++) { const k = (((CH - 1 - j) * SS + v) * CW * SS + i * SS + u) * 4; if (o[k + 3] > 8) { s[0] += o[k]; s[1] += o[k + 1]; s[2] += o[k + 2]; n++; } } const w = (j * CW + i) * 4; if (n) { res[w] = s[0] / n; res[w + 1] = s[1] / n; res[w + 2] = s[2] / n; } res[w + 3] = n / (SS * SS); } return res; });
    for (const [mode, g] of [[0, cg], [1, ng]]) { // bleed colour outwards so that small mips keep clean edges
      const R = acc[mode], al = acc[0]; let cur = Float32Array.from(R), has = new Uint8Array(CW * CH); for (let i = 0; i < CW * CH; i++) has[i] = R[i * 4 + 3] > 0 ? 1 : 0;
      for (let it = 0; it < 24; it++) { const nh = has.slice(), nc = cur.slice(); for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const k = j * CW + i; if (has[k]) continue; let c = 0, s0 = 0, s1 = 0, s2 = 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, z = j + dj; if (x < 0 || z < 0 || x >= CW || z >= CH) continue; const q = z * CW + x; if (has[q]) { c++; s0 += cur[q * 4]; s1 += cur[q * 4 + 1]; s2 += cur[q * 4 + 2]; } } if (c) { nh[k] = 1; nc[k * 4] = s0 / c; nc[k * 4 + 1] = s1 / c; nc[k * 4 + 2] = s2 / c; } } has = nh; cur = nc; }
      const im = g.createImageData(CW, CH); for (let i = 0; i < CW * CH; i++) { im.data[i * 4] = cur[i * 4]; im.data[i * 4 + 1] = cur[i * 4 + 1]; im.data[i * 4 + 2] = cur[i * 4 + 2]; im.data[i * 4 + 3] = 255; } g.putImageData(im, cx, cy);
      if (!mode) { const A = (window.__alpha ||= new Uint8Array(W * H)); for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) A[(cy + j) * W + cx + i] = al[(j * CW + i) * 4 + 3] * 255; }
    }
  }
} });
const alphaC = document.createElement('canvas'); alphaC.width = W; alphaC.height = H; { const g = alphaC.getContext('2d'), im = g.createImageData(W, H); for (let i = 0; i < W * H; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = window.__alpha[i]; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }
// hair alpha has to survive separately too: canvas export is premultiplied
const shA = document.createElement('canvas'); shA.width = 2048; shA.height = 1536; { const g = shA.getContext('2d'), s = sg.getImageData(0, 0, 2048, 1536), im = g.createImageData(2048, 1536); for (let i = 0; i < s.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = s.data[i + 3]; im.data[i + 3] = 255; if (s.data[i + 3] < 8) { s.data[i] = 40; s.data[i + 1] = 28; s.data[i + 2] = 20; } s.data[i + 3] = 255; } g.putImageData(im, 0, 0); sg.putImageData(s, 0, 0); }
// ---- geometry file: header json + int16 mm positions, int8 normals, uint16 uv, uint8 mask/hair, uint16 index
const head = [], bufs = []; let off = 0; const add = (t) => { const b = new Uint8Array(t.buffer), pad = (4 - b.length % 4) % 4, o = off; bufs.push(b, new Uint8Array(pad)); off += b.length + pad; return o; };
for (const m of packed) { const n = m.vtx.length, P = new Int16Array(n * 4), N = new Int8Array(n * 4), U = new Uint16Array(n * 2), I = Uint16Array.from(m.idx); m.vtx.forEach((v, i) => { P.set([v[0] * 1000, v[1] * 1000, v[2] * 1000, v[8] * 1000], i * 4); N.set([v[3] * 127, v[4] * 127, v[5] * 127, v[9] * 127], i * 4); U.set([v[6] * 65535, v[7] * 65535], i * 2); }); head.push({ n, i: I.length, p: add(P), nr: add(N), uv: add(U), ix: add(I) }); }
const all = new Uint8Array(off); { let o = 0; for (const b of bufs) { all.set(b, o); o += b.length; } }
let bin = ''; for (let i = 0; i < all.length; i += 8192) bin += String.fromCharCode(...all.subarray(i, i + 8192));
window.__bake = { files: { 'imp_col.png': colC.toDataURL(), 'imp_a.png': alphaC.toDataURL(), 'imp_nrm.png': nrmC.toDataURL(), 'sheet.png': sheet.toDataURL(), 'sheet_a.png': shA.toDataURL() }, bin: btoa(bin), json: JSON.stringify({ av: AV, poses: 4, gain, span: SPAN, meshes: head }), tris: packed.map((m) => m.idx.length / 3) };
