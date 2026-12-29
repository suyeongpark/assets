import { ss, mix, area, Line, round, sheet, joinSheets, Paper, glowPaper, frame, K, Mason, post, planter, busy } from './park.js';
import { crowd } from '../../../../shared/people.js';
import { rng } from '../../../../shared/noise.js';
import { bank } from './land.js';
import D from './isles.json';
// 서래섬. 반포의 물가를 따라 길게 누운 낮은 섬이다. 수양버들이 늘어선 물길을 작은 다리 셋이 건너고, 고리 길 안쪽은 꽃밭이다. 꽃은 봄의 유채로 그렸다(실제로는 봄에 유채, 가을에 메밀꽃이 핀다)
//   윤곽, 길, 다리의 자리는 지도에서 읽었다. 다리의 모양과 높이, 꽃밭의 경계는 어림했다
const N = D.seorae, F = frame(N), BOX = [-292, 322, -88, 54], cut = P => P.slice(0, -1), shore = round(cut(N.shore), 1, 1), inShore = area(shore), H = (x, y) => bank(...F.to(x, y)) * 100, ringP = round(cut(N.path[0]), 1), ring = new Line(ringP, 1), inRing = area(ringP), trail = N.trail.map(p => new Line(round(p, 0))), out = [N.path[2], N.path[3], N.path[1]].map(p => new Line(p)), WALK = '#b0a792', huts = N.hut.map(h => area(cut(h)));
const Z = 3.3, ground = (x, y) => { const d = inShore(x, y); return mix(.8, Z, ss(.6, 6.5, d)) + (.5 + .3 * Math.sin(x * .05)) * ss(14, 34, d); };
const free = (x, y) => { let d = ring.near(x, y).d - 1.6; for (const l of trail) d = Math.min(d, l.near(x, y).d - 1); for (const l of out) d = Math.min(d, l.near(x, y).d - 1.3); for (const f of huts) d = Math.min(d, -f(x, y)); return d; };
// 꽃밭: 고리 길의 안쪽에서 샛길과 잔디 띠를 뺀 자리. 동쪽 끝은 잔디밭으로 남긴다
const bloom = (x, y) => x > -250 && x < 214 && !(x > -100 && x < -56 && y > -24 && y < 16) && inRing(x, y) > 4 && free(x, y) > 1.8;
// 눈을 치운 자리(흰빛): 고리 길과 샛길, 다리로 나가는 길. 눈이 올 때만 그린다
function plow() { const P = new Paper(BOX, 1024), g = P.g, c = '#fff'; g.fillStyle = '#000'; g.fillRect(BOX[0], BOX[2], BOX[1] - BOX[0], BOX[3] - BOX[2]); for (const l of trail) P.line(l.P, 1.9, c); for (const l of out) P.line(l.P, 2.8, c); P.line(ringP, 3.2, c, 1); return P; }
function* paint() {
  const P = new Paper(BOX, 3072), g = P.g, r = rng(103); g.fillStyle = '#64793a'; g.fillRect(BOX[0], BOX[2], 700, 200); P.dabs(r, 900, BOX, 3.4, ['#6f8542', '#566b31', '#7a8648', '#5f7638'], .45); yield;
  // 유채: 이랑을 따라 노랑과 풀빛이 번갈아 보인다
  g.save(); P.path(ringP, 1); g.clip(); P.fill([[-250, -90], [214, -90], [214, 60], [-250, 60]], '#8d8a2c'); for (let i = 0; i < 260; i++) P.line([[-262 + i * 1.9, -90], [-242 + i * 1.9, 60]], 1.25, i % 7 === 6 ? '#74832f' : '#c9ad27'); P.dabs(r, 2200, [-250, 214, -80, 32], 1.5, ['#dcbf2c', '#e2c93f', '#b39a24', '#93902f'], .6); P.dabs(r, 90, [-250, 214, -80, 32], 6, ['#7f8a33', '#d9bd32'], .25); yield;
  P.fill([[214, -90], [330, -90], [330, 60], [214, 60]], '#678240'); P.fill(round([[-100, -24], [-56, -24], [-54, 16], [-102, 16]], 1), '#73843f'); g.restore(); P.line(ringP, 9, '#6b8040', 1); for (const l of trail) P.line(l.P, 5, '#6f8442'); for (const l of out) P.line(l.P, 5, '#6f8442');
  P.line(shore, 13, '#5d6d34', 1); P.line(shore, 6, '#85806b', 1); P.line(shore, 2, '#a29b88', 1); for (const l of trail) P.line(l.P, 1.9, '#a3957a'); for (const l of out) P.line(l.P, 2.8, WALK); P.line(ringP, 3.2, WALK, 1); for (const h of N.hut) P.fill(h, '#9a8c74'); yield; return [P, glowPaper(BOX, 1024, lamps().map(l => [l.x, l.y, 10, .55]))];
}
let LAMPS; function lamps() { if (LAMPS) return LAMPS; const L = []; for (let s = 8; s < ring.L; s += 34) { const q = ring.at(s, 2.2); if (inShore(q.x, q.y) > 1) L.push({ x: q.x, y: q.y, z: ground(q.x, q.y), h: 4 }); } return LAMPS = L; }
// 다리 셋: 물길 위로 살짝 솟은 돌난간 다리. 섬의 길 끝에서 강변의 길까지
const BR = N.bridge.map(([a, b], i) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], p = new Line([[a[0] - u[0] * 3, a[1] - u[1] * 3], [b[0] + u[0] * 5, b[1] + u[1] * 5]]); let z1; return { p, w: [2.3, 1.9, 1.9][i], z: s => { z1 ??= Math.max(2.4, H(...Object.values(p.at(p.L)).slice(0, 2))) + .12; const t = s / p.L; return mix(Z + .1, z1, t) + 1.7 * (1 - (2 * t - 1) ** 2); } }; });
function house() {
  const B = new Mason(), r = rng(107), stone = '#c4bdab', wood = '#87654a'; B.wall([...shore, shore[0]], .7, () => -.25, () => .95, '#948d7c');
  for (const { p, w, z } of BR) { B.ribbon(p, 0, p.L, 1.5, z, [-w, w], s => .45 + 1.5 * (2 * s / p.L - 1) ** 4, stone, 0, '#b3a68f', 0); for (const e of [-w, w - .28]) { B.ribbon(p, 0, p.L, 1.5, s => z(s) + .82, [e, e + .28], .22, stone, K.flood); for (let s = 0; s <= p.L; s += p.L / 12) { const q = p.at(s, e + .14); B.put(q.x, q.y, z(s), Math.atan2(q.dy, q.dx), m => m.box(-.17, .17, -.17, .17, -.1, 1.1, stone, K.flood)); } } for (const t of [.34, .66]) { const s = p.L * t, q = p.at(s); B.put(q.x, q.y, 0, Math.atan2(q.dy, q.dx), m => m.box(-.55, .55, -w + .25, w - .25, -1, z(s) - .4, '#a8a08e')); } }
  // 덩굴 그늘막 둘
  for (const h of N.hut) { const P = cut(h), c = P.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]), z = ground(...c), Q = P.map(q => [mix(c[0], q[0], 1.25), mix(c[1], q[1], 1.25)]); for (const q of P) B.box(q[0] - .13, q[0] + .13, q[1] - .13, q[1] + .13, z - .4, z + 2.7, wood, K.wood); B.prism(Q, z + 2.7, z + 2.95, wood, K.wood, '#5f7a35', K.paint); B.flat([...Q].reverse(), z + 2.7, '#5a4330', K.wood); }
  for (let s = 0, L = new Line([...shore, shore[0]]); s < L.L; s += 9) for (const k of [-1, 1]) { const q = L.at(s, k * (1.8 + 1.6 * r())); if (inShore(q.x, q.y) > .8) B.rock(q.x, q.y, ground(q.x, q.y) + .05, .35 + .4 * r(), Math.floor(r() * 1e6), r() < .5 ? '#8f8b80' : '#a19b8c'); } return B;
}
function details() { const B = new Mason(); for (const l of lamps()) post(B, l); return B; }
function plant() {
  const r = rng(109), T = planter(r, { free, inside: inShore, ground, lip: 1.6 }), { put, L } = T, S = new Line([...shore, shore[0]]);
  // 수양버들: 물길 쪽(남쪽)은 촘촘히, 강 쪽은 드문드문
  for (let s = 0; s < S.L; s += 8.4) for (const k of [-1, 1]) { const q = S.at(s + 3 * r(), k * (3 + 1.8 * r())); if (inShore(q.x, q.y) < 1) continue; let { x, y } = q; if (free(x, y) < .6) { const e = S.at(s, k * 9.4); x = e.x; y = e.y; if (free(x, y) < .8) continue; } const n = q.y > 22 || q.y > .064 * q.x + 27; if (r() < (n ? .36 : .95)) put('willow', x, y, (n ? 7.5 : 9.5) + 2.6 * r(), [1, 1, .9]); }
  for (const [x, y, k, h] of [[-258, 12, 'willow', 10], [-238, 6, 'zelkova', 8], [-90, 4, 'zelkova', 8.5], [-58, -14, 'cherry', 6.5], [-96, -14, 'cherry', 6], [238, 0, 'zelkova', 9], [254, 8, 'zelkova', 8], [272, 14, 'willow', 10], [226, 10, 'cherry', 6.5], [286, 16, 'cherry', 6], [-210, 12, 'cherry', 6]]) if (free(x, y) > .8) put(k, x, y, h); for (let s = 0; s < S.L; s += 3.2) for (const k of [-1, 1]) if (r() < .5) { const q = S.at(s, k * (2 + 2 * r())); if (inShore(q.x, q.y) > 1 && free(q.x, q.y) > .5) put('shrub', q.x, q.y, .8 + .9 * r()); } return L;
}
function* weeds() {
  const r = rng(113), L = [], G = [.30, .36, .06], W = [.17, .23, .07], S = new Line([...shore, shore[0]]); for (let i = 0; i < 30000 && L.length < 7000; i++) { if (i % 800 === 799) yield; const x = mix(-250, 214, r()), y = mix(-78, 32, r()); if (bloom(x, y)) L.push({ x, y, z: ground(x, y) - .03, h: .6 + .4 * r(), c: G, tip: 1.1 }); } for (let s = 0; s < S.L; s += .9) for (const k of [-1, 1]) { const q = S.at(s, k * (1.4 + 3 * r())); if (inShore(q.x, q.y) > .8 && free(q.x, q.y) > .3) L.push({ x: q.x, y: q.y, z: ground(q.x, q.y) - .04, h: .8 + 1.2 * r(), c: W, tip: r() < .4 ? .8 : 0 }); } return L;
}
function things() { const L = [], add = (kind, x, y, a = 0) => L.push({ kind, at: [x, ground(x, y), -y], face: a }); for (let s = 20; s < ring.L; s += 42) { const q = ring.at(s, -2.4); if (inShore(q.x, q.y) > 1) add('bench', q.x, q.y, Math.atan2(-q.dx, q.dy)); } for (const [x, y] of [[-78, -70], [218, -10], [-262, 9]]) add('guide', x, y); return L; }
function folk() {
  const r = rng(127), L = [], C = crowd(50, { man: 4, woman: 4, dress: 1.6, child: 1 }, 17), add = q => L.push({ ...(C.pop() ?? { kind: 'woman' }), ...q }), at = (x, y, z = ground(x, y)) => [x, z, -y], W = Array.from({ length: Math.round(ring.L / 6) }, (_, i) => { const q = ring.at(i * 6); return at(q.x, q.y); }), way = l => Array.from({ length: Math.ceil(l.L / 6) + 1 }, (_, i, A) => { const q = l.at(l.L * i / Math.ceil(l.L / 6)); return at(q.x, q.y); });
  for (let i = 0; i < 18; i++) { const s = r() * ring.L, speed = (r() < .5 ? -1 : 1) * (1 + .3 * r()), off = (r() - .5) * 1.6; add({ path: W, loop: true, s, speed, off }); if (r() < .45) add({ path: W, loop: true, s, speed, off: off + .7 }); } for (const i of [6, 10, 3]) add({ path: way(trail[i]), speed: .9, s: 10 * r() }); for (const { p, z } of BR) add({ path: Array.from({ length: 9 }, (_, i) => { const q = p.at(p.L * i / 8); return at(q.x, q.y, z(p.L * i / 8)); }), speed: 1, s: 9 * r() });
  for (const [x, y] of [[-70, 9.4], [-104, -20], [-36, -33], [77, -15], [138, 1.4]]) { const f = r() * 6; add({ act: 'photo', at: at(x, y), face: f }); add({ act: 'stand', at: at(x + 2.4 * Math.cos(f), y + 2.4 * Math.sin(f)), face: f + Math.PI }); } return L;
}
function* land() { return joinSheets([yield* sheet(BOX, 3, (x, y) => inShore(x, y) - .4, ground)]); }
export default { at: N.at, turn: N.turn, box: BOX, reach: 26, shade: [14, 4.2], leaf: [.125, .190, .045], inside: inShore, ground, lamps, land, paint, plow, house, plant, details, weeds, things, folk, busy };
