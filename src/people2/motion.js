// Motion for the kit people (kit.js): captured clips on our own skeleton (tools/people2/motion_*), the folds of the clothes for poses they were never
// draped in, and a mover that starts, stops and turns with planted feet.
//   const R = await loadRig('man'); await addMotion(R, ['skin', 'jeans', 'hoodie', ...]);   // before makeCast; every garment the people of this build wear
//   R.H.clips then also has walk_neutral walk_stroll walk_brisk walk_pockets walk_phone walk_cup walk_carry, talk_a-d, listen_a-b, laugh, idle_a-d,
//   pal (a stroll of 11 strides, 13 s, no two steps alike; his left hand in the pouch, her right one round a cup), sit_a-b, cheer_a-b, clap, start, stop, turn_l, turn_r.  Everybody who stands does so on the same two feet: standing clips fade into each other without a foot moving.
//   st_a-f: 20 s of standing about, weight on one leg, now and then on the other: a thumb-side pocket, b arms folded, c cup, d phone, e hand on hip, f both hands in pockets (his: the pouch of a hoodie).
//   say_a-c, ha_a-c: speaking with the free hand and laughing (4.2 s, from t = 0) on the same feet as st_a-c, so each fades into its own letter. mixStances(people) hands them out so that neighbours differ.
//   const mv = makeMover(R, p);  mv.act('talk_a');  mv.go(x, y, 'walk_brisk');  mv.face(heading);  each frame, before cast.update(dt): mv.update(dt)
import * as THREE from 'three';
import { loadGarment } from './kit.js';
const DIR = new URL('../../assets/motion2/', import.meta.url).href;
const read = async (f) => { const r = await fetch(DIR + f); if (!r.ok) throw new Error('motion ' + f + ' ' + r.status); let b = await r.arrayBuffer(); if (new Uint8Array(b, 0, 1)[0] === 0x1f) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const n = new DataView(b).getUint32(0, true); return { H: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), get(k) { const [o, c] = this.H.buf[k]; return new Int16Array(b.slice(4 + n + o, 4 + n + o + c * 2)); } }; };

// which joints shape a garment: [bone, seen from, weight]
const LEGS = [['thigh_l', 'pelvis', 1], ['thigh_r', 'pelvis', 1], ['calf_l', 'thigh_l', 0.8], ['calf_r', 'thigh_r', 0.8], ['spine_2', 'pelvis', 0.6]], TOP = [['spine_3', 'pelvis', 1.2], ['upperarm_l', 'spine_3', 1], ['upperarm_r', 'spine_3', 1], ['lowerarm_l', 'upperarm_l', 0.7], ['lowerarm_r', 'upperarm_r', 0.7], ['thigh_l', 'pelvis', 0.3], ['thigh_r', 'pelvis', 0.3]];
const kindOf = (g) => (/jeans|chino|leggings|sneaker|boot/.test(g) ? LEGS : TOP);
export function poseOf(R, m, frames, feat) { const w = feat.length * 9, o = new Float32Array(frames * w); feat.forEach(([a, b, k], q) => { const i = R.at(a) * 12, j = R.at(b) * 12, s = Math.sqrt(k); if (i < 0 || j < 0) throw new Error('motion: no bone ' + a + ' ' + b); for (let f = 0; f < frames; f++) { const z = f * R.B * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { let v = 0; for (let e = 0; e < 3; e++) v += m[z + j + e * 4 + r] * m[z + i + e * 4 + c]; o[f * w + q * 9 + r * 3 + c] = v * s; } } }); return { o, w }; }
// how much of each draped frame goes into a new one: the frames whose pose is nearest, in positive shares, so cloth is only ever as it was somewhere draped.
// (Folds of a clip left out cannot be guessed from the pose, tried with ridge regression: the error is as large as the folds. A share of real ones at least lies outside the body.)
export function foldWeights(A, n, B, m, size = 0.42) {
  const W = new Float32Array(m * n), d = new Float64Array(n); for (let f = 0; f < m; f++) { let lo = 1e9, s = 0; for (let i = 0; i < n; i++) { let q = 0; for (let c = 0; c < A.w; c++) { const e = B.o[f * A.w + c] - A.o[i * A.w + c]; q += e * e; } d[i] = q; lo = Math.min(lo, q); } for (let i = 0; i < n; i++) s += W[f * n + i] = Math.exp(-(d[i] - lo) / (2 * size * size)); for (let i = 0; i < n; i++) W[f * n + i] /= s; } return W;
}

