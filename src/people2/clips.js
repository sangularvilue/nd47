// Idle life for the new bodies: the campus clips (assets/people/anim_*.bin, Microsoft Rocketbox, MIT) carried over to our skeleton when the page
// loads. Rotations are taken over bone by bone, the feet stay where they stand and the legs are solved for them. Nothing extra to download.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), side = (s) => ['clavicle', 'upperarm', 'lowerarm', 'hand', ...['thumb', 'index', 'middle', 'ring', 'pinky'].flatMap((f) => [f + '_01', f + '_02']), 'thigh', 'calf', 'foot', 'ball'].map((b) => b + s);
export const SRC = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', ...side('_l'), ...side('_r')], UP = SRC.map((b) => (b === 'pelvis' ? -1 : 0)); // the donor's bones in the order of its file, by our names
{ const up = { spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01', clavicle: 'spine_03', upperarm: 'clavicle', lowerarm: 'upperarm', hand: 'lowerarm', thigh: 'pelvis', calf: 'thigh', foot: 'calf', ball: 'foot' };
  SRC.forEach((b, i) => { if (!i) return; const s = /_[lr]$/.test(b) ? b.slice(-2) : '', n = s ? b.slice(0, -2) : b; UP[i] = SRC.indexOf(/_0\d$/.test(n) && s ? (n.endsWith('_02') ? n.slice(0, -1) + '1' + s : 'hand' + s) : up[n] === 'pelvis' || up[n] === 'spine_03' ? up[n] : up[n] + s); }); }
const quat = (a, o) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(a[o], a[o + 1], a[o + 2], 0, a[o + 4], a[o + 5], a[o + 6], 0, a[o + 8], a[o + 9], a[o + 10], 0, 0, 0, 0, 1));
const turn = (a, b) => new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
const frame = (x, y) => { x = x.clone().normalize(); y = y.clone().addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)); };

