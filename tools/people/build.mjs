// Rocketbox avatars + clips -> compact crowd assets.  node build.mjs SRC OUT   (npm i three meshoptimizer)
// SRC/av/<name>.glb and SRC/an/<clip>.glb are the Rocketbox FBX files run through FBX2glTF; SRC/glb holds the two hats.
import fs from 'node:fs';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { glb, locals, worlds, write, prim, shrink, bbox } from './lib.mjs';
const [, , SRC, OUT] = process.argv; fs.mkdirSync(OUT, { recursive: true });
const CAST = JSON.parse(fs.readFileSync(new URL('./cast.json', import.meta.url)));

// ---- skeleton: the face rides on the head, finger tips on the first joint
const side = (s) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', ...[0, 1, 2, 3, 4].flatMap((f) => [`Finger${f}`, `Finger${f}1`]), 'Thigh', 'Calf', 'Foot', 'Toe0'].map((n) => `Bip01 ${s} ${n}`);
const BONES = ['Bip01 Pelvis', 'Bip01 Spine', 'Bip01 Spine1', 'Bip01 Spine2', 'Bip01 Neck', 'Bip01 Head', ...side('L'), ...side('R')];
const boneOf = (G, i) => { while (i >= 0) { const k = BONES.indexOf(G.j.nodes[i].name); if (k >= 0) return k; i = G.parent[i]; } return 0; };

function load(name) {
  const G = glb(`${SRC}/av/${name}.glb`), sk = G.j.skins[0], ibm = G.acc(sk.inverseBindMatrices), inv = {}; sk.joints.forEach((n, i) => { const k = BONES.indexOf(G.j.nodes[n].name); if (k >= 0) inv[k] = new THREE.Matrix4().fromArray(ibm, i * 16); });
  return { G, sk, inv };
}

