// Offline bake of the late-October sky for src/sky.js: fair-weather cumulus built from clusters of billowing domes on a flat base, a thin cirrus sheet,
// and the shadow the same clouds throw on the campus.
//   gcc -O3 -ffast-math -fopenmp clouds.c -lm -o clouds
//   ./clouds dome 8192 2048 out.pgm          three stacked grey layers: sunlight scattered to the eye, ambient light, opacity (premultiplied, square-root coded)
//   ./clouds shade 512 448 out.pgm           share of the direct sun that reaches the ground, 26 m a pixel, campus in the middle, north at the top
//   ./clouds view 960 540 out.pgm az el fov  a camera looking at bearing az (0 = north), for quick looks: same three layers
// SEED=n and SUN=altitude,bearing as environment variables (default: src/sun.js). World axes in kilometres: x east, y up, z south.
// Dome: u = atan2(x, z) / 2pi, v = sqrt(elevation / 90 deg) counted from the bottom of each layer.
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
// billows: a tile of inverted cell noise (round bumps with creases between them), looked up at several scales
#define TN 128
static F *tile;
static F cell(V p, int per) { int X = floorf(p.x), Y = floorf(p.y), Z = floorf(p.z); F m = 9; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) { unsigned h = hs((X + i + per) % per, (Y + j + per) % per, (Z + k + per) % per + per * 77); F dx = X + i + (h & 1023) / 1023.f - p.x, dy = Y + j + ((h >> 10) & 1023) / 1023.f - p.y, dz = Z + k + ((h >> 20) & 1023) / 1023.f - p.z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return 1 - fminf(1, m); }
static void tiles(void) { tile = malloc(TN * TN * TN * 4);
#pragma omp parallel for
  for (int z = 0; z < TN; z++) for (int y = 0; y < TN; y++) for (int x = 0; x < TN; x++) { F s = 12.f / TN; V p = v3(x * s, y * s, z * s); tile[(z * TN + y) * TN + x] = cell(p, 12); } }
static F bump(V p) { // one cell per unit
  F s = TN / 12.f, x = p.x * s, y = p.y * s, z = p.z * s; int X = floorf(x), Y = floorf(y), Z = floorf(z); x -= X; y -= Y; z -= Z;
#define T3(a, b, c) tile[((((Z + c) & (TN - 1)) * TN) + ((Y + b) & (TN - 1))) * TN + ((X + a) & (TN - 1))]
  return mixf(mixf(mixf(T3(0,0,0), T3(1,0,0), x), mixf(T3(0,1,0), T3(1,1,0), x), y), mixf(mixf(T3(0,0,1), T3(1,0,1), x), mixf(T3(0,1,1), T3(1,1,1), x), y), z); }

// ---- the clouds: each a heap of domes, tallest in the middle, all cut off at the condensation level
#define BASE 1.35f
#define FARC 90.f
#define GC 0.4f
#define GN 460
typedef struct { F x, y, z, r; } S4;
static S4 *sp; static int ns, *head, *nxt, *ref, nr;
static F rnd(unsigned *s) { *s = *s * 1664525u + 1013904223u; return ((*s >> 8) & 0xffffff) / 16777216.f; }
static void put(F x, F y, F z, F r) { sp[ns] = (S4){x, y, z, r}; F R = r + 0.3f; int a0 = (x - R) / GC + GN / 2, a1 = (x + R) / GC + GN / 2, b0 = (z - R) / GC + GN / 2, b1 = (z + R) / GC + GN / 2;
  for (int b = b0; b <= b1; b++) for (int a = a0; a <= a1; a++) if (a >= 0 && b >= 0 && a < GN && b < GN) { ref[nr] = ns; nxt[nr] = head[b * GN + a]; head[b * GN + a] = nr++; } ns++; }
