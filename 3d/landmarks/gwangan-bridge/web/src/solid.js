import * as THREE from 'three';
import { G, SEA, WEST, EAST, LEN, LAND, at, onLand } from './geo.js';
import { U } from './look.js';
import { smooth } from '../../../../shared/noise.js';
import { split, herd, cover, gather, stock, grove } from '../../../../shared/character/chunks.js';
// 갈매기가 되어 날 때 부딪힐 것과 앉을 자리. 길이 1이 1m이고 x는 다리의 축, y는 높이, z는 먼바다 쪽이다(광안리는 -z)
// 그리는 도형을 그대로 칸으로 나누어 쓰므로 보이는 것과 부딪히는 것이 같다(character/의 solid.chunks)
export const LIMIT = [-4200, 4200, -3400, 3000, 480];
const KEPT = [], CITY = [], I = new THREE.Matrix4();
// 그릴 때 넘겨 둔다. size: 칸의 크기[m], 0이면 자리 하나가 한 칸   at: 놓인 자리의 행렬 목록
export const keep = (g, size = 0, at = [I], o) => { for (const M of at) KEPT.push([g, M, size, o]); };
export const crowd = (m, size) => CITY.push([m, size]);
const SKIP = /^(Marking|Lamp|Beacon)$/;      // 노면의 선과 등은 부딪히지 않는다
export function bridge(g, name, at) { if (SKIP.test(name)) return; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, big = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 70; keep(g, big ? name === 'Hanger' ? 9.46 : 30 : 0, at, name === 'Hanger' || name === 'Pole' && b.max.y - b.min.y > 9 || name === 'Rail' && b.max.y > 100 && b.max.x > 400 ? { wire: 1 } : undefined); }

// ── 땅의 높이: 뭍은 3m로 평평하고 산은 그린 삼각형(city.js) 위의 값이다. 모래, 계단, 산책로, 거리는 도형으로 부딪히므로 여기서는 뺀다
export const HILL = { nx: 230, ny: 210, x: -7200, y: -4300, sx: 64.5, sy: 63, H: [] };
export function ground(x, z) {
  const h = onLand(x, -z) ? LAND : -12, { nx, ny, H } = HILL, u = (x - HILL.x) / HILL.sx, v = (-z - HILL.y) / HILL.sy, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > nx - 2 || j > ny - 2) return h; const k = i * ny + j, a = H[k], b = H[k + ny], c = H[k + 1], d = H[k + ny + 1]; if (Math.max(a, b, c, d) <= 0) return h; const p = u - i, q = v - j; return Math.max(h, p + q < 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q));
}
// ── 바다의 높이. 광안리 물가에서는 밀려오는 파도(shore.js의 SURF)를 같은 식으로 더한다
const CUM = [0], X0 = Math.min(...SEA.map(p => p[0])) - 90, X1 = Math.max(...SEA.map(p => p[0])) + 90, Y0 = Math.min(...SEA.map(p => p[1])) - 90; for (let i = 1; i < SEA.length; i++) CUM.push(CUM[i - 1] + Math.hypot(SEA[i][0] - SEA[i - 1][0], SEA[i][1] - SEA[i - 1][1]));
const side = [0, 0]; function shore(x, y) { let m = 1e18, s = 0, w = 1; for (let i = 1; i < SEA.length; i++) { const [a, b] = SEA[i - 1], [c, d] = SEA[i], ex = c - a, ey = d - b, l = ex * ex + ey * ey, t = Math.max(0, Math.min(1, ((x - a) * ex + (y - b) * ey) / l)), px = x - a - t * ex, py = y - b - t * ey, q = px * px + py * py; if (q < m) { m = q; s = CUM[i - 1] + (CUM[i] - CUM[i - 1]) * t; w = ex * py - ey * px; } } side[0] = Math.sqrt(m) * (w > 0 ? 1 : -1); side[1] = s; return side; }
const sin = Math.sin, swell = (d, s) => { const t = U.uT.value, a = t * .155 + .30 * sin(s * .0093 + t * .011) + .18 * sin(s * .031 + 1.7) + .05 * sin(s * .113) - d / 17, k = Math.floor(a + .5), q = (a - k) * 17; return .62 * smooth(-78, -22, d) * smooth(2, -13, d) * (.62 + .38 * sin(k * 2.4 + s * .021 + 1.3 * sin(k * 1.7 + s * .0067))) * Math.exp(-((q / (q < 0 ? 1.1 : 3.6)) ** 2)); };
export function water(x, z) {
  const t = U.uT.value, r = .030 * sin(t * 1.1 + x * .16 + z * .11) + .018 * sin(t * 1.7 - x * .29 + z * .33); if (x < X0 || x > X1 || -z < Y0) return r; const [d, s] = shore(x, -z); if (d > 0) return -.05; return d < -84 ? r : r * smooth(-5, -30, d) + swell(d, s);
}

