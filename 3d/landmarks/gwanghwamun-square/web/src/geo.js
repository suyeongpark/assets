import raw from './scene.bin.gz?b64';
import PLAN from './plan.json';
import { readPack } from '../../../../shared/stage.js';
// 자리와 높이. 모델 좌표 (x 동쪽, y 북쪽)은 화면의 (x, -y), 광장 좌표 (u, v)는 이순신 장군상이 원점이고 세종대로를 따른다
export const pack = await readPack(raw), G = pack.D.site, P = PLAN;
const C = Math.cos(G.tilt), T = Math.sin(G.tilt), [X0, Y0] = G.p0;
export const sq = (u, v, h = 0) => [X0 + u * C - v * T, h, -(Y0 + u * T + v * C)];      // 광장 -> 화면
export const uv = (x, z) => { const a = x - X0, b = -z - Y0; return [a * C + b * T, -a * T + b * C]; };      // 화면 -> 광장
export const turn = G.tilt;      // 광장에서 북쪽(+v)을 보는 사람의 face는 PI/2 + turn
export const UVGLSL = `vec2 sq(vec3 w){ vec2 a=vec2(w.x-(${X0.toFixed(3)}),-w.z-(${Y0.toFixed(3)})); return vec2(a.x*${C.toFixed(6)}+a.y*${T.toFixed(6)},-a.x*${T.toFixed(6)}+a.y*${C.toFixed(6)}); }\n`;
export const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export const edge = (P, x, y) => { let m = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey))); m = Math.min(m, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); } return m; };
export const PAL = [...G.outer.slice().reverse(), ...G.front.slice(1, -1).reverse()], KING = G.king;
const interp = (L, x) => { if (x <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (x < L[i][0]) { const a = L[i - 1], b = L[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return L[L.length - 1][1]; };
export const inPalace = (x, z) => -z > -1 && -z < 862 && x > -306 && x < 260 && inside(PAL, x, -z);
// 땅의 높이: 찻길과 광장은 0, 광화문 앞에서 궁궐 바닥(GATE)까지 천천히 오른다
export const land = (x, z) => { const y = -z; if (x < -235 || x > 232 || y < -60) return y > 40 && inPalace(x, z) ? G.gate : 0; if (inPalace(x, z)) return G.gate; const t = Math.max(0, Math.min(1, (y - interp(G.kerb, x) - 14) / 44)); return y > 80 ? 0 : G.gate * t * t * (3 - 2 * t); };
// 둘레의 산: 표고 격자
const tx = pack.A('tx'), ty = pack.A('ty'), tz = pack.A('tz'), W = tx.length; const at = (L, v) => { let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; L[m] > v ? b = m : a = m; } return [a, Math.max(0, Math.min(1, (v - L[a]) / (L[a + 1] - L[a])))]; };
export const hill = (x, z) => { const [i, a] = at(tx, x), [j, b] = at(ty, -z), q = (j, i) => tz[j * W + i] / 10; return (q(j, i) * (1 - a) + q(j, i + 1) * a) * (1 - b) + (q(j + 1, i) * (1 - a) + q(j + 1, i + 1) * a) * b; };
export const GRID = { tx, ty, tz, W };
const [RV, RW, RE, NS, RISE, TR] = G.ramp, D = NS * RISE, box = (u, v, a, b, c, d) => u > a && u < c && v > b && v < d;
export const RAMP = { v1: RV[0], v0: RV[1], w: RW, e: RE, d: D };
const BEDS = G.beds.filter(b => !['elm', 'zelkova'].includes(b[2])).map(b => b[1].map(p => uv(p[0], -p[1]))), WOL = [14.85, -53.6, -55.3];
// 감사의 정원: 계단은 하늘이 열려 있고, 지하는 카메라가 땅 밑에 있을 때만 바닥이 된다. at은 지금 있는 높이
const [SA, SB, SS, ST] = P.stair, [HA, HB, HS, HN] = P.hall, [DEEP, GN, GT] = P.deep, under = (u, v) => box(u, v, SA + .28, HN - .4, SB - .28, ST) || box(u, v, HA + .45, HS + .5, HB - .5, HN - .35);
// 사람이 서는 바닥의 높이
export function floorY(x, z, at = 9) {
  const y = -z; if (y > -75) { if (Math.abs(x) < WOL[0] && y < -6.4 && y > WOL[2]) return y > WOL[1] ? G.gate + .05 : Math.max(0, G.gate + .05 - .188 * Math.ceil((WOL[1] - y) / .34)); return land(x, z); }
  const [u, v] = uv(x, z); if (box(u, v, RW, RV[1], RE, RV[0])) { const k = Math.floor((u - RW) / TR) + 1, r = -D * (RV[0] - v) / (RV[0] - RV[1]); return k < NS ? Math.max(-k * RISE, r) : r; }
  if (box(u, v, SA, SS, SB, ST)) return -DEEP / GN * Math.min(GN, Math.ceil((ST - v) / GT)); if (at < -1 && box(u, v, HA - 1, HS - 1, HB + 1, SS)) return -DEEP;
  if (box(u, v, -11.9, 27.7, 5.9, RV[1])) return .68; if (Math.abs(u - P.pit[0]) < 7.5 && Math.abs(v - P.pit[1]) < 7.5) return Math.abs(u - P.pit[0]) < 1.5 && v < P.pit[1] - 3.4 ? .02 : G.pitz;
  if (u < -57.5 && u > -93 && v > 111.2 && v < 143) return u > -77.5 ? 6 * Math.min(1, Math.ceil((-57.5 - u) / 20 * 36) / 36) : 6; if (u < -53.5 && u > -98 && v > 143 && v < 217.4) return 1; if (u > -54 && u < -51.8 && v > 154 && v < 206) return Math.max(0, .84 - .2 * Math.floor((u + 53.5) / .42));
  for (const b of BEDS) if (inside(b, u, v)) return .4; for (const [a, b, w, d] of P.decks) { const e = Math.min(w - Math.abs(u - a), d - Math.abs(v - b)); if (e > 0) return .4 * Math.min(3, 1 + Math.floor(e / .75)); }
  return 0;
}
// 카메라가 뚫고 들어가지 못하는 것: 광장 좌표의 상자 [u0, v0, u1, v1, 바닥, 꼭대기]
const BOX = [[-2.2, -4.4, 2.2, 2.4, 0, 17.4], [-3.4, -4.4, 3.4, -2.2, 0, 2.2], [-1.2, KING[1] - 1.8, 1.2, KING[1] + 3, 3, 9.6], [-3.1, KING[1] - 3.2, 3.1, KING[1] + 5.8, 0, 7.6], [-5, KING[1] - 4.2, 5, KING[1] + 4.2, 0, 1.6],
  [-179, 137, -92.8, 217.5, 0, 44], [-93, 76, -54, 111, 0, 25], [-62.6, 142.5, -54, 154.4, 1, 26], [-64.6, 205.8, -54, 217.6, 1, 26], [-128, 142.5, -61.3, 217.6, 1, 30], [-128, 139, -50, 222, 17, 30], [-128, 79, -93, 145, 0, 31], [-168, 387, -136, 493, 0, 91], [-206, 365, -166, 500, 0, 28], [68.4, 297, 93, 358, 0, 34], [92, 344, 117, 359, 0, 25], [60, 211, 100.5, 281, 0, 31], [65, 85, 102.6, 176, 0, 65],
  [67.6, -48.4, 102, 45.7, 0, 93], [101, -14.8, 123.2, 23, 0, 87], [49, -147, 63, -108, 0, 24], [56, -173, 116, -152.5, 0, 98], [-90, -182, -55.6, -128, 0, 88], [-91.6, -20, -49.4, 16, 0, 62], [-167, -58, -114, -6.5, 0, 102], [-69, -49, -50, -29, 0, 2.6]];
const [bu, bv] = P.big; BOX.push([bu - 3.6, bv - 3.6, bu + 3.6, bv + 3.6, 0, 8]); for (const s of P.subway) BOX.push([s[0] - 2.2, s[1] - 3.8, s[0] + 2.2, s[1] + 3.8, 0, 3]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) BOX.push([s * 4.6 - .6, KING[1] + 12.6 + i * 4.2, s * 4.6 + .6, KING[1] + 13.8 + i * 4.2, 0, 3.8]);
const TOOLS = [[29.6, -356.4, 1.5, 1.9], [30, -360.6, 1, 2.2], [30.3, -364.5, 2.2, 4.4]].map(([x, y, r, h]) => [...uv(x, -y), r, h]);
export function solid({ x, y, z }) {
  const Y = -z, X = Math.abs(x);
  if (Y > -8 && Y < 8 && X < 21 && y < 21.5) { const h = y - G.gate; if (h < 5.1 && (X < 2.5 || Math.abs(X - 9.4) < 1.95) && Y < 7.2) return false; return X < 15.7 && Math.abs(Y) < 6.9 || X >= 15.4 && Math.abs(Y) < 2.8 && h < 8; }
  if (y < 6.2 && Y > -3 && Y < 80 && X > 20 && X < 222 && Math.abs(edge(G.front, x, Y)) < .8) return true; if (X < 14.95 && X > 14.3 && Y < -6 && Y > -54 && y < 1.95) return true; if (Math.hypot(X - 24, Y + 50) < 1.7 && y < 5.5) return true;
  if (X < 16 && y < 16 && (Math.abs(Y - 114.8) < 8 || Math.abs(Y - 201.5) < 8)) return true; if (X < 20 && Math.abs(Y - 291) < 15 && y < 28) return true; if (Math.hypot(x + 93.7, Y - 418) < 20 && y < 21) return true;
  const [u, v] = uv(x, z); if (box(u, v, -50, 222, -22, 274)) { const [ru, rv, rp, rn] = P.row;
    if (y < -.05) return !under(u, v) || y > -1.35 && v < SS || Math.hypot(u + 35.5, v - 240) < 2 && y < -4.3 || Math.abs(v - 259.9) < .2 && y < -2.6 && Math.abs(u - (SA + SB) / 2) > 1.8;
    if (y < 1.3 && (v > SS - .5 && (Math.abs(u - SA + .22) < .3 || Math.abs(u - SB - .22) < .3) || Math.abs(v - SS + .2) < .3 && u > SA - .5 && u < SB + .5)) return true;
    if (y < 6.4 && Math.abs(u - ru) < .62) { const i = Math.round((v - rv) / rp); if (i >= 0 && i < rn && Math.hypot(u - ru, v - rv - i * rp) < .6) return true; } if (y < 1.1 && box(u, v, -24.2, 225.4, -23.4, 229.6)) return true; }
  for (const b of BOX) if (box(u, v, b[0], b[1], b[2], b[3]) && y > b[4] && y < b[5]) return true; for (const t of TOOLS) if (Math.hypot(u - t[0], v - t[1]) < t[2] && y < t[3]) return true;
  const [a, b] = [Math.abs(u - P.pit[0]), Math.abs(v - P.pit[1])]; if (a < 10 && b < 9.8 && y > 4.1 && y < 6.6) return true; if (y < 1.9 && Math.max(a, b) < 7.9 && !(a < 1.35 && v < P.pit[1] - 3.5)) return true;
  if (y < 1.9 && box(u, v, -12.4, 27.5, 6.2, 41.6)) return true; if (y < 0 && u > RE - .3 && u < RE + .6 && v > RV[1] && v < RV[0]) return true; if (y < 1.9 && Math.abs(u - RE - .2) < .3 && v > RV[1] && v < RV[0] - 6) return true;
  return false;
}
