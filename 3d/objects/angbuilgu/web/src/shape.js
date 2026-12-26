// 앙부일구의 치수와 도형. 웹페이지와 angbuilgu.py(블렌더)가 함께 쓴다. 단위 m, x 동쪽, y 위, z 남쪽. 원점은 영침의 끝 = 반구의 중심 = 지평환 윗면의 가운데
export const RAD = Math.PI / 180, EPS = 23.44;                                        // 황도가 기운 각(지금 값)
// R 반구 안쪽 반지름, Ro 지평환 바깥 반지름, tr 지평환 두께, tb 반구 두께, H 전체 높이: 국립고궁박물관 실측(민병희 외 2024, 표 1)
//   phi 새겨진 북극고도, ke 하루의 각, leg 다리가 선 방위(남쪽에서 동쪽으로), names 시진 글자, nd 시진 글자를 새긴 자리(적위로 나타낸 각)   cr 십자 받침 [팔 길이, 너비, 높이, 물홈 벽, 물홈 길이, 물홈 깊이]
export const DIALS = {
  작은: { name: '작은 앙부일구', R: .0985, Ro: .1205, tr: .0099, tb: .0052, H: .188, phi: 37 + 39 / 60 + 15 / 3600, ke: 96, leg: 45, foot: .026, names: '寅卯辰巳午未申酉戌', nd: 45, south: '仰釜日晷', north: '北極高弎十七度弎十九分一十五秒', cr: [.127, .029, .019, .0042, .094, .0125], T: .0135 },
  큰: { name: '큰 앙부일구', R: .1375, Ro: .1755, tr: .0081, tb: .0050, H: .179, phi: 37 + 20 / 60, ke: 96, leg: 0, foot: 0, names: '卯辰巳午未申酉', nd: 30.4, south: '漢陽北極高度弎十七度弍十分', north: '', cr: [.181, .037, .021, .0050, .137, .0135], T: .0165 },
  처음: { name: '1434년의 앙부일구(추정)', R: .207, Ro: .2635, tr: .010, tb: .007, H: .255, phi: 38.25 * 360 / 365.25, ke: 100, leg: 0, foot: 0, names: '寅卯辰巳午未申酉戌', nd: 34, south: '', north: '', zoo: true, post: true },
};
export const POCKET = { R: .014, box: [.033, .016, .056], comp: .0095, at: [-.0125, .0125], phi: 37 + 39 / 60 + 15 / 3600 };        // 휴대용: 가로, 두께, 세로. at: 반구와 나침반의 가운데(z)
export const term = k => Math.asin(Math.sin(EPS * RAD) * Math.sin(15 * k * RAD)) / RAD;             // 춘분에서 k번째 절기의 해 적위[도]
// 해의 방향(단위 벡터). H 시간각(오후가 +), d 적위, phi 위도 [도]
export function sunDir(H, d, phi) { const h = H * RAD, e = d * RAD, p = phi * RAD, c = Math.cos(e) * Math.cos(h), s = Math.sin(e); return [-Math.cos(e) * Math.sin(h), s * Math.sin(p) + c * Math.cos(p), -s * Math.cos(p) + c * Math.sin(p)]; }
// 해 쪽 방향을 북극고 phi로 그린 눈금의 [시간각, 적위]로 읽는다. sunDir의 반대
export function readDir([x, y, z], phi) { const p = phi * RAD, s = y * Math.sin(p) - z * Math.cos(p), c = y * Math.cos(p) + z * Math.sin(p); return [Math.atan2(-x, c) / RAD, Math.asin(Math.max(-1, Math.min(1, s))) / RAD]; }

