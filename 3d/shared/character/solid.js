// 부딪히는 것. 도형마다 찾아보기 나무(BVH)를 만드는데, 가까이 갔을 때 하나씩 만든다. 옵션은 index.js의 solid
//   묻는 것: push(공을 밀어낸다) ray(막힌 것) floor(바닥의 높이) see(보이는 면만) scan(멀리) edge(기와의 끝)
//   켜고 끄는 것: free(카메라와 그림자를 셈하는 동안 덮개를 지나간다) fine(그때 가는 줄은 막는다) under(잎을 지나간다)
//   남기는 것: hit(맞은 자리) wet(floor가 물이었는지) balls(near가 모은 둥근 것)
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { V, DOWN } from './maths.js';

export class Solid {
  constructor({ meshes = [], chunks, ground, water, bar, gap = 0, round, wires, cell, area, roofs }) {
    this.src = meshes;
    this.bar = bar;
    this.chunks = chunks;
    this.wires = wires;
    this.tiles = roofs;
    this.water = water;
    this.ground = ground && water ? (x, z) => Math.max(ground(x, z), water(x, z)) : (ground ?? water);
    this.gap = typeof gap === 'function' ? gap : () => gap;
    this.round = round;
    this.cell = cell;
    this.area = area;
    this.items = null;
    this.balls = [];
    this.c = V();
    this.q = V();
    this.box = new THREE.Box3();
    this.sph = new THREE.Sphere();
    this.ray_ = new THREE.Ray();
    this.hit = { d: Infinity, n: V(), p: V() };
    this.free = false;
  }
  // 목록을 읽어 칸으로 나눈다. 조금씩 하는 생성기
  *load() {
    if (this.items) return;
    const items = [], looks = (this.looks = []),
      L = (typeof this.src === 'function' ? this.src() : this.src).map(m =>
        Array.isArray(m) ? m : [m.geometry, (m.updateWorldMatrix(true, false), m.matrixWorld)],
      ),
      cells = new Map(), v = V(), I4 = new THREE.Matrix4();
    for (const [g, M, top = Infinity, real] of L) {
      if (real) {
        if (!real.boundingBox) real.computeBoundingBox();
        looks.push({ g: real, M, I: M.clone().invert(), box: real.boundingBox.clone().applyMatrix4(M) });
      }
      const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, same = M.equals(I4);
      if (!this.cell) {
        let P = p.array;
        if (!same || p.isInterleavedBufferAttribute || !(P instanceof Float32Array)) {
          P = new Float32Array(p.count * 3);
          for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i).applyMatrix4(M);
            P[i * 3] = v.x;
            P[i * 3 + 1] = v.y;
            P[i * 3 + 2] = v.z;
          }
        }
        if (!ix) continue;
        const q = new THREE.BufferGeometry();
        q.setAttribute('position', new THREE.BufferAttribute(P, 3));
        q.setIndex(new THREE.BufferAttribute(ix.array, 1));
        const b = new THREE.Box3();
        for (let i = 0; i < n; i++) {
          const a = ix.array[i] * 3;
          v.set(P[a], P[a + 1], P[a + 2]);
          b.expandByPoint(v);
        }
        items.push({ g: q, box: b, n: n / 3, ghost: real !== undefined });
        yield;
        continue;
      }
      const P = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(M);
        P[i * 3] = v.x;
        P[i * 3 + 1] = v.y;
        P[i * 3 + 2] = v.z;
      }
      for (let i = 0; i < n; i += 3) {
        const a = (ix ? ix.getX(i) : i) * 3, b = (ix ? ix.getX(i + 1) : i + 1) * 3, c = (ix ? ix.getX(i + 2) : i + 2) * 3,
          x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, A = this.area;
        if (i % 12000 === 11997) yield;
        if ((A && (x < A[0] || x > A[1] || z < A[2] || z > A[3])) || Math.min(P[a + 1], P[b + 1], P[c + 1]) > top) continue;
        const k = Math.floor(x / this.cell) * 8192 + Math.floor(z / this.cell) + (real !== undefined ? .5 : 0);
        let l = cells.get(k);
        if (!l) cells.set(k, (l = []));
        l.push(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]);
      }
      yield;
    }
    for (const [k, l] of cells) {
      const q = new THREE.BufferGeometry(), P = Float32Array.from(l), b = new THREE.Box3().setFromArray(P);
      q.setAttribute('position', new THREE.BufferAttribute(P, 3));
      q.setIndex(
        new THREE.BufferAttribute(
          Uint32Array.from({ length: l.length / 3 }, (_, i) => i),
          1,
        ),
      );
      items.push({ g: q, box: b, n: l.length / 9, ghost: k % 1 !== 0 });
      yield;
    }
    // 지붕: 기와를 그대로 쓰지 않고, 위에서 본 높이를 25cm 간격으로 읽어 매끈한 판으로 만든다. 판은 칸마다 가까이 갔을 때 만든다
    if (this.tiles) {
      const R = this.cell, by = new Map(), A = this.area;
      for (const [g, M] of typeof this.tiles === 'function' ? this.tiles() : this.tiles) {
        if (!g.boundingBox) g.computeBoundingBox();
        const b = g.boundingBox.clone().applyMatrix4(M), t = { g, M, b };
        yield;
        for (let i = Math.floor((b.min.x - .2) / R); i <= Math.floor((b.max.x + .2) / R); i++)
          for (let j = Math.floor((b.min.z - .2) / R); j <= Math.floor((b.max.z + .2) / R); j++) {
            if (A && (i * R > A[1] || (i + 1) * R < A[0] || j * R > A[3] || (j + 1) * R < A[2])) continue;
            const k = i * 8192 + j;
            let o = by.get(k);
            if (!o) by.set(k, (o = { roof: [], i, j, box: new THREE.Box3(), n: 0 }));
            o.roof.push(t);
            o.box.union(b);
          }
      }
      for (const o of by.values()) {
        o.box.min.set(o.i * R, o.box.min.y - .4, o.j * R);
        o.box.max.set((o.i + 1) * R, o.box.max.y + .05, (o.j + 1) * R);
        items.push(o);
      }
    }
    if (this.chunks)
      for (const c of this.chunks()) {
        if (c) items.push(c);
        yield;
      }
    this.items = items;
    this.many = !!this.cell || items.length > 200;
  }
  // 판의 끝 가까이에서 진짜 기와가 n 쪽으로 얼마나 더 나와 있는지. p를 기와의 끝으로 옮기고 나온 길이를 돌려준다. 판은 25cm 간격이라 끝이 기와보다
  //   짧다
  edge(p, n) {
    let far = 0, top = -1e9;
    for (const o of this.by(p, 1)) {
      if (!o.roof || p.x < o.box.min.x - .5 || p.x > o.box.max.x + .5 || p.z < o.box.min.z - .5 || p.z > o.box.max.z + .5) continue;
      this.bvh(o);
      for (const pass of [0, 1])
        for (const { P, b } of o.roof) {
          if (p.x < b.min.x - .6 || p.x > b.max.x + .6 || p.z < b.min.z - .6 || p.z > b.max.z + .6) continue;
          for (let i = 0; i < P.length; i += 3) {
            const x = P[i] - p.x, y = P[i + 1] - p.y, z = P[i + 2] - p.z;
            if (y > .4 || y < -.4 || x > .7 || x < -.7 || z > .7 || z < -.7) continue;
            const s = x * n.z - z * n.x, d = x * n.x + z * n.z;
            if (s > .24 || s < -.24 || d < -.15) continue;
            if (!pass) far = Math.max(far, Math.min(d, .6));
            else if (d > far - .16) top = Math.max(top, P[i + 1]);
          }
        }
    }
    p.addScaledVector(n, far);
    if (top > -1e8) p.y = top;
    return far;
  }
  // 칸 하나의 지붕 판. 한 자리에 지붕이 겹치면(중층) 높이마다 따로 둔다. 처마 두께만큼 밑면을 한 겹 더 둔다
  sheet({ roof, i: I, j: K }) {
    const R = this.cell, G = .25, N = Math.round(R / G) + 1, X = I * R, Z = K * R, L = 4, H = new Float32Array(N * N * L).fill(-1e9),
      E = new Float32Array(N * N * L).fill(9), PX = new Float32Array(N * N * L), PZ = new Float32Array(N * N * L), v = V();
    // 격자점(a, b)의 높이마다 한 자리. e: 격자점과 진짜 자리(x, z)의 거리. 0이 아닌 점은 기와의 끝이라 진짜 자리에 놓아 판이 기와와 같은 데서 끝난다
    const put = (a, b, y, x, z, e, fill) => {
      if (a < 0 || b < 0 || a >= N || b >= N) return;
      const o = (a * N + b) * L;
      for (let k = o; k < o + L; k++) {
        const h = H[k];
        if (h > -1e8 && Math.abs(h - y) >= .9) continue;
        if (h > -1e8 && E[k] === 0) {
          if (!fill && y > h) H[k] = y;
          return;
        }
        if (e < E[k]) {
          H[k] = y;
          E[k] = e;
          PX[k] = x;
          PZ[k] = z;
        }
        return;
      }
    };
    for (const t of roof) {
      const p = t.g.attributes.position, ix = t.g.index, n = ix ? ix.count : p.count,
        P = (t.P ??= (() => {
          const P = new Float32Array(p.count * 3);
          for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i).applyMatrix4(t.M);
            P[i * 3] = v.x;
            P[i * 3 + 1] = v.y;
            P[i * 3 + 2] = v.z;
          }
          return P;
        })());
      for (let i = 0; i < n; i += 3) {
        const a = (ix ? ix.getX(i) : i) * 3, b = (ix ? ix.getX(i + 1) : i + 1) * 3, c = (ix ? ix.getX(i + 2) : i + 2) * 3,
          x0 = (P[a] - X) / G, z0 = (P[a + 2] - Z) / G, x1 = (P[b] - X) / G - x0, z1 = (P[b + 2] - Z) / G - z0, x2 = (P[c] - X) / G - x0,
          z2 = (P[c + 2] - Z) / G - z0, D = x1 * z2 - x2 * z1;
        if (Math.abs(D) < 1e-6) continue;
        for (
          let q = Math.max(0, Math.ceil(x0 + Math.min(0, x1, x2))), q1 = Math.min(N - 1, Math.floor(x0 + Math.max(0, x1, x2)));
          q <= q1;
          q++
        )
          for (
            let r = Math.max(0, Math.ceil(z0 + Math.min(0, z1, z2))), r1 = Math.min(N - 1, Math.floor(z0 + Math.max(0, z1, z2)));
            r <= r1;
            r++
          ) {
            const x = q - x0, z = r - z0, u = (x * z2 - x2 * z) / D, w = (x1 * z - x * z1) / D;
            if (u >= -1e-4 && w >= -1e-4 && u + w <= 1.0001)
              put(q, r, P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * w, X + q * G, Z + r * G, 0);
          }
      }
    }
    for (const { P } of roof)
      for (let i = 0; i < P.length; i += 3) {
        const x = (P[i] - X) / G, z = (P[i + 2] - Z) / G;
        if (x < -1 || z < -1 || x > N || z > N) continue;
        const a = Math.floor(x), b = Math.floor(z), u = Math.round(x), w = Math.round(z);
        for (let q = a; q < a + 2; q++)
          for (let r = b; r < b + 2; r++) put(q, r, P[i + 1], P[i], P[i + 2], Math.hypot(q - x, r - z) + 1e-4, q !== u || r !== w);
      }
    const pos = [],
      at = (a, b, y) => {
        let r = -1, d = .75;
        if (y !== null)
          for (let k = (a * N + b) * L, i = 0; i < L; i++, k++) {
            const e = Math.abs(H[k] - y);
            if (e < d) {
              d = e;
              r = k;
            }
          }
        return r;
      },
      pt = (a, b, k) => (k < 0 ? null : E[k] ? [PX[k], H[k], PZ[k]] : [X + a * G, H[k], Z + b * G]), hy = k => (k < 0 ? null : H[k]),
      tri = (a, b, c) => {
        if (a && b && c) for (const s of [0, .14]) for (const e of [a, b, c]) pos.push(e[0], e[1] - s, e[2]);
      };
    for (let a = 0; a < N - 1; a++)
      for (let b = 0; b < N - 1; b++)
        for (let k = 0; k < L; k++) {
          let i = (a * N + b) * L + k, own = H[i] > -1e8;
          if (!own) {
            i = ((a + 1) * N + b + 1) * L + k;
            if (H[i] < -1e8 || at(a, b, H[i]) >= 0) continue;
          }
          const y = H[i], k1 = at(a + 1, b, y), k2 = at(a, b + 1, y), A = own ? pt(a, b, i) : null, B = pt(a + 1, b, k1),
            C = pt(a, b + 1, k2), D = pt(a + 1, b + 1, at(a + 1, b + 1, hy(k1) ?? hy(k2) ?? y));
          if (A && D) {
            tri(A, B, D);
            tri(A, D, C);
          } else {
            tri(A, B, C);
            tri(B, D, C);
          }
        }
    if (!pos.length) pos.push(X, -1e3, Z, X + .01, -1e3, Z, X, -1e3, Z + .01);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
    g.setIndex(
      new THREE.BufferAttribute(
        Uint32Array.from({ length: pos.length / 3 }, (_, i) => i),
        1,
      ),
    );
    return g;
  }
  // o에서 옆으로 r 안에 닿을 수 있는 칸. 칸이 수천 개인 곳에서도 둘레 40m(멀리 볼 때는 100m)만 뒤진다
  by(o, r) {
    if (!this.many || r > 80) return this.items;
    const L = (this.lists ??= [{ R: 40 }, { R: 100 }]), l = r > 20 ? L[1] : L[0], c = l.c;
    if (c && Math.hypot(o.x - c.x, o.z - c.z) + r < l.R) return l.some;
    l.c = V(o.x, 0, o.z);
    return (l.some = this.items.filter(
      i => Math.hypot(Math.max(i.box.min.x - o.x, 0, o.x - i.box.max.x), Math.max(i.box.min.z - o.z, 0, o.z - i.box.max.z)) < l.R,
    ));
  }
  bvh(o) {
    return (o.bvh ??= new MeshBVH((o.g ??= o.make ? o.make() : this.sheet(o)), { indirect: true }));
  }
  // 가까운 것을 미리 하나씩 준비한다. 만든 것이 있으면 true. ahead: 둥근 것을 이만큼 앞에서 모은다(빨리 날 때)
  near(p, R, ahead) {
    let best = null, d0 = R;
    for (const o of R < 20 ? this.by(p, R) : this.items)
      if (!o.bvh) {
        const d = o.box.distanceToPoint(p);
        if (d < d0) {
          d0 = d;
          best = o;
        }
      }
    if (best) this.bvh(best);
    if (this.round) this.balls = this.round(p.x + (ahead?.x ?? 0), p.z + (ahead?.z ?? 0), 34);
    return !!best;
  }
  // 공을 막힌 곳 밖으로 밀어낸다. n: 밀린 방향. 밀린 거리를 돌려준다
  push(c, r, n) {
    const { q, sph, c: o } = this;
    o.copy(c);
    n?.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      let moved = 0;
      for (const it of this.by(c, r)) {
        if (it.box.distanceToPoint(c) >= r || (this.free && (it.lid || (it.wire && !this.fine)))) continue;
        sph.center.copy(c);
        sph.radius = r;
        this.bvh(it).shapecast({
          intersectsBounds: b => b.intersectsSphere(sph),
          intersectsTriangle: t => {
            t.closestPointToPoint(c, q);
            const d = q.distanceTo(c);
            if (d >= r || d < 1e-7) return false;
            q.subVectors(c, q).multiplyScalar(1 / d);
            const e = r - d;
            c.addScaledVector(q, e);
            n?.addScaledVector(q, e);
            sph.center.copy(c);
            moved += e;
            return false;
          },
        });
      }
      for (const b of this.balls) {
        const x = (c.x - b[0]) / (b[3] + r), y = (c.y - b[1]) / (b[4] + r), z = (c.z - b[2]) / (b[3] + r), l = Math.hypot(x, y, z);
        if (l >= 1 || l < 1e-5 || (this.under && b[5])) continue;
        const u = x / (b[3] + r), v = y / (b[4] + r), w = z / (b[3] + r), g = Math.hypot(u, v, w), e = Math.min(((1 - l) * l) / g, .5);
        c.x += (u / g) * e;
        c.y += (v / g) * e;
        c.z += (w / g) * e;
        if (n) {
          n.x += (u / g) * e;
          n.y += (v / g) * e;
          n.z += (w / g) * e;
        }
        moved += e;
      }
      if (moved < 1e-4) break;
    }
    if (n && n.lengthSq() > 0) n.normalize();
    return o.distanceTo(c);
  }
  // o에서 d(길이 1) 쪽으로 far까지. 맞으면 { d, n, p }, 아니면 null   balls: 둥근 것도 볼지
  ray(o, d, far, balls = true) {
    const hy = this.many ? Math.hypot(d.x, d.z) : 0;
    // 가까운 칸부터 본다
    if (far * hy > 18) {
      const h = this.ray(o, d, 16 / hy, balls);
      if (h) return h;
    }
    const R = this.ray_, H = this.hit;
    R.origin.copy(o);
    R.direction.copy(d);
    H.d = far;
    H.ball = false;
    H.shut = 0;
    let ok = false;
    for (const it of this.by(o, far * Math.hypot(d.x, d.z))) {
      if (this.free && (it.lid || (it.wire && !this.fine))) continue;
      if (!it.box.containsPoint(o)) {
        if (!R.intersectBox(it.box, this.q) || this.q.distanceTo(o) > H.d) continue;
      }
      const h = this.bvh(it).raycastFirst(R, THREE.DoubleSide, 0, H.d);
      if (h && h.distance < H.d) {
        H.d = h.distance;
        H.n.copy(h.face.normal);
        if (H.n.dot(d) > 0) H.n.negate();
        H.shut = it.lid || it.bar;
        ok = true;
      }
    }
    if (balls)
      for (const b of this.balls) {
        if (this.under && b[5]) continue;
        const x = (o.x - b[0]) / b[3], y = (o.y - b[1]) / b[4], z = (o.z - b[2]) / b[3], u = d.x / b[3], v = d.y / b[4], w = d.z / b[3],
          A = u * u + v * v + w * w, B = x * u + y * v + z * w, C = x * x + y * y + z * z - 1;
        if (C < 0) continue;
        const D = B * B - A * C;
        if (D < 0) continue;
        const t = (-B - Math.sqrt(D)) / A;
        if (t > 0 && t < H.d) {
          H.d = t;
          H.n.set((x + u * t) / b[3], (y + v * t) / b[4], (z + w * t) / b[3]).normalize();
          H.ball = ok = true;
          H.shut = 0;
        }
      }
    if (!ok) return null;
    H.p.copy(o).addScaledVector(d, H.d);
    return H;
  }
  // 보이는 면만 맞히는 짧은 ray. 틈을 메운 상자와 대신 부딪히는 판은 지나가고, 그 자리의 진짜 도형을 맞힌다. 맞은 데까지의 거리나 null
  see(o, d, far) {
    const R = this.ray_;
    let m = far, ok = false;
    R.origin.copy(o);
    R.direction.copy(d);
    for (const it of this.by(o, far)) {
      if (it.ghost || (!it.box.containsPoint(o) && (!R.intersectBox(it.box, this.q) || this.q.distanceTo(o) > m))) continue;
      const h = this.bvh(it).raycastFirst(R, THREE.DoubleSide, 0, m);
      if (h && h.distance < m) {
        m = h.distance;
        ok = true;
      }
    }
    const l = (this.lookBy ??= { c: V(1e9, 0, 0), some: [] });
    if (l.c.distanceTo(o) > 4) {
      l.c.copy(o);
      l.some = this.looks.filter(i => i.box.distanceToPoint(o) < 6);
    }
    for (const it of l.some) {
      R.origin.copy(o);
      R.direction.copy(d);
      if (!it.box.containsPoint(o) && (!R.intersectBox(it.box, this.q) || this.q.distanceTo(o) > m)) continue;
      R.applyMatrix4(it.I);
      const k = R.direction.length();
      R.direction.divideScalar(k);
      const h = (it.g.look ??= new MeshBVH(it.g, { indirect: true })).raycastFirst(R, THREE.DoubleSide, 0, m * k);
      if (h && h.distance / k < m) {
        m = h.distance / k;
        ok = true;
      }
    }
    return ok ? m : null;
  }
  // 멀리까지 보는 ray. 지나는 칸을 가까운 차례로 늘어놓고, 맞은 데보다 먼 칸은 보지도 준비하지도 않는다. 둥근 것은 빼고 본다
  scan(o, d, far) {
    const R = this.ray_, H = this.hit, L = [];
    R.origin.copy(o);
    R.direction.copy(d);
    for (const it of this.items) {
      const t = it.box.containsPoint(o) ? 0 : R.intersectBox(it.box, this.q) ? this.q.distanceTo(o) : Infinity;
      if (t < far) L.push([t, it]);
    }
    L.sort((a, b) => a[0] - b[0]);
    H.d = far;
    H.ball = false;
    let ok = false;
    for (const [t, it] of L) {
      if (t > H.d) break;
      const h = this.bvh(it).raycastFirst(R, THREE.DoubleSide, 0, H.d);
      if (h && h.distance < H.d) {
        H.d = h.distance;
        H.n.copy(h.face.normal);
        if (H.n.dot(d) > 0) H.n.negate();
        ok = true;
      }
    }
    if (!ok) return null;
    H.p.copy(o).addScaledVector(d, H.d);
    return H;
  }
  // (x, y, z)에서 아래로 가장 가까운 바닥의 높이. 없으면 -Infinity. 법선은 this.hit.n, 물이면 this.wet
  floor(x, y, z, far = 60, balls = false) {
    this.c.set(x, y, z);
    const h = this.ray(this.c, DOWN, far, balls);
    let g = h ? h.p.y : -Infinity;
    this.wet = false;
    if (this.ground) {
      const e = this.ground(x, z), w = !!this.water && this.water(x, z) >= e;
      if (e > g + (w ? 0 : this.gap(x, z)) && e <= y + .5) {
        g = e;
        this.wet = w;
        this.hit.ball = false;
        this.hit.shut = +!!this.bar?.(x, z);
        this.hit.n.set(this.ground(x - .5, z) - this.ground(x + .5, z), 1, this.ground(x, z - .5) - this.ground(x, z + .5)).normalize();
      }
    }
    return g;
  }
}
