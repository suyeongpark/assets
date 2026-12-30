import * as THREE from 'three';
import { U } from './look.js';
import { D, height } from './data.js';
import { tiles, herd, split } from '../../../../shared/character/chunks.js';
// 새가 되었을 때 부딪힐 것과 앉을 곳. S는 land.js의 build가 돌려준 solid, life는 사람과 노루와 까마귀
export const LIMIT = [-1600, 1600, -1550, 1550, 2650], AREA = [-1950, 1950, -1900, 1900];      // 나는 범위와 부딪힘을 보는 범위 [x0, x1, z0, z1, 천장]
const I = new THREE.Matrix4(), inLake = (x, z) => Math.hypot(x + 10, z - 15) < 130, icy = () => U.uSnow.value > .5;
// 큰 땅은 칸으로 나누고, 건물과 표지는 통째로 넣는다
export const meshes = S => [...S.ground.flatMap((g, i) => tiles(g, i ? 96 : 24, AREA).map(t => [t, I])), ...[S.hut, S.shelter, S.sign].map(g => [g, I]), S.stone];
// 데크, 바위, 고사목은 가까이 갔을 때 칸마다 만든다. 밧줄과 고사목의 가지는 가늘어서 나는 동안의 카메라는 지나간다(wire)
export function* chunks(S, seats) { seats.ready(); yield; yield* split(S.wood, I, 32); yield* split(S.rope, I, 32, { wire: 1 }); yield* herd(S.stones.map(f => f()), 24, { area: AREA }); yield* herd(S.snags.map(f => f()), 24, { area: AREA, wire: 1 }); }
// 호수의 물 높이. 물이 아닌 곳과 얼어붙은 겨울에는 -Infinity
export const water = (x, z) => { const y = U.uLevel.value; return inLake(x, z) && !icy() && height(x, -z) < y ? y : -Infinity; };
// 셈한 땅의 높이는 4m 간격이라 벼랑에서 그린 땅과 어긋난다. 둘레의 높이 차이만큼 낮추어, 땅속으로 빠지지 않게 막는 데만 쓴다. 겨울의 호수는 얼음 위다
export function ground(x, z) { const h = height(x, -z), r = Math.max(Math.abs(height(x + 4, -z) - h), Math.abs(height(x - 4, -z) - h), Math.abs(height(x, 4 - z) - h), Math.abs(height(x, -4 - z) - h)), g = h - Math.min(9, r * .7); return icy() && inLake(x, z) && h < U.uLevel.value ? U.uLevel.value : g; }
export const gap = (x, z) => icy() && inLake(x, z) && height(x, -z) < U.uLevel.value ? 0 : .8;

