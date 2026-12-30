import * as THREE from 'three';
import { G, SW, SE, BED, bed, at } from './geo.js';
import { U } from './look.js';
import { split, herd, cover } from '../../../../shared/character/chunks.js';
// 갈매기가 되어 날 때 부딪힐 것과 앉을 자리. 길이 1이 1m이고 x는 사장교의 축, y는 높이, z는 먼바다 쪽이다
// 그리는 도형을 그대로 칸으로 나누어 쓰므로 보이는 것과 부딪히는 것이 같다(character/의 solid.chunks)
export const LIMIT = [-7700, 6600, -5200, 7300, 480];
// 공항에 내리는 비행기가 3도로 내려오므로, 그 길에서 80m 아래에 천장을 둔다. 영종도에 가까울수록 낮다
export const roof = x => 13 + (Math.max(0, x + 11400) + 350) * .0524 - 80;
const KEPT = [], CITY = [], I = new THREE.Matrix4();
// 그릴 때 넘겨 둔다. at: 놓인 자리의 행렬 목록   size: 칸의 크기[m], 0이면 자리 하나가 한 칸
export const keep = (g, size = 0, at = [I], o) => { for (const M of at) KEPT.push([g, M, size, o]); };
export const crowd = m => CITY.push(m);
const SKIP = /^(Marking|Yellow|Lamp|Beacon)$/;      // 노면의 선과 등은 부딪히지 않는다
export function bridge(g, name, at) { if (SKIP.test(name)) return; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, big = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 80; keep(g, big && name !== 'Cable' ? 40 : 0, at, name === 'Cable' ? { group: 28, wire: 1 } : name === 'Pole' && b.max.z - b.min.z < 5 ? { wire: 1 } : undefined); }      // 케이블 하나는 삼각형 28개
export function* chunks() {
  for (const [g, M, size, o] of KEPT) yield* split(g, M, size, o); yield* herd(CITY, 200, { area: [LIMIT[0] - 500, LIMIT[1] + 500, LIMIT[2] - 500, LIMIT[3] + 500] });
  // 차가 다니는 노면 위의 덮개. 난간 안쪽에서 완만하게 올라 버스보다 높은 4.5m까지 덮는다
  yield* cover(G.path.map(p => [p[0], p[2], -p[1]]), [[-15.1, 1.2], [-12.6, 3.4], [-10.8, 4.5], [10.8, 4.5], [12.6, 3.4], [15.1, 1.2]]);
}
// 갯벌의 높이. 그린 갯벌(land.js)과 같은 삼각형 위의 값이다. 그리지 않은 깊은 바다는 -12
export function ground(x, z) {
  const u = (x - BED.x) / BED.s, v = (-z - BED.y) / BED.s, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > BED.n - 2 || j > BED.m - 2) return -12;
  const k = j * BED.n + i, a = bed[k], b = bed[k + 1], c = bed[k + BED.n], d = bed[k + BED.n + 1], p = u - i, q = v - j; return Math.max(a, b, c, d) <= -5.4 || Math.min(a, b, c, d) >= 6 ? -12 : p + q < 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q);
}
// 바다의 높이. 물때를 따라 오르내린다. 그린 수면은 평평하므로 떠 있는 새가 조금 흔들릴 만큼만 더한다
export const water = (x, z) => U.uTide.value + .030 * Math.sin(U.uT.value * 1.1 + x * .16 + z * .11) + .018 * Math.sin(U.uT.value * 1.7 - x * .29 + z * .33);

// ── 가는 줄: 케이블과 가로등 기둥. 새가 부딪히기 전에 비켜 간다
const CABLES = G.cables.flatMap(([x, y, X, Y]) => [-1, 1].map(k => [x, y, k * 16.15, X + (x > X ? 4 : -4), Y, k * 1.7])), POST = new Map(), cell = v => Math.floor(v / 60), o = {};
const lamps = G.lamps.map(([x, y, z]) => { const far = Math.abs(x) > 745 ? .5 : 0; return { x, y: z + .16 + far, z: -y }; });
for (const l of lamps) { const k = cell(l.x) * 8192 + cell(l.z); POST.has(k) || POST.set(k, []); POST.get(k).push(l); }
{ let i = 0; const n = lamps.length; for (; i < n; i += 2) { const a = lamps[i], b = lamps[i + 1], l = Math.hypot(a.x - b.x, a.z - b.z); for (const [p, q] of [[a, b], [b, a]]) { p.px = p.x + (p.x - q.x) / l * 2.8; p.pz = p.z + (p.z - q.z) / l * 2.8; } } }      // 길 양쪽의 두 등이 짝이다. 기둥은 등보다 2.8m 바깥에 있다
function* posts(x, z, r) { for (let i = cell(x - r); i <= cell(x + r); i++) for (let j = cell(z - r); j <= cell(z + r); j++) for (const l of POST.get(i * 8192 + j) ?? []) if (Math.hypot(l.x - x, l.z - z) < r) yield l; }
export function wires(x, z, r) { const L = []; if (Math.abs(x) < 740 + r && Math.abs(z) < 17 + r) for (const w of CABLES) if (x > Math.min(w[0], w[3]) - r && x < Math.max(w[0], w[3]) + r && z > Math.min(w[2], w[5]) - r && z < Math.max(w[2], w[5]) + r) L.push(w); for (const l of posts(x, z, r + 3)) L.push([l.px, l.y - 11, l.pz, l.px, l.y + 1, l.pz], [l.px, l.y, l.pz, l.x, l.y, l.z]); return L; }

