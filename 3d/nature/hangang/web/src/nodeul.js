import * as THREE from 'three';
import { std } from './look.js';
import { M, ss, mix, lit, area, Line, round, sheet, joinSheets, Paper, groundMat, K, Mason, masonMat, Eye, Grove, tufts } from './park.js';
import { People, crowd } from '../../../../shared/people.js';
import { Props } from '../../../../shared/props.js';
import { rng } from '../../../../shared/noise.js';
import N from './nodeul.json';
// 노들섬. 2026년 9월에 물가를 새로 연 뒤의 모습이다. 물가의 낮은 땅(고리 길, 정원, 풀밭)과 홍수를 막는 벽 위의 높은 땅(건물과 마당, 동쪽 숲)으로 나뉘고, 한강대교가 그 가운데를 지난다
//   자리는 nodeul.json(지도, prepare_data.py가 만든다)의 m이다: x는 섬의 긴 축(동쪽이 양수), y는 북쪽, z는 수면에서의 높이. 땅을 1.5배로 높이는 규칙은 쓰지 않는다. 다리의 상판(15m)과 맞아야 하기 때문이다
//   가까이에서만 보이는 것(나무, 난간, 벤치, 풀포기, 사람)은 첫 화면이 나온 뒤에 나누어 만든다
const RING = 4.6, HIGH = 10.5, DECK = 14.85;      // 물가 길, 서쪽 높은 땅, 다리 옆 땅의 높이
const BOX = [-362, 382, -118, 112];
const TREES = 75, FINE = 9, FOLK = 5.5;      // 나무, 난간과 벤치, 사람을 그리는 거리[100m]

// ── 자리
const shore = round(N.shore.slice(0, -1), 1, 1), ringP = round(N.ring.slice(0, -1), 1), ring = new Line(ringP, 1), inShore = area(shore), ramp = new Line(round(N.ramp, 0, 2));
// 홍수를 막는 벽: 서쪽 비탈길과 남쪽 계단에서 끊긴다. 시계 반대 방향으로 셋
const WEST = [-189, -27], WALL = [[WEST, [-182, -31], [-150, -52], [-135, -60], [-110, -66], [-62, -67]], [[-44, -67], [-14, -71], [48, -72], [88, -70], [138, -67], [175, -60], [197, -58], [217, -47], [243, -31], [253, -19], [259, -4], [260, 5], [253, 25], [245, 37], [217, 58], [200, 68], [183, 70], [150, 81], [125, 85], [90, 85], [48, 84], [0, 80], [-14, 78], [-45, 76], [-90, 70], [-130, 64], [-165, 53], [-188, 43], [-198, 28], [-200, 10], [-196, -12]]], top = area(WALL.flat());
// 한강대교의 양 가장자리[y, x]
const DW = [[138, .7], [79, -.2], [8, -3.6], [-64, -8], [-124, -12]], DE = [[150, 47.8], [89.5, 47.1], [17, 44], [-55, 39.7], [-115, 35.8]], lerp = (A, y) => { let i = 1; while (i < A.length - 1 && y < A[i][0]) i++; const [a, b] = [A[i - 1], A[i]]; return mix(a[1], b[1], (a[0] - y) / (a[0] - b[0])); }, west = y => lerp(DW, y), east = y => lerp(DE, y);
const run = ring.P.map(q => Math.max(2.4, Math.min(9, inShore(q[0], q[1]) - 4.8)));      // 고리 길의 자리마다 호안의 비탈이 쓸 수 있는 너비
const bump = (x, y) => Math.sin(x * .061 + 1) * Math.sin(y * .083) * .6 + Math.sin(x * .13 + y * .11) * .3;
function highLand(x, y) {
  if (x > -104 && x < -34 && y > -23 && y < 16) return HIGH;      // 마당 밑: 뜰의 바닥이 드러난다
  const w = west(y), e = east(y); if (x < w + 4) return mix(DECK, HIGH, ss(12, 50, w - x)) - (x > w ? (x - w) / 4 * (DECK - 11.9) : 0); if (x < e - 4) return 11.9; const d = x - e; if (d < 0) return DECK + d / 4 * (DECK - 11.9); return mix(DECK, 11.3, ss(38, 74, d)) + ss(8, 40, top(x, y)) * (1.2 + bump(x, y)) * ss(60, 90, d);
}
function lowLand(x, y, d = inShore(x, y)) {
  const r = ring.near(x, y); let i = 0; while (i < ring.S.length - 2 && r.s > ring.S[i + 1]) i++; const w = mix(run[i], run[i + 1], (r.s - ring.S[i]) / (ring.S[i + 1] - ring.S[i] || 1)); let h = mix(.95, RING, ss(.8, .8 + w, d)); if (r.d < 4.6 || d < w + 1) return h; const k = ss(4.6, 12, r.d), o = -top(x, y);
  if (x < -120) h += k * (ss(46, 0, o) ** 1.6 * 4.1 * ss(-128, -186, x) + .7 * ss(20, 60, r.d)); if (y > 0 && x < 40) h += k * 2.6 * ss(14, 1, o) * ss(30, 0, x); if (x > 100) h += k * (1.1 * ss(12, 0, o) + (.45 + .8 * Math.max(0, bump(x, y))) * ss(250, 275, x)); return h;
}
const onRamp = (x, y) => { if (x < -290 || x > -170) return 0; const r = ramp.near(x, y); return [ss(8, 2.4, r.d), mix(RING, HIGH, ss(0, 1, r.s / ramp.L))]; };
export function ground(x, y) { if (top(x, y) > 0) return highLand(x, y); const h = lowLand(x, y), q = onRamp(x, y); return q ? mix(h, q[1], q[0]) : h; }
// 장면의 자리(100m, 동쪽과 북쪽)에서 땅의 높이. 섬 밖이면 undefined
const CT = Math.cos(N.turn), ST = Math.sin(N.turn), local = (X, Y) => { const a = (X - N.at[0]) / M, b = (Y - N.at[1]) / M; return [a * CT + b * ST, -a * ST + b * CT]; };
export const onIsle = (X, Y, pad = 0) => { if (Math.abs(X - N.at[0]) > 4.6 || Math.abs(Y - N.at[1]) > 4.6) return false; const [x, y] = local(X, Y); return inShore(x, y) > -pad; };
export function isleHeight(X, Y) { if (Math.abs(X - N.at[0]) > 4.2 || Math.abs(Y - N.at[1]) > 4.2) return; const [x, y] = local(X, Y); if (inShore(x, y) >= 0) return ground(x, y) * M; }

