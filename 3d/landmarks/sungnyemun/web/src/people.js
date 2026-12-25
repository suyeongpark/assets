import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { std } from './look.js';
import { GY, PLAZA, inPoly } from './ground.js';
import { signal } from './traffic.js';
// 파수꾼과 구경 온 사람들
const PI = Math.PI, turn = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); };
// 앞을 지키는 다섯(가운데 한 사람은 수문장)과 뒤뜰에서 기다리는 교대조의 자리: [x, z, 바라보는 방향(0이면 앞)]
const FRONT = [[-1.9, 9.4, 0], [-3.9, 7.6, 0], [3.9, 7.6, 0], [-9.2, 7.6, 0], [9.2, 7.6, 0]], REAR = [[0, -15.2, 0], [-.6, -16.9, 0], [.6, -16.9, 0], [-.6, -18.5, 0], [.6, -18.5, 0]], FIXED = [[-4.6, -7.6, PI], [4.6, -7.6, PI]];
const SPEED = 1.25;
export class Guards {
  // body, leg: 종류(0 군사, 1 수문장)마다 그릴 조각들 [모양, 재질]
  constructor(scene, body, leg) {
    this.g = []; [FRONT, REAR].forEach((S, t) => S.forEach((p, i) => this.g.push({ team: t, i, kind: i ? 0 : 1, x: p[0], z: p[1], h: p[2], gait: 0, bow: 0, path: null }))); FIXED.forEach((p, i) => this.g.push({ team: 2, i, kind: 0, x: p[0], z: p[1], h: p[2], gait: 0, bow: 0 }));
    const im = ([geo, mat], n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }, count = k => this.g.filter(g => g.kind === k).length;
    this.body = [0, 1].map(k => body[k].map(p => im(p, count(k)))); this.leg = [0, 1].map(k => leg[k].map(p => im(p, count(k) * 2))); this.on = 0; this.t = 0; this.duty = 0; this.update(0);
  }
  // 교대: 1 교대조가 홍예를 지나 앞으로  2 마주 보고 인사  3 자리를 바꾼다  4 근무를 마친 조가 뒤뜰로
  start() { if (this.on) return; this.on = 1; this.t = 0; const N = this.g.filter(g => g.team === 1 - this.duty); N.forEach(g => { const F = FRONT[g.i], lane = g.i ? (g.i % 2 ? -.6 : .6) : 0; g.wait = 0; g.end = PI; g.path = [[lane, 11.4 + (g.i > 2 ? 0 : .8)], [F[0], g.i ? 11.4 : 12.2], [F[0], g.i ? 9.7 : 11.2]]; }); }
  stage(k) {
    this.on = k; this.t = 0; const New = this.g.filter(g => g.team === 1 - this.duty), Old = this.g.filter(g => g.team === this.duty);
    if (k === 3) { Old.forEach(g => { const F = FRONT[g.i], s = F[0] < 0 ? 1 : -1; g.wait = 0; g.end = PI; g.path = [[F[0] + s * 1.15, F[1] + .3], [F[0] + s * 1.15, F[1] + 2.1]]; }); New.forEach(g => { const F = FRONT[g.i]; g.wait = 2.2; g.end = 0; g.path = [[F[0], F[1]]]; }); }
    if (k === 4) Old.forEach(g => { const R = REAR[g.i], lane = g.i ? (g.i % 2 ? -.6 : .6) : 0; g.wait = g.i ? (g.i > 2 ? 3.2 : 1.6) : 0; g.end = 0; g.path = [[lane, 11.6], [lane, -12.5], [lane + (lane < 0 ? -1.2 : 1.2), -14.5], [lane + (lane < 0 ? -1.2 : 1.2), -19.6], [R[0], -19.6], [R[0], R[1]]]; });
  }
  update(dt) {
    let busy = false; this.t += dt;
    for (const g of this.g) {
      let v = 0; if (g.path) { if (g.wait > 0) { g.wait -= dt; busy = true; } else if (g.path.length) { const [x, z] = g.path[0], a = x - g.x, b = z - g.z, d = Math.hypot(a, b), step = SPEED * dt; busy = true; v = 1; if (d <= step) { g.x = x; g.z = z; g.path.shift(); } else { g.h = turn(g.h, Math.atan2(a, b), dt * 5); g.x += a / d * step; g.z += b / d * step; } } else { const d = Math.abs(Math.atan2(Math.sin(g.end - g.h), Math.cos(g.end - g.h))); if (d > .03) { g.h = turn(g.h, g.end, dt * 4); busy = true; } else { g.h = g.end; g.path = null; } } }
      g.amp = (g.amp ?? 0) + (v - (g.amp ?? 0)) * Math.min(1, dt * 8); if (g.amp > .02) g.gait += dt * 6.6; g.bow = this.on === 2 && g.team < 2 ? Math.sin(Math.min(1, Math.max(0, (this.t - .8) / 2.4)) * PI) * .34 : g.bow * .9;
    }
    if (this.on === 1 && !busy) this.stage(2); else if (this.on === 2 && this.t > 3.8) this.stage(3); else if (this.on === 3 && !busy) this.stage(4); else if (this.on === 4 && !busy) { this.on = 0; this.duty = 1 - this.duty; this.done?.(); }
    const n = [0, 0], M = new THREE.Matrix4(), B = new THREE.Matrix4(), L = new THREE.Matrix4(), o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    for (const g of this.g) { const k = g.kind, i = n[k]++, s = Math.sin(g.gait) * g.amp; o.position.set(g.x, Math.abs(Math.cos(g.gait)) * .035 * g.amp, g.z); o.rotation.set(g.bow, g.h, 0); o.updateMatrix(); B.copy(o.matrix); this.body[k].forEach(m => m.setMatrixAt(i, B)); o.rotation.set(0, g.h, 0); o.updateMatrix(); for (const e of [1, -1]) { L.makeRotationX(-s * e * .46).setPosition(e * .10, .86, 0); M.multiplyMatrices(o.matrix, L); this.leg[k].forEach(m => m.setMatrixAt(i * 2 + (e > 0 ? 0 : 1), M)); } }
    for (const l of [...this.body, ...this.leg].flat()) l.instanceMatrix.needsUpdate = true; return busy || this.on > 0;
  }
}

