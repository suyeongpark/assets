import * as THREE from 'three';
import { slab, shelf, tiles as cut, herd } from '../../../../shared/character/chunks.js';
import { M, chunks, soil, kindAt, local, roomAt } from './site.js';
// 고양이가 부딪힐 것과 다닐 곳. 관람 안내에 나온 길과 잔디밭, 그 길에 닿은 마당과 두 홀만 다닌다. 물과 찻길에는 들어가지 않는다. 좌표는 화면(z는 남쪽)
export const AREA = [-190, 412, -216, 396], RIM = AREA.map((v, i) => v + (i % 2 ? 40 : -40)), CELL = 10;      // RIM: 부딪힐 것을 챙기는 곳. 먼 땅의 삼각형이 커서 다닐 곳보다 40m 넓게 잡는다
const I = new THREE.Matrix4(), L = M.path;
// 벽과 지붕을 타는 관람 건물. 담과 문, 보호각은 타지 않는다. 값은 그 건물의 자리에서 잰 벽의 네모 [x0, x1, y0, y1]
const HALLS = Object.fromEntries(['main', 'porch', 'wingw', 'winge', 'ybg', 'scj', 'scjw', 'crg', 'crgw', 'ouj', 'ccg', 'ccge'].map(id => { const L = M.solid.filter(s => s[0] === id), f = (k, g) => g(...L.map(s => s[k])); return [id, [f(1, Math.min), f(2, Math.max), f(3, Math.min), f(4, Math.max), M.chunks.find(c => c.id === id).at[2]]]; }));
const hall = (x, y, r) => { for (const id in HALLS) { const [a, b, c, d, z] = HALLS[id], [u, v] = local(id, x, y); if (u > a - r && u < b + r && v > c - r && v < d + r) return z; } return null; };
// 기단과 돌계단은 속이 비어 있어, 밑으로 들어가지 못하게 보이지 않는 덩어리로 채운다. 계단은 비탈 하나로 둔다. 본관 2층 난간의 바닥은 두께만큼만 채운다. 그 밑은 사람이 드나드는 현관과 회랑이다
const BASE = M.floors.filter(f => !/^(in_|br)/.test(f[0])).map(f => { const st = f[0] === 'stair', [x, y, z, r] = st ? f.slice(1, 5) : M.chunks.find(c => c.id === f[0]).at, [a, b, c, d] = st ? [-f[5], f[5], -f[6], f[6]] : f.slice(1, 5), [t0, t1] = st ? [f[8], f[7]] : [f[5], f[5]], g = new THREE.BoxGeometry(b - a, 1, d - c), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) < 0 ? !st && t0 > 3 ? t0 - 1.45 : -6 : (p.getZ(i) < 0 ? t1 : t0) - .12); return [g.translate((a + b) / 2, 0, -(c + d) / 2), new THREE.Matrix4().makeRotationY(r).setPosition(x, z, -y), Infinity, null]; });
// 큰 건물의 바깥벽은 기둥과 창틀, 인방을 감싸는 매끈한 면으로 두고 탄다. 몸은 보이는 벽에 붙는다. 값은 건물에서 본 [x0, x1, 바닥, 위, z0, z1]이고 z는 앞이 음수이다. 두 홀의 안은 비워 둔다
//   폭이 40~70cm인 것은 2층 난간과 그 바깥의 좁은 턱을 메운 것이다. 처마를 넘듯 올라가 난간 위에 선다
const both = (...L) => L.flatMap(([a, b, ...q]) => [[a, b, ...q], [-b, -a, ...q]]), ring = (x, z, t, y0, y1) => [...both([x - t, x, y0, y1, -z, z]), [-x, x, y0, y1, z - t, z], [-x, x, y0, y1, -z, t - z]], wing = [[-12.5, 12.5, 0, 6.7, -9.2, 9.2]];
const FACE = {
  main: [...both([13.9, 31.3, 0, 5.5, -11.2, 26.3], [9.2, 36, 0, 5, -13.1, -11.2], [9, 36.2, 4.95, 6.3, -15.9, -13], [9, 36.2, 5.55, 6.3, -16.3, -15.8], [30.85, 31.55, 6.2, 7.25, -11, 26.75], [10.4, 36.4, 6.2, 7.25, -16.85, -16.2]), [-13.9, 13.9, 0, 5.5, 11, 26.3], [-31.5, 31.5, 6.2, 7.25, 25.75, 26.75], ...ring(24.95, 12, .5, 6.3, 12.3)],
  wingw: wing, winge: wing,
  ybg: [...both([23.35, 23.85, 0, 12.95, -17.4, 17.4], [12.9, 23.8, 0, 12.95, -17.4, -16.9], [12.4, 12.9, 0, 12.95, -20.75, -16.9], [3.4, 12.9, 0, 12.95, -20.75, -20.2]), [-23.8, 23.8, 0, 12.95, 16.9, 17.4], ...both([26.75, 27.5, 6.32, 7.38, -20.35, 20.7], [14.6, 27.5, 6.32, 7.38, -20.35, -19.9], [14.3, 14.85, 6.32, 7.38, -28, -20]), [-27.5, 27.5, 6.32, 7.38, 19.95, 20.7], [-14.85, 14.85, 6.32, 7.38, -28, -27.25]],
  ccg: [[-14.4, 14.4, 0, 12.2, -10.35, 10.35]], ccge: [[-14.96, 14.96, 0, 8.3, -8.9, 8.9]],
};
// 춘추관 두 채의 옆벽 위쪽 세모꼴 [바깥 x, 두께, 밑의 높이, 반너비]
const GABLE = { ccg: [14.7, .6, 12.1, 10.35], ccge: [15.11, .6, 8.2, 8.9] };
const seat = id => { const [x, y, z, r] = M.chunks.find(c => c.id === id).at; return new THREE.Matrix4().makeRotationY(r).setPosition(x, z, -y); };
const SMOOTH = [...Object.entries(FACE).flatMap(([id, L]) => L.map(([a, b, y0, y1, c, d]) => [new THREE.BoxGeometry(b - a, y1 - y0, d - c).translate((a + b) / 2, (y0 + y1) / 2, (c + d) / 2), seat(id), Infinity, null])), ...Object.entries(GABLE).flatMap(([id, [x, t, y, w]]) => [x - t, -x].map(u => [new THREE.ExtrudeGeometry(new THREE.Shape([[-w, y], [w, y], [0, y + w * .42]].map(q => new THREE.Vector2(...q))), { depth: t, bevelEnabled: false }).rotateY(Math.PI / 2).translate(u, 0, 0), seat(id), Infinity, null]))];
// 오르는 건물의 기와는 매끈한 판으로 바꾸어 밟고, 나머지는 먼 데서 쓰는 간단한 지붕(lo)으로 부딪힌다. 등은 뺀다
export function shapes(land) {
  const walls = [...cut(land.geometry, 24, RIM).map(g => [g, I]), ...BASE, ...SMOOTH], tiles = []; for (const id in chunks) { const c = chunks[id], up = id in HALLS; if (id === 'pal') continue; for (const o of [...c.body, ...up ? c.hi : c.lo]) if (!/^(Lamp|Bronze)$/.test(o.name)) (up && /Tile/.test(o.name) ? tiles : walls).push([o.geometry, o.matrixWorld]); }
  return { walls, tiles };
}
// 되풀이 조각: 난간은 상자 하나로, 공포는 상자와 그 속의 판으로 바꾼다
export function* pieces(P) { for (const s of P.sets) { const put = g => ({ geometry: g, instanceMatrix: { array: s.Q }, count: s.n }), g = s.hi.map(m => m.geometry); yield* herd(/^rail/.test(s.k) ? [put(slab(g[0]))] : /^bk/.test(s.k) ? [put(slab(g[0])), ...shelf(g[0]).map(put)] : g.map(put), CELL, { area: RIM }); } }

