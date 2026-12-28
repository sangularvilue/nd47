// Surfaces and light of the hall and rotunda. None of the campus lights reach these materials: sky, lamps and every bounce come from two small volumes (tools/mainhall), the light close to a
// lamp and the low sun through the drum windows and the great door are worked out on the spot. Everything seen is drawn here: no picture is loaded. Ornament and paintings are our own, quiet
// stand-ins at the places of the real ones.
import * as THREE from 'three';
import { NOISE } from '../basilica/shade.js';
import { C, R, Y, HALL, RING, DOME, DOOR, GI_SCALE, NEAR, LAMP } from './plan.js';
const f = (v) => v.toFixed(4), v3 = (a) => `vec3(${a.map(f).join()})`;

const LIGHT = `
uniform sampler3D uGA, uGB; uniform vec3 uA0, uA1, uB0, uB1; uniform float uAmb, uDoor; uniform vec3 uSunL, uSunC, uWho; uniform vec3 uHang[19]; uniform sampler2D uArt;
vec3 side(sampler3D t, vec3 q, float s) { float n = float(textureSize(t, 0).x) / 6.0; vec3 a = texture(t, vec3((clamp(q.x, 0.5 / n, 1.0 - 0.5 / n) + s) / 6.0, q.yz)).rgb; return a * a; }
vec3 six(sampler3D t, vec3 q, vec3 n) { vec3 w = n * n; return side(t, q, n.x > 0.0 ? 0.0 : 1.0) * w.x + side(t, q, n.y > 0.0 ? 2.0 : 3.0) * w.y + side(t, q, n.z > 0.0 ? 4.0 : 5.0) * w.z; }
vec3 giAt(vec3 p, vec3 n) {
  vec3 r = p + n * 0.3; float up = smoothstep(4.35, 5.0, r.y); vec3 e = vec3(0.0); if (up < 1.0) e += six(uGA, (r - uA0) / uA1, n) * (1.0 - up); if (up > 0.0) e += six(uGB, (r - uB0) / uB1, n) * up;
  vec2 d = p.xz - uWho.xy; float h = max(0.0, p.y - uWho.z); return e * ${f(GI_SCALE)} * uAmb * (1.0 - 0.6 * exp(-dot(d, d) * 7.0) * exp(-h * 3.0)); }
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
vec3 sunAt(vec3 p) {
  vec3 s = uSunL; float l = 0.0;
  if (p.y > ${f(Y.eye - 0.3)} && p.y < ${f(Y.head + 0.8)}) for (int i = 0; i < 2; i++) { // the south and the west window of the drum
    float a = i == 0 ? p.z - ${f(C)} : -p.x, d = i == 0 ? s.z : -s.x; if (d <= 0.01) continue; float t = (${f(R.drum + 0.2)} - a) / d; if (t < 0.02) continue; vec3 h = p + s * t; float x = i == 0 ? h.x : h.z - ${f(C)}, e = 0.006 + t * 0.0055, w = band(x, -1.45, 1.45, e) * smoothstep(${f(Y.sill)} - e, ${f(Y.sill)} + e, h.y) * smoothstep(e, -e, h.y - (${f(Y.head + 0.45)} - 0.25 * x * x));
    if (w > 0.0) { float bx = abs(fract(x / 0.75 + 0.5) - 0.5) * 0.75, by = abs(fract((h.y - 33.5) / 0.9 + 0.5) - 0.5) * 0.9; w *= smoothstep(-e, e, bx - 0.045) * smoothstep(-e, e, by - 0.028); l += w * 0.85; } }
  else if (p.y < 4.8 && p.z > -9.0 && s.z > 0.0) { float t = (2.45 - p.z) / s.z; if (t > 0.0) { vec3 h = p + s * t, g = p + s * ((6.4 - p.z) / s.z); float e = 0.006 + t * 0.0055, x = abs(h.x);
    float w = band(x, -0.9 * uDoor, 0.9 * uDoor, e) * smoothstep(e, -e, h.y - 3.28) * step(0.02, uDoor) + 0.7 * band(x, 1.1, 1.58, e) * band(h.y, 1.2, 3.28, e) + 0.6 * band(h.y, 3.52, 4.5 - 0.09 * x * x, e) * band(x, 0.36, 1.72, e) * smoothstep(-e, e, abs(x - 1.15) - 0.05);
    l = w * (1.0 - band(abs(g.x), 2.27, 2.88, 0.03)) * smoothstep(5.0, 4.85, g.y); } }
  if (l <= 0.0) return vec3(0.0); vec2 a = uWho.xy - p.xz, q = s.xz; float t = dot(a, q) / dot(q, q); if (t > 0.0 && t < 14.0) { float d = length(a - q * t), y = p.y + s.y * t - uWho.z; l *= 1.0 - (1.0 - smoothstep(0.17, 0.27 + t * 0.012, d)) * smoothstep(1.86, 1.72, y); }
  return uSunC * l;
}`;

