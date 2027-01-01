// Surfaces and light of the Basilica interior. None of the campus lights reach these materials. Sky light, lamps and every bounce come
// from a baked volume (tools/basilica_bake.c); the low sun comes through a picture of the windows taken from the sun's direction
// (light.js), so every pane throws its own colour on the floor, the pews and the piers.
import * as THREE from 'three';

export const LIGHT = `
uniform sampler3D uGI; uniform vec3 uG0, uG1; uniform float uGS, uAmb, uHero;
uniform sampler2D uPane, uDepth; uniform mat4 uSunM; uniform vec3 uSunL, uSunC, uWho; uniform vec2 uPx;
vec3 giSide(vec3 q, float f) { vec3 a = texture(uGI, vec3((clamp(q.x, 0.008, 0.992) + f) / 6.0, q.yz)).rgb; return a * a; }
vec3 giAt(vec3 p, vec3 n) {
  vec3 q = (p + n * 0.32 - uG0) / uG1, w = n * n;
  vec3 e = (giSide(q, n.x > 0.0 ? 0.0 : 1.0) * w.x + giSide(q, n.y > 0.0 ? 2.0 : 3.0) * w.y + giSide(q, n.z > 0.0 ? 4.0 : 5.0) * w.z) * uGS;
  vec2 d = p.xz - uWho.xy; float h = max(0.0, p.y - uWho.z); e = mix(e, dot(e, vec3(0.3, 0.55, 0.15)) * vec3(1.62, 1.42, 1.34), 0.8 * smoothstep(39.0, 41.0, p.z)); /* few bounced rays reach the vestibule: keep their brightness, not their stray tint */ float nv = uHero * smoothstep(9.0, 15.0, p.z); e *= uAmb * pow(max(dot(e, vec3(0.33)), 0.004) / 0.45, mix(-0.28, 0.04, nv)); /* the nave keeps more of its true contrast: deep vaults, dark aisles */ return e * (1.0 - 0.62 * exp(-dot(d, d) * 7.0) * exp(-h * 3.0));
}
float whoShadow(vec3 p) { // the visitor, as a soft capsule between p and the sun
  vec2 a = uWho.xy - p.xz, s = uSunL.xz; float t = dot(a, s) / dot(s, s); if (t < 0.0 || t > 14.0) return 1.0;
  float d = length(a - s * t), y = p.y + uSunL.y * t - uWho.z; return 1.0 - (1.0 - smoothstep(0.17, 0.27 + t * 0.012, d)) * smoothstep(1.86, 1.72, y);
}
vec3 paneAt(vec3 h, float bias) { vec3 c = texture(uPane, h.xy, bias).rgb; return c * c; }
vec3 sunAt(vec3 p) {
  vec3 h = (uSunM * vec4(p, 1.0)).xyz; if (h.x < 0.0 || h.x > 1.0 || h.y < 0.0 || h.y > 1.0) return vec3(0.0);
  vec3 c = (paneAt(h, 2.8) + paneAt(h, 4.0)) * 0.5; if (max(c.r, max(c.g, c.b)) < 0.004) return vec3(0.0);
  float s = 0.0, z = h.z - 0.0011; vec2 o = uPx * 1.3;
  s += step(z, texture(uDepth, h.xy + vec2(o.x, o.y * 0.4)).r); s += step(z, texture(uDepth, h.xy + vec2(-o.x * 0.4, o.y)).r); s += step(z, texture(uDepth, h.xy + vec2(-o.x, -o.y * 0.4)).r); s += step(z, texture(uDepth, h.xy + vec2(o.x * 0.4, -o.y)).r);
  c = mix(vec3(dot(c, vec3(0.33))), c, 0.5) * 0.36; // thick old glass scatters: soft pale patches
  return s == 0.0 ? vec3(0.0) : c * uSunC * s * 0.25 * whoShadow(p);
}`;
export const NOISE = `
bool finite(vec3 c) { uvec3 e = floatBitsToUint(c) & 0x7f800000u; return e.x != 0x7f800000u && e.y != 0x7f800000u && e.z != 0x7f800000u; } // by the bits: a compiler with fast maths throws comparisons with NaN away
float h13(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float h12(vec2 p) { return h13(vec3(p, 3.7)); }
float n3(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y), mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p) { return n3(p) * 0.54 + n3(p * 2.1 + 7.0) * 0.29 + n3(p * 4.4 + 3.0) * 0.17; }`;

