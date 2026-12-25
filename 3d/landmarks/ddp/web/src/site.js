import data from '../../data.json';
import site from './site.json';
import { bytes } from '../../../../shared/stage.js';
// ddp.py가 내보낸 자리(땅 높이, 건물 안팎, 나무, 등)와 둘레 자료. 자료의 좌표는 (x, y): x 동쪽, y 북쪽. three에서는 (x, 높이, -y)
export const D = data, G = site;
const [X0, Y0, STEP, NX, NY] = G.grid, un = (s, k) => Float32Array.from(bytes(s), v => v / k - 9), ground = un(G.ground, 16), top = un(G.top, 6), low = un(G.low, 6);
const near = (A, x, y) => { const i = Math.round((x - X0) / STEP), j = Math.round((y - Y0) / STEP); return i < 0 || j < 0 || i >= NX || j >= NY ? null : A[i * NY + j]; };
const soft = (A, x, y) => { const u = Math.min(NX - 1.001, Math.max(0, (x - X0) / STEP)), v = Math.min(NY - 1.001, Math.max(0, (y - Y0) / STEP)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (i, j) => A[i * NY + j]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
export const landY = (x, y) => near(ground, x, y) === null ? -.1 : soft(ground, x, y);
export const roofY = (x, y) => near(top, x, y) ?? -9, underY = (x, y) => near(low, x, y) ?? 32;
export const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
export const edgeD = (P, x, y, open) => { let m = 1e9; for (let i = open ? 1 : 0, j = open ? 0 : P.length - 1; i < P.length; j = i++) { const [a, b] = P[j], ex = P[i][0] - a, ey = P[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey || 1e-6))); m = Math.min(m, (x - a - t * ex) ** 2 + (y - b - t * ey) ** 2); } return Math.sqrt(m); };
export const pairs = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
// 같은 간격으로 나눈 선
export const walk = (L, step) => { const o = []; let rest = 0; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = rest; d < l; d += step) o.push([a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l, Math.atan2(b[1] - a[1], b[0] - a[0])]); rest = (rest + Math.ceil((l - rest) / step) * step - l); if (rest < 0) rest = 0; } return o; };