// ── 삼각형 모으기. 꼭짓점: 자리, 법선, [닳은 정도(1 모서리, 0 평평, -1 구석), 가려짐]
export class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  v(p, n, c = [0, 1]) { this.p.push(...p); this.n.push(...n); this.c.push(...c); return this.p.length / 3 - 1; }
  face(P, C) { const [a, b, c] = P, u = b.map((v, i) => v - a[i]), w = (P[3] || c).map((v, i) => v - a[i]), t = P[3] ? [c.map((v, i) => v - a[i]), P[3].map((v, i) => v - b[i])] : [u, w], n = cross(...t), l = Math.hypot(...n) || 1, m = n.map(v => v / l), k = P.map((p, i) => this.v(p, m, C?.[i])); this.i.push(k[0], k[1], k[2]); if (P[3]) this.i.push(k[0], k[2], k[3]); }
  grid(nu, nv, f, close) { const o = this.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.v(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.i.push(a, b, d, a, d, c); } return this; }
  // 다각형 고리들을 차례로 잇는다. L: [점들, 닳은 정도, 가려짐]
  loft(L, cap) { for (let k = 0; k + 1 < L.length; k++) { const [A, a0, a1] = L[k], [B, b0, b1] = L[k + 1], n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face([A[i], A[j], B[j], B[i]], [[a0, a1], [a0, a1], [b0, b1], [b0, b1]]); } } if (cap) { const [A, a0, a1] = L.at(-1), m = [0, 1, 2].map(k => A.reduce((s, p) => s + p[k], 0) / A.length); A.forEach((p, i) => this.face([p, A[(i + 1) % A.length], m], [[a0, a1], [a0, a1], [a0, a1]])); } return this; }
}
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
// 돌려 깎기. pts: [r, y, 닳음, 가려짐, 꺾임이면 1] 바깥 면이 진행 방향의 왼쪽
function lathe(M, pts, n) {
  const seg = pts.slice(1).map((b, i) => { const a = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; });
  for (let k = 0; k < seg.length; k++) { const a = pts[k], b = pts[k + 1], N = (i, j) => { const s = seg[i], q = seg[j]; return pts[Math.max(i, j)]?.[4] || !s || !q ? null : unit([s[0] + q[0], s[1] + q[1]]); }, na = N(k - 1, k) || seg[k], nb = N(k, k + 1) || seg[k];
    M.grid(n, 1, (u, v) => { const t = u * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), p = v ? b : a, q = v ? nb : na; return [[c * p[0], p[1], s * p[0]], [c * q[0], q[1], s * q[0]], [p[2], p[3]]]; }); }
}
// 반구와 지평환. face: 눈금이 있는 안쪽 면과 지평환 윗면, body: 바깥 면
export const HOLE = .0021;
export function bowl(d) {
  const face = new Mesh(), body = new Mesh(), { R, Ro, tr, tb } = d, e = .0006, n = 192, h0 = Math.acos(HOLE / R), a = [], hs = [];
  for (let i = 0; i <= 64; i++) { const t = h0 * (1 - i / 64); a.push([R * Math.cos(t), -R * Math.sin(t), 0, 1]); } a.pop();                                    // 물 빠지는 구멍에서 가장자리로
  const t1 = Math.asin(e / R); a.pop(); a.push([R * Math.cos(t1), -e, .6, 1]); lathe(face, [...a.slice(0, -1), a.at(-1), [R + e * .35, -e * .3, 1, 1], [R + e, 0, .7, 1, 1]], n);
  lathe(face, [[R + e, 0, .5, 1, 1], [R + e * 3, 0, 0, 1], [Ro - .003, 0, 0, 1], [Ro - e, 0, .6, 1, 1]], n);
  const b = R + tb, y0 = -tr, r0 = Math.sqrt(b * b - y0 * y0), o = []; lathe(body, [[Ro - e, 0, .7, 1], [Ro - e * .3, -e * .3, 1, 1], [Ro, -e, .7, 1], [Ro, -e * 3, .1, 1], [Ro, -tr + e, .5, .9], [Ro - e, -tr, .8, .8, 1], [Ro - .004, -tr, 0, .7], [r0 + .002, -tr, -.6, .35], [r0, -tr - .0015, -.8, .35]], n);
  for (let i = 0; i <= 40; i++) { const t = Math.asin(tr / b) + (Math.acos(HOLE / b) - Math.asin(tr / b)) * i / 40; o.push([b * Math.cos(t), -b * Math.sin(t), i < 2 ? -.6 : 0, i < 8 ? .4 + i * .06 : .9]); } lathe(body, o, n); lathe(body, [[HOLE, -Math.sqrt(b * b - HOLE * HOLE), .5, .5], [HOLE, -Math.sqrt(R * R - HOLE * HOLE), .2, .3]].map(q => q), 24);
  if (!d.zoo) { const s = Math.sin(d.phi * RAD), c = Math.cos(d.phi * RAD), k = .0045 * d.R / .0985, ax = [0, -s, c], up = [0, c, s], P = (r, x, y) => [x, ax[1] * r + up[1] * y, ax[2] * r + up[2] * y], sq = (r, q) => [[-q, -q], [-q, q], [q, q], [q, -q]].map(([x, y]) => P(r, x, y)); body.loft([[sq(b - .002, k), -.5, .5], [sq(b + .0045, k), .6, .9], [sq(b + .0055, k * .8), .9, 1]], true); }        // 바깥으로 나온 영침의 뿌리
  return { face, body };
}