static void grow(unsigned seed) {
  sp = malloc(sizeof(S4) * 400000); ref = malloc(4 * 12000000); nxt = malloc(4 * 12000000); head = malloc(4 * GN * GN); memset(head, -1, 4 * GN * GN);
  const F P = 2.7f; int M = FARC / P;
  for (int j = -M; j <= M; j++) for (int i = -M; i <= M; i++) {
    unsigned s = hs(i, j, seed); F cx = (i + 0.1f + 0.8f * rnd(&s)) * P, cz = (j + 0.1f + 0.8f * rnd(&s)) * P, field = fbm(v3(cx * 0.055f + seed, 3.3f, cz * 0.055f), 3) * 1.7f + 0.5f, pick = rnd(&s), big = rnd(&s);
    if (hypotf(cx, cz) > FARC - 2 || pick > 0.14f + 0.66f * ss(0.30f, 0.72f, field)) continue;
    F R = 0.18f + 1.15f * big * big * (0.45f + 0.8f * ss(0.3f, 0.8f, field)), H = R * (0.62f + 0.55f * rnd(&s)), an = rnd(&s) * 6.283f, el = 1 + 0.7f * rnd(&s); int n = 7 + 46 * R;
    // no two of a kind: half of them are shreds and pancakes, a few swell into towers, and what the wind draws out lies along it
    F kind = rnd(&s), wind = 0.36f; // where the wind goes, as an angle in x, z: src/clouds.js
    if (kind < 0.34f) { int m = 3 + 9 * rnd(&s); F L = 0.35f + 1.1f * rnd(&s); for (int k = 0; k < m; k++) { F q = (rnd(&s) + rnd(&s) - 1) * L, c = (rnd(&s) - 0.5f) * 0.5f * L, r = (0.05f + 0.13f * rnd(&s) * rnd(&s)) * (1.2f - fabsf(q) / L), x = cx + q * cosf(wind) - c * sinf(wind), z = cz + q * sinf(wind) + c * cosf(wind), y = BASE + 0.02f + 0.16f * rnd(&s); int e = 2 + 3 * rnd(&s); for (int j = 0; j < e; j++) put(x + (j - e * 0.5f) * r * 1.1f * cosf(wind), y + r * 0.25f * rnd(&s), z + (j - e * 0.5f) * r * 1.1f * sinf(wind), r * (0.7f + 0.5f * rnd(&s))); } continue; }
    if (kind < 0.62f) { H *= 0.22f + 0.3f * rnd(&s); el = 1.5f + 1.1f * rnd(&s); an = 0.36f + 0.5f * (rnd(&s) - 0.5f); } else if (kind > 0.93f) { H = fminf(H * 2.1f, 1.5f); R *= 0.85f; }
    for (int k = 0; k < n; k++) { F a = rnd(&s) * 6.283f, q = sqrtf(rnd(&s)), u = cosf(a) * q * el, w = sinf(a) * q / el, up = (1 - q * q), r = R * (0.17f + 0.25f * rnd(&s)) * (0.62f + 0.5f * up); F lift = H * up * rnd(&s);
      put(cx + R * (u * cosf(an) - w * sinf(an)), BASE + r * 0.35f + lift, cz + R * (u * sinf(an) + w * cosf(an)), r); }
    for (int k = 0; k < n / 2; k++) { F a = rnd(&s) * 6.283f, q = 0.75f * sqrtf(rnd(&s)), r = R * (0.24f + 0.14f * rnd(&s)); put(cx + R * q * (cosf(a) * el * cosf(an) - sinf(a) / el * sinf(an)), BASE + r * 0.3f, cz + R * q * (cosf(a) * el * sinf(an) + sinf(a) / el * cosf(an)), r); } // an even floor
    // a few torn scraps beside it
    for (int k = 0, m = 3 * rnd(&s); k < m; k++) { F a = rnd(&s) * 6.283f, d = R * (1.15f + 0.5f * rnd(&s)), r = 0.05f + 0.07f * rnd(&s); put(cx + cosf(a) * d, BASE + 0.05f + 0.15f * rnd(&s), cz + sinf(a) * d, r); }
  } }
// distance to the smooth heap (negative inside); 0.3 where nothing is near
static F heap(V p) { int a = p.x / GC + GN / 2, b = p.z / GC + GN / 2; if (a < 0 || b < 0 || a >= GN || b >= GN) return 0.3f; F m = 0.3f, acc = 0;
  for (int k = head[b * GN + a]; k >= 0; k = nxt[k]) { S4 *q = sp + ref[k]; F dx = p.x - q->x, dy = p.y - q->y, dz = p.z - q->z, d = sqrtf(dx * dx + dy * dy + dz * dz) - q->r; if (d < m) m = d; if (d < 0.12f) acc += expf(-d * 45); }
  if (acc > 1e-9f) { F s = -logf(acc) / 45; if (s < m) m = s; } return m; }
