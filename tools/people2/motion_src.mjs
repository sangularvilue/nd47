// Step 1 of the motion for the kit people: the campus clips (assets/people/anim_*.bin) and a few captures that begin or end a walk or turn, all
// Microsoft Rocketbox (MIT) or 100STYLE (CC BY), as plain joint places and turns from the bind pose. Read by motion_fit.py.
//   node motion_src.mjs <folder with av/ and an/ (see tools/people)> <folder with turn_*.glb> <out folder>
import fs from 'node:fs';
import * as THREE from 'three';
import { Rig, fbx, spin, stride, plant, V, BONES } from '../people/motion.mjs';
const [SRC, TURN, OUT] = process.argv.slice(2), HERE = new URL('../../assets/people/', import.meta.url);
const LOOPS = (m) => ({ walk_neutral: m ? 'walk_neutral_02' : 'walk_neutral_01', walk_calm: m ? 'walk_neutral_01' : 'walk_neutral_03', walk_stroll: 'walk_stroll_01', walk_brisk: 'walk_fast_01', walk_slow: 'walk_slow_01', walk_easy: m ? 'walk_neutral_03' : 'walk_neutral_02', walk_carry: 'walk_carry',
  talk_a: 'gestic_talk_neutral_01', talk_b: 'gestic_talk_neutral_02', talk_c: 'gestic_talk_relaxed_01', talk_d: 'gestic_talk_excited_01', listen_a: 'gestic_listen_neutral_01', listen_b: 'gestic_listen_relaxed_01', laugh: 'gestic_laugh_low',
  idle_a: 'idle_neutral_01', idle_b: 'idle_neutral_02', idle_c: 'idle_waiting_01', idle_d: 'idle_look_around_01', sit_a: 'sit_chair_idle_neutral_01', sit_b: 'sit_chair_idle_relaxed_01', cheer_a: 'cheer_01', cheer_b: 'cheer_03', clap: 'claphands_01' });
for (const sex of ['m', 'f']) {
  const rig = new Rig(`${SRC}/av/${sex === 'm' ? 'Male' : 'Female'}_Adult_01.glb`), B = rig.bones, D = [], clips = {}; let at = 0;
  const put = (name, F, o) => { clips[name] = { at, n: F.length, ...o }; at += F.length; for (const f of F) f.forEach(([p, q]) => D.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w)); };
  const b = fs.readFileSync(new URL(`anim_${sex}.bin`, HERE)), n = b.readUInt32LE(0), H = JSON.parse(b.subarray(4, 4 + n)), I = new Int16Array(b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + b.length)), bi = rig.inv && B.map((_, k) => { const m = rig.inv[k].clone().invert(), t = V(), q = new THREE.Quaternion(), s = V(); m.decompose(t, q, s); return { t, q }; });
  for (const [to, from] of Object.entries(LOOPS(sex === 'm'))) { const c = H.clips.find((x) => x.name === `${sex}_${from}`); if (!c) throw new Error(from); const F = [];
    for (let f = 0; f < c.frames; f++) F.push(B.map((_, k) => { const o = ((c.row + f) * B.length + k) * 7, q = new THREE.Quaternion(I[o] / 32767, I[o + 1] / 32767, I[o + 2] / 32767, I[o + 3] / 32767).normalize(), p = bi[k].t.clone().applyQuaternion(q).add(V(I[o + 4] / 8191, I[o + 5] / 8191, I[o + 6] / 8191)); return [p, q.clone().multiply(bi[k].q).multiply(rig.bindQ[B[k]].clone().invert()).normalize()]; }));
    put(to, F, { fps: c.fps, speed: c.speed || 0, loop: 1, strides: c.strides || (c.speed ? 1 : 0) }); }
  // more of the relaxed walks, only as material for the long stroll of two friends (motion_fit.py, pal)
  for (const [to, file] of [['mat_slow', 'walk_slow_02'], ['mat_cool', 'walk_cool_01'], ['mat_easy', sex === 'm' ? 'walk_stroll_01' : 'walk_neutral_04']]) { const c = plant(rig, stride(rig, fbx(rig, `${SRC}/an/${sex}_${file}.glb`), { cyc: true })); put(to, c.P.map((p) => { const k = rig.fk(p); return B.map((i) => [k.P[i], k.R[i].clone().multiply(rig.bindQ[i].clone().invert())]); }), { fps: c.fps, speed: c.speed, loop: 1, strides: 1 }); console.log(sex, to, c.P.length, c.speed.toFixed(2)); }
  // what begins and ends: walked as filmed, first frame at the origin facing +z
  for (const [to, file] of [['start', `${SRC}/an/${sex}_walk_start.glb`], ['stop', `${SRC}/an/${sex}_walk_stop.glb`], ['turn_l', `${TURN}/${sex}_turn_left_90.glb`], ['turn_r', `${TURN}/${sex}_turn_right_90.glb`]]) {
    const c = fbx(rig, file), N = Math.floor(c.end * 30), F = []; const face = (x) => { const k = rig.fk(c.at(x)), h = k.P[rig.of['L Thigh']].clone().sub(k.P[rig.of['R Thigh']]); return Math.atan2(h.z, h.x); }, yaw = face(0), o = V(); for (let f = 0; f <= N; f++) { const p = spin(rig, c.at(f / 30), yaw); if (!f) o.set(p.t.x, 0, p.t.z); p.t.sub(o); const k = rig.fk(p); F.push(B.map((i) => [k.P[i], k.R[i].clone().multiply(rig.bindQ[i].clone().invert())])); }
    const h = F.at(-1), a = h[0][0]; console.log(sex, to, N + 1, 'frames, ends at', a.x.toFixed(2), a.z.toFixed(2)); put(to, F, { fps: 30, speed: 0, loop: 0, strides: 0 }); }
  fs.writeFileSync(`${OUT}/src_${sex}.json`, JSON.stringify({ bones: BONES.map((x) => x.replace('Bip01 ', '')), bind: B.map((i) => rig.bindP[i].toArray()), feet: rig.feet.map((f) => [f.heel.toArray(), f.ball.toArray()]), footQ: rig.feet.map((f) => rig.bindQ[f.foot].toArray()), clips })); fs.writeFileSync(`${OUT}/src_${sex}.f32`, Buffer.from(Float32Array.from(D).buffer)); console.log(sex, at, 'frames');
}
