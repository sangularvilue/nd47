// ao <soup.bin> <points.bin> <out.bin> [rays 128] : openness (0..1, within `FAR` metres) and cavity (share of rays stopped within NEAR) at every point.
// soup: u32 n, then n x 9 float. points: u32 n, then n x 6 float (position, normal). out: n x 2 float.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <float.h>
#define FAR 0.7f
#define NEAR 0.03f
typedef struct { float lo[3], hi[3]; int a, n; } Node;
static float *T; static int *id; static Node *N; static int nn; static float *C;
static int ax; static int cmp(const void *a, const void *b) { float x = C[*(int *)a * 3 + ax], y = C[*(int *)b * 3 + ax]; return (x > y) - (x < y); }
static void sel(int *v, int n, int k) { int l = 0, r = n - 1; while (l < r) { float p = C[v[(l + r) / 2] * 3 + ax]; int i = l, j = r; while (i <= j) { while (C[v[i] * 3 + ax] < p) i++; while (C[v[j] * 3 + ax] > p) j--; if (i <= j) { int t = v[i]; v[i++] = v[j]; v[j--] = t; } } if (k <= j) r = j; else if (k >= i) l = i; else return; } }
static int build(int a, int n) { int me = nn++; Node *q = &N[me]; for (int k = 0; k < 3; k++) q->lo[k] = FLT_MAX, q->hi[k] = -FLT_MAX; for (int i = a; i < a + n; i++) for (int v = 0; v < 9; v++) { float x = T[id[i] * 9 + v]; if (x < q->lo[v % 3]) q->lo[v % 3] = x; if (x > q->hi[v % 3]) q->hi[v % 3] = x; }
  if (n <= 6) { q->a = a; q->n = n; return me; } float d[3]; for (int k = 0; k < 3; k++) d[k] = q->hi[k] - q->lo[k]; ax = d[0] > d[1] ? (d[0] > d[2] ? 0 : 2) : (d[1] > d[2] ? 1 : 2); sel(id + a, n, n / 2); q->n = 0; build(a, n / 2); int r = build(a + n / 2, n - n / 2); N[me].a = r; return me; }
static float hit(const float *o, const float *d, float best) { float inv[3] = { 1 / d[0], 1 / d[1], 1 / d[2] }; int st[64], sp = 0; st[sp++] = 0; while (sp) { int i = st[--sp]; Node *q = &N[i]; float t0 = 0, t1 = best; for (int k = 0; k < 3; k++) { float a = (q->lo[k] - o[k]) * inv[k], b = (q->hi[k] - o[k]) * inv[k]; if (a > b) { float t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; } if (t0 > t1) continue;
    if (!q->n) { st[sp++] = i + 1; st[sp++] = q->a; continue; }
    for (int j = q->a; j < q->a + q->n; j++) { float *v = T + id[j] * 9, e[3], f[3], s[3]; for (int k = 0; k < 3; k++) e[k] = v[3 + k] - v[k], f[k] = v[6 + k] - v[k], s[k] = o[k] - v[k]; float p[3] = { d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0] }, det = e[0] * p[0] + e[1] * p[1] + e[2] * p[2]; if (fabsf(det) < 1e-14f) continue; det = 1 / det; float u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * det; if (u < 0 || u > 1) continue; float r[3] = { s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0] }, w = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) * det; if (w < 0 || u + w > 1) continue; float t = (f[0] * r[0] + f[1] * r[1] + f[2] * r[2]) * det; if (t > 1e-5f && t < best) best = t; } } return best; }
int main(int c, char **v) { FILE *f = fopen(v[1], "rb"); unsigned n; if (fread(&n, 4, 1, f) != 1) return 1; T = malloc((size_t)n * 36); if (fread(T, 36, n, f) != n) return 1; fclose(f); C = malloc((size_t)n * 12); id = malloc(n * 4); N = malloc(sizeof(Node) * n); for (unsigned i = 0; i < n; i++) { id[i] = i; for (int k = 0; k < 3; k++) C[i * 3 + k] = T[i * 9 + k] + T[i * 9 + 3 + k] + T[i * 9 + 6 + k]; } build(0, n); (void)cmp;
  f = fopen(v[2], "rb"); unsigned m; if (fread(&m, 4, 1, f) != 1) return 1; float *P = malloc((size_t)m * 24), *O = malloc((size_t)m * 8); if (fread(P, 24, m, f) != m) return 1; fclose(f); int R = c > 4 ? atoi(v[4]) : 128;
  #pragma omp parallel for schedule(dynamic, 512)
  for (unsigned i = 0; i < m; i++) { float *p = P + i * 6, *g = p + 3, a[3], b[3], s = 0, cv = 0; float w = fabsf(g[1]) < 0.9f; a[0] = w ? g[2] : 0; a[1] = w ? 0 : -g[2]; a[2] = w ? -g[0] : g[1]; float l = 1 / sqrtf(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + 1e-12f); for (int k = 0; k < 3; k++) a[k] *= l; b[0] = g[1] * a[2] - g[2] * a[1]; b[1] = g[2] * a[0] - g[0] * a[2]; b[2] = g[0] * a[1] - g[1] * a[0]; unsigned h = i * 2654435761u; float r0 = (h & 0xffff) / 65536.f, r1 = (h >> 16) / 65536.f;
    for (int q = 0; q < R; q++) { float u = fmodf((q + 0.5f) / R + r0 / R, 1), z = fmodf(q * 0.61803399f + r1, 1) * 6.2831853f, r = sqrtf(u), y = sqrtf(1 - u), d[3], o[3]; for (int k = 0; k < 3; k++) d[k] = a[k] * r * cosf(z) + b[k] * r * sinf(z) + g[k] * y + 1e-7f, o[k] = p[k] + g[k] * 0.0012f; float t = hit(o, d, FAR); s += t < FAR ? 0.6f * (t / FAR) : 1; cv += t < NEAR; } O[i * 2] = s / R; O[i * 2 + 1] = cv / R; }
  f = fopen(v[3], "wb"); fwrite(O, 8, m, f); fclose(f); printf("ao: %u triangles, %u points\n", n, m); return 0; }