// ── 다닐 곳: 1m 눈금의 표. 석불을 덮은 보호각 안은 뺀다
const X0 = AREA[0], Z0 = AREA[2], NX = AREA[1] - X0, NZ = AREA[3] - Z0, map = new Uint8Array(NX * NZ), F = M.fence;
const cells = (x, y, r, ok = () => true) => { const z = -y; for (let j = Math.max(0, Math.floor(z - Z0 - r)); j <= Math.min(NZ - 1, z - Z0 + r); j++) for (let i = Math.max(0, Math.floor(x - X0 - r)); i <= Math.min(NX - 1, x - X0 + r); i++) { const u = i + X0 + .5, v = -(j + Z0 + .5); if (Math.hypot(u - x, v - y) < r && ok(u, v)) map[j * NX + i] = 1; } };
const line = (P, x, y) => { let d = 1e9; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], u = P[i][0] - a, v = P[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - a - u * t, y - b - v * t)); } return d; };
const inside = (x, y) => { for (const [a, b, c, d] of F) if (x >= a && x < c) return y > b + (d - b) * (x - a) / (c - a) + 1; return y > -304; };      // 앞길 쪽 담의 안쪽
for (const [k, r] of [['gate', 7], ['loope', 7], ['loopw', 7], ['cross', 6], ['soj', 6], ['sug', 6], ['east', 6], ['chim', 5], ['chun', 6], ['yrd', 6], ['so1', 6], ['so2', 6], ['nok1', 5], ['nok2', 5], ['sang', 5], ['sang2', 5], ['trail', 4]]) for (const [x, y] of L[k]) cells(x, y, r, inside);
const yard = (x, y) => { const k = kindAt(x, y); return k === 8 || k === 2 || k === 3 || k === 5; }, near = (x, y, r, f = () => true) => cells(x, y, r, (u, v) => yard(u, v) && f(u, v) && inside(u, v));
near(4, -8, 66, (x, y) => local('main', x, y)[1] > 8); near(18, -106, 60); near(-82, -228, 60, (x, y) => local('ybg', x, y)[1] > -21); near(218, -166, 60); near(164, -84, 42); near(260, -116, 30); near(343, -42, 14); near(374, -286, 44, (x, y) => local('ccg', x, y)[1] > -9); near(178, 200, 9, (x, y) => local('bud', x, y).some(v => Math.abs(v) > 3)); near(236, 180, 6); cells(M.pond.x, M.pond.y, 21, inside);
cells(-141.5, -352.5, 32, (x, y) => line(L.front, x, y) > 9 && line(L.hyoja, x, y) > 8 && Math.hypot(x + 141.5, y + 352.5) > 11.6);      // 분수대 광장. 못과 찻길은 뺀다
// 물: 소정원의 못과 개울. 다리 위로는 건넌다
const wade = (x, y, h) => { const p = M.pond; if (Math.abs(x - p.x) < 16 && Math.abs(y - p.y) < 14) { let c = false, d = 1e9; for (let i = 0, S = M.shore, j = S.length - 1; i < S.length; j = i++) { const [a, b] = S[i], [e, f] = S[j]; if (b > y !== f > y && x < (e - a) * (y - b) / (f - b) + a) c = !c; d = Math.min(d, Math.hypot(a - x, b - y)); } if (c || d < .3) return true; } return x > 128 && x < 246 && y > -201 && y < -62 && line(L.stream, x, y) < 1.7 && h < soil(x, y) + .9; };
// 두 홀의 안은 표와 따로 본다. 눈금 사이를 이어 읽어 가장자리가 비스듬한 선이 된다
const v3 = new THREE.Vector3();
export const ban = (x, z, y) => { if (roomAt(v3.set(x, y + .3, z)) >= 0 || y > (hall(x, -z, 5) ?? 1e9) + 2.6) return false; const u = x - X0 - .5, v = z - Z0 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * NX + i; return i < 1 || j < 1 || i >= NX - 2 || j >= NZ - 2 || (map[k] * (1 - a) + map[k + 1] * a) * (1 - b) + (map[k + NX] * (1 - a) + map[k + NX + 1] * a) * b < .5 || wade(x, -z, y); };
// 타도 되는 벽: 관람 건물의 바깥벽과 기둥. n은 벽에서 바깥쪽
export const climb = (x, y, z, n) => hall(x, -z, 2.5) !== null && roomAt(v3.set(x + n.x * .3, y, z + n.z * .3)) < 0;
export const paths = () => ['gate', 'loope', 'loopw', 'soj', 'sug', 'east', 'chim', 'chun', 'yrd', 'nok1', 'sang2'].map(k => L[k].filter(([x, y]) => inside(x, y) && y > -300).map(([x, y, h]) => [x, h, -y]));
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기, 사람
export function rounds(wood, { people }) {
  const T = wood.X, c = v => Math.floor(v / 48), shown = (p, i) => !p.hide && (i * .618) % 1 < people.share; return (x, z, r) => {
    const L = [], R = Math.min(r, 14); for (let i = c(x - R); i <= c(x + R); i++) for (let j = c(z - R); j <= c(z + R); j++) for (const t of wood.cells.get(i + ',' + j)?.i ?? []) { const k = t * 4, h = T[k + 3]; if (Math.hypot(T[k] - x, T[k + 2] - z) > R) continue; if (h > 2.6) L.push([T[k], T[k + 1] + 1.4, T[k + 2], .10 + h * .017, 2.6]); }
    M.ban.forEach(([a, b, y, h], i) => { if (Math.hypot(a - x, -b - z) < R) L.push(i ? [a, y + .5, -b, .12 + h * .03, 1.1] : [a, y + 1.6, -b, 1.1, 3]); });
    people.list.forEach((p, i) => { if (shown(p, i) && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); }); return L;
  };
}
