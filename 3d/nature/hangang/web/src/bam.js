import { ss, mix, area, Line, round, sheet, joinSheets, Paper, glowPaper, frame, K, Mason, planter } from './park.js';
import { rng } from '../../../../shared/noise.js';
import { underDeck } from './bridge.js';
import D from './isles.json';
// 밤섬. 사람이 들어가지 않는 새들의 섬이라 길도 등도 사람도 없다. 버드나무가 물가까지 빽빽하고, 안쪽에는 갈대밭과 물웅덩이, 가장자리와 두 섬 사이에는 모래톱이 드러난다
//   윤곽과 안쪽 물굽이는 지도에서 읽었다. 모래톱의 모양과 땅의 높이는 어림했다. 강물이 오르내려 실제로도 해마다 달라진다
const N = D.bam, F = frame(N), BOX = [-622, 736, -140, 268], cut = P => P.slice(0, -1), LOW = round(cut(N.low), 1, 1), UP = round(cut(N.up), 1, 1), low = area(LOW), up = area(UP), wood = N.wood.map(w => area(cut(w)));
// 모래톱: 물살이 느려지는 서쪽 끝과 안쪽, 물굽이의 어귀에 길게 쌓인다
const BARS = [[[-520, -34], [-548, -24], [-580, -30], [-606, -44], [-596, -54], [-566, -52], [-520, -44]], [[-330, -40], [-280, -62], [-220, -70], [-160, -62], [-120, -44], [-220, -40]], [[-330, 176], [-300, 200], [-262, 212], [-230, 204], [-240, 192], [-300, 180]], [[190, -98], [214, -118], [270, -128], [330, -122], [366, -112], [350, -98], [280, -98]], [[640, -70], [676, -58], [706, -26], [716, 6], [700, 24], [672, 14], [670, -20]], [[20, 60], [2, 74], [2, 98], [14, 112], [28, 104], [30, 78]], [[140, 0], [168, 14], [196, 22], [204, 12], [180, -8], [150, -14]], [[470, 158], [440, 178], [390, 186], [350, 178], [380, 158]]].map(P => round(P, 1, 3)), bars = BARS.map(area);
const isle = (x, y) => Math.max(low(x, y), up(x, y)), bar = (x, y) => { let d = -1e9; for (const f of bars) d = Math.max(d, f(x, y)); return d; }, inside = (x, y) => Math.max(isle(x, y), bar(x, y));
// 물웅덩이: 땅이 수면 밑으로 내려가 강물이 비친다
const POOLS = [[-176, 118, 62, 30, .3], [-246, 92, 30, 18, -.4], [-70, 128, 26, 14, .6], [330, 40, 46, 22, -.2], [420, 6, 34, 16, .4], [250, 120, 30, 14, .1], [540, -30, 32, 15, -.6]];
const pool = (x, y) => { let m = 9; for (const [a, b, w, h, t] of POOLS) { const u = x - a, v = y - b; if (Math.abs(u) > 90 || Math.abs(v) > 90) continue; const c = Math.cos(t), s = Math.sin(t), p = (u * c + v * s) / w, q = (-u * s + v * c) / h; m = Math.min(m, Math.hypot(p, q) * (1 + .16 * Math.sin(Math.atan2(q, p) * 3 + a) + .09 * Math.sin(Math.atan2(q, p) * 7))); } return m; };
const lump = (x, y) => .5 * Math.sin(x * .031 + 2) * Math.sin(y * .043) + .25 * Math.sin(x * .09 + y * .07);
function ground(x, y) {
  const d = isle(x, y), b = Math.min(.55, .06 + .05 * bar(x, y)); if (d <= 0) return Math.max(.05, b); const h = .3 + 1.0 * ss(0, 9, d) + 1.9 * ss(9, 60, d) + lump(x, y) * ss(6, 40, d), p = pool(x, y); return Math.max(b, p < 1.9 ? mix(-.5, h, ss(.86, 1.8, p)) : h);
}
// 갈대밭의 짙기. 안쪽의 낮고 젖은 곳에 무리 지어 자란다
const reeds = (x, y) => ss(-.2, .7, Math.sin(x * .027 + 1) * Math.cos(y * .038) + .5 * Math.sin(x * .071 - y * .05)) * ss(6, 18, isle(x, y));
const trees = (x, y) => { for (const f of wood) if (f(x, y) > 0) return 1; return 0; };

