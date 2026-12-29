import plan from './plan.json';
import nav from './nav.json';
import C from './city.json';
import roads from './roads.json';
// 모델의 좌표 (x 동쪽, y 북쪽, z 위) = 화면의 (x, z, -y)
export { plan, nav, C };
export const YARD = plan.yard, W = (x, y, h = 0) => [x, h, -y];
export const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
const g = C.grid, q = (i, j) => g.h[Math.max(0, Math.min(160, j)) * g.w + Math.max(0, Math.min(g.w - 1, i))] / 10;
export function hill(x, y) { const a = (x - g.x0) / g.st, b = (y - g.y0) / g.st, i = Math.floor(a), j = Math.floor(b), f = a - i, k = b - j; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - k) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * k; }
export const inYard = (x, y) => x > -64 && x < 98 && y > -1020 && y < 526 && inPoly(YARD, x, y);
export const land = (x, z) => hill(x, -z);
// ── 길. 노면은 광장보다 한 뼘 낮다
export const DROP = .16, ROADS = roads.map(r => ({ ...r, path: r.path.map(([x, y]) => [x, 0, -y]) }));
export const MAIN = ROADS.filter(r => !r.kind), BUS = ROADS.filter(r => r.kind === 'bus'), TAXI = ROADS.filter(r => r.kind === 'taxi');
export const half = r => (r.lanes * (r.lw ?? 3.2)) * (r.two ? 1 : .5) + (r.median ?? 0) / 2;
export const onRoad = (x, y, m = 0) => roads.some(r => { const w = half(r) + m; for (let i = 1; i < r.path.length; i++) { const [a, b] = r.path[i - 1], [c, d] = r.path[i], X = c - a, Y = d - b, t = Math.max(0, Math.min(1, ((x - a) * X + (y - b) * Y) / (X * X + Y * Y))); if (Math.hypot(a + X * t - x, b + Y * t - y) < w) return true; } return false; });
// ── 걸어 다닐 바닥과 벽 (모델 스크립트가 적어 준 nav.json)
const CELL = 8, key = (a, b) => a * 4096 + b, cell = v => Math.floor(v / CELL) + 1024, F = nav.floor.map(([p, z, z1, ax, ay, bx, by]) => { const P = []; for (let i = 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]); const X = P.map(q => q[0]), Y = P.map(q => q[1]); return { P, z, z1, ax, ay, bx, by, b: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }; }), FG = new Map(), WG = new Map();
const put = (M, x0, y0, x1, y1, v) => { for (let i = cell(x0); i <= cell(x1); i++) for (let j = cell(y0); j <= cell(y1); j++) { const k = key(i, j); M.has(k) ? M.get(k).push(v) : M.set(k, [v]); } };
F.forEach(f => put(FG, ...f.b, f)); nav.wall.forEach(w => put(WG, Math.min(w[0], w[2]) - .5, Math.min(w[1], w[3]) - .5, Math.max(w[0], w[2]) + .5, Math.max(w[1], w[3]) + .5, w));
const hOf = (f, x, y) => { if (f.z1 === undefined) return f.z; const X = f.bx - f.ax, Y = f.by - f.ay, t = Math.max(0, Math.min(1, ((x - f.ax) * X + (y - f.ay) * Y) / (X * X + Y * Y))); return f.z + (f.z1 - f.z) * t; };
// 발의 높이 feet에서 디딜 수 있는 가장 높은 바닥. 없으면 null
export function floorAt(x, y, feet, up = .6) {
  let r = null; const L = FG.get(key(cell(x), cell(y))); if (L) for (const f of L) { const b = f.b; if (x < b[0] || x > b[2] || y < b[1] || y > b[3] || !inPoly(f.P, x, y)) continue; const h = hOf(f, x, y); if (h <= feet + up && (r === null || h > r)) r = h; }
  if (!inYard(x, y)) { const h = hill(x, y); if (h <= feet + up + (r === null ? 1e9 : 0) && (r === null || h > r)) r = h; } return r;
}
export function wallHit(x, y, lo, hi, r = .34) {
  const L = WG.get(key(cell(x), cell(y))); if (!L) return false; for (const [a, b, c, d, z0, z1] of L) { if (hi < z0 || lo > z1) continue; const X = c - a, Y = d - b, l = X * X + Y * Y, t = l ? Math.max(0, Math.min(1, ((x - a) * X + (y - b) * Y) / l)) : 0; if (Math.hypot(a + X * t - x, b + Y * t - y) < r) return true; } return false;
}
export const roofz = x => 15.8 + 7.2 * Math.max(0, (x + 71) / 196) ** 1.25;
// 맞이방, 중앙홀, 승강장(건물이나 지붕 밑)에 있는지
export const inHall = (x, y, h) => h > 5.1 && h < roofz(x) + 1.2 && y < -13.5 && y > -95.5 + .0033 * (x - 2) ** 2 && x > -66 && x < 102 && (x - 74.8) * .802 + (y + 13.5) * .598 < .1 && (x > 65 || y < -40);
export const inOld = (x, y, h) => x > 71.6 && x < 93.6 && Math.abs(y - 131) < 10.5 && h < 15 && h > -.5;
// 중앙홀 자리에서 낮은 천장 위로 올라선 곳(지붕). 가운데의 높은 홀과 정면 반달창 안쪽은 빼고 본다
export const above = (x, y, h) => { const u = Math.abs(y - 131); return h > 6.4 && !(Math.abs(x - 81.5) < 6.2 && u < 6.2 && h < 14.4) && !(x > 87 && x < 92.8 && u < 5.2 && h < 12.4); };
export const below = (x, y, h) => h < 4.2 && y > -330 && y < 165 && x > -62 && x < 98 && inYard(x, y);
// 덩어리: 카메라가 벽 속으로 들어가지 않게 한다
const OLD = [[66.5, 94.2], [87.2, 94.2], [87.2, 105.4], [82.4, 105.4], [82.4, 117.9], [84.6, 120], [93.6, 120], [93.6, 142], [84.6, 142], [82.4, 144.1], [82.4, 156.6], [87.2, 156.6], [87.2, 167.8], [66.5, 167.8]], MART = [[-62, 51], [-42, 48], [37.5, 48], [42, 51], [42, 107], [59, 107], [59, 162], [-73, 162], [-73, 180], [-110, 180], [-110, 82], [-76, 82], [-76, 107], [-62, 107]];
const DECK = nav.deck;
export function massHit(x, y, h, feet) {
  if (x > 66 && x < 94 && y > 94 && y < 168 && h < 17 && inPoly(OLD, x, y)) { const u = Math.abs(y - 131); if (x > 71.9 && x < 92.8 && u < 10.1 && h < 6.05 || Math.abs(x - 81.5) < 5.9 && u < 5.9 && h < 14.2 || x > 87 && x < 92.5 && u < 4.8 && h > 7.6 && h < 12 || x > 92 && u < 1.2 && h < 3) return false; return true; }
  if (x > 66.5 && x < 81 && (y > 74 && y < 94.2 && Math.abs(y - 87) > 2.7 || y > 167.8 && y < 212 && Math.abs(y - 183) > 2.7) && h < 7.4) return true; if (x > 66.5 && x < 81 && (y > 74 && y < 94.2 || y > 167.8 && y < 212) && h > 3.6 && h < 7.4) return true;
  if (h > 3.7 && h < 19 && x > -60.4 && x < 65.4 && y > -36 && y < 28.4) return true; if (h < 18 && h > (x < 63 ? 3.7 : -1) && Math.hypot(x - 60, y - 26) < 15.4) return true;
  if (h > 3.7 && h < 21 && x > -111 && x < 60 && y > 47 && y < 181 && inPoly(MART, x, y)) return true;
  if (x > -66 && x < 126 && y < -30 && y > -101) { const z = roofz(x) + .9; if (h > z - .6 && h < z + 1.2 && y > -100.5 + .0033 * (x - 2) ** 2) return true; if (x < 82 && y < -36 && y > -95.4 + .0033 * (x - 2) ** 2 && h > 3.7 && h < 5.9) return true; }
  if (h > 9.6 && h < 11.9 && y > -52 && y < -40 && x < 65 && x > -62 && feet < 10.4) return true;
  if (h < 17 && h > 1) for (const [a, b, z] of DECK) if (Math.abs(a - x) < 8 && Math.abs(b - y) < 8 && Math.hypot(a - x, b - y) < 5.6 && h > z - 1.2 && h < z + .5) return true;
  return false;
}
