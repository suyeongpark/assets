import * as THREE from 'three';
import { pack, gather, herd, split, stock } from '../../../../shared/character/chunks.js';
import { P, G, KING, sq, uv, floorY, inside } from './geo.js';
// 고양이가 부딪힐 것과 다닐 곳. 광장과 해치마당, 감사의 정원의 지하, 그리고 찻길 건너 월대 둘레를 다닌다. 찻길에는 나가지 않으므로 월대는 거기서 켰을 때만 다닌다. 좌표는 화면(x 동쪽, z 남쪽)
export const AREA = [-78, 80, -13, 624], RIM = AREA.map((v, i) => v + (i % 2 ? 24 : -24)), CELL = 10;
// 멀리서 쓰는 성긴 모양(…Far)이 있으면 그것으로 부딪힌다. 글씨와 작은 등은 뺀다
const COARSE = /^(DecoP|TileP|TilePFar|SejongCastN|BronzeNewN|ReliefN|YiCastS|BronzeDarkS)$/, THIN = /^(Hall(Tri|Star|Word)|Ink|GLine|BronzeText|Nozzle|StepLight|Uplight|DoorGlow|Sign)/;
function* parts(model, city, life) {
  const cut = { skip: o => o === city.cars.root || COARSE.test(o.name) || THIN.test(o.name), area: RIM }; yield* gather(model, CELL, cut); for (const m of model.children) if (/^Hall(Floor|Ceil|Wall|Bench|Pool)/.test(m.name)) yield* split(m.geometry, m.matrixWorld, CELL); yield* gather(model.parent.getObjectByName('Ground'), CELL); yield* gather(city.root, CELL, cut); yield* herd(stock(life.props), CELL, { area: RIM });
}
export const chunks = (model, city, life) => pack(parts(model, city, life), CELL, RIM, 22);
// 광화문과 궁궐 담은 타고 오른다. 담 안쪽의 궁궐로는 내려가지 않는다
const GATEWAY = ([x, z]) => Math.abs(x) < 78 && z > -13 && z < 8;
export const roofs = model => { const m = model.getObjectByName('TilePFar'), L = []; m.updateWorldMatrix(true, false); for (const c of split(m.geometry, m.matrixWorld, CELL)) if (c && c.box.max.z > -14 && c.box.min.z < 10 && Math.abs(c.box.min.x) < 90) L.push([c.make(), new THREE.Matrix4()]); return L; };
export const climb = (x, y, z, n) => GATEWAY([x + n.x * .2, z + n.z * .2]);
// ── 다닐 곳: 찻길의 경계석에서 1m쯤 안쪽
const PLAZA = [[-41, 106], [-36, 104], [-30, 101.5], [-8, 97], [8, 95.5], [16, 96], [18, 100], [20.4, 120], [25.9, 180], [30.8, 240], [36.4, 300], [39.4, 340], [43.2, 380], [46, 420], [47.8, 440], [50.8, 480], [53, 520], [53.2, 600], [52.5, 612], [48, 618.5], [30, 620], [7.5, 620.5], [-1, 610], [-2, 580], [-2.6, 560], [-3.4, 540], [-5.6, 500], [-13, 478], [-13.2, 445], [-15.8, 428], [-16.5, 420], [-19.5, 380], [-20.5, 345], [-17, 336], [-17, 322], [-23, 310], [-25, 290], [-27, 250], [-28, 230], [-28, 208], [-25, 205], [-24.5, 181], [-46, 178], [-43, 118]];
const GATE = [[-76, 34.5], [-60, 43], [-40, 54.5], [-20, 64.3], [0, 68], [10, 67.5], [20, 65], [30, 62], [38, 57.5], [48, 50.5], [60, 41], [78, 28.2], [78, -.75], [15.4, -.1], [15.4, -6.6], [-15.4, -6.6], [-15.4, .05], [-76, .4]];
const [SA, SB, SS, ST] = P.stair, [HA, HB, HS, HN] = P.hall, [pu, pv] = P.pit, box = (u, v, a, b, c, d) => u > a && u < c && v > b && v < d;
export const hall = (u, v, h) => h < -.2 && (box(u, v, SA + .3, HN - .4, SB - .3, ST + .4) || box(u, v, HA + .3, HS + .3, HB - .3, HN - .2));      // 프리덤 홀과 그리로 내려가는 계단
const strip = (() => { const S = P.strip.map(([u, v]) => { const [x, , z] = sq(u, v); return [x, z]; }); return (x, z) => inside(S, x, z); })(), [cu, cv, cr] = P.han;
export const ban = (x, z, h) => {
  const [u, v] = uv(x, z); if (h < -.3) return !hall(u, v, h) && !box(u, v, G.ramp[1] + .1, G.ramp[0][0] - 1, G.ramp[2] - .1, G.ramp[0][1] + .2);
  if (h > 2.6 && GATEWAY([x, z])) return false;      // 담과 문루의 위
  if (z < 74) return !inside(GATE, x, z) || h > G.gate + .3 && Math.abs(x) > 14.2 && z > 6 && z < 56;      // 월대의 난간 위
  if (!inside(PLAZA, x, z) && !box(u, v, -93, 109.4, -50, 143.4) && !box(u, v, -98.2, 143, -48, 217.2)) return true;      // 세종문화회관의 큰 계단과 대극장의 회랑
  if (box(u, v, -99, 150.6, -61.5, 209.6)) return true;      // 대극장의 안은 만들지 않았고 문은 닫혀 있다
  if (strip(x, z) || Math.hypot(u - cu, v - cv) < cr + .1) return true;      // 바닥 분수
  if (h > .2 && (box(u, v, -3.9, -6, 3.9, 5) || box(u, v, -5.9, KING[1] - 6.4, 5.9, KING[1] + 6.4))) return true;      // 두 동상의 받침
  return h > -.5 && Math.abs(u - pu) < 7.9 && Math.abs(v - pv) < 7.9 && !(Math.abs(u - pu) < 1.3 && v < pv - 3.4);      // 육조거리 유구
};
export const off = (x, y, z) => y > .3 && z > 74;
const line = P => { const o = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const [x, , z] = sq(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); o.push([x, floorY(x, z), z]); } } return o; };
export const paths = () => [[[-11.4, -52], [-14, -30], [-13.8, 14], [-15.2, 40], [-15.2, 116]], [[-6, 130], [-6, 160], [-10, 182], [-12, 214], [-8, 240], [-6, 300], [-7, 360]], [[8, 130], [8.2, 200], [6, 232], [4.6, 262], [5.2, 366]], [[-20, 385], [-20, 430]]].map(line).concat([[[-19, -8], [-19, -46]], [[19, -8], [19, -46]], [[0, -49], [0, -12]]].map(L => L.map(([x, y]) => [x, floorY(x, -y), -y])));
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기와 떨기나무, 가까이 있는 사람. 앉은 사람은 무릎까지 넣는다
export function rounds(trees, people) {
  const c = v => Math.floor(v / 48), X = trees.X; return (x, z, r) => {
    const L = [], R = Math.min(r, 14); for (let i = c(x - R); i <= c(x + R); i++) for (let j = c(z - R); j <= c(z + R); j++) for (const t of trees.cells.get(i + ',' + j)?.i ?? []) { const k = t * 4, h = X[k + 3]; if (Math.hypot(X[k] - x, X[k + 2] - z) < R) L.push(/shrub|azalea/.test(trees.list[t].kind) ? [X[k], X[k + 1] + h * .42, X[k + 2], h * .34, h * .5] : [X[k], X[k + 1] + 1.2, X[k + 2], .10 + h * .017, 2.4]); }
    people.list.forEach((p, i) => { if (!p.hide && (i * .618) % 1 < people.share && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) { L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); if (p.act === 'sit') L.push([p.at[0] + Math.cos(p.face) * .32, p.at[1] + .4, p.at[2] - Math.sin(p.face) * .32, .2, .42]); } }); return L;
  };
}
