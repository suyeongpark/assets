import { rng, fbm } from '../../../../shared/noise.js';
import { Trees, wood } from '../../../../shared/trees.js';
import { Lamps } from '../../../../shared/street.js';
import { Props } from '../../../../shared/props.js';
import { std, night, LF } from './look.js';
import { GY, PLAZA, inPoly, pts, roads, onRoad, shift, lenOf } from './ground.js';
import { blocks, dense, spot } from './city.js';
import { GATEWAY } from './market.js';
import { SIGHT } from './views.js';
import D from './data.json';
// 거리에 놓는 것: 가로수와 공원과 남산의 숲, 가로등, 벤치 같은 소품. 모양은 공용 모듈이 만들고 자리는 지도의 길을 보고 정한다. (x, y)는 지도의 자리이고 화면의 z는 -y
const Y = (x, z) => inPoly(PLAZA, x, -z) ? .02 : GY(x, z), taken = new Map(), cell = (x, y) => Math.round(x / 60) + ',' + Math.round(y / 60);
function hitBlock(x, y, pad = 0) { if (!taken.size) for (const b of blocks) { const xs = b.P.map(p => p[0]), ys = b.P.map(p => p[1]); for (let i = Math.round((Math.min(...xs) - 6) / 60); i <= Math.round((Math.max(...xs) + 6) / 60); i++) for (let j = Math.round((Math.min(...ys) - 6) / 60); j <= Math.round((Math.max(...ys) + 6) / 60); j++) { const k = i + ',' + j; taken.has(k) ? taken.get(k).push(b) : taken.set(k, [b]); } }
  return (taken.get(cell(x, y)) ?? []).some(b => inPoly(b.P, x, y) || pad && [[pad, 0], [-pad, 0], [0, pad], [0, -pad]].some(([a, c]) => inPoly(b.P, x + a, y + c))); }
const free = (x, y, p = 1.4) => !onRoad(x, y, null, p) && !hitBlock(x, y), edge = (x, y) => Math.min(...PLAZA.map((p, k) => { const q = PLAZA[(k + 1) % PLAZA.length], u = q[0] - p[0], v = q[1] - p[1], w = Math.max(0, Math.min(1, ((x - p[0]) * u + (y - p[1]) * v) / (u * u + v * v))); return Math.hypot(x - p[0] - w * u, y - p[1] - w * v); }));
// 길가를 따라 step마다 자리를 고른다. d: 길 가장자리에서 떨어진 거리
function* along(r, d, step, sides) { for (const s of sides) { const P = shift(r.Q, s * (r.hw + d)); let rest = step / 2; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, e] = P[i], l = Math.hypot(c - a, e - b); let t = rest; for (; t < l; t += step) yield [a + (c - a) * t / l, b + (e - b) * t / l, Math.atan2(e - b, c - a), s]; rest = t - l; } } }

