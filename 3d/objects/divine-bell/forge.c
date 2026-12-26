// 부호거리장을 격자 그물로 뽑고, 면을 줄이고, 가려짐을 재는 도구. forge.py가 cc로 묶어 ctypes로 부른다. 길이는 mm
#include <math.h>
#include <stdio.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define F float
static inline F mn(F a, F b) { return a < b ? a : b; }
static inline F mx(F a, F b) { return a > b ? a : b; }
static inline F cl(F v, F a, F b) { return v < a ? a : v > b ? b : v; }
static inline F smin(F a, F b, F k) { if (k <= 0) return mn(a, b); F h = mx(k - fabsf(a - b), 0) / k; return mn(a, b) - h * h * k * .25f; }

enum { CONE, ELLI, BOX, TUBE, STAMP, POLAR, REV, NOISE, PUSH, POP };                 // 도형
enum { UNI, SUB, CUT, SHELL };                                                        // 더하기, 파내기, 겹친 곳만
typedef struct { int type, op, off, n; F k, c[3], R; } Prim;
typedef struct { int w, h, ch, wrap; F x0, y0, s; const F *d; } Map;                  // 2차원 지도. s: 한 칸의 길이
typedef struct { int n; const Prim *p; const F *q; const Map *m; } Prog;

static void samp(const Map *m, F u, F v, F *o) {
  F x = (u - m->x0) / m->s, y = cl((v - m->y0) / m->s, 0, m->h - 1.001f); int i, j = (int)y, i1; F fx, fy = y - j;
  if (m->wrap) { x = x - floorf(x / m->w) * m->w; i = (int)x; if (i >= m->w) i = 0; fx = x - i; i1 = i + 1 == m->w ? 0 : i + 1; } else { x = cl(x, 0, m->w - 1.001f); i = (int)x; fx = x - i; i1 = i + 1; }
  const F *a = m->d + (size_t)(j * m->w + i) * m->ch, *b = m->d + (size_t)(j * m->w + i1) * m->ch; size_t r = (size_t)m->w * m->ch;
  for (int c = 0; c < m->ch; c++) o[c] = (a[c] * (1 - fx) + b[c] * fx) * (1 - fy) + (a[c + r] * (1 - fx) + b[c + r] * fx) * fy;
}
static inline F grad3(int x, int y, int z, F fx, F fy, F fz) { uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; F u = (h & 8 ? 1 : -1) * fx, v = (h & 16 ? 1 : -1) * fy, w = (h & 32 ? 1 : -1) * fz; int k = h % 3; return k == 0 ? u + v : k == 1 ? v + w : u + w; }
static F noise(F x, F y, F z) {
  int i = (int)floorf(x), j = (int)floorf(y), k = (int)floorf(z); F f = x - i, g = y - j, h = z - k, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), c = h * h * (3 - 2 * h), r = 0;
  for (int e = 0; e < 8; e++) { int X = e & 1, Y = e >> 1 & 1, Z = e >> 2; r += (X ? a : 1 - a) * (Y ? b : 1 - b) * (Z ? c : 1 - c) * grad3(i + X, j + Y, k + Z, f - X, g - Y, h - Z); } return r;
}
static inline F rounded(F a, F b, F r) { F x = a + r, y = b + r, X = mx(x, 0), Y = mx(y, 0); return mn(mx(x, y), 0) + sqrtf(X * X + Y * Y) - r; }
static inline F oval(F wd, F l2, F r, F as) { F o2 = mx(l2 - wd * wd, 0); if (as <= 1.001f) return sqrtf(l2) - r; F e = wd / as, a = sqrtf(e * e + o2), b = sqrtf(e * e / (as * as) + o2) + 1e-6f, l = r + a * (a - r) / b; if (l < r) l = mx(l, sqrtf(o2)); return l - r; }
// 점마다 [x y z 굵기, 넓은 쪽(3), 배율], 이어서 골 새김 4칸, 여덟 토막마다의 둘레 공 5칸. 가장 가까운 토막을 찾은 뒤 매끈한 곡선 위의 자리로 고쳐 잰다
static F tube(const Prim *p, const F *q0, F x, F y, F z) {
  F best = 1e9f, len = 0, bl = 0, bt = 0; int bi = 0, n = p->n; const F *e4 = q0 + n * 8, *cs = e4 + 4, *q = q0;
  for (int i = 0; i + 1 < n; i++, q += 8) { if ((i & 7) == 0) { F X = x - cs[0], Y = y - cs[1], Z = z - cs[2], b = mx(best, 0) + cs[3]; if (best < 1e8f && X * X + Y * Y + Z * Z > b * b) { len += cs[4]; cs += 5; i += 7; q += 56; continue; } cs += 5; }
    F bx = q[8] - q[0], by = q[9] - q[1], bz = q[10] - q[2], px = x - q[0], py = y - q[1], pz = z - q[2], L2 = bx * bx + by * by + bz * bz + 1e-9f, t = cl((px * bx + py * by + pz * bz) / L2, 0, 1), r = q[3] + (q[11] - q[3]) * t, as = q[7] + (q[15] - q[7]) * t; px -= bx * t; py -= by * t; pz -= bz * t; F l2 = px * px + py * py + pz * pz, sl = sqrtf(L2), m = r * as + mx(best, 0); if (best > 1e8f || l2 < m * m) { F wd = as > 1.001f ? px * (q[4] + (q[12] - q[4]) * t) + py * (q[5] + (q[13] - q[5]) * t) + pz * (q[6] + (q[14] - q[6]) * t) : 0, d = oval(wd, l2, r, as); if (d < best) { best = d; bi = i; bt = t; bl = len; } } len += sl; }
  if (fabsf(best) > 2.5f) return best;
  F t = bt; int i = bi; const F *a, *b; F T[2][3], C[3], w[3], r, as, l = 0;
  for (int k = 0; k < 2; k++) { a = q0 + i * 8; b = a + 8; const F *a0 = i ? a - 8 : a, *b1 = i + 2 < n ? b + 8 : b; F la = 0, lb = 0; l = 0; for (int d = 0; d < 3; d++) { T[0][d] = b[d] - a0[d]; T[1][d] = b1[d] - a[d]; la += T[0][d] * T[0][d]; lb += T[1][d] * T[1][d]; l += (b[d] - a[d]) * (b[d] - a[d]); } l = sqrtf(l); la = 1 / sqrtf(la + 1e-12f); lb = 1 / sqrtf(lb + 1e-12f); F u = 0, v = 0; const F P[3] = { x, y, z }; for (int d = 0; d < 3; d++) { T[0][d] *= la; T[1][d] *= lb; u += (P[d] - a[d]) * T[0][d]; v += (P[d] - b[d]) * T[1][d]; }
    if (u < 0 && i > 0 && !k && bt < .5f) { i--; continue; } if (v > 0 && i + 2 < n && !k && bt > .5f) { i++; continue; } t = u - v > 1e-6f ? cl(u / (u - v), 0, 1) : bt; break; }
  if (i != bi) bl += i < bi ? -l : sqrtf((b[0] - a[0]) * (b[0] - a[0])) * 0 + l; F t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 1 - h0, h3 = t3 - t2, l2 = 0, wd = 0; r = a[3] + (b[3] - a[3]) * t; as = a[7] + (b[7] - a[7]) * t; F o[3] = { x, y, z }; for (int d = 0; d < 3; d++) { C[d] = o[d] - (a[d] * h0 + T[0][d] * l * h1 + b[d] * h2 + T[1][d] * l * h3); w[d] = a[4 + d] + (b[4 + d] - a[4 + d]) * t; l2 += C[d] * C[d]; wd += C[d] * w[d]; }
  F d = oval(wd, l2, r, as); if (e4[0] > 0 && fabsf(d) < 1.5f) { F bw = wd / (r * as), g = (bl + l * t) * e4[1] + (e4[3] > 0 ? fabsf(bw) : bw) * e4[2], f = fabsf(g - floorf(g) - .5f) * 2; f = mx(0, 1 - f * f * 3.2f); d += e4[0] * f * f * cl((1.02f - fabsf(bw)) * 6, 0, 1); } return d;
}
static F prim(const Prog *g, const Prim *p, F x, F y, F z) {
  const F *q = g->q + p->off;
  switch (p->type) {
  case CONE: { F bx = q[3] - q[0], by = q[4] - q[1], bz = q[5] - q[2], l2 = bx * bx + by * by + bz * bz, r1 = q[6], r2 = q[7], rr = r1 - r2, a2 = l2 - rr * rr, il = 1 / l2, px = x - q[0], py = y - q[1], pz = z - q[2];
    if (a2 <= 0) { F ex = x - q[3], ey = y - q[4], ez = z - q[5]; return mn(sqrtf(px * px + py * py + pz * pz) - r1, sqrtf(ex * ex + ey * ey + ez * ez) - r2); }
    F Y = px * bx + py * by + pz * bz, Z = Y - l2, vx = px * l2 - bx * Y, vy = py * l2 - by * Y, vz = pz * l2 - bz * Y, x2 = vx * vx + vy * vy + vz * vz, y2 = Y * Y * l2, z2 = Z * Z * l2, k = (rr > 0 ? 1 : rr < 0 ? -1 : 0) * rr * rr * x2;
    if ((Z > 0 ? 1 : -1) * a2 * z2 > k) return sqrtf(x2 + z2) * il - r2; if ((Y > 0 ? 1 : -1) * a2 * y2 < k) return sqrtf(x2 + y2) * il - r1; return (sqrtf(x2 * a2 * il) + Y * rr) * il - r1; }
  case ELLI: { F d[3] = { x - q[0], y - q[1], z - q[2] }, a = 0, b = 0; for (int i = 0; i < 3; i++) { F t = d[0] * q[6 + i * 3] + d[1] * q[7 + i * 3] + d[2] * q[8 + i * 3], u = t / q[3 + i]; a += u * u; u /= q[3 + i]; b += u * u; } a = sqrtf(a); b = sqrtf(b); F m = -mn(q[3], mn(q[4], q[5])); return b < 1e-6f ? m : mx(m, a * (a - 1) / b); }
  case BOX: { F d[3] = { x - q[0], y - q[1], z - q[2] }, o = 0, i = -1e9f, r = q[15]; for (int k = 0; k < 3; k++) { F t = fabsf(d[0] * q[6 + k * 3] + d[1] * q[7 + k * 3] + d[2] * q[8 + k * 3]) - q[3 + k] + r; i = mx(i, t); t = mx(t, 0); o += t * t; } return mn(i, 0) + sqrtf(o) - r; }
  case TUBE: return tube(p, q, x, y, z);
  case STAMP: { F d[3] = { x - q[0], y - q[1], z - q[2] }, u = d[0] * q[3] + d[1] * q[4] + d[2] * q[5], v = d[0] * q[6] + d[1] * q[7] + d[2] * q[8], n = d[0] * q[9] + d[1] * q[10] + d[2] * q[11], o[4] = { 0, 0, 0, 1 }; const Map *m = g->m + (int)q[12];
    F ru = q[15] * u, rv = q[16] * v, sl = 1 / sqrtf(1 + mn(ru * ru + rv * rv, 4)); n = (n - .5f * (ru * u + rv * v) - q[17] * u * v) * sl; samp(m, u, v, o); F ex = mx(mx(m->x0 - u, u - m->x0 - (m->w - 1) * m->s), 0), ey = mx(mx(m->y0 - v, v - m->y0 - (m->h - 1) * m->s), 0); if (ex > 0 || ey > 0) o[0] += sqrtf(ex * ex + ey * ey);
    F a = n > 0 ? n - q[13] * o[3] - q[18] * o[1] : -n - q[13] * o[3] - q[19] * o[2]; return rounded(o[0], a, q[14]) * q[20]; }
  case POLAR: { F o[5], r = sqrtf(x * x + z * z); samp(g->m + (int)q[0], atan2f(x, z) * q[1], y, o); F n = (r - o[1]) * o[4], a = n > 0 ? n - o[2] - o[3] : -n - o[2]; return rounded(o[0] * mn(r / q[1], 1), a, q[2]); }
  case REV: { F o[1]; samp(g->m + (int)q[0], sqrtf(x * x + z * z), y, o); return o[0]; }
  } return 1e9f;
}
static F ev(const Prog *g, const int *L, int n, F x, F y, F z) {
  F st[8], d = 1e6f; int sp = 0;
  for (int i = 0; i < n; i++) { const Prim *p = g->p + L[i];
    if (p->type == PUSH) { st[sp++] = d; d = 1e6f; continue; } F e;
    if (p->type == POP) { e = d; d = st[--sp]; }
    else if (p->type == NOISE) { const F *q = g->q + p->off; if (fabsf(d) < 4) d += q[0] * noise(x * q[1] + q[2], y * q[1], z * q[1]); continue; }
    else { F X = x - p->c[0], Y = y - p->c[1], Z = z - p->c[2], b = mx(d, 0) + p->k + p->R; if (p->op == UNI && d < 1e5f && X * X + Y * Y + Z * Z > b * b) continue; e = prim(g, p, x, y, z); }
    d = p->op == UNI ? smin(d, e, p->k) : p->op == SUB ? -smin(-d, e, p->k) : -smin(-d, -e, p->k); }
  return d;
}
static int cull(const Prog *g, const int *L, int n, const F *c, F r, F D, int *out) {   // 이 칸에 영향을 줄 수 있는 도형만
  int m = 0; for (int i = 0; i < n; i++) { const Prim *p = g->p + L[i]; if (p->type < NOISE && p->op != CUT) { F X = c[0] - p->c[0], Y = c[1] - p->c[1], Z = c[2] - p->c[2]; if (sqrtf(X * X + Y * Y + Z * Z) - p->R - r > fabsf(D) + r + p->k) continue; } out[m++] = L[i]; } return m;
}

