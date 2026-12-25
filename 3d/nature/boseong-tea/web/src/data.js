import * as THREE from 'three';
import raw from './data/scene.bin.gz?b64';
import { bytes, gunzip } from '../../../../shared/stage.js';
// boseong_tea.py가 만든 자료를 읽는다. 파이썬 좌표 (x 동, y 북, z 위) -> 화면 (x, z, -y). 높이 0 = 해발 250m
const T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, i4: Int32Array, f4: Float32Array };
const buf = await gunzip(bytes(raw)), HL = new Uint32Array(buf, 0, 1)[0]; export const D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, HL)));
export const A = n => { const [t, o, c] = D[n]; return new T[t](buf, 4 + HL + o, c); };
export const P = (x, y, z) => new THREE.Vector3(x, z, -y), Z0 = 250;
const layer = n => { const [x0, y0, s, w, k] = D.grid[n], d = A(n), h = new Float32Array(d.length), m = d.length / w; for (let j = 0; j < m; j++) { let q = 0; for (let i = 0; i < w; i++) h[j * w + i] = (q += d[j * w + i]) / k; } return { x0, y0, s, w, m, h }; };
export const NEAR = layer('near'), MID = layer('mid'), FAR = layer('far');
// 삼각면 위의 높이: 그려진 땅과 꼭 맞는다
const tri = ({ x0, y0, s, w, m, h }, x, y) => { const u = Math.min(w - 1.001, Math.max(0, (x - x0) / s)), v = Math.min(m - 1.001, Math.max(0, (y - y0) / s)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * w + i, p = h[k], r = h[k + w + 1]; return a >= b ? p + (h[k + 1] - p) * a + (r - h[k + 1]) * b : p + (r - h[k + w]) * a + (h[k + w] - p) * b; };
export const inGrid = ({ x0, y0, s, w, m }, x, y) => x >= x0 && x <= x0 + (w - 1) * s && y >= y0 && y <= y0 + (m - 1) * s;
export const height = (x, y) => inGrid(NEAR, x, y) ? tri(NEAR, x, y) : inGrid(MID, x, y) ? tri(MID, x, y) : Math.max(-Z0, tri(FAR, x, y));
// 이랑: 줄마다 점의 목록 [종류, Float32Array(x, y, ...)]
export const ROWS = (() => { const S = A('rowS'), N = A('rowN'), K = A('rowK'), d = A('rowD'), r = []; let q = 0; for (let i = 0; i < N.length; i++) { const u = K[i] ? 20 : 50, p = new Float32Array(N[i] * 2); let x = S[i * 2], y = S[i * 2 + 1]; p[0] = x / u; p[1] = y / u; for (let k = 1; k < N[i]; k++) { x += d[q++]; y += d[q++]; p[k * 2] = x / u; p[k * 2 + 1] = y / u; } r.push([K[i], p]); } return r; })();
export const way = n => new THREE.CatmullRomCurve3(D.ways[n].p.map(([x, y]) => P(x, y, 0)), false, 'centripetal');
