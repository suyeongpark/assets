import * as THREE from 'three';
import { slab, pack, herd, split, gather, stock } from '../../../../shared/character/chunks.js';
import { D, P, ST, at, HN, HS, FN, FS, EN, ES, TN, TS, PATH, WATER, lowY, inCanyon, inPlaza, onDeck, YC } from './geo.js';
import { near } from './city.js';
// 고양이가 부딪힐 것과 다닐 곳. 광장과 다리, 물길 쪽 보도, 계단, 산책로를 다니고 물은 징검다리와 나무다리로만 건넌다. 물과 찻길에는 들어가지 않는다
const END = 940, CELL = 8, I = new THREE.Matrix4(), E = []; for (let s = -44; s <= END; s += 8) for (const t of [-16, 16]) E.push(P(s, t)); E.push([-46, -42], [-46, 14]); const X = E.map(q => q[0]), Z = E.map(q => q[1]); export const AREA = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)], RIM = AREA.map((v, i) => v + (i % 2 ? 20 : -20)); export { CELL };
// 징검돌 사이의 틈. 한 걸음에 건너는 너비라 보이지 않는 판으로 잇는다
const box = (s, t, y, l, h, w) => { const [x, z] = P(s, t); return new THREE.BoxGeometry(l, h, w).rotateY(Math.atan2(P(s, t - 1)[0] - x, P(s, t - 1)[1] - z)).translate(x, y, z); };
export const steps = D.rows.flatMap(r => { const Q = D.stones.filter(q => Math.abs(q[0] - r) < 1).map(q => q[1]).sort((a, b) => a - b), y = at(WATER, r) + .22; return Q.slice(1).map((t, i) => [box(r, (t + Q[i]) / 2, y - .1, .62, .2, t - Q[i]), I, Infinity, null]).concat([[box(r, (at(TS, r) + Q[0]) / 2 - .1, y - .1, .62, .2, Math.abs(at(TS, r) - Q[0]) + .2), I, Infinity, null], [box(r, (at(TN, r) + Q.at(-1)) / 2 + .1, y - .1, .62, .2, Math.abs(at(TN, r) - Q.at(-1)) + .2), I, Infinity, null]]); });
function* parts(stream, city) {
  const G = stream.groups, rail = []; for (const k in G) if (k !== 'Far') for (const o of G[k].children) if (o.isInstancedMesh && o.userData.n === 'Rail') rail.push({ geometry: slab(o.geometry), instanceMatrix: o.instanceMatrix, count: o.count });      // 난간의 살 사이로 몸이 끼지 않게 한 칸을 상자 하나로 바꾼다
  yield* herd(rail, CELL); for (const k in G) if (k !== 'Far') yield* gather(G[k], CELL, { skip: o => o.isMesh && (/^(Bed|Figure|Lamp|Globe|Warm|Cool)$/.test(o.userData.n) || o.isInstancedMesh && o.userData.n === 'Rail') });
  yield* split(city.land.geometry, I); yield* gather(city.S.root, CELL); yield* herd(stock(city.O), CELL, { area: RIM }); yield* gather(city.park.root, CELL, { area: RIM });
}
export const chunks = (stream, city) => pack(parts(stream, city), CELL, RIM);
// ── 다닐 곳
const mini = (x, y) => x > -4.2 && x < 63.6 && Math.abs(y - YC(x)) < .5 && !(x > 1 && Math.abs(((x - 1.5) / 2.8333 + .5) % 1 - .5) * 2.8333 < .24), pool = ([a, b, c, d]) => (x, y) => x > a - .5 && x < b + .5 && y > c - .5 && y < d + .5, basin = pool(D.plaza.pool);      // 1/100 물길 모형은 돌판이 놓인 데로만 건넌다
// 징검다리에서는 돌 위와 그 사이를 잇는 가운데 줄로만 간다
const slip = (s, t) => { const r = D.rows.find(r => Math.abs(s - r) < .75); return r !== undefined && Math.abs(s - r) > .28 && !D.stones.some(q => Math.abs(s - q[0]) < q[3] / 2 - .05 && Math.abs(t - q[1]) < q[4] / 2 - .02); };
export const ban = (x, z, h) => {
  const [s, t] = ST(x, z); if (s > END) return true; if (inCanyon(s, t) && !(onDeck(s) && h > -1.6)) return s < 5.4 && t < 8.3 || lowY(s, t, h) === null || t < at(TN, s) + .2 && t > at(TS, s) - .2 && slip(s, t);
  if (inPlaza(x, z)) return basin(x, -z) || mini(x, -z); return s < -.5 || Math.abs(t) > (t > 0 ? at(HN, s) : at(HS, s)) + 1.8 || near(x, z, .1);
};
// 타는 벽: 물길 양쪽의 석축과 그 위의 난간. 다리와 조형물, 건물은 타지 않는다
export const climb = (x, y, z) => { const [s, t] = ST(x, z), a = Math.abs(t), H = t > 0 ? at(HN, s) : at(HS, s); return s > 13 && s < END && a > (t > 0 ? at(FN, s) : at(FS, s)) - .5 && a < H + .7 && !(a < H - 1.6 && [-1.2, 0, 1.2].some(d => onDeck(s + d))); };
export const paths = () => [1, -1].map(sd => { const r = []; for (let s = 16; s < END - 10; s += 3) { const [x, z] = P(s, sd * ((sd > 0 ? at(EN, s) : -at(ES, s)) + 1.2)); r.push([x, at(PATH, s), z]); } return r; }).concat([[[-30, 0, 4], [-12, 0, 2], [10, 0, .6], [40, 0, 2]]]);
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기와 떨기나무, 가까이 있는 사람. 앉은 사람은 무릎까지 넣는다
export function rounds(trees, life) {
  let T; return (x, z, r) => {
    T ??= trees.list.map((t, i) => ({ t, h: trees.X[i * 4 + 3], p: trees.X.subarray(i * 4, i * 4 + 3) })).filter(({ p }) => p[0] > AREA[0] && p[0] < AREA[1] && p[2] > AREA[2] && p[2] < AREA[3]).map(({ t, h, p }) => /shrub|azalea/.test(t.kind) ? [p[0], p[1] + h * .42, p[2], h * .34, h * .5] : [p[0], p[1] + 1, p[2], .10 + h * .016, 2.2]);
    const L = T.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r); for (const P of [life.low, life.up]) P.list.forEach((p, i) => { if ((i * .618) % 1 < P.share && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) { L.push([p.at[0], p.at[1] + .8, p.at[2], .22, 1.1]); if (p.act === 'sit') L.push([p.at[0] + Math.cos(p.face) * .32, p.at[1] + .4, p.at[2] - Math.sin(p.face) * .32, .2, .42]); } }); return L;
  };
}
