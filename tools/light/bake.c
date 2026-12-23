// bake.c: light that has bounced outdoors. For a grid of points at five heights above the ground it gathers the open sky and the sunlight thrown
// back by lawns, walks, walls and leaves (two or three bounces), and stores it as first-order spherical harmonics per colour.
//   gcc -O3 -march=native -ffast-math -fopenmp -o bake bake.c -lm
//   ./bake scene.bin cover <sun altitude> <bearing> ...: how much of God Quad lies in the sun
//   ./bake scene.bin sky.bin <x0> <y0> <nx> <ny> <cell m> <rays> out.f32 [previous.f32 x0 y0 nx ny cell]
// Out: float32 [layer][A,Bx,By,Bz][y][x][rgb]; irradiance on a surface facing n = A + B.n (plan axes x east, y north, z up)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#define NL 5
static const float LH[NL] = {0.3f, 1.5f, 4.14f, 9.95f, 22.7f};      // 2.2^k - 0.7: the shader finds the layer with one log2
static int W, H, X0, Y0, NC; static float *G, *T; static uint8_t *K; static int8_t *N;
typedef struct { float z0, z1; uint8_t s, c; } Leaf; static Leaf *LF; static uint8_t *LN; enum { LM = 3 };
static float (*CC)[3]; static float *MX; static int MW, MH; enum { B = 8 };
static float SKY[32][64][3], ESKY[3], SUND[3]; static float SUNE[3];
// ground and wall colours, linear: grass walk asphalt plaza water wood wall stone sand field
static const float ALB[10][3] = {{.085f,.105f,.034f},{.30f,.27f,.22f},{.085f,.083f,.08f},{.27f,.23f,.19f},{.03f,.04f,.04f},{.13f,.09f,.04f},{.40f,.30f,.18f},{.36f,.33f,.27f},{.40f,.34f,.24f},{.06f,.11f,.035f}};
static const float ROOF[3] = {.10f,.10f,.105f};
typedef struct { float *d; int nx, ny; float x0, y0, c; } Vol; static Vol PV;
static inline uint32_t rnd(uint32_t *s) { uint32_t x = *s; x ^= x << 13; x ^= x >> 17; x ^= x << 5; return *s = x; }
static inline float rf(uint32_t *s) { return (rnd(s) >> 8) * (1.0f / 16777216.0f); }
static void sky(const float *d, float *c) {
  float u = atan2f(d[0], -d[1]) / 6.2831853f + 0.5f, v = asinf(fminf(1, fmaxf(0, d[2]))) / 1.5707963f; int i = (int)(u * 64) & 63, j = (int)(v * 32); if (j > 31) j = 31; memcpy(c, SKY[j][i], 12); }  // the table is in world axes: z south