export async function addMotion(R, garments = []) {
  if (!R.move) R.moving ||= (async () => {
    const A = await read(`move_${R.H.sex}.bin.gz`), { frames: N, bones: B, move } = A.H, F0 = R.F; if (B !== R.B) throw new Error('motion: other skeleton'); const q = A.get('q'), t = A.get('t'), ft = A.get('feet'), sum = (a, c) => { for (let k = 0; k < c * B; k++) for (let f = 1; f < N; f++) a[k * N + f] += a[k * N + f - 1]; }; sum(q, 4); sum(t, 3);
    const m = new Float32Array((F0 + N) * B * 12), Q = new THREE.Quaternion(), M = new THREE.Matrix4(); m.set(R.m); for (let f = 0; f < N; f++) for (let b = 0; b < B; b++) { const g = (a, c) => a[(c * B + b) * N + f]; Q.set(g(q, 0), g(q, 1), g(q, 2), g(q, 3)).normalize(); const e = M.makeRotationFromQuaternion(Q).elements, o = ((F0 + f) * B + b) * 12; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[o + i * 4 + j] = e[j * 4 + i]; m[o + i * 4 + 3] = g(t, i) * 1e-4; } }
    const feet = new Float32Array(2 * (F0 + N) * 3); for (let a = 0; a < 2; a++) { feet.set(R.feet.subarray(a * F0 * 3, (a + 1) * F0 * 3), a * (F0 + N) * 3); for (let i = 0; i < N * 3; i++) feet[(a * (F0 + N) + F0) * 3 + i] = ft[a * N * 3 + i] / 2000; }
    const old = { F: F0, m: R.m }, W = new Map(); R.foldW = (feat) => { if (!W.has(feat)) W.set(feat, foldWeights(poseOf(R, old.m, F0, feat), F0, poseOf(R, m.subarray(F0 * B * 12), N, feat), N)); return W.get(feat); };
    R.F0 = F0; R.F = F0 + N; R.m = m; R.feet = feet; R.H.clips = { ...R.H.clips }; for (const c in move) { const k = move[c]; k.sec = k.n / k.fps; R.H.clips[c] = [F0 + k.o, k.n, k.sec]; } R.move = move;
  })(); await R.moving;
  for (const g of garments) { const X = await loadGarment(R, g); if (X.moved) continue; X.moved = true; const W = R.foldW(kindOf(g)), F0 = R.F0, F = R.F, co = new Float32Array(X.S * F); for (let s = 0; s < X.S; s++) { const a = X.co.subarray(s * F0, (s + 1) * F0); let lo = 1e9, hi = -1e9; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } co.set(a, s * F); for (let f = 0; f < F - F0; f++) { let v = 0; for (let i = 0; i < F0; i++) v += W[f * F0 + i] * a[i]; co[s * F + F0 + f] = Math.min(hi, Math.max(lo, v)); } } X.co = co; }
  return R;
}

