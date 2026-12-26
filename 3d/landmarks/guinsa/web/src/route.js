import * as THREE from 'three';
import { M, soil } from './site.js';
// ── 시점을 옮기는 길: 나무갓과 건물을 지나지 않는 길을 골라 난다. 곧게 → 위로 넘기 → 옆으로 돌기 → 찻길 위를 따라가기 차례로 살펴 가장 덜 돌아가는 것을 쓰고, 길이 없으면 null
const CELL = 10, V = (x, y, z) => new THREE.Vector3(x, y, z);
export function router(list, solid) {
  const G = new Map(); for (const { kind, at, h } of list) if (h > 1.6) { const k = Math.floor(at[0] / CELL) + ',' + Math.floor(at[2] / CELL); (G.get(k) ?? G.set(k, []).get(k)).push([at[0], at[1], at[2], h, h * (kind === 'pine' ? .34 : .42)]); }
  const hit = (p, pad) => { const a = Math.floor(p.x / CELL), b = Math.floor(p.z / CELL); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [x, y, z, h, r] of G.get((a + i) + ',' + (b + j)) ?? []) { const t = (p.y - y) / h; if (t < -.1 || p.y > y + h + pad) continue; const q = (t < .16 ? .5 : r) + pad, dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz < q * q) return true; } return false; };
  const road = ['low', 'road', 'gatewalk', 'up1', 'lane', 'up2', 'up3', 'up4'].map(k => M.path[k].map(p => V(p[0], p[2], -p[1])));
  const near = p => { let b = [1e9]; road.forEach((L, i) => L.forEach((q, j) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < b[0]) b = [d, i, j]; })); return b; };
  // 길을 따라가는 굽은 선. 시점 가까이의 길 자리 둘 사이를 잇는다
  const along = (p0, p1, up) => { const a = near(p0), b = near(p1), A = a[1] * 1e4 + a[2], B = b[1] * 1e4 + b[2], L = []; road.forEach((R, i) => R.forEach((q, j) => { const s = i * 1e4 + j; if (s >= Math.min(A, B) && s <= Math.max(A, B)) L.push(q); })); if (A > B) L.reverse(); const P = [p0]; for (const q of L) { const e = V(q.x, q.y + up, q.z); if (e.distanceTo(P.at(-1)) > 16 && e.distanceTo(p1) > 16) P.push(e); } P.push(p1); return P.length > 2 ? new THREE.CatmullRomCurve3(P, false, 'centripetal') : null; };
  return (p0, p1) => {
    const D = p0.distanceTo(p1), side = V(p0.z - p1.z, 0, p1.x - p0.x).normalize(), C = [];
    for (const up of [0, 6, 12, 20, 30, 42, 56, 75]) for (const w of [0, -.14, .14, -.3, .3]) C.push([up + Math.abs(w) * D * .5, (k, v) => { v.lerpVectors(p0, p1, k); v.y += up * (1 - (2 * k - 1) ** 4); return v.addScaledVector(side, w * D * Math.sin(Math.PI * k)); }]);
    for (const up of [6, 12, 20, 30]) { const c = along(p0, p1, up); if (c) C.push([24 + up * .6, (k, v) => c.getPointAt(k, v)]); }
    C.sort((a, b) => a[0] - b[0]); const v = V(), o = V();
    for (const [, f] of C) { const n = Math.ceil(D / 1.4) + 24; let ok = true, len = 0; o.copy(p0); for (let i = 1; i < n && ok; i++) { f(i / n, v); const e = Math.min(v.distanceTo(p0), v.distanceTo(p1)); len += v.distanceTo(o); o.copy(v); if (e > 1.5 && (hit(v, Math.min(2, e * .15)) || solid(v) || v.y < soil(v.x, -v.z) + 1.2)) ok = false; } if (ok) return { at: f, secs: Math.min(2.6, 1.5 + len / 230) }; }
    return null;
  };
}
