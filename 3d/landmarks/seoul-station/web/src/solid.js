import * as THREE from 'three';
import { pack, gather, herd, split, stock } from '../../../../shared/character/chunks.js';
import { above, floorAt, hill, inOld, inPoly, inYard, onRoad, plan, DROP } from './geo.js';
// 고양이가 부딪힐 것과 다닐 곳. 옛 역사 앞 광장, 옛 역사의 중앙홀과 지붕, 새 역사의 계단과 맞이방, 승강장, 서울로7017을 다닌다. 찻길과 선로에는 내려가지 않는다. 좌표는 화면(x 동쪽, z 남쪽), 아래의 y는 북쪽(-z)
export const AREA = [-62, 250, -240, 300], RIM = AREA.map((v, i) => v + (i % 2 ? 20 : -20)), CELL = 8;
// 바닥에 붙은 표시와 글씨, 빛만 내는 것은 뺀다
const THIN = /^(Tactile|Letter|BlueLight|Tube|Lamp|Stained|Ink|Dial|Track|Ballast|Rail|Joint|Screen)$/;
// 다리 사이에 끼지 않게 속을 메우는 물건: [너비, 높이, 깊이, x, z, 돌아앉은 각]. 파라솔의 탁자와 의자 넷, 자전거와 거치대
const FILL = { parasol: [[.6, .73, .6, 0, 0, 0], ...[0, 1, 2, 3].map(i => i * Math.PI / 2 + .5).map(a => [.44, .455, .44, Math.cos(a) * .8, Math.sin(a) * .8, Math.PI - a])], bike: [[1.5, .7, .16, 0, 0, 0]], rack: [[.52, .62, 2.6, 0, 0, 0]] };
function* parts(model, city) {
  const many = [], one = []; for (const g of Object.values(model.groups)) g.traverse(o => { if (o.isInstancedMesh && !THIN.test(o.material.name.split('@')[0])) (o.count > 1 ? many : one).push(o); });
  yield* herd(many, CELL, { area: RIM }); for (const m of one) yield* split(m.geometry, new THREE.Matrix4().fromArray(m.instanceMatrix.array), CELL);
  yield* gather(city.root, CELL, { skip: o => [city.cars, city.bus, city.trees, city.B, city.O, city.lamps].some(q => q.root === o), area: RIM }); yield* herd(stock(city.O), CELL, { area: RIM });
  yield* split(new THREE.BoxGeometry(.56, .93, 3.4), new THREE.Matrix4().setPosition(93.68, .465, -131));      // 가운데 문의 얇은 돌턱. 올라섰다 내려갈 만큼 두껍게 잡는다
  for (const { M } of city.O.sets) for (const e of M) for (const [w, h, d, x, z, r] of FILL[e.p.kind] ?? []) yield* split(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationY(r).setPosition(x, h / 2, z).premultiply(e.m));
}
export const chunks = (model, city) => pack(parts(model, city), CELL, RIM, 34);
// 땅. 철길 마당은 비어 있다
export const ground = (x, z) => inYard(x, -z) ? -1e3 : hill(x, -z) - DROP;
// ── 옛 역사의 바깥벽과 지붕은 타고 오른다. 뒤쪽(선로 쪽)의 벽으로는 내려가지 않는다
const FRONT = [[66, 73.4], [81.6, 73.4], [81.6, 93.6], [87.8, 93.6], [87.8, 104.8], [83, 104.8], [83, 117.6], [85, 119.4], [94.4, 119.4], [94.4, 142.6], [85, 142.6], [83, 144.4], [83, 157.2], [87.8, 157.2], [87.8, 168.4], [81.6, 168.4], [81.6, 212.6], [66, 212.6]], old = (x, y) => x > 65 && x < 96 && y > 72 && y < 214 && inPoly(FRONT, x, y);
const hall = (x, y, h) => inOld(x, y, h) && !above(x, y, h) && !(x > 92.9 && h > 5);      // 낮은 천장 위의 지붕과 큰 반달창의 창턱은 바깥이다
// 옛 역사의 벽 속. 들어갈 수 있는 방은 중앙홀뿐이고, 양옆의 낮은 건물에는 뒤로 나가는 길이 있다
const hollow = (x, y) => y > 95 && y < 167 && Math.abs(y - 131) > 10.35 && [[.6, 0], [-.6, 0], [0, .6], [0, -.6]].every(([a, b]) => old(x + a, y + b));
// 정면 가운데의 튀어나온 칸 양옆, 지붕 사이의 깊은 틈과 그 옆의 단. 난간까지만 오르고 틈으로는 내려가지 않는다. 바깥의 안쪽 모서리에서는 오를 길이 없어 타지 않는다
const well = (x, y, h) => { const u = Math.abs(y - 131); return x > 81.9 && x < 93.6 && u > 6 && u < (x < 84.6 ? 11.6 : 10.6) && old(x, y) && h < (x > 88.3 ? 13 : 12.4) && !(h < 6.2 && u < 10.4); }, NOOK = (x, y) => { const u = Math.abs(y - 131); return x > 82 && x < 86.2 && u > 10.8 && u < 14.6; };
// 정면의 열린 가운데 문에는 무릎 높이의 돌턱이 있다. 안팎에서 턱만 넘고, 그 위의 문틀은 타지 않는다
const DOOR = (x, z) => x > 92.4 && x < 95.4 && Math.abs(z + 131) < 2;
export const climb = (x, y, z, n) => DOOR(x, z) && y < 3.2 ? y < 1.1 : !NOOK(x, -z) && !hall(x + n.x * .3, -z - n.z * .3, y) && old(x - n.x * .3, -z + n.z * .3);
// 가장 서쪽의 승강장은 북쪽에서 휜 선로와 가까워, 열차의 몸이 가장자리 위로 지나간다. 선로의 가운데에서 2.3m 안에는 들어가지 않는다
const WEST = plan.trains.map(t => t.arr).find(P => P.some(([x, y]) => x < -49 && Math.abs(y) < 60)), swept = (x, y) => { if (x > -46) return false; for (let i = 1; i < WEST.length; i++) { const [a, b] = WEST[i - 1], [c, d] = WEST[i]; if ((b - y) * (d - y) <= 0 && b !== d) return x < a + (c - a) * (y - b) / (d - b) + 2.3; } return false; };
// ── 다닐 곳: 모델이 적어 준 바닥(nav.json) 위. 승강장에서는 끝에서 60cm 안쪽까지
const EDGE = [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]];
export const ban = (x, z, h) => {
  const y = -z; if (well(x, y, h) || h < 1.2 && hollow(x, y)) return true; if ((h > .4 && old(x, y) || h > 1.2 && x > 65.5 && x < 98 && y > 72 && y < 214) && !hall(x, y, h)) return false;      // 벽 밖으로 나온 처마 돌림띠와 유리 차양에도 올라선다
  const f = floorAt(x, y, h, .35); if (f === null || f < h - 1.05) return true;
  if (h < -3) return swept(x, y) || EDGE.some(([a, b]) => { const e = floorAt(x + a, y + b, h, .5); return e === null || e < h - 1.5; });
  if (h > 1.2) return false;
  if (floorAt(x, y, h + 1.6, 0) > h + .5) return true;      // 계단 밑의 낮은 틈
  return x < 66 || y > 236 || y < -52 || x > 122 || onRoad(x, y, .7) || h < 2 && y < -3 && (floorAt(x, y, 5.5) ?? 0) > h + .5;      // 맞이방과 앞 계단 밑의 빈 속으로도 들어가지 않는다
};
export const off = (x, y, z) => x > 122 && y < 2;
const way = P => { const o = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; o.push([x, floorAt(x, y, a[2] ?? .3) ?? a[2] ?? 0, -y]); } } return o; };
export const paths = () => [[[99, 224], [98.5, 190], [99.5, 150], [104, 118], [104, 96], [104, 60], [101, 24]], [[-46, -58, 5.5], [0, -58, 5.5], [44, -58, 5.5]]].map(way);
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기와 떨기나무, 가까이 있는 사람. 앉은 사람은 무릎까지 넣는다
export function rounds(trees, crowds) {
  const c = v => Math.floor(v / 48), X = trees.X; return (x, z, r) => {
    const L = [], R = Math.min(r, 14); for (let i = c(x - R); i <= c(x + R); i++) for (let j = c(z - R); j <= c(z + R); j++) for (const t of trees.cells.get(i + ',' + j)?.i ?? []) { const k = t * 4, h = X[k + 3]; if (Math.hypot(X[k] - x, X[k + 2] - z) < R) L.push(/shrub|azalea/.test(trees.list[t].kind) ? [X[k], X[k + 1] + h * .42, X[k + 2], h * .34, h * .5] : [X[k], X[k + 1] + 1.2, X[k + 2], .10 + h * .017, 2.4]); }
    for (const P of crowds) if (P.root.visible) P.list.forEach((p, i) => { if (!p.hide && (i * .618) % 1 < P.share && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) { L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); if (p.act === 'sit') L.push([p.at[0] + Math.cos(p.face) * .32, p.at[1] + .4, p.at[2] - Math.sin(p.face) * .32, .2, .42]); } }); return L;
  };
}
