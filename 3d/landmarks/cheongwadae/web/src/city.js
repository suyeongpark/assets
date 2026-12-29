import * as THREE from 'three';
import { std, U, P, mats, named } from './look.js';
import { pack, M, soil } from './site.js';
import { Buildings } from '../../../../shared/buildings.js';
import { Streets, lightField, lit } from '../../../../shared/street.js';
import { relief } from '../../../../shared/shader.js';
import { rng } from '../../../../shared/noise.js';
// 둘레: 경복궁 남쪽과 서촌, 북촌의 시가지(지도의 바닥 모양), 청와대로와 효자로, 남산. 경내 북쪽의 서쪽과 동쪽 기슭의 집은 지도를 옮기지 않고 임의로 세운 것이다
const { A } = pack; export const light = lightField(), L = lit(std, light), Y3 = L => L.map(p => [p[0], p[2], -p[1]]);
export const ROADS = [{ path: Y3(M.path.front), lanes: 1, two: true, lw: 3.4, walk: [4.2, 4.2], speed: 8.5, cross: [325, 478] }, { path: Y3(M.path.hyoja), lanes: 1, two: true, lw: 3.4, walk: [3.6, 3.6], speed: 9 }];
export function buildCity(scene) {
  const list = [], n = A('bn'), v = A('bv'), h = A('bh'), z = A('bz'); let i = 0; n.forEach((c, k) => { const p = []; for (let j = 0; j < c; j++, i++) p.push([v[i * 2] / 10, -v[i * 2 + 1] / 10]); list.push({ poly: p, y: z[k] - .4, h: h[k] / 10 + .4 }); });
  const hs = A('hs'), r = rng(9); for (let i = 0; i < hs.length; i += 7) list.push({ kind: hs[i + 5] > 8.4 ? 'shop' : 'house', at: [hs[i], hs[i + 2] - 1.2, -hs[i + 1]], w: hs[i + 3], d: hs[i + 4], h: hs[i + 5] + 1.2, face: hs[i + 6], q: r(), shop: false });
  const root = new THREE.Group(); scene.add(root); const S = new Streets(root, L, ROADS, { ground: (x, z) => soil(x, -z), light, signals: false, lamps: { kind: 'road', step: 34 }, haze: 6000 }), B = new Buildings(root, std, list, { roads: ROADS, near: 420, haze: 7000, seed: 7, signs: false });
  named('Street', S.road.material); named('Walk', S.walkway.material);
  // 한옥: 낮은 기와지붕의 상자. 멀리서 지붕의 물결만 보이면 된다
  const ho = A('ho'), m = ho.length / 7, o = new THREE.Object3D(), roof = new THREE.BufferGeometry(), a = 1.0, y = .46; { const e = .55, q = [[-a, 0, a], [a, 0, a], [e, y, 0], [-e, y, 0], [a, 0, -a], [-a, 0, -a]], F = [[0, 1, 2, 3], [4, 5, 3, 2], [1, 4, 2], [5, 0, 3]], p = [], uv = []; for (const f of F) for (let i = 1; i < f.length - 1; i++) for (const j of [0, i, i + 1]) { const t = q[f[j]]; p.push(...t); uv.push((f.length > 3 ? t[0] : t[2]) * 14, t[1] * 5); } roof.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); roof.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); roof.computeVertexNormals(); }
  const R = new THREE.InstancedMesh(roof, mats.TileF, m), W = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 1, 2).translate(0, .5, 0), std({ color: 0xb8ac98, roughness: .9 }), m); for (let i = 0; i < m; i++) { const [x, y, a, hx, hy, h, z] = ho.subarray(i * 7, i * 7 + 7); o.position.set(x, z - .3, -y); o.rotation.set(0, a, 0); o.scale.set(hx * .9, h * .72 + .3, hy * .9); o.updateMatrix(); W.setMatrixAt(i, o.matrix); o.position.y = z + h * .70; o.scale.set(hx * 1.1, Math.min(hx, hy) * 1.0, hy * 1.1); o.updateMatrix(); R.setMatrixAt(i, o.matrix); } for (const q of [R, W]) { q.computeBoundingSphere(); q.receiveShadow = true; root.add(q); }
  // 향원지
  const s = new THREE.Shape(M.ppond.map(p => new THREE.Vector2(p[0], p[1]))), pg = new THREE.ShapeGeometry(s); pg.rotateX(-Math.PI / 2); const pm = new THREE.Mesh(pg, named('Water', std({ color: 0x10201a, roughness: .08 }, { snow: false, wet: 1, bump: relief('hg=(texture2D(uN,vW.xz*.07+uT*.012).r+texture2D(uN,vW.xz*.17-uT*.017).g)*.10;'), emit: '{ vec3 V=normalize(vW-cameraPosition), R=reflect(V,normalize((vec4(normal,0.)*viewMatrix).xyz)); R.y=abs(R.y); totalEmissiveRadiance+=skyAt(R)*(.05+.95*pow(1.-max(-V.y,0.),4.)); }' }))); pm.position.y = M.pz; pm.renderOrder = 3; root.add(pm);
  // 남산 위의 탑: 멀리 보이는 윤곽만
  { const g = new THREE.LatheGeometry([[7, 0], [6, 60], [5.5, 118], [13, 122], [15, 132], [15, 142], [9, 148], [2.4, 150], [2, 205], [.8, 236], [0, 238]].map(p => new THREE.Vector2(...p)), 14), t = new THREE.Mesh(g, std({ color: 0xb9bcc0, roughness: .6 }, { emit: 'totalEmissiveRadiance+=vec3(.35,.5,.9)*uLamp*.35;' })); t.position.set(1182, 186, 3929); root.add(t); }
  return { root, S, B, roads: S.roads, pond: pm, update(dt, cam) { S.lamp = U.uLamp.value; B.lamp = U.uLamp.value; S.update(dt, cam); B.update(cam); } };
}
