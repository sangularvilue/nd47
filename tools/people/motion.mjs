// Motion for the crowd: reads motion capture, puts it on the Rocketbox skeleton, cuts seamless loops and plants the feet.
// Everything works on joint rotations, never on baked matrices, so a limb cannot leave its joint, at the seam or anywhere else.
//   Rig      the skeleton of one avatar: poses { t: hips, q: one local rotation per node }, forward kinematics, two-bone reach
//   fbx()    a Rocketbox clip (through FBX2glTF)            bvh()   a 100STYLE clip, retargeted
//   stride() n strides of a walk, first frame = left heel strike, travelling along +z        hold()   a loop of somebody who stays
//   plant()  no foot slides: the part of a sole that carries the weight stays where it is on the ground; gives the true speed of a walk
import fs from 'node:fs';
import * as THREE from 'three';
import { glb, locals, worlds } from './lib.mjs';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), UP = V(0, 1, 0), smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, mod = (a, n) => ((a % n) + n) % n;
const side = (s) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', ...[0, 1, 2, 3, 4].flatMap((f) => [`Finger${f}`, `Finger${f}1`]), 'Thigh', 'Calf', 'Foot', 'Toe0'].map((n) => `Bip01 ${s} ${n}`);
export const BONES = ['Bip01 Pelvis', 'Bip01 Spine', 'Bip01 Spine1', 'Bip01 Spine2', 'Bip01 Neck', 'Bip01 Head', ...side('L'), ...side('R')];

