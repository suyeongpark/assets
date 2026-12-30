import * as THREE from 'three';
import { NA, NR, GR, RINGS, PI2, FLATS, SITE, D, A as arr, inPoly, track } from './geo.js';
import { ROADS, RK, NEAR } from './land.js';
import { LOOP } from './drive.js';
import { split, herd, cover, grove } from '../../../../shared/character/chunks.js';
// 새가 되었을 때 부딪힐 것과 앉을 곳. 길이 1이 1m이고 x는 동쪽, y는 높이, z는 남쪽이다. 그리는 도형을 그대로 칸으로 나누어 쓴다
export const LIMIT = [-1350, 1350, -1350, 1350, 520];      // 나는 범위 [x0, x1, z0, z1, 천장]. 차가 달리고 지도의 집을 세운 데(가운데에서 1.7km)보다 안쪽이다
const AREA = [-1500, 1500, -1500, 1500], I = new THREE.Matrix4(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ── 땅의 높이: land.js가 그린 삼각형 위의 값. 데크와 광장이 있는 곳은 land.js처럼 0.7m 낮춘다(발 디딜 바닥은 모델의 도형이다)
const H = new Float32Array(NA * NR).fill(NaN), COS = Float64Array.from({ length: NA }, (_, i) => Math.cos(i / NA * PI2)), SIN = Float64Array.from({ length: NA }, (_, i) => Math.sin(i / NA * PI2)), wide = r => r < 40 ? 6 : r < 90 ? 2 : 1;
const drawn = (i, j) => { const k = i * NR + j; if (H[k] === H[k]) return H[k]; const r = RINGS[j]; let h = GR[k] / 20 - 300; if (r < 170) for (const [P, z] of FLATS) if (h > z - .7 && inPoly(P, r * COS[i], r * SIN[i])) h = z - .7; return H[k] = h; };
export function ground(x, z) {
  const y = -z, r = Math.hypot(x, y); if (r >= RINGS[NR - 1]) return -247; let a = Math.atan2(y, x) / PI2 * NA; if (a < 0) a += NA; let j = 0, e = NR - 1; while (e - j > 1) { const m = (j + e) >> 1; RINGS[m] <= r ? j = m : e = m; }
  const st = wide(RINGS[j]), s1 = wide(RINGS[j + 1]), i0 = Math.floor(a / st) * st % NA, n = i0 + st; let best = -9, h = 0; const tri = (p, u, q, v, t, w) => { p %= NA; q %= NA; t %= NA; const R = RINGS[u], S = RINGS[v], T = RINGS[w], X = R * COS[p], Y = R * SIN[p], bx = S * COS[q] - X, by = S * SIN[q] - Y, cx = T * COS[t] - X, cy = T * SIN[t] - Y, d = bx * cy - cx * by; if (Math.abs(d) < 1e-9) return; const f = ((x - X) * cy - cx * (y - Y)) / d, g = (bx * (y - Y) - (x - X) * by) / d, m = Math.min(f, g, 1 - f - g); if (m > best) { best = m; const A = drawn(p, u); h = A + (drawn(q, v) - A) * f + (drawn(t, w) - A) * g; } };
  if (j) tri(i0, j, n, j, n, j + 1); for (let q = i0; q < n && best < -1e-6; q += s1) tri(i0, j, q, j + 1, q + s1, j + 1); return h;
}

// ── 탑의 치수(tower.py, summit.py). 철탑은 성긴 트러스라 새가 사이로 들어가 갇히지 않게 겉을 보이지 않는 판으로 감싼다. [바닥, 아래 반너비, 꼭대기, 위 반너비]
const HULL = [[135.7, 3.5, 138, 3.35], [163.9, 2.2, 165.9, 2.15], [185.4, 1.6, 194.5, 1.1], [194.5, 1.1, 202.4, 1], [202.4, .9, 211, .8]], PANEL = [[138, 163.9, 4.85, 3.55], [165.9, 185.4, 3.8, 2.9]];      // PANEL: 네 면에 방송 안테나 판이 붙은 구간. 모서리 쪽은 트러스, 면 쪽은 판까지 감싼다 [바닥, 꼭대기, 판까지의 반지름 아래, 위]
const SIDE = [-69.5, 4.5, .1], SIDEH = [[.4, 7.6, 9.4, 5.3], [9.4, 5.3, 21.4, 4.1], [21.7, 3.2, 36.4, 2.4], [36.4, 2.4, 54.4, 1.8], [54.7, 1.8, 70.4, 1.35], [70.4, 1.35, 88.4, .9], [88.7, .75, 112.4, .55]];      // 서쪽 송신탑: 가운데와 돌아간 각
const CORE = [[5.6, 96], [6.35, 96.7], [16.05, 100.3], [16.05, 100.7], [15.2, 101.3], [15, 104], [15.1, 114.2], [14.4, 115.1], [12, 116.6], [11.7, 125.3], [12.6, 126.5]];      // 전망대의 겉을 따라가는 속마개 [반지름, 높이]. 창의 안과 밑의 철골 사이로 들어가지 못한다
const shell = (P, close) => { const g = new THREE.BufferGeometry(), n = P[0].length, p = P.flat(2), ix = []; for (let k = 0; k < P.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; ix.push(a, b, b + n, a, b + n, a + n); } if (close) for (const o of [0, (P.length - 1) * n]) for (let i = 1; i < n - 1; i++) ix.push(o, o + i, o + i + 1); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
const square = (r, y, [cx, cz, a] = [0, 0, 0]) => [0, 1, 2, 3].map(k => { const t = a + Math.PI / 4 + k * Math.PI / 2; return [cx + r * Math.SQRT2 * Math.cos(t), y, cz - r * Math.SQRT2 * Math.sin(t)]; }), star = (r, w, y) => Array.from({ length: 8 }, (_, k) => { const t = k * Math.PI / 4, q = k % 2 ? w * Math.SQRT2 : r; return [q * Math.cos(t), y, -q * Math.sin(t)]; }), half = y => y < 149.8 ? 3.5 - (y - 135.7) * .0567 : y < 164.5 ? 2.7 - (y - 149.8) * .0374 : y < 174.7 ? 2.15 - (y - 164.5) * .0392 : 1.75 - (y - 174.7) * .0177;
function* hulls() {
  const lid = g => split(g, I, 0, { lid: 1 }); for (const [a, r, b, s] of HULL) yield* lid(shell([square(r + .12, a), square(s + .12, b)], 1)); for (const [a, b, r, s] of PANEL) yield* lid(shell([star(r, half(a) + .12, a), star(s, half(b) + .12, b)], 1)); for (const [a, r, b, s] of SIDEH) yield* lid(shell([square(r + .12, a, SIDE), square(s + .12, b, SIDE)], 1));
  yield* lid(shell(CORE.map(([r, y]) => Array.from({ length: 48 }, (_, i) => [r * Math.cos(i / 48 * PI2), y, r * Math.sin(i / 48 * PI2)])), 1));
  for (const [x, y, g, z] of D.pylon) { const [p, a] = lane(0).reduce((b, q) => { const d = Math.hypot(q[0] - x, q[2] + y); return d < b[2] ? [q, q[3], d] : b; }, [0, 0, 1e9]), S = [x, -y, a]; yield* lid(shell([square(2.5, g - 7, S), square(1.15, z - .2, S)], 1)); }      // 케이블카의 지주
  const S = SITE[304260844].slice(0, 4), q = [0, 1].map(k => S.reduce((s, p) => s + p[k], 0) / 4), [P0, P1] = track('cable'), a = Math.atan2(P1[1] - P0[1], P1[0] - P0[0]), g = new THREE.BoxGeometry(17, 7.2, 10.6); g.rotateY(a).translate(q[0], -.4, -q[1]); yield* lid(g);      // 위 승강장의 안: 차가 드나드는 곳
}

// 데크와 광장, 산책로의 바닥판은 얇고 밑의 땅은 비탈이라 틈이 있다. 새가 밑으로 들어가 바닥을 뚫고 솟지 않게, 땅에서 가까운 판의 둘레를 땅까지 막는다. 보이지 않는다
function* skirts(model) {
  const a = V(), b = V(), c = V(), u = V(), v = V(), by = new Map(); let n = 0; for (const o of parts(model, 'Summit')) { if (!/^(Deck|Paving|Asphalt|Plank)$/.test(o.material.name)) continue; const p = o.geometry.attributes.position, ix = o.geometry.index; for (let t = 0; t < ix.count; t += 3) {
    if (++n % 2500 === 0) yield; a.fromBufferAttribute(p, ix.getX(t)); b.fromBufferAttribute(p, ix.getX(t + 1)); c.fromBufferAttribute(p, ix.getX(t + 2)); u.subVectors(b, a).cross(v.subVectors(c, a)); const s = u.length(); if (u.y < s * .7 || s < .02) continue; const deep = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) > 6 ? 12 : 2.8;
    for (const [P, Q] of [[a, b], [b, c], [c, a]]) { const l = Math.hypot(P.x - Q.x, P.z - Q.z), m = Math.max(1, Math.ceil(l / 2)); for (let i = 0; i < m; i++) { const x = P.x + (Q.x - P.x) * i / m, z = P.z + (Q.z - P.z) * i / m, X = P.x + (Q.x - P.x) * (i + 1) / m, Z = P.z + (Q.z - P.z) * (i + 1) / m, y = P.y + (Q.y - P.y) * i / m - .03, Y = P.y + (Q.y - P.y) * (i + 1) / m - .03, g = ground(x, z), G = ground(X, Z); if (Math.min(y - g, Y - G) > deep || Math.max(y - g, Y - G) < .12) continue; const k = Math.floor(x / 24) * 4096 + Math.floor(z / 24); let L = by.get(k); if (!L) by.set(k, L = []); L.push(x, y, z, X, Y, Z, X, G - .3, Z, x, y, z, X, G - .3, Z, x, g - .3, z); } }
  } }
  for (const L of by.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); yield* split(g, I, 0, { lid: 1 }); }
}

