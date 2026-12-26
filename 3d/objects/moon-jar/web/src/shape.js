// 달항아리의 모양. 웹페이지와 moon-jar.py가 함께 쓴다. 안에서는 cm로 셈하고 내보낼 때 m로 바꾼다
//   a: 항아리를 도는 각. 0이 +x(앞에서 보아 오른쪽), 90도가 +z(앞)   h: 바닥에서 잰 높이
// 높이 43.8, 몸지름 44는 국가유산포털의 값이다. 앞에서 본 좌우 윤곽(B, C)은 국가유산포털의 정면 사진에서 비율을 재어 몸지름에 맞춘 값이다
// 앞뒤(DD, E3, DENT)와 벽의 두께, 이음매의 크기는 알려진 값이 없어 추정했다
export const SIZE = { h: 43.8, body: 44, mouth: 21.2, foot: 16.5 }, TAU = Math.PI * 2;
const KN = [2.6, 5, 8, 12, 17, 22, 27, 32, 37, 42.3], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bell = (x, w) => Math.exp(-(x / w) * (x / w));
// 매듭을 지나는 매끈한 곡선(자연 3차 스플라인). 굽은 정도가 이어져 유약에 비친 빛이 꺾이지 않는다
function spline(K, Y) {
  const n = K.length, H = K.slice(1).map((v, i) => v - K[i]), c = Array(n).fill(0), d = Array(n).fill(0), S = Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) { const m = 2 * (H[i - 1] + H[i]) - H[i - 1] * c[i - 1]; c[i] = H[i] / m; d[i] = (6 * ((Y[i + 1] - Y[i]) / H[i] - (Y[i] - Y[i - 1]) / H[i - 1]) - H[i - 1] * d[i - 1]) / m; } for (let i = n - 2; i > 0; i--) S[i] = d[i] - c[i] * S[i + 1];
  return x => { x = clamp(x, K[0], K[n - 1]); let i = 0; while (i < n - 2 && x > K[i + 1]) i++; const t = H[i], a = (K[i + 1] - x) / t, b = 1 - a; return a * Y[i] + b * Y[i + 1] + ((a * a * a - a) * S[i] + (b * b * b - b) * S[i + 1]) * t * t / 6; };
}
export const B = spline(KN, [8.83, 11.89, 14.98, 18.13, 20.70, 21.82, 21.61, 19.54, 16.25, 10.30]);           // 좌우의 평균 반지름
const C = spline(KN, [-.10, -.50, -.65, -.28, .03, .23, -.13, .26, .55, .42]);                                  // 오른쪽이 왼쪽보다 나온 정도의 반. 위 사발은 오른쪽, 아래 사발은 왼쪽으로 어긋났다
const DD = spline(KN, [.05, .28, .42, .30, .06, -.10, .06, -.24, -.38, -.30]), E3 = spline(KN, [-.10, -.32, -.50, -.58, -.48, -.36, -.50, -.46, -.30, -.15]);
const DENT = [[2.1, 28, 6.5, -.20], [4.5, 14.5, 7.5, -.26], [5.35, 31, 5.5, .15], [1.05, 11.5, 6.5, .16], [3.95, 25, 6, .14]];
export const seamH = a => 19.9 + .8 * Math.cos(a) + .5 * Math.sin(2 * a + 1) + .11 * Math.sin(5 * a + 1.3) + .07 * Math.sin(9 * a + 4) + .035 * Math.sin(17 * a + 2);                   // 두 사발이 만난 자리의 높이
// 이음매가 드러난 정도(0이면 잘 다듬어 사라진 자리)와 골의 넓이. porcelain.js와 moon-jar.py에도 같은 식이 있다
export const seamK = a => ss(-.30, .80, .50 * Math.sin(2 * a + 4.1) + .35 * Math.sin(3 * a + .4) + .30 * Math.sin(7 * a + .4) + .16 * Math.sin(13 * a + 1)), seamW = a => 1.05 + .30 * Math.sin(4 * a + 2.6) + .20 * Math.sin(11 * a);
// 벽의 두께(cm, 추정). 입 쪽은 얇고 이음매와 아래로 갈수록 두껍다
const TH = spline([0, 3, 7, 12, 17, 24, 32, 38, 44], [1.5, 1.46, 1.24, 1.06, .92, .80, .70, .66, .70]); export const wall = h => TH(h);