const PATTERN = `
varying float vAo; uniform sampler2D uShade; uniform vec4 uShR; float kAO;
float planShade(vec3 p, vec3 n) { vec2 t = texture(uShade, (p.xz + n.xz * 0.12 - uShR.xy) * uShR.zw).rg; return mix(t.x, t.y, smoothstep(6.5, 9.5, p.y)); } // how closed-in a spot is, 0..1
varying vec3 vL, vN, vO; varying vec2 vQ; varying vec3 vT; varying vec4 vS; uniform sampler2D uPaint, uScene, uHeaven; uniform float uHeavenOn; uniform vec4 uAng[19]; uniform samplerCube uRoom; uniform float uRoomOn; uniform mat3 uToL;
${NOISE}${LIGHT}
float aa(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); }
float foil(vec2 p) { p = abs(p); if (p.y > p.x) p = p.yx; return length(p - vec2(0.17, 0.0)) - 0.135; }          // quatrefoil
float lily(vec2 p) { p.x = abs(p.x); float a = length((p - vec2(0.0, 0.05)) * vec2(2.6, 1.0)) - 0.27, b = max(length(p - vec2(0.16, 0.04)) - 0.12, -(length(p - vec2(0.19, -0.03)) - 0.1)), c = max(abs(p.y + 0.08) - 0.028, p.x - 0.15); return min(min(a, b), c); }
float star(vec2 p, float r) { float a = atan(p.y, p.x), k = abs(fract(a * 0.9549 + 0.25) - 0.5) * 2.0; return length(p) - r * mix(0.36, 1.0, pow(k, 1.6)); }
vec3 kAlb; float kRough, kMetal, kH;
void boards(vec3 p, float t, float m) { // honey-brown wainscot of narrow upright boards
  float q = t / 0.115, g = abs(fract(q) - 0.5), y = p.y - 0.9; vec3 s = vec3(t * 46.0, p.y * 1.9, floor(q) * 7.0); float a = fb(s); kAlb = vec3(0.20, 0.108, 0.048) * (0.5 + 0.75 * a) * (0.82 + 0.32 * h12(vec2(floor(q), 3.0)));
  float e = aa(0.455 - g) * step(0.17, y); kAlb *= 1.0 - 0.6 * e; kRough = 0.34 + 0.16 * a; kH = -e * 0.003 + a * 0.0004; if (y < 0.17) kAlb *= 0.62;
}
vec3 clouds(vec3 p) { // dry fresco sky: ochre, grey and dull gold, drifting sideways
  vec3 q = p * vec3(0.34, 0.72, 0.34); float w = fb(q + 1.9 * fb(q * 1.25 + 4.0)), g = fb(q * 0.8 + 21.0), b = fb(p * vec3(2.2, 7.0, 2.2) + w * 3.0);
  vec3 c = mix(vec3(0.17, 0.145, 0.105), vec3(0.42, 0.30, 0.135), smoothstep(0.30, 0.52, w)); c = mix(c, vec3(0.70, 0.59, 0.38), smoothstep(0.52, 0.72, w)); c = mix(c, vec3(0.33, 0.34, 0.33), smoothstep(0.5, 0.68, g) * 0.65); return c * (0.82 + 0.36 * b);
}
void mural(vec3 p) {
  kAlb = clouds(p); kRough = 0.7; kMetal = 0.0; int i = int(vS.w + 0.5); vec2 a = vQ, da = dFdx(vQ), db = dFdy(vQ); if (i < 2 || i > 5 || a.x < 0.0 || a.y < 0.0 || a.x > 1.0 || a.y > 1.0) return;
  vec4 r = uAng[i]; vec2 S = r.zw - r.xy; vec3 c = textureGrad(uScene, r.xy + a * S, da * S, db * S).rgb; vec2 e = min(a, 1.0 - a); float n = fb(vec3(a * 7.0, 2.0)) * 0.12; kAlb = mix(kAlb, c, smoothstep(0.02, 0.17, e.x + n - 0.05) * smoothstep(0.02, 0.17, e.y + n - 0.05));
}
void leafed(vec2 u) { // a gilded ground, stamped with a small diaper
  vec2 q = u / 0.17; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 w = fwidth(q); float d = foil((fract(q) - 0.5) * 1.5), f = clamp(1.3 - max(w.x, w.y) * 1.6, 0.0, 1.0), s = mix(0.35, aa(d), f), m = fb(vec3(u * 2.3, 5.0));
  kAlb = mix(vec3(0.86, 0.60, 0.17), vec3(0.58, 0.35, 0.07), s * 0.55) * (0.82 + 0.36 * m); kMetal = 0.35; kRough = 0.5 + 0.12 * s;
}
void figure(int i, vec2 a, vec2 da, vec2 db, float flip) { // a painted group, uv 0..1 with v up
  if (a.x < 0.0 || a.y < 0.0 || a.x > 1.0 || a.y > 1.0) return; if (flip < 0.0) { a.x = 1.0 - a.x; da.x = -da.x; db.x = -db.x; }
  vec4 r = uAng[i]; vec2 S = r.zw - r.xy; vec4 g = i > 5 ? textureGrad(uScene, r.xy + a * S, da * S, db * S) : textureGrad(uPaint, r.xy + a * S, da * S, db * S); float o = smoothstep(0.3, 0.8, g.a); kAlb = mix(kAlb, g.rgb, o); kMetal *= 1.0 - o; kRough = mix(kRough, 0.7, o);
}
void surface(vec3 n) {
  float k = floor(vS.x + 0.5); kAlb = vT; kRough = vS.y / 255.0; kMetal = vS.z / 255.0; kH = 0.0; kAO = vAo; vec3 p = vL;
  if (k == 15.0 && p.z < -17.0) kAO = kAO / (1.0 - 0.86 * (1.0 - kAO)); // carved stalls of the Lady Chapel: keep the hollows readable
  if (k == 1.0 || k == 14.0 || k == 23.0) { float o = planShade(p, n), y = p.y; kAO *= 1.0 - 0.5 * smoothstep(0.47, 0.88, o); kAO *= y > 2.13 ? 1.0 - 0.22 * exp(-(y - 2.13) * 4.0) : 1.0 - 0.35 * exp(-(y - 0.9) * 5.0); }
  else if (k == 5.0 && n.y > 0.5) kAO *= 1.0 - 0.5 * smoothstep(0.1, 0.75, planShade(p, n));
  else if (k == 0.0 && uHero > 0.5 && p.z > 9.0) kAO *= 1.0 - 0.42 * smoothstep(0.42, 0.88, planShade(p, n)) * smoothstep(0.8, 0.2, abs(n.y)) * smoothstep(9.0, 13.0, p.z);
  if (k == 1.0 || k == 14.0) { // painted plaster over a boarded wainscot; high transept walls carry a mural
    bool ap = k == 14.0; float t = ap ? atan(p.x, -p.z - 5.9) * 4.9 : dot(p.xz, vec2(-n.z, n.x)), y = p.y, m = fb(p * 1.3);
    if (y < 2.1) boards(p, t, m);
    else if (!ap && vS.w > 0.5 && y > 10.1) { if (y > 10.42) mural(p); else { float e = abs((y - 10.26) / 0.16); vec2 q = vec2(fract(t * 3.2) - 0.5, (y - 10.26) * 3.2); float l = max(aa(lily(q * 1.3)), aa(abs(e - 0.86) - 0.07)); kAlb = mix(vec3(0.42, 0.27, 0.10), vec3(0.80, 0.72, 0.55), l); } }
    else {
      kAlb *= 0.90 + 0.18 * m; kAlb = mix(kAlb, kAlb * vec3(0.91, 0.86, 0.78), smoothstep(0.42, 0.72, fb(p * 0.45 + 9.0)) * 0.75); kAlb *= 0.965 + 0.07 * fb(p * vec3(5.0, 1.6, 5.0)); kH = n3(p * 21.0) * 0.0005;
      if (ap) { vec2 q = vec2(t, y) / 0.46; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 c = fract(q) - 0.5; bool x = mod(floor(q.x), 2.0) < 1.0; float d = x ? min(max(abs(c.x) - 0.035, abs(c.y) - 0.24), max(abs(c.y) - 0.035, abs(c.x) - 0.24)) : foil(c * 1.05); kAlb *= 1.0 - 0.20 * aa(d); }
    }
  } else if (k == 3.0) { // vault webs: deep blue with small gold motifs
    vec2 u = vQ; float lr = vT.r * 10.0, lq = vT.g * 10.0, e = (1.0 - vS.w / 255.0) * u.y * lq / lr, m = fb(vec3(u * 1.7, lr)); vec3 gold = vec3(0.80, 0.55, 0.22);
    kAlb = mix(vec3(0.020, 0.060, 0.215), vec3(0.036, 0.100, 0.330), m) * (0.9 + 0.2 * n3(vec3(u * 14.0, 1.0)));
    vec2 q = u / 0.33; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 c = floor(q); float b = h12(c + 77.0), d = mod(c.x + c.y, 2.0) < 1.0 ? star(fract(q) - 0.5, 0.16) : foil((fract(q) - 0.5) * 2.6), s = aa(d) * 0.85;
    kAlb = mix(kAlb, gold * (0.7 + 0.4 * b), s); kMetal = s * 0.8; kRough = mix(0.72, 0.38, s);
    if (vT.b > 0.5) { // one angel to each half web, six different ones in turn
      bool wide = lq > lr; float sd = u.x > 0.0 ? 1.0 : -1.0; int v = int(mod(floor((vT.b - 0.5) * 10.0) * 2.0 + (sd > 0.0 ? 1.0 : 0.0), 6.0)), i = v < 2 ? v : v + 8; bool fly = v < 2; vec2 sz = fly ? (wide ? vec2(1.75, 1.27) : vec2(1.55, 1.13)) : vec2(uHero > 0.5 ? 1.95 : 1.62), ce = wide ? vec2(1.75, lr * 0.70) : vec2(0.92, lr * 0.70), a = (u - vec2(ce.x * sd, ce.y)) / sz, da = dFdx(u) / sz, db = dFdy(u) / sz;
      if (!fly && wide) figure(i, vec2(a.y, -a.x * sd) + 0.5, vec2(da.y, -da.x * sd), vec2(db.y, -db.x * sd), 1.0); // heads towards the ridge
      else figure(i, vec2(a.x, -a.y) + 0.5, vec2(da.x, -da.y), vec2(db.x, -db.y), fly && (v == 1) != (sd > 0.0) ? -1.0 : 1.0); }
    if (uHero < 0.5 && e < 0.14 && u.y > 0.3) { float g = max(aa(abs(e - 0.125) - 0.012), aa(e - 0.045)); kAlb = mix(vec3(0.05, 0.055, 0.075), gold, g); kMetal = g * 0.8; kRough = mix(0.7, 0.4, g); }
    else if (uHero > 0.5 && e < 0.17 && u.y > 0.3) { vec2 bd = vec2(fract(u.y * 11.0) - 0.5, (e - 0.085) * 11.0); float g = max(max(aa(abs(e - 0.128) - 0.008), aa(abs(e - 0.045) - 0.008)), max(aa(length(bd) - 0.20), aa(abs(e - 0.158) - 0.004))); kAlb = mix(e < 0.036 ? vec3(0.42, 0.38, 0.33) : e < 0.128 ? vec3(0.075, 0.020, 0.018) : kAlb, gold, g); kMetal = g * 0.8; kRough = mix(0.7, 0.4, g); }
  } else if (k == 20.0) { // the crossing: gold, with seated figures on clouds
    vec2 u = vQ; float lr = vT.r * 10.0, lq = vT.g * 10.0, e = (1.0 - vS.w / 255.0) * u.y * lq / lr, sd = u.x > 0.0 ? 1.0 : -1.0; leafed(u); bool wide = lq > lr; vec2 sz = vec2(uHero > 0.5 ? 3.1 : 2.5), ce = vec2(lq * (uHero > 0.5 ? 0.345 : 0.36), lr * (uHero > 0.5 ? 0.73 : 0.75)), a = (vec2(u.x * sd, u.y) - ce) / sz; a = vec2(a.x, -a.y) + 0.5; vec2 da = dFdx(u) / sz, db = dFdy(u) / sz;
    int w = (wide ? 2 : 0) + ((wide ? p.x : p.z - 12.0) > 0.0 ? 1 : 0); // which of the four webs: a saint, and his angel across the ridge
    figure(uHero > 0.5 ? (sd > 0.0 ? 6 + w : 15 + w) : 6 + (sd > 0.0 ? 0 : 1) + (wide ? 2 : 0), a, vec2(da.x * sd, -da.y), vec2(db.x * sd, -db.y), 1.0);
    if (e < 0.30) { float t = abs(fract(u.y * 7.0) - 0.5) * 2.0, g = aa(e - 0.12 - 0.05 * t); kAlb = mix(kAlb, vec3(0.40, 0.21, 0.05), g * 0.8); if (e < 0.075) { kAlb = vec3(0.80, 0.73, 0.58); kMetal = 0.0; } }
  } else if (k == 23.0) { // the rear chapel: grey stencilled medallions on pale plaster, small gold crosses between them
    float t = p.z < -23.4 ? atan(p.x, -p.z - 23.4) * 4.6 : abs(n.z) > 0.8 ? p.x : sign(p.x) * (7.2257 + p.z + 23.4), y = p.y, m = fb(p * 1.3);
    if (y < 2.1) { boards(p, t, m); kAlb *= 0.45; } else {
      // a stencilled damask: taupe lozenges with stepped, leafy edges on cream, bitten by the big cream discs that run between them in chains, and small gold crosses fleury where four of them meet
      vec2 S = vec2(0.5051, 0.62), q = vec2(t, y - 0.25) / S; float col = floor(q.x); q.y += mod(col, 2.0) * 0.5; vec2 c = (fract(q) - 0.5) * S, a = abs(c);
      float body = max(a.x - 0.165, a.y - 0.150); body = min(body, max(a.x - 0.115, a.y - 0.205)); body = min(body, max(a.x - 0.205, a.y - 0.060)); body = min(body, length(a - vec2(0.0, 0.205)) - 0.050); body = min(body, length(a - vec2(0.128, 0.168)) - 0.030); body = min(body, length(a - vec2(0.186, 0.075)) - 0.026);
      body = max(body, 0.040 - length(a - vec2(0.172, 0.128))); body = max(body, 0.034 - length(a - vec2(0.072, 0.232))); body = max(body, 0.030 - length(a - vec2(0.232, 0.0))); body -= 0.004;
      vec2 g = abs((fract(q + vec2(0.0, 0.5)) - 0.5) * S); vec2 e = g.x > g.y ? g : g.yx; float cross_ = min(max(e.y - 0.0065 - 0.4 * e.x * e.x, e.x - 0.050), min(length(e - vec2(0.056, 0.0)) - 0.0115, length(e - vec2(0.047, 0.0150)) - 0.0085)); cross_ = min(cross_, length(g) - 0.014);
      float wd = max(fwidth(t), fwidth(y)), far = clamp(1.25 - wd * 14.0, 0.0, 1.0);
      kAlb = mix(vec3(0.80, 0.755, 0.655), kAlb, 0.35) * (0.93 + 0.12 * m); kAlb = mix(kAlb, vec3(0.50, 0.455, 0.37) * (0.94 + 0.14 * fb(p * 9.0)), mix(aa(body), 0.36, smoothstep(0.10, 0.30, wd))); float s = aa(cross_) * mix(0.55, 1.0, far); kAlb = mix(kAlb, vec3(0.80, 0.53, 0.17), s); kMetal = s * 0.55; kRough = mix(kRough, 0.34, s); kH = n3(p * 21.0) * 0.0004 + s * 0.0006; }
  } else if (k == 24.0) { // the rear chapel's ceiling: a cross borne by angels in golden light, ringed by groups on clouds
    vec2 o = vec2(p.x, min(p.z + 23.4, 0.0)); float l = max(length(o), 1e-4), r = l / 4.6; vec2 q = o / l * (4.6 * r + 1.13 * pow(r, 3.1)); // unrolled along the curve of the plaster, as it was painted
    vec2 u = vec2((q.x + 5.73) / 11.46, 1.0 - (6.1 - (p.z < -23.4 ? q.y : p.z < -17.3 ? p.z + 23.4 : 6.1 - (p.z + 17.3) * 0.68)) / 11.83); vec4 b = uAng[14]; vec2 S = b.zw - b.xy; kAlb = uHeavenOn > 0.5 ? textureGrad(uHeaven, clamp(u, 0.0, 1.0), dFdx(u), dFdy(u)).rgb : textureGrad(uScene, b.xy + clamp(u, 0.0, 1.0) * S, dFdx(u) * S, dFdy(u) * S).rgb; float lm = dot(kAlb, vec3(0.3, 0.59, 0.11)); if (uHeavenOn > 0.5) { /* the two foremost figures wear blue and red */ float bl = smoothstep(1.0, 0.7, length((u - vec2(0.425, 0.145)) / vec2(0.075, 0.085))), rd = smoothstep(1.0, 0.7, length((u - vec2(0.595, 0.140)) / vec2(0.062, 0.085))); kAlb = mix(mix(kAlb, lm * vec3(0.40, 0.62, 1.35), bl * 0.8), lm * vec3(1.55, 0.42, 0.34), rd * 0.75); } if (uHeavenOn > 0.5) kAlb = max(mix(vec3(lm), kAlb, 1.22), 0.0) * smoothstep(-0.05, 0.42, lm) ; kAlb = min(pow(kAlb, vec3(0.74)) * 1.12, vec3(0.97)) * (0.94 + 0.12 * fb(p * 5.0)); kMetal = 0.0; kRough = 0.7;
  } else if (k == 21.0) { // nave wall over the arches: figures in gilded spandrels, a patterned band, and gold round the small lancets
    float t = vQ.x - 0.5, a = vT.r * 10.0 - abs(t), y = p.y, sd = t > 0.0 ? 1.0 : -1.0; leafed(vec2(t, y));
    if (y < 11.98) { vec2 sz = vec2(1.5), c = (vec2(a, y) - vec2(0.98, 11.02)) / sz + 0.5, da = vec2(-sd * dFdx(t), dFdx(y)) / sz, db = vec2(-sd * dFdy(t), dFdy(y)) / sz; int i = int(mod(floor(p.z * 0.193) + (sd > 0.0 ? 0.0 : 1.0) + (p.x > 0.0 ? 2.0 : 0.0), 4.0)); figure(6 + i, c, da, db, 1.0); }
    else if (y < 12.62) { float e = abs(y - 12.3) / 0.32; vec2 q = vec2(fract(t * 2.2) - 0.5, (y - 12.3) * 2.2); float l = max(aa(lily(q * 1.15)), aa(abs(abs(q.x) + abs(q.y) - 0.47) - 0.02)); kAlb = mix(vec3(0.70, 0.46, 0.12), vec3(0.87, 0.80, 0.62), l); kMetal *= 1.0 - l; if (e > 0.76) { kAlb = e > 0.92 ? vec3(0.80, 0.55, 0.18) : vec3(0.045, 0.085, 0.24); kMetal = e > 0.92 ? 0.6 : 0.0; } }
  } else if (k == 5.0) { // slate in mixed sizes: eight stones to a 6 x 4 block, blocks shifted row by row
    vec2 q = p.xz / 0.29, b = vec2(0.0, floor(q.y / 4.0)); q.x += floor(h12(vec2(b.y, 5.0)) * 6.0); b.x = floor(q.x / 6.0); q -= b * vec2(6.0, 4.0); if (h12(b + 11.0) > 0.5) q.x = 6.0 - q.x; vec2 c = floor(q); vec4 r;
    if (c.y < 2.0 && c.x < 3.0) r = vec4(0, 0, 3, 2); else if (c.y < 1.0) r = vec4(3, 0, 3, 1); else if (c.y < 3.0 && c.x > 2.0 && c.x < 5.0) r = vec4(3, 1, 2, 2); else if (c.y < 3.0 && c.x > 4.0) r = vec4(5, 1, 1, 2); else if (c.x < 1.0) r = vec4(0, 2, 1, 2); else if (c.y < 3.0) r = vec4(1, 2, 2, 1); else if (c.x < 4.0) r = vec4(1, 3, 3, 1); else r = vec4(4, 3, 2, 1);
    vec2 g = min(q - r.xy, r.xy + r.zw - q) * 0.29, w = fwidth(p.xz); float l = min(g.x, g.y) + (n3(vec3(p.xz * 34.0, 2.0)) - 0.5) * 0.004, far = clamp(1.3 - max(w.x, w.y) * 16.0, 0.0, 1.0), j = clamp(0.5 - (l - 0.0032) / max(max(w.x, w.y), 1e-5), 0.0, 1.0) * far; vec2 id = b * 8.0 + r.xy; float h = h12(id), h2 = h12(id + 41.0);
    vec3 s = vec3(p.xz * 2.6, h * 40.0); float f = fb(s + 1.4 * fb(s * 1.7)), f2 = fb(vec3(p.xz * 9.0, h2 * 30.0));
    vec3 A = h < 0.28 ? vec3(0.265, 0.195, 0.115) : h < 0.52 ? vec3(0.22, 0.140, 0.090) : h < 0.86 ? vec3(0.165, 0.170, 0.135) : vec3(0.150, 0.160, 0.160), B = h2 < 0.5 ? vec3(0.33, 0.235, 0.14) : vec3(0.17, 0.165, 0.145);
    kAlb = mix(A, B, smoothstep(0.38, 0.66, f)) * (0.95 + 0.6 * f2); kAlb = mix(kAlb, vec3(0.13, 0.115, 0.10), j); kRough = mix(0.36 + 0.26 * f2, 0.85, j); kH = f2 * 0.0022 + f * 0.002 - j * 0.0018;
  } else if (k == 6.0 || k == 15.0 || k == 26.0) { // wood, grain along x, upright or along z
    vec3 s = k == 26.0 ? vec3(vO.y * 42.0, vO.z * 1.7, vO.x * 42.0) : k == 15.0 ? vec3(vO.x * 42.0, vO.y * 1.7, vO.z * 42.0) : vec3(vO.y * 42.0, vO.x * 1.7, vO.z * 42.0); float a = fb(s), r = n3(vec3(s.x * 0.18, s.y * 0.7, s.z * 0.18));
    float nr = uHero * clamp(1.5 - length(vViewPosition) * 0.22, 0.0, 1.0); if (nr > 0.0) a += nr * ((n3(vec3(s.x * 4.7, s.y * 3.1, s.z * 4.7)) - 0.5) * 0.30 - 0.34 * smoothstep(0.70, 0.86, n3(vec3(s.x * 11.0, s.y * 7.0, s.z * 11.0)))); // fine lines and open pores, close to
    kAlb *= 0.6 + 0.65 * a + 0.25 * (r - 0.5); kRough += 0.16 * (a - 0.5) + 0.1 * n3(p * 6.0); kH = a * 0.0006;
  } else if (k == 7.0) { kRough *= 0.8 + 0.55 * fb(vO * 7.0 + p * 0.3); kAlb *= 0.82 + 0.26 * n3(vO * 17.0); }
  else if (k == 8.0) { float w = fb(p * 1.6), v = abs(fb(p * 2.4 + w * 2.0) - 0.5); kAlb *= 0.9 + 0.14 * w; kAlb = mix(kAlb, kAlb * 0.55 + 0.06, smoothstep(0.05, 0.0, v) * 0.45); }
  else if (k == 17.0) { // polished slabs of an orange-brown breccia: rust and amber clouds, broken up by pale veins, every slab cut its own way
    vec2 q = p.xz / 0.46, c = floor(q), g = min(fract(q), 1.0 - fract(q)); float h = h12(c), h2 = h12(c + 31.0), a = floor(h * 4.0) * 1.5708 + 0.3; vec2 t = mat2(cos(a), -sin(a), sin(a), cos(a)) * (fract(q) - 0.5) * 0.46; vec3 s = vec3(t, h * 60.0 + h2 * 17.0); float px = max(fwidth(p.x), fwidth(p.z)), fine = clamp(1.4 - px * 60.0, 0.0, 1.0);
    vec2 wp = vec2(fb(s * vec3(6.0, 6.0, 1.0)), fb(s * vec3(6.0, 6.0, 1.0) + 9.0)) - 0.5; vec3 u = s + vec3(wp * 0.22, 0.0); float w = fb(u * vec3(5.0, 8.0, 1.0)), w2 = fb(u * vec3(21.0, 27.0, 1.0)), v1 = abs(fb(u * vec3(7.0, 11.0, 1.0) + 4.0) - 0.5), v2 = abs(fb(u * vec3(17.0, 24.0, 1.0) + 13.0) - 0.5);
    kAlb = mix(vec3(0.20, 0.068, 0.026), vec3(0.50, 0.215, 0.080), smoothstep(0.30, 0.66, w + (h2 - 0.5) * 0.16)); kAlb = mix(kAlb, vec3(0.62, 0.36, 0.17), smoothstep(0.52, 0.74, w2) * 0.6 * fine); kAlb = mix(kAlb, vec3(0.72, 0.53, 0.35), max(smoothstep(0.028, 0.004, v1) * 0.6, smoothstep(0.022, 0.0, v2) * 0.4 * fine) * smoothstep(0.35, 0.6, w2 + h * 0.2)); kAlb *= 0.86 + 0.26 * h2; kAlb *= 1.0 - 0.45 * aa(min(g.x, g.y) - 0.004) * fine; kRough = 0.07 + 0.05 * w2; }
  else if (k == 9.0) { vec2 da = dFdx(vQ), db = dFdy(vQ); kAlb = vS.w > 0.5 ? textureGrad(uScene, vQ, da, db).rgb : textureGrad(uPaint, vQ, da, db).rgb; }
  else if (k == 10.0) { float s = step(0.5, fract(vQ.x * 0.5)); kAlb = mix(vec3(0.42, 0.02, 0.03), vec3(0.62, 0.38, 0.06), s); }
  else if (k == 18.0) { vec2 q = p.xz / 0.062, c = abs(fract(q) - 0.5), w = fwidth(q); float f = clamp(1.2 - max(w.x, w.y) * 1.5, 0.0, 1.0), d = min(abs(length(c) - 0.30), abs(max(c.x, c.y) - 0.46)); kAlb = mix(vec3(0.085, 0.07, 0.058), vec3(0.245, 0.215, 0.18), mix(0.42, aa(d - 0.07), f)); kH = -d * 0.004 * f; }
  else if (k == 13.0) mural(p);
  else if (k == 25.0) { // chased and gilded metal: scrolls in low relief on a stamped ground
    vec2 q = abs(n.y) > 0.8 ? vO.xz : vec2(abs(n.x) > abs(n.z) ? vO.z : vO.x, vO.y), s = q / 0.13; s.x += mod(floor(s.y), 2.0) * 0.5; vec2 c = fract(s) - 0.5; float w = max(fwidth(s.x), fwidth(s.y)), f = clamp(1.4 - w * 2.2, 0.0, 1.0), d = min(abs(foil(c * 0.95)) - 0.022, length(c) - 0.06), h = mix(0.55, smoothstep(0.05, -0.02, d), f);
    kAlb *= mix(0.42, 1.12, h) * (0.85 + 0.2 * n3(vO * 17.0)); kH = h * 0.003 * f; kRough += (1.0 - h) * 0.15; }
  else if (k == 27.0 || k == 28.0) { // old polished gilding: bright on the edges, brown in the cuts, breath and wear in between; 28 has a stamped ground
    float c = vS.w / 255.0, w = fb(vO * 11.0 + p * 1.7), f = fb(vO * 47.0), g = smoothstep(0.36, 0.95, c * 1.05 + (1.0 - vAo) * 0.34 + (w - 0.5) * 0.22);
    if (k == 28.0) { vec2 q = abs(n.y) > 0.8 ? vL.xz : vec2(abs(n.x) > abs(n.z) ? vL.z : vL.x, vL.y), s = q / 0.034; s.x += mod(floor(s.y), 2.0) * 0.5; vec2 d = fract(s) - 0.5; float e = max(fwidth(s.x), fwidth(s.y)), a = clamp(1.3 - e * 2.0, 0.0, 1.0), h = smoothstep(0.05, -0.05, min(abs(foil(d)) - 0.03, length(d) - 0.07)); kH = h * 0.0009 * a; g = max(g, (1.0 - h) * 0.30 * a + 0.14 * (1.0 - a)); }
    if (p.z > -17.0) { g = smoothstep(0.30, 0.86, c * 1.05 + (1.0 - vAo) * 0.40 + (w - 0.5) * 0.22 + (k == 28.0 ? g * 0.35 : 0.0)); kAlb *= vec3(1.0, 0.93, 0.68); kAlb = mix(mix(kAlb * vec3(0.92, 0.82, 0.68), kAlb, w), vec3(0.20, 0.075, 0.016), g * 0.88); kRough = kRough - 0.03 + 0.20 * (f - 0.35) * (0.4 + w) + 0.32 * g; kMetal = mix(0.96, 0.6, g); kAO = kAO / (1.0 - 0.25 * (1.0 - kAO)); } // the high altar: deep orange gold, nearly black in the hollows
    else { kAlb = mix(mix(kAlb * vec3(0.93, 0.86, 0.74), kAlb, w), vec3(0.56, 0.28, 0.07), g * 0.75); kRough += 0.18 * (f - 0.35) * (0.4 + w) + 0.25 * g; kMetal *= mix(1.0, 0.8, g); kAO = kAO / (1.0 - 0.62 * (1.0 - kAO)); } /* light goes back and forth between gilded walls */ kH += f * 0.00016; }
  else if (k == 29.0) { float f = fb(p * 60.0); kAlb = mix(kAlb * 0.55, kAlb * 1.5, fb(p * 23.0)); kRough = 0.08 + 0.1 * f; } // glass enamel, a little cloudy
  else if (k == 30.0) { // painted saint, one unit tall: mantle over a cream robe, gilt hems, flesh and hair
    float e = (fb(vO * 21.0) - 0.5) * 0.02, x = abs(vO.x) + e, c = vS.w / 255.0, open = smoothstep(0.004, 0.0, x - (0.045 + 0.055 * smoothstep(0.75, 0.05, vO.y))) * step(0.0, vO.z) * smoothstep(0.83, 0.82, vO.y); vec3 gold = vec3(0.86, 0.58, 0.22), cloak = kAlb, robe = vec3(0.60, 0.50, 0.34);
    float hem = max(smoothstep(0.008, 0.004, abs(x - (0.045 + 0.055 * smoothstep(0.75, 0.05, vO.y)) - 0.004)) * step(0.0, vO.z) * step(vO.y, 0.82), smoothstep(0.035, 0.03, vO.y)); kAlb = mix(cloak, robe, open); float head = smoothstep(0.845, 0.855, vO.y + e * 0.4); kAlb = mix(kAlb, vO.z > 0.02 && abs(vO.x) < 0.05 && vO.y < 0.965 ? vec3(0.62, 0.42, 0.31) : vec3(0.17, 0.09, 0.045), head * (cloak.b > cloak.r ? step(0.0, vO.z - 0.03) * step(abs(vO.x), 0.042) : 1.0));
    kAlb = mix(kAlb, gold, hem * (1.0 - head)); kMetal = hem * (1.0 - head); kRough = mix(0.5, 0.3, hem); kAlb *= 1.0 - 0.55 * smoothstep(0.3, 0.8, c); kAlb *= 0.85 + 0.3 * fb(vO * 9.0); }
  else if (k == 31.0) { float c = vS.w / 255.0, g = smoothstep(0.35, 0.85, c + (1.0 - vAo) * 0.35); kAlb = mix(kAlb, vec3(0.10, 0.085, 0.07), g * 0.85); float e = smoothstep(0.03, 0.02, vO.y); kAlb = mix(kAlb, vec3(0.85, 0.57, 0.2), e); kRough += 0.3 * g + 0.12 * fb(vO * 23.0); } // silvered angels, dark in the folds
  else if (k == 32.0) { kAlb *= 0.72 + 0.55 * fb(vO * 19.0); kAlb = mix(kAlb, kAlb * 1.35 + 0.015, smoothstep(0.55, 1.0, vAo)); }
  else if (k == 33.0) { float e = fb(vO * vec3(9.0, 3.0, 9.0)); kAlb = mix(kAlb * 0.45, kAlb * 1.35, smoothstep(0.25, 0.95, vAo) * (0.75 + 0.5 * e)); kRough = 0.55 + 0.2 * e; } // blue silk velvet, pale on the ridges of the folds
  else if (k == 22.0) { // carved leaves: gilt on the high parts, bare dark ground in the cuts
    float x = abs(vQ.x), t = vQ.y, v = abs(fract(t * 3.0 + x * 0.9) - 0.5) * 2.0, hi = (1.0 - 0.75 * smoothstep(0.55, 1.0, x)) * (0.45 + 0.55 * smoothstep(0.05, 0.5, t)) * (0.55 + 0.45 * smoothstep(0.1, 0.5, v)); hi *= 1.0 - 0.5 * smoothstep(0.09, 0.02, abs(x - 0.13));
    kAlb = mix(vec3(0.055, 0.026, 0.008), kAlb, smoothstep(0.18, 0.72, hi)); kMetal *= hi; kH = hi * 0.006; kRough += 0.2 * (1.0 - hi); }
  else if (k == 12.0 || k == 16.0) { // mouldings painted roll by roll: cream, grey and mauve with gold fillets
    float m = fb(p * 5.0), q = abs(vQ.x) / 0.036, b = floor(q), f = fract(q); vec3 c = mod(b, 3.0) == 1.0 ? vec3(0.44, 0.40, 0.40) : mod(b, 3.0) == 2.0 ? vec3(0.56, 0.52, 0.45) : kAlb; float g = 0.0;
    if (k == 16.0 && vQ.y < -0.24 && vQ.y > -0.63) { float l = fb(vec3(p.xy * 17.0, 3.0)); g = smoothstep(0.40, 0.52, l); c = mix(vec3(0.15, 0.075, 0.025), vec3(0.78, 0.50, 0.17), g); kH = l * 0.02; }
    else if (k == 16.0) { c = kAlb; g = aa(abs(fract(vQ.y * 5.0) - 0.5) - 0.09); c = mix(c, vec3(0.78, 0.52, 0.18), g); }
    else { float fine = clamp(1.6 - fwidth(vQ.x) / 0.036 * 1.4, 0.0, 1.0); g = mix(0.42, b == 1.0 ? aa(abs(f - 0.5) - 0.34) : b == 3.0 ? aa(abs(f - 0.45) - 0.4) : 0.0, fine); c = mix(vec3(0.60, 0.55, 0.47), c, fine); c = mix(c, vec3(0.70, 0.47, 0.17), g); }
    kAlb = c * (0.88 + 0.2 * m); kMetal = g * 0.8; kRough = mix(kRough, 0.38, g); }
  else if (k == 19.0) { kAlb = vec3(0.045, 0.002, 0.003); kRough = 0.12; }
  else { kAlb *= 0.95 + 0.1 * fb(p * 3.0 + vO); if (vT.r > 0.7) kAlb = mix(kAlb, kAlb * vec3(0.90, 0.86, 0.79), smoothstep(0.4, 0.72, fb(p * vec3(1.6, 0.4, 1.6) + 31.0)) * 0.8); } // pale paint, a little uneven
}
vec3 chapelSpec(vec3 r, vec3 p, float rough) { // what gilding on the back of the high altar reflects: the pale walls, six windows, lanterns and golden ceiling of the Lady Chapel
  vec3 h = p + r * ((-26.5 - p.z) / min(r.z, -0.05)); float s = 0.35 + rough * 5.0, x = abs(h.x), side = smoothstep(4.6 + s, 4.6 - s, x), up = smoothstep(11.0 - s * 2.0, 11.0 + s * 2.0, h.y);
  float win = (smoothstep(0.6 + s, 0.0, abs(x - 2.8)) + smoothstep(0.6 + s, 0.0, abs(x - 4.3))) * smoothstep(3.0 - s, 3.0 + s, h.y) * smoothstep(9.0 + s, 9.0 - s, h.y) / (1.0 + s);
  return mix(mix(vec3(0.30, 0.22, 0.14), vec3(0.52, 0.42, 0.28), side) * smoothstep(-2.0, 4.0, h.y) + vec3(0.10, 0.06, 0.03) + win * vec3(1.9, 1.75, 1.5), vec3(0.55, 0.38, 0.16), up);
}
vec3 roomSpec(vec3 r, vec3 p, float rough, vec3 n) { // one picture of the nave, box-projected, dimmed to the light where we stand
  if (uRoomOn < 0.5) return giAt(p, normalize(mix(n, r, 0.6))) * 0.3183; vec3 lo = vec3(-9.3, 0.9, -11.0), hi = vec3(9.3, 17.0, 42.0), c = vec3(0.0, 4.2, 25.0); vec3 q = clamp(p, lo + 0.05, hi - 0.05);
  vec3 a = (hi - q) / r, b = (lo - q) / r, m = max(a, b); float t = min(m.x, min(m.y, m.z)); vec3 d = q + r * t - c, e = textureLod(uRoom, vec3(d.x, d.y, d.z), rough * 6.5).rgb; if (!finite(e)) e = vec3(0.0);
  vec3 here = giAt(p, r) , there = giAt(c, r); float s = clamp(dot(here, vec3(0.33)) / dot(there, vec3(0.33)), 0.08, 2.5); return min(e, vec3(9.0)) * mix(1.0, s, 0.75);
}`;

