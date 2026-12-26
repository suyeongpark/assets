import * as THREE from 'three';
import { AU, orbitOf, onOrbit, placeOf, frame, tt, MOONS } from './astro.js';
import { spread, moonSpread } from './bodies.js';
// 궤도선. 화면마다 지금 자리에서 시작해 한 바퀴를 다시 계산한다. 천체 가까이는 촘촘하게 나누므로 선이 천체의 한가운데를 지난다. 지나온 쪽이 밝다
const NP = 300, NM = 220;
export class Orbits {
  constructor(scene, U, list) {
    this.list = list; const n = list.reduce((s, b) => s + (b.parent ? NM : NP), 0), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new Float32Array(n * 4); this.B = new Float32Array(n * 4); this.C = new Float32Array(n * 3); for (const [k, a, s] of [['aA', this.A, 4], ['aB', this.B, 4], ['aCol', this.C, 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage)); this.g = g;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uRes: U.uRes }, vertexShader: `attribute vec4 aA,aB; attribute vec3 aCol; uniform vec2 uRes; varying vec4 vC; varying float vW,vS; void main(){ vec4 a=projectionMatrix*vec4(mat3(viewMatrix)*aA.xyz,1.), b=projectionMatrix*vec4(mat3(viewMatrix)*aB.xyz,1.); vec4 p=mix(a,b,position.x); vec2 d=(b.xy/b.w-a.xy/a.w)*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); p.xy+=vec2(-d.y,d.x)*position.y*1.25/uRes*2.*p.w; vW=p.w; vS=position.y*1.25; vC=vec4(aCol,mix(aA.w,aB.w,position.x)); p.z=0.; gl_Position=p; }`, fragmentShader: `uniform float logDepthBufFC; varying vec4 vC; varying float vW,vS; void main(){ gl_FragDepth=log2(1.+max(vW,0.))*logDepthBufFC*.5; gl_FragColor=vec4(vC.rgb*vC.a*smoothstep(1.2,.2,abs(vS)),1.); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60; scene.add(this.mesh); this.pt = [0, 0, 0];
  }
  // cam: 카메라의 자리, fwd: 카메라 앞쪽(태양계 좌표), turn: 태양계 좌표 -> 화면 좌표, sun: 태양의 자리
  update(d, s, cam, fwd, turn, alpha, px, show) {
    const { A, B, C } = this, near = 1e-3; let i = 0; const e = tt(d), P = [0, 0, 0], v = new THREE.Vector3(), prev = new THREE.Vector3();
    if (alpha > .003) for (const b of this.list) {
      const o = b.parent ? b.parent.pos : [0, 0, 0], size = b.orbR; let al = alpha; const dx = cam[0] - o[0], dy = cam[1] - o[1], dz = cam[2] - o[2], dc = Math.hypot(dx, dy, dz);
      if (b.parent) { const q = size / Math.max(dc, 1) / px; al *= Math.min(1, Math.max(0, (q - 26) / 40)) * .8 * Math.min(1, Math.max(0, (dc / b.parent.size - 2.2) / 2)); } const own = Math.hypot(cam[0] - b.pos[0], cam[1] - b.pos[1], cam[2] - b.pos[2]) / b.size; al *= Math.min(1, Math.max(0, (own - 9) / 30)); if (show && !show(b)) al = 0; if (al < .004) continue;
      const N = b.parent ? NM : NP; let orb, F, rr; if (!b.parent) orb = orbitOf(b.n, e); else if (b.n !== 'moon') { F = frame(b.n, e); rr = MOONS[b.n][1]; }
      let pd = 0, pa = 0; for (let k = 0; k <= N; k++) {
        const u = k / N * 2 - 1, w = Math.sign(u) * Math.abs(u) ** (b.parent ? 1.5 : 2); if (!b.parent) onOrbit(orb, orb.E + w * Math.PI, P); else if (b.n === 'moon') { const q = placeOf('moon', d + w * 13.66); P[0] = q[0]; P[1] = q[1]; P[2] = q[2]; } else { const t = w * Math.PI * b.dir, c = -Math.cos(t) * rr, z = -Math.sin(t) * rr; for (let j = 0; j < 3; j++) P[j] = F[0][j] * c + F[1][j] * z; }
        const r = Math.hypot(P[0], P[1], P[2]), f = (b.parent ? moonSpread(b.parent, r, s) : spread(r, s)) / r, x = o[0] + P[0] * f - cam[0], y = o[1] + P[2] * f - cam[1], z = o[2] - P[1] * f - cam[2]; turn([x, y, z], v); const dd = x * fwd[0] + y * fwd[1] + z * fwd[2], a = al * (u <= 0 ? .28 + .72 * (1 - Math.abs(w)) : .28);
        if (k && (dd > near || pd > near)) { const j = i * 4; let ax = prev.x, ay = prev.y, az = prev.z, bx = v.x, by = v.y, bz = v.z; if (dd < near) { const t = (near - pd) / (dd - pd); bx = ax + (bx - ax) * t; by = ay + (by - ay) * t; bz = az + (bz - az) * t; } else if (pd < near) { const t = (near - pd) / (dd - pd); ax += (bx - ax) * t; ay += (by - ay) * t; az += (bz - az) * t; } A[j] = ax; A[j + 1] = ay; A[j + 2] = az; A[j + 3] = pa; B[j] = bx; B[j + 1] = by; B[j + 2] = bz; B[j + 3] = a; C[i * 3] = b.c[0]; C[i * 3 + 1] = b.c[1]; C[i * 3 + 2] = b.c[2]; i++; }
        prev.copy(v); pd = dd; pa = a;
      }
    }
    this.g.instanceCount = i; this.mesh.visible = i > 0; for (const k of ['aA', 'aB', 'aCol']) { const a = this.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, i * a.itemSize); a.needsUpdate = true; }
  }
}
export { AU };