// 가운데 축에서 벗어난 정도. inner: 안쪽 면
export function lean(h, a, k = 1) { const w = ss(0, 2.6, h) * k; return w ? w * (C(h) * Math.cos(a) + DD(h) * Math.sin(a) + E3(h) * Math.sin(a) ** 2 + .07 * ss(3, 12, h) * Math.sin(3 * a)) : 0; }
function detail(h, a, inner, k) {
  let v = 0; for (const [b, c, r, d] of DENT) { let x = a - b; x -= TAU * Math.round(x / TAU); const q = Math.hypot(x * 20, h - c) / r; if (q < 2.6) v += d * Math.exp(-q * q); } v *= k;
  const e = h - seamH(a), sk = seamK(a), sw = seamW(a), n = .72 + .28 * Math.sin(2 * a + 1) + .12 * Math.sin(5 * a + 2);
  if (inner) return v + (-.17 * bell(e, .75) * n + .07 * bell(e - .15, .16) + .035 * Math.sin(h * 3.4 + Math.sin(a) * .6 + 1.2 * Math.sin(h * .7)) * ss(2.9, 7, h) * (1 - ss(36, 41, h)));
  return v + .040 * bell(e, .55 * sw) * n * (.4 + .6 * sk) - .026 * bell(e + .34, .22 * sw) * sk + (.055 * Math.cos(a - 2.2) + .025 * Math.cos(3 * a)) * Math.tanh(e / (.34 + 1.1 * (1 - sk))) * Math.exp(-Math.abs(e) / 3.5);
}
const lipY = a => .10 * Math.cos(a - 2.2) + .07 * Math.cos(2 * a - .6) + .03 * Math.cos(3 * a + 1) - .11;