// ── 다리의 가는 줄과 앉을 자리. 치수는 bridge.py의 것이다. 자리는 다리 가운데에서 잰 거리 s로 적는다
const TX = 250, YC = 12, o = {}, cable = x => { x = Math.abs(x); return x <= 250 ? 50.5 + 62.5 * (x / 250) ** 2 : 113 - 65.4 * (x - 250) / 200 + .001 * (x - 250) * (x - 450); }, cell = v => Math.floor(v / 60), key = (x, z) => cell(x) * 8192 + cell(z);
const seat = (s, w, h) => { at(s, o); return { x: o.x - Math.sin(o.a) * w, y: o.z + h, z: -(o.y + Math.cos(o.a) * w) }; }, POST = new Map(), post = l => { const k = key(l.x, l.z); POST.has(k) ? POST.get(k).push(l) : POST.set(k, [l]); };
for (const s of [1, -1]) { const end = s > 0 ? LEN.ne : LEN.sw; for (let i = 0, d = 14.2; d < end - 5; d += 28.4, i++) { const e = Math.abs(d - 250) < 7 ? d + 9 : d, k = (i + (s > 0 ? 1 : 0)) % 2 ? 1 : -1, a = seat(s * e, k * 9.45, G.road), b = seat(s * e, k * 7.25, G.road + 10.24); post({ ...b, px: a.x, py: a.y, pz: a.z, h: 9.6 }); } }
function* posts(x, z, r) { for (let i = cell(x - r); i <= cell(x + r); i++) for (let j = cell(z - r); j <= cell(z + r); j++) for (const l of POST.get(i * 8192 + j) ?? []) if (Math.hypot(l.x - x, l.z - z) < r) yield l; }
// 행어는 네 가닥을 하나로 본다. 주케이블은 위의 점검용 손잡이 줄까지 한 줄로 본다
const HANG = G.nodes.flatMap(([x, c, t]) => [-YC, YC].map(z => [x, t + .4, z, x, c, z])), MAINC = []; for (let x = -440; x < 440; x += 20) for (const z of [-YC, YC]) MAINC.push([x, cable(x) + .55, z, x + 20, cable(x + 20) + .55, z]);
export function wires(x, z, r) { const L = []; if (Math.abs(x) < 444 + r && Math.abs(z) < YC + r) for (const W of [HANG, MAINC]) for (const w of W) if (x > Math.min(w[0], w[3]) - r && x < Math.max(w[0], w[3]) + r && Math.abs(z - w[2]) < r) L.push(w); for (const l of posts(x, z, r + 3)) L.push([l.px, l.py, l.pz, l.px, l.py + l.h, l.pz], [l.px, l.py + l.h, l.pz, l.x, l.y - .1, l.z]); return L; }
// 주탑 꼭대기의 난간과 피뢰침, 완만한 가운데의 주케이블 위
const TOPS = [-TX, TX].flatMap((x, i) => [-YC, YC].flatMap(z => [...[-1.4, -.5, .5, 1.4].flatMap(a => [-1.8, 1.8].map(b => ({ x: x + a, y: 117.43, z: z + b }))), ...[-2.3, 2.3].flatMap(a => [-1, 0, 1].map(b => ({ x: x + a, y: 117.43, z: z + b }))), { x: x + (i ? 1.4 : -1.4), y: 120, z }])), LINE = []; { const P = G.panel; for (let i = 11; i < 41; i++) for (const a of [.32, .5, .68]) for (const z of [-YC, YC]) { const x = -246 + (i + a) * P; LINE.push({ x, y: cable(x) + .30, z }); } }
export const perch = {
  cost: -5,      // 다리 위에서는 바다보다 난간과 가로등을 먼저 고른다
  near(x, z, r) {
    const L = [...posts(x, z, r)]; for (const [T, m] of [[TOPS, 14], [LINE, 0]]) for (const t of T) if (Math.hypot(t.x - x, t.z - z) < r + m) L.push(t);
    let m = 1e18, c = 0; for (const [P, k] of [[G.path.ne, 1], [G.path.sw, -1]]) for (const p of P) { const d = (p[1] - x) ** 2 + (p[2] + z) ** 2; if (d < m) { m = d; c = p[0] * k; } } if (m > (r + 40) ** 2) return L; const w = r + 20;
    for (let s = Math.ceil((c - w) / 3) * 3; s < c + w; s += 3) { const d = Math.abs(s); if (s > LEN.ne - 4 || s < 4 - LEN.sw || Math.abs(d - TX) < 7.5) continue; const walk = d < 443 || d > 487 && d < 845, [e, h] = walk ? [10.95, 2.52] : [8.95, 2.68]; for (const k of [-e, e]) { const t = seat(s, k, h); if (Math.hypot(t.x - x, t.z - z) < r) L.push(t); } } return L;
  },
  peak: (x, y, z) => { const a = Math.abs(Math.abs(x) - TX), b = Math.abs(Math.abs(z) - YC); return y > 115 && a < 18 && b < 18 ? y - 116.3 : Math.abs(x) < 140 && b < 9 && y > cable(x) ? y - cable(x) : Infinity; },
  at: (s, o) => o.set(s.x, s.y, s.z), push() {}, hold() {}
};

