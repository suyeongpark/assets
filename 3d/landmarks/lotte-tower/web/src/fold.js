import * as THREE from 'three';
import { patch } from './look.js';
// 재질 접기: 빛깔과 무늬만 다른 재질들을 재질 하나로 모아, 조각이 많아도 그리기 명령이 늘지 않게 한다. 정점마다 재질의 번호(aK)를 적어 두고, 화소 셰이더가 표(uKT)에서 그 재질의 빛깔, 거칠기, 금속성, 밤의 빛을 읽어 그 재질의 무늬 코드만 돌린다
//   const F = new Fold(); F.add(물체, 묶음 이름, 재질의 코드) ...; F.seal()   묶음마다 재질이 하나고, 셰이더는 모든 묶음이 함께 쓴다
// 접을 수 있는 코드: albedo, emit, 그리고 SOFT의 E. 정점을 옮기거나(thin) 거칠기와 법선을 고치거나 깊이를 미는 재질은 따로 둔다
export const foldable = ({ E, albedo, emit, pars, ...more } = {}) => !Object.keys(more).length && (!pars || !!E);
export class Fold {
  constructor() { this.rows = []; this.codes = []; this.sets = new Map(); }
  add(m, set, { E = [[0, 0, 0, 0], [0, 0, 0, 0], 0], albedo = '', emit = '' } = {}) {
    const t = m.material, code = albedo + '\n' + emit, n = m.geometry.attributes.position.count; let c = this.codes.indexOf(code), k = this.rows.findIndex(r => r.t === t); if (c < 0) c = this.codes.push(code) - 1;
    if (k < 0) k = this.rows.push({ t, at: [...t.color.toArray(), c, t.roughness, t.metalness, E[2], 0, ...E[0], ...E[1]] }) - 1;
    if (!this.sets.has(set)) this.sets.set(set, { mat: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }) }); const S = this.sets.get(set); m.material = S.mat; S.mat.name = 'Fold_' + set;
    m.geometry.deleteAttribute('uv'); m.geometry.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n).fill(k), 1));
  }
  seal() {
    const T = new THREE.DataTexture(new Float32Array(this.rows.flatMap(r => r.at)), 4, this.rows.length, THREE.RGBAFormat, THREE.FloatType); T.needsUpdate = true;
    const tree = L => L.length < 2 ? `{ ${this.codes[L[0]].replace(/\buE1\b/g, 'vKC').replace(/\buE2\b/g, 'vKD').replace(/\buEh\b/g, 'vKB.z')} }` : `if(vKA.a<${L[L.length >> 1]}.-.5){ ${tree(L.slice(0, L.length >> 1))} } else { ${tree(L.slice(L.length >> 1))} }`;
    const all = this.codes.map((_, i) => i);      // 묶음이 달라도 셰이더는 하나다. 무늬를 모두 담는다
    for (const { mat } of this.sets.values()) {
      patch(mat, { vpars: 'attribute float aK; flat varying float vK;', vert: 'vK=aK;', pars: 'flat varying float vK; uniform sampler2D uKT; vec4 vKA,vKB,vKC,vKD;',
        albedo: 'int kr=int(vK+.5); vKA=texelFetch(uKT,ivec2(0,kr),0); vKB=texelFetch(uKT,ivec2(1,kr),0); vKC=texelFetch(uKT,ivec2(2,kr),0); vKD=texelFetch(uKT,ivec2(3,kr),0); diffuseColor.rgb=vKA.rgb;\n' + tree(all), rough: 'roughnessFactor=vKB.x;', edit: f => f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vKB.y;') });
      const was = mat.onBeforeCompile; mat.onBeforeCompile = s => { was(s); s.uniforms.uKT = { value: T }; };
    }
  }
}
