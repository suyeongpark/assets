import * as THREE from 'three';
import geo from './geo.json';
import D from '../../data.json';
import { ridged, fbm, smooth } from '../../../../shared/noise.js';
import { bytes } from '../../../../shared/stage.js';
// bridge.py가 내보낸 선형(geo.json)과 지도에서 줄인 땅 자료(data.json). 좌표는 (x, y): x 사장교 축, y 인천항 쪽. three에서는 (x, 높이, -y)
export const G = geo, LAND = 6.5; export { D };
const inflate = async s => new Uint8Array(await new Response(new Blob([bytes(',' + s)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
const H = D.hill, B = D.bed, hill = await inflate(H.d), raw = await inflate(B.d);
const pick = (a, g, x, y, k = 1, o = 0) => { const u = Math.min(g.n - 1.001, Math.max(0, (x - g.x) / g.s)), v = Math.min(g.m - 1.001, Math.max(0, (y - g.y) / g.s)), i = u | 0, j = v | 0, p = u - i, q = v - j, n = j * g.n + i; return ((a[n] * (1 - p) + a[n + 1] * p) * (1 - q) + (a[n + g.n] * (1 - p) + a[n + g.n + 1] * p) * q) * k + o; };
export const hillH = (x, y) => pick(hill, H, x, y, H.k), hillAt = (i, j) => hill[j * H.n + i] * H.k;
const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
const box = D.land.map(P => P.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [1e9, -1e9, 1e9, -1e9]));
export const onLand = (x, y) => D.land.some((P, i) => x > box[i][0] && x < box[i][1] && y > box[i][2] && y < box[i][3] && inPoly(P, x, y));
export const segD = (L, x, y) => { let m = 1e18; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const [a, b] = L[j], ex = L[i][0] - a, ey = L[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey || 1e-6))), dx = x - a - t * ex, dy = y - b - t * ey, q = dx * dx + dy * dy; if (q < m) m = q; } return Math.sqrt(m); };

// ── 바다 밑과 갯벌의 높이: 50m 자료를 25m로 늘리고 갯골을 판다. 갯벌 메시와 바다 셰이더가 같은 값을 쓴다
export const BED = { x: B.x, y: B.y, s: 25, n: (B.n - 1) * 2 + 1, m: (B.m - 1) * 2 + 1 };
export const bed = new Float32Array(BED.n * BED.m); for (let j = 0; j < BED.m; j++) for (let i = 0; i < BED.n; i++) {
  const x = BED.x + i * 25, y = BED.y + j * 25; let h = pick(raw, B, x, y, .1, -12.8);
  if (h > -7 && h < 3) { const w = fbm(x * .0009 + 4, y * .0009 + 7, 3) * 2.2, a = ridged(x * .00062 + w, y * .0011 + w * .6, 4), b = ridged(x * .0021 + 31 + w, y * .0026 + 9, 3), k = smooth(-6.5, -3, h) * smooth(2.9, 1.2, h); h += k * ((fbm(x * .0035, y * .0035, 3) - .5) * 1.1 - 2.3 * smooth(.66, .90, a) - .9 * smooth(.70, .92, b)); }
  bed[j * BED.n + i] = h; }
export const bedH = (x, y) => x < BED.x || y < BED.y || x > BED.x + (BED.n - 1) * 25 || y > BED.y + (BED.m - 1) * 25 ? -12 : pick(bed, BED, x, y);
const half = new Uint16Array(bed.length); for (let i = 0; i < bed.length; i++) half[i] = THREE.DataUtils.toHalfFloat(bed[i]);
export const bedTex = new THREE.DataTexture(half, BED.n, BED.m, THREE.RedFormat, THREE.HalfFloatType); bedTex.minFilter = bedTex.magFilter = THREE.LinearFilter; bedTex.needsUpdate = true;
export const height = (x, y) => onLand(x, y) ? LAND + Math.max(0, hillH(x, y) - 3) : bedH(x, y);

// ── 노선: 원점에서 s만큼 떨어진 곳(+ 송도, - 영종도)의 위치, 노면 높이, 진행각, 기울기
export const [SW, SE] = G.ends;
export function at(s, o = {}) { const P = G.path, u = Math.min(P.length - 1.001, Math.max(0, (s - G.s0) / 10)), i = u | 0, t = u - i, a = P[i], b = P[i + 1]; o.x = a[0] + (b[0] - a[0]) * t; o.y = a[1] + (b[1] - a[1]) * t; o.z = a[2] + (b[2] - a[2]) * t; o.a = a[3] + (b[3] - a[3]) * t; o.g = (b[2] - a[2]) / 10; return o; }
// 노선에서 옆으로 떨어진 거리와 가장 가까운 s
export function nearRoad(x, y) { let m = 1e18, k = 0; for (let i = 0; i < G.path.length; i += 5) { const q = (G.path[i][0] - x) ** 2 + (G.path[i][1] - y) ** 2; if (q < m) { m = q; k = i; } } const p = G.path[k], l = -(x - p[0]) * Math.sin(p[3]) + (y - p[1]) * Math.cos(p[3]); return { d: Math.sqrt(m), lat: l, z: p[2], s: G.s0 + k * 10 }; }
