import * as THREE from 'three';
// 보이지 않는 조각을 그리지 않는다. 뚜껑과 몸체의 삼각형을 자리끼리 묶어 두고, 화면 밖에 있거나 향로의 몸통 너머에 숨은 묶음을 뺀다
// 몸통은 속에 꼭 드는 타원체 하나로 본다: 늘 실제보다 작으므로 보이는 것을 지우는 일이 없다
const EL = [.087, .103, .087], EY = .343, GAP = 1500, MAX = 16;
// 삼각형의 차례를 바꾼다: [속 벽][바탕을 높이와 방향으로 나눈 칸][인물을 높이와 방향의 차례로]. P: 점의 자리(mm), idx는 그 자리에서 바뀐다
export function sortCells(P, idx, items, y0) {
  if (items.length < 2) return [{ i: 0, n: idx.length, c: items[0].c, r: items[0].r, always: true }];
  const base = items[0], N = base.n / 3, NA = 16, low = new Map(), bin = v => Math.floor(v / 3), cell = new Int32Array(N), C = [], c = [0, 0, 0], r3 = (a, b, k) => P[idx[a] * 3 + k] - P[idx[b] * 3 + k];
  for (let i = base.i; i < base.i + base.n; i++) { const v = idx[i] * 3, k = bin(P[v + 1]), r = Math.hypot(P[v], P[v + 2]); if (!(low.get(k) < r)) low.set(k, r); }
  for (let t = 0; t < N; t++) { const a = base.i + t * 3; for (let k = 0; k < 3; k++) c[k] = (P[idx[a] * 3 + k] + P[idx[a + 1] * 3 + k] + P[idx[a + 2] * 3 + k]) / 3; const ux = r3(a + 1, a, 0), uy = r3(a + 1, a, 1), uz = r3(a + 1, a, 2), vx = r3(a + 2, a, 0), vy = r3(a + 2, a, 1), vz = r3(a + 2, a, 2), nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, r = Math.hypot(c[0], c[2]);
    const inner = r < (low.get(bin(c[1])) ?? 0) + 2.5 && nx * c[0] + nz * c[2] <= .3 * Math.hypot(nx, nz) * r; cell[t] = inner || r < 12 ? 0 : 1 + (Math.floor((c[1] + 200) / 26) * NA + Math.min(NA - 1, Math.floor((Math.atan2(c[0], c[2]) / 6.2831853 + .5) * NA))); }
  const old = idx.slice(), put = (from, n, at) => idx.set(old.subarray(from, from + n), at), list = Array.from({ length: N }, (_, t) => t).sort((a, b) => cell[a] - cell[b] || a - b); let at = base.i;
  for (let s = 0; s < N;) { const id = cell[list[s]], i0 = at, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (; s < N && cell[list[s]] === id; s++) { put(base.i + list[s] * 3, 3, at); for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const v = P[idx[at + j] * 3 + k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } at += 3; } const m = lo.map((v, k) => (v + hi[k]) / 2); C.push({ i: i0, n: at - i0, c: new THREE.Vector3(m[0], m[1] + y0, m[2]).multiplyScalar(.001), r: Math.hypot(...hi.map((v, k) => v - m[k])) * .001, always: !id }); }
  const rest = items.slice(1).sort((a, b) => Math.floor(a.c.y / .032) - Math.floor(b.c.y / .032) || Math.atan2(a.c.x, a.c.z) - Math.atan2(b.c.x, b.c.z)); for (const it of rest) { put(it.i, it.n, at); it.i = at; at += it.n; C.push({ i: it.i, n: it.n, c: it.c, r: it.r * 1.02 }); }
  // 묶음마다 겉면을 따라 놓은 상자. 여덟 꼭짓점이 모두 숨으면 묶음도 숨는다. 타원체가 공이 되도록 늘인 자리로 담는다
  for (const q of C) { const a = Math.atan2(q.c.x, q.c.z), s = Math.sin(a), k = Math.cos(a), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = q.i; i < q.i + q.n; i++) { const v = idx[i] * 3, x = P[v], y = P[v + 1], z = P[v + 2]; const e = [x * k - z * s, y, x * s + z * k]; for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], e[j]); hi[j] = Math.max(hi[j], e[j]); } }
    q.box = new Float32Array(24); for (let i = 0; i < 8; i++) { const u = i & 1 ? hi[0] : lo[0], y = i & 2 ? hi[1] : lo[1], w = i & 4 ? hi[2] : lo[2]; q.box[i * 3] = (u * k + w * s) * .001 / EL[0]; q.box[i * 3 + 1] = ((y + y0) * .001 - EY) / EL[1]; q.box[i * 3 + 2] = (w * k - u * s) * .001 / EL[2]; } }
  return C;
}
// 멀리서 볼 때 쓰는 성긴 그물: 가까이(s mm) 모여 있고 같은 쪽을 보는 점들을 하나로 모은다. 점은 그대로 두고 삼각형 목록만 새로 만든다
export function thin(P, nor, as, idx, cells, s = 1.1) {
  const n = P.length / 3, B = 1 << 20, K = new Float64Array(B).fill(-1), V = new Int32Array(B), rep = new Int32Array(n); let lo = [1e9, 1e9, 1e9]; for (let i = 0; i < n * 3; i++) if (P[i] < lo[i % 3]) lo[i % 3] = P[i];
  for (let v = 0; v < n; v++) { const x = (P[v * 3] - lo[0]) / s | 0, y = (P[v * 3 + 1] - lo[1]) / s | 0, z = (P[v * 3 + 2] - lo[2]) / s | 0, o = (nor[v * 4] > 0) | (nor[v * 4 + 1] > 0) << 1 | (nor[v * 4 + 2] > 0) << 2, a = (x << 10 | y) << 10 | z, b = as[v * 4 + 3] << 3 | o, k = a * 2048 + b; let h = (Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA6B)) >>> 12; while (K[h] >= 0 && K[h] !== k) h = h + 1 & B - 1; if (K[h] < 0) { K[h] = k; V[h] = v; } rep[v] = V[h]; }
  const out = new Uint32Array(idx.length); let m = 0; for (const c of cells) { c.j = m; for (let i = c.i; i < c.i + c.n; i += 3) { const a = rep[idx[i]], b = rep[idx[i + 1]], d = rep[idx[i + 2]]; if (a !== b && b !== d && a !== d) { out[m++] = a; out[m++] = b; out[m++] = d; } } c.m = m - c.j; } return out.slice(0, m);
}
// 보이는 묶음을 이어 몇 번에 나누어 그리는 그물들. full이면 빼지 않고 통째로 그린다(그림자를 새로 뜰 때, 자르거나 떼어 놓았을 때)
export function culler(mesh, cells, parent, far) {
  const index = [mesh.geometry.index, new THREE.BufferAttribute(far, 1)]; let lod = 0;
  const runs = Array.from({ length: MAX }, () => { const g = new THREE.BufferGeometry(), s = mesh.geometry; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index); const m = new THREE.Mesh(g, mesh.material); m.position.copy(mesh.position); m.scale.copy(mesh.scale); m.receiveShadow = true; m.frustumCulled = false; m.visible = false; parent.add(m); return m; });
  const F = new THREE.Frustum(), M = new THREE.Matrix4(), S = new THREE.Sphere(), O = new THREE.Vector3(), C = new THREE.Vector3(), A = new THREE.Vector3(), inv = new THREE.Vector3(1 / EL[0], 1 / EL[1], 1 / EL[2]);
  return (camera, full, px) => {
    mesh.visible = full; if (full) { for (const m of runs) m.visible = false; return; }
    parent.getWorldPosition(O); F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert())); C.copy(camera.position).sub(O); C.y -= EY; C.multiply(inv); const d = C.length(), hide = d > 1.03, sin = 1 / d, cos = Math.sqrt(Math.max(0, 1 - sin * sin)); A.copy(C).multiplyScalar(-1 / d);
    const f = px > .0008 ? 1 : px < .0007 ? 0 : lod; if (f !== lod) { lod = f; for (const m of runs) m.geometry.setIndex(index[f]); }   // px: 향로 앞면에서 화소 하나의 너비(m)
    const L = []; for (const c of cells) { const i0 = f ? c.j : c.i, i1 = i0 + (f ? c.m : c.n); S.center.copy(c.c).add(O); S.radius = c.r; if (!F.intersectsSphere(S)) continue; if (hide && !c.always) { let k = 0; for (const b = c.box; k < 24; k += 3) { const x = b[k] - C.x, y = b[k + 1] - C.y, z = b[k + 2] - C.z, al = x * A.x + y * A.y + z * A.z; if (al < d - sin || al * sin - Math.sqrt(Math.max(0, x * x + y * y + z * z - al * al)) * cos < 0) break; } if (k === 24) continue; } const p = L.at(-1); if (p && i0 - p[1] <= GAP) p[1] = i1; else L.push([i0, i1]); }
    while (L.length > MAX) { let k = 1; for (let i = 2; i < L.length; i++) if (L[i][0] - L[i - 1][1] < L[k][0] - L[k - 1][1]) k = i; L[k - 1][1] = L[k][1]; L.splice(k, 1); }
    runs.forEach((m, i) => { m.visible = i < L.length; if (m.visible) m.geometry.setDrawRange(L[i][0], L[i][1] - L[i][0]); });
  };
}
