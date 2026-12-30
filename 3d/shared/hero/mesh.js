// 동물의 몸을 만드는 도구: 살의 그물(field, flesh), 매끈한 통(hull), 단단한 조각 모음(Parts), 뼈대(rig, skinned), 단단한 부분의 재질(hardMat)
import * as THREE from 'three';
import { clamp, mix, V, TAU } from '../character/maths.js';

// ── 살: 굵기가 변하는 둥근 막대를 매끈하게 이어 붙인 거리 함수를 그물로 뜬다. 막대마다 뼈가 있어 이은 곳의 뼈 가중치도 저절로 나온다
//   막대: [뼈, [x, y, z], [x, y, z], 굵기, 굵기, 옆으로 넓은 정도, 앞뒤로 넓은 정도]   cuts: 파낼 공 [x, y, z, 반지름] 또는 막대 { a, b, r, s, w:
//   앞뒤로 얇은 정도 }   h: 그물눈, k: 잇는 부드러움, kw: 뼈 가중치의 부드러움
//   k와 h의 자리에 따라 다른 값: k는 (x, y, z) => 값과 그 가장 큰 값 km   box: [[낮은 귀퉁이], [높은 귀퉁이]] 이 안만 뜬다. 굵은 그물과 잔 그물을
//   같은 살에서 떠 이어 붙일 때 쓴다   shade: 오목한 곳이 어두운 정도(ao)도 구한다   twin: 왼쪽(+z)만 뜨고 오른쪽은 뒤집어 붙인다. 뼈마다 맞은쪽 뼈의
//   번호
export const field = (B, k, cuts = [], km = k) => {
  const n = B.length, P = new Float64Array(n * 11);
  B.forEach(([, a, b, r, s, w = 1, l = 1], i) =>
    P.set([...a, (b[0] - a[0]) / l, b[1] - a[1], (b[2] - a[2]) / w, r, s - r, w, 0, l], i * 11),
  );
  for (let i = 0; i < n; i++) {
    const o = i * 11;
    P[o + 9] = 1 / Math.max(1e-12, P[o + 3] ** 2 + P[o + 4] ** 2 + P[o + 5] ** 2);
  }
  const D = new Float64Array(n), vary = typeof k === 'function', all = Uint16Array.from({ length: n }, (_, i) => i),
    some = new Uint16Array(n), slope = B.map((_, i) => 1 + Math.abs(P[i * 11 + 7]) * Math.sqrt(P[i * 11 + 9]));
  let A = all, N = n;
  const f = (x, y, z) => {
    let m = 1e9;
    for (let j = 0; j < N; j++) {
      const i = A[j], o = i * 11, w = P[o + 8], e = P[o + 10], u = (x - P[o]) / e, v = y - P[o + 1], q = (z - P[o + 2]) / w;
      let t = (u * P[o + 3] + v * P[o + 4] + q * P[o + 5]) * P[o + 9];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const a = u - P[o + 3] * t, b = v - P[o + 4] * t, c = q - P[o + 5] * t,
        d = (Math.sqrt(a * a + b * b + c * c) - P[o + 6] - P[o + 7] * t) * Math.min(1, w, e);
      D[i] = d;
      if (d < m) m = d;
    }
    const K = vary ? k(x, y, z) : k;
    let s = 0;
    for (let j = 0; j < N; j++) {
      const e = (D[A[j]] - m) / K;
      if (e < 9) s += Math.exp(-e);
    }
    let d = m - K * Math.log(s);
    for (const c of cuts) {
      let e;
      if (c.a) {
        const { a, b, r, s, w } = c, u = (x - a[0]) / w, p = (b[0] - a[0]) / w, q = b[1] - a[1], g = b[2] - a[2],
          t = clamp((u * p + (y - a[1]) * q + (z - a[2]) * g) / (p * p + q * q + g * g), 0, 1);
        e = mix(r, s, t) - Math.hypot(u - p * t, y - a[1] - q * t, z - a[2] - g * t);
        e *= e > 0 ? w : 1;
      } else e = c[3] - Math.hypot(x - c[0], y - c[1], z - c[2]);
      const h = clamp(.5 + (.5 * (e - d)) / .003, 0, 1);
      d = mix(d, e, h) + .003 * h * (1 - h);
    }
    return d;
  };
  // 방금 셈한 자리에서 r 안쪽에서는 결과에 끼지 않을 막대를 뺀다. f.near(0)이면 모두 셈한다
  f.near = r => {
    if (!r) {
      A = all;
      N = n;
      return;
    }
    let m = 1e9, c = 0;
    for (let i = 0; i < n; i++) m = Math.min(m, D[i] + slope[i] * r);
    for (let i = 0; i < n; i++) if (D[i] - slope[i] * r - m < 9 * km) some[c++] = i;
    A = some;
    N = c;
  };
  f.D = D;
  f.live = () => [A, N];
  return f;
};

