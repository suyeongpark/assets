import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
// 동물이 되어 돌아다니기: 움직임, 부딪힘, 따라가는 카메라, 키보드와 조이스틱, 발밑 그림자. 동물의 모양은 hero.js에 있다. 1 단위 = 1m
//   Hero의 KIND.mode가 'fly'면 날고(fly) 'walk'면 걷는다(walk). 자세한 쓰는 법은 docs/shared/character.md
//   import { Kestrel, Cat } from './hero.js';      three-mesh-bvh를 페이지에 설치하고 vite.config.js의 dedupe에 더한다
//   const hero = new Character({ Hero: Kestrel, label: '새가 되어 날기', box: '#scenes', scene, camera, renderer, ctl, sun, std, comp, solid: { meshes, ground, round }, start, limit, onStart, onStop });
//   첫 화면 뒤에 한 번: hero.prepare()      화면마다: if (hero.on) hero.update(dt); else 원래의 카메라 움직임      시점 단추에서: hero.leave()
//   fitWindow의 fov는 hero.on일 때 hero.fov를 돌려주게 한다. 그러지 않으면 창 크기가 바뀔 때 화각이 한 번 튄다
//     Hero: 동물의 모양(hero.js의 클래스)   label, box: 단추의 글과 붙일 곳   float: 단추를 늘 조작판 위에 띄운다(줄이 늘어나 조작판이 높아질 때)   comp: 합성(다시 그릴 판의 종류를 미리 데운다)   emit: 밤에도 어렴풋이 보이게 더할 빛의 코드
//     solid.meshes: 부딪힐 Mesh, 또는 [도형, 행렬, 높이] 목록(돌려주는 함수도 된다). 높이를 주면 그보다 위에 있는 삼각형은 버린다(cell이 있을 때). 넷째 값은 보이는 것과 다른 도형으로 부딪힐 때 준다. 대신 부딪히는 판이면 보이는 도형, 틈을 메운 상자처럼 보이지 않는 것이면 null. 벽을 타는 발이 보이는 면에 닿게 한다   solid.cell: 주면 작은 도형들을 이 크기[m]의 칸으로 합친다   solid.area: [x0, x1, z0, z1] 밖의 도형은 버린다(cell이 있을 때)
//     solid.ground(x, z): 땅의 높이. 도형만으로 충분하면 뺀다   solid.gap: 그린 땅이 이만큼[m]까지 낮으면 셈한 높이 대신 그린 땅에 앉힌다   solid.round(x, z, r): 둘레의 둥근 것(나무, 바위덩이) [x, y, z, 옆 반지름, 위아래 반지름] 목록
//     start(): 처음 자리 { at: [x, y, z], yaw }. yaw는 0이 +x, 양수가 -z 쪽   limit: [x0, x1, z0, z1, 천장]. 가까워지면 부드럽게 돌려세운다
//     ban(x, z, y): 걷는 동물이 가지 않을 곳이면 true(물, 바깥)   off(x, y, z): 처음 자리로 삼지 않을 곳이면 true(석탑 위)
//     climb(x, y, z, n): 벽을 타게 하려면 준다. 그 자리의 벽(n은 벽에서 바깥쪽)을 타도 되면 true(집 안, 석탑은 false)   solid.roofs: 올라설 지붕의 기와 [도형, 행렬] 목록(cell이 있을 때). 기와 대신 매끈한 판으로 부딪힌다
//     perch: 나는 동물이 앉을 나무. { near(x, z, r): 우듬지 { x, y, z } 목록, at(s, out): 흔들리는 지금 자리, push(s, x, z): 민다, hold(s, dt): 화면마다. 앉은 가지를 그린다 }   solid.round의 여섯째 값이 1이면 잎이라, 나무 밑의 땅에 내려앉을 때는 지나간다
//     onStart(), onStop(): 켜고 끌 때 페이지가 할 일   fall: 이 높이 밑으로 떨어지면 안전한 자리로 되돌린다   dim(): 어두운 방 안이면 true(고양이의 눈동자가 커진다)
//     켜 있는 동안 hero.veil은 카메라에서 이만큼[m] 안의 잎을 그리지 말라는 값. 페이지가 잎의 재질에 넘긴다(나는 동물만)
//     켜면 페이지의 조작판(#panel)을 첫 줄(.row)만 남기고 접는다. 시각 막대가 첫 줄에 있어야 한다
// 주소에 ch를 붙이면 켠 채로 연다(?ch=1, 동물의 눈으로 보려면 ?ch=2)
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, dt, s) => a + (b - a) * (1 - Math.exp(-dt / s)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), step01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pause = ms => new Promise(r => setTimeout(r, ms)), DOWN = V(0, -1, 0), LAYER = 30;

// ── 부딪히는 것. 도형마다 찾아보기 나무(BVH)를 만드는데, 가까이 갔을 때 하나씩 만든다
export class Solid {
  constructor({ meshes = [], ground, gap = 0, round, cell, area, roofs }) { this.src = meshes; this.tiles = roofs; this.ground = ground; this.gap = gap; this.round = round; this.cell = cell; this.area = area; this.items = null; this.balls = []; this.c = V(); this.q = V(); this.box = new THREE.Box3(); this.sph = new THREE.Sphere(); this.ray_ = new THREE.Ray(); this.hit = { d: Infinity, n: V(), p: V() }; }
  // 목록을 읽어 칸으로 나눈다. 조금씩 하는 생성기
  *load() {
    if (this.items) return; const items = [], looks = this.looks = [], L = (typeof this.src === 'function' ? this.src() : this.src).map(m => Array.isArray(m) ? m : [m.geometry, (m.updateWorldMatrix(true, false), m.matrixWorld)]), cells = new Map(), v = V(), I4 = new THREE.Matrix4();
    for (const [g, M, top = Infinity, real] of L) {
      if (real) { if (!real.boundingBox) real.computeBoundingBox(); looks.push({ g: real, M, I: M.clone().invert(), box: real.boundingBox.clone().applyMatrix4(M) }); }
      const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, same = M.equals(I4); if (!this.cell) { let P = p.array; if (!same || p.isInterleavedBufferAttribute || !(P instanceof Float32Array)) { P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; } } if (!ix) continue; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setIndex(new THREE.BufferAttribute(ix.array, 1)); const b = new THREE.Box3(); for (let i = 0; i < n; i++) { const a = ix.array[i] * 3; v.set(P[a], P[a + 1], P[a + 2]); b.expandByPoint(v); } items.push({ g: q, box: b, n: n / 3, ghost: real !== undefined }); yield; continue; }
      const P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
      for (let i = 0; i < n; i += 3) { const a = (ix ? ix.getX(i) : i) * 3, b = (ix ? ix.getX(i + 1) : i + 1) * 3, c = (ix ? ix.getX(i + 2) : i + 2) * 3, x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, A = this.area; if (i % 12000 === 11997) yield; if (A && (x < A[0] || x > A[1] || z < A[2] || z > A[3]) || Math.min(P[a + 1], P[b + 1], P[c + 1]) > top) continue; const k = Math.floor(x / this.cell) * 8192 + Math.floor(z / this.cell) + (real !== undefined ? .5 : 0); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]); } yield;
    }
    for (const [k, l] of cells) { const q = new THREE.BufferGeometry(), P = Float32Array.from(l), b = new THREE.Box3().setFromArray(P); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: l.length / 3 }, (_, i) => i), 1)); items.push({ g: q, box: b, n: l.length / 9, ghost: k % 1 !== 0 }); yield; }
    // 지붕: 기와를 그대로 쓰지 않고, 위에서 본 높이를 25cm 간격으로 읽어 매끈한 판으로 만든다. 판은 칸마다 가까이 갔을 때 만든다
    if (this.tiles) {
      const R = this.cell, by = new Map(), A = this.area; for (const [g, M] of typeof this.tiles === 'function' ? this.tiles() : this.tiles) { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(M), t = { g, M, b }; yield; for (let i = Math.floor((b.min.x - .2) / R); i <= Math.floor((b.max.x + .2) / R); i++) for (let j = Math.floor((b.min.z - .2) / R); j <= Math.floor((b.max.z + .2) / R); j++) { if (A && (i * R > A[1] || (i + 1) * R < A[0] || j * R > A[3] || (j + 1) * R < A[2])) continue; const k = i * 8192 + j; let o = by.get(k); if (!o) by.set(k, o = { roof: [], i, j, box: new THREE.Box3(), n: 0 }); o.roof.push(t); o.box.union(b); } }
      for (const o of by.values()) { o.box.min.set(o.i * R, o.box.min.y - .4, o.j * R); o.box.max.set((o.i + 1) * R, o.box.max.y + .05, (o.j + 1) * R); items.push(o); }
    }
    this.items = items;
  }
  // 판의 끝 가까이에서 진짜 기와가 n 쪽으로 얼마나 더 나와 있는지. p를 기와의 끝으로 옮기고 나온 길이를 돌려준다. 판은 25cm 간격이라 끝이 기와보다 짧다
  edge(p, n) {
    let far = 0, top = -1e9; for (const o of this.by(p, 1)) { if (!o.roof || p.x < o.box.min.x - .5 || p.x > o.box.max.x + .5 || p.z < o.box.min.z - .5 || p.z > o.box.max.z + .5) continue; this.bvh(o); for (const pass of [0, 1]) for (const { P, b } of o.roof) { if (p.x < b.min.x - .6 || p.x > b.max.x + .6 || p.z < b.min.z - .6 || p.z > b.max.z + .6) continue; for (let i = 0; i < P.length; i += 3) { const x = P[i] - p.x, y = P[i + 1] - p.y, z = P[i + 2] - p.z; if (y > .4 || y < -.4 || x > .7 || x < -.7 || z > .7 || z < -.7) continue; const s = x * n.z - z * n.x, d = x * n.x + z * n.z; if (s > .24 || s < -.24 || d < -.15) continue; if (!pass) far = Math.max(far, Math.min(d, .6)); else if (d > far - .16) top = Math.max(top, P[i + 1]); } } }
    p.addScaledVector(n, far); if (top > -1e8) p.y = top; return far;
  }
  // 칸 하나의 지붕 판. 한 자리에 지붕이 겹치면(중층) 높이마다 따로 둔다. 처마 두께만큼 밑면을 한 겹 더 둔다
  sheet({ roof, i: I, j: K }) {
    const R = this.cell, G = .25, N = Math.round(R / G) + 1, X = I * R, Z = K * R, L = 4, H = new Float32Array(N * N * L).fill(-1e9), E = new Float32Array(N * N * L).fill(9), PX = new Float32Array(N * N * L), PZ = new Float32Array(N * N * L), v = V();
    // 격자점(a, b)의 높이마다 한 자리. e: 격자점과 진짜 자리(x, z)의 거리. 0이 아닌 점은 기와의 끝이라 진짜 자리에 놓아 판이 기와와 같은 데서 끝난다
    const put = (a, b, y, x, z, e, fill) => { if (a < 0 || b < 0 || a >= N || b >= N) return; const o = (a * N + b) * L; for (let k = o; k < o + L; k++) { const h = H[k]; if (h > -1e8 && Math.abs(h - y) >= .9) continue; if (h > -1e8 && E[k] === 0) { if (!fill && y > h) H[k] = y; return; } if (e < E[k]) { H[k] = y; E[k] = e; PX[k] = x; PZ[k] = z; } return; } };
    for (const t of roof) {
      const p = t.g.attributes.position, ix = t.g.index, n = ix ? ix.count : p.count, P = t.P ??= (() => { const P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(t.M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; } return P; })();
      for (let i = 0; i < n; i += 3) {
        const a = (ix ? ix.getX(i) : i) * 3, b = (ix ? ix.getX(i + 1) : i + 1) * 3, c = (ix ? ix.getX(i + 2) : i + 2) * 3, x0 = (P[a] - X) / G, z0 = (P[a + 2] - Z) / G, x1 = (P[b] - X) / G - x0, z1 = (P[b + 2] - Z) / G - z0, x2 = (P[c] - X) / G - x0, z2 = (P[c + 2] - Z) / G - z0, D = x1 * z2 - x2 * z1; if (Math.abs(D) < 1e-6) continue;
        for (let q = Math.max(0, Math.ceil(x0 + Math.min(0, x1, x2))), q1 = Math.min(N - 1, Math.floor(x0 + Math.max(0, x1, x2))); q <= q1; q++) for (let r = Math.max(0, Math.ceil(z0 + Math.min(0, z1, z2))), r1 = Math.min(N - 1, Math.floor(z0 + Math.max(0, z1, z2))); r <= r1; r++) { const x = q - x0, z = r - z0, u = (x * z2 - x2 * z) / D, w = (x1 * z - x * z1) / D; if (u >= -1e-4 && w >= -1e-4 && u + w <= 1.0001) put(q, r, P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * w, X + q * G, Z + r * G, 0); }
      }
    }
    for (const { P } of roof) for (let i = 0; i < P.length; i += 3) { const x = (P[i] - X) / G, z = (P[i + 2] - Z) / G; if (x < -1 || z < -1 || x > N || z > N) continue; const a = Math.floor(x), b = Math.floor(z), u = Math.round(x), w = Math.round(z); for (let q = a; q < a + 2; q++) for (let r = b; r < b + 2; r++) put(q, r, P[i + 1], P[i], P[i + 2], Math.hypot(q - x, r - z) + 1e-4, q !== u || r !== w); }
    const pos = [], at = (a, b, y) => { let r = -1, d = .75; if (y !== null) for (let k = (a * N + b) * L, i = 0; i < L; i++, k++) { const e = Math.abs(H[k] - y); if (e < d) { d = e; r = k; } } return r; }, pt = (a, b, k) => k < 0 ? null : E[k] ? [PX[k], H[k], PZ[k]] : [X + a * G, H[k], Z + b * G], hy = k => k < 0 ? null : H[k], tri = (a, b, c) => { if (a && b && c) for (const s of [0, .14]) for (const e of [a, b, c]) pos.push(e[0], e[1] - s, e[2]); };
    for (let a = 0; a < N - 1; a++) for (let b = 0; b < N - 1; b++) for (let k = 0; k < L; k++) { let i = (a * N + b) * L + k, own = H[i] > -1e8; if (!own) { i = ((a + 1) * N + b + 1) * L + k; if (H[i] < -1e8 || at(a, b, H[i]) >= 0) continue; } const y = H[i], k1 = at(a + 1, b, y), k2 = at(a, b + 1, y), A = own ? pt(a, b, i) : null, B = pt(a + 1, b, k1), C = pt(a, b + 1, k2), D = pt(a + 1, b + 1, at(a + 1, b + 1, hy(k1) ?? hy(k2) ?? y)); if (A && D) { tri(A, B, D); tri(A, D, C); } else { tri(A, B, C); tri(B, D, C); } }
    if (!pos.length) pos.push(X, -1e3, Z, X + .01, -1e3, Z, X, -1e3, Z + .01); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), 1)); return g;
  }
  // o에서 옆으로 r 안에 닿을 수 있는 칸. 칸이 수천 개인 곳에서도 둘레 40m(멀리 볼 때는 100m)만 뒤진다
  by(o, r) { if (!this.cell || r > 80) return this.items; const L = this.lists ??= [{ R: 40 }, { R: 100 }], l = r > 20 ? L[1] : L[0], c = l.c; if (c && Math.hypot(o.x - c.x, o.z - c.z) + r < l.R) return l.some; l.c = V(o.x, 0, o.z); return l.some = this.items.filter(i => Math.hypot(Math.max(i.box.min.x - o.x, 0, o.x - i.box.max.x), Math.max(i.box.min.z - o.z, 0, o.z - i.box.max.z)) < l.R); }
  bvh(o) { return o.bvh ??= new MeshBVH(o.g ??= this.sheet(o), { indirect: true }); }
  // 가까운 것을 미리 하나씩 준비한다. 만든 것이 있으면 true. ahead: 둥근 것을 이만큼 앞에서 모은다(빨리 날 때)
  near(p, R, ahead) { let best = null, d0 = R; for (const o of R < 20 ? this.by(p, R) : this.items) if (!o.bvh) { const d = o.box.distanceToPoint(p); if (d < d0) { d0 = d; best = o; } } if (best) this.bvh(best); if (this.round) this.balls = this.round(p.x + (ahead?.x ?? 0), p.z + (ahead?.z ?? 0), 34); return !!best; }
  // 공을 막힌 곳 밖으로 밀어낸다. n: 밀린 방향. 밀린 거리를 돌려준다
  push(c, r, n) {
    const { q, sph, c: o } = this; o.copy(c); n?.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      let moved = 0; for (const it of this.by(c, r)) { if (it.box.distanceToPoint(c) >= r) continue; sph.center.copy(c); sph.radius = r; this.bvh(it).shapecast({ intersectsBounds: b => b.intersectsSphere(sph), intersectsTriangle: t => { t.closestPointToPoint(c, q); const d = q.distanceTo(c); if (d >= r || d < 1e-7) return false; q.subVectors(c, q).multiplyScalar(1 / d); const e = r - d; c.addScaledVector(q, e); n?.addScaledVector(q, e); sph.center.copy(c); moved += e; return false; } }); }
      for (const b of this.balls) { const x = (c.x - b[0]) / (b[3] + r), y = (c.y - b[1]) / (b[4] + r), z = (c.z - b[2]) / (b[3] + r), l = Math.hypot(x, y, z); if (l >= 1 || l < 1e-5 || this.under && b[5]) continue; const u = x / (b[3] + r), v = y / (b[4] + r), w = z / (b[3] + r), g = Math.hypot(u, v, w), e = Math.min((1 - l) * l / g, .5); c.x += u / g * e; c.y += v / g * e; c.z += w / g * e; if (n) { n.x += u / g * e; n.y += v / g * e; n.z += w / g * e; } moved += e; }
      if (moved < 1e-4) break;
    }
    if (n && n.lengthSq() > 0) n.normalize(); return o.distanceTo(c);
  }
  // o에서 d(길이 1) 쪽으로 far까지. 맞으면 { d, n, p }, 아니면 null   balls: 둥근 것도 볼지
  ray(o, d, far, balls = true) {
    const hy = this.cell ? Math.hypot(d.x, d.z) : 0; if (far * hy > 18) { const h = this.ray(o, d, 16 / hy, balls); if (h) return h; }      // 가까운 칸부터 본다
    const R = this.ray_, H = this.hit; R.origin.copy(o); R.direction.copy(d); H.d = far; H.ball = false; let ok = false; for (const it of this.by(o, far * Math.hypot(d.x, d.z))) { if (!it.box.containsPoint(o)) { if (!R.intersectBox(it.box, this.q) || this.q.distanceTo(o) > H.d) continue; } const h = this.bvh(it).raycastFirst(R, THREE.DoubleSide, 0, H.d); if (h && h.distance < H.d) { H.d = h.distance; H.n.copy(h.face.normal); if (H.n.dot(d) > 0) H.n.negate(); ok = true; } }
    if (balls) for (const b of this.balls) { if (this.under && b[5]) continue; const x = (o.x - b[0]) / b[3], y = (o.y - b[1]) / b[4], z = (o.z - b[2]) / b[3], u = d.x / b[3], v = d.y / b[4], w = d.z / b[3], A = u * u + v * v + w * w, B = x * u + y * v + z * w, C = x * x + y * y + z * z - 1; if (C < 0) continue; const D = B * B - A * C; if (D < 0) continue; const t = (-B - Math.sqrt(D)) / A; if (t > 0 && t < H.d) { H.d = t; H.n.set((x + u * t) / b[3], (y + v * t) / b[4], (z + w * t) / b[3]).normalize(); H.ball = ok = true; } }
    if (!ok) return null; H.p.copy(o).addScaledVector(d, H.d); return H;
  }
  // 보이는 면만 맞히는 짧은 ray. 틈을 메운 상자와 대신 부딪히는 판은 지나가고, 그 자리의 진짜 도형을 맞힌다. 맞은 데까지의 거리나 null
  see(o, d, far) {
    const R = this.ray_; let m = far, ok = false; R.origin.copy(o); R.direction.copy(d); for (const it of this.by(o, far)) { if (it.ghost || !it.box.containsPoint(o) && (!R.intersectBox(it.box, this.q) || this.q.distanceTo(o) > m)) continue; const h = this.bvh(it).raycastFirst(R, THREE.DoubleSide, 0, m); if (h && h.distance < m) { m = h.distance; ok = true; } }
    const l = this.lookBy ??= { c: V(1e9, 0, 0), some: [] }; if (l.c.distanceTo(o) > 4) { l.c.copy(o); l.some = this.looks.filter(i => i.box.distanceToPoint(o) < 6); }
    for (const it of l.some) { R.origin.copy(o); R.direction.copy(d); if (!it.box.containsPoint(o) && (!R.intersectBox(it.box, this.q) || this.q.distanceTo(o) > m)) continue; R.applyMatrix4(it.I); const k = R.direction.length(); R.direction.divideScalar(k); const h = (it.g.look ??= new MeshBVH(it.g, { indirect: true })).raycastFirst(R, THREE.DoubleSide, 0, m * k); if (h && h.distance / k < m) { m = h.distance / k; ok = true; } }
    return ok ? m : null;
  }
  // 멀리까지 보는 ray. 지나는 칸을 가까운 차례로 늘어놓고, 맞은 데보다 먼 칸은 보지도 준비하지도 않는다. 둥근 것은 빼고 본다
  scan(o, d, far) {
    const R = this.ray_, H = this.hit, L = []; R.origin.copy(o); R.direction.copy(d); for (const it of this.items) { const t = it.box.containsPoint(o) ? 0 : R.intersectBox(it.box, this.q) ? this.q.distanceTo(o) : Infinity; if (t < far) L.push([t, it]); } L.sort((a, b) => a[0] - b[0]);
    H.d = far; H.ball = false; let ok = false; for (const [t, it] of L) { if (t > H.d) break; const h = this.bvh(it).raycastFirst(R, THREE.DoubleSide, 0, H.d); if (h && h.distance < H.d) { H.d = h.distance; H.n.copy(h.face.normal); if (H.n.dot(d) > 0) H.n.negate(); ok = true; } } if (!ok) return null; H.p.copy(o).addScaledVector(d, H.d); return H;
  }
  // (x, y, z)에서 아래로 가장 가까운 바닥의 높이. 없으면 -Infinity. 법선은 this.hit.n
  floor(x, y, z, far = 60, balls = false) { this.c.set(x, y, z); const h = this.ray(this.c, DOWN, far, balls); let g = h ? h.p.y : -Infinity; if (this.ground) { const e = this.ground(x, z); if (e > g + (this.gap ?? 0) && e <= y + .5) { g = e; this.hit.ball = false; this.hit.n.set(this.ground(x - .5, z) - this.ground(x + .5, z), 1, this.ground(x, z - .5) - this.ground(x, z + .5)).normalize(); } } return g; }
}

