import * as THREE from 'three';
import raw from './scene.bin.gz?b64';
import { bytes, gunzip } from '../../../../shared/stage.js';
// baengnokdam.py가 만든 자료를 읽는다. 파이썬 좌표 (x 동, y 북, z 위) -> 화면 (x, z, -y)
const T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array };
const buf = await gunzip(bytes(raw)), HL = new Uint32Array(buf, 0, 1)[0]; export const D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, HL)));
export const A = n => { const [t, o, c] = D[n]; return new T[t](buf, 4 + HL + o, c); }, rows = (n, k) => { const a = A(n), r = []; for (let i = 0; i < a.length; i += k) r.push(a.subarray(i, i + k)); return r; };
export const att = (g, k, a, n, norm = true) => g.setAttribute(k, new THREE.BufferAttribute(a, n, norm));
const undiff = n => { const d = A(n), I = new Uint32Array(d.length); let q = 0; for (let i = 0; i < I.length; i++) { q += d[i]; I[i] = q; } return new THREE.BufferAttribute(I, 1); };
export function surf(n) {
  const { o, s, nv } = D[n], P = [0, 1, 2].map(k => { const d = A(`${n}.p${k}`), r = new Float32Array(nv); let q = 0; for (let i = 0; i < nv; i++) { q = (q + d[i]) & 65535; r[i] = q * s[k] + o[k]; } return r; }), p = new Float32Array(nv * 3), N = A(n + '.n'), m = new Int8Array(nv * 4);
  for (let i = 0; i < nv; i++) { p[i * 3] = P[0][i]; p[i * 3 + 1] = P[2][i]; p[i * 3 + 2] = -P[1][i]; m[i * 4] = N[i * 3]; m[i * 4 + 1] = N[i * 3 + 2]; m[i * 4 + 2] = -N[i * 3 + 1]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 4, true)); g.setIndex(undiff(n + '.i')); return g;
}
export function solid(n) { const nv = D[n], d = A(n + '.d'), p = new Float32Array(nv * 3); for (let k = 0; k < 3; k++) { let q = 0; for (let i = 0; i < nv; i++) { q += d[k * nv + i]; p[i * 3 + (k ? 3 - k : 0)] = (k === 1 ? -q : q) / 100; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(undiff(n + '.i')); return g; }
export function small(n) { const a = A(n + '.p'), p = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { p[i] = a[i]; p[i + 1] = a[i + 2]; p[i + 2] = -a[i + 1]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(A(n + '.i'), 1)); if (D[n + '.c']) att(g, 'aC', A(n + '.c'), 4, false); g.computeVertexNormals(); return g; }
export const tex = (n, w, h) => { const t = new THREE.DataTexture(new Uint8Array(A(n)), w, h, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
const grid = (n, x0, y0, h, w, z0, k) => { const G = A(n), H = G.length / w; return (x, y) => { const u = Math.min(w - 1.001, Math.max(0, (x - x0) / h)), v = Math.min(H - 1.001, Math.max(0, (y - y0) / h)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (i, j) => G[j * w + i] / k + z0; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
const hA = grid('hA', -600, -600, 4, 261, 1400, 50), hB = grid('hB', -2700, -2700, 15, 361, 1400, 30), hC = grid('hC', -37000, -20000, 500, 161, 0, 1);
export const height = (x, y) => Math.abs(x + 80) < 518 && Math.abs(y + 120) < 478 ? hA(x, y) : Math.max(Math.abs(x), Math.abs(y)) < 2690 ? hB(x, y) : hC(x, y);