// where the donor's joints are: the point both bones of a joint agree on in every frame; where a hinge leaves that open, the middle of the shared skin
export function joints(A) {
  if (A.anim.joints) return A.anim.joints; const a = A.anim.tex.image.data, P = A.attrs.position.array, J = A.attrs.aJ.array, W = A.attrs.aW.array, K = A.attrs.aK.array, mid = SRC.map(() => [0, 0, 0, 0]), rows = [];
  for (let i = 0; i < P.length / 3; i++) { if (K[i * 4] > 1) continue; for (let k = 0; k < 4; k++) for (let m = 0; m < 4; m++) { const c = J[i * 4 + k], p = J[i * 4 + m], q = Math.min(W[i * 4 + k], W[i * 4 + m]); if (UP[c] === p && c !== p && q > 60) { const M = mid[c]; for (let e = 0; e < 3; e++) M[e] += P[i * 3 + e] * q; M[3] += q; } } }
  for (const n in A.anim.clips) { const c = A.anim.clips[n]; for (let f = c.speed ? 0 : 14; f < c.frames; f += 9) rows.push(c.row + f); }
  return (A.anim.joints = SRC.map((_, b) => {
    const p = UP[b], pr = mid[b][3] ? mid[b].slice(0, 3).map((v) => v / mid[b][3]) : null; if (p < 0) return null; const M = [0, 0, 0, 0, 0, 0, 0, 0, 0], r = [0, 0, 0], lam = pr ? 0.004 * rows.length : 1e-6; for (let i = 0; i < 3; i++) { M[i * 4] = lam; r[i] = lam * (pr ? pr[i] : 0); }
    for (const y of rows) { const o = A.anim.at(y, b), q = A.anim.at(y, p); for (let i = 0; i < 3; i++) { const d = [0, 1, 2].map((k) => a[q + i * 4 + k] - a[o + i * 4 + k]), t = a[o + i * 4 + 3] - a[q + i * 4 + 3]; for (let j = 0; j < 3; j++) { r[j] += d[j] * t; for (let k = 0; k < 3; k++) M[j * 3 + k] += d[j] * d[k]; } } }
    return V(...r).applyMatrix3(new THREE.Matrix3().set(...M).invert()); }));
}
// the donor's matrices take a z-up body to a y-up world; ours are worked out z up throughout
function upright(anim) { if (anim.upright) return anim.upright; const a = anim.tex.image.data, B = SRC.length, o = new Float32Array(a.length); for (let r = 0; r < a.length / (B * 12); r++) for (let b = 0; b < B; b++) { const i = (r * B + b) * 12, j = anim.at(r, b); for (let k = 0; k < 4; k++) { o[i + k] = a[j + k]; o[i + 4 + k] = -a[j + 8 + k]; o[i + 8 + k] = a[j + 4 + k]; } } return (anim.upright = o); }
// adds the clips to the animation texture of a body; P.clips[name] = { row, frames, fps }
export function addClips(P, A, names) {
  const rig = P.H.rig, N = rig.names.length, at = (b) => rig.names.indexOf(b), H = rig.head.map((h) => V(...h)), old = P.u.tAnim.value.image, src = upright(A.anim), sw = SRC.length * 12, S = joints(A), clips = names.map((n) => [n, A.anim.clips[n]]).filter((c) => c[1]);
  const kids = rig.names.map((_, i) => rig.parent.map((p, k) => (p === i ? k : -1)).filter((k) => k >= 0)), order = []; { const go = (b) => { order.push(b); kids[b].forEach(go); }; rig.parent.forEach((p, i) => p < 0 && go(i)); }
  const from = rig.names.map((n) => SRC.indexOf(n)), sj = (b) => S[SRC.indexOf(b)], mj = (b) => H[at(b)], dir = (f, a, b) => f(b).clone().sub(f(a)), fit = {}, I = new THREE.Quaternion();
  for (const s of ['_l', '_r']) { const u = turn(dir(mj, 'upperarm' + s, 'lowerarm' + s), dir(sj, 'upperarm' + s, 'lowerarm' + s)), l = turn(dir(mj, 'lowerarm' + s, 'hand' + s).applyQuaternion(u), dir(sj, 'lowerarm' + s, 'hand' + s)).multiply(u); fit['upperarm' + s] = u; fit['lowerarm' + s] = l;
    const F = (f) => frame(dir(f, 'hand' + s, 'middle_01' + s), dir(f, 'pinky_01' + s, 'index_01' + s)), h = new THREE.Quaternion().setFromRotationMatrix(F(sj).multiply(F(mj).transpose())); fit['hand' + s] = h;
    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) fit[f + '_01' + s] = fit[f + '_02' + s] = turn(dir(mj, f + '_01' + s, f + '_02' + s).applyQuaternion(h), dir(sj, f + '_01' + s, f + '_02' + s)).multiply(h); }
  let n = old.height; P.clips ||= {}; for (const [k, c] of clips) { P.clips[k] = { row: n, frames: c.frames, fps: c.fps }; n += c.frames; }
  const out = new Float32Array(n * N * 12); out.set(old.data); const len = (a, b) => mj(a).distanceTo(mj(b)), L1 = len('thigh_l', 'calf_l'), L2 = len('calf_l', 'foot_l'), k0 = (L1 + L2) / (sj('thigh_l').distanceTo(sj('calf_l')) + sj('calf_l').distanceTo(sj('foot_l'))), hip0 = sj('thigh_l').clone().add(sj('thigh_r')).multiplyScalar(0.5), myHip = mj('thigh_l').clone().add(mj('thigh_r')).multiplyScalar(0.5);
  const on = (row, b, p) => { const o = row * sw + SRC.indexOf(b) * 12; return V(src[o] * p.x + src[o + 1] * p.y + src[o + 2] * p.z + src[o + 3], src[o + 4] * p.x + src[o + 5] * p.y + src[o + 6] * p.z + src[o + 7], src[o + 8] * p.x + src[o + 9] * p.y + src[o + 10] * p.z + src[o + 11]); }, med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const legFrame = (x, f) => { x = x.clone().normalize(); f = f.clone().addScaledVector(x, -f.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, f, x.clone().cross(f)); }, fwd = V(0, -1, 0), Mq = new THREE.Matrix4(), q = [], pos = [];
  // a hand that holds something closes round it: the grip the cup was made for (row 0), and a flat hand under the phone. The wrist is turned so that the cup stands upright
  const r0 = (b) => { const o = at(b) * 12, a = old.data, m = new THREE.Matrix4().set(a[o], -a[o + 2], a[o + 1], 0, -a[o + 8], a[o + 10], -a[o + 9], 0, a[o + 4], -a[o + 6], a[o + 5], 0, 0, 0, 0, 1); return new THREE.Quaternion().setFromRotationMatrix(m); }, hand0 = r0('hand_r').invert(), grip = {}; for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) for (const k of ['_01_r', '_02_r', '_03_r']) grip[f + k] = hand0.clone().multiply(r0(f + k));
  let level = null; { const c = clips.find((c) => c[0].endsWith('drink_idle')); if (c) { const m = quat(src, (c[1].row + (c[1].frames >> 1)) * sw + SRC.indexOf('hand_r') * 12).multiply(fit.hand_r); level = m.clone().invert().multiply(turn(V(0, 0, 1).applyQuaternion(hand0).applyQuaternion(m), V(0, 0, 1))).multiply(m); } }
  const LIFT = 0.02; // the soles are that much below the feet
  for (const [name, c] of clips) { const holds = name.includes('drink') ? 1 : name.includes('phone') ? 0.04 : 0;
    const feet = {}, rows = Array.from({ length: c.frames }, (_, f) => c.row + f); // a foot stands where it is most of the time
    for (const s of ['_l', '_r']) { const a = rows.map((r) => on(r, 'foot' + s, sj('foot' + s))), t = rows.map((r) => on(r, 'foot' + s, sj('ball' + s)).sub(on(r, 'foot' + s, sj('foot' + s)))), t0 = dir(mj, 'foot' + s, 'ball' + s), mx = med(a.map((p) => p.x)), my = med(a.map((p) => p.y)), yaw = med(t.map((d) => Math.atan2(d.x, -d.y))) - Math.atan2(t0.x, -t0.y); feet[s] = { x: mx, y: my, z: med(a.map((p) => p.z)), yaw }; }
    const cx = (feet._l.x + feet._r.x) / 2, cy = (feet._l.y + feet._r.y) / 2, cz = (feet._l.z + feet._r.z) / 2;
    rows.forEach((r, f) => {
      const R = SRC.map((_, i) => quat(src, r * sw + i * 12)), hs = on(r, 'pelvis', hip0);
      for (const b of order) { const i = from[b], nm = rig.names[b], p = rig.parent[b]; if (holds && grip[nm]) q[b] = q[at('hand_r')].clone().multiply(I.clone().slerp(grip[nm], nm.startsWith('thumb') && holds < 1 ? 0.6 : holds)); else if (i >= 0) q[b] = R[i].clone().multiply(fit[nm] || I); else if (/_03_/.test(nm)) { const a = at(nm.replace('_03', '_01')), m = at(nm.replace('_03', '_02')); q[b] = I.clone().slerp(q[m].clone().multiply(q[a].clone().invert()), 0.75).multiply(q[m]); } else q[b] = p >= 0 ? q[p].clone() : I.clone(); if (holds === 1 && level && nm === 'hand_r') q[b].multiply(level); }
      // fingers move together: the donor's coarse hands leave single ones standing
      for (const sd of ['_l', '_r']) if (!holds || sd === '_l') { const h = at('hand' + sd), hi = q[h].clone().invert(); for (const k of ['_01', '_02', '_03']) { const F = ['index', 'middle', 'ring', 'pinky'].map((f) => at(f + k + sd)), rel = F.map((b) => hi.clone().multiply(q[b])), m = rel[1].clone().slerp(rel[2], 0.5).slerp(rel[0].clone().slerp(rel[3], 0.5), 0.5); F.forEach((b, i) => q[b].copy(q[h]).multiply(rel[i].slerp(m, 0.8))); } }
      // hips: the donor's way over its feet, in our size
      const hip = V((hs.x - cx) * k0, (hs.y - cy) * k0, (hs.z - cz) * k0 + mj('foot_l').z + LIFT), off = hip.clone().sub(myHip.clone().sub(mj('pelvis')).applyQuaternion(q[at('pelvis')])), leg = {};
      const solve = (drop) => { let worst = 0; for (const s of ['_l', '_r']) { const F = feet[s], h = off.clone().add(mj('thigh' + s).clone().sub(mj('pelvis')).applyQuaternion(q[at('pelvis')])), an = V((F.x - cx) * k0, (F.y - cy) * k0, mj('foot' + s).z + LIFT); h.z -= drop; leg[s] = { h, an, D: h.distanceTo(an), yaw: F.yaw }; worst = Math.max(worst, leg[s].D); } return worst; };
      let drop = 0; for (let i = 0; i < 6; i++) { const e = solve(drop) - (L1 + L2) * 0.9985; if (e <= 0) break; drop += e * 1.05 + 1e-4; } off.z -= drop;
      for (const s of ['_l', '_r']) { const { h, an, D, yaw } = leg[s], u = an.clone().sub(h).normalize(), pole = fwd.clone().applyAxisAngle(V(0, 0, 1), yaw * 0.8).addScaledVector(V(1, 0, 0), s === '_l' ? 0.12 : -0.12); pole.addScaledVector(u, -pole.dot(u)).normalize(); const co = Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)), knee = h.clone().addScaledVector(u, L1 * co).addScaledVector(pole, L1 * Math.sqrt(Math.max(0, 1 - co * co)));
        const set = (b, d, r0) => q[at(b)].setFromRotationMatrix(legFrame(d, pole).multiply(legFrame(r0, fwd).transpose())); set('thigh' + s, knee.clone().sub(h), dir(mj, 'thigh' + s, 'calf' + s)); set('calf' + s, an.clone().sub(knee), dir(mj, 'calf' + s, 'foot' + s)); q[at('foot' + s)].setFromAxisAngle(V(0, 0, 1), yaw); q[at('ball' + s)].copy(q[at('foot' + s)]); }
      const root = at('pelvis');
      for (const b of order) { const p = rig.parent[b]; if (b === root || p < 0) pos[b] = b === root ? off.clone() : H[b].clone(); else pos[b] = pos[p].clone().add(H[b].clone().sub(H[p]).applyQuaternion(q[p]));
        // bone matrix about its own joint, then from z up to y up: (x, y, z) -> (x, z, -y)
        const m = Mq.makeRotationFromQuaternion(q[b]).elements, t = pos[b].clone().sub(H[b].clone().applyQuaternion(q[b])), o = (P.clips[name].row + f) * N * 12 + b * 12, g = (i, j) => m[j * 4 + i];
        out.set([g(0, 0), g(0, 2), -g(0, 1), t.x, g(2, 0), g(2, 2), -g(2, 1), t.z, -g(1, 0), -g(1, 2), g(1, 1), -t.y], o); }
    });
  }
  const tex = new THREE.DataTexture(out, N * 3, n, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; P.u.tAnim.value = tex; return P;
}
