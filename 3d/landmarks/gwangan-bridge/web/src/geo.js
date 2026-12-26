import geo from './geo.json';
import shore from './shore.json';
import { smooth, fbm } from '../../../../shared/noise.js';
// bridge.py가 내보낸 선형, 해안선, 산, 건물 자료(geo.json)와 shore.py가 만든 광안리의 자세한 지도(shore.json). 여기 좌표는 (x, y): x 다리 축, y 광안리 쪽. three에서는 (x, 높이, -y)
export const G = geo;
export const pts = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
export const TOWN = { ...shore, coast: pts(shore.coast), green: shore.green.map(pts), lots: shore.lots.map(pts), lanes: shore.lanes.map(pts), trees: pts(shore.trees), roads: Object.fromEntries(Object.entries(shore.roads).map(([k, v]) => [k, pts(v)])) };
const step = L => { const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return D; };
// 꺾은선을 같은 간격의 점 n개로 고쳐 읽는다
export const resample = (L, n) => { const D = step(L); return Array.from({ length: n }, (_, k) => { const d = D.at(-1) * k / (n - 1); let i = 1; while (i < D.length - 1 && D[i] < d) i++; const t = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t]; }); };
export const lengthOf = L => step(L).at(-1);
const soften = (L, n, w) => { const P = resample(L, n); return P.map((_, i) => { const e = Math.min(w, i, n - 1 - i); let x = 0, y = 0; for (let k = -e; k <= e; k++) { x += P[i + k][0]; y += P[i + k][1]; } return [x / (2 * e + 1), y / (2 * e + 1)]; }); };
// 백사장의 물가(SEA)와 산책로 쪽 끝(EDGE). 지도의 톱니 같은 가장자리는 매끈하게 다듬는다
export const SEA = soften(pts(shore.sea), 240, 9), EDGE = soften(soften(pts(shore.land), 300, 9), 300, 6);
// 산책로에 걸친 공원의 가장자리는 6.6m 안쪽으로 물려 사람이 지나갈 길을 남긴다
TOWN.green = TOWN.green.map(P => { if (P.every(p => EDGE.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > 30))) return P; const C = [...P, P[0]]; return resample(C, Math.ceil(lengthOf(C) / 3)).slice(0, -1).map(p => { let m = 1e9, k = 0; EDGE.forEach((q, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < m) { m = d; k = i; } }); const a = EDGE[Math.max(0, k - 1)], b = EDGE[Math.min(EDGE.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], o = (p[0] - EDGE[k][0]) * n[0] + (p[1] - EDGE[k][1]) * n[1]; return o < 6.6 ? [p[0] + n[0] * (6.6 - o), p[1] + n[1] * (6.6 - o)] : p; }); });
// 해안선: 남천항에서 민락동까지는 자세한 것으로 바꾸고, 모래사장이 있는 곳은 모래 안쪽 선을 뭍의 경계로 쓴다
const nearest = (L, p) => L.reduce((m, q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return d < m[0] ? [d, i] : m; }, [1e9, 0])[1];
const cut = (L, a, b, mid) => [...L.slice(0, nearest(L, a) + 1), ...mid, ...L.slice(nearest(L, b))];
G.coastW = cut(cut(G.coastW, TOWN.coast[0], TOWN.coast.at(-1), TOWN.coast), SEA[0], SEA.at(-1), EDGE); G.coastE = cut(G.coastE, G.beachH.sea[0], G.beachH.sea.at(-1), G.beachH.land);
export const WEST = [...G.coastW, [3600, 5200], [4600, 9500], [-9500, 9500], [-9500, -2700]], EAST = [...G.coastE, [9500, -5200], [9500, 9500], [4800, 9500], [3700, 5100]];
// 안팎과 거리는 처음 열 때 수십만 번 묻는다. 긴 선은 높이 띠(inPoly)와 열두 칸 묶음의 상자(lineD)로 나눠 두고 닿을 수 있는 변만 본다. 답은 모든 변을 볼 때와 같다
const BANDS = 128, bands = new WeakMap(), boxes = new WeakMap(), kept = (M, P, f) => { let v = M.get(P); if (!v) M.set(P, v = f(P)); return v; };
const band = P => { let lo = 1e9, hi = -1e9; for (const p of P) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); } const k = BANDS / (hi - lo || 1), B = Array.from({ length: BANDS + 1 }, () => []); for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; for (let n = Math.floor((Math.min(b, d) - lo) * k); n <= (Math.max(b, d) - lo) * k; n++) B[n].push(a, b, c, d); } return { lo, hi, k, B }; };
export const inPoly = (P, x, y) => { const { lo, hi, k, B } = kept(bands, P, band); if (y < lo || y > hi) return false; const E = B[Math.floor((y - lo) * k)]; let r = false; for (let i = 0; i < E.length; i += 4) { const a = E[i], b = E[i + 1], c = E[i + 2], d = E[i + 3]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
export const onLand = (x, y) => inPoly(WEST, x, y) || inPoly(EAST, x, y);
const box12 = L => { const R = []; for (let s = 0; s < L.length - 1; s += 12) { const e = Math.min(s + 12, L.length - 1), b = [1e9, -1e9, 1e9, -1e9]; for (let i = s; i <= e; i++) { const [x, y] = L[i]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); } R.push([s, e, ...b]); } return R; };
export const lineD = (L, x, y) => { let m = 1e9; const run = (s, e) => { for (let i = s + 1; i <= e; i++) { const p = L[i - 1], a = p[0], b = p[1], ex = L[i][0] - a, ey = L[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey || 1e-6))), dx = x - a - t * ex, dy = y - b - t * ey, q = dx * dx + dy * dy; if (q < m) m = q; } };
  if (L.length < 30) run(0, L.length - 1); else for (const [s, e, x0, x1, y0, y1] of kept(boxes, L, box12)) { const u = Math.max(0, x0 - x, x - x1), v = Math.max(0, y0 - y, y - y1); if (u * u + v * v < m) run(s, e); } return Math.sqrt(m); };
