// Sitting for the agent: bends the skeleton after the idle clip has been applied. k 0 standing .. 1 seated.
import * as THREE from 'three';
const Q = new THREE.Quaternion(), P = new THREE.Quaternion(), X = new THREE.Vector3(), HIP = 0.37;
export function poseSeat(agent, k) {
  const u = agent.userData; if (!u.mixer || (!k && !u.seated)) return;
  if (!u.seatBones) { const b = u.seatBones = {}; agent.traverse((o) => { const m = /^Bip01[ _]([LR])[ _](Thigh|Calf|UpperArm|Forearm)$/.exec(o.name); if (m) b[m[1] + m[2]] = o; }); u.seatRoot = u.mixer.getRoot(); u.seatY = u.seatRoot.position.y; }
  u.seated = k > 0; u.seatRoot.position.y = u.seatY - HIP * k; if (!k) return;
  const b = u.seatBones; X.set(1, 0, 0).applyQuaternion(agent.getWorldQuaternion(P));
  const bend = (o, a) => { if (!o) return; o.parent.updateWorldMatrix(true, false); o.parent.getWorldQuaternion(P); Q.setFromAxisAngle(X, a * k); o.quaternion.premultiply(P).premultiply(Q).premultiply(P.invert()); };
  for (const s of ['L', 'R']) { bend(b[s + 'Thigh'], -1.42); bend(b[s + 'Calf'], 1.4); bend(b[s + 'UpperArm'], -0.42); bend(b[s + 'Forearm'], -0.75); }
}