export class Rig {
  constructor(file) {
    const G = this.G = glb(file), sk = G.j.skins[0], ibm = G.acc(sk.inverseBindMatrices); this.names = G.j.nodes.map((n) => n.name); this.base = locals(G); this.parent = G.parent; this.inv = {}; sk.joints.forEach((n, i) => { const k = BONES.indexOf(this.names[n]); if (k >= 0) this.inv[k] = new THREE.Matrix4().fromArray(ibm, i * 16); });
    this.of = Object.fromEntries(this.names.map((n, i) => [n.replace('Bip01 ', ''), i])); this.root = this.of.Bip01; this.order = this.names.map((_, i) => i).sort((a, b) => this.depth(a) - this.depth(b)); this.bones = BONES.map((b) => this.names.indexOf(b));
    const W = worlds(G, this.base), p = V(), s = V(); this.bindP = []; this.bindQ = []; W.forEach((m, i) => { const q = Q(), t = V(); m.decompose(t, q, s); this.bindP[i] = t; this.bindQ[i] = q; }); void p;
    this.hip = this.base[this.root].t.y; this.feet = ['L', 'R'].map((k) => { const f = this.of[k + ' Foot'], t = this.of[k + ' Toe0'], inv = this.bindQ[f].clone().invert(), at = (v) => v.sub(this.bindP[f]).applyQuaternion(inv); return { thigh: this.of[k + ' Thigh'], calf: this.of[k + ' Calf'], foot: f, toe: t, heel: at(V(this.bindP[f].x, 0, this.bindP[f].z - 0.045)), ball: at(V(this.bindP[t].x, 0, this.bindP[t].z)) }; });
    this.leg = this.bindP[this.feet[0].thigh].distanceTo(this.bindP[this.feet[0].calf]) + this.bindP[this.feet[0].calf].distanceTo(this.bindP[this.feet[0].foot]);
  }
  depth(i) { let d = 0; while ((i = this.parent[i]) >= 0) d++; return d; }
  rest() { return { t: this.base[this.root].t.clone(), q: this.base.map((l) => l.q.clone()) }; }
  copy(p) { return { t: p.t.clone(), q: p.q.map((q) => q.clone()) }; }
  fk(p) { const P = [], R = []; for (const i of this.order) { const a = this.parent[i]; if (a < 0) { P[i] = this.base[i].t.clone(); R[i] = p.q[i].clone(); continue; } P[i] = (i === this.root ? p.t : this.base[i].t).clone().applyQuaternion(R[a]).add(P[a]); R[i] = R[a].clone().multiply(p.q[i]); } return { P, R }; }
  setWorld(p, i, q, F) { p.q[i].copy(F.R[this.parent[i]].clone().invert().multiply(q)); }
  turn(p, i, axis, a) { const F = this.fk(p); this.setWorld(p, i, Q().setFromAxisAngle(axis, a).multiply(F.R[i]), F); } // about a world axis through its own joint
  // two bones reach a place; `pole` (optional) is the way the elbow or knee points; the end keeps its own direction, or takes `hold`
  reach(p, a, b, c, to, { pole = null, hold = null, soft = 0.995 } = {}) {
    let F = this.fk(p); const A = F.P[a], keep = hold || F.R[c].clone(), l1 = F.P[b].distanceTo(A), l2 = F.P[c].distanceTo(F.P[b]), d = V().copy(to).sub(A), L = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * soft, d.length())); d.normalize();
    const flat = (v, u) => v.clone().addScaledVector(u, -v.dot(u)).normalize(), H = this.hinge(a, b, c).clone().applyQuaternion(F.R[a]), n = pole ? pole.clone().cross(d).normalize() : flat(H, d), k = d.clone().cross(n); // the joint is a hinge: its axis turns with the upper bone, so a stretched limb never flips over
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), knee = A.clone().addScaledVector(d, x).addScaledVector(k, y), end = A.clone().addScaledVector(d, L);
    const frame = (u, w) => { const z = u.clone().normalize(), h = flat(w, z); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(h, z.clone().cross(h), z)); };
    this.setWorld(p, a, frame(knee.clone().sub(A), n).multiply(frame(F.P[b].clone().sub(A), H).invert()).multiply(F.R[a]), F); F = this.fk(p); this.setWorld(p, b, Q().setFromUnitVectors(F.P[c].clone().sub(F.P[b]).normalize(), end.clone().sub(knee).normalize()).multiply(F.R[b]), F); if (hold !== 'free') { F = this.fk(p); this.setWorld(p, c, keep, F); } return end;
  }
  hinge(a, b, c) { // axis of the elbow or knee in the frame of the upper bone, for bending the usual way
    this.hinges ||= {}; if (this.hinges[b]) return this.hinges[b]; const u = this.bindP[b].clone().sub(this.bindP[a]).normalize(), leg = /Calf/.test(this.names[b]), l = V(0, 0, 1).applyQuaternion(this.bindQ[b]), fwd = V(0, 0, leg ? 1 : -1); l.addScaledVector(u, -l.dot(u)).normalize(); if (u.clone().cross(l).dot(fwd) < 0) l.negate(); return (this.hinges[b] = l.applyQuaternion(this.bindQ[a].clone().invert())); }
  mix(a, b, u) { return { t: a.t.clone().lerp(b.t, u), q: a.q.map((q, i) => q.clone().slerp(b.q[i], u)) }; }
  // pack one pose: rotation and place of every bone relative to the bind pose, 7 numbers each
  bake(p) { const F = this.fk(p), o = [], m = new THREE.Matrix4(), one = V(1, 1, 1), t = V(), q = Q(), s = V(); this.bones.forEach((n, k) => { m.compose(F.P[n], F.R[n], one).multiply(this.inv[k]).decompose(t, q, s); o.push([q.x, q.y, q.z, q.w, t.x, t.y, t.z]); }); return o; }
}

export function fbx(rig, file) {
  const C = glb(file), an = C.j.animations[0], tr = {}; let end = 0; for (const c of an.channels) { const s = an.samplers[c.sampler], t = C.acc(s.input), v = C.acc(s.output); end = Math.max(end, t[t.length - 1]); (tr[C.j.nodes[c.target.node].name] ||= {})[c.target.path] = { t, v }; }
  const get = (T, x, n) => { let lo = 0, hi = T.t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T.t[m] <= x) lo = m; else hi = m; } const f = hi > lo ? Math.max(0, Math.min(1, (x - T.t[lo]) / (T.t[hi] - T.t[lo]))) : 0; return [T.v.slice(lo * n, lo * n + n), T.v.slice(hi * n, hi * n + n), f]; };
  const ref = C.j.nodes.find((n) => n.name === 'Bip01').translation, k = rig.hip / ref[1], scale = Math.abs(k - 1) > 0.04 ? k : 1;
  return { end, at(x) { x = Math.max(0, Math.min(end, x)); const p = rig.rest(); rig.names.forEach((n, i) => { const T = tr[n]; if (!T || /Footsteps/.test(n)) return; if (T.rotation) { const [a, b, f] = get(T.rotation, x, 4); p.q[i].fromArray(a).slerp(Q().fromArray(b), f); } if (T.translation && i === rig.root) { const [a, b, f] = get(T.translation, x, 3); p.t.fromArray(a).lerp(V(...b), f).multiplyScalar(scale); } }); return p; } }; // the helper node repeats what the hips do already
}