// ── 물가의 정원들. 서쪽부터 놀이, 생태, 그라스, 틈새(계단), 다리 밑 마당, 동쪽 끝의 풀밭. 차례는 기사에서, 크기와 자리는 어림했다
const PLAY = [-163, -66], DECKS = [], GRASS = [[-108, -70], [-69, -70], [-68, -77.5], [-110, -77.5]], STAIR = [-62, -44], SCREEN = [-10, 44], MEADOW = [[222, -46], [262, -46], [296, -34], [326, -14], [341, 2], [341, 18], [326, 32], [300, 46], [268, 56], [232, 60]];
{ const r = rng(12); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) if (r() < .8) DECKS.push([-150 + i * 4.6 + r() * .6, -71.4 - j * 4.1 - r() * .4, 3.6, 3.4, .35 + .3 * (1 - j) + r() * .12]); }
// 마당: 두 건물 사이 다리 높이의 넓은 바닥. 네모난 뜰 둘이 아래층까지 뚫려 있다
const PLAZA = [-106, -24, 17], YARDS = [[-92, -72, -17, 3], [-60, -40, -15, 5]], FLOOR = 15, HALL = N.hall.slice(0, -1), SOUTH = N.south.slice(0, -1);

function paint() {
  const P = new Paper(BOX, 4096), g = P.g, r = rng(21), rough = '#4f5f2f', lawn = '#4b652e', walk = '#a8a39a', pave = '#98938a', road = '#505152', bike = '#5f5a54', soil = '#58503c', stone = '#8f8a7d', band = (L, w, c, off) => P.line(off ? Array.from({ length: 260 }, (_, i) => { const q = L.at(i / (L.loop ? 260 : 259) * L.L, off); return [q.x, q.y]; }) : L.P, w, c, L.loop && !!off);
  const spot = (n, [x0, x1, y0, y1], size, C, a) => { for (let i = 0; i < n; i++) { g.globalAlpha = a * (.4 + .6 * r()); g.fillStyle = C[Math.floor(r() * C.length)]; g.beginPath(); const s = size * (.4 + r()); g.ellipse(mix(x0, x1, r()), mix(y0, y1, r()), s, s * (.4 + .6 * r()), r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };
  g.fillStyle = rough; g.fillRect(BOX[0], BOX[2], BOX[1] - BOX[0], BOX[3] - BOX[2]); spot(2600, BOX, 4, ['#5f6b35', '#41542a', '#69693c', '#4a5b2d'], .4);
  P.line(shore, 9, '#75715f', 1); P.line(shore, 5.4, stone, 1); P.line(shore, 2.1, '#a7a296', 1);      // 물가의 돌
  // 서쪽 잔디밭과 비탈
  for (const L of N.lawn) P.fill(round(L.slice(0, -1), 1, 1), lawn); g.save(); g.beginPath(); for (const L of N.lawn) { L.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); } g.clip(); g.globalAlpha = .10; for (let i = 0; i < 40; i++) if (i % 2) P.line([[-360 + i * 6, -110], [-300 + i * 6, 110]], 6, '#8fae57'); g.globalAlpha = 1; spot(500, [-345, -110, -90, 70], 3, ['#5f7a38', '#425c2a'], .3); g.restore();
  for (const w of N.wood) { P.fill(w.slice(0, -1), '#414a29'); } spot(1500, [70, 262, -72, 86], 2.6, ['#38452a', '#4d5230', '#5a5236', '#33402a'], .5); P.line(N.wood[0], 3, '#4b5730', 1);
  // 동쪽 끝: 포장과 풀밭
  P.fill(N.quay.slice(0, -1), pave); P.fill(round(MEADOW, 1, 3), '#5b6a34'); spot(260, [262, 330, -26, 54], 3, ['#8a8a4c', '#5f7436', '#7c8544'], .4);
  { const Q = new Line(round([[214, 66], [250, 50], [268, 34], [276, 12], [292, -4], [318, -10], [338, -12]], 0, 3)); band(Q, 2.2, walk); }
  // 높은 땅: 찻길, 마당, 주차장
  const hi = WALL.flat(); g.save(); P.path(hi, 1); g.clip(); P.fill([[-60, 40], [-60, 78], [west(80), 80], [west(20), 20], [-38, 20]], pave); P.fill([[-60, -26], [-26, -26], [west(-20), -20], [west(-68), -72], [-60, -68]], pave); P.fill([[-130, -44], [-130, 24], [-106, 24], [-106, -26], [-86, -26], [-86, -50]], '#b2ac9e');
  P.fill([[east(84), 88], [84, 88], [84, -60], [66, -74], [east(-72), -76]], '#56663a'); P.fill([[48, 36], [80, 36], [80, -34], [46, -34]], pave); g.restore();
  for (const d of N.drive) P.line(round(d, 0), 6.2, '#b7b2a6'); for (const d of N.drive) P.line(round(d, 0), 5.2, road); for (const p of N.park) P.fill(p.slice(0, -1), '#66666a'); P.line(round(N.drive[3], 0), 5.2, road);
  g.globalAlpha = .8; for (let x = -84; x < -28; x += 2.6) P.line([[x, -56], [x, -61]], .14, '#e6e4dc'); for (let y = 41; y < 66; y += 2.6) P.line([[57, y], [62, y]], .14, '#e6e4dc'); for (let x = -122; x < -90; x += 2.6) P.line([[x, -47], [x, -42.5]], .14, '#e6e4dc'); g.globalAlpha = 1;
  // 길: 서쪽의 휘는 길, 비탈길, 고리(걷는 길, 풀이 난 띠, 자전거길)
  for (const p of N.path) P.line(round(p, 0), 2.3, walk); P.line(round(N.ramp, 0), 4.4, walk); P.line(round(N.step, 0), 2.2, '#9c7f5c');
  const south = [[-172, -64], [-172, -84], [-14, -84], [60, -84], [60, -70], [-14, -69], [-44, -66], [-110, -65], [-135, -59], [-150, -52]]; P.fill(south, '#6a7a3e'); P.fill([[-64, -66], [-42, -66], [-38, -82], [-68, -82]], pave); P.fill([[-14, -70], [50, -71], [52, -86], [-18, -86]], '#8d8a84'); P.fill(GRASS, '#aa9f88'); P.fill([[-152, -68], [-109, -69.5], [-109, -80], [-152, -80]], '#7b7356');
  { g.beginPath(); g.ellipse(...PLAY, 10.5, 6.4, -.25, 0, 7); g.fillStyle = '#c2835a'; g.fill(); g.beginPath(); g.ellipse(PLAY[0] - 2.5, PLAY[1] + .5, 6, 3.8, -.2, 0, 7); g.fillStyle = '#d3a878'; g.fill(); g.beginPath(); g.ellipse(PLAY[0] + 5, PLAY[1] - 1.4, 3, 2.3, .4, 0, 7); g.fillStyle = '#6f9a90'; g.fill(); }
  band(ring, 9.4, '#7f7f5c'); band(ring, 3.7, walk, -2.25); band(ring, 2.9, bike, 2.4); band(ring, 1.1, '#6a7c3f', .2); g.setLineDash([1.5, 3.5]); g.lineCap = 'butt'; band(ring, .10, '#a8a396', 2.4); g.setLineDash([]); g.lineCap = 'round';
  // 가로등이 비추는 자리
  const G = new Paper(BOX, 1024), L = lampSpots(), h = G.g; h.fillStyle = '#000'; h.fillRect(BOX[0], BOX[2], 1e3, 1e3); h.globalCompositeOperation = 'lighter'; const pool = (x, y, s, a) => { const q = h.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.35, `rgba(255,255,255,${a * .42})`); q.addColorStop(1, 'rgba(255,255,255,0)'); h.fillStyle = q; h.fillRect(x - s, y - s, s * 2, s * 2); }; for (const l of L) pool(l.x, l.y, 11, .62); for (let x = SCREEN[0]; x <= SCREEN[1]; x += 8) pool(x, -76, 12, .22); for (const q of [[-150, -72], [-128, -73], [-90, -73], [-53, -73]]) pool(...q, 12, .3);
  return [P, G];
}
let LAMPS; function lampSpots() {
  if (LAMPS) return LAMPS; const L = [], add = (x, y, h = 4.6) => L.push({ x, y, z: ground(x, y), h }); for (let s = 6; s < ring.L; s += 24) { const q = ring.at(s, .2); add(q.x, q.y); } for (const p of N.path.slice(1, 3)) { const l = new Line(p); for (let s = 14; s < l.L - 8; s += 30) { const q = l.at(s, 2); add(q.x, q.y, 3.6); } } for (const q of [[-184, 24], [-184, -8], [-168, 49], [-130, 60], [-90, 63], [-50, 68], [-150, -44], [54, 34], [70, 34], [82, 20], [82, -14], [50, -30]]) add(...q); for (const [x, y] of [[-100, 12], [-66, 9], [-66, -19], [-30, 10], [-16, -14], [-30, -20]]) L.push({ x, y, z: FLOOR, h: 4 }); return LAMPS = L;
}
// 가로등의 머리: 멀리서도 빛점으로 보인다(life.js의 lamps). [장면의 x, y, z]
export const isleLamps = () => lampSpots().map(l => [N.at[0] + (l.x * CT - l.y * ST) * M, N.at[1] + (l.x * ST + l.y * CT) * M, (l.z + l.h) * M, l.h]);

