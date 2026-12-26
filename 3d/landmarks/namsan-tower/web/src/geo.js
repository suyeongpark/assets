import raw from './scene.bin.gz?b64';
import { readPack } from '../../../../shared/stage.js';
// prepare_data.py가 묶은 자료(OSM, Copernicus DEM)를 읽는다. 지도는 x 동쪽, y 북쪽, 높이는 타워 바닥이 0m. 화면은 (x, 높이, -y)
export const { D, A } = await readPack(raw);
export const NA = D.na, RINGS = A('rings'), NR = RINGS.length, GR = A('ground'), PI2 = Math.PI * 2;
// [점들]의 목록. c: 점마다의 값(2면 x, y / 3이면 높이까지)
export const lines = (k, c = 2) => { const a = A(k), n = A(k + '_n'), s = D[k + '_s'], out = []; let i = 0; for (const m of n) { const L = []; for (let j = 0; j < m; j++, i += c) L.push(c > 2 ? [a[i] / s, a[i + 1] / s, a[i + 2] / 10] : [a[i] / s, a[i + 1] / s]); out.push(L); } return out; };
export const track = k => { const a = A(k), out = []; for (let i = 0; i < a.length; i += 3) out.push([a[i], a[i + 1], a[i + 2]]); return out; };
export const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const h0 = (i, j) => GR[i * NR + j] / 20 - 300;
// 땅의 높이
export function height(x, y) {
  const r = Math.hypot(x, y); let a = Math.atan2(y, x) / PI2; a = (a - Math.floor(a)) * NA; const i = Math.floor(a) % NA, u = a - Math.floor(a), k = (i + 1) % NA; let j = 0, e = NR - 1; if (r >= RINGS[e]) j = e - 1; else while (e - j > 1) { const m = (j + e) >> 1; if (RINGS[m] <= r) j = m; else e = m; }
  const v = Math.min(1, Math.max(0, (r - RINGS[j]) / (RINGS[j + 1] - RINGS[j]))); return (h0(i, j) * (1 - u) + h0(k, j) * u) * (1 - v) + (h0(i, j + 1) * (1 - u) + h0(k, j + 1) * u) * v;
}
export const SITE = D.site;
// 꺾은선을 걸어 온 거리로 읽는다
export class Path {
  constructor(p) { this.p = p; this.s = [0]; for (let i = 1; i < p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], (p[i][2] || 0) - (p[i - 1][2] || 0))); this.L = this.s.at(-1); }
  // 거리 s인 곳: [x, y, 높이, 방향, 기울기]
  at(s) { const S = this.s; let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } const P = this.p[a], Q = this.p[b], t = Math.min(1, Math.max(0, (s - S[a]) / (S[b] - S[a] || 1))), dx = Q[0] - P[0], dy = Q[1] - P[1]; return [P[0] + dx * t, P[1] + dy * t, P[2] + (Q[2] - P[2]) * t, Math.atan2(dy, dx), Math.atan2(Q[2] - P[2], Math.hypot(dx, dy))]; }
}
// ── 정상부에서 걸을 수 있는 바닥: 데크와 광장(0m), 옥상 데크(4.6m), 둥근 본체의 지붕(9.75m), 주차장
const TC = Math.cos(.2653), TS = Math.sin(.2653); export const W = (u, v) => [u * TC - v * TS, u * TS + v * TC];
export const PODIUM = [[-34.6, 8.4], [-34.2, -22.7], [26.4, -22.7], [26.9, -18.2], [32, -18.2], [33.7, 2.2], [24.6, 2.4], [-17, 5.6], [-17, 11], [-24.4, 11]].map(q => W(...q));
export const FLATS = [[SITE[1214950314], 0], [SITE[1214950315], 0], [SITE[1214950320], 0], [SITE[1214950319], 0], [SITE[1214950316], .44], [SITE[1214950313], -6.95], [PODIUM, 4.6]];
export function floor(x, y) { let z = height(x, y); if (Math.abs(x) < 140 && Math.abs(y) < 200) { for (const [P, h] of FLATS) if (h > z && inPoly(P, x, y)) z = h; if (Math.hypot(x, y) < 18) z = 9.75; if (Math.hypot(x + 49.9, y - 51.8) < 6.2) z = Math.max(z, .64); } return z; }