// 100STYLE: a T pose at rest, facing +z, centimetres; our bind pose has its arms lowered and its feet flat
export function bvh(rig, file, hand) {
  const L = fs.readFileSync(file, 'utf8').split(/\r?\n/), J = []; let i = 0, cur = -1, tip = false; for (; !/^MOTION/.test(L[i]); i++) { const w = L[i].trim().split(/\s+/); if (w[0] === 'ROOT' || w[0] === 'JOINT') { J.push({ n: w[1], a: cur }); cur = J.length - 1; tip = false; } else if (w[0] === 'End') tip = true; else if (w[0] === 'OFFSET') { if (!tip) J[cur].o = V(+w[1], +w[2], +w[3]).multiplyScalar(0.01); } else if (w[0] === '}') { if (tip) tip = false; else cur = J[cur].a; } }
  const dt = +L[i + 2].split(':')[1], D = L.slice(i + 3).filter((l) => l.trim()), row = []; const line = (f) => row[f] ||= Float32Array.from(D[f].trim().split(/\s+/), Number);
  const MAP = { Hips: 'Pelvis', Chest: 'Spine', Chest2: 'Spine1', Chest4: 'Spine2', Neck: 'Neck', Head: 'Head' }; for (const [a, b] of [['Left', 'L'], ['Right', 'R']]) Object.assign(MAP, { [a + 'Collar']: b + ' Clavicle', [a + 'Shoulder']: b + ' UpperArm', [a + 'Elbow']: b + ' Forearm', [a + 'Wrist']: b + ' Hand', [a + 'Hip']: b + ' Thigh', [a + 'Knee']: b + ' Calf', [a + 'Ankle']: b + ' Foot', [a + 'Toe']: b + ' Toe0' });
  const off = {}, dir = (a, b) => rig.bindP[rig.of[b]].clone().sub(rig.bindP[rig.of[a]]).normalize(); for (const [s, n] of Object.entries(MAP)) { const m = /^([LR]) (UpperArm|Forearm|Hand|Thigh|Calf)$/.exec(n); let r = Q(); if (m) { const next = { UpperArm: 'Forearm', Forearm: 'Hand', Hand: 'Finger2', Thigh: 'Calf', Calf: 'Foot' }[m[2]]; r.setFromUnitVectors(dir(n, `${m[1]} ${next}`), /Thigh|Calf/.test(m[2]) ? V(0, -1, 0) : V(m[1] === 'L' ? 1 : -1, 0, 0)); } off[s] = r.multiply(rig.bindQ[rig.of[n]]); }
  const legs = J.find((j) => j.n === 'LeftKnee').o.length() + J.find((j) => j.n === 'LeftAnkle').o.length(), k = rig.leg / legs, ax = [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1)];
  const pose = (f) => { const v = line(f), W = [], p = hand ? rig.copy(hand) : rig.rest(); let c = 3; J.forEach((j, n) => { const q = Q(); for (const a of ax) q.multiply(Q().setFromAxisAngle(a, v[c++] * Math.PI / 180)); W[n] = j.a < 0 ? q : W[j.a].clone().multiply(q); });
    p.t.set(v[0], v[1], v[2]).multiplyScalar(0.01 * k); const R = []; const want = {}; J.forEach((j, n) => { if (MAP[j.n]) want[rig.of[MAP[j.n]]] = W[n].clone().multiply(off[j.n]); }); want[rig.root] = W[0].clone().multiply(rig.bindQ[rig.root]);
    for (const n of rig.order) { const a = rig.parent[n]; if (a < 0) { R[n] = p.q[n].clone(); continue; } if (want[n]) p.q[n].copy(R[a].clone().invert().multiply(want[n])); R[n] = R[a].clone().multiply(p.q[n]); } return p; };
  return { end: (D.length - 1) * dt, dt, at(x) { const f = Math.max(0, Math.min(D.length - 1, x / dt)), a = Math.floor(f), b = Math.min(D.length - 1, a + 1); return f - a < 1e-3 || a === b ? pose(a) : rig.mix(pose(a), pose(b), f - a); } };
}

