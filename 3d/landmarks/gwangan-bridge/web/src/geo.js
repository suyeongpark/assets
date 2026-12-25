import geo from './geo.json';
import { smooth } from '../../../../shared/noise.js';
// bridge.py가 내보낸 선형, 해안선, 산, 건물 자료. 여기 좌표는 (x, y): x 다리 축, y 광안리 쪽. three에서는 (x, 높이, -y)
export const G = geo;
// 모래사장이 있는 구간은 해안선 대신 모래 안쪽 선을 뭍의 경계로 쓴다
const cutBeach = (L, b) => { const near = p => L.reduce((m, q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return d < m[0] ? [d, i] : m; }, [1e9, 0])[1], i = near(b.sea[0]), j = near(b.sea.at(-1)); return [...L.slice(0, i + 1), ...b.land, ...L.slice(j)]; };
G.coastW = cutBeach(G.coastW, G.beachG); G.coastE = cutBeach(G.coastE, G.beachH);
export const WEST = [...G.coastW, [3600, 5200], [4600, 9500], [-9500, 9500], [-9500, -2700]], EAST = [...G.coastE, [9500, -5200], [9500, 9500], [4800, 9500], [3700, 5100]];
const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
export const onLand = (x, y) => inPoly(WEST, x, y) || inPoly(EAST, x, y);
const segD = (L, x, y) => { let m = 1e9; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], ex = L[i][0] - a, ey = L[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey || 1e-6))), dx = x - a - t * ex, dy = y - b - t * ey, q = dx * dx + dy * dy; if (q < m) m = q; } return Math.sqrt(m); };
export const coastD = (x, y) => Math.min(segD(G.coastW, x, y), segD(G.coastE, x, y)), lineD = segD;
export const hill = (x, y) => { let h = 0; for (const [H, px, py] of G.peaks) { const r = Math.hypot(x - px, y - py) / (H * 1.9 + 90); if (r < 3.2) h = Math.max(h, H * Math.exp(-Math.pow(r, 1.45))); } return h * (1 + .10 * Math.sin(x * .011 + Math.sin(y * .007) * 2) * Math.cos(y * .009)); };
export const roadD = (() => { const P = [...G.path.ne, ...G.path.sw].map(p => [p[1], p[2]]); return (x, y) => { let m = 1e9; for (const p of P) { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < m) m = q; } return Math.sqrt(m); }; })();
// 다리 중앙에서 s만큼 떨어진 지점(+ 북동, - 남서)의 위치, 상현재 높이, 진행각
export const LEN = { ne: G.path.ne.at(-1)[0], sw: G.path.sw.at(-1)[0] };
export function at(s, o = {}) { const P = s >= 0 ? G.path.ne : G.path.sw, d = Math.abs(s), i = Math.min(P.length - 2, Math.floor(d / 12)), t = Math.min(1, d / 12 - i), a = P[i], b = P[i + 1]; o.x = a[1] + (b[1] - a[1]) * t; o.y = a[2] + (b[2] - a[2]) * t; o.z = a[3] + (b[3] - a[3]) * t; o.a = a[4] + (b[4] - a[4]) * t; o.g = (b[3] - a[3]) / 12 * (s >= 0 ? 1 : -1); return o; }
export { smooth };