// ── 영침. 끝에서 뿌리까지의 거리 d와 축에서 벌어진 거리 m으로 그린 날개 넷(남북 둘, 동서 둘). 길이는 모두 R의 배수
const WING = [[.035, .006], [.10, .030], [.18, .070], [.27, .112], [.35, .137], [.43, .149], [.51, .172], [.585, .232], [.66, .300], [.75, .338], [.84, .322], [.908, .252], [.930, .165], [.900, .092], [.832, .064], [.768, .092], [.752, .150], [.786, .184], [.824, .168]];
export const LINE = (() => { const Q = [WING[0].map((v, i) => 2 * v - WING[1][i]), ...WING, WING.at(-1).map((v, i) => 2 * v - WING.at(-2)[i])], o = []; for (let i = 1; i < Q.length - 2; i++) for (let k = 0; k < 9; k++) { const t = k / 9, [a, b, c, d] = Q.slice(i - 1, i + 3); o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } o.push(WING.at(-1)); return o; })();
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const halfW = s => .007 + .0145 * sm(0, .22, s) - .006 * sm(.8, 1, s), halfT = s => .006 + .0155 * sm(0, .20, s) - .003 * sm(.8, 1, s);          // 날개의 너비와 두께의 절반. s는 끝에서 소용돌이까지 0~1
export const TIP = .36, TIPL = .10, rod = d => d < .06 ? -1 : .010 + .017 * sm(.1, .8, d) + .022 * sm(.93, .985, d);                                  // 끝의 뿔: |a|+|b| < TIP*d, 가운데 심의 굵기
export const axes = phi => { const s = Math.sin(phi * RAD), c = Math.cos(phi * RAD); return { ax: [0, -s, c], up: [0, c, s], ew: [1, 0, 0] }; };        // 끝에서 뿌리 쪽, 자오면 안에서 위쪽, 동쪽
export function gnomon(R, phi, lod = 1) {
  const M = new Mesh(), { ax, up, ew } = axes(phi), at = (d, a, b) => [0, 1, 2].map(k => R * (ax[k] * d + up[k] * a + ew[k] * b)), dir = (d, a, b) => unit([0, 1, 2].map(k => ax[k] * d + up[k] * a + ew[k] * b)), n = LINE.length - 1;
  const L = lod < 1 ? LINE.filter((_, i) => i % 2 === 0) : LINE, N = L.length - 1;
  for (const [sa, sb] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const put = (f, d, m, z) => f(d, sa ? sa * m : z, sb ? sb * m : z * (sa || 0) + (sa ? 0 : z)), W = (d, m, z) => sa ? at(d, sa * m, z) : at(d, z, sb * m), D = (d, m, z) => sa ? dir(d, sa * m, z) : dir(d, z, sb * m), flip = (sa === 1 || sb === -1);
    const bev = .30, prof = [[-1, -1 + bev], [-1 + bev, -1], [1 - bev, -1], [1, -1 + bev], [1, 1 - bev], [1 - bev, 1], [-1 + bev, 1], [-1, 1 - bev]];
    const ring = i => { const [d, m] = L[i], A = L[Math.max(0, i - 1)], B = L[Math.min(N, i + 1)], t = Math.hypot(B[0] - A[0], B[1] - A[1]), nd = -(B[1] - A[1]) / t, nm = (B[0] - A[0]) / t, w = halfW(i / N), h = halfT(i / N); return prof.map(([u, z]) => [d + nd * u * w, m + nm * u * w, z * h, nd, nm]); };
    const Q = L.map((_, i) => ring(i));
    for (let i = 0; i < N; i++) for (let k = 0; k < 8; k++) { const j = (k + 1) % 8, F = [Q[i][k], Q[i][j], Q[i + 1][j], Q[i + 1][k]], dz = (prof[j][0] - prof[k][0]), du = (prof[j][1] - prof[k][1]), edge = k % 2 === 0, c = edge ? .8 : 0, V = F.map((q, x) => { const l = Math.hypot(du, dz) || 1; return M.v(W(q[0], q[1], q[2]), D(q[3] * du / l, q[4] * du / l, -dz / l), [c, .9 - .35 * sm(.6, .95, q[0])]); }); flip ? M.i.push(V[0], V[2], V[1], V[0], V[3], V[2]) : M.i.push(V[0], V[1], V[2], V[0], V[2], V[3]); }
    const E = Q[N], c = [0, 1, 2].map(k => E.reduce((s, q) => s + q[k], 0) / 8); for (let k = 0; k < 8; k++) { const P = [W(...E[k]), W(...E[(k + 1) % 8]), W(...c)]; M.face(flip ? [P[0], P[2], P[1]] : P, [[.6, .8], [.6, .8], [0, .8]]); }
  }
  // 끝의 뿔과 가운데 심(마름모 단면)
  const dia = (d, r) => [[r, 0], [0, r], [-r, 0], [0, -r]].map(([a, b]) => at(d, a, b)); M.loft([[dia(TIPL * 1.25, .006), 0, 1], [dia(TIPL, TIP * TIPL), .5, 1], [dia(TIPL * .5, TIP * TIPL * .5), .5, 1], [dia(1e-5, 1e-5), .8, 1]].map(x => [x[0], x[1], x[2]]));
  const box = (d, r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => at(d, a, b)), K = []; for (const d of [1.004, .985, .965, .945, .92, .8, .6, .4, .2, .07]) K.push([box(d, rod(d)), d > .93 ? -.6 : 0, d > .9 ? .45 : .8]); M.loft(K); return M;
}
// 날개 곡선까지의 거리(그림자를 계산하는 셰이더와 충돌 검사가 쓴다). 칸: d는 0~1.02, m은 0~.40
export const FIELD = { w: 256, h: 112, d: 1.02, m: .40 };
export function field() { const { w, h, d, m } = FIELD, o = new Float32Array(w * h * 2), N = LINE.length - 1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) / w * d, y = (j + .5) / h * m; let b = 9, s = 0; for (let k = 0; k < N; k++) { const A = LINE[k], B = LINE[k + 1], u = B[0] - A[0], v = B[1] - A[1], t = Math.min(1, Math.max(0, ((x - A[0]) * u + (y - A[1]) * v) / (u * u + v * v))), q = Math.hypot(x - A[0] - u * t, y - A[1] - v * t); if (q < b) { b = q; s = (k + t) / N; } } o[(j * w + i) * 2] = b - halfW(s); o[(j * w + i) * 2 + 1] = halfT(s); } return o; }
// 점 q(R의 배수, [축 방향 거리, a, b])에서 영침까지의 거리. 안이면 음수
export function inGnomon(F, d, a, b) { a = Math.abs(a); b = Math.abs(b); const m = Math.max(a, b), z = Math.min(a, b), i = Math.min(FIELD.w - 1, Math.max(0, Math.floor(d / FIELD.d * FIELD.w))), j = Math.min(FIELD.h - 1, Math.floor(m / FIELD.m * FIELD.h)), o = (j * FIELD.w + i) * 2, u = F[o], v = z - F[o + 1], wing = Math.max(u, v) < 0 ? Math.max(u, v) : Math.hypot(Math.max(u, 0), Math.max(v, 0)); return Math.min(wing, d < TIPL && d > 0 ? (a + b - TIP * d) * .68 : 9, d > .06 ? m - rod(d) : 9); }