export function solid(U, { side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ side });
  m.userData.installed = true; // the campus lighting pass must leave these alone
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC, aP; varying float vAo; varying vec3 vL, vN, vO, vT; varying vec2 vQ; varying vec4 vS;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vO = position; vQ = uv; vT = aC.rgb * aC.rgb; vS = aP; vAo = aC.a;
        #ifdef USE_INSTANCING
          vL = (instanceMatrix * vec4(position, 1.0)).xyz; vN = mat3(instanceMatrix) * normal;
        #else
          vL = position; vN = normal;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PATTERN.replace('uniform mat3 uToL;', 'uniform mat3 uToL; uniform vec3 uSunW;'))
      .replace('#include <color_fragment>', 'vec3 gN = normalize(vN + vec3(1e-6)) * (gl_FrontFacing ? 1.0 : -1.0); surface(gN); diffuseColor.rgb = kAlb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(kRough, 0.06, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kMetal;')
      .replace('#include <normal_fragment_maps>', `if (kH != 0.0) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1), dx = dFdx(kH), dy = dFdy(kH); vec3 bn = abs(dt) * normal - sign(dt) * clamp(1.0 - length(vViewPosition) * 0.06, 0.0, 1.0) * (dx * r1 + dy * r2); float bl = length(bn); if (bl > 1e-9) normal = bn / bl; }`) // edge-on pixels have no slope to speak of
      .replace('#include <opaque_fragment>', 'outgoingLight = finite(outgoingLight) ? max(outgoingLight, 0.0) : vec3(0.0); if (uHero > 0.5 && vL.z < -12.6) outgoingLight *= mix(vec3(1.0), vec3(0.62, 0.72, 0.86), smoothstep(9.0, 24.0, length(vViewPosition)) * smoothstep(-12.6, -14.0, vL.z)); /* from the brightly lit chancel the chapel behind looks dim and cool; inside it the eye has settled */ if (vS.x > 26.5 && vS.x < 28.5 && vL.z > -17.0) { outgoingLight *= 1.0 + 0.55 * smoothstep(8.0, 22.0, length(vViewPosition)) + 0.55 * smoothstep(5.0, 7.5, vL.y); float l = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), e = max(l - 0.70, 0.0); outgoingLight *= (min(l, 0.70) + e / (1.0 + e * 0.9)) / max(l, 1e-4) * mix(vec3(1.0, 0.86, 0.60), vec3(1.0), smoothstep(0.10, 0.85, l)); } /* gold keeps its colour in the highlights */ outgoingLight = min(outgoingLight, vec3(24.0));\n#include <opaque_fragment>')
      .replace('#include <lights_fragment_begin>', `
        vec3 geometryPosition = -vViewPosition, geometryNormal = normal, geometryViewDir = normalize(vViewPosition), geometryClearcoatNormal = vec3(0.0); IncidentLight directLight;
        { vec3 s = sunAt(vL + gN * 0.02); if (s.r + s.g + s.b > 0.0) { directLight.color = s; directLight.direction = normalize((viewMatrix * vec4(uSunW, 0.0)).xyz); directLight.visible = true; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }
        if (uHero > 0.5 && vL.z > 17.0 && vL.z < 42.5 && abs(vL.y - 7.4) < 3.6) { // the two nearest lanterns: a pool of light on shafts, capitals and arches that fades within a few metres
          float q = clamp((vL.z - 19.59) / 5.18, 0.0, 3.0), c0 = floor(q); for (int i = 0; i < 2; i++) { vec3 a = vec3(vL.x < 0.0 ? -5.3 : 5.3, 7.4, 19.59 + 5.18 * (c0 + float(i))), d = a - vL; float l2 = dot(d, d), w = max(0.0, 1.0 - l2 / 14.0); if (w <= 0.0) continue; d /= sqrt(l2); if (dot(d, gN) <= 0.0) continue;
            directLight.color = vec3(1.0, 0.70, 0.40) * (3.4 * w * w / (l2 + 0.12)) * mix(0.55, 1.0, kAO); directLight.direction = normalize((viewMatrix * vec4(d * uToL, 0.0)).xyz); directLight.visible = true; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }
        if (abs(vL.x) < 4.95 && vL.z < 9.3 && vL.z > -10.5) { // warm spotlights in the crossing, trained on the high altar and the lamp before it, and one on the altar table
          for (int i = 0; i < 3; i++) { vec3 a = i == 0 ? vec3(-3.6, 11.5, 11.0) : i == 1 ? vec3(3.6, 11.5, 11.0) : vec3(0.0, 13.0, 12.0), b = i == 2 ? vec3(0.0, 1.8, 6.0) : vec3(0.0, 4.6, -6.0), d = a - vL; float l = length(d); d /= l; float c = dot(d, normalize(a - b)), k = i == 2 ? smoothstep(0.93, 0.985, c) * 0.7 : smoothstep(0.955, 0.990, c) * (vL.z > -1.6 && vL.y > 5.0 ? 2.6 : vS.x > 26.5 && vS.x < 28.5 ? 2.5 : (vS.x > 28.5 && vS.x < 31.5) || abs(vS.x - 11.0) < 0.3 ? 2.3 : 0.95); k *= smoothstep(-10.5, -7.5, vL.z); if (k <= 0.0 || dot(d, gN) <= 0.0) continue;
            directLight.color = vec3(1.0, 0.80, 0.54) * k; directLight.direction = normalize((viewMatrix * vec4(d * uToL, 0.0)).xyz); directLight.visible = true; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }
        vec3 iblIrradiance = vec3(0.0), clearcoatRadiance = vec3(0.0), irradiance = giAt(vL, gN) * pow(vec3(max(kAO, 0.0)), vec3(0.94, 1.0, 1.1)), radiance = vec3(0.0);`)
      .replace('#include <lights_fragment_maps>', `{ vec3 r = reflect(-geometryViewDir, normal); r = normalize(mix(r, normal, material.roughness * material.roughness)); radiance = roomSpec(uToL * inverseTransformDirection(r, viewMatrix), vL, material.roughness, gN) * kAO; if (vS.x > 26.5 && vS.x < 28.5) { float l = dot(radiance, vec3(0.3, 0.59, 0.11)); radiance = vL.z < -17.0 ? radiance * 1.8 + vec3(0.17, 0.12, 0.06) * kAO : radiance * (1.45 + 1.7 * smoothstep(0.10, 0.60, l)) + vec3(0.05, 0.034, 0.014) * kAO; } if (uHero > 0.5 && metalnessFactor > 0.3 && abs(vL.x) < 3.0 && vL.z < -3.0 && vL.z > -9.0) { vec3 rl = uToL * inverseTransformDirection(r, viewMatrix); radiance = mix(radiance, chapelSpec(rl, vL, material.roughness) * 2.2 * mix(0.45, 1.0, kAO), smoothstep(0.05, 0.5, -rl.z) * smoothstep(-0.2, 0.4, -gN.z)); } }`)
      .replace('#include <emissivemap_fragment>', `if (abs(vS.x - 11.0) < 0.3) totalEmissiveRadiance += vec3(0.40, 0.24, 0.105); else if (abs(vS.x - 19.0) < 0.3) { // ruby glass: deep at the edge, where one looks through more of it, clearer in the middle, with the flame low down inside
        float c = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), h = (vL.y - 7.60) / 0.12; totalEmissiveRadiance += mix(vec3(0.010, 0.0002, 0.0004), vec3(0.20, 0.002, 0.003), c * c * c) + vec3(1.3, 0.30, 0.03) * exp(-h * h) * smoothstep(0.62, 1.0, c); }`);
  };
  m.customProgramCacheKey = () => 'bas-solid'; return m;
}
// Should a phone refuse the shader above, the church stands in plain colours instead of not at all
export function plain(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; varying vec3 vT; varying float vAo, vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = aC.rgb * aC.rgb; vAo = aC.a; vUp = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; varying float vAo, vUp;').replace('#include <opaque_fragment>', 'outgoingLight = vT * vec3(0.78, 0.68, 0.55) * (0.75 + 0.25 * vUp) * (0.35 + 0.65 * vAo);\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'bas-plain'; m.needsUpdate = true;
}


