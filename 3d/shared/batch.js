import * as THREE from 'three';
// 그리기 명령 묶기. 재질이 같은 물체를 모아 명령 하나로 그린다(WEBGL_multi_draw). 정점을 물체 수만큼 복사하지 않고, 물체마다 안 보이는 것을 빼는 일도 그대로다
//   const B = new Batch(scene, [Mesh나 InstancedMesh, ...]);   화면마다 물체의 visible을 정한 뒤 B.update(camera), 그다음에 그린다
//   묶인 물체는 장면에서 빠지고 손잡이로 남는다. 손잡이의 visible, layers, castShadow는 언제든 바꿔도 된다(부모의 visible도 따른다). 다시 그릴 그림자 지도도 그때의 visible을 따른다
//   자리(matrixWorld, instanceMatrix), 색, 정점, 재질은 묶을 때의 것으로 굳는다. 움직이는 물체는 넘기지 않는다. 재질의 속성(color, roughness 등)과 유니폼은 바꿔도 된다
//   묶지 못하는 물체는 장면에 그대로 두고 B.left에 담는다: 반투명, 재질이 여럿, 뼈대와 모프, 물체마다 다른 속성(InstancedBufferAttribute), onBeforeRender를 쓰는 것(거울 등)
//   재질의 onBeforeCompile에 적은 instanceMatrix, instanceColor, #ifdef USE_INSTANCING은 그대로 통한다. Mesh였던 물체도 인스턴스 하나로 다루므로, 월드 자리를 modelMatrix만으로 셈하는 코드는 instanceMatrix도 곱해야 한다(shader.js의 vW는 된다). 이때 instanceMatrix는 물체의 matrixWorld까지 곱한 값이고 modelMatrix는 단위 행렬이다
// 확장이 없는 브라우저에서는 물체마다 명령을 하나씩 낸다. 그래도 재질과 정점 묶음을 바꾸지 않아 전보다 가볍다
const NIL = new THREE.BufferGeometry(), PLAIN = THREE.Object3D.prototype.onBeforeRender, M = new THREE.Matrix4(), PM = new THREE.Matrix4(), FR = new THREE.Frustum(), EYE = new THREE.Vector3(), C = new THREE.Color(), hooked = new WeakSet(), LOC = new WeakMap();

// ── 셰이더: 몇 번째 물체(gl_DrawID)의 몇 번째 인스턴스(gl_InstanceID)인지로 자리와 색을 텍스처에서 읽는다. 색은 행렬의 넷째 줄에 끼워 둔다
function teach(m) {
  if (hooked.has(m)) return m; hooked.add(m); const old = m.onBeforeCompile, own = m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey && m.customProgramCacheKey, key = own ? () => own.call(m) : () => old.toString();
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); if (!s.batching) return;
    s.vertexShader = s.vertexShader.replace(/\bUSE_INSTANCING\b/g, 'USE_BATCHING').replace(/\bUSE_INSTANCING_COLOR\b/g, 'USE_BATCHING_COLOR').replace(/\binstanceMatrix\b/g, 'batchingMatrix').replace(/\binstanceColor\b/g, 'batchTint').replace('#include <batching_vertex>', '')
      .replace('#include <color_vertex>', () => THREE.ShaderChunk.color_vertex.replace('getBatchingColor( getIndirectIndex( gl_DrawID ) )', 'vec4(batchTint,1.)'))
      .replace('void main() {', 'mat4 batchingMatrix; vec3 batchTint;\nvoid main() { { mat4 b=getBatchingMatrix(getIndirectIndex(gl_DrawID)+float(gl_InstanceID)); batchTint=vec3(b[0].w,b[1].w,b[2].w); b[0].w=b[1].w=b[2].w=0.; batchingMatrix=b; }');
  };
  m.customProgramCacheKey = () => 'batch' + key(); m.needsUpdate = true; return m;
}
const depths = new Map(), depthOf = m => { if (!depths.has(m)) depths.set(m, teach(new THREE.MeshDepthMaterial())); return depths.get(m); };