// ── 여러 갈래로 나누어 일하기
typedef struct { void (*f)(void *, int); void *a; int n; atomic_int i; } Job; static int NT = 5;
static void *work(void *v) { Job *j = v; for (;;) { int i = atomic_fetch_add(&j->i, 1); if (i >= j->n) return 0; j->f(j->a, i); } }
static void par(void (*f)(void *, int), void *a, int n) { Job j = { f, a, n }; atomic_init(&j.i, 0); pthread_t t[16]; for (int i = 0; i < NT; i++) pthread_create(t + i, 0, work, &j); for (int i = 0; i < NT; i++) pthread_join(t[i], 0); }
void threads(int n) { NT = n; }

// ── 표면 그물. 8칸짜리 덩이 가운데 표면이 지나는 것만 셈한다
#define B 8
#define N1 (B + 1)
typedef struct { int b[3]; int nv; int id[B * B * B]; uint8_t s[N1 * N1 * N1]; F (*v)[6]; } Blk;
typedef struct { const Prog *g; F o[3], h; int n[3], N[3]; int *map; Blk **bl; atomic_int nb; int cap; pthread_mutex_t mu; } Net;
static void grad(const Prog *g, const int *L, int n, const F *p, F e, F *o) { o[0] = ev(g, L, n, p[0] + e, p[1], p[2]) - ev(g, L, n, p[0] - e, p[1], p[2]); o[1] = ev(g, L, n, p[0], p[1] + e, p[2]) - ev(g, L, n, p[0], p[1] - e, p[2]); o[2] = ev(g, L, n, p[0], p[1], p[2] + e) - ev(g, L, n, p[0], p[1], p[2] - e); F i = .5f / e; o[0] *= i; o[1] *= i; o[2] *= i; }
static void block(Net *t, const int *L, int n, const int *b, int *L2) {
  F h = t->h, c[3], r = h * B * .8661f; for (int a = 0; a < 3; a++) c[a] = t->o[a] + (b[a] * B + B * .5f) * h; F D = ev(t->g, L, n, c[0], c[1], c[2]); if (fabsf(D) > r * 2.2f + h) return; int m = cull(t->g, L, n, c, r, D, L2);
  F v[N1 * N1 * N1]; int in = 0; Blk *k = 0;
  for (int z = 0, i = 0; z < N1; z++) for (int y = 0; y < N1; y++) for (int x = 0; x < N1; x++, i++) { v[i] = ev(t->g, L2, m, t->o[0] + (b[0] * B + x) * h, t->o[1] + (b[1] * B + y) * h, t->o[2] + (b[2] * B + z) * h); in += v[i] < 0; } if (in == 0 || in == N1 * N1 * N1) return;
  k = malloc(sizeof(Blk)); memcpy(k->b, b, 12); k->nv = 0; k->v = malloc(sizeof(F[6]) * B * B * B); for (int i = 0; i < N1 * N1 * N1; i++) k->s[i] = v[i] < 0;
  for (int z = 0; z < B; z++) for (int y = 0; y < B; y++) for (int x = 0; x < B; x++) { int id = (z * B + y) * B + x, q[8], s = 0; for (int e = 0; e < 8; e++) { q[e] = ((z + (e >> 2)) * N1 + y + (e >> 1 & 1)) * N1 + x + (e & 1); s += k->s[q[e]]; } k->id[id] = -1; if (!s || s == 8) continue;
    F S[3] = { 0 }, w = 0; for (int e = 0; e < 8; e++) for (int a = 0; a < 3; a++) if (!(e >> a & 1)) { int f = e | 1 << a; if (k->s[q[e]] == k->s[q[f]]) continue; F u = v[q[e]] / (v[q[e]] - v[q[f]]); for (int d = 0; d < 3; d++) S[d] += (e >> d & 1) + (d == a ? u : 0); w++; }
    int B0[3] = { b[0] * B + x, b[1] * B + y, b[2] * B + z }; F p[3], p0[3], G[3] = { 0, 1, 0 }; for (int d = 0; d < 3; d++) p0[d] = p[d] = t->o[d] + (B0[d] + S[d] / w) * h;
    for (int it = 0; it < 3; it++) { F dv = ev(t->g, L2, m, p[0], p[1], p[2]); grad(t->g, L2, m, p, h * .35f, G); F l = G[0] * G[0] + G[1] * G[1] + G[2] * G[2]; if (l < .04f) break; dv = cl(dv / l, -.6f * h, .6f * h); for (int d = 0; d < 3; d++) p[d] = cl(p[d] - dv * G[d], p0[d] - .7f * h, p0[d] + .7f * h); }
    F l = sqrtf(G[0] * G[0] + G[1] * G[1] + G[2] * G[2]) + 1e-9f, *V = k->v[k->nv]; for (int d = 0; d < 3; d++) { V[d] = p[d]; V[3 + d] = G[d] / l; } k->id[id] = k->nv++; }
  pthread_mutex_lock(&t->mu); int i = t->nb++; if (i >= t->cap) t->bl = realloc(t->bl, sizeof(Blk *) * (t->cap *= 2)); t->bl[i] = k; t->map[(b[2] * t->n[1] + b[1]) * t->n[0] + b[0]] = i; pthread_mutex_unlock(&t->mu);
}
static void coarse(void *a, int i) { Net *t = a; const Prog *g = t->g; int *L = malloc(sizeof(int) * (g->n * 3 + 3)), *L1 = L + g->n, *L2 = L1 + g->n, q[3] = { i % t->N[0], i / t->N[0] % t->N[1], i / t->N[0] / t->N[1] }; for (int k = 0; k < g->n; k++) L[k] = k; F H = t->h * B * 4, c[3], r = H * .8661f; for (int k = 0; k < 3; k++) c[k] = t->o[k] + (q[k] + .5f) * H;
  F D = ev(g, L, g->n, c[0], c[1], c[2]); if (fabsf(D) < r * 1.6f + t->h * 2) { int m = cull(g, L, g->n, c, r, D, L1); for (int z = 0; z < 4; z++) for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { int b[3] = { q[0] * 4 + x, q[1] * 4 + y, q[2] * 4 + z }; if (b[0] < t->n[0] && b[1] < t->n[1] && b[2] < t->n[2]) block(t, L1, m, b, L2); } } free(L); }
