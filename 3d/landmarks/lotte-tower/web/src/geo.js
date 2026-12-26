import raw from './city.json?gz';
import { bytes, gunzip } from '../../../../shared/stage.js';
// OpenStreetMap을 줄인 자료(prepare_data.py). 여기 좌표는 (x 동쪽, y 북쪽) m, three에서는 (x, 높이, -y)
export const G = JSON.parse(new TextDecoder().decode(await gunzip(bytes(raw))));
export const pts = (a, o = 0) => { const r = []; for (let i = o; i < a.length; i += 2) r.push([a[i] / 10, a[i + 1] / 10]); return r; };
export const YW = -4.2;                                                          // 호수와 강의 수면
export const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
export const W = { lake: pts(G.water.lake), isle: pts(G.water.isle[0]), isles: G.water.isle.map(p => pts(p)), han: G.water.han.map(p => pts(p)), small: [G.water.tan, G.water.stream, ...G.water.pond].map(p => pts(p)) };
export const inHan = (x, y) => y > 600 && W.han.some(P => inPoly(P, x, y));
export const onIsle = (x, y) => W.isles.some(P => inPoly(P, x, y)), inWater = (x, y) => (Math.abs(x) < 700 && y < 100 && y > -700 && inPoly(W.lake, x, y) && !onIsle(x, y)) || inHan(x, y);
// 선을 일정한 간격으로 나눈다: [x, y, 방향x, 방향y, 거리]
export function walk(P, step) { const r = []; let d = 0, next = 0; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], dx = P[i][0] - a, dy = P[i][1] - b, L = Math.hypot(dx, dy); if (!L) continue; while (next <= d + L) { const t = (next - d) / L; r.push([a + dx * t, b + dy * t, dx / L, dy / L, next]); next += step; } d += L; } return r; }
// 한강을 건너는 구간의 노면 높이: 강가에서 천천히 솟아 물 위 약 12m
export function bridgeHeights(S, step) { const h = S.map(() => 0), wet = S.map(s => inHan(s[0], s[1])); for (let i = 0; i < S.length; i++) { if (!wet[i]) continue; let j = i; while (j < S.length && wet[j]) j++; for (let k = i; k < j; k++) h[k] = 9 * (t => t * t * (3 - 2 * t))(Math.min(1, Math.min(k - i, j - k) * step / 200)); i = j; } return h; }
// 막힌 곳: 건물 바닥 모양과 높이를 40m 칸마다 모아 둔다
const cells = new Map(), key = (i, j) => i * 4096 + j;
export function block(P, h) { const xs = P.map(p => p[0]), ys = P.map(p => p[1]), b = { P, h }; for (let i = Math.floor(Math.min(...xs) / 40); i <= Math.max(...xs) / 40; i++) for (let j = Math.floor(Math.min(...ys) / 40); j <= Math.max(...ys) / 40; j++) { const k = key(i, j); cells.has(k) ? cells.get(k).push(b) : cells.set(k, [b]); } }
export const blocked = (x, y, z) => { const c = cells.get(key(Math.floor(x / 40), Math.floor(y / 40))); return !!c && c.some(b => z < b.h && inPoly(b.P, x, y)); };
// 섬의 길: 누각을 도는 길, 남쪽 둑길, 탑과 회전목마 둘레, 동쪽 집 앞. [점들, 사람 수, 폭]
export const ISLEPATH = [[[[-271, -398], [-270.5, -414], [-265, -428], [-256, -441], [-236, -439], [-222, -437], [-208, -424], [-200, -418], [-198, -404], [-192, -394], [-204, -389], [-216, -386]], 34, 2.2], [[[-262, -486], [-246, -482], [-222, -473.5], [-207, -472], [-188, -461], [-181, -446], [-178, -436], [-160, -431], [-147, -422], [-143, -402], [-141, -388]], 44, 2.6], [[[-204, -390], [-198, -381], [-198, -367], [-211, -361], [-213, -349], [-199, -345], [-194, -354], [-197, -364]], 40, 2.2], [[[-229, -419.2], [-220.5, -435.8]], 9, 2]];