const KEY = ['Pelvis', 'Spine2', 'Head', 'L Forearm', 'L Hand', 'R Forearm', 'R Hand', 'L Calf', 'L Foot', 'R Calf', 'R Foot'];
const spin = (rig, p, a) => { const r = Q().setFromAxisAngle(UP, a), i = rig.root; p.t.applyQuaternion(r); p.q[i].premultiply(r); return p; }; // the node above the hips does not turn
const err = (a, b) => b.clone().multiply(a.clone().invert()); // what is left between two rotations
// spread what is left between the end and the start of a cycle over all of it, half before and half after the seam
function close(rig, P, last, V0) { const n = P.length, E = last.q.map((q, i) => { const e = err(q, P[0].q[i]); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w); return e; }), dt = P[0].t.clone().sub(last.t); dt.z += V0; return P.map((p, f) => { const u = f / n - 0.5; return { t: p.t.clone().addScaledVector(dt, u), q: p.q.map((q, i) => Q().slerp(E[i], Math.abs(u)).multiply(q).normalize()).map((q, i) => (u < 0 ? Q().slerp(E[i], -u).invert().multiply(p.q[i]) : q)) }; }); }

export function stride(rig, src, { from = 0, to = src.end, n = 1, fps = 30, cyc = false, pick = 0 } = {}) {
  const R = 60, F0 = Math.ceil(from * R), N = Math.floor((to - from) * R), tr = []; const lf = rig.of['L Foot'];
  if (cyc) { // the clip is one stride already: find the heel strike, start there
    // the exports leave out the frame that would repeat the first one: played as they are, a leg skips a thirtieth of a second at the seam
    const E = src.end, gap = (x, y) => { const f = rig.fk(src.at(x)), g = rig.fk(src.at(y)); return KEY.reduce((q, k) => q + f.P[rig.of[k]].clone().sub(f.P[rig.root]).distanceTo(g.P[rig.of[k]].clone().sub(g.P[rig.root])), 0); }, T = gap(E, 0) > 0.5 * gap(0, 1 / 30) ? E + 1 / 30 : E, m = 90; let b = [-1e9, 0]; const w = src.at(E).t.clone().sub(src.at(0).t).multiplyScalar(T / E); w.y = 0; const dir = w.length() > 0.2 ? w.clone().normalize() : V(0, 0, 1); for (let i = 0; i < m; i++) { const p = src.at(i / m * T), F = rig.fk(p), z = F.P[lf].clone().sub(p.t).dot(dir); if (z > b[0]) b = [z, i / m * T]; }
    const frames = Math.round(T * fps), a = -Math.atan2(dir.x, dir.z), P = []; const at = (x) => { const k = Math.floor(x / T + 1e-9), y = x - k * T, p = src.at(y); if (y > E) { const q = src.at(0); q.t.add(w); const r = rig.mix(p, q, (y - E) / (T - E)); r.t.addScaledVector(w, k); return spin(rig, r, a); } p.t.addScaledVector(w, k); return spin(rig, p, a); }; for (let f = 0; f <= frames; f++) P.push(at(b[1] + f / frames * T)); const len = w.length(), last = P.pop();
    let out = P.map((p) => rig.copy(p)); const drift = last.t.clone().sub(P[0].t), x0 = P[0].t.x, z0 = P[0].t.z; out.forEach((p, f) => { p.t.x -= x0 + drift.x * f / frames; p.t.z -= z0 + drift.z * f / frames; }); return { P: out, fps: frames / T, speed: len / T, strides: 1 };
  }
  for (let i = 0; i <= N; i++) { const p = src.at((F0 + i) / R), F = rig.fk(p); tr.push({ p, F, z: 0 }); }
  const fwd = (i) => { const a = tr[Math.max(0, i - 25)].p.t, b = tr[Math.min(N, i + 25)].p.t, d = b.clone().sub(a); d.y = 0; return d.normalize(); }; for (let i = 0; i <= N; i++) tr[i].z = tr[i].F.P[lf].clone().sub(tr[i].p.t).dot(fwd(i));
  const hits = []; for (let i = 12; i < N - 12; i++) { let top = tr[i].z > 0.12; for (let j = -12; j <= 12 && top; j++) if (tr[i + j].z > tr[i].z || (j < 0 && tr[i + j].z === tr[i].z)) top = false; if (top) hits.push(i); }
  const speeds = hits.slice(0, -1).map((a, i) => Math.hypot(tr[hits[i + 1]].p.t.x - tr[a].p.t.x, tr[hits[i + 1]].p.t.z - tr[a].p.t.z) / (hits[i + 1] - a) * R).sort((a, b) => a - b), med = speeds[speeds.length >> 1], cand = [];
  for (let h = 0; h + n < hits.length; h++) { const a = hits[h], b = hits[h + n], w = tr[b].p.t.clone().sub(tr[a].p.t); w.y = 0; const len = w.length(), T = (b - a) / R; if (len < 0.3 * n) continue; const dir = w.clone().normalize(), yaw = -Math.atan2(dir.x, dir.z), rel = (i) => KEY.map((k) => tr[i].F.P[rig.of[k]].clone().sub(V(tr[i].p.t.x, 0, tr[i].p.t.z)).applyAxisAngle(UP, yaw)), A = rel(a), B = rel(b), A2 = rel(a + 3), B2 = rel(Math.min(N, b + 3)); let e = 0, bend = 0; KEY.forEach((_, k) => { e += A[k].distanceTo(B[k]) + 0.7 * B2[k].sub(B[k]).distanceTo(A2[k].sub(A[k])) * 2; });
    for (let i = a; i <= b; i += 6) { const d = tr[i].p.t.clone().sub(tr[a].p.t); bend = Math.max(bend, Math.abs(d.x * dir.z - d.z * dir.x)); } cand.push({ a, b, yaw, len, T, e: e / KEY.length + bend * 0.5 + Math.abs(Math.log(len / T / med)) * 0.4 }); }
  cand.sort((x, y) => x.e - y.e); const c = cand[Math.min(pick, cand.length - 1)]; if (!c) throw new Error('no stride found: ' + hits.length); const frames = Math.round(c.T * fps), P = []; for (let f = 0; f <= frames; f++) P.push(spin(rig, src.at((F0 + c.a) / R + f / frames * c.T), c.yaw));
  const x0 = P[0].t.x, z0 = P[0].t.z; P.forEach((p, f) => { p.t.x -= x0; p.t.z -= z0 + c.len * f / frames; }); const last = P.pop(); return { P: close(rig, P, last, 0), fps: frames / c.T, speed: c.len / c.T, strides: n, seam: +c.e.toFixed(3) };
}