// ── 바닥에 드리우는 그림자. 해 쪽에서 본 동물의 윤곽을 작은 그림에 그리고, 햇빛이 가는 대로 바닥에 닿는 판에 입힌다. 페이지의 그림자 지도를 읽어 그늘에서는 사라진다
class Shade {
  constructor(size, dark, N = 12) {
    this.size = size; this.N = N; const n = this.N; this.rt = new THREE.WebGLRenderTarget(160, 160, { type: THREE.HalfFloatType }); this.cam = new THREE.OrthographicCamera(-size, size, size, -size, .1, 20); this.cam.layers.set(LAYER);
    const grid = n => { const g = new THREE.PlaneGeometry(1, 1, n, n); g.attributes.position.setUsage(THREE.DynamicDrawUsage); return g; }, U = this.U = { tS: { value: this.rt.texture }, uD: { value: 0 }, uB: { value: 0 }, uW: { value: .004 }, uY: { value: new THREE.Vector4(1, 0, 1, 1) } };
    const make = (n, code) => { const m = new THREE.ShadowMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vS; void main() { vS=uv;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D tS; uniform float uD,uB,uW; uniform vec4 uY; varying vec2 vS; void main() {').replace(/gl_FragColor = vec4\([^;]*;/, code); }; m.customProgramCacheKey = () => code; const o = new THREE.Mesh(grid(n), m); o.receiveShadow = true; o.frustumCulled = false; o.renderOrder = 2.5; return o; };
    this.cast = make(n, 'float a=0.; for(int i=0;i<13;i++){ float r=sqrt(float(i)/13.)*uW, h=float(i)*2.399; a+=texture2D(tS,vS+vec2(cos(h),sin(h))*r).a; } vec2 e=abs(vS-.5)*2.; a=min(a/13.,1.)*smoothstep(1.,.85,max(e.x,e.y)); gl_FragColor=vec4(0.,0.,0.,a*uD*getShadowMask());');
    this.blob = make(6, 'vec2 q=(vS-.5)*2.; q=vec2(q.x*uY.x+q.y*uY.y,q.y*uY.x-q.x*uY.y)/uY.zw; float d=dot(q,q); gl_FragColor=vec4(0.,0.,0.,uB*exp(-d*3.2)*smoothstep(1.,.6,length(vS-.5)*2.));'); this.dark = dark; this.root = new THREE.Group(); this.root.add(this.blob, this.cast); this.u = V(); this.w = V(); this.o = V(); this.s = V(); this.nn = V();
  }
  lay(o, solid, c, dir, size, far, back) {      // 판의 점마다 햇빛 쪽에서 내려가며 바닥을 찾는다
    const p = o.geometry.attributes.position, n = Math.sqrt(p.count) - 1, { u, w, o: q, s } = this; u.set(0, 1, 0); if (Math.abs(dir.y) > .95) u.set(1, 0, 0); u.crossVectors(u, dir).normalize(); w.crossVectors(dir, u); let mid = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { q.copy(c).addScaledVector(u, (i / n - .5) * 2 * size).addScaledVector(w, (j / n - .5) * 2 * size).addScaledVector(dir, -back); let d = far + back; const h = solid.ray(q, dir, d, false); if (h) d = h.d; if (solid.ground && !(h && solid.ground(h.p.x, h.p.z) - h.p.y < (solid.gap ?? 0))) { const g = solid.ground(q.x, q.z), t = (q.y - g) / Math.max(.02, -dir.y); if (t > 0 && t < d) { const y2 = solid.ground(q.x + dir.x * t, q.z + dir.z * t), t2 = (q.y - y2) / Math.max(.02, -dir.y); d = Math.min(d, t2); } } s.copy(q).addScaledVector(dir, d - .012); p.setXYZ(j * (n + 1) + i, s.x, s.y, s.z); if (i === n >> 1 && j === n >> 1) mid = d - back; }
    p.needsUpdate = true; return mid;
  }
  update(C, solid) {
    const { renderer, scene, sun } = C, body = C.body.root, K = C.K, dir = this.s; this.cast.visible = false; const c = this.cc ??= V(); c.copy(C.pos); const wall = C.S.climb; if (wall) c.addScaledVector(wall.n, K.high); else c.y += K.high; const bright = sun.intensity > .02 ? step01(.02, 1, sun.intensity) : 0; dir.copy(sun.target.position).sub(sun.position).normalize(); const D = this.dd ??= V(); D.copy(dir); const high = C.high;
    this.U.uB.value = C.mode === 'fly' ? .55 * step01(1.0, .05, high) : .62 * step01(.8, .05, high) * (wall ? wall.ph === 'up' ? Math.min(1, wall.t * 4) : 0 : 1); this.blob.visible = this.U.uB.value > .01; if (this.blob.visible) { this.lay(this.blob, solid, c, wall ? this.nn.copy(wall.n).negate() : DOWN, K.blob?.[0] ?? .30, wall ? .4 : 2, 0); this.U.uY.value.set(wall ? 0 : Math.cos(C.yaw), wall ? 1 : Math.sin(C.yaw), 1, K.blob?.[1] ?? .55); }
    if (bright <= 0 || D.y > -.04 || high > 45) return; const mid = this.lay(this.cast, solid, c, D, this.size, 60, C.mode === 'fly' && high < .8 ? this.size * 1.4 : 0);      // 낮게 있으면 판의 아래쪽이 땅속에서 시작하지 않게 해 쪽으로 물러나 내려간다
    if (mid > 58) return;
    this.U.uD.value = this.dark * bright * step01(45, 18, mid); this.U.uW.value = clamp(mid * .0095 / (2 * this.size), .004, .12); this.cast.visible = true; if (mid > 3 && (this.skip = !this.skip)) return;      // 멀리 드리운 그림자의 윤곽은 두 번에 한 번만 다시 그린다
    // 윤곽: 판과 같은 방향에서 본다
    const cam = this.cam; cam.position.copy(c).addScaledVector(D, -5); cam.up.copy(this.w); cam.lookAt(c); cam.updateMatrixWorld(); C.lights(true); const to = renderer.getRenderTarget(), need = renderer.shadowMap.needsUpdate, was = [renderer.getClearAlpha(), renderer.getClearColor(COL)], hide = this.root.visible; renderer.shadowMap.needsUpdate = false; this.root.visible = false; C.body.thin?.(true); renderer.setRenderTarget(this.rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(to); renderer.setClearColor(was[1], was[0]); C.body.thin?.(false); this.root.visible = hide; renderer.shadowMap.needsUpdate = need;
  }
}
const COL = new THREE.Color();
const ring = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vS; void main(){ vS=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uA; varying vec2 vS; void main(){ float r=length(vS), w=fwidth(r)*1.2, a=smoothstep(.07+w,.03,abs(r-.80)), b=smoothstep(.17,.05,abs(r-.80)); gl_FragColor=vec4(vec3(a)*1.1,max(a*.75,b*.28)*uA); }' })); m.renderOrder = 9; m.frustumCulled = m.visible = false; return m; };

const CSS = `@layer page{#hero-pad{position:fixed;inset:0;pointer-events:none;display:none;z-index:2;user-select:none;-webkit-user-select:none}body.hero #hero-pad{display:block}body.hero :is(#keys,.hero-btn){display:none}
#hero-tip{position:absolute;padding:8px 12px;border-radius:10px;background:#12151cc7;color:var(--ink);font-size:12px;line-height:1.65;max-width:calc(100vw - 28px);transition:opacity .8s}#hero-tip.off{opacity:0}
#hero-bar{display:none;gap:6px;flex:none}body.hero #hero-bar{display:flex}#hero-help{width:32px;padding:0}body.hero #panel{z-index:3}body.hero:not(.hero-open) #panel{width:min(640px,calc(100vw - 24px));padding:7px 12px}body.hero:not(.hero-open) #panel>:not(:first-child),body.hero:not(.hero-open) #track .marks{display:none}body.hero:not(.hero-open) :is(#play,#style-open){width:auto;min-width:44px;padding:0 9px}@media(min-width:641px){body.hero:not(.hero-open) #panel{width:min(640px,calc(100vw - 308px))}}@media(max-width:700px){body.hero:not(.hero-open) #play{display:none}body.hero #panel .row{gap:6px}#hero-bar{gap:4px}}@media(max-width:640px){body.hero-open #panel .row{flex-wrap:wrap}body.hero-open #track{min-width:150px}body.hero-open #hero-bar{margin-left:auto}}@media(max-height:500px){body.hero-open #hero-tip{opacity:0}}
#hero-pad button{position:absolute;pointer-events:auto;touch-action:none;background:#12151c99;border:1px solid #ffffff55;border-radius:50%;width:60px;height:60px;padding:0;font-size:13px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}#hero-pad button.dn{background:var(--ink);color:#12151c}
#hero-stick{position:absolute;pointer-events:auto;touch-action:none;width:118px;height:118px;border-radius:50%;background:#12151c66;border:1px solid #ffffff55}#hero-stick i{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:#f3efe6cc;box-shadow:0 2px 10px #0006}
#hero-say{position:absolute;left:50%;top:20%;transform:translateX(-50%);padding:7px 14px;border-radius:16px;background:#12151ccc;color:var(--ink);font-size:13px;white-space:nowrap;opacity:0;transition:opacity .25s}#hero-say.on{opacity:1}
#hero-stick,#hero-pad button{display:none}@media(pointer:coarse),(max-width:640px){body:not(.hero-open) :is(#hero-stick,#hero-pad button){display:block}#hero-say{top:36%}}
.hero-btn.up{position:absolute;right:0;top:-40px;background:var(--panel)}@media(max-width:1000px){.hero-btn{position:absolute;right:0;top:-40px;background:var(--panel)}}}`;      // 좁은 화면에서는 단추를 조작판 위에 띄워 조작판의 높이를 바꾸지 않는다
const el = (t, id, up) => { const e = document.createElement(t); if (id) e.id = id; up.append(e); return e; };

export class Character {
  constructor({ start, ...o }) {
    Object.assign(this, { fall: -Infinity, emit: '' }, o); this.from = start; this.K = o.Hero.KIND; this.mode = this.K.mode; this.solid = new Solid(o.solid); this.on = false; this.eyes = false; this.fov = this.K.fov; this.pos = V(); this.vel = V(); this.yaw = 0; this.high = 0; this.t = 0; this.S = {}; this.I = { x: 0, y: 0, up: false, down: false, run: false }; this.held = new Set(); this.st = { x: 0, y: 0 }; this.pad = {}; this.cam = { yaw: 0, pitch: 0, oy: 0, op: 0, idle: 9, dist: this.K.dist, free: this.K.dist, at: V(), look: V(), roll: 0, zoom: 1 }; this.body = new o.Hero(o.std, { emit: o.emit ?? '' });
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); const b = document.createElement('button'); b.className = o.float ? 'hero-btn up' : 'hero-btn'; b.textContent = o.label; b.setAttribute('aria-pressed', false); b.title = `${this.K.name}의 몸으로 돌아다니기. 다시 누르거나 Esc를 누르면 돌아온다`; b.onclick = () => { b.blur(); this.on ? this.stop() : this.start(); }; document.querySelector(o.box).append(b); this.button = b; const c = new URLSearchParams(location.search).get('ch'); this.want = c && c !== '0' ? c : null; this.keys();
  }
  // ── 준비: 첫 화면이 나온 뒤 조금씩. 끝나기 전에 단추를 누르면 끝나는 대로 켠다
  prepare(rush) {
    if (rush) this.rush = true; return this.ready ??= (async () => {
      const go = async g => { let t = performance.now(); for (const _ of g) if (performance.now() - t > (this.rush ? 24 : 5)) { await pause(this.rush ? 1 : 12); t = performance.now(); } };
      await go(this.body.build()); await go(this.solid.load()); this.body.root.traverse(o => { o.layers.enable(LAYER); }); this.shade = new Shade(this.K.cast ?? .5, this.K.shade, this.K.grid); this.body.root.visible = this.shade.root.visible = false; const more = this.mode === 'fly' ? [this.mark = ring()] : []; this.scene.add(this.body.root, this.shade.root, ...more);
      const r = this.renderer, T = [this.comp.renderTarget1, this.comp.renderTarget2]; for (const o of [this.body.root, this.shade.root, ...more]) { const to = r.getRenderTarget(); r.setRenderTarget(T[0]); const p = r.compileAsync(o, this.camera, this.scene); r.setRenderTarget(to); await p; await pause(20); }
      for (const g of [this.shade.root, ...more]) g.traverse(o => { if (o.isMesh) o.layers.enable(LAYER); });      // 작은 그림에 한 번 그려 두면 처음 보일 때 멈추지 않는다
      for (const rt of new Set(T)) { const t = rt.clone(); t.setSize(4, 4); const cam = this.camera.clone(false); cam.layers.set(LAYER); cam.position.set(0, 0, 3); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld(); const to = r.getRenderTarget(), need = r.shadowMap.needsUpdate; this.lights(true); r.shadowMap.needsUpdate = false; for (const g of [this.body.root, this.shade.root, ...more]) { g.visible = true; r.setRenderTarget(t); r.render(this.scene, cam); g.visible = false; await pause(16); } r.setRenderTarget(to); r.shadowMap.needsUpdate = need; t.dispose(); }
      for (const g of [this.shade.root, ...more]) g.traverse(o => { if (o.isMesh) o.layers.disable(LAYER); }); if (this.rush || !this.here(this.camera.clone(false))) this.pos.set(...this.from().at); for (let i = 0; i < 60 && this.solid.near(this.pos, 150); i++) await pause(this.rush ? 1 : 16); this.done = true;
    })();
  }
  lights(on) { this.scene.traverseVisible(o => { if (o.isLight) o.layers.enable(LAYER); }); }
  async start(eyes = false) {
    if (this.on || this.busy) return; if (!this.done) { this.busy = true; const t = this.button.textContent; this.button.textContent = '준비 중'; await this.prepare(true); this.button.textContent = t; this.busy = false; }
    const { camera: c, ctl } = this, was = c.clone(false); this.onStart?.(); this.back = { p: c.position.clone(), t: ctl.target.clone(), near: c.near, fov: c.fov, auto: ctl.autoRotate, min: ctl.minDistance, max: ctl.maxDistance }; { const y = c.view?.offsetY ?? 0, h = document.getElementById('panel').offsetHeight; Object.assign(this.back, { y, h, k: y / (h || 1) }); this.cam.sink = y; } ctl.enabled = false; const s = this.here(was) ?? this.first(); this.yaw = s.yaw ?? 0; this.vel.set(0, 0, 0); this.S = {}; this.safe = []; for (const k in this.st) this.st[k] = 0; this.held.clear(); this.pad = {}; this.eyes = eyes; if (s.perch) this.S.perch = this.mode === 'fly'; if (this.mode === 'fly' && !s.perch) { this.S.speed = this.K.speed?.[0] ?? 8; this.S.under = !!s.under; this.S.wait = s.at ? 0 : 2; }
    Object.assign(this.cam, { yaw: this.yaw, pitch: 0, oy: 0, op: s.op ?? 0, idle: s.at ? 9 : 0, free: this.K.dist, roll: 0, zoom: 1, first: true, glide: s.at ? null : { p: was.position, q: was.quaternion, fov: was.fov, t: 0, T: 0 } }); this.on = true; this.body.root.visible = this.shade.root.visible = true; this.body.reset?.(); this.button.setAttribute('aria-pressed', true); document.body.classList.add('hero'); this.ui(); this.moreBtn.textContent = '더 보기'; this.moreBtn.setAttribute('aria-expanded', false); this.hint(true, 6); this.update(1 / 60);
  }
  // 지금 보는 화면에서 시작한다. was: 켜기 전의 카메라. 새는 카메라 바로 앞의 빈 공중, 걷는 동물은 화면 가운데가 가리키는 바닥에 둔다. 마땅한 데가 없으면 null
  here(was) {
    const dir = was.getWorldDirection(V()), p = this.pos, up = V(0, 1, 0).applyQuaternion(was.quaternion), yaw = Math.hypot(dir.x, dir.z) > .05 ? Math.atan2(-dir.z, dir.x) : Math.atan2(-up.z, up.x); if (!this.spotFrom(was, dir)) return null;
    this.solid.near(p, 60); return { yaw, op: this.mode === 'fly' ? clamp(-Math.asin(clamp(dir.y, -1, 1)) - this.K.tilt, -1, 1.35) : 0, under: this.mode === 'fly' && !!this.solid.round && !open(this, p) };
  }
  // here의 자리 찾기. this.pos에 놓고 true
  spotFrom(was, dir) { return this.mode === 'fly' ? this.air(was.position, dir) : this.floorOf(was, dir); }
  air(c, dir) {
    const S = this.solid, L = this.limit, p = this.pos, K = this.K, flat = V(dir.x, 0, dir.z).normalize(); let t0 = K.dist;
    if (L && (Math.max(L[0] - c.x, c.x - L[1], L[2] - c.z, c.z - L[3]) > 120 || c.y > L[4] - 5)) { const lo = [L[0] + 40, -1e9, L[2] + 40], hi = [L[1] - 40, L[4] - 15, L[3] - 40], o = c.toArray(), d = dir.toArray(); let a = 0, b = 1e9; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) return false; continue; } const u = (lo[i] - o[i]) / d[i], v = (hi[i] - o[i]) / d[i]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } if (a > b) return false; if (a > 0) t0 = a + 2; }      // 나는 범위 밖에서 보고 있으면 보는 쪽으로 당긴다
    for (const ahead of [6, 0]) for (const k of [0, 2, 4, 7, 11, 16, 24, 36]) { P0.copy(c).addScaledVector(dir, t0 + k); S.near(P0, 60); const shut = t0 < 9 && S.ray(c, dir, t0 + k + .3, false); if (shut) P0.copy(c);      // 앞이 막혔으면 카메라 위의 빈 데를 본다
      for (const h of [0, .8, 1.6, 3, 5, 8, 12]) { p.set(P0.x, P0.y - K.look + h, P0.z); const g = S.ground?.(p.x, p.z) ?? -Infinity; if (p.y < g + 1 || p.y - Math.max(g, S.floor(p.x, p.y + .2, p.z, 60)) < 1 || S.push(P1.copy(p), .6) > .01 || ahead && S.ray(P1.copy(p), flat, ahead, true)) continue; if (h && S.ray(P1.copy(p), Y, 40, false)) continue; return true; } if (shut) break; } return false;
  }
  // 화면의 점(x, y는 -1~1)이 가리키는 곳
  pick(was, x, y, far = 2500) {
    const o = was.position, d = P2.set(x, y, .5).unproject(was).sub(o).normalize().clone(), S = this.solid, h = S.scan(o, d, far), g = h ? h.d : far;
    if (S.ground) for (let u = 0, e; u < g; u += Math.max(1.2, e * .5)) { e = o.y + d.y * u - S.ground(o.x + d.x * u, o.z + d.z * u); if (e < 0) return { p: V(o.x + d.x * u, S.ground(o.x + d.x * u, o.z + d.z * u), o.z + d.z * u), n: Y }; } return h && { p: h.p.clone(), n: h.n.clone() };
  }
  // 설 수 있는 바닥이면 그 높이, 아니면 null
  stand(x, y, z) {
    const S = this.solid, L = this.limit; if (L && (x < L[0] + .6 || x > L[1] - .6 || z < L[2] + .6 || z > L[3] - .6)) return null; P0.set(x, y, z); S.near(P0, 0); const g = S.floor(x, y + .3, z, 2.5); if (g < -1e8 || S.hit.n.y < .6 || this.ban?.(x, z, g) || this.off?.(x, g, z)) return null; if (S.ray(P1.set(x, g + .03, z), Y, .5, false) || S.push(P1.set(x, g + .24, z), .19) > .01) return null;
    let n = 0; for (let i = 0; i < 8; i++) { const c = Math.cos(i * TAU / 8), k = Math.sin(i * TAU / 8), e = S.floor(x + c * .5, g + .32, z + k * .5, .8); if (e > -1e8 && Math.abs(e - g) < .3 && !this.ban?.(x + c * .5, z + k * .5, e) && !S.ray(P1.set(x, g + .22, z), P2.set(c, 0, k), .6, true)) n++; } return n > 2 ? g : null;
  }
  floorOf(was, dir) {
    const S = this.solid, p = this.pos, o = was.position; S.near(o, 0); const foot = S.floor(o.x, o.y + .1, o.z, 4), low = o.y - foot < 3.4 && dir.y > -.6, seen = q => { const v = P2.copy(q).project(was); return v.z < 1 && Math.abs(v.x) < .97 && Math.abs(v.y) < .97; }, set = (x, y, z) => { const g = this.stand(x, y, z); if (g === null) return false; p.set(x, g, z); return true; };
    const tryAt = (x, y, wall) => { const h = this.pick(was, x, y); if (!h) return false; if (h.n.y > .6 && (wall || Math.abs(h.p.y - foot) < .45)) return set(h.p.x, h.p.y, h.p.z); if (!wall) return false; const l = Math.hypot(h.n.x, h.n.z) || 1; for (const r of [.5, .9]) { const X = h.p.x + h.n.x / l * r, Z = h.p.z + h.n.z / l * r, g = S.floor(X, h.p.y + .1, Z, 60); if (g > -1e8 && seen(P1.set(X, g + .1, Z)) && set(X, g, Z)) return true; } return false; };
    if (low) for (const y of [-.78, -.6, -.9, -.4]) for (const x of [0, .2, -.2]) if (tryAt(x, y)) return true;      // 눈높이로 서 있으면 몇 걸음 앞의 바닥
    if (tryAt(0, 0, true)) return true; const G = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) G.push([i * .23, j * .23]); G.sort((a, b) => Math.hypot(a[0], a[1] + .1) - Math.hypot(b[0], b[1] + .1)); for (const [x, y] of G) if (tryAt(x, y, true)) return true;
    if (low) { const l = Math.hypot(dir.x, dir.z) || 1; for (const r of [2.4, 1.6, 1, .5, 0]) { const X = o.x + dir.x / l * r, Z = o.z + dir.z / l * r; if (r && S.ray(o, P1.set(dir.x / l, 0, dir.z / l), r + .2, false)) continue; const g = S.floor(X, o.y, Z, 5); if (g > -1e8 && set(X, g, Z)) return true; } } return false;
  }
  // 켜기 전의 화면에서 따라가는 화면으로 짧게 옮겨 간다. 사이에 벽이 있으면 돌아가는 길(m)로 가고, 그것도 막혔으면 벽을 지난 데서 시작한다
  settle(dt) {
    const c = this.camera, G = this.cam.glide, S = this.solid; if (!G.T) {
      const a = G.p.clone(), b = c.position.clone(), clear = (p, q) => { const l = T2.subVectors(q, p).length(); return l < .3 || !S.ray(T3.copy(p), T2.multiplyScalar(1 / l), l, false); }, k = a.clone().sub(this.pos), l = k.length(); k.multiplyScalar(1 / (l || 1)); this.fov = G.fov;
      if (!clear(b, a)) { const bow = m => { let p = a; for (let i = 1; i < 11; i++) { const u = i / 10, q = V().lerpVectors(a, m, u).lerp(V().lerpVectors(m, b, u), u); if (!clear(p, q)) return false; p = q; } return true; }; G.m = [[2, .5], [2, 2.5], [5, 6], [8, 14], [12, 30]].filter(([r]) => r < l * .8).map(([r, h]) => k.clone().multiplyScalar(r).add(this.pos).setY(this.pos.y + k.y * r + h)).find(bow); if (!G.m) { const h = S.ray(b, T2.subVectors(a, b).normalize(), a.distanceTo(b), false); if (h) G.p.copy(b).addScaledVector(T2, Math.max(0, h.d - .4)); } }
      G.T = clamp(.45 + G.p.distanceTo(b) / 90, .5, 1.5); }
    G.t += dt; const u = step01(0, 1, G.t / G.T); if (G.m) { T2.lerpVectors(G.p, G.m, u); c.position.lerpVectors(G.m, c.position, u).lerpVectors(T2, c.position, u); } else c.position.lerpVectors(G.p, c.position, u); Q9.copy(c.quaternion); c.quaternion.copy(G.q).slerp(Q9, u); c.updateMatrixWorld(); if (u >= 1) this.cam.glide = null;
  }
  // 처음 자리에 놓는다. 적힌 높이가 땅이나 바닥판 밑이면 그 위로 올린다
  first() { const s = this.from(), p = this.pos.set(...s.at), S = this.solid; S.near(p, 40); if (this.mode !== 'walk' && !s.perch) return s; const u = p.y + .3, e = S.ground?.(p.x, p.z) ?? -Infinity; let g = -Infinity; for (const y of [u, u + .8, u + 1.6, u + 3]) { g = S.floor(p.x, y, p.z, 80); if (g > e - .3 && g > -1e9 && !S.ray(P1.set(p.x, g + .02, p.z), Y, .34, false)) break; } if (g > -1e9) p.y = g; return s; }
  // 원래 시점으로 돌아간다. leave()는 돌아가지 않고 끄기만 한다(시점 단추를 눌렀을 때)
  stop() { if (!this.on) return; const { camera: c, ctl, back: b } = this; this.leave(); c.position.copy(b.p); ctl.target.copy(b.t); c.lookAt(b.t); this.onStop?.(); }
  leave() { if (!this.on) return; this.on = false; const { camera: c, ctl, back: b } = this; this.body.root.visible = this.shade.root.visible = false; if (this.mark) this.mark.visible = false; this.perch?.hold(null, 0); c.near = b.near; c.fov = b.fov; c.up.set(0, 1, 0); document.body.classList.remove('hero', 'hero-open'); this.bar.remove(); if (c.view) { const h = document.getElementById('panel').offsetHeight; c.view.offsetY = h === b.h ? b.y : b.k * h; } c.updateProjectionMatrix(); ctl.enabled = true; ctl.autoRotate = b.auto; ctl.minDistance = b.min; ctl.maxDistance = b.max; this.button.setAttribute('aria-pressed', false); this.held.clear(); }

