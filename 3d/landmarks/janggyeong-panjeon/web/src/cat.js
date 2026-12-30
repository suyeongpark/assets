import * as THREE from 'three';
import { slab, shelf, tiles as cut, herd } from '../../../../shared/character/chunks.js';
import { YH, HX, HY, ZF, BAY } from './look.js';
// 고양이가 부딪힐 것과 다닐 곳. 판전의 마당과 담, 지붕, 앞쪽 전각 둘레, 수다라장과 법보전 안의 통로를 다닌다. 경판과 판가는 밟거나 오르지 못한다. 좌표는 화면(z는 앞)
export const AREA = [-62, 72, -60, 118];
const I = new THREE.Matrix4(), box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// 문이 닫힌 동·서사간전의 속 [x0, x1, y0, y1, z0, z1]
const IN = [[-28.4, -25, 0, 3.2, -3.3, 3.6], [26.2, 29.6, 0, 3.2, -3.4, 3.4]];
const PEEK = .35;
// 수다라장과 법보전 안. 판가는 한 줄을 상자 하나로 막아 고양이가 칸 사이로 들어가거나 오르지 않는다. 부품 이름마다의 [x0, x1, z0, z1]
const HALL = (x, y, z, m = 0) => Math.abs(x) < HX - m && Math.abs(Math.abs(z) - YH) < HY - m && y > ZF - .4 && y < ZF + 4.1;
const RACK = [[/^RackC/, -.1, 3.98, -1.22, 1.22], [/^RackT/, -.55, .55, -2.12, 0], [/^Altar/, -1.5, 1.5, -.85, .7]];
// 탑 둘은 오르지 못하게 둘레에 보이지 않는 높은 상자를 둔다
const HOLY = [[3, 8.1, -9.6, 4, 77, 82], [13.6, 17.4, 3, 20, -48.9, -45.1]];
// 동사간전 뒤의 땅은 표고 자료가 성겨 담 밑으로 5m까지 꺼져 있다. 고양이가 다닐 때만 마당 높이의 바닥을 깐다. 보통 시점에서는 건물에 가려 보이지 않는 자리다
export const FILL = new THREE.PlaneGeometry(8, 41.2, 8, 40).rotateX(-Math.PI / 2).translate(31.5, -.02, .15);
// 경판과 등은 뺀다. 기와는 매끈한 판으로, 공포는 상자와 그 속의 판으로, 살창과 문이 달린 벽은 한 칸을 상자 하나로 바꾸고 나머지는 그린 도형 그대로 부딪힌다
const FRONT = box(-3.32, 3.32, 0, 2.63, 1.62, 1.89);      // 사간전 앞면의 살창과 널문을 덮는 매끈한 면
const SKIP = /^(Row|RackEnd|ColumnIn|Woodblock)/;
export function shapes(parts, land) {
  const walls = cut(land.geometry, 24, AREA.map((v, i) => v + (i % 2 ? 10 : -10))).map(g => [g, I]), tiles = [], M = new THREE.Matrix4();
  for (const o of parts) { const { name, mat } = o.userData; if (SKIP.test(name) || mat === 'Lamp') continue; const L = Array.from({ length: o.count }, (_, i) => (o.getMatrixAt(i, M), M.clone())); if (mat === 'Tile') { for (const m of L) tiles.push([o.geometry, m]); continue; } const k = RACK.find(k => k[0].test(name)); if (k) { if (mat === 'Wood' || mat === 'Paint') for (const m of L) walls.push([box(k[1], k[2], -.1, 4.03, k[3], k[4]), m, Infinity, null]); continue; } if (name === 'Sagan') for (const m of L) walls.push([FRONT, m, Infinity, null]); for (const g of name.startsWith('Bracket') ? [slab(o.geometry), ...shelf(o.geometry)] : [/^Bay/.test(name) ? slab(o.geometry) : o.geometry]) for (const m of L) walls.push([g, m]); }
  for (const [a, b, c, d, e, f] of IN) walls.push([box(a + PEEK, b - PEEK, c, d, e + PEEK, f - PEEK), I, Infinity, null]); for (const b of HOLY) walls.push([box(...b), I, Infinity, null]); walls.push([FILL, I]); return { walls, tiles };
}
// 동·서사간전 안, 그리고 몸이 다 올라가지 않는 바깥벽의 가는 인방 위
export const ban = (x, z, y) => y > ZF + .9 && HALL(x, y, z, -.16) || IN.some(([a, b, , d, e, f]) => { const m = y > ZF + .08 ? .16 : 0; return x > a - m && x < b + m && z > e - m && z < f + m && y < d; });
// 벽을 타도 되는 곳. 닫힌 살창과 문까지 다 타고, 판전의 안쪽과 가운데의 열린 문, 탑, 석등만 뺀다. n은 벽에서 바깥쪽
const POST = [[-8.5, 34], [16.4, 34], [-8.5, 84.7], [16.4, 84.7]];
export function climb(x, y, z, n) {
  if (HALL(x + n.x * .3, y, z + n.z * .3)) return false;
  if (HOLY.some(([a, b, , , e, f]) => x > a - .6 && x < b + .6 && z > e - .6 && z < f + .6) || POST.some(([a, b]) => Math.hypot(a - x, b - z) < 1.4)) return false;
  return ![YH, -YH].some(h => Math.abs(x) < BAY / 2 - .1 && Math.abs(z - h) < HY + 1 && y < ZF + 4);
}
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기와 떨기나무
export function trunks(trees) { const T = trees.filter(t => t.x > AREA[0] && t.x < AREA[1] && t.z > AREA[2] && t.z < AREA[3]).map(t => t.kind === 'Bush' ? [t.x, t.y + t.s * .5, t.z, t.s * .8, t.s * .9] : [t.x, t.y + 1.6, t.z, t.s * .5, 2.6]); return (x, z, r) => T.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r); }