export function hold(rig, src, { from = 0, to = src.end, len = 8, fps = 12, fade = 0.7, face = true } = {}) {
  to = Math.min(to, src.end); const S = 10, n = Math.floor((to - from) * S), F = [], X = Math.min(fade, (to - from) * 0.2); for (let i = 0; i <= n; i++) { const p = src.at(from + i / S), k = rig.fk(p); F.push(KEY.map((q) => k.P[rig.of[q]])); }
  const lo = Math.min(len * 0.7, (to - from - X) * 0.8), hi = Math.min(len * 1.15, to - from - X); let best = [1e9, 0, hi]; for (let i = 0; i <= n; i++) for (let j = i + Math.ceil(lo * S); j <= Math.min(n - Math.ceil(X * S), i + hi * S); j++) { let e = 0; for (const d of [0, Math.round(X * S / 2), Math.round(X * S)]) for (let k = 0; k < KEY.length; k++) e += F[i + d][k].distanceTo(F[j + d][k]) * (/Foot/.test(KEY[k]) ? 4 : 1); e *= 1 + 0.05 * (hi - (j - i) / S); if (e < best[0]) best = [e, i / S, j / S]; }
  const [e, a, b] = best, T = b - a, frames = Math.round(T * fps), P = []; for (let f = 0; f < frames; f++) { const x = f / frames * T, u = x < X ? smooth((x + 0.5 / fps) / X) : 1; P.push(u < 1 ? rig.mix(src.at(from + b + x), src.at(from + a + x), u) : src.at(from + a + x)); }
  const m = V(); for (const p of P) m.add(p.t); m.multiplyScalar(1 / P.length); let sx = 0, sz = 0; if (face) for (const p of P) { const k = rig.fk(p), h = k.P[rig.of['L UpperArm']].clone().sub(k.P[rig.of['R UpperArm']]); sx += h.x; sz += h.z; } const yaw = face ? Math.atan2(sz, sx) : 0; for (const p of P) { p.t.x -= m.x; p.t.z -= m.z; spin(rig, p, yaw); } return { P, fps: frames / T, speed: 0, strides: 0, seam: +(e / 3 / KEY.length).toFixed(3) };
}

