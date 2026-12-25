import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { D, LAND } from './geo.js';
import { std } from './look.js';
import { paint, box } from './traffic.js';
import { glow, setGlow } from './glow.js';
// 비행기: 인천공항에 남동쪽 바다에서 내리고, 남동쪽으로 떠서 다리 위로 돈다. 활주로 자리와 방향은 지도 자료, 뜬 뒤의 길은 추정. 앞은 +x, 길이 64m 쌍발 여객기
function plane(c, gear) {
  const W = [.86, .87, .86], g = [], ring = (x, r, z = 0) => [x, r, z], body = [ring(32, .15, -.9), ring(31, 1.0, -.7), ring(29, 1.95, -.35), ring(26, 2.6, -.08), ring(22.5, 2.82), ring(-12, 2.82), ring(-20, 2.3, .45), ring(-27, 1.25, 1.35), ring(-31.5, .35, 2.0)], n = 22;
  { const v = [], id = []; body.forEach(([x, r, z]) => { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; v.push(x, z + Math.sin(a) * r, Math.cos(a) * r); } }); for (let i = 0; i < body.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; id.push(a, b, a + n, b, b + n, a + n); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(id); q.computeVertexNormals(); g.push(paint(q, W, 0)); }
  // 날개: [앞 x, 시위, 옆, 높이, 두께] 두 단면을 잇는다
  const wing = (A, B, col) => { for (const s of [-1, 1]) { const pr = [[0, 0], [.12, .5], [.45, .42], [1, 0], [.45, -.34], [.12, -.38]], v = [], id = []; for (const [x, c0, z, y, t] of [A, B]) pr.forEach(([u, w]) => v.push(x - u * c0, y + w * t, s * z)); for (let k = 0; k < 6; k++) { const a = k, b = (k + 1) % 6; id.push(...(s > 0 ? [a, b, a + 6, b, b + 6, a + 6] : [b, a, a + 6, b + 6, b, a + 6])); } id.push(...[6, 7, 8, 6, 8, 9, 6, 9, 10, 6, 10, 11]); let q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(id); q = q.toNonIndexed(); q.computeVertexNormals(); g.push(paint(q, col, 0)); } };
  wing([9.5, 11.5, 2, -1.3, 1.9], [.5, 6.8, 10.5, -.4, 1.1], [.66, .68, .70]); wing([.5, 6.8, 10.5, -.4, 1.1], [-10.5, 2.4, 30, 1.7, .4], [.66, .68, .70]); wing([-10.5, 2.4, 30, 1.7, .3], [-12.4, 1.1, 31.2, 3.9, .15], c); wing([-23.5, 6, 1.2, 1.5, .8], [-29.2, 2.4, 9.6, 2.3, .3], [.66, .68, .70]);
  { const s = new THREE.Shape([[-20.5, 2.2], [-24, 3.4], [-30, 11.4], [-33.2, 11.4], [-30.4, 1.7]].map(p => new THREE.Vector2(...p))); g.push(paint(new THREE.ExtrudeGeometry(s, { depth: .5, bevelEnabled: false }).translate(0, 0, -.25), c, 0)); }
  for (const s of [-1, 1]) { g.push(paint(new THREE.CylinderGeometry(1.75, 1.35, 6.2, 20).rotateZ(-Math.PI / 2).translate(5.4, -2.6, s * 9.4), W, 0), paint(new THREE.CylinderGeometry(1.5, 1.5, .1, 20).rotateZ(-Math.PI / 2).translate(8.5, -2.6, s * 9.4), [.03, .03, .035], 1), paint(new THREE.CylinderGeometry(.95, .5, 2.2, 14).rotateZ(-Math.PI / 2).translate(1.6, -2.6, s * 9.4), [.25, .25, .26], 0), paint(box(.5, 6, -1.4, -.5, s * 9.4 - .2, s * 9.4 + .2), W, 0)); g.push(paint(box(-24, 26.5, .42, .86, s * 2.80 - .05, s * 2.80 + .05), [.05, .06, .08], 3)); if (gear) { g.push(paint(box(-1.2, -.8, -5.4, -1.5, s * 5.3 - .2, s * 5.3 + .2), [.5, .5, .5], 0)); for (const x of [-1.9, -.1]) g.push(paint(new THREE.CylinderGeometry(.7, .7, 1.3, 14).rotateX(Math.PI / 2).translate(x, -5.2, s * 5.3), [.03, .03, .03], 2)); } }
  g.push(paint(box(27.4, 29.3, .5, 1.25, -1.35, 1.35), [.03, .04, .05], 1)); if (gear) g.push(paint(box(24.8, 25.1, -5.2, -2, -.15, .15), [.5, .5, .5], 0), paint(new THREE.CylinderGeometry(.55, .55, .9, 14).rotateX(Math.PI / 2).translate(25, -5.3, 0), [.03, .03, .03], 2)); return mergeGeometries(g);
}
const V = (x, y, z) => new THREE.Vector3(x, z, -y), G0 = LAND + 6.4;       // 바퀴가 활주로에 닿는 높이
export class Planes {
  constructor(scene) {
    const mat = std({ roughness: .35, metalness: .1 }, { vpars: 'attribute vec4 aP; varying vec4 vP;', vert: 'vP=aP;', pars: 'varying vec4 vP;', albedo: 'diffuseColor.rgb=vP.rgb;', emit: 'if(vP.w>2.5) totalEmissiveRadiance+=vec3(1.,.9,.7)*uLamp*1.1*step(.4,fract(vW.x*.9)); else totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.10;' }), [r1, r2, r3] = D.runway;
    // 내리는 길: 3도로 곧게. u는 활주로 남동쪽 끝에서 바다 쪽으로 잰 거리
    const land = r => { const [x0, y0, x1, y1] = r, l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l; return { L: 17500, v: 76, f: (s, o) => { const u = 15200 - s, z = u > -350 ? (u + 350) * Math.tan(3 * Math.PI / 180) : 0, fl = Math.max(0, Math.min(1, (z - 2) / 40)); o.p.set(x1 + ux * u, G0 + z, -(y1 + uy * u)); o.d.set(-ux, -Math.tan(3 * Math.PI / 180) * fl, uy).normalize(); o.pitch = .045 + .035 * (1 - fl) * (u > -900 ? 1 : 0); o.bank = 0; } }; };
    // 뜨는 길: 활주로를 달려 떠오른 뒤 왼쪽으로 돌며 다리 위를 지난다
    const [x0, y0, x1, y1] = r2, l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, C = new THREE.CatmullRomCurve3([V(x0, y0, G0), V(x0 + ux * l * .5, y0 + uy * l * .5, G0), V(x0 + ux * l * .78, y0 + uy * l * .78, G0 + 6), V(x1 + ux * 1400, y1 + uy * 1400, 230), V(-6100, -2650, 430), V(-3500, -2850, 560), V(-1250, -1700, 640), V(150, 250, 720), V(1500, 2600, 850), V(2600, 6400, 1150), V(3200, 13500, 1900)], false, 'centripetal'), CL = C.getLength(), a = new THREE.Vector3();
    C.arcLengthDivisions = 800; C.updateArcLengths(); const off = { L: CL, v: 92, f: (s, o) => { const u = Math.min(.999, s / CL); C.getPointAt(u, o.p); C.getTangentAt(u, o.d); C.getTangentAt(Math.min(1, u + .012), a); o.bank = Math.max(-.45, Math.min(.45, (o.d.x * a.z - o.d.z * a.x) * 5.5)); o.pitch = Math.min(1, s / 2600) * .05; } };
    const add = (P, c, gear, t) => { const m = new THREE.Mesh(plane(c, gear), mat); m.frustumCulled = false; scene.add(m); return { m, P, t, o: { p: new THREE.Vector3(), d: new THREE.Vector3(), pitch: 0, bank: 0 } }; };
    this.list = [add(land(r1), [.10, .30, .52], true, .36), add(land(D.runway[2]), [.62, .08, .06], true, .80), add(off, [.12, .42, .56], false, .36), add(off, [.66, .20, .06], false, .86)]; this.star = this.list[2]; this.off = off;
    // 셋째 활주로는 반대로 놓여 있어 끝을 바꿔 쓴다
    { const r = r3, far = [r[2], r[3], r[0], r[1]]; this.list[1].P = land(far); }
    this.g = glow(this.list.length * 5, true); scene.add(this.g); this.e = new THREE.Vector3(); this.r = new THREE.Vector3(); this.b = new THREE.Matrix4(); this.up = new THREE.Vector3(0, 1, 0);
  }
  update(dt, time) {
    const { e, r, b } = this; this.list.forEach((q, i) => {
      q.t = (q.t + dt * q.P.v / q.P.L) % 1; q.P.f(q.t * q.P.L, q.o); const { p, d, pitch, bank } = q.o; r.crossVectors(d, this.up).normalize(); e.crossVectors(r, d); b.makeBasis(d, e, r); q.m.quaternion.setFromRotationMatrix(b); q.m.rotateZ(pitch); q.m.rotateX(bank); q.m.position.copy(p); q.m.updateMatrixWorld();
      const L = (k, x, y, z, c, R, day) => { e.set(x, y, z).applyMatrix4(q.m.matrixWorld); setGlow(this.g, i * 5 + k, e.x, e.y, e.z, ...c, day, R); }, s = Math.sin(time * 5.2 + i * 2) > .93 ? 3 : 0; L(0, 4, -1.6, 0, q.P === this.off ? [1, 1, .9] : [3.4, 3.2, 2.7], q.P === this.off ? .8 : 2.6, .55); L(1, -12, 3.9, 31.2, [.05, 1.6, .4], .8, 0); L(2, -12, 3.9, -31.2, [1.6, .06, .04], .8, 0); L(3, -33, 2, 0, [s, s, s], 1.5, .4); L(4, 0, 3, 0, [s * .8 + .05, .03, .02], 1.1, .2);
    }); for (const k in this.g.geometry.attributes) this.g.geometry.attributes[k].needsUpdate = true;
  }
}