const CELL = 16, key = (i, j) => i * 4096 + j, grid = () => { const G = new Map(); return { put: (x, z, o) => { const k = key(Math.floor(x / CELL), Math.floor(z / CELL)); G.has(k) ? G.get(k).push(o) : G.set(k, [o]); }, each: (x, z, r, f) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) G.get(key(i, j))?.forEach(f); } }; };
// 둥근 것: 구상나무의 갓과 줄기, 덤불, 사람, 노루, 까마귀. [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]
export function rounds(S, life) {
  let G; const sort = () => { G = grid(); for (const [x, y, z, s] of S.trees) { G.put(x, -y, [x, z + s * .34, -y, s * .32, s * .34, 1]); G.put(x, -y, [x, z + s * .74, -y, s * .19, s * .30, 1]); G.put(x, -y, [x, z + s * .25, -y, s * .03, s * .36]); } for (const [x, y, z, s] of S.shrubs) G.put(x, -y, [x, z + s * .14, -y, s * .60, s * .34]); };      // 처음 쓸 때 한 번 늘어놓는다
  return (x, z, r) => {
    if (!G) sort(); const L = [], ok = (a, b) => Math.abs(a - x) < r && Math.abs(b - z) < r; G.each(x, z, r, b => { if (ok(b[0], b[2])) L.push(b); });
    for (const m of life.men) if (m.root.visible) for (const { at: p, path, act } of m.list) if (ok(p[0], p[2])) L.push([p[0], p[1] + (act === 'sit' ? .72 : .9), p[2], .42, act === 'sit' ? .8 : 1, 0, path ? 1 : 0]);
    for (const d of life.herd) if (ok(d.x, -d.y)) L.push([d.x, height(d.x, d.y) + d.z * .8 + .62, -d.y, .75, .80, 0, 1]); if (life.cm.visible) for (const [a, b, h] of life.sit) if (ok(a, -b)) L.push([a, h + .13, -b, .26, .22]); return L;
  };
}
// 앉을 곳: 난간과 데크의 기둥, 고사목과 구상나무의 꼭대기. 구상나무에는 앉은 나무에만 잎 위로 마른 우듬지(twig)를 하나 세우고 그 끝에 앉힌다
export function perches(S, life) {
  let G; const P = S.wood.attributes.position, v = new THREE.Vector3(), M = new THREE.Matrix4(), O = new THREE.Object3D();
  const sort = () => { G = grid();
  // 데크의 도형은 여덟 점짜리 상자가 이어진 것이다. 가늘고 1m 넘게 선 상자가 기둥이다
  for (let i = 0; i < P.count; i += 8) { let y = -1e9, lo = 1e9, a = 0, b = 0, w = 0; for (let k = i; k < i + 8; k++) { y = Math.max(y, P.getY(k)); lo = Math.min(lo, P.getY(k)); a += P.getX(k) / 8; b += P.getZ(k) / 8; w = Math.max(w, Math.hypot(P.getX(k) - P.getX(i), P.getZ(k) - P.getZ(i))); } if (w < .3 && y - lo > 1.1 && y - lo < 1.6 && !life.sit.some(c => Math.hypot(c[0] - a, c[1] + b) < .8)) G.put(a, b, { x: a, y, z: b }); }
  for (const { geometry: g, instanceMatrix: { array }, count } of S.snags.map(f => f())) { const p = g.attributes.position; let t = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > p.getY(t)) t = i; for (let i = 0; i < count; i++) { v.fromBufferAttribute(p, t).applyMatrix4(M.fromArray(array, i * 16)); G.put(v.x, v.z, { x: v.x, y: v.y - .01, z: v.z }); } }
  for (const [x, y, z, s, a, k] of S.trees) if (s > 2.6) { const [tx, tz] = S.tips[k]; G.put(x, -y, { x: x + (tx * Math.cos(a) + tz * Math.sin(a)) * s, y: z + 1.02 * s + .10, z: -y + (tz * Math.cos(a) - tx * Math.sin(a)) * s, fir: s, bx: x, bz: -y }); } };
  const bend = { q: null, x: 0, z: 0, u: 0, v: 0 }, at = (s, out) => { if (!s.fir) return out.set(s.x, s.y, s.z); const w = Math.sin(U.uT.value * 1.3 + s.bx * .13 + s.bz * .11) * .012 * s.fir, on = bend.q === s; return out.set(s.x + w + (on ? bend.x : 0), s.y, s.z + w + (on ? bend.z : 0)); };
  return { at, cost: -4, ready() { if (!G) sort(); }, near(x, z, r) { if (!G) sort(); const L = []; G.each(x, z, r, s => { if (Math.hypot(s.x - x, s.z - z) < r) L.push(s); }); return L; },
    push(s, x, z) { if (!s.fir) return; if (bend.q !== s) Object.assign(bend, { q: s, x: 0, z: 0, u: 0, v: 0 }); bend.u += x * .25; bend.v += z * .25; },
    hold(s, dt) { const t = S.twig; for (const [p, u] of [['x', 'u'], ['z', 'v']]) { bend[u] += (-70 * bend[p] - 5 * bend[u]) * dt; bend[p] += bend[u] * dt; } if (!(t.visible = !!s?.fir)) return; at(s, O.position); O.updateMatrix(); t.setMatrixAt(0, O.matrix); t.instanceMatrix.needsUpdate = true; } };
}
