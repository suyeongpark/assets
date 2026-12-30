import * as THREE from 'three';
import { slab, shelf, tiles as cut, herd } from '../../../../shared/character/chunks.js';
import { M, chunks, soil, kindAt, roomAt } from './site.js';
// 고양이가 부딪힐 것과 다닐 곳. 어귀에서 대조사전까지 길과 전각의 둘레를 다니고, 계곡물에는 들어가지 않는다. 좌표는 화면(z는 남쪽)
export const AREA = [-160, 216, -680, 336], RIM = AREA.map((v, i) => v + (i % 2 ? 40 : -40)), CELL = 10;      // RIM: 부딪힐 것을 챙기는 곳. 먼 땅의 삼각형이 커서 다닐 곳보다 40m 넓게 잡는다
const I = new THREE.Matrix4(), box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), at = id => chunks[id].group.matrixWorld;
// 탑과 불단은 오르지 못하게 둘레에 보이지 않는 높은 상자를 둔다. [묶음, 상자(그 묶음의 자리에서 x, 높이, z)]. 불단의 자리는 M.solid와 같다
const HOLY = [['pagoda', -3.9, 3.9, -2, 14, -3.9, 3.9], ['stupa', -3.1, 3.1, -2, 8, -3.1, 3.1], ['pagoda2', -1.8, 1.8, -1, 8, -1.8, 1.8], ['daejo', -6.4, 6.4, 0, 12, .8, 5], ['daejo', -1.6, 1.6, 0, 3, -1.2, -.2], ['seolbeop', -10.4, 10.4, 0, 8, 4.2, 8], ['seolbeop', -2, 2, 0, 3, 1.5, 2.7]];
// 기와는 매끈한 판으로, 나머지는 그린 도형 그대로 부딪힌다. 먼 데서 쓰는 간단한 지붕(lo)과 불상, 등은 뺀다
export function shapes(land) {
  const walls = cut(land.geometry, 24, RIM).map(g => [g, I]), tiles = []; for (const id in chunks) { const c = chunks[id]; for (const o of [...c.body, ...c.hi]) { const name = o.userData.mat; if (/^(Gilt|Lamp)$/.test(name)) continue; (/Tile$/.test(name) ? tiles : walls).push([o.geometry, o.matrixWorld]); } }
  for (const [id, ...b] of HOLY) walls.push([box(...b), at(id), Infinity, null]); // 맨 아랫단이 39cm인 돌계단 앞에 보이지 않는 디딤을 하나 둔다. 34cm까지만 걸어서 오른다
  const [[x, y, z], [u, v]] = M.path.up2; walls.push([box(-1.9, 1.9, -.4, 0, -.2, .34), new THREE.Matrix4().makeRotationY(Math.atan2(x - u, v - y)).setPosition(x, z, -y), Infinity, null]); return { walls, tiles };
}
// 되풀이 조각: 난간은 상자 하나로, 공포는 상자와 그 속의 판으로 바꾼다
export function* pieces(P) {
  for (const s of P.sets) { if (/^(lantern|cushion)/.test(s.k)) continue; const put = g => ({ geometry: g, instanceMatrix: { array: s.Q }, count: s.n }), g = s.hi.map(m => m.geometry), rail = /^rail/.test(s.k), bk = /^bk/.test(s.k); yield* herd(rail ? [put(slab(g[0]))] : bk ? [put(slab(g[0])), ...shelf(g[0]).map(put)] : g.map(put), CELL, { area: RIM }); }
}

// ── 다닐 곳: 1m 눈금의 표. 길에서 20m, 전각에서 9m 안, 어귀의 주차장과 대조사전 마당이다
const X0 = AREA[0], Z0 = AREA[2], NX = AREA[1] - X0, NZ = AREA[3] - Z0, map = new Uint8Array(NX * NZ), disc = (x, y, r) => { const z = -y; for (let j = Math.max(0, Math.floor(z - Z0 - r)); j <= Math.min(NZ - 1, z - Z0 + r); j++) for (let i = Math.max(0, Math.floor(x - X0 - r)); i <= Math.min(NX - 1, x - X0 + r); i++) if ((i + X0 + .5 - x) ** 2 + (j + Z0 + .5 - z) ** 2 < r * r) map[j * NX + i] = 1; };
for (const k of ['low', 'road', 'gatewalk', 'up1', 'lane', 'up2', 'up3', 'up4', 'side', 'trail']) for (const [x, y] of M.path[k]) disc(x, y, k === 'low' ? 14 : 20); disc(80, 522, 46); disc(-66, -212, 48); for (const c of M.chunks) if (c.id !== 'walls') disc(c.at[0], c.at[1], c.r + 9);
// 눈금 사이를 이어 읽는다. 그래야 가장자리가 톱니가 아니라 비스듬한 선이 되어, 따라 걸을 때 걸리지 않는다
export const ban = (x, z, y) => { const u = x - X0 - .5, v = z - Z0 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * NX + i; return i < 1 || j < 1 || i >= NX - 2 || j >= NZ - 2 || (map[k] * (1 - a) + map[k + 1] * a) * (1 - b) + (map[k + NX] * (1 - a) + map[k + NX + 1] * a) * b < .5 || kindAt(x, -z) === 4 && y < soil(x, -z) + 1.2; };
// 집 안의 벽과 기둥, 탑, 석등, 비석은 타지 않는다. n은 벽에서 바깥쪽
const tops = new THREE.Vector3(), keep = ['pagoda', 'pagoda2', 'stupa'].map(id => [M.chunks.find(c => c.id === id).at, id === 'pagoda' ? 6 : id === 'stupa' ? 5 : 3]);
export const holy = (x, z) => keep.some(([p, r]) => Math.hypot(p[0] - x, p[1] + z) < r);
export function climber(P) { const L = P.sets.filter(s => /^(seokdeung|stele)/.test(s.k)); return (x, y, z, n) => roomAt(tops.set(x + n.x * .3, y, z + n.z * .3)) < 0 && !holy(x, z) && !L.some(({ X, n }) => { for (let i = 0; i < n; i++) if (Math.hypot(X[i * 3] - x, X[i * 3 + 2] - z) < 1.1 && Math.abs(X[i * 3 + 1] + 2 - y) < 3) return true; return false; }); }
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기, 사람, 차
export function rounds(wood, { people, cars, bus }) {
  const T = wood.X, c = v => Math.floor(v / 48), shown = (p, i) => !p.hide && (i * .618) % 1 < people.share; return (x, z, r) => {
    const L = [], R = Math.min(r, 14); for (let i = c(x - R); i <= c(x + R); i++) for (let j = c(z - R); j <= c(z + R); j++) for (const t of wood.cells.get(i + ',' + j)?.i ?? []) { const k = t * 4, h = T[k + 3]; if (h > 2.6 && Math.hypot(T[k] - x, T[k + 2] - z) < R) L.push([T[k], T[k + 1] + 1.4, T[k + 2], .10 + h * .017, 2.6]); }
    people.list.forEach((p, i) => { if (shown(p, i) && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); });
    for (const a of cars.list) if (Math.hypot(a.at[0] - x, a.at[2] - z) < 16) { const C = Math.cos(a.face), S = Math.sin(a.face), wide = /bus|coach/.test(a.kind), n = wide ? [-.38, -.19, 0, .19, .38] : [-.26, 0, .26]; for (const u of n) L.push([a.at[0] + C * a.len * u, a.at[1] + (wide ? 1.5 : .7), a.at[2] - S * a.len * u, wide ? 1.35 : 1, wide ? 2 : 1]); } return L;
  };
}