export function* flesh(B, { h, k, km = k, kw = km * 2.2, cuts, box, shade, twin }) {
  const f = field(B, k, cuts, km), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const [, a, b, r, s, w = 1] of B)
    for (const p of [a, b])
      for (let i = 0; i < 3; i++) {
        const q = Math.max(r, s) * (i === 2 ? Math.max(1, w) : 1) + km * 2 + h * 2;
        lo[i] = Math.min(lo[i], p[i] - q);
        hi[i] = Math.max(hi[i], p[i] + q);
      }
  if (box)
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.max(lo[i], box[0][i]);
      hi[i] = Math.min(hi[i], box[1][i]);
    }
  if (twin) lo[2] = Math.max(lo[2], -h / 2);
  const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h / 4) * 4 + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz).fill(9),
    at = (i, j, l) => (l * ny + j) * nx + i, far = h * 4 * .87 + km * 2.5;
  // 네 칸씩 묶어 겉에서 먼 곳은 건너뛴다
  for (let l = 0; l < nz; l += 4) {
    for (let j = 0; j < ny; j += 4)
      for (let i = 0; i < nx; i += 4) {
        f.near(0);
        const d = f(lo[0] + (i + 2) * h, lo[1] + (j + 2) * h, lo[2] + (l + 2) * h), out = Math.abs(d) > far;
        if (!out) f.near(h * 3.5);
        for (let c = l; c < Math.min(nz, l + 4); c++)
          for (let b = j; b < Math.min(ny, j + 4); b++)
            for (let a = i; a < Math.min(nx, i + 4); a++) F[at(a, b, c)] = out ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h);
      }
    yield;
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), p = [], I = [],
    E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]],
    c = new Float32Array(8);
  for (let l = 0; l < nz - 1; l++) {
    if (l % 6 === 5) yield;
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let m = 0;
        for (let q = 0; q < 8; q++) {
          c[q] = F[at(i + (q & 1), j + ((q >> 1) & 1), l + (q >> 2))];
          if (c[q] < 0) m |= 1 << q;
        }
        if (!m || m === 255) continue;
        let x = 0, y = 0, z = 0, s = 0;
        for (const [a, b] of E)
          if (((m >> a) & 1) !== ((m >> b) & 1)) {
            const t = c[a] / (c[a] - c[b]);
            x += mix(a & 1, b & 1, t);
            y += mix((a >> 1) & 1, (b >> 1) & 1, t);
            z += mix(a >> 2, b >> 2, t);
            s++;
          }
        id[at(i, j, l)] = p.length / 3;
        p.push(lo[0] + (i + x / s) * h, lo[1] + (j + y / s) * h, lo[2] + (l + z / s) * h);
      }
  }
  yield;
  const quad = (a, b, d, e, flip) => {
    if (a < 0 || b < 0 || d < 0 || e < 0) return;
    flip ? I.push(a, d, b, a, e, d) : I.push(a, b, d, a, d, e);
  };
  for (let l = 1; l < nz - 1; l++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = F[at(i, j, l)] < 0;
        if (s !== F[at(i + 1, j, l)] < 0) quad(id[at(i, j - 1, l - 1)], id[at(i, j, l - 1)], id[at(i, j, l)], id[at(i, j - 1, l)], !s);
        if (s !== F[at(i, j + 1, l)] < 0) quad(id[at(i - 1, j, l - 1)], id[at(i - 1, j, l)], id[at(i, j, l)], id[at(i, j, l - 1)], !s);
        if (s !== F[at(i, j, l + 1)] < 0) quad(id[at(i - 1, j - 1, l)], id[at(i, j - 1, l)], id[at(i, j, l)], id[at(i - 1, j, l)], !s);
      }
  yield;
  // 겉면에 붙이고 법선과 뼈 가중치를 구한다
  const n = p.length / 3, nr = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4),
    ao = shade && new Float32Array(n), bones = Math.max(...B.map(b => b[0])) + 1, W = new Float64Array(bones), e = h * .35;
  for (let i = 0; i < n; i++) {
    let x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a, b, g, l;
    f.near(0);
    f(x, y, z);
    f.near(shade ? .024 : h * 2.5);
    for (let q = 0; q < 2; q++) {
      a = f(x + e, y, z) - f(x - e, y, z);
      b = f(x, y + e, z) - f(x, y - e, z);
      g = f(x, y, z + e) - f(x, y, z - e);
      l = Math.hypot(a, b, g) || 1;
      a /= l;
      b /= l;
      g /= l;
      if (!q) {
        const d = clamp(f(x, y, z), -h, h);
        x -= a * d;
        y -= b * d;
        z -= g * d;
      }
    }
    p[i * 3] = x;
    p[i * 3 + 1] = y;
    p[i * 3 + 2] = z;
    nr[i * 3] = a;
    nr[i * 3 + 1] = b;
    nr[i * 3 + 2] = g;
    if (ao) ao[i] = clamp(f(x + a * .02, y + b * .02, z + g * .02) / .02, 0, 1);
    else f.near(0);
    f(x, y, z);
    let m = 1e9;
    const [L, c] = f.live();
    for (let j = 0; j < c; j++) m = Math.min(m, f.D[L[j]]);
    W.fill(0);
    for (let j = 0; j < c; j++) {
      const q = L[j];
      W[B[q][0]] = Math.max(W[B[q][0]], Math.exp(-(f.D[q] - m) / kw));
    }
    let s = 0;
    for (let q = 0; q < 4; q++) {
      let j = 0;
      for (let r = 1; r < bones; r++) if (W[r] > W[j]) j = r;
      si[i * 4 + q] = j;
      sw[i * 4 + q] = W[j];
      s += W[j];
      W[j] = 0;
    }
    for (let q = 0; q < 4; q++) sw[i * 4 + q] /= s;
    if (i % 400 === 399) yield;
  }
  if (twin) {
    const m = lo[2] < 0 ? nx * ny : 0, to = new Int32Array(n), P = Array.from(p), Q = Array.from(nr), S = Array.from(si),
      W = Array.from(sw), A = ao && Array.from(ao), J = I.slice();
    let mid = 0;
    for (let c = 0; c < m; c++) if (id[c] >= 0) mid = Math.max(mid, id[c] + 1);      // 가운데 줄은 함께 쓴다
    for (let i = 0; i < n; i++) {
      if (i < mid) {
        to[i] = i;
        P[i * 3 + 2] = Q[i * 3 + 2] = 0;
        continue;
      }
      to[i] = P.length / 3;
      P.push(p[i * 3], p[i * 3 + 1], -p[i * 3 + 2]);
      Q.push(nr[i * 3], nr[i * 3 + 1], -nr[i * 3 + 2]);
      for (let q = 0; q < 4; q++) {
        S.push(twin[si[i * 4 + q]]);
        W.push(sw[i * 4 + q]);
      }
      if (A) A.push(ao[i]);
    }
    for (let i = 0; i < I.length; i += 3) J.push(to[I[i]], to[I[i + 2]], to[I[i + 1]]);
    return { p: P, n: Q, i: J, si: S, sw: W, f, ao: A };
  }
  return { p: Float32Array.from(p), n: nr, i: I, si, sw, f, ao };
}