export function glassMat(U, atlas) { // the windows seen from inside: colour, uneven old glass, and the low sun behind the western ones
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uMap: { value: atlas } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 aG; varying vec2 vU, vA; varying vec3 vW, vL; void main() { vU = uv; vA = aG; vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vU, vA; varying vec3 vW, vL; uniform sampler2D uMap; uniform vec3 uSunW;
${NOISE}
void main() {
#include <logdepthbuf_fragment>
  vec3 c = texture2D(uMap, vU).rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); vec3 v = normalize(vW - cameraPosition);
  c = mix(vec3(l), c, 1.25); c = max(c, 0.0); float s = max(0.0, dot(v, uSunW)); float old = 0.82 + 0.3 * n3(vL * 5.0) + 0.12 * n3(vL * 31.0);
  float up = mix(0.75, 1.1, smoothstep(2.0, 12.0, vL.y)); float k = mix(1.5 * up, 3.0 * up + 9.0 * pow(s, 24.0) + 3.0 * pow(s, 5.0), vA.y);
  gl_FragColor = vec4(c * k * vA.x * old + 0.004, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}
export function glowMat(U, kind) { // 0 lamp glass, 1 votive cups, 2 flames
  return new THREE.ShaderMaterial({ uniforms: U, transparent: kind === 2, blending: kind === 2 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: kind !== 2, defines: { KIND: kind }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aT; varying vec3 vO, vNv; varying vec2 vU; varying float vT; uniform float uTime;
void main() { vO = position; vU = uv; vT = aT; vec4 m = instanceMatrix * vec4(position, 1.0);
#if KIND == 2
  float f = uTime * 6.0 + aT * 41.0; vec4 v = viewMatrix * modelMatrix * vec4(instanceMatrix[3].xyz, 1.0); vec2 q = position.xy * vec2(0.055, 0.12) * (0.92 + 0.1 * sin(f) * sin(f * 0.37)); q.x += (uv.y * uv.y) * 0.010 * sin(f * 0.8 + aT * 9.0); v.xy += q; vNv = vec3(0.0, 0.0, 1.0); gl_Position = projectionMatrix * v;
#else
  vNv = normalize(normalMatrix * (mat3(instanceMatrix) * normal)); gl_Position = projectionMatrix * modelViewMatrix * m;
#endif
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vO, vNv; varying vec2 vU; varying float vT; uniform float uTime;
void main() {
#include <logdepthbuf_fragment>
  float fl = 0.88 + 0.08 * sin(uTime * 7.0 + vT * 40.0) + 0.06 * sin(uTime * 11.3 + vT * 91.0); vec3 c; float a = 1.0;
#if KIND == 0
  float g = exp(-pow(abs((vO.y - 0.48) * 4.5), 2.0)); c = vec3(1.0, 0.60, 0.24) * (0.8 + 4.2 * g * pow(max(vNv.z, 0.0), 1.5));
#elif KIND == 1
  vec3 t = vT > 0.5 ? vec3(1.0, 0.045, 0.03) : vec3(0.05, 0.16, 1.0); float g = exp(-pow(abs((vO.y - 0.024) * 38.0), 2.0)); c = t * (0.22 + 2.6 * g * fl) + vec3(1.0, 0.5, 0.15) * pow(g, 6.0) * 1.3 * fl;
#else
  vec2 q = vU * 2.0 - 1.0; float w = 0.62 * sqrt(max(0.0, 1.0 - vU.y)) * smoothstep(0.0, 0.22, vU.y), d = abs(q.x) / max(w, 1e-3); a = smoothstep(1.0, 0.25, d) * smoothstep(0.02, 0.12, vU.y); c = mix(vec3(1.0, 0.36, 0.07), vec3(1.0, 0.82, 0.45), smoothstep(0.9, 0.1, d)) * 9.0 * fl * a * mix(vec3(0.3, 0.4, 1.0), vec3(1.0), smoothstep(0.02, 0.3, vU.y));
#endif
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}
