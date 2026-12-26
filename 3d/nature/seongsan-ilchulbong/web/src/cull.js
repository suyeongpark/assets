import * as THREE from 'three';
import { U } from './look.js';
// 화면에 나올 수 없는 삼각형을 미리 빼서 GPU의 일을 줄인다. 빠지는 것은 어차피 보이지 않던 것이라 그림은 같다
const PM = new THREE.Matrix4(), FR = new THREE.Frustum(), E = new THREE.Vector3(), F = new THREE.Vector3();

// 카메라 p에서 (x, z)의 둘레 r[m]과 높이 top이 앞쪽 땅에 완전히 가리는가. 땅의 높이가 시선보다 4m 넘게 높은 곳이 있으면 가린 것으로 본다.
const block = (height, p, x, y, z) => { const dx = p.x - x, dy = p.y - y, dz = p.z - z, l = Math.hypot(dx, dz), n = Math.floor(l / 8); for (let i = 1; i < n; i++) { const t = i / n, h = y + dy * t; if (h > 184) return false; if (height(x + dx * t, -(z + dz * t)) - 4 > h) return true; } return false; };
export function buried(height, p, x, top, z, r) { if (p.y > 184) return false; const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz); if (l < r * 2 + 30) return false; const u = r / l, a = x + dx * u, b = z + dz * u; for (const k of [0, -1, 1]) if (!block(height, p, a - dz * u * k, top, b + dx * u * k)) return false; return true; }

// ── 큰 땅: 삼각형을 cell[m]짜리 칸과 바라보는 쪽으로 무리 짓고, 그릴 때마다 화면 밖, 물 밑, 통째로 등을 돌린 무리를 건너뛴다. 가까운 무리부터 그려 가려진 화소도 줄인다
//    물에 비친 모습은 카메라가 물 밑에서 올려다보는 셈이라, 평평한 땅이 모두 등을 돌려 빠진다.   height를 주면 능선 너머에 가린 칸도 건너뛴다(비친 모습은 빼고)
export function clusters(mesh, cell, height) {
  const g = mesh.geometry, p = g.attributes.position.array, nv = g.attributes.position.count, I = g.index?.array ?? Uint32Array.from({ length: nv }, (_, i) => i), nt = I.length / 3, id = new Uint32Array(nt), N = new Float32Array(nt * 3), M = new Map(), CE = new Map(), L = [];
  for (let t = 0; t < nt; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z), ny = l > 0 ? y / l : 1;
    if (l > 0) { N[t * 3] = x / l; N[t * 3 + 1] = y / l; N[t * 3 + 2] = z / l; } const side = ny > .9985 ? 0 : ny > .985 ? 1 : ny > .85 ? 2 : 3 + (ny > .45 ? 0 : ny > -.1 ? 1 : 2) + 3 * Math.floor((Math.atan2(z, x) / Math.PI + 1) * 3.999), q = Math.floor(p[a] / cell) * 8192 + Math.floor(p[a + 2] / cell), k = q * 32 + side;
    let e = M.get(k); if (!e) { let c = CE.get(q); if (!c) CE.set(q, c = { box: new THREE.Box3(), hid: false, in: [] }); M.set(k, e = { k, n: 0, c, box: new THREE.Box3(), ax: 0, ay: 0, az: 0, dot: 1 }); L.push(e); e.i = L.length - 1; } id[t] = e.i; e.n++; e.ax += N[t * 3]; e.ay += N[t * 3 + 1]; e.az += N[t * 3 + 2]; for (const q of [a, b, c]) e.box.expandByPoint(E.set(p[q], p[q + 1], p[q + 2]));
  }
  const S = [...L].sort((a, b) => a.k - b.k); let at = 0; for (const e of S) { e.at = e.w = at; at += e.n * 3; const l = Math.hypot(e.ax, e.ay, e.az) || 1; e.ax /= l; e.ay /= l; e.az /= l; e.s = e.box.getBoundingSphere(new THREE.Sphere()); e.top = e.box.max.y; e.c.box.union(e.box); e.c.in.push(e); }
  const cells = [...CE.values()]; for (const c of cells) c.s = c.box.getBoundingSphere(new THREE.Sphere());
  const J = new (nv > 65535 ? Uint32Array : Uint16Array)(nt * 3); for (let t = 0; t < nt; t++) { const e = L[id[t]]; J.set(I.subarray(t * 3, t * 3 + 3), e.w); e.w += 3; if (N[t * 3] || N[t * 3 + 1] || N[t * 3 + 2]) e.dot = Math.min(e.dot, e.ax * N[t * 3] + e.ay * N[t * 3 + 1] + e.az * N[t * 3 + 2]); }
  for (const e of L) e.cut = e.dot > .05 ? Math.sqrt(1 - e.dot * e.dot) + .01 : 9; const K = new Float32Array(L.length * 9); let ki = 0; for (const c of cells) { c.k0 = ki; for (const e of c.in) { const o = e.s.center; K.set([o.x, o.y, o.z, e.s.radius, e.ax, e.ay, e.az, e.cut, e.top], ki); ki += 9; } }
  g.setIndex(new THREE.BufferAttribute(J, 1)); g.computeBoundingSphere(); g.setDrawRange(0, 0);
  const first = new Int32Array(S.length), many = new Int32Array(S.length), run = [], from = new THREE.Vector3(1e9, 0, 0), wide = J.BYTES_PER_ELEMENT; let n = 0;
  mesh.onBeforeRender = (R, s, cam) => {
    FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth); E.setFromMatrixPosition(cam.matrixWorld); const up = E.y > U.uTide.value, low = up ? U.uTide.value - .1 : -1e9;
    if (height && up && from.distanceTo(E) > 4) { from.copy(E); for (const c of cells) { const b = c.box; c.hid = buried(height, E, (b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2, Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2); } }
    run.length = 0; const ex = E.x, ey = E.y, ez = E.z;
    for (const C of cells) { if (up && C.hid || C.box.max.y < low || !FR.intersectsSphere(C.s)) continue; let q = null;
      for (let i = 0, k = C.k0; i < C.in.length; i++, k += 9) { const r = K[k + 3], x = K[k] - ex, y = K[k + 1] - ey, z = K[k + 2] - ez, l = Math.sqrt(x * x + y * y + z * z); if (K[k + 8] < low || x * K[k + 4] + y * K[k + 5] + z * K[k + 6] >= K[k + 7] * l + r) continue; const e = C.in[i]; if (q && q[0] + q[1] === e.at) { q[1] += e.n * 3; if (l - r < q[2]) q[2] = l - r; } else run.push(q = [e.at, e.n * 3, l - r]); } }
    run.sort((a, b) => a[2] - b[2]); n = run.length; for (let i = 0; i < n; i++) { first[i] = run[i][0] * wide; many[i] = run[i][1]; }
  };
  mesh.onAfterRender = R => { if (!n) return; const gl = R.getContext(), type = wide === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, x = R.extensions.get('WEBGL_multi_draw'); if (x) x.multiDrawElementsWEBGL(gl.TRIANGLES, many, 0, type, first, 0, n); else for (let i = 0; i < n; i++) gl.drawElements(gl.TRIANGLES, many[i], type, first[i]); for (let i = 0; i < n; i++) R.info.render.triangles += many[i] / 3; };
  mesh.onBeforeShadow = () => g.setDrawRange(0, Infinity); mesh.onAfterShadow = () => g.setDrawRange(0, 0); return mesh;
}

