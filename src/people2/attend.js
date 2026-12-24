// Body language: whose turn it is to speak, who looks at whom, nods, glances, blinks, and the gesture clips that go with it. The mouth is not here (face rig).
//   const A = makeAttend(n);  attendPatch(head.mat, head.depth, A.tex);   n people; the row of a person is what the head's iA.x holds (kit.js: the place in the cast)
//   A.group([{ row, p, mover?, talk: ['talk_a'], listen: ['listen_a'] }, ...], seed, 'talk' | 'walk');  p: { x, y, h };   each frame: A.update(dt)
//   group.speaker: index of who has the word or -1 in a pause, group.level 0..1: how strongly a phrase is running (for a face rig that has no timing of its own; set group.voice = (i) => 0..1 to be led by one)
import * as THREE from 'three';
import { patch } from '../materials.js';
const rnd = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, wrap = (a) => a - Math.round(a / 6.283185307) * 6.283185307, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function makeAttend(n) {
  const data = new Float32Array(n * 8), tex = new THREE.DataTexture(data, 2, n, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true; const groups = [];
  const group = (who, seed = 1, kind = 'talk') => {
    const r = rnd(seed * 7919 + 17), P = who.map((w, i) => ({ ...w, r: rnd(seed * 131 + i * 977 + 5), nod: 0, yaw: 0, roll: 0, ex: 0, ey: 0, vy: 0, vn: 0, nods: [], blink: 0.6 + r() * 2.5, at: null, till: 0, off: 0, down: 0, held: 0 })), G = { P, speaker: -1, level: 0, voice: null }; let sp = Math.floor(r() * P.length), left = 0, wait = 0.5, run = 0, beat = 0, clock = 0;
    const clip = (p, list) => { if (p.mover && list?.length) p.mover.act(list[Math.floor(p.r() * list.length)]); }, take = (i) => { sp = i; left = 2 + Math.floor(r() * 4); P.forEach((p, k) => clip(p, k === i ? p.talk : p.listen)); };
    const end = () => { P.forEach((p, i) => { if (i === sp) { p.blink = Math.min(p.blink, clock + 0.05); return; } if (p.r() < 0.6) { const d = 0.05 + 0.5 * p.r(), m = 1 + Math.floor(p.r() * 3), a = 0.045 + 0.05 * p.r(); for (let k = 0; k < m; k++) p.nods.push([clock + d + k * 0.36, 0.38, a * (1 - 0.25 * k)]); } }); if (--left <= 0 && P.length > 1) { let q = Math.floor(r() * (P.length - 1)); if (q >= sp) q++; take(q); wait = 0.35 + 0.8 * r(); } else wait = 0.25 + 0.6 * r() * r(); };
    if (kind === 'talk') take(sp);
    G.step = (dt) => { clock += dt;
      if (kind === 'talk') { if (G.voice) { let b = -1, v = 0.05; P.forEach((_, i) => { const e = G.voice(i); if (e > v) { v = e; b = i; } }); if (b >= 0 && b !== sp) { sp = b; P.forEach((p, k) => clip(p, k === b ? p.talk : p.listen)); } if (G.speaker >= 0 && b < 0) end(); G.speaker = b; G.level = b < 0 ? 0 : v; }
        else if (run > 0) { run -= dt; if (run <= 0) end(); } else if ((wait -= dt) <= 0) { run = 0.9 + 2.2 * r(); const p = P[sp]; p.at = null; p.off = (p.r() < 0.5 ? -1 : 1) * (0.18 + 0.2 * p.r()); p.down = 0.05 * p.r(); p.till = clock + 0.4 + 0.7 * p.r(); }
        if (!G.voice) { G.speaker = run > 0 ? sp : -1; G.level = run > 0 ? 1 : 0; } if (G.speaker >= 0 && (beat -= dt) <= 0) { beat = 0.45 + 0.7 * r(); P[sp].nods.push([clock, 0.30, 0.03 + 0.05 * r()]); } }
      P.forEach((p, i) => { const me = i === sp && kind === 'talk';
        if (clock > p.till) { const q = p.r(); p.off = 0; p.down = 0; if (kind === 'walk') { if (p.at || P.length < 2 || q < 0.55) { p.at = null; p.off = (p.r() - 0.5) * (p.r() < 0.3 ? 1.1 : 0.4); p.down = p.r() < 0.35 ? 0.16 : 0.04; p.till = clock + 1.2 + 2.4 * p.r(); } else { p.at = P[(i + 1 + Math.floor(p.r() * (P.length - 1))) % P.length]; p.till = clock + 0.9 + 1.4 * p.r(); } }
          else if (me) { p.at = P[(i + 1 + Math.floor(p.r() * Math.max(1, P.length - 1))) % P.length]; if (q < 0.25) { p.off = (p.r() - 0.5) * 0.7; p.down = 0.08; } p.till = clock + 0.9 + 1.8 * p.r(); } else { p.at = P[sp]; if (q < 0.18) { p.at = null; p.off = (p.r() - 0.5) * 1.2; } p.till = clock + 1 + 2.6 * p.r(); } }
        if (!me && kind === 'talk' && p.at && p.at !== P[sp]) p.at = P[sp]; const o = p.at && p.at !== p ? p.at.p : null, dir = clamp((o ? wrap(Math.atan2(o.x - p.p.x, -(o.y - p.p.y)) - p.p.h) : 0) + p.off, -1.25, 1.25), pit = p.down;
        let nod = pit * 0.6, roll = (kind === 'walk' ? 0.012 : 0.035) * Math.sin(clock * 0.8 + i * 3); for (const q of p.nods) { const u = (clock - q[0]) / q[1]; if (u > 0 && u < 1) nod += q[2] * Math.sin(Math.PI * u) ** 2; } p.nods = p.nods.filter((q) => clock < q[0] + q[1]);
        // eyes jump first, the head follows as on a damped spring and takes about two thirds of the way
        const to = clamp(dir * 0.70, -0.75, 0.75), h = Math.min(dt, 0.05); p.vy += ((to - p.yaw) * 42 - p.vy * 11.5) * h; p.yaw += p.vy * h; p.vn += ((nod - p.nod) * 160 - p.vn * 22) * h; p.nod += p.vn * h; p.roll += (roll + p.yaw * 0.05 - p.roll) * Math.min(1, dt * 4);
        const ex = clamp(dir - p.yaw, -0.45, 0.45); if (Math.abs(ex - p.ex) > 0.07 || clock > p.held) { p.held = clock + 0.3 + 0.8 * p.r(); p.ex = ex + (p.r() - 0.5) * 0.05; p.ey = -pit * 0.6 + (p.r() - 0.5) * 0.04; }
        let b = clock - p.blink; if (b > 0.24) { p.blink = clock + (p.r() < 0.15 ? 0.12 : 1.8 + 3.4 * p.r()); b = -1; } data.set([p.nod, p.yaw, p.roll, 1, p.ex, p.ey, b > 0 ? ss(b / 0.07) * (1 - ss((b - 0.10) / 0.13)) : 0, 1], p.row * 8); }); }; groups.push(G); return G; };
  return { tex, data, group, update(dt) { for (const g of groups) g.step(dt); tex.needsUpdate = true; } };
}
const HEAD = `
  uniform highp sampler2D tAtt; vec4 atH, atE;
  void attLoad() { int r = int(iA.x + 0.5); atH = texelFetch(tAtt, ivec2(0, r), 0); atE = texelFetch(tAtt, ivec2(1, r), 0); }
  // the head on its neck: nod, turn, tilt, spread over the length of the neck
  void attTurn(inout vec3 p, inout vec3 n) { vec3 c = vec3(0.0, uEye.y + 0.085, uEye.z - 0.085); float k = smoothstep(uEye.z - 0.235, uEye.z - 0.075, position.z + (position.y - c.y) * 0.25); if (k <= 0.0) return; float a = atH.z * k, s = sin(a), e = cos(a); mat3 R = fRz(atH.y * k) * fRx(atH.x * k) * mat3(e, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, e); p = c + R * (p - c); n = R * n; }
  void cwFace(`;
const swap = (s, a, b) => { if (!s.includes(a)) { console.warn('attend: hook not found', a.slice(0, 50)); return s; } return s.replace(a, () => b); };
// works on the text of the face shader (extras/faces.js), after its own patch
export function attendShader(sh, tex) {
  sh.uniforms.tAtt = { value: tex }; let v = sh.vertexShader; v = swap(v, 'void cwFace(', HEAD); v = swap(v, 'cwFace(fP, fNn);', 'attLoad(); cwFace(fP, fNn); attTurn(fP, fNn);');
  v = swap(v, 'g = clamp(g, vec2(-0.6, -0.3), vec2(0.6, 0.26));', 'g = clamp(mix(g, atE.xy + (mix(g0, g1, f)) * 0.12, atE.w), vec2(-0.6, -0.3), vec2(0.6, 0.26));'); v = swap(v, 'b *= 0.85;', 'b = mix(b, atE.z, atE.w) * 0.85;'); sh.vertexShader = v;
}
export function attendPatch(mat, depth, tex) { patch(mat, 'attend', (sh) => attendShader(sh, tex)); mat.needsUpdate = true; if (!depth) return; const was = depth.onBeforeCompile, key = depth.customProgramCacheKey(); depth.onBeforeCompile = function (sh, r) { was.call(this, sh, r); attendShader(sh, tex); }; depth.customProgramCacheKey = () => key + 'attend'; depth.needsUpdate = true; }
