import * as THREE from 'three';
import { tiles as cut, slab, pack, herd, split, gather, stock } from '../../../../shared/character.js';
import { inPoly, inside, roadAt } from './geo.js';
import { way, PATHS } from './life.js';
// 고양이가 부딪힐 것과 다닐 곳. 마당과 들머리 계단, 언덕의 잔디밭, 계단 밑의 광장, 성당 안의 통로를 다닌다. 찻길에는 내려가지 않는다. AREA는 화면의 좌표(z는 남쪽), 나머지는 모델의 좌표(y는 북쪽)
export const AREA = [-100, 100, -56, 60], CELL = 8; const RIM = AREA.map((v, i) => v + (i % 2 ? 24 : -24)), I = new THREE.Matrix4();
export const walls = ground => cut(ground.geometry, 24, RIM).map(g => [g, I]);
// 벽돌집 두 채의 지붕. 처마 끝까지 매끈한 판으로 바꾸어 밟는다
const ROOF = /^(Hall|Around)_(Slate|CopperDark)/, SKIP = /^(Belfry|Bell\d|Xmas)$/, HANG = /^(Sconce|RingLamp)|^In_(Plaster_s|BrickRib_s)|_Ink$|^(?!Hall|Around).*_PaneWarm$/;      // 벽의 등과 높은 볼트의 갈비, 글자, 성당의 창유리는 닿지 않거나 벽과 겹친다. 벽돌집은 창유리까지 막아야 창으로 들어가지 않는다
const each = function* (G, f) { for (const g in G) if (!SKIP.test(g)) for (const o of G[g].children) if (o.isInstancedMesh && f(o.name)) yield o; };
export const roofs = G => [...each(G, n => ROOF.test(n))].map(o => [o.geometry, I]);
// 의자의 다리와 무릎받이는 상자 하나로 바꾸어, 의자 밑에 끼지 않고 위로 뛰어오르게 한다
function* parts(G, city) {
  const L = []; for (const o of each(G, n => !ROOF.test(n) && !HANG.test(n))) if (o.count > 1) L.push(/^Pew\w*_WoodDark/.test(o.name) ? { geometry: slab(o.geometry), instanceMatrix: o.instanceMatrix, count: o.count } : o); else yield* split(o.geometry, new THREE.Matrix4().fromArray(o.instanceMatrix.array), CELL);
  yield* herd(L, CELL); yield* herd(stock(city.O), CELL, { area: RIM }); yield* gather(city.lamps.root, CELL, { area: RIM }); yield* gather(city.B.root, 24, { area: RIM });
}
export const chunks = (G, city) => pack(parts(G, city), CELL, RIM, 12);      // 고양이와 카메라가 닿지 않는 높은 벽과 볼트는 뺀다
// ── 다닐 곳. 차례로 언덕 위의 마당, 계단 옆의 비탈, 계단 밑의 광장
const PLACE = [[[-36, -13], [-36, 5.4], [-22, 20.4], [2, 53], [8, 46.6], [49.4, 46.6], [61, 25.4], [97, 11.4], [94, -39.6], [52, -39.6], [45, -39], [-7.6, -39], [-8, -34.4], [-15, -34.4], [-17.4, -29.6], [-27.4, -28.4]], [[-76, -20.4], [-30, -26.6], [-35, -13], [-35, 6], [-37, 13], [-44, 13.6], [-60, 25], [-76, 15]], [[-97.4, -19], [-75, -20.4], [-75, 15], [-79, 20], [-97.4, 32]]];
// 벽돌집의 지붕 위 [x0, y0, x1, y1]
const HOUSE = [[-7.2, -58, 44.6, -33.4], [9, 24.2, 49.6, 39.2]], at = ([a, b, c, d], x, y, r = 0) => x > a - r && x < c + r && y > b - r && y < d + r;
// 제대가 있는 제단과 옆 제대, 성모상 둘레에는 들어가지 않는다
const holy = (x, y, h) => inside(x, y, h + .4) ? x > 49.2 && Math.abs(y) < 5.1 || x > 55.2 : Math.hypot(x - 82.6, y) < 2.6;
export const ban = (x, z, h) => { const y = -z; if (holy(x, y, h)) return true; if (x < -94 && roadAt(x, y) < 1.4) return true; return !PLACE.some(P => inPoly(P, x, y)) && !(h > 4 && HOUSE.some(b => at(b, x, y))); };
// 시작하지 않을 곳: 정문 앞의 돌단과 옆 현관 사이의 좁은 구석, 벽에 붙은 풀밭, 제단 바로 앞, 난간과 지붕 위
export const off = (x, y, z) => y > 2 || x > -1.6 && x < 10 && Math.abs(z) < 13 || x > 2 && x < 62 && Math.abs(z) > 11.4 && Math.abs(z) < 16.6 || x > 45.5 && x < 61 && Math.abs(z) < 13;
export const climb = (x, y, z) => HOUSE.some(b => at(b, x, -z, .5));
export const paths = () => PATHS.slice(0, 7).map(way);
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기와 떨기나무, 가까이 있는 사람. 앉은 사람은 무릎까지 넣는다
export function rounds(trees, life) {
  let T; return (x, z, r) => {
    T ??= trees.list.map((t, i) => ({ t, h: trees.X[i * 4 + 3], p: trees.X.subarray(i * 4, i * 4 + 3) })).filter(({ p }) => p[0] > AREA[0] && p[0] < AREA[1] && p[2] > AREA[2] && p[2] < AREA[3]).map(({ t, h, p }) => /shrub|azalea/.test(t.kind) ? [p[0], p[1] + h * .42, p[2], h * .42, h * .5] : [p[0], p[1] + 1, p[2], .10 + h * .016, 2.2]);
    const L = T.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r); for (const P of life.all) P.list.forEach((p, i) => { if ((i * .618) % 1 < P.share && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) { L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); if (p.act === 'sit') L.push([p.at[0] + Math.cos(p.face) * .32, p.at[1] + .4, p.at[2] - Math.sin(p.face) * .32, .2, .42]); } }); return L;
  };
}