function* paint() {
  const P = new Paper(BOX, 3072), g = P.g, r = rng(83), sand = '#b3a47e', wet = '#7f765c', at = (n, C, s, a, f) => P.dabs(r, n, BOX, s, C, a, f); g.fillStyle = wet; g.fillRect(BOX[0], BOX[2], 1400, 420); for (const b of BARS) { P.line(b, 5, wet, 1); P.fill(b, sand); } for (const L of [LOW, UP]) P.fill(L, '#565f32'); yield;
  // 갈대밭의 얼룩: 푸른 갈대, 마른 억새, 젖은 흙
  at(2600, ['#5f6a35', '#4b5a2b', '#6e6d3d', '#566830'], 7, .5); yield; at(2600, ['#857a48', '#77763c', '#8f8250', '#6b7538'], 5, .5, (x, y) => reeds(x, y) > .35); for (const w of N.wood) P.fill(w, '#465429'); yield; at(2400, ['#3b4923', '#51602f', '#5d6a35', '#44552a'], 5, .5, (x, y) => trees(x, y)); yield;
  // 물웅덩이의 둘레와 물가의 모래
  for (const [a, b, w, h, t] of POOLS) for (const [k, c] of [[1.5, '#6b6a3e'], [1.24, wet], [1.05, '#4c4a38']]) { g.beginPath(); g.ellipse(a, b, w * k, h * k, t, 0, 7); g.fillStyle = c; g.globalAlpha = .75; g.fill(); } g.globalAlpha = 1; for (const L of [LOW, UP]) { P.line(L, 15, '#8c8259', 1); P.line(L, 9, sand, 1); P.line(L, 3, wet, 1); } yield;
  for (const L of [LOW, UP]) { const l = new Line([...L, L[0]]); for (let s = 0; s < l.L; s += 3) { const q = l.at(s, (r() - .5) * 7), k = r(); g.globalAlpha = .75; g.fillStyle = k < .34 ? sand : k < .5 ? '#c4b691' : ['#5d6b34', '#6f7a3d', '#4d5c2c'][Math.floor(r() * 3)]; g.beginPath(); g.ellipse(q.x, q.y, 2 + 5 * r(), 1.5 + 2 * r(), Math.atan2(q.dy, q.dx), 0, 7); g.fill(); } } at(260, ['#c4b691', '#a59670'], 5, .5, (x, y) => bar(x, y) > 0 && isle(x, y) < 4); g.globalAlpha = 1; return [P, glowPaper([BOX[0], BOX[1], BOX[2], BOX[3]], 16, [])];
}
// 떠내려와 걸린 통나무와, 나무와 모래톱에 앉은 백로와 왜가리
function house() {
  const B = new Mason(), r = rng(89); for (let i = 0; i < 26; i++) { const b = BARS[i % BARS.length], q = b[Math.floor(r() * b.length)], c = b.reduce((a, p) => [a[0] + p[0] / b.length, a[1] + p[1] / b.length], [0, 0]), x = mix(q[0], c[0], .3 + .5 * r()), y = mix(q[1], c[1], .3 + .5 * r()), a = r() * 3, l = 1.5 + 3 * r(), z = ground(x, y) + .14; B.bar([x - Math.cos(a) * l, y - Math.sin(a) * l, z], [x + Math.cos(a) * l, y + Math.sin(a) * l, z + .3 * r()], .12 + .1 * r(), '#8a7c68', K.wood); } return B;
}
// 백로와 왜가리. s: 크기, g: 왜가리면 참
export const heron = (B, r, x, y, z, s, g, c = g ? '#9aa0a3' : '#efeee8', wing = g ? '#6d747a' : '#e9e8e0') => B.put(x, y, z, r() * 6.28, m => { const leg = '#4b4a3c', E = [0, .28, .62, .9, 1].map((t, i) => { const w = [.03, .15, .17, .09, .02][i] * s, X = (-.42 + .8 * t) * s, Z = (.46 + .30 * t) * s; return Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3; return [X, Math.cos(a) * w * .8, Z + Math.sin(a) * w]; }); }); m.loft(E, (i, j) => j > 2 ? c : wing, K.paint); for (const y of [-.05, .05]) m.box(-.02 * s, .01 * s, y * s, y * s + .02, 0, .5 * s, leg, K.paint); m.bar([.34 * s, 0, .74 * s], [.40 * s, 0, 1.0 * s], .032 * s, c); m.bar([.40 * s, 0, 1.0 * s], [.36 * s, 0, 1.16 * s], .03 * s, c); m.bar([.34 * s, 0, 1.18 * s], [.48 * s, 0, 1.19 * s], .042 * s, c); m.bar([.48 * s, 0, 1.19 * s], [.66 * s, 0, 1.16 * s], .016 * s, '#c9a23a'); });
let PLANTS;
function details() {
  const B = new Mason(), r = rng(97);
  const T = PLANTS.filter(t => t.kind === 'willow' && t.h > 8); for (let i = 0; i < 46; i++) { const t = T[Math.floor(r() * T.length)], g = r() < .35; heron(B, r, t.x + (r() - .5) * 2, t.y + (r() - .5) * 2, t.z + t.h * .96, .75, g); } for (let i = 0; i < 40; i++) { const b = i % BARS.length, P = BARS[b], q = P[Math.floor(r() * P.length)], c = P[Math.floor(r() * P.length)], x = mix(q[0], c[0], .4), y = mix(q[1], c[1], .4); if (bars[b](x, y) > 0) heron(B, r, x, y, ground(x, y), .8, r() < .3); } return B;
}
// 큰 버드나무와 그 아래의 키 작은 갯버들. 서강대교 밑에는 심지 않는다
function* plant() {
  const r = rng(91), T = planter(r, { free: (x, y) => underDeck(...F.to(x, y)) || pool(x, y) < 1.25 ? -1 : 99, inside: isle, ground, lip: 4 }), { wood: sow, put, L } = T, V = (x, y) => { const k = Math.sin(x * .05) * Math.sin(y * .06 + 1); return [.80 + .16 * k, .82 + .09 * k, .84 - .1 * k]; }, dark = () => [.95, 1.05, 1];
  for (const w of N.wood) { sow(cut(w), 11.5, { willow: 1 }, 10.5, { keep: () => .8, tint: V }); sow(cut(w), 17, { oak: 1 }, 7, { keep: () => .7, tint: dark }); yield; } for (const P of [LOW, UP]) sow(P, 22, { oak: 1 }, 5.5, { keep: (x, y) => trees(x, y) ? 0 : .7, tint: dark }); yield; sow(LOW, 15, { willow: 1 }, 8.5, { keep: (x, y) => trees(x, y) ? 0 : isle(x, y) < 26 ? .8 : .16, tint: V }); yield; sow(UP, 14, { willow: 1 }, 9.5, { keep: (x, y) => trees(x, y) ? 0 : isle(x, y) < 24 ? .85 : .5 + .5 * Math.sin(x * .022) * Math.cos(y * .035), tint: V }); yield;
  // 덤불: 나무 사이를 메워 안쪽이 들여다보이지 않는다
  for (const P of [LOW, UP]) { const l = new Line([...P, P[0]]); for (let s = 0; s < l.L; s += 4) for (const k of [-1, 1]) if (r() < .8) { const q = l.at(s, k * (4.5 + 7 * r())); if (isle(q.x, q.y) > 0 && !underDeck(...F.to(q.x, q.y))) put('shrub', q.x, q.y, 1.6 + 2.2 * r(), [1.5, 1.35, 1.1]); } yield; sow(P, 10.5, { shrub: 1 }, 3.2, { keep: (x, y) => reeds(x, y) > .35 ? .12 : .75, tint: () => r() < .3 ? [1.7, 1.45, 1] : [1.2, 1.25, 1.05] }); yield; sow(P, 8.5, { shrub: 1 }, 2, { keep: (x, y) => reeds(x, y) > .35 ? .8 : 0, tint: () => { const k = r(); return [1.5 + .9 * k, 1.5 + .35 * k, 1.05]; } }); } return PLANTS = L;
}
// 갈대와 물억새
function* weeds() {
  const r = rng(101), L = [], G = [.17, .24, .07], Y = [.32, .29, .13]; for (let i = 0; i < 40000 && L.length < 6500; i++) { if (i % 800 === 799) yield; const x = mix(BOX[0], BOX[1], r()), y = mix(BOX[2], BOX[3], r()), d = isle(x, y); if (d < 3 || pool(x, y) < 1 || trees(x, y) && r() < .7) continue; const k = reeds(x, y); if (r() > .06 + k) continue; L.push({ x, y, z: ground(x, y) - .05, h: 1.3 + 1.6 * r(), c: r() < .55 ? G : Y, tip: r() < .6 ? .9 : 0 }); } return L;
}
function* land() { return joinSheets([yield* sheet(BOX, 4, (x, y) => inside(x, y), ground)]); }
export default { at: N.at, turn: N.turn, box: BOX, reach: 34, shade: [22, 9], leaf: [.145, .215, .052], inside, ground, land, paint, house, plant, details, weeds };