  // ── 조작. 켰을 때만 페이지의 키보다 먼저 받는다
  keys() {
    const M = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', Space: 'up', KeyE: 'up', KeyQ: 'down', KeyC: 'down', KeyV: 'eye', KeyH: 'help', Escape: 'esc' };
    addEventListener('keydown', e => { if (!this.on || e.metaKey || e.ctrlKey || e.altKey) return; this.run = e.shiftKey; const k = M[e.code]; if (!k) return; const t = e.target.tagName; if (k === 'esc' && e.target.closest?.('#styles.open')) return; if (t === 'SELECT' || t === 'INPUT' && e.code.startsWith('Arrow')) return; e.preventDefault(); e.stopImmediatePropagation(); if (k === 'esc') return this.stop(); if (k === 'eye') { if (!e.repeat) this.look(); return; } if (k === 'help') { if (!e.repeat) this.hint(!this.tipOn, 10); return; } if (k === 'up' && !e.repeat) this.tap = true; this.held.add(k); }, true);
    addEventListener('keyup', e => { this.run = e.shiftKey; const k = M[e.code]; if (!k) return; this.held.delete(k); if (this.on && e.code === 'Space') { e.preventDefault(); } }, true); addEventListener('blur', () => { this.held.clear(); this.run = false; });
    const c = this.renderer.domElement, C = this.cam, P = new Map(); let gap = 0; c.addEventListener('pointerdown', e => { if (this.on) { P.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; if (e.pointerType === 'touch') this.fold(); } }); addEventListener('pointerup', e => P.delete(e.pointerId)); addEventListener('pointercancel', e => P.delete(e.pointerId));
    addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p || !this.on) return; const x = e.clientX - p[0], y = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (P.size > 1) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) C.zoom = clamp(C.zoom * gap / d, .55, 2.6); gap = d; return; } C.oy -= x * .0052 * (this.eyes ? -.7 : 1); C.op = clamp(C.op + y * .0038 * (this.eyes ? -.7 : 1), -1.0, 1.25); C.idle = 0; C.drag = true; }); addEventListener('pointerup', () => { if (!P.size) C.drag = false; });
    c.addEventListener('wheel', e => { if (!this.on) return; e.preventDefault(); C.zoom = clamp(C.zoom * Math.exp(e.deltaY * .0012), .55, 2.6); }, { passive: false });
  }
  look() { this.eyes = !this.eyes; this.cam.first = true; this.cam.oy = this.cam.op = 0; this.eyeBtn?.classList.toggle('dn', this.eyes); }
  ui() {
    if (this.box_) { this.row.append(this.bar); this.place(); return; } const box = this.box_ = el('div', 'hero-pad', document.body), st = el('div', 'hero-stick', box), k = el('i', '', st), fly = this.mode === 'fly'; let id = null;
    const move = e => { const r = st.getBoundingClientRect(), x = (e.clientX - r.left - 59) / 48, y = (e.clientY - r.top - 59) / 48, l = Math.max(1, Math.hypot(x, y)); this.st.x = x / l; this.st.y = -y / l; k.style.transform = `translate(${x / l * 38}px,${y / l * 38}px)`; }; st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); move(e); e.preventDefault(); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; this.st.x = this.st.y = 0; k.style.transform = ''; });
    const hold = (t, key) => { const b = el('button', '', box); b.textContent = t; b.type = 'button'; b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('dn'); this.pad[key] = true; if (key === 'up') this.tap = true; b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { b.classList.remove('dn'); this.pad[key] = false; }); return b; }; this.pads = [hold(fly ? '오르기' : '뛰기', 'up'), hold(fly ? '내려가기' : '앉기', 'down')]; const e = this.eyeBtn = el('button', '', box); e.type = 'button'; e.textContent = '눈'; e.title = '동물의 눈으로 보기'; e.onclick = () => this.look(); this.pads.push(e);
    const touch = matchMedia('(pointer:coarse)').matches, tip = this.tip = el('div', 'hero-tip', box); tip.innerHTML = touch ? fly ? '왼쪽 원을 밀어 날기 · 끝까지 밀면 빠르게<br>' + (this.K.stoop ? '끝까지 민 채 내려가기를 누르면 내리꽂기<br>' : '') + '내려가기를 누르고 있으면 내려앉기<br>화면을 끌면 둘러보기' : '왼쪽 원을 밀어 걷기 · 끝까지 밀면 달리기<br>' + (this.climb ? '벽 앞에서 계속 밀면 지붕까지 오르기<br>' : '') + '화면을 끌면 둘러보기'
      : fly ? 'W 날갯짓 · A D 방향 · S 제자리 날기<br>Space 오르기 · Shift 빠르게 · V 새의 눈<br>' + (this.K.stoop ? 'Shift+Q 내리꽂기 · ' : '') + 'Q를 누르고 있으면 내려앉기<br>앉아서 W 깡충 뛰기 · Space 날아오르기<br>끌면 둘러보기 · H 이 안내 · Esc 나가기' : 'W A S D 걷기 · Shift 달리기 · Space 뛰어오르기<br>C 앉기 · V 고양이의 눈 · 끌면 둘러보기<br>' + (this.climb ? '벽 앞에서 계속 밀면 지붕까지 오르기<br>' : '') + 'H 이 안내 · Esc 나가기';
    // 조작판은 첫 줄(시각과 화풍)만 남기고 접는다. 그 끝에 안내, 펴기, 나가기 단추를 둔다. 끄면 뺀다(줄에 든 것의 수에 따라 모양이 바뀌는 화면이 있다)
    const panel = document.getElementById('panel'), bar = this.bar = el('div', 'hero-bar', this.row = panel.querySelector('.row') ?? panel), add = (t, id, title, f) => { const b = el('button', id, bar); b.type = 'button'; b.textContent = t; b.title = title; b.onclick = () => { b.blur(); f(); }; return b; };
    this.helpBtn = add('?', 'hero-help', '조작 안내(H)', () => this.hint(!this.tipOn, 10)); this.helpBtn.setAttribute('aria-label', '조작 안내'); this.moreBtn = add('더 보기', 'hero-more', '시점과 그 밖의 단추를 모두 편다', () => this.fold(document.body.classList.contains('hero-open'))); this.moreBtn.setAttribute('aria-expanded', false); add('나가기', 'hero-exit', '켜기 전의 화면으로 돌아간다(Esc)', () => this.stop()); addEventListener('resize', () => this.on && this.place()); this.place();
  }
  // 넓은 화면에서는 접은 조작판의 양옆에, 좁은 화면에서는 그 위에 조이스틱과 단추를 놓는다
  place() {
    const h = document.getElementById('panel').offsetHeight, y = innerWidth > 640 ? 14 : h + 22, s = document.getElementById('hero-stick').style; s.left = '14px'; s.bottom = y + 'px'; const P = [[14, 0], [82, 0], [14, 68]]; this.pads.forEach((b, i) => { b.style.right = P[i][0] + 'px'; b.style.bottom = y + P[i][1] + 'px'; });
    const c = document.getElementById('clock').getBoundingClientRect(); this.tip.style.left = Math.min(c.left, 28) + 'px'; this.tip.style.top = c.bottom + 10 + 'px'; this.sink = this.back.k * h + Math.max(0, h - innerHeight * .35) * .4;      // 펴서 낮은 화면을 많이 가리면 몸을 더 올린다
  }
  // 조작판을 접거나(true) 편다
  fold(shut = true) { const b = document.body.classList; if (!this.on || shut !== b.contains('hero-open')) return; b.toggle('hero-open', !shut); this.moreBtn.textContent = shut ? '더 보기' : '접기'; this.moreBtn.setAttribute('aria-expanded', !shut); this.place(); }
  // 조작 안내를 보이거나 감춘다. 움직인 시간이 secs초를 넘으면 스스로 사라진다
  hint(on, secs) { this.tipOn = on; this.told = secs; this.tip.classList.toggle('off', !on); this.tip.setAttribute('aria-hidden', !on); this.helpBtn.setAttribute('aria-pressed', on); }
  input() { const I = this.I, h = this.held, k = (a, b) => (h.has(a) ? 1 : 0) - (h.has(b) ? 1 : 0), s = this.st, l = Math.hypot(s.x, s.y); I.x = clamp(k('d', 'a') + (Math.abs(s.x) > .12 ? s.x : 0), -1, 1); I.y = clamp(k('w', 's') + (Math.abs(s.y) > .12 ? s.y : 0), -1, 1); I.up = h.has('up') || !!this.pad.up; I.down = h.has('down') || !!this.pad.down; I.run = !!this.run || l > .93 && s.y > .5; I.tap = !!this.tap; this.tap = false; return I; }

  update(dt) { const I = this.input(); if (this.tipOn && (I.x || I.y || I.up || I.down) && (this.told -= dt) < 0) this.hint(false); this.step(dt, I); const w = !!this.S.climb; if (this.pads && w !== !!this.wallOn) { this.wallOn = w; this.pads[1].textContent = w ? '놓기' : this.mode === 'fly' ? '내려가기' : '앉기'; } this.film(dt); this.shade.update(this, this.solid); }
  // 내려앉을 자리의 옅은 고리. g: 자리 { x, y, z, n }. 없으면 사라진다
  sign(g, dt) { const m = this.mark; if (!m) return; const u = m.material.uniforms.uA; if (g) { m.userData.g = g; const d = this.pos.distanceTo(L0.set(g.x, g.y, g.z)); u.value = damp(u.value, step01(.15, 1.6, d), dt, .12); m.position.set(g.x, g.y + (g.tree ? .01 : .03), g.z); m.quaternion.setFromUnitVectors(Y, g.n ?? Y); m.scale.setScalar(.22 + .03 * Math.min(20, d)); } else u.value = damp(u.value, 0, dt, .10); m.visible = u.value > .01; }
  // 한 걸음. 그리지 않고 이것만 되풀이해 시험할 수 있다
  step(dt, I) { this.t += dt; this.tick = (this.tick ?? 0) + 1; if (this.mode === 'walk' && !this.eyes) this.steer(I); this.solid.near(this.pos, this.tick % 6 ? 0 : this.mode === 'fly' ? 400 : 60, this.S.stoop && LK.copy(this.vel)); (this.mode === 'fly' ? fly : walk)(this, I, dt); const b = this.body.root; b.position.copy(this.pos); if (this.mode === 'fly') b.position.y += this.K.high + (this.S.perch ? this.S.dip ?? 0 : 0); this.ctl.target.copy(this.pos); }

  // ── 카메라: 뒤에서 따라가거나 동물의 눈으로 본다
  film(dt) {
    const c = this.camera, C = this.cam, K = this.K, S = this.S, fly = this.mode === 'fly', moving = Math.hypot(this.vel.x, this.vel.z) > .15, calm = matchMedia('(prefers-reduced-motion:reduce)').matches; C.idle += C.drag ? 0 : dt; if (C.first) { C.at.copy(this.pos); C.yaw = this.yaw; C.roll = 0; C.free = K.dist * C.zoom; }
    if (fly || this.eyes) { C.yaw += wrap(this.yaw - C.yaw) * (1 - Math.exp(-dt / (this.eyes ? .09 : .26))); if (moving && C.idle > 1.2 || this.eyes && moving && C.idle > .5) { const k = Math.exp(-dt / .7); C.oy *= k; C.op *= k; } } else { C.yaw += C.oy; C.oy = 0; if (moving && C.idle > 1.5) { const d = wrap(this.yaw - C.yaw), k = Math.abs(d) > 2.4 ? 0 : .55; C.yaw += clamp(d, -1.2, 1.2) * k * dt; C.op *= Math.exp(-dt / 3); } }
    const want = this.eyes ? (fly ? 58 : 62) : K.fov + (fly ? 8 * step01(14, 34, S.stoop?.v ?? S.speed ?? 0) : 0), tall = innerWidth < innerHeight ? 12 : 0; this.fov = C.first && !C.glide ? want + tall : damp(C.first ? C.glide.fov : this.fov, want + tall, dt, .5); if (Math.abs(c.fov - this.fov) > .01) c.fov = this.fov;
    const pitch = fly ? S.stoop ? S.stoop.g : clamp((this.vel.y ?? 0) * .028, -.5, .4) : 0; C.pitch = C.first ? pitch : damp(C.pitch, pitch, dt, .35); const yaw = C.yaw + C.oy; this.body.root.visible = !this.eyes;
    if (this.eyes) {
      const e = this.body.eye(E); this.toWorld(e); if (C.first) C.at.copy(e); C.at.x = damp(C.at.x, e.x, dt, .02); C.at.z = damp(C.at.z, e.z, dt, .02); C.at.addScaledVector(this.vel, dt * .0); C.at.y = damp(C.at.y, e.y, dt, fly ? .05 : .12); const far = C.at.distanceTo(e); if (far > .12) C.at.lerp(e, 1 - .12 / far); this.peek(C.at, fly ? Math.max(K.high, .12) : .18, fly ? .20 : .05);
      this.veil = S.perch ? 0 : .9; const a = clamp(C.pitch * .8 - C.op * 1 - (fly ? .10 : S.climb ? -.9 : .02), -1.35, 1.35); c.position.copy(C.at); LK.set(Math.cos(yaw) * Math.cos(a), Math.sin(a), -Math.sin(yaw) * Math.cos(a)).add(c.position); C.roll = damp(C.roll, fly && !calm ? (S.bank ?? 0) * .30 : 0, dt, .2);
    } else {
      // 몸을 조금 늦게 따라간다. 높이는 더 천천히 따라가 계단에서 덜컥거리지 않는다
      const hgt = K.look ?? .1, k = 1 - Math.exp(-dt / (fly ? .05 : .07)); if (S.climb && !C.first) { C.at.x += this.pos.x - C.pp.x; C.at.z += this.pos.z - C.pp.z; } else C.at.addScaledVector(this.vel, dt); (C.pp ??= V()).copy(this.pos); C.at.x += (this.pos.x - C.at.x) * k; C.at.z += (this.pos.z - C.at.z) * k; if (!fly) { C.vy = C.first ? 0 : damp(C.vy, clamp((this.pos.y - C.py) / Math.max(dt, .001), -6, 6), dt, .14); C.py = this.pos.y; C.at.y += (C.vy - this.vel.y) * dt; } C.at.y += (this.pos.y - C.at.y) * (1 - Math.exp(-dt / (fly ? .06 : .16))); if (!fly) C.at.y = clamp(C.at.y, this.pos.y - .12, this.pos.y + .02 + .3 * C.free); if (C.at.distanceTo(this.pos) > .6) C.at.lerp(this.pos, 1 - .6 / C.at.distanceTo(this.pos));
      const to = S.land?.to, dip = fly && !S.perch ? Math.max(to ? .62 * Math.atan2(this.pos.y - to.y, Math.hypot(to.x - this.pos.x, to.z - this.pos.z) + .8) : 0, -(S.pitch ?? 0) * 1.1, S.stoop ? -S.stoop.g * 1.12 : 0, 0) : 0; C.dip = C.first ? dip : damp(C.dip, dip, dt, S.stoop && !S.stoop.out ? .17 : .3);      // 내려갈 때는 위로 올라가, 배가 아니라 등과 내려앉을 곳이 보이게 한다
      const a = clamp((K.tilt ?? .20) + C.op - Math.max(0, C.pitch) * .55 + C.dip, -1.0, 1.35), dist = K.dist * C.zoom * (fly ? (1 + .35 * step01(10, 34, S.speed ?? 0)) * (C.near_ = C.first ? 1 : damp(C.near_ ?? 1, S.stoop && !S.stoop.out ? .72 : 1, dt, .35)) * (1 - .5 * (C.leaf = C.first ? 0 : damp(C.leaf ?? 0, S.land?.under && S.land.high > 2.5 ? 1 : 0, dt, .22))) : 1 + .25 * (C.wall ?? 0)); LK.copy(C.at); LK.y += hgt; if (S.climb) { C.wn ??= V(); (C.wall ?? 0) < .02 ? C.wn.copy(S.climb.n) : C.wn.lerp(S.climb.n, 1 - Math.exp(-dt / .15)); } C.wall = C.first ? 0 : damp(C.wall ?? 0, S.climb ? 1 : 0, dt, .18); if (C.wall > .001) LK.addScaledVector(C.wn, C.wall * .17).y -= C.wall * .10; B.set(-Math.cos(yaw) * Math.cos(a), Math.sin(a), Math.sin(yaw) * Math.cos(a)); C.roll = damp(C.roll, fly && !calm ? (S.bank ?? 0) * .10 : 0, dt, .3);
      // 사이에 벽이 있으면 당긴다(지나가는 사람과 나무줄기에는 당기지 않는다). 네 귀퉁이까지 보아 모서리가 화면을 가리지 않게 한다
      let face = yaw, p = a; if (!fly) { this.peek(LK, .18, .05); this.dodge(dt, yaw, a, dist); face += C.side; p = Math.min(1.45, a + C.lift); } B.set(-Math.cos(face) * Math.cos(p), Math.sin(p), Math.sin(face) * Math.cos(p));
      const see = (d, far, gap) => { const h = this.solid.ray(LK, d, far, fly); return h ? fly ? Math.max(.12, h.d - gap) : Math.max(h.d * .5, h.d - gap) : Infinity; }, hd = see(B, dist + .25, fly ? .22 : .10);
      R1.set(Math.sin(face), 0, Math.cos(face)); const beside = w => { let f = Math.min(dist, hd); for (const s of [-w, w]) { T1.copy(B).multiplyScalar(dist).addScaledVector(R1, s * dist); const l = T1.length(); f = Math.min(f, see(T1.multiplyScalar(1 / l), l, .12)); } return f; }; let free = beside(.16); if (!fly && free < .5) free = Math.max(free, Math.min(.5, beside(.05))); C.free = C.first ? free : free < C.free ? damp(C.free, free, dt, .045) : damp(C.free, free, dt, C.gone ? .12 : .55); if (C.free > hd) C.free = hd;      // 좁은 틈에서는 양옆이 화면에 들어와도 몸이 보이는 쪽이 낫다
      this.veil = fly ? C.free * (S.perch ? .6 : 1) + (C.veil = damp(C.veil ?? 0, S.perch ? 0 : S.land || S.under ? 1.7 : .4, dt, .25)) : 0;
      c.position.copy(LK).addScaledVector(B, C.free); const g = this.solid.ground?.(c.position.x, c.position.z); const lo = g + (fly ? .25 : .06); if (g !== undefined && c.position.y < lo) c.position.y = lo; this.body.root.visible = fly ? C.free > .3 : !this.within(c.position, K.hide); C.gone = !fly && !this.body.root.visible;
    }
    c.up.set(0, 1, 0); if (Math.abs(C.roll) > 1e-4) { T1.subVectors(LK, c.position).normalize(); c.up.applyAxisAngle(T1, C.roll); } c.lookAt(LK); c.near = this.eyes ? (fly && !this.tight(c, .24) ? .12 : .03) : fly ? S.perch ? .08 : .20 : clamp(C.free * .15, .03, .12); if (c.view) c.view.offsetY = C.sink = damp(C.sink ?? c.view.offsetY, this.sink ?? c.view.offsetY, dt, .2); c.updateProjectionMatrix(); c.updateMatrixWorld(); C.first = false; if (C.glide) this.settle(dt);
  }
  // 걷는 동물의 뒤가 막혔을 때 카메라를 둘 자리를 고른다. 위로 들거나(C.lift) 옆으로 돌려(C.side), 멀리서 볼 수 있으면서 덜 옮기는 쪽으로 간다
  dodge(dt, yaw, a, dist) {
    const C = this.cam, S = this.solid, up = !!this.S.climb; if (C.first) { C.side = C.lift = 0; C.to = null; C.see = C.hold = 0; } C.see -= dt; C.hold -= dt;
    if (C.see <= 0 || C.gone && !C.lost) {
      C.see = .05; const m = Math.min(.25, S.ray(LK, T2.copy(this.vel).normalize(), .4, false)?.d ?? 1), next = this.vel.lengthSq() > .1 && m === .25 ? N2.copy(LK).addScaledVector(this.vel, .25) : null;
      const at = (o, y, p, far) => { const h = S.ray(o, T1.set(-Math.cos(y) * Math.cos(p), Math.sin(p), Math.sin(y) * Math.cos(p)), far, false); return h ? h.d : far; }, one = (y, p) => Math.min(at(LK, y, p, dist + .1), next ? at(next, y, p, dist + .1) : 9), wide = (y, p) => { const o = one(y, p), w = e => Math.min(o, at(LK, y, p - e, dist), at(LK, y - e, p, dist), at(LK, y + e, p, dist)) / dist, f = w(.16); return f < .4 && o > .3 ? Math.max(f, Math.min(.4, w(.05))) : f; }, cost = (y, p) => (.09 * Math.abs(y) + (C.gone ? .22 : .05) * Math.abs(y - C.side) + .07 * Math.abs(p)) * (base < .35 ? .4 : 1);
      if (C.gone && !C.lost) C.hold = 0; C.lost = C.gone; const now = C.to, base = wide(yaw, a), kept = now && wide(yaw + now[0], a + now[1]) - cost(...now); C.fine = base > .9 ? (C.fine ?? 0) + .05 : 0;
      if (base > .8 && (!now || C.fine > .3)) C.to = null; else if ((base <= .8 || kept < .6) && !(C.hold > 0 && Math.abs(C.side - now?.[0]) > .15)) {
        const L = []; for (const p of up ? [0, -.35, -.7, .3] : [0, .3, .6, .9, 1.15, -.3]) if (a + p < 1.42 && a + p > -.9) for (const y of C.drag || base > .62 && !now?.[0] ? [0] : TURNS) L.push([y, p, Math.min(1, one(yaw + y, a + p) / dist) - cost(y, p)]); L.sort((x, y) => y[2] - x[2]); let best = kept ?? -1, to = null; const more = best < .3 ? .03 : .1;
        for (const o of L.slice(0, 10)) { if (o[2] < best + more) break; const v = wide(yaw + o[0], a + o[1]) - cost(o[0], o[1]); if (v > best + more) { best = v; to = o; } } if (to) { C.to = to; C.hold = .35; }
      } }
    const [y, p] = C.to ?? [0, 0]; if (C.first) { C.side = y; C.lift = p; C.vs = C.vl = 0; return; }
    // 천천히 떠나 천천히 멈춘다. 몸이 가려질 만큼 막혔을 때만 서두른다
    const gone = C.gone, w = gone ? 24 : C.free < .5 ? 13 : C.to ? 8 : 4, m = gone ? 9 : 4, n = Math.ceil(dt * 60 - .01), h = dt / n; for (let i = 0; i < n; i++) { C.vs = clamp(C.vs + (w * w * (y - C.side) - 2 * w * C.vs) * h, -m, m); C.side += C.vs * h; C.vl = clamp(C.vl + (w * w * (p - C.lift) - 2 * w * C.vl) * h, -3, 3); C.lift += C.vl * h; }
  }
  // 옆으로 돌린 만큼을 원래 방향으로 삼는다. 키를 새로 누를 때, 그때 보이는 화면이 앞뒤 좌우의 기준이 되게 한다
  steer(I) { const C = this.cam, a = Math.hypot(I.x, I.y) > .12 ? Math.atan2(I.x, I.y) : 9; if (a !== 9 && (C.key === undefined || C.key === 9 || Math.abs(wrap(a - C.key)) > .4)) { const y = C.side ?? 0; C.yaw += y; C.side = 0; if (C.to) C.to = [C.to[0] - y, C.to[1]]; C.key = a; } if (a === 9) C.key = 9; }
  // 점 e가 몸(꼬리뿌리에서 머리까지) 둘레 r 안인지
  within(e, r) { const b = this.body.root; T1.copy(e).sub(b.position).applyQuaternion(Q9.copy(b.quaternion).invert()); T1.x -= clamp(T1.x, -.2, .25); T1.y -= .2; return T1.lengthSq() < r * r; }
  // 카메라 앞 r 안에, 화면 네 귀퉁이와 가운데 쪽으로 벽이 있는지
  tight(c, r) { c.updateMatrixWorld(); const t = Math.tan(c.fov * Math.PI / 360); return [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([x, y]) => this.solid.ray(c.position, T1.set(x * t * c.aspect, y * t, -1).normalize().transformDirection(c.matrixWorld), r, false)); }
  // 눈이 벽을 뚫지 않게 한다: 몸 가운데(높이 h)에서 눈까지 훑어 벽 앞에서 멈추고, 벽에서 r만큼 뗀다
  peek(e, h, r) { const o = T1.set(0, h, 0), s = this.solid; if (this.S.climb) o.applyQuaternion(this.body.root.quaternion); o.add(this.pos); for (let i = 0; i < 2; i++) { const l = T2.subVectors(e, o).length(); if (l < 1e-4) return; const q = s.ray(o, T2.multiplyScalar(1 / l), l + .02, true); if (q) e.copy(o).addScaledVector(T2, Math.max(0, q.d - (i && r > .1 ? .07 : .02))); if (!i) s.push(e, r); } }
  // 짧은 안내를 화면 위쪽에 잠깐 띄운다
  say(t) { if (this.t - (this.said ?? -9) < 5 || !this.box_) return; this.said = this.t; const e = this.note ??= el('div', 'hero-say', this.box_); e.setAttribute('role', 'status'); e.textContent = t; e.classList.add('on'); clearTimeout(this.noted); this.noted = setTimeout(() => e.classList.remove('on'), 1800); }
  toWorld(v) { return v.applyQuaternion(this.body.root.quaternion).add(this.body.root.position); }
}
const TURNS = [0, .45, -.45, .9, -.9, 1.4, -1.4, 2, -2, 2.7, -2.7], N2 = V(), Q9 = new THREE.Quaternion(), E = V(), LK = V(), B = V(), R1 = V(), T1 = V(), T2 = V(), T3 = V(), N1 = V(), EU = new THREE.Euler(0, 0, 0, 'YZX');