// 뼈 하나에 붙은 조각들(부리, 눈, 발톱, 수염)을 한 덩이로 모은다. aK = 빛깔(rgb)과 부위의 번호, aL = 부위 안에서의 자리
export class Parts {
  constructor() {
    this.p = [];
    this.n = [];
    this.k = [];
    this.l = [];
    this.si = [];
    this.sw = [];
    this.i = [];
  }
  add(g, bone, color, kind = 0, local) {
    const o = this.p.length / 3, { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      this.p.push(p.getX(i), p.getY(i), p.getZ(i));
      this.n.push(n.getX(i), n.getY(i), n.getZ(i));
      const q = [p.getX(i), p.getY(i), p.getZ(i)], c = typeof color === 'function' ? color(...q) : color;
      this.k.push(c[0], c[1], c[2], kind);
      this.l.push(...(local ? local(...q) : q));
      this.si.push(bone, 0, 0, 0);
      this.sw.push(1, 0, 0, 0);
    }
    for (let i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i));
    return this;
  }
  // 마디 [x, y, z, 굵기, 옆 굵기]를 이은 관
  tube(S, bone, color, kind = 0, n = 10, sub = 3) {
    const c = new THREE.CatmullRomCurve3(S.map(s => V(...s))), m = (S.length - 1) * sub, P = [], I = [], t = V(), u = V(), w = V();
    for (let i = 0; i <= m; i++) {
      const q = i / m, e = q * (S.length - 1), j = Math.min(S.length - 2, e | 0), r = mix(S[j][3], S[j + 1][3], e - j),
        s = mix(S[j][4] ?? S[j][3], S[j + 1][4] ?? S[j + 1][3], e - j), a = c.getPoint(q);
      c.getTangent(q, t);
      u.set(0, 0, 1).addScaledVector(t, -t.z);
      if (u.lengthSq() < 1e-4) u.set(1, 0, 0);
      u.normalize();
      w.crossVectors(u, t);
      for (let k = 0; k < n; k++) {
        const h = (k / n) * TAU;
        P.push(
          a.x + u.x * Math.cos(h) * s + w.x * Math.sin(h) * r,
          a.y + u.y * Math.cos(h) * s + w.y * Math.sin(h) * r,
          a.z + u.z * Math.cos(h) * s + w.z * Math.sin(h) * r,
        );
      }
    }
    for (let i = 0; i < m; i++)
      for (let k = 0; k < n; k++) {
        const a = i * n + k, b = i * n + ((k + 1) % n);
        I.push(a, a + n, b, b, a + n, b + n);
      }
    for (const [e, s] of [[0, 1], [m, -1]]) {
      const a = c.getPoint(e / m), o = P.length / 3;
      P.push(a.x, a.y, a.z);
      for (let k = 0; k < n; k++) {
        const x = e * n + k, y = e * n + ((k + 1) % n);
        s > 0 ? I.push(o, x, y) : I.push(o, y, x);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return this.add(g, bone, color, kind);
  }
  done() {
    const g = new THREE.BufferGeometry();
    for (const [k, a, z] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['aK', this.k, 4],
      ['aL', this.l, 3],
      ['skinWeight', this.sw, 4],
    ])
      g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setIndex(this.i);
    return g;
  }
}