// 만든 그물의 점(위치와 방향 6칸)과 삼각형을 돌려준다. 돌려받은 자리는 give()로 치운다
static int MISS; int missed(void) { return MISS; }
int mesh(const Prog *g, const F *lo, const F *hi, F h, F **Vo, int **To, int *nt) {
  Net t = { g }; t.h = h; for (int a = 0; a < 3; a++) { t.o[a] = lo[a] - h * 1.5f; t.n[a] = (int)ceilf((hi[a] - lo[a] + 3 * h) / (h * B)); t.N[a] = (t.n[a] + 3) / 4; } size_t nn = (size_t)t.n[0] * t.n[1] * t.n[2]; t.map = malloc(nn * 4); memset(t.map, 255, nn * 4); t.cap = 1024; t.bl = malloc(sizeof(Blk *) * t.cap); atomic_init(&t.nb, 0); pthread_mutex_init(&t.mu, 0);
  par(coarse, &t, t.N[0] * t.N[1] * t.N[2]); int nb = t.nb, nv = 0, *base = malloc(sizeof(int) * (nb + 1)), miss = 0; for (int i = 0; i < nb; i++) { base[i] = nv; nv += t.bl[i]->nv; } F *V = malloc(sizeof(F) * 6 * (nv + 1)); int cap = nv * 6 + 64, m = 0, *T = malloc(sizeof(int) * cap); for (int i = 0; i < nb; i++) memcpy(V + base[i] * 6, t.bl[i]->v, sizeof(F) * 6 * t.bl[i]->nv);
  for (int i = 0; i < nb; i++) { Blk *k = t.bl[i]; for (int z = 0; z < B; z++) for (int y = 0; y < B; y++) for (int x = 0; x < B; x++) { int p[3] = { x, y, z }, s = k->s[(z * N1 + y) * N1 + x]; for (int a = 0; a < 3; a++) { int e[3] = { x, y, z }; e[a]++; if (k->s[(e[2] * N1 + e[1]) * N1 + e[0]] == s) continue; int u = (a + 1) % 3, v = (a + 2) % 3, q[4], ok = 1;
      for (int j = 0; j < 4; j++) { int c[3] = { p[0], p[1], p[2] }, b[3] = { k->b[0], k->b[1], k->b[2] }; if (j == 1 || j == 2) c[u]--; if (j >= 2) c[v]--; for (int d = 0; d < 3; d++) if (c[d] < 0) { c[d] += B; b[d]--; } if (b[0] < 0 || b[1] < 0 || b[2] < 0) { ok = 0; break; } int w = t.map[(b[2] * t.n[1] + b[1]) * t.n[0] + b[0]]; if (w < 0) { ok = 0; break; } int id = t.bl[w]->id[(c[2] * B + c[1]) * B + c[0]]; if (id < 0) { ok = 0; break; } q[j] = base[w] + id; }
      if (!ok) { if (miss++ < 6 && getenv("DBG")) fprintf(stderr, "%.2f %.2f %.2f\n", t.o[0] + (k->b[0] * B + x) * h, t.o[1] + (k->b[1] * B + y) * h, t.o[2] + (k->b[2] * B + z) * h); continue; } if (m + 6 > cap) T = realloc(T, sizeof(int) * (cap *= 2)); if (!s) { int w = q[1]; q[1] = q[3]; q[3] = w; } F *A = V + q[0] * 6, *C = V + q[2] * 6, *Bb = V + q[1] * 6, *Dd = V + q[3] * 6, d1 = 0, d2 = 0; for (int d = 0; d < 3; d++) { d1 += (A[d] - C[d]) * (A[d] - C[d]); d2 += (Bb[d] - Dd[d]) * (Bb[d] - Dd[d]); }
      int o[6] = { q[0], q[1], q[2], q[0], q[2], q[3] }, o2[6] = { q[0], q[1], q[3], q[1], q[2], q[3] }; memcpy(T + m, d1 <= d2 ? o : o2, 24); m += 6; } } }
  for (int i = 0; i < nb; i++) { free(t.bl[i]->v); free(t.bl[i]); } free(t.bl); free(t.map); free(base); MISS = miss; *Vo = V; *To = T; *nt = m / 3; return miss ? -nv : nv;
}
void give(void *p) { free(p); }

