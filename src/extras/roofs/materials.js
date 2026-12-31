// Roof and metal materials. Everything is laid out in metres from world position (or from true-scale UVs on the hand-built
// halls), so a roof needs no texture coordinates, and every slate, tile, pan and leaf draws its own random numbers: nothing
// repeats, near or far. Detail fades out by pixel footprint and leaves the right average behind.
//   makeRoofMaterials(ctx) -> { slate, clay, copper, patina, flat, flash, iron, bronze, galvanised, gold, lead }
//   roofPatch(mat, kind, opts) puts one of the surfaces on an existing material. In the stage call install(mat) afterwards.
// Metals work on any static geometry, instanced or not: iron (gloss black paint), bronze, galvanised, lead, copper.
import { small } from '../../small.js';
import * as THREE from 'three';
import { patch, installMaterial } from '../../materials.js';

const COMMON = `
uniform vec3 uRSun;
float rH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 rH3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float rN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(rH(i), rH(i + vec2(1.0, 0.0)), f.x), mix(rH(i + vec2(0.0, 1.0)), rH(i + 1.0), f.x), f.y); }
float rH1(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float rN3(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
  return mix(mix(mix(rH1(i), rH1(i + vec3(1,0,0)), f.x), mix(rH1(i + vec3(0,1,0)), rH1(i + vec3(1,1,0)), f.x), f.y), mix(mix(rH1(i + vec3(0,0,1)), rH1(i + vec3(1,0,1)), f.x), mix(rH1(i + vec3(0,1,1)), rH1(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
// rt along the eave, rb up the slope, q metres in that frame, dx/dy its screen derivatives, fu/fv the footprint
const FRAME_WORLD = `
  float rs = max(length(rn.xz), 1e-3); vec3 rt = vec3(rn.z, 0.0, -rn.x) / rs, rb = cross(rn, rt);
  vec3 pX = dFdx(vRP), pY = dFdy(vRP); vec2 q = vec2(dot(vRP, rt), vRP.y / rs), dx = vec2(dot(pX, rt), dot(pX, rb)), dy = vec2(dot(pY, rt), dot(pY, rb));`;
const FRAME_UV = (sx, sy) => `
  vec3 pX = dFdx(vRP), pY = dFdy(vRP); vec2 q = vRUv * vec2(${sx.toFixed(3)}, ${sy.toFixed(3)}), dx = dFdx(q), dy = dFdy(q);
  vec3 rp1 = cross(pY, rn), rp2 = cross(rn, pX), rt = rp1 * dx.x + rp2 * dy.x, rb = rp1 * dx.y + rp2 * dy.y;
  float rk = inversesqrt(max(max(dot(rt, rt), dot(rb, rb)), 1e-20)); rt *= rk; rb *= rk;`;
const FOOT = `
  float fu = length(vec2(dx.x, dy.x)), fv = length(vec2(dx.y, dy.y)), sunN = max(dot(uRSun, rn), 0.06), sunB = dot(uRSun, rb) / sunN, sunT = dot(uRSun, rt) / sunN;`;

const SLATE = `
  const float E = 0.215, WD = 0.27;
  float cl = (q.y + (rN(vec2(q.x * 0.35, floor(q.y / 2.0))) - 0.5) * 0.02) / E, row = floor(cl), ly = cl - row;
  float x = q.x / WD + rH(vec2(row, 3.0)) * 7.0, i = floor(x), fx = x - i;
  #define RJ(k) ((rH(vec2(k, row + 0.5)) - 0.5) * 0.42)
  if (fx < RJ(i)) i -= 1.0; else if (fx > 1.0 + RJ(i + 1.0)) i += 1.0;
  float lo = i + RJ(i), w = i + 1.0 + RJ(i + 1.0) - lo, lx = (x - lo) / w;
  vec3 h = rH3(vec2(i, row)), g = rH3(vec2(row + 17.0, i + 5.0));
  // how much of a single slate, and of its surface, this pixel can still show
  float one = (1.0 - smoothstep(0.09, 0.30, fu)) * (1.0 - smoothstep(0.08, 0.26, fv)), near = (1.0 - smoothstep(0.012, 0.075, max(fu, fv)));
  float fl = g.x < 0.5 ? -1.0 : 1.0; vec2 cell = vec2(floor(h.x * 3.999), floor(fract(h.x * 57.0) * 3.999));
  vec2 lc = vec2(fl > 0.0 ? lx : 1.0 - lx, clamp(ly - (g.y - 0.5) * 0.035, 0.0, 1.0)), at = (cell + 0.006 + 0.988 * lc) * 0.25;
  vec2 gs = vec2(fl / (w * WD), 1.0 / E) * 0.25;
  vec4 tn = textureGrad(uSlN, at, dx * gs, dy * gs), tc = textureGrad(uSlC, at, dx * gs, dy * gs);
  // stone: mostly grey, with the green and purple beds this roof was laid with
  float gr = vRT.x, pu = vRT.y, kd = 1.0 - gr - pu - 0.035;
  vec3 c0 = vec3(0.056, 0.061, 0.068), c1 = vec3(0.112, 0.118, 0.127), c2 = vec3(0.090, 0.108, 0.094), c3 = vec3(0.103, 0.086, 0.099), c4 = vec3(0.150, 0.132, 0.106);
  vec3 mean = (c0 * 0.45 + c1 * 0.55) * kd + c2 * gr + c3 * pu + c4 * 0.035;
  vec3 col = h.y < gr ? c2 : h.y < gr + pu ? c3 : h.y < gr + pu + 0.035 ? c4 : mix(c0, c1, smoothstep(0.15, 0.85, h.z));
  if (vRT.x < -0.5) { vec3 w0 = mix(vec3(0.105, 0.066, 0.040), vec3(0.135, 0.112, 0.086), smoothstep(0.38, 0.54, vRT.y)); mean = w0; col = w0 * (0.62 + 0.76 * h.z) * (h.y < 0.12 ? vec3(1.25, 1.2, 1.15) : vec3(1.0)); } // wooden shingles: brown, or weathered to grey
  #ifdef SL_BAND
  { float bk = 1.0 - smoothstep(0.35, 1.1, fv / (SL_BAND * E)), bd = mod(row, 2.0 * SL_BAND) < SL_BAND ? 0.0 : 1.0; vec3 k = mix((SL_LIGHT + SL_DARK) * 0.5, mix(SL_LIGHT, SL_DARK, bd), bk), odd = h.y > 0.985 ? vec3(0.21, 0.206, 0.195) : h.y < 0.05 ? k * vec3(1.18, 1.05, 0.86) : k; mean = k; col = odd; }   // polychrome slate: bands of courses, a few odd ones among them
  #endif
  col *= 0.76 + 0.48 * g.z; col = mix(mean, col, one);
  { vec2 m4 = vec2(q.x / (WD * 3.0), q.y / (E * 3.0)); float grp = rH(floor(m4 + vec2(rH(vec2(floor(m4.y), 5.0)) * 3.0, 0.0))) * 0.4 + rN(m4 * 0.8 + 11.0) * 0.6, far = (1.0 - one) * (1.0 - smoothstep(0.35, 1.1, max(fu, fv))); col *= 1.0 + (grp - 0.5) * 0.22 * far; }   // from afar: handfuls of slates off one pallet
  #ifdef SL_PALE
  if (vRP.x > SL_PALE.x && vRP.x < SL_PALE.y && vRP.z > SL_PALE.z && vRP.z < SL_PALE.w) col = mix(col, vec3(dot(col, vec3(0.33))) * vec3(1.0, 1.01, 1.02), 0.6) * 1.4;   // a hall laid in one pale silver-grey slate
  #endif
  // roof-scale weathering: broad drift, runs down the slope, bays relaid with newer stone, the odd scatter of darker slates
  float drift = rN(q * vec2(0.16, 0.22) + vRT.w * 91.0) * 0.6 + rN(q * 0.71 + 7.0) * 0.4, run = rN(vec2(q.x * 2.3, q.y * 0.17)) * 0.6 + rN(vec2(q.x * 7.0, q.y * 0.4)) * 0.4;
  float patchy = smoothstep(0.70, 0.76, rN(floor(vec2(q.x * 0.9, q.y * 1.5)) * 0.23 + vRT.w * 37.0));
  col *= 1.0 + (drift - 0.5) * 0.42 + (run - 0.5) * 0.30 * (1.0 - smoothstep(0.25, 1.0, fu)); col = mix(col, col * vec3(0.72, 0.74, 0.80), patchy * 0.8);
  col = mix(col, col * vec3(1.12, 1.06, 0.94), smoothstep(0.45, 0.8, run) * 0.5);
  col *= vRT.z * (1.0 + (tc.r - 0.5) * 2.1 * near);
  float north = smoothstep(0.2, -0.7, rn.z), lic = tc.g * smoothstep(0.75 - 0.45 * north, 1.0, drift * 0.6 + g.x * 0.55) * near;
  col = mix(col, fract(g.y * 7.0) > 0.86 ? vec3(0.34, 0.25, 0.075) : vec3(0.27, 0.29, 0.235), lic * 0.85);
  // relief: each slate sits at its own slight tilt, its tail stands proud of the course below and shades it
  float th = 0.006 + 0.007 * h.z, open = (1.0 - smoothstep(0.40, 0.56, tc.b)) * one, reach = 1.0 - clamp(th * sunB / E, 0.0, 0.4), soft = 0.02 + fv / E * 0.5;
  float shade = sunB > 0.0 ? smoothstep(reach - soft, reach + soft, ly) * clamp(sunB * 3.0, 0.0, 1.0) : 0.0, ao = smoothstep(0.88, 1.0, ly) * 0.38;
  float tail = 1.0 - smoothstep(0.02, 0.055 + fv / E, ly);
  rN_ = rn + (rt * (g.x - 0.5) * 0.085 + rb * (g.y - 0.5) * 0.075) * one + (rt * (tn.x * 2.0 - 1.0) * fl + rb * (tn.y * 2.0 - 1.0)) * near * 0.95 - rb * tail * 0.55 * one;
  col *= mix(1.0, 0.20, open) * (1.0 - 0.62 * shade * one) * (1.0 - ao * one) * mix(0.90, 1.0, one);
  rA = col; rR = clamp(mix(0.82, tn.z + (h.z - 0.5) * 0.20 + 0.08, one), 0.38, 1.0); rM = 0.0;`;

const CLAY = `
  const float E = 0.34, WD = 0.235;
  float cl = q.y / E, row = floor(cl), ly = cl - row, x = q.x / WD, i = floor(x), lx = (x - i) * 2.0 - 1.0; vec3 h = rH3(vec2(i, row)), g = rH3(vec2(row, i + 9.0));
  float one = (1.0 - smoothstep(0.08, 0.24, fu)) * (1.0 - smoothstep(0.12, 0.34, fv)), near = 1.0 - smoothstep(0.004, 0.03, max(fu, fv));
  // cover tiles half-round over shadowed pans
  float a = abs(lx) / 0.70, cov = 1.0 - smoothstep(0.97, 1.03, a), nx = cov > 0.5 ? clamp(lx / 0.70, -0.96, 0.96) : -sign(lx) * (1.0 - (abs(lx) - 0.70) / 0.30) * 0.7;
  vec3 mean = vec3(0.285, 0.112, 0.058), col = mix(vec3(0.33, 0.135, 0.068), vec3(0.20, 0.066, 0.040), h.y); col = h.x > 0.9 ? vec3(0.40, 0.21, 0.12) : h.x < 0.07 ? vec3(0.115, 0.052, 0.040) : col; col *= 0.82 + 0.36 * g.z;
  float drift = rN(q * 0.3 + vRT.w * 91.0), run = rN(vec2(q.x * 3.0, q.y * 0.25)), fine = rN(q * 160.0) * 0.6 + rN(q * 47.0) * 0.4;
  col = mix(mean * 0.72, col, one) * (1.0 + (drift - 0.5) * 0.4) * (1.0 + (fine - 0.5) * 0.35 * near);
  col = mix(col, vec3(0.085, 0.075, 0.062), smoothstep(0.55, 0.9, run) * 0.45); col = mix(col, vec3(0.30, 0.31, 0.24), smoothstep(0.66, 0.95, rN(q * 41.0) * 0.45 + fine * 0.2 + drift * 0.35) * near * 0.6);
  float side = clamp((lx * sign(sunT) - 0.55) * 3.0, 0.0, 1.0) * clamp(abs(sunT), 0.0, 1.0);
  col *= mix(1.0, mix(0.34, 1.0, cov), one) * (1.0 - 0.45 * smoothstep(0.93, 1.0, ly) * one) * (1.0 - 0.35 * side * one * (1.0 - cov));
  rN_ = rn + (rt * nx * 1.3 / max(sqrt(1.0 - nx * nx), 0.35) + rt * (g.x - 0.5) * 0.12 - rb * (1.0 - smoothstep(0.02, 0.06, ly)) * 0.7) * one + (rt * (rN(q * 90.0) - 0.5) + rb * (rN(q * 90.0 + 31.0) - 0.5)) * 0.18 * near;
  rA = col; rR = 0.78 + 0.1 * (fine - 0.5); rM = 0.0;`;

// standing seam: PATINA 0 new-penny brown to 1 full verdigris
const SEAM = (patina) => `
  const float WD = 0.44; float x = q.x / WD, i = floor(x), lx = (x - i - 0.5) * WD; vec3 h = rH3(vec2(i, floor(q.y / 5.6 + rH(vec2(i, 2.0)))));
  float one = 1.0 - smoothstep(0.12, 0.40, fu), near = 1.0 - smoothstep(0.006, 0.04, max(fu, fv)), e = WD * 0.5 - abs(lx), aa = fu * 0.7;
  float ridge = 1.0 - smoothstep(0.011 - aa * 0.3, 0.014 + aa, e), k = min(1.0, 0.018 / max(fu, 0.018));
  float sh = clamp((0.036 * abs(sunT) - (sunT > 0.0 ? WD * 0.5 - lx : WD * 0.5 + lx)) / 0.02 + 0.5, 0.0, 1.0) * step(0.1, abs(sunT));
  float run = rN(vec2(q.x * 9.0, q.y * 0.35)) * 0.55 + rN(vec2(q.x * 2.2, q.y * 0.2)) * 0.45, blot = rN(q * 1.3 + vRT.w * 53.0) * 0.6 + rN(q * 6.1) * 0.4, fine = rN(q * 70.0);
  float pat = clamp(${patina.toFixed(2)} * 1.45 - 0.22 + (blot - 0.5) * 0.75 + (run - 0.5) * 0.65 + (h.x - 0.5) * 0.12 + ridge * 0.12, 0.0, 1.0);
  vec3 brown = mix(vec3(0.36, 0.180, 0.105), vec3(0.175, 0.098, 0.064), blot), green = mix(vec3(0.150, 0.285, 0.225), vec3(0.270, 0.415, 0.340), run) * (0.9 + 0.2 * h.y) * (1.0 + (fine - 0.5) * 0.25 * near);
  float ox = smoothstep(0.28, 0.62, pat); rA = mix(brown, green, ox); rA = mix(rA, vec3(0.075, 0.070, 0.058), smoothstep(0.70, 0.95, 1.0 - run) * 0.45 * ox);
  rA *= (1.0 - 0.55 * sh * one * k) * (1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.03, e - 0.012)) * one * k);
  vec2 can = vec2(rN(vec2(lx * 4.0 + i * 13.0, q.y * 0.9)) - 0.5, rN(vec2(lx * 3.0 + i * 7.0, q.y * 1.7 + 9.0)) - 0.5);
  rN_ = rn + rt * can.x * 0.07 + rb * can.y * 0.05 + rt * sign(lx) * smoothstep(0.026, 0.012, e) * (1.0 - smoothstep(0.012, 0.004, e)) * -1.1 * one * k;
  rR = mix(0.36 + blot * 0.16, 0.74, ox); rM = mix(0.92, 0.08, ox);`;

// flat roofs. vRT: x surface (0 black EPDM, 1 white TPO, 2 river ballast, 3 gravelled built-up), y lightness, z sheet direction, w seed
const FLAT = `
  float ca = cos(vRT.z), sa = sin(vRT.z); vec3 P = vRP; vec3 rt = vec3(ca, 0.0, -sa), rb = vec3(-sa, 0.0, -ca);
  vec3 pX = dFdx(P), pY = dFdy(P); vec2 q = vec2(dot(P, rt), dot(P, rb)), dx = vec2(dot(pX, rt), dot(pX, rb)), dy = vec2(dot(pY, rt), dot(pY, rb));
  float f = max(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), near = 1.0 - smoothstep(0.004, 0.03, f), mid = 1.0 - smoothstep(0.03, 0.16, f);
  float drift = rN(q * 0.11 + vRT.w * 61.0) * 0.55 + rN(q * 0.43) * 0.3 + rN(q * 1.7) * 0.15;
  // ponds leave a dirty bed with a crisp tide line
  float pn = rN(q * 0.17 + vRT.w * 29.0 + 40.0) * 0.8 + rN(q * 0.9) * 0.2, pond = smoothstep(0.60, 0.74, pn), tide = smoothstep(0.60, 0.63, pn) * (1.0 - smoothstep(0.63, 0.68, pn));
  rN_ = rn; rM = 0.0;
  if (vRT.x < 1.5) {
    float wh = step(0.5, vRT.x), SW = mix(3.05, 2.0, wh), s = q.x / SW + vRT.w * 5.0, i = floor(s), e = (s - i) * SW, el = q.y / 14.0 + rH(vec2(i, 5.0)), ee = (el - floor(el)) * 14.0;
    float lw = 0.012 + f, k = min(1.0, 0.06 / f), lap = max(1.0 - smoothstep(lw * 0.5, lw, abs(e - 0.05)), 1.0 - smoothstep(lw * 0.5, lw, abs(ee - 0.08))) * k, dirt = (1.0 - smoothstep(0.0, 0.40, min(e, ee))) * (0.35 + 0.65 * rN(q * vec2(3.0, 0.6))), sheet = rH(vec2(i, floor(el)) + 0.5);
    vec3 base = mix(vec3(0.052, 0.053, 0.055), vec3(0.56, 0.555, 0.53), wh) * (0.8 + 0.4 * vRT.y) * (0.88 + 0.24 * sheet);
    base *= 1.0 + (1.0 - smoothstep(0.15, 0.15 + f, min(e, ee))) * mix(0.16, -0.07, wh);   // the lap, primed and rolled, weathers on its own
    base *= 1.0 + (drift - 0.5) * 0.5 + (rN(q * 90.0) - 0.5) * 0.1 * near;
    vec3 mud = mix(vec3(0.105, 0.098, 0.085), vec3(0.30, 0.28, 0.24), wh);
    base = mix(base, mud, clamp(pond * (0.16 + 0.26 * rN(q * 1.3 + 9.0)) + tide * 0.13 + dirt * mix(0.34, 0.26, wh) + 0.22 * smoothstep(0.45, 0.8, rN(vec2(q.x * 1.1, q.y * 0.12) + 30.0)), 0.0, 0.85)); base *= 1.0 - lap * mix(0.45, 0.25, wh);
    vec2 pc = floor(q / 7.0); vec3 ph = rH3(pc + vRT.w * 100.0); vec2 pd = abs(q - (pc + 0.2 + 0.6 * ph.xy) * 7.0) - vec2(0.18 + 0.3 * ph.z, 0.16); float pt = 1.0 - smoothstep(0.0, 0.012 + f, max(pd.x, pd.y));
    if (ph.z > 0.62) base *= 1.0 + pt * (wh > 0.5 ? 0.10 : 0.55);
    vec2 rc = floor(q / 19.0); vec3 rh = rH3(rc + vRT.w * 77.0 + 3.0); vec2 rd = abs(q - (rc + 0.25 + 0.5 * rh.xy) * 19.0) - vec2(0.9 + 2.2 * rh.z, 0.7 + 1.6 * rh.x); float big = (1.0 - smoothstep(0.0, 0.03 + f, max(rd.x, rd.y))) * step(0.45, rh.y); base = mix(base, mix(vec3(0.085, 0.086, 0.088), vec3(0.62, 0.62, 0.60), wh) * (0.92 + 0.16 * drift), big * 0.8);   // a stretch laid anew
    rN_ += (rt * (rN(q * 1.9) - 0.5) + rb * (rN(q * 1.9 + 50.0) - 0.5)) * 0.10 + (rt * step(e, 0.05) * lap + rb * step(ee, 0.08) * lap) * 0.4;
    rA = base; rR = mix(0.76, 0.62, wh) + drift * 0.2 - pond * 0.06;
  } else {
    float sz = vRT.x < 2.5 ? 0.045 : 0.014; vec2 v = q / sz, vi = floor(v), vf = v - vi; float d1 = 9.0, d2 = 9.0; vec2 id = vi, to = vec2(0.0);
    if (mid > 0.0) for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 o = vec2(a, b), r = o + 0.15 + 0.7 * rH3(vi + o).xy - vf; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = vi + o; to = r; } else if (d < d2) d2 = d; }
    vec3 h = rH3(id + 3.0); float det = 1.0 - smoothstep(sz * 0.35, sz * 1.4, f), gap = smoothstep(0.0, 0.28, sqrt(d2) - sqrt(d1));
    vec3 mean = mix(vec3(0.235, 0.222, 0.198), vec3(0.17, 0.165, 0.155), step(2.5, vRT.x)) * (0.7 + 0.75 * vRT.y), c = mix(vec3(0.62), vec3(1.55, 1.48, 1.36), h.x); c = h.y > 0.85 ? c * vec3(1.15, 0.86, 0.70) : h.y < 0.12 ? c * vec3(0.55, 0.58, 0.62) : c;
    rA = mean * mix(vec3(0.92), c * mix(0.22, 1.05, gap), det) * (1.0 + (drift - 0.5) * 0.55) * (1.0 + (rN(q * 2.7) - 0.5) * 0.22);
    rA = mix(rA, rA * vec3(0.62, 0.63, 0.60), pond * 0.75 + tide * 0.2); rA *= 1.0 + 0.30 * (rN(vec2(q.x * 0.55, q.y * 0.07) + vRT.w * 13.0) - 0.5);   // raked out in long strips
    rA = mix(rA, vec3(0.105, 0.115, 0.055), 0.45 * smoothstep(0.60, 0.80, rN(q * 0.34 + 90.0) * 0.6 + rN(q * 1.9 + 12.0) * 0.4));   // moss where it stays wet
    // ballast kicked aside leaves the membrane showing
    rA = mix(rA, vec3(0.06), smoothstep(0.78, 0.84, rN(q * 0.8 + 77.0) * 0.7 + rN(q * 6.0) * 0.3) * 0.75);
    rN_ -= (rt * to.x + rb * to.y) * 0.9 * det; rR = 0.86 - h.z * 0.2 * det;
  }`;

const GOLD = `
  // 23 ct leaf: squares about 85 mm laid in rows with a small lap, each burnished a little differently, over sheet that is not quite true
  float cl = q.y / 0.078, row = floor(cl), ly = cl - row, x = q.x / 0.078 + rH(vec2(row, 1.0)) * 5.0, i = floor(x), lx = x - i; vec3 h = rH3(vec2(i, row)), g = rH3(vec2(row + 9.0, i));
  float f = max(fu, fv), one = 1.0 - smoothstep(0.02, 0.075, f), near = 1.0 - smoothstep(0.003, 0.02, f), rough2 = (rN(q * 60.0) - 0.5) * 0.10;
  float lap = max(1.0 - smoothstep(0.05, 0.10, lx + rough2), 1.0 - smoothstep(0.05, 0.10, ly + rough2)), worn = smoothstep(0.80, 0.93, rN(q * 9.0) * 0.5 + rN(q * 31.0) * 0.35 + h.z * 0.2);
  float panel = rN(q * vec2(0.9, 0.7) + 3.0);
  rA = mix(vec3(1.0, 0.525, 0.105), vec3(1.0, 0.585, 0.150), panel) * (1.0 + (h.x - 0.5) * 0.07 * one); rA = mix(rA, rA * vec3(1.02, 1.06, 1.18), lap * 0.35 * one);
  rA = mix(rA, vec3(0.62, 0.33, 0.12), worn * 0.45 * near);
  rR = 0.235 + 0.05 * h.y * one + 0.05 * (1.0 - one) + 0.10 * worn * near + 0.05 * lap * near; rM = 1.0;
  vec2 dent = vec2(rN(q * 1.35) + 0.45 * rN(q * 3.3), rN(q * 1.35 + 19.0) + 0.45 * rN(q * 3.3 + 8.0)) - 0.725;
  vec2 cr = vec2(rN(q * vec2(240.0, 45.0)) - 0.5, rN(q * vec2(45.0, 240.0)) - 0.5);
  rN_ = rn + rt * (dent.x * 0.085 + (h.x - 0.5) * 0.018 * one + cr.x * 0.05 * near) + rb * (dent.y * 0.085 + (g.y - 0.5) * 0.018 * one + cr.y * 0.05 * near);`;

// Metals for small parts: no preferred direction except down.
const METAL_PRE = `
  vec3 P = vRP; float f = length(fwidth(P)), near = 1.0 - smoothstep(0.003, 0.02, f), mid = 1.0 - smoothstep(0.03, 0.2, f);
  float blot = rN3(P * 3.1) * 0.6 + rN3(P * 11.0) * 0.4, run = rN3(P * vec3(23.0, 1.3, 23.0)), fine = rN3(P * 130.0); vec3 bump = vec3(rN3(P * 55.0), rN3(P * 55.0 + 17.0), rN3(P * 55.0 + 41.0)) - 0.5; vec3 tint = diffuseColor.rgb;`;
const METALS = {
  iron: `${METAL_PRE}
    float chip = smoothstep(0.80, 0.86, rN3(P * 38.0) * 0.55 + blot * 0.35 + (1.0 - rn.y) * 0.05 + 0.08) * near;
    rA = vec3(0.017, 0.018, 0.019) * (0.85 + blot * 0.4); rA = mix(rA, vec3(0.075, 0.072, 0.066), smoothstep(0.55, 0.95, rn.y) * (0.25 + 0.45 * blot)); rA = mix(rA, vec3(0.15, 0.058, 0.026), chip);
    rR = 0.36 + 0.16 * blot + chip * 0.4 + 0.12 * smoothstep(0.5, 1.0, rn.y); rM = 0.0; rN_ = rn + bump * vec3(0.12, 0.05, 0.12) * near;`,
  bronze: `${METAL_PRE}
    float gn = smoothstep(0.46, 0.92, run * 0.45 + blot * 0.45 + 0.14 * rn.y + (0.5 - fine) * 0.16), rub = smoothstep(0.62, 0.85, blot) * (1.0 - gn);
    rA = mix(vec3(0.115, 0.066, 0.034), vec3(0.30, 0.170, 0.075), rub * 0.6) * (0.85 + 0.3 * fine); rA = mix(rA, vec3(0.110, 0.180, 0.145), gn * 0.7); rA *= tint;
    rR = mix(0.40 - rub * 0.1, 0.78, gn); rM = mix(0.9, 0.15, gn); rN_ = rn + bump * 0.10 * near;`,
  galvanised: `${METAL_PRE}
    // zinc spangle: flat crystals a couple of centimetres across, each catching the sky at its own angle
    vec3 v = P * 46.0, vi = floor(v), vf = v - vi, id = vi; float d1 = 9.0; if (mid > 0.0) for (int a = 0; a < 8; a++) { vec3 o = vec3(a & 1, (a >> 1) & 1, a >> 2) + step(vf, vec3(0.5)) * -1.0, r = o + 0.2 + 0.6 * vec3(rH1(vi + o), rH1(vi + o + 7.0), rH1(vi + o + 13.0)) - vf; float d = dot(r, r); if (d < d1) { d1 = d; id = vi + o; } }
    float s = rH1(id + 2.0), s2 = rH1(id + 31.0), sp = 1.0 - smoothstep(0.006, 0.04, f), dirt = smoothstep(0.5, 0.95, run) * (1.0 - abs(rn.y)) + smoothstep(0.6, 1.0, rn.y) * blot * 0.6;
    rA = vec3(0.50, 0.52, 0.54) * (0.86 + 0.28 * mix(0.5, s, sp)) * (0.9 + 0.2 * blot); rA = mix(rA, vec3(0.27, 0.255, 0.23), dirt * 0.45); rA *= tint;
    rR = 0.44 + 0.20 * mix(0.5, s2, sp) + dirt * 0.18; rM = 0.82 - dirt * 0.45; rN_ = rn + (vec3(s, s2, fract(s * 7.0 + s2)) - 0.5) * 0.09 * sp + bump * 0.03 * near;`,
  lead: `${METAL_PRE}
    float ox = smoothstep(0.4, 0.8, run * 0.6 + blot * 0.4); rA = mix(vec3(0.17, 0.18, 0.195), vec3(0.34, 0.35, 0.36), ox) * (0.92 + 0.16 * fine) * tint; rR = 0.52 + 0.2 * ox; rM = 0.55 - 0.4 * ox;
    rN_ = rn + (vec3(rN3(P * 2.7), rN3(P * 2.7 + 5.0), rN3(P * 2.7 + 9.0)) - 0.5) * 0.16 + bump * 0.05 * near;`,
  // brake-formed copper trim gone statuary brown, greening where water sits and runs
  flash: `${METAL_PRE}
    float gn = smoothstep(0.42, 0.92, run * 0.45 + blot * 0.40 + rN3(P * 37.0) * 0.15 + (fine - 0.5) * 0.12 + 0.05 * rn.y); rA = mix(vec3(0.185, 0.098, 0.060), vec3(0.082, 0.052, 0.040), blot); rA = mix(rA, vec3(0.120, 0.165, 0.138), gn * 0.62) * tint;
    rR = mix(0.42 + 0.14 * blot, 0.76, gn); rM = mix(0.85, 0.12, gn); rN_ = rn + (vec3(rN3(P * 4.0), rN3(P * 4.0 + 5.0), rN3(P * 4.0 + 9.0)) - 0.5) * 0.10 + bump * 0.04 * near;`,
};
export const METAL_KINDS = Object.keys(METALS);

let TEX = null; const uSun = { value: new THREE.Vector3(0, 1, 0) };
async function atlas(ctx) {
  if (TEX) return TEX;
  const dir = new URL(`../../../assets/roofs/${small(ctx.lite) ? '512/' : ''}`, import.meta.url).href, L = new THREE.TextureLoader();
  const get = async (n) => { const t = await L.loadAsync(dir + n + '.webp'); t.anisotropy = Math.min(ctx.lite ? 2 : 8, ctx.renderer.capabilities.getMaxAnisotropy()); return t; };
  const [n, c] = await Promise.all([get('slate_n'), get('slate_c')]); return (TEX = { n: { value: n }, c: { value: c } });
}

/** kind: slate | clay | copper | patina | flat | gold | iron | bronze | galvanised | lead | flash.
 *  opts.band: { n, light, dark } slate in bands of n courses; opts.pale: [x0, x1, z0, z1] world box roofed in pale slate.
 *  opts.hall: the material already carries vGP/vGN (src/godquad.js); courses are laid out per flat facet. opts.when: GLSL condition, the surface only goes where it holds. opts.tint: baked green of the usual hall; darker or paler ones keep half their difference.
 *  opts.uv: [metres per u, metres per v] lays the surface out from the mesh UVs instead of world position; opts.tone: vRT when there is no aRoof attribute. */
export function roofPatch(mat, kind, { uv = null, tone = [0.12, 0.08, 1, 0.37], attr = false, band = null, pale = null, hall = false, when = null, tint = 0 } = {}) {
  const metal = METALS[kind], body = metal || { slate: SLATE, clay: CLAY, copper: SEAM(0.25), patina: SEAM(0.85), flat: FLAT, gold: GOLD }[kind];
  const frame = metal || kind === 'flat' ? '' : (uv ? FRAME_UV(...uv) : FRAME_WORLD) + FOOT, v4 = tone.map((t) => t.toFixed(3)).join(','), v3 = (c) => `vec3(${c.map((t) => t.toFixed(4)).join(', ')})`, DEF = (band ? `#define SL_BAND ${band.n.toFixed(1)}\n#define SL_LIGHT ${v3(band.light)}\n#define SL_DARK ${v3(band.dark)}\n` : '') + (hall ? '#define vRP vGP\n#define vRN vGN\n' : '') + (pale ? `#define SL_PALE vec4(${pale.map((t) => t.toFixed(1)).join(', ')})\n` : '');
  return patch(mat, `roof-${kind}-${uv || ''}-${attr ? 'a' : v4}${band ? 'b' + band.n : ''}${pale ? 'p' : ''}${hall ? 'h' : ''}${when ? 'w' : ''}${tint ? 't' : ''}`, (sh) => {
    sh.uniforms.uRSun = uSun; if (kind === 'slate') { sh.uniforms.uSlN = TEX.n; sh.uniforms.uSlC = TEX.c; }
    const V = uv ? '\nvarying vec2 vRUv;' : '', F = hall && !uv && !when ? '\nflat varying vec3 vRF;' : '', own = hall ? '' : '\nvarying vec3 vRP; varying vec3 vRN;';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${own}${V}${F}${attr ? '\nvarying vec4 vRT; attribute vec4 aRoof;' : ''}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
${hall ? '' : `#ifdef USE_INSTANCING
          vRP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vRN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
        #else
          vRP = (modelMatrix * vec4(transformed, 1.0)).xyz; vRN = normalize(mat3(modelMatrix) * objectNormal);
        #endif`}
        ${attr ? 'vRT = aRoof;' : ''}${uv ? ' vRUv = uv;' : ''}${F ? ' vRF = normalize(mat3(modelMatrix) * objectNormal);' : ''}`);
    sh.fragmentShader = DEF + sh.fragmentShader.replace('#include <common>', `#include <common>${own}${V}${F}\n${attr ? 'varying vec4 vRT;' : `const vec4 vRT = vec4(${v4});`}${COMMON}${kind === 'slate' ? 'uniform sampler2D uSlN, uSlC;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 rN_, rA; float rR, rM; bool rOn = ${when || 'true'}; if (rOn) {
        vec3 rn = normalize(${F ? 'vRF' : 'vRN'});
        #ifdef DOUBLE_SIDED
          rn *= gl_FrontFacing ? 1.0 : -1.0;
        #endif
        ${frame}${body}
        ${tint ? `rA *= sqrt(vColor.g / ${tint.toFixed(2)});` : ''} diffuseColor.rgb = max(rA, vec3(0.0)); rN_ = normalize(rN_); }`)
      // whatever set roughness and metalness before (the halls read them from the vertices), this has the last word
      .replace(/#include <roughnessmap_fragment>|float roughnessFactor = [^;]*;/, (a) => (a[0] === '#' ? 'float roughnessFactor = roughness;' : a) + ' if (rOn) roughnessFactor = clamp(rR, 0.05, 1.0);')
      .replace(/#include <metalnessmap_fragment>|float metalnessFactor = [^;]*;/, (a) => (a[0] === '#' ? 'float metalnessFactor = metalness;' : a) + ' if (rOn) metalnessFactor = clamp(rM, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (rOn) normal = normalize((viewMatrix * vec4(rN_, 0.0)).xyz);')
      // laid slate and dusty membrane are full of edges: no sheet of glare towards a low sun
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>${/slate|flat/.test(kind) ? '\n if (rOn) { material.specularColor *= 0.7; material.specularF90 = 0.35; }' : ''}`);
  });
}

export async function makeRoofMaterials(ctx) {
  uSun.value.copy(ctx.sunDir).normalize(); await atlas(ctx);
  const mk = (kind, o = {}, p = {}) => { const m = roofPatch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: METALS[kind] || kind === 'gold' || /copper|patina/.test(kind) ? 1 : 0, ...p }), kind, o); m.name = 'roof-' + kind; m.shadowSide = THREE.DoubleSide; /* a slope is one sheet: drawn from behind only, as three does by itself, it let the sun through whole halls to their doors */ return m; };
  const out = { slate: mk('slate', { attr: true }), clay: mk('clay', { attr: true }), copper: mk('copper'), patina: mk('patina'), flat: mk('flat', { attr: true }), flash: mk('flash', {}, { vertexColors: true, side: THREE.DoubleSide }), gold: mk('gold', { uv: [1.95, 2.13] }, { envMapIntensity: 1.9 }) };
  for (const k of ['iron', 'bronze', 'galvanised', 'lead']) out[k] = mk(k);
  out.unit = mk('galvanised', {}, { vertexColors: true, side: THREE.DoubleSide });
  return out;
}
export const install = (m) => installMaterial(m, null);