// ── 정점 모으기. 속성의 짜임이 같은 도형을 한 버퍼에 이어 붙인다. 같은 도형은 한 번만 넣는다
const shape = g => Object.keys(g.attributes).sort().map(n => { const a = g.attributes[n]; return [n, a.array.constructor.name, a.itemSize, a.normalized].join(':'); }).join();
const raw = a => { if (!a.isInterleavedBufferAttribute) return a.array.subarray(0, a.count * a.itemSize); const { array: s, stride } = a.data, out = new s.constructor(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = s[i * stride + a.offset + k]; return out; };
function pool(geos) {      // geos: Map(이름 => [도형, 뒤집는지])   돌려주는 at: 이름 => [첫 인덱스, 개수]
  const L = [...geos.values()], g = new THREE.BufferGeometry(), nv = L.reduce((a, [q]) => a + q.attributes.position.count, 0), len = q => q.index ? q.index.count : q.attributes.position.count, ix = new (nv > 65535 ? Uint32Array : Uint16Array)(L.reduce((a, [q]) => a + len(q), 0)), at = new Map();
  for (const n in L[0][0].attributes) { const a = L[0][0].attributes[n], A = new a.array.constructor(nv * a.itemSize); let o = 0; for (const [q] of L) { const r = raw(q.attributes[n]); A.set(r, o); o += r.length; } g.setAttribute(n, new THREE.BufferAttribute(A, a.itemSize, a.normalized)); }
  let o = 0, v = 0; for (const [k, [q, flip]] of geos) { const n = len(q), I = q.index?.array; for (let i = 0; i < n; i++) { const j = flip ? i + [0, 1, -1][i % 3] : i; ix[o + i] = v + (I ? I[j] : j); } at.set(k, [o, n]); o += n; v += q.attributes.position.count; }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); return { g, at };
}