// ── 한 점씩 재기. o: 값, 방향(3), 볼록함 둘(가까운 둘레 e1, 넓은 둘레 e2)
typedef struct { const Prog *g; const F *P; F *o; int n, k; F e1, e2, h; const F *M; F s; int d[3]; const F *lo; } Pt;
static void probeW(void *a, int c) { Pt *t = a; const Prog *g = t->g; int n = g->n, *L = malloc(sizeof(int) * n * 2), *L1 = L + n; for (int i = 0; i < n; i++) L[i] = i; for (int i = c * 512; i < mn(t->n, (c + 1) * 512); i++) { const F *p = t->P + i * 3; F *o = t->o + i * 6; int m = cull(g, L, n, p, t->e2 * 2, 0, L1); o[0] = ev(g, L1, m, p[0], p[1], p[2]); grad(g, L1, m, p, t->h, o + 1); F l = sqrtf(o[1] * o[1] + o[2] * o[2] + o[3] * o[3]) + 1e-9f; o[1] /= l; o[2] /= l; o[3] /= l;
    for (int j = 0; j < 2; j++) { F e = j ? t->e2 : t->e1, s = 0; for (int d = 0; d < 6; d++) { F q[3] = { p[0], p[1], p[2] }; q[d >> 1] += d & 1 ? e : -e; s += ev(g, L1, m, q[0], q[1], q[2]); } o[4 + j] = (s / 6 - o[0]) / e; } } free(L); }
