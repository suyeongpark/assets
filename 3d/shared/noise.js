import * as THREE from 'three';
// 시드가 고정된 난수와 노이즈: 매번 같은 지형이 나온다.
export function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const P = new Float32Array(65536); { const r = rng(7); for (let i = 0; i < 65536; i++) P[i] = r(); }
const at = (x, y, m) => P[(((y % m) + m) % m & 255) * 256 + (((x % m) + m) % m & 255)];
export function noise(x, y, period = 256) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = at(i, j, period), b = at(i + 1, j, period), c = at(i, j + 1, period), d = at(i + 1, j + 1, period);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; a *= 0.5; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; } return s / n; }
export function ridged(x, y, o = 5) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(noise(x, y) * 2 - 1); s += a * v * v; n += a; a *= 0.48; const t = x; x = x * 1.7 - y * 1.1 + 13.7; y = t * 1.1 + y * 1.7 + 5.3; } return s / n; }
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

function texture(data, S) { const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
// 이음매 없는 노이즈 텍스처. 바위, 도로, 구름, 폭포가 모두 이것을 샘플링한다.
// 만드는 데 0.1~0.4초가 들어서, noiseTex나 waterNormals를 쓰는 페이지에서만 열 때 만든다. 나중에 쓸 곳은 noiseSoon으로 조금씩 나누어 만든다
const S = 512; let maps, job;
function* bake() {
  const f = new Float32Array(S * S), data = new Uint8Array(S * S * 4), nd = new Uint8Array(S * S * 4); let lo = 9, hi = -9;
  for (let y = 0; y < S; y++) { for (let x = 0; x < S; x++) { let s = 0, a = 0.5; for (let o = 0, p = 4; o < 6; o++, p *= 2) { s += a * noise(x / S * p, y / S * p, p); a *= 0.55; } f[y * S + x] = s; } if (y % 16 === 15) yield; }
  for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  // 채널마다 위치를 밀어 서로 다른 무늬로 쓴다.
  for (let c = 0; c < 4; c++) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) data[(y * S + x) * 4 + c] = 255 * (f[((y + c * 149) % S) * S + (x + c * 211) % S] - lo) / (hi - lo); yield; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (f[y * S + (x + 1) % S] - f[y * S + (x + S - 1) % S]) * 14, dy = (f[((y + 1) % S) * S + x] - f[((y + S - 1) % S) * S + x]) * 14, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    nd[i] = 127.5 - 127.5 * dx / l; nd[i + 1] = 127.5 - 127.5 * dy / l; nd[i + 2] = 127.5 + 127.5 / l; nd[i + 3] = 255;
  }
  maps = [texture(data, S), texture(nd, S)];
}
export const noiseNow = () => { job ??= bake(); while (!maps) job.next(); return maps[0]; };
// rest(): 한 토막마다 기다릴 일
export async function noiseSoon(rest) { job ??= bake(); while (!maps) { job.next(); await rest(); } return maps[0]; }
export const noiseTex = /*#__PURE__*/ noiseNow();
export const waterNormals = /*#__PURE__*/ (() => (noiseNow(), maps[1]))();
