import * as THREE from 'three';
import G from './geo.json';
import { PATH, lampSpots } from './bridge.js';
import { parkLamps } from './parks.js';
// 갈매기가 되어 날 때 부딪힐 것. 장면은 길이 1이 100m지만 여기서 내보내는 자리는 모두 미터다(x 동쪽, y 위, z 남쪽)
// 도시가 넓어 모두 칸으로 나누고, 도형은 새가 가까이 갔을 때 한 칸씩 만든다(character.js의 solid.chunks). 그리는 도형의 점을 그대로 읽으므로 보이는 것과 부딪히는 것이 같다
const M = 100, P9 = [G.marks['국회의사당'][0], -G.marks['국회의사당'][1]];
export const LIMIT = [-17000, 17600, -11500, 8500, 900];      // 모형의 끝이 안개에 묻히기 앞에서 돌아선다
const KEPT = [], CITY = [], LATE = [];
// 그리기 전에 넘겨 둔다. batch는 물체의 도형을 비우므로 점과 차례의 배열을 따로 쥔다. size: 칸의 크기   bar: 보이지만 내려앉지 않을 곳
export function keep(g, size = 2, { bar = 0, at } = {}) { KEPT.push({ p: g.attributes.position, i: g.index, size, bar, at: at?.clone() }); }
export const late = L => LATE.push(...L);      // 첫 화면 뒤에 짓는 섬들(parks.js). 아직 다 짓지 않았으면 여기서 마저 짓는다
export function crowd(m, size) { CITY.push({ p: m.geometry.attributes.position, i: m.geometry.index, at: m.instanceMatrix.array, n: m.count, size }); }      // 건물과 나무처럼 같은 도형을 여럿 놓은 것

const V = new THREE.Vector3(), W = new THREE.Matrix4(), geo = (P, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I ?? Uint32Array.from({ length: P.length / 3 }, (_, i) => i), 1)); return g; };
// 도형 하나를 칸으로 나눈다. 점은 칸을 만들 때 미터로 옮긴다
function* split({ p, i: ix, size, bar, at }) {
  const n = ix ? ix.count : p.count, X = new Float32Array(p.count * 3), by = new Map(), id = i => ix ? ix.getX(i) : i; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); if (at) V.applyMatrix4(at); X[i * 3] = V.x * M; X[i * 3 + 1] = V.y * M; X[i * 3 + 2] = V.z * M; if (i % 9000 === 8999) yield; }
  for (let t = 0; t < n; t += 3) { const a = id(t) * 3, b = id(t + 1) * 3, c = id(t + 2) * 3, x = (X[a] + X[b] + X[c]) / 3, z = (X[a + 2] + X[b + 2] + X[c + 2]) / 3, k = Math.floor(x / size / M) * 8192 + Math.floor(z / size / M); let o = by.get(k); if (!o) by.set(k, o = { T: [], box: new THREE.Box3() }); o.T.push(a, b, c); for (const q of [a, b, c]) o.box.expandByPoint(V.set(X[q], X[q + 1], X[q + 2])); if (t % 9000 === 8997) yield; }
  for (const { T, box } of by.values()) yield { box, size, bar: bar || +(Math.hypot((box.min.x + box.max.x) / 200 - P9[0], (box.min.z + box.max.z) / 200 - P9[1]) < 1.1 && box.max.y > 40 && size === 1), make: () => { const P = new Float32Array(T.length * 3); T.forEach((a, i) => { P.set(X.subarray(a, a + 3), i * 3); }); return geo(P); } };      // 국회의사당의 지붕에는 앉지 않는다
}
// 같은 도형을 여럿 놓은 것을 칸으로 나눈다
function* herd({ p, i: ix, at, n, size }, by) {
  for (let i = 0; i < n; i++) { const o = i * 16, x = at[o + 12], z = at[o + 14], r = (Math.hypot(at[o], at[o + 2]) + Math.hypot(at[o + 8], at[o + 10])) * (ix || p.count > 60 ? 1.15 : .5), h = Math.hypot(at[o + 4], at[o + 5], at[o + 6]) * (p.count > 60 ? 1.9 : 1), k = Math.floor(x / size) * 8192 + Math.floor(z / size); let c = by.get(k); if (!c) by.set(k, c = { L: [], box: new THREE.Box3() }); c.L.push([at, o, p, ix]); c.box.expandByPoint(V.set(x - r, at[o + 13] - .02, z - r).multiplyScalar(M)).expandByPoint(V.set(x + r, at[o + 13] + h, z + r).multiplyScalar(M)); if (i % 1500 === 1499) yield; }
}
const stamp = L => { const n = L.reduce((a, [, , p, ix]) => a + (ix ? ix.count : p.count), 0), P = new Float32Array(n * 3); let k = 0; for (const [at, o, p, ix] of L) { W.fromArray(at, o); for (let i = 0, m = ix ? ix.count : p.count; i < m; i++) { V.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(W); P[k++] = V.x * M; P[k++] = V.y * M; P[k++] = V.z * M; } } return geo(P); };

