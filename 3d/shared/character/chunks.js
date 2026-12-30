// 부딪힐 도형을 만드는 도구. 페이지의 solid.js가 골라 쓰고, 만든 것을 Character의 solid에 넘긴다
//   넓은 땅     tiles
//   칸으로      split(도형 하나) herd(여럿 놓은 것) cover(찻길의 덮개) gather(물체 밑의 모두) pack(칸을 다시 묶는다)
//   바꾸기      stock(소품을 herd에 넣을 목록으로) grove(나무를 둥근 것으로) slab, shelf(복잡한 도형을 상자와 판으로)
import * as THREE from 'three';
import { V } from './maths.js';

// solid.chunks를 만드는 도구 셋. 모두 조금씩 하는 생성기이고, 내보내는 칸의 도형은 새가 가까이 갔을 때 만든다. 자리는 미터다
const MT = new THREE.Matrix4(),
  soup = P => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setIndex(
      new THREE.BufferAttribute(
        Uint32Array.from({ length: P.length / 3 }, (_, i) => i),
        1,
      ),
    );
    return g;
  };

// ── 부딪히는 것. 도형마다 찾아보기 나무(BVH)를 만드는데, 가까이 갔을 때 하나씩 만든다
// 큰 땅처럼 삼각형이 많은 도형을 size[m]짜리 칸의 도형 목록으로 나눈다. 점은 함께 쓰고 차례만 나누므로 가볍다. solid.meshes에 [도형, 행렬]로 넣는다.
//   area: [x0, x1, z0, z1] 밖의 삼각형은 버린다
export function tiles(g, size, area) {
  const P = g.attributes.position.array, I = g.index.array, n = I.length / 3, id = new Int32Array(n), M = new Map(), N = [];
  for (let t = 0; t < n; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, x = (P[a] + P[b] + P[c]) / 3,
      z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
    if (area && (x < area[0] || x > area[1] || z < area[2] || z > area[3])) {
      id[t] = -1;
      continue;
    }
    const k = Math.floor(x / size) * 65536 + Math.floor(z / size);
    let i = M.get(k);
    if (i === undefined) {
      M.set(k, (i = N.length));
      N.push(0);
    }
    id[t] = i;
    N[i]++;
  }
  const L = N.map(n => new Uint32Array(n * 3));
  N.fill(0);
  for (let t = 0; t < n; t++) {
    const i = id[t];
    if (i < 0) continue;
    const o = N[i];
    L[i][o] = I[t * 3];
    L[i][o + 1] = I[t * 3 + 1];
    L[i][o + 2] = I[t * 3 + 2];
    N[i] += 3;
  }
  return L.map(l => {
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', g.attributes.position);
    q.setIndex(new THREE.BufferAttribute(l, 1));
    return q;
  });
}

// 도형 하나를 행렬 M의 자리에 놓고 size[m]짜리 칸으로 나눈다. size가 0이면 나누지 않고, group을 주면 그만큼의 삼각형마다 한 칸으로 묶는다(긴 케이블
//   하나하나). o: 칸에 덧붙일 값 { bar, wire }
export function* split(g, M, size = 0, { group = 0, ...o } = {}) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, id = i => (ix ? ix.getX(i) : i), v = V();
  if (!size && !group) {
    if (!g.boundingBox) g.computeBoundingBox();
    return void (yield {
      ...o, box: g.boundingBox.clone().applyMatrix4(M),
      make: () => {
        const P = new Float32Array(n * 3);
        for (let i = 0; i < n; i++)
          v.fromBufferAttribute(p, id(i))
            .applyMatrix4(M)
            .toArray(P, i * 3);
        return soup(P);
      },
    });
  }
  const X = new Float32Array(p.count * 3), by = new Map();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
      .applyMatrix4(M)
      .toArray(X, i * 3);
    if (i % 9000 === 8999) yield;
  }
  for (let t = 0; t < n; t += 3) {
    const a = id(t) * 3, b = id(t + 1) * 3, c = id(t + 2) * 3,
      k = group
        ? Math.floor(t / 3 / group)
        : Math.floor((X[a] + X[b] + X[c]) / 3 / size) * 65536 + Math.floor((X[a + 2] + X[b + 2] + X[c + 2]) / 3 / size);
    let q = by.get(k);
    if (!q) by.set(k, (q = { T: [], box: new THREE.Box3() }));
    q.T.push(a, b, c);
    for (const e of [a, b, c]) q.box.expandByPoint(v.set(X[e], X[e + 1], X[e + 2]));
    if (t % 9000 === 8997) yield;
  }
  for (const { T, box } of by.values())
    yield {
      ...o, box,
      make: () => {
        const P = new Float32Array(T.length * 3);
        T.forEach((a, i) => {
          P.set(X.subarray(a, a + 3), i * 3);
        });
        return soup(P);
      },
    };
}

