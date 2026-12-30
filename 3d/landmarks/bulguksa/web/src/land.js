import * as THREE from 'three';
import { ridged, smooth } from '../../../../shared/noise.js';
import { std } from './look.js';
// 먼 산줄기와 들판 (분위기를 위해 만든 것)
export function buildHills(scene) {
  const A = 160, rs = []; for (let r = 420; r < 9000; r *= 1.06) rs.push(r); const p = [], idx = [], n = rs.length;
  for (let i = 0; i <= A; i++) for (const r of rs) { const a = (i % A) / A * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a); p.push(x, r < 480 ? -40 : -9 + smooth(900, 3800, r) * (ridged(x * .00042 + 3, z * .00042 + 8, 5) * 720 - 120) * (.45 + .55 * smooth(-.6, .8, -Math.sin(a) + Math.cos(a) * .5)), z); }
  for (let i = 0; i < A; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  scene.add(new THREE.Mesh(g, std({ name: 'Hill', roughness: 1, side: THREE.DoubleSide }, { albedo: 'float n0=texture2D(uN,vW.xz*.0021).r,n1=texture2D(uN,vW.xz*.017).g; diffuseColor.rgb=mix(mix(vec3(.030,.046,.018),vec3(.10,.060,.022),n0*n1*1.5),vec3(.16,.14,.065)*(.6+n1*.8),smoothstep(20.,-8.,vW.y)*.8);' })));
}
