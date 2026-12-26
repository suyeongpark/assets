import * as THREE from 'three';
// 빛점: 가로등, 전조등, 먼 마을의 불빛. 멀어도 최소 크기를 지키고 대신 어두워진다.
//   attribute: position, aC(빛깔. wide면 넷째 값 w를 페이지가 따로 쓴다), aR(반지름)
//   size: 반지름 [장면의 단위]   min, max: 가장 작은 크기와 큰 크기 [화소]   dim: 최소 크기일 때 남기는 밝기   ramp: 실제 크기가 이보다 작으면 그 밝기도 줄인다   fade: 흐려지는 거리와 지수
//   light: 밝기를 곱한 빛깔 vec3 c를 정하는 코드. d(거리), s(크기), p(그릴 크기)를 쓸 수 있다   more: vC에 곱할 값   core: 빛점의 [퍼지는 모양, 그 세기, 가운데의 크기, 그 세기]
export const spot = ([wide, soft, r, core]) => `varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-r); gl_FragColor=vec4(vC*(${wide}*${soft}+smoothstep(${r},.10,r)*${core}),1.); }`;
export function glow(n, { uniforms, head, dynamic, wide = true, size = 'aR', min = '2.6', max = '90.', dim = '.22', ramp = min, fade = ['9000.', '1.4'], light = 'vec3 c=aC.rgb*uLamp;', more = '', core = ['a*a*a', '.9', '.34', '1.6'], order = 5 }) {
  const g = new THREE.BufferGeometry(), k = wide ? 4 : 3, add = (name, m) => { const a = new THREE.BufferAttribute(new Float32Array(n * m), m); if (dynamic) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); };
  add('position', 3); add('aC', k); if (size === 'aR') add('aR', 1);
  const m = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec${k} aC; ${size === 'aR' ? 'attribute float aR; ' : ''}varying vec3 vC; ${head}
    void main(){ vec4 v=viewMatrix*modelMatrix*vec4(position,1.); float d=length(v.xyz), s=${size}/(uPx*d), p=max(s,${min}); ${light} vC=c*min(1.,s*s/(p*p)+${dim}*smoothstep(0.,${ramp},s))*exp(-pow(d/${fade[0]},${fade[1]}))${more}; gl_Position=projectionMatrix*v; gl_PointSize=min(p*2.,${max}); }`, fragmentShader: spot(core) });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = order; return p;
}
// w: 넷째 값. aR이 없는 빛점(size: 'aC.w')에서는 그 자리에 반지름 R을 넣는다
export function setGlow(p, i, x, y, z, r, g, b, w, R) { const a = p.geometry.attributes; a.position.setXYZ(i, x, y, z); if (a.aC.itemSize > 3) a.aC.setXYZW(i, r, g, b, a.aR ? w : R); else a.aC.setXYZ(i, r, g, b); a.aR?.setX(i, R); }
export const glowChanged = p => { for (const k in p.geometry.attributes) p.geometry.attributes[k].needsUpdate = true; };

// 늘 카메라를 보는 불빛 판. 신호등이나 전조등처럼 가까이서도 보는 등에 쓴다. 멀어도 최소 크기를 지키고 대신 어두워진다. haze: 흐려지는 거리
//   add(자리, 반지름, 빛깔)로 n개까지 채우고 send()로 보낸다. 처음부터 다시 채우려면 n = 0. 화면마다 view(camera)
export class Flares {
  constructor(max, haze = 5000) {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), U = this.U = { uFlPx: { value: .001 }, uFlHaze: { value: haze }, uFlK: { value: 1 } }; this.max = max; this.n = 0; for (const k of ['aX', 'aY']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; this.g = g; this.X = g.attributes.aX.array; this.Y = g.attributes.aY.array;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aX,aY; uniform float uFlPx,uFlHaze,uFlK; varying vec3 vC; varying vec2 vB; void main(){ vB=uv*2.-1.; vec4 v=viewMatrix*vec4(aX.xyz,1.); float d=length(v.xyz), r=max(aX.w,d*uFlPx), k=min(1.,aX.w*aX.w/(r*r)+.65); v.xyz-=normalize(v.xyz)*min(.6*aX.w,d*.2); v.xy+=vB*r; vC=aY.rgb*uFlK*k*exp(-pow(d/uFlHaze,1.5)); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec3 vC; varying vec2 vB; void main(){ float r=length(vB), a=max(0.,1.-r); gl_FragColor=vec4(vC*(a*a*a*.9+smoothstep(.34,.08,r)*1.5),1.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  view(cam) { this.U.uFlPx.value = 2 / (cam.projectionMatrix.elements[5] * 420); }
  add(x, y, z, R, r, g, b) { if (this.n >= this.max) return; const o = this.n++ * 4, { X, Y } = this; X[o] = x; X[o + 1] = y; X[o + 2] = z; X[o + 3] = R; Y[o] = r; Y[o + 1] = g; Y[o + 2] = b; }
  send() { const { g, n } = this; g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const k of ['aX', 'aY']) { const t = g.attributes[k]; t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; } }
}