// ---- clips
const FPS = 15;
function bakeClip(A, file, { dur, fps = FPS, loop = true, k = 1 }) {
  const C = glb(`${SRC}/an/${file}.glb`), an = C.j.animations[0], tr = {}; let end = 0;
  for (const c of an.channels) { const s = an.samplers[c.sampler], t = C.acc(s.input), v = C.acc(s.output); end = Math.max(end, t[t.length - 1]); (tr[C.j.nodes[c.target.node].name] ||= {})[c.target.path] = { t, v }; }
  const samp = (T, x, n) => { let i = 0; while (i < T.t.length - 2 && T.t[i + 1] < x) i++; const a = T.t[i], b = T.t[Math.min(i + 1, T.t.length - 1)], f = b > a ? Math.min(1, Math.max(0, (x - a) / (b - a))) : 0; return [T.v.slice(i * n, i * n + n), T.v.slice(Math.min(i + 1, T.t.length - 1) * n, Math.min(i + 1, T.t.length - 1) * n + n), f]; };
  const adult = A.G.j.nodes.find((n) => n.name === 'Bip01').translation, ref = C.j.nodes.find((n) => n.name === 'Bip01').translation, hip = adult[1] / ref[1], child = Math.abs(hip - 1) > 0.04;
  // ground speed of a walk = what the exporter moved into the helper bone
  const H = tr.MotionExtractionHelper?.translation; let speed = 0; if (H) { const n = H.v.length; speed = Math.hypot(H.v[n - 3] - H.v[0], H.v[n - 2] - H.v[1], H.v[n - 1] - H.v[2]) / end * hip; }
  const walk = /walk|run/.test(file), len = Math.min(end, dur || end), frames = Math.max(2, Math.round(len * fps)), xf = loop && !walk ? Math.min(frames >> 1, Math.round(fps * 0.7)) : 0, total = frames + xf;
  const idx = A.G.j.nodes.map((n) => n.name), P = [], base = locals(A.G); let x0 = null;
  for (let f = 0; f < total; f++) {
    const x = Math.min(end, f / fps), L = base.map((l) => ({ t: l.t.clone(), q: l.q.clone(), s: l.s }));
    idx.forEach((nm, i) => { const T = tr[nm]; if (!T || /Footsteps/.test(nm)) return;
      if (T.rotation) { const [a, b, u] = samp(T.rotation, x, 4); L[i].q.fromArray(a).slerp(new THREE.Quaternion(...b), u); }
      if (T.translation && nm === 'Bip01') { const [a, b, u] = samp(T.translation, x, 3); L[i].t.set(...a.map((q, m) => q + (b[m] - q) * u)).multiplyScalar(child ? hip : 1); x0 ||= [L[i].t.x, L[i].t.z]; L[i].t.x -= walk ? L[i].t.x : x0[0]; L[i].t.z -= walk ? L[i].t.z : x0[1]; } });
    const W = worlds(A.G, L); P.push(BONES.map((b, k) => { const m = W[idx.indexOf(b)].clone().multiply(A.inv[k]), t = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(t, q, s); return { t, q, s: s.x }; }));
  }
  for (let f = 0; f < xf; f++) { const u = (f + 0.5) / xf, a = P[frames + f], b = P[f]; P[f] = a.map((p, i) => ({ t: p.t.clone().lerp(b[i].t, u), q: p.q.clone().slerp(b[i].q, u), s: p.s })); }
  P.length = frames; return { name: file, frames, fps, speed: +speed.toFixed(3), P, end };
}
function writeAnim(id, av, list) {
  const A = load(av), C = list.map(([f, o]) => bakeClip(A, f, o || {})), n = C.reduce((s, c) => s + c.frames, 0), D = new Int16Array(n * BONES.length * 7); let r = 0, o = 0; const S = 8191;
  const meta = C.map((c) => { const m = { name: c.name, row: r, frames: c.frames, fps: c.fps, speed: c.speed }; r += c.frames; for (const F of c.P) { for (const p of F) { D.set([p.q.x, p.q.y, p.q.z, p.q.w].map((v) => Math.round(v * 32767)), o); D.set([p.t.x, p.t.y, p.t.z].map((v) => Math.round(Math.max(-3.99, Math.min(3.99, v)) * S)), o + 4); o += 7; } } return m; });
  write(`${OUT}/${id}.bin`, { bones: BONES.length, clips: meta }, [D]); console.log(id, n, 'frames', C.map((c) => `${c.name} ${c.frames}/${c.end.toFixed(1)}s v${c.speed} s${c.P[0][0].s.toFixed(3)}`).join(' | '));
}
// ---- extras that ride on a bone: a cap, a knitted hat, a phone, a cup
const cap0 = shrink(prim(glb(`${SRC}/glb/cap.glb`), (m) => !/eyelet|Label|button/.test(m)), 620), bean0 = shrink(prim(glb(`${SRC}/glb/beanie.glb`)), 460);
const fromThree = (g) => { const h = g.index ? g : g; return { pos: new Float32Array(h.attributes.position.array), nor: new Float32Array(h.attributes.normal.array), idx: new Uint32Array(h.index.array) }; };