export const coastD = (x, y) => Math.min(lineD(G.coastW, x, y), lineD(G.coastE, x, y));
// 자세한 지도로 세우는 시가지(남천동, 광안동, 민락동)인지
export const inTown = (x, y) => x > -1600 && x < 1000 && y > 480 && y < 1450 || x > 780 && x < 1330 && y > 150 && y < 500 && !(x > 1010 && y > 460);
const off = (x, y, a, b, c, d) => Math.hypot(Math.max(0, a - x, x - b), Math.max(0, c - y, y - d)), flat = (x, y) => Math.min(smooth(0, 150, off(x, y, -1700, 990, 400, 1480)), smooth(0, 130, off(x, y, 760, 1345, 100, 470)));      // 그 시가지는 평지다
export const hill = (x, y) => { let h = 0; for (const [H, px, py] of G.peaks) { const r = Math.hypot(x - px, y - py) / (H * 1.9 + 90); if (r < 3.2) h = Math.max(h, H * Math.exp(-Math.pow(r, 1.45))); } return h * (1 + .10 * Math.sin(x * .011 + Math.sin(y * .007) * 2) * Math.cos(y * .009)) * flat(x, y); };
export const roadD = (() => { const P = [...G.path.ne, ...G.path.sw].map(p => [p[1], p[2]]); return (x, y) => { let m = 1e9; for (const p of P) { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < m) m = q; } return Math.sqrt(m); }; })();
// 다리 중앙에서 s만큼 떨어진 지점(+ 북동, - 남서)의 위치, 상현재 높이, 진행각
export const LEN = { ne: G.path.ne.at(-1)[0], sw: G.path.sw.at(-1)[0] };
export function at(s, o = {}) { const P = s >= 0 ? G.path.ne : G.path.sw, d = Math.abs(s), i = Math.min(P.length - 2, Math.floor(d / 12)), t = Math.min(1, d / 12 - i), a = P[i], b = P[i + 1]; o.x = a[1] + (b[1] - a[1]) * t; o.y = a[2] + (b[2] - a[2]) * t; o.z = a[3] + (b[3] - a[3]) * t; o.a = a[4] + (b[4] - a[4]) * t; o.g = (b[3] - a[3]) / 12 * (s >= 0 ? 1 : -1); return o; }

// ── 높이. 뭍은 3m, 산책로와 보도는 그보다 0.18m 높다
export const LAND = 3, WALK = LAND + .18;
const BAY = [...SEA, ...[...EDGE].reverse()], box = SEA.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [1e9, -1e9, 1e9, -1e9]);
// 모래의 높이. d: 물가에서 뭍 쪽으로, e: 산책로에서 바다 쪽으로 떨어진 거리[m]. 물에 잠기는 5m는 수면에 거의 닿게 두어 얇은 물 밑으로 비치고, 물가는 1:9쯤으로 기울고 위로 갈수록 평평하다
export const sandH = (d, e, x, y) => d < 0 ? (d > -5 ? .012 + d * .001 : Math.max(-3, .007 + (d + 5) * .085)) : (1.75 * (1 - Math.exp(-d / 16)) * (1 - smooth(15, 1, e)) + Math.min(2.45, .4 + d * .14) * smooth(15, 1, e)) + (fbm(x * .07 + 9, y * .07 + 5, 3) - .5) * .34 * smooth(9, 20, d) * smooth(0, 5, e);
export const inBay = (x, y) => x > box[0] && x < box[1] && y > box[2] && y < box[3] + 60 && inPoly(BAY, x, y);
export const sandAt = (x, y) => sandH(lineD(SEA, x, y), lineD(EDGE, x, y), x, y);
// 카메라와 물건이 놓이는 바닥. 백사장의 계단과 산책로까지
export const height = (x, y) => { if (inBay(x, y)) { const e = lineD(EDGE, x, y); return e < .85 ? WALK - .42 : sandAt(x, y); } return onLand(x, y) ? Math.max(inTown(x, y) || lineD(EDGE, x, y) < 60 ? WALK : LAND, hill(x, y) * smooth(0, 90, coastD(x, y)) - 16) : 0; };
export { smooth };
