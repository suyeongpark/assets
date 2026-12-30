import * as THREE from 'three';
import { pack, gather, herd, split } from '../../../../shared/character/chunks.js';
import * as H from './hall.js';
import { outY } from './life.js';
// 고양이가 부딪힐 것과 다닐 곳. 앞마당과 기단, 본관 둘레, 동쪽의 의원동산(한옥 사랑재), 문이 열린 현관부터 로텐더홀과 본회의장까지 다닌다. 좌표는 화면(x 동쪽, z 남쪽)
export const AREA = [-108, 252, -96, 324], RIM = AREA.map((v, i) => v + (i % 2 ? 24 : -24)), CELL = 10, LAND = -.12;
// 깃발과 물, 바닥의 빛깔만 다른 판은 뺀다. 땅은 셈한 높이로 딛는다
const THIN = o => o.isLight || o.isPoints || o.isMesh && /^(Flag|Water|Downlight|Bearing)/.test(o.material.name);
const HOUSES = [[189, -19, 34, 9.5, -.72], [200, -33, 15, 8, .85]];      // 한옥 두 채의 자리, 벽의 너비와 깊이, 돌아앉은 각
function* parts(scene, own, rooms) {
  for (const o of own) if (o.parent === scene && o !== rooms.hall && o !== rooms.chamber) yield* gather(o, CELL, { skip: THIN, area: RIM }); scene.updateMatrixWorld();
  scene.traverse(o => { if (o.isMesh && o.material.name === 'EntryGlass') own.glass = o; }); if (own.glass) yield* split(own.glass.geometry, own.glass.matrixWorld);      // 유리문. 가운데만 열려 있다
  // 본관 벽 밑의 빈 속을 덮고, 벽 아랫단을 창턱까지 매끈하게 고른다. 벽 앞에서 뛰어오르다 틈에 걸리지 않는다
  for (const [x, y, z, w, h, d] of [[0, 4.92, 0, 124, .1, 84], [60.8, 5.44, 0, .84, .9, 81.4], [-60.8, 5.44, 0, .84, .9, 81.4], [0, 5.44, -40.3, 122.4, .9, .84], [34.5, 5.44, 40.3, 53.4, .9, .84], [-34.5, 5.44, 40.3, 53.4, .9, .84]]) yield* split(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().setPosition(x, y, z));
  for (const [x, z, w, d, a] of HOUSES) yield* split(new THREE.BoxGeometry(w + .32, .8, d + .32), new THREE.Matrix4().makeRotationY(a).setPosition(x, 4.55, z));      // 한옥의 들보와 지붕 사이 틈으로 집 안에 들어가지 않는다
  for (const g of [rooms.hall, rooms.chamber]) { yield* herd(g.children.filter(m => m.isInstancedMesh && !m.material.transparent && m.geometry.attributes.position), CELL); for (const m of g.children) if (/^In/.test(m.name) && !m.isInstancedMesh) yield* split(m.geometry, m.matrixWorld, CELL); }
}
export const chunks = (scene, own, rooms) => pack(parts(scene, own, rooms), CELL, RIM, 26);
// ── 벽: 한옥과 기단의 옆면만 탄다. 본관은 30m 넘는 매끈한 기둥 위로 처마가 15m나 튀어나와 있어 오르지 않는다
const HANOK = (x, z) => x > 163 && x < 218 && z > -52 && z < 4, CORNER = (x, z) => HOUSES.some(([X, Z, w, d, a]) => { const c = Math.cos(a), s = Math.sin(a), u = (x - X) * c - (z - Z) * s, v = (x - X) * s + (z - Z) * c; return Math.abs(Math.abs(u) - w / 2) < 1.3 && Math.abs(Math.abs(v) - d / 2) < 1.3; });      // 추녀 밑의 모서리에서는 지붕으로 넘어갈 길이 없다
export const climb = (x, y, z) => { const X = Math.abs(x), Z = Math.abs(z); return HANOK(x, z) && !(y > 1.05 && CORNER(x, z)) || y < 5.4 && X < 99 && Z < 79 && (X > 80.5 || Z > 60.8); };
// ── 다닐 곳
const inside = (x, z, h) => h > 4.6 && (H.inShell(x, z) && x < -20 || Math.max(Math.abs(x), Math.abs(z)) < 20.4 || Math.abs(x) < 7.6 && z > -H.DOOR && z < 42 || x > -32 && x < -19 && Math.abs(z) < 2);
const STATUES = [[-29.4, 82.6, 4.2, 2.9], [29.4, 82.6, 4.2, 2.9], [-17, 303, 2.6, 2], [17, 303, 2.6, 2]];
export const ban = (x, z, h) => {
  if (inside(x, z, h)) return z < -20 && h > 4.6 && Math.abs(x) < 8 && z < -H.DOOR + .6;
  const X = Math.abs(x); if (X < 59 && Math.abs(z) < 38.6 && h > 4.6) return true;      // 벽 안의 빈 속
  if (!(X < 106.5 && z > -93 && z < 321.5) && !(x > 100 && x < 250 && z > -93 && z < 117 && z > x - 254)) return true;
  if (Math.hypot(x, z - 223) < 13) return true;      // 분수
  return h > .7 && STATUES.some(([a, b, w, d]) => X > 1 && Math.abs(x - a) < w && Math.abs(z - b) < d);      // 조형물과 해태상의 받침
};
export const off = (x, y, z) => H.inShell(x, z) && x < -31 && y > H.chamberY(H.fanR(x, z)) + .3 || HANOK(x, z) && y > 1.4;
const line = P => { const o = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; o.push([x, outY(x, z), z]); } } return o; };
export const paths = () => [...[-1, 1].flatMap(s => [[[s * 5.8, 312], [s * 5.8, 250], [s * 17, 240], [s * 18.5, 223], [s * 17, 206], [s * 5.8, 196], [s * 5.6, 134]], [[s * 12, 124], [s * 96, 123]], [[s * 10, 55], [s * 40, 57], [s * 74, 55], [s * 75, 0], [s * 74, -54]]]), [[118, 100], [140, 60], [160, 30], [168, 8]]].map(line);
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 나무 줄기, 세워 둔 차, 가까이 있는 사람. 앉은 사람은 의자에 앉아 있어 빼도 된다
export function rounds(trees, cars, crowds) {
  const c = v => Math.floor(v / 48), X = trees.X, still = cars.list.filter(c => !c.R && !c.hide); return (x, z, r) => {
    const L = [], R = Math.min(r, 14); for (let i = c(x - R); i <= c(x + R); i++) for (let j = c(z - R); j <= c(z + R); j++) for (const t of trees.cells.get(i + ',' + j)?.i ?? []) { const k = t * 4, h = X[k + 3]; if (Math.hypot(X[k] - x, X[k + 2] - z) < R) L.push([X[k], X[k + 1] + 1.2, X[k + 2], .10 + h * .017, 2.4]); }
    if (Math.abs(x) < 125 && z < 320) for (const q of still) if (Math.hypot(q.at[0] - x, q.at[2] - z) < R + 3) for (const u of [-.36, -.12, .12, .36]) L.push([q.at[0] + Math.cos(q.face) * q.len * u, q.at[1] + .6, q.at[2] - Math.sin(q.face) * q.len * u, .95, 1.1]);
    for (const P of crowds) if (P.root.visible) P.list.forEach((p, i) => { if (!p.hide && p.act !== 'sit' && (i * .618) % 1 < P.share && Math.hypot(p.at[0] - x, p.at[2] - z) < 6) L.push([p.at[0], (P.ground ? P.ground(p.at[0], p.at[2]) : p.at[1]) + .8, p.at[2], .22, 1.1]); }); return L;
  };
}