static F dens(V p, int lod, F *far) {
  F d = heap(p), hb = p.y - BASE; *far = fmaxf(d, -hb) - 0.2f; if (*far > 0) return 0;
  V w = v3(p.x + 0.07f * pn(v3(p.x * 4, p.y * 4, p.z * 4)), p.y + 0.05f * pn(v3(p.x * 4 + 9, p.y * 4, p.z * 4)), p.z + 0.07f * pn(v3(p.x * 4, p.y * 4 + 9, p.z * 4)));
  F b = 0.170f * (bump(v3(w.x * 4.1f, w.y * 4.1f, w.z * 4.1f)) - 0.62f); if (lod > 0) b += 0.092f * (bump(v3(w.x * 9.7f + 3, w.y * 9.7f, w.z * 9.7f)) - 0.62f);
  if (lod > 1) b += 0.050f * (bump(v3(w.x * 23, w.y * 23 + 5, w.z * 23)) - 0.62f); if (lod > 2) b += 0.026f * (bump(v3(w.x * 57, w.y * 57, w.z * 57 + 2)) - 0.62f);
  if (lod > 1) { F q = pn(v3(p.x * 9, p.y * 9, p.z * 9 + 3)); b += 0.05f * q + 0.03f * pn(v3(p.x * 26 + 4 * q, p.y * 26, p.z * 26)); }
  F fray = 0.5f + 0.5f * cl(0.5f + 1.6f * pn(v3(p.x * 1.7f, p.y * 1.7f + 4, p.z * 1.7f))); // some flanks are crisp, others drying out
  F torn = ss(0.52f, 0.86f, 0.5f + 1.5f * pn(v3(p.x * 0.55f + 5, 2, p.z * 0.55f))), hole = torn > 0 ? ss(0.0f, 0.5f, pn(v3(p.x * 2.6f, p.y * 3.4f, p.z * 2.6f + 8)) + 0.12f) : 0; // whole flanks dissolve: thin, full of holes, no edge
  d -= b * mixf(0.55f, 1.15f, cl(hb * 4)) * (1 + 0.6f * torn); d += 0.10f * torn * hole; F e = cl(-d / (0.035f + 0.11f * fray * fray + 0.22f * torn)) * (1 - 0.45f * torn), low = ss(-0.02f, 0.10f, hb + 0.05f * pn(v3(p.x * 5, 1, p.z * 5)) + 0.02f * pn(v3(p.x * 15, 1, p.z * 15)));
  return e * low;
}
static V S; static F hg(F m, F g) { return (1 - g * g) / (12.566f * powf(1 + g * g - 2 * g * m, 1.5f)); }
#define SIG 34.f
static F depth(V r0, V dir, F len, int lod) { F od = 0, l = 0.018f, t = 0; for (int k = 0; k < 14 && t < len; k++) { F far; V r = ad(r0, dir, t + l * 0.5f); od += dens(r, k < 3 ? lod : k < 6 ? 1 : 0, &far) * l; t += l; l *= 1.33f; if (r.y > 3.4f || od * SIG > 60) break; } return od * SIG; }
// colour of the sky's cloud part along d: sun-scattered, ambient, opacity
static void look(V d, F jit, F px, F *out) {
  F Ls = 0, La = 0, T = 1, dw = 0, dt = 0, mu = d.x * S.x + d.y * S.y + d.z * S.z; const F RE = 6371;
  if (d.y > 0.0005f) {
    F t = -RE * d.y + sqrtf(RE * RE * d.y * d.y + 2 * RE * (BASE - 0.06f)), t1 = -RE * d.y + sqrtf(RE * RE * d.y * d.y + 2 * RE * 3.4f); if (t1 > FARC) t1 = FARC; t += 0.01f * jit;
    while (t < t1 && T > 0.006f) {
      F far, foot = px * t; V p = v3(d.x * t, d.y * t + t * t * (1 - d.y * d.y) / (2 * RE), d.z * t); int lod = foot < 0.012f ? 3 : foot < 0.03f ? 2 : foot < 0.07f ? 1 : 0; F q = dens(p, lod, &far), st = fmaxf(0.013f, foot * 0.8f);
      if (far > 0) { t += fmaxf(far, st); continue; } if (q <= 0.002f) { t += st * 1.3f; continue; }
      F tau = depth(p, S, 2.2f, lod < 2 ? lod : 2), s = 0, A = 1, B = 1, C = 1; for (int k = 0; k < 6; k++) { s += A * expf(-tau * B) * (0.75f * hg(mu, 0.80f * C) + 0.25f * hg(mu, -0.22f * C)); A *= 0.72f; B *= 0.36f; C *= 0.55f; }
      F hh = cl((p.y - BASE) / 0.9f), up = depth(p, v3(0, 1, 0), 0.5f, 0), am = 0.30f + 0.70f * expf(-up * 0.09f) * (0.55f + 0.45f * hh);
      F tr = expf(-SIG * q * st), k = T * (1 - tr); Ls += k * s * (1 - 0.30f * expf(-tau * 1.5f - q * 5)); La += k * am; dw += k; dt += k * t; T *= tr; t += st; }
    if (dw > 0) { F f = expf(-powf(dt / dw / 34, 1.6f)); Ls *= f; La *= f; T = 1 - (1 - T) * f; } // distance dissolves them into the haze
  }
  { F t = 9 / (d.y + 0.06f), x = d.x * t, z = d.z * t, u = x * 0.86f + z * 0.51f, w = -x * 0.51f + z * 0.86f, bend = fbm(v3(u * 0.05f, 2, w * 0.07f), 3); u += 2.2f * bend; w += 1.3f * bend;
    F fib = fbm(v3(u * 0.10f, w * 0.62f, 4 + 0.4f * bend), 6) * 0.9f + fbm(v3(u * 0.35f + 7, w * 2.4f, 1), 4) * 0.5f + 0.5f, m = ss(0.45f, 0.95f, fbm(v3(u * 0.05f + 8, w * 0.08f, 1), 4) * 1.5f + 0.5f);
    F o = ss(0.36f, 1.10f, fib) * m * 0.34f * ss(0.02f, 0.2f, d.y); Ls += T * o * (0.62f * hg(mu, 0.70f) + 0.050f); La += T * o * 0.75f; T *= 1 - o; }
  out[0] = Ls; out[1] = La; out[2] = 1 - T;
}
int main(int ac, char **av) {
  F el = 31.4, az = 210.8; if (getenv("SUN")) sscanf(getenv("SUN"), "%f,%f", &el, &az); el *= M_PI / 180; az *= M_PI / 180; S = v3(cosf(el) * sinf(az), sinf(el), -cosf(el) * cosf(az));
  int W = atoi(av[2]), H = atoi(av[3]), seed = getenv("SEED") ? atoi(getenv("SEED")) : 33; tiles(); grow(seed); FILE *f = fopen(av[4], "wb");
  if (av[1][0] == 's') { F *b = malloc(W * H * 4);
#pragma omp parallel for schedule(dynamic, 4)
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { F sum = 0; for (int k = 0; k < 6; k++) { // half a degree of sun
        F a = k * 2.4f, r = 0.0045f * sqrtf((k + 0.5f) / 6); V d = v3(S.x + r * cosf(a), S.y + r * sinf(a) * 0.86f, S.z - r * sinf(a) * 0.5f), p = ad(v3((i + 0.5f - W / 2) * 0.026f, 0, (j + 0.5f - H / 2) * 0.026f), d, (BASE - 0.06f) / d.y); F od = 0, t = 0, far; while (t < 3.6f && od * SIG < 30) { V q = ad(p, d, t); F e = dens(q, 1, &far); if (far > 0) { t += fmaxf(far, 0.03f); continue; } od += e * 0.03f; t += 0.03f; } sum += expf(-od * SIG * 0.35f); } b[j * W + i] = sum / 6; }
    fprintf(f, "P5\n%d %d\n255\n", W, H); for (int k = 0; k < W * H; k++) fputc((int)(cl(b[k]) * 255 + 0.5f), f); fclose(f); return 0; }
  int view = av[1][0] == 'v'; F va = view ? atof(av[5]) * M_PI / 180 : 0, ve = view ? atof(av[6]) * M_PI / 180 : 0, fv = view ? tanf(atof(av[7]) * M_PI / 360) : 0; V f0 = v3(cosf(ve) * sinf(va), sinf(ve), -cosf(ve) * cosf(va)), rt = v3(cosf(va), 0, sinf(va)), upv = v3(-sinf(ve) * sinf(va), cosf(ve), sinf(ve) * cosf(va));
  F *buf = calloc((size_t)W * H * 3, 4), px = view ? 2 * fv / H : 6.2832f / W;
#pragma omp parallel for schedule(dynamic, 2)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { V d;
    if (view) { F x = ((i + 0.5f) / W * 2 - 1) * fv * W / H, y = (1 - (j + 0.5f) / H * 2) * fv, l = 1 / sqrtf(1 + x * x + y * y); d = v3((f0.x + rt.x * x + upv.x * y) * l, (f0.y + upv.y * y) * l, (f0.z + rt.z * x + upv.z * y) * l); }
    else { F v = 1 - (j + 0.5f) / H, e = v * v * M_PI / 2, a = (i + 0.5f) / W * 2 * M_PI; d = v3(cosf(e) * sinf(a), sinf(e), cosf(e) * cosf(a)); }
    F o[3]; look(d, (hs(i, j, 7) & 1023) / 1023.f, px, o); size_t k = (size_t)j * W + i; buf[k] = sqrtf(cl(o[0] / 0.7f)); buf[k + (size_t)W * H] = sqrtf(cl(o[1])); buf[k + 2 * (size_t)W * H] = o[2]; }
  fprintf(f, "P5\n%d %d\n255\n", W, H * 3); for (size_t k = 0; k < (size_t)W * H * 3; k++) fputc((int)(cl(buf[k]) * 255 + 0.5f), f); fclose(f);
}