const wrap = (a) => a - Math.round(a / 6.283185307) * 6.283185307, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// A person who gets about. p: a member of the list given to makeCast (x, y, h, clip, t). Only clips that begin and end where the next one stands follow each other, so no foot slides
export function makeMover(R, p, { idle = 'idle_a', rate = 1 } = {}) {
  const M = R.move, s = p.height || 1, S = { mode: 'stand', rest: idle, goal: null, style: 'walk_neutral', turn: 0, x0: 0, y0: 0, h0: 0, scale: 1, end: null }; let sync = false;
  const to = (clip, t, fade = 0.4) => { if (p.clip === clip) { p.t = t; return; } p.from = p.clip; p.tFrom = p.t; p.fade = fade ? 1 - fade / 0.5 : 1; p.clip = clip; p.t = t; };
  const once = (clip, mode) => { S.mode = mode; to(clip, 0, 0.35); S.x0 = p.x; S.y0 = p.y; S.h0 = p.h; }, at = (a, c, t) => { const f = clamp(t * c.fps, 0, c.n - 1), i = Math.floor(f), j = Math.min(i + 1, c.n - 1); return a[i] + (a[j] - a[i]) * (f - i); };
  const want = () => (S.goal ? Math.atan2(S.goal.x - p.x, -(S.goal.y - p.y)) : S.end ?? p.h), far = () => (S.goal ? Math.hypot(S.goal.x - p.x, S.goal.y - p.y) : 0), stopLen = M.stop.go.at(-1) * s;
  const place = (c) => { const d = at(c.go, c, p.t) * s; p.x = S.x0 + Math.sin(S.h0) * d; p.y = S.y0 - Math.cos(S.h0) * d; p.h = S.h0 + at(c.yaw, c, p.t) * S.scale; };
  return { S,
    act(clip) { S.rest = clip; if (S.mode === 'stand') to(clip, (p.t * 0.37) % M[clip].sec, 0.5); },
    go(x, y, style = 'walk_neutral', end = null) { S.goal = { x, y }; S.style = style; S.end = end; },
    face(h) { S.end = h; }, get walking() { return S.mode !== 'stand' && S.mode !== 'turn'; },
    update(dt) { // cast.update() moves p.t on by dt afterwards; here only the difference and the place
      dt *= rate; p.t += dt * (1 - 1 / rate);
      if (S.mode === 'stand') { const dh = wrap(want() - p.h), move = S.goal && far() > stopLen + 0.5; if (S.goal && !move) S.goal = null; if ((move || S.end !== null) && Math.abs(dh) > 0.42) { S.scale = clamp(Math.abs(dh) / 1.5708, 0.5, 1.2); once(dh > 0 ? 'turn_l' : 'turn_r', 'turn'); } else if (move) { once('start', 'start'); } else S.end = S.goal ? S.end : null; return; }
      if (S.mode === 'turn' || S.mode === 'start' || S.mode === 'stop') { const c = M[p.clip], over = p.t - (c.n - 1) / c.fps, done = over >= 0; if (done) p.t = (c.n - 1) / c.fps; place(c); if (S.mode === 'start') S.h0 += clamp(wrap(want() - S.h0), -0.25 * dt, 0.25 * dt);
        if (done) { p.fade = 1; if (S.mode === 'start') { p.clip = 'walk_neutral'; p.t = over; p.x += Math.sin(p.h) * over * M.walk_neutral.speed * s; p.y -= Math.cos(p.h) * over * M.walk_neutral.speed * s; S.mode = 'walk'; sync = false; } else { p.clip = 'idle_a'; p.t = 0; if (S.mode === 'stop') S.goal = null; S.mode = 'stand'; if (S.rest !== 'idle_a' && !S.goal && S.end === null) to(S.rest, 0, 0.5); } } return; }
      // walking: all walks begin with the left heel, so two of them share one phase while they change over
      const c = M[p.clip], n = M.walk_neutral, left = far(), last = left < stopLen + n.speed * n.sec * s * 1.5, u = ((p.t / c.sec) % 1 + 1) % 1, k = p.fade < 1 ? p.fade * p.fade * (3 - 2 * p.fade) : 1, b = p.fade < 1 && M[p.from] ? M[p.from] : null, strides = (q) => Math.max(1, Math.round(q.speed * q.sec / 1.35));
      if (b) { const v = b.speed * (1 - k) + c.speed * k, T = b.sec / strides(b) * (1 - k) + c.sec / strides(c) * k, ph = ((p.t / (c.sec / strides(c))) + dt / T); p.t = ph * (c.sec / strides(c)) - dt; p.tFrom = (ph % strides(b)) * (b.sec / strides(b)); const d = v * s * dt; p.x += Math.sin(p.h) * d; p.y -= Math.cos(p.h) * d; }
      else { const d = c.speed * s * dt; p.x += Math.sin(p.h) * d; p.y -= Math.cos(p.h) * d; const next = ((p.t + dt) / c.sec % 1 + 1) % 1 < u; // a new stride
        if (last && p.clip === 'walk_neutral') { if (next && left < stopLen + n.speed * n.sec * s * 0.5) once('stop', 'stop'), (p.fade = 1), (p.t = 0); }
        else { const w = last ? 'walk_neutral' : S.style; if (p.clip !== w && next) { to(w, 0, 0.5); p.tFrom = 0; } } }
      if (S.goal && left > stopLen * 0.6) p.h += clamp(wrap(want() - p.h), -0.9 * dt, 0.9 * dt); }
  };
}

// who stands how: people { x, y, sex, wear } standing together get different stances and moments, never the one a neighbour within reach has
export function mixStances(P, { seed = 1, reach = 2.2, with: only = 'abcdef' } = {}) {
  let s = seed * 7919 + 11; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, used = {}, got = new Map();
  for (const p of P) { const near = P.filter((q) => got.has(q) && Math.hypot(q.x - p.x, q.y - p.y) < reach).map((q) => got.get(q)), can = [...only].filter((k) => k !== 'f' || p.sex !== 'man' || Object.values(p.wear || {}).includes('hoodie')); const k = can.map((c) => [near.filter((n) => n === c).length * 100 + (used[c] || 0) * (c === 'e' ? 2.5 : c === 'b' ? 1.4 : 1) + rnd() * 1.2, c]).sort((a, b) => a[0] - b[0])[0][1]; got.set(p, k); used[k] = (used[k] || 0) + 1; p.stance = k; p.clip = 'st_' + k; p.t = rnd() * 20; }
  return P;
}