// ── 날기. 가만히 두면 활공하며 천천히 가라앉고, 바닥에 가까워지면 날개를 세워 내려앉는다
function fly(C, I, dt) {
  const s = C.S, K = C.K, p = C.pos, v = C.vel, solid = C.solid, L = C.limit; s.speed ??= 0; s.bank ??= 0; s.turn ??= 0; s.vy ??= 0; s.wait = Math.max(0, (s.wait ?? 0) - dt); s.air ??= s.perch ? 0 : 1; const pose = C.P ??= {};
  s.wide = (s.wide ?? 0) - dt; if (s.under && !s.land && s.wide < 0) { s.wide = .15; if (!s.perch && open(C, p)) s.under = false; } solid.under = !!s.under;      // 잎 밑에 있는 동안에는 잎에 부딪히지 않는다
  if (s.land && !alight(C, I, dt)) s.land = null;
  if (s.land) C.high = s.land.high; else if (s.perch) sit(C, I, dt); else {
    // 앞으로 내다보고 벽을 피한다
    const hover = I.y < -.3 && !I.down, fast = I.run && !I.down; T1.set(Math.cos(C.yaw), 0, -Math.sin(C.yaw)); const low = solid.floor(p.x, p.y + .1, p.z, 40, true); C.high = low > -1e9 ? p.y - low : 99; const n = N1.copy(solid.hit.n), leafy = solid.hit.ball, diving = K.stoop ? stoop(C, I, dt) : false; let settle = false;
    if (!diving) {
    // 내려가기를 누르고 있거나, 아무것도 누르지 않고 숲 위에 낮게 떠 있으면 내려앉을 자리를 찾는다
    s.q = I.down && I.y < .4 && !fast ? (s.q ?? 0) + dt : 0; s.idle = I.x || I.y || I.up || I.down || fast ? 0 : (s.idle ?? 0) + dt; if (s.wait <= 0 && (s.q > .25 && C.high < 22 || s.idle > 1.5 && leafy && C.high < 4)) { s.scan = (s.scan ?? 0) - dt; if (s.scan < 0) { s.scan = .22; const L = scout(C, false, s.speed < 13 && C.high < 12); s.goal = L; if (L?.T) { s.land = L; s.speed = Math.max(s.speed, .5); } } } else s.goal = null;
    settle = s.wait <= 0 && !I.up && I.y < .4 && C.high < 3.2 && n.y > .74 && !leafy; let go = hover ? 1.2 : fast ? 27 : I.y > .2 ? 15 : 10 - 4 * step01(1.5, 4, s.q); if (settle && !hover) go = mix(1.6, go * .6, step01(.5, 3.2, C.high)); s.speed = damp(s.speed, go, dt, go > s.speed ? .9 : settle || hover ? .42 : I.down ? 1.1 : s.speed > 18 ? 3.2 : 1.6);
    let up = I.up ? (fast ? 9 : 6) : I.down ? -8 - 5 * step01(1.5, 4, s.q) : hover ? 0 : I.y > .2 ? 0 : -.75; if (settle && !hover) up = -clamp(C.high * .9, .55, 1.6); else if (!I.up && (I.y > .2 || leafy) && C.high < 1.6) up = (1.6 - C.high) * 3;
    const far = 1.4 + s.speed * .95; T2.copy(T1).multiplyScalar(Math.max(s.speed, 1)).setY(s.vy).normalize(); let dodge = 0; const h = settle ? null : solid.ray(p, T2, far, true); if (h) { const k = (1 - h.d / far) ** 1.5; let a = far, b = far; for (const q of [-.55, .55]) { T3.copy(T2).applyAxisAngle(Y, q); const r = solid.ray(p, T3, far, true); if (r) q < 0 ? a = r.d : b = r.d; } s.side = Math.abs(a - b) > .4 ? (b > a ? 1 : -1) : s.side || 1; dodge = s.side * k * 2.6; up = Math.max(up, k * 7); s.speed = damp(s.speed, Math.min(s.speed, 9), dt, .5 / Math.max(.05, k)); }
    // 바깥으로 나가면 안쪽으로 부드럽게 돌려세운다
    let turn = -I.x * mix(2.1, .95, step01(8, 30, s.speed)); if (L) { const dx = Math.max(L[0] - p.x, 0, p.x - L[1]) * Math.sign(L[0] - p.x > 0 ? 1 : -1), dz = Math.max(L[2] - p.z, 0, p.z - L[3]) * Math.sign(L[2] - p.z > 0 ? 1 : -1), o = Math.hypot(dx, dz); if (o > 0) { const e = wrap(Math.atan2(-dz, dx) - C.yaw), k = Math.min(1, o / 60); turn = mix(turn, clamp(e * 1.6, -1.5, 1.5), k); if (o > 160) { p.x += dx * dt; p.z += dz * dt; } } up = Math.min(up, clamp((L[4] - p.y) / 12, -3, 9)); }
    if (Math.abs(dodge) > .05 && dodge * turn >= 0 || Math.abs(turn) < .3) turn += dodge; s.turn = damp(s.turn, turn, dt, .22); C.yaw += s.turn * dt; s.vy = damp(s.vy, up, dt, up < s.vy ? .55 : .38);
    }
    v.set(Math.cos(C.yaw) * s.speed, s.vy, -Math.sin(C.yaw) * s.speed);
    // 빠를 때는 한 화면을 여러 번으로 나누어 움직여 얇은 것도 지나치지 않는다
    const r = settle ? mix(.08, K.r, step01(.2, 1.2, C.high)) : K.r, m = Math.ceil(v.length() * dt / (.12)) || 1, x0 = p.x, y0 = p.y, z0 = p.z; for (let i = 0; i < m; i++) { p.addScaledVector(v, dt / m); T3.copy(p); T3.y += K.high; const e = solid.push(T3, r, N1); if (e > 1e-5) { p.copy(T3); p.y -= K.high; const d = v.dot(N1); if (d < 0) v.addScaledVector(N1, -d); s.bump = .3; s.stoop = null; } const g = solid.ground?.(p.x, p.z); if (g !== undefined && p.y < g + .02) { const f = solid.floor(p.x, g + 1, p.z, 3); if (p.y < f + .02) { p.y = f + .02; if (v.y < 0) v.y = 0; } } }
    if ((s.bump = Math.max(0, (s.bump ?? 0) - dt)) > 0 && dt > 0) { const w = Math.hypot(p.x - x0, p.z - z0) / dt; if (w > .8) { const a = wrap(Math.atan2(z0 - p.z, p.x - x0) - C.yaw); C.yaw += clamp(a, -2.6 * dt, 2.6 * dt); } else s.turn += s.side * 3 * dt; s.speed = damp(s.speed, Math.max(2.5, w), dt, .25); s.vy = damp(s.vy, (p.y - y0) / dt, dt, .2); }
    if (settle) { const g = solid.floor(p.x, p.y + .2, p.z, 2); if (g > -1e9 && p.y - g < .16 && solid.hit.n.y > .74) { s.perch = true; s.seen = 1; s.spot = null; } }
    if (!s.stoop) {
    const a = Math.atan(s.speed * -s.turn / 9.8); s.bank = damp(s.bank, clamp(a, -1.05, 1.05), dt, .16); s.brake = damp(s.brake ?? 0, hover ? .75 : settle ? step01(3.2, .7, C.high) : 0, dt, .2); s.pitch = damp(s.pitch ?? 0, mix(clamp(Math.atan2(s.vy, Math.max(s.speed, 3)) * (s.vy < 0 ? .5 : .8), -.95, .7), .62, s.brake), dt, .18);
    // 날갯짓: 오를 때, 앞으로 갈 때, 멈춰 날 때. 활공하다가도 가끔 몇 번 친다
    const cruise = I.y > .2 && !I.down ? (Math.sin(C.t * 1.1) + .35 * Math.sin(C.t * 2.7) > -.25 ? .75 : 0) : 0; s.flap = damp(s.flap ?? 0, I.up ? 1.1 : hover ? .62 : settle ? .7 * step01(2.4, .6, C.high) : s.vy > 1.2 ? .8 : I.down ? 0 : fast ? .95 : Math.max(cruise, s.wait > 0 ? 1.1 : 0), dt, .14);
    }
  }
  s.air = damp(s.air, s.perch ? 0 : 1, dt, .10); pose.air = s.perch ? 0 : 1; pose.speed = s.speed; pose.flap = s.perch ? 0 : s.flap; pose.bank = s.bank; pose.brake = s.perch ? 0 : s.brake; pose.low = C.high < 2.4 ? 1 : 0; pose.dive = s.perch ? 0 : clamp((-s.vy - 5) / 14, 0, 1); pose.tuck = s.tuck = damp(s.tuck ?? 0, s.stoop && !s.stoop.out && s.stoop.t > .16 ? 1 : 0, dt, s.stoop?.out === false ? .11 : .15); pose.level = -s.pitch * (s.perch ? .75 : mix(.8, .25, s.tuck)); pose.look = s.perch ? s.lk ?? [0, 0] : [clamp(s.turn * .28, -.5, .5), -.08];
  const q = s.pitch; pose.legA = [.30 - q * .9, -.62, .32 - q * .1]; pose.stand = s.perch ? { h: K.high + (s.dip ?? 0), q, tilt: s.tilt ?? 0, up: s.lift ?? 0 } : null; if (C.perch) { C.perch.hold(s.spot ?? s.land?.tree ?? s.goal?.tree, dt); } C.sign(s.land ?? s.goal, dt); C.body.pose(dt, pose); C.body.root.quaternion.setFromEuler(EU.set(s.bank, C.yaw, q, 'YZX'));
}
const Y = V(0, 1, 0);

