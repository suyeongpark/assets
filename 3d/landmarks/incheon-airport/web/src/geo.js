import * as THREE from 'three';
import D from '../../data.json';
import site from './site.json';
import { bytes } from '../../../../shared/stage.js';
// 지도에서 줄인 자료(data.json)와 airport.py가 적어 준 자리(site.json). 좌표는 (x, y): y는 활주로를 따라 북서쪽, x는 북동쪽. three에서는 (x, 높이, -y)
export { D, site };
export const F3 = 11.2, BAY = 32.5;      // 출발층 바닥의 높이, 지붕 한 칸의 너비
export const wallY = x => -14 + .0006 * x * x;      // 앞 유리벽의 자리. terminal.py와 같은 식
export const pairs = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
export const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
const boxed = L => L.map(P => ({ P, b: P.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [1e9, -1e9, 1e9, -1e9]) })), within = (L, x, y) => L.some(({ P, b }) => x > b[0] && x < b[1] && y > b[2] && y < b[3] && inPoly(P, x, y));
export const land = D.land.map(pairs), aprons = D.apron.map(pairs); const LAND = boxed(land), APR = boxed(aprons), BLD = boxed(D.bld.map(b => pairs(b.slice(2)))); BLD.forEach((b, i) => b.h = D.bld[i][1]);
export const onLand = (x, y) => within(LAND, x, y), onApron = (x, y) => within(APR, x, y);
// 산: 150m 격자
const H = D.hill, hill = new Uint8Array(await new Response(new Blob([bytes(',' + H.d)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
export { H as HILL }; export const hillAt = (i, j) => hill[j * H.n + i] * H.k;
export const hillH = (x, y) => { const u = (x - H.x) / H.s, v = (y - H.y) / H.s; if (u < 0 || v < 0 || u >= H.n - 1 || v >= H.m - 1) return 0; const i = u | 0, j = v | 0, p = u - i, q = v - j; return (hillAt(i, j) * (1 - p) + hillAt(i + 1, j) * p) * (1 - q) + (hillAt(i, j + 1) * (1 - p) + hillAt(i + 1, j + 1) * p) * q; };
// 고가도로: 가운데 선 [x, y, 높이]. 폭은 바깥으로 17.5, 터미널 쪽으로 19(터미널 앞에서는 유리벽까지)
export const deck = site.deck;
export function onDeck(x, y) { let m = 1e9, z = 0, s = 0; for (let i = 1; i < deck.length; i++) { const a = deck[i - 1], b = deck[i], ux = b[0] - a[0], uy = b[1] - a[1], l = ux * ux + uy * uy, t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / l)), dx = x - a[0] - ux * t, dy = y - a[1] - uy * t, d = dx * dx + dy * dy; if (d < m) { m = d; z = a[2] + (b[2] - a[2]) * t; s = ux * dy - uy * dx > 0 ? 1 : -1; } } return Math.sqrt(m) < (s > 0 ? 17 : 18.4) || Math.abs(x) < 194 && y > wallY(x) && y < 20 ? z : null; }
// 건물의 덩이: 걸을 때와 날 때 막히는 곳. [다각형, 아래, 위]
const strip = (L, k = 1) => { const a = [], b = []; L.forEach(([x, y, w], i) => { const p = L[Math.max(0, i - 1)], q = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l; a.push([(x + nx * (w + 4)) * k, y + ny * (w + 4)]); b.push([(x - nx * (w + 4)) * k, y - ny * (w + 4)]); }); return a.concat(b.reverse()); };
const arc = (r0, r1, a) => { const A = [], n = 24; for (const [r, s] of [[r0, 1], [r1, -1]]) for (let i = 0; i <= n; i++) { const t = (i / n * 2 - 1) * a * s; A.push([-9 + r * Math.sin(t), -3045 + r * Math.cos(t)]); } return A; };
// 앞마당: 지붕이 정원인 주차장, 가운데 통로, 교통센터의 세 덩이. terminal.py의 t2_front와 같은 자리
export const yard = (o => [...o.map(([x, y]) => [x - 7, y]), ...[...o].reverse().map(([x, y]) => [-x - 7, y])])([[233, 112], [170, 100], [72, 87], [40, 115], [38, 170], [0, 172]]).concat([[-240, 118], [-240, 214], [-150, 196], [-45, 186], [31, 186], [136, 196], [226, 214], [226, 118]]);
export const inYard = (x, y) => y > 80 && y < 216 && Math.abs(x) < 245 && inPoly(yard, x, y);
const oval = (x, y, t, a, b) => [...Array(20)].map((_, i) => { const u = a * Math.cos(i * .31416), v = b * Math.sin(i * .31416); return [x + u * Math.cos(t) - v * Math.sin(t), y + u * Math.sin(t) + v * Math.cos(t)]; });
const FRONT = boxed([yard, [[-48, 84], [-7, 92], [34, 84], [10, 200], [-7, 214], [-24, 200]], oval(52, 262, -.43, 46, 13), oval(-52, 262, .43, 46, 13), oval(-7, 280, Math.PI / 2, 33, 15)]); [7.4, 13.8, 14, 14, 17].forEach((h, i) => FRONT[i].h = h);
const MASS = boxed([strip(site.wing), strip(site.wing, -1), site.tip, site.tip.map(p => [-p[0], p[1]]), [[195, -200], [330, -262], [330, 64], [195, 18]], [[-195, -200], [-330, -262], [-330, 64], [-195, 18]], arc(380, 556, 1), [[-464, -1708], [479, -1708], [479, -1654], [-464, -1654]], [[-34, -1025], [10, -1025], [10, -995], [-34, -995]], [[-17, -243], [-1, -243], [-1, -227], [-17, -227]]]); [21, 21, 20, 20, 24, 24, 35, 25, 101, 68].forEach((h, i) => MASS[i].h = h);
export const mass = (x, y, z) => FRONT.some(({ P, b, h }) => z < h && x > b[0] && x < b[1] && y > b[2] && y < b[3] && inPoly(P, x, y)) || MASS.some(({ P, b, h }) => z < h && x > b[0] && x < b[1] && y > b[2] && y < b[3] && inPoly(P, x, y)) || BLD.some(({ P, b, h }) => z < h + 1 && x > b[0] - 1 && x < b[1] + 1 && y > b[2] - 1 && y < b[3] + 1 && inPoly(P, x, y));
export const inBld = (x, y, r = 0) => BLD.some(({ P, b }) => x > b[0] - r && x < b[1] + r && y > b[2] - r && y < b[3] + r && inPoly(P, x, y));
// 지붕의 높이. terminal.py의 roof_z와 같은 식
export const edgeY = x => 44 + .00052 * x * x;
export const roofZ = (x, y) => { const a = Math.min(Math.abs(x), 330) / 330, d = Math.max(0, Math.min(1, (-60 - y) / 132)); let z = 24 + 14.3 * (1 - a * a) ** .8 - 10.5 * (1 - .8 * a * a) * d ** 1.6; if (y > -14) z += 2.2 * ((y + 14) / 60) ** 2; const t = x / BAY - Math.floor(x / BAY); return z + 1.1 * (1 - 2 * Math.abs(t - .5)); };
export const inHall = (x, y) => Math.abs(x) < 194.6 && y > -193 && y < wallY(x);