void probe(const Prog *g, const F *P, int n, F h, F e1, F e2, F *o) { Pt t = { g, P, o, n, 0, e1, e2, h }; par(probeW, &t, (n + 511) / 512); }
// 성긴 격자(d칸, 간격 h, 시작 lo)에 거리의 최솟값을 겹쳐 적는다. M: 격자 자리를 도형의 자리로 옮기는 3x4, s: 거리의 배율
static void gridW(void *a, int zb) { Pt *t = a; const Prog *g = t->g; int n = g->n, *L = malloc(sizeof(int) * n * 2), *L1 = L + n; for (int i = 0; i < n; i++) L[i] = i; const F *M = t->M; F h = t->h;
  for (int yb = 0; yb < t->d[1]; yb += 4) for (int xb = 0; xb < t->d[0]; xb += 4) { F c[3], w[3] = { t->lo[0] + (xb + 1.5f) * h, t->lo[1] + (yb + 1.5f) * h, t->lo[2] + (zb * 4 + 1.5f) * h }; for (int i = 0; i < 3; i++) c[i] = M[i * 4] * w[0] + M[i * 4 + 1] * w[1] + M[i * 4 + 2] * w[2] + M[i * 4 + 3]; F D = ev(g, L, n, c[0], c[1], c[2]), r = 2.7f * h / t->s; int far = D > r + 6 * h / t->s, m = far ? 0 : cull(g, L, n, c, r, D, L1);
    for (int z = zb * 4; z < mn(zb * 4 + 4, t->d[2]); z++) for (int y = yb; y < mn(yb + 4, t->d[1]); y++) for (int x = xb; x < mn(xb + 4, t->d[0]); x++) { F *o = t->o + ((size_t)z * t->d[1] + y) * t->d[0] + x, v = D; if (!far) { F u[3] = { t->lo[0] + x * h, t->lo[1] + y * h, t->lo[2] + z * h }, q[3]; for (int i = 0; i < 3; i++) q[i] = M[i * 4] * u[0] + M[i * 4 + 1] * u[1] + M[i * 4 + 2] * u[2] + M[i * 4 + 3]; v = ev(g, L1, m, q[0], q[1], q[2]); } else v = D - r; v *= t->s; if (v < *o) *o = v; } } free(L); }
void grid(const Prog *g, const F *M, F s, const F *lo, const int *d, F h, F *o) { Pt t = { g, 0, o, 0, 0, 0, 0, h, M, s, { d[0], d[1], d[2] }, lo }; par(gridW, &t, (d[2] + 3) / 4); }
typedef struct { const F *G, *lo, *V, *D; const int *d; F h, far; int n, nr; F *o; } Ao;
static F look(const Ao *a, const F *p) { F x = (p[0] - a->lo[0]) / a->h, y = (p[1] - a->lo[1]) / a->h, z = (p[2] - a->lo[2]) / a->h; if (x < 0 || y < 0 || z < 0 || x >= a->d[0] - 1 || y >= a->d[1] - 1 || z >= a->d[2] - 1) return 9; int i = x, j = y, k = z; F f = x - i, g = y - j, h = z - k; const F *q = a->G + ((size_t)k * a->d[1] + j) * a->d[0] + i; size_t Y = a->d[0], Z = Y * a->d[1];
  F A = (q[0] * (1 - f) + q[1] * f) * (1 - g) + (q[Y] * (1 - f) + q[Y + 1] * f) * g, C = (q[Z] * (1 - f) + q[Z + 1] * f) * (1 - g) + (q[Z + Y] * (1 - f) + q[Z + Y + 1] * f) * g; return A * (1 - h) + C * h; }
