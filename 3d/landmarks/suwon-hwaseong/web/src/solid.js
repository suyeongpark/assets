import * as THREE from 'three';
import { D, SEC, FACS, X0, Y0, ML, height } from './data.js';
import { LAMPS, ROADS, trunks } from './land.js';
import { solids } from './model.js';
import { BASE, poles } from './life.js';
// 고양이가 다닐 곳과 부딪힐 것. 성벽과 시설의 둘레만 다니고, 찻길과 물에는 들어가지 않는다
export const LIMIT = [X0 + 60, X0 + ML - 60, -(Y0 + ML - 60), -(Y0 + 60)];
const RANGE = 36, N = ML, map = new Uint8Array(N * N), level = new Map(), at = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(-z - Y0); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };      // 1m 눈금의 표
const WALK = 1, ROAD = 2, WET = 4, HOUSE = 8, NEAR = 16;      // 다닐 곳, 찻길, 물, 집, 부딪힘을 챙기는 곳(다닐 곳보다 12m 넓다)
const disc = (x, y, r, f) => { for (let j = Math.max(0, Math.floor(y - Y0 - r)); j <= Math.min(N - 1, y - Y0 + r); j++) for (let i = Math.max(0, Math.floor(x - X0 - r)); i <= Math.min(N - 1, x - X0 + r); i++) if ((i + X0 + .5 - x) ** 2 + (j + Y0 + .5 - y) ** 2 < r * r) map[j * N + i] |= f; };
// 삼각형 하나를 표에 칠한다. 자리는 화면 좌표
const tri = (a, b, c, put) => { const x0 = Math.floor(Math.min(a.x, b.x, c.x)), x1 = Math.ceil(Math.max(a.x, b.x, c.x)), z0 = Math.floor(Math.min(a.z, b.z, c.z)), z1 = Math.ceil(Math.max(a.z, b.z, c.z)), d = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z); if (Math.abs(d) < 1e-6) return; for (let z = z0 + .5; z < z1; z++) for (let x = x0 + .5; x < x1; x++) { const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / d, v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / d; if (u > -.08 && v > -.08 && u + v < 1.08) { const k = at(x, z); if (k >= 0) put(k, a.y + (b.y - a.y) * u + (c.y - a.y) * v); } } };
const faces = (g, M, f) => { const p = g.attributes.position, I = g.index?.array, n = I ? I.length : p.count, L = [0, 1, 2].map(() => new THREE.Vector3()); for (let i = 0; i < n; i += 3) { L.forEach((v, k) => v.fromBufferAttribute(p, I ? I[i + k] : i + k).applyMatrix4(M)); f(...L); } };
const poly = (P, m, f) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } for (let y = Math.floor(y0 - m) + .5; y < y1 + m; y++) for (let x = Math.floor(x0 - m) + .5; x < x1 + m; x++) { let c = false, d = 1e9; for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const [ax, ay] = P[a], [bx, by] = P[b]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))); d = Math.min(d, Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y)); } if (c || d < m) { const k = at(x, -y); if (k >= 0) f(k); } } };

// ── 땅: 그린 땅은 삼각형 수를 줄여서 height와 몇 m까지 다르다. 고양이는 그린 땅을 딛는다. 4m 칸마다 걸친 삼각형을 적어 두고 찾는다
let soil = null; const CELL = 4, W = Math.ceil(ML / CELL);
function ground(g, M) {
  const P = [], C = new Map(); faces(g, M, (a, b, c) => { const i0 = Math.floor((Math.min(a.x, b.x, c.x) - X0) / CELL), i1 = Math.floor((Math.max(a.x, b.x, c.x) - X0) / CELL), j0 = Math.floor((-Math.max(a.z, b.z, c.z) - Y0) / CELL), j1 = Math.floor((-Math.min(a.z, b.z, c.z) - Y0) / CELL); let near = false; for (let j = j0; j <= j1 && !near; j++) for (let i = i0; i <= i1 && !near; i++) { const k = at(X0 + (i + .5) * CELL, -(Y0 + (j + .5) * CELL)); near = k >= 0 && map[k] & NEAR; } if (!near) return; const o = P.length; P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W + i; C.has(k) ? C.get(k).push(o) : C.set(k, [o]); } });
  soil = { P: Float32Array.from(P), C }; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(soil.P, 3)); return q;
}
export function floorAt(x, z) {
  const L = soil?.C.get(Math.floor((-z - Y0) / CELL) * W + Math.floor((x - X0) / CELL)); if (!L) return height(x, -z); const { P } = soil; let best = -1e9; for (const o of L) { const ax = P[o], az = P[o + 2], bx = P[o + 3] - ax, bz = P[o + 5] - az, cx = P[o + 6] - ax, cz = P[o + 8] - az, d = bx * cz - cx * bz; if (Math.abs(d) < 1e-9) continue; const u = ((x - ax) * cz - cx * (z - az)) / d, v = (bx * (z - az) - (x - ax) * bz) / d; if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0002) best = Math.max(best, P[o + 1] + (P[o + 4] - P[o + 1]) * u + (P[o + 7] - P[o + 1]) * v); }
  return best > -1e8 ? best : height(x, -z);
}

