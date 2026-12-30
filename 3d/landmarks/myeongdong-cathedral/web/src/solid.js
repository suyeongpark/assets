import * as THREE from 'three';
import { tiles as cut, slab, pack, herd, split, gather, stock } from '../../../../shared/character/chunks.js';
import { C, hill, inPoly, inside, roadAt } from './geo.js';
import { way, PATHS } from './life.js';
// 고양이가 부딪힐 것과 다닐 곳. 마당과 들머리 계단, 언덕의 잔디밭, 계단 밑의 광장, 성당 안의 통로를 다닌다. 찻길에는 내려가지 않는다. AREA는 화면의 좌표(z는 남쪽), 나머지는 모델의 좌표(y는 북쪽)
export const AREA = [-100, 100, -56, 60], CELL = 8; const RIM = AREA.map((v, i) => v + (i % 2 ? 24 : -24)), I = new THREE.Matrix4();
export const walls = ground => cut(ground.geometry, 24, RIM).map(g => [g, I]);
// ── 벽은 창과 몰딩, 닫힌 문을 덮은 매끈한 면으로 두고 탄다. 땅 밑까지 늘여, 바닥이 떠 있는 데로 건물 밑에 들어가지 못하게 한다
// 성당의 바깥벽 [둘레의 점들, 밑, 위]. 좌우가 같아 북쪽만 적고 뒤집는다. 차례로 측랑의 앞과 옆, 익랑, 제단 뒤의 낮은 방, 신랑, 제단부, 종탑의 앞과 옆과 뒤, 종이 걸린 층
const R5 = 5.35 / Math.cos(Math.PI / 10), RIM5 = [2, 1, 0].map(i => [55.9 + R5 * Math.cos((18 + 36 * i) * Math.PI / 180), R5 * Math.sin((18 + 36 * i) * Math.PI / 180)]), LOW = -.6;
const FACE = [[[[9.17, 5.4], [9.17, 11.93], [40.8, 11.93]], LOW, 9.75], [[[40.77, 11.9], [40.77, 13.63], [51.43, 13.63], [51.43, 13.2]], LOW, 17.4], [[[51.4, 13.23], [63.23, 13.23], [63.23, 9.97], [67.68, 3.82], [67.68, 0]], LOW, 5.6], [[[8.9, 5.38], [40.8, 5.38]], 12.9, 17.4], [[[51.4, 5.38], ...RIM5, [61.25, 0]], 7.9, 17.4], [[[58.33, 5.4], [58.33, 11.9]], 6.6, 9.8],
  [[[1.97, 0], [1.97, 3.45]], 7.6, 23.9], [[[2, 3.48], [8.9, 3.48]], 5.5, 23.9], [[[8.93, 0], [8.93, 3.45]], 17, 23.9], [[[2.22, 0], [2.22, 3.23], [8.68, 3.23], [8.68, 0]], 24, 30.4]];
