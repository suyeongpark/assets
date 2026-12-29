import * as THREE from 'three';
import { std } from './look.js';
import { rng } from '../../../../shared/noise.js';
// 갈매기가 되어 날 때만 그리는 가까운 나무의 잎. 나무갓(land.js의 buildTrees)의 겉에 잎이 그려진 작은 판을 붙여, 모난 덩어리로 보이지 않게 한다
// trees: 나무를 놓은 InstancedMesh 목록   shape: 나무갓의 도형(점만)
const MANY = 110, FAR = 1.8, CELL = 1.5;      // 한꺼번에 그릴 나무 수, 잎이 다 사라지는 거리[100m]
export class Tufts {
  constructor(trees, shape) { this.trees = trees; this.shape = shape; this.at = new THREE.Vector3(1e9, 0, 0); this.M = new THREE.Matrix4(); }
  build(scene) {
    const r = rng(9), P = [], N = [], C = [], T = [], I = [], S = this.shape, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3(), tri = S.count / 3;
    for (let i = 0; i < 300; i++) {
      const t = (i * 37 % tri) * 3; a.fromBufferAttribute(S, t); b.fromBufferAttribute(S, t + 1); c.fromBufferAttribute(S, t + 2); let x = r(), y = r(); if (x + y > 1) { x = 1 - x; y = 1 - y; } p.copy(a).addScaledVector(b.sub(a), x).addScaledVector(c.sub(a), y); if (p.y < .22 || Math.hypot(p.x, p.z) < .1 && p.y < .6) continue; n.copy(p).setY(p.y - .92).normalize();
      u.set(r() - .5, r() - .5, r() - .5).addScaledVector(n, .9).normalize(); v.set(r() - .5, r() - .5, r() - .5).cross(u).normalize(); const w = new THREE.Vector3().crossVectors(u, v), k = P.length / 3, s = .20 + r() * .10; p.addScaledVector(n, .02);
      for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p.x + (v.x * e + w.x * f) * s, p.y + (v.y * e + w.y * f) * s, p.z + (v.z * e + w.z * f) * s); N.push(n.x, n.y, n.z); C.push(p.x, p.y, p.z); T.push(e, f, i); } I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry(), set = (k, A, w) => g.setAttribute(k, new THREE.Float32BufferAttribute(A, w)); set('position', P, 3); set('normal', N, 3); set('aC', C, 3); set('aT', T, 3); g.setIndex(I);
    // 바탕빛은 나무갓과 같게 두고 잎마다 조금씩 달리한다. 멀어지면 판이 줄어들어 사라진다
    const mat = std({ name: 'Tree Tuft', roughness: 1, envMapIntensity: .8, side: THREE.DoubleSide }, {
      vpars: 'attribute vec3 aC,aT; varying vec3 vT;', pre: `vT=aT; { vec3 q=(instanceMatrix*vec4(aC,1.)).xyz; transformed=aC+(position-aC)*smoothstep(${FAR.toFixed(1)},${(FAR * .55).toFixed(2)},distance(q,cameraPosition)); }`, pars: 'varying vec3 vT;',
      albedo: `{ vec2 q=(vT.xy*.5+.5)*6., f=fract(q)-.5; vec2 id=floor(q); float a=h21(id+vT.z*7.), b=h21(id+vT.z*3.+31.), fw=length(fwidth(q)); f-=(vec2(a,b)-.5)*.3; float an=(a*7.+b)*3.; f=vec2(f.x*cos(an)+f.y*sin(an),f.y*cos(an)-f.x*sin(an)); float l=length(f/vec2(.52,.27))+max(0.,length(vT.xy)-.72)*3.5; if(l>mix(1.,1.5,smoothstep(.25,.8,fw))) discard;
        float t=h21(floor(vW.xz*4.)); diffuseColor.rgb=mix(vec3(.070,.125,.032),vec3(.135,.190,.052),t)*(.50+.45*clamp(vN0.y*.5+.5,0.,1.)+.5*mix(a,.5,smoothstep(.3,1.,fw)))*mix(vec3(1.),vec3(1.12,1.05,.75),b*.5); diffuseColor.rgb*=1.-.3*smoothstep(.10,.0,abs(f.y))*smoothstep(.12,.02,fw); }`,
      emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.5,.55,.8)*.14*uNight+vec3(1.,.6,.3)*uLamp*.25);' });
    const m = this.m = new THREE.InstancedMesh(g, mat, MANY); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.layers.set(1); scene.add(m); m.setMatrixAt(0, this.M);
    this.by = new Map(); for (const t of this.trees) { const A = t.instanceMatrix.array; for (let i = 0; i < t.count; i++) { const o = i * 16, k = Math.floor(A[o + 12] / CELL) * 8192 + Math.floor(A[o + 14] / CELL); this.by.has(k) || this.by.set(k, []); this.by.get(k).push([A, o]); } } return m;
  }
  // 카메라가 8m 넘게 옮겨 가면 둘레의 나무를 다시 고른다
  update(p) {
    if (!this.m || this.at.distanceTo(p) < .08) return; this.at.copy(p); const L = [], c = v => Math.floor(v / CELL); for (let i = c(p.x - FAR); i <= c(p.x + FAR); i++) for (let j = c(p.z - FAR); j <= c(p.z + FAR); j++) for (const [A, o] of this.by.get(i * 8192 + j) ?? []) { const d = Math.hypot(A[o + 12] - p.x, A[o + 13] - p.y, A[o + 14] - p.z); if (d < FAR) L.push([d, A, o]); }
    if (L.length > MANY) { L.sort((a, b) => a[0] - b[0]); L.length = MANY; } const m = this.m; L.forEach(([, A, o], i) => { m.instanceMatrix.array.set(A.subarray(o, o + 16), i * 16); }); m.count = L.length; m.visible = L.length > 0; m.instanceMatrix.needsUpdate = true;
  }
  hide() { if (this.m) this.m.visible = false; this.at.set(1e9, 0, 0); }
}
