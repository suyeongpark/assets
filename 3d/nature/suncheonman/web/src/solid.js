import * as THREE from 'three';
import { U } from './look.js';
import { D, BOARD, BRIDGE, TRAIL, height, kindAt, bundAt } from './ground.js';
import { split } from '../../../../shared/character/chunks.js';
import { noiseTex } from '../../../../shared/noise.js';
// 갈매기나 흑두루미가 되었을 때 부딪힐 것, 물, 갈대밭의 윗면, 앉을 곳. 땅은 셰이더가 텍스처에서 읽어 그리므로 같은 자료로 셈한다
export const LIMIT = [-2660, 1470, -1270, 2860, 700];      // 나는 범위 [x0, x1, z0, z1, 천장]. 자세한 땅(2.25m 격자)이 있는 안쪽이다
const I = new THREE.Matrix4(), [X0, Y0, CELL] = D.near_grid, N = 2048, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, fract = v => v - Math.floor(v);
// 텍스처의 한 채널을 셰이더처럼 네 화소 사이에서 이어 읽는다(0~255). x 동, y 북
const read = (A, k, n = 4) => (x, y) => { const u = Math.min(N - 1.01, Math.max(0, (x - X0) / CELL - .5)), v = Math.min(N - 1.01, Math.max(0, (y - Y0) / CELL - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = (j * N + i) * n + k; return (A[o] * (1 - a) + A[o + n] * a) * (1 - b) + (A[o + N * n] * (1 - a) + A[o + N * n + n] * a) * b; };
const WET = read(U.tB.value.image.data, 2), WOOD = read(U.tB.value.image.data, 3), noise = (u, v, c) => noiseTex.image.data[(((Math.floor(v * 512) % 512 + 512) % 512) * 512 + (Math.floor(u * 512) % 512 + 512) % 512) * 4 + c] / 255;
// 갈대밭까지의 거리. 탐방로 둘레 3m는 비워 둔다. 그러지 않으면 데크 밑에 있던 갈매기가 갈대밭의 윗면에 밀려 데크를 뚫고 올라온다
const bed = new Uint8Array(N * N), REED = read(bed, 0, 1);
function clear() { const A = U.tA.value.image.data; for (let i = 0; i < bed.length; i++) bed[i] = A[i * 4]; for (const [p, w] of [...[...BOARD, ...TRAIL.slice(0, 8)].map(p => [p, 3]), [BRIDGE, 8]]) for (let k = 0; k + 1 < p.length; k++) {
  const [ax, ay] = p[k], [bx, by] = p[k + 1], l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, r = w + 2, at = (v, o) => Math.min(N - 1, Math.max(0, Math.round((v - o) / CELL)));
  for (let j = at(Math.min(ay, by) - r, Y0); j <= at(Math.max(ay, by) + r, Y0); j++) for (let i = at(Math.min(ax, bx) - r, X0); i <= at(Math.max(ax, bx) + r, X0); i++) { const x = X0 + (i + .5) * CELL, y = Y0 + (j + .5) * CELL, t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)), o = j * N + i; bed[o] = Math.min(bed[o], Math.max(0, 128 + (Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) - w) * 6)); }
} }
// 그려지는 땅의 높이: 가장 촘촘한 격자(1.5m)의 삼각형 위에서 잇는다. ground.js의 ring과 같은 쪽으로 가른다
const S = 1.5; function drawn(x, z) {
  const i = Math.floor(x / S), j = Math.floor(z / S), u = x / S - i, v = z / S - j, h = (a, b) => height((i + a) * S, -(j + b) * S), b = h(1, 0), c = h(0, 1);
  if ((i + j) & 1) { if (u + v < 1) { const a = h(0, 0); return a + (b - a) * u + (c - a) * v; } const d = h(1, 1); return d + (c - d) * (1 - u) + (b - d) * (1 - v); } const a = h(0, 0), d = h(1, 1); return u > v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
}
// 갈대밭의 윗면까지의 높이. 가장자리에서는 비스듬히 낮아진다. 갈매기는 갈대밭을 뚫지 않고 이 위로 난다
export const reeds = (x, z) => { const s = (REED(x, -z) - 128) / 6; return s <= 0 ? 0 : (1.75 + .69 * noise(x * .013, z * .013, 1) + .23 * noise(x * .09, z * .09, 0)) * (.35 * smooth(0, .8, s) + .65 * smooth(.2, 2.6, s)); };
// 물 높이. 못(kind 245)은 물때와 상관없는 물이라 바닥을 1m 낮추어 떠 있게 한다. 물이 들지 않는 땅에서는 땅보다 조금 낮은 값을 돌려준다(물가에 떠 있을 때 몸의 기울기를 셈할 수 있게)
const pond = (x, z) => { const k = kindAt(x, -z); return k > 240 && k < 250; };
export const ground = (x, z) => drawn(x, z) + reeds(x, z) - (pond(x, z) ? 1 : 0);
export const water = (x, z) => { if (pond(x, z)) return drawn(x, z); const t = U.uTide.value; if (WET(x, -z) <= 63) return drawn(x, z) - .02; if (!wade.d) return t; const g = drawn(x, z); return t - g < wade.d ? g - .02 : t; };
// 걸어서 드는 물의 깊이[m]. 이보다 얕은 물은 땅으로 보아 바닥을 딛고 선다. 갈매기는 0(물에 뜬다), 흑두루미는 KIND.wade
export const wade = { d: 0 };
// 갈대밭과 숲은 그 위로 날기만 하고 내려앉거나 걷지 않는다
export const thicket = (x, z) => REED(x, -z) > 128.6 || WOOD(x, -z) > 60;
// 벼가 선 논은 되도록 피한다
export const crop = (x, z) => { const k = kindAt(x, -z); return U.uRice.value > .3 && k > 30 && k < 240 && bundAt(x, -z) > .9 ? 9 : 0; };
export function* chunks(life) { clear(); yield; for (const m of life.fixed) yield* split(m.geometry, I, 24); yield* split(skirt(), I, 24); }
// 바닥이 땅에서 1.5m 안쪽으로 뜬 탐방로의 밑은 좁아서 갈매기가 끼인다. 양쪽 가장자리에 보이지 않는 막을 세워 들어가지 못하게 한다
function skirt() {
  const q = [], quad = (a, b, h, k) => q.push(...a, ...b, b[0], k, b[2], ...a, b[0], k, b[2], a[0], h, a[2]); for (const p of [...BOARD, ...TRAIL.slice(0, 8)]) for (let i = 0; i + 1 < p.length; i++) {
    const [ax, ay, az] = p[i], [bx, by, bz] = p[i + 1], ga = height(ax, ay), gb = height(bx, by); if (Math.min(az - ga, bz - gb) > 1.5 || Math.max(az - ga, bz - gb) < .3) continue; const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * .9, ny = (bx - ax) / l * .9, at = (x, y, z, s) => [x + nx * s, z - .12, -(y + ny * s)];
    for (const s of [1, -1]) quad(at(ax, ay, az, s), at(bx, by, bz, s), ga - 1, gb - 1); for (const [x, y, z, g] of [i ? null : [ax, ay, az, ga], i + 2 < p.length ? null : [bx, by, bz, gb]].filter(Boolean)) quad(at(x, y, z, 1), at(x, y, z, -1), g - 1, g - 1);
  } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); return g;
}