// ── 걷는 사람. aL: 다리와 팔을 흔드는 쪽(부호)과 축의 높이
const paint = (g, c, k, leg = 0, y = 0) => { const n = g.attributes.position.count, a = new Float32Array(n * 4), l = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a.set([...c, k], i * 4); l.set([leg, y], i * 2); } g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); g.setAttribute('aL', new THREE.BufferAttribute(l, 2)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
function person() {
  const W = [1, 1, 1], SK = [.60, .40, .29], HR = [.025, .02, .018], PT = [.05, .06, .09], SH = [.03, .03, .03], cap = (r, h, x, y, z, sx = 1, sz = 1) => new THREE.CapsuleGeometry(r, h, 4, 10).scale(sx, 1, sz).translate(x, y, z), g = [];
  g.push(paint(cap(.165, .34, 0, 1.17, 0, 1.12, .68), W, 0), paint(cap(.15, .06, 0, .93, 0, 1.05, .72), PT, 1), paint(new THREE.CylinderGeometry(.05, .055, .12, 8).translate(0, 1.47, 0), SK, 1), paint(new THREE.SphereGeometry(.105, 14, 10).scale(.86, 1.12, 1).translate(0, 1.61, .01), SK, 1), paint(new THREE.SphereGeometry(.115, 14, 8, 0, 6.3, 0, 1.75).scale(.93, 1.08, 1.03).rotateX(-.32).translate(0, 1.63, -.012), HR, 1));
  for (const s of [1, -1]) { g.push(paint(cap(.068, .66, s * .085, .46, 0), PT, 1, s, .88), paint(cap(.05, .14, s * .085, .055, .05, 1, 1).rotateX(0), SH, 1, s, .88), paint(cap(.047, .42, s * .205, 1.15, 0), W, 0, -s * .7, 1.36), paint(new THREE.SphereGeometry(.045, 8, 6).translate(s * .205, .87, .01), SK, 1, -s * .7, 1.36)); } return mergeGeometries(g);
}
// 길: 앞뜰과 홍예, 뒤뜰, 인도. 끝에 닿으면 돌아선다
const WAYS = [[[-1, 78], [-6, 52], [-3, 26], [1.75, 14], [1.75, -9], [6, -22]], [[2, 90], [-9, 48], [-8, 24], [-14, 14]], [[4, 84], [-4, 55], [6, 22], [11, 12]], [[4, 24], [1.75, 12], [1.75, -9], [5, -22], [-7, -26]], [[24, 22], [42, 41], [51, 49]], [[-6, -14], [7, -13], [2, -27], [-7, -24]], [[96, 20], [130, 56], [160, 84]], [[92, 8], [70, -19], [47, -45], [28, -76], [58, -145]], [[-68, -10], [-66, 24], [-52, 66], [-34, 108]], [[-66, -34], [-60, -66], [-76, -108]], [[92, -40], [112, -62], [160, -108], [190, -168]], [[80, -78], [116, -124], [150, -182]]];
const TOP = [[.50, .07, .06], [.06, .13, .34], [.62, .60, .56], [.05, .05, .06], [.62, .45, .10], [.12, .26, .16], [.36, .37, .40], [.55, .28, .33], [.70, .69, .66], [.10, .20, .24]];
const N = 96, CROSS = 14, XA = [-60, -77.5], XB = [-17, -104];      // 횡단보도 양 끝 (x, z)
export class Walkers {
  constructor(scene) {
    const r = rng(77), g = person(), ph = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aG', ph); this.ph = ph;
    const m = this.m = new THREE.InstancedMesh(g, std({ roughness: .85 }, { snow: 0, vpars: 'attribute vec4 aP; attribute vec2 aL,aG; varying vec4 vP; varying float vF;', pre: '{ float a=sin(aG.x)*aG.y*sign(aL.x)*abs(aL.x)*.44, c=cos(a), s=sin(a); if(aL.x!=0.){ vec3 q=transformed-vec3(0.,aL.y,0.); transformed=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c)+vec3(0.,aL.y,0.); } }', vert: 'vP=aP; vF=smoothstep(11.2,12.,distance(instanceMatrix[3].xyz+vec3(0.,1.,0.),cameraPosition));', pars: 'varying vec4 vP; varying float vF;', albedo: '{ vec2 q=floor(gl_FragCoord.xy); if(fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715))))>=vF) discard; } diffuseColor.rgb=vP.w<.5?diffuseColor.rgb*vP.rgb:vP.rgb;', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uLamp*.5;' }), N); m.frustumCulled = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m);
    this.sh = new THREE.InstancedMesh(new THREE.CircleGeometry(.36, 16).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .30, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -40 }), N); this.sh.frustumCulled = false; this.sh.renderOrder = 904; scene.add(this.sh);
    this.p = Array.from({ length: N }, (_, i) => { const w = i < CROSS ? null : WAYS[Math.floor(i % WAYS.length)], L = w ? [0] : null; w?.forEach((p, k) => { if (k) L.push(L[k - 1] + Math.hypot(p[0] - w[k - 1][0], p[1] - w[k - 1][1])); }); m.setColorAt(i, new THREE.Color(...TOP[Math.floor(r() * TOP.length)])); return { w, L, s: w ? r() * L.at(-1) : 0, d: r() < .5 ? 1 : -1, v: .85 + r() * .55, o: (r() - .5) * 2.0, k: r(), g: r() * 6, h: null, rest: 0, side: i % 2, lag: r() * 3, size: .93 + r() * .13, x: 0, z: 0 }; });
  }
  update(dt, hour, eye, r = Math.random) {      // eye: 카메라. 12m부터 옅어져 8m 안에서는 보이지 않는다
    const crowd = hour < 5.5 ? .06 : hour < 8 ? .4 : hour < 20 ? 1 : hour < 23 ? .5 : .15, o = this.o ??= new THREE.Object3D(), walk = signal.phase === 2, G = this.ph.array;
    this.p.forEach((p, i) => {
      let x, z, a, go = 1; if (p.w) { const T = p.L.at(-1); if (p.rest > 0) { p.rest -= dt; go = 0; } else { p.s += p.v * p.d * dt; if (p.s > T || p.s < 0) { p.s = Math.max(0, Math.min(T, p.s)); p.d *= -1; p.rest = 1 + r() * 5; } else if (r() < dt * .012) p.rest = 2 + r() * 6; } let k = 1; while (k < p.w.length - 1 && p.s > p.L[k]) k++; const A = p.w[k - 1], B = p.w[k], u = (p.s - p.L[k - 1]) / (p.L[k] - p.L[k - 1]), l = p.L[k] - p.L[k - 1], nx = (B[1] - A[1]) / l, nz = -(B[0] - A[0]) / l, inn = A[0] === 1.75 && B[0] === 1.75 ? .25 : 1; p.oo = (p.oo ?? p.o) + (p.o * inn - (p.oo ?? p.o)) * Math.min(1, dt * .8); x = A[0] + (B[0] - A[0]) * u + nx * p.oo; z = A[1] + (B[1] - A[1]) * u + nz * p.oo; a = Math.atan2((B[0] - A[0]) * p.d, (B[1] - A[1]) * p.d); }
      else { if (walk && signal.into > p.lag && p.s < 1) p.s = Math.min(1, p.s + dt * 4.2 / 50.5); else { go = 0; if (!walk && signal.phase === 3 && p.s > 0) { p.s = 0; p.side = 1 - p.side; } if (p.s > 0 && p.s < 1) { p.s = Math.min(1, p.s + dt * 5 / 50); go = 1; } } const A = p.side ? XB : XA, B = p.side ? XA : XB, q = .5 + p.o * .9; x = A[0] + (B[0] - A[0]) * p.s + q * .5; z = A[1] + (B[1] - A[1]) * p.s + p.o * 1.4; a = Math.atan2(B[0] - A[0], B[1] - A[1]); if (p.s >= 1) a = p.h ?? a; }
      p.h = p.h === null ? a : go ? turn(p.h, a, dt * 4) : p.h; p.amp = (p.amp ?? 0) + (go - (p.amp ?? 0)) * Math.min(1, dt * 7); p.g += dt * p.v * (p.w ? 5.4 : 9); p.x = x; p.z = z; const on = p.k < crowd ? p.size : 0, y = (inPoly(PLAZA, x, -z) ? .025 : GY(x, z)); o.position.set(x, y + Math.abs(Math.cos(p.g)) * .02 * p.amp, z); o.rotation.set(0, p.h, 0); o.scale.setScalar(on || 1e-4); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); o.position.y = y + .012; o.scale.multiplyScalar(Math.max(1e-4, Math.min(1, (Math.hypot(x - eye.x, y + 1 - eye.y, z - eye.z) - 8) / 4))); o.updateMatrix(); this.sh.setMatrixAt(i, o.matrix); G[i * 2] = p.g; G[i * 2 + 1] = p.amp;
    }); this.m.instanceMatrix.needsUpdate = this.sh.instanceMatrix.needsUpdate = this.ph.needsUpdate = true;
  }
}
