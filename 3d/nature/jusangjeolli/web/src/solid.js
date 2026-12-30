import * as THREE from 'three';
import { U, WAVE, PERIOD, LEN, DIR } from './look.js';
import { A, rows, height } from './land.js';
import { tiles, split } from '../../../../shared/character/chunks.js';
// 갈매기가 되었을 때 부딪힐 것, 물결과 덮치는 파도, 앉을 곳. S는 land.js의 build가 돌려준 solid, life는 사람과 배, sea는 바다
export const LIMIT = [-700, 900, -560, 800, 420], AREA = [-900, 1100, -760, 1000];      // 나는 범위와 부딪힘을 보는 범위 [x0, x1, z0, z1, 천장]
const I = new THREE.Matrix4(), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// 점이 많은 도형은 미터로 한 번만 옮기고 칸마다 차례만 나눈다
const world = ([g, M]) => { const p = g.attributes.position, P = new Float32Array(p.count * 3), v = new THREE.Vector3(), q = new THREE.BufferGeometry(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, i * 3); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setIndex(g.index); return q; };
// 산책로는 땅 위에 15cm쯤 뜬 얇은 판이다. 갈매기가 밑으로 걸어 들어가지 않게 가장자리마다 아래로 막는 면을 세운다
function skirt(g) {
  const P = g.attributes.position.array, I = g.index.array, E = new Map(), key = i => Math.round(P[i * 3] * 50) + ',' + Math.round(P[i * 3 + 1] * 50) + ',' + Math.round(P[i * 3 + 2] * 50), p = []; for (let t = 0; t < I.length; t += 3) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const a = I[t + i], b = I[t + j], u = key(a), v = key(b), k = u < v ? u + v : v + u; E.has(k) ? E.set(k, null) : E.set(k, [a, b]); }
  for (const e of E.values()) if (e) { const [a, b] = e.map(i => [P[i * 3], P[i * 3 + 1] - .005, P[i * 3 + 2]]), d = v => [v[0], v[1] - .45, v[2]]; p.push(...a, ...b, ...d(b), ...a, ...d(b), ...d(a)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return q;
}
const boxed = g => { const b = new THREE.Box3(), v = new THREE.Vector3(), p = g.attributes.position; for (const i of g.index.array) b.expandByPoint(v.fromBufferAttribute(p, i)); return b; };
// 기둥과 용암, 땅, 산책로는 그리는 도형 그대로, 가까이 갔을 때 칸마다 만든다
export function* chunks(S) {
  for (const [part, size] of [[S.columns, 12], [S.clinker, 14], [S.terrain, 24], [S.paths, 24], [S.shore, 60], [S.far, 200]]) { const g = world(part); yield; if (part === S.paths) yield* split(skirt(g), I, 24); for (const t of tiles(g, size, AREA)) { yield { box: boxed(t), make: () => t }; } }
  yield* split(S.deck[0], S.deck[1], 9); yield* split(S.house, I, 60); yield* split(S.wall, I, 48);
}

// ── 바다. look.js의 WAVE와 같은 식을 셈한다. 셰이더의 난수(hash1)는 그래픽 카드마다 값이 달라, 한 번 그려서 읽어 온다
let table = null, base = 0; const N = 2048;
function hash(id) {
  if (!table || id < base || id >= base + N) { base = id - 200; const R = sea_.renderer, rt = new THREE.WebGLRenderTarget(N, 1), m = new THREE.ShaderMaterial({ uniforms: { ...U, uBase: { value: base } }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `uniform float uT,uWave,uSea,uBase;\n${WAVE}\nvec2 two(float v){ v=floor(v*65535.+.5); return vec2(floor(v/256.),mod(v,256.))/255.; } void main(){ float n=uBase+floor(gl_FragCoord.x); gl_FragColor=vec4(two(hash1(n)),two(hash1(n+7.))); }`, depthTest: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), old = R.getRenderTarget(), d = new Uint8Array(N * 4); q.frustumCulled = false; s.add(q); R.setRenderTarget(rt); R.render(s, new THREE.Camera()); R.readRenderTargetPixels(rt, 0, 0, N, 1, d); R.setRenderTarget(old); rt.dispose(); m.dispose(); table = d; }
  return (id - base) * 4;
}
const big = id => { const k = hash(id), a = (table[k] * 256 + table[k + 1]) / 65535, b = (table[k + 2] * 256 + table[k + 3]) / 65535; return .62 + .55 * a + (b >= .82 ? .35 : 0); };
const map = (n, w, h) => { const T = A(n); return (u, v) => { u = Math.min(w - 1.001, Math.max(0, u)); v = Math.min(h - 1.001, Math.max(0, v)); const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * w + i; return (T[k] * (1 - a) + T[k + 1] * a) * (1 - b) + (T[k + w] * (1 - a) + T[k + w + 1] * a) * b; }; }, NEAR = map('sdn', 800, 560), WIDE = map('sdf', 276, 251);
const shoreD = (x, y) => { let f = 400; const u = (x + 1000) / 2208, v = (y + 600) / 2008; if (u > .002 && u < .998 && v > .002 && v < .998) f = (128 - WIDE(u * 276 - .5, v * 251 - .5)) * 400 / 127; const a = (x + 200) / 400, b = (y + 170) / 280, k = smooth(0, .05, a) * smooth(1, .95, a) * smooth(0, .05, b) * smooth(1, .95, b); if (k <= 0) return f; const s = (128 - NEAR(a * 800 - .5, b * 560 - .5)) * 40 / 127; return mix(f, s, k * smooth(39, 26, s)); };
const phase = (x, y) => U.uT.value / PERIOD - (x * DIR[0] + y * DIR[1] + 7 * Math.sin(x * .021 + 1) + 4 * Math.sin(x * .047 - y * .013)) / LEN;
export function swell(x, y) {
  const sd = shoreD(x, y), s = U.uSea.value; if (sd <= -30) return s; const t = U.uT.value, w = U.uWave.value, ph = phase(x, y), near = Math.exp(-Math.max(sd, 0) / 14), c = Math.cos(2 * 3.1416 * (ph - .05 * near));
  const h = mix(.20, 1.55, w) * (1 + .55 * near) * big(Math.floor(ph + .5)) * (Math.exp(2.1 * (c - 1)) * 1.55 - .62) + mix(.05, .42, w) * (Math.sin(x * .21 + y * .11 - t * 1.35) + .7 * Math.sin(-x * .13 + y * .27 - t * 1.62 + 2) + .45 * Math.sin(x * .38 - y * .24 - t * 2.1)); return h * Math.exp(-(x * x + y * y) / 9e6) + s;
}
let sea_; export const bind = sea => sea_ = sea;      // sea.renderer와 sea.lines(지금 그리는 그물의 줄)를 읽는다
// 물 높이. 그물의 네 귀에서 셈한 값을 그려지는 삼각형 위에서 잇는다. 물이 닿지 않는 높은 땅은 -Infinity
const find = (L, v) => { let a = 0, b = L.length - 1; while (b - a > 1) { const m = a + b >> 1; L[m] <= v ? a = m : b = m; } return a; };
export function water(x, z) {
  if (height(x, -z) > 9) return -Infinity; const { X, Z } = sea_.lines, i = find(X, x), j = find(Z, z), u = (x - X[i]) / (X[i + 1] - X[i]), v = (z - Z[j]) / (Z[j + 1] - Z[j]), b = swell(X[i + 1], -Z[j]), c = swell(X[i], -Z[j + 1]);
  if (u + v < 1) { const a = swell(X[i], -Z[j]); return a + (b - a) * u + (c - a) * v; } const d = swell(X[i + 1], -Z[j + 1]); return d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
// 물마루가 바위를 덮는 높이(land.js의 washed)와 물보라가 솟는 높이(spray.js). 지금부터 t0~t1초 사이에 (x, y, z)의 바위를 덮치면 true. 물에 떠 있는 자리는 false
const SITE = rows('site', 7).filter(s => s[5] >= .22 || s[6]), cross = (ph, t0, t1, last, f) => { for (let id = Math.floor(ph + t0 / PERIOD - last / PERIOD); id <= ph + t1 / PERIOD; id++) { if ((id - ph) * PERIOD + last >= t0 && f(id)) return true; } return false; };
export function breaks(x, y, z, t0, t1) {
  const w = U.uWave.value, n = -z, sd = Math.min(shoreD(x, n), 0); if (y > 24 || sd < -34 || water(x, z) > y - .15) return false; const e = 2.5 + sd * .4, k = Math.exp(sd / mix(5, 17, w));
  if (cross(phase(x - DIR[0] * e, n - DIR[1] * e), t0, t1, 1.9, id => y < U.uSea.value + mix(.75, 7.6, w) * (.40 + .62 * big(id)) * k * 1.25 + .4)) return true;
  for (const s of SITE) { const r = s[6] ? 4.6 : 3.4; if (Math.abs(s[0] - x) > r || Math.abs(s[1] - n) > r) continue; if (cross(phase(s[0], s[1]), t0, t1, 1.8, id => { const p = mix(.16, 1, w) * s[5] * big(id) * 1.05; return p > .10 && y < (s[6] ? 5 + 19 * p * p : .5 + 4.6 * p) * mix(.30, 1, w) * .55 + 1; })) return true; }
  return false;
}
// 내려앉지 않을 곳: 파도가 곧 덮칠 바위, 물골에 바닥이 드러나는 얕은 물
export const unfit = (x, z, y) => water(x, z) > y - .15 ? height(x, -z) > -.5 - 1.7 * U.uWave.value : breaks(x, y, z, 0, 4.2);
// 셈한 땅의 높이는 벼랑에서 그린 바위와 어긋난다. 둘레의 가장 낮은 값보다 더 낮추어, 땅속으로 빠지지 않게 막는 데만 쓴다
export function ground(x, z) { const near = x > -196 && x < 196 && z > -106 && z < 166; let g = height(x, -z); for (const r of near ? [1, 2.6] : [8]) g = Math.min(g, height(x + r, -z), height(x - r, -z), height(x, r - z), height(x, -r - z)); return g - (near ? 2.6 : 1.5); }

const CELL = 16, key = (i, j) => i * 4096 + j, grid = () => { const G = new Map(); return { put: (x, z, o) => { const k = key(Math.floor(x / CELL), Math.floor(z / CELL)); G.has(k) ? G.get(k).push(o) : G.set(k, [o]); }, each: (x, z, r, f) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) G.get(key(i, j))?.forEach(f); } }; };
// 둥근 것: 소나무와 야자의 갓과 줄기, 귤나무, 덤불, 사람, 배. [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]
const HULL = [[[-2.4, 1, 1.4, 1.3], [0, 1, 1.4, 1.3], [2.4, .8, 1.2, 1.1]], [[-4, 1.2, 2, 1.6], [-1, 1.4, 2, 1.7], [2, 1.2, 1.9, 1.5], [4.6, 1.2, 1.4, 1.3], [.5, 9, .5, 7.5], [-2.2, 7, 1.6, 6]], [[-6.5, 1.4, 2.4, 1.8], [-3, 2.2, 2.6, 2.8], [.5, 1.4, 2.4, 1.8], [4, 1.4, 2.2, 1.8], [7, 1.5, 1.6, 1.6], [.5, 5, .5, 3.4], [5, 5, .5, 2.6], [1, 6, 5.4, .5]]];
export function rounds(life) {
  let G; const T = new THREE.Vector3(), PINE = [[.60, .52, .42], [.66, .60, .45], [.60, .50, .42]], sort = () => { G = grid(); for (const [x, y, z, s, , k] of rows('trees', 6)) { const [c, r, h] = PINE[k | 0]; G.put(x, -y, [x, z + s * c * 1.09, -y, r * s, h * s, 1]); G.put(x, -y, [x, z + s * .2, -y, .05 * s, .3 * s]); } for (const [x, y, z, s] of rows('palms', 6)) { G.put(x, -y, [x, z + s * .80, -y, s * .21, s * .22, 1]); G.put(x, -y, [x, z + s * .32, -y, .35, s * .36]); }
    for (const [x, y, z, s] of rows('citrus', 6)) G.put(x, -y, [x, z + s * .05, -y, s * .68, s * .62, 1]); for (const [x, y, z, s] of rows('bushes', 6)) G.put(x, -y, [x, z + s * .14, -y, s * .64, s * .40, 1]); };      // 처음 쓸 때 한 번 늘어놓는다
  const near = (x, z, r) => {
    if (!G) sort(); const L = [], ok = (a, b, m = 0) => Math.abs(a - x) < r + m && Math.abs(b - z) < r + m; G.each(x, z, r, b => { if (ok(b[0], b[2])) L.push(b); });
    if (life.men.root.visible) for (const { at: p, path } of life.men.list) if (ok(p[0], p[2])) L.push([p[0], p[1] + .9, p[2], .42, 1, 0, path ? 1 : 0]);
    life.boats.forEach((b, i) => { if (b.m.visible && ok(b.m.position.x, b.m.position.z, 12)) for (const [u, h, a, c] of HULL[i ? i < 3 ? 1 : 2 : 0]) { T.set(u, h, 0).applyMatrix4(b.m.matrix); L.push([T.x, T.y, T.z, a, c, 0, 1]); } }); return L;
  }; near.ready = () => { if (!G) sort(); }; return near;
}
// 앉을 곳: 전망 데크 난간의 윗대. 데크 도형에서 폭 20cm짜리 윗면을 찾아 한가운데와 그 양쪽을 쓴다. 난간에 기댄 사람 곁은 뺀다
export function perches(S, life) {
  let L; const sort = () => {
    L = []; const g = world(S.deck), P = g.attributes.position, ix = g.index.array, v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), e = new THREE.Vector3(), men = life.men.list.filter(m => !m.path);
    for (let t = 0; t < ix.length; t += 3) { v.forEach((q, i) => q.fromBufferAttribute(P, ix[t + i])); n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])); const a = n.length(); if (n.y < a * .9) continue; const m = [[0, 1], [1, 2], [2, 0]].map(([i, j]) => [v[i].distanceTo(v[j]), i, j]).sort((a, b) => b[0] - a[0])[0], w = a / m[0]; if (m[0] < .9 || m[0] > 2.6 || w < .17 || w > .21) continue;
      for (const k of [.3, .5, .7]) { const q = v[m[1]].clone().lerp(v[m[2]], k), c = Math.min(...v.map(o => o.distanceTo(q))); if (c < .2 || L.some(o => Math.hypot(o.x - q.x, o.z - q.z) < .3) || men.some(({ at }) => Math.hypot(at[0] - q.x, at[2] - q.z) < 1)) continue; L.push({ x: q.x, y: q.y, z: q.z }); } }
  };
  return { cost: -3, ready() { if (!L) sort(); }, at: (s, out) => out.set(s.x, s.y, s.z), near(x, z, r) { if (!L) sort(); return L.filter(s => Math.hypot(s.x - x, s.z - z) < r); }, push() {}, hold() {} };
}