static void prev(const float *p, const float *n, float *e) {     // earlier pass, nearest cell, or a guess
  int i = PV.d ? (int)floorf((p[0] - PV.x0) / PV.c) : -1, j = PV.d ? (int)floorf((p[1] - PV.y0) / PV.c) : -1;
  if (i < 0 || j < 0 || i >= PV.nx || j >= PV.ny) { for (int k = 0; k < 3; k++) e[k] = ESKY[k] * (0.22f + 0.38f * fmaxf(0, n[2])) + SUNE[k] * 0.025f; return; }
  int gx = (int)(p[0] - X0), gy = (int)(p[1] - Y0); float g = gx >= 0 && gy >= 0 && gx < W && gy < H ? G[gy * W + gx] : 0, h = fmaxf(p[2] - g, 0.3f), t = log2f(h + 0.7f) / 1.1375f; int l = (int)(t + 0.5f); if (l > NL - 1) l = NL - 1; if (l < 0) l = 0;
  size_t s = (size_t)PV.nx * PV.ny; float *d = PV.d + (size_t)l * 4 * s * 3; size_t o = ((size_t)j * PV.nx + i) * 3;
  for (int k = 0; k < 3; k++) e[k] = fmaxf(0, d[o + k] + d[s * 3 + o + k] * n[0] + d[s * 6 + o + k] * n[1] + d[s * 9 + o + k] * n[2]);
}
typedef struct { int kind; float t, n[3]; int cls; float z; } Hit;        // kind 0 sky, 1 solid, 2 leaf
// Walks the 1 m grid. sun != 0: returns how much light gets through; else the first thing hit
static float walk(const float *o, const float *d, Hit *hit, uint32_t *seed, float maxd) {
  float px = o[0] - X0, py = o[1] - Y0, t = 0, tr = 1, want = hit ? -logf(1e-6f + rf(seed)) : 0, dep = 0; if (hit) hit->kind = 0;
  float ix = fabsf(d[0]) > 1e-6f ? 1 / d[0] : 1e9f, iy = fabsf(d[1]) > 1e-6f ? 1 / d[1] : 1e9f; int first = 1, ax = -1;
  while (t < maxd) {
    float x = px + d[0] * t, y = py + d[1] * t, z = o[2] + d[2] * t; int cx = (int)floorf(x + (ax == 0 ? (d[0] > 0 ? .001f : -.001f) : 0)), cy = (int)floorf(y + (ax == 1 ? (d[1] > 0 ? .001f : -.001f) : 0));
    if (cx < 0 || cy < 0 || cx >= W || cy >= H || (z > 70 && d[2] >= 0)) return tr;
    // empty block: jump over it
    int bx = cx / B, by = cy / B; float m = MX[by * MW + bx], ex = ((d[0] > 0 ? bx + 1 : bx) * B - px) * ix, ey = ((d[1] > 0 ? by + 1 : by) * B - py) * iy, te = fminf(fabsf(d[0]) > 1e-6f ? ex : 1e9f, fabsf(d[1]) > 1e-6f ? ey : 1e9f);
    if (z > m && o[2] + d[2] * fminf(te, maxd) > m) { ax = ex < ey ? 0 : 1; t = fmaxf(te, t + 1e-3f); first = 0; continue; }
    float tx = fabsf(d[0]) > 1e-6f ? ((d[0] > 0 ? cx + 1 : cx) - px) * ix : 1e9f, ty = fabsf(d[1]) > 1e-6f ? ((d[1] > 0 ? cy + 1 : cy) - py) * iy : 1e9f, tn = fmaxf(fminf(tx, ty), t + 1e-4f); if (tn > maxd) tn = maxd;
    size_t k = (size_t)cy * W + cx; float zt = T[k], z1 = o[2] + d[2] * tn, tend = tn; int solid = 0;
    if (z < zt && !first) { solid = 1; tend = t; } else if (z1 < zt && !(first && z < zt)) { solid = 2; tend = d[2] < -1e-5f ? fminf(tn, fmaxf(t, (zt - o[2]) / d[2])) : t; }
    if (!(solid == 1)) for (int l = 0; l < LN[k]; l++) { Leaf *f = &LF[k * LM + l]; float a = t, b = tend;       // leaves in this column
      if (fabsf(d[2]) > 1e-5f) { float u = (f->z0 - o[2]) / d[2], v = (f->z1 - o[2]) / d[2]; if (u > v) { float q = u; u = v; v = q; } a = fmaxf(a, u); b = fminf(b, v); } else if (z < f->z0 || z > f->z1) continue;
      if (b <= a) continue; float q = (b - a) * f->s * 0.01f; if (!hit) { tr *= expf(-q); if (tr < 0.004f) return 0; } else { dep += q; if (dep > want) { hit->kind = 2; hit->t = b - (dep - want) / (f->s * 0.01f); hit->cls = f->c; return 0; } } }
    if (solid) { if (!hit) return 0; hit->kind = 1; hit->t = tend; hit->cls = K[k]; hit->z = zt;
      int wall = solid == 1 && zt - G[k] > 1.0f; if (wall) { float a = N[k * 2], b = N[k * 2 + 1], l = sqrtf(a * a + b * b); if (l < 30 || a * d[0] + b * d[1] > 0) { hit->n[0] = ax == 0 ? (d[0] > 0 ? -1 : 1) : 0; hit->n[1] = ax == 1 ? (d[1] > 0 ? -1 : 1) : 0; } else { hit->n[0] = a / l; hit->n[1] = b / l; } hit->n[2] = 0; hit->t -= 0.05f; }
      else { hit->n[0] = hit->n[1] = 0; hit->n[2] = 1; if (zt - G[k] > 1.0f) hit->cls = -1; } return 0; }
    ax = tx < ty ? 0 : 1; t = tn; first = 0;
  }
  return tr;
}
static void look(const float *o, const float *d, float *c, uint32_t *s) {
  Hit h; walk(o, d, &h, s, 400); if (!h.kind) { sky(d, c); return; }
  float p[3] = {o[0] + d[0] * h.t, o[1] + d[1] * h.t, o[2] + d[2] * h.t}, e[3];
  if (h.kind == 2) { static const float up[3] = {0, 0, 0}; float sun = walk(p, SUND, 0, s, 300); prev(p, up, e); for (int k = 0; k < 3; k++) c[k] = CC[h.cls][k] * 0.3183f * (SUNE[k] * sun * 0.6f + e[k] * 1.3f); return; }
  float q[3]; for (int k = 0; k < 3; k++) q[k] = p[k] + h.n[k] * 0.12f; const float *a = h.cls < 0 ? ROOF : ALB[h.cls]; float lit[3]; if (h.cls == 0) { int gx = (int)(q[0] - X0), gy = (int)(q[1] - Y0); if (gx >= 0 && gy >= 0 && gx < W && gy < H && LN[(size_t)gy * W + gx]) { const float *l = CC[LF[((size_t)gy * W + gx) * LM].c]; for (int k = 0; k < 3; k++) lit[k] = a[k] * 0.65f + l[k] * 0.35f; a = lit; } } float nl = h.n[0] * SUND[0] + h.n[1] * SUND[1] + h.n[2] * SUND[2], sun = nl > 0 ? nl * walk(q, SUND, 0, s, 300) : 0;
  prev(q, h.n, e); for (int k = 0; k < 3; k++) c[k] = a[k] * 0.3183f * (SUNE[k] * sun + e[k]);
}
static void *get(FILE *f, size_t n) { void *p = malloc(n); if (fread(p, 1, n, f) != n) { puts("short read"); exit(1); } return p; }
static float sunto(float alt, float az) {      // altitude and compass bearing in degrees; strength and colour as sunLight() in src/sky.js
  float e = alt * 0.0174532925f, a = az * 0.0174532925f, m = 1 / (sinf(e) + 0.50572f * powf(alt + 6.07995f, -1.6364f)), k = 6.0f * expf(0.09f * (3.4f - m)); SUND[0] = cosf(e) * sinf(a); SUND[1] = cosf(e) * cosf(a); SUND[2] = sinf(e);
  SUNE[0] = k; SUNE[1] = k * expf(-0.0788f * m); SUNE[2] = k * expf(-0.219f * m); return m; }