// ── 심은 것들: 포기마다 화면에 드는지 보고 앞쪽에 모은다. 카메라가 step[m]이나 약 10도를 넘게 움직였을 때만 다시 고른다. height를 주면 능선 너머에 가린 포기도 뒤로 보낸다
export class Sight {
  constructor(step, height) { this.step = step; this.height = height; this.p = new THREE.Vector3(1e9, 0, 0); this.f = new THREE.Vector3(); this.half = 0; this.hid = new Map(); }
  // 다시 골라야 하면 true
  moved(cam) {
    const e = cam.projectionMatrix.elements, half = Math.atan(Math.hypot((1 + Math.abs(e[8])) / e[0], (1 + Math.abs(e[9])) / e[5])); E.setFromMatrixPosition(cam.matrixWorld); F.setFromMatrixColumn(cam.matrixWorld, 2).negate(); const far = this.p.distanceTo(E) > this.step;
    if (!far && this.f.dot(F) > .985 && Math.abs(half - this.half) < .02) return false; if (far) { this.p.copy(E); this.hid.clear(); } this.f.copy(F); this.half = half; return true;
  }
  // d: 카메라까지의 거리, r: 포기의 크기
  has(x, y, z, d, r) {
    const { p, f, step, height, hid } = this, w = step + r; if (d > w * 1.2 && ((x - p.x) * f.x + (y - p.y) * f.y + (z - p.z) * f.z) < d * Math.cos(Math.min(3.1, this.half + .19 + Math.asin(w / d)))) return false; if (!height) return true;
    const i = Math.floor(x / 16), j = Math.floor(z / 16), k = i * 8192 + j; let h = hid.get(k); if (h === undefined) { const X = i * 16 + 8, Z = j * 16 + 8; let t = -1e9; for (const a of [-8, 0, 8]) for (const b of [-8, 0, 8]) t = Math.max(t, height(X + a, -(Z + b))); hid.set(k, h = buried(height, p, X, t + 7, Z, 12)); } return !h;
  }
}
// 화면 밖의 것도 그림자는 드리우므로 그림자 지도에는 모두 그린다. all: 뒤쪽에 모아 둔 것까지의 수
export const shadowAll = m => { let n = 0; m.onBeforeShadow = () => { n = m.count; m.count = m.userData.all ?? n; }; m.onAfterShadow = () => { m.count = n; }; return m; };
