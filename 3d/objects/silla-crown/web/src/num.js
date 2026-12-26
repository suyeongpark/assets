// 난수와 노이즈. shared/noise.js와 같은 식이다. 그 파일은 three를 불러와 모델을 내보내는 node에서 열 수 없으므로 셈만 옮겨 왔다
export function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const P = new Float32Array(65536); { const r = rng(7); for (let i = 0; i < 65536; i++) P[i] = r(); }
const at = (x, y, m) => P[(((y % m) + m) % m & 255) * 256 + (((x % m) + m) % m & 255)];
export function noise(x, y, period = 256) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = at(i, j, period), b = at(i + 1, j, period), c = at(i, j + 1, period), d = at(i + 1, j + 1, period);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