// Feet. walk: the ground runs backwards under the body at C.speed. Returns the clip with every carrying foot fixed to the ground
export function plant(rig, C, { floor = true, near = 0.045 } = {}) {
  const n = C.P.length, dt = 1 / C.fps, walk = C.speed > 0, F = C.P.map((p) => rig.fk(p)), pts = rig.feet.map((o) => F.map((f) => [o.heel, o.ball].map((h) => h.clone().applyQuaternion(f.R[o.foot]).add(f.P[o.foot])))), low = (q) => Math.min(q[0].y, q[1].y);
  const hs = pts.flatMap((l) => l.map(low)).sort((a, b) => a - b), base = floor ? hs[Math.floor(hs.length * 0.12)] : 0;
  if (walk) { const v = []; for (const l of pts) for (let f = 0; f < n; f++) { const a = l[f], b = l[(f + 1) % n], c = a[0].y + b[0].y < a[1].y + b[1].y + 0.01 ? 0 : 1; if (Math.min(a[c].y, b[c].y) - base < 0.03) { const w = -(b[c].z - a[c].z) / dt; if (w > 0.2) v.push(w); } } v.sort((a, b) => a - b); if (v.length > 6) { const q = v.slice(v.length * 0.3 | 0, Math.ceil(v.length * 0.7)); C.speed = q.reduce((s, x) => s + x, 0) / q.length; } }
  const vz = walk ? C.speed : 0, fix = [], stat = { slid: 0, moved: 0 };
  rig.feet.forEach((o, k) => { const l = pts[k], spd = (f, c) => { const a = l[f][c], b = l[(f + 1) % n][c]; return Math.hypot(b.x - a.x, b.z - a.z + vz * dt) / dt; }, pick = (f) => (l[f][0].y < l[f][1].y + 0.012 ? 0 : 1), on = l.map((q, f) => low(q) - base < near && Math.min(spd(f, pick(f)), spd((f + n - 1) % n, pick(f))) < (walk ? 0.55 * Math.max(0.8, vz) : 0.22));
    for (let f = 0; f < n; f++) if (!on[f] && on[(f + n - 1) % n] && on[(f + 1) % n]) on[f] = true; for (let f = 0; f < n; f++) if (on[f] && !on[(f + n - 1) % n] && !on[(f + 1) % n]) on[f] = false;
    const d = Array.from({ length: n }, () => V()), all = on.every(Boolean), any = on.some(Boolean); if (!any) { fix.push({ d, on }); return; } const start = all ? 0 : on.findIndex((v, f) => v && !on[(f + n - 1) % n]); let seg = [], segs = [];
    for (let i = 0; i < n; i++) { const f = (start + i) % n; if (!on[f]) { if (seg.length) segs.push(seg); seg = []; continue; } if (seg.length) { const g = seg[seg.length - 1], c = pick(f), a = l[g][c], b = l[f][c]; d[f].copy(d[g]); d[f].x -= b.x - a.x; d[f].z -= b.z - a.z + vz * dt; stat.moved += Math.hypot(b.x - a.x, b.z - a.z + vz * dt); } seg.push(f); } if (seg.length) segs.push(seg);
    if (all) { const c = pick(0), a = l[n - 1][c], b = l[0][c], r = V(d[n - 1].x - (b.x - a.x), 0, d[n - 1].z - (b.z - a.z)); d.forEach((v, f) => v.addScaledVector(r, -f / n)); }
    for (const s of segs) { const m = V(); for (const f of s) m.add(d[f]); m.multiplyScalar(1 / s.length); for (const f of s) { d[f].sub(m); d[f].y = -low(l[f]) ; if (!floor) d[f].y = 0; } }
    if (!all) segs.forEach((s, i) => { const a = s[s.length - 1], b = segs[(i + 1) % segs.length][0], gap = mod(b - a, n) || n; for (let j = 1; j < gap; j++) { const f = (a + j) % n, u = smooth(j / gap); d[f].copy(d[a]).lerp(d[b], u); if (floor) d[f].y = Math.max(d[f].y, 0.004 - low(l[f])); } }); fix.push({ d, on }); });
  // hips come down a little where a leg would have to be longer than it is; smoothed over the neighbours
  const drop = C.P.map((_, f) => { let m = 0; rig.feet.forEach((o, k) => { const h = F[f].P[o.thigh], t = F[f].P[o.foot].clone().add(fix[k].d[f]), r = Math.hypot(t.x - h.x, t.z - h.z), L = rig.leg * 0.992; const y = t.y + Math.sqrt(Math.max(0, L * L - r * r)); m = Math.max(m, h.y - y); }); return m; }), W = 4, dr = drop.map((_, f) => { let m = 0; for (let j = -W; j <= W; j++) m = Math.max(m, drop[mod(f + j, n)] * (1 - Math.abs(j) / (W + 3))); return m; }), ds = dr.map((_, f) => { let s = 0; for (let j = -2; j <= 2; j++) s += dr[mod(f + j, n)]; return Math.max(s / 5, drop[f]); });
  const P = C.P.map((p, f) => { const q = rig.copy(p); q.t.y -= ds[f]; const aim = rig.feet.map((o, k) => F[f].P[o.foot].clone().add(fix[k].d[f])); rig.feet.forEach((o, k) => rig.reach(q, o.thigh, o.calf, o.foot, aim[k], { soft: 0.999, hold: F[f].R[o.foot] })); return q; });
  return { ...C, P, contact: fix.map((q) => q.on), drop: Math.max(...ds) };
}
// how far a carrying sole still moves over the ground, in mm: worst single frame and the sum over one stance; and the jump at the seam against an ordinary step between frames
export function check(rig, C) {
  const n = C.P.length, F = C.P.map((p) => rig.fk(p)), dt = 1 / C.fps; let worst = 0, sum = 0; (C.contact || []).forEach((on, k) => { const o = rig.feet[k], pt = (f) => [o.heel, o.ball].map((h) => h.clone().applyQuaternion(F[f].R[o.foot]).add(F[f].P[o.foot])); let s = 0; for (let f = 0; f < n; f++) { const g = (f + 1) % n; if (!on[f] || !on[g]) { s = 0; continue; } const a = pt(f), b = pt(g), c = b[0].y < b[1].y + 0.012 ? 0 : 1, m = Math.hypot(b[c].x - a[c].x, b[c].z - a[c].z + C.speed * dt); worst = Math.max(worst, m); s += m; sum = Math.max(sum, s); } });
  const step = (f, g) => Math.max(...rig.bones.map((b) => F[f].P[b].distanceTo(F[g].P[b]))); let usual = 0; for (let f = 0; f + 1 < n; f++) usual = Math.max(usual, step(f, f + 1)); return { slip: +(worst * 1000).toFixed(1), stance: +(sum * 1000).toFixed(1), seam: +(step(n - 1, 0) * 1000).toFixed(0), step: +(usual * 1000).toFixed(0) };
}
export { V, Q, UP, smooth, spin, mod };
