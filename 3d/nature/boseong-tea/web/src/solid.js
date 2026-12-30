import * as THREE from 'three';
import { D, height } from './data.js';
import { U } from './look.js';
import { site } from './site.js';
import { split, herd } from '../../../../shared/character/chunks.js';
// 새가 되었을 때 부딪힐 것과 앉을 곳. 땅은 height가 그려진 면과 꼭 맞으므로 도형 대신 그 값을 쓴다. 이랑은 tea.js가 칸마다 만들어 주므로 이랑의 수나 자리가 바뀌어도 여기는 고치지 않는다
export const LIMIT = [-980, 780, -800, 940, 620];      // 나는 범위 [x0, x1, z0, z1, 천장]. 숲이 땅에 그린 그림으로 바뀌는 데(가운데에서 1km)보다 안쪽이다
const AREA = [-1150, 950, -970, 1110], M = new THREE.Matrix4(), parts = re => site.children.filter(o => re.test(o.name));
const SKIRT = new THREE.BoxGeometry(3.9, .9, 1.6).translate(0, .25, 0);      // 자동차 밑의 좁은 틈을 막는다. 보이지 않는다
export function* chunks(rows, seats) { seats.ready(); yield; yield* rows.solids(); yield* herd([...site.children.filter(o => o.count > 1), ...parts(/^Car$/).filter(o => o.geometry.attributes.position.count === 102).map(o => ({ geometry: SKIRT, instanceMatrix: o.instanceMatrix, count: o.count }))], 24, { area: AREA }); for (const o of site.children) if (o.count === 1) { o.getMatrixAt(0, M); yield* split(o.geometry, M.clone(), 24); } }
// 연못의 물 높이. 물이 아닌 곳은 -Infinity
let pool; export const water = (x, z) => {
  if (!pool) { const o = parts(/^Pond$/).sort((a, b) => a.geometry.attributes.position.count - b.geometry.attributes.position.count)[0], p = o.geometry.attributes.position, v = new THREE.Vector3(); o.getMatrixAt(0, M); pool = []; for (let i = 0; i < p.count; i++) pool.push(v.fromBufferAttribute(p, i).applyMatrix4(M).toArray()); pool.x = pool.reduce((s, q) => s + q[0], 0) / pool.length; pool.z = pool.reduce((s, q) => s + q[2], 0) / pool.length; pool.sort((a, b) => Math.atan2(a[2] - pool.z, a[0] - pool.x) - Math.atan2(b[2] - pool.z, b[0] - pool.x)); }
  if (Math.hypot(x - pool.x, z - pool.z) > 12) return -Infinity; let inn = false; for (let i = 0, j = pool.length - 1; i < pool.length; j = i++) { const [a, , b] = pool[i], [c, , d] = pool[j]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) inn = !inn; } return inn ? pool[0][1] : -Infinity;
};