// ── 내리꽂기. 날개를 접고 머리부터 떨어진다. 몸은 빗길을 따라가고(fall), 화면마다 '조금 더 떨어진 뒤에 펴도 되는지'를 미리 셈해 보아(ahead) 안 되면 그때 편다
//   d: { t 지난 시간, g 길의 기울기(음수가 아래), v 빠르기, gr 기울기가 바뀌는 빠르기, w 도는 빠르기, yaw, x 돌고 싶은 만큼, out 날개를 폈는지 }
const DIVE = -1.05, fall = (d, dt) => { for (let n = Math.ceil(dt * 60 - .01), h = dt / n; n > 0; n--) {
  d.t += h; const want = d.out ? clamp((.05 - d.g) * 4.2, 0, Math.min(3.2, 46 / Math.max(d.v, 6))) : d.t < .16 ? .7 : clamp((DIVE - d.g) * 5, -3.6, 3.6); d.gr = damp(d.gr, want, h, d.out ? .07 : .10); d.g += d.gr * h; d.w = damp(d.w, d.x, h, .16); d.yaw += d.w * h;
  d.v = Math.max(3, d.v + (-9.8 * Math.sin(d.g) - (d.out ? .013 : .0066) * d.v * d.v) * h); } };
const Q0 = V(), Q1 = V(), Q2 = V();
// hold초 더 떨어진 뒤 x로 돌며 날개를 펴면 부딪히지 않고 빠져나오는지
function ahead(C, d, hold, x) {
  const S = C.solid, h = 1 / 15, q = { ...d }; let after = 0; Q0.copy(C.pos).y += C.K.high;
  for (let i = 0; i < 48; i++) { const t = i * h; if (!q.out && t >= hold) { q.out = true; q.x = x; } fall(q, h); const c = Math.cos(q.g) * q.v * h; Q1.set(Q0.x + Math.cos(q.yaw) * c, Q0.y + Math.sin(q.g) * q.v * h, Q0.z - Math.sin(q.yaw) * c); const g = S.ground?.(Q1.x, Q1.z); if (g !== undefined && Q1.y < g + 1) return false; const l = Q2.subVectors(Q1, Q0).length(); if (S.ray(Q0, Q2.multiplyScalar(1 / l), l, true) || S.push(Q2.copy(Q1), .8) > .02) return false; Q0.copy(Q1); if (q.g > -.05 && (after += h) > .5) return true; } return true;
}
function stoop(C, I, dt) {
  const s = C.S, want = I.down && I.run && !I.up; let d = s.stoop; s.side ??= 1; if (!want) s.dived = false; const hold = Math.max(.14, dt * 2.5), side = (h, q) => [-I.x * .5, 0, .8, -.8, 1.5, -1.5].find(x => ahead(C, q, h, x));
  if (!d) { s.try = (s.try ?? 0) - dt; if (!want || s.dived || s.wait > 0 || s.under || s.try > 0) return false; s.try = .2; d = { t: 0, g: Math.atan2(s.vy, Math.max(s.speed, .5)), v: Math.max(3, Math.hypot(s.speed, s.vy)), gr: 0, w: s.turn, yaw: C.yaw, x: 0, out: false }; if (C.high < 9 || side(.9, d) === undefined) return false; s.stoop = d; s.goal = null; }      // 낮으면 보통 내려가기로 한다
  d.yaw = C.yaw; if (!d.out) { d.x = -I.x * .7; const x = side(hold, d); if (x !== undefined) d.plan = x; if (!want || x === undefined || outside(C) > 20) { d.out = true; d.x = x ?? d.plan ?? 0; s.dived = want; } }
  fall(d, dt); C.yaw = d.yaw; s.turn = d.w; s.speed = d.v * Math.cos(d.g); s.vy = d.v * Math.sin(d.g); s.q = I.down && !I.run ? .3 : 0; s.idle = 0; s.flap = damp(s.flap ?? 0, 0, dt, .08); s.brake = damp(s.brake ?? 0, d.t < .16 ? .35 : d.out ? .22 : 0, dt, .08);
  s.bank = damp(s.bank, clamp(Math.atan(d.v * -d.w / 9.8), -.95, .95), dt, .14); s.pitch = damp(s.pitch ?? 0, d.t < .16 ? .35 : Math.max(d.g * .88, -.12 - (C.cam.dip ?? 9) * .8) + (d.out ? .20 : 0), dt, .09); if (d.out && d.g > -.10) s.stoop = null; return true;
}
const outside = C => { const L = C.limit, p = C.pos; return L ? Math.hypot(Math.max(L[0] - p.x, 0, p.x - L[1]), Math.max(L[2] - p.z, 0, p.z - L[3])) : 0; };

// ── 내려앉기. 자리를 골라(scout) 부드러운 길로 내려가고(alight), 앉아서 둘러보거나 땅에서 깡충 뛴다(sit)
const L0 = V(), L1 = V(), L2 = V(), L3 = V();
// 머리 위가 트였는지. 잎(balls의 여섯째 값이 1)까지 본다
const open = (C, p) => { const S = C.solid, u = S.under; S.under = false; const c = S.push(L0.set(p.x, p.y + .3, p.z), .2) > .02 || !!S.ray(L0.set(p.x, p.y + .3, p.z), Y, 30, true); S.under = u; return !c; };
// 처음과 끝의 자리, 빠르기를 지나는 길(5차식). u는 0~1
const path = (L, u, o) => { const u3 = u * u * u, a = 1 - u3 * (10 - 15 * u + 6 * u * u), b = L.T * (u - u3 * (6 - 8 * u + 3 * u * u)), d = L.T * u3 * (-4 + 7 * u - 3 * u * u); return o.copy(L.p0).multiplyScalar(a).addScaledVector(L.v0, b).addScaledVector(L.to, 1 - a).addScaledVector(L.v1, d); };
// 길이 비어 있으면 그 길을 돌려준다
function clear(C, L) {
  const S = C.solid, h = C.K.high + .02, u0 = S.under; S.under = !!L.under; let ok = true; const at = i => { path(L, i / 12, L1).y += h; };
  for (let i = 1; i <= 12 && ok; i++) { at(i); if (L1.y < (S.ground?.(L1.x, L1.z) ?? -Infinity) + (i < 11 ? .15 : -1)) ok = false; } L2.copy(L.p0).setY(L.p0.y + h);
  for (let i = 1; i <= 12 && ok; i++) { at(i); L3.subVectors(L1, L2); const l = L3.length(); if (l > 1e-4 && S.ray(L2, L3.multiplyScalar(1 / l), l, true)) ok = false; L2.copy(L1); } for (let i = 1; i <= 10 && ok; i++) { at(i); if (S.push(L1, i < 9 ? .30 : .20) > .02) ok = false; } S.under = u0; return ok;
}
// 가려는 쪽 둘레에서 앉을 만한 자리를 가까운 차례로 본다. low: 땅만(나무에서 내려올 때)   go: 바로 내려앉을 길까지 찾는다
function scout(C, low, go) {
  const s = C.S, p = C.pos, v = C.vel, S = C.solid, sp = low ? 0 : Math.hypot(v.x, v.z), c = Math.cos(C.yaw), k = -Math.sin(C.yaw), h = Math.min(C.high, 14), f = low ? 1.6 : Math.max(sp * .95, h * .5), X = p.x + c * f, Z = p.z + k * f, late = Math.min(1, Math.max(0, (s.q ?? 0) - .8)), w = 1 + late * .8, A = [];      // 오래 누르고 있으면 더 넓게, 더 가파른 곳까지 찾는다
 
  if (!low && C.perch) for (const t of C.perch.near(X, Z, 9 * w)) if (t.y < p.y + .5 && t.y > p.y - 24) A.push({ tree: t, x: t.x, y: t.y, z: t.z, s: Math.hypot(t.x - X, t.z - Z) + 1.5 }); { const T = A.slice(); for (const a of T) for (const b of T) if (b.y > a.y + 1 && Math.hypot(a.x - b.x, a.z - b.z) < 7) a.s = Math.max(a.s, Math.hypot(a.x - X, a.z - Z) + 1.5 + (b.y - a.y) * .8); }      // 둘레의 나무보다 낮은 나무는 뒤로 미룬다
  [[0, 1], [1.5, 5], [3.2, 7], [5.5, 9], [8.5, 11]].forEach(([r, n], j) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + j * 1.3 + C.yaw, x = X + Math.cos(a) * r * w, z = Z + Math.sin(a) * r * w, g = S.floor(x, p.y + .3, z, 60); if (g < -1e8 || p.y - g > 45 || S.hit.n.y < .84 - .14 * late || C.ban?.(x, z, g)) continue; A.push({ x, y: g, z, n: S.hit.n.clone(), s: Math.hypot(x - X, z - Z) + (1 - S.hit.n.y) * 12 }); } });
  const u0 = S.under; let m = 0; A.sort((a, b) => a.s - b.s); A.length = Math.min(A.length, 20); for (const q of A) if (!q.tree) { S.under = false; q.under = !open(C, q); if (q.under) q.s += low ? 1 : 6; } A.sort((a, b) => a.s - b.s);
  for (const q of A) {
    S.under = !!q.under; L0.set(q.x, q.y + (q.tree ? .40 : .24), q.z); if (S.push(L0, q.tree ? .30 : .18) > .01 || S.ray(L0.set(q.x, q.y + .2, q.z), Y, q.under ? 2 : 3, true)) continue;
    if (!q.tree && [0, 2.1, 4.2].some(a => Math.abs(S.floor(q.x + Math.cos(a) * .12, q.y + .3, q.z + Math.sin(a) * .12, .8) - q.y) > .07 + .06 * late)) continue; if (++m > (low ? 9 : 4)) break;
    const to = V(q.x, q.y, q.z), d = Math.hypot(q.x - p.x, q.z - p.z), e = d > .4 ? [(q.x - p.x) / d, (q.z - p.z) / d] : [c, k], v0 = low ? V(c * 1.4, 2.0, k * 1.4) : v.clone(), L = { ...q, to, p0: p.clone(), v0, v1: V(e[0] * .7, -.45, e[1] * .7), t: 0, high: C.high }, l = p.distanceTo(to); if (!go) { S.under = u0; return q; }
    for (const g of [1, 1.35, .75]) { L.T = clamp(g * 2.1 * l / (v0.length() + 1.4) + .35, .8, 4.6); if (clear(C, L)) { S.under = u0; return L; } }
  }
  S.under = u0; return null;
}
// 길을 따라 내려간다. 다른 키를 누르면 그만둔다(false)
function alight(C, I, dt) {
  const s = C.S, L = s.land, p = C.pos, v = C.vel, left = L.T - L.t; if (I.tap || I.up || I.y > .4 || Math.abs(I.x) > .5 && left > .6) { s.wait = .8; s.q = s.idle = 0; s.goal = null; s.speed = Math.max(1, Math.hypot(v.x, v.z)); s.vy = v.y; return false; }
  L.t += dt; const u = Math.min(1, L.t / L.T); if (L.under) s.under = C.solid.under = true; path(L, u, L1); if (L.tree) L1.add(C.perch.at(L.tree, L2).sub(L.to).multiplyScalar(u * u * u)); if (dt > 0) v.subVectors(L1, p).divideScalar(dt); p.copy(L1); const sp = Math.hypot(v.x, v.z), d = sp > .35 && u < .97 ? wrap(Math.atan2(-v.z, v.x) - C.yaw) : 0; s.turn = damp(s.turn, clamp(d * 5, -2.8, 2.8), dt, .08); C.yaw += s.turn * dt; s.speed = sp; s.vy = v.y; L.high = p.y - L.to.y;
  s.brake = damp(s.brake ?? 0, step01(1.25, .35, left), dt, .10); s.bank = damp(s.bank, clamp(Math.atan(sp * -s.turn / 9.8), -.9, .9) * step01(.1, .6, left), dt, .14); s.pitch = damp(s.pitch ?? 0, mix(clamp(Math.atan2(v.y, Math.max(sp, 3)) * .5, -.8, .5), .66, s.brake), dt, .14); s.flap = damp(s.flap ?? 0, left < 1.3 ? .85 : v.y > .5 ? .9 : .25, dt, .12);
  if (u >= 1) { s.perch = true; s.land = s.goal = null; s.spot = L.tree ?? null; s.seen = 1; s.dip = -.012; s.rest = .3; s.hold = I.down; if (L.tree) C.perch.push(L.tree, L.v1.x * 1.1, L.v1.z * 1.1); else if (!C.told) { C.told = true; C.say(matchMedia('(pointer:coarse)').matches ? '스틱을 밀면 깡충 뛰고, 오르기를 누르면 날아오르기' : 'W로 깡충 뛰고, Space로 날아오르기'); } } return true;
}
// 앉아 있을 때. 나무에서는 가지와 함께 흔들리고, 땅과 바위에서는 깡충 뛰어 옮겨 다닌다
function sit(C, I, dt) {
  const s = C.S, K = C.K, p = C.pos, S = C.solid, tree = s.spot, fwd = I.y > .3; C.high = 0; C.vel.set(0, 0, 0); s.speed = 0; s.vy = 0; s.brake = 0; s.bank = damp(s.bank, 0, dt, .1); s.turn = damp(s.turn, -I.x * 2.2, dt, .12); C.yaw += s.turn * dt; s.rest = Math.max(0, (s.rest ?? 0) - dt); let g = p.y, up = 0;
  const fly = v => { s.perch = false; s.wait = 1.1; s.vy = v; s.speed = 3.2; s.flap = 1.25; s.jump = null; s.q = s.idle = 0; s.dip = s.lift = 0; s.goal = null; if (tree) { C.perch.push(tree, -Math.cos(C.yaw) * .5, Math.sin(C.yaw) * .5); s.spot = null; } };
  if (I.tap || I.up || tree && fwd) return fly(3.4);
  if (tree) { C.perch.at(tree, p); s.tilt = damp(s.tilt ?? 0, 0, dt, .1); if (!I.down) s.hold = false; if (I.down && !s.hold) { s.q = (s.q ?? 0) + dt; s.scan = (s.scan ?? 0) - dt; if (s.q > .12 && s.rest <= 0 && s.scan < 0) { s.scan = .3; const L = scout(C, true, true); if (L) { fly(2); s.land = L; s.speed = .6; } } } else s.q = 0; }
  else if (s.jump) {      // 뛰는 동안
    const j = s.jump; j.t = Math.min(1, j.t + dt / j.T); p.lerpVectors(j.a, j.b, j.t); up = 4 * j.h * j.t * (1 - j.t); p.y += up; C.high = up; if (j.t >= 1) { s.jump = null; s.rest = I.run ? .05 : .09; s.dip = -.010; }
  } else {
    g = S.floor(p.x, p.y + .25, p.z, 3); const n = S.hit.n; if (g > -1e9 && Math.abs(g - p.y) < .4) p.y = damp(p.y, g, dt, .05); s.tilt = damp(s.tilt ?? 0, g > -1e9 ? clamp(Math.atan2(-(n.x * Math.cos(C.yaw) - n.z * Math.sin(C.yaw)), n.y), -.6, .6) : 0, dt, .10);
    if (fwd && s.rest <= 0) {
      const l = I.run ? .32 : .17; let to = null; for (const a of [0, .5, -.5, 1, -1]) {
        const c = Math.cos(C.yaw + a), k = -Math.sin(C.yaw + a), x = p.x + c * l, z = p.z + k * l, y = S.floor(x, p.y + .38, z, 40); if (y > p.y + .24 || C.ban?.(x, z, y) || S.push(L0.set(x, Math.max(y, p.y) + .17, z), .10) > .004 || S.push(L0.set(x, y + .17, z), .10) > .004 || S.ray(L0.set(p.x, p.y + .16, p.z), L1.set(c, .25, k).normalize(), l + .12, true)) continue; if (y < p.y - .30) { if (a) continue; s.stuck = 0; fly(1.6); return; }      // 가장자리에서는 날아오른다
        to = V(x, y, z); if (a) C.yaw += a * .5; break; }
      if (to) { s.jump = { a: p.clone(), b: to, t: 0, T: I.run ? .20 : .17, h: .030 + Math.max(0, to.y - p.y) * .6 + (I.run ? .015 : 0) }; s.stuck = 0; } else { s.stuck = (s.stuck ?? 0) + dt; if (s.stuck > .5) { s.stuck = 0; return fly(3.4); } }      // 막힌 데서 계속 밀면 날아오른다
    }
  }
  s.dip = damp(s.dip ?? 0, s.jump ? .012 : s.rest > 0 && fwd ? -.012 : 0, dt, .05); s.lift = up; s.pitch = damp(s.pitch ?? .3, .34 + (s.tilt ?? 0) * .75 + (s.jump ? -.10 : 0), dt, s.jump ? .06 : .12);
  s.seen = (s.seen ?? 0) - dt; if (s.seen < 0) { const r = Math.sin(C.t * 12.9898) * 43758.5453, q = r - Math.floor(r); s.lk = [(q - .5) * 2.4, (((q * 7) % 1) - .4) * .5]; s.seen = .7 + ((q * 13) % 1) * 2.2; }
}