// 광장의 벤치 [x, z, 등이 보는 방향]
const SEAT = [[-15.6, 32, Math.PI], [-14.9, 45, Math.PI], [11.8, 36, 0], [11.2, 47, 0], [30, 23.5, -.86]];
export const LAMP = [];
export function lamps(scene) {
  for (const r of roads) { if (r.c > 1 || !r.Q || r.n < 2 || lenOf(r.Q) < 12) continue; for (const [x, y, a] of along(r, .75, 27, [1])) if (Math.hypot(x, y) < 460 && !onRoad(x, y, null, .3) && !LAMP.some(q => Math.hypot(q.at[0] - x, q.at[2] + y) < 14)) LAMP.push({ kind: 'road', at: [x, Y(x, -y), -y], face: a + Math.PI / 2 }); }
  for (const [x, z] of [[-24.5, 24], [-26.6, 6], [-22, -21], [-6.5, -31.6], [19, -13.5], [33, 6], [50, 30], [60.5, 60]]) LAMP.push({ kind: 'park', at: [x, Y(x, z), z], size: .92 }); return new Lamps(scene, std, LAMP, { haze: 2600, light: LF, pool: .5 });
}
export function trees(scene, sun) {
  const R = rng(8), L = [], add = (kind, x, y, h) => L.push({ kind, at: [x, Y(x, -y), -y], h }), lampAt = (x, y) => LAMP.some(q => Math.hypot(q.at[0] - x, q.at[2] + y) < 2.6);
  // 가로수: 세종대로와 남대문로는 은행나무, 그 밖은 느티나무. 광장 둘레와 문이 보이는 쪽은 비운다
  const seen = []; for (const r of roads) { if (r.c > 2 || !r.Q || r.n < 2) continue; for (const [x, y] of along(r, 2.0, 2.5, r.one ? [1] : [1, -1])) { const d = Math.hypot(x, y); if (d > 440 || d < 75 && y > -30 && x > -60 && x < 45 || d < 116 && Math.abs(Math.atan2(y, -x) - .70) < .36 || inPoly(PLAZA, x, y) || seen.some(q => Math.hypot(q[0] - x, q[1] - y) < 7.5) || !free(x, y, 1.2) || hitBlock(x, y, 1.6) || lampAt(x, y) || edge(x, y) < 4) continue; seen.push([x, y]); add(r.c < 2 ? 'ginkgo' : 'zelkova', x, y, (r.c < 2 ? 8 : 7) + R() * 2.6); } }
  // 광장 안에 지도로 찍힌 나무는 사진에서 낮은 떨기나무 무리다
  for (const [x, y] of D.tree) { if (inPoly(PLAZA, x, y)) { for (let i = 0; i < 4; i++) { const k = R() < .25 ? 'azalea' : 'shrub', u = x + (R() - .5) * 2.6, v = y + (R() - .5) * 2.6, h = .8 + R() * .5; if (!SEAT.some(q => Math.hypot(q[0] - u, q[1] + v) < 2.4)) add(k, u, v, h); } } else if (free(x, y, .5) && !lampAt(x, y)) add('zelkova', x, y, 6 + R() * 3); }
  const MIX = ['pine', 'pine', 'oak', 'oak', 'oak', 'zelkova', 'cherry', 'maple'];
  for (const g of D.green) { if (g[1]) continue; const P = pts(g, 2), xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), n = Math.min(320, (x1 - x0) * (y1 - y0) / 95); if (inPoly(PLAZA, (x0 + x1) / 2, (y0 + y1) / 2)) continue; for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0); if (Math.hypot(x, y) > 1300 || !inPoly(P, x, y) || !free(x, y, 1.5) || fbm(x * .03, y * .03, 2) < .42) continue; add(MIX[Math.floor(R() * 8)], x, y, 6 + R() * 5); } }
  // 남산 자락의 숲
  L.push(...wood({ area: [420, -900, 2300, 1100], step: 15, mix: { pine: 4, oak: 5, maple: 1, cherry: 1 }, h: .95, seed: 6, keep: (x, z) => { const g = GY(x, z); return g < 34 || dense.has(spot(x, -z)) ? 0 : Math.min(1, (g - 30) / 25); } }).map(t => ({ ...t, at: [t.at[0], GY(t.at[0], t.at[2]), t.at[2]] })));
  const open = L.filter(({ kind, at: [x, y, z] }) => { const r = /shrub|azalea/.test(kind) ? 2.8 : 5; return !SIGHT.some(q => Math.hypot(q[0] - x, q[2] - z) < r && (r > 2 || q[1] < y + 2.2)); });
  return new Trees(scene, (o, p) => night({ ...o, envMapIntensity: .6 }, p), open, { sun, shade: 420, detail: .8, caps: [40, 260, 900, 5000, 20000] });
}
export const BENCH = [];
export function props(scene) {
  const L = [], put = (kind, x, z, face = 0, o) => L.push({ kind, at: [x, Y(x, z), z], face, ...o });
  // 광장: 성벽을 따라 놓은 벤치와 안내판, 관리동 옆
  for (const [x, z, f] of SEAT) { put('bench', x, z, f + Math.PI); BENCH.push(L.at(-1)); }
  put('guide', -9.8, 58, -Math.PI / 2 + .3); put('guide', 27.5, 5.4, .8); put('bin', -14.8, 38.6, 0); put('bin', 12.2, 41.5, Math.PI);
  // 차가 광장으로 들어오지 못하게 막는 볼라드
  for (let i = 0; i < 9; i++) put('bollard', -7.5 + i * 1.6, 88.2 - i * -.55, 0, { c: 0x4a4d50 });
  // 큰길가: 벤치, 화단, 자전거 거치대, 소화전, 정류장
  const R = rng(15); let n = 0; for (const r of roads) { if (r.c > 1 || !r.Q || r.n < 2) continue; for (const [x, y, a, s] of along(r, 1.15, 21, [1])) { if (Math.hypot(x, y) > 260 || inPoly(PLAZA, x, y) || !free(x, y, .7) || hitBlock(x, y, 1.4) || edge(x, y) < 3 || Math.hypot(x - GATEWAY[0], y + GATEWAY[1]) < 7 || L.some(q => Math.hypot(q.at[0] - x, q.at[2] + y) < 7) || LAMP.some(q => Math.hypot(q.at[0] - x, q.at[2] + y) < 2)) continue; const k = ['planter', 'bin', 'bike', 'hydrant', 'planter', 'cross', 'bench', 'rack'][n++ % 8]; put(k, x, -y, k === 'cross' ? a + Math.PI : a + Math.PI / 2); } }
  put('shelter', 92.6, 22.5, .86 - Math.PI / 2 * 0 - .05 + Math.PI); put('stop', 97.6, 28.6, Math.PI + .8);
  return new Props(scene, night, L);
}
