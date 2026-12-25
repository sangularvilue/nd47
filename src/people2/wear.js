// A rigged face (src/people2/face) on a kit person: neck and chest carry it, the head turns by the clip plus where the person looks; eyes go first, the head follows, lids and brows go along.
//   const W = wearFace(F, R, p, { height, seed });  each frame after cast.update(): W.update(dt, cast, { at: Vector3 | null, off: [yaw, pitch], say: makeSpeech(...).at(t) | null, smile: 0..1, nod: 0..1, laugh: 0..1 })
//   Eye(out) gives the place between the eyes in the world, for the other person to look at.
import * as THREE from 'three';
import { PIVOT } from './face/core.js';
import { patch } from '../materials.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => a - Math.round(a / 6.283185307) * 6.283185307;
// fits a face to a dressed body before its first picture: what lies under the collar is left out (cut: depth below the eyes at the nape, slope: how much higher in front), and the colour is held back a little for a low warm sun
export function fitFace(F, { cut = -0.215, slope = 0.55, wide = 1.2, pale = 0.70 } = {}) {
  const N = F.rig.N, r2g = F.r2g, n = r2g.length, k = new Float32Array(n); for (let v = 0; v < n; v++) { const i = r2g[v] * 3; k[v] = N[i + 1] - cut - wide * Math.max(0, Math.abs(N[i]) - 0.046) - slope * Math.max(0, N[i + 2] + 0.075); } F.geo.setAttribute('aCut', new THREE.BufferAttribute(k, 1));
  for (const m of new Set([].concat(F.mesh.material))) if (m.isMeshPhysicalMaterial) { patch(m, 'worn', (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', () => '#include <common>\nattribute float aCut; varying float vCut;').replace('#include <begin_vertex>', () => '#include <begin_vertex>\nvCut = aCut;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\nvarying float vCut;').replace('#include <lights_fragment_begin>', () => `if (vCut < 0.0) discard; diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, ${pale.toFixed(3)});\n#include <lights_fragment_begin>`); }); m.needsUpdate = true; }
  return F;
}
export function wearFace(F, R, p, { seed = 1, fit = [0, 0, 0], scale = 1, stiff = 38 } = {}) {
  let sd = seed * 7919 + 13; const rnd = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646, J = (n) => new THREE.Vector3(...R.H.joints[R.at(n)]), eye = new THREE.Vector3(...R.H.eye).add(new THREE.Vector3(...fit)), piv = new THREE.Vector3(...PIVOT).multiplyScalar(scale), jh = J('head'), pr = eye.clone().add(piv).sub(jh);
  const S = { yaw: 0, pit: 0, vy: 0, vp: 0, ex: 0, ey: 0, jump: 0, jx: 0, jy: 0, blink: 0.5 + rnd(), t: 0, smile: 0, roll: 0, was: 0 }, C = new THREE.Quaternion(), N = new THREE.Quaternion(), H = new THREE.Quaternion(), G = new THREE.Quaternion(), E = new THREE.Euler(), v = new THREE.Vector3(), tr = new THREE.Vector3(), sc = new THREE.Vector3(), M = new THREE.Matrix4();
  const part = (cast, n, q) => { cast.boneOf(p, n, M).decompose(tr, q, sc); return cast.boneOf(p, n, M); };
  return { S, F, eye: (o = new THREE.Vector3()) => o.copy(F.group.position).addScaledVector(v.set(0, 0, 0), 1), update(dt, cast, { at = null, off = [0, 0], say = null, smile = 0.25, nod = 0, laugh = 0 } = {}) {
    S.t += dt; part(cast, 'spine_3', C); part(cast, 'neck', N); const mh = part(cast, 'head', H).clone(), s = p.height || 1; G.copy(C).slerp(N, 0.6); const at0 = pr.clone().applyMatrix4(mh); F.group.quaternion.copy(G); F.group.scale.setScalar(s * scale); F.group.position.copy(at0).sub(v.copy(piv).multiplyScalar(s).applyQuaternion(G));
    // where to: angles seen from the way the body goes
    let ty = off[0], tp = off[1]; if (at) { v.copy(at).sub(at0); v.y -= 0.105 * s; ty += wrap(Math.atan2(v.x, v.z) - p.h); tp += -Math.atan2(v.y, Math.hypot(v.x, v.z)); } ty = clamp(ty, -1.35, 1.35);
    // the head takes most of a large turn and little of a small one
    const share = clamp(0.35 + 0.45 * Math.abs(ty), 0.35, 0.72), gy = clamp(ty * share, -0.95, 0.95), gp = tp * 0.55 + nod, h = Math.min(dt, 0.05); S.vy += ((gy - S.yaw) * stiff - S.vy * 2 * Math.sqrt(stiff) * 0.92) * h; S.yaw += S.vy * h; S.vp += ((gp - S.pit) * stiff * 1.6 - S.vp * 2 * Math.sqrt(stiff * 1.6)) * h; S.pit += S.vp * h; S.roll += (S.yaw * 0.10 - S.roll) * Math.min(1, dt * 4);
    E.setFromQuaternion(G.clone().invert().multiply(H), 'YXZ'); const hd = say ? say.head : { pitch: 0, yaw: 0, roll: 0 }, hy = E.y + S.yaw + hd.yaw * 0.8, hp = E.x + S.pit + hd.pitch, hr = E.z + S.roll + hd.roll;
    // small jumps while a gaze rests; the eyes hold their target while the head bobs
    if (S.t > S.jump) { S.jump = S.t + 0.35 + 1.1 * rnd(); S.jx = (rnd() - 0.5) * 0.07; S.jy = (rnd() - 0.5) * 0.05; if (Math.abs(ty - S.was) > 0.35 && S.blink > S.t + 0.05) S.blink = S.t; S.was = ty; }
    const body = new THREE.Euler().setFromQuaternion(H, 'YXZ'), ex = clamp(ty + S.jx - S.yaw - hd.yaw * 0.8 - wrap(body.y - p.h), -0.52, 0.52), ey = clamp(tp + S.jy - S.pit - hd.pitch - body.x, -0.3, 0.35), k = 1 - Math.exp(-dt * 34); S.ex += (ex - S.ex) * k; S.ey += (ey - S.ey) * k;
    let b = S.t - S.blink; if (b > 0.26) { S.blink = S.t + (rnd() < 0.14 ? 0.15 : 1.9 + 3.2 * rnd()); b = -1; } const lid = b > 0 ? ss(b / 0.08) * (1 - ss((b - 0.11) / 0.14)) : 0;
    F.reset(); if (say) F.say(say); F.rig.head = [hp, hy, hr]; S.smile += (smile - S.smile) * (1 - Math.exp(-dt * 4)); F.express('calm', 1); F.express('happy', S.smile); if (laugh > 0) { F.express('laughing', laugh * (0.74 + 0.16 * Math.sin(S.t * 27.6) + 0.10 * Math.sin(S.t * 5.1 + seed))); for (const q of ['Left', 'Right']) { F.rig.w['eyeWide' + q] *= 0.3; F.rig.w['eyeSquint' + q] = Math.max(F.rig.w['eyeSquint' + q], 0.45 * laugh); } } const w = F.rig.w, x = S.ex / 0.62, y = S.ey, talk = say ? 1 : 0;
    w.eyeLookOutLeft = Math.max(x, 0); w.eyeLookInLeft = Math.max(-x, 0); w.eyeLookInRight = Math.max(x, 0); w.eyeLookOutRight = Math.max(-x, 0); for (const q of ['Left', 'Right']) { w['eyeLookDown' + q] = Math.max(y, 0) / 0.5; w['eyeLookUp' + q] = Math.max(-y, 0) / 0.44; w['eyeBlink' + q] = Math.max(lid, talk ? 0 : 0); }
    w.browInnerUpLeft = Math.max(w.browInnerUpLeft, 0.10); w.browInnerUpRight = Math.max(w.browInnerUpRight, 0.09); F.update(); } };
}