// ── 걷기. 물리 엔진 없이 중력을 직접 센다. 몸은 머리, 가슴, 배, 엉덩이의 공 넷이고, 앞뒤 발밑의 높이를 따로 재어 계단을 탄다
const UP = .34, G = 9.8, BODY = [[.225, .270, .058], [.105, .180, .074], [-.015, .180, .074], [-.130, .185, .070]], WAS = BODY.map(() => V()), NOW = BODY.map(() => V()), P0 = V(), P1 = V(), P2 = V(), F1 = V();
function walk(C, I, dt) {
  const s = C.S, p = C.pos, v = C.vel, solid = C.solid, pose = C.P ??= {}; if (s.speed === undefined) Object.assign(s, { speed: 0, turn: 0, vy: 0, hf: 0, hb: 0, lift: [-1, -1, -1, -1], air: false, wait: 0, sit: false, still: 0, jam: 0, mark: 0, fell: 0, lk: [0, 0], seen: 1 }); s.late = Math.max(0, (s.late ?? 0) - dt); if (s.climb) return climb(C, I, dt); if (s.paw) return paw(C, I, dt); pose.land = 0; pose.jumped = false; pose.ready = 0;
  // 디딜 바닥. 올라설 곳은 위로 몸이 들어갈 만큼 비어 있어야 한다(난간의 가로대를 사다리처럼 밟지 않게)
  const f = (x, z, y = p.y, up = UP) => { const g = solid.floor(x, y + up, z, up + 1.6); return g > p.y + .05 && solid.ray(P1.set(x, g + .015, z), Y, .22, false) ? -Infinity : g; }, eyes = C.eyes, cy = C.cam.yaw + (eyes ? C.cam.oy : 0);
  // 가고 싶은 쪽과 빠르기
  let mag = Math.min(1, Math.hypot(I.x, I.y)), back = false, err = 0; if (mag > .12) { s.sit = false; s.still = 0; } else { mag = 0; s.still += dt; } if (I.down && !s.air) s.sit = true; if (s.still > 14 && !s.air) s.sit = true;
  if (mag) { if (eyes) { err = -I.x * 1.1; back = I.y < -.3; mag = Math.abs(I.y) > .1 ? Math.abs(I.y) : 0; } else err = wrap(cy + Math.atan2(-I.x, I.y) - C.yaw); } const run = I.run && !back, max = back ? -.35 : run ? 3.7 : mix(.35, 1.05, mag);
  const rate = clamp(err * (run ? 6 : 7), -5.5, 5.5); s.turn = damp(s.turn, s.air ? rate * .25 : rate, dt, .06); C.yaw += s.turn * dt; const tight = (s.block ?? 0) > .3; s.block = mag && !s.air && Math.abs(err) > .7 && (s.real ?? 1) < .07 && !tight ? (s.block ?? 0) + dt : tight && Math.abs(err) > .5 && s.block < 1.2 ? s.block + dt : 0;      // 막다른 구석에서는 뒷걸음치며 돌아선다
  let go = tight ? -.38 : mag ? max * (eyes ? 1 : clamp(Math.cos(err) * 1.15, .12, 1)) : 0; if (s.wait > 0 || pose.sit > .5) go = 0; if (!s.air) s.speed = damp(s.speed, go, dt, Math.abs(go) > Math.abs(s.speed) ? run ? .28 : .14 : .10); else if (s.hop && mag && s.vy > -2.5) s.speed = !s.leap ? 1.25 : p.y > s.leap - .06 || s.vy < 0 ? 1.8 : -.3; else if (go > s.speed) s.speed = damp(s.speed, Math.min(go, 1.6), dt, .5); if (!go && Math.abs(s.speed) < .02) s.speed = 0;
  // 무릎 높이의 턱에 막히면 스스로 뛰어오른다. 얇은 난간에는 뛰지 않는다
  s.aim = eyes ? C.yaw : C.yaw + err; s.shut = mag > .3 && !back && !s.air && s.wait <= 0 && Math.abs(err) < .9 && (s.real ?? 1) < (s.bar > 0 ? .38 : .12) ? (s.shut ?? 0) + dt : s.shut < 0 ? s.shut + dt : Math.max(0, (s.shut ?? 0) - dt); let hop = 0; if (s.shut > .22) { s.shut = -.5; const c = Math.cos(s.aim), k = -Math.sin(s.aim), top = q => { const x = p.x + c * q, z = p.z + k * q, g = solid.floor(x, p.y + .72, z, 1); return g > p.y + .2 && !solid.ray(P1.set(x, g + .02, z), Y, .34, false) ? g - p.y : 0; }, a = top(.36), b = top(.50); if (a && b && Math.abs(a - b) < .3 && !solid.ray(P1.set(p.x, p.y + .2, p.z), Y, Math.max(a, b) + .15, false)) hop = Math.max(a, b);
    if (!hop) { let y = 0; const F = (h, d) => solid.ray(P1.set(p.x, p.y + h, p.z), T3.set(c, 0, k), d, false); for (let h = .26; h < .66; h += .05) if (!F(h, .75) && !F(h + .12, .75) && !F(h + .3, .75)) { y = h; break; } if (y) { const x = p.x + c * .8, z = p.z + k * .8, g = solid.floor(x, p.y + y, z, 1.4); if (g > p.y - .7 && !C.ban?.(x, z, g) && !solid.ray(P1.set(p.x, p.y + .2, p.z), Y, y + .5, false)) { hop = y + .14; s.leap = p.y + y; } } }      // 낮고 얇은 울타리는 훌쩍 넘는다
    if (!hop) { const g = grab(C, s); if (g) return climb(C, I, dt); if (g === null) s.shut = .1; else if (nope(C, s)) return paw(C, I, dt); } }
  if (s.air && !s.leap && mag && Math.abs(err) < .6 && s.vy > -3 && s.fell < .9 && grab(C, s)) return climb(C, I, dt);      // 벽으로 뛰어올랐으면 붙잡는다
  s.rub = (s.rub ?? 0) + dt; if (C.climb && mag && !s.air && s.wait <= 0 && !back && Math.abs(err) < .5 && s.speed > .3 && s.rub > .07) { s.rub = 0; if (grab(C, s, true)) return climb(C, I, dt); }      // 바깥에서 기둥으로 다가가면 조금 비껴 있어도 붙잡는다
  if (hop) { const q = s.tried; if (q && Math.hypot(q.x - p.x, q.z - p.z) < .2 && Math.abs(q.y - p.y) < .1) { if (++q.n > 2) { hop = 0; s.leap = 0; s.late = 0; if (grab(C, s)) return climb(C, I, dt); s.no = { x: p.x, z: p.z, t: C.t }; if (nope(C, s)) return paw(C, I, dt); } } else s.tried = { x: p.x, y: p.y, z: p.z, n: 1 }; }
  // 뛰어오르기: 잠깐 웅크렸다가 뛴다
  if ((I.tap || hop) && !s.air && s.wait <= 0) { s.wait = s.sit ? .16 : .09; s.sit = false; s.still = 0; s.hop = I.tap ? 0 : hop; if (!s.hop) s.leap = 0; } if (s.wait > 0) { pose.ready = 1; s.wait -= dt; if (s.leap) s.speed = -.55; if (s.wait <= 0 && !s.air) { s.air = true; s.vy = s.hop ? Math.sqrt(2 * G * (s.hop + .14)) : 4.25; s.fell = 0; if (s.hop) s.speed = 1.25; else if (I.y > .3 && !eyes || eyes && I.y > .3) s.speed = Math.max(s.speed, run ? 3.4 : 1.7); } }
  s.twist = mag && !eyes && !s.air && Math.abs(err) > .6 ? (s.twist ?? 0) + dt : Math.max(0, (s.twist ?? 0) - dt * 2);
  const m = Math.max(1, Math.ceil(Math.max(Math.abs(s.speed), Math.abs(s.vy)) * dt / .035)), h = dt / m; P0.copy(p); P2.copy(p); let hit = 0;
  const place = o => { const c = Math.cos(C.yaw), k = Math.sin(C.yaw); for (let i = 0; i < 4; i++) { const [a, b, r] = BODY[i], t = (a + .130) / .235, y = mix(s.hb, s.hf, t); o[i].set(p.x + c * a, p.y + b + Math.max(y, s.lift[i]), p.z - k * a); } };      // 앞에 턱이 있으면 몸의 그 부분을 턱 위로 든다
  if (!s.was) { place(WAS); s.was = true; }
  for (let j = 0; j < m; j++) {
    const c = Math.cos(C.yaw), k = -Math.sin(C.yaw); p.x += c * s.speed * h; p.z += k * s.speed * h; if (s.air) { s.vy = Math.max(-13, s.vy - G * h); p.y += s.vy * h; s.fell += h; const q = Math.exp(-h / .10); s.hf *= q; s.hb *= q; for (let i = 0; i < 4; i++) s.lift[i] = Math.min(s.lift[i], mix(-.25, s.lift[i], q)); }
    if (!s.air) {
      // 발밑: 앞은 가는 쪽으로 조금 내다본다. 너무 높거나 낮은 곳은 딛지 않는다
      const U = UP, F = (q, u = UP) => f(p.x + c * q, p.z + k * q, p.y, u), mid = F(0), a = F(.115, U), a2 = s.speed > .05 ? F(.20, U) : -Infinity, b = F(-.135), ok = (y, u = UP) => y > p.y - .38 && y < p.y + u; let g = -Infinity; for (const y of [mid, a, b]) if (ok(y, y === a ? U : UP) && y > g) g = y;
      s.over = Math.min(...[mid, a, b].map(y => ok(y) ? y : 1e9)) > p.y + .15 ? (s.over ?? 0) + h : 0; const none = g === -Infinity || !ok(mid) && !(ok(a, U) && ok(b)) || s.over > .16; if (none && C.climb && s.firm && solid.floor(p.x, p.y + .1, p.z, 1.7) < -1e8 && (P1.copy(p), p.copy(P0), [0, .115, -.135].some(q => ok(F(q))) || (p.copy(P1), false))) { s.speed = 0; s.over = 0; s.cling = true; }      // 높은 곳에서는 모서리 밖으로 걸어 나가지 않는다
      else if (none) { s.firm = false; s.air = true; s.vy = 0; s.fell = 0; s.speed = Math.max(s.speed, s.speed > .1 ? .6 : 0); }
      else { s.firm = true; const lo = g; let hf = ok(a, U) ? a : lo, hb = ok(b) ? b : lo; if (ok(a2, U) && a2 > hf + .03) hf = mix(hf, a2, .7); const go = s.speed > .05, m2 = go ? F(.065) : -Infinity, b2 = go ? F(-.055) : -Infinity, a3 = go ? F(.29, .56) : -Infinity, T = [Math.max(a2, a3), Math.max(a, a2), Math.max(mid, m2), Math.max(b, b2)]; for (let i = 0; i < 4; i++) s.lift[i] = damp(s.lift[i], T[i] > p.y - .8 && T[i] < p.y + (i ? U : .56) ? T[i] - p.y + BODY[i][2] + .014 - BODY[i][1] : -1, h, .035); const y = Math.max((hf + hb) / 2, ok(mid) ? mid - .03 : -Infinity), d = clamp(hf - hb, -.24, .24), e = damp(p.y, y, h, .055), q = 1 - Math.exp(-h / .055); p.y = e; s.hf += (d / 2 - s.hf) * q; s.hb += (-d / 2 - s.hb) * q; }
    } else if (s.vy <= 0) {
      let g = -Infinity, at = 0, mid = 0; for (const o of s.tip > 1 ? [0] : [0, .10, -.12]) { const y = solid.floor(p.x + c * o, p.y + Math.max(.13, -s.vy * h * 2), p.z + k * o, 1.2); if (!o) mid = y; if (y > g + .02) { g = y; at = o; } } if (p.y <= g + .004) { if (C.climb && mid < g - .3) { p.x += c * at; p.z += k * at; s.tip = (s.tip ?? 0) + 1; } else s.tip = 0;      // 끝에 걸쳐 내려앉았으면 몸을 디딜 수 있는 쪽으로 옮긴다. 거듭 걸치면 그냥 떨어진다
        pose.land = clamp(-s.vy / 6, .15, 1); p.y = g; s.air = false; s.vy = 0; s.leap = 0; }
    }
    // 벽: 공을 밀어낸 만큼 몸을 옮기고, 머리나 엉덩이만 밀리면 몸을 돌린다. 땅에서는 옆으로만 밀린다
    let left = 0, held = false, roof = 0; for (let n = 0; n < 5; n++) { place(NOW); let x = 0, y = 0, z = 0, w = 0, spin = 0; roof = 0; const tx = -Math.sin(C.yaw), tz = -Math.cos(C.yaw); for (let i = 0; i < 4; i++) { F1.copy(NOW[i]); const e = solid.push(F1, BODY[i][2], N1); if (e < 1e-4) continue; const dy = F1.y - NOW[i].y; if (!s.air && dy > .75 * e) continue; let dx = F1.x - NOW[i].x, dz = F1.z - NOW[i].z; if (!s.air && dy < -.5 * e) { roof = Math.max(roof, -dy); const q = Math.min(2.5, e / Math.max(.001, Math.hypot(dx, dz))); dx *= q; dz *= q; } const u = BODY[i][0], t = Math.abs(u) > .09 ? (dx * tx + dz * tz) * .6 : 0; if (t) { spin += t / u; dx -= tx * t; dz -= tz * t; } if (Math.abs(dx) > Math.abs(x)) x = dx; if (Math.abs(dz) > Math.abs(z)) z = dz; if (Math.abs(dy) > Math.abs(y)) y = dy; w = Math.max(w, Math.hypot(dx, dz, s.air ? dy : 0)); } left = w; if (!w) break; hit = Math.max(hit, w); p.x += x; p.z += z; C.yaw += clamp(spin, -.12, .12); if (s.air) { p.y += y; if (y > 0 && s.vy < 0) held = true; if (y < 0 && s.vy > 0) s.vy *= .4; } }
    // 그래도 얇은 벽을 넘어갔거나 좁은 틈에 끼면 바로 앞의 자리로 되돌린다
    place(NOW); let cross = left > .012 || roof > Math.max(.012, (s.roof ?? 0) + .001) || Math.hypot(p.x - P0.x, p.z - P0.z) > Math.abs(s.speed) * h + .10; for (let i = 0; i < 4 && !cross; i++) { F1.subVectors(NOW[i], WAS[i]); const l = F1.length(); if (l > 1e-4) cross = !!solid.ray(WAS[i], F1.multiplyScalar(1 / l), l, false); }
    if (cross) { p.copy(P0); C.yaw = s.yaw0 ?? C.yaw; if (s.h0) { [s.hf, s.hb] = s.h0; s.lift = s.h0[2].slice(); } if (s.air) { held = s.vy <= 0; if (s.vy > 0) s.vy *= .8; } s.speed *= .5; s.jam += h * .5; hit = 1; place(NOW); } for (let i = 0; i < 4; i++) WAS[i].copy(NOW[i]); P0.copy(p); s.yaw0 = C.yaw; if (!cross) s.roof = roof; s.h0 = [s.hf, s.hb, s.lift.slice()];
    // 모서리에 걸려 떨어지지 못하면 조금씩 밀어 내린다
    if (s.air && held) { s.vy = Math.max(s.vy, -1.2); s.hang = (s.hang ?? 0) + h; if (s.hang > .15) { s.speed = Math.cos(s.hang * 3.1) * 1.1; if (s.hang > .5) C.yaw += 2.6 * h; } } else if (s.air) s.hang = Math.max(0, (s.hang ?? 0) - h * .3); else s.hang = 0;
  }
  // 벽에 밀리면 빠르기를 줄이고, 벽을 따라 몸을 돌린다. s.real: 떨림을 뺀, 정말 나아간 빠르기
  const L = C.limit; if (L) { const x = clamp(p.x, L[0], L[1]), z = clamp(p.z, L[2], L[3]); if (x !== p.x || z !== p.z) { p.x = damp(p.x, x, dt, .05); p.z = damp(p.z, z, dt, .05); s.speed = damp(s.speed, 0, dt, .08); } }
  // 높은 가장자리에서는 멈춰 선다. 계속 밀면 뛰어내린다
  if (C.climb && s.x0 !== undefined && !s.air) {
    const c = Math.cos(C.yaw) * Math.sign(s.speed || 1), k = -Math.sin(C.yaw) * Math.sign(s.speed || 1), open = (x, z) => solid.floor(x + c * .13, p.y + .35, z + k * .13, 2) < -1e8 && solid.floor(x + c * .02, p.y + .35, z + k * .02, 2) < p.y + .35; const at = open(p.x, p.z); if (at && s.speed || s.cling) { s.cling = false; s.edge = (s.edge ?? 0) + (go > .2 ? dt : 0); if (s.edge > .55 && !C.ban?.(p.x + c * .7, p.z + k * .7, solid.floor(p.x + c * .7, p.y + .3, p.z + k * .7, 30))) { s.edge = 0; s.air = true; s.vy = 1.5; s.fell = 0; s.speed = 1.5; s.late = .8; s.firm = false; } else if (at) { const x = p.x, z = p.z; if (!open(x, s.z0)) p.z = s.z0; else if (!open(s.x0, z)) p.x = s.x0; else { p.x = s.x0; p.z = s.z0; } s.speed = damp(s.speed, 0, dt, .05); } } else s.edge = Math.max(0, (s.edge ?? 0) - dt * 2);
  }
  if (C.ban && s.x0 !== undefined) {      // 가지 않을 곳(물) 앞에서는 가장자리를 따라간다. 뛰어서 건너가려 해도 발밑의 바닥으로 본다
    const wet = (x, z) => C.ban(x, z, solid.floor(x, p.y + .3, z, 30)); if (wet(p.x, p.z)) { const x = p.x, z = p.z, { x0, z0 } = s; if (wet(x0, z0)) s.fell = 9; else { p.x = x0; p.z = z0; for (const [a, b] of [[x, z0], [x0, z]]) { if (wet(a, b)) continue; p.x = a; p.z = b; place(NOW); F1.set(a - x0, 0, b - z0); const l = F1.length(); if (l < 1e-5) { p.x = x0; p.z = z0; continue; } F1.multiplyScalar(1 / l); if ([.12, .24].some(h => solid.ray(P1.set(x0, p.y + h, z0), F1, l + .03, false)) || NOW.some((q, i) => solid.push(T3.copy(q), BODY[i][2], N1) > .004)) { p.x = x0; p.z = z0; } else break; } hit = Math.max(hit, .001); } } }
  s.bar = hit > .0004 ? .2 : Math.max(0, (s.bar ?? 0) - dt);
  const dx = p.x - (s.x0 ?? p.x), dz = p.z - (s.z0 ?? p.z), real = dt > 0 ? Math.hypot(dx, dz) / dt : 0; s.mx = damp(s.mx ?? 0, dx / Math.max(dt, .001), dt, .12); s.mz = damp(s.mz ?? 0, dz / Math.max(dt, .001), dt, .12); s.real = Math.hypot(s.mx, s.mz); s.x0 = p.x; s.z0 = p.z; if (hit > .0004 && s.speed > .05) { s.speed = Math.min(s.speed, Math.max(real, .10)); if (real > .08 && !s.air) C.yaw += clamp(wrap(Math.atan2(-dz, dx) - C.yaw), -3.5 * dt, 3.5 * dt); }
  v.set(Math.cos(C.yaw) * s.speed, s.vy, -Math.sin(C.yaw) * s.speed);
  // 좁은 틈에 걸리면 둘레에서 몸이 들어갈 자리를 찾아 비켜난다
  if (s.hang > .5 || s.jam > .5 || s.twist > 1.6) {
    const y0 = p.y, w0 = C.yaw, m0 = V().copy(WAS[2]); P0.copy(p); let ok = false; for (let i = 0; i < 48 && !ok; i++) { const a = i * 2.4, r = .12 + (s.hang > 1.1 ? .8 : s.twist > 1.6 || s.jam > 1 ? .5 : .30) * i / 48; C.yaw = w0 + (i % 3 - 1) * .9; p.set(P0.x + Math.cos(a) * r, y0 + (i % 2) * .12, P0.z + Math.sin(a) * r); place(NOW); ok = true; for (let k = 0; k < 4 && ok; k++) { F1.copy(NOW[k]); if (solid.push(F1, BODY[k][2], N1) > .002) ok = false; } for (let k = 0; k < 3 && ok; k++) { F1.subVectors(NOW[k + 1], NOW[k]); const l = F1.length(); ok = !solid.ray(NOW[k], F1.multiplyScalar(1 / l), l, false); } if (ok) { for (const u of [0, 1, 2]) { u > 1 ? P1.copy(P2).setY(P2.y + .24) : u ? P1.copy(P0).setY(y0 + .24) : P1.copy(m0); u ? F1.copy(p).setY(p.y + .24) : F1.copy(NOW[2]); F1.sub(P1); const l = F1.length(); if (solid.ray(P1, F1.multiplyScalar(1 / l), l, false)) ok = false; } ok = ok && f(p.x, p.z, p.y, .1) > -1e9 && !C.ban?.(p.x, p.z, solid.floor(p.x, p.y + .3, p.z, 30)); } }
    if (ok) { place(WAS); s.yaw0 = C.yaw; s.x0 = p.x; s.z0 = p.z; s.h0 = null; s.speed = s.hang = s.jam = s.block = s.twist = 0; C.slip = (C.slip ?? 0) + 1; } else { p.copy(P0); C.yaw = w0; }
  }
  // 안전한 자리를 기억해 두고, 떨어지거나 끼면 돌아간다
  s.jam = mag && s.real < .04 && !s.air ? s.jam : Math.max(0, s.jam - dt * 3); s.mark += dt; if (!s.air && !hit && s.mark > .4) { const q = C.safe[C.safe.length - 1]; if (!q || q.distanceTo(p) > .25) { C.safe.push(p.clone()); if (C.safe.length > 12) C.safe.shift(); } s.mark = 0; }
  if (p.y < C.fall || solid.ground?.(p.x, p.z) > p.y + .4 || s.fell > 8 || s.air && (s.fell > 6 || s.hang > 2.5) || s.jam > 1.6 || s.twist > 3) { C.why = s.jam > 1.6 || s.twist > 3 ? 'jam' : s.hang > 2.5 ? 'hang' : 'fall'; const q = C.safe.length > 3 ? C.safe.splice(-3)[0] : C.safe[0]; q ? p.copy(q) : C.first(); s.air = false; s.vy = s.speed = s.jam = s.fell = s.hang = s.twist = s.hf = s.hb = 0; s.was = false; s.h0 = null; s.lift = [-1, -1, -1, -1]; C.lost = (C.lost ?? 0) + 1; C.cam.py = p.y; C.cam.vy = 0; pose.jumped = true; }
  // 몸짓
  const g = s.air ? solid.floor(p.x, p.y + .1, p.z, 12) : p.y; C.high = g > -1e9 ? Math.max(0, p.y - g) : 9; s.seen -= dt; if (s.seen < 0) { const r = Math.sin(C.t * 12.9898) * 43758.5453, q = r - Math.floor(r); s.lk = q < .25 ? [0, 0] : [(q - .6) * 2.0, (((q * 7) % 1) - .45) * .5]; s.seen = .9 + ((q * 13) % 1) * 2.6; }
  pose.speed = s.air ? 0 : Math.abs(s.speed) * (back ? .6 : 1); pose.turn = s.turn * step01(.05, .8, Math.abs(s.speed)); pose.air = s.air; pose.vy = s.vy; pose.sit = s.sit && !s.air ? 1 : 0; pose.hf = s.hf; pose.hb = s.hb; pose.look = Math.abs(s.speed) > .1 ? [clamp(s.turn * .14, -.45, .45), 0] : s.lk; pose.at = p; pose.yaw = C.yaw; pose.light = clamp(C.sun.intensity * .9, 0, 1) * (C.dim?.() ? .45 : 1);
  pose.foot ??= (x, z, y) => { const q = C.solid.floor(x, y + .38, z, .85); return q > -1e9 ? q : null; }; const r = C.body.root; r.position.copy(p); r.quaternion.setFromAxisAngle(Y, C.yaw); if (C.climb) { let a = 0; if (!s.air && solid.floor(p.x, p.y + .2, p.z, .6) > -1e8) { const n = solid.hit.n; a = clamp(Math.atan2(n.x * Math.sin(C.yaw) + n.z * Math.cos(C.yaw), n.y), -.7, .7) * .8; } s.roll = damp(s.roll ?? 0, Math.abs(a) < .06 ? 0 : a, dt, .12); r.quaternion.multiply(QA.setFromAxisAngle(W1.set(1, 0, 0), s.roll)); } r.updateMatrixWorld(true); C.body.pose(dt, pose);
}
// ── 벽 타기. 벽을 바닥처럼 펴서 걷고(up), 처마 밑에서는 바깥으로 뛰어 처마 끝을 앞발로 잡은 뒤(leap) 몸을 끌어올려 넘는다(over)
//   w는 벽에 붙은 발밑, n은 벽에서 바깥쪽이다. 몸은 머리가 위, 배가 벽 쪽이다. 편 좌표는 x가 위, y가 바깥, z가 옆(Y×n)
const W0 = V(), W1 = V(), W2 = V(), W3 = V(), NEG = V(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), MB = new THREE.Matrix4();
const basis = (q, t, n) => q.setFromRotationMatrix(MB.makeBasis(t, n, W3.crossVectors(t, n)));
// (x, y, z)에서 -n 쪽으로 본 벽이 얼마나 나와 있는지. 들어가 있으면 음수, 벽이 없으면 null
const skin = (C, x, y, z, n, out = .5, deep = .45) => { const h = C.solid.ray(W0.set(x + n.x * out, y, z + n.z * out), NEG.copy(n).negate(), out + deep, false); return h ? out - h.d : null; };
// 벽을 차고 처마 끝까지 뛰는 길. r.a에서 떠서 처마 밑을 지나 끝의 바깥으로 올라간다
const hop = (r, w, n, t, o) => { const s = 1 - t, d = 2 * s * t * (r.e * .62 + .12) + t * t * (r.e + .05), y = s * s * r.a + 2 * s * t * (r.a + .04) + t * t * (r.lip.y - .33); return o.set(w.x + n.x * d, y, w.z + n.z * d); };
// p에 yaw로 섰을 때 몸이 들어가는지. rise: 앞으로 갈수록 높아지는 비탈
const fits = (C, p, yaw, rise = 0, e = .004) => BODY.every(([a, b, r]) => C.solid.push(W3.set(p.x + Math.cos(yaw) * a, p.y + a * rise + b + .012, p.z - Math.sin(yaw) * a), r) < e);
const GRIP = [-.125, .10];      // 벽을 탈 때 발이 닿는 높이
// 발이 닿을, 눈에 보이는 면. 돌 사이의 깊은 틈이면 null
const touch = (C, x, y, z, n) => { const d = C.solid.see(W0.set(x + n.x * .4, y, z + n.z * .4), NEG.copy(n).negate(), .8); return d === null ? null : .4 - d; };
// 벽의 자리 w에서 올라설 길을 찾는다. { a: 벽을 떠날 높이, e: 모서리가 벽에서 나온 길이, lip: 넘을 모서리, slope: 그 위의 비탈, flat: 처마 없이 바로 넘는 벽, in: 그 위에 설 깊이 }. 없으면 null
function route(C, w, n) {
  const S = C.solid, o = V(), b = V(), y0 = w.y, up = (d, y) => { const h = S.ray(o.set(w.x + n.x * d, y, w.z + n.z * d), Y, 18, false); return h ? y + h.d : Infinity; }, top = (d, y, far) => S.floor(w.x + n.x * d, y, w.z + n.z * d, far), room = (d, y) => !S.ray(o.set(w.x + n.x * d, y + .03, w.z + n.z * d), Y, .30, false) && S.push(o.set(w.x + n.x * d, y + .20, w.z + n.z * d), .11) < .02, slope = (d, t) => { const a = top(d - .35, t + .75, 1.4); return a > -1e8 ? clamp(Math.atan2(a - t, .35), -.4, .95) : 0; };
  const land = (d, t, q) => fits(C, V(w.x + n.x * d, t, w.z + n.z * d), Math.atan2(n.z, -n.x), Math.tan(q), .03);
  let end = null, last = 0, jut = false; for (let y = y0 + .15; y < y0 + 17; y += .15) { const k = skin(C, w.x, y, w.z, n); if (k === null || k < last - .4) { end = y; break; } if (k > last + .12) jut = true; last = k; } const u0 = up(Math.max(.16, last + .12), y0 + .1), plain = end !== null && u0 > end + .5;
  const over = () => {      // 처마 없이 끝나는 벽
    for (const d of [.16, .28, .09]) { const t = top(last - d, end + .35, .9); if (t > y0 + 1.6 && up(last - d, t + .05) < t + 1.4) continue; if (t > y0 + 1.6 && ![.5, 1.2, 2, 3].some(q => up(last + q, y0 + .1) === Infinity)) return null;      // 하늘이 보이지 않는 방 안에서는 들보와 천장 위로 올라가지 않는다
      if (t > y0 + .1 && room(last - d, t) && land(last - d, t, slope(last - d, t))) return { a: t - .34, e: last, lip: V(w.x + n.x * last, t, w.z + n.z * last), slope: slope(last - d, t), flat: true, in: d }; } return null; };
  if (plain && !jut) return over() ?? eave(); const r = eave(); return r || !plain ? r : over();
  function eave() {
    // 처마 끝: 위로 쏜 선이 갑자기 멀리 가는 곳
    let e = null, u = up(.16, y0 + .1), low = u; if (u === Infinity) return null; for (let d = .26; d < 5.1; d += .1) { const q = up(d, y0 + .1); if (q > u + .8) { let i = d - .1, j = d; for (let k = 0; k < 4; k++) { const m = (i + j) / 2; if (up(m, y0 + .1) > u + .8) j = m; else i = m; } e = i; break; } u = q; low = Math.min(low, q); } if (e === null) return null;
    const t = top(e - .10, u + 1.1, 1.6), t2 = top(e - .32, u + 1.3, 1.9); if (t < u - .05 || t2 < -1e8 || !room(e - .3, t2)) return null; const r = { a: 0, e, lip: V(w.x + n.x * e, t, w.z + n.z * e), slope: slope(e - .08, t) }; { const g = top(e - .24, t + .6, 1.2); if (g > -1e8 && !land(e - .24, g, r.slope)) return null; } r.e += S.edge(r.lip, n);
    for (let i = 0; i < 8; i++) { const a = Math.min(low - .34 - .10 * r.e, (end ?? 1e9) - .3) - i * .2; r.a = Math.max(y0, a); let ok = true; for (let q = 1; q <= 14 && ok; q++) { hop(r, w, n, q / 14, b).addScaledVector(n, .11); b.y += .02; ok = S.push(b, .075) < .01; } if (ok && !S.ray(o.set(w.x + n.x * .12, r.a + .1, w.z + n.z * .12), n, r.e, false)) return r; if (a <= y0) return null; }
    return null;
  }
}
// 지붕 밑이라 바로 오를 수 없는 벽의 자리 w에서, 하늘이 열린 쪽의 가까운 기둥이나 벽을 찾는다. { w: 옮겨 붙을 자리, n: 그 바깥쪽, r: 거기서 올라설 길, pts: 돌아 나가는 길 }. 없으면 null
function aside(C, w, n, high, pole) {
  const S = C.solid, o = V(), y = w.y, dir = a => V(Math.cos(a), 0, -Math.sin(a)), from = (m, d, s, h) => o.set(w.x + n.x * .2 + m.x * d + m.z * s, y + h, w.z + n.z * .2 + m.z * d - m.x * s);
  const sky = m => { for (let d = 0; d < 9.3; d += .3) if (!S.ray(from(m, d, 0, .3), Y, 18, false)) return d; return Infinity; }, clear = (m, d) => [0, .7, -.7].some(s => (!s || !S.ray(from(m, 0, 0, .9), W3.set(m.z * s / .7, 0, -m.x * s / .7), .75, false)) && [.5, .9].every(h => !S.ray(from(m, 0, s, h), m, Math.max(d, .3), false)));
  const L = []; for (let i = 0; i < 12; i++) { const a = Math.atan2(-n.z, n.x) + i * Math.PI / 6, m = dir(a), d = sky(m); if (d < 9.3 && clear(m, d)) L.push({ a, m, d }); } L.sort((a, b) => a.d - b.d); const used = [];
  for (const q of L) {
    if (used.length > 1) break; if (used.some(u => u.dot(q.m) > .6)) continue; let m = q.m, end = q.d;      // 처마 끝의 두 점을 이은 선에 직각인 쪽으로 다듬는다
    { const e = [-.35, .35].map(t => { const u = dir(q.a + t); let a = Infinity; for (let d = Math.max(0, q.d - .5); d < q.d + 1.6; d += .1) if (!S.ray(from(u, d, 0, .3), Y, 18, false)) { a = d; break; } return a < 1e9 ? V(u.x * a, 0, u.z * a) : null; }); if (e[0] && e[1] && e[0].distanceTo(e[1]) > .3) { const t = e[0].sub(e[1]).normalize(), u = V(-t.z, 0, t.x); if (u.dot(m) < 0) u.negate(); if (u.dot(m) > .8) m = u; } for (const u of [n, V(n.z, 0, -n.x), V(-n.z, 0, n.x), V(-n.x, 0, -n.z)]) if (u.dot(m) > .97) m = u.clone(); } used.push(q.m);
    const far = end + .5, H = []; for (let s = -3.4; s < 3.45; s += .1) { const h = S.ray(from(m, far, s, .55), NEG.copy(m).negate(), far + .45, false); H.push(h && h.n.dot(m) > .45 ? { s, t: far - h.d, p: h.p.clone(), n: V(h.n.x, 0, h.n.z).normalize() } : null); }
    const out = m; 
    const T = H.filter((h, i) => h && h.t > (pole ? -.4 : -.05) && !(H[i - 1]?.t > h.t + 1e-3 || H[i + 1]?.t > h.t + 1e-3)).sort((a, b) => Math.abs(a.s) - Math.abs(b.s)); let tries = 0, last = null;
    for (const h of T) {
      if (last !== null && Math.abs(h.s - last) < .25) continue; if (++tries > 7) break; last = h.s; const i = H.indexOf(h); m = [H[i - 1], H[i + 1]].some(e => e && Math.abs(e.t - h.t) < .12 && e.n.dot(h.n) > .995) ? h.n : out; if (C.ban?.(h.p.x + m.x * .4, h.p.z + m.z * .4, S.floor(h.p.x + m.x * .4, y + .5, h.p.z + m.z * .4, 30))) continue;
      const B = V(h.p.x, y + .75, h.p.z); if (!C.climb(B.x, B.y, B.z, m)) continue; const near = (C.pos.x - B.x) * m.x + (C.pos.z - B.z) * m.z > .12 && Math.hypot(C.pos.x - B.x, C.pos.z - B.z) < 1; if (near) B.y = y; const r = route(C, B, m); if (!r) continue; if (near) return { w: B, n: m, r, near };
      const A = V(w.x, high, w.z), X = V(m.z, 0, -m.x), side = Math.sign((A.x - B.x) * X.x + (A.z - B.z) * X.z) || 1;
      for (const g of [.5, .75, 1.05]) for (const z of [side, -side]) { const pts = [A, A.clone().addScaledVector(n, .4), B.clone().addScaledVector(m, -.2).addScaledVector(X, z * g), B.clone().addScaledVector(m, .42).addScaledVector(X, z * g * .6), B], c = V(), N = Math.ceil(track(pts, C.pos.y).len / .22); let ok = true; for (let i = 1; i < N && ok; i++) { const t = i / N; swing(pts, t, c); if (pts.low !== null && Math.abs(S.floor(c.x, pts.low + .3, c.z, 1) - pts.low) > .12 && c.y < pts.low + .3) { ok = false; break; } c.y += .16; if (t < .25 && (c.x - A.x) * n.x + (c.z - A.z) * n.z < .2 || t > .75 && (c.x - B.x) * m.x + (c.z - B.z) * m.z < .2) continue; ok = S.push(o.copy(c), .125) < .012; } if (ok) return { w: B, n: m, r, pts }; }
    }
  }
  return null;
}
// 돌아 나가는 길. 점들을 매끈하게 잇고, 고른 빠르기로 가도록 길이를 재어 둔다. 짧으면 한 번에 날고, 길면(low: 바닥의 높이) 내려서 달리다가 뛰어오른다
const curve = (p, t, o) => { const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)], f = k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); return o.set(f('x'), 0, f('z')); };
const track = (p, low) => { const a = V(), b = V(), L = [0]; curve(p, 0, a); for (let i = 1; i <= 40; i++) { curve(p, i / 40, b); L.push(L[i - 1] + a.distanceTo(b)); a.copy(b); } return Object.assign(p, { L, len: L[40], low: L[40] > 5.4 ? low : null }); };
const swing = (p, t, o) => { const d = t * p.len, e = p.len - d, n = p.length - 1; let i = 0; while (i < 39 && p.L[i + 1] < d) i++; curve(p, clamp((i + (d - p.L[i]) / Math.max(1e-5, p.L[i + 1] - p.L[i])) / 40, 0, 1), o); o.y = p.low === null ? mix(p[0].y, p[n].y, t) + 1.1 * t * (1 - t) : p.low + Math.max(0, (p[0].y - p.low) * (1 - (d / 1.7) ** 2), (p[n].y - p.low) * (1 - (e / 1.5) ** 2)); return o; };
// 오를 길: 바로 위로, 없으면 조금 오른 뒤 바깥 기둥으로 돌아 나간다
function way(C, w, n) { const r = route(C, w, n); if (r) return r; const h = C.solid.ray(W0.set(w.x + n.x * .2, w.y, w.z + n.z * .2), Y, 3, false), a = w.y + Math.min(.62, (h ? h.d : 3) - .75); if (a < w.y) return null; const q = aside(C, w, n, a); return q && (q.near ? q : { a, e: 0, next: q }); }
// 앞의 벽을 잡는다. 올라설 길이 있을 때만. pole: 스친 기둥일 때(조금 비껴 있어도 잡는다)
function grab(C, s, pole) {
  if (!C.climb) return false; if (s.late > 0) return null; if (!pole) s.late = .3; const p = C.pos, S = C.solid, c = Math.cos(s.aim), k = -Math.sin(s.aim), look = o => S.ray(W0.set(p.x - c * .05 - k * o, p.y + .26, p.z - k * .05 + c * o), W1.set(c, 0, k), o === 0 && !pole ? .60 : .62, false); let h = null; if (!pole) h = look(0); else { let a = 0, m = 0; for (let o = -.36; o < .37; o += .09) { const q = look(o); if (q && Math.abs(q.n.y) < .3) { a += o; m++; } } if (!m || m > 6) return false; a /= m; for (const e of [.5, -.5]) if (look(a + e)) return false; if (S.ray(W0.set(p.x - c * 2.2, p.y + .4, p.z - k * 2.2), Y, 18, false)) return false; h = look(a); } if (!h || Math.abs(h.n.y) > .45) return false;
  const n = V(h.n.x, 0, h.n.z).normalize(), w = V(h.p.x, p.y + .20, h.p.z); if (!pole && n.x * c + n.z * k > -.6 || !C.climb(w.x, w.y, w.z, n)) return false; if (pole) n.set(-c, 0, -k);
  let r = null; if (pole) { if (s.post && Math.hypot(s.post[0] - w.x, s.post[1] - w.z) < .3) return false; r = aside(C, w, n, w.y + .6, true); if (!r?.near) { s.post = [w.x, w.z]; return false; } w.copy(r.w); n.copy(r.n); r = r.r; } else for (const o of [0, .3, -.3, .6, -.6, 1, -1]) { W2.set(w.x + n.z * o, w.y, w.z - n.x * o); if (o) { if (s.bad && Math.hypot(s.bad[0] - w.x, s.bad[1] - w.z) < .5) break; const e = skin(C, W2.x, w.y + .3, W2.z, n); if (e === null || Math.abs(e) > .12) continue; } r = route(C, W2.clone(), n); if (r) { r.side = o; break; } } if (!r) { r = way(C, w, n); if (r?.near) { w.copy(r.w); n.copy(r.n); r = r.r; } } if (!r) return false;
  s.climb = { ph: 'grab', t: 0, fs: C.body.legs && paws(C), n, w, r, q0: C.body.root.quaternion.clone(), p0: p.clone(), at: V(), u: 0, v: 0, sv: 0, off: 0, hf: 0, id: C.nth = (C.nth ?? 0) + 1 }; Object.assign(s, { air: false, vy: 0, sit: false, shut: 0, speed: 0 }); return true;
}
// 벽에서 걷기로 돌아간다
function letGo(C, s, more) { s.climb = null; s.was = false; s.h0 = null; s.lift = [-1, -1, -1, -1]; s.hf = s.hb = s.turn = s.jam = s.hang = s.twist = s.fell = s.block = s.edge = s.roll = s.mx = s.mz = 0; s.x0 = C.pos.x; s.z0 = C.pos.z; s.real = 1; Object.assign(s, more); Object.assign(C.P, { frame: 0, wall: 0, hold: null, reach: null, slant: 0, at: C.pos, yaw: C.yaw, turn: 0 }); C.body.root.position.copy(C.pos); C.body.root.quaternion.setFromAxisAngle(Y, C.yaw); }
// 화면에서 본 키의 방향을 벽의 위아래와 옆으로 바꾼다. 벽을 잡을 때 밀던 키는 뗄 때까지 '위'이다. 새로 누르면 카메라가 옆에서 볼 때만 돌려 읽는다
function steer(C, k, I, face) {
  const m = Math.min(1, Math.hypot(I.x, I.y)), a = Math.atan2(-I.x, I.y); if (C.eyes) return I; if (m < .12) { k.held = null; return I; } if (k.held === undefined) k.held = a; let t = a; if (k.held !== null) t = a - k.held; else { const q = Math.round(wrap(C.cam.yaw - face) / (Math.PI / 2)); if (Math.abs(q) === 1) t = a + q * Math.PI / 2; } return { ...I, x: -m * Math.sin(t), y: m * Math.cos(t) };
}
// 네 발의 지금 자리(세계)
const PAWS = ['fL', 'fR', 'hL', 'hR'], paws = C => Object.fromEntries(PAWS.map(n => [n, C.body.root.localToWorld(C.body.legs[n].loc.clone())]));
// 벽에서 바닥에 내려선다. o: 설 자리. 앞발은 벽을 짚고 있다가 나중에 내린다
function down(C, k, o) { const R = C.body.root, c = Math.cos(C.yaw), q = -Math.sin(C.yaw), g = (x, z) => { const a = V(o.x + c * x - q * z, 0, o.z + q * x + c * z), y = C.solid.floor(a.x, o.y + .3, a.z, .7); a.y = y > -1e8 ? y : o.y; return a; }; Object.assign(k, { ph: 'down', t: 0, p0: C.pos.clone(), q0: R.quaternion.clone(), to: o.clone(), f0: paws(C), f1: { fL: g(.112, .033), fR: g(.112, -.033), hL: g(-.138, .036), hR: g(-.138, -.036) }, H: { fL: V(), fR: V(), hL: V(), hR: V() } }); }
// 벽 w 앞의 바닥에서 설 자리. 없으면 null
function below(C, k, far, loose) { const n = k.n, face = Math.atan2(n.z, -n.x); for (const d of [.38, .32, .46]) { const o = V(k.w.x + n.x * d, k.w.y, k.w.z + n.z * d), g = C.solid.floor(o.x, o.y + .2, o.z, far + .2); if (!(g > o.y - far) || C.ban?.(o.x, o.z, g)) continue; o.y = g; if (fits(C, o, face) || loose && d === .38) return o; } return null; }
function climb(C, I, dt) {
  const s = C.S, k = s.climb, p = C.pos, pose = C.P, n = k.n, r = k.r, R = C.body.root, S = C.solid, y0 = p.y, face = Math.atan2(n.z, -n.x); k.t += dt; s.still = 0; C.high = 0; I = steer(C, k, I, face); basis(QB, Y, n); if (k.ph !== 'grab') C.yaw = face;
  Object.assign(pose, { land: 0, jumped: false, ready: 0, sit: 0, turn: 0, look: [0, 0], light: clamp(C.sun.intensity * .9, 0, 1), wall: 1, hold: null, frame: k.id, at: k.at.set(k.u, k.off, k.s ??= 0), yaw: 0, air: true, speed: 0, hf: 0, hb: 0, slant: 0, reach: GRIP });
  const wall = (x, z) => touch(C, k.w.x + n.z * (z - k.s), k.w.y + x - k.u, k.w.z - n.x * (z - k.s), n), H = k.H ??= { fL: V(), fR: V(), hL: V(), hR: V() }; let foot = () => k.off;      // 발의 높이는 벽면(k.w)에서 바깥으로 잰다. 디딘 발은 몸이 나아가도 그 돌에 남는다
  if (k.ph === 'grab') {      // 앞발로 벽을 짚고 몸을 세운다
    const t = Math.min(1, k.t / (k.T ??= Math.max(.26, k.p0.distanceTo(k.w) / 3))), e = t * t * (3 - 2 * t); p.lerpVectors(k.p0, k.w, e).addScaledVector(n, Math.sin(Math.PI * e) * .06); R.quaternion.copy(k.q0).slerp(QB, e); C.yaw += wrap(face - C.yaw) * Math.min(1, dt * 14); pose.vy = 1.6; if (t >= 1) k.ph = 'up';
    if (!k.f1) { k.f0 = k.fs; k.f1 = {}; for (const q of PAWS) { const f = q[0] === 'f', x = f ? .157 : -.138, z = (f ? .046 : .050) * (q[1] === 'L' ? 1 : -1), a = clamp(wall(k.u + x, z) ?? 0, GRIP[0], GRIP[1]); k.f1[q] = k.w.clone().addScaledVector(Y, x).addScaledVector(n, a).add(W1.set(n.z * z, 0, -n.x * z)); } } if (k.f0) { for (const [i, q] of PAWS.entries()) { const e = i < 2 ? step01(i * .08, .62 + i * .1, t) : step01(.34 + (i - 2) * .1, .86 + (i - 2) * .14, t); H[q].lerpVectors(k.f0[q], k.f1[q], e).addScaledVector(n, Math.sin(Math.PI * e) * .05); } pose.hold = H; }      // 앞발부터 벽을 짚고, 뒷발은 바닥을 밀다가 따라 올린다
  } else if (k.ph === 'up') {
    if ((I.tap && k.t > .45 || I.down) && [[.24, 0], [.24, 1.57], [.24, -1.57], [.13, 1.57], [.13, -1.57]].some(([d, a]) => { const o = p.clone().addScaledVector(n, d + Math.max(0, -k.off)), w = Math.atan2(-n.z, n.x) + a; if (!fits(C, o, w)) return false; p.copy(o); C.yaw = w; return true; })) { return letGo(C, s, { air: true, vy: 1.6, speed: 1.5, late: .9 }); }      // 벽을 차고 뛰어내린다
    const up = r.side && !k.sided ? 0 : I.y > .15 ? I.run ? 2.1 : 1.25 : I.y < -.15 ? -1 : 0; let side = Math.abs(I.x) > .3 ? I.x * .7 : 0; if (r.side && !k.sided && I.y > .15 && !side) { side = Math.sign(r.side) * .7; if (Math.abs(r.side) < Math.abs(k.sv) * dt * 1.5) k.sided = true; }      // 길이 옆에 있으면 비켜 간다
    k.v = damp(k.v, up, dt, .10); k.sv = damp(k.sv, side, dt, .08);
    if (Math.abs(k.sv) > .02) { const d = k.sv * dt, a = skin(C, k.w.x + n.z * (d + Math.sign(d) * .09), k.w.y + .15, k.w.z - n.x * (d + Math.sign(d) * .09), n, .35, .2); if (a !== null && Math.abs(a - k.off) < .15) { k.w.x += n.z * d; k.w.z -= n.x * d; k.s += d; if (r.side) r.side -= d; k.moved = Math.abs(side) > 0 && !r.side; } else { k.sv = 0; if (r.side && !k.sided) k.sided = k.moved = true; } }
    if (k.moved && k.v > .1) { k.moved = false; k.r = r.next ? way(C, k.w, n) : route(C, k.w, n); if (!k.r || k.r.near) k.r = { ...r, a: k.w.y }; k.dead = k.r.a === k.w.y; }
    if (k.dead && I.y > .15) { k.no = (k.no ?? 0) + dt; if (k.no > .35) { k.no = 0; C.say('여기는 오를 수 없어요'); const o = below(C, k, .7); if (o) { s.bad = [k.w.x, k.w.z]; down(C, k, o); } } }      // 비켜 간 자리에서도 길이 없으면 다시 내려선다      // 옆으로 옮겼으면 길을 다시 찾는다
    let q = k.v * dt, go = false; if (q > 0 && k.w.y + q >= k.r.a) { q = Math.max(0, k.r.a - k.w.y); go = !k.dead && !(k.r.side && !k.sided); } k.w.y += q; k.u += q;
    k.idle = Math.abs(k.v) + Math.abs(k.sv) < .12 && !up && !side ? (k.idle ?? 0) + dt : 0; if (q < 0 && !(k.idle > 0) || k.idle > .3) { const o = below(C, k, q < 0 && !k.idle ? .24 : .55, q < 0); if (o) down(C, k, o); else if (k.idle) k.idle = -2; }      // 내려오다 바닥에 닿았거나, 바닥 가까이에서 멈췄으면 내려선다
    // 몸은 발이 닿은 돌에 붙인다. 배 밑에 튀어나온 돌이 있으면 그만큼 뜬다
    const F = (o, z = 0) => { const a = wall(k.u + o, k.s + z); return a === null ? null : clamp(a, k.off - .22, k.off + .22); }, top = (...l) => { const a = l.filter(v => v !== null); return a.length ? Math.max(...a) : null; }, a = top(F(.157, .046), F(.157, -.046)), b = top(F(-.138, .05), F(-.138, -.05)), m = top(F(0), F(.10), F(-.07), k.v > 0 ? F(.22) : null), hi = a ?? b ?? m ?? k.off, lo = b ?? a ?? m ?? k.off; k.off = damp(k.off, Math.max((hi + lo) / 2, (m ?? -9) - .055), dt, .07); k.hf = damp(k.hf, clamp((hi - lo) / 2, -.09, .09), dt, .07);
    p.copy(k.w).addScaledVector(n, k.off); R.quaternion.copy(QB); k.at.set(k.u, k.off, k.s); Object.assign(pose, { air: false, vy: 0, speed: Math.hypot(k.v, k.sv), slant: Math.abs(k.sv) + Math.abs(k.v) > .05 ? Math.atan2(k.sv, k.v) : 0, hf: k.hf, hb: -k.hf }); foot = wall;
    if (go) { k.t = 0; if (k.r.next) { k.ph = 'swing'; const q = k.r.next, A = q.pts[0]; A.copy(k.w).addScaledVector(n, k.off); q.pts[1].copy(A).addScaledVector(n, .4); track(q.pts, q.pts.low ?? 0); k.T = .36 + .17 * q.pts.len; k.was = p.clone(); k.turn = Math.abs(wrap(Math.atan2(q.n.z, -q.n.x) - C.cam.yaw)) > 1.2; } else if (k.r.flat) { k.ph = 'over'; k.r.lip.set(k.w.x + n.x * k.r.e, k.r.lip.y, k.w.z + n.z * k.r.e); k.o0 = k.off - k.r.e; } else { k.ph = 'leap'; k.T = .30 + .15 * k.r.e; k.w.addScaledVector(n, 0); } }
  } else if (k.ph === 'down') {      // 벽에서 바닥으로 내려선다
    const t = Math.min(1, k.t / (.30 + .25 * (k.p0.y - k.to.y))), e = t * t * (3 - 2 * t); p.lerpVectors(k.p0, k.to, e).addScaledVector(n, Math.sin(Math.PI * e) * .03); R.quaternion.copy(k.q0).slerp(QA.setFromAxisAngle(Y, face), e); pose.wall = 1 - e; for (const [i, q] of PAWS.entries()) { const u = i < 2 ? step01(.30 + i * .14, .86 + i * .14, t) : step01((i - 2) * .12, .50 + (i - 2) * .12, t); H[q].lerpVectors(k.f0[q], k.f1[q], u).addScaledVector(n, Math.sin(Math.PI * u) * .05); } pose.hold = H; if (t >= 1) { p.copy(k.to); letGo(C, s, { late: .3 }); Object.assign(pose, { air: false }); foot = null; }
  } else if (k.ph === 'swing') {      // 벽을 차고 기둥 사이로 나가, 기둥을 감고 돌아 바깥쪽에 붙는다
    const q = r.next, t = Math.min(1, k.t / k.T), e = mix(t, t * t * (3 - 2 * t), .35), t1 = Math.min(1, e + .12 / q.pts.len); swing(q.pts, e, p); swing(q.pts, t1, W2).sub(p); if (W2.lengthSq() < 1e-6) W2.copy(q.n).negate(); const a = Math.atan2(-W2.z, W2.x); k.fa = k.fa === undefined ? a : k.fa + wrap(a - k.fa) * Math.min(1, dt * 16); const run = q.pts.low !== null && p.y < q.pts.low + .02, tilt = run ? 0 : q.pts.low === null ? mix(.45, -.1, e) : e < .5 ? -.35 : .5;  W1.set(Math.cos(k.fa) * Math.cos(tilt), Math.sin(tilt), -Math.sin(k.fa) * Math.cos(tilt)); W2.set(-Math.cos(k.fa) * Math.sin(tilt), Math.cos(tilt), Math.sin(k.fa) * Math.sin(tilt)); basis(R.quaternion, W1, W2);
    const d = e * q.pts.len, l = q.pts.len - d; if (d < 1) R.quaternion.slerp(QB, 1 - step01(0, 1, d)); if (l < 1) R.quaternion.slerp(basis(QB, Y, q.n), 1 - step01(0, 1, l)); pose.vy = q.pts.low === null ? mix(1.6, -.6, t) : e < .5 ? -1 : 1.4; if (run) { Object.assign(pose, { frame: 0, wall: 0, air: false, at: p, yaw: k.fa, speed: 3.6 }); foot = (x, z, y) => q.pts.low; } C.yaw = k.fa; if (k.turn) C.cam.yaw += clamp(wrap(Math.atan2(q.n.z, -q.n.x) - C.cam.yaw) * 4.5, -4, 4) * dt;
    if (t >= 1) { k.n = q.n; k.w.copy(q.w); k.r = q.r; k.ph = 'up'; k.t = .3; k.u = k.off = k.hf = k.sv = k.s = 0; k.v = .6; k.sided = k.moved = k.dead = false; k.id = C.nth = (C.nth ?? 0) + 1; }
  } else if (k.ph === 'leap') {
    const t = Math.min(1, k.t / k.T), e = clamp((t - .12) / .88, 0, 1), m = mix(e, Math.sin(e * Math.PI / 2), .6); hop(r, k.w, n, m, p); p.addScaledVector(n, k.off * (1 - m)); if (t < .12) p.y -= Math.sin(t / .12 * Math.PI) * .02;
    W1.copy(Y).addScaledVector(n, .38 * Math.sin(e * Math.PI)).normalize(); W2.set(n.z, 0, -n.x).cross(W1); basis(R.quaternion, W1, W2); pose.vy = 1.7 - e; if (t >= 1) { k.ph = 'over'; k.t = 0; }
  } else {      // 앞발로 모서리를 붙들고 몸을 끌어올려 넘는다
    const t = Math.min(1, k.t / .62), L = r.lip, a = step01(.22, .86, t) * (Math.PI / 2 - r.slope), d = mix(-(k.d0 ??= clamp(L.y - y0, .04, .36)), r.in ?? .24, step01(.02, .96, t)); W1.set(-n.x * Math.sin(a), Math.cos(a), -n.z * Math.sin(a)); W2.set(n.x * Math.cos(a), Math.sin(a), n.z * Math.cos(a)); p.copy(L).addScaledVector(W2, mix(r.flat ? 0 : .05, .015, step01(0, .4, t)) + Math.sin(Math.PI * t) * .055).addScaledVector(W1, d); if (k.o0) p.addScaledVector(n, k.o0 * (1 - step01(0, .45, t))); basis(R.quaternion, W1, W2); pose.vy = mix(1.4, -1.2, step01(.08, .45, t)); pose.hold = {};
    k.f0 = k.of ??= paws(C); if (r.flat) { for (const q of ['hL', 'hR']) { if (!k.f0[q]) continue; W3.copy(p).addScaledVector(W1, -.13).addScaledVector(W2, .19); if (t > .5 || W3.distanceTo(k.f0[q]) > .25) k.f0[q] = null; else pose.hold[q] = k.f0[q]; } }      // 뒷발은 벽을 끝까지 밀고, 떨어지면 몸 밑으로 끌어온다
    if (t < .82) { const i = mix(.03, .12, step01(.45, .6, t)); for (const [q, z] of [['fL', .034], ['fR', -.034]]) { const o = H[q].set(L.x - n.x * i + n.z * z, 0, L.z - n.z * i - n.x * z), g = S.floor(o.x, L.y + .35, o.z, .8); o.y = Math.max(L.y - .03, g > -1e8 ? g : L.y); if (t < .22) o.lerp(k.f0[q], 1 - step01(0, .22, t)).addScaledVector(n, Math.sin(Math.PI * step01(0, .22, t)) * .03); pose.hold[q] = o; } }
    if (t >= 1) { const g = S.floor(p.x, p.y + .3, p.z, .8), m = Math.tan(r.slope) * .117; if (g > -1e8) p.y = g; letGo(C, s, { firm: g > -1e8, air: !(g > -1e8), vy: 0, speed: r.in < .2 ? 0 : .3, late: .5, hf: m, hb: -m, edge: -.6 }); C.topped = (C.topped ?? 0) + 1; C.safe.push(p.clone()); if (C.safe.length > 12) C.safe.shift(); Object.assign(pose, { air: false, vy: 0, hf: m, hb: -m }); foot = null; }
  }
  C.vel.set(0, dt > 0 ? (p.y - y0) / dt : 0, 0); R.position.copy(p); R.updateMatrixWorld(true); const f = pose.foot; if (foot) pose.foot = foot; C.body.pose(dt, pose); pose.foot = f;
}
// ── 오를 수 없는 벽. 계속 밀면 앞발로 벽을 짚고 서고, 오를 수 없다고 잠깐 알린다. 밀기를 멈추거나 다른 쪽으로 가면 내려선다
function nope(C, s) {
  if (!C.climb) return false; const p = C.pos, c = Math.cos(s.aim), k = -Math.sin(s.aim), hit = (y, o) => C.solid.ray(W0.set(p.x - k * o, p.y + y, p.z + c * o), W1.set(c, 0, k), .55, false); let h = null; for (const [y, o] of [[.26, 0], [.40, 0], [.14, 0], [.26, .08], [.26, -.08], [.14, .08], [.14, -.08]]) { h = hit(y, o); if (h && Math.abs(h.n.y) < .45 && h.n.x * c + h.n.z * k < -.6) break; } const bare = !h || Math.abs(h.n.y) > .45 || h.n.x * c + h.n.z * k > -.6;      // 벽이 아니라 좁은 틈이나 사람에 막혔으면 말없이 선다
  const q = s.no, same = q && Math.hypot(q.x - p.x, q.z - p.z) < .15 && C.t - q.t < 1; s.no = { x: p.x, z: p.z, t: C.t }; if (!same) { s.shut = -.05; s.late = 0; return false; } const n = bare ? V(-c, 0, -k) : V(h.n.x, 0, h.n.z).normalize(), w = bare ? V(p.x + c * .25, p.y, p.z + k * .25) : V(h.p.x, p.y, h.p.z), out = bare ? 0 : Math.max(0, ...[.06, .14, .2, .33, .5].map(y => skin(C, w.x, p.y + y, w.z, n, .3) ?? 0)), D = .20; w.addScaledVector(n, out); const X = w.x + n.x * D, Z = w.z + n.z * D, flat = Math.abs(C.solid.floor(X, p.y + .3, Z, .8) - p.y) < .1 && !C.ban?.(X, Z, p.y) && !C.solid.ray(W0.set(X, p.y + .1, Z), Y, .6, false) && C.solid.push(W0.set(X, p.y + .24, Z), .09) < .002 && [.1, .24, .4].every(y => { W1.set(X - p.x, 0, Z - p.z); const l = W1.length(); return l < 1e-3 || !C.solid.ray(W0.set(p.x, p.y + y, p.z), W1.multiplyScalar(1 / l), l, false); });      // 설 자리가 비어 있을 때만 몸을 세운다
    // 한자리에서 네 쪽을 다 밀어 보아도 막혔으면 갇힌 것이다. 전에 걷던 자리로 돌려보낸다
    const b = s.trap && Math.hypot(s.trap.x - p.x, s.trap.z - p.z) < .45 ? s.trap : s.trap = { x: p.x, z: p.z, q: 0 }; b.q |= 1 << (Math.round(s.aim / (Math.PI / 2)) & 3); if (b.q === 15) { C.safe = C.safe.filter(q => q.distanceTo(p) > 1); s.trap = null; s.fell = 9; return false; }
    s.paw = { n, w, tall: bare || !flat || skin(C, w.x, p.y + .44, w.z, n) === null ? 0 : 1, t: 0, u: 0, p0: p.clone(), y0: C.yaw, at: V(), H: { fL: V(), fR: V() } }; s.speed = 0; s.no = null; if (!bare) C.say('여기는 오를 수 없어요'); return true;
}
function paw(C, I, dt) {
  const s = C.S, k = s.paw, p = C.pos, n = k.n, pose = C.P, face = Math.atan2(n.z, -n.x), cy = C.cam.yaw + (C.eyes ? C.cam.oy : 0), m = Math.hypot(I.x, I.y), on = !k.off && !I.tap && !I.down && (C.eyes ? I.y > .2 : m > .12 && Math.abs(wrap(cy + Math.atan2(-I.x, I.y) - face)) < 1.0); if (!on) k.off = true;
  k.t += dt; s.still = 0; k.u = clamp(k.u + (on ? dt / .26 : -dt / .20), 0, 1); const e = k.u * k.u * (3 - 2 * k.u) * k.tall, d = .20, x = k.w.x + n.x * d, z = k.w.z + n.z * d; p.x = mix(k.p0.x, x, e); p.z = mix(k.p0.z, z, e); C.yaw = k.y0 + wrap(face - k.y0) * e; C.vel.set(0, 0, 0); C.high = 0;
  const tap = i => .02 * Math.max(0, Math.sin(k.t * 5 + i * Math.PI)) ** 3; for (const [q, o, i] of [['fL', .036, 0], ['fR', -.036, 1]]) { const a = (k.a ??= {})[q] ??= clamp(touch(C, k.w.x + n.z * o, k.p0.y + .49 + i * .02, k.w.z - n.x * o, n) ?? 0, -.10, .02) + .008; k.H[q].set(k.w.x + n.x * a + n.z * o, p.y + .49 + i * .02 + tap(i), k.w.z + n.z * a - n.x * o); } const foot = (x, z, y) => { const g = C.solid.floor(x, y + .3, z, .7); return g > -1e9 ? g : y; };
  Object.assign(pose, { speed: 0, turn: 0, air: false, vy: 0, sit: 0, ready: 0, land: 0, jumped: false, hf: .245 * e, hb: -.02 * e, hold: e > .35 ? k.H : null, at: p, yaw: C.yaw, look: [Math.sin(k.t * 1.3) * .3 * k.u, (k.tall ? .12 : .45) * k.u], light: clamp(C.sun.intensity * .9, 0, 1) * (C.dim?.() ? .45 : 1) }); const f = pose.foot, r = C.body.root; pose.foot = foot; r.position.copy(p); r.quaternion.setFromAxisAngle(Y, C.yaw); r.updateMatrixWorld(true); C.body.pose(dt, pose); pose.foot = f;
  if (!on && k.u <= 0) { p.copy(k.p0); s.paw = null; s.was = false; s.h0 = null; s.x0 = p.x; s.z0 = p.z; s.hf = s.hb = s.shut = s.mx = s.mz = 0; s.real = 1; pose.hold = null; }
}
