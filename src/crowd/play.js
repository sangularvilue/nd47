// The ball and the bean bags in the air. Two players stand half a clip apart (acts.js: toss, SYNC), so the ball that leaves one hand at a quarter of the
// four seconds reaches the other's hands as they close. The hands are read from the packed clips once; in the air it is a throw like any other.
import * as THREE from 'three';
const HANDS = { L: 9, R: 27 }, G = 9.81, OUT = 0.25, IN = 0.475, BAG = [0.47, 0.625];
function handTrack(kit, avatar, clip) { // middle of the palm over the clip, metres on the figure
  const A = kit.avatars[avatar], c = A?.anim.clips[clip]; if (!c) return null; const T = A.anim.tex.image, D = T.data, bind = {}, P = A.attrs.position, J = A.attrs.aJ, W = A.attrs.aW, K = A.attrs.aK, read = (r, b, p) => { const o = (r * T.width + b * 3) * 4; return [0, 4, 8].map((k) => D[o + k] * p[0] + D[o + k + 1] * p[1] + D[o + k + 2] * p[2] + D[o + k + 3]); };
  for (const [s, b] of Object.entries(HANDS)) { const m = [0, 0, 0]; let n = 0; for (let i = 0; i < P.count; i++) if (J.getX(i) === b && K.getX(i) < 0.5 && W.array[i * 4] > 200) { m[0] += P.getX(i); m[1] += P.getY(i); m[2] += P.getZ(i); n++; } bind[s] = m.map((v) => v / Math.max(1, n)); }
  return { T: c.frames / c.fps, at(u, o) { const f = (((u % 1) + 1) % 1) * c.frames, a = Math.floor(f) % c.frames, b = (a + 1) % c.frames, t = f - Math.floor(f); for (const s of ['L', 'R']) { const p = read(c.row + a, HANDS[s], bind[s]), q = read(c.row + b, HANDS[s], bind[s]); o[s] = p.map((v, i) => v + (q[i] - v) * t); } return o; } };
}
// games: { a: [x, y, z, h], b: [x, y, z, h] } for a football, { a, to: [x, height, z world] } for a bag that player a throws; phase 0..1 of a (b is half a clip later)
export function makePlay(kit, scene, games) {
  const names = Object.keys(kit.avatars), nm = names.find((n) => /^Male_Adult/.test(n)); if (!games.length || !nm) return { update() {}, count: 0 };
  const ball = handTrack(kit, nm, 'toss'), bag = handTrack(kit, nm, 'bag'), balls = games.filter((g) => g.b && ball), bags = games.filter((g) => g.to && bag);
  const lathe = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * 2 - 1; return new THREE.Vector2(0.084 * Math.pow(Math.max(0, 1 - t * t), 0.72), t * 0.139); }), 14), mk = (g, c, n) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.62 }), n); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const mb = balls.length ? mk(lathe, 0x4a2413, balls.length) : null, mg = bags.length ? mk(new THREE.BoxGeometry(0.15, 0.035, 0.15), 0x7a1f22, bags.length) : null;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), hs = {}, spin = new THREE.Quaternion(), wrap = (u) => ((u % 1) + 1) % 1;
  const world = (who, h, o) => { const c = Math.cos(who[3]), s = Math.sin(who[3]); return o.set(who[0] + h[0] * c + h[2] * s, who[2] + h[1], -who[1] - h[0] * s + h[2] * c); }, mid = (tr, who, u, o) => { tr.at(u, hs); return world(who, [(hs.L[0] + hs.R[0]) / 2, (hs.L[1] + hs.R[1]) / 2, (hs.L[2] + hs.R[2]) / 2 + 0.04], o); }, right = (tr, who, u, o) => { tr.at(u, hs); return world(who, hs.R, o); };
  const fly = (T, u) => { d.subVectors(B, A).multiplyScalar(1 / T); d.y += G * T / 2; const t = u * T; p.copy(A).addScaledVector(d, t); p.y -= G * t * t / 2; d.y -= G * t; d.normalize(); };
  return { count: balls.length, bags: bags.length, update(time, cam) {
    if (mb) { let n = 0; for (const g of balls) { if ((g.a[0] - cam.x) ** 2 + (g.a[1] + cam.z) ** 2 > 90000) continue; const u0 = wrap(time / ball.T + g.phase), second = u0 >= 0.5, u = second ? u0 - 0.5 : u0, one = second ? g.b : g.a, two = second ? g.a : g.b; // one has the ball and throws, two catches
      if (u < OUT) { const hold = Math.min(1, Math.max(0, (u - 0.06) / 0.08)); mid(ball, one, u, A); right(ball, one, u, B); p.lerpVectors(A, B, hold); d.set(Math.sin(one[3]), 0.35 * hold, Math.cos(one[3])).normalize(); }
      else if (u < IN) { right(ball, one, OUT, A); mid(ball, two, IN - 0.5, B); fly((IN - OUT) * ball.T, (u - OUT) / (IN - OUT)); }
      else { mid(ball, two, u - 0.5, p); d.set(Math.sin(two[3]), 0.2, Math.cos(two[3])).normalize(); }
      Q.setFromUnitVectors(up, d).multiply(spin.setFromAxisAngle(up, u > OUT && u < IN ? time * 38 : 0)); mb.setMatrixAt(n++, M.compose(p, Q, S)); } mb.count = n; mb.visible = n > 0; mb.instanceMatrix.needsUpdate = true; }
    if (mg) { let n = 0; for (const g of bags) { if ((g.a[0] - cam.x) ** 2 + (g.a[1] + cam.z) ** 2 > 22500) continue; const u = wrap(time / bag.T + g.phase); B.fromArray(g.to); if (u < BAG[0]) { right(bag, g.a, u, p); Q.setFromAxisAngle(up, g.a[3]); } else if (u < BAG[1]) { right(bag, g.a, BAG[0], A); fly((BAG[1] - BAG[0]) * bag.T, (u - BAG[0]) / (BAG[1] - BAG[0])); Q.setFromAxisAngle(up, time * 6); } else if (u < 0.93) { p.copy(B); Q.setFromAxisAngle(up, g.phase * 9); } else continue; mg.setMatrixAt(n++, M.compose(p, Q, S)); } mg.count = n; mg.visible = n > 0; mg.instanceMatrix.needsUpdate = true; }
  } };
}
