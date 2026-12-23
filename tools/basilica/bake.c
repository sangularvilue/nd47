/* Light bake for the Basilica interior: path-traced irradiance on a grid, six directions per point.
   cc -O3 -march=native -fopenmp bake.c -lm -o bake ; ./bake scene.bin glass512.rgb out.raw rays [pass]
   scene.bin (from dump.mjs): int nTri, nLamp, nx, ny, nz; float lo[3], step, sun[3], sunC[3];
   per triangle 9 floats position, 3 normal, 3 albedo, 1 kind (0 solid, 1 glass, 2 sunlit glass), 6 uv; per lamp 3 position + 3 intensity. */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <omp.h>
typedef struct { float a[3], e1[3], e2[3], n[3], al[3], k, uv[6]; } Tri;
typedef struct { float lo[3], hi[3]; int l, n; } Node; /* n > 0: leaf of n triangles from l; else children l, l + 1 */
static Tri *T; static int nT, nL; static Node *N; static int nN; static float *L; static unsigned char *G; static float sun[3], sunC[3];
static float (*Ce)[3];
#define DOT(a, b) ((a)[0] * (b)[0] + (a)[1] * (b)[1] + (a)[2] * (b)[2])
static void cross(const float *a, const float *b, float *c) { c[0] = a[1] * b[2] - a[2] * b[1]; c[1] = a[2] * b[0] - a[0] * b[2]; c[2] = a[0] * b[1] - a[1] * b[0]; }
static void bounds(const Tri *t, float *lo, float *hi) { for (int k = 0; k < 3; k++) { float p = t->a[k], q = p + t->e1[k], r = p + t->e2[k]; lo[k] = fminf(lo[k], fminf(p, fminf(q, r))); hi[k] = fmaxf(hi[k], fmaxf(p, fmaxf(q, r))); } }
static float area(const float *lo, const float *hi) { float d[3]; for (int k = 0; k < 3; k++) d[k] = fmaxf(0, hi[k] - lo[k]); return d[0] * d[1] + d[1] * d[2] + d[2] * d[0]; }
static void build(int id, int s, int n) {
  Node *o = &N[id]; for (int k = 0; k < 3; k++) { o->lo[k] = 1e9; o->hi[k] = -1e9; } for (int i = 0; i < n; i++) bounds(&T[s + i], o->lo, o->hi);
  if (n <= 4) { o->l = s; o->n = n; return; }
  int ba = -1, bb = 0; float bc = 1e30, clo[3], chi[3]; for (int k = 0; k < 3; k++) { clo[k] = 1e9; chi[k] = -1e9; for (int i = 0; i < n; i++) { float c = T[s + i].a[k] + (T[s + i].e1[k] + T[s + i].e2[k]) / 3; clo[k] = fminf(clo[k], c); chi[k] = fmaxf(chi[k], c); } }
  for (int k = 0; k < 3; k++) { if (chi[k] - clo[k] < 1e-5) continue; float blo[12][3], bhi[12][3]; int cn[12] = {0}; for (int b = 0; b < 12; b++) for (int q = 0; q < 3; q++) { blo[b][q] = 1e9; bhi[b][q] = -1e9; }
    for (int i = 0; i < n; i++) { float c = T[s + i].a[k] + (T[s + i].e1[k] + T[s + i].e2[k]) / 3; int b = (int)((c - clo[k]) / (chi[k] - clo[k]) * 11.999f); cn[b]++; bounds(&T[s + i], blo[b], bhi[b]); }
    for (int c = 1; c < 12; c++) { float l1[3] = {1e9, 1e9, 1e9}, h1[3] = {-1e9, -1e9, -1e9}, l2[3] = {1e9, 1e9, 1e9}, h2[3] = {-1e9, -1e9, -1e9}; int n1 = 0, n2 = 0; for (int b = 0; b < 12; b++) for (int q = 0; q < 3; q++) if (b < c) { l1[q] = fminf(l1[q], blo[b][q]); h1[q] = fmaxf(h1[q], bhi[b][q]); } else { l2[q] = fminf(l2[q], blo[b][q]); h2[q] = fmaxf(h2[q], bhi[b][q]); } for (int b = 0; b < 12; b++) if (b < c) n1 += cn[b]; else n2 += cn[b]; if (!n1 || !n2) continue; float co = n1 * area(l1, h1) + n2 * area(l2, h2); if (co < bc) { bc = co; ba = k; bb = c; } } }
  int m = 0; if (ba < 0) m = n / 2; else for (int i = 0; i < n; i++) { float c = T[s + i].a[ba] + (T[s + i].e1[ba] + T[s + i].e2[ba]) / 3; int b = (int)((c - clo[ba]) / (chi[ba] - clo[ba]) * 11.999f); if (b < bb) { Tri t = T[s + i]; T[s + i] = T[s + m]; T[s + m] = t; m++; } }
  if (m == 0 || m == n) m = n / 2; int l = nN; nN += 2; o->l = l; o->n = 0; build(l, s, m); build(l + 1, s + m, n - m);
}
static int hit(const float *o, const float *d, float mx, float *t, float *u, float *v, int any) {
  float iv[3] = {1 / d[0], 1 / d[1], 1 / d[2]}; int st[64], sp = 0, best = -1; float bt = mx; st[sp++] = 0;
  while (sp) { Node *q = &N[st[--sp]]; float a = 1e-4f, b = bt; for (int k = 0; k < 3; k++) { float x = (q->lo[k] - o[k]) * iv[k], y = (q->hi[k] - o[k]) * iv[k]; if (x > y) { float z = x; x = y; y = z; } if (x > a) a = x; if (y < b) b = y; } if (a > b) continue;
    if (q->n) { for (int i = 0; i < q->n; i++) { Tri *r = &T[q->l + i]; float p[3], s[3], c[3]; cross(d, r->e2, p); float det = DOT(r->e1, p); if (fabsf(det) < 1e-9f) continue; float id = 1 / det; for (int k = 0; k < 3; k++) s[k] = o[k] - r->a[k]; float U = DOT(s, p) * id; if (U < 0 || U > 1) continue; cross(s, r->e1, c); float W = DOT(d, c) * id; if (W < 0 || U + W > 1) continue; float tt = DOT(r->e2, c) * id; if (tt > 2e-4f && tt < bt) { bt = tt; best = q->l + i; *u = U; *v = W; if (any) { *t = tt; return best; } } } }
    else { float c0 = 0, c1 = 0; for (int k = 0; k < 3; k++) { c0 += (N[q->l].lo[k] + N[q->l].hi[k]) * d[k]; c1 += (N[q->l + 1].lo[k] + N[q->l + 1].hi[k]) * d[k]; } if (c0 < c1) { st[sp++] = q->l + 1; st[sp++] = q->l; } else { st[sp++] = q->l; st[sp++] = q->l + 1; } } }
  *t = bt; return best;
}
static void pane(const Tri *r, float u, float v, float sat, float *c) { float w = 1 - u - v, x = r->uv[0] * w + r->uv[2] * u + r->uv[4] * v, y = 1 - (r->uv[1] * w + r->uv[3] * u + r->uv[5] * v); int i = (int)(x * 511.9f), j = (int)(y * 511.9f); i = i < 0 ? 0 : i > 511 ? 511 : i; j = j < 0 ? 0 : j > 511 ? 511 : j; const unsigned char *g = G + (j * 512 + i) * 3; float l = 0; for (int k = 0; k < 3; k++) { float f = g[k] / 255.f; c[k] = f * f; } l = c[0] * .3f + c[1] * .59f + c[2] * .11f; for (int k = 0; k < 3; k++) c[k] = fmaxf(0, l + (c[k] - l) * sat); }
static inline float rnd(unsigned *s) { *s ^= *s << 13; *s ^= *s >> 17; *s ^= *s << 5; return (*s >> 8) * (1.f / 16777216.f); }
static void direct(const float *p, const float *n, unsigned *s, float *E) { /* sun through glass + one lamp */
  float t, u, v; E[0] = E[1] = E[2] = 0; float c = n ? DOT(n, sun) : 1; if (c > 0) { int h = hit(p, sun, 200, &t, &u, &v, 0); if (h >= 0 && T[h].k == 2) { float g[3]; pane(&T[h], u, v, 1.7f, g); for (int k = 0; k < 3; k++) E[k] += g[k] * sunC[k] * c; } }
  int i = (int)(rnd(s) * nL) % nL; float *q = L + i * 6, d[3] = {q[0] - p[0], q[1] - p[1], q[2] - p[2]}, r2 = DOT(d, d) + 0.05f, r = sqrtf(r2); for (int k = 0; k < 3; k++) d[k] /= r; c = n ? DOT(n, d) : 1; if (c > 0 && hit(p, d, r - 0.35f, &t, &u, &v, 1) < 0) for (int k = 0; k < 3; k++) E[k] += q[3 + k] * nL * c / r2;
}
static int trace(const float *o0, const float *d0, unsigned *s, float *out) {
  float o[3], d[3], th[3] = {1, 1, 1}; memcpy(o, o0, 12); memcpy(d, d0, 12); out[0] = out[1] = out[2] = 0;
  for (int b = 0; b < 5; b++) { float t, u, v; int h = hit(o, d, 300, &t, &u, &v, 0); if (h < 0) return b == 0 ? 1 : 0; Tri *r = &T[h]; float c = DOT(r->n, d); if (c > 0) return b == 0 ? 1 : 0;
    float p[3]; for (int k = 0; k < 3; k++) p[k] = o[k] + d[k] * t + r->n[k] * 2e-3f;
    if (r->k > 0) { float g[3]; pane(r, u, v, 1.25f, g); float up = 0.75f + 0.35f * fminf(1, fmaxf(0, (p[1] - 2) / 10)), e = (r->k == 2 ? 3.4f : 1.5f) * up; for (int k = 0; k < 3; k++) out[k] += th[k] * g[k] * e; return 0; }
    float E[3]; direct(p, r->n, s, E); for (int k = 0; k < 3; k++) { out[k] += th[k] * r->al[k] * E[k] * 0.31831f; th[k] *= r->al[k]; } if (fmaxf(th[0], fmaxf(th[1], th[2])) < 0.004f) return 0;
    float a = rnd(s) * 6.2831853f, z = rnd(s) * 2 - 1, q = sqrtf(fmaxf(0, 1 - z * z)), w[3] = {r->n[0] + q * cosf(a), r->n[1] + z, r->n[2] + q * sinf(a)}, l = sqrtf(DOT(w, w)); if (l < 1e-4f) return 0; for (int k = 0; k < 3; k++) { d[k] = w[k] / l; o[k] = p[k]; } }
  return 0;
}
int main(int c, char **v) {
  FILE *f = fopen(v[1], "rb"); int H[5]; float F[10]; if (fread(H, 4, 5, f) != 5 || fread(F, 4, 10, f) != 10) return 1; nT = H[0]; nL = H[1]; int nx = H[2], ny = H[3], nz = H[4], R = atoi(v[4]); memcpy(sun, F + 4, 12); memcpy(sunC, F + 7, 12);
  T = malloc(sizeof(Tri) * nT); float b[22]; for (int i = 0; i < nT; i++) { if (fread(b, 4, 22, f) != 22) return 2; Tri *t = &T[i]; for (int k = 0; k < 3; k++) { t->a[k] = b[k]; t->e1[k] = b[3 + k] - b[k]; t->e2[k] = b[6 + k] - b[k]; t->n[k] = b[9 + k]; t->al[k] = b[12 + k]; } t->k = b[15]; memcpy(t->uv, b + 16, 24); }
  L = malloc(24 * nL); if (fread(L, 24, nL, f) != (size_t)nL) return 3; fclose(f); G = malloc(512 * 512 * 3); f = fopen(v[2], "rb"); if (fread(G, 1, 512 * 512 * 3, f) != 512 * 512 * 3) return 4; fclose(f);
  N = malloc(sizeof(Node) * (nT * 2 + 2)); nN = 1; build(0, 0, nT); fprintf(stderr, "tris %d nodes %d grid %d %d %d\n", nT, nN, nx, ny, nz);
  float *O = calloc((size_t)nx * ny * nz * 6 * 3, 4); unsigned char *ok = calloc((size_t)nx * ny * nz, 1);
#pragma omp parallel for schedule(dynamic, 1)
  for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) for (int x = 0; x < nx; x++) {
    unsigned s = 1u + (x * 73856093u ^ y * 19349663u ^ z * 83492791u) + (c > 5 ? atoi(v[5]) : 0) * 2654435761u; s = s ? s : 7; for (int i = 0; i < 4; i++) rnd(&s); float p[3] = {F[0] + (x + .5f) * F[3], F[1] + (y + .5f) * F[3], F[2] + (z + .5f) * F[3]}, *o = O + ((size_t)(z * ny + y) * nx + x) * 18; int bad = 0, done = 0;
    for (int i = 0; i < R; i++) { float u = (i + rnd(&s)) / R, a = 6.2831853f * (i * 0.61803399f + rnd(&s) * 0.02f), w = 1 - 2 * u, q = sqrtf(fmaxf(0, 1 - w * w)), d[3] = {q * cosf(a), w, q * sinf(a)}, l[3]; done++; bad += trace(p, d, &s, l); if (done == 24 && bad > 11) break; float m = fmaxf(l[0], fmaxf(l[1], l[2])); if (m > 40) for (int k = 0; k < 3; k++) l[k] *= 40 / m;
      for (int e = 0; e < 6; e++) { float cc = d[e / 2] * (e & 1 ? -1 : 1); if (cc > 0) for (int k = 0; k < 3; k++) o[e * 3 + k] += l[k] * cc * 12.566371f / R; } }
    ok[((size_t)z * ny + y) * nx + x] = !(bad > done * 0.4);
    if (ok[((size_t)z * ny + y) * nx + x]) for (int i = 0; i < nL; i++) { float *q = L + i * 6, d[3] = {q[0] - p[0], q[1] - p[1], q[2] - p[2]}, r2 = DOT(d, d), r = sqrtf(r2), t, uu, vv; if (r < 0.3f || r > 22) continue; for (int k = 0; k < 3; k++) d[k] /= r; if (hit(p, d, r - 0.35f, &t, &uu, &vv, 1) >= 0) continue; for (int e = 0; e < 6; e++) { float cc = d[e / 2] * (e & 1 ? -1 : 1); if (cc > 0) for (int k = 0; k < 3; k++) o[e * 3 + k] += q[3 + k] * cc / (r2 + 0.05f); } }
  }
  f = fopen(v[3], "wb"); fwrite(ok, 1, (size_t)nx * ny * nz, f); fwrite(O, 4, (size_t)nx * ny * nz * 18, f); fclose(f); return 0;
}
