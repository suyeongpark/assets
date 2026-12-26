import raw from './city.json?gz';
import { bytes, gunzip } from '../../../../shared/stage.js';
// OpenStreetMap을 줄인 자료(prepare_data.py). 여기 좌표는 모델과 같은 (x, y) m이고 y가 한강 쪽이다. three에서는 (x, 높이, -y)
export const G = JSON.parse(new TextDecoder().decode(await gunzip(bytes(raw))));
export const pts = (a, o = 0) => { const r = []; for (let i = o; i < a.length; i += 2) r.push([a[i] / 10, a[i + 1] / 10]); return r; };
export const YW = -4;                                                          // 한강과 샛강의 수면
export const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
export const WATER = G.water.map(p => pts(p)), ISLES = G.isles.map(p => pts(p));
// 물의 자리를 5m 칸으로 떠 둔다
const E = 4600, N = 1840, wet = (() => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), k = N / 2 / E, f = (P, s) => { g.fillStyle = s; g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x + E) * k, (E - y) * k)); g.fill(); }; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); WATER.forEach(P => f(P, '#fff')); ISLES.forEach(P => f(P, '#000')); const d = g.getImageData(0, 0, N, N).data, r = new Uint8Array(N * N); for (let i = 0; i < r.length; i++) r[i] = d[i * 4] > 100; return r; })();
export const inWater = (x, y) => { const i = Math.floor((x + E) * N / 2 / E), j = Math.floor((E - y) * N / 2 / E); return i >= 0 && j >= 0 && i < N && j < N && wet[j * N + i] === 1; };
// 물가까지 어림한 거리가 d보다 가까운지
export const nearWater = (x, y, d) => { for (let k = 0; k < 8; k++) if (inWater(x + d * Math.cos(k * .785), y + d * Math.sin(k * .785))) return true; return inWater(x, y); };
// 선을 일정한 간격으로 나눈다: [x, y, 방향x, 방향y, 거리]
export function walk(P, step) { const r = []; let d = 0, next = 0; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], dx = P[i][0] - a, dy = P[i][1] - b, L = Math.hypot(dx, dy); if (!L) continue; while (next <= d + L) { const t = (next - d) / L; r.push([a + dx * t, b + dy * t, dx / L, dy / L, next]); next += step; } d += L; } return r; }
// 한강을 건너는 구간(물 위로 300m 넘게)의 노면 높이: 강가에서 솟아 물 위 약 14m
export function bridgeHeights(S, step) { const h = S.map(() => 0), w = S.map(s => inWater(s[0], s[1])), gap = Math.ceil(420 / step); let a = -1, last = -1; const lift = (i, j) => { if ((j - i) * step < 300) return; const up = Math.ceil(170 / step); for (let k = Math.max(0, i - up); k < Math.min(S.length, j + up); k++) { const e = Math.min(i > 2 ? k - i + up : 1e3, j < S.length - 2 ? j + up - k : 1e3) * step / 190, t = Math.max(0, Math.min(1, e)); h[k] = Math.max(h[k], 10 * t * t * (3 - 2 * t)); } }; for (let i = 0; i < S.length; i++) if (w[i]) { if (a >= 0 && i - last > gap) { lift(a, last + 1); a = i; } else if (a < 0) a = i; last = i; } if (a >= 0) lift(a, last + 1); return h; }
// 막힌 곳: 건물 바닥 모양과 높이를 40m 칸마다 모아 둔다
const cells = new Map(), key = (i, j) => i * 4096 + j;
export function block(P, h) { const xs = P.map(p => p[0]), ys = P.map(p => p[1]), b = { P, h }; for (let i = Math.floor(Math.min(...xs) / 40); i <= Math.max(...xs) / 40; i++) for (let j = Math.floor(Math.min(...ys) / 40); j <= Math.max(...ys) / 40; j++) { const k = key(i, j); cells.has(k) ? cells.get(k).push(b) : cells.set(k, [b]); } }
// 앞마당 가운데의 나무 울타리와 분수대
for (const [a, b] of [[-310, -247.5], [-198.5, -132]]) block([[-3.1, a], [3.1, a], [3.1, b], [-3.1, b]], 3.4); block(Array.from({ length: 24 }, (_, i) => [12.9 * Math.cos(i * Math.PI / 12), -223 + 12.9 * Math.sin(i * Math.PI / 12)]), 9);
export const roofAt = (x, y) => { let h = 0; for (const b of cells.get(key(Math.floor(x / 40), Math.floor(y / 40))) || []) if (b.h > h && inPoly(b.P, x, y)) h = b.h; return h; };
export const blocked = (x, y, z) => z < roofAt(x, y);
// 경내의 건물(직접 만든다)과 그 자리에 겹치는 지도 조각
export const OWN = G.own.map(o => ({ ...o, P: pts(o.p) }));
export const isOffice = b => b[2] < -1700 && b[2] > -2900 && b[3] < -1460 && b[3] > -3010;
// 길 위인지: 3m 칸
const roadHash = new Set(); for (const r of G.roads) { if (r[0] > 3 || Math.hypot(r[3], r[4]) > 26000) continue; const w = r[1] / 20 + 1.6; for (const s of walk(pts(r, 3), 3)) for (let e = -w; e <= w; e += 2.5) roadHash.add(Math.round((s[0] + s[3] * e) / 3) * 9000 + Math.round((s[1] - s[2] * e) / 3)); }
export const onRoad = (x, y) => roadHash.has(Math.round(x / 3) * 9000 + Math.round(y / 3));
