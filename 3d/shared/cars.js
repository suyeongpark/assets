import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setGlow } from './glow.js';
import { rng } from './noise.js';
// 자동차. 종류마다 차체를 한 번 만들고 거리에 따라 세 단계로 바꿔 그린다. 1 단위 = 1m, 앞은 +x, 오른쪽은 +z, 바퀴 밑이 y = 0
//   const C = new Cars(scene, std, [...차], { ground, sun });   화면마다 C.update(dt, camera), C.lamp = 0~1 등을 켠 정도, C.share = 0~1 다니는 차의 비율(flow(시각)을 넣으면 출퇴근 때 붐빈다)
//   달리는 차: traffic([길, ...], { gap, mix })로 고른다. 길: { path: [[x, y, z], ...], lanes: 한 방향의 차로 수, two: 양쪽으로 다니는 길, lw: 차로의 폭, off: 첫 차로 왼쪽 끝이 선에서 오른쪽으로 떨어진 거리, speed: [m/s], loop: 고리 길, stops: [{ s: 멈출 자리(길의 처음에서 잰 거리), red: way => 빨간불인가, back: 반대쪽 차가 멈출 자리(거꾸로 달리는 쪽의 처음에서 잰 거리. 없으면 같은 자리) }] }
//     차로는 가운데(0)에서 바깥으로 센다. two인 길의 반대쪽은 선을 거꾸로 달리며 way가 -1이다. 앞차와 신호를 보고 서고 간다
//   세워 둔 차: { kind, at: [x, y, z], face: 앞이 보는 방향(라디안. 0은 +x, 양수는 -z 쪽으로 돈다), lamp: true면 밤에 등을 켠다 }. col: 차체의 빛깔(선형 RGB)
//   C.list[i]의 at과 face는 언제든 바꿔도 된다. 스스로 옮길 때는 pace[m/s]에 빠르기를 주면 바퀴가 돈다
export const VEHICLES = ['sedan', 'hatch', 'suv', 'van', 'taxi', 'minitruck', 'truck', 'bus', 'coach', 'bike'];      // 승용차, 경차, SUV, 승합차, 택시, 1톤 트럭, 화물차, 시내버스, 관광버스, 배달 오토바이
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), slope = (K, i) => (K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]), bend = (K, i) => { if (i === 0) return slope(K, 0); if (i === K.length - 1) return slope(K, i - 1); const a = slope(K, i - 1), b = slope(K, i); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
const at = (K, x) => { let i = 1; while (i < K.length - 1 && x > K[i][0]) i++; const [a, u] = K[i - 1], [b, v] = K[i], h = b - a, t = clamp((x - a) / h, 0, 1), t2 = t * t, t3 = t2 * t; return u * (2 * t3 - 3 * t2 + 1) + v * (3 * t2 - 2 * t3) + h * (bend(K, i - 1) * (t3 - 2 * t2 + t) + bend(K, i) * (t3 - t2)); };      // 점을 지나는 매끄러운 곡선

// ── 모양. aP = 빛깔과 부위: 0 차체, 1 유리, 2 고무와 검은 부품, 3 전조등, 4 후미등, 5 정해진 빛깔의 칠, 6 불이 켜지는 표지, 7 버스 유리, 8 휠   aW = 바퀴의 가운데 x와 반지름
const BODY = [1, 1, 1, 0], GLASS = [.018, .024, .028, 1], BLACK = [.016, .016, .018, 2], GREY = [.05, .05, .055, 2], HEAD = [.80, .82, .84, 3], TAIL = [.42, .012, .010, 4], RIM = [.42, .43, .45, 8], CABIN = [.030, .040, .046, 7], sides = f => [-1, 1].forEach(f);
class Mold {
  constructor() { this.t = []; }
  tri(a, b, c, m, w) { this.t.push([a, b, c, m, w]); } quad(a, b, c, d, m, w) { this.tri(a, b, c, m, w); this.tri(a, c, d, m, w); }
  box(x0, x1, y0, y1, z0, z1, m, w) { const P = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0]; for (const [a, b, c, d] of [[[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]) this.quad(P(...a), P(...b), P(...c), P(...d), m, w); return this; }
  // 옆으로 누운 원통. z0에서 z1(바깥)까지
  disc(x, y, r, z0, z1, n, m, w, r1 = r) { const s = z1 > z0 ? 1 : -1, P = (i, z, q) => [x + Math.cos(i / n * Math.PI * 2) * q, y + Math.sin(i / n * Math.PI * 2) * q, z]; for (let i = 0; i < n; i++) { const a = P(i, z0, r), b = P(i + 1, z0, r), c = P(i + 1, z1, r1), d = P(i, z1, r1); s > 0 ? this.quad(b, a, d, c, m, w) : this.quad(a, b, c, d, m, w); s > 0 ? this.tri([x, y, z1], d, c, m, w) : this.tri([x, y, z1], c, d, m, w); } return this; }
  ball(x, y, z, a, b, c, m, n = 10) { const P = (i, j) => { const u = i / n * Math.PI * 2, v = j / 6 * Math.PI - Math.PI / 2; return [x + a * Math.cos(v) * Math.cos(u), y + b * Math.sin(v), z - c * Math.cos(v) * Math.sin(u)]; }; for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), m); return this; }
  // 앞뒤로 늘어선 단면을 잇는다. S: [x, [[y, z], ... 밑에서 지붕 가운데까지]], mat(칸, 줄, 옆): 옆은 -1 왼쪽, 1 오른쪽, 0 앞뒤 끝
  loft(S, mat) {
    const n = S[0][1].length, P = (i, k, s) => [S[i][0], S[i][1][k][0], S[i][1][k][1] * s], end = S.length - 1;
    for (let i = 0; i < end; i++) for (let k = 0; k < n - 1; k++) sides(s => { const m = mat(i, k, s); if (!m) return; const a = P(i, k, s), b = P(i + 1, k, s), c = P(i + 1, k + 1, s), d = P(i, k + 1, s); s > 0 ? this.quad(a, b, c, d, m) : this.quad(b, a, d, c, m); });
    for (let k = 0; k < n - 1; k++) { this.quad(P(end, k, 1), P(end, k, -1), P(end, k + 1, -1), P(end, k + 1, 1), mat(end, k, 0)); this.quad(P(0, k, -1), P(0, k, 1), P(0, k + 1, 1), P(0, k + 1, -1), mat(-1, k, 0)); } return this;
  }
  done(crease = .72) {
    const N = new Map(), F = this.t.map(([a, b, c, m]) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); return { n, l, e: n.map(q => q / (l || 1)) }; }), key = p => p.map(v => Math.round(v * 500)).join(), T = this.t.filter((t, i) => F[i].l > 1e-7), G = F.filter(f => f.l > 1e-7);
    T.forEach((t, i) => { for (let j = 0; j < 3; j++) { const k = key(t[j]); N.has(k) ? N.get(k).push(i) : N.set(k, [i]); } }); const p = [], n = [], c = [], w = [];
    T.forEach((t, i) => { for (let j = 0; j < 3; j++) { const s = [0, 0, 0]; for (const q of N.get(key(t[j]))) { const e = G[q].e, d = e[0] * G[i].e[0] + e[1] * G[i].e[1] + e[2] * G[i].e[2]; if (d > crease) for (let a = 0; a < 3; a++) s[a] += G[q].n[a]; } const l = Math.hypot(...s) || 1; p.push(...t[j]); n.push(s[0] / l, s[1] / l, s[2] / l); c.push(...t[3]); w.push(...(t[4] || [0, 0])); } });
    const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', p, 3], ['normal', n, 3], ['aP', c, 4], ['aW', w, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); return g;
  }
}
// l 앞뒤 끝까지의 거리, belt 허리선(보닛과 트렁크 포함), roof 지붕선, w 위에서 본 반폭, sill 밑선, top 지붕 폭의 비율, drop 지붕에서 옆 유리 위끝까지, glass 옆 유리의 앞뒤 끝, post 창 사이 기둥, seam 문틈, wind 앞유리와 뒷유리의 [시작, 끝], wheel [앞뒤 자리, 반지름]
const SPEC = {
  sedan: { l: 2.42, belt: [[-2.42, .82], [-2.30, .95], [-1.9, 1.02], [0, .97], [.95, .93], [1.7, .84], [2.2, .76], [2.42, .66]], roof: [[-1.95, 1.02], [-1.15, 1.38], [-.45, 1.46], [.20, 1.43], [1.08, .945]], w: [[-2.42, .70], [-2.30, .84], [-1.9, .91], [0, .93], [1.7, .92], [2.2, .84], [2.42, .66]], sill: [[-2.42, .40], [-2.25, .24], [2.2, .20], [2.42, .30]], top: .74, drop: .075, glass: [-1.62, .72], post: [[-.44, -.36], [-1.24, -1.18]], seam: [.90, -.40, -1.32], wind: [[.20, 1.08], [-1.95, -1.15]], wheel: [[1.45, -1.42], .335] },
  hatch: { l: 1.80, belt: [[-1.80, .88], [-1.72, 1.02], [0, .98], [.95, .94], [1.45, .86], [1.80, .70]], roof: [[-1.76, 1.02], [-1.50, 1.46], [-.6, 1.55], [.35, 1.52], [1.12, .95]], w: [[-1.80, .68], [-1.70, .77], [0, .80], [1.35, .78], [1.80, .56]], sill: [[-1.80, .38], [-1.66, .24], [1.62, .22], [1.80, .32]], top: .80, drop: .08, glass: [-1.42, .80], post: [[-.36, -.28], [-1.06, -.98]], seam: [.82, -.32, -1.02], wind: [[.35, 1.12], [-1.76, -1.50]], wheel: [[1.20, -1.20], .29] },
  suv: { l: 2.36, belt: [[-2.36, .96], [-2.26, 1.12], [0, 1.08], [.95, 1.06], [1.7, .98], [2.15, .92], [2.36, .80]], roof: [[-2.30, 1.13], [-1.92, 1.60], [-1.0, 1.69], [.15, 1.67], [1.00, 1.07]], w: [[-2.36, .74], [-2.24, .88], [0, .95], [1.7, .93], [2.15, .86], [2.36, .64]], sill: [[-2.36, .44], [-2.2, .30], [2.15, .28], [2.36, .38]], top: .78, drop: .085, glass: [-1.94, .66], post: [[-.44, -.35], [-1.30, -1.21]], seam: [.88, -.40, -1.36], wind: [[.15, 1.00], [-2.30, -1.92]], wheel: [[1.42, -1.38], .37] },
  van: { l: 2.58, belt: [[-2.58, .98], [-2.48, 1.10], [0, 1.06], [1.3, 1.02], [2.0, .92], [2.40, .86], [2.58, .76]], roof: [[-2.52, 1.11], [-2.28, 1.70], [-1.2, 1.79], [.45, 1.76], [1.42, 1.02]], w: [[-2.58, .80], [-2.46, .93], [0, .99], [1.8, .96], [2.35, .86], [2.58, .66]], sill: [[-2.58, .40], [-2.4, .26], [2.35, .24], [2.58, .34]], top: .82, drop: .10, glass: [-2.24, 1.06], post: [[-.02, .07], [-1.12, -1.03]], seam: [1.16, .02, -1.10], wind: [[.45, 1.42], [-2.52, -2.28]], wheel: [[1.60, -1.50], .345] },
  bus: { l: 5.45, belt: [[-5.45, 1.18], [5.45, 1.18]], roof: [[-5.45, 2.95], [-5.2, 3.10], [5.1, 3.10], [5.45, 2.96]], w: [[-5.45, 1.14], [-5.33, 1.235], [5.25, 1.245], [5.45, 1.10]], sill: [[-5.45, .40], [-5.2, .30], [5.2, .30], [5.45, .34]], top: .965, drop: .52, glass: [-4.9, 5.32], step: 1.45, door: [[3.55, 4.75], [-.65, .75]], wheel: [[2.75, -3.05], .48], big: true, sign: [1.0, .62, .12, 6] },
  coach: { l: 6.0, belt: [[-6, 1.62], [6, 1.50]], roof: [[-6, 3.28], [-5.7, 3.46], [5.3, 3.46], [6, 3.22]], w: [[-6, 1.14], [-5.86, 1.235], [5.72, 1.245], [6, 1.02]], sill: [[-6, .46], [-5.7, .32], [5.7, .32], [6, .38]], top: .96, drop: .46, glass: [-5.4, 5.78], step: 1.75, door: [[4.72, 5.55]], wheel: [[3.55, -2.75], .50], big: true, sign: [.70, .72, .74, 5] }
};
const SIZE = { sedan: [2.42, .93, .97, 1.46, -1.55, .72, .69], hatch: [1.80, .80, .98, 1.55, -1.62, .80, .64], suv: [2.36, .95, 1.08, 1.69, -2.10, .60, .74], van: [2.58, .99, 1.06, 1.79, -2.40, .95, .81], minitruck: [2.55, .87, .78, 1.97, .85, 2.35, .78], truck: [3.75, 1.20, 1.00, 3.25, -3.7, 1.75, 1.20], bus: [5.45, 1.24, 1.6, 3.10, -5.4, 5.4, 1.22], coach: [6.0, 1.24, 1.8, 3.46, -5.95, 5.9, 1.22], bike: [.98, .34, .80, 1.66, -.45, .25, .24] }, base = k => k === 'taxi' ? 'sedan' : k;      // 앞뒤 반길이, 반폭, 차체 높이, 지붕 높이, 지붕의 뒤와 앞, 지붕의 반폭. 그림자와 먼 모양에 쓴다
// 바퀴 한 짝과 바퀴집
function wheel(M, x, r, z, s, fine, arch = true) {
  const w = [x, r], n = fine ? 22 : 10; if (arch) M.disc(x, r + .02, r * 1.20, s * (z - .10), s * (z + .004), fine ? 22 : 10, BLACK); M.disc(x, r, r, s * (z - .20), s * (z + .018), n, BLACK, w);
  if (!fine) { M.disc(x, r, r * .62, s * z, s * (z + .024), 8, RIM, w); return; } M.disc(x, r, r * .70, s * z, s * (z + .022), 20, [.10, .10, .11, 8], w); M.disc(x, r, r * .17, s * z, s * (z + .034), 8, RIM, w);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), q = z + .030, P = (u, v) => [x + c * u - d * v, r + d * u + c * v, s * q], A = [P(r * .1, -r * .10), P(r * .68, -r * .075), P(r * .68, r * .075), P(r * .1, r * .10)]; s > 0 ? M.quad(...A, RIM, w) : M.quad(A[3], A[2], A[1], A[0], RIM, w); }
}
const section = (s, x) => { const yb = at(s.sill, x), ys = at(s.belt, x), W = at(s.w, x), top = Math.max(...s.roof.map(p => p[1])), cab = x > s.roof[0][0] - 1e-4 && x < s.roof.at(-1)[0] + 1e-4, yr = cab ? Math.max(ys + .025, at(s.roof, x)) : ys + .025, t = clamp((yr - ys) / (top - ys), 0, 1), g = W * mix(.90, s.top, t), y5 = ys + .008, y6 = Math.max(y5 + .004, yr - s.drop * mix(.3, 1, t)), e = s.big ? .035 : .05; return [[yb, W * (s.big ? .97 : .90)], [yb + .10, W * .975], [mix(yb, ys, .52), W], [mix(yb, ys, .82), W * .985], [ys, W * (s.big ? .995 : .935)], [y5, W * (s.big ? .985 : .90)], [y6, g], [yr - .022 * t - .006, g - e], [yr, g * .55], [yr + .012, 0]]; };
function carBody(kind, fine) {
  const s = SPEC[base(kind)], M = new Mold(), E = .012, X = new Set([...s.belt, ...s.roof, ...s.w, ...s.sill].map(p => p[0]).concat(s.glass, [-s.l + .26, s.l - .36])); let cut = () => false, post = () => false;
  if (fine && s.seam) { for (const x of s.seam) { X.add(x); X.add(x + E); } cut = x => s.seam.some(q => x > q && x < q + E); }
  if (s.post) { for (const p of s.post) p.forEach(x => X.add(x)); post = x => s.post.some(p => x > p[0] && x < p[1]); }
  if (s.step) { for (let x = s.glass[0] + s.step; x < s.glass[1] - .5; x += s.step) { X.add(x); X.add(x + .07); } post = x => { const q = (x - s.glass[0]) % s.step; return x > s.glass[0] + s.step - .01 && q < .07; }; for (const d of s.door) [d[0], d[0] + .05, (d[0] + d[1]) / 2 - .025, (d[0] + d[1]) / 2 + .025, d[1] - .05, d[1]].forEach(x => X.add(x)); }
  let S = [...X].filter(x => Math.abs(x) <= s.l + 1e-6).sort((a, b) => a - b); S = S.filter((x, i) => !i || x - S[i - 1] > .006); if (fine && !s.big) S = S.flatMap((x, i) => { const y = S[i + 1] ?? x, n = Math.max(1, Math.ceil((y - x) / .17)); return Array.from({ length: n }, (_, j) => x + (y - x) * j / n); }); const glass = s.big ? CABIN : GLASS, end = S.length - 1;
  M.loft(S.map(x => [x, section(s, x)]), (i, k, side) => {
    if (s.big) {
      if (!side) return i < 0 ? (k === 5 ? glass : k === 2 ? TAIL : k === 0 ? GREY : BODY) : k === 5 || k === 3 || k === 4 ? glass : k === 6 ? s.sign : k === 0 ? GREY : BODY; const x = (S[i] + S[i + 1]) / 2, d = side > 0 && s.door.find(d => x > d[0] && x < d[1]);
      if (d && k < 6) return k === 0 || x < d[0] + .05 || x > d[1] - .05 || Math.abs(x - (d[0] + d[1]) / 2) < .025 ? BLACK : glass; if (k === 2 && x > s.l - .30) return HEAD; if (k === 2 && x < -s.l + .13) return TAIL; if (k === 5 && x > s.glass[0]) return post(x) ? BLACK : glass; if (k === 5) return i < 2 ? BODY : BODY; return k === 0 ? GREY : BODY;
    }
    if (!side) return i < 0 ? (k === 0 ? GREY : k === 2 ? TAIL : BODY) : k < 2 ? BLACK : BODY; const x = (S[i] + S[i + 1]) / 2, [f, r] = s.wind;
    if (k === 2 && x > s.l - .36) return HEAD; if (k === 2 && x < -s.l + .26) return TAIL; if (k === 0) return GREY; if (k < 5 && cut(x)) return BLACK; if (k === 5 && x > s.glass[0] && x < s.glass[1] + .4) return post(x) || cut(x) ? BLACK : glass; if (k > 6 && (x > f[0] && x < f[1] - .02 || x > r[0] + .02 && x < r[1])) return glass; return BODY;
  });
  const [xs, r] = s.wheel, W = x => at(s.w, x); xs.forEach(x => { const z = Math.max(W(x - r), W(x), W(x + r)); sides(d => wheel(M, x, r, z, d, fine)); });
  if (s.big) { sides(d => { M.box(s.l - .16, s.l + .02, 2.25, 2.62, d * 1.30 - .10, d * 1.30 + .10, BLACK); M.box(s.l - .20, s.l - .10, 2.6, 2.72, d * 1.16 - .14, d * 1.16 + .14, BLACK); }); if (kind === 'bus') { M.box(-3.9, -1.3, 3.08, 3.34, -.85, .85, [.62, .63, .64, 5]); M.box(.4, 2.6, 3.08, 3.26, -.80, .80, [.62, .63, .64, 5]); if (fine) { M.box(4.9, 5.0, 1.55, 1.95, 1.225, 1.252, s.sign); M.box(-.62, .72, 2.62, 2.84, 1.20, 1.232, s.sign); } } if (fine) { M.box(s.l - .02, s.l + .03, .55, .70, -.55, .55, BLACK); M.box(-s.l - .02, -s.l + .02, .75, .92, -.26, .26, [.75, .75, .70, 5]); } }
  else {
    const mx = kind === 'van' ? 1.12 : s.glass[1] - .06; sides(d => { const z = W(mx) + .06, y = at(s.belt, mx) + .06; M.box(mx - .06, mx + .08, y, y + .13, Math.min(d * (z - .09), d * (z + .09)), Math.max(d * (z - .09), d * (z + .09)), BODY); });
    { const y = at(s.belt, s.l), b = at(s.sill, s.l), g = kind === 'suv' || kind === 'van' ? .46 : .38; M.box(s.l - .03, s.l + .006, mix(b, y, .50), mix(b, y, .86), -g, g, BLACK); M.box(s.l - .03, s.l + .010, mix(b, y, .67), mix(b, y, .70), -g, g, RIM.slice(0, 3).concat(5)); }
    if (fine) { const h = at(s.belt, 0) - .13; for (const q of s.seam.slice(1)) sides(d => M.box(q + .06, q + .24, h, h + .028, d * W(q) - .025, d * W(q) + .025, BODY)); { const y = mix(at(s.sill, s.l), at(s.belt, s.l), .30); M.box(s.l - .03, s.l + .014, y - .05, y + .055, -.26, .26, [.75, .75, .70, 5]); } M.box(-s.l - .012, -s.l + .03, .62, .73, -.26, .26, [.75, .75, .70, 5]); if (kind === 'suv') sides(d => M.box(-1.7, .1, 1.68, 1.715, d * .62 - .02, d * .62 + .02, GREY)); }
  }
  if (kind === 'taxi') M.box(-.42, -.20, 1.45, 1.60, -.30, .30, [.95, .80, .45, 6]); return M.done();
}
// 화물차: 앞머리는 단면을 잇고 짐칸은 상자로 만든다
function truckBody(kind, fine) {
  const M = new Mold(), mini = kind === 'minitruck', l = mini ? 2.55 : 3.75, b = mini ? .86 : 1.85, W = mini ? .85 : 1.12, H = mini ? 1.97 : 2.62, ys = mini ? 1.08 : 1.52, r = mini ? .33 : .46, yb = mini ? .34 : .50;
  const s = { l, belt: [[b, ys], [l - .30, ys], [l, ys - .10]], roof: [[b - .01, H - .05], [b + .14, H], [l - .72, H], [l - .10, ys + .02]], w: [[b, W], [l - .22, W], [l, W * .84]], sill: [[b, yb], [l, yb]], top: .90, drop: .16, glass: [b + .32, l - .26] }, X = [b, b + .14, b + .32, b + .34, l - .72, l - .36, l - .26, l - .10, l];
  M.loft(X.map(x => [x, section(s, x)]), (i, k, d) => { if (!d) return i < 0 ? BODY : k < 1 ? GREY : k === 1 ? BLACK : BODY; const x = (X[i] + X[i + 1]) / 2; if (k === 0) return GREY; if (k === 1 && x > l - .26) return HEAD; if (k === 5 && x > b + .33 && x < l - .2) return GLASS; if (k > 6 && x > l - .72 && x < l - .1) return GLASS; if (fine && k < 6 && x > b + .32 && x < b + .34) return BLACK; return BODY; });
  M.box(-l + .05, b + .2, r * 1.2, r * 1.2 + .18, -.42, .42, BLACK); const y = mini ? .78 : 1.02;
  if (mini) { M.box(-l, b - .06, y - .08, y, -W, W, GREY); sides(d => M.box(-l, b - .06, y, y + .36, Math.min(d * W, d * (W - .04)), Math.max(d * W, d * (W - .04)), BODY)); M.box(-l, -l + .04, y, y + .36, -W, W, BODY); M.box(b - .12, b - .06, y, H - .18, -W * .92, W * .92, BODY); M.box(-1.9, -.2, y, y + .62, -.62, .55, [.30, .20, .11, 5]); M.box(-.1, .55, y, y + .42, -.55, .60, [.42, .31, .18, 5]); }
  else { M.box(-l, b - .10, y, 3.25, -1.2, 1.2, [.74, .75, .76, 5]); M.box(-l - .01, -l + .02, y + .05, 3.2, -.02, .02, BLACK); M.box(-l + .02, b - .12, y, y + .07, -1.215, 1.215, [.30, .31, .33, 5]); sides(d => M.box(-1.3, .9, .52, .88, d * 1.08 - .03, d * 1.08 + .03, GREY)); }
  const xs = mini ? [l - .72, -1.35] : [l - .85, -2.15]; xs.forEach((x, i) => sides(d => wheel(M, x, r, i ? W - (mini ? .06 : .02) : W, d, fine, !i)));
  sides(d => { M.box(-l - .02, -l + .03, y - .20, y - .06, d * (W - .20) - .16, d * (W - .20) + .16, TAIL); M.box(l - .30, l - .16, ys + .12, ys + .48, d * (W + .14) - .07, d * (W + .14) + .07, BLACK); }); if (fine) { M.box(l - .01, l + .02, yb + .10, yb + .22, -.26, .26, [.75, .75, .70, 5]); M.box(-l - .025, -l + .02, y - .20, y - .08, -.26, .26, [.75, .75, .70, 5]); } return M.done();
}
function bikeBody(fine) {      // 배달 오토바이와 탄 사람
  const M = new Mold(), CL = [.05, .06, .09, 5], SK = [.45, .28, .19, 5]; sides(d => { for (const x of [.66, -.62]) wheel(M, x, .26, .05, d, fine, false); M.box(-.60, .10, .36, .56, Math.min(0, d * .13), Math.max(0, d * .13), BODY); M.box(.02, .20, .68, .80, d * .30 - .05, d * .30 + .05, BLACK); });
  M.box(-.10, .40, .26, .34, -.17, .17, GREY); M.box(-.62, .02, .56, .74, -.15, .15, BLACK); M.box(.36, .50, .30, .98, -.18, .18, BODY); M.box(.50, .56, .78, .92, -.08, .08, HEAD); M.box(-.70, -.64, .58, .68, -.09, .09, TAIL); M.box(-.98, -.48, .80, 1.24, -.24, .24, [.02, .32, .30, 5]); M.box(.40, .46, .96, 1.06, -.32, .32, BLACK);
  M.ball(-.16, 1.08, 0, .15, .32, .21, CL); M.ball(-.02, 1.52, 0, .145, .15, .135, BODY); M.ball(.07, 1.50, 0, .09, .07, .11, GLASS, 8); sides(d => { M.ball(.12, 1.10, d * .22, .28, .065, .06, CL, 6); M.ball(.06, .76, d * .13, .27, .085, .08, [.03, .035, .05, 5], 6); M.ball(.26, .52, d * .13, .07, .24, .065, [.03, .035, .05, 5], 6); }); return M.done();
}
function block(kind) {      // 먼 차: 상자 몇 개
  const M = new Mold(), [l, w, y, h, a, b, t] = SIZE[base(kind)], big = l > 5; if (kind === 'bike') return bikeBody(false); const lid = kind === 'minitruck' ? BODY : kind === 'truck' ? [.74, .75, .76, 5] : null;
  if (big) { M.box(-l, l, .35, y * .74, -w, w, BODY); M.box(-l + .02, l + .01, y * .74, h - .55, -w - .005, w + .005, CABIN); M.box(-l, l, h - .55, h, -w, w, BODY); } else if (lid) { M.box(-l, kind === 'truck' ? 1.75 : .8, .5, kind === 'truck' ? 3.25 : 1.1, -w, w, lid); const f = kind === 'truck' ? 1.85 : .86, H = kind === 'truck' ? 2.6 : 1.97; M.box(f, l, .45, H * .56, -w * .95, w * .95, BODY); M.box(f + .2, l - .12, H * .56, H - .1, -w * .92, w * .92, GLASS); M.box(f, l - .5, H - .1, H, -w * .9, w * .9, BODY); }
  else { M.box(-l, l, .28, y * .82, -w * .97, w * .97, BODY); M.box(-l + .08, l - .3, y * .82, y, -w * .93, w * .93, BODY); const P = (x, Y, z) => [x, Y, z], x0 = a - .32, x1 = b + .45, u = y, v = h - .05, m = w * .86; sides(d => { const A = P(x0, u, d * m), B = P(x1, u, d * m), C = P(b, v, d * t), D = P(a, v, d * t); d > 0 ? M.quad(A, B, C, D, GLASS) : M.quad(B, A, D, C, GLASS); }); M.quad(P(x1, u, m), P(x1, u, -m), P(b, v, -t), P(b, v, t), GLASS); M.quad(P(x0, u, -m), P(x0, u, m), P(a, v, t), P(a, v, -t), GLASS); M.box(a, b, v, h, -t, t, BODY); if (kind === 'taxi') M.box(-.42, -.20, h, h + .14, -.3, .3, [.95, .80, .45, 6]); }
  const W = kind === 'truck' ? [2.9, -2.15] : kind === 'minitruck' ? [1.83, -1.35] : SPEC[base(kind)].wheel[0], r = big ? .48 : kind === 'truck' ? .46 : .32; for (const x of W) M.box(x - r * .85, x + r * .85, 0, r * 1.5, -w - .01, w + .01, BLACK); const q = big ? .75 : kind === 'truck' ? .75 : .58; sides(d => { M.box(l - .06, l + .02, q, q + .16, d * w * .72 - .2, d * w * .72 + .2, HEAD); M.box(-l - .02, -l + .06, q + .04, q + .2, d * w * .72 - .2, d * w * .72 + .2, TAIL); }); return M.done();
}
const shape = (kind, l) => l === 2 ? block(kind) : kind === 'bike' ? bikeBody(!l) : kind.endsWith('truck') ? truckBody(kind, !l) : carBody(kind, !l);

