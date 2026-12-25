import { bytes, gunzip } from '../../../../shared/stage.js';
import J from './data/scene.json';
import bin from './data/scene.bin?gz';
// hwaseong.py가 묶어 준 자료. 모형 좌표는 x 동쪽, y 북쪽, z 해발고도이고 화면에서는 (x, z, -y)로 놓는다
const buf = await gunzip(bytes(bin)), T = { f4: Float32Array, i2: Int16Array, u2: Uint16Array, u1: Uint8Array };
export const D = {}; for (const k in J.idx) { const [t, o, n] = J.idx[k]; D[k] = new T[t](buf, o, n); }
export const { facs: FACS, gap: GAP, pond: POND, riv: RIV } = J, [X0, Y0, ML] = J.map;
// 성벽선: 구간마다 점 [x, y, 윗면 높이, 바깥 방향 x, y, 바깥 땅의 높이], 길이 좌표 s
export const SEC = []; { let o = 0; for (const n of D.pathn) { const p = []; let s = 0; for (let i = 0; i < n; i++, o += 6) { const a = D.path.subarray(o, o + 6); if (i) s += Math.hypot(a[0] - p[i - 1].x, a[1] - p[i - 1].y); p.push({ x: a[0], y: a[1], z: a[2], mx: a[3], my: a[4], g: a[5], s }); } SEC.push(p); } }
export function onWall(k, s) { const P = SEC[k]; let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m].s <= s) a = m; else b = m; } const p = P[a], q = P[b], t = Math.min(1, Math.max(0, (s - p.s) / (q.s - p.s))), r = {}; for (const c in p) r[c] = p[c] + (q[c] - p[c]) * t; return r; }
const lerp2 = (A, n, u, v, k) => { u = Math.min(n - 1.001, Math.max(0, u)); v = Math.min(n - 1.001, Math.max(0, v)); const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * n + i; return ((A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + n] * (1 - a) + A[o + n + 1] * a) * b) * k; };
// 땅의 높이: 가운데 2.5km는 5m 눈금, 그 밖은 30m, 250m 눈금
export const height = (x, y) => { const u = (x - X0) / 5, v = (y - Y0) / 5; return u > 0 && v > 0 && u < 512 && v < 512 ? lerp2(D.hgt, 513, u, v, .02) : Math.abs(x) < 3000 && Math.abs(y) < 3000 ? lerp2(D.mid, 201, (x + 3000) / 30, (y + 3000) / 30, .1) : lerp2(D.far, 121, (x + 15000) / 250, (y + 15000) / 250, .2); };
// 성벽 가까이인지: 격자에 점을 나눠 담아 빨리 찾는다. 가장 가까운 점과 바깥 쪽으로의 거리를 돌려준다
const grid = new Map(), key = (x, y) => Math.round(x / 8) * 4096 + Math.round(y / 8); SEC.forEach((P, k) => P.forEach((p, i) => { const c = key(p.x, p.y); grid.has(c) || grid.set(c, []); grid.get(c).push([k, i]); }));
export function wallAt(x, y) { let best = null, d0 = 64; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const [k, i] of grid.get(key(x + a * 8, y + b * 8)) ?? []) { const p = SEC[k][i], d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < d0) { d0 = d; best = [k, p]; } } if (!best) return null; const [k, p] = best, l = Math.hypot(p.mx, p.my); return { k, s: p.s, z: p.z, out: ((x - p.x) * p.mx + (y - p.y) * p.my) / l }; }
export const inGap = (k, s) => GAP.some(([a, b, c]) => a === k && s > b && s < c);
// 시점: 카메라 [x, 높이, y], 바라볼 곳, 도는 빠르기, 좌우로 오가는 각(없으면 한 바퀴 돈다). tour는 성벽을 따라간다
export const VIEWS = {
  '전체': { p: [1376, 270, 498], t: [500, 45, 60], turn: .3, lim: .2 }, '팔달문': { p: [224, 53.2, -885], t: [243, 57.5, -823], turn: .3, lim: .2 }, '장안문': { p: [-38, 62.5, 470], t: [11, 66, 434], turn: .3, lim: .3 },
  '방화수류정과 용연': { p: [421, 58.4, 351], t: [370, 61.5, 291], turn: .25, lim: .3 }, '화홍문': { p: [306, 57.6, 236], t: [324, 59.5, 280], turn: .25, lim: .3 }, '서장대': { p: [-374, 154, -512], t: [-328, 132, -466], turn: .3, lim: .5 },
  '성벽 따라 걷기': { tour: 'walk' }, '성벽 따라 비행': { tour: 'fly' }
};