// ── 건물과 벽. 지도의 윤곽에 맞춘 낮은 상자들이고, 겉모습은 사진을 보고 단순하게 새로 그렸다
function build() {
  const B = new Mason(), conc = '#b9b6ae', white = '#d9d7d0', dark = '#3a3f42', wood = '#9a7650', r = rng(31);
  B.wall([...shore, shore[0]], .9, () => -.25, () => 1.05, '#9d988b');      // 물가의 돌 턱
  const up = (x, y) => { const w = west(y), e = east(y), u = x > w && x < e; return (u ? 12.1 : highLand(x, y) + 1); }, lo = (x, y) => Math.min(lowLand(x, y), RING + 3) - .8; for (const w of WALL) B.wall(w, .7, lo, up, '#c4c2ba');
  for (const [x, y, z] of [[-189, -27, 11.6], [-196, -12, 11.6]]) B.box(x - .6, x + .6, y - .6, y + .6, z - 5, z + .3, conc);
  // 다리 두 상판 사이의 화단
  { const c0 = y => (west(y) + east(y)) / 2 - 4.1, c1 = y => (west(y) + east(y)) / 2 + 4.1; for (let y = -70; y < 80; y += 10) B.quad([[c0(y), y, 15], [c1(y), y, 15], [c1(y + 10), y + 10, 15], [c0(y + 10), y + 10, 15]], '#5a7038', K.paint); for (const y of [-70, 80]) B.quad(y < 0 ? [[c0(y), y, 11], [c1(y), y, 11], [c1(y), y, 15], [c0(y), y, 15]] : [[c1(y), y, 11], [c0(y), y, 11], [c0(y), y, 15], [c1(y), y, 15]], conc); }
  // 마당과 뜰
  const [px, y0, y1] = PLAZA, xe = -3, H = [...YARDS]; { const X = [px, ...H.flatMap(q => [q[0], q[1]]), xe]; for (let i = 0; i < X.length - 1; i++) { const yard = H.find(q => q[0] === X[i]), slab = (a, b) => { const e = i === X.length - 2; B.quad([[X[i], a, FLOOR], [e ? west(a) - .3 : X[i + 1], a, FLOOR], [e ? west(b) - .3 : X[i + 1], b, FLOOR], [X[i], b, FLOOR]], '#b4aea1', K.stone); }; if (yard) { slab(y0, yard[2]); slab(yard[3], y1); } else slab(y0, y1); } }
  for (const [a, b, c, d] of H) { const g = [['s', [[b, d, HIGH], [a, d, HIGH], [a, d, FLOOR], [b, d, FLOOR]]], ['n', [[a, c, HIGH], [b, c, HIGH], [b, c, FLOOR], [a, c, FLOOR]]], ['w', [[b, c, HIGH], [b, d, HIGH], [b, d, FLOOR], [b, c, FLOOR]]], ['e', [[a, d, HIGH], [a, c, HIGH], [a, c, FLOOR], [a, d, FLOOR]]]]; for (const [, q] of g) B.quad([q[1], q[0], q[3], q[2]].map(v => v), white, K.glass); B.flat([[a, c], [b, c], [b, d], [a, d]], HIGH + .1, '#8f8a7d'); B.flat([[a + 3, c + 3], [b - 3, c + 3], [b - 3, d - 3], [a + 3, d - 3]], HIGH + .5, '#5f7a38', K.paint); B.wall([[a + 3, c + 3], [b - 3, c + 3], [b - 3, d - 3], [a + 3, d - 3], [a + 3, c + 3]], .3, () => HIGH, () => HIGH + .6, conc); B.wall([[a, c], [b, c], [b, d], [a, d], [a, c]], -.3, () => FLOOR - .1, () => FLOOR + .45, conc); }
  B.quad([[px, y0, HIGH - .5], [-28, y0, HIGH - .5], [-28, y0, FLOOR], [px, y0, FLOOR]], white, K.glass); B.quad([[west(17), y1, HIGH], [px, y1, HIGH], [px, y1, FLOOR], [west(17), y1, FLOOR]], white, K.glass);
  // 서쪽 잔디마당으로 내려가는 넓은 계단: 앉는 단과 오르내리는 단
  for (let i = 0; i < 9; i++) { const z = FLOOR - i * .5, x = px - i * 1.5; B.box(x - 1.5, x, y0, y1, HIGH - .6, z, i % 2 ? '#b7b2a6' : '#a89f8f', K.stone, i % 2 ? '#bdb8ac' : wood, i % 2 ? K.stone : K.wood); }
  B.box(px - 13.6, px, y0 - .5, y0, HIGH - .5, FLOOR + .5, conc); B.box(px - 13.6, px, y1, y1 + .5, HIGH - .5, FLOOR + .5, conc);
  // 공연장: 낮은 유리 층 위에 골 진 금속판을 두른 큰 상자
  B.prism(HALL, 9.8, 19.6, white, K.glass, '#a5a398'); B.box(-78.5, -38.4, 21, 54.4, 19.6, 26, '#a9b5aa', K.metal, '#b9b8ae', K.paint); B.box(-78.9, -38, 20.6, 54.8, 25.7, 26.4, '#d6d6ce', K.paint, '#b5b4aa', K.paint); B.box(-108, -86, 24, 52.4, 19.6, 22.6, '#7e8a86', K.metal, '#a9a89f', K.paint); for (let i = 0; i < 5; i++) B.box(-74 + i * 7, -70.5 + i * 7, 28, 32, 26, 27.6, '#8b8f90', K.metal);
  B.box(-113.6, -78, 20.2, 24, 19.6, 20.6, conc);
  // 남쪽 건물: 흰 틀에 큰 창이 있는 세 층
  B.prism(SOUTH, 9.8, 23, white, K.glass, '#aaa79c'); B.box(-46, -38, -38, -30, 23, 26.6, white, K.paint, '#aaa'); B.box(-82, -70, -36, -29, 23, 25.6, '#8c9290', K.metal);
  // 흰 기둥을 벽 앞에 세워 깊이를 준다. 옥상에는 화단과 앉을 자리
  const side = P => area(P)(...(q => [q.x + q.dy * .4, q.y - q.dx * .4])(new Line([...P, P[0]]).at(1))) > 0 ? -1 : 1, belt = (P, z0, z1, w) => { const s = side(P); P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); B.put(a[0], a[1], 0, Math.atan2(b[1] - a[1], b[0] - a[0]), m => m.box(-w, l + w, s > 0 ? -w : 0, s > 0 ? 0 : w, z0, z1, white, K.paint, white, K.paint, '')); }); };
  const fins = (P, z0, z1, gap) => { const l = new Line([...P, P[0]]), s = side(P), n = Math.round(l.L / gap); for (let i = 0; i < n; i++) { const q = l.at(i / n * l.L); B.put(q.x, q.y, 0, Math.atan2(q.dy, q.dx), m => m.box(-.24, .24, s > 0 ? -.55 : 0, s > 0 ? 0 : .55, z0, z1, white, K.paint)); } }; fins(SOUTH, 9.8, 23.4, 5.2); for (const z of [14, 18.4]) belt(SOUTH, z, z + .5, .3); belt(SOUTH, 22.5, 24.1, .4);
  for (const [a, b, c, d] of [[-66, -50, -33, -28.5], [-36, -28, -40, -28], [-84, -78, -44, -38]]) { B.box(a, b, c, d, 23, 23.55, '#a8a294', K.stone, '#4f6430', K.paint); }
  // 동쪽 건물과 승강기 탑
  B.box(53.2, 66.6, -12.6, 22, 14.4, 22.4, white, K.glass, '#a7a59b'); fins([[53.2, -12.6], [66.6, -12.6], [66.6, 22], [53.2, 22]], 14.4, 22.2, 4.4); B.box(52.8, 67, -13, 22, 22.2, 23.3, '#cfcdc5', K.stone, '#a7a59b'); B.box(56, 63.5, 22, 29.4, 14.4, 27.5, conc, K.stone); B.box(55.6, 63.9, 21.6, 29.8, 27.2, 28, dark, K.metal);
  // 찻길을 건너는 구름다리: 흰 지붕
  { const y = 25.5, a = -38, b = 56, z = 21.2; B.box(a, b, y - 2.1, y + 2.1, z - .7, z, '#cfcdc5', K.paint, wood, K.wood, ''); B.box(a - 1, b, y - 2.5, y + 2.5, z + 3.1, z + 3.4, '#e4e3dd', K.paint, '#e4e3dd', K.paint, ''); for (let x = a + 2; x < b; x += 5.6) for (const s of [-2, 2]) B.box(x - .09, x + .09, y + s - .09, y + s + .09, z, z + 3.1, '#dadad4', K.paint); for (const s of [-2.05, 2.05]) B.box(a, b, y + s - .03, y + s + .03, z + .1, z + 1.15, '#9fb0b2', K.glass, '#cfcdc5'); for (const x of [-9, (west(25) + east(25)) / 2, 50]) B.box(x - .8, x + .8, y - .8, y + .8, 11, z - .6, conc); B.box(a, b, y - .25, y + .25, z + 3.0, z + 3.1, '#ffd9a0', K.lamp, '#ffd9a0', K.lamp, 't'); }
  B.box(-15, -10, 19, 23.4, 14.6, 25, conc, K.stone); B.box(-15.3, -9.7, 18.7, 23.7, 24.6, 25.3, white, K.paint);
  // 틈새정원: 벽을 가르고 내려가는 계단. 가운데로 오르내리고 양쪽은 풀과 앉을 돌이다
  { const [a, b] = STAIR, z0 = ground((a + b) / 2, -66.2), n = 18, d = 14.6 / n, zz = i => mix(z0, RING, i / n); for (let i = 0; i < n; i++) B.box(a + 5.4, b - 5.4, -67.2 - (i + 1) * d, -67.2 - i * d, RING - .6, zz(i), '#bcb7ab', K.stone); for (let i = 0; i < 6; i++) for (const s of [0, 1]) { const x0 = s ? b - 5 : a, x1 = s ? b : a + 5, q = 14.6 / 6; B.box(x0, x1, -67.2 - (i + 1) * q, -67.2 - i * q, RING - .6, zz(i * 3) - .35, i % 2 ? '#b0aa9c' : '#5c7238', i % 2 ? K.stone : K.paint); } for (const x of [a - .5, b, a + 5, b - 5.4]) B.quad([[x, -67, RING - .6], [x, -81.8, RING - .6], [x, -81.8, RING + .5], [x, -67, z0 + .5]].reverse(), conc), B.quad([[x + .4, -67, RING - .6], [x + .4, -81.8, RING - .6], [x + .4, -81.8, RING + .5], [x + .4, -67, z0 + .5]], conc), B.quad([[x, -81.8, RING + .5], [x + .4, -81.8, RING + .5], [x + .4, -67, z0 + .5], [x, -67, z0 + .5]], '#c9c5ba'), B.quad([[x, -81.8, RING - .6], [x + .4, -81.8, RING - .6], [x + .4, -81.8, RING + .5], [x, -81.8, RING + .5]], conc);
    B.quad([[a, -67.2, RING - .6], [b, -67.2, RING - .6], [b, -67.2, z0], [a, -67.2, z0]], conc); }
  // 다리 밑의 영상 벽
  for (let x = SCREEN[0]; x < SCREEN[1] - 6; x += 9) { const y = mix(-71.2, -72, (x + 14) / 62) - .35; B.box(x - .25, x + 8.05, y - .1, y + .1, 5.7, 10.9, dark, K.paint); B.quad([[x, y - .16, 6], [x + 7.8, y - .16, 6], [x + 7.8, y - .16, 10.6], [x, y - .16, 10.6]], '#000000', K.media, 7.8, 4.6, x); }
  // 생태정원의 앉는 널마루, 놀이정원의 통나무, 돌
  for (const [x, y, w, d, h] of DECKS) B.box(x, x + w, y - d, y, RING - .3, RING + h, '#7d6a52', K.wood, h > .5 ? '#a8835a' : '#96744e', K.wood);
  for (let i = 0; i < 7; i++) { const a = -.4 + i * .36, x = PLAY[0] + Math.cos(a) * 7.4, y = PLAY[1] + Math.sin(a) * 4.2, h = .35 + .5 * r(); B.put(x, y, RING, a, m => { for (let k = 0; k < 6; k++) { const p = k * Math.PI / 3, q = p + Math.PI / 3; m.quad([[Math.cos(p) * .28, Math.sin(p) * .28, 0], [Math.cos(q) * .28, Math.sin(q) * .28, 0], [Math.cos(q) * .28, Math.sin(q) * .28, h], [Math.cos(p) * .28, Math.sin(p) * .28, h]], '#86623f', K.wood); } }); B.flat(Array.from({ length: 6 }, (_, k) => { const p = k * Math.PI / 3; return [x + Math.cos(p + a) * .28, y + Math.sin(p + a) * .28]; }), RING + h, '#c09a68', K.wood); } for (const [x, y, a, l] of [[-166, -64, .5, 4.4], [-160, -68.5, -.3, 3.6], [-156.5, -63.6, 1.2, 3.2]]) B.put(x, y, RING, a, m => { m.box(-l / 2, l / 2, -.2, .2, .25, .62, '#8a653f', K.wood, '#9c7650', K.wood, ''); for (const s of [-1, 1]) m.box(s * l * .36 - .12, s * l * .36 + .12, -.32, .32, 0, .3, '#6e4f32', K.wood); });
  const rock = (x, y, s) => B.rock(x, y, ground(x, y) + s * .15, s, Math.floor(r() * 1e6), r() < .5 ? '#8f8b80' : '#a19b8c'); for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = Math.sqrt(r()); rock(293 + Math.cos(a) * 32 * d, 12 + Math.sin(a) * 26 * d, .5 + r() * .8); } for (let i = 0; i < 10; i++) rock(PLAY[0] + (r() - .5) * 26, PLAY[1] + 6 + (r() - .5) * 3, .4 + r() * .4); for (let s = 0; s < ring.L; s += 9) { const q = ring.at(s), w = inShore(q.x, q.y), p = ring.at(s, w - 2 + r()); rock(p.x, p.y, .5 + r() * .5); }
  // 서쪽 잔디마당의 낮은 무대, 주차장의 자동차와 먹을거리 트럭
  B.box(-187, -179, 2, 18, HIGH - .2, HIGH + .7, '#6f5a44', K.wood, '#a07c54', K.wood);
  const car = (x, y, a, c) => B.put(x, y, ground(x, y), a, m => { m.box(-2.2, 2.2, -.88, .88, .32, .86, c, K.paint); { const A = [[-1.75, -.80], [1.15, -.80], [1.15, .80], [-1.75, .80]], U = [[-1.25, -.62], [.45, -.62], [.45, .62], [-1.25, .62]]; A.forEach((a, k) => { const e = (k + 1) % 4; m.quad([[...a, .86], [...A[e], .86], [...U[e], 1.45], [...U[k], 1.45]], '#14181b', K.paint); }); m.quad(U.map(q => [...q, 1.45]), c, K.paint); } m.box(-1.6, 1.6, -.9, .9, .05, .36, '#111213', K.paint); }), paintC = ['#d8d8d4', '#2a2c30', '#8d9194', '#f0efe9', '#33466a', '#6d1f1c', '#c9c4b8']; for (let i = 0; i < 21; i++) if (r() < .62) car(-82.7 + i * 2.6, -58.6, Math.PI / 2 * (r() < .5 ? 1 : -1), paintC[Math.floor(r() * 7)]); for (let i = 0; i < 9; i++) if (r() < .6) car(59.5, 42.3 + i * 2.6, r() < .5 ? 0 : Math.PI, paintC[Math.floor(r() * 7)]);
  for (const [i, c] of ['#c86b45', '#4d8a86', '#d9b45a'].entries()) B.put(-118 + i * 9, -45, HIGH + .02, 0, m => { m.box(-2.6, 1.2, -1, 1, .7, 2.9, c, K.paint, '#e8e6df', K.paint, ''); m.box(1.25, 2.6, -.95, .95, .6, 2.2, '#e8e6df', K.paint); m.box(1.7, 2.63, -.8, .8, 1.3, 2.05, '#14181b', K.paint); m.box(-2.2, .8, -1.04, -1, 1.5, 2.4, '#ffd9a0', K.lamp); m.quad([[-2.3, -2.1, 2.35], [.9, -2.1, 2.35], [.9, -1, 2.75], [-2.3, -1, 2.75]], c, K.paint); m.quad([[.9, -2.1, 2.33], [-2.3, -2.1, 2.33], [-2.3, -1, 2.73], [.9, -1, 2.73]], '#c9c4b8', K.paint); for (const x of [-1.8, 1.9]) m.box(x - .35, x + .35, -1.02, 1.02, .02, .7, '#141414', K.paint); });
  return B;
}
// 가까이에서만 보이는 것: 난간, 가로등, 옥상과 마당의 화단
function details() {
  const B = new Mason(), dark = '#4a4f52', flat = z => () => z; for (const l of lampSpots()) { const { x, y, z, h } = l; B.box(x - .06, x + .06, y - .06, y + .06, z - .1, z + h, dark, K.paint); B.box(x - .16, x + .16, y - .16, y + .16, z, z + .3, dark, K.paint); B.box(x - .22, x + .22, y - .22, y + .22, z + h - .34, z + h - .02, '#ffd6a0', K.lamp); B.box(x - .28, x + .28, y - .28, y + .28, z + h - .02, z + h + .05, dark, K.paint); }
  WALL.forEach(w => { let L = []; const go = () => { if (L.length > 1) B.rail(L, (x, y) => highLand(x, y) + 1.0, .7, '#6a6f72', 2); L = []; }; const l = new Line(w); for (let s = 0; s <= l.L; s += 4) { const q = l.at(s, -.35), c = q.x > west(q.y) - 1 && q.x < east(q.y) + 1; if (c) go(); else L.push([q.x, q.y]); } go(); });
  for (const [a, b, c, d] of YARDS) B.rail([[a - .15, c - .15], [b + .15, c - .15], [b + .15, d + .15], [a - .15, d + .15], [a - .15, c - .15]], flat(FLOOR + .45), .65); B.rail([[-104, 16.7], [west(17) - .5, 16.7]], flat(FLOOR)); B.rail([[-104, -23.7], [-86, -23.7]], flat(FLOOR));
  const n = 18, mid = (STAIR[0] + STAIR[1]) / 2, z0 = ground(mid, -66.2), slope = (x, y) => mix(z0, RING, Math.min(1, Math.max(0, (-67.2 - y) / 14.6))); for (const x of [mid - 3.4, mid, mid + 3.4]) B.rail([[x, -67.4], [x, -81.6]], slope, 1, '#6a6f72', 1.6);
  for (const y of [-20, 8]) for (let x = -34; x < -12; x += 9) { B.box(x, x + 5, y, y + 1.6, FLOOR, FLOOR + .55, '#a59f92', K.stone, '#4d5c30', K.paint); } for (let i = 0; i < 6; i++) B.box(-33 + i * 5, -31 + i * 5, -4, -3.4, FLOOR + .36, FLOOR + .45, '#9a7650', K.wood), B.box(-32.8 + i * 5, -32.6 + i * 5, -3.95, -3.45, FLOOR, FLOOR + .36, dark, K.paint), B.box(-31.4 + i * 5, -31.2 + i * 5, -3.95, -3.45, FLOOR, FLOOR + .36, dark, K.paint);
  B.rail(round([[-190, -21], [-200, -24.5], [-212, -21.6], [-226, -13]], 0), ground, 1, '#8a6a48', 2); return B;
}