// 짠 그물(자리 p, 삼각형 I)의 법선
export const normals = (p, I) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g.attributes.normal.array;
};
export const ball = (x, y, z, r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b).translate(x, y, z);

// 뼈: [이름, 어미, [x, y, z]] (쉬는 자세의 자리)
export function rig(L) {
  const at = {},
    bones = L.map(([n, up, p]) => {
      const b = new THREE.Bone();
      b.name = n;
      b.rest = V(...p);
      if (up) {
        at[up].add(b);
        b.position.copy(b.rest).sub(at[up].rest);
      } else b.position.copy(b.rest);
      b.home = b.position.clone();
      at[n] = b;
      return b;
    });
  bones[0].updateMatrixWorld(true);
  return { at, bones, skeleton: new THREE.Skeleton(bones), id: Object.fromEntries(L.map((l, i) => [l[0], i])) };
}
export const skinned = (g, m, R) => {
  const o = new THREE.SkinnedMesh(g, m);
  o.bind(R.skeleton, new THREE.Matrix4());
  o.frustumCulled = false;
  o.receiveShadow = true;
  return o;
};

// ── 새의 매끈한 몸과 날개. 표에 hull, skin, vane이 있는 새가 쓴다
// 통: 마디 [앞, 위, 위로, 아래로, 옆으로의 굵기, 뼈의 차례]를 부드럽게 이은 몸. 뼈의 차례는 chain에서 몇 번째인지이고, 1.4면 둘째와 셋째 뼈가 6:4로
//   끈다
export function hull(T, chain, sub = 4, seg = 28) {
  const n = (T.length - 1) * sub, rows = [], P = [], I = [], si = [], sw = [],
    at = (e, k) => {
      const i = Math.min(T.length - 2, e | 0), t = e - i, a = (T[i - 1] ?? T[i])[k] ?? 0, b = T[i][k] ?? 0, c = T[i + 1][k] ?? 0,
        d = (T[i + 2] ?? T[i + 1])[k] ?? 0;
      return k === 5 ? mix(b, c, t) : b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    };
  for (let i = 0; i <= n; i++) rows.push([0, 1, 2, 3, 4, 5].map(k => at(i / sub, k)));
  rows.forEach((r, i) => {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, f = tx < 0 || (!tx && ty > 0) ? 1 : -1, ux = ty * f, uy = -tx * f;
    for (let k = 0; k < seg; k++) {
      const h = (k / seg) * TAU, c = Math.cos(h), q = c * Math.max(0, c > 0 ? r[2] : r[3]);
      P.push(r[0] + ux * q, r[1] + uy * q, Math.sin(h) * Math.max(0, r[4]));
      if (chain) {
        const e = clamp(r[5], 0, chain.length - 1.001), j = e | 0;
        si.push(chain[j], chain[j + 1], 0, 0);
        sw.push(1 - e + j, e - j, 0, 0);
      }
    }
  });
  for (let i = 0; i < n; i++)
    for (let k = 0; k < seg; k++) {
      const a = i * seg + k, b = i * seg + ((k + 1) % seg);
      I.push(a, b, a + seg, b, b + seg, a + seg);
    }
  for (const [e, f] of [[0, 1], [n, 0]])
    for (let k = 1; k < seg - 1; k++) f ? I.push(e * seg, e * seg + k + 1, e * seg + k) : I.push(e * seg, e * seg + k, e * seg + k + 1);
  if (T[0][0] > T[T.length - 1][0]) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return {
    g, rows, p: g.attributes.position.array, n: g.attributes.normal.array, i: I, si: Uint16Array.from(si), sw: Float32Array.from(sw),
  };
}