const fits = m => m.isMesh && !m.isBatchedMesh && !m.isSkinnedMesh && !Array.isArray(m.material) && !m.material.transparent && !m.material.isShaderMaterial && m.onBeforeRender === PLAIN && !m.morphTexture && !Object.keys(m.geometry.morphAttributes).length && !Object.values(m.geometry.attributes).some(a => a.isInstancedBufferAttribute || a.data?.isInstancedInterleavedBuffer);
export class Batch {
  // rings: 카메라에서 이 거리들[단위]을 경계로 나눠 가까운 것부터 그린다(가려진 화소의 셰이더를 건너뛴다). 명령은 재질마다 많아야 (경계 수 + 1)개다. renderOrder가 다른 물체는 섞지 않고 그 차례를 지킨다
  constructor(scene, list, { rings = [48, 160] } = {}) {
    this.root = new THREE.Group(); this.rings = rings; this.parts = []; this.left = []; this.sets = []; const P = new Map(), N = this.count = { parts: 0, instances: 0, meshes: 0 }; scene.updateMatrixWorld(true);
    for (const m of list) { if (!fits(m)) { this.left.push(m); continue; }
      const up = []; for (let p = m.parent; p && p !== scene; p = p.parent) up.push(p); const flip = m.matrixWorld.determinant() < 0, k = shape(m.geometry), q = P.get(k) ?? P.set(k, { geos: new Map(), by: new Map(), n: 0 }).get(k), id = m.geometry.id + (flip ? '-' : ''), n = m.isInstancedMesh ? m.count : 1, s = new THREE.Sphere(); if (!q.geos.has(id)) q.geos.set(id, [m.geometry, flip]);
      if (m.isInstancedMesh) { m.boundingSphere ?? m.computeBoundingSphere(); s.copy(m.boundingSphere); } else { m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere(); s.copy(m.geometry.boundingSphere); } s.applyMatrix4(m.matrixWorld);
      const e = { m, up, id, s, n, at: q.n, on: false, ring: 0 }, b = m.material.uuid + m.receiveShadow + m.renderOrder + (m.customDepthMaterial?.uuid ?? ''); q.n += n; q.by.has(b) ? q.by.get(b).push(e) : q.by.set(b, [e]); this.parts.push(e); }
    for (const { geos, by, n } of P.values()) {
      const { g, at } = pool(geos), w = Math.ceil(Math.sqrt(n * 4) / 4) * 4, D = new Float32Array(w * w * 4), all = [...by.values()], tint = all.flat().some(e => e.m.instanceColor); g.boundingSphere = new THREE.Sphere(undefined, Infinity);
      for (const e of all.flat()) for (let i = 0; i < e.n; i++) { const o = (e.at + i) * 16; if (e.m.isInstancedMesh) M.fromArray(e.m.instanceMatrix.array, i * 16).premultiply(e.m.matrixWorld); else M.copy(e.m.matrixWorld); M.toArray(D, o); e.m.instanceColor ? C.fromArray(e.m.instanceColor.array, i * 3) : C.setRGB(1, 1, 1); D[o + 3] = C.r; D[o + 7] = C.g; D[o + 11] = C.b; }
      const tex = new THREE.DataTexture(D, w, w, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
      for (const L of all) this.set(L, g, at, tex, tint && L.some(e => e.m.instanceColor));
    }
    for (const e of this.parts) { N.parts++; N.instances += e.n; e.m.removeFromParent(); e.m.geometry = NIL; } N.meshes = this.root.children.length; scene.add(this.root);
  }
  // 재질 하나의 묶음. 거리의 고리마다 물체를 하나씩 두되 정점과 목록은 함께 쓴다. 그림자와 거울에 비친 모습은 첫 고리의 물체가 한꺼번에 그린다
  set(L, g, at, tex, tint) {
    const n = L.length, wide = g.index.array.BYTES_PER_ELEMENT, w = Math.ceil(Math.sqrt(n)), ids = new Uint32Array(w * w), S = { L, first: new Int32Array(n), many: new Int32Array(n), inst: new Int32Array(n), end: 0, tri: 0, rings: [] }, src = L[0].m;
    L.forEach((e, i) => { const [o, c] = at.get(e.id); S.first[i] = o * wide; S.many[i] = c; ids[i] = e.at; }); const it = new THREE.DataTexture(ids, w, w, THREE.RedIntegerFormat, THREE.UnsignedIntType); it.needsUpdate = true; teach(src.material); const deep = src.customDepthMaterial ? teach(src.customDepthMaterial) : depthOf(src.material);
    for (let r = 0; r <= this.rings.length; r++) { const m = new THREE.Mesh(g, src.material); Object.assign(m, { isBatchedMesh: true, _matricesTexture: tex, _indirectTexture: it, _colorsTexture: tint ? tex : null, _multiDrawStarts: S.first, _multiDrawCounts: S.many, _multiDrawCount: 0, receiveShadow: src.receiveShadow, castShadow: r === 0, customDepthMaterial: deep, renderOrder: src.renderOrder + r / (this.rings.length + 1), matrixAutoUpdate: false });      // 개수를 0으로 두어 three는 상태만 맞추고, 그리기는 바로 뒤에 여기서 한다
      m.intersectsFrustum = f => L.some(e => e.on && (r === 0 || e.ring === r) && f.intersectsSphere(e.s)); m.raycast = () => {};
      m.onBeforeRender = (R, s, cam) => this.pick(S, cam, cam, cam === this.eye ? r : r ? -1 : null); m.onBeforeShadow = (R, o, cam, view) => this.pick(S, view, cam, null, true); m.onAfterRender = m.onAfterShadow = R => this.draw(S, R, m); S.rings.push(m); this.root.add(m); }
    this.sets.push(S);
  }
  // 이번에 그릴 물체를 고른다. 안 보이는 물체는 인스턴스 수를 0으로 둔다. ring: 그릴 고리(null이면 모두)
  pick(S, view, cam, ring, cast) {
    FR.setFromProjectionMatrix(PM.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse), view.coordinateSystem, view.reversedDepth); S.end = S.tri = 0;
    for (let i = 0; i < S.L.length; i++) { const e = S.L[i], on = e.on && (ring === null || e.ring === ring) && (!cast || e.m.castShadow) && e.m.layers.test(cam.layers) && FR.intersectsSphere(e.s); S.inst[i] = on ? e.n : 0; if (on) { S.end = i + 1; S.tri += e.n * S.many[i] / 3; } }
  }
  draw(S, R, m) {
    if (!S.end) return; const gl = R.getContext(), type = m.geometry.index.array.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, x = R.extensions.get('WEBGL_multi_draw'), I = R.info.render; I.triangles += S.tri; if (x) { x.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, S.many, 0, type, S.first, 0, S.inst, 0, S.end); I.calls++; return; }
    const p = gl.getParameter(gl.CURRENT_PROGRAM); let u = LOC.get(p); if (!u) LOC.set(p, u = gl.getUniformLocation(p, '_gl_DrawID')); for (let i = 0; i < S.end; i++) if (S.inst[i]) { gl.uniform1i(u, i); gl.drawElementsInstanced(gl.TRIANGLES, S.many[i], type, S.first[i], S.inst[i]); I.calls++; }
  }
  // 손잡이의 visible과 카메라까지의 거리를 읽는다. 그림자나 거울보다 먼저, 화면마다 한 번 부른다
  update(cam) {
    this.eye = cam; cam.updateWorldMatrix(true, false); EYE.setFromMatrixPosition(cam.matrixWorld);
    for (const S of this.sets) { for (const m of S.rings) { m.visible = false; m.layers.mask = 0; }
      for (const e of S.L) { e.on = e.m.visible && e.up.every(p => p.visible); if (!e.on) continue; const d = EYE.distanceTo(e.s.center) - e.s.radius; e.ring = 0; for (const r of this.rings) if (d > r) e.ring++; for (const m of e.ring ? [S.rings[0], S.rings[e.ring]] : [S.rings[0]]) { m.visible = true; m.layers.mask |= e.m.layers.mask; } } }
  }
}
