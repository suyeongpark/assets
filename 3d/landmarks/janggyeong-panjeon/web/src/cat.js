import * as THREE from 'three';
import { slab, shelf, tiles as cut, herd } from '../../../../shared/character.js';
import { YH, HX, HY, ZF, BAY } from './look.js';
// 고양이가 부딪힐 것과 다닐 곳. 판전의 마당과 담, 지붕, 앞쪽 전각 둘레를 다니고 판전 안에는 들어가지 않는다. 좌표는 화면(z는 앞)
export const AREA = [-62, 72, -60, 118];
const I = new THREE.Matrix4(), box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// 판전 네 채의 속 [x0, x1, y0, y1, z0, z1]. 안은 막아 두고, 열린 문 앞에서는 문지방에 서서 들여다본다
const IN = [[-HX, HX, 0, ZF + 4.1, YH - HY, YH + HY], [-HX, HX, 0, ZF + 4.1, -YH - HY, -YH + HY], [-28.4, -25, 0, 3.2, -3.3, 3.6], [26.2, 29.6, 0, 3.2, -3.4, 3.4]];
const PEEK = .35;      // 막은 벽은 문지방에서 이만큼 안쪽이라 머리를 들이밀 수 있다
// 탑 둘은 오르지 못하게 둘레에 보이지 않는 높은 상자를 둔다
const HOLY = [[3, 8.1, -9.6, 4, 77, 82], [13.6, 17.4, 3, 20, -48.9, -45.1]];
// 동사간전 뒤의 땅은 표고 자료가 성겨 담 밑으로 5m까지 꺼져 있다. 고양이가 다닐 때만 마당 높이의 바닥을 깐다. 보통 시점에서는 건물에 가려 보이지 않는 자리다
export const FILL = new THREE.PlaneGeometry(8, 41.2, 8, 40).rotateX(-Math.PI / 2).translate(31.5, -.02, .15);
// 안쪽의 판가와 경판, 등은 뺀다. 기와는 매끈한 판으로, 공포는 상자와 그 속의 판으로, 나머지는 그린 도형 그대로 부딪힌다
const SKIP = /^(Row|Rack|Partition|Altar|ColumnIn|Woodblock)/;
export function shapes(parts, land) {
  const walls = cut(land.geometry, 24, AREA.map((v, i) => v + (i % 2 ? 10 : -10))).map(g => [g, I]), tiles = [], M = new THREE.Matrix4();
  for (const o of parts) { const { name, mat } = o.userData; if (SKIP.test(name) || mat === 'Lamp') continue; const L = Array.from({ length: o.count }, (_, i) => (o.getMatrixAt(i, M), M.clone())); if (mat === 'Tile') { for (const m of L) tiles.push([o.geometry, m]); continue; } for (const g of name.startsWith('Bracket') ? [slab(o.geometry), ...shelf(o.geometry)] : [o.geometry]) for (const m of L) walls.push([g, m]); }
  for (const [a, b, c, d, e, f] of IN) walls.push([box(a + PEEK, b - PEEK, c, d, e + PEEK, f - PEEK), I, Infinity, null]); for (const b of HOLY) walls.push([box(...b), I, Infinity, null]); walls.push([FILL, I]); return { walls, tiles };
}
// 판전 안, 그리고 몸이 다 올라가지 않는 바깥벽의 가는 인방 위
export const ban = (x, z, y) => IN.some(([a, b, , d, e, f]) => { const m = y > ZF + .08 ? .16 : 0; return x > a - m && x < b + m && z > e - m && z < f + m && y < d; });
// 벽을 타도 되는 곳. 판전은 기둥과 그 옆의 벽으로만 오르고 살창과 문으로는 오르지 않는다. 사간전은 앞뒤가 모두 살창이라 옆벽으로만 오른다. 탑과 석등은 오르지 않는다. n은 벽에서 바깥쪽
const POST = [[-8.5, 34], [16.4, 34], [-8.5, 84.7], [16.4, 84.7]];
export function climb(x, y, z, n) {
  if (HOLY.some(([a, b, , , e, f]) => x > a - .6 && x < b + .6 && z > e - .6 && z < f + .6) || POST.some(([a, b]) => Math.hypot(a - x, b - z) < 1.4)) return false;
  for (const h of [YH, -YH]) { const v = z - h, u = Math.abs(x); if (u > HX + 1 || Math.abs(v) > HY + 1 || y > ZF + 4) continue; if (Math.abs(n.z) > .9) { const k = u / BAY - .5; return u > BAY / 2 - .1 && Math.abs(k - Math.round(k)) * BAY < .75; } return Math.abs(n.x) > .9 && [0, HY, -HY].some(c => Math.abs(v - c) < .75); }      // 기둥 옆면처럼 벽을 비스듬히 보는 데는 내려설 자리가 벽 속이라 뺀다
  for (const [a, b, , d, e, f] of IN.slice(2)) if (x > a - 1 && x < b + 1 && z > e - 1 && z < f + 1 && y < d) return Math.abs(n.z) > .9; return true;
}
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기와 떨기나무
export function trunks(trees) { const T = trees.filter(t => t.x > AREA[0] && t.x < AREA[1] && t.z > AREA[2] && t.z < AREA[3]).map(t => t.kind === 'Bush' ? [t.x, t.y + t.s * .5, t.z, t.s * .8, t.s * .9] : [t.x, t.y + 1.6, t.z, t.s * .5, 2.6]); return (x, z, r) => T.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r); }