static void aoW(void *v, int c) { Ao *a = v; for (int i = c * 256; i < mn(a->n, (c + 1) * 256); i++) { const F *p = a->V + i * 6, *n = p + 3; F s = 0, w = 0; for (int r = 0; r < a->nr; r++) { const F *d = a->D + r * 3; F k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (k < .08f) continue; w += k; F t = a->h * 1.1f, vis = 1; for (int it = 0; it < 24 && t < a->far; it++) { F q[3] = { p[0] + n[0] * a->h * .7f + d[0] * t, p[1] + n[1] * a->h * .7f + d[1] * t, p[2] + n[2] * a->h * .7f + d[2] * t }, e = look(a, q); if (e < a->h * .12f) { vis = t / a->far; vis = vis * vis * .8f; break; } t += mx(e, a->h * .5f); } s += k * vis; } a->o[i] = w > 0 ? s / w : 1; } }
void occlude(const F *G, const F *lo, const int *d, F h, const F *V, int n, const F *D, int nr, F far, F *o) { Ao a = { G, lo, V, D, d, h, far, n, nr, o }; par(aoW, &a, (n + 255) / 256); }

// ── 꺾은선까지의 거리(2차원). o: 부호 있는 거리(속이 음수), 선을 따라간 길이. 여러 닫힌 선은 -1 번호로 끊는다
typedef struct { const F *P, *A; int n, w, h, wrap, open, nb, *st, *it; F x0, y0, s, per, bw; F *o; } Pl;      // 선 토막을 가로로 나눈 칸(너비 bw)에 담아 가까운 칸부터 찾는다
static void plW(void *v, int j) { Pl *t = v; F y = t->y0 + j * t->s; for (int i = 0; i < t->w; i++) { F x = t->x0 + i * t->s, b = 1e18f, arc = 0; int in = 0, c0 = (int)cl((x - t->x0) / t->bw, 0, t->nb - 1);
    for (int r = 0; r <= t->nb; r++) { if (r > 1) { F g = (r - 1) * t->bw; if (g * g > b) break; } for (int sg = -1; sg <= (r ? 1 : -1); sg += 2) { int c = c0 + sg * r; F e = 0; if (t->wrap) { if (c < 0) { c += t->nb; e = t->per; } else if (c >= t->nb) { c -= t->nb; e = -t->per; } } if (c < 0 || c >= t->nb) continue;
        for (int q = t->st[c]; q < t->st[c + 1]; q++) { int k = t->it[q]; const F *p = t->P + k * 2; for (int o = t->wrap ? -1 : 0; o <= (t->wrap ? 1 : 0); o++) { F X = x + e + o * t->per - p[0], Y = y - p[1], u = p[2] - p[0], w = p[3] - p[1], L = u * u + w * w + 1e-12f, z = cl((X * u + Y * w) / L, 0, 1), a = X - u * z, d = Y - w * z, D = a * a + d * d; if (D < b) { b = D; arc = t->A[k] + sqrtf(L) * z; } if (!r && !t->open && (0 > X) != (u > X) && Y < w * X / u) in ^= 1; if (fabsf(X) < t->per * .4f) break; } } } }
    F *o = t->o + (size_t)(j * t->w + i) * 2; o[0] = sqrtf(b) * (in ? -1 : 1); o[1] = arc; } }
void lines(const F *P, const F *A, int n, F x0, F y0, F s, int w, int h, int wrap, int open, F *o) {
  Pl t = { P, A, n, w, h, wrap, open }; t.x0 = x0; t.y0 = y0; t.s = s; t.per = w * s; t.bw = mx(t.per / 400, s * 6); t.nb = mx(1, floorf(t.per / t.bw)); t.bw = t.per / t.nb; t.o = o; t.st = calloc(t.nb + 2, 4); t.it = 0;
  for (int pass = 0; pass < 2; pass++) { for (int k = 0; k + 1 < n; k++) { const F *p = P + k * 2; if (p[0] > 9e8f || p[2] > 9e8f) continue; int a = floorf((mn(p[0], p[2]) - x0) / t.bw), b = floorf((mx(p[0], p[2]) - x0) / t.bw); for (int c = a; c <= b; c++) { int q = wrap ? (c % t.nb + t.nb) % t.nb : (int)cl(c, 0, t.nb - 1); if (!pass) t.st[q + 1]++; else t.it[t.st[q]++] = k; } }
    if (!pass) { for (int i = 0; i < t.nb; i++) t.st[i + 1] += t.st[i]; t.it = malloc(sizeof(int) * (t.st[t.nb] + 1)); } else { for (int i = t.nb; i > 0; i--) t.st[i] = t.st[i - 1]; t.st[0] = 0; } }
  par(plW, &t, h); free(t.st); free(t.it); }

