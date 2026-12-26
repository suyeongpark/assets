import * as THREE from 'three';
import { readPack } from '../../../../shared/stage.js';
import raw from './statue.bin.gz?b64';
// sculpt.py가 담은 형상을 푼다. 값마다 앞 값과의 차이가 바이트로 나뉘어 들어 있다. 화면의 단위는 1 = 1m
const { D, A } = await readPack(raw), CM = .01; export const INFO = D;
function planes(n, k) {                                                  // 줄마다 앞 줄과의 차이(지그재그)를 되돌린다
  const b = A(n), m = b.length / 2, o = new Int32Array(m); for (let i = 0; i < m; i++) { const u = b[i] | b[i + m] << 8; o[i] = (u >>> 1 ^ -(u & 1)) + (i >= k ? o[i - k] : 0); } return o;
}
const u1 = n => { const b = A(n), o = new Uint8Array(b.length); let s = 0; for (let i = 0; i < b.length; i++) o[i] = s = s + b[i] & 255; return o; };
export function geometry(n, extra) {
  const v = planes(n + '_v', 3), nn = planes(n + '_n', 2), P = new Float32Array(v.length), N = new Int16Array(v.length / 3 * 4), G = new THREE.BufferGeometry();
  for (let i = 0; i < v.length; i++) P[i] = (v[i] / 65535 * D.span + D.lo[i % 3]) * CM;
  for (let i = 0; i < nn.length / 2; i++) { let x = nn[i * 2] / 2047, z = nn[i * 2 + 1] / 2047, y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const a = (1 - Math.abs(z)) * (x < 0 ? -1 : 1); z = (1 - Math.abs(x)) * (z < 0 ? -1 : 1); x = a; } const l = 32767 / Math.hypot(x, y, z); N[i * 4] = x * l; N[i * 4 + 1] = y * l; N[i * 4 + 2] = z * l; }
  const c = A(n + '_t'), m = c.length / 3, I = new Uint32Array(m); let top = 0; for (let i = 0; i < m; i++) { const t = I[i] = top - (c[i] | c[i + m] << 8 | c[i + 2 * m] << 16); if (t === top) top++; }
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); G.setIndex(new THREE.BufferAttribute(I, 1));
  if (extra) { const a = u1(n + '_a'), w = u1(n + '_w'), t = new Uint8Array(a.length * 2); for (let i = 0; i < a.length; i++) { t[i * 2] = a[i]; t[i * 2 + 1] = w[i]; } G.setAttribute('aS', new THREE.BufferAttribute(t, 2, true)); }
  return G;
}
// 거리 그림: 겉면까지의 거리(속이 음수). 단면을 칠하고 카메라가 불상 속으로 들어가지 않게 하는 데 쓴다
const [nx, ny, nz] = D.grid.n, g = A('g'), vox = new Uint8Array(g.length); for (let i = 0; i < g.length; i += nx) { let s = 128; for (let x = 0; x < nx; x++) vox[i + x] = s = s + g[i + x] & 255; }
export const gridTex = new THREE.Data3DTexture(vox, nx, ny, nz); Object.assign(gridTex, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true });
export const GRID = { lo: new THREE.Vector3(...D.grid.o).multiplyScalar(CM), size: new THREE.Vector3(nx, ny, nz).multiplyScalar(D.grid.s * CM) };
export function near(p) { const [x, y, z] = [p.x - GRID.lo.x, p.y - GRID.lo.y, p.z - GRID.lo.z].map(v => Math.round(v / (D.grid.s * CM))); return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 1 : (vox[(z * ny + y) * nx + x] - 128) / 127 * .016; }   // m. 1.6cm보다 멀면 늘 .016 이상
