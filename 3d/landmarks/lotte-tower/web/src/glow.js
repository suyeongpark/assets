import * as THREE from 'three';
import { U, HEAD } from './look.js';
// 빛점: 가로등, LED, 전조등. 멀어도 최소 크기를 지키고 대신 어두워진다. aC.w > 0 이면 외벽 연출 색을 쓴다 (광안대교 페이지에서 가져옴)
export function glow(n, dynamic) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(n), 1)); if (dynamic) for (const k in g.attributes) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 aC; attribute float aR; varying vec3 vC; ${HEAD}
    void main(){ vec4 v=viewMatrix*modelMatrix*vec4(position,1.); float d=length(v.xyz), s=aR/(uPx*d), p=max(s,2.6); vec3 c=aC.w>0.?led(position)*aC.w:aC.rgb; vC=c*min(1.,s*s/(p*p)*1.0+.22*smoothstep(0.,2.6,s))*uLamp*exp(-pow(d/9000.,1.4)); gl_Position=projectionMatrix*v; gl_PointSize=min(p*2.,90.); }`,
    fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-r); gl_FragColor=vec4(vC*(a*a*a*.9+smoothstep(.34,.10,r)*1.6),1.); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; return p;
}
export function setGlow(p, i, x, y, z, r, g, b, w, R) { const a = p.geometry.attributes; a.position.setXYZ(i, x, y, z); a.aC.setXYZW(i, r, g, b, w); a.aR.setX(i, R); }
