import halls from './data/halls.json';
import { landHeight } from './land.js';
import { YH, HX, HY, ZF, BAY } from './look.js';
// 카메라가 들어갈 수 없는 곳(모델 좌표 x, y, z). 판전 안은 벽, 판가, 칸막이를 따로 살펴 통로로 걸을 수 있다.
const smooth = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export function floor(x, y) {                                    // 발이 닿는 높이
  let h = landHeight(x, y); const u = Math.abs(x), v = Math.abs(Math.abs(y) - YH); if (u < HX + 1.8 && v < HY + 1.8) h = Math.max(h, ZF);
  if (u < 2.6 && y < -19.4 && y > -30.8) h = y > -22.95 ? 0 : Math.max(h, (y + 22.95) / .30 * 5.6 / 26); else if (u < WALL && y > -22.4 && y < -18.6) h = Math.max(h, 0); else if (u < WALL + 4 && y > -28 && y <= -20) h = Math.max(h, y > -24.6 ? -2.3 : -3.95);
  if (y > -68.6 && y < -58.4 && x > -56 && x < 64) { const q = Math.abs(x - 3.8) < 3.4 ? smooth(-68.5, -62, y) : y > -62.2 ? 1 : 0; h = Math.max(h, -9.4 + 3.85 * q); }
  if (y > 20.3 && y < 23.4 && u < WALL) h = Math.max(h, 1.5); return h;
}
const WALL = 35.5, inbox = (x, y, z, b) => x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5];
const B = [[-WALL - .4, -1.45, -21.1, -20.1, -3, 2.3], [1.45, WALL + .4, -21.1, -20.1, -3, 2.3], [-3.1, 3.1, -24.1, -19.2, 2.6, 4.9], [WALL - .4, WALL + .4, -20.6, 20.6, -3, 2.1], [-WALL - .4, -WALL + .4, -20.6, -6.5, -3, 2.1], [-WALL - .4, -WALL + .4, 6, 20.4, -3, 2.1], [25.8, 30, -3.7, 3.7, 0, 3.4], [24.8, 31.2, -5, 5, 2.6, 5.6], [-28.8, -24.6, -3.9, 3.5, 0, 3.4], [-30, -23.6, -5.2, 4.8, 2.6, 5.6],
  [-11.2, 18.8, -56.9, -34.8, -6, 2], [-13.6, 21.2, -59.3, -32.4, -.6, 9.2], [2.6, 8.6, -82.4, -76.6, -10, -2.6], [-9.3, 21.7, -114.9, -98.8, -14, -.2], [-2.1, -1.1, -85, -84, -10, -6.2]];
const H = halls.map(([x, y, w, d, a, z]) => ({ x, y, c: Math.cos(a), s: Math.sin(a), w: w / 2 + .3, d: d / 2 + .3, z0: z - 1, z1: z + 3.6, z2: z + 4 + Math.min(16.5, Math.min(w, d)) * .34 }));
function panjeon(x, v, z) {                                      // 두 판전 하나하나의 안팎. v: 건물 가운데에서 앞뒤로
  const u = Math.abs(x), a = Math.abs(v); if (z > 3.75) return u < HX + 1.9 && a < HY + 1.9 && z < 4.1 + (HY + 1.8 - a) * .62;      // 지붕
  if (u > HX + .4 || a > HY + .4) return false; if (a > HY - .3) return u > .85 || z > 2.35; if (u > HX - .45) return true;   // 벽과 가운데 문
  if (Math.abs(u - BAY / 2) < .22) return a < 1.32 || a > 1.98; if (u < BAY / 2) return a > HY - .1;
  if (a < 1.22) return true; const near = Math.abs((u + BAY / 2) / BAY - Math.round((u + BAY / 2) / BAY)) * BAY; return a > 2.0 && near < .58;    // 판가
}
export function blocked(x, y, z) {
  for (const b of B) if (inbox(x, y, z, b)) return true;
  for (const h of H) { const dx = x - h.x, dy = y - h.y, u = Math.abs(dx * h.c + dy * h.s), v = Math.abs(-dx * h.s + dy * h.c); if (u < h.w && v < h.d && z > h.z0 && z < h.z2 && (z > h.z1 - 1 || u < h.w - 1.3 && v < h.d - 1.3)) return true; }
  if (Math.abs(y - YH) < 2 && Math.abs(x) < 1.8 && z < 3.6 && y > YH - .9 && y < YH + 1.2) return true;                        // 법보전 불단
  return panjeon(x, y + YH, z - ZF) || panjeon(x, y - YH, z - ZF);
}
// 판전 안이면 0(수다라장)이나 1(법보전), 밖이면 -1
export const inside = (x, y, z) => Math.abs(x) < HX && z < ZF + 4.2 && z > ZF - .3 ? Math.abs(y + YH) < HY ? 0 : Math.abs(y - YH) < HY ? 1 : -1 : -1;