// 건물처럼 작은 도형 하나를 여럿 놓은 InstancedMesh들을 size[m]짜리 칸으로 묶는다. area: [x0, x1, z0, z1] 밖에 놓인 것은 버린다
export function* herd(list, size, { area, ...o } = {}) {
  const by = new Map(), b = new THREE.Box3(), v = V();
  for (const m of list) {
    const g = m.geometry, A = m.instanceMatrix.array;
    if (!g.boundingBox) g.computeBoundingBox();
    for (let i = 0; i < m.count; i++) {
      const x = A[i * 16 + 12], z = A[i * 16 + 14];
      if (area && (x < area[0] || x > area[1] || z < area[2] || z > area[3])) continue;
      b.copy(g.boundingBox).applyMatrix4(MT.fromArray(A, i * 16));
      const k = Math.floor(x / size) * 65536 + Math.floor(z / size);
      let c = by.get(k);
      if (!c) by.set(k, (c = { L: [], box: new THREE.Box3() }));
      c.L.push([g, A, i * 16]);
      c.box.union(b);
      if (i % 1500 === 1499) yield;
    }
  }
  for (const { L, box } of by.values())
    yield {
      ...o, box,
      make: () => {
        const N = g => (g.index ?? g.attributes.position).count, P = new Float32Array(L.reduce((n, [g]) => n + N(g), 0) * 3);
        let k = 0;
        for (const [g, A, i] of L) {
          MT.fromArray(A, i);
          for (let t = 0, n = N(g); t < n; t++, k += 3)
            v.fromBufferAttribute(g.attributes.position, g.index ? g.index.getX(t) : t)
              .applyMatrix4(MT)
              .toArray(P, k);
        }
        return soup(P);
      },
    };
}

// 도형의 종류마다 따로 나뉜 칸들을, 같은 자리에 있는 것끼리 size[m]짜리 하나로 다시 묶는다. 칸이 수천 개면 그림자를 놓을 바닥을 찾는 데 오래 걸린다.
//   아주 넓은 칸은 그대로 두고, area: [x0, x1, z0, z1] 밖의 칸과 높이 top보다 위에 있는 삼각형은 버린다
export function* pack(list, size, area, top = Infinity) {
  const by = new Map();
  for (const c of list) {
    if (!c) {
      yield;
      continue;
    }
    const { min: a, max: b } = c.box;
    if (a.y > top || (area && (b.x < area[0] || a.x > area[1] || b.z < area[2] || a.z > area[3]))) continue;
    if (Math.max(b.x - a.x, b.z - a.z) > size * 4) {
      yield c;
      continue;
    }
    const k = Math.floor((a.x + b.x) / 2 / size) * 65536 + Math.floor((a.z + b.z) / 2 / size);
    let q = by.get(k);
    if (!q) by.set(k, (q = { L: [], box: new THREE.Box3() }));
    q.L.push(c);
    q.box.union(c.box);
  }
  for (const { L, box } of by.values()) {
    if (box.max.y > top) box.max.y = top + 4;
    yield {
      box,
      make: () => {
        const A = L.map(c => c.make().attributes.position.array), P = new Float32Array(A.reduce((n, a) => n + a.length, 0));
        let i = 0;
        for (const a of A)
          for (let k = 0; k < a.length; k += 9)
            if (Math.min(a[k + 1], a[k + 4], a[k + 7]) < top) {
              for (let j = 0; j < 9; j++) P[i + j] = a[k + j];
              i += 9;
            }
        return soup(P.slice(0, i));
      },
    };
  }
}

// 찻길 위의 보이지 않는 덮개(lid). pts: 길의 점 [x, y, z], Q: 단면의 점 [길의 오른쪽으로 잰 거리, 노면에서 잰 높이] 목록이나 i번째 점의 단면을
//   돌려주는 함수. 길을 step칸씩 끊는다
export function* cover(pts, Q, step = 12) {
  const n = pts.length, v = V(),
    at = i => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
        x = (b[0] - a[0]) / l, z = (b[2] - a[2]) / l, p = pts[i];
      return (typeof Q === 'function' ? Q(i) : Q).map(([w, h]) => [p[0] - z * w, p[1] + h, p[2] + x * w]);
    };
  for (let s = 0; s < n - 1; s += step) {
    const e = Math.min(n - 1, s + step), box = new THREE.Box3();
    for (let i = s; i <= e; i++) for (const c of at(i)) box.expandByPoint(v.set(...c));
    yield {
      lid: 1, box,
      make: () => {
        const P = [], quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
        for (let i = s; i < e; i++) {
          const A = at(i), B = at(i + 1);
          for (let k = 0; k < A.length - 1; k++) quad(A[k], B[k], B[k + 1], A[k + 1]);
        }
        for (const i of [s ? -1 : 0, e === n - 1 ? e : -1])
          if (i >= 0) {
            const c = at(i);
            for (let k = 1; k < c.length - 1; k++) P.push(...c[0], ...c[k], ...c[k + 1]);
          }
        return soup(Float32Array.from(P));
      },
    };
  }
}

