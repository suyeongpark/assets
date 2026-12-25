import * as THREE from 'three';
import raw from './sea.bin.gz?b64';
import { bytes, gunzip } from '../../../../shared/stage.js';
// dokdo.py가 만든 자료: 물가까지의 거리, 물 깊이, 해조류, 땅의 높이. 파이썬 좌표 (x 동, y 북, z 위) -> 화면 (x, z, -y)
const buf = await gunzip(bytes(raw)), hl = new Uint32Array(buf, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), n = H.n, N = n * n, o = 4 + hl;
const sd = new Uint8Array(buf, o, N), dp = new Uint8Array(buf, o + N, N), wd = new Uint8Array(buf, o + 2 * N, N), hz = new Int16Array(buf.slice(o + 3 * N));
const px = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { px[i * 4] = sd[i]; px[i * 4 + 1] = dp[i]; px[i * 4 + 2] = wd[i]; px[i * 4 + 3] = 255; }
export const seaTex = new THREE.DataTexture(px, n, n); seaTex.magFilter = seaTex.minFilter = THREE.LinearFilter; seaTex.needsUpdate = true;
const bil = (g, w, h, u, v) => { u = Math.min(w - 1.001, Math.max(0, u)); v = Math.min(h - 1.001, Math.max(0, v)); const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (g[j * w + i] * (1 - a) + g[j * w + i + 1] * a) * (1 - b) + (g[j * w + w + i] * (1 - a) + g[j * w + w + i + 1] * a) * b; };
const su = x => (x + 768) / H.cell - .5, sv = z => (z + 896) / H.cell - .5;
export const D = { ...H,
  sd: (x, z) => Math.abs(x) > 766 || z < -894 || z > 638 ? 90 : (128 - bil(sd, n, n, su(x), sv(z))) / H.sd,          // 물가까지의 거리, 바다 쪽이 +
  depth: (x, z) => bil(dp, n, n, su(x), sv(z)) / 6, weed: (x, z) => bil(wd, n, n, su(x), sv(z)) / 255,
  // 그 자리에서 가장 높은 곳. 둘레 2m까지 살펴 벽을 뚫지 않게 한다. 바다는 -60
  top(x, z) { const i = Math.round((x + 520) / 2), j = Math.round((-z + 420) / 2); let m = -60; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (i + a >= 0 && i + a < H.hw && j + b >= 0 && j + b < H.hh) m = Math.max(m, hz[(j + b) * H.hw + i + a] / 20); return m; } };