const PATTERN = `
varying float vAo; varying vec3 vL, vN, vO, vT; varying vec2 vQ; varying vec4 vS; uniform samplerCube uRoomA, uRoomB; uniform float uRoomOn; uniform mat3 uToL; uniform vec3 uSunW;
${NOISE}${LIGHT}
vec3 kAlb, kGlow; float kRough, kMetal, kH, kAO;
float aa(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); }
float line(float d, float w) { return aa(abs(d) - w); }
float leafy(vec2 p, float r) { return max(length(p - vec2(r * 0.62, 0.0)), length(p + vec2(r * 0.62, 0.0))) - r; } // a pointed leaf, upright, 0 in the middle
float spray(vec2 p, float s) { // a symmetric spray of leaves on curling stems
  p.x = abs(p.x); p = p / s + vec2(0.0, 0.42); float d = 1.0; for (int i = 0; i < 4; i++) { float k = float(i), a = k * 0.40, L = 1.02 - k * 0.12 - (i == 1 ? 0.14 : 0.0); vec2 q = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); q.x += 0.10 * k * q.y * q.y; d = min(d, leafy(q - vec2(0.0, 0.20 + L * 0.36), L * 0.44)); }
  vec2 c = p - vec2(0.62, -0.02); float r = length(c), g = atan(c.y, c.x); d = min(d, abs(r - 0.10 - 0.022 * (g + 3.14)) - 0.022); d = min(d, max(abs(p.y + 0.11 - 0.10 * p.x * p.x) - 0.024, p.x - 0.56)); d = min(d, length(p - vec2(0.0, 0.02)) - 0.085); d = min(d, length(p - vec2(0.88, 0.22)) - 0.05); return d * s; } // a palmette over two scrolls
float oct8(vec2 p) { p = abs(p); return max(max(p.x, p.y) / ${f(R.h)}, (p.x + p.y) / ${f(R.h + R.w)}); }           // 1 on the walls of the eight-sided room
void surface(vec3 n) {
  vec3 p = vL; float k = floor(vS.x + 0.5), m = fb(p * 1.7), px = length(fwidth(p)); vec2 q = vQ; kAlb = vT; kRough = vS.y / 255.0; kMetal = vS.z / 255.0; kH = 0.0; kGlow = vec3(0.0); float ax = vS.w / 255.0, fine = clamp(1.3 - px * 45.0, 0.0, 1.0);
  if (k == 1.0) { // painted plaster: a breath uneven, a stencilled border under the cornice of the corridors
    kAlb *= 0.92 + 0.16 * m; kRough += 0.08 * (n3(p * 9.0) - 0.5); kH = n3(p * 26.0) * 0.00025; if (ax > 0.5) { float t = ax * 5.0 - q.y, x = abs(fract(q.x / 0.32) - 0.5) * 0.32, e = max(line(t - 0.66, 0.012), line(t - 0.44, 0.012)), d = min(leafy(vec2(x, (t - 0.55) * 1.0), 0.075), leafy(vec2((t - 0.55), x - 0.16) * 1.1, 0.06)); kAlb = mix(kAlb, vec3(0.42, 0.14, 0.11), aa(d) * 0.75 * mix(0.6, 1.0, fine)); kAlb = mix(kAlb, vec3(0.62, 0.42, 0.16), e); } }
  else if (k == 2.0 || k == 3.0) { vec3 s = k == 3.0 ? vec3(p.x * 42.0, p.y * 1.7, p.z * 42.0) : abs(n.x) > abs(n.z) ? vec3(p.y * 42.0, p.z * 1.7, p.x * 20.0) : vec3(p.y * 42.0, p.x * 1.7, p.z * 20.0); float a = fb(s); kAlb *= 0.55 + 0.8 * a; kRough += 0.16 * (a - 0.5); kH = a * 0.0003; if (p.y < 0.32) { float sc = smoothstep(0.62, 0.80, n3(vec3((p.x + p.z) * 5.0, p.y * 60.0, 3.0))) * smoothstep(0.32, 0.05, p.y); kAlb = mix(kAlb, vec3(0.24, 0.18, 0.13), sc * 0.55); kRough += 0.25 * sc; } }
  else if (k == 10.0) { // wainscot: panels in frames, the boards in them laid slantwise, turning from panel to panel
    float w = 0.62, i = floor(q.x / w), x = (fract(q.x / w) - 0.5) * w, y = q.y - 0.60, d = max(abs(x) - 0.235, abs(y) - 0.27), in_ = aa(d); float dir = mod(i, 2.0) * 2.0 - 1.0, b = (x * dir + y) * 0.7071 / 0.062, g = abs(fract(b) - 0.5); vec3 s = in_ > 0.5 ? vec3(b * 2.6, (x * dir - y) * 1.6, i * 3.0) : abs(x) > 0.235 ? vec3(q.x * 42.0, q.y * 1.7, 1.0) : vec3(q.y * 42.0, q.x * 1.7, 2.0); float a = fb(s);
    kAlb *= (0.55 + 0.75 * a) * mix(1.0, 0.86 + 0.3 * h12(vec2(floor(b), i)), in_); float gr = in_ * smoothstep(0.42, 0.48, g) * fine + line(d, 0.008); kAlb *= 1.0 - 0.6 * min(gr, 1.0); kH = -min(gr, 1.0) * 0.003 + in_ * -0.004 + a * 0.0003; kRough += 0.14 * (a - 0.5); if (q.y < 0.30) { float sc = smoothstep(0.60, 0.82, n3(vec3(q.x * 4.0, q.y * 46.0, 5.0))) * smoothstep(0.30, 0.06, q.y); kAlb = mix(kAlb * 0.88, vec3(0.25, 0.18, 0.12), sc * 0.5); kRough += 0.3 * sc; } float hand = smoothstep(0.80, 1.0, q.y) * n3(p * 3.0); kRough -= 0.08 * hand; }
  else if (k == 4.0) { // small fired tiles: a slanting chequer, dark dots, borders along the walls, an eight-pointed star under the Dome
    vec2 c = vec2(p.x, p.z - ${f(C)}); float o = oct8(c) * ${f(R.h)}, inRoom = step(o, ${f(R.h + 0.02)}), across = abs(c.x) > ${f(R.h)} && p.z < -20.0 ? abs(c.y) : abs(c.x), b = inRoom > 0.5 ? ${f(R.h)} - o : ${f(HALL.w)} - across, r = length(c);
    vec2 g = vec2(p.x + p.z, p.x - p.z) / 0.2121, id = floor(g), w = abs(fract(g) - 0.5); float h = h12(id), ch = mod(id.x + id.y, 2.0), j = max(w.x, w.y) - 0.482; vec3 A = vec3(0.60, 0.50, 0.36), B = vec3(0.45, 0.31, 0.19), D = vec3(0.105, 0.075, 0.065), G = vec3(0.23, 0.27, 0.25), Rr = vec3(0.34, 0.115, 0.075); vec3 col = mix(A, B, ch) * (0.88 + 0.2 * h); float dot_ = 1.0 - max(w.x, w.y) - 0.5; vec2 e = 0.5 - w; col = mix(D, col, aa(0.13 - (e.x + e.y)) < 0.5 ? 0.0 : 1.0);
    if (b < 0.62) { float t = inRoom > 0.5 ? atan(c.y, c.x) * 4.0 : (abs(c.x) > ${f(R.h)} && p.z < -20.0 ? p.x : p.z); vec2 u = vec2(t / 0.15, b / 0.15), i2 = floor(u), w2 = fract(u) - 0.5; float hh = h12(i2); col = b < 0.15 ? D * 1.5 : b < 0.45 ? (abs(w2.x) + abs(fract((b - 0.15) / 0.3) - 0.5) * 1.0 < 0.40 ? Rr : abs(w2.x) + abs(fract((b - 0.15) / 0.3) - 0.5) < 0.5 ? D : A * 0.95) : b < 0.50 ? D : b < 0.57 ? G : D; col *= 0.9 + 0.18 * hh; j = b < 0.15 || b > 0.45 ? max(abs(w2.x), 0.0) - 0.485 : -1.0; }
    if (r < 2.62) { float a = atan(c.y, c.x), s = abs(mod(a, 0.7854) - 0.3927), tip = 2.02 * 0.62 / cos(0.0) ; vec2 v = vec2(cos(s), sin(s)) * r; float st = dot(v, normalize(vec2(0.42, 1.0))) * 1.0 - 0.0; float pt = (0.3927 - s); vec2 z = vec2(cos(pt), sin(pt)) * r; float dS = dot(z - vec2(1.95, 0.0), normalize(vec2(0.62, 1.0))), dI = dot(z - vec2(1.15, 0.0), normalize(vec2(0.62, 1.0))); // points at the walls
      col = r > 2.45 ? D * 1.3 : r > 2.36 ? vec3(0.55, 0.36, 0.13) : r > 2.10 ? (abs(fract(a * 7.639) - 0.5) + abs(r - 2.23) / 0.26 < 0.5 ? A : Rr) : r > 2.04 ? D : dI < 0.0 ? (r < 0.34 ? D : r < 0.42 ? vec3(0.55, 0.36, 0.13) : Rr) : dS < 0.0 ? (dS > -0.05 || dI < 0.05 ? D : G) : A * 1.02; col *= 0.9 + 0.2 * n3(vec3(c * 9.0, 1.0)); j = -1.0; vec2 pg = vec2(a * r * 18.0, r * 18.0); if (r > 0.42) j = max(abs(fract(r * 14.0) - 0.5), abs(fract(a * floor(r * 9.0 + 2.0) * 1.5915) - 0.5)) - 0.47; }
    float gr = aa(-j) * fine; kAlb = mix(col * mix(0.82, 1.0, m), vec3(0.20, 0.17, 0.14), gr * 0.8); kRough = mix(0.13 + 0.16 * n3(p * 3.1) * n3(p * 0.7), 0.7, gr); kH = -gr * 0.0006;
    float way = exp(-0.5 * pow(min(abs(c.x), p.z < -20.0 ? abs(c.y) : 9.0) / 0.62, 2.0)), dirt = exp(-max(b, 0.0) * 7.0), sm = fb(p * 2.3 + 5.0); way *= 0.55 + 0.9 * (sm - 0.2); kRough = mix(kRough, 0.40 + 0.18 * sm, clamp(way, 0.0, 1.0) * 0.75); kAlb = mix(kAlb, vec3(dot(kAlb, vec3(0.33))) * vec3(1.02, 0.98, 0.92) * 0.94, clamp(way, 0.0, 1.0) * 0.30); // the glaze is gone where everybody walks
    kAlb *= 1.0 - 0.40 * dirt * (0.5 + sm); kRough += 0.25 * dirt; float cr = n3(vec3(id, 9.0)); if (cr > 0.93) kAlb *= 0.80 + 0.12 * h; }
  else if (k == 5.0) { // ceiling round the opening: moulded rings and frames, yellow medallions in the corners
    vec2 c = q; float r = length(c), o = oct8(c) * ${f(R.h)}; kAlb *= 0.93 + 0.14 * m; float g = max(line(r - ${f(RING + 0.16)}, 0.02), max(line(o - ${f(R.h - 0.62)}, 0.018), line(o - ${f(R.h - 0.36)}, 0.012))); vec2 a = abs(c); if (a.y > a.x) a = a.yx; float t = length(abs(c) - vec2(3.02, 3.02)); float fr = min(abs(r - ${f(RING + 0.34)}), abs(o - ${f(R.h - 0.5)})); kH = 0.012 * smoothstep(0.05, 0.0, fr);
    kAlb = mix(kAlb, kAlb * vec3(0.92, 0.62, 0.55), step(o, ${f(R.h - 0.36)}) * step(${f(R.h - 0.62)}, o)); kAlb = mix(kAlb, vec3(0.66, 0.44, 0.15), g); if (t < 0.36) { kAlb = mix(vec3(0.74, 0.58, 0.20), vec3(0.46, 0.17, 0.12), aa(spray(abs(c) - vec2(3.02, 3.04), 0.22))); if (t > 0.29) kAlb = vec3(0.70, 0.50, 0.2); kH = 0.01 * smoothstep(0.03, 0.0, abs(t - 0.33)); } }
  else if (k == 12.0) { // corridor ceiling: pale, with a rose band inside a gilt line
    bool ew = abs(p.x) > ${f(R.h)} && abs(p.z - ${f(C)}) < 3.0; float a = ${f(HALL.w)} - (ew ? abs(p.z - ${f(C)}) : abs(p.x)), t = ew ? p.x : p.z; kAlb *= 0.95 + 0.1 * m; kAlb = mix(kAlb, vec3(0.62, 0.36, 0.30), aa(abs(a - 0.46) - 0.10)); float d = leafy(vec2(abs(fract(t / 0.4) - 0.5) * 0.4, a - 0.46), 0.075); kAlb = mix(kAlb, vec3(0.80, 0.70, 0.52), aa(d) * mix(0.4, 1.0, fine)); kAlb = mix(kAlb, vec3(0.66, 0.46, 0.18), max(line(a - 0.34, 0.012), line(a - 0.58, 0.012))); }
  else if (k == 6.0) { float H = max(ax * 0.5, 0.05), w = H * 1.15, x = (fract(q.x / w) - 0.5) * w, o = mod(floor(q.x / w), 2.0) * 2.0 - 1.0, y = (q.y - H * 0.5) * o, d = min(spray(vec2(x, y + H * 0.02), H * 0.50), 1.0); d = min(d, min(q.y, H - q.y) - H * 0.07); float g = aa(d) * mix(0.55, 1.0, fine); kAlb = mix(vec3(0.30, 0.085, 0.065) * (0.9 + 0.2 * m), vec3(0.66, 0.48, 0.22), g); kMetal = g * 0.45 * fine; kRough = 0.5; }
  else if (k == 7.0) { kAlb *= 0.8 + 0.35 * fb(p * 13.0); kRough += 0.12 * n3(p * 31.0); }
  else if (k == 11.0) { vec2 g = q / vec2(0.26, 0.34); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 c = (fract(g) - 0.5) * vec2(0.26, 0.34); float d = min(spray(c, 0.125), abs(length(c * vec2(1.25, 1.0)) - 0.155) - 0.004); float t = aa(d) * mix(0.5, 1.0, fine); kAlb = mix(kAlb * (0.9 + 0.12 * m), kAlb * vec3(1.32, 1.22, 0.98), t); kRough -= 0.14 * t; }
  else if (k == 13.0) { // the panels of the hall: one shore in the mist runs behind all of them, mirrored every six metres, the other wall further along it
    float x = abs(fract((p.z + (p.x > 0.0 ? 4.1 : 0.0)) / 12.0) * 2.0 - 1.0), y = clamp((3.4 - p.y) / 2.04, 0.012, 0.99); kAlb = texture2D(uArt, vec2(x, 0.75 + 0.25 * y)).rgb * (0.94 + 0.12 * m); float th = sin(p.z * 2600.0) * sin(p.y * 2600.0); kAlb *= 1.0 + 0.04 * th * fine; }
  else if (k == 9.0) { // painted acanthus on red-brown, gold on the ribs
    float w = 0.62; vec2 u = vec2((fract(q.x / w) - 0.5) * w, (ax) * 1.1 - 0.50); vec2 s = vec2(u.x, (q.y - ${f(Y.cove + 0.5)})); float d = spray(s, 0.32); vec3 g = mix(vec3(0.24, 0.075, 0.05), vec3(0.33, 0.13, 0.08), m); kAlb = mix(g, mix(vec3(0.60, 0.44, 0.24), vec3(0.38, 0.40, 0.29), step(0.18, abs(s.x))), aa(d) * mix(0.6, 1.0, fine)); kAlb = mix(kAlb, vec3(0.72, 0.52, 0.2), line(d + 0.012, 0.006) * fine); }
  else if (k == 14.0) { float r = length(q); vec2 a = abs(q); kAlb *= 0.9 + 0.2 * m; kAlb = mix(kAlb, vec3(0.80, 0.66, 0.42), aa(abs(r - ${f(DOME + 0.35)}) - 0.12)); kAlb = mix(kAlb, vec3(0.74, 0.50, 0.17), max(line(r - ${f(DOME + 0.24)}, 0.02), aa(spray((a - vec2(3.95)) * mat2(0.7071, -0.7071, 0.7071, 0.7071), 0.42)))); }
  else if (k == 18.0) { // foliage painted on the wall: only the leaves are there
    vec2 u = vec2(vL.x, vL.y); float hor = abs(n.x) > 0.9 ? p.z - ${f(C)} : abs(n.z) > 0.9 ? p.x : (abs(p.x) - abs(p.z - ${f(C)}) + ${f(0)}) * 0.7071; vec2 s = vec2(hor, p.y < 9.4 ? mod(p.y, 4.9) - 3.42 : p.y < 14.0 ? p.y - 8.32 : p.y < 16.94 ? p.y - 15.9 : p.y - 17.3); float d = spray(s, p.y > 14.0 && p.y < 16.94 ? 0.66 : p.y > 16.94 ? 0.36 : 0.30); if (d > 0.0) discard; kAlb = p.y < 9.4 ? mix(vec3(0.70, 0.50, 0.24), vec3(0.42, 0.13, 0.10), step(0.2, abs(s.x))) : mix(vec3(0.74, 0.68, 0.58), vec3(0.55, 0.36, 0.30), step(0.3, abs(s.x))); kAlb = mix(kAlb * 0.6, kAlb, smoothstep(0.0, -0.02, d)); }
  else if (k == 8.0) { kAlb = texture2D(uArt, vec2(q.x * 0.497 + 0.5, (q.y * 0.497 + 0.5) * 0.75)).rgb * (0.92 + 0.16 * n3(p * 2.0)); } // the painted dome: assets/mainhall/paintings.webp, upper part
  else if (k == 15.0) { kAlb = vec3(0.02); kRough = 0.15; if (ax > 0.15 && ax < 0.35) kGlow = vec3(1.25, 1.45, 1.75) * (0.85 + 0.3 * m); else if (ax > 0.5) kGlow = mix(vec3(0.55, 0.62, 0.55), vec3(1.5, 1.55, 1.5), smoothstep(1.0, 4.4, p.y)) * (0.7 + 0.5 * m); else { float d = p.y - 34.4; kGlow = mix(vec3(3.4, 3.7, 4.1), vec3(2.6, 3.5, 4.9), smoothstep(-1.5, 2.0, d)) * (0.92 + 0.16 * m); } }
  else if (k == 16.0) { float w = n3(p * 23.0); kAlb *= 0.55 + 0.6 * w; kRough += 0.22 * (1.0 - w); }
  else if (k == 17.0) { // a notice board: cork, pale sheets a little askew, grey lines nobody can read
    vec2 u = q / vec2(0.27, 0.36), i = floor(u); kAlb = vec3(0.36, 0.23, 0.12) * (0.7 + 0.6 * n3(vec3(q * 140.0, 1.0))); kRough = 0.9; float h = h12(i + 3.0), a = (h - 0.5) * 0.12; vec2 w = (fract(u) - 0.5) * vec2(0.27, 0.36) + (vec2(h12(i + 9.0), h12(i + 14.0)) - 0.5) * 0.04; w = vec2(w.x * cos(a) - w.y * sin(a), w.x * sin(a) + w.y * cos(a)); vec2 z = h > 0.7 ? vec2(0.075, 0.105) : vec2(0.105, 0.14);
    float d = max(abs(w.x) - z.x, abs(w.y) - z.y); if (h > 0.12) { vec3 pa = h > 0.82 ? vec3(0.74, 0.66, 0.36) : h > 0.68 ? vec3(0.42, 0.56, 0.62) : vec3(0.76, 0.74, 0.68); float ln = step(0.45, fract((w.y + 0.2) / 0.0135)) * step(abs(w.x), z.x - 0.018) * step(abs(w.y), z.y - 0.03) * step(w.x, z.x * (0.3 + 0.7 * h12(vec2(floor((w.y + 0.2) / 0.0135), h)))); pa = mix(pa, pa * 0.45, ln * fine); kAlb *= 1.0 - 0.5 * smoothstep(0.012, 0.0, d); kAlb = mix(kAlb, pa, aa(d)); kAlb = mix(kAlb, vec3(0.42, 0.05, 0.04), aa(length(w - vec2(0.0, z.y - 0.015)) - 0.006)); } }
  else if (k == 19.0) { float r = abs(fract(q.x / 0.024) - 0.5); kAlb *= (0.75 + 0.5 * n3(p * 60.0)) * (1.0 - 0.45 * step(0.36, r) * fine); kRough = 0.95; kH = -0.002 * step(0.36, r) * fine; } // ribbed mat
  else if (k == 20.0) { float d = min(max(abs(q.y), abs(q.x) - 0.06) - 0.008, abs(abs(q.y) - (0.075 - q.x)) - 0.010); if (q.x < 0.02) d = max(abs(q.y), abs(q.x) - 0.06) - 0.008; kGlow = mix(vec3(0.9, 0.05, 0.03), vec3(2.2, 1.5, 1.2), aa(d)); kAlb = vec3(0.02); } // a lit arrow towards the way out
  else if (k == 21.0) { float r = length(q); if (r > 0.23) discard; float a = atan(q.x, q.y) * 1.909859; kAlb = r > 0.205 ? vec3(0.12, 0.06, 0.03) : vec3(0.72, 0.69, 0.60); if (r < 0.195 && r > (abs(fract(a) - 0.5) > 0.44 ? 0.165 : 0.185) && abs(fract(a) - 0.5) > 0.42) kAlb = vec3(0.03); vec2 h1 = vec2(sin(0.92), cos(0.92)), h2 = vec2(sin(4.5), cos(4.5)); float d1 = max(abs(dot(q, vec2(h1.y, -h1.x))) - 0.006, abs(dot(q, h1) - 0.05) - 0.06), d2 = max(abs(dot(q, vec2(h2.y, -h2.x))) - 0.004, abs(dot(q, h2) - 0.075) - 0.09); kAlb = mix(kAlb, vec3(0.02), max(aa(d1), aa(d2))); kRough = 0.3; } // a clock
  else { kAlb *= 0.95 + 0.1 * m; kH = n3(p * 30.0) * 0.0001; }
  // shade where surfaces meet: floors, ceilings and walls stand at known places
  float fl = p.y < 4.6 ? p.y : p.y < 9.2 ? p.y - 4.9 : p.y < 13.0 ? p.y - 9.5 : 3.0; float o = ${f(R.h)} - oct8(vec2(p.x, p.z - ${f(C)})) * ${f(R.h)}; kAO = 1.0 - (1.0 - abs(n.y)) * 0.42 * exp(-max(fl, 0.0) * 5.5); if (n.y > 0.5) { float a = abs(p.x) > ${f(R.h)} && p.z < -20.0 ? abs(p.z - ${f(C)}) : abs(p.x), w = o > 0.0 ? o : ${f(HALL.w)} - a; kAO *= 1.0 - 0.4 * exp(-max(w, 0.0) * 5.0); }
  if (p.x < -6.0 && p.z < ${f(C - HALL.w - 0.02)}) kAO = n.z > 0.5 && p.z < ${f(C - HALL.w - 0.33)} && p.z > ${f(C - HALL.w - 5.3)} ? 1.0 - 0.3 * exp(-fract(p.y / 0.175) * 0.6) : 1.0; // risers under their nosing if (n.y < -0.5 && p.y < 9.1 && o > 0.0) kAO *= 1.0 - 0.35 * exp(-o * 4.0);
}
vec3 roomSpec(vec3 r, vec3 p, float rough, vec3 n) { // two pictures of the place, one from the middle of the rotunda, one from the middle of the hall, set right for where we stand
  if (uRoomOn < 0.5) return giAt(p, normalize(mix(n, r, 0.6))) * 0.3183; bool ro = p.z < ${f(C + R.h)}; if (p.x < -6.0 && p.z < ${f(C - HALL.w)}) return giAt(p, normalize(mix(n, r, 0.6))) * 0.3183; if (p.y > 9.0) return giAt(p, normalize(mix(n, r, 0.6))) * 0.3183;
  vec3 lo = ro ? vec3(${f(-R.h)}, 0.0, ${f(C - R.h)}) : vec3(${f(-HALL.w)}, 0.0, ${f(C + R.h)}), hi = ro ? vec3(${f(R.h)}, 4.32, ${f(C + R.h)}) : vec3(${f(HALL.w)}, 4.1, 2.2), c = ro ? vec3(0.0, 1.6, ${f(C)}) : vec3(0.0, 1.6, -12.0); vec3 q = clamp(p, lo + 0.03, hi - 0.03), a = (hi - q) / r, b = (lo - q) / r, m = max(a, b); float t = min(m.x, min(m.y, m.z)); vec3 d = q + r * t - c;
  vec3 e = ro ? textureLod(uRoomA, d, rough * 6.0).rgb : textureLod(uRoomB, d, rough * 6.0).rgb; return finite(e) ? min(e, vec3(12.0)) : vec3(0.0); }`;