// ── 십자 받침과 물홈. 열두 모서리 고리를 이어 올린다
const cross12 = (L, w, y) => [[w, L], [w, w], [L, w], [L, -w], [w, -w], [w, -L], [-w, -L], [-w, -w], [-L, -w], [-L, w], [-w, w], [-w, L]].map(([x, z]) => [x, y, z]);
export function trough([L, W, h, t, G, dp]) { const M = new Mesh(), w = W / 2, e = .0007, g = w - t; M.loft([[cross12(L - e, w - e, 0), .4, .6], [cross12(L, w, e), .6, .8], [cross12(L, w, h - e), .7, 1], [cross12(L - e, w - e, h), 1, 1], [cross12(L - e * 3, w - e * 2, h), 0, 1], [cross12(G + e * 2, g + e * 1.4, h), 0, 1], [cross12(G + e * .5, g + e * .5, h), .9, 1], [cross12(G, g, h - e), .4, .9], [cross12(G - .0008, g - .0006, h - dp + .001), -.7, .5], [cross12(G - .002, g - .0016, h - dp), -.7, .5]]); const y = h - dp, a = G - .002, b = g - .0016, F = (x0, x1, z0, z1) => M.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], Array(4).fill([-.3, .55])); F(-b, b, -b, b); F(b, a, -b, b); F(-a, -b, -b, b); F(-b, b, b, a); F(-b, b, -a, -b); return M; }
export function water([L, W, h, t, G, dp], full = .72) { const M = new Mesh(), g = W / 2 - t, y = h - dp * (1 - full), F = (x0, x1, z0, z1) => M.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]); F(-g, g, -g, g); F(g, G, -g, g); F(-G, -g, -g, g); F(-g, g, g, G); F(-g, g, -G, -g); return M; }
// 장식 없는 기둥(처음 앙부일구의 받침은 알 수 없다)
export function posts(d) { const M = new Mesh(), r = (d.R + d.Ro) / 2 + .004; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, x = Math.sin(a) * r, z = Math.cos(a) * r, N = 28, C = (q, y) => [...Array(N)].map((_, i) => { const t = -i / N * 2 * Math.PI; return [x + Math.cos(t) * q, y, z + Math.sin(t) * q]; }); M.loft([[C(.019, -d.H), .3, .6], [C(.019, -d.H + .006), .7, .9], [C(.0165, -d.H + .008), .5, .9], [C(.0125, -d.H + .012), -.3, .9], [C(.0115, -d.H * .5), 0, 1], [C(.0125, -d.tr - .010), 0, .8], [C(.016, -d.tr - .005), .4, .6], [C(.016, -d.tr + .0005), 0, .4]]); } return M; }