const BODY = [[9.2, 5.3], [9.2, 11.9], [40.8, 11.9], [40.8, 13.6], [51.4, 13.6], [51.4, 13.2], [63.2, 13.2], [63.2, 9.95], [67.65, 3.8]], under = [...BODY, ...BODY.map(([x, y]) => [x, -y]).reverse()];
// 둘레의 건물 [둘레의 점들, 밑, 처마]. 문화관의 두 채와 지도에서 온 것
const NEAR = C.b.filter(([, , q]) => q.some((v, i) => i % 2 === 0 && v > AREA[0] * 10 && v < AREA[1] * 10 && -q[i + 1] > AREA[2] * 10 && -q[i + 1] < AREA[3] * 10)).map(([t, , q]) => { const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i] / 10, q[i + 1] / 10]); const z = P.map(p => hill(...p)), n = { 8: 4, 9: 2 }[t]; return { t, P, z0: Math.min(...z) - 6, z1: t === 7 ? 23.2 : Math.max(...z) + n * 3.4 + .4 }; });
const HALL = [[[-6.3, -51.3], [13, -51.3], [13, -39], [-6.3, -39]], [[13, -57], [43.5, -57], [43.5, -38.3], [13, -38.3]]].map((P, i) => ({ t: 6, P, z0: -6, z1: i ? 11 : 7.6 })), HOUSE = [...NEAR, ...HALL];
const wall = (P, z0, z1, V) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i]; V.push(a, z0, -b, c, z0, -d, c, z1, -d, a, z0, -b, c, z1, -d, a, z1, -b); } };
const soup = V => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(V), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: V.length / 3 }, (_, i) => i), 1)); return g; };
// 고양이가 끼거나 밑으로 들어갈 틈을 메우는 상자 [x0, x1, y0, y1, 밑, 위]. 광장의 떠 있는 돌바닥 밑, 옆문 계단과 버팀벽 사이, 성모상 앞의 무릎받이. 벤치 밑도 막는다
const FILL = [[-87.5, -75, -10.5, 14.5, -8.6, -7.42], ...[1, -1].flatMap(s => [[36.5, 37.6, 11.9, 12.6, -.1, .74], [39.4, 40.1, 11.9, 13.6, -.1, .74]].map(([a, b, c, d, e, f]) => [a, b, Math.min(c * s, d * s), Math.max(c * s, d * s), e, f])), [76.4, 77.1, -1.1, 1.1, 0, .5]].map(([a, b, c, d, e, f]) => new THREE.BoxGeometry(b - a, f - e, d - c).translate((a + b) / 2, (e + f) / 2, -(c + d) / 2)), SEAT = new THREE.BoxGeometry(.46, .44, 1.7).translate(0, .22, 0);
const seats = P => { const M = P.sets.find(s => s.M[0].p.kind === 'bench').M, array = new Float32Array(M.length * 16); M.forEach((e, i) => e.m.toArray(array, i * 16)); return { geometry: SEAT, instanceMatrix: { array }, count: M.length }; };
function* smooth() {
  const V = []; for (const [P, z0, z1] of FACE) for (const s of [1, -1]) wall(P.map(([x, y]) => [x, y * s]), z0, z1, V); for (const s of [1, -1]) V.push(40.8, 17.4, -13.63 * s, 51.4, 17.4, -13.63 * s, 46.1, 23.6, -13.63 * s);      // 익랑의 박공
  for (const { t, P, z0, z1 } of HOUSE) if (t > 5) wall([...P, P[0]], z0, z1, V); yield* split(soup(V), I, CELL * 4);
}
// 도형에서 높이 a와 b 사이의 삼각형만
const band = (g, a, b) => { const p = g.attributes.position, ix = g.index, L = []; for (let i = 0; i < ix.count; i += 3) { const T = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], y = Math.max(...T.map(k => p.getY(k))); if (y >= a && y < b) L.push(...T); } const q = new THREE.BufferGeometry(); q.setAttribute('position', p); q.setIndex(L); return q; };
// 지붕. 처마 끝까지 매끈한 판으로 바꾸어 밟는다. 종탑의 뾰족지붕은 벽으로 둔다
const ROOF = /^(Hall|Around)_(Slate|CopperDark)|^(Out|Vent.*)_Copper$/, SKIP = /^(Belfry|Bell\d|Xmas|Glass)$/, HANG = /^(Sconce|RingLamp)|^In_(Plaster_s|BrickRib_s)|_(Ink|CopperSeam|Dial|White|Dark)$|^Out.*_(Iron|Brass|CopperGreen_s)$|^(AisleBay|ClereBay)_|^(Hall|Around)_BrickGray$|^Around_(Steel|BrickRed)$|_PaneWarm$/;      // 벽의 등과 높은 볼트의 갈비, 글자, 지붕의 이음매, 매끈한 면으로 덮은 창과 벽
const each = function* (G, f) { for (const g in G) if (!SKIP.test(g)) for (const o of G[g].children) if (o.isInstancedMesh && f(o.name)) yield o; };
export const roofs = G => [...each(G, n => ROOF.test(n))].flatMap(o => Array.from({ length: o.count }, (_, i) => [o.name === 'Out_Copper' ? band(o.geometry, -1e3, 24) : o.geometry, new THREE.Matrix4().fromArray(o.instanceMatrix.array, i * 16)]));
// 의자의 다리와 무릎받이는 상자 하나로 바꾸어, 의자 밑에 끼지 않고 위로 뛰어오르게 한다
function* parts(G, city) {
  const L = []; for (const o of each(G, n => !ROOF.test(n) && !HANG.test(n) && !OUT.test(n))) if (o.count > 1) L.push(/^Pew\w*_WoodDark/.test(o.name) ? { geometry: slab(o.geometry), instanceMatrix: o.instanceMatrix, count: o.count } : o); else yield* split(o.geometry, new THREE.Matrix4().fromArray(o.instanceMatrix.array), CELL);
  yield* herd(L, CELL); yield* herd([...stock(city.O), seats(city.O)], CELL, { area: RIM }); for (const g of FILL) yield* split(g, I); yield* gather(city.lamps.root, CELL, { area: RIM }); yield* gather(city.B.root, 24, { area: RIM });
}
const OUT = /^(Out|Buttress|Pilaster|Vent.*|Pavilion|Dormer)_/;
function* shell(G) { yield* smooth(); const L = []; for (const o of each(G, n => OUT.test(n) && !ROOF.test(n) && !HANG.test(n))) if (o.count > 1) L.push(o); else yield* split(o.geometry, I, CELL); yield* herd(L, CELL); yield* split(band(G.Out.children.find(o => o.name === 'Out_Copper').geometry, 24, 1e3), I, CELL); }
export function* chunks(G, city) { yield* pack(parts(G, city), CELL, RIM, 12); yield* pack(shell(G), CELL, RIM); }      // 성당 안에서는 고양이와 카메라가 닿지 않는 높은 벽과 볼트를 뺀다
// ── 다닐 곳. 차례로 언덕 위의 마당, 계단 옆의 비탈, 계단 밑의 광장
const PLACE = [[[-36, -13], [-36, 5.4], [-22, 20.4], [2, 53], [8, 46.6], [49.4, 46.6], [61, 25.4], [97, 11.4], [94, -39.6], [52, -39.6], [45, -39], [-7.6, -39], [-8, -34.4], [-15, -34.4], [-17.4, -29.6], [-27.4, -28.4]], [[-76, -20.4], [-30, -26.6], [-35, -13], [-35, 6], [-37, 13], [-44, 13.6], [-60, 25], [-76, 15]], [[-97.4, -19], [-75, -20.4], [-75, 15], [-79, 20], [-97.4, 32]]];
// 제대가 있는 제단과 옆 제대, 성모상 둘레에는 들어가지 않는다
const holy = (x, y, h) => inside(x, y, h + .4) ? x > 49.2 && Math.abs(y) < 5.1 || x > 55.2 : Math.hypot(x - 82.6, y) < 2.6;
export const ban = (x, z, h) => { const y = -z; if (holy(x, y, h)) return true; if (h < .6 && (inPoly(under, x, y) || x > 2 && x < 9.2 && Math.abs(y) < 3.4)) return true; const b = HOUSE.find(b => inPoly(b.P, x, y)); if (b) return h < hill(x, y) + 2.5; return !PLACE.some(P => inPoly(P, x, y)) || x < -94 && roadAt(x, y) < 1.4; };
// 시작하지 않을 곳: 정문 앞의 돌단과 옆 현관 사이의 좁은 구석, 벽에 붙은 풀밭, 제단 바로 앞, 난간과 지붕 위
export const off = (x, y, z) => y > 2 || x > -1.6 && x < 10 && Math.abs(z) < 13 || x > 2 && x < 62 && Math.abs(z) > 11.4 && Math.abs(z) < 16.6 || x > 45.5 && x < 61 && Math.abs(z) < 13;
// 건물의 바깥벽은 다 탄다. 성당 안, 종탑의 뾰족지붕, 성모상, 다닐 곳 밖으로 넘어가는 벽은 타지 않는다. n은 벽에서 바깥쪽
export const climb = (x, y, z, n) => !inside(x + n.x * .3, -z - n.z * .3, y) && !(y > 30.6 && Math.hypot(x - 5.45, z) < 5) && !ban(x - n.x * .5, z - n.z * .5, Math.max(y, 0) + 5);
export const paths = () => PATHS.slice(0, 7).map(way);
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기와 떨기나무, 가까이 있는 사람. 앉은 사람은 무릎까지 넣는다
export function rounds(trees, life) {
  let T; return (x, z, r) => {
    T ??= trees.list.map((t, i) => ({ t, h: trees.X[i * 4 + 3], p: trees.X.subarray(i * 4, i * 4 + 3) })).filter(({ p }) => p[0] > AREA[0] && p[0] < AREA[1] && p[2] > AREA[2] && p[2] < AREA[3]).map(({ t, h, p }) => /shrub|azalea/.test(t.kind) ? [p[0], p[1] + h * .42, p[2], h * .42, h * .5] : [p[0], p[1] + 1, p[2], .10 + h * .016, 2.2]);
    const L = T.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r); for (const P of life.all) P.list.forEach((p, i) => { if ((i * .618) % 1 < P.share && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) { L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); if (p.act === 'sit') L.push([p.at[0] + Math.cos(p.face) * .32, p.at[1] + .4, p.at[2] - Math.sin(p.face) * .32, .2, .42]); } }); return L;
  };
}
