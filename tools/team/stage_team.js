// tools/stage.html?team=X,Y: football players on their own. At X,Y one (pose=, side=0 home 1 away, num=, tone=, skin=), 4 m east a coach, 8 m an official, 12 m a camera man; 20 m north six of a line, 30 m north every exercise. lite: as on a phone
import * as THREE from 'three';
import { makeTeams } from '../../src/extras/stadium/team.js';
import { installMaterial } from '../../src/materials.js';
import { G } from '../../src/materials.js';
export async function build({ scene, TER, q }) {
  const [X, Y] = q.get('team').split(',').map(Number), YD = .9144, FP = (n, w, h) => [X - w * YD, TER.h(X - w * YD, Y + n * YD) + h, -(Y + n * YD)], S = [-1, 0], n = (m) => m / YD, side = +(q.get('side') || 0);
  const T = await makeTeams({ scene }, { FP, FIELD: 0, un: [0, 1], uw: [-1, 0], lite: q.has('lite'), quality: 'ultra', cast: (put) => { put(side, q.get('pose') || 'hips', 0, 0, S, { tidy: true, num: +(q.get('num') || 25), ph: +(q.get('ph') || .3) }); put(3, 'hips', 0, n(-4), S, { tidy: true }); put(2, 'hips', 0, n(-8), S, { tidy: true }); put(5, 'catch', 0, n(-12), S, { tidy: true }); for (let i = 0; i < 6; i++) put(0, 'three', n(20), n(-i * 1.35), S, { tidy: true, big: true, num: 60 + i * 3, ph: .2 });
    ['hips', 'stance', 'jog', 'walk', 'throw', 'catch', 'toes', 'sit', 'jack', 'lunge', 'kick', 'three'].forEach((p, i) => { put(i % 2, p, n(30), n(-i * 1.9), S, { tidy: true, num: 7 + i * 7, ph: .37 }); put(1 - i % 2, p, n(33), n(-i * 1.9), S, { tidy: true, num: 11 + i * 6, ph: .02 }); }); } });
  const first = T.list[0]; for (const k of ['tone', 'skin']) if (q.has(k)) first[k] = +q.get(k); if (q.has('coach')) T.list[1].tone = +q.get('coach');
  scene.traverse((o) => { if (o.material?.isMeshStandardMaterial) installMaterial(o.material, null); }); if (q.has('t')) G.time.value = +q.get('t'); return T;
}
