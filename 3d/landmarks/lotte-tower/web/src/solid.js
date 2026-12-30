import * as THREE from 'three';
import { G, W, YW, pts, inPoly } from './geo.js';
import { wallAt, inTower } from './shape.js';
import ISLE from './isle.json';
import STREET from './street.json';
import { split, herd, cover, grove } from '../../../../shared/character/chunks.js';
// 새가 되었을 때 부딪힐 것과 앉을 곳. 길이 1이 1m이고 x는 동쪽, y는 높이, z는 남쪽이다. 그리는 도형을 그대로 칸으로 나누어 쓴다
export const LIMIT = [-1800, 1800, -1850, 1700, 760];      // 나는 범위 [x0, x1, z0, z1, 천장]. 차가 달리는 데(가운데에서 2.3km)보다 안쪽이고 탑 꼭대기보다 200m 높다
const AREA = [-1950, 1950, -2000, 1850], I = new THREE.Matrix4(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI2 = Math.PI * 2;
// 묶기(batch.js) 전에 도형과 자리를 적어 둔다. 묶인 뒤에는 도형이 비기 때문이다
export const keep = L => L.map(o => { let n = o; while (n.parent?.parent && n.parent.parent.type !== 'Scene') n = n.parent; const g = new THREE.BufferGeometry(); g.setAttribute('position', o.geometry.attributes.position); if (o.geometry.index) g.setIndex(o.geometry.index); g.boundingBox = o.geometry.boundingBox; o.updateWorldMatrix(true, false); return { top: n.name, mat: o.userData.mat ?? '', geometry: g, matrix: o.matrixWorld.clone(), instanceMatrix: o.instanceMatrix, count: o.count }; });

// ── 물: 석촌호수와 한강, 탄천, 작은 못. 물가의 비탈은 도형으로 부딪힌다. 다각형이 커서 칸마다 물, 뭍, 물가를 적어 두고 물가에서만 꼼꼼히 본다
const WET = [W.lake, ...W.han, ...W.small].map(P => ({ P, b: P.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [1e9, -1e9, 1e9, -1e9]) })), DRY = W.isles, CELL = 20, GRID = new Map();
const edge = (P, x, y, r) => P.some((p, i) => { const q = P[(i + 1) % P.length], u = q[0] - p[0], v = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * u + (y - p[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - p[0] - u * t, y - p[1] - v * t) < r; });
const exact = (x, y) => (WET.some(({ P, b }) => x > b[0] && x < b[1] && y > b[2] && y < b[3] && inPoly(P, x, y)) || Math.abs(x) < 430 && y < 70 && y > -620 && edge(W.lake, x, y, .8)) && !DRY.some(P => inPoly(P, x, y));      // 호수는 땅의 그림(ground.js)에서 둘레를 0.8m 넓혀 뚫었다
function wet(x, y) { const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = i * 4096 + j; let s = GRID.get(k); if (s === undefined) { const X = (i + .5) * CELL, Y = (j + .5) * CELL; s = [...WET.map(w => w.P), ...DRY].some(P => edge(P, X, Y, CELL * .8)) ? 2 : +exact(X, Y); GRID.set(k, s); } return s === 2 ? exact(x, y) : !!s; }
export const water = (x, z) => wet(x, -z) ? YW : -Infinity, ground = (x, z) => wet(x, -z) ? YW - 1.5 : 0;

// ── 앉지 못하는 곳: 섬의 열차 선로와 물길, 놀이기구가 움직이는 자리, 지하철 출입구의 구멍
const TRACK = new Map(), tk = (x, z) => Math.floor(x / 4) * 4096 + Math.floor(z / 4); for (const P of [ISLE.loop, ISLE.flume]) P.forEach((p, i) => { const q = P[(i + 1) % P.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])) || 1; for (let k = 0; k < n; k++) { const x = p[0] + (q[0] - p[0]) * k / n, y = p[1] + (q[1] - p[1]) * k / n, h = p[2] + (q[2] - p[2]) * k / n, c = tk(x, -y); TRACK.has(c) ? TRACK.get(c).push([x, h, -y]) : TRACK.set(c, [[x, h, -y]]); } });
const RIDE = [[-201.5, 356, 6.4, 6], [-187.5, 423.5, 5.6, 70], [-219.5, 371.5, 3.2, 38], [-259.2, 473.4, 15, 22], [-175.5, 381.2, 8, 9]];      // [x, z, 반지름, 꼭대기]
const rail = (x, z, y, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, h, b] of TRACK.get(tk(x, z) + i * 4096 + j) ?? []) if (Math.hypot(a - x, b - z) < r && y > h - 2.4 && y < h + 3.6) return true; return false; };
export const ban = (x, z, y = 0) => x > -345 && x < -125 && z > 305 && z < 500 ? rail(x, z, y, 2.6) || RIDE.some(([a, b, r, h]) => y < h && Math.hypot(a - x, b - z) < r) : x > -172 && x < -140 && z > -32 && z < 95 && STREET.pits.some(P => inPoly(P, x, -z));