// ── 부딪힐 모양을 고른다. 화면이 멈추지 않게 조금씩 하는 생성기이고, 끝나면 { walls, tiles }를 돌려준다
export function* shapes() {
  const I = new THREE.Matrix4(), walls = [], tiles = [], boxed = new Map(), slab = g => { if (!boxed.has(g)) { g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), c = g.boundingBox.getCenter(new THREE.Vector3()); boxed.set(g, new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z)); } return boxed.get(g); };
  for (const P of SEC) { let s = -9; P.forEach((p, i) => { if (p.s - s < 8 && i < P.length - 1) return; s = p.s; disc(p.x, p.y, RANGE, WALK); disc(p.x, p.y, RANGE + 12, NEAR); }); } yield; for (const f of FACS) { const c = Math.cos(f.r), s = Math.sin(f.r); for (let u = -f.h[0]; u <= f.h[0]; u += 6) for (let v = -f.h[1]; v <= f.h[1]; v += 6) { const x = f.p[0] + u * c - v * s, y = f.p[1] + u * s + v * c; disc(x, y, 16, WALK); disc(x, y, 28, NEAR); } }
  yield; for (const r of ROADS) for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; for (let j = 0; j <= n; j++) disc(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n, r.w / 2 + .9, ROAD); } disc(BASE[0], BASE[1], 16, ROAD);      // 열기구가 뜨고 내리는 곳에도 들어가지 않는다
  yield; for (const [nm, n, g, L] of solids) { if (n === 'Water') { for (const M of L) faces(g, M, (a, b, c) => tri(a, b, c, (k, y) => { map[k] |= WET; level.set(k, Math.max(level.get(k) ?? -1e9, y)); })); continue; } if (n === 'Ground') { yield; walls.push([ground(g, L[0]), I]); yield; continue; }
    if (/^Tile/.test(n)) { for (const M of L) tiles.push([g, M]); continue; } if (/Sign_/.test(nm) || n === 'Dark' && !/^(BigGate|Seojangdae)\d*\|/.test(nm)) continue;      // 총안과 현안은 벽에 붙인 검은 종이라 뺀다
    const q = /\|(Bracket|Hwaban|Ikgong)/.test(nm) ? slab(g) : g; for (const M of L) walls.push([q, M]); }
  // 둘레의 집: 벽과 평평한 지붕만
  yield; const V = [], X = []; for (let i = 0, k = 0; i < D.bn.length; i++) { const P = []; for (let j = 0; j < D.bn[i]; j++, k += 2) P.push([D.bp[k] / 10, D.bp[k + 1] / 10]); if (!P.some(([x, y]) => { const c = at(x, -y); return c >= 0 && map[c] & NEAR; })) continue; const z = D.bz[i * 3] / 10, h = z + D.bz[i * 3 + 1] / 10, o = V.length / 3, n = P.length; poly(P, .6, c => map[c] |= HOUSE); for (const [x, y] of P) V.push(x, z - 3, -y, x, h, -y); for (let j = 0; j < n; j++) { const a = o + j * 2, b = o + (j + 1) % n * 2; X.push(a, b, b + 1, a, b + 1, a + 1); } for (const f of THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(...p)), [])) X.push(...f.map(j => o + j * 2 + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(V), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(X), 1)); walls.push([g, I]); return { walls, tiles };
}
// 고양이가 가지 않을 곳. 성벽 위나 다리 위처럼 찻길보다 3m 넘게 높으면 지나간다
export function ban(x, z, y) { const k = at(x, z); if (k < 0) return true; const f = map[k]; return !(f & WALK) || !!(f & ROAD) && y < floorAt(x, z) + 3 || !!(f & WET) && y < level.get(k) + .06; }
export const house = (x, z) => { const k = at(x, z); return k >= 0 && !!(map[k] & HOUSE); };
// 둥근 것: 나무 줄기, 깃대, 가로등, 가까이 있는 사람. [x, y, z, 옆 반지름, 위아래 반지름]
export function rounds(people) {
  let G = null; const put = (...b) => { const k = Math.floor(b[0] / 16) * 4096 + Math.floor(b[2] / 16); G.has(k) || G.set(k, []); G.get(k).push(b); }; return (x, z, r) => {
    if (!G) { G = new Map(); for (const [a, y, b, s] of trunks) put(a, y + 1.6 * s, b, .30 * s, 2.6 * s); for (const [a, y, b, h] of poles) put(a, y + h / 2, b, .07, h / 2 + .3); for (const [a, b, y] of LAMPS) put(a, y + 3.4, -b, .12, 3.8); }
    const L = []; for (let i = Math.floor((x - r) / 16); i <= Math.floor((x + r) / 16); i++) for (let j = Math.floor((z - r) / 16); j <= Math.floor((z + r) / 16); j++) for (const b of G.get(i * 4096 + j) ?? []) if (Math.abs(b[0] - x) < r && Math.abs(b[2] - z) < r) L.push(b); for (const [a, y, b] of people.near(x, z, 6)) L.push([a, y + .8, b, .28, 1.1]); return L;
  };
}
