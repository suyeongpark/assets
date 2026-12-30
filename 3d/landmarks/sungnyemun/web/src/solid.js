import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { slab, shelf, herd, gather, stock } from '../../../../shared/character/chunks.js';
import { PLAZA, inPoly, onRoad } from './ground.js';
import { inUpper, inLower } from './room.js';
import { LAMP } from './town.js';
// 고양이가 부딪힐 것과 다닐 곳. 도로에 둘러싸인 광장 안만 다니고 찻길로는 나가지 않는다. 좌표는 화면(z는 앞)
export const AREA = [-34, 68, -38, 100];
// 멀리서는 보이지 않아 모델에 없는 돌. 고양이가 다닐 때만 놓는다: 석축의 양옆(위는 돌계단과 협문 사이의 문지방이 된다), 돌계단 발치에서 잔디밭의 옆을 막는 턱, 그 턱과 계단 옆돌 사이의 좁은 틈을 메우는 돌
export const SILL = mergeGeometries([[.56, 7.46, 12.2, 13.68, 3.73, 0], [.56, 7.46, 12.2, -13.68, 3.73, 0], [.14, .58, 6.6, 25.44, .28, -2.95], [.14, .58, 4.6, -25.24, .28, -3.95], [.72, .52, 1.4, 25.14, .25, -5.6], [.52, .52, 1.4, -25.04, .25, -5.6]].map(([a, b, c, x, y, z]) => new THREE.BoxGeometry(a, b, c).translate(x, y, z)));
// 광장의 쇠 울타리. 살 사이로 앞발이 걸리지 않게 위 난간에서 바닥까지 보이지 않는 막을 드리운다
const veil = g => { const p = g.attributes.position, I = g.index.array, P = [], q = (i, y) => [p.getX(i), y ?? p.getY(i), p.getZ(i)]; for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]]; if (t.every(k => p.getY(k) > .88)) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; P.push(...q(a), ...q(b), ...q(b, 0), ...q(a), ...q(b, 0), ...q(a, 0)); } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); return o; };
// 나무 계단 끝의 난간 기둥과 마루 구멍의 난간 기둥 사이. 고양이 몸이 끼는 틈이라 보이지 않는 것으로 막는다
const POST = [-2.28, -1.02].map(z => new THREE.BoxGeometry(.62, 1.3, .2).translate(4.06, 12.6, z));
export const walls = [SILL, ...POST].map(g => [g, new THREE.Matrix4()]), tiles = [];      // [도형, 행렬]. gate.js가 모델을 읽으며 넣는다
const SKIP = /^(flag_cloth|guard_|leaf_|In\d(Bracket|Script))/;      // 깃발, 파수꾼, 널문은 따로 다룬다. 문루 안 공포는 닿지 않는 높이다
export function keep(id, mat, g, w, name) {
  if (SKIP.test(id) || /^(Lamp|Flag)$/.test(mat)) return; const M = w.clone(); if (mat === 'Tile') return void tiles.push([g, M]); if (name === 'Fences') walls.push([veil(g), M, Infinity, g]);
  if (!/^Bracket/.test(id)) return void walls.push([g, M]); walls.push([slab(g), M]); for (const p of shelf(g)) walls.push([p, M]);
}
// 위층의 널문은 닫혔을 때와 열렸을 때의 칸을 따로 만들어 두고, 문이 움직이면 쓰지 않는 쪽의 상자를 멀리 치운다
const LEAF = [], AWAY = new THREE.Box3(new THREE.Vector3(0, -900, 0), new THREE.Vector3(1, -899, 1)), OPEN = 1.5;
export function shut(solid, k) { const on = +(k > .5); if (LEAF.now === on || !LEAF.length) return; LEAF.now = on; LEAF.forEach((c, i) => { c.box = i === on ? c.own : AWAY; }); solid.lists = undefined; }
export function* chunks({ props, lamps, doors }) {
  yield* herd(stock(props), 8, { area: AREA }); yield* gather(lamps.root, 8, { area: AREA });
  for (const a of [0, OPEN]) { const Q = new THREE.Matrix4(), M = new THREE.Matrix4(), L = doors.map(({ im, list, s }) => { const A = new Float32Array(list.length * 16); Q.makeRotationY(s * a); list.forEach((m, i) => M.multiplyMatrices(m, Q).toArray(A, i * 16)); return { geometry: im.geometry, instanceMatrix: { array: A }, count: list.length }; }); for (const c of herd(L, 60)) { c.own = c.box.clone(); LEAF.push(c); if (a) c.box = AWAY; yield c; } } LEAF.now = 0;
}
// 광장의 가장자리에서 안쪽으로 40cm까지. 광장에 걸친 찻길도 뺀다
const edge = (x, y) => { let m = 1e9; for (let i = 0, j = PLAZA.length - 1; i < PLAZA.length; j = i++) { const [a, b] = PLAZA[j], [c, d] = PLAZA[i], u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))); m = Math.min(m, (x - a - t * u) ** 2 + (y - b - t * v) ** 2); } return m; };
export const ban = (x, z) => !inPoly(PLAZA, x, -z) || edge(x, -z) < .16 || onRoad(x, -z);
// 문루 안의 벽과 기둥, 가로등은 타지 않는다. n은 벽에서 바깥쪽
export const climb = (x, y, z, n) => { const q = { x: x + n.x * .3, y: y + .1, z: z + n.z * .3 }; return !inUpper(q) && !inLower(q) && !LAMP.some(l => Math.hypot(l.at[0] - x, l.at[2] - z) < .8); };
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기와 떨기나무, 가까이 있는 사람과 파수꾼
export function rounds({ forest, walkers, guards }) {
  let T; return (x, z, r) => {
    T ??= forest.list.map((t, i) => ({ t, h: forest.X[i * 4 + 3], p: forest.X.subarray(i * 4, i * 4 + 3) })).filter(({ p }) => p[0] > AREA[0] && p[0] < AREA[1] && p[2] > AREA[2] && p[2] < AREA[3]).map(({ t, h, p }) => /shrub|azalea/.test(t.kind) ? [p[0], p[1] + h * .42, p[2], h * .42, h * .5] : [p[0], p[1] + 1, p[2], .10 + h * .016, 2.2]);
    const L = T.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r), P = walkers.P; P.list.forEach((p, i) => { if ((i * .618) % 1 < P.share && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); }); for (const g of guards().g) if (Math.hypot(g.x - x, g.z - z) < 6) L.push([g.x, .8, g.z, .30, 1.2]); return L;
  };
}