// ── 면 줄이기(이차 오차). 오차가 작은 모서리부터 여러 번 훑으며 합친다
typedef struct { int v[3]; double e[4]; F n[3]; uint8_t del, dirty; } Tr; typedef struct { double p[3], q[10]; int s, c; F w; } Vx; typedef struct { int t, v; } Rf;
static double det(const double *m, int a, int b, int c, int d, int e, int f, int g, int h, int i) { return m[a] * m[e] * m[i] + m[c] * m[d] * m[h] + m[b] * m[f] * m[g] - m[c] * m[e] * m[g] - m[a] * m[f] * m[h] - m[b] * m[d] * m[i]; }
static double verr(const double *q, double x, double y, double z) { return q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]; }
static double eerr(const Vx *a, const Vx *b, double *r) { double q[10]; for (int i = 0; i < 10; i++) q[i] = a->q[i] + b->q[i]; double d = det(q, 0, 1, 2, 1, 4, 5, 2, 5, 7), L = 0; for (int i = 0; i < 3; i++) L += (a->p[i] - b->p[i]) * (a->p[i] - b->p[i]);
  if (fabs(d) > 1e-9 * (1 + fabs(q[0] * q[4] * q[7]))) { r[0] = -det(q, 1, 2, 3, 4, 5, 6, 5, 7, 8) / d; r[1] = det(q, 0, 2, 3, 1, 5, 6, 2, 7, 8) / d; r[2] = -det(q, 0, 1, 3, 1, 4, 6, 2, 5, 8) / d; double D = 0; for (int i = 0; i < 3; i++) { double m = (a->p[i] + b->p[i]) * .5; D += (r[i] - m) * (r[i] - m); } if (D < L * 4) return fabs(verr(q, r[0], r[1], r[2])) + L * 1e-6; }
  double best = 1e30; for (int k = 0; k < 3; k++) { double p[3]; for (int i = 0; i < 3; i++) p[i] = k == 0 ? a->p[i] : k == 1 ? b->p[i] : (a->p[i] + b->p[i]) * .5; double e = fabs(verr(q, p[0], p[1], p[2])); if (e < best) { best = e; memcpy(r, p, 24); } } return best + L * 1e-6; }
static int flip(const Tr *T, const Vx *V, const Rf *R, const double *p, int i1, const Vx *v0, uint8_t *del) { for (int k = 0; k < v0->c; k++) { const Tr *t = T + R[v0->s + k].t; if (t->del) continue; int s = R[v0->s + k].v, a = t->v[(s + 1) % 3], b = t->v[(s + 2) % 3]; if (a == i1 || b == i1) { del[k] = 1; continue; } double x[3], y[3], l1 = 0, l2 = 0, d = 0; for (int i = 0; i < 3; i++) { x[i] = V[a].p[i] - p[i]; y[i] = V[b].p[i] - p[i]; l1 += x[i] * x[i]; l2 += y[i] * y[i]; } l1 = 1 / sqrt(l1 + 1e-30); l2 = 1 / sqrt(l2 + 1e-30); for (int i = 0; i < 3; i++) { x[i] *= l1; y[i] *= l2; d += x[i] * y[i]; } if (fabs(d) > .996) return 1; double n[3] = { x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0] }, l = sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) + 1e-30; del[k] = 0; if ((n[0] * t->n[0] + n[1] * t->n[1] + n[2] * t->n[2]) / l < .3) return 1; } return 0; }
// V: 점(x y z 무게) n개, T: 삼각형 m개. 목표 수나 오차(mm의 제곱)에 이르면 멈춘다. 제자리에 적고 새 수를 nt에
int slim(F *Vi, int n, int *Ti, int m, int goal, double maxe, int *nt) {
  Tr *T = malloc(sizeof(Tr) * m); Vx *V = calloc(n, sizeof(Vx)); Rf *R = malloc(sizeof(Rf) * m * 3 * 2 + 64); int live = m, rc = 0; uint8_t d0[4096], d1[4096];
  for (int i = 0; i < n; i++) { for (int k = 0; k < 3; k++) V[i].p[k] = Vi[i * 4 + k]; V[i].w = Vi[i * 4 + 3]; }
  for (int i = 0; i < m; i++) { Tr *t = T + i; memcpy(t->v, Ti + i * 3, 12); t->del = t->dirty = 0; double *a = V[t->v[0]].p, *b = V[t->v[1]].p, *c = V[t->v[2]].p, x[3], y[3]; for (int k = 0; k < 3; k++) { x[k] = b[k] - a[k]; y[k] = c[k] - a[k]; } double N[4] = { x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0] }, l = sqrt(N[0] * N[0] + N[1] * N[1] + N[2] * N[2]) + 1e-30; for (int k = 0; k < 3; k++) t->n[k] = N[k] /= l; N[3] = -(N[0] * a[0] + N[1] * a[1] + N[2] * a[2]); double q[10] = { N[0] * N[0], N[0] * N[1], N[0] * N[2], N[0] * N[3], N[1] * N[1], N[1] * N[2], N[1] * N[3], N[2] * N[2], N[2] * N[3], N[3] * N[3] }; for (int j = 0; j < 3; j++) for (int k = 0; k < 10; k++) V[t->v[j]].q[k] += q[k] * V[t->v[j]].w; }
  for (int i = 0; i < m; i++) { double p[3]; Tr *t = T + i; for (int j = 0; j < 3; j++) t->e[j] = eerr(V + t->v[j], V + t->v[(j + 1) % 3], p); t->e[3] = fmin(t->e[0], fmin(t->e[1], t->e[2])); }
  for (int it = 0; it < 120 && live > goal; it++) {
    if (it % 5 == 0) { int k = 0; for (int i = 0; i < m; i++) if (!T[i].del) T[k++] = T[i]; m = k; for (int i = 0; i < n; i++) V[i].c = 0; for (int i = 0; i < m; i++) for (int j = 0; j < 3; j++) V[T[i].v[j]].c++; int s = 0; for (int i = 0; i < n; i++) { V[i].s = s; s += V[i].c; V[i].c = 0; } for (int i = 0; i < m; i++) for (int j = 0; j < 3; j++) { Vx *v = V + T[i].v[j]; R[v->s + v->c++] = (Rf){ i, j }; } rc = s; }
    for (int i = 0; i < m; i++) T[i].dirty = 0; double th = 1e-9 * pow(it + 3, 7) * .02; int last = 0; if (th > maxe) { th = maxe; last = 1; } int was = live, room = m * 6;
    for (int i = 0; i < m && live > goal; i++) { Tr *t = T + i; if (t->del || t->dirty || t->e[3] > th) continue; for (int j = 0; j < 3; j++) if (t->e[j] < th) { int a = t->v[j], b = t->v[(j + 1) % 3]; Vx *v0 = V + a, *v1 = V + b; double p[3]; if (v0->c + v1->c > 60 || rc + v0->c + v1->c + 8 > room) continue; eerr(v0, v1, p); if (flip(T, V, R, p, b, v0, d0) || flip(T, V, R, p, a, v1, d1)) continue; memcpy(v0->p, p, 24); for (int k = 0; k < 10; k++) v0->q[k] += v1->q[k]; v0->w = mx(v0->w, v1->w); int s0 = rc;
        for (int z = 0; z < 2; z++) { Vx *v = z ? v1 : v0; uint8_t *dl = z ? d1 : d0; int s = v->s, c = v->c; for (int k = 0; k < c; k++) { Rf r = R[s + k]; Tr *u = T + r.t; if (u->del) continue; if (dl[k]) { u->del = 1; live--; continue; } u->v[r.v] = a; u->dirty = 1; double g[3]; for (int e = 0; e < 3; e++) u->e[e] = eerr(V + u->v[e], V + u->v[(e + 1) % 3], g); u->e[3] = fmin(u->e[0], fmin(u->e[1], u->e[2])); R[rc++] = r; } } v0->s = s0; v0->c = rc - s0; break; } }
    if (last && was == live) break; }
  int *id = malloc(sizeof(int) * n), k = 0, c = 0; memset(id, 255, sizeof(int) * n); for (int i = 0; i < m; i++) if (!T[i].del) { for (int j = 0; j < 3; j++) { int v = T[i].v[j]; if (id[v] < 0) id[v] = c++; Ti[k * 3 + j] = id[v]; } k++; } F *o = malloc(sizeof(F) * 4 * c + 4); for (int i = 0; i < n; i++) if (id[i] >= 0) { for (int j = 0; j < 3; j++) o[id[i] * 4 + j] = V[i].p[j]; o[id[i] * 4 + 3] = V[i].w; } memcpy(Vi, o, sizeof(F) * 4 * c); free(o); free(id); free(T); free(V); free(R); *nt = k; return c;
}