// ── 심는 자리. 길과 건물 위에는 심지 않는다
function plant() {
  const r = rng(17), L = [], paths = [...N.path.map(p => new Line(p)), new Line(N.ramp), new Line(N.step), ...N.drive.map(d => new Line(d))], free = (x, y, k = 3) => paths.every(p => p.near(x, y).d > k) && ring.near(x, y).d > k + 2.4, put = (kind, x, y, h) => { if (inShore(x, y) > .8) L.push({ kind, x, y, z: ground(x, y), h }); }, pick = o => { let q = r() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((q -= o[k]) <= 0) return k; };
  const wood = (P, step, mixed, size) => { const f = area(P), X = P.map(q => q[0]), Y = P.map(q => q[1]); for (let y = Math.min(...Y); y < Math.max(...Y); y += step * .87) for (let x = Math.min(...X); x < Math.max(...X); x += step) { const a = x + (r() - .5) * step, b = y + (r() - .5) * step; if (f(a, b) > 2 && Math.abs(top(a, b)) > 2.2 && free(a, b, 3.4)) { const k = pick(mixed); put(k, a, b, size * (k === 'pine' ? .95 : 1) * (.72 + .5 * r())); } } };
  wood(N.wood[0].slice(0, -1), 6.4, { oak: 6, zelkova: 3, pine: 1, cherry: .6 }, 12.5); wood(N.wood[1].slice(0, -1), 6, { oak: 4, zelkova: 2, willow: 1 }, 9.5); wood(N.wood[2].slice(0, -1), 6, { oak: 3, zelkova: 3, cherry: 1 }, 9); wood(N.wood[3].slice(0, -1), 6, { oak: 3, zelkova: 2, cherry: 1 }, 8.5);
  // 서쪽 풀밭의 큰 나무: 한곳에 모이거나 홀로 선다
  for (const [x, y, k, h] of [[-331, 14, 'willow', 11], [-338, 2, 'willow', 9.5], [-326, 24, 'zelkova', 9], [-318, -52, 'zelkova', 11], [-308, -58, 'oak', 9.5], [-323, -44, 'oak', 8], [-268, 50, 'zelkova', 10], [-262, 44, 'oak', 8.5], [-236, 52, 'zelkova', 9.5], [-243, -66, 'zelkova', 10.5], [-233, -62, 'cherry', 7], [-224, -66, 'cherry', 6.5], [-212, -64, 'zelkova', 9], [-289, 41, 'cherry', 6.5], [-292, -30, 'zelkova', 9.5], [-256, -24, 'oak', 9]]) if (free(x, y, 2)) put(k, x, y, h);
  // 정원과 마당
  for (const [x, y] of [[-104, -72], [-97, -75], [-88, -71.6], [-80, -75.4], [-73, -71.6]]) put('zelkova', x, y, 6.5 + 2 * r()); for (const [x, y] of [[-176, -66], [-172, -72], [-154, -60.6], [-30, -76], [-22, -74], [-36, -73.4]]) put('cherry', x, y, 5.5 + 1.5 * r()); for (const [a, b, c, d] of YARDS) for (const [u, v] of [[.32, .35], [.66, .62]]) L.push({ kind: 'maple', x: mix(a, b, u), y: mix(c, d, v), z: HIGH + .5, h: 5.6 + r() });
  for (const [x, y] of [[-138, -33], [-138, -20], [-138, -7], [-138, 8], [-138, 20], [-34, 60], [-24, 61], [-18, 36], [-20, 48], [-20, -34], [-18, -46], [-24, -60], [73, 32], [74, -6], [73, -24], [72, 12], [58, -40], [66, -46], [52, -52], [62, 76], [74, 76]]) if (free(x, y, 2.6) && area(HALL)(x, y) < -2) put(r() < .5 ? 'zelkova' : 'oak', x, y, 7.5 + 2 * r());
  for (let s = 0; s < ring.L; s += 7) { const q = ring.at(s), w = inShore(q.x, q.y), n = q.y > 20; if (r() < (n ? .5 : .2) && w > 6.6) { const p = ring.at(s, w - 2.4 - r()); if (p.x < west(p.y) - 6 || p.x > east(p.y) + 6) put(r() < .6 ? 'willow' : 'oak', p.x, p.y, 4.5 + 3 * r()); } }
  const low = (x, y, h) => put(r() < .82 ? 'shrub' : 'azalea', x, y, h);      // 호안과 벽 밑의 떨기나무
  for (let s = 0; s < ring.L; s += 2.6) { const q = ring.at(s), w = inShore(q.x, q.y); for (let k = 0; k < 2; k++) if (r() < .42) { const p = ring.at(s, mix(5.6, w - 1.8, r())); if (w > 6.4 && (p.x < west(p.y) - 1 || p.x > east(p.y) + 1)) low(p.x, p.y, .9 + 1.1 * r()); } } for (const w of WALL) { const l = new Line(w); for (let s = 2; s < l.L; s += 3.4) { const p = l.at(s, 1.6 + r()); if (r() < .7 && free(p.x, p.y, 1.6) && !(p.x > west(p.y) - 3 && p.x < east(p.y) + 3) && !(p.x > STAIR[0] - 2 && p.x < STAIR[1] + 2 && p.y < 0)) low(p.x, p.y, 1 + 1.2 * r()); } }
  for (let y = -68; y < 78; y += 3) for (const s of [-2, 1.6]) if (r() < .75) L.push({ kind: 'shrub', x: (west(y) + east(y)) / 2 + s, y, z: 15, h: .8 + .5 * r() }); return L;
}
function weeds() {
  const r = rng(23), L = [], add = (x, y, h, c, tip) => L.push({ x, y, z: ground(x, y) - .03, h, c, tip }), G = [.15, .22, .06], Y = [.30, .28, .11], S = [.20, .24, .12]; const gr = area(GRASS);
  for (let i = 0; i < 900; i++) { const x = mix(-111, -67, r()), y = mix(-78, -69.5, r()); if (gr(x, y) > .3 && Math.sin(x * .55) + Math.sin(y * 1.1 + x * .2) > .1) add(x, y, .9 + .9 * r(), r() < .5 ? Y : S, r()); }      // 그라스정원
  for (let s = 0; s < ring.L; s += .9) { const q = ring.at(s, .2 + (r() - .5) * .7); add(q.x, q.y, .45 + .5 * r(), r() < .5 ? G : S, r() < .4 ? .8 : 0); }      // 고리 길의 풀이 난 띠
  for (let s = 0; s < ring.L; s += .8) { const q = ring.at(s), w = inShore(q.x, q.y); if (w > 6.5) { const p = ring.at(s, mix(5.2, w - 1.4, r())); if (p.x < west(p.y) - 1 || p.x > east(p.y) + 1) add(p.x, p.y, .7 + 1.0 * r(), r() < .6 ? G : Y, r() < .3 ? .9 : 0); } }
  for (let i = 0; i < 700; i++) { const a = r() * 6.28, d = Math.sqrt(r()), x = 294 + Math.cos(a) * 36 * d, y = 12 + Math.sin(a) * 40 * d; if (area(MEADOW)(x, y) > 1) add(x, y, .35 + .5 * r(), r() < .6 ? G : Y, r() < .25 ? .7 : 0); }
  for (let i = 0; i < 260; i++) { const x = mix(-152, -110, r()), y = mix(-80, -68.5, r()); if (!DECKS.some(d => x > d[0] - .3 && x < d[0] + d[2] + .3 && y < d[1] + .3 && y > d[1] - d[3] - .3)) add(x, y, .5 + .6 * r(), r() < .5 ? G : S, r() < .5 ? .8 : 0); } for (const [a, b, c, d] of YARDS) for (let i = 0; i < 70; i++) L.push({ x: mix(a + 3.6, b - 3.6, r()), y: mix(c + 3.6, d - 3.6, r()), z: HIGH + .48, h: .4 + .6 * r(), c: r() < .6 ? G : S, tip: r() < .3 ? .7 : 0 }); return L;
}
function things() {
  const L = [], add = (kind, x, y, a = 0, z = ground(x, y)) => L.push({ kind, at: [x, z, -y], face: a }); for (let s = 14; s < ring.L; s += 36) { const q = ring.at(s, -4.7); if (q.x > west(q.y) - 3 && q.x < east(q.y) + 3) continue; add('bench', q.x, q.y, Math.atan2(-q.dx, q.dy)); if (s % 72 < 36) { const p = ring.at(s + 2.4, -4.7); add('bin', p.x, p.y, 0); } }      // 벤치는 강을 본다
  for (const [x, y] of [[-184, 12], [-184, 4], [-150, 50], [-160, 47]]) add('bench', x, y, x < -170 ? 0 : -Math.PI / 2); for (const [x, y, a] of [[-104, -76.4, -Math.PI / 2], [-92, -76.6, -Math.PI / 2], [-78, -76.6, -Math.PI / 2]]) add('seat', x, y, a); for (const [x, y] of [[-26, 4], [-20, -8], [-98, -21], [-36, 12]]) add('parasol', x, y, 0, FLOOR); for (const [x, y] of [[-128, 32], [-122, 38], [-128, -34]]) add('parasol', x, y);
  for (const [x, y, a] of [[-70, -64.5, 0], [-36, -79, -Math.PI / 2], [-282, 46, .6], [54, 31, Math.PI], [270, -36, 0]]) add('guide', x, y, a); add('rack', -30, -79.6, -Math.PI / 2); add('rack', -174, -76, -Math.PI / 2); for (let i = 0; i < 5; i++) { add('bike', -31.1 + i * .55, -79.6, -Math.PI / 2); if (i % 2) add('bike', -175.1 + i * .55, -76, Math.PI / 2); } return L;
}
// ── 사람: 고리 길을 걷고, 마당과 계단, 잔디에 앉고, 물가를 바라본다
const wave = (h, c, w) => { const d = Math.abs(((h - c) % 24 + 36) % 24 - 12); return Math.exp(-d * d / w / w); }, busy = h => Math.min(1, .04 + .25 * wave(h, 8, 1.8) + .65 * wave(h, 14.5, 4) + .8 * wave(h, 19.2, 2.6));
function folk() {
  const r = rng(41), L = [], C = crowd(90, { man: 4, woman: 4, dress: 1, child: 1 }, 8), who = () => C.pop() ?? { kind: 'man' }, at = (x, y, z = ground(x, y)) => [x, z, -y], add = (p, q) => L.push({ ...who(), ...p, ...q }), loop = off => Array.from({ length: Math.round(ring.L / 7) }, (_, i) => { const q = ring.at(i * 7, off); return at(q.x, q.y); }), W = loop(-2.25);
  for (let i = 0; i < 26; i++) { const s = r() * ring.L, k = r(); add({ path: W, loop: true, s, speed: (r() < .5 ? -1 : 1) * (1 + .35 * r()), off: (r() - .5) * 2 }); if (k < .4) add({ path: W, loop: true, s, speed: L.at(-1).speed, off: L.at(-1).off + .7 }); }
  const X = [[-30, -18], [-20, 12], [-66, 12], [-98, -20], [-34, 0], [-14, -4]]; for (let i = 0; i < 9; i++) { const a = X[i % 6], b = X[(i * 2 + 1) % 6]; if (i % 2) add({ path: [at(...a, FLOOR), at(...b, FLOOR)], speed: 1.1 }); else { const f = r() * 6; add({ act: 'talk', at: at(a[0] + 1.6, a[1], FLOOR), face: f }); add({ act: 'talk', at: at(a[0] + 1.6 + Math.cos(f) * 1.1, a[1] + Math.sin(f) * 1.1, FLOOR), face: f + Math.PI }); } }
  for (let i = 0; i < 12; i++) { const k = 1 + Math.floor(r() * 4) * 2; add({ act: 'sit', seat: .5, at: at(PLAZA[0] - k * 1.5 - .12, PLAZA[1] + 3 + i * 3 + r(), FLOOR - k * .5), face: Math.PI }); }
  for (const [x, y, w, d, h] of DECKS) if (r() < .55) add({ act: 'sit', seat: h, at: at(x + w * (.3 + .4 * r()), y - d - .12, RING), face: -Math.PI / 2 }); for (let i = 0; i < 8; i++) add({ act: r() < .5 ? 'photo' : 'look', at: at(-335 + r() * 8, -30 + i * 8), face: Math.PI + (r() - .5) * .6 }); for (let i = 0; i < 6; i++) add({ act: 'stand', at: at(-6 + i * 7 + r() * 3, -78 - r() * 2), face: Math.PI / 2 }); return L;
}