// ── 움직이는 것: 컨테이너선, 여객선, 고깃배, 예인선, 부표. [앞뒤, 높이, 옆 반지름, 위아래 반지름]의 둥근 모양을 이어 감싼다
const row = (a, b, n, r, h) => Array.from({ length: n }, (_, i) => [a + (b - a) * i / (n - 1), 0, r, h]), BIG = [...row(-116, 100, 16, 24, 44), [-88, 0, 26, 64], [112, 0, 18, 36], [122, 0, 10, 36]], FERRY = [...row(-76, 50, 10, 19, 38), [62, 0, 15, 20], [74, 0, 11, 18], [26, 14, 5, 25]], FISH = [[-6.5, 1, 4, 3.6], [-1.5, 1, 4, 10.6], [4, 1, 4, 6.8], [8.6, 1, 2.8, 3.6]], TUG = [[-11, 1, 6.6, 6], [-4, 1, 7.6, 9.6], [3, 1, 7.6, 17.6], [10, 1, 6.6, 9], [14, 1, 4, 6.6]], BUOY = [[0, 0, 2.3, 7.6]];
export const rounds = S => (x, z, r) => {
  const L = [], add = (q, H, m) => { const { x: X, y, z: Z } = q.position; if (Math.hypot(X - x, Z - z) > r + m) return; const a = q.rotation.y, c = Math.cos(a), s = -Math.sin(a); for (const [u, h, w, v] of H) if (Math.hypot(X + c * u - x, Z + s * u - z) < r + w) L.push([X + c * u, y + h, Z + s * u, w, v, 0, 1]); };
  add(S.big, BIG, 160); add(S.ferry, FERRY, 110); for (const b of S.small) add(b.q, b.big ? TUG : FISH, 24); for (const [m] of S.buoy) add(m, BUOY, 4); return L;
};

// ── 앉을 자리: 주탑의 꼭대기와 가로보, 가로등의 머리, 난간. 좁아서 바닥처럼 고를 수 없는 것만 적는다(돌핀과 기초, 지붕, 갯벌은 바닥으로 고른다)
const TOPS = [-400, 400].flatMap(x => [...[-3.7, 3.7].flatMap(z => [-3, -1.8, -.6, .6, 1.8, 3].map(a => ({ x: x + a, y: 240.9, z }))), ...[-4.2, 4.2].flatMap(a => [-2.47, -1.23, 0, 1.23, 2.47].map(z => ({ x: x + a, y: 240.9, z }))), { x, y: 244.5, z: 0 }]), BEAM = [-400, 400].flatMap(x => [-1, 1].flatMap(k => [-2, 0, 2].map(a => ({ x: x + a, y: 72.9, z: k * 18.4 }))));
export const perch = {
  cost: -5,      // 다리 위에서는 바다보다 난간과 가로등을 먼저 고른다
  near(x, z, r) {
    const L = [...posts(x, z, r)]; for (const [T, m] of [[TOPS, 16], [BEAM, 0]]) for (const t of T) if (Math.hypot(t.x - x, t.z - z) < r + m) L.push(t);
    let m = 1e18, k = 0; const P = G.path, Y = -z; for (let i = 0; i < P.length; i += 4) { const d = (P[i][0] - x) ** 2 + (P[i][1] - Y) ** 2; if (d < m) { m = d; k = i; } } if (m > (r + 60) ** 2) return L; const c = G.s0 + k * 10, w = r + 30;
    for (let s = Math.ceil((c - w) / 3) * 3; s < c + w; s += 3) { if (s < SW || s > SE) continue; at(s, o); const near = Math.abs(s) < 740, y = near ? 15.35 : 15.7, h = near ? 1.57 : 1.47; for (const e of [-y, y]) { const t = { x: o.x - Math.sin(o.a) * e, y: o.z + h, z: -(o.y + Math.cos(o.a) * e) }; if (Math.hypot(t.x - x, t.z - z) < r) L.push(t); } } return L;
  },
  peak: (x, y, z) => y > 240 && Math.min(Math.hypot(x - 400, z), Math.hypot(x + 400, z)) < 26 ? y - 240.9 : Infinity,
  at: (s, o) => o.set(s.x, s.y, s.z), push() {}, hold() {}
};