function avatar(name, cfg) {
  const { G, sk, inv } = load(name), pos = [], nor = [], uv = [], jo = [], we = [], at = [], idx = [], bind = Object.fromEntries(Object.entries(inv).map(([k, m]) => [k, m.clone().invert()]));
  const push = (p, n, u, j, w, a) => { pos.push(...p); nor.push(...n); uv.push(...u); jo.push(...j); we.push(...w); at.push(...a); return pos.length / 3 - 1; };
  const HEAD = 5, eyeN = sk.joints.findIndex((n) => /LEye$/.test(G.j.nodes[n].name)), eye = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(G.acc(sk.inverseBindMatrices), eyeN * 16).invert());
  const headPts = []; const ranges = [];
  for (const m of G.j.meshes) for (const p of m.primitives) {
    const mn = G.j.materials[p.material].name, part = /head/.test(mn) ? 1 : /opacity/.test(mn) ? 2 : /body/.test(mn) ? 0 : -1; if (part < 0) continue;
    const P = G.acc(p.attributes.POSITION), Q = G.acc(p.attributes.NORMAL), U = G.acc(p.attributes.TEXCOORD_0), J = G.acc(p.attributes.JOINTS_0), W = G.acc(p.attributes.WEIGHTS_0), I = G.acc(p.indices), b = pos.length / 3; ranges.push([part, idx.length]);
    for (let v = 0; v < P.length / 3; v++) {
      const acc = {}; for (let k = 0; k < 4; k++) if (W[v * 4 + k] > 0) { const q = boneOf(G, sk.joints[J[v * 4 + k]]); acc[q] = (acc[q] || 0) + W[v * 4 + k]; }
      const e = Object.entries(acc).sort((a, c) => c[1] - a[1]).slice(0, 4), s = e.reduce((a, c) => a + c[1], 0); while (e.length < 4) e.push([0, 0]);
      const bn = BONES[e[0][0]], skin = part === 0 ? (/Hand|Finger/.test(bn) ? 255 : /Foot|Toe/.test(bn) ? 0 : 160) : 255;
      const w8 = e.map((q) => Math.round(q[1] / s * 255)); w8[0] += 255 - w8.reduce((a, c) => a + c, 0);
      const pp = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; if (part) headPts.push(...pp);
      push(pp, [Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]], [U[v * 2], U[v * 2 + 1]], e.map((q) => +q[0]), w8, [part, 0, skin, 255]);
    }
    for (const i of I) idx.push(i + b);
  }
  const base = idx.length / 3, extra = [];
  const addRigid = (g, kind, bone, M) => { const b = pos.length / 3, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(M), c = bbox(g.pos); for (let i = 0; i < g.pos.length; i += 3) { v.fromArray(g.pos, i).applyMatrix4(M); const p = v.toArray(); v.fromArray(g.nor, i).applyMatrix3(nm).normalize(); push(p, v.toArray(), [(g.pos[i] - c[0]) / (c[3] - c[0]), (g.pos[i + 1] - c[1]) / (c[4] - c[1])], [bone, 0, 0, 0], [255, 0, 0, 0], [3, kind, g.tag ? g.tag[i / 3] : 0, 255]); } for (const i of g.idx) extra.push(i + b); };
  // hats: measured on this head just above the brow (mesh space: z up, faces -y)
  const H = bbox(headPts, (x, y, z) => z > eye.z + 0.045 && z < eye.z + 0.075), top = bbox(headPts)[5], fit = H[0] < 1e8 ? H : [-0.08, -0.1, 0, 0.08, 0.1, 0], hw = Math.min(0.1, (fit[3] - fit[0]) / 2), hd = Math.min(0.104, (fit[4] - fit[1]) / 2), cy = fit[1] + hd, rim = eye.z + 0.048;
  const skull = [0, cy, rim, hw, hd, Math.min(top, rim + 0.13) - rim];
  if (!cfg.nohat) {
    const cb = bbox(cap0.pos), up = 1; // y up, brim to +z in the source
    const crown = bbox(cap0.pos, (x, y) => y > cb[1] + (cb[4] - cb[1]) * 0.55), cw = (crown[3] - crown[0]) / 2 * 1.02, kx = hw * 1.1 / cw, K = kx, cz = (crown[2] + crown[5]) / 2;
    const Mc = new THREE.Matrix4().makeTranslation(0, cy + 0.004, rim - 0.012).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.1)).multiply(new THREE.Matrix4().makeScale(K, K * 0.86, K * hd / hw / 1.18)).multiply(new THREE.Matrix4().makeTranslation(-(crown[0] + crown[3]) / 2, -cb[1] - (cb[4] - cb[1]) * 0.22, -cz));
    if (process.env.DBG) console.log(name, 'cap', cb.map((v) => v.toFixed(1)).join(), 'crown', crown.map((v) => v.toFixed(1)).join(), 'head', hw.toFixed(3), hd.toFixed(3), cy.toFixed(3), 'eye', eye.toArray().map((v) => v.toFixed(3)).join(), 'top', top.toFixed(3));
    addRigid(cap0, 1, HEAD, Mc);
    const bb = bbox(bean0.pos), bw = (bb[3] - bb[0]) / 2, Mb = new THREE.Matrix4().makeTranslation(0, cy, rim - 0.035).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 + 0.12)).multiply(new THREE.Matrix4().makeScale(hw * 1.13 / bw, 0.185 / (bb[4] - bb[1]), hd * 1.12 / ((bb[5] - bb[2]) / 2))).multiply(new THREE.Matrix4().makeTranslation(-(bb[0] + bb[3]) / 2, -bb[1], -(bb[2] + bb[5]) / 2));
    addRigid(bean0, 2, HEAD, Mb);
  }
  // hand props, in the frame of the right hand: x along the fingers
  const RH = BONES.indexOf('Bip01 R Hand'), hand = bind[RH];
  const phone = fromThree(new THREE.BoxGeometry(0.145, 0.009, 0.07)); addRigid(phone, 3, RH, hand.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...CAST.phone.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...CAST.phone.r)), new THREE.Vector3(1, 1, 1))));
  const cup = fromThree(new THREE.LatheGeometry([[0.0, 0.004], [0.03, 0], [0.032, 0.004], [0.044, 0.114], [0.0465, 0.118], [0.043, 0.118], [0.041, 0.1], [0, 0.1]].map(([a, b]) => new THREE.Vector2(a, b - 0.06)), 14)); cup.tag = Array.from({ length: cup.pos.length / 3 }, (_, i) => [0, 0, 0, 0, 0, 200, 200, 255][i % 8]);
  addRigid(cup, 4, RH, hand.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...CAST.cup.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...CAST.cup.r)), new THREE.Vector3(1, 1, 1))));
  // ---- detail levels share the vertex buffer
  const Pf = new Float32Array(pos), full = new Uint32Array(idx), A = new Float32Array(pos.length / 3 * 5); for (let i = 0; i < pos.length / 3; i++) A.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
  const lod = (t) => { let [ix, e] = MeshoptSimplifier.simplifyWithAttributes(full, Pf, 3, A, 5, [0.25, 0.25, 0.25, 0.6, 0.6], null, t * 3, 1, ['Permissive']); if (ix.length > t * 3 * 1.35) [ix, e] = MeshoptSimplifier.simplifySloppy(full, Pf, 3, null, t * 3, 0.4); return ix; };
  const ex = new Uint32Array(extra), exLow = ex.length ? MeshoptSimplifier.simplify(ex, Pf, 3, Math.round(ex.length * 0.3 / 3) * 3, 0.05, [])[0] : ex, join = (a, b) => { const o = new Uint32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  const L = [join(full, ex), join(lod(2600), ex), join(lod(760), exLow), lod(200)];
  // vertices ordered coarse to fine keeps the far levels in one tight block
  const order = new Int32Array(pos.length / 3).fill(-1); let c = 0; for (const l of [...L].reverse()) for (const i of l) if (order[i] < 0) order[i] = c++;
  const Pq = new Int16Array(c * 3), Nq = new Int8Array(c * 4), Uq = new Uint16Array(c * 2), Jq = new Uint8Array(c * 4), Wq = new Uint8Array(c * 4), Aq = new Uint8Array(c * 4);
  for (let i = 0; i < order.length; i++) { const o = order[i]; if (o < 0) continue; for (let k = 0; k < 3; k++) { Pq[o * 3 + k] = Math.round(pos[i * 3 + k] * 12000); Nq[o * 4 + k] = Math.round(nor[i * 3 + k] * 127); } for (let k = 0; k < 2; k++) Uq[o * 2 + k] = Math.round(Math.min(1, Math.max(0, uv[i * 2 + k])) * 65535); for (let k = 0; k < 4; k++) { Jq[o * 4 + k] = jo[i * 4 + k]; Wq[o * 4 + k] = we[i * 4 + k]; Aq[o * 4 + k] = at[i * 4 + k]; } }
  write(`${OUT}/${name}.bin`, { verts: c, skull: skull.map((v) => +v.toFixed(4)), lods: L.map((l) => l.length) }, [Pq, Nq, Uq, Jq, Wq, Aq, ...L.map((l) => Uint16Array.from(l, (i) => order[i]))]);
  console.log(name, 'verts', c, 'tris', L.map((l) => l.length / 3 | 0).join('/'), 'extras', extra.length / 3);
}
const only = process.env.ONLY;
if (!only) for (const [id, { av, clips }] of Object.entries(CAST.anims)) writeAnim(id, av, clips);
for (const [n, c] of Object.entries(CAST.avatars)) if (!only || n === only) avatar(n, c);