// ── 재질. aM = 바퀴가 돈 각, 브레이크, 등을 켰는지, 난수
const VERT = 'attribute vec4 aP,aM; attribute vec2 aW; varying vec4 vCp,vCm; varying vec3 vCl;\n', FRAG = 'uniform float uCarLamp; varying vec4 vCp,vCm; varying vec3 vCl;\n';
function dress(m, U) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r); Object.assign(s.uniforms, U); const put = (k, a, b) => { s[k] = s[k].replace(a, () => b); };
    put('vertexShader', 'void main() {', VERT + 'void main() {'); put('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\n vCp=aP; vCm=aM; vCl=position; if(aW.y>0.){ float c=cos(aM.x/aW.y), s=sin(aM.x/aW.y); vec2 q=transformed.xy-aW; transformed.xy=aW+vec2(c*q.x+s*q.y,c*q.y-s*q.x); }');
    put('fragmentShader', 'void main() {', FRAG + 'void main() {'); put('fragmentShader', '#include <color_fragment>', '#include <color_fragment>\n if(vCp.w>.5) diffuseColor.rgb=vCp.rgb; else diffuseColor.rgb*=mix(.80,1.,smoothstep(.2,.7,vCl.y));');
    put('fragmentShader', '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n { float k=vCp.w; roughnessFactor=k<.5?.30:k<1.5?.07:k<2.5?.78:k<4.5?.16:k<6.5?.55:k<7.5?.09:.35; }'); put('fragmentShader', '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=vCp.w<.5?.22:vCp.w>7.5?.7:0.;');
    put('fragmentShader', '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float k=vCp.w, on=uCarLamp*vCm.z; if(k>2.5&&k<3.5) totalEmissiveRadiance+=vec3(1.,.94,.82)*(.10*vCm.z+on*4.); else if(k>3.5&&k<4.5) totalEmissiveRadiance+=vec3(1.,.025,.015)*(.03+on*1.1+vCm.y*2.2); else if(k>5.5&&k<6.5) totalEmissiveRadiance+=vCp.rgb*vCm.z*(.12+uCarLamp*1.5); else if(k>6.5&&k<7.5) totalEmissiveRadiance+=vec3(1.,.88,.68)*on*.17*(.35+.65*smoothstep(1.2,2.9,vCl.y))*(.75+.25*step(.5,fract(vCl.x*.52+vCm.w))); else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uCarLamp*.09; }`);
  }; m.customProgramCacheKey = () => 'cars' + (key ? key() : ''); return m;
}
// 그림자: 그림자 지도에 넣지 않고, 노면에 판을 깔아 해 쪽으로 광선을 쏘아 계산한다. 이미 그늘인 곳에서는 바퀴 밑 어둠만 남는다
function shadeMat(U) {
  const m = new THREE.ShadowMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('void main() {', 'uniform vec3 uCarSun; attribute vec4 aD,aE; varying vec4 vD,vE,vCq; varying vec3 vCs; void main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
      vD=aD; vE=aE; vCs=normalize(uCarSun*mat3(instanceMatrix)); { vec2 o=vCs.y>.01?-vCs.xz/vCs.y*aD.w:vec2(0.); o*=min(1.,30./max(length(o),.01)); vec2 h=aD.xy, a=min(-h,o-h)-.7, b=max(h,o+h)+.7; transformed.xz=mix(a,b,position.xz+.5); transformed.y=.02; vCq=vec4(transformed,distance((instanceMatrix*vec4(0.,0.,0.,1.)).xyz,cameraPosition)); }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uCarSunK,uCarNear; varying vec4 vD,vE,vCq; varying vec3 vCs;
      float carHit(vec3 a, vec3 b){ vec3 q=1./(vCs+vec3(1e-5)), u=(a-vCq.xyz)*q, v=(b-vCq.xyz)*q, n=min(u,v), f=max(u,v); float t0=max(max(n.x,n.y),max(n.z,0.)), t1=min(min(f.x,f.y),f.z), h=smoothstep(0.,.22+t0*.05,t1-t0); return h>=0.?h:0.; } void main() {`)
      .replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `float s=0.; if(uCarSunK>.001&&vCs.y>.01) s=max(carHit(vec3(-vD.x,.24,-vD.y),vec3(vD.x,vD.z,vD.y)),carHit(vec3(vE.x,vD.z*.9,-vE.z),vec3(vE.y,vD.w,vE.z)))*getShadowMask()*uCarSunK*.62;
      vec2 d=abs(vCq.xz)-vD.xy; float ao=.60*smoothstep(.45,-.55,length(max(d,0.))+min(max(d.x,d.y),0.)); gl_FragColor=vec4(0.,0.,0.,(1.-(1.-s)*(1.-ao))*smoothstep(uCarNear,uCarNear*.7,vCq.w));`);
  }; m.customProgramCacheKey = () => 'carshade'; return m;
}
const beamMat = U => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -20, vertexShader: 'varying vec2 vB; varying float vF; void main(){ vB=uv; vec4 p=instanceMatrix*vec4(position,1.); vF=distance(p.xyz,cameraPosition); gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'uniform float uCarLamp,uCarNear; varying vec2 vB; varying float vF; void main(){ float x=vB.x*16., w=abs(vB.y-.5)*6.4, s=.9+x*.15; gl_FragColor=vec4(vec3(1.,.92,.78)*uCarLamp*.16*smoothstep(.1,2.4,x)*exp(-x*.20)*exp(-w*w/(s*s))*smoothstep(16.,12.,x)*smoothstep(uCarNear,uCarNear*.6,vF),1.); }' });
// 불빛: 늘 카메라를 보는 판. 멀어도 최소 크기를 지키고 대신 어두워진다
const flareMat = U => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aX,aY; uniform float uCarPx,uCarHaze; varying vec3 vC; varying vec2 vB; void main(){ vB=uv*2.-1.; vec4 v=viewMatrix*vec4(aX.xyz,1.); float d=length(v.xyz), m=d*uCarPx, r=max(aX.w,m), k=min(1.,aX.w*aX.w/(r*r)+.65); v.xyz-=normalize(v.xyz)*min(.25*aX.w/.4,d*.2); v.xy+=vB*r; vC=aY.rgb*k*exp(-pow(d/uCarHaze,1.5)); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec3 vC; varying vec2 vB; void main(){ float r=length(vB), a=max(0.,1.-r); gl_FragColor=vec4(vC*(a*a*a*.9+smoothstep(.34,.08,r)*1.5),1.); }' });

// ── 고르기. 시각에 따라 다니는 차의 비율
export const flow = h => { const g = (m, w) => Math.exp(-((h - m) ** 2) / w); return Math.min(1, .16 + .5 * (h > 6 && h < 24 ? 1 : .15) + .34 * Math.min(1, g(8.3, 3) + g(18.5, 5))); };
const MIX = { sedan: 5, suv: 4, hatch: 1.2, van: 1, taxi: 1.6, minitruck: 1, truck: .4, bus: .6, bike: .4 }, WIDE = new Set(['bus', 'coach', 'truck']);
// gap: 붐빌 때 한 차로에서 차 사이의 평균 거리[m]   mix: { 종류: 비율 }. 길마다 mix를 따로 줘도 된다. 큰 차는 바깥 차로로만 다닌다
export function traffic(roads, { gap = 34, mix: M = MIX, seed = 5, unit = 1 } = {}) {
  const r = rng(seed), L = []; for (const road of roads) { const len = road.path.reduce((a, p, i, P) => i ? a + Math.hypot(p[0] - P[i - 1][0], p[2] - P[i - 1][2]) : 0, 0) / unit, n = road.lanes ?? 1, g = road.gap ?? gap; for (const way of road.two ? [1, -1] : [1]) for (let l = 0; l < n; l++) { const E = Object.entries(road.mix ?? M).filter(([k]) => !WIDE.has(k) || l === n - 1), T = E.reduce((a, e) => a + e[1], 0), N = Math.max(1, Math.round(len / g)); for (let i = 0; i < N; i++) { let q = r() * T, k = E[0][0]; for (const [a, v] of E) if ((q -= v) <= 0) { k = a; break; } L.push({ kind: k, road, way, lane: l, s: (i + r() * .55) / N * len }); } } } return L;
}
const PAINT = [[.78, .78, .77], [.78, .78, .77], [.70, .71, .72], [.030, .030, .034], [.022, .022, .026], [.20, .21, .23], [.32, .33, .35], [.42, .43, .45], [.05, .09, .20], [.26, .025, .025], [.46, .43, .37], [.06, .11, .10]], TAXI = [[.72, .20, .018], [.72, .20, .018], [.74, .74, .73], [.42, .43, .45]], BUS = [[.028, .13, .46], [.028, .13, .46], [.055, .30, .11], [.46, .035, .028]], COACH = [[.74, .74, .73], [.32, .33, .36], [.10, .18, .40]], TRUCK = [[.76, .76, .75], [.76, .76, .75], [.05, .13, .36], [.42, .43, .45]];
const STEP = 2;
class Road {      // 2m마다 자리를 미리 구하고, 꺾인 곳은 round[m]만큼 둥글린다
  constructor(d, way, unit) {
    const P = way < 0 ? [...d.path].reverse() : d.path, Q = d.loop && P[0] !== P[P.length - 1] ? [...P, P[0]] : P, C = [0]; for (let i = 1; i < Q.length; i++) C.push(C[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][2] - Q[i - 1][2]) / unit); const L = this.L = Math.max(1, C.at(-1)), n = this.n = Math.max(2, Math.ceil(L / STEP)), w = Math.round((d.round ?? 6) / STEP), raw = new Float32Array((n + 1) * 3), T = this.T = new Float32Array((n + 1) * 3); let j = 1;
    for (let i = 0; i <= n; i++) { const s = i / n * L; while (j < Q.length - 1 && C[j] < s) j++; const t = (s - C[j - 1]) / (C[j] - C[j - 1] || 1); for (let k = 0; k < 3; k++) raw[i * 3 + k] = mix(Q[j - 1][k], Q[j][k], t); }
    for (let i = 0; i <= n; i++) { const e = d.loop ? w : Math.min(w, i, n - i); for (let k = 0; k < 3; k++) { let a = 0; for (let q = -e; q <= e; q++) a += raw[(d.loop ? ((i + q) % n + n) % n : i + q) * 3 + k]; T[i * 3 + k] = a / (2 * e + 1); } }
    const m = d.lanes ?? 1, lw = d.lw ?? 3.2; this.d = d; this.way = way; this.loop = d.loop; this.lane = Array.from({ length: m }, (_, i) => ((d.off ?? (d.two ? 0 : -m * lw / 2)) + (i + .5) * lw)); this.unit = unit; this.v = d.speed ?? 12.5; this.Q = Array.from({ length: m }, () => []); this.stops = (d.stops ?? []).map(q => ({ s: way < 0 ? q.back ?? L - q.s : q.s, red: q.red })).sort((a, b) => a.s - b.s);
  }
  at(s, off, o) { const f = (this.loop ? (s % this.L + this.L) % this.L : clamp(s, 0, this.L)) / this.L * this.n, i = Math.min(this.n - 1, Math.floor(f)), t = f - i, k = i * 3, T = this.T, a = this.dir(i), b = this.dir(Math.min(this.n - 1, i + 1)), dx = mix(a[0], b[0], t), dz = mix(a[1], b[1], t), l = (Math.hypot(dx, dz) || 1) / off / this.unit; o[0] = mix(T[k], T[k + 3], t) - dz / l; o[1] = mix(T[k + 1], T[k + 4], t); o[2] = mix(T[k + 2], T[k + 5], t) + dx / l; }
  dir(i) { const k = i * 3, T = this.T, x = T[k + 3] - T[k], z = T[k + 5] - T[k + 2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }
}
export class Cars {
  // near: 바퀴살과 문틈까지 그리는 거리와 먼 모양으로 바꾸는 거리[m]   far: 이보다 멀면 차체를 그리지 않는다(불빛은 남는다)   shade: 그림자와 노면의 전조등 빛을 그리는 거리   haze: 불빛이 흐려지는 거리   keep: 카메라에 이만큼 가까운 차는 숨긴다   unit: 1m가 장면에서 몇 단위인지(1:100이면 .01)   cast: 그림자 지도에도 그린다
  constructor(scene, std, list, { ground, sun, near = [38, 150], far = 4000, shade = 220, haze = 5000, keep = 1.2, unit = 1, cast = false, seed = 3 } = {}) {
    Object.assign(this, { ground, sun, near, far, shade, keep, unit, cast, list, share: 1 }); this.root = new THREE.Group(); scene.add(this.root); const r = this.r = rng(seed), U = this.U = { uCarLamp: { value: 0 }, uCarSun: { value: new THREE.Vector3(.4, .8, .4) }, uCarSunK: { value: 0 }, uCarNear: { value: shade * unit }, uCarPx: { value: .001 }, uCarHaze: { value: haze * unit } }; this.R = new Map();
    list.forEach((c, i) => this.enter(c, i)); const N = Math.max(1, list.length), mat = dress(std({ roughness: .3, metalness: .2 }, {}), U), inst = (g, m, n, order = 0) => { const q = new THREE.InstancedMesh(g, m, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.renderOrder = order; q.count = 0; this.root.add(q); return q; }, attr = (g, k, n) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)), plate = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.sets = {}; for (const k of new Set(list.map(c => c.kind))) { const n = list.filter(c => c.kind === k).length; this.sets[k] = [0, 1, 2].map(l => { const g = shape(k, l); attr(g, 'aM', n); const m = inst(g, mat, n); m.receiveShadow = true; m.castShadow = cast; m.setColorAt(0, new THREE.Color()); m.instanceColor.setUsage(THREE.DynamicDrawUsage); return m; }); }
    const g = plate(); attr(g, 'aD', N); attr(g, 'aE', N); this.sh = inst(g, shadeMat(U), N, 1); this.sh.receiveShadow = true; this.beam = inst(plate(), beamMat(U), N, 2);
    const f = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); attr(f, 'aX', N * 4); attr(f, 'aY', N * 4); f.instanceCount = 0; this.fl = new THREE.Mesh(f, flareMat(U)); this.fl.frustumCulled = false; this.fl.renderOrder = 6; this.root.add(this.fl); this.mx = new Float32Array(16); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.eye = new THREE.Vector3(); this.ball = new THREE.Sphere();
  }
  get lamp() { return this.U.uCarLamp.value; } set lamp(v) { this.U.uCarLamp.value = v; }
  enter(c, i) {
    const r = this.r, pick = a => a[Math.floor(r() * a.length)]; c.kind ??= 'sedan'; c.i = i; c.len = SIZE[base(c.kind)][0] * 2; c.k = (i * .618034) % 1; c.col ??= pick({ taxi: TAXI, bus: BUS, coach: COACH, minitruck: TRUCK, truck: TRUCK }[c.kind] ?? PAINT); c.roll = r() * 9; c.v = 0; c.brake = 0; c.seed = r(); c.at = c.at ? [...c.at] : [0, 0, 0]; c.face ??= 0; c.pitch = 0; c.size = 1; c.fade = 1;
    if (c.road) { let m = this.R.get(c.road); if (!m) this.R.set(c.road, m = {}); c.R = m[c.way ??= 1] ??= new Road(c.road, c.way, this.unit); c.lane = Math.min(c.lane ?? 0, c.R.lane.length - 1); c.s ??= r() * c.R.L; c.v0 = (c.speed ?? c.R.v * (1.06 - .05 * c.lane + .16 * (r() - .5))) * (WIDE.has(c.kind) ? .9 : 1); c.v = c.v0 * .8; c.off = c.R.lane[c.lane] + (r() - .5) * .3; c.R.Q[c.lane].push(c); }
  }
  // 앞차와 빨간불을 보고 빠르기를 정한다
  drive(R, dt) {
    for (const Q of R.Q) {
      let n = 0; for (const c of Q) { c.on = c.k < this.share; if (c.on) n++; } if (!n) continue; Q.sort((a, b) => b.s - a.s); const A = Q.filter(c => c.on); let last = A[A.length - 1];
      for (let i = 0; i < n; i++) {
        const c = A[i], a = i ? A[i - 1] : R.loop && n > 1 ? A[n - 1] : null; let gap = 1e3, vl = c.v0; if (a) { gap = a.s - c.s + (i ? 0 : R.L) - (a.len + c.len) / 2; vl = a.v; }
        for (const q of R.stops) { const d = q.s - c.s - c.len / 2; if (d > -1.2 && d < gap && d < 90) { if (q.red(R.way) && c.v * c.v / 10 < d + 3) { gap = Math.max(.1, d + 1.2); vl = 0; } break; } }
        const want = 2.2 + Math.max(0, c.v * 1.15 + c.v * (c.v - vl) / 4.6), acc = clamp((WIDE.has(c.kind) ? 1.2 : 1.9) * (1 - (c.v / c.v0) ** 4 - (want / Math.max(gap, .3)) ** 2), -7, 3); c.v = Math.max(0, c.v + acc * dt); c.brake += ((acc < -.7 || c.v < .3 ? 1 : 0) - c.brake) * Math.min(1, dt * 9); c.s += c.v * dt; c.roll += c.v * dt;
      }
      for (const c of A) if (c.s > R.L) { if (R.loop) c.s -= R.L; else { c.s = Math.min(0, last.s - last.len / 2 - c.len / 2 - 4 - 8 * this.r()); c.v = Math.min(c.v0, last.s < 40 ? last.v : c.v0); last = c; } }      // 끝까지 간 차는 맨 뒤로
    }
  }
  update(dt, cam) {
    dt = Math.min(dt, .1); const u = this.unit, { mx, fr, pm, U } = this, lit = U.uCarLamp.value > .02; for (const m of this.R.values()) for (const w in m) this.drive(m[w], dt); if (!this.root.visible) return;
    if (this.sun) { const s = this.sun, d = U.uCarSun.value.copy(s.position).sub(s.target.position).normalize(); U.uCarSunK.value = s.visible ? clamp(s.intensity / 1.2, 0, 1) * clamp(d.y * 8, 0, 1) : 0; }
    cam.updateMatrixWorld(); const SPH = this.ball, e = this.eye.setFromMatrixPosition(cam.matrixWorld), ex = e.x, ey = e.y, ez = e.z, zoom = cam.projectionMatrix.elements[5] * .35; U.uCarPx.value = 2.0 / (cam.projectionMatrix.elements[5] * 420); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const k in this.sets) for (const m of this.sets[k]) m.count = 0; let ns = 0, nb = 0, nf = 0; const a = [0, 0, 0], b = [0, 0, 0], FX = this.fl.geometry.attributes.aX.array, FY = this.fl.geometry.attributes.aY.array;
    for (const c of this.list) {
      if (c.hide) continue; let fx, fy, fz;
      if (c.R) { if (!c.on || (c.s < 0 && !c.R.loop)) continue; const w = c.len * .29; c.R.at(c.s + w, c.off, a); c.R.at(c.s - w, c.off, b); if (this.ground) { a[1] = this.ground(a[0], a[2]) ?? a[1]; b[1] = this.ground(b[0], b[2]) ?? b[1]; } c.size = c.R.loop ? 1 : clamp(Math.min(c.s + 1, c.R.L - c.s) / 7, .02, 1); fx = a[0] - b[0]; fy = a[1] - b[1]; fz = a[2] - b[2]; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; for (let k = 0; k < 3; k++) c.at[k] = (a[k] + b[k]) / 2; if (l < c.len * .1 * u) { fx = Math.cos(c.face); fz = -Math.sin(c.face); fy = 0; } c.face = Math.atan2(-fz, fx); }
      else { if (this.ground) c.at[1] = this.ground(c.at[0], c.at[2]) ?? c.at[1]; fx = Math.cos(c.face); fz = -Math.sin(c.face); fy = 0; if (c.pace) { c.roll += c.pace * dt; } }
      const [x, y, z] = c.at, X = x - ex, Y = y - ey, W = z - ez, d = Math.hypot(X, Y, W) / u; if (d < this.keep + (d < 8 ? c.len * .3 : 0)) continue; const S = SIZE[base(c.kind)]; SPH.center.set(x, y + S[3] * .5 * u, z); SPH.radius = (S[0] + 1) * u; if (!this.cast && !fr.intersectsSphere(SPH) && d > 30) continue; const on = c.R || c.lamp || c.pace ? 1 : 0, k = c.size * u, h = Math.hypot(fx, fz) || 1, rx = -fz / h, rz = fx / h, ux = -fy * rz, uy = fx * rz - fz * rx, uz = fy * rx;      // 오른쪽 = 앞 × 위, 위 = 오른쪽 × 앞
      mx[0] = fx * k; mx[1] = fy * k; mx[2] = fz * k; mx[4] = ux * k * (uy < 0 ? -1 : 1); mx[5] = Math.abs(uy) * k; mx[6] = uz * k * (uy < 0 ? -1 : 1); mx[8] = rx * k; mx[9] = 0; mx[10] = rz * k; mx[12] = x; mx[13] = y; mx[14] = z; mx[15] = 1;
      if (d < this.far) { const q = d / zoom, m = this.sets[c.kind][q < this.near[0] ? 0 : q < this.near[1] ? 1 : 2], j = m.count++; m.instanceMatrix.array.set(mx, j * 16); m.instanceColor.array.set(c.col, j * 3); m.geometry.attributes.aM.array.set([c.roll, c.brake, on, c.seed], j * 4); }
      if (d < this.shade) { const G = this.sh.geometry.attributes, j = ns++; this.sh.instanceMatrix.array.set(mx, j * 16); G.aD.array.set([S[0], S[1], S[2], S[3]], j * 4); G.aE.array.set([S[4], S[5], S[6], 0], j * 4); if (lit && on) { const B = this.beam.instanceMatrix.array, e = nb++ * 16, f = S[0] + 8; B.set(mx, e); for (let v = 0; v < 3; v++) { B[e + v] *= 16; B[e + 8 + v] *= 6.4; B[e + 12 + v] += mx[v] * f + mx[4 + v] * .03; } } }
      if (lit && on || c.brake > .5 && d < 400) {      // 보는 쪽의 등만. 멀면 둘을 하나로 합친다
        const g = -(fx * X + fz * W) / (Math.hypot(X, W) || 1), front = g > 0, p = clamp(Math.abs(g) * 1.6 + .05, 0, 1) * (lit ? U.uCarLamp.value : 0); if (front && !lit) continue; const one = d > 260 || c.kind === 'bike', C = front ? [1.35, 1.22, 1.0] : [1.25, .045, .02], br = front ? p : p * .8 + c.brake * .9 * clamp(-g * 2, 0, 1), hy = (S[0] > 5 ? .85 : S[0] > 3 ? .8 : .66) * k, ex2 = (front ? S[0] : -S[0]) * k;
        for (const w of one ? [0] : [-.76, .76]) { const o = nf++ * 4, l = w * S[1] * k; FX[o] = x + fx * ex2 + rx * l + ux * hy; FX[o + 1] = y + fy * ex2 + hy; FX[o + 2] = z + fz * ex2 + rz * l; FX[o + 3] = (front ? .44 : .30) * k; FY[o] = C[0] * br; FY[o + 1] = C[1] * br; FY[o + 2] = C[2] * br; }
      }
    }
    const send = (q, n) => { q.count = n; q.visible = n > 0; if (n) for (const t of [q.instanceMatrix, q.instanceColor, q.geometry.attributes.aM, q.geometry.attributes.aD, q.geometry.attributes.aE]) if (t) { t.clearUpdateRanges(); t.addUpdateRange(0, n * t.itemSize); t.needsUpdate = true; } }; for (const k in this.sets) for (const m of this.sets[k]) send(m, m.count); send(this.sh, ns); send(this.beam, nb);
    this.fl.geometry.instanceCount = nf; this.fl.visible = nf > 0; if (nf) for (const k of ['aX', 'aY']) { const t = this.fl.geometry.attributes[k]; t.clearUpdateRanges(); t.addUpdateRange(0, nf * 4); t.needsUpdate = true; }
  }
  // 차에 부딪히는지(moveKeys의 solid에 쓴다)
  hit(p, pad = .4) { const u = this.unit; for (const c of this.list) { if (c.hide || (c.R && !c.on)) continue; const x = (p.x - c.at[0]) / u, z = (p.z - c.at[2]) / u, S = SIZE[base(c.kind)]; if (Math.abs(x) + Math.abs(z) > 14 || (p.y - c.at[1]) / u > S[3] + pad) continue; const f = Math.cos(c.face), g = -Math.sin(c.face); if (Math.abs(x * f + z * g) < S[0] + pad && Math.abs(z * f - x * g) < S[1] + pad) return true; } return false; }
}

// ── 예전 방식. 달리는 것을 페이지가 직접 정하던 때의 모양, 재질, 그림자, 불빛이다. 새로 만드는 곳에서는 위의 Cars를 쓴다. 단위는 m, 앞은 +x
// type: 0 승용차, 1 승합차, 2 버스, 3 화물차
// ── 칠한 도형. attribute aP = 빛깔(rgb)과 부위 번호 k: 0 차체, 1 유리, 2 타이어·검정, 3 전조등, 4 후미등, 5 화물칸
export const paint = (g, c, k) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, k], i * 4); g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
// 옆모습 pts를 폭 w0(높이 y1 위는 w1)으로 민다
export const slab = (pts, w0, w1, y1 = 1) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }).translate(0, 0, -1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getY(i) > y1 ? w1 : w0)); g.computeVertexNormals(); return g; };
export const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const GL = [.03, .04, .05], BK = [.02, .02, .022], WH = [1, 1, 1], both = f => [-1, 1].forEach(f), tyre = (r, w, seg, x, z) => new THREE.CylinderGeometry(r, r, w, seg).rotateX(Math.PI / 2).translate(x, r, z);
const shell = (u, l) => slab([[-l, .32], [l, .32], [l + .05, .62 + u * .5], [l - .15, .80 + u], [1.0, .98 + u], [-1.7, 1.0 + u], [-l + .05, .95 + u], [-l - .03, .62]], .91, .91), glass = type => type ? [[1.0, 1.26], [.25, 1.72], [-1.75, 1.74], [-2.15, 1.27]] : [[1.0, .97], [.2, 1.43], [-1.0, 1.44], [-1.85, .99]];
const lights = (g, f, b, y, w) => both(s => { g.push(paint(box(f - .06, f + .03, y - .09, y + .09, s * w - .2, s * w + .2), WH, 3)); g.push(paint(box(b - .03, b + .06, y, y + .16, s * w - .2, s * w + .2), [.7, .03, .03], 4)); });
// 멀리서 보는 차. seg: 바퀴의 각수, roof: 버스 지붕의 냉방기
export function car(type, { seg = 14, roof } = {}) {
  const g = [], W = (xs, r, w) => xs.forEach(x => both(s => g.push(paint(tyre(r, .24, seg, x, s * w), BK, 2))));
  if (type < 2) { const u = type ? .28 : 0, l = type ? 2.3 : 2.35; g.push(paint(shell(u, l), WH, 0)); g.push(paint(slab(glass(type), .84, type ? .74 : .68), GL, 1)); g.push(paint(type ? box(-1.7, .2, 1.72, 1.78, -.7, .7) : box(-.95, .15, 1.42, 1.47, -.62, .62), WH, 0)); W([-1.42, 1.42], type ? .36 : .32, .82); lights(g, l + .02, -l, .70 + u * .6, .66); }
  else if (type === 2) { g.push(paint(box(-5.4, 5.4, .45, 3.1, -1.24, 1.24), WH, 0)); g.push(paint(box(-5.0, 5.2, 1.5, 2.6, -1.255, 1.255), GL, 1)); g.push(paint(box(5.35, 5.43, 1.1, 2.8, -1.15, 1.15), GL, 1)); if (roof) g.push(paint(box(-4, 2, 3.1, 3.35, -.9, .9), [.85, .85, .85], 0)); W([-3.4, 3.5], .48, 1.1); lights(g, 5.42, -5.4, .8, .95); }
  else { g.push(paint(box(-3.4, 1.7, .95, 3.2, -1.2, 1.2), [.75, .75, .74], 0)); g.push(paint(slab([[1.9, .5], [3.7, .5], [3.72, 1.3], [3.35, 2.4], [1.9, 2.5]], 1.05, 1.0), WH, 0)); g.push(paint(slab([[3.70, 1.45], [3.42, 2.25], [3.36, 2.25], [3.60, 1.45]], .95, .92), GL, 1)); g.push(paint(box(-3.3, 3.5, .5, .95, -.5, .5), [.03, .03, .03], 2)); W([-2.4, 2.8], .46, 1.0); lights(g, 3.73, -3.4, .75, .85); }
  return mergeGeometries(g);
}
// 가까이서도 보는 차. fine: 거울, 창틀, 둥근 바퀴와 휠까지 만든다. 아니면 바퀴를 상자로 줄인다
export function fineCar(type, fine) {
  const g = [], W = (xs, r, w) => xs.forEach(x => both(s => { g.push(paint(fine ? tyre(r, .24, 14, x, s * w) : box(x - r * .8, x + r * .8, 0, r * 1.5, s * w - .12, s * w + .12), BK, 2)); if (fine) g.push(paint(new THREE.CylinderGeometry(r * .55, r * .55, .26, 8).rotateX(Math.PI / 2).translate(x, r, s * w), [.40, .41, .42], 2)); }));
  if (type < 2) {
    const u = type ? .28 : 0, l = type ? 2.3 : 2.35; g.push(paint(shell(u, l), WH, 0));
    g.push(paint(slab(glass(type), .84, type ? .74 : .68, type ? 1.4 : 1.1), GL, 1)); g.push(paint(type ? box(-1.7, .2, 1.72, 1.78, -.72, .72) : box(-.98, .18, 1.42, 1.47, -.66, .66), WH, 0));
    if (fine) { both(s => { g.push(paint(box(.62, .80, .98 + u, 1.12 + u, s * .98 - .09, s * .98 + .09), WH, 0)); g.push(paint(slab(type ? [[-.62, 1.26], [-.50, 1.26], [-.50, 1.74], [-.62, 1.74]] : [[-.42, .98], [-.30, .98], [-.36, 1.44], [-.48, 1.44]], .85, type ? .75 : .69, type ? 1.4 : 1.1), WH, 0)); }); g.push(paint(box(l - .02, l + .06, .34, .52, -.55, .55), BK, 2)); g.push(paint(box(-l - .05, -l + .02, .55, .68, -.26, .26), [.8, .8, .76], 2)); }
    W([-1.42, 1.42], type ? .36 : .32, .82); lights(g, l + .02, -l, .70 + u * .6, .66);
  } else if (type === 2) { g.push(paint(box(-5.4, 5.4, .45, 3.1, -1.24, 1.24), WH, 0)); g.push(paint(box(-5.0, 5.2, 1.5, 2.6, -1.255, 1.255), GL, 1)); g.push(paint(box(5.35, 5.43, 1.1, 2.8, -1.15, 1.15), GL, 1)); g.push(paint(box(-5.43, -5.35, 1.7, 2.6, -1.0, 1.0), GL, 1)); g.push(paint(box(-3.6, -1.2, 3.1, 3.34, -.9, .9), [.8, .8, .8], 0)); if (fine) { for (let x = -3.4; x < 5; x += 1.7) g.push(paint(box(x - .05, x + .05, 1.45, 2.65, -1.262, 1.262), WH, 0)); } W([-3.4, 3.5], .48, 1.1); lights(g, 5.42, -5.4, .8, .95); }
  else { g.push(paint(box(-3.4, 1.7, .95, 3.2, -1.2, 1.2), [.78, .78, .77], 5)); g.push(paint(slab([[1.9, .5], [3.7, .5], [3.72, 1.3], [3.35, 2.4], [1.9, 2.5]], 1.05, 1.0), WH, 0)); g.push(paint(slab([[3.70, 1.45], [3.42, 2.25], [3.36, 2.25], [3.60, 1.45]], .95, .92), GL, 1)); if (fine) g.push(paint(box(2.2, 3.1, 1.45, 2.1, -1.06, 1.06), GL, 1)); g.push(paint(box(-3.3, 3.5, .5, .95, -.5, .5), BK, 2)); W([-2.4, 2.8], .46, 1.0); lights(g, 3.73, -3.4, .75, .85); }
  return mergeGeometries(g);
}

// ── 재질. patch(shader.js)에 넘길 옵션: PAINTED는 aP를 vP로 넘기고, CAR는 차체를 인스턴스의 빛깔로 칠하고 등을 켠다
export const PAINTED = { vpars: 'attribute vec4 aP; varying vec4 vP;', vert: 'vP=aP;', pars: 'varying vec4 vP;' }, CARGLOSS = { roughness: .32, metalness: .25 };
export const CAR = { ...PAINTED, albedo: 'float k=vP.w; diffuseColor.rgb=(k<.5?diffuseColor.rgb:vec3(1.))*vP.rgb;', emit: 'if(vP.w>2.5) totalEmissiveRadiance+=vP.w<3.5?vec3(1.,.93,.80)*uLamp*4.:vec3(1.,.03,.02)*(.12+uLamp*2.2); else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLamp*.30*(.4+.6*vN0.y*step(0.,vN0.y));' };

// ── 그림자. 그림자 지도는 시각이나 시점이 바뀔 때만 다시 그리므로, 움직이는 차는 여기에 넣지 않는다.
// 대신 차와 같은 행렬을 쓰는 1×1 판을 노면에 깔고 해 쪽으로 광선을 쏘아 계산한다. 이미 그늘인 곳에서는 바퀴 밑 어둠만 남는다
//   at: 정점 셰이더에서 끼워 넣을 자리   lift: 판의 높이   reach: 그림자의 최대 길이   units: 깊이 밀기   ao, dark: 바퀴 밑 어둠과 그림자의 세기
//   near: 이 거리까지만 그린다(안개도 입히지 않는다)   vpars, vert, pars, cut: 노면 밖으로 나간 그림자를 자르는 코드(vP: 차에서 본 자리)
const BOX = [[[-2.35, 2.35, .22, .97, .91], [-1.5, .7, .9, 1.44, .71]], [[-2.32, 2.32, .28, 1.27, .91], [-1.98, .7, 1.2, 1.76, .79]], [[-5.4, 5.4, .40, 3.1, 1.24]], [[-3.4, 1.7, .70, 3.2, 1.2], [1.8, 3.7, .45, 2.45, 1.03]]], f1 = v => v.toFixed(3);
export const uSunK = { value: 0 };      // 햇빛의 세기. 0이면 바퀴 밑 어둠만 그린다
export function carShadow(patch, t, { at = '#include <begin_vertex>', lift = '', reach = '30.', units = -16, ao = '.62', dark = '', near, vpars = '', vert = '', pars = vpars.replace(/attribute[^;]*;/g, ''), cut = '', opt } = {}) {
  const B = BOX[t], hl = Math.max(...B.map(b => Math.max(-b[0], b[1]))), hw = B[0][4], H = Math.max(...B.map(b => b[3])), m = patch(new THREE.ShadowMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: units }), { ...opt, vpars: `${vpars} uniform vec3 uSun; varying vec3 vL,vP; //${t}\n` }), was = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    was(s, r); s.uniforms.uSunK = uSunK;
    s.vertexShader = s.vertexShader.replace(at, `${at}
      vL=normalize(uSun*mat3(instanceMatrix)); ${vert} { vec2 o=vL.y>.01?-vL.xz/vL.y*${f1(H)}:vec2(0.); o*=min(1.,${reach}/max(length(o),.01)); vec2 h=vec2(${f1(hl)},${f1(hw)}), a=min(-h,o-h)-.7, b=max(h,o+h)+.7; transformed.xz=mix(a,b,position.xz+.5); ${lift} vP=transformed; }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uSunK; varying vec3 vL,vP; ${pars}
      float hit(vec3 a, vec3 b){ vec3 q=1./(vL+vec3(1e-5)), u=(a-vP)*q, v=(b-vP)*q, n=min(u,v), f=max(u,v); float t0=max(max(n.x,n.y),max(n.z,0.)), t1=min(min(f.x,f.y),f.z); float h=smoothstep(0.,.22+t0*.05,t1-t0); return h>=0.?h:0.; }
      void main() { ${cut}`).replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `float s=0.; if(uSunK>.001){ ${B.map(b => `s=max(s,hit(vec3(${f1(b[0])},${f1(b[2])},${f1(-b[4])}),vec3(${f1(b[1])},${f1(b[3])},${f1(b[4])})));`).join(' ')} s*=getShadowMask()*uSunK; }
      vec2 d=abs(vP.xz)-vec2(${f1(hl)},${f1(hw)}); float ao=${ao}*smoothstep(.45,-.55,length(max(d,0.))+min(max(d.x,d.y),0.)); gl_FragColor=vec4(0.,0.,0.,(1.-(1.-s${dark})*(1.-ao))${near ? `*smoothstep(${f1(near)},${f1(near * .7)},distance(vW,cameraPosition))` : ''});`);
    if (near) s.fragmentShader = s.fragmentShader.replace('gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);', '');
  }; return m;
}
// 전조등이 노면을 비추는 빛. shadowPlate에 입힌다. k: 세기, near: 이 거리까지만 그린다
export const carBeam = (std, { k = '.17', units = -16, near, opt }) => std({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: units }, { ...opt, vpars: 'varying vec2 vB;', vert: 'vB=uv;', pars: 'varying vec2 vB;', albedo: 'diffuseColor=vec4(0.,0.,0.,1.);', emit: `float x=vB.x*15., w=abs(vB.y-.5)*5.6, sp=.9+x*.14; totalEmissiveRadiance+=vec3(1.,.92,.78)*uLamp*${k}*smoothstep(.2,2.4,x)*exp(-x*.21)*exp(-w*w/(sp*sp))*smoothstep(${f1(near)},${f1(near * .6)},distance(vW,cameraPosition));` });
export const shadowPlate = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// i번째 차의 전조등 둘과 후미등 둘. (x, y)는 지도의 자리, z는 높이, h는 방향, head와 tail은 [빛깔, 반지름]
export function carLights(g, i, type, x, y, z, h, head = [[1.5, 1.35, 1.1], .55], tail = [[1.3, .04, .02], .38]) {
  const f = [2.4, 2.4, 5.5, 3.8][type], hx = Math.cos(h), hy = Math.sin(h); for (let k = 0; k < 4; k++) { const e = k < 2 ? f : -f, l = k % 2 ? .66 : -.66, [c, R] = k < 2 ? head : tail; setGlow(g, i * 4 + k, x + hx * e - hy * l, z, -(y + hy * e + hx * l), ...c, 0, R); }
}
