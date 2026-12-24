// node tools/people/clips.mjs SRC OUT [only]   -> OUT/anim_{m,f,cm,cf}.bin, every clip of the crowd (what each is for: src/crowd/acts.js)
// SRC/an/<m|f>_<clip>.glb  Rocketbox clips (MIT) through FBX2glTF;  SRC/style100/bvh/<Style>_FW.bvh, Frame_Cuts.csv  100STYLE (CC BY 4.0)
// Captured motion as it is: rb(), hold(). Captured legs with captured arms of another clip: over(). Hands placed by hand on captured
// motion (hand in hand, a cooler, a throw, waving cars in): keyed(). Numbers in keyed() are metres on an adult, x to their left, z ahead.
import fs from 'node:fs';
import { Rig, fbx, bvh, stride, hold, plant, check, V, Q, UP, smooth, mod } from './motion.mjs';
import { write } from './lib.mjs';
const [, , SRC, OUT, ONLY] = process.argv; fs.mkdirSync(OUT, { recursive: true });
const CUT = Object.fromEntries(fs.readFileSync(`${SRC}/style100/bvh/Frame_Cuts.csv`, 'utf8').split(/\r?\n/).slice(1).map((l) => l.split(',')).map((c) => [c[0], [+c[7] / 60, +c[8] / 60]]));