// 공용 모듈로 세운 시가지를 부딪히게 하는 도구 셋. gather: 물체 root 밑에 그려진 도형을 모두 size[m]짜리 칸으로 나누는 생성기(건물, 거리). 빛처럼
//   깊이를 쓰지 않는 것은 스스로 뺀다. skip(o): 참이면 그 물체와 그 밑을 뺀다
export function* gather(root, size, { skip, ...o } = {}) {
  const A = [], B = [],
    go = q => {
      if (skip?.(q)) return;
      if (q.isMesh && !q.material.isShaderMaterial && q.material.depthWrite) (q.isInstancedMesh ? A : B).push(q);
      q.children.forEach(go);
    };
  go(root);
  yield* herd(A, size, o);
  for (const m of B) {
    m.updateWorldMatrix(true, false);
    yield* split(m.geometry, m.matrixWorld, size, o);
  }
}

// stock: 가까운 것만 골라 그리는 소품(props.js의 Props)을 모두 놓은 목록으로 바꾼다. herd에 넣는다
export const stock = P =>
  P.sets.flatMap(({ q, M }) => {
    const array = new Float32Array(M.length * 16);
    M.forEach((e, i) => e.m.toArray(array, i * 16));
    return q.map(m => ({ geometry: m.geometry, instanceMatrix: { array }, count: M.length }));
  });

// grove: 나무(trees.js의 Trees)의 줄기와 갓을 둥근 것으로 바꾼다. solid.round에서 grove(T)(x, z, r)로 부른다. CROWN: 키에 견준 [갓의 반지름, 갓이
//   시작하는 높이]
const CROWN = {
  oak: [.31, .24], zelkova: [.46, .22], ginkgo: [.2, .18], maple: [.46, .22], cherry: [.52, .22], shrub: [.58, 0], azalea: [.66, 0],
  pine: [.33, .36], fir: [.16, .06], willow: [.42, .22],
};
export const grove = T => (x, z, r) => {
  const L = [], c = v => Math.floor(v / 48);
  for (let i = c(x - r); i <= c(x + r); i++)
    for (let j = c(z - r); j <= c(z + r); j++)
      for (const t of T.cells.get(i + ',' + j)?.i ?? []) {
        const k = t * 4, X = T.X[k], y = T.X[k + 1], Z = T.X[k + 2], h = T.X[k + 3];
        if (Math.hypot(X - x, Z - z) > r) continue;
        const [w, b] = CROWN[T.list[t].kind];
        L.push([X, y + (h * (1 + b)) / 2, Z, h * w, (h * (1 - b)) / 2, 1]);
        if (b) L.push([X, y + h * b * .6, Z, .1 + h * .022, h * b * .75]);
      }
  return L;
};

// 걷는 동물이 부딪힐 도형을 단순하게 바꾸는 도구 둘. slab: 도형을 감싸는 상자(막돌 벽, 공포)   shelf: 그 상자의 속에 14cm마다 넣는 판. 상자는 겉면만
//   있어 고양이가 속에 들어앉으므로 공포처럼 오르내리는 곳에서는 함께 넣는다
const BOXED = new Map(), SHELF = new Map(),
  measure = g => {
    if (!g.boundingBox) g.computeBoundingBox();
    return [g.boundingBox.getSize(V()), g.boundingBox.getCenter(V())];
  };
export const slab = g => {
  if (!BOXED.has(g)) {
    const [s, c] = measure(g);
    BOXED.set(g, new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z));
  }
  return BOXED.get(g);
};
export const shelf = g => {
  if (!SHELF.has(g)) {
    const [s, c] = measure(g), n = Math.ceil(s.y / .14);
    SHELF.set(
      g,
      Array.from({ length: n - 1 }, (_, i) =>
        new THREE.PlaneGeometry(s.x, s.z).rotateX(-Math.PI / 2).translate(c.x, c.y - s.y / 2 + (s.y * (i + 1)) / n, c.z),
      ),
    );
  }
  return SHELF.get(g);
};
