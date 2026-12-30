import * as THREE from 'three';
import { pack, gather, herd, split, stock } from '../../../../shared/character/chunks.js';
import { D, G, inside, edgeD, landY } from './site.js';
import { floorAt } from './inside.js';
import { near } from './town.js';
// 고양이가 부딪힐 것과 다닐 곳. DDP 터와 잔디 지붕, 공원, 둘레의 보도, 배움터의 로비와 조형 계단과 둘레길을 다닌다. 휘어진 외피와 찻길에는 올라서지 않는다. 좌표는 화면(x 동쪽, z 남쪽)
export const AREA = [-132, 218, -226, 136], RIM = AREA.map((v, i) => v + (i % 2 ? 20 : -20)), CELL = 8;
function* parts(scene, rooms, town, bed) {      // bed: 장미. 줄기 사이는 그냥 지나간다
  const seen = o => o === bed || o === rooms.root || o === town.root || o.isLight; yield* gather(scene, CELL, { skip: seen, area: RIM });
  yield* gather(town.root, CELL, { skip: o => o === town.cars.root || o === town.props.root || o === town.trees.root || o === town.people.root || o === town.animals.root, area: RIM }); yield* herd(stock(town.props), CELL, { area: RIM });
  for (const m of rooms.root.children) if (/^In(?!Light)/.test(m.name)) yield* split(m.geometry, new THREE.Matrix4(), CELL);
}
export const chunks = (scene, rooms, town, bed) => pack(parts(scene, rooms, town, bed), CELL, RIM, 34);
// ── 다닐 곳
const PITS = [D.relicN, D.relicS, D.history], AT = [[0, 0], [.35, 0], [-.35, 0], [0, .35], [0, -.35]];
export const ban = (x, z, h) => {
  if (h < -14) return true;      // 바닥이 없는 곳. 건물 밑의 빈 속으로 떨어지지 않게 한다
  const y = -z; if (!inside(G.site, x, y) && (edgeD(G.site, x, y) > 9 || near(x, y) < .8)) return true;
  if (h < .9) return h < -.3 && h > -3 && PITS.some(P => inside(P, x, y));      // 발굴된 유구에는 들어가지 않는다
  return landY(x, y) < h - .9 && !(h < 14.5 && inside(G.terrace, x, y)) && !AT.some(([a, b]) => floorAt(x + a, y + b, h, .6) !== null);      // 땅보다 높은 곳은 공원의 언덕, 지붕의 잔디언덕, 배움터의 안만 다닌다. 외피에는 올라서지 않는다
};
const line = (P, y) => { const o = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, v = a[1] + (b[1] - a[1]) * k / n; o.push([x, y ?? landY(x, v), -v]); } } return o; };
export const paths = () => [line([[-90, -36], [-76, -4], [-62, 16], [-46, 25], [-32, 30], [-20, 44]], -8), line([[-88, -54], [-62, -32], [-42, -26], [-31, -4], [-28, 28]], -8), line([[-100, -20], [-80, 12], [-53, 56], [-26, 106], [-4, 144], [14, 180]], 0), line([[-108, -70], [-72, -90], [-30, -106], [12, -117], [44, -104], [66, -76]], 0), line([[67, 150], [69, 100], [68, 60], [70, 28], [66, -8]], 0), line([[84, 36], [110, 34], [138, 26]])];
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기, 가까이 있는 사람. 앉은 사람은 무릎까지 넣는다
export function rounds(trees, crowds) {
  const c = v => Math.floor(v / 48), X = trees.X; return (x, z, r) => {
    const L = [], R = Math.min(r, 14); for (let i = c(x - R); i <= c(x + R); i++) for (let j = c(z - R); j <= c(z + R); j++) for (const t of trees.cells.get(i + ',' + j)?.i ?? []) { const k = t * 4, h = X[k + 3]; if (Math.hypot(X[k] - x, X[k + 2] - z) < R) L.push([X[k], X[k + 1] + 1.2, X[k + 2], .10 + h * .017, 2.4]); }
    for (const people of crowds) people.list.forEach((p, i) => { if (!p.hide && (i * .618) % 1 < people.share && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) { L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); if (p.act === 'sit') L.push([p.at[0] + Math.cos(p.face) * .32, p.at[1] + .4, p.at[2] - Math.sin(p.face) * .32, .2, .42]); } }); return L;
  };
}
