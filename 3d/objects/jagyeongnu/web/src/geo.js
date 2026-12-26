import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import GLYPH from './glyph.js';
// 도형을 만들어 부분(part)과 재질마다 하나로 묶는 도구. 화면과 모델 파일(export.mjs)이 함께 쓴다
const { PI, cos, sin, hypot, max, min } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
// 둥근 면의 잔 정도. 휴대폰과 모델 파일은 줄여서 만든다
export const LOD = { q: 1 }; const seg = (n, lo = 6) => LOD.q === 1 ? n : max(min(n, lo), Math.round(n * LOD.q));
export const hex = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
export const box = (w, h, d, x = 0, y = 0, z = 0, r = .003, s = LOD.q < .8 ? 1 : 2) => (r ? new RoundedBoxGeometry(w, h, d, s, min(r, w * .49, h * .49, d * .49)) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z);
export const span = (x0, x1, y0, y1, z0, z1, r) => box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, r);
// 옆모습을 어느 쪽으로 돌며 적어도 겉이 밖을 보게 한다
export const lathe = (P, n = 64, x = 0, y = 0, z = 0) => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return new THREE.LatheGeometry((a < 0 ? [...P].reverse() : P).map(p => new THREE.Vector2(...p)), seg(n, 10)).translate(x, y, z); };
export const cyl = (r0, r1, h, x = 0, y = 0, z = 0, n = 24) => new THREE.CylinderGeometry(r1, r0, h, seg(n)).translate(x, y, z);                       // y는 가운데 높이
export const sph = (r, x = 0, y = 0, z = 0, n = 24, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, seg(n), max(5, seg(n) * .7 | 0)).scale(sx, sy, sz).translate(x, y, z);
export const torus = (R, r, x = 0, y = 0, z = 0, n = 40, arc = PI * 2) => new THREE.TorusGeometry(R, r, seg(10, 5), seg(n, 10), arc).translate(x, y, z);
// 꺾인 점들을 둥글게 이은 곡선
export const curve = (P, k = .5) => { const p = P.map(q => V(...q)); return p.length > 2 ? new THREE.CatmullRomCurve3(p, false, 'catmullrom', k) : new THREE.LineCurve3(...p); };
// 단면을 길 따라 민다. prof: [[옆, 위], ...], closed: 단면이 닫혔는지, size(u): 자리마다의 굵기
export function sweep(P, prof, { n = 24, closed = true, cap = true, size, straight, up = V(0, 1, 0) } = {}) {
  const C = P.getPoint ? P : curve(P), pts = [], N = straight ? 1 : seg(n), m = prof.length, pos = [], idx = []; for (let i = 0; i <= N; i++) pts.push(C.getPointAt(i / N)); const side = V(0, 0, 0), u2 = V(0, 0, 0); let last = V(1, 0, 0);
  for (let i = 0; i <= N; i++) { const t = C.getTangentAt(i / N); side.crossVectors(t, up); if (side.length() < .12) side.copy(last).addScaledVector(t, -last.dot(t)); side.normalize(); if (side.dot(last) < -.3 && i) side.negate(); last.copy(side); u2.crossVectors(side, t).normalize(); const s = size ? size(i / N) : 1; for (const [a, b] of prof) { const p = pts[i]; const [ka, kb] = Array.isArray(s) ? s : [s, s]; pos.push(p.x + side.x * a * ka + u2.x * b * kb, p.y + side.y * a * ka + u2.y * b * kb, p.z + side.z * a * ka + u2.z * b * kb); } }
  const w = closed ? m : m - 1; for (let i = 0; i < N; i++) for (let j = 0; j < w; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; idx.push(a, c, b, b, c, d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = crease(g, .6);
  if (cap && closed) { const s = new THREE.Shape(prof.map(p => new THREE.Vector2(...p))), F = THREE.ShapeUtils.triangulateShape(s.getPoints(), []), q = []; for (const [i, d] of [[0, 1], [N, 0]]) for (const f of F) for (const j of d ? f : [f[2], f[1], f[0]]) q.push(...pos.slice((i * m + j) * 3, (i * m + j) * 3 + 3)); const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); c.computeVertexNormals(); g = join([g, c]); }
  return g;
}
export function crease(g, k = .5) {                                                        // 각진 모서리는 각지게, 둥근 면은 매끈하게
  const G = g.index ? g.toNonIndexed() : g, p = G.attributes.position, n = p.count, F = [], H = new Map(), key = i => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`, a = V(), b = V(), c = V();
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); F.push(b.clone().cross(c)); } for (let i = 0; i < n; i++) { const s = key(i); H.has(s) ? H.get(s).push(i / 3 | 0) : H.set(s, [i / 3 | 0]); }
  const N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const f = F[i / 3 | 0], l = f.length() || 1; a.set(0, 0, 0); for (const j of H.get(key(i))) { const e = F[j], m = e.length() || 1; if (e.dot(f) / l / m > k) a.add(e); } a.normalize(); N.set([a.x, a.y, a.z], i * 3); } G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return G;
}
const ring = (r, a0, a1, n) => [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * cos(a), r * sin(a)]; });
export const rod = (P, r, o = {}) => { const k = seg(o.k || 10, 5); return sweep(P, ring(r, 0, PI * 2 * (1 - 1 / k), k - 1), o); };
// 위가 트인 통. open: 트인 각도(라디안). 0이면 온전한 관
export const pipe = (P, ro, ri, open = 1.5, o = {}) => { const a = PI / 2 + open / 2, b = PI / 2 - open / 2 + PI * 2; return sweep(P, open ? [...ring(ro, a, b, seg(18, 8)), ...ring(ri, b, a, seg(18, 8))] : [...ring(ro, 0, PI * 2 - .3, seg(20, 9))], { cap: true, ...o }); };
export const hollow = (ro, ri, h, x, y, z, n = 28) => lathe([[ri, 0], [ro, 0], [ro, h], [ri, h], [ri, 0]], n, x, y, z);                                // 세운 관. y는 밑의 높이
// 얇은 판을 윤곽대로 오려 두께를 준다(xy 평면에 놓이고 z로 두껍다)
export const plate = (shape, d, b = 0, sg = 12) => new THREE.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: !!b, bevelSize: b, bevelThickness: b, bevelSegments: LOD.q < .8 ? 1 : 2, curveSegments: LOD.q === 1 ? sg : max(3, Math.round(sg * LOD.q)) }).translate(0, 0, b);
export const shape = (f, holes = []) => { const s = new THREE.Shape(); f(s); for (const h of holes) { const p = new THREE.Path(); h(p); s.holes.push(p); } return s; };
export const poly = (P, holes) => { const s = new THREE.Shape(P.map(p => new THREE.Vector2(...p))); for (const h of holes || []) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))); return s; };
// 글자. 한 글자의 네모 크기가 em, 가운데가 원점
export function glyph(c, em, d) {
  const S = new THREE.ShapePath(); for (const m of GLYPH[c].matchAll(/([MLQZ])([^MLQZ]*)/g)) { const a = m[2].trim().split(' ').map(Number).map(v => v / 1000); if (m[1] === 'M') S.moveTo(...a); if (m[1] === 'L') S.lineTo(...a); if (m[1] === 'Q') S.quadraticCurveTo(...a); }
  const sh = S.toShapes(false), g = new THREE.ExtrudeGeometry(sh, { depth: d / em, bevelEnabled: false, curveSegments: LOD.q < .8 ? 3 : 5 }); return g.translate(-.5, -.38, 0).scale(em, em, em).scale(1, 1, 1);
}
// 이어 붙인다. gr: 나뭇결의 방향(가장 긴 쪽)과 조각마다 다른 수. 0~1은 x, 1~2는 y, 2~3은 z
let piece = 1; export function join(L) { return mergeGeometries(L.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color', 'gr'].includes(k)) q.deleteAttribute(k); if (!q.attributes.gr) { q.computeBoundingBox(); const s = q.boundingBox.getSize(V()), a = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2; piece = piece * 16807 % 2147483647; q.setAttribute('gr', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(a + piece / 2147483647 * .98), 1)); } return q; })); }
export const tint = (g, c) => { const q = g.index ? g.toNonIndexed() : g, k = typeof c === 'function' ? c : null, C = k ? null : Array.isArray(c) ? c : hex(c), p = q.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) a.set(C || k(p.getX(i), p.getY(i), p.getZ(i)), i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
export const rot = (g, x = 0, y = 0, z = 0) => { if (x) g.rotateX(x); if (y) g.rotateY(y); if (z) g.rotateZ(z); return g; };
// 부분과 재질마다 도형을 모은다. done()이 Mesh들을 만든다
export class Bag {
  constructor(mat) { this.mat = mat; this.b = new Map(); }
  add(part, m, ...G) { const k = part + '|' + m; this.b.has(k) || this.b.set(k, []); this.b.get(k).push(...G.flat()); return this; }
  done(group) { for (const [k, L] of this.b) { const [part, m] = k.split('|'), color = L.some(g => g.attributes.color); const g = join(color ? L.map(q => q.attributes.color ? q : tint(q, [1, 1, 1])) : L), o = new THREE.Mesh(g, this.mat(m)); o.name = `${part}_${m}`; o.userData.part = part; o.castShadow = o.receiveShadow = true; group.add(o); } this.b.clear(); return group; }
}
// 같은 꼭짓점을 하나로 묶는다. 그릴 때 셈하는 꼭짓점이 몇 분의 일로 준다
export function weld(g) {
  if (g.index || g.userData.welded) return g; const names = Object.keys(g.attributes).filter(k => k !== 'uv'), n = g.attributes.position.count, L = names.map(k => ({ a: g.attributes[k].array, s: g.attributes[k].itemSize, q: { position: 1e5, normal: 400, color: 255, gr: 4000 }[k] || 1e4 })), W = L.reduce((s, l) => s + l.s, 0), key = new Int32Array(W), keys = new Int32Array(n * W), at = new Uint32Array(n), size = 2 ** Math.ceil(Math.log2(n * 1.6 + 8)), slot = new Int32Array(size).fill(-1), idx = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) { let c = 0, h = 2166136261; for (const { a, s, q } of L) for (let j = 0; j < s; j++) { const v = Math.round(a[i * s + j] * q) | 0; key[c++] = v; h = Math.imul(h ^ v, 16777619); h ^= h >>> 13; } h = (h ^ (h >>> 16)) & (size - 1); for (;;) { const k = slot[h]; if (k < 0) { slot[h] = m; keys.set(key, m * W); at[m] = i; idx[i] = m++; break; } let e = k * W, o = 0; while (o < W && keys[e + o] === key[o]) o++; if (o === W) { idx[i] = k; break; } h = (h + 1) & (size - 1); } }
  names.forEach((k, t) => { const { a, s } = L[t], b = new a.constructor(m * s); for (let i = 0; i < m; i++) for (let j = 0; j < s; j++) b[i * s + j] = a[at[i] * s + j]; g.setAttribute(k, new THREE.BufferAttribute(b, s, g.attributes[k].normalized)); }); if (g.attributes.uv) g.deleteAttribute('uv'); g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1)); g.userData.welded = true; return g;
}