const SIZE = 16, key = (i, j) => i * 4096 + j, grid = () => { const G = new Map(); return { put: (x, z, o) => { const k = key(Math.floor(x / SIZE), Math.floor(z / SIZE)); G.has(k) ? G.get(k).push(o) : G.set(k, [o]); }, each: (x, z, r, f) => { for (let i = Math.floor((x - r) / SIZE); i <= Math.floor((x + r) / SIZE); i++) for (let j = Math.floor((z - r) / SIZE); j <= Math.floor((z + r) / SIZE); j++) G.get(key(i, j))?.forEach(f); } }; };
// 가까운 나무: plants.js의 treeMat이 4.6m 칸마다 세우는 것과 같은 식으로 자리와 키를 구한다
const T = 4.6, h21 = (x, y) => { let a = fract(x * .1031), b = fract(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fract((a + b) * c); }, trees = new Map();
function tree(i, j) {
  const k = key(i, j); let t = trees.get(k); if (t !== undefined) return t; t = null; const a = h21(i, j), b = h21(i + 17.31, j + 17.31), x = (i + .5 + (a - .5) * .96) * T, z = (j + .5 + (b - .5) * .96) * T, w = WOOD(x, -z) / 255;
  if (w > .30) { const m = h21(i + 71.9, j + 71.9); if (w >= .30 + .35 * m) { const H = 6.2 + 4.6 * m + 3 * (noise(x * .004, z * .004, 0) - .5), wide = noise(x * .0062 + .3, z * .0062 + .3, 1) * .55 + a * .5 > .8, y = height(x, -z) - 1.2; t = [[x, y + (wide ? .60 : .64) * H, z, H * (wide ? .34 : .27), H * (wide ? .29 : .33), 1], [x, y + .22 * H, z, .02 * H, .26 * H]]; } }
  if (trees.size > 6e4) trees.clear(); trees.set(k, t); return t;
}
// 내려앉지 않을 곳: 갈대밭, 숲속, 탐방로와 다리의 밑. y: 디딜 바닥의 높이. 데크와 지붕은 숲과 갈대밭 가운데에서도 괜찮다
let decks; export function unfit(x, z, y) {
  if (y < drawn(x, z) + .35 && thicket(x, z)) return true; if (!decks) { decks = grid(); for (const L of [...BOARD, BRIDGE]) for (const [a, b, h] of L) decks.put(a, -b, [a, -b, h, L === BRIDGE ? 3.2 : 2.6]); }
  let no = false; decks.each(x, z, 3.2, d => { if (y < d[2] - .4 && Math.hypot(d[0] - x, d[1] - z) < d[3]) no = true; }); return no;
}
// 흑두루미가 내려앉지 않을 곳: 갈매기가 앉지 않는 곳에 더해 탐방로와 다리, 지붕, 배의 위. 들과 갯벌, 얕은 물에만 앉는다
export const offField = (x, z, y) => y > drawn(x, z) + .35 || unfit(x, z, y);
// 둥근 것: 나무의 갓과 줄기, 사람, 배, 들에 선 흑두루미. [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]
const HULL = [-5.6, -3.4, -1.2, 1, 3, 5].map((x, i) => [x, i < 4 ? 1.35 : .8, i < 5 ? 2 : 1.5, i < 4 ? 1.75 : 1.3]);
export function rounds(life) {
  let G; const at = new THREE.Vector3(); return (x, z, r) => {
    const L = [], ok = (a, b, m = 0) => Math.abs(a - x) < r + m && Math.abs(b - z) < r + m; if (!G) { G = grid(); for (const [a, b, h, , , k] of life.stand) G.put(a, -b, [a, h + .55 * k, -b, .34, .62 * k]); }
    for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) for (let j = Math.floor((z - r) / T); j <= Math.floor((z + r) / T); j++) { const t = tree(i, j); if (t) L.push(...t); }
    if (life.st[0].visible) G.each(x, z, r, b => { if (ok(b[0], b[2])) L.push(b); });
    if (life.men.root.visible) for (const { at: p, path, hide } of life.men.list) if (!hide && ok(p[0], p[2])) L.push([p[0], p[1] + .9, p[2], .42, 1, 0, path ? 1 : 0]);
    for (const { m } of life.boats) if (ok(m.position.x, m.position.z, 8)) for (const [u, h, a, c] of HULL) { at.set(u, h, 0).applyMatrix4(m.matrixWorld); L.push([at.x, at.y, at.z, a, c, 0, 1]); } return L;
  };
}
// 앉을 곳: 탐방로와 다리의 난간 기둥에 얹은 네모난 덮개(18cm), 전망대 난간의 윗대(폭 11cm). 도형에서 그만한 윗면을 찾아 한가운데를 쓴다
export function perches(life) {
  let G; const sort = () => {
    G = grid(); const seen = new Set(); for (const m of life.fixed) {
      const p = m.geometry.attributes.position, ix = m.geometry.index, id = i => ix ? ix.getX(i) : i, n = ix ? ix.count : p.count, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();
      for (let t = 0; t < n; t += 3) { a.fromBufferAttribute(p, id(t)); b.fromBufferAttribute(p, id(t + 1)); c.fromBufferAttribute(p, id(t + 2)); u.subVectors(b, a); v.subVectors(c, a); w.crossVectors(u, v); const A = w.length(); if (w.y < A * .95) continue; const e = [[u.length(), a, b], [v.length(), a, c], [b.distanceTo(c), b, c]].sort((p, q) => q[0] - p[0])[0], h = A / e[0]; if (!(e[0] < .27 && A > .03) && !(h > .10 && h < .115 && e[0] > .8 && e[0] < 1.8)) continue; const x = (e[1].x + e[2].x) / 2, y = (e[1].y + e[2].y) / 2, z = (e[1].z + e[2].z) / 2, k = `${Math.round(x * 5)},${Math.round(z * 5)}`; if (seen.has(k)) continue; seen.add(k); G.put(x, z, { x, y, z }); }
    }
  };
  return { cost: -3, ready() { if (!G) sort(); }, at: (s, o) => o.set(s.x, s.y, s.z), near(x, z, r) { if (!G) sort(); const L = []; G.each(x, z, r, s => { if (Math.hypot(s.x - x, s.z - z) < r) L.push(s); }); return L; }, push() {}, hold() {} };
}