// ── 삼각형을 칠한다(그림 굽기와 미리보기). 칸마다 삼각형 번호, 무게중심 좌표 둘, 깊이(클수록 앞)
void raster(const F *P, const int *T, int m, int w, int h, int *id, F *bc, F *zb) {
  for (int i = 0; i < m; i++) { const F *a = P + T[i * 3] * 3, *b = P + T[i * 3 + 1] * 3, *c = P + T[i * 3 + 2] * 3; F ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (fabsf(ar) < 1e-12f) continue; int x0 = mx(0, floorf(mn(a[0], mn(b[0], c[0])))), x1 = mn(w - 1, ceilf(mx(a[0], mx(b[0], c[0])))), y0 = mx(0, floorf(mn(a[1], mn(b[1], c[1])))), y1 = mn(h - 1, ceilf(mx(a[1], mx(b[1], c[1]))));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { F X = x + .5f, Y = y + .5f, u = ((c[1] - a[1]) * (X - a[0]) - (c[0] - a[0]) * (Y - a[1])) / ar, v = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / ar; if (u < -1e-4f || v < -1e-4f || u + v > 1.0001f) continue; F z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v; size_t k = (size_t)y * w + x; if (z > zb[k]) { zb[k] = z; id[k] = i; bc[k * 2] = u; bc[k * 2 + 1] = v; } } }
}

// ── 차례 고르기: 이웃한 삼각형이 이어지게 늘어놓아 그리기와 압축에 유리하게 한다(부채꼴로 돌며 나아간다). T를 제자리에서 바꾸고, 점의 새 번호를 id에 적는다
void order(int *T, int m, int n, int *id) {
  int *st = calloc(n + 2, 4), *ad = malloc(sizeof(int) * m * 3), *live, *cache = calloc(n, 4), *o = malloc(sizeof(int) * m * 3), k = 0, *dead = malloc(sizeof(int) * (m * 3 + 1)), nd = 0, time = 33, cur = 0; uint8_t *done = calloc(m, 1);
  for (int i = 0; i < m * 3; i++) st[T[i] + 1]++; for (int i = 0; i < n; i++) st[i + 1] += st[i]; int *w = malloc(sizeof(int) * (n + 1)); memcpy(w, st, sizeof(int) * (n + 1)); for (int i = 0; i < m * 3; i++) ad[w[T[i]]++] = i / 3; live = malloc(sizeof(int) * n); for (int i = 0; i < n; i++) live[i] = st[i + 1] - st[i];
  int f = 0; while (f >= 0) { int b = k; for (int q = st[f]; q < st[f + 1]; q++) { int t = ad[q]; if (done[t]) continue; done[t] = 1; for (int j = 0; j < 3; j++) { int v = T[t * 3 + j]; o[k++] = v; dead[nd++] = v; live[v]--; if (time - cache[v] > 32) cache[v] = time++; } }
    int best = -1, bp = -1; for (int q = b; q < k; q++) { int v = o[q]; if (live[v] <= 0) continue; int p = time - cache[v] + 2 * live[v] <= 32 ? time - cache[v] : 0; if (p > bp) { bp = p; best = v; } } if (best < 0) { while (nd > 0) { int v = dead[--nd]; if (live[v] > 0) { best = v; break; } } while (best < 0 && cur < n) { if (live[cur] > 0) best = cur; cur++; } } f = best; }
  memset(id, 255, sizeof(int) * n); int c = 0; for (int i = 0; i < k; i++) { if (id[o[i]] < 0) id[o[i]] = c++; T[i] = id[o[i]]; } free(st); free(ad); free(live); free(cache); free(o); free(dead); free(done); free(w);
}