int main(int c, char **v) {
  int cover = c > 2 && !strcmp(v[2], "cover"); if (c < 10 && !cover) return puts("see the head of the file"), 1;
  FILE *f = fopen(v[1], "rb"); int hd[6]; if (fread(hd, 4, 6, f) != 6) return 1; W = hd[0]; H = hd[1]; X0 = hd[2]; Y0 = hd[3]; NC = hd[4]; size_t A = (size_t)W * H;
  G = get(f, A * 4); T = get(f, A * 4); K = get(f, A); N = get(f, A * 2); float *C = get(f, (size_t)NC * 36); fclose(f);
  if (!cover) { f = fopen(v[2], "rb"); float a[2]; if (fread(a, 4, 2, f) != 2 || fread(SKY, 1, sizeof SKY, f) != sizeof SKY) return 1; fclose(f); sunto(a[0], a[1]); printf("sun %.1f deg up, bearing %.1f, strength %.2f %.2f %.2f\n", a[0], a[1], SUNE[0], SUNE[1], SUNE[2]); }
  for (int j = 0; j < 32; j++) for (int i = 0; i < 64; i++) { float e = (j + .5f) / 32 * 1.5707963f, w = cosf(e) * sinf(e) * 1.5707963f / 32 * 6.2831853f / 64; for (int k = 0; k < 3; k++) ESKY[k] += SKY[j][i][k] * w; }
  LF = calloc(A * LM, sizeof(Leaf)); LN = calloc(A, 1); CC = malloc(256 * 12); int nc = 0;
  for (int i = 0; i < NC; i++) { float *t = C + i * 9; int ci = -1; for (int k = 0; k < nc; k++) if (fabsf(CC[k][0] - t[6]) + fabsf(CC[k][1] - t[7]) + fabsf(CC[k][2] - t[8]) < 1e-3f) ci = k; if (ci < 0) { ci = nc++; memcpy(CC[ci], t + 6, 12); }
    float zc = (t[2] + t[3]) / 2, zr = (t[3] - t[2]) / 2, R = t[4]; for (int y = (int)floorf(t[1] - R - Y0); y <= t[1] + R - Y0; y++) for (int x = (int)floorf(t[0] - R - X0); x <= t[0] + R - X0; x++) { if (x < 0 || y < 0 || x >= W || y >= H) continue; float dx = (x + .5f + X0 - t[0]) / R, dy = (y + .5f + Y0 - t[1]) / R, q = 1 - dx * dx - dy * dy; if (q <= 0) continue; q = sqrtf(q) * zr;
      size_t k = (size_t)y * W + x; if (LN[k] < LM) LF[k * LM + LN[k]++] = (Leaf){zc - q, zc + q, (uint8_t)(t[5] * 100), (uint8_t)ci}; else { Leaf *l = &LF[k * LM]; l->z0 = fminf(l->z0, zc - q); l->z1 = fmaxf(l->z1, zc + q); } } }
  MW = (W + B - 1) / B; MH = (H + B - 1) / B; MX = malloc((size_t)MW * MH * 4); for (int i = 0; i < MW * MH; i++) MX[i] = -99; for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { size_t k = (size_t)y * W + x; float m = T[k]; for (int l = 0; l < LN[k]; l++) m = fmaxf(m, LF[k * LM + l].z1); float *q = &MX[y / B * MW + x / B]; *q = fmaxf(*q, m + .01f); }
  if (cover) { for (int s = 3; s + 1 < c; s += 2) { sunto(atof(v[s]), atof(v[s + 1])); double sum = 0; int n = 0, full = 0; for (int y = -260; y < 0; y++) for (int x = -60; x < 110; x++) { size_t k = (size_t)(y - Y0) * W + x - X0; if (T[k] > G[k] + 1) continue; float o[3] = {x + .5f, y + .5f, G[k] + .1f}, t = walk(o, SUND, 0, 0, 400); n++; sum += t; full += t > .6f; }
      printf("sun %s deg up, bearing %s: %.0f%% of God Quad in full sun, mean %.2f\n", v[s], v[s + 1], 100.0 * full / n, sum / n); } return 0; }
  float x0 = atof(v[3]), y0 = atof(v[4]), cell = atof(v[7]); int nx = atoi(v[5]), ny = atoi(v[6]), rays = atoi(v[8]);
  if (c > 15) { PV = (Vol){0, atoi(v[13]), atoi(v[14]), atof(v[11]), atof(v[12]), atof(v[15])}; f = fopen(v[10], "rb"); PV.d = get(f, (size_t)PV.nx * PV.ny * NL * 48); fclose(f); }
  size_t s = (size_t)nx * ny; float *out = calloc(s * NL * 12, 4); uint8_t *ok = calloc(s * NL, 1); enum { SUB = 4 }; int per = rays / SUB;
  #pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) for (int l = 0; l < NL; l++) {
    uint32_t seed = (uint32_t)(j * 7919 + i * 104729 + l * 1299709) * 2654435761u | 1; for (int k = 0; k < 4; k++) rnd(&seed); double a[4][3] = {{0}}; int n = 0;
    for (int u = 0; u < SUB; u++) { float o[3] = {x0 + (i + .5f + ((u & 1) - .5f) * .55f) * cell, y0 + (j + .5f + ((u >> 1) - .5f) * .55f) * cell, 0}; int gx = (int)floorf(o[0] - X0), gy = (int)floorf(o[1] - Y0); gx = gx < 0 ? 0 : gx >= W ? W - 1 : gx; gy = gy < 0 ? 0 : gy >= H ? H - 1 : gy; size_t k = (size_t)gy * W + gx; o[2] = G[k] + LH[l]; if (T[k] > G[k] + 1 ? o[2] < T[k] + .1f : 0) continue;
      float r1 = rf(&seed), r2 = rf(&seed);
      for (int q = 0; q < per; q++) { float z = 1 - 2 * fmodf((q + .5f) / per + r1 / per, 1.0f), ph = 6.2831853f * (q * 0.61803399f + r2), r = sqrtf(fmaxf(0, 1 - z * z)), d[3] = {r * cosf(ph), r * sinf(ph), z}, e[3]; look(o, d, e, &seed); for (int b = 0; b < 3; b++) { a[0][b] += e[b]; for (int m = 0; m < 3; m++) a[1 + m][b] += e[b] * d[m]; } }
      n += per; }
    if (!n) continue; size_t id = (size_t)j * nx + i; ok[l * s + id] = 1; float w = 4 * 3.14159265f / n;
    for (int m = 0; m < 4; m++) for (int b = 0; b < 3; b++) out[((size_t)(l * 4 + m) * s + id) * 3 + b] = a[m][b] * w * (m ? 0.5f : 0.25f);
  }
  // under walls and roofs: carried in from the open air next to them, so nothing leaks through
  uint8_t *was = malloc(s); for (int l = 0; l < NL; l++) for (int it = 0; it < 24; it++) { uint8_t *k = ok + l * s; memcpy(was, k, s); int left = 0;
    #pragma omp parallel for reduction(+:left)
    for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) { size_t id = (size_t)j * nx + i; if (was[id]) continue; float a[12] = {0}, w = 0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { int ii = i + x, jj = j + y; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue; size_t q = (size_t)jj * nx + ii; if (!was[q]) continue; float g = x && y ? .7f : 1; w += g; for (int m = 0; m < 4; m++) for (int b = 0; b < 3; b++) a[m * 3 + b] += g * out[((size_t)(l * 4 + m) * s + q) * 3 + b]; } if (w == 0) { left++; continue; } k[id] = 1; for (int m = 0; m < 4; m++) for (int b = 0; b < 3; b++) out[((size_t)(l * 4 + m) * s + id) * 3 + b] = a[m * 3 + b] / w; }
    if (!left) break; }
  f = fopen(v[9], "wb"); fwrite(out, 4, s * NL * 12, f); fclose(f);
  // the open field, for whatever stands above or outside the volume
  { size_t n = 0; double m[12] = {0}; for (size_t id = 0; id < s; id++) { if (out[((size_t)(16 + 3) * s + id) * 3 + 1] < ESKY[1] * .42f) continue; n++; for (int k = 0; k < 12; k++) m[k] += out[((size_t)(16 + k / 3) * s + id) * 3 + k % 3]; } printf("open n=%zu", n); for (int k = 0; k < 12; k++) printf(" %.4f", m[k] / (n ? n : 1)); puts(""); }
  return 0; }