function maker(sex, child) {
  const rig = new Rig(`${SRC}/av/${sex === 'm' ? 'Male' : 'Female'}_${child ? 'Child' : 'Adult'}_01.glb`), k = rig.hip / (sex === 'm' ? 0.895 : 0.923), src = (n) => fbx(rig, `${SRC}/an/${sex}_${n}.glb`), rest = src('idle_neutral_01').at(0), of = rig.of;
  const under = (n) => { const r = of[n], l = []; rig.names.forEach((_, i) => { for (let j = i; j >= 0; j = rig.parent[j]) if (j === r) { l.push(i); break; } }); return l; }, ARM = { L: under('L Clavicle'), R: under('R Clavicle') }, HEAD = [of.Neck, of.Head];
  const rb = (n) => stride(rig, src(n), { cyc: true }), still = (n, o) => hold(rig, src(n), o), style = (n, o) => stride(rig, bvh(rig, `${SRC}/style100/bvh/${n}_FW.bvh`, rest), { from: CUT[n][0], to: CUT[n][1], n: 2, ...o });
  // the same strides several times over, for what takes longer than one step
  const times = (C, n, fps = C.fps) => { const F = C.P.length, N = Math.round(F * n * fps / C.fps); return { ...C, strides: n, fps: N / (F * n / C.fps), P: Array.from({ length: N }, (_, i) => { const x = i / N * n * F, a = Math.floor(x); return rig.mix(C.P[a % F], C.P[(a + 1) % F], x - a); }) }; };
  const at = (C, u) => { const x = mod(u, 1) * C.P.length, a = Math.floor(x); return rig.mix(C.P[a % C.P.length], C.P[(a + 1) % C.P.length], x - a); };
  // limbs of clip B on clip A; both are loops and are played once in the same time
  const over = (A, B, nodes, w = 1) => ({ ...A, P: A.P.map((p, f) => { const q = rig.copy(p), b = at(B, f / A.P.length); for (const i of nodes) q.q[i].slerp(b.q[i], w);
    for (const c of CLAV) { const from = p.q[of.Neck].clone().multiply(p.q[c]), to = b.q[of.Neck].clone().multiply(b.q[c]); if (nodes.includes(c)) from.slerp(to, w); q.q[c].copy(q.q[of.Neck].clone().invert().multiply(from)); } return q; }) }), CLAV = [of['L Clavicle'], of['R Clavicle']]; // the collar bones hang on the neck, but a turn of the head must not carry the arms along
  const keys = (K, u) => { let i = 0; while (i < K.length - 1 && K[i + 1][0] <= u) i++; const a = K[i], b = K[i + 1] || [K[0][0] + 1, ...K[0].slice(1)], t = smooth((u - a[0]) / Math.max(1e-6, b[0] - a[0])); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * t); };
  const keyed = (C, fn) => ({ ...C, P: C.P.map((p, f) => { const q = rig.copy(p); fn(q, f / C.P.length, f); return q; }) }), axis = { x: V(1, 0, 0), y: UP, z: V(0, 0, 1) }, turn = (p, n, ax, a) => { const was = n === 'Neck' && p.q[of.Neck].clone(); rig.turn(p, of[n], axis[ax], a); if (was) for (const c of CLAV) p.q[c].premultiply(p.q[of.Neck].clone().invert().multiply(was)); };
  const hand = (p, s, x, y, z, { w = 1, elbow = [s === 'L' ? 0.5 : -0.5, -0.6, -0.6], hold: h = 'free' } = {}) => { const to = V(x, y, z).multiplyScalar(k), F = rig.fk(p); if (w < 1) to.lerp(F.P[of[s + ' Hand']], 1 - w); rig.reach(p, of[s + ' UpperArm'], of[s + ' Forearm'], of[s + ' Hand'], to, { hold: h, pole: elbow && V(...elbow) }); };
  const fist = (p, s, a = 1) => { for (let f = 0; f < 5; f++) for (const n of [`${s} Finger${f}`, `${s} Finger${f}1`]) p.q[of[n]].multiply(Q().setFromAxisAngle(V(0, 0, 1), (f ? 1.0 : 0.3) * a * -1)); };
  // the seated clips were captured on a high stool, and hang in the air. Down to a seat of 0.43 m, soles on the floor, hands still on the thighs they lay on
  const seat = (C, lean = 0.02) => { // `lean`: how far the back tips forward on average, radians; the eyes stay level
    const pitch = (F, a, b) => { const d = F.P[of[b]].clone().sub(F.P[of[a]]); return Math.atan2(d.z, d.y); }, look = (F) => { const z = V(0, 0, 1).applyQuaternion(F.R[of.Head].clone().multiply(rig.bindQ[of.Head].clone().invert())); return Math.atan2(-z.y, Math.hypot(z.x, z.z)); }, avg = (l) => l.reduce((a, b) => a + b, 0) / l.length, F1 = C.P.map((p) => rig.fk(p)), tip = lean - avg(F1.map((F) => pitch(F, 'Pelvis', 'Neck'))); C = keyed(C, (p) => { turn(p, 'Spine', 'x', tip * 0.45); turn(p, 'Spine1', 'x', tip * 0.35); turn(p, 'Spine2', 'x', tip * 0.2); }); const nod = 0.06 - avg(C.P.map((p) => look(rig.fk(p)))); C = keyed(C, (p) => { turn(p, 'Neck', 'x', nod * 0.4); turn(p, 'Head', 'x', nod * 0.6); });
    const F0 = C.P.map((p) => rig.fk(p)), mean = ['L', 'R'].map((s) => { const m = V(); for (const F of F0) m.add(F.P[of[s + ' Foot']]).addScaledVector(F.P[of[s + ' Calf']], 0); return m.multiplyScalar(1 / F0.length); });
    return { ...C, P: C.P.map((p, f) => { const q = rig.copy(p), F = F0[f]; q.t.y = 0.525 * (child ? 0.96 : 1) + (p.t.y - C.P[0].t.y); ['L', 'R'].forEach((s, i) => { const g = i ? -1 : 1, knee = F.P[of[s + ' Calf']], x = Math.max(0.09 * k, Math.min(0.26, g * mean[i].x * 0.6 + g * knee.x * 0.4)) * g, z = Math.max(0.3, Math.min(0.52, mean[i].z + 0.04)) * (child ? 0.85 : 1); rig.reach(q, of[s + ' Thigh'], of[s + ' Calf'], of[s + ' Foot'], V(x, rig.bindP[of[s + ' Foot']].y + 0.004, z), { hold: Q().setFromAxisAngle(UP, g * 0.12).multiply(rig.bindQ[of[s + ' Foot']]), pole: V(g * 0.12, 0.5, 1) }); });
      const G = rig.fk(q); ['L', 'R'].forEach((s) => { const H = F.P[of[s + ' Hand']]; let best = null; for (const t of ['L', 'R']) { const a = F.P[of[t + ' Thigh']], b = F.P[of[t + ' Calf']], d = b.clone().sub(a), u = Math.max(0, Math.min(1, H.clone().sub(a).dot(d) / d.lengthSq())), e = H.distanceTo(a.clone().addScaledVector(d, u)); if (!best || e < best[0]) best = [e, t]; } const near = 1 - smooth((best[0] - 0.16) / 0.14), t = best[1], M = G.R[of[t + ' Thigh']].clone().multiply(F.R[of[t + ' Thigh']].clone().invert()), on = H.clone().sub(F.P[of[t + ' Thigh']]).applyQuaternion(M).add(G.P[of[t + ' Thigh']]), free = H.clone().add(G.P[of.Neck]).sub(F.P[of.Neck]); rig.reach(q, of[s + ' UpperArm'], of[s + ' Forearm'], of[s + ' Hand'], free.lerp(on, near), { hold: 'free' }); }); return q; }) }; };
  const calm = (C, s, w) => over(C, { P: [rest] }, ARM[s], w); // an arm that hardly swings
  // weight on one leg (g 1: the left): hips over it and tilted, chest leaning back the other way, the free knee loose and its foot turned out. Eases and returns a little
  const rested = (C, g, much = 1) => { const F0 = C.P.map((p) => rig.fk(p)), foot = (s) => { const m = V(); for (const F of F0) m.add(F.P[of[s + ' Foot']]); return m.multiplyScalar(1 / F0.length); }, X = { L: foot('L'), R: foot('R') };
    return keyed(C, (p, u, f) => { const w = much * (0.88 + 0.12 * Math.sin(u * 6.283)); p.t.x += g * 0.05 * k * w; p.t.y -= 0.012 * k * w; turn(p, 'Pelvis', 'z', g * 0.085 * w); turn(p, 'Spine1', 'z', -g * 0.075 * w); turn(p, 'Spine2', 'z', -g * 0.055 * w); turn(p, 'Neck', 'z', g * 0.03 * w);
      for (const s of ['L', 'R']) { const h = s === 'L' ? 1 : -1, free = h !== g, y = rig.bindP[of[s + ' Foot']].y; rig.reach(p, of[s + ' Thigh'], of[s + ' Calf'], of[s + ' Foot'], V(X[s].x + (free ? h * 0.035 * k : 0), y, X[s].z + (free ? 0.075 * k : 0)), { hold: Q().setFromAxisAngle(UP, h * (free ? 0.42 : 0.14)).multiply(rig.bindQ[of[s + ' Foot']]), pole: V(h * (free ? 0.35 : 0.12), 0, 1) }); } }); };
  const list = {}, add = (n, f, o = {}) => { if (!ONLY || n.includes(ONLY)) list[n] = [f, o]; };

  // ---- walks. One stride is 30 to 50 frames
  if (!child) for (const n of ['walk_neutral_01', 'walk_neutral_02', 'walk_neutral_03', 'walk_slow_01', 'walk_slow_02', 'walk_stroll_01', 'walk_fast_01', 'walk_cool_01', ...(sex === 'f' ? ['walk_neutral_04', 'walk_fast_03'] : [])]) add(n, () => rb(n));
  else for (const n of ['walk_neutral_01', 'walk_neutral_02', 'walk_slow_02', 'walk_fast_01']) add(n, () => rb(n));
  const N1 = 'walk_neutral_01', N2 = 'walk_neutral_02', SL = 'walk_slow_02', ST = 'walk_stroll_01';
  if (!child) {
    add('walk_pockets', () => over(times(rb(sex === 'm' ? N1 : 'walk_neutral_03'), 2), style('HandsInPockets'), [...ARM.L, ...ARM.R]));
    add('walk_elated', () => over(times(rb(N2), 2), style('Elated'), [...ARM.L, ...ARM.R, ...HEAD]));
    add('walk_proud', () => over(times(rb('walk_neutral_03'), 2), style('Proud'), [of.Spine1, of.Spine2, ...ARM.L, ...ARM.R, ...HEAD]));
    add('walk_behind', () => over(times(rb(SL), 2), style('ArmsBehindBack'), [...ARM.L, ...ARM.R]));
    add('walk_old_01', () => keyed(over(rb(SL), style('Old', { n: 1 }), [...ARM.L, ...ARM.R], 0.55), (p) => { turn(p, 'Spine1', 'x', 0.10); turn(p, 'Spine2', 'x', 0.14); turn(p, 'Neck', 'x', -0.1); turn(p, 'Head', 'x', -0.08); }));
    add('walk_old_02', () => keyed(over(rb('walk_slow_01'), style('Old', { n: 1 }), [...ARM.L, ...ARM.R], 0.3), (p) => { turn(p, 'Spine1', 'x', 0.07); turn(p, 'Spine2', 'x', 0.10); turn(p, 'Neck', 'x', -0.08); }));
    // whole captured walks of other people: length of step, hips, arms and all
    for (const [n, s] of [['plain', 'Neutral'], ...(sex === 'f' ? [['brisk', 'Rushed']] : [])]) add('walk_' + n, () => style(s)); add('walk_heavy', () => over(style('Heavyset'), rb(ST), [...ARM.L, ...ARM.R], 0.75));
    if (fs.existsSync(`${SRC}/an/${sex}_walk_stroll_02.glb`)) add('walk_stroll_02', () => rb('walk_stroll_02'));
    add('walk_fold', () => over(times(rb('walk_neutral_03'), 2), style('ArmsFolded'), [...ARM.L, ...ARM.R]));
    add('walk_pocketL', () => over(times(rb(N2), 2), style('HandsInPockets'), ARM.L)); add('walk_pocketR', () => over(times(rb(ST), 2), style('HandsInPockets'), ARM.R));
    add('walk_strap', () => keyed(rb(sex === 'm' ? N2 : N1), (p, u) => { fist(p, 'R', 0.8); hand(p, 'R', -0.13, 1.27 + 0.006 * Math.cos(u * 12.57), 0.16, { elbow: [-0.55, -1, -0.1] }); }));
    add('walk_call', () => over(times(rb(sex === 'm' ? N1 : 'walk_neutral_03'), 3), style('OnPhoneRight', { n: 3 }), [...ARM.R, ...HEAD]));
    add('walk_text', () => { const T = still('cell_phone_textmessage', { len: 7, fps: 20 }); return over(over(times(rb(sex === 'm' ? N1 : 'walk_neutral_03'), 5, 20), T, [...ARM.R, ...HEAD]), T, ARM.L, 0.15); }, { fps: 20 });
    const talk = (C, clip, s, w = 0.8) => { const T = still(clip, { len: 6, fps: 20 }), n = 6; let A = over(times(C, n, 20), T, ARM[s], w); A = over(A, T, ARM[s === 'L' ? 'R' : 'L'], 0.35); const g = s === 'L' ? 1 : -1; // the chest turns to the companion on side s, and ahead again; the head is turned by src/crowd/gaze.js
      return keyed(A, (p, u) => { const [a] = keys([[0, 0.55], [0.1, 0.62], [0.3, 0.6], [0.38, 0.05], [0.55, 0.0], [0.63, 0.5], [0.8, 0.58], [0.9, 0.15]], u); turn(p, 'Spine2', 'y', g * a * 0.18); }); };
    add('walk_talkL', () => talk(rb(sex === 'm' ? N1 : 'walk_neutral_03'), 'gestic_talk_neutral_01', 'L'), { fps: 20 }); add('walk_talkR', () => talk(rb(sex === 'm' ? N1 : 'walk_neutral_03'), 'gestic_talk_relaxed_01', 'R'), { fps: 20 });
    add('walk_hearL', () => talk(rb(SL), 'gestic_listen_relaxed_01', 'L', 0.35), { fps: 20 }); add('walk_hearR', () => talk(rb(SL), 'gestic_laugh_low', 'R', 0.35), { fps: 20 });
    // hand in hand: the joined hands travel at an even pace, so two people of different step still hold on
    for (const s of ['L', 'R']) { const g = s === 'L' ? 1 : -1; add('walk_hand' + s, () => keyed(rb(sex === 'm' ? N1 : 'walk_neutral_03'), (p) => { fist(p, s, 0.6); hand(p, s, g * 0.33, 0.80 / k, 0.03); })); add('walk_kid' + s, () => keyed(rb(SL), (p) => { fist(p, s, 0.6); hand(p, s, g * 0.33, 0.84 / k, 0.05); })); }
    add('walk_carry', () => keyed(calm(calm(rb(sex === 'm' ? N1 : SL), 'R', 1), 'L', 0.3), (p, u) => { turn(p, 'Spine1', 'z', -0.05); turn(p, 'Spine2', 'z', -0.05); fist(p, 'R'); hand(p, 'R', -0.33, 0.735 + 0.006 * Math.cos(u * 12.57), 0.03 + 0.02 * Math.sin(u * 6.283)); }));
    add('walk_box', () => keyed(rb(SL), (p, u) => { turn(p, 'Spine1', 'x', -0.05); const b = 0.008 * Math.cos(u * 12.57); fist(p, 'R', 0.4); fist(p, 'L', 0.4); hand(p, 'R', -0.2, 1.06 + b, 0.3); hand(p, 'L', 0.2, 1.06 + b, 0.3); }));
    add('walk_wave', () => over(times(rb(N1), 4, 20), style('Waving', { n: 4 }), [...ARM.L, ...ARM.R, ...HEAD]), { fps: 20 });
  } else {
    add('walk_skip', () => style('Skip', { n: 1 })); add('walk_elated', () => over(times(rb(N2), 2), style('Elated'), [...ARM.L, ...ARM.R]));
    for (const s of ['L', 'R']) { const g = s === 'L' ? 1 : -1; add('walk_kid' + s, () => keyed(rb(N2), (p) => { fist(p, s, 0.5); hand(p, s, g * 0.33 / k, 0.84 / k, 0.05 / k, { elbow: [g * 0.25, -1, -0.35] }); })); }
  }

  // ---- staying where they are. Calm things need no more than 12 frames a second: the body is blended between frames
  const S = child ? [['idle_neutral_01', 8], ['idle_look_around_01', 8], ['gestic_listen_relaxed_01', 9], ['gestic_laugh_low', 8], ['cheer_01', 6, 20], ['claphands_01', 4, 20], ['wave_01', 5, 15], ['sit_chair_idle_neutral_01', 8]]
    : [['idle_neutral_01', 8], ['idle_neutral_02', 8], ['idle_neutral_03', 8], ['idle_neutral_05', 8], ['idle_neutral_06', 8], ['idle_look_around_01', 8], ['idle_waiting_01', 9], ['idle_waiting_02', 9], ['idle_touch_face_01', 7], ['idle_scratch_head_01', 7],
      ['gestic_talk_relaxed_01', 10], ['gestic_talk_neutral_01', 10], ['gestic_talk_neutral_02', 10], ['gestic_talk_excited_01', 8, 15], ['gestic_talk_cool', 8], ['gestic_listen_relaxed_01', 9], ['gestic_listen_neutral_01', 9], ['gestic_laugh_low', 8], ['gestic_laugh_loud', 7, 15],
      ['drink_idle', 8], ['drink_drinking', 9], ['cell_phone_textmessage', 9], ['cell_phone_talk_01', 9], ['take_picture', 9], ['wave_01', 5, 15],
      ['sit_chair_idle_neutral_01', 8], ['sit_chair_idle_relaxed_01', 9], ['sit_chair_idle_neutral_02', 8], ['sit_chair_idle_look_around', 8], ['sit_chair_idle_waiting_01', 8],
      ['cheer_01', 5, 20], ['cheer_02', 5, 20], ['cheer_03', 5, 20], ['cheer_04', 5, 20], ['cheer_05', 5, 20], ['claphands_01', 4, 20], ['claphands_02', 4, 20]];
  for (const [n, len, fps = 12] of S) if (fs.existsSync(`${SRC}/an/${sex}_${n}.glb`)) add(n, () => (/^sit/.test(n) ? seat(still(n, { len, fps }), { sit_chair_idle_neutral_01: -0.12, sit_chair_idle_relaxed_01: 0.32, sit_chair_idle_neutral_02: -0.08, sit_chair_idle_look_around: 0.04 }[n] ?? 0.12) : still(n, { len, fps })), { sit: /^sit/.test(n) }); else console.log('  no', sex + '_' + n);
  // nobody just stands there with hanging arms: weight on one leg, hands in pockets, folded, on the hip, behind the back, at the strap of a bag
  if (!child) {
    const id = (n) => hold(rig, bvh(rig, `${SRC}/style100/bvh/${n}_ID.bvh`, rest), { len: 10, fps: 12, from: 1 }), arms = (A, n, sides = ['L', 'R']) => over(A, id(n), sides.flatMap((s) => ARM[s])), body = (n, len = 9) => still(n, { len, fps: 12 });
    const hip = (C, s) => { const g = s === 'L' ? 1 : -1; return keyed(C, (p) => { fist(p, s, 0.35); const H = rig.fk(p).P[of.Pelvis]; hand(p, s, g * 0.185 + H.x / k, H.y / k + 0.085, H.z / k + 0.0, { elbow: [g, -0.1, -0.55] }); }); };
    const add2 = (n, f) => add(n, f, { fps: 12 });
    add2('stand_fold', () => arms(rested(body('idle_waiting_01'), 1), 'ArmsFolded')); add2('listen_fold', () => arms(rested(body('gestic_listen_neutral_01'), -1), 'ArmsFolded'));
    add2('stand_pockets', () => arms(rested(body('idle_neutral_02'), -1), 'HandsInPockets')); add2('stand_pockets2', () => arms(rested(body('idle_look_around_01', 7), 1, 0.7), 'HandsInPockets'));
    add2('stand_hip', () => hip(rested(body(sex === 'm' ? 'idle_neutral_03' : 'idle_neutral_06'), 1), 'L')); add2('stand_behind', () => arms(rested(body('idle_neutral_05'), -1, 0.5), 'ArmsBehindBack'));
    add2('stand_strap', () => keyed(arms(rested(body('idle_neutral_01'), 1), 'HandsInPockets', ['L']), (p) => { fist(p, 'R', 0.8); hand(p, 'R', -0.13, 1.27, 0.15, { elbow: [-0.55, -1, -0.1] }); }));
    add2('talk_pocket', () => arms(rested(body('gestic_talk_neutral_02', 10), 1), 'HandsInPockets', ['L'])); add2('talk_hip', () => hip(rested(body('gestic_talk_relaxed_01', 10), -1), 'L'));
    add2('drink_pocket', () => arms(rested(body('drink_drinking'), 1), 'HandsInPockets', ['L'])); add2('drink_rest', () => arms(rested(body('drink_idle', 8), -1), 'HandsInPockets', ['L'])); add2('phone_pocket', () => arms(rested(body('cell_phone_textmessage'), -1), 'HandsInPockets', ['L']));
  }
  // on a blanket: seat on the ground, knees up, soles down. `prop`: leaning back on the left hand; otherwise arms round the knees
  const ground = (C, prop) => keyed(C, (p, u) => {
    const h = 0.115 * k; p.t.y = h; p.t.x = 0; p.t.z = 0; const lean = prop ? -0.30 : 0.16, F = rig.fk(p), now = Math.atan2(F.P[of.Neck].z - F.P[of.Pelvis].z, F.P[of.Neck].y - F.P[of.Pelvis].y), d = lean + 0.02 * Math.sin(u * 6.283) - now; turn(p, 'Pelvis', 'x', d * 0.5); turn(p, 'Spine1', 'x', d * 0.3); turn(p, 'Spine2', 'x', d * 0.2); turn(p, 'Neck', 'x', -(lean - 0.05) * 0.5); turn(p, 'Head', 'x', -(lean - 0.05) * 0.5);
    for (const s of ['L', 'R']) { const g = s === 'L' ? 1 : -1, z = (prop && s === 'R' ? 0.62 : 0.46) * k; rig.reach(p, of[s + ' Thigh'], of[s + ' Calf'], of[s + ' Foot'], V(g * 0.13 * k, rig.bindP[of[s + ' Foot']].y + 0.004, z), { hold: Q().setFromAxisAngle(UP, g * 0.15).multiply(rig.bindQ[of[s + ' Foot']]), pole: V(g * 0.16, 1, 0.25) }); }
    const G = rig.fk(p), kn = G.P[of['R Calf']]; if (prop) { hand(p, 'L', 0.30, 0.115 / k, -0.32, { elbow: [0.5, 0, -1] }); hand(p, 'R', kn.x / k - 0.02, kn.y / k + 0.05, kn.z / k - 0.02 + 0.01 * Math.sin(u * 12.57), { elbow: [-0.8, -0.5, -0.4] }); } else { const m = (G.P[of['L Calf']].y + kn.y) / 2 / k - 0.10, z = Math.max(G.P[of['L Calf']].z, kn.z) / k + 0.06; hand(p, 'L', 0.05, m, z, { elbow: [1, -0.3, -0.2] }); hand(p, 'R', -0.05, m - 0.02, z + 0.015, { elbow: [-1, -0.3, -0.2] }); } });
  add('sit_ground', () => ground(still('idle_neutral_01', { len: 8, fps: 12 }), false), { sit: 1 }); if (!child) add('sit_ground_back', () => ground(still('idle_look_around_01', { len: 8, fps: 12 }), true), { sit: 1 });
  // a bite: the left hand holds a plate before the chest, the right one takes from it and goes to the mouth, twice in nine seconds
  const bite = (C, plate) => keyed(C, (p, u) => { const v = mod(u * 2, 1), up = smooth((v - 0.12) / 0.14) * (1 - smooth((v - 0.42) / 0.16)), chew = 0.25 * (1 - up), F = rig.fk(p), M = V(-0.07 * k, -0.15 * k, 0.16 * k).applyAxisAngle(UP, 0).add(F.P[of.Head]), P = V(...plate).multiplyScalar(k); turn(p, 'Neck', 'x', 0.12 * chew + 0.10 * up); turn(p, 'Head', 'x', 0.35 * chew + 0.05 * up);
    fist(p, 'L', 0.35); fist(p, 'R', 0.7); hand(p, 'L', ...plate, { elbow: [0.7, -0.8, -0.4] }); const A = V(P.x - 0.17 * k, P.y + 0.06 * k, P.z + 0.02), H = A.lerp(M, up); hand(p, 'R', H.x / k, H.y / k, H.z / k, { elbow: [-0.7, -0.7, -0.2] }); });
  if (!child) {
    // a hand that hung down when the clip was captured standing rests on the thigh now
    const lap = (C) => keyed(C, (p) => { for (const s of ['L', 'R']) { const g = s === 'L' ? 1 : -1, H = rig.fk(p).P[of[s + ' Hand']], w = smooth((0.70 - H.y / k) / 0.14); if (w > 0) hand(p, s, g * 0.15, 0.585, 0.27, { w, elbow: [g * 0.7, -0.5, -0.6] }); } });
    const sit = (n, len, fps, nodes) => add('sit_' + n, () => { const T = still({ talk: 'gestic_talk_neutral_01', drink: 'drink_drinking', clap: 'claphands_01', text: 'cell_phone_textmessage' }[n], { len, fps }), B = seat(still('sit_chair_idle_neutral_01', { len: 8, fps }), 0.03); return lap(over({ ...T, P: T.P.map((_, i) => at(B, i / T.P.length)) }, T, nodes)); }, { sit: 1 }); sit('talk', 9, 12, [...ARM.R, of.Head]); sit('drink', 9, 12, [...ARM.R, of.Head]); sit('clap', 4, 20, [...ARM.L, ...ARM.R]); sit('text', 8, 12, [...ARM.R, ...HEAD]);
    // slumped in a camp chair, with and without the drink
    const lean = () => seat(still('sit_chair_idle_neutral_02', { len: 9, fps: 12 }), -0.45); add('sit_lean', lean, { sit: 1 }); add('sit_lean_drink', () => { const T = still('drink_drinking', { len: 9, fps: 12 }), B = lean(); return lap(over({ ...T, P: T.P.map((_, i) => at(B, i / T.P.length)) }, T, [...ARM.R, of.Head])); }, { sit: 1 });
    add('eat', () => bite(still('idle_neutral_02', { len: 9, fps: 12 }), [0.10, 1.08, 0.30])); add('sit_eat', () => bite(seat(still('sit_chair_idle_neutral_01', { len: 9, fps: 12 }), 0.10), [0.08, 0.70, 0.34]), { sit: 1 });
    const long = (n, T, fps) => { const C = still(n, { len: T, fps }), N = Math.round(T * fps); return { ...C, fps, P: Array.from({ length: N }, (_, i) => at(C, i / N)) }; }, base = 'idle_neutral_01', turnAll = (p, a) => { p.q[rig.root].premultiply(Q().setFromAxisAngle(UP, a)); };
    // catch a ball at 0, throw it at 0.25: two players half a clip apart play catch (four seconds; the ball: src/crowd/play.js)
    const TR = [[0, -0.06, 1.28, 0.36], [0.05, -0.06, 1.2, 0.26], [0.12, -0.24, 1.38, 0.06], [0.19, -0.38, 1.62, -0.2], [0.225, -0.36, 1.78, 0.02], [0.25, -0.24, 1.82, 0.42], [0.29, 0.02, 1.35, 0.5], [0.34, 0.1, 0.98, 0.3], [0.45, -0.22, 0.98, 0.12], [0.8, -0.2, 1.02, 0.18], [0.93, -0.1, 1.26, 0.42]], TL = [[0, 0.06, 1.26, 0.36], [0.05, 0.05, 1.18, 0.26], [0.12, 0.05, 1.32, 0.16], [0.19, 0.28, 1.42, 0.42], [0.25, 0.3, 1.1, 0.16], [0.34, 0.26, 0.95, 0.02], [0.45, 0.24, 0.96, 0.1], [0.8, 0.2, 1.02, 0.18], [0.93, 0.1, 1.26, 0.42]];
    add('toss', () => keyed(long(base, 4, 24), (p, u) => { const [y, bend] = keys([[0, 0, 0.04], [0.08, -0.25, 0.02], [0.18, -0.75, -0.08], [0.225, -0.2, -0.04], [0.26, 0.45, 0.12], [0.33, 0.55, 0.2], [0.5, 0.05, 0.05], [0.9, 0, 0.05]], u); turnAll(p, y * 0.35); turn(p, 'Spine1', 'y', y * 0.3); turn(p, 'Spine2', 'y', y * 0.35); turn(p, 'Neck', 'y', -y * 0.7); turn(p, 'Spine1', 'x', bend); fist(p, 'R', 0.35); hand(p, 'R', ...keys(TR, u), { elbow: [-0.8, -0.35 + 0.5 * smooth((u - 0.1) / 0.1) * (1 - smooth((u - 0.27) / 0.1)), -0.35] }); hand(p, 'L', ...keys(TL, u), { elbow: [0.8, -0.6, -0.3] }); }), { fps: 24 });
    // bean bags: a look, a slow swing back, under-arm through to a high hand
    const BR = [[0, -0.2, 0.98, 0.26], [0.2, -0.2, 1.0, 0.28], [0.34, -0.26, 0.8, -0.42], [0.4, -0.24, 0.72, 0.1], [0.45, -0.18, 1.25, 0.52], [0.5, -0.16, 1.5, 0.42], [0.62, -0.2, 1.2, 0.36], [0.72, -0.24, 0.84, 0.05], [0.9, -0.24, 0.86, 0.06]];
    add('bag', () => keyed(long(base, 6, 20), (p, u) => { const [b, y] = keys([[0, 0.05, 0], [0.2, 0.08, 0], [0.34, 0.32, -0.2], [0.42, 0.2, 0], [0.5, 0.05, 0.12], [0.7, 0, 0]], u); turn(p, 'Spine1', 'x', b * 0.6); turn(p, 'Spine2', 'x', b * 0.4); turn(p, 'Spine2', 'y', y); turn(p, 'Neck', 'x', -b * 0.7); fist(p, 'R', 0.5); hand(p, 'R', ...keys(BR, u), { elbow: [-0.7, -0.2, -0.8] }); }), { fps: 20 });
    // waving a car on: the right arm wheels from the elbow, the left shows the way; a rest now and then
    add('direct', () => keyed(long('idle_neutral_03', 6, 20), (p, u) => { const on = smooth(u / 0.08) * (1 - smooth((u - 0.66) / 0.1)), a = u * 6 * 1.25 * 6.2832 / 1.0, L = smooth((u - 0.04) / 0.1) * (1 - smooth((u - 0.7) / 0.1)); hand(p, 'R', -0.4 + 0.13 * Math.cos(a) * -1, 1.45 + 0.17 * Math.sin(a), 0.32 + 0.05 * Math.cos(a), { w: on, elbow: [-0.9, -0.5, 0.1] }); hand(p, 'L', 0.74, 1.34, 0.18, { w: L, elbow: [0.6, -0.7, -0.4] }); turn(p, 'Head', 'y', 0.35 * L * Math.sin(u * 12.6)); }), { fps: 20 });
    // at the grill: tongs in the right hand, turning what lies there, a look up
    const GR = [[0, -0.12, 1.06, 0.42], [0.08, -0.04, 1.0, 0.5], [0.14, 0.02, 1.06, 0.48], [0.22, -0.1, 1.0, 0.52], [0.28, -0.14, 1.07, 0.48], [0.36, -0.2, 1.0, 0.5], [0.42, -0.2, 1.08, 0.44], [0.55, -0.24, 1.12, 0.32], [0.72, -0.24, 1.1, 0.32], [0.85, -0.06, 1.0, 0.5], [0.92, -0.08, 1.07, 0.46]];
    add('grill', () => keyed(long('idle_neutral_03', 9, 12), (p, u) => { const [b] = keys([[0, 1], [0.42, 1], [0.52, 0], [0.75, 0], [0.84, 1]], u); turn(p, 'Spine2', 'x', 0.08 * b); turn(p, 'Neck', 'x', 0.22 * b); turn(p, 'Head', 'x', 0.18 * b); turn(p, 'Head', 'y', 0.5 * (1 - b)); fist(p, 'R', 0.7); hand(p, 'R', ...keys(GR, u), { elbow: [-0.8, -0.6, -0.4] }); }));
  }
  return { rig, list, pre: sex + '_' };
}