// 윤곽선: 속 바닥 가운데 → 안쪽 벽 → 입 → 바깥 → 굽 → 굽 안쪽 바닥 가운데
function curve(P, step) {                                                // 점들을 지나는 곡선을 step 간격으로 나눈다
  const E = [P[0].map((v, i) => 2 * v - P[1][i]), ...P, P.at(-1).map((v, i) => 2 * v - P.at(-2)[i])], o = [];
  for (let i = 1; i < E.length - 2; i++) { const [p, q, r, s] = E.slice(i - 1, i + 3), t0 = 0, L = (a, b) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1e-6, t1 = L(p, q), t2 = t1 + L(q, r), t3 = t2 + L(r, s); for (let j = 0; j < 24; j++) { const t = t1 + (t2 - t1) * j / 24, m = (a, b, x, y) => a.map((v, k) => (v * (y - t) + b[k] * (t - x)) / (y - x)), a1 = m(p, q, t0, t1), a2 = m(q, r, t1, t2), a3 = m(r, s, t2, t3); o.push(m(m(a1, a2, t0, t2), m(a2, a3, t1, t3), t1, t2)); } } o.push(P.at(-1)); return even(o, step);
}
function even(o, step) { const S = [0]; for (let i = 1; i < o.length; i++) S.push(S[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); const n = Math.max(2, Math.round(S.at(-1) / step)), r = []; for (let i = 0, k = 0; i <= n; i++) { const x = S.at(-1) * i / n; while (k < S.length - 2 && S[k + 1] < x) k++; const f = (x - S[k]) / (S[k + 1] - S[k] || 1); r.push(o[k].map((v, j) => v + (o[k + 1][j] - v) * f)); } return r; }
const bodyPt = h => [B(h), h], inPt = h => { const e = .05, t = [B(Math.min(42.3, h + e)) - B(h - e), Math.min(42.3, h + e) - h + e], l = Math.hypot(...t), w = wall(h); return [B(h) - t[1] / l * w, h + t[0] / l * w]; };
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
// 부위: 0 속, 1 입, 2 몸, 3 굽 옆, 4 굽 바닥(유약 없음), 5 굽 안쪽 바닥
export function rows(q = 1) {
  const LIP_IN = [[9.62, 42.0], [9.42, 42.45], [9.52, 42.9], [9.82, 43.4], [10.06, 43.70], [10.32, 43.8]], LIP = [[10.32, 43.8], [10.52, 43.72], [10.62, 43.48], [10.50, 43.18], [10.20, 42.84], [10.04, 42.62], [10.12, 42.45], [10.42, 42.2]], out = [], S = .2 / q;
  const add = (P, part) => { for (const p of P) { const l = out.at(-1); if (!l || Math.hypot(l.r - p[0], l.h - p[1]) > 1e-3) out.push({ r: Math.max(0, p[0]), h: p[1], part }); } };
  const inner = range(3.3, 41.2, 90).map(inPt); add(curve([[0, 2.95], [3, 3.0], [5.6, 3.25], [7.4, 3.75], inPt(3.3), inPt(3.8)].slice(0, 5), S * 2.2), 0); add(even(inner, S * 1.7), 0); add(curve([inner.at(-1), ...LIP_IN], S * .55), 1); add(curve(LIP, S * .55), 1);
  add(even(range(42.05, 2.75, 220).map(bodyPt), S), 2); add(curve([[B(2.75), 2.75], [8.52, 2.42], [8.36, 2.12], [8.28, 1.7], [8.20, .95], [8.10, .34], [7.98, .10], [7.78, 0]], S * .6), 3); add(curve([[7.78, 0], [7.22, 0], [7.04, .07], [6.92, .28]], S * .6), 4); add(curve([[6.92, .28], [6.78, .9], [6.62, 1.32], [6.2, 1.56], [4, 1.66], [0, 1.72]], S * 1.6), 5);
  const m = out.findIndex(p => p.h > 43.79); let s = 0; for (let i = m; i < out.length; i++) { if (i > m) s += Math.hypot(out[i].r - out[i - 1].r, out[i].h - out[i - 1].h); out[i].s = s; } s = 0; for (let i = m - 1; i >= 0; i--) { s -= Math.hypot(out[i].r - out[i + 1].r, out[i].h - out[i + 1].h); out[i].s = s; } out.S = out.at(-1).s;
  for (const p of out) p.ao = shade(p); return out;
}
// 빛이 덜 드는 정도. 속은 입으로만 빛이 들고, 흰 벽끼리 되비춘 빛을 더한다
function shade({ r, h, part }) {
  if (part === 0 || part === 1 && r < 9.75 && h < 43.3) { const d = Math.max(.2, 42.6 - h), A = Math.PI * 88, l = Math.hypot(d, r * .55), c = d / l, n = h < 6 ? 1 : .32 + .5 * ss(22, 3, h), f = Math.min(1, A * c * n / (Math.PI * l * l + A)); return clamp(f / (1 - .74 * (1 - f)), 0, 1); }
  if (part === 5) return .42 + .3 * ss(5, 1, Math.abs(r - 2)); if (part === 4) return .8; const crease = bell(Math.hypot(r - 10.04, h - 42.62), .75), foot = bell(Math.hypot(r - 8.4, h - 2.3), 1.0); return 1 - .5 * crease - .42 * foot;
}
// 윤곽선 위의 한 점과 각 a로 겉면의 자리를 구한다. k: 찌그러진 정도(0이면 물레로 돌린 그대로)
export function place(p, a, k = 1) { const { r, h, part } = p, f = Math.min(1, r / 5), v = part <= 1 && r < 10.3 ? 0 : 1, d = part < 3 ? detail(h, a, !v, k) : 0, R = Math.max(0, r + (lean(h, a, k) + d) * f); return [R * Math.cos(a), h + (h > 40 ? lipY(a) * ss(40, 43, h) * k : 0), R * Math.sin(a)]; }
export const radius = (h, a, k = 1) => B(h) + lean(h, a, k) + detail(h, a, false, k);
// 격자. p, n: 자리와 법선, c: [a, s, 부위, 이음매까지의 높이, 그늘], i: 삼각형. unit .01이면 m
export function grid(P, N, { k = 1, unit = .01, at = place, idx = true } = {}) {
  const M = P.length, W = N + 1, p = new Float32Array(M * W * 3), n = new Float32Array(M * W * 3), c = new Float32Array(M * W * 3), x = new Float32Array(M * W * 2);
  for (let j = 0; j < M; j++) for (let i = 0; i < W; i++) { const a = i / N * TAU, o = (j * W + i) * 3, q = at(P[j], i === N ? 0 : a, k); p[o] = q[0] * unit; p[o + 1] = q[1] * unit; p[o + 2] = q[2] * unit; c[o] = a; c[o + 1] = P[j].s; c[o + 2] = P[j].part; x[o / 3 * 2] = P[j].h - seamH(a); x[o / 3 * 2 + 1] = P[j].ao; }
  normals(p, n, M, W); if (!idx) return { p, n, c, x };
  const T = new Uint32Array((M - 1) * N * 6); let t = 0; for (let j = 0; j < M - 1; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; if (P[j].r > 0) { T[t++] = a; T[t++] = b; T[t++] = d; } if (P[j + 1].r > 0) { T[t++] = b; T[t++] = e; T[t++] = d; } } return { p, n, c, x, i: T.slice(0, t) };
}
export function normals(p, n, M, W) {
  for (let j = 0; j < M; j++) for (let i = 0; i < W; i++) { const l = i === 0 || i === W - 1 ? W - 2 : i - 1, r = i === 0 || i === W - 1 ? 1 : i + 1, J0 = Math.max(0, j - 1), J1 = Math.min(M - 1, j + 1), o = (j * W + i) * 3, A = (j * W + l) * 3, C2 = (j * W + r) * 3, D = (J0 * W + i) * 3, E = (J1 * W + i) * 3; let ux = p[C2] - p[A], uy = p[C2 + 1] - p[A + 1], uz = p[C2 + 2] - p[A + 2]; const vx = p[E] - p[D], vy = p[E + 1] - p[D + 1], vz = p[E + 2] - p[D + 2]; if (Math.abs(ux) + Math.abs(uz) < 1e-9) { n[o + 1] = j < M / 2 ? 1 : -1; continue; } const X = vy * uz - vz * uy, Y = vz * ux - vx * uz, Z = vx * uy - vy * ux, L = Math.hypot(X, Y, Z) || 1; n[o] = -X / L; n[o + 1] = -Y / L; n[o + 2] = -Z / L; }
}
// 견주는 완전한 구. 지름은 몸지름과 같고, 어긋남이 가장 작아지는 자리에 놓는다
export const BALL = (() => { const c = [0, 23, 0], R = SIZE.body / 2; for (let k = 0; k < 40; k++) { const g = [0, 0, 0]; let m = 0; for (let h = 5; h < 41; h += 1.5) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = radius(h, a), d = [r * Math.cos(a) - c[0], h - c[1], r * Math.sin(a) - c[2]], l = Math.hypot(...d); for (let q = 0; q < 3; q++) g[q] += (l - R) * d[q] / l; m++; } for (let q = 0; q < 3; q++) c[q] += g[q] / m * 2; } return { c, R }; })();
// 바깥으로 얼마나 떨어져 있는지(cm, 안이면 음수). 카메라가 항아리 속으로 들어가지 않게 하는 데 쓴다
export function outside(x, y, z) { const d = Math.hypot(x, z); if (y > 43.8) return Math.hypot(Math.max(0, d - 10.6), y - 43.8); if (y < 0) return Math.hypot(Math.max(0, d - 8), y); const a = Math.atan2(z, x), r = y > 42.3 ? 10.6 : y < 2.6 ? 8.4 : radius(y, a); return (d - r) * .72; }
