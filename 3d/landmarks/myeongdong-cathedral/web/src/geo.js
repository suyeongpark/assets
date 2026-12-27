import nav from './nav.json';
import C from './city.json';
import SITE from './site.json';
// 모델의 좌표 (x 정문에서 제단 쪽, y 제단을 보고 왼쪽, z 위) = 화면의 (x, z, -y). 앞마당이 높이 0
export { nav, C, SITE };
export const W = (x, y, h = 0) => [x, h, -y], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
// ── 땅의 높이: 둘레는 25m 격자, 언덕은 1m 격자
const grid = (h, w, n, x0, y0, st, k) => (x, y) => { const a = clamp((x - x0) / st, 0, w - 1.001), b = clamp((y - y0) / st, 0, n - 1.001), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, o = j * w + i; return ((h[o] * (1 - f) + h[o + 1] * f) * (1 - g) + (h[o + w] * (1 - f) + h[o + w + 1] * f) * g) * k; };
const G = C.grid; export const far = grid(G.h, G.w, G.h.length / G.w, G.x0, G.y0, G.st, .1), near = grid(SITE.z, SITE.w, SITE.h, SITE.x0, SITE.y0, 1, .01);
export const BOX = [SITE.x0, SITE.y0, SITE.x0 + SITE.w - 1, SITE.y0 + SITE.h - 1], inSite = (x, y) => x > BOX[0] && x < BOX[2] && y > BOX[1] && y < BOX[3];
export function hill(x, y) { if (inSite(x, y)) return near(x, y); const a = clamp(x, BOX[0], BOX[2]), b = clamp(y, BOX[1], BOX[3]), d = Math.hypot(x - a, y - b); return far(x, y) + (d < 70 ? (near(a, b) - far(a, b)) * (1 - ss(0, 70, d)) : 0); }
export const land = (x, z) => hill(x, -z);
// ── 길. 노면은 보도보다 한 뼘 낮다
export const DROP = .16, ROADS = C.roads.map(r => ({ ...r, path: r.path.map(([x, y]) => [x, 0, -y]) }));
export const half = r => r.lanes * (r.lw ?? 3.2) * (r.two ? 1 : .5);
export const roadAt = (x, y) => { let m = 1e9; for (const r of C.roads) { const w = half(r); for (let i = 1; i < r.path.length; i++) { const [a, b] = r.path[i - 1], [c, d] = r.path[i], X = c - a, Y = d - b, t = clamp(((x - a) * X + (y - b) * Y) / (X * X + Y * Y), 0, 1), q = Math.hypot(a + X * t - x, b + Y * t - y) - w; if (q < m) m = q; } } return m; };      // 가장 가까운 차도의 가장자리까지
export const bed = (x, z) => land(x, z) - DROP;
// ── 걸어 다닐 바닥과 벽 (모델 스크립트가 적어 준 nav.json)
const CELL = 8, key = (a, b) => a * 4096 + b, cell = v => Math.floor(v / CELL) + 1024, F = nav.floor.map(([p, z, z1, ax, ay, bx, by]) => { const P = []; for (let i = 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]); const X = P.map(q => q[0]), Y = P.map(q => q[1]); return { P, z, z1, ax, ay, bx, by, b: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }; }), FG = new Map(), WG = new Map();
const put = (M, x0, y0, x1, y1, v) => { for (let i = cell(x0); i <= cell(x1); i++) for (let j = cell(y0); j <= cell(y1); j++) { const k = key(i, j); M.has(k) ? M.get(k).push(v) : M.set(k, [v]); } };
F.forEach(f => put(FG, ...f.b, f)); nav.wall.forEach(w => put(WG, Math.min(w[0], w[2]) - .5, Math.min(w[1], w[3]) - .5, Math.max(w[0], w[2]) + .5, Math.max(w[1], w[3]) + .5, w));
const hOf = (f, x, y) => { if (f.z1 === undefined) return f.z; const X = f.bx - f.ax, Y = f.by - f.ay; return f.z + (f.z1 - f.z) * clamp(((x - f.ax) * X + (y - f.ay) * Y) / (X * X + Y * Y), 0, 1); };
// 발의 높이 feet에서 디딜 수 있는 가장 높은 바닥
export function floorAt(x, y, feet, up = .6) {
  let r = null; const L = FG.get(key(cell(x), cell(y))); if (L) for (const f of L) { const b = f.b; if (x < b[0] || x > b[2] || y < b[1] || y > b[3] || !inPoly(f.P, x, y)) continue; const h = hOf(f, x, y); if (h <= feet + up && (r === null || h > r)) r = h; }
  const h = hill(x, y); return r === null || h > r && h <= feet + up ? h : r;
}
export function wallHit(x, y, lo, hi, r = .3) {
  const L = WG.get(key(cell(x), cell(y))); if (!L) return false; for (const [a, b, c, d, z0, z1] of L) { if (hi < z0 || lo > z1) continue; const X = c - a, Y = d - b, l = X * X + Y * Y, t = l ? clamp(((x - a) * X + (y - b) * Y) / l, 0, 1) : 0; if (Math.hypot(a + X * t - x, b + Y * t - y) < r) return true; } return false;
}
// ── 성당 안. 신랑, 측랑, 익랑, 제단, 종탑 밑의 현관
export const CEIL = (x, y) => { const a = Math.abs(y); if (x > .1 && x < 10 && a < 2.6) return 8.4; if (x < 9.9) return -1; if (x <= 60.4 && a < 4.35 && (x < 56 || Math.hypot(x - 56, y) < 4.5)) return 17.2; if (x > 41.4 && x < 50.8 && a < 12.75) return 17.2; if (x > 9.9 && x < 58.3 && a < 11.1) return 8.6; return -1; };
export const inside = (x, y, h) => h > .5 && h < CEIL(x, y);
// 카메라가 벽과 볼트 속으로 들어가지 않게 한다. 건물의 바깥 상자 안에 있으면서 방 안이 아니면 막힌 곳
export function mass(x, y, h) {
  const a = Math.abs(y); if (x < -.2 || x > 68 || a > 14 || h < .6) return false; if (h < CEIL(x, y) || Math.abs(x - 5.45) < 2.35 && a < 2.35 && h > 24.6 && h < 29.9) return false;      // 종이 걸린 방
  if (x < 9.9 && a < 5.6) return h < 27 || h < 46 && Math.hypot(x - 5.45, y) < 3.8 - Math.max(0, h - 32) * .22;
  if (x < 9.9) return a < 13 && x > 3 && h < 11.5;
  if (x > 41.2 && x < 51 && a < 13.7) return h < 23.5 - Math.max(0, Math.min(a, Math.abs(x - 46.1))) * .9; if (x < 56 && a < 5.4 || Math.hypot(x - 55.9, y) < 5.6) return h < 23.5 - a * .95; if (x < 61 && a < 12.2) return h < 12.6 - Math.max(0, a - 5) * .4; return Math.hypot(x - 55.9, y) < 11.8 && h < 9.5;
}