export function solid(U) {
  const m = new THREE.MeshStandardMaterial(); m.userData.installed = true; // the campus lighting pass must leave these alone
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
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PATTERN)
      .replace('#include <color_fragment>', 'vec3 gN = normalize(vN + vec3(1e-6)) * (gl_FrontFacing ? 1.0 : -1.0); surface(gN); diffuseColor.rgb = kAlb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(kRough, 0.06, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kMetal;')
      .replace('#include <normal_fragment_maps>', 'if (kH != 0.0) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1), dx = dFdx(kH), dy = dFdy(kH); vec3 bn = abs(dt) * normal - sign(dt) * clamp(1.0 - length(vViewPosition) * 0.06, 0.0, 1.0) * (dx * r1 + dy * r2); float bl = length(bn); if (bl > 1e-9) normal = bn / bl; }')
      .replace('#include <opaque_fragment>', 'outgoingLight = finite(outgoingLight) ? clamp(outgoingLight, 0.0, 24.0) : vec3(0.0);\n#include <opaque_fragment>')
      .replace('#include <lights_fragment_begin>', `
        vec3 geometryPosition = -vViewPosition, geometryNormal = normal, geometryViewDir = normalize(vViewPosition), geometryClearcoatNormal = vec3(0.0); IncidentLight directLight; directLight.visible = true;
        { vec3 s = sunAt(vL + gN * 0.02); if (s.r + s.g + s.b > 0.0) { directLight.color = s; directLight.direction = normalize((viewMatrix * vec4(uSunW, 0.0)).xyz); RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }
        for (int i = 0; i < 21; i++) { vec3 a; if (i < 2) { // the two globes on our short side of the room (it is the same all round), then the hanging lamps
            float y = vL.y < 4.75 ? 0.0 : vL.y < 9.3 ? 4.9 : 9.5; vec2 s = vec2(vL.x < 0.0 ? -1.0 : 1.0, vL.z < ${f(C)} ? -1.0 : 1.0); float t = (i == 0 ? -0.8 : 0.8) * 0.70711, g = ${f((R.h + R.w) / 2)} - 0.2 * 0.70711; a = vec3(s.x * (g + t), y + 2.5, ${f(C)} + s.y * (g - t)); if (vL.y > 13.9) continue; }
          else a = uHang[i - 2]; vec3 d = a - vL; float l2 = dot(d, d), w = 1.0 - l2 / ${f(NEAR * NEAR)}; if (w <= 0.0) continue; w *= w; d /= sqrt(l2); if (dot(d, gN) <= 0.0) continue;
          directLight.color = ${v3(LAMP)} * uAmb * (i < 2 ? 1.0 : 4.0) * w / (l2 + (i < 2 ? 0.05 : 0.3)); directLight.direction = normalize((viewMatrix * vec4(d * uToL, 0.0)).xyz); RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
        vec3 iblIrradiance = vec3(0.0), clearcoatRadiance = vec3(0.0), irradiance = giAt(vL, gN) * pow(vec3(max(kAO, 0.0)), vec3(0.92, 1.0, 1.1)), radiance = vec3(0.0);`)
      .replace('#include <lights_fragment_maps>', '{ vec3 r = reflect(-geometryViewDir, normal); r = normalize(mix(r, normal, material.roughness * material.roughness)); radiance = roomSpec(uToL * inverseTransformDirection(r, viewMatrix), vL, material.roughness, gN) * kAO; }')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += kGlow;');
  };
  m.customProgramCacheKey = () => 'mainhall'; return m;
}
/** Opal glass with a lamp in it: a disc that always faces the eye, shaded as a ball */
export const orb = () => { const m = new THREE.ShaderMaterial({ vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vD; void main() { vD = position.xy; vec4 v = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 e = normalize(-v.xyz), x = normalize(cross(vec3(0.0, 1.0, 0.0), e)), y = cross(e, x); float r = length(instanceMatrix[0].xyz); v.xyz += e * r * 0.5 + (x * position.x + y * position.y) * r * 1.02; gl_Position = projectionMatrix * v;\n#include <logdepthbuf_vertex>\n}', fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec2 vD; void main() {\n#include <logdepthbuf_fragment>\n float r = dot(vD, vD); if (r > 1.0) discard; float c = sqrt(1.0 - r), t = 0.5 + 0.5 * vD.y; gl_FragColor = vec4(mix(vec3(1.25, 0.80, 0.44), vec3(3.1, 2.45, 1.7), pow(c, 1.2)) * mix(0.78, 1.08, t), 1.0); }' }); m.userData.installed = true; return m; };
