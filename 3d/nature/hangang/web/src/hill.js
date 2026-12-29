import { ss } from './park.js';
import { SLOPES } from './land.js';
import { wards } from './parks.js';
import G from './geo.json';
// 공원 뒤 산비탈의 숲(하늘공원과 노을공원의 비탈, 아차산 기슭). 비탈은 옛 모형에서 나무가 드문드문해 떠 있는 덩어리로 보였다. 공원에서 320m 안은 다가가면 진짜 나무로 바뀌고, 그 밖은 땅의 무늬(land.js의 crowns)가 숲으로 보인다
const STEP = 10.5, FAR = 320;      // 나무 사이, 공원이 맡는 거리[m]
// 산을 뚫거나 끼고 도는 큰길에는 심지 않는다. 15m 칸의 모임
let ROADS; const roads = () => { if (ROADS) return ROADS; ROADS = new Set(); for (const k of ['river', 'express', 'primary']) for (const [, p] of G[k]) for (let i = 1; i < p.length; i++) { const m = Math.ceil(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / .1); for (let j = 0; j <= m; j++) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * j / m, y = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * j / m; for (const a of [-.1, 0, .1]) for (const b of [-.1, 0, .1]) ROADS.add(Math.floor((x + a) / .15) * 8192 + Math.floor((y + b) / .15)); } } return ROADS; };
export function* hills(F, P, [x0, x1, y0, y1], r, L) {
  if (!SLOPES.at) return; const R = roads(); let n = 0; for (let y = y0 - FAR; y < y1 + FAR; y += STEP * .87) for (let x = x0 - FAR; x < x1 + FAR; x += STEP) {
    if (++n % 500 === 0) yield; const a = x + STEP * .7 * (r() - .5), b = y + STEP * .7 * (r() - .5), k = r(), h = r(), [X, Y] = F.to(a, b), g = SLOPES.at(X, Y); if (!(g.z > 11) || g.slope < .1 || g.built > .22 || R.has(Math.floor(X / .15) * 8192 + Math.floor(Y / .15))) continue;
    const w = wards(X, Y); if (w?.P !== P || k > .94 * ss(.10, .19, g.slope) * ss(FAR, FAR - 90, w.d) || P.inside(a, b) > -12) continue; const kind = h < .62 ? 'oak' : h < .82 ? 'zelkova' : h < .93 ? 'pine' : 'cherry'; L.push({ kind, x: a, y: b, z: g.z - .4, h: 9 + 5 * r(), tint: [.86, .92, .9] });
  }
}