export class Nodeul {
  constructor(scene) {
    this.scene = scene; const root = this.root = new THREE.Group(); root.position.set(N.at[0], 0, -N.at[1]); root.rotation.y = N.turn; root.scale.setScalar(M); scene.add(root); root.updateMatrixWorld(true); this.eye = new Eye(root); this.state = 0; this.v = new THREE.Vector3();
    const [paper, glow] = paint(), low = sheet(BOX, 3, (x, y) => Math.min(inShore(x, y) - .4, .35 - top(x, y)), (x, y) => { const h = lowLand(x, y), q = onRamp(x, y); return q ? mix(h, q[1], q[0]) : h; }), up = sheet(BOX, 3, (x, y) => top(x, y) + .35, highLand);
    this.land = new THREE.Mesh(joinSheets([low, up]), groundMat(paper, glow)); this.land.castShadow = this.land.receiveShadow = true; this.mat = masonMat(); this.house = new THREE.Mesh(build().done(), this.mat); this.house.castShadow = this.house.receiveShadow = true; root.add(this.land, this.house);
    this.grove = new Grove(root, plant()); const B = this.blob = this.grove.blobs(); B.castShadow = true; B.receiveShadow = false; scene.add(B); this.n = B.count;
    // 단순한 나무는 화면에는 나오지 않고(진짜 나무가 나올 때), 그림자 지도와 물에 비친 모습에만 그린다
    B.onBeforeShadow = () => { B.count = this.n; }; B.onAfterShadow = () => { B.count = this.full ? 0 : this.n; };
  }
  mirror(on) { if (this.full) { this.blob.count = on ? this.n : 0; this.grove.show(!on && this.near); } }
  // 가까운 모습을 조금씩 만든다. 한 토막마다 yield
  *work() {
    const root = this.root; yield* this.grove.grow(TREES / M); const D = this.fine = new THREE.Mesh(details().done(), this.mat); D.castShadow = D.receiveShadow = true; D.layers.set(1); root.add(D); D.visible = false; yield; this.weed = tufts(root, weeds(), 2.2); this.weed.visible = false; yield;
    this.props = new Props(root, std, things(), { far: 1 }); this.props.root.traverse(o => o.layers.set(1)); this.props.root.visible = false; yield; const F = this.folk = new People(root, lit, folk(), { cast: false, blob: .42, near: 26, far: FOLK / M, keep: 1.2 }); F.root.traverse(o => { if (o.isMesh) { o.layers.set(1); } }); F.root.visible = false; yield;
  }
  // now: 처음부터 가까우면 첫 화면에 넣는다
  async prepare(renderer, camera, comp, now) {
    if (this.state) return; this.state = 1; for (const _ of this.work()) if (!now) await new Promise(requestAnimationFrame); if (!now) { const to = renderer.getRenderTarget(), hid = [...this.grove.sets.map(t => t.root), this.fine, this.weed, this.props.root, this.folk.root]; renderer.setRenderTarget(comp.readBuffer); const p = hid.map(o => renderer.compileAsync(o, camera, this.scene)); renderer.setRenderTarget(to); await Promise.all(p); } this.state = 2;
  }
  update(dt, hour, cam, sun, lamp) {
    const e = this.v.setFromMatrixPosition(cam.matrixWorld), d = Math.max(0, Math.hypot(Math.max(0, Math.abs(e.x - N.at[0]) - 3), e.y, Math.max(0, Math.abs(e.z + N.at[1]) - 1.5))), on = this.state > 1; this.near = d < TREES; const full = on && this.near; if (full !== this.full) { this.full = full; this.blob.count = full ? 0 : this.n; } if (!on) return;
    this.grove.show(full); this.fine.visible = d < FINE; this.weed.visible = d < 2.4; this.props.root.visible = d < 5; this.folk.root.visible = d < FOLK; if (!full) return; const q = this.eye.look(cam); this.grove.update(dt, q, sun); if (this.props.root.visible) { this.props.update(q); this.props.lamp = lamp; } if (this.folk.root.visible) { this.folk.share = busy(hour); this.folk.update(dt, q.position); }
  }
}
