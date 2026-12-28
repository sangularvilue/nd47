// Where people look, and how they carry themselves. A clip repeats; this layer on top of it does not: heads turn to a companion, to another one, ahead,
// aside and down again, each person in their own time, and nobody stands or walks as upright as the next. Four numbers per person (attribute iC):
// bearing of the first companion and of the second one (or ahead), radians to the left of the chest; how far the trunk leans forward; how far the
// first companion's eyes are below (+) or above one's own. No three.js here.
const QUIET = /^(still|phone|call|photo|eat|grill|serve|toss|bag|sitText|sitEat|walkText|walkCall)/, STIFF = /^(sit|ground|toss|bag|walkBox|walkBlanket|direct)/, HELD = /^walk(Hand|Kid|Carry|Tote)/;
const wrap = (a) => a - Math.round(a / 6.28318) * 6.28318, lim = (a, m) => Math.max(-m, Math.min(m, a));
// P: { x, y, h, act, eye }; others: the same; u: 0..1, a number of this person's own. P.at: [x, y] of something on the ground they came to look at: eyes down on it,
// bent forward a little, now and then up at the others
export function gaze(P, others, u, out = [0, 0, 0, 0]) {
  const a = P.act, walk = /^walk/.test(a); let A = null, B = null, da = 9, db = 9, eye = 0;
  for (const o of others) { const dx = o.x - P.x, dy = o.y - P.y, d = Math.hypot(dx, dy); if (d < 0.2 || d > 2.6) continue; const r = wrap(Math.atan2(dx, -dy) - P.h); if (Math.abs(r) > 1.9) continue; const w = d + Math.abs(r) * 0.5; if (w < da) { B = A; db = da; A = r; da = w; eye = Math.atan2(P.eye - o.eye, d); } else if (w < db) { B = r; db = w; } }
  const m = walk ? 0.95 : 1.1; out[0] = A == null ? (u < 0.5 ? -1 : 1) * (0.25 + u * 0.35) : lim(A, m); out[1] = walk || B == null ? 0.02 : lim(B, m); out[3] = A == null ? 0 : lim(eye, 0.45) * 0.8;
  if (P.at && !QUIET.test(a)) { const dx = P.at[0] - P.x, dy = P.at[1] - P.y; out[1] = A == null ? 0.1 : lim(A, 0.9); out[0] = lim(wrap(Math.atan2(dx, -dy) - P.h), m); out[3] = lim(Math.atan2(P.eye * (a === 'ground' ? 0.5 : 1), Math.hypot(dx, dy)), 0.8) * 0.8; out[2] = a === 'ground' ? 0.05 : 0.07 + 0.08 * u; return out; }
  if (HELD.test(a)) out[0] *= 0.8; if (QUIET.test(a)) out[0] = out[1] = out[3] = 0;
  const v = (u * 7.13) % 1; out[2] = STIFF.test(a) ? 0 : (/Old/.test(a) ? 0.10 : HELD.test(a) ? 0.015 : -0.035 + v * v * 0.13); return out;
}
export const GAZE = `
  attribute vec4 iC;
  vec2 cwEyes(float i, float s) { float h = fract(sin(i * 12.9898 + s * 78.233) * 43758.5453); return h < 0.45 ? iC.xw : h < 0.75 ? vec2(iC.y, 0.0) : h < 0.89 ? vec2(iC.y * 0.5 + (h - 0.82) * 8.0, 0.05) : vec2(iC.y * 0.3 + (h - 0.945) * 3.0, 0.30); }
  mat4 cwAbout(vec3 c, float yaw, float pitch) { float a = sin(yaw), b = cos(yaw), d = sin(pitch), e = cos(pitch); mat3 R = mat3(b, 0.0, -a, 0.0, 1.0, 0.0, a, 0.0, b) * mat3(1.0, 0.0, 0.0, 0.0, e, d, 0.0, -d, e); mat4 M = mat4(R); M[3] = vec4(c - R * c, 1.0); return M; }
  mat4 cwLook(mat4 M, float r) { // bones: 1..3 spine, 4 neck, 5 head, 6..19 and 24..37 arms
    float head = 0.0, trunk = 0.0; for (int k = 0; k < 4; k++) { float b = aJ[k], w = aW[k]; if (b > 4.5 && b < 5.5) head += w; else if (b > 3.5 && b < 4.5) head += w * 0.45; if (b > 0.5 && !(b > 19.5 && b < 23.5) && b < 37.5) trunk += w * min(b * 0.34, 1.0); }
    if (trunk <= 0.0) return M; bool looks = iC.x != 0.0 || iC.y != 0.0; vec2 g = vec2(0.0);
    if (looks) { float s = fract(iB.w * 977.13), p = 2.6 + 3.8 * s, t = uT / p + s * 37.0, i = floor(t); g = mix(cwEyes(i - 1.0, s), cwEyes(i, s), smoothstep(0.0, 0.55 / p, t - i)); g += 0.03 * vec2(sin(uT * 0.9 + s * 40.0), sin(uT * 0.7 + s * 90.0)); }
    if (head > 0.0 && looks) { vec3 c = (cwBone(4.0, r) * vec4(uSkC + vec3(0.0, 0.02, -0.15), 1.0)).xyz; M = cwAbout(c, g.x * 0.85 * head, (g.y - iC.z * 0.7) * head) * M; }
    return cwAbout(vec3(0.0, uSkC.z * 0.58, 0.0), g.x * 0.15 * trunk, iC.z * trunk) * M; }`;
