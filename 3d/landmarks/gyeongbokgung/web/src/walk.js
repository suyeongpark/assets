// 걸을 수 있는 바닥의 높이와 막힌 곳. 좌표는 모델과 같다(x 동쪽, y 북쪽). 화면 좌표는 z = -y
export const EYE = 1.5; const HY = 291.5, PX = -93.7, PY = 418, FX = 158;
// 단: [x0, x1, y0, y1, 높이]  비탈(계단): [x0, x1, y0, y1, 높이0, 높이1, 축] 축 y면 y0에서 높이0, y1에서 높이1
const DECK = [
  [-14.85, 14.85, -53.6, -6.6, .04], [-4.8, 4.8, 148.5, 159.5, .14],
  ...[114.8, 201.5].map(y => [-9.5, 9.5, y - 5.3, y + 5.3, .95]),
  [-27.12, 27.12, HY - 34.02, HY + 21.72, 1.38], [-22.12, 22.12, HY - 27.52, HY + 17.22, 2.72], [-16.8, 16.8, HY - 11.9, HY + 11.9, 3.0],
  [PX - 18.9, PX + 18.9, PY - 15.95, PY + 15.95, .42], [PX - 18.2, PX + 18.2, PY - 15.25, PY + 15.25, .75],
  [138.8, 179.7, 582.4, 613.9, 7], [113.4, 224, 625.1, 673.9, 7], [138.8, 224, 613.9, 625.1, 7], [113.4, 169.8, 673.9, 692.3, 7], [113.4, 148.9, 692.3, 710.1, 7], [FX - 9.42, FX + 9.42, 575, 582.6, 7],
  [142.7, 175.2, 595.5, 638, 11], [146.5, 171.8, 608.5, 635, 15], [117, 135.5, 619, 625.4, .6]
];
const F2 = [[PX - 17.8, PX + 17.8, PY - 14.87, PY + 14.87, 5.75], [PX - 12.49, PX + 12.49, PY - 8.75, PY + 8.75, 6.03], [PX - 7.53, PX + 7.53, PY - 3.01, PY + 3.01, 6.31]];
const HOLE = (x, y) => { const a = Math.abs(Math.abs(x - PX) - 15.7), b = y - PY; return a < 1.2 && b > -13.9 && b < -8.78; };
const RAMP = [
  [-14.85, 14.85, -55.4, -53.6, -.95, .04, 'y'],
  ...[114.8, 201.5].flatMap(y => [[0, 2.3], [5.1, 1.8], [-5.1, 1.8]].flatMap(([x, w]) => [[x - w, x + w, y - 7.3, y - 5.3, 0, .95, 'y'], [x - w, x + w, y + 5.3, y + 7.3, .95, 0, 'y']])),
  ...[[27.12, -34.02, 21.72, 0, 1.38], [22.12, -27.52, 17.22, 1.38, 2.72]].flatMap(([X, a, b, z0, z1]) => [[-3.5, 3.5, HY + a - 2.6, HY + a, z0, z1, 'y'], [-1.5, 1.5, HY + b, HY + b + 2.6, z1, z0, 'y'], ...[-14.2, .6].flatMap(y => [[X, X + 2.6, HY + y - 1.4, HY + y + 1.4, z1, z0, 'x'], [-X - 2.6, -X, HY + y - 1.4, HY + y + 1.4, z0, z1, 'x']])]),
  ...[-15.7, 15.7].map(x => [PX + x - 1.0, PX + x + 1.0, PY - 14.6, PY - 8.78, .75, 5.75, 'y']),
  [FX - 13, FX + 13, 556.2, 559.8, 0, .75, 'y'], ...[-6.12, 6.12].map(x => [FX + x - 2.75, FX + x + 2.75, 559.8, 575, .75, 7, 'y']), [FX - 3.1, FX + 3.1, 584, 608.5, 7, 15, 'y']
];
const in4 = (q, x, y) => x >= q[0] && x <= q[1] && y >= q[2] && y <= q[3];
const slope = (r, x, y) => { const t = r[6] === 'y' ? (y - r[2]) / (r[3] - r[2]) : (x - r[0]) / (r[1] - r[0]); return r[4] + (r[5] - r[4]) * t; };
// 취향교: 향원지 북쪽의 무지개다리
const BR = { a: [-9, 727], b: [-3.4, 746.6] }, bl = Math.hypot(BR.b[0] - BR.a[0], BR.b[1] - BR.a[1]), bu = [(BR.b[0] - BR.a[0]) / bl, (BR.b[1] - BR.a[1]) / bl];
const bridge = (x, y) => { const u = (x - BR.a[0]) * bu[0] + (y - BR.a[1]) * bu[1], v = Math.abs((y - BR.a[1]) * bu[0] - (x - BR.a[0]) * bu[1]); return v < 1.0 && u > -.8 && u < bl + .8 ? .22 + 1.55 * Math.pow(Math.max(0, Math.sin(Math.min(1, Math.max(0, u / bl)) * Math.PI)), .9) : -9; };
const ISL = (x, y) => Math.hypot(x + 11.4, y - 717.9) < 9.6;
export const HYANG = [[-53, 752], [-36, 752], [-23, 748], [1, 745], [10, 741], [15, 736], [20, 727], [27, 705], [31, 689], [25, 681], [-4, 675], [-38, 670], [-46, 682], [-52, 744]];      // 향원지의 물가
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };

// 발 높이 f에서 디딜 수 있는 바닥. base는 맨땅의 높이
export function floorAt(x, y, f, base) {
  let g = base; const up = f + .8, try1 = z => { if (z > g && z <= up) g = z; };
  for (const d of DECK) if (in4(d, x, y)) try1(d[4]); for (const r of RAMP) if (in4(r, x, y)) try1(slope(r, x, y));
  if (!HOLE(x, y)) for (const d of F2) if (in4(d, x, y)) try1(d[4]); try1(bridge(x, y)); return g;
}
// 막힌 곳: [x, y, 반너비, 반깊이, 각도, 아래, 위]
const BOX = [], col = (x, y, r, a, b) => BOX.push([x, y, r, r, 0, a, b]);
{
  for (const s of [-1, 1]) {
    BOX.push([s * 4.97, 0, 2.35, 7, 0, -1, 8], [s * 16.1, 0, 4.6, 7, 0, -1, 8]);      // 광화문 육축: 홍예 셋만 뚫려 있다
    for (const y of [114.8, 201.5]) { BOX.push([s * 7.5, y, .45, 3.8, 0, 0, 14]); for (const d of [-3.35, 0, 3.35]) col(s * 2.75, y + d, .45, 0, 6); }
    BOX.push([s * 15.1, HY, .5, 10.7, 0, 2, 22]);      // 근정전 벽. 앞뒤로 가운데 칸과 끝 칸의 문이 열려 있다
    for (const t of [-1, 1]) { BOX.push([s * 6.35, HY + t * 10.3, 4.72, .5, 0, 2, 22], [s * 14.5, HY + t * 10.3, .95, .5, 0, 2, 22]); col(s * 3.385, HY + t * 5.077, .6, 2, 16); col(s * 9.846, HY + t * 5.077, .6, 2, 16); col(s * 9.846, HY + t * 1.692, .6, 2, 16); }
    BOX.push([s * 5.05, HY + .9, 1.0, 3.6, 0, 2, 6.6]);      // 의장물
  }
  BOX.push([0, 0, 20.6, 7, 0, 5.9, 21.5], [0, 114.8, 9.2, 5.3, 0, 5.0, 15], [0, 201.5, 9.2, 5.3, 0, 5.0, 15], [0, HY + 7, 3.4, 2.7, 0, 2, 9], [0, HY, 15.4, 10.7, 0, 14.6, 22.5], [0, HY + 10.3, 16, .5, 0, 6.4, 22], [0, HY - 10.3, 16, .5, 0, 6.4, 22]);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const x = PX + (i - 3.5) * 4.914, y = PY + (j - 2.5) * 5.7, out = i % 7 === 0 || j % 5 === 0; col(x, y, out ? .6 : .55, 0, 5.1); col(x, y, .42, 5, 10); }
  BOX.push([PX, PY + 14.95, 18.3, .3, 0, 5.1, 9.2], [PX, PY - 14.95, 18.3, .3, 0, 5.1, 9.2], [PX + 17.9, PY, .3, 15, 0, 5.1, 9.2], [PX - 17.9, PY, .3, 15, 0, 5.1, 9.2], [PX, PY, 18, 15, 0, 9.2, 19]);      // 경회루 난간과 지붕
  BOX.push([159.1, 623.9, 7.2, 7.2, 0, 14, 40], [141, 677.2, 13.8, 9, 0, 6, 30], [205.4, 656.3, 7.8, 9, 0, 6, 32]);      // 국립민속박물관의 전각
  BOX.push([-151, 403.5, 4, 7.2, 0, -2, 6], [-151, 429.5, 4, 7.6, 0, -2, 6]);
}
const hit = (q, x, y, z) => { if (z < q[5] || z > q[6]) return false; const dx = x - q[0], dy = y - q[1]; if (Math.abs(dx) + Math.abs(dy) > (q[2] + q[3]) * 1.5) return false; const c = q[4] ? Math.cos(q[4]) : 1, s = q[4] ? Math.sin(q[4]) : 0; return Math.abs(dx * c + dy * s) < q[2] && Math.abs(dy * c - dx * s) < q[3]; };
export function addSolids(list) { for (const [x, y, a, b, r, z0, z1] of list) BOX.push([x, y, a + .3, b + .3, r, z0, z1]); }
export function blocked(x, y, z) {      // z: 눈높이
  const f = z - EYE;
  for (const d of DECK) if (d[4] > .5 && f < d[4] - .85 && f > -3 && in4(d, x, y) && !RAMP.some(r => in4(r, x, y))) return true;      // 단의 옆면
  if (x > -191 && x < -64 && y > 362 && y < 474.5 && f < .9 && !(x > -113.2 && x < -74.2 && y > 394.5 && y < 441.3) && !(x > -75 && [[405.8, 1.75], [420.2, 1.2], [430.6, 1.2]].some(([b, h]) => Math.abs(y - b) < h))) return true;      // 경회루 연못
  if (Math.abs(x) < 46.5 && Math.abs(x) > 4.6 && y > 151.3 && y < 156.7 && f < .9) return true;      // 금천
  if (f < .9 && y > 660 && y < 760 && inPoly(HYANG, x, y) && !ISL(x, y) && bridge(x, y) < -5) return true;      // 향원지
  if (z > 4.9 && z < 6.0 && in4(F2[0], x, y) && !HOLE(x, y)) return true;      // 경회루 2층 바닥
  for (const q of BOX) if (hit(q, x, y, z)) return true; return false;
}