// ── 케이블카의 줄. 두 차의 줄 [x, 높이, z, 방향]. 한 쪽의 세 가닥은 한 줄로 본다
const LANE = {}, lane = s => LANE[s] ??= (() => { const C = track('cable'); return C.map((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], t = Math.atan2(b[1] - a[1], b[0] - a[0]); return [p[0] - Math.sin(t) * s, p[2] - .08, -(p[1] + Math.cos(t) * s), t]; }); })();
export function wires(x, z, r) { const L = []; for (const s of [-2.6, 2.6]) { const C = lane(s); for (let i = 1; i < C.length; i++) { const a = C[i - 1], b = C[i]; if (x > Math.min(a[0], b[0]) - r && x < Math.max(a[0], b[0]) + r && z > Math.min(a[2], b[2]) - r && z < Math.max(a[2], b[2]) + r) L.push([a[0], a[1], a[2], b[0], b[1], b[2]]); } } return L; }

// ── 칸. W: main.js가 넘기는 { model, city, pole, seats }
const parts = (model, k) => model.getObjectByName(k).children.filter(o => o.isMesh), part = (g, keep) => { const p = g.attributes.position, ix = g.index, L = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); if (keep(p.getX(a), p.getY(a))) L.push(a, ix.getX(i + 1), ix.getX(i + 2)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', p); q.setIndex(L); return q; };
export const chunks = W => function* () {
  yield* W.seats.ready(); yield* hulls(); yield* skirts(W.model); const mast = (x, y) => y > 135.9 || x < -55;
  for (const o of parts(W.model, 'Tower')) { const n = o.material.name; if (/^(Joint|Lamp)$/.test(n)) continue; if (/^(Red|MastWhite|Steel|Beacon|White)$/.test(n)) { yield* split(part(o.geometry, mast), I, 20, { wire: 1 }); yield; yield* split(part(o.geometry, (x, y) => !mast(x, y)), I, 8); } else yield* split(o.geometry, I, 8); yield; }      // 철탑의 살은 가늘어 카메라가 지나간다
  for (const o of parts(W.model, 'Summit')) { const n = o.material.name; if (/^(Lamp|Joint|Globe)$/.test(n)) continue; yield* split(o.geometry, I, n === 'Rope' ? 60 : 24, n === 'Rope' ? { wire: 1 } : {}); yield; }
  yield* herd([W.pole], 40, { area: AREA, wire: 1 }); const far = []; for (const o of W.city.children) if (o.isInstancedMesh && o.geometry.attributes.aS) far.push(o); else if (o.geometry?.attributes.aK) yield* split(o.geometry, I, 60); yield* herd(far, 60, { area: AREA });
  // 찻길 위의 덮개. 버스보다 높은 4.5m까지 막아 차가 다니는 높이로 내려가지 않는다
  const top = w => [[-w, .3], [-w, 2.4], [-w + .9, 4.5], [w - .9, 4.5], [w, 2.4], [w, .3]], near = p => Math.hypot(p[0], p[1]) < NEAR + 20; for (let r = 0; r < ROADS.length; r++) { const P = ROADS[r].filter(near); if (P.length > 1) yield* cover(P.map(([x, y, z]) => [x, z, -y]), top(Math.max(1.7, RK[r * 4 + 1] / 8 + .2)), 8); }
  const L = []; for (let s = 0; s <= LOOP.L; s += 6) { const [x, y, z] = LOOP.at(s); L.push([x, z, -y]); } yield* cover(L, top(3.7), 8);
};

// ── 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]: 나무, 덤불, 사람, 케이블카의 차
export function rounds({ forest, folk, cabins }) {
  const T = grove(forest.T), B = grove(forest.B); return (x, z, r) => {
    const L = [...T(x, z, r + 4), ...B(x, z, r)], near = (a, b, m = 0) => Math.abs(a - x) < r + m && Math.abs(b - z) < r + m;
    folk.out.list.forEach((p, i) => { if (p.hide || !near(p.at[0], p.at[2]) || (i * .618) % 1 >= folk.out.share) return; const low = p.act === 'sit'; L.push([p.at[0], p.at[1] + (low ? .65 : .9), p.at[2], .34, low ? .75 : 1, 0, +!!p.path]); });
    for (const { position: q, rotation: { y } } of cabins) if (near(q.x, q.z, 4)) { const c = Math.cos(y), s = -Math.sin(y); for (const u of [-1.7, 0, 1.7]) L.push([q.x + c * u, q.y - 3.95, q.z + s * u, 1.75, 1.8, 0, 1]); L.push([q.x, q.y - 1.3, q.z, .9, 1.7, 0, 1]); } return L;
  };
}

// ── 앉을 자리: 탑과 철탑의 난간, 성곽의 여장, 데크와 산책로의 난간, 가로등, 팔각정의 꼭대기, 나무의 우듬지
const CELL = 24, key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL), RAIL = [[42.5, 10.3, 24], [114.8, 15.62, 48], [127.74, 12.6, 40], [131.43, 9.4, 28], [165.68, 3.9, 8, .3927], [187.18, 3.1, 8, .3927], [203.58, 2, 6], [212.18, 1.7, 5]], PEAK = [[236.7, 5], [212.1, 7], [203.5, 8], [187.1, 9], [165.6, 10], [131.4, 15], [127.7, 19], [114.8, 22], [42.5, 17]], SIDEP = [[122.1, 5], [55.5, 8], [22.5, 10]];      // [높이, 반지름, 자리 수, 첫 각]
export function perches({ model, forest: { T }, posts, twig }) {
  const G = new Map(), HIGH = [{ x: 0, y: 236.73, z: 0 }], add = (x, y, z) => { const k = key(x, z), s = { x, y, z }; G.has(k) ? G.get(k).push(s) : G.set(k, [s]); }, each = (M, x, z, r, f) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) M.get(i * 4096 + j)?.forEach(f); }; let done = false;
  for (const [y, r, n, a = 0] of RAIL) for (let i = 0; i < n; i++) { const t = a + i / n * PI2; HIGH.push({ x: r * Math.cos(t), y, z: -r * Math.sin(t) }); } HIGH.push({ x: SIDE[0], y: 122.53, z: SIDE[1] }); for (const [y, r] of [[22.56, 5.2], [55.56, 3]]) for (let k = 0; k < 4; k++) for (const u of [-.4, 0, .4]) { const t = SIDE[2] + k * Math.PI / 2, d = r * Math.SQRT1_2, w = u * r; HIGH.push({ x: SIDE[0] + d * Math.cos(t) - w * Math.sin(t), y, z: SIDE[1] - d * Math.sin(t) - w * Math.cos(t) }); }
  // 난간과 여장: 위를 보는 길고 좁은 삼각형을 찾아 그 가운데에 자리를 둔다. 위에 다른 가로대가 있으면 뺀다
  function* ready() {
    if (done) return; const a = V(), b = V(), c = V(), u = V(), v = V(), w = V(), col = new Map(), S = []; for (const o of parts(model, 'Summit')) {
      const n = o.material.name, wall = n === 'Ridge'; if (!wall && !/^(Wood|Steel|Iron)$/.test(n)) continue; const p = o.geometry.attributes.position, ix = o.geometry.index; for (let t = 0; t < ix.count; t += 3) {
        if (t % 9000 === 8997) yield; a.fromBufferAttribute(p, ix.getX(t)); b.fromBufferAttribute(p, ix.getX(t + 1)); c.fromBufferAttribute(p, ix.getX(t + 2)); w.crossVectors(u.subVectors(b, a), v.subVectors(c, a)); const s = w.length(); if (w.y < s * .93 || s < .02) continue; const [e, f, g] = [[a.distanceTo(b), a, b], [a.distanceTo(c), a, c], [b.distanceTo(c), b, c]].sort((p, q) => q[0] - p[0])[0], d = s / e; if (wall ? d < .5 || d > .82 || e < 1.2 : d < .035 || d > .13 || e < .9) continue;
        const m = Math.max(1, Math.round(e / (wall ? 1.6 : 1.4))); for (let i = 0; i < m; i++) { v.lerpVectors(f, g, (i + .5) / m); if (wall || v.y > ground(v.x, v.z) + .7) S.push([v.x, v.y + .005, v.z]); }
      } yield; }
    S.sort((p, q) => q[1] - p[1]); for (const [x, y, z] of S) { const k = `${Math.round(x * 2.5)},${Math.round(z * 2.5)}`, q = col.get(k); if (q !== undefined && q - y < 2.6) continue; col.set(k, y); add(x, y, z); } yield;
    for (const [x, y, z] of posts) add(x, y, z); add(-49.9, 9.93, -51.8); done = true;
  }
  // 우듬지: 나무의 모양마다 가장 높은 잎 다발(점 넷)의 가운데. 앉은 나무에만 마른 가지(twig)를 세우고 그 끝에 앉힌다. 키는 나무의 단위로 셈한다
  const TIP = T.sets.map(s => { if (!s) return null; const p = s[0].geometry.attributes.position, l = s[0].geometry.attributes.aL; let q = [0, -9, 0]; for (let i = 0; i < p.count; i++) if (l.getX(i) > .5) { let X = 0, Yy = 0, Z = 0; for (let k = 0; k < 4; k++) { X += p.getX(i + k) / 4; Yy += p.getY(i + k) / 4; Z += p.getZ(i + k) / 4; } if (Yy > q[1]) q = [X, Yy, Z]; i += 3; } return q; }), near = grove(T), spots = new Map(), m = new THREE.Matrix4(), O = new THREE.Object3D();
  const spot = i => { let q = spots.get(i); if (q !== undefined) return q; const X = T.X[i * 4], Z = T.X[i * 4 + 2], h = T.X[i * 4 + 3], t = TIP[T.id[i]]; q = null; if (h > 5.5 && t) { const v = V(...t).applyMatrix4(m.fromArray(T.M, i * 16)); q = { x: v.x, y: v.y + .05, z: v.z, i, k: T.M[i * 16 + 5], h: t[1], ox: X, oz: Z, c: m.elements[0], s: m.elements[2] }; if (near(q.x, q.z, 9).some(b => b[5] && Math.hypot(b[0] - X, b[2] - Z) > .3 && ((q.x - b[0]) ** 2 + (q.z - b[2]) ** 2) / b[3] ** 2 + ((q.y + .1 - b[1]) / b[4]) ** 2 < 1.1)) q = null; } spots.set(i, q); return q; };      // 이웃 나무의 잎 속에 묻히는 우듬지는 뺀다
  // 바람에 흔들리는 지금의 자리: trees.js의 SWAY와 같은 식. 새가 앉고 뜰 때 가지가 조금 휜다
  const bend = { q: null, x: 0, z: 0, u: 0, v: 0 }, at = (q, out) => { if (q.i === undefined) return out.set(q.x, q.y, q.z); const g = T.U.uWT.value * 1.1 + q.ox * .06 + q.oz * .04, w = (Math.sin(g) * .6 + Math.sin(g * 2.3 + q.h * .6) * .3) * T.wind * .09, a = w * q.c + w * .6 * -q.s, b = w * q.s + w * .6 * q.c, on = bend.q === q; return out.set(q.x + a + (on ? bend.x : 0), q.y, q.z + b + (on ? bend.z : 0)); };
  return { at, ready, cost: -4, near(x, z, r) { const L = [], put = q => { if (q && Math.hypot(q.x - x, q.z - z) < r) L.push(q); }; each(G, x, z, r, put); for (const s of HIGH) if (Math.hypot(s.x - x, s.z - z) < r + 12) L.push(s); const c = v => Math.floor(v / 48); for (let i = c(x - r); i <= c(x + r); i++) for (let j = c(z - r); j <= c(z + r); j++) for (const t of T.cells.get(i + ',' + j)?.i ?? []) if (Math.hypot(T.X[t * 4] - x, T.X[t * 4 + 2] - z) < r + 2) put(spot(t)); return L; },
    peak(x, y, z) { for (const [L, X, Z] of [[PEAK, 0, 0], [SIDEP, SIDE[0], SIDE[1]]]) { const d = Math.hypot(x - X, z - Z); for (const [h, r] of L) if (y > h - 1 && d < r) return y - h; } return Infinity; },
    push(q, x, z) { if (q.i === undefined) return; if (bend.q !== q) Object.assign(bend, { q, x: 0, z: 0, u: 0, v: 0 }); bend.u += x * .25; bend.v += z * .25; },
    hold(q, dt) { for (const [p, u] of [['x', 'u'], ['z', 'v']]) { bend[u] += (-70 * bend[p] - 5 * bend[u]) * dt; bend[p] += bend[u] * dt; } if (!(twig.visible = q?.i !== undefined && !!q)) return; at(q, O.position); O.rotation.y = q.ox * 3.7; O.scale.set(1, .75, 1); O.updateMatrix(); twig.setMatrixAt(0, O.matrix); twig.instanceMatrix.needsUpdate = true; } };
}
