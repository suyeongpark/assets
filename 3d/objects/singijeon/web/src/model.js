import * as THREE from 'three';
import glb from '../../singijeon.glb?gz';
import { loadGlb } from '../../../../shared/stage.js';
import { KIND, MOLD } from './look.js';
// 모형을 읽어 부분마다 하나의 메시로 합친다. aK: 재질의 번호, 가려진 정도
const F = (a, n) => { const o = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) o[i * n + k] = a.getComponent(i, k); return o; };
export function merge(list) {      // list: [메시, 행렬]
  const p = [], n = [], u = [], k = [], ix = []; let at = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [m, M] of list) { const g = m.geometry, c = g.attributes.position.count, P = F(g.attributes.position, 3), N = F(g.attributes.normal, 3), kind = KIND[m.material.name.split('.')[0]] ?? 0, col = g.attributes.color; nm.getNormalMatrix(M); for (let i = 0; i < c; i++) { v.fromArray(P, i * 3).applyMatrix4(M).toArray(P, i * 3); v.fromArray(N, i * 3).applyMatrix3(nm).normalize().toArray(N, i * 3); k.push(kind, col ? col.getX(i) : .77); } p.push(P); n.push(N); u.push(F(g.attributes.uv, 2)); for (const i of g.index.array) ix.push(i + at); at += c; }
  const cat = (a, s) => { const o = new Float32Array(at * s); let q = 0; for (const x of a) { o.set(x, q); q += x.length; } return new THREE.BufferAttribute(o, s); }, g = new THREE.BufferGeometry(); g.setAttribute('position', cat(p, 3)); g.setAttribute('normal', cat(n, 3)); g.setAttribute('uv', cat(u, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 2)); g.setIndex(ix); return g;
}
const { scene } = await loadGlb(glb, true); scene.updateMatrixWorld(true);
const find = n => { const o = scene.getObjectByName(n); if (!o) throw new Error('모형에 없는 부분: ' + n); return o; };
export const INFO = JSON.parse(find('Singijeon').userData.cart), SLOTS = JSON.parse(find('Singijeon').userData.slots);
// 이름의 물체(와 그 밑)를 rel의 좌표로 합친다
export function part(names, rel) { const inv = new THREE.Matrix4().copy(find(rel ?? names[0]).matrixWorld).invert(), L = []; const walk = o => { if (o.isMesh) L.push([o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)]); for (const c of o.children) if (!/^(Cut_|Loaded)/.test(c.name)) walk(c); }; for (const n of names) walk(find(n)); return merge(L); }
export const has = n => !!scene.getObjectByName(n);
export function mesh(g, parent, count) { const m = count ? new THREE.InstancedMesh(g, MOLD, count) : new THREE.Mesh(g, MOLD); m.castShadow = m.receiveShadow = true; if (count) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); } parent?.add(m); return m; }