const CELL = 16, key = (i, j) => i * 4096 + j, grid = () => { const G = new Map(); return { put: (x, z, o) => { const k = key(Math.floor(x / CELL), Math.floor(z / CELL)); G.has(k) ? G.get(k).push(o) : G.set(k, [o]); }, each: (x, z, r, f) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) G.get(key(i, j))?.forEach(f); } }; };
// 나무의 둥근 모양: 종류마다 [높이, 옆 반지름, 위아래 반지름, 잎인지]. 그려지는 나무의 도형에서 높이마다 잎이 퍼진 너비를 재어 맞춘 값이다
const SHAPE = { Cedar: [[10.6, 3.1, 4.2, 1], [15.8, 2.6, 4.2, 1], [20.6, 1.5, 3.4, 1], [3.5, .42, 5]], Broad: [[8.4, 4.9, 4.4, 1], [2.2, .38, 3.2]], Pine: [[9.1, 3.8, 4.1, 1], [2.5, .32, 3.6]], Cherry: [[4.7, 3.4, 2.4, 1], [1.3, .23, 1.9]], Lone: [[6.6, 3.6, 3.6, 1], [1.7, .31, 2.4]], Bush: [[.35, 1, .9]], Bamboo: [[8.6, 3.9, 5.6, 1], [2.2, 1.7, 3]] };
// 둥근 것: 나무, 탐방객, 찻잎 따는 사람. [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]
let woods; const plant = ({ X, K }) => { if (!woods) { woods = grid(); for (let i = 0; i < K.length; i++) { const x = X[i * 3], z = X[i * 3 + 2]; if (x > AREA[0] && x < AREA[1] && z > AREA[2] && z < AREA[3]) woods.put(x, z, i); } } return woods; };      // 나무의 차례를 칸마다 나누어 둔다
let crown; const crowns = ({ X, S, K }) => { const made = new Map(); return i => { let t = made.get(i); if (!t) { if (made.size > 2e4) made.clear(); const s = S[i] / 100, x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2]; made.set(i, t = SHAPE[D.kinds[K[i]]].map(([h, r, v, leaf]) => [x, y + h * s, z, r * s, v * s, leaf])); } return t; }; };
export function rounds(wood, people) {
  const { X } = wood.trees; crown ??= crowns(wood.trees);
  return (x, z, r) => {
    const L = [], ok = (a, b, m = 0) => Math.abs(a - x) < r + m && Math.abs(b - z) < r + m; plant(wood.trees).each(x, z, r + 4, i => { if (ok(X[i * 3], X[i * 3 + 2], 4)) L.push(...crown(i)); });
    people.G.list.forEach((p, i) => { if (!p.hide && (i * .618) % 1 < people.G.share && ok(p.at[0], p.at[2])) L.push([p.at[0], p.at[1] + .9, p.at[2], .42, 1, 0, p.path ? 1 : 0]); });
    if (people.busy) for (const [x0, y0, z0] of people.pickers()) if (ok(x0, z0)) L.push([x0, y0 + .75, z0, .55, .9, 0, 0]); return L;
  };
}
// 앉을 곳: 전망대 난간의 윗대, 울타리와 비탈길 난간의 기둥 끝, 안내판과 등의 꼭대기, 큰 나무의 우듬지. 나무에는 앉은 나무에만 잎 위로 마른 가지(twig)를 세우고 그 끝에 앉힌다
export function perches(wood) {
  let G; crown ??= crowns(wood.trees); const { X, S, K, R, tips, twig } = wood.trees, v = new THREE.Vector3(), O = new THREE.Object3D();
  const sort = () => {
    G = grid(); const seen = new Set(), add = (x, y, z, k = 5) => { const q = `${Math.round(x * k)},${Math.round(z * k)}`; if (!seen.has(q)) { seen.add(q); G.put(x, z, { x, y, z }); } }, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
    for (const o of parts(/^(Deck|Fence|Trail)/)) { const p = o.geometry.attributes.position, ix = o.geometry.index, id = i => ix ? ix.getX(i) : i, n = ix ? ix.count : p.count; o.getMatrixAt(0, M); for (let t = 0; t < n; t += 3) {
      a.fromBufferAttribute(p, id(t)).applyMatrix4(M); b.fromBufferAttribute(p, id(t + 1)).applyMatrix4(M); c.fromBufferAttribute(p, id(t + 2)).applyMatrix4(M); w.crossVectors(u.subVectors(b, a), v.subVectors(c, a)); const A = w.length(); if (w.y < A * .95) continue; const [e, f, g] = [[a.distanceTo(b), a, b], [a.distanceTo(c), a, c], [b.distanceTo(c), b, c]].sort((p, q) => q[0] - p[0])[0], h = A / e;
      if (o.name.startsWith('Deck')) { if (h > .11 && h < .17 && e > .8 && a.y > D.spot[o.name][2] + .5) { const m = Math.max(1, Math.round(e / .7)); for (let i = 0; i < m; i++) { v.lerpVectors(f, g, (i + .5) / m); add(v.x, v.y, v.z); } } } else if (e < .13) add((a.x + b.x + c.x) / 3, a.y, (a.z + b.z + c.z) / 3, 8);
    } }
    for (const o of parts(/^Signpost$/)) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); v.set(0, 2.135, 0).applyMatrix4(M); add(v.x, v.y, v.z); } for (const [x, y, z] of D.lamps) add(x, z + .125, -y);
  };
  const spots = new Map(), spot = i => { let q = spots.get(i); if (q !== undefined) return q; const t = tips[D.kinds[K[i]] + (i & 1)], s = S[i] / 100, r = R[i] / 40, C = Math.cos(r), N = Math.sin(r); q = !t || s * t.y < 6 ? null : { x: X[i * 3] + (t.x * C + t.z * N) * s, y: X[i * 3 + 1] + t.y * s, z: X[i * 3 + 2] + (t.z * C - t.x * N) * s, i, t, s, C, N, qx: X[i * 3], qz: X[i * 3 + 2] }; if (q) { let top = q.y; plant(wood.trees).each(q.x, q.z, 5.5, j => { if (j !== i) for (const [x, y, z, r, v, leaf] of crown(j)) { const d = leaf ? 1.1 - ((q.x - x) ** 2 + (q.z - z) ** 2) / r ** 2 : 0; if (d > 0) top = Math.max(top, y + v * Math.sqrt(d) - .1); } }); q.l = t.l + top - q.y; if (top > q.y + .35) q = null; else q.y = top; } spots.set(i, q); return q; };      // 이웃 나무의 잎에 묻히는 우듬지는 가지를 그 위까지 늘리고, 많이 묻히면 뺀다
  // 바람에 흔들리는 지금의 자리: wood.js의 SWAY와 같은 식. 새가 앉고 뜰 때 가지가 조금 휜다
  const bend = { q: null, x: 0, z: 0, u: 0, v: 0 }, at = (q, out) => { if (!q.t) return out.set(q.x, q.y, q.z); const T = U.uT.value, y = q.t.y, w = (Math.sin(T * 1.1 + q.qx * .05 + y * .25) * .6 + Math.sin(T * 2.3 + q.qz * .3) * .25) * y * q.s, a = w * .0035, b = w * .0022, on = bend.q === q; return out.set(q.x + a * q.C + b * q.N + (on ? bend.x : 0), q.y, q.z + b * q.C - a * q.N + (on ? bend.z : 0)); };
  return { at, cost: -3, ready() { if (!G) sort(); plant(wood.trees); }, near(x, z, r) { if (!G) sort(); const L = [], put = q => { if (q && Math.hypot(q.x - x, q.z - z) < r) L.push(q); }; G.each(x, z, r, put); plant(wood.trees).each(x, z, r + 1, i => put(spot(i))); return L; },
    push(q, x, z) { if (!q.t) return; if (bend.q !== q) Object.assign(bend, { q, x: 0, z: 0, u: 0, v: 0 }); bend.u += x * .25; bend.v += z * .25; },
    hold(q, dt) { for (const [p, u] of [['x', 'u'], ['z', 'v']]) { bend[u] += (-70 * bend[p] - 5 * bend[u]) * dt; bend[p] += bend[u] * dt; } if (!(twig.visible = !!q?.t)) return; at(q, O.position); O.rotation.y = q.qx * 3.7; O.scale.set(1, q.l, 1); O.updateMatrix(); twig.setMatrixAt(0, O.matrix); twig.instanceMatrix.needsUpdate = true; } };
}