for (const [id, sex, child] of [['anim_m', 'm', 0], ['anim_f', 'f', 0], ['anim_cm', 'm', 1], ['anim_cf', 'f', 1]]) {
  const M = maker(sex, child), rows = [], clips = [], S = 8191; let row = 0;
  for (const [n, [f, o]] of Object.entries(M.list)) {
    let C = f(); if (o.sit) C.drop = 0; else C = plant(M.rig, C); const q = check(M.rig, C), T = C.P.length / C.fps; for (const p of C.P) rows.push(M.rig.bake(p));
    const m = { name: M.pre + n, row, frames: C.P.length, fps: +C.fps.toFixed(4), speed: +C.speed.toFixed(3) }; if (C.strides > 1) m.strides = C.strides; clips.push(m); row += C.P.length;
    console.log(id.slice(5).padEnd(3), n.padEnd(26), String(C.P.length).padStart(4), 'fr', T.toFixed(1) + 's', C.speed ? 'v ' + C.speed.toFixed(2) : '      ', `slide ${q.stance} mm  seam ${q.seam}/${q.step} mm  drop ${(C.drop * 1000).toFixed(0)}${q.seam > q.step * 1.25 && q.seam > 12 ? '  <-- SEAM' : ''}${q.stance > 5 ? '  <-- SLIDE' : ''}`);
  }
  const D = new Int16Array(row * M.rig.bones.length * 7); let i = 0, prev = null; for (const r of rows) { r.forEach((b) => { for (let k = 0; k < 4; k++) D[i++] = Math.round(b[k] * 32767); for (let k = 4; k < 7; k++) D[i++] = Math.round(Math.max(-3.99, Math.min(3.99, b[k])) * S); }); prev = r; } void prev;
  write(`${OUT}/${id}.bin`, { bones: M.rig.bones.length, clips }, [D]); console.log(id, clips.length, 'clips', row, 'rows', (D.byteLength / 1e6).toFixed(1), 'MB');
}