// 자리 x에서 몸통의 둘레 [위, 위로, 아래로, 옆으로]
export const girth = (rows, x) => {
  let i = 0;
  const s = rows[0][0] > rows[rows.length - 1][0] ? 1 : -1;
  while (i < rows.length - 2 && (rows[i + 1][0] - x) * s > 0) i++;
  const a = rows[i], b = rows[i + 1], t = clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1);
  return [1, 2, 3, 4].map(k => mix(a[k], b[k], t));
};

// 부리, 발, 눈, 살갗. aK.w: 0 살갗  1 매끈한 뿔  2 비늘이 있는 발  3 새의 눈  4 고양이의 눈  5 홍채가 옅은 새의 눈
export function hardMat(std, emit, U) {
  const m = std(
    { roughness: .5, side: THREE.DoubleSide },
    {
      vpars: 'attribute vec4 aK; attribute vec3 aL; varying vec4 vK; varying vec3 vP;', vert: 'vK=aK; vP=aL;',
      pars: 'varying vec4 vK; varying vec3 vP; ' + (U ? 'uniform float uPupil;' : 'const float uPupil=0.;'),
      albedo:
        '{ vec3 c=vK.rgb; float k=floor(vK.w+.5); if(k==2.){ float s=vP.y*1500.+vP.x*900., f=smoothstep(2.,.6,fwidth(s)); c*=1.-.28*f*smoothstep(.2,1.,sin(s)); } else if(k==3.){ float r=length(vP.xy); c=mix(vec3(.004),vec3(.055,.022,.008),smoothstep(.40,.55,r)*smoothstep(.98,.7,r)); } else if(k==4.){ vec2 q=vP.zy; float r=length(q), ir=step(0.,vP.x)*smoothstep(.985,.95,r), pw=mix(.19,.62,uPupil), pp=smoothstep(.09,-.07,mix(abs(q.x)/pw+q.y*q.y/.40,length(q)/pw,smoothstep(.35,.9,uPupil))-1.), an=atan(q.y,q.x), ray=.62+.76*(.6*texture2D(uN,vec2(an*1.9,r*.10)).r+.4*texture2D(uN,vec2(an*5.1,r*.17)).g); vec3 i=c*ray*1.18*mix(1.,.45,smoothstep(.62,.90,r)); i=mix(i,c*vec3(1.45,1.30,.90)*ray*1.2,smoothstep(.28,.0,r-pw*.9)*.5); i*=1.-.60*smoothstep(.16,.56,q.y); i*=1.+.30*smoothstep(.1,-.5,q.y); c=mix(vec3(.030,.022,.018),i,ir); c=mix(c,vec3(.004),pp*ir); vec3 vn=normalize(vNormal); c=mix(c,vec3(.9),smoothstep(.9935,.9985,dot(vn,normalize(vec3(-.22,.30,.92))))*.22+smoothstep(.97,.999,dot(vn,normalize(vec3(.24,-.20,.95))))*.07); } else if(k==5.){ float r=length(vP.xy); c=mix(vec3(.004),vec3(.46,.42,.27)*mix(1.,.45,smoothstep(.62,.92,r)),smoothstep(.36,.42,r)*smoothstep(.99,.93,r)); } diffuseColor.rgb=c; }',
      rough: '{ float k=floor(vK.w+.5); roughnessFactor=k==0.?.9:k==1.?.34:k==2.?.55:.06; }', emit,
    },
  );
  if (U) {
    const f = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      f(s, r);
      Object.assign(s.uniforms, U);
    };
  }
  return m;
}