// ── 찻길과 선로 위의 보이지 않는 덮개. 새가 차와 전철의 높이로 내려가지 않는다. pts: [x, y, 높이] 장면 단위, Q(i): 그 점의 단면 [가로, 높이] 넷[m]
const STEP = 12;
function* cover(pts, Q) {
  const n = pts.length, at = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l, p = pts[i]; return Q(i).map(([y, z]) => [p[0] * M + dy * y, p[2] * M + z, -(p[1] * M - dx * y)]); };
  for (let s = 0; s < n - 1; s += STEP) { const e = Math.min(n - 1, s + STEP), box = new THREE.Box3(); for (let i = s; i <= e; i++) for (const c of at(i)) box.expandByPoint(V.set(...c)); yield { box, lid: 1, make: () => { const P = [], quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = s; i < e; i++) { const A = at(i), B = at(i + 1); for (let k = 0; k < 3; k++) quad(A[k], B[k], B[k + 1], A[k + 1]); } if (!s) quad(...at(0)); if (e === n - 1) quad(...at(e)); return geo(Float32Array.from(P)); } }; }
}
function* lids() {
  for (const b of G.bridges) for (const d of b.dk) { const pts = b.p.slice(d.i[0], d.i[1] + 1).map((q, i) => [q[0], q[1], d.z ? d.z[i] : q[2]]), y0 = d.y[0] * M, y1 = d.y[1] * M, h = d.rail ? 5.6 : b.n === '잠수교' ? 2.7 : 4.5, s = Math.min(1.6, (y1 - y0) * .2), q = [[y0 + .4, d.hi[0] * M], [y0 + s, h], [y1 - s, h], [y1 - .4, d.hi[1] * M]]; yield* cover(pts, () => q); }
  const q = [[-9.6, -.6], [-7.4, 4.5], [7.4, 4.5], [9.6, -.6]]; for (const k of ['river', 'express', 'primary']) for (const [, p] of G[k]) if (p.length > 1) yield* cover(p, () => q);
}
export function* chunks() {
  for (const k of KEPT) yield* split(k); for (const p of LATE) { yield* p.first(); for (const m of [p.land, p.house]) if (m) yield* split({ p: m.geometry.attributes.position, i: m.geometry.index, size: .6, bar: 0, at: p.root.matrixWorld }); if (!p.herd) { p.herd = 1; const B = p.blob; CITY.push({ p: B.userData.forms[0].attributes.position, i: B.userData.forms[0].index, at: B.instanceMatrix.array, n: p.n, size: 1.5 }); } }
  const sizes = new Map(); for (const c of CITY) { let by = sizes.get(c.size); if (!by) sizes.set(c.size, by = new Map()); yield* herd(c, by); }
  for (const by of sizes.values()) for (const { L, box } of by.values()) yield { box, make: () => stamp(L) }; yield* lids();
}
// 강물의 높이. 그려진 수면은 평평하고 아주 작은 물결만 있다
export const water = t => (x, z) => .012 * Math.sin(t.value * 1.3 + x * .8 + z * .5) + .008 * Math.sin(t.value * 1.9 - x * .5 + z * 1.1);

