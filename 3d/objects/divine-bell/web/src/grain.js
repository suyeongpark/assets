import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
// 녹과 돌, 흙에 쓰는 얼룩. 주파수마다 제멋대로인 물결을 더해(푸리에 합성) 가까이 봐도 격자무늬가 드러나지 않고 이음매도 없다
const N = 512, S = 9;
function fft(re, im, o, st) {      // 제자리에서 하는 512점 변환
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = o + i * st, c = o + j * st; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; } }
  for (let s = 1; s <= S; s++) { const m = 1 << s, h = m >> 1, w = 2 * Math.PI / m; for (let k = 0; k < h; k++) { const c = Math.cos(w * k), d = Math.sin(w * k); for (let i = k; i < N; i += m) { const a = o + i * st, b = a + h * st, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
}
function field(seed, beta) {      // 두 장을 한 번에: 실수 쪽과 허수 쪽
  const R = rng(seed), re = new Float32Array(N * N), im = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x < N / 2 ? x : x - N, v = y < N / 2 ? y : y - N, f = Math.hypot(u, v); if (f < 1 || f > 210) continue; const a = Math.pow(f + 1.5, -beta) * Math.sqrt(-2 * Math.log(R() + 1e-9)), p = R() * 6.2832; re[y * N + x] = a * Math.cos(p); im[y * N + x] = a * Math.sin(p); }
  for (let y = 0; y < N; y++) fft(re, im, y * N, 1); for (let x = 0; x < N; x++) fft(re, im, x, N); return [re, im];
}
const norm = a => { let s = 0; for (const v of a) s += v * v; s = Math.sqrt(s / a.length); for (let i = 0; i < a.length; i++) a[i] = Math.max(0, Math.min(1, .5 + a[i] / s * .19)); return a; };
const tex = d => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
const [a, b] = field(3, 1.55), [c, d] = field(8, 1.55), H = [a, b, c, d].map(norm), px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) px[i * 4 + k] = H[k][i] * 255;
export const grain = tex(px);
const nd = new Uint8Array(N * N * 4), h = norm(field(21, 1.35)[0]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (i, j) => h[((y + j) & 511) * N + ((x + i) & 511)], u = (p(1, 0) - p(-1, 0)) * 7, v = (p(0, 1) - p(0, -1)) * 7, l = Math.hypot(u, v, 1), i = (y * N + x) * 4; nd[i] = 127.5 - 127.5 * u / l; nd[i + 1] = 127.5 - 127.5 * v / l; nd[i + 2] = 127.5 + 127.5 / l; nd[i + 3] = 255; }
export const grainN = tex(nd);
