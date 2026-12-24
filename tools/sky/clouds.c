// Offline bake of the late-afternoon cloud deck for src/sky.js.
//   gcc -O3 -ffast-math -fopenmp clouds.c -lm -o clouds && ./clouds 4096 1024 clouds.pgm [altitude bearing]   (default: src/sun.js)
//   python: Image.open('clouds.pgm').save('../../assets/tex/clouds.webp', quality=88, method=6)
// Ray-marches fair-weather cumulus (1.3-2.6 km) lit by the fixed sun of src/main.js plus a thin cirrus sheet, and writes three
// stacked greyscale layers: sunlight scattered to the eye, share of ambient skylight, opacity (all premultiplied, square-root coded).
// u = atan2(x, z) / 2pi, v = sqrt(elevation / 90 deg) counted from the bottom of each layer.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef float F; typedef struct { F x, y, z; } V;
static V v3(F x, F y, F z) { V a = {x, y, z}; return a; }
static V ad(V a, V b, F t) { return v3(a.x + b.x * t, a.y + b.y * t, a.z + b.z * t); }
static F cl(F x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static F ss(F a, F b, F x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }
static F mixf(F a, F b, F t) { return a + (b - a) * t; }
static unsigned hs(int x, int y, int z) { unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u + (unsigned)z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return h * 2654435761u; }
static F grad(int X, int Y, int Z, F x, F y, F z) { unsigned h = hs(X, Y, Z) >> 27; F u = h & 1 ? x : -x, v = h & 2 ? y : -y, w = h & 4 ? z : -z; return (h >> 3) % 3 == 0 ? u + v : (h >> 3) % 3 == 1 ? v + w : u + w; }
static F pn(V p) { int X = floorf(p.x), Y = floorf(p.y), Z = floorf(p.z); F x = p.x - X, y = p.y - Y, z = p.z - Z, u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
#define G(a, b, c) grad(X + a, Y + b, Z + c, x - a, y - b, z - c)
  return mixf(mixf(mixf(G(0,0,0), G(1,0,0), u), mixf(G(0,1,0), G(1,1,0), u), v), mixf(mixf(G(0,0,1), G(1,0,1), u), mixf(G(0,1,1), G(1,1,1), u), v), w); }
static F fbm(V p, int n) { F a = 0.5, s = 0; for (int i = 0; i < n; i++) { s += a * pn(p); p = v3(p.x * 2.03f + 11.7f, p.y * 2.03f + 3.1f, p.z * 2.03f + 7.9f); a *= 0.5f; } return s; }
static F worley(V p) { int X = floorf(p.x), Y = floorf(p.y), Z = floorf(p.z); F m = 9; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) { unsigned h = hs(X + i, Y + j, Z + k); F dx = X + i + (h & 1023) / 1023.f - p.x, dy = Y + j + ((h >> 10) & 1023) / 1023.f - p.y, dz = Z + k + ((h >> 20) & 1023) / 1023.f - p.z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return 1 - sqrtf(m); }
#define B0 1.25f
#define B1 2.75f
static V S; static F SAZ;
static F cover(F x, F z) { F c = fbm(v3(x * 0.16f + 3.3f, 5.5f, z * 0.16f + 1.7f), 4) * 1.5f + 0.5f; return ss(0.53f, 0.90f, c) * (1 - 0.45f * ss(9, 38, hypotf(x, z))); }
static F dens(V p, int hi) {
  F h = (p.y - B0) / (B1 - B0); if (h <= 0 || h >= 1) return 0;
  F c = cover(p.x, p.z);
  // keep a window open round the sun: the ground is in full sunlight
  F az = atan2f(p.x, p.z) - SAZ; az = atan2f(sinf(az), cosf(az)); F r = hypotf(p.x, p.z), el = atan2f(p.y, r) - asinf(S.y); c *= ss(0.10f, 0.32f, hypotf(az, el * 1.2f)) ; if (c <= 0.02f) return 0;
  F top = mixf(0.22f, 1.0f, c), prof = ss(0, 0.06f, h) * (1 - ss(top * 0.45f, top, h)); if (prof <= 0) return 0;
  V q = v3(p.x * 1.15f, p.y * 1.9f, p.z * 1.15f);
  F bill = worley(q) * 0.62f + worley(v3(q.x * 2.1f + 5, q.y * 2.1f, q.z * 2.1f)) * 0.26f + worley(v3(q.x * 4.3f, q.y * 4.3f + 9, q.z * 4.3f)) * 0.12f;
  F shape = bill + 0.22f * fbm(v3(q.x * 0.7f, q.y * 0.7f, q.z * 0.7f), 3), thr = 1 - c * prof * 0.86f, d = (shape - thr) / (1 - thr + 0.05f); if (d <= 0) return 0;
  if (hi) { F wx = pn(v3(p.x * 5, p.y * 5, p.z * 5)), wz = pn(v3(p.x * 5 + 40, p.y * 5, p.z * 5)), wy = pn(v3(p.x * 5, p.y * 5 + 40, p.z * 5)); V w = v3(p.x + 0.09f * wx, p.y + 0.06f * wy, p.z + 0.09f * wz);
    F e = worley(v3(w.x * 6, w.y * 7, w.z * 6)) * 0.42f + worley(v3(w.x * 14, w.y * 15, w.z * 14)) * 0.27f + worley(v3(w.x * 33, w.y * 33, w.z * 33)) * 0.17f + (0.5f + fbm(v3(w.x * 26, w.y * 26, w.z * 26), 3)) * 0.14f;
    d -= (1 - e) * mixf(0.78f, 0.52f, cl(h * 3)) * (1 - cl(d * 0.9f)); if (d <= 0) return 0; }
  return cl(d * 1.35f);
}
static F hg(F m, F g) { return (1 - g * g) / (12.566f * powf(1 + g * g - 2 * g * m, 1.5f)); }
int main(int ac, char **av) {
  int W = atoi(av[1]), H = atoi(av[2]); float *buf = calloc((size_t)W * H * 3, 4);
  F el = (ac > 4 ? atof(av[4]) : 31.4) * M_PI / 180, az = (ac > 5 ? atof(av[5]) : 210.8) * M_PI / 180; S = v3(cosf(el) * sinf(az), sinf(el), -cosf(el) * cosf(az)); SAZ = atan2f(S.x, S.z);
#pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    F v = (j + 0.5f) / H, e = v * v * M_PI / 2, a = (i + 0.5f) / W * 2 * M_PI; V d = v3(cosf(e) * sinf(a), sinf(e), cosf(e) * cosf(a));
    F mu = d.x * S.x + d.y * S.y + d.z * S.z, Ls = 0, La = 0, T = 1, dw = 0, dt = 0;
    F t0 = B0 / (d.y + 0.012f), t1 = B1 / (d.y + 0.012f); // small lift stands in for the earth's curvature
    if (t0 < 60) { if (t1 > 75) t1 = 75;
      F st = fmaxf(0.028f, (t1 - t0) / 260), t = t0 + st * ((hs(i, j, 7) & 1023) / 1023.f); int miss = 9;
      while (t < t1 && T > 0.01f) { V p = v3(d.x * t, (d.y + 0.012f) * t, d.z * t); F q = dens(p, 1);
        if (q <= 0) { t += st * (miss > 6 ? 1.6f : 1); miss++; continue; } miss = 0;
        F od = 0, l = 0.03f; V r = p; for (int k = 0; k < 7; k++) { r = ad(p, S, l); od += dens(r, k < 3) * l * (k ? 0.42f : 1.f); l *= 1.62f; if (r.y > B1) break; }
        F sig = 24 * q, tau = od * 24, s = 0, A = 1, B = 1, C = 1; for (int k = 0; k < 4; k++) { s += A * expf(-tau * B) * (0.72f * hg(mu, 0.82f * C) + 0.28f * hg(mu, -0.25f * C)); A *= 0.68f; B *= 0.31f; C *= 0.5f; }
        F hh = cl((p.y - B0) / 1.1f), am = 0.35f + 0.65f * hh; am *= 0.75f + 0.25f * expf(-q * 2);
        F tr = expf(-sig * st), k = T * (1 - tr); Ls += k * s * (1 - 0.35f * expf(-q * 9 - tau)); La += k * am; dw += k; dt += k * t; T *= tr; t += st; } }
    if (dw > 0) { F f = expf(-powf(dt / dw / 23, 2.0f)); Ls *= f; La *= f; T = 1 - (1 - T) * f; } // distance dissolves them into the haze
    // cirrus at 8 km: combed ice streaks
    { F t = 8 / (d.y + 0.05f), x = d.x * t, z = d.z * t, u = x * 0.83f + z * 0.56f, w = -x * 0.56f + z * 0.83f; u += 1.6f * fbm(v3(u * 0.06f, 2, w * 0.10f), 3);
      F n = fbm(v3(u * 0.05f, w * 0.34f + 0.9f * fbm(v3(u * 0.2f, 9, w * 0.2f), 3), 4), 6) * 1.3f + 0.5f, m = ss(0.42f, 0.75f, fbm(v3(u * 0.035f + 8, w * 0.05f, 1), 3) * 1.6f + 0.55f);
      F o = ss(0.42f, 1.05f, n) * m * 0.42f * ss(0.02f, 0.16f, d.y); Ls += T * o * (0.75f * hg(mu, 0.72f) + 0.055f); La += T * o * 0.8f; T *= 1 - o; }
    size_t k = (size_t)(H - 1 - j) * W + i; buf[k] = sqrtf(cl(Ls / 0.7f)); buf[k + (size_t)W * H] = sqrtf(cl(La)); buf[k + 2 * (size_t)W * H] = 1 - T;
  }
  FILE *f = fopen(av[3], "wb"); fprintf(f, "P5\n%d %d\n255\n", W, H * 3); for (size_t k = 0; k < (size_t)W * H * 3; k++) fputc((int)(cl(buf[k]) * 255 + 0.5f), f); fclose(f);
}
