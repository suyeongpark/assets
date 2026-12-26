// 책장의 휨: 실로 꿰맨 등에서 나와 왼쪽이나 오른쪽 더미 위에 눕는 곡선을 장마다 구한다. 길이는 미터
// x는 오른쪽, y는 위. 덮은 책은 등(x = 0)의 왼쪽에 있고, 책장을 오른쪽으로 넘긴다
// N 장 수, PW·PH 책 너비와 높이, TH·CT 한 장과 표지의 두께, S0 실 자리, T 책 두께, FLAT 등에서 평평해지는 곳까지
export function makeCurve({ N, PW, PH, TH = .00026, CT = .0011, S0, FLAT = .062 }) {
const T = N * TH + 2 * CT, NL = N + 2, L = PW - S0;
const KS = [0, S0 * .5]; { const n = 40; for (let k = 0; k <= n; k++) { const u = k / n; KS.push(S0 + L * (u * .45 + .55 * u ** 2.1)); } } const NK = KS.length;
const ease = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const spine = f => Math.PI * (.5 - .5 * Math.cos(Math.PI * Math.min(1, Math.max(0, f)))) * .97;                  // 꿰맨 등이 돌아간 각도. f: 넘긴 정도 0~1
// 꿰맨 등의 자리. at(s, h): 등에서 s만큼 들어간 곳, 뒤표지 바닥에서 h만큼 올라간 곳
function block(psi) { const c = Math.cos(psi), n = Math.sin(psi), low = Math.min(0, T * c); return { psi, at: (s, h) => [-s * c + h * n - T / 2 * n, s * n + h * c - low], d: [-c, n], n: [n, c] }; }
const hOf = i => i === 0 ? T - CT / 2 : i === NL - 1 ? CT / 2 : T - CT - (i - .5) * TH;                                      // 등 안에서의 높이. i: 0 앞표지, 1~N 책장, N+1 뒤표지
const leftY = i => i === NL - 1 ? CT / 2 : i === 0 ? T - CT / 2 : CT + (N - i + .5) * TH, rightY = i => i === 0 ? CT / 2 : i === NL - 1 ? T - CT / 2 : CT + (i - .5) * TH;
// 더미 위에 누운 모습: 맨 안쪽(표지)의 곡선을 하나 그리고, 나머지 장은 두께만큼 나란히 떨어진 곡선을 쓴다. 그래야 장들이 서로 파고들지 않는다
//   등 끝에서 작은 호로 꺾여 나와, 부드럽게 휘어 내려와 평평해진다. side: -1 왼쪽, 1 오른쪽
const AR = 14, M = 64, R0 = .0016, mk = () => ({ x: new Float64Array(AR + M + 1), y: new Float64Array(AR + M + 1), a: new Float64Array(AR + M + 1) }), ML = mk(), MR = mk();
function master(bl, side, m) {
  const psi = bl.psi, p = bl.at(S0, hOf(side > 0 ? 0 : NL - 1)), turn = side > 0 ? (Math.PI - psi) * .62 : -psi * .62, y1 = side > 0 ? rightY(0) : leftY(NL - 1), sg = Math.sign(turn) || 1; let x = p[0], y = p[1], a = psi;
  for (let j = 0; j <= AR; j++) { m.x[j] = x; m.y[j] = y; m.a[j] = a; if (j === AR) break; const da = turn / AR, l = 2 * R0 * Math.sin(Math.abs(da) / 2), am = a + da / 2; x -= Math.cos(am) * l; y += Math.sin(am) * l; a += da; }
  const x1 = side * FLAT, dx = Math.abs(x1 - x), m0 = Math.min(.045, dx * .75), m1 = dx * .95, tx = -Math.cos(a) * m0, ty = Math.sin(a) * m0;
  for (let j = 1; j <= M; j++) { const t = j / M, t2 = t * t, t3 = t2 * t, q = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2, dq = 6 * t2 - 6 * t, db = 3 * t2 - 4 * t + 1, dd = 3 * t2 - 2 * t, o = AR + j; m.x[o] = q * x + b * tx + c * x1 + d * side * m1; m.y[o] = q * y + b * ty + c * y1; let g = Math.atan2(dq * y + db * ty - dq * y1, -(dq * x + db * tx - dq * x1 + dd * side * m1)); if (g < -Math.PI / 2 || side > 0 && g < 0 && g < -1e-9 && m.a[o - 1] > Math.PI / 2) g += 2 * Math.PI; m.a[o] = g; }
  m.a[AR + M] = side > 0 ? Math.PI : 0;
}
const OX = new Float64Array(AR + M + 1), OY = new Float64Array(AR + M + 1), AC = new Float64Array(AR + M + 1);
function rest(i, side, out) {                                   // [x, y, 각도]를 out에 쓴다
  const m = side > 0 ? MR : ML, dist = side > 0 ? rightY(i) - rightY(0) : leftY(i) - leftY(NL - 1), n = AR + M; for (let j = 0; j <= n; j++) { const k = side > 0 ? -1 : 1; OX[j] = m.x[j] + Math.sin(m.a[j]) * dist * k; OY[j] = m.y[j] + Math.cos(m.a[j]) * dist * k; AC[j] = j ? AC[j - 1] + Math.hypot(OX[j] - OX[j - 1], OY[j] - OY[j - 1]) : 0; }
  let j = 1; for (let k = 2; k < NK; k++) { const s = KS[k] - S0, o = k * 3; if (s >= AC[n]) { out[o] = OX[n] + side * (s - AC[n]); out[o + 1] = OY[n]; out[o + 2] = side < 0 ? 0 : Math.PI; continue; } while (AC[j] < s) j++; const u = (s - AC[j - 1]) / (AC[j] - AC[j - 1] || 1); out[o] = OX[j - 1] + (OX[j] - OX[j - 1]) * u; out[o + 1] = OY[j - 1] + (OY[j] - OY[j - 1]) * u; out[o + 2] = m.a[j - 1] + (m.a[j] - m.a[j - 1]) * u; }
}
const A = new Float64Array(NK * 3), B = new Float64Array(NK * 3), W = new Float64Array(NK);
// i번째 장의 곡선. u: 넘긴 정도 0(왼쪽)~1(오른쪽)
function leaf(i, u, bl, out) {
  const h = hOf(i), p0 = bl.at(S0, h), psi = bl.psi; for (let k = 0; k < 2; k++) { const p = bl.at(KS[k], h); out[k * 3] = p[0]; out[k * 3 + 1] = p[1]; out[k * 3 + 2] = psi; }
  if (bl.own !== true) { master(bl, -1, ML); master(bl, 1, MR); bl.own = true; } if (u < 1) rest(i, -1, A); if (u > 0) rest(i, 1, B);
  if (u <= 0 || u >= 1) { const a = u <= 0 ? A : B; for (let k = 6; k < NK * 3; k++) out[k] = a[k]; return; }
  // 넘어가는 중: 두 모습의 각도를 섞되 손에 잡힌 바깥쪽이 먼저 간다. 종이 길이가 늘지 않게 각도를 따라 이어 간다
  let xa = p0[0], ya = p0[1], xb = xa, yb = ya, x = xa, y = ya; const lag = .42;
  for (let k = 2; k < NK; k++) W[k] = ease(u * (1 + lag) - lag * (1 - (KS[k] - S0) / L));
  for (let k = 2; k < NK; k++) {
    const o = k * 3, a = A[o + 2], b = B[o + 2], g = a + (b - a) * W[k]; out[o + 2] = g;
    if (k > 2) { const ds = KS[k] - KS[k - 1], q = (o - 3), am = (a + A[q + 2]) / 2, bm = (b + B[q + 2]) / 2, gm = (g + out[q + 2]) / 2; xa -= Math.cos(am) * ds; ya += Math.sin(am) * ds; xb -= Math.cos(bm) * ds; yb += Math.sin(bm) * ds; x -= Math.cos(gm) * ds; y += Math.sin(gm) * ds; }
    const w = W[k]; out[o] = x + (A[o] - xa) * (1 - w) + (B[o] - xb) * w; out[o + 1] = y + (A[o + 1] - ya) * (1 - w) + (B[o + 1] - yb) * w;
  }
}
return { N, PW, PH, TH, CT, S0, T, NL, NK, KS, spine, block, leaf };
}
export const HAE = makeCurve({ N: 33, PW: .201, PH: .293, S0: .0125 }), EON = makeCurve({ N: 15, PW: .228, PH: .338, S0: .0135 });      // 해례본, 언해본