// ── 탑을 감싸는 보이지 않는 덮개. 유리 앞의 세로 날개 사이와 두 껍질 사이의 틈, 전망대, 꼭대기 랜턴의 속으로 들어가지 못한다. 꼭대기의 테두리보다 조금 낮은 데서 막힌다
const TOP = 555; function hull() { const N = 72, Y = [-1, 60, 120, 178, 209, 263, 318, 358, 409, 438, 478, 500, 528, TOP - .35], p = [], ix = []; for (const y of Y) for (let i = 0; i < N; i++) { const [x, z] = wallAt(i / N * PI2, Math.max(0, y), .72); p.push(x, y, z); } for (let k = 0; k < Y.length - 1; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N; ix.push(a, b, b + N, a, b + N, a + N); } const o = (Y.length - 1) * N; for (let i = 1; i < N - 1; i++) ix.push(o, o + i, o + i + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }

// ── 칸. S: keep이 돌려준 목록   W: main.js가 넘기는 { land: 물가의 비탈과 한강 다리, pole: 가로등, roads: 차가 달리는 길 }
const SKIP = /^(StPaint|StTactile|StBed|StBedPink|SeamLED|IsWin|Beacon|DkText)$/, MOVE = /^(Ride|Gondola)/;
export const chunks = (S, W, seats) => function* () {
  yield* seats.ready(); yield* split(hull(), I, 0, { lid: 1 }); const city = [];
  for (const o of S) { if (o.instanceMatrix) { city.push(o); continue; } if (SKIP.test(o.mat) || MOVE.test(o.top)) continue; const isle = o.top === 'PlayIsle'; yield* split(o.geometry, o.matrix, o.mat ? isle ? 12 : 20 : 60, /^Is(Track|Fall|Deep)$/.test(o.mat) ? { bar: 1 } : {}); yield; }
  yield* herd(city, 60, { area: AREA }); for (const m of W.land) yield* split(m.geometry, I, 60); yield* herd([W.pole], 40, { area: AREA, wire: 1 });
  // 찻길 위의 덮개. 버스보다 높은 4.5m까지 막아 차가 다니는 높이로 내려가지 않는다
  for (const { S: L, h, k } of W.roads) { const w = k * 1.6 + .4, P = L.map((s, i) => [s[0], h[i] + .06, -s[1]]); yield* cover(P, [[-w, .3], [-w, 2.4], [-w + .9, 4.5], [w - .9, 4.5], [w, 2.4], [w, .3]], 8); }
};

// ── 움직이는 것과 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]: 나무, 사람, 배, 분수, 섬의 놀이기구, 청소 곤돌라, 불꽃
export function rounds({ trees, life, rides, fire }) {
  const T = trees.both.map(grove), o = rides.o, q = V(), m = V(); return (x, z, r) => {
    const L = T.flatMap(f => f(x, z, r + 4)), near = (a, b, e = 0) => Math.abs(a - x) < r + e && Math.abs(b - z) < r + e, put = (a, y, b, w, h = w) => { if (near(a, b, w)) L.push([a, y, b, w, h, 0, 1]); };
    life.people.list.forEach((p, i) => { if (!near(p.at[0], p.at[2]) || (i * .618) % 1 >= life.people.share) return; const low = p.act === 'sit'; L.push([p.at[0], p.at[1] + (low ? .65 : .9), p.at[2], .34, low ? .75 : 1, 0, +(!!p.path || p.pace !== undefined)]); });
    for (const b of life.boats) put(b.x, YW + 1, -b.y, 2.2, 2); if (near(-92, 372, 9)) L.push([-92, YW + 7, 372, 8.6, 11]);
    if (near(-235, 405, 120)) { put(-201.5, 2.8, 356, 5.6, 2.6); const d = o.RideDrop.position; put(d.x, d.y + .6, d.z, 4.6, 2); const b = o.RideBungee.position; put(b.x, b.y + .6, b.z, 2.1, 1.4); o.RideDisc.getWorldPosition(q); o.RideSwing.getWorldPosition(m); for (const t of [.2, .45, .7]) put(m.x + (q.x - m.x) * t, m.y + (q.y - m.y) * t, m.z + (q.z - m.z) * t, 1.7); put(q.x, q.y, q.z, 5.8, 3.6); const e = o.RideDisk.position; put(e.x, e.y + 1.1, e.z, 3.4, 2.2); for (const c of rides.cars) put(c.position.x, c.position.y + 1.3, c.position.z, 2.1, 1.9); for (const c of rides.boats) put(c.position.x, c.position.y + 1, c.position.z, 2.2, 1.5); }
    const g = o.Gondola.position; put(g.x, g.y + 1.1, g.z, 1.9, 1.6); for (const b of fire.balls()) if (near(b[0], b[2], b[3])) L.push(b); return L;
  };
}
// 가는 줄 [x0, y0, z0, x1, y1, z1]: 청소 곤돌라를 매단 줄
export const wires = rides => (x, z, r) => { const g = rides.o.Gondola.position; return Math.hypot(g.x - x, g.z - z) < r + 2 ? [-1.1, 1.1].map(e => [g.x + e, g.y + 2, g.z, g.x + e, TOP + 1.9, g.z]) : []; };

// ── 앉을 자리: 탑 꼭대기의 테두리, 가로등, 거리와 섬의 난간, 나무의 우듬지
const SC = 24, key = (x, z) => Math.floor(x / SC) * 4096 + Math.floor(z / SC);
export function perches({ S, trees, poles, twig }) {
  const M = new Map(), RIM = [], add = (x, y, z) => { const k = key(x, z), s = { x, y, z }; M.has(k) ? M.get(k).push(s) : M.set(k, [s]); }; let done = false;
  function* ready() {      // 난간: 위를 보는 길고 좁은 삼각형을 찾아 그 가운데에 자리를 둔다. 위에 다른 가로대가 있거나 땅에 가까우면 뺀다
    if (done) return; const a = V(), b = V(), c = V(), u = V(), v = V(), w = V(), col = new Map(), A = []; for (const [x, y, h] of poles) add(x, h * 1.0288, -y);
    for (const o of S) {
      const rim = o.mat === 'Filigree'; if (!rim && !(/^(Street|Shops)$/.test(o.top) && /^St(Steel|Metal|Stone|Wood)$/.test(o.mat) || o.top === 'PlayIsle' && /^Is(Frame|Timber|Gold|Wall|Teal|Mint|Stone)$/.test(o.mat))) continue; const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, at = i => ix ? ix.getX(i) : i;
      for (let t = 0; t < n; t += 3) {
        if (t % 9000 === 8997) yield; a.fromBufferAttribute(p, at(t)); if (rim && a.y < TOP - .3) continue; b.fromBufferAttribute(p, at(t + 1)); c.fromBufferAttribute(p, at(t + 2)); w.crossVectors(u.subVectors(b, a), v.subVectors(c, a)); const s = w.length(); if (w.y < s * .93 || s < .02) continue;
        const [e, f, g] = [[a.distanceTo(b), a, b], [a.distanceTo(c), a, c], [b.distanceTo(c), b, c]].sort((p, q) => q[0] - p[0])[0]; if (rim) { v.lerpVectors(f, g, .5); if (!RIM.some(q => Math.hypot(q.x - v.x, q.z - v.z) < .9)) RIM.push({ x: v.x, y: v.y, z: v.z }); continue; }
        const d = s / e; if (d < .035 || d > .14 || e < .9) continue; const m = Math.max(1, Math.round(e / 1.4)); for (let i = 0; i < m; i++) { v.lerpVectors(f, g, (i + .5) / m); if (v.y > (o.top === 'PlayIsle' ? 1.3 : .7) && !ban(v.x, v.z, v.y)) A.push([v.x, v.y + .005, v.z]); }
      } yield; }
    A.sort((p, q) => q[1] - p[1]); for (const [x, y, z] of A) { const k = `${Math.round(x * 2.5)},${Math.round(z * 2.5)}`, q = col.get(k); if (q !== undefined && q - y < 2.6) continue; col.set(k, y); add(x, y, z); } done = true;
  }
  // 우듬지: 나무의 모양마다 가장 높은 잎 다발(점 넷)의 가운데. 앉은 나무에만 마른 가지(twig)를 세우고 그 끝에 앉힌다. 키는 나무의 단위로 셈한다
  const O = new THREE.Object3D(), m = new THREE.Matrix4(), F = trees.both.map(T => { const near = grove(T), spots = new Map(), TIP = T.sets.map(s => { if (!s) return null; const p = s[0].geometry.attributes.position, l = s[0].geometry.attributes.aL; let q = [0, -9, 0]; for (let i = 0; i < p.count; i++) if (l.getX(i) > .5) { let X = 0, Yy = 0, Z = 0; for (let k = 0; k < 4; k++) { X += p.getX(i + k) / 4; Yy += p.getY(i + k) / 4; Z += p.getZ(i + k) / 4; } if (Yy > q[1]) q = [X, Yy, Z]; i += 3; } return q; });
    const spot = i => { let q = spots.get(i); if (q !== undefined) return q; const X = T.X[i * 4], Z = T.X[i * 4 + 2], h = T.X[i * 4 + 3], t = TIP[T.id[i]]; q = null; if (h > 5.5 && t) { const v = V(...t).applyMatrix4(m.fromArray(T.M, i * 16)); q = { x: v.x, y: v.y + .05, z: v.z, i, T, h: t[1], ox: X, oz: Z, c: m.elements[0], s: m.elements[2] }; if (ban(q.x, q.z, q.y) || near(q.x, q.z, 9).some(b => b[5] && Math.hypot(b[0] - X, b[2] - Z) > .3 && ((q.x - b[0]) ** 2 + (q.z - b[2]) ** 2) / b[3] ** 2 + ((q.y + .1 - b[1]) / b[4]) ** 2 < 1.1)) q = null; } spots.set(i, q); return q; };      // 이웃 나무의 잎 속에 묻히는 우듬지는 뺀다
    return (x, z, r, put) => { const c = v => Math.floor(v / 48); for (let i = c(x - r); i <= c(x + r); i++) for (let j = c(z - r); j <= c(z + r); j++) for (const t of T.cells.get(i + ',' + j)?.i ?? []) if (Math.hypot(T.X[t * 4] - x, T.X[t * 4 + 2] - z) < r + 2) put(spot(t)); }; });
  // 바람에 흔들리는 지금의 자리: trees.js의 SWAY와 같은 식. 새가 앉고 뜰 때 가지가 조금 휜다
  const bend = { q: null, x: 0, z: 0, u: 0, v: 0 }, at = (q, out) => { if (!q.T) return out.set(q.x, q.y, q.z); const T = q.T, g = T.U.uWT.value * 1.1 + q.ox * .06 + q.oz * .04, w = (Math.sin(g) * .6 + Math.sin(g * 2.3 + q.h * .6) * .3) * T.wind * .09, a = w * q.c + w * .6 * -q.s, b = w * q.s + w * .6 * q.c, on = bend.q === q; return out.set(q.x + a + (on ? bend.x : 0), q.y, q.z + b + (on ? bend.z : 0)); };
  return { at, ready, cost: -4, near(x, z, r) { const L = [], put = q => { if (q && Math.hypot(q.x - x, q.z - z) < r) L.push(q); }; for (let i = Math.floor((x - r) / SC); i <= Math.floor((x + r) / SC); i++) for (let j = Math.floor((z - r) / SC); j <= Math.floor((z + r) / SC); j++) M.get(i * 4096 + j)?.forEach(put); for (const s of RIM) if (Math.hypot(s.x - x, s.z - z) < r + 12) L.push(s); for (const f of F) f(x, z, r, put); return L; },
    peak: (x, y, z) => y > TOP - 1 && inTower(x, TOP - 1, z, 12) ? y - TOP : Infinity,
    push(q, x, z) { if (!q.T) return; if (bend.q !== q) Object.assign(bend, { q, x: 0, z: 0, u: 0, v: 0 }); bend.u += x * .25; bend.v += z * .25; },
    hold(q, dt) { for (const [p, u] of [['x', 'u'], ['z', 'v']]) { bend[u] += (-70 * bend[p] - 5 * bend[u]) * dt; bend[p] += bend[u] * dt; } if (!(twig.visible = !!q?.T)) return; at(q, O.position); O.rotation.y = q.ox * 3.7; O.scale.set(1, .75, 1); O.updateMatrix(); twig.setMatrixAt(0, O.matrix); twig.instanceMatrix.needsUpdate = true; } };
}
