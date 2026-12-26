import * as THREE from 'three';
import raw from './data/scene.bin.gz?b64';
import { readPack } from '../../../../shared/stage.js';
// boseong_tea.py가 만든 자료를 읽는다. 파이썬 좌표 (x 동, y 북, z 위) -> 화면 (x, z, -y). 높이 0 = 해발 250m
export const { D, A } = await readPack(raw);
export const P = (x, y, z) => new THREE.Vector3(x, z, -y), Z0 = 250;
const layer = n => { const [x0, y0, s, w, k] = D.grid[n], d = A(n), h = new Float32Array(d.length), m = d.length / w; for (let j = 0; j < m; j++) { let q = 0; for (let i = 0; i < w; i++) h[j * w + i] = (q += d[j * w + i]) / k; } return { x0, y0, s, w, m, h }; };
export const NEAR = layer('near'), MID = layer('mid'), FAR = layer('far');
// 삼각면 위의 높이: 그려진 땅과 꼭 맞는다
const tri = ({ x0, y0, s, w, m, h }, x, y) => { const u = Math.min(w - 1.001, Math.max(0, (x - x0) / s)), v = Math.min(m - 1.001, Math.max(0, (y - y0) / s)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * w + i, p = h[k], r = h[k + w + 1]; return a >= b ? p + (h[k + 1] - p) * a + (r - h[k + 1]) * b : p + (r - h[k + w]) * a + (h[k + w] - p) * b; };
export const inGrid = ({ x0, y0, s, w, m }, x, y) => x >= x0 && x <= x0 + (w - 1) * s && y >= y0 && y <= y0 + (m - 1) * s;
export const height = (x, y) => inGrid(NEAR, x, y) ? tri(NEAR, x, y) : inGrid(MID, x, y) ? tri(MID, x, y) : Math.max(-Z0, tri(FAR, x, y));
// 이랑: 줄마다 점의 목록 [종류, Float32Array(x, y, ...)]. 자료에 있는 그대로
export const RAW = (() => { const S = A('rowS'), N = A('rowN'), K = A('rowK'), d = A('rowD'), r = []; let q = 0; for (let i = 0; i < N.length; i++) { const u = K[i] ? 20 : 50, p = new Float32Array(N[i] * 2); let x = S[i * 2], y = S[i * 2 + 1]; p[0] = x / u; p[1] = y / u; for (let k = 1; k < N[i]; k++) { x += d[q++]; y += d[q++]; p[k * 2] = x / u; p[k * 2 + 1] = y / u; } r.push([K[i], p]); } return r; })();
export const way = n => new THREE.CatmullRomCurve3(D.ways[n].p.map(([x, y]) => P(x, y, 0)), false, 'centripetal');
// 자료에는 길을 가로지르는 이랑이 서른 곳쯤 있다. 길 폭에 양옆 .3m를 더한 만큼 끊는다. 끊은 끝도 tea.js가 다른 끝처럼 가늘고 낮게 오므린다.
// [종류, 점, 끊기 전의 줄 번호]. 앞 토막은 제자리에, 나머지 토막은 뒤에 붙인다
export const ROWS = (() => {
  const G = new Map(), key = (x, y) => Math.floor(x / 4) * 4096 + Math.floor(y / 4), more = [];
  for (const n in D.ways) { const c = way(n), l = c.getLength(), r = D.ways[n].w / 2 + .3; for (const p of c.getSpacedPoints(Math.ceil(l / .4))) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = key(p.x + i * 4, -p.z + j * 4); (G.get(k) ?? G.set(k, []).get(k)).push(p.x, -p.z, r); } }
  const on = (x, y) => { const g = G.get(key(x, y)); if (g) for (let i = 0; i < g.length; i += 3) if (Math.hypot(g[i] - x, g[i + 1] - y) < g[i + 2]) return true; return false; };
  const out = RAW.map(([k, p], r) => {
    const bits = []; let q = on(p[0], p[1]) ? null : [p[0], p[1]], hit = !q;
    for (let i = 2; i < p.length; i += 2) { const x = p[i - 2], y = p[i - 1], u = p[i] - x, v = p[i + 1] - y, n = Math.max(1, Math.ceil(Math.hypot(u, v) / .1)); for (let j = 1; j <= n; j++) { const a = x + u * j / n, b = y + v * j / n; if (on(a, b)) { if (q) { bits.push(q); q.push(a, b); q = null; } hit = true; } else if (!q) q = [a, b]; else if (j === n) q.push(a, b); } }
    if (!hit) return [k, p, r]; if (q) bits.push(q); const [a, ...b] = bits.filter(q => { let l = 0; for (let i = 2; i < q.length; i += 2) l += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); return l > 2.5; }).map(q => [k, new Float32Array(q), r]); more.push(...b); return a ?? [k, p, r];
  }); return [...out, ...more];
})();
