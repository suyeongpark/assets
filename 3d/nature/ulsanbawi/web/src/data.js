import * as THREE from 'three';
import raw from './scene.bin.gz?b64';
import glb from '../../ulsanbawi.glb?gz';
import { bytes, gunzip, loadGlb } from '../../../../shared/stage.js';
// ulsanbawi.py가 만든 자료를 읽는다. 파이썬 좌표 (x 동, y 북, z 위) -> 화면 (x, z, -y). (읽는 방법은 백록담의 data.js에서 가져와 고침)
const T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array };
const [buf, model] = await Promise.all([gunzip(bytes(raw)), loadGlb(glb, true)]), HL = new Uint32Array(buf, 0, 1)[0]; export const D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, HL))), G = D.grids, MODEL = model;
export const A = n => { const [t, o, c] = D[n]; return new T[t](buf, 4 + HL + o, c); }, rows = (n, k) => { const a = A(n), r = []; for (let i = 0; i < a.length; i += k) r.push(a.subarray(i, i + k)); return r; };
export const att = (g, k, a, n, norm = true) => g.setAttribute(k, new THREE.BufferAttribute(a, n, norm));
export function surf(n) {
  const { o, s, nv } = D[n], P = [0, 1, 2].map(k => { const d = A(`${n}.p${k}`), r = new Float32Array(nv); let q = 0; for (let i = 0; i < nv; i++) { q = (q + d[i]) & 65535; r[i] = q * s[k] + o[k]; } return r; }), p = new Float32Array(nv * 3), N = A(n + '.n'), m = new Int8Array(nv * 4), d = A(n + '.i'), I = new Uint32Array(d.length); let q = 0;
  for (let i = 0; i < nv; i++) { p[i * 3] = P[0][i]; p[i * 3 + 1] = P[2][i]; p[i * 3 + 2] = -P[1][i]; m[i * 4] = N[i]; m[i * 4 + 1] = N[2 * nv + i]; m[i * 4 + 2] = -N[nv + i]; } for (let i = 0; i < I.length; i++) { q += d[i]; I[i] = q; }
  const g = new THREE.BufferGeometry(); att(g, 'position', p, 3, false); att(g, 'normal', m, 4); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// 큰 면을 바둑판 조각으로 나눈다. 꼭짓점은 함께 쓰고 순서만 나누므로, 화면에 들지 않는 조각은 그리지 않는다
export function pieces(g, size) {
  const p = g.attributes.position.array, I = g.index.array, m = new Map(); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, k = Math.floor(p[a] / size) * 4096 + Math.floor(p[a + 2] / size); let l = m.get(k); if (!l) m.set(k, l = []); l.push(I[i], I[i + 1], I[i + 2]); }
  return [...m.values()].map(l => { const q = new THREE.BufferGeometry(), b = new THREE.Box3(), v = new THREE.Vector3(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1)); for (const i of l) b.expandByPoint(v.fromArray(p, i * 3)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); return q; });
}
export function small(n) { const a = A(n + '.p'), p = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { p[i] = a[i]; p[i + 1] = a[i + 2]; p[i + 2] = -a[i + 1]; } const g = new THREE.BufferGeometry(); att(g, 'position', p, 3, false); g.setIndex(new THREE.BufferAttribute(A(n + '.i'), 1)); if (D[n + '.c']) att(g, 'aC', A(n + '.c'), 4, false); g.computeVertexNormals(); return g; }
export const tex = (a, w, h, f = THREE.RedFormat) => { const t = new THREE.DataTexture(a, w, h, f); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
// 격자 자료를 부드럽게 읽는다. g: [x0, y0, 간격, 가로, 세로]
export const lerpGrid = (a, [x0, y0, h, w, H]) => (x, y) => { const u = Math.min(w - 1.001, Math.max(0, (x - x0) / h)), v = Math.min(H - 1.001, Math.max(0, (y - y0) / h)), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * w + i; return (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + w] * (1 - p) + a[k + w + 1] * p) * q; };
const undo = (n, [, , , w], k) => { const d = A(n), r = new Float32Array(d.length); let q = 0; for (let i = 0; i < d.length; i++) { q = (i % w ? q : 0) + d[i]; r[i] = q / k; } return r; };
export const hMid = undo('hM', G.hM, 10), hM = lerpGrid(hMid, G.hM), hN = lerpGrid(undo('hN', G.hN, 20), G.hN), [kx, ky, , kw, kh] = G.hN;
export const ground = (x, y) => x > kx + 8 && x < kx + (kw - 2) * 8 && y > ky + 8 && y < ky + (kh - 2) * 8 ? hN(x, y) : hM(x, y);
export const ab = (x, y) => [x * D.ua[0] + y * D.ua[1], x * D.ub[0] + y * D.ub[1]];
const hR = Float32Array.from(A('hR'), v => v / 20), [ra, rb, rs, rn, rm] = G.hR, CLIMB = rows('climb', 3), TOP = D.top;
// 바위까지 넣은 높이. 계단 위와 정상 전망대는 길의 높이를 쓴다
export function height(x, y) {
  const g = ground(x, y), [a, b] = ab(x, y), i = (a - ra) / rs, j = (b - rb) / rs; if (!(i > 0 && j > 0 && i < rn - 1.01 && j < rm - 1.01)) return g; if (Math.hypot(x - TOP[0], y - TOP[1]) < 5.2) return TOP[2];
  let d = 1.7, z = 0; for (let k = D.krock - 8; k < CLIMB.length; k++) { const c = CLIMB[k], e = Math.hypot(x - c[0], y - c[1]); if (e < d) { d = e; z = c[2]; } } if (z) return z;
  const u = i | 0, v = j | 0, p = i - u, q = j - v, k = u * rm + v; return Math.max(g, (hR[k] * (1 - q) + hR[k + 1] * q) * (1 - p) + (hR[k + rm] * (1 - q) + hR[k + rm + 1] * q) * p);
}