const TUBE = [[-11.5, -1.5], [-11.5, 8.6], [11.5, 8.6], [11.5, -1.5], [-11.5, -1.5]], PLUG = TUBE.map(([w, h]) => [w, h < 0 ? -4.2 : h]), BOX = [[-9, 0], [-8.9, 8.2], [8.9, 8.2], [9, 0], [-9, 0]];
// ── 칸: 넘겨받은 도형과, 공용 모듈로 세운 시가지와 바닷가. W: main.js가 넘기는 { shore, town, folk, roads }
export const chunks = W => function* () {
  for (const [g, M, size, o] of KEPT) yield* split(g, M, size, o); const by = new Map(); for (const [m, s] of CITY) by.has(s) ? by.get(s).push(m) : by.set(s, [m]); for (const [s, L] of by) yield* herd(L, s);
  const { shore, town, folk } = W, out = new Set([town.cars.root, town.trees.root, town.props.root, folk.people.root, folk.animals.root, folk.boards, folk.wheels, folk.balls, ...folk.cloth, ...folk.gear]), skip = q => out.has(q); for (const r of [shore, town.root, folk.root]) yield* gather(r, 40, { skip }); yield* herd(stock(town.props), 40); yield* gear(folk.things, 40);
  // 뭍의 옆면: 안벽과 갯바위 해안
  for (const P of [WEST, EAST]) { const g = new THREE.BufferGeometry(), p = []; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length], n = Math.min(80, Math.ceil(Math.hypot(c - a, d - b) / 60)); for (let k = 0; k < n; k++) { const x = a + (c - a) * k / n, z = -(b + (d - b) * k / n), u = a + (c - a) * (k + 1) / n, v = -(b + (d - b) * (k + 1) / n); p.push(x, -3, z, u, -3, v, u, LAND, v, x, -3, z, u, LAND, v, x, LAND, z); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); yield* split(g, I, 120); }
  // 차가 다니는 노면 위의 덮개. 다리의 상층과 시가지의 큰길은 버스보다 높은 4.5m 넘게 덮고, 하층은 바닥부터 천장까지 막는다. 트러스가 있는 곳은 트러스의 옆면과 밑면까지, 앵커리지 위에서는 새가 끼던 좁은 틈까지 메운다
  yield* cover(town.deck[-1].path, [[-8.6, 1.25], [-7.7, 3.7], [-6, 4.7], [6, 4.7], [7.7, 3.7], [8.6, 1.25]]); yield* cover(town.deck[1].path, i => { const p = town.deck[1].path[i], d = Math.hypot(p[0], p[2]); return Math.abs(d - 445) < 22 ? PLUG : d < 842 ? TUBE : BOX; });
  for (const [path, w] of W.roads) yield* cover(path, [[-w, .2], [-w, 2.2], [-w + .9, 4.5], [w - .9, 4.5], [w, 2.2], [w, .2]], 6);
};

