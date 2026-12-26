import D from './stream.json';
// 물길의 자리. s: 물길을 따라간 거리[m], t: 가운데 선에서 북쪽으로 떨어진 거리[m]. 화면은 x 동쪽, z 남쪽(-북쪽), 길 높이가 0
export { D };
const arr = (n, k = 100) => Float32Array.from(D[n], v => v / k), N = D.n; export const L = N - 1;
export const HN = arr('hn'), HS = arr('hs'), FN = arr('fn'), FS = arr('fs'), TN = arr('tn'), TS = arr('ts'), EN = arr('en'), ES = arr('es'), PATH = arr('path', 1000), WATER = arr('water', 1000), CX = new Float32Array(N), CZ = new Float32Array(N), NX = new Float32Array(N), NZ = new Float32Array(N); const STEP = D.step;
for (let i = 0; i < N; i++) { CX[i] = D.c[2 * i] / 100; CZ[i] = -D.c[2 * i + 1] / 100; NX[i] = D.nr[2 * i] / 1e4; NZ[i] = -D.nr[2 * i + 1] / 1e4; }
export const at = (a, s) => { s = Math.max(0, Math.min(L - 1e-3, s)); const i = s | 0, f = s - i; return a[i] + (a[i + 1] - a[i]) * f; };
// (s, t) -> [x, z], 물이 흐르는 쪽을 보는 방향(사람과 물건의 face)
export const P = (s, t) => { const o = s < 0 ? s : s > L ? s - L : 0; return [at(CX, s) + at(NX, s) * t + o * -at(NZ, s), at(CZ, s) + at(NZ, s) * t + o * at(NX, s)]; };
export const face = s => Math.atan2(-at(NX, s), -at(NZ, s)); export const step = s => STEP[Math.max(0, Math.min(L, Math.floor(s)))] || STEP[Math.min(L, Math.ceil(Math.max(0, s)))];
// (x, z) -> [s, t]. 물길은 거의 동서로 뻗어 x로 어림잡고 다듬는다
const GX = new Float32Array(3000); { let i = 0; for (let x = 0; x < 3000; x++) { while (i < N - 1 && CX[i] < x) i++; GX[x] = i; } }
export function ST(x, z) { let s = x < CX[0] ? x - CX[0] : x > CX[L] ? L + x - CX[L] : GX[Math.min(2999, Math.max(0, Math.round(x)))], t = 0; for (let k = 0; k < 5; k++) { const [a, b] = P(s, 0), dx = x - a, dz = z - b, nx = at(NX, s), nz = at(NZ, s); t = dx * nx + dz * nz; const d = dx * -nz + dz * nx; if (Math.abs(d) < .01) break; s += Math.max(-30, Math.min(30, d)); } return [s, t]; }
const inR = (v, L) => L.some(([a, b]) => v >= a && v <= b);
export const BR = D.br, FAR = D.far, DECKS = Object.entries({ ...D.br, ...D.far }).filter(([k]) => k !== 'foot').map(q => q[1]);
const camber = (s, t) => (s > BR.mojeon[0] && s < BR.mojeon[1] ? .38 * (1 - Math.min(1, (t / 11.8) ** 2)) : 0) + (s > BR.gwangtong[0] && s < BR.gwangtong[1] ? .30 * (1 - Math.min(1, (t / 13.6) ** 2)) : 0);
// 거리의 높이: 두 다리만 가운데가 조금 솟는다
export const streetY = (x, z) => { if (x < 100 || x > 310) return 0; const [s, t] = ST(x, z); return Math.abs(t) < 13.7 ? camber(s, t) : 0; };
export const rampZ = s => at(PATH, D.ramp[1]) * Math.max(0, Math.min(1, (s - D.ramp[0]) / (D.ramp[1] - D.ramp[0])));
const [NST, RISE, TREAD] = D.step3, PL = D.plaza, STW = 1.55;
export const plazaY = z => { const y = -z; return y; };
export const depth = (s, t) => { const c = (at(TN, s) + at(TS, s)) / 2, h = (at(TN, s) - at(TS, s)) / 2, e = Math.min(1, Math.abs(t - c) / h); let r = 0; for (const q of D.riffle) r += Math.exp(-(((s - q) / 4.6) ** 2)); return (.40 - .27 * Math.min(1, r)) * (1 - .55 * e ** 4) + .05 * Math.sin(s * .23 + t * .6) * Math.sin(t * 1.1 + 1); };
// 계단: [옆, 위쪽 s, 첫 단 s, 아래 끝 s]. 석축에서 물 쪽으로 1.55m
export const stairY = (q, s) => { const [, s0, a, b] = q, d = Math.sign(b - a), u = (s - a) * d, len = Math.abs(b - a); if ((s - s0) * d < -.1 || u > len + .02) return null; if (u < 0) return 0; const y1 = at(PATH, b), n = 26, k = u < .30 * 12 ? u / .30 : u < .30 * 12 + 1.3 ? 13 : 13 + (u - .30 * 12 - 1.3) / .30; return y1 * Math.min(1, (Math.floor(k) + 1) / n); };
// 아래쪽에서 설 수 있는 높이. 물은 null. up: 지금 높이(계단이나 다리처럼 겹친 곳을 가른다)
export function lowY(s, t, up = -4) {
  if (s < 0) return null; const p = at(PATH, s), sd = t > 0 ? 1 : -1, F = sd > 0 ? at(FN, s) : at(FS, s), a = Math.abs(t);
  if (s < 13 && t > 8.3 && t < 11.95) { if (s < .1) return 0; const u = s - .1, k = u < 3.72 ? u / .31 : u < 5.12 ? 12 : 13 + (u - 5.12) / .31; const y = p * Math.min(1, (Math.floor(k) + 1) / 25); return y > p + .01 ? y : p; }
  for (const q of D.steps) if (q[0] === sd && a > F - STW && a < F + 1.4) { const y = stairY(q, s); if (y !== null && y > p + .02 && up > y - 1.2) return y; if (y === 0 && up > -1.5) return 0; }
  if (sd < 0 && s > D.ramp[0] - 1.6 && s < D.ramp[1] && a > F - .05 && a < at(HS, s)) return s < D.ramp[0] ? 0 : rampZ(s);
  if (Math.abs(s - (BR.foot[0] + BR.foot[1]) / 2) < 1.2) { const m = (BR.foot[0] + BR.foot[1]) / 2, a0 = at(ES, m) - .2, b0 = at(EN, m) + .2, u = (t - a0) / (b0 - a0); if (u > 0 && u < 1) return at(PATH, m) + .09 + .62 * Math.sin(Math.PI * u); }
  const E = sd > 0 ? at(EN, s) : -at(ES, s); if (a * 1 >= E || (sd > 0 ? t >= at(EN, s) : t <= at(ES, s))) return p;
  for (const r of D.rows) if (Math.abs(s - r) < .62) return at(TS, r) - .2 < t && at(TN, r) + .2 > t ? at(WATER, s) + .24 : p - RISE;
  if (step(s)) { const k = Math.floor((E - (sd > 0 ? t : -t)) / TREAD); if (k <= NST) return p - RISE * k; return null; }
  const T = sd > 0 ? at(TN, s) : -at(TS, s); return (sd > 0 ? t : -t) > T + .5 ? p - (p - at(WATER, s) - .05) * Math.pow(1 - ((sd > 0 ? t : -t) - T) / Math.max(.3, E - T), 1.6) : null;
}
export const inCanyon = (s, t) => s > 0 && s < L && t < at(HN, s) + .1 && t > -at(HS, s) - .1, onDeck = s => inR(s, DECKS), gap = (s, sd) => inR(s, sd > 0 ? D.gapn : D.gaps);
// 청계광장: 북쪽과 남쪽 가장자리, 물길 모형의 가운데
const row = (a, x0, dx) => x => { const u = Math.max(0, Math.min(a.length - 1.001, (x - x0) / dx)), i = u | 0; return a[i] + (a[i + 1] - a[i]) * (u - i); };
export const YN = row(PL.yn, -42, 2), YS = row(PL.ys, -42, 2), YC = row(PL.yc, -4, 1), inPlaza = (x, z) => x > -42 && x < 77.6 && -z < YN(x) && -z > YS(x);