// ── 둥근 것: 다리의 가로등 기둥과 움직이는 배. [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]
let POLES; const poles = () => { if (POLES) return POLES; POLES = new Map(); for (const l of lampSpots()) { const o = { x: l.x * M, y: l.z * M, z: -l.y * M, ix: l.ix, iz: -l.iy }, k = Math.floor(o.x / 60) * 8192 + Math.floor(o.z / 60); POLES.has(k) || POLES.set(k, []); POLES.get(k).push(o); } return POLES; };
function* lampsNear(x, z, r) { const by = poles(), c = v => Math.floor(v / 60); for (let i = c(x - r); i <= c(x + r); i++) for (let j = c(z - r); j <= c(z + r); j++) for (const o of by.get(i * 8192 + j) ?? []) if (Math.hypot(o.x - x, o.z - z) < r) yield o; }
const BUS = [[-13.5, 1, 9, 7], [-4.5, 1, 9, 7], [4.5, 1, 9, 7], [13, 1, 8, 6]], YACHT = [[-3, .5, 3.6, 3], [2.5, .5, 3.6, 3], [-2, 7, 4.4, 9.5]];
// 섬의 가로등
let POSTS; const posts = () => POSTS ??= parkLamps(true).map(([x, y, z, h]) => ({ x: x * M, y: z * M, z: -y * M, h }));
export const rounds = boats => (x, z, r) => {
  const L = []; for (const o of posts()) if (Math.hypot(o.x - x, o.z - z) < r) L.push([o.x, o.y - o.h / 2, o.z, .2, o.h / 2 + .05]); for (const o of lampsNear(x, z, r)) L.push([o.x, o.y + 4.6, o.z, .22, 4.9]);
  const add = (q, S) => { const X = q.position.x * M, Z = q.position.z * M; if (Math.hypot(X - x, Z - z) > r + 24) return; const c = Math.cos(q.rotation.y), s = -Math.sin(q.rotation.y); for (const [a, y, h, v] of S) L.push([X + c * a, y, Z + s * a, h, v, 0, 1]); }; boats.bus.forEach(b => add(b.q, BUS)); boats.y.forEach((b, i) => add(b.q, i % 3 ? YACHT : BUS)); return L;
};
// ── 앉을 자리: 가로등의 머리와 다리 난간. 난간은 폭이 한 뼘이라 바닥처럼 고를 수 없어 3m마다 자리를 둔다
const BB = G.bridges.map(b => { const x = b.p.map(q => q[0] * M), z = b.p.map(q => -q[1] * M); return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]; });
export const perch = {
  cost: -5,      // 다리 위에서는 강물보다 난간과 가로등을 먼저 고른다
  near(x, z, r) {
    const L = [], o = {}; for (const l of lampsNear(x, z, r)) L.push({ x: l.x + l.ix * 2.1, y: l.y + 9.96, z: l.z + l.iz * 2.1 }); for (const o of posts()) if (Math.hypot(o.x - x, o.z - z) < r) L.push({ x: o.x, y: o.y + .06, z: o.z });
    BB.forEach((B, k) => { const m = r + 30; if (x < B[0] - m || x > B[1] + m || z < B[2] - m || z > B[3] + m) return; const b = G.bridges[k], p = PATH[b.n], X = x / M, Y = -z / M; let j = 0, d0 = 1e9; for (let i = 0; i < p.n; i++) { const d = (p.q[i * 3] - X) ** 2 + (p.q[i * 3 + 1] - Y) ** 2; if (d < d0) { d0 = d; j = i; } }
      const s0 = p.S[j] * M, w = r + b.w * M / 2; if (Math.sqrt(d0) * M > w + 60) return; for (let s = Math.ceil((s0 - w) / 3) * 3; s < s0 + w; s += 3) { if (s < 2 || s > p.L * M - 2) continue; p.at(s / M, o); for (const d of b.dk) if (!d.z) d.y.forEach((y, e) => { const c = (y + (e ? -1 : 1) * .0013) * M, h = d.hi[e] > .006 ? d.hi[e] : .0125, q = { x: o.x * M + o.dy * c, y: (o.z + h) * M, z: -(o.y * M - o.dx * c) }; if (Math.hypot(q.x - x, q.z - z) < r) L.push(q); }); } }); return L;
  },
  at: (s, o) => o.set(s.x, s.y, s.z), push() {}, hold() {}
};