// ── 돌 받침대. 네모 고리를 이어 올린다. sq(너비의 절반, 높이)
export const STAND = { top: .80, half: .30 };
export function stand() { const M = new Mesh(), c = .012, sq = (q, y, k = c) => [[-q, -q + k], [-q, q - k], [-q + k, q], [q - k, q], [q, q - k], [q, -q + k], [q - k, -q], [-q + k, -q]].map(([x, z]) => [x, y, z]), T = STAND.top, H = STAND.half, L = [[.44, 0], [.44, .10], [.432, .108], [.345, .108], [.345, .118], [.345, .205], [.335, .215], [.285, .235], [.262, .262], [.255, .29], [.255, .60], [.262, .628], [.285, .650], [.262 + .026, .662], [H - .006, .690], [H, .697], [H, T - .007], [H - .007, T], [H - .02, T]]; M.loft(L.map(([q, y]) => [sq(q, y), 0, y > .1 && y < .125 ? .55 : 1]), false); const q = H - .02; M.face([[-q, T, q], [q, T, q], [q, T, -q], [-q, T, -q]]); return M; }
// ── 휴대용. 윗면의 두 구멍은 셰이더로 뚫는다. 원점은 반구의 가운데(윗면)
export function pocket() { const { box: [w, t, l], R, comp, at } = POCKET, B = new Mesh(), F = new Mesh(), C = new Mesh(), a = w / 2, b = l / 2, e = .0006, sq = (x, z, y, k = .0008) => [[-x, -z + k], [-x, z - k], [-x + k, z], [x - k, z], [x, z - k], [x, -z + k], [x - k, -z], [-x + k, -z]].map(([X, Z]) => [X, y, Z - at[0]]);
  B.loft([[sq(a - e, b - e, -t), .5, .7], [sq(a, b, -t + e), .8, .9], [sq(a, b, -e), .8, 1], [sq(a - e, b - e, 0), 1, 1], [sq(a - e * 2, b - e * 2, 0), 0, 1]]); const q = a - e * 2, r = b - e * 2; B.face([[-q, 0, r - at[0]], [q, 0, r - at[0]], [q, 0, -r - at[0]], [-q, 0, -r - at[0]]]);
  F.grid(96, 40, (u, v) => { const th = u * 2 * Math.PI, f = v * Math.PI / 2, n = [Math.cos(th) * Math.sin(f), -Math.cos(f), Math.sin(th) * Math.sin(f)]; return [n.map(x => x * R), n.map(x => -x), [0, 1]]; });
  const z = at[1] - at[0], cyl = (r0, y0, r1, y1, k = 0, o = 1) => C.grid(64, 1, (u, v) => { const th = -u * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th), q = v ? r1 : r0, y = v ? y1 : y0, d = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / d, ny = -(r1 - r0) / d; return [[c * q, y, s * q + z], [c * nr, ny, s * nr], [k, o]]; });
  cyl(comp, -.0002, comp, .0007); cyl(comp, .0007, comp - .0002, .0009, 1); cyl(comp - .0002, .0009, comp - .0010, .0009, .3); cyl(comp - .0010, .0009, comp - .0012, .0007, 1); cyl(comp - .0012, .0007, comp - .0012, -.0045, -.3, .6); return { box: B, face: F, bezel: C, z }; }
// 다리와 거북 발의 자리: [x, z, 도는 각]. 다리 그림의 바깥쪽(+x)이 가운데에서 먼 쪽을 본다
export const legsAt = d => [0, 1, 2, 3].map(k => d.leg * RAD + k * Math.PI / 2);
