import * as THREE from 'three';
import { slab, tiles as cut, herd } from '../../../../shared/character.js';
import { M, chunks, soil, kindAt, local, roomAt } from './site.js';
// 고양이가 부딪힐 것과 다닐 곳. 관람 안내에 나온 길과 잔디밭, 그 길에 닿은 마당과 두 홀만 다닌다. 물과 찻길에는 들어가지 않는다. 좌표는 화면(z는 남쪽)
export const AREA = [-190, 412, -216, 396], RIM = AREA.map((v, i) => v + (i % 2 ? 40 : -40)), CELL = 10;      // RIM: 부딪힐 것을 챙기는 곳. 먼 땅의 삼각형이 커서 다닐 곳보다 40m 넓게 잡는다
const I = new THREE.Matrix4(), L = M.path;
// 지붕에는 오르지 않으므로 기와는 카메라가 뚫지 않을 만큼만, 먼 데서 쓰는 간단한 것(lo)으로 부딪힌다. 등은 뺀다
export function shapes(land) {
  const walls = cut(land.geometry, 24, RIM).map(g => [g, I]); for (const id in chunks) { const c = chunks[id]; if (id === 'pal') continue; for (const o of [...c.body, ...c.lo]) if (!/^(Lamp|Bronze)$/.test(o.name)) walls.push([o.geometry, o.matrixWorld]); }
  return walls;
}
// 되풀이 조각: 난간은 상자 하나로 바꾸고, 머리 위의 공포는 뺀다
export function* pieces(P) { for (const s of P.sets) { if (/^bk/.test(s.k)) continue; const put = g => ({ geometry: g, instanceMatrix: { array: s.Q }, count: s.n }), g = s.hi.map(m => m.geometry); yield* herd(/^rail/.test(s.k) ? [put(slab(g[0]))] : g.map(put), CELL, { area: RIM }); } }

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
export const ban = (x, z, y) => { if (roomAt(v3.set(x, y + .3, z)) >= 0) return false; const u = x - X0 - .5, v = z - Z0 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * NX + i; return i < 1 || j < 1 || i >= NX - 2 || j >= NZ - 2 || (map[k] * (1 - a) + map[k + 1] * a) * (1 - b) + (map[k + NX] * (1 - a) + map[k + NX + 1] * a) * b < .5 || wade(x, -z, y); };
export const paths = () => ['gate', 'loope', 'loopw', 'soj', 'sug', 'east', 'chim', 'chun', 'yrd', 'nok1', 'sang2'].map(k => L[k].filter(([x, y]) => inside(x, y) && y > -300).map(([x, y, h]) => [x, h, -y]));
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기, 사람
export function rounds(wood, { people }) {
  const T = wood.X, c = v => Math.floor(v / 48), shown = (p, i) => !p.hide && (i * .618) % 1 < people.share; return (x, z, r) => {
    const L = [], R = Math.min(r, 14); for (let i = c(x - R); i <= c(x + R); i++) for (let j = c(z - R); j <= c(z + R); j++) for (const t of wood.cells.get(i + ',' + j)?.i ?? []) { const k = t * 4, h = T[k + 3]; if (Math.hypot(T[k] - x, T[k + 2] - z) > R) continue; if (h > 2.6) L.push([T[k], T[k + 1] + 1.4, T[k + 2], .10 + h * .017, 2.6]); }
    M.ban.forEach(([a, b, y, h], i) => { if (Math.hypot(a - x, -b - z) < R) L.push(i ? [a, y + .5, -b, .12 + h * .03, 1.1] : [a, y + 1.6, -b, 1.1, 3]); });
    people.list.forEach((p, i) => { if (shown(p, i) && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); }); return L;
  };
}