// 눈이 쌓이면 거두는 여름 물건. 거두거나 펼 때 folk.js가 칸(cell)의 도형을 비우면 여기서 지금 자리로 다시 만든다. 상자는 펴 놓은 자리로 잡아 둔다
function* gear(things, size) {
  const by = new Map(), b = new THREE.Box3(); for (const t of things) { const g = t.m.geometry, e = t.at.elements, k = Math.floor(e[12] / size) * 65536 + Math.floor(e[14] / size); if (!g.boundingBox) g.computeBoundingBox(); let c = by.get(k); if (!c) by.set(k, c = { L: [], box: new THREE.Box3() }); c.L.push(t); c.box.union(b.copy(g.boundingBox).applyMatrix4(t.at)); }
  for (const { L, box } of by.values()) {
    const cell = { box, make: () => { const N = g => (g.index ?? g.attributes.position).count, P = new Float32Array(L.reduce((n, t) => n + N(t.m.geometry), 0) * 3), M = new THREE.Matrix4(), v = new THREE.Vector3(), out = new THREE.BufferGeometry(); let k = 0; for (const { m, i } of L) { const g = m.geometry; m.getMatrixAt(i, M); for (let j = 0, n = N(g); j < n; j++, k += 3) v.fromBufferAttribute(g.attributes.position, g.index ? g.index.getX(j) : j).applyMatrix4(M).toArray(P, k); } out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: P.length / 3 }, (_, i) => i), 1)); return out; } };
    for (const t of L) t.cell = cell; yield cell;
  }
}

// ── 움직이는 것과 둥근 것. [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]
const YACHT = [[-3.4, .6, 2.5, 2.4], [0, .6, 2.6, 2.4], [3.6, .6, 2.3, 2.2], [-2.6, 5, 3, 5], [-.6, 9, 2.4, 6.8], [2.4, 5, 2.8, 4.4]], TOUR = [...Array.from({ length: 6 }, (_, i) => [-13 + i * 5.2, 2, 5, 7]), [15.5, 1, 3.2, 3.4], [-2.8, 9, 2, 4.4]];
export function rounds({ town, woods, folk, boats, fire }) {
  const street = grove(town.trees), hills = grove(woods), { people } = folk, parked = town.cars.list.filter(c => !c.R && !c.hide); return (x, z, r) => {
    const L = [...street(x, z, r), ...hills(x, z, r)], in_ = (a, b, m = 0) => Math.abs(a - x) < r + m && Math.abs(b - z) < r + m;
    for (const b of boats.list) { const { x: X, y, z: Z } = b.q.position; if (!in_(X, Z, 24)) continue; const c = Math.cos(b.q.rotation.y), s = -Math.sin(b.q.rotation.y); for (const [u, h, w, v] of b.big ? TOUR : YACHT) L.push([X + c * u, y + h, Z + s * u, w, v, 0, 1]); }
    if (people.root.visible) people.list.forEach((p, i) => { if (p.hide || !in_(p.at[0], p.at[2]) || (i * .618) % 1 >= people.share) return; const low = p.act === 'sit' || p.act === 'kneel'; L.push([p.at[0], p.at[1] + (low ? .65 : .9), p.at[2], .34, low ? .75 : 1, 0, +!!p.path]); });
    if (folk.wheels.visible) for (const b of folk.bikes) if (in_(b.p.at[0], b.p.at[2])) L.push([b.p.at[0], b.p.at[1] + .9, b.p.at[2], .95, 1.1, 0, 1]); for (const s of folk.sup) if (!s.p.hide && in_(s.p.at[0], s.p.at[2])) L.push([s.p.at[0], .7, s.p.at[2], 1.7, 1.4, 0, 1]);
    if (folk.animals.root.visible) for (const a of folk.animals.list) if (a.act === 'fly' && in_(a.at[0], a.at[2])) L.push([a.at[0], a.at[1], a.at[2], .75, .45]);
    for (const c of parked) if (in_(c.at[0], c.at[2])) for (const u of [-.3, .3]) L.push([c.at[0] + Math.cos(c.face) * c.len * u, c.at[1] + .7, c.at[2] - Math.sin(c.face) * c.len * u, 1.25, 1.1]);
    for (const b of fire.balls()) if (in_(b[0], b[2], b[3])) L.push(b); return L;
  };
}
