import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { std } from './look.js';
import { boxMat } from './land.js';
import { glow, setGlow } from './glow.js';
import { glowChanged } from '../../../../shared/glow.js';
import { paint, box, PAINTED } from '../../../../shared/cars.js';
// 배: 다리 밑 항로를 지나는 컨테이너선과 여객선, 고깃배와 예인선, 항로 부표. 앞은 +x, 원점은 물에 닿는 선
const W = [.80, .80, .77], K = [.03, .03, .035], WIN = [1, .82, .55];
// 옆에서 본 선(st: [x, 뱃전의 반폭, 갑판 높이])을 이어 뱃머리가 벌어진 선체를 만든다. 물에 잠기는 부분은 붉은 칠
function hull(st, low, c, red = [.34, .06, .045]) {
  const lv = [[-3, .55, red], [1.2, .90, red], [1.25, .90, c], [low, 1, c], [1e3, 1, c]], g = []; const P = (s, k) => { const [x, w, d, fl = 0] = s, [z, m] = lv[k], h = Math.min(z, d), t = Math.max(0, Math.min(1, (h + 3) / (d + 3))); return [x + fl * (t - 1), h, w * m * (1 - (1 - t) * Math.min(1, Math.abs(fl) / 14) * .75)]; };
  for (let k = 0; k < 4; k++) { const v = []; for (let i = 0; i < st.length - 1; i++) for (const q of [-1, 1]) { const a = P(st[i], k), b = P(st[i + 1], k), d = P(st[i], k + 1), e = P(st[i + 1], k + 1), f = p => [p[0], p[1], p[2] * q]; const T = q > 0 ? [a, b, d, b, e, d] : [a, d, b, b, d, e]; T.forEach(p => v.push(...f(p))); } const e = [0].map(i => [P(st[i], k), P(st[i], k + 1)])[0], f = (p, q) => [p[0], p[1], p[2] * q]; [f(e[0], -1), f(e[0], 1), f(e[1], -1), f(e[0], 1), f(e[1], 1), f(e[1], -1)].forEach(p => v.push(...p)); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); g.push(paint(q, k < 1 ? red : c, 0)); }
  const v = []; for (let i = 0; i < st.length - 1; i++) { const [x0, w0, d0] = st[i], [x1, w1, d1] = st[i + 1], y0 = d0 - .9, y1 = d1 - .9; v.push(x0, y0, w0, x1, y1, w1, x0, y0, -w0, x1, y1, w1, x1, y1, -w1, x0, y0, -w0); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); g.push(paint(q, [.22, .10, .07], 0)); return mergeGeometries(g);
}
const cyl = (r0, r1, h, x, y, z, c) => paint(new THREE.CylinderGeometry(r0, r1, h, 16).translate(x, y + h / 2, z), c, 0);
// 컨테이너선: 길이 260m, 폭 32m. 4천 TEU 안팎의 파나막스급을 본뜬 모양(특정한 배가 아님)
function container() {
  const c = [.045, .10, .20], st = [[-130, 13.5, 14, 0], [-122, 15.4, 14, 0], [-100, 16.1, 14], [70, 16.1, 14], [92, 14.4, 14.4, 3], [108, 10.4, 16.2, 7], [120, 5.6, 18, 11], [130, .5, 19.4, 15]], g = [hull(st, 8, c)];
  g.push(paint(box(-96, -80, 13, 40, -15.4, 15.4), W, 0)); for (let i = 0; i < 8; i++) g.push(paint(box(-95.5, -79.9, 16 + i * 2.9, 17.2 + i * 2.9, -13.6, 13.6), WIN, 3)); g.push(paint(box(-93, -78.6, 40, 43.6, -16.4, 16.4), W, 0), paint(box(-92.5, -78.4, 41, 42.7, -16, 16), WIN, 3), paint(box(-91, -82, 43.6, 44.4, -8, 8), W, 0), cyl(.5, .7, 14, -86, 44, 0, W), paint(box(-86.4, -85.6, 50, 50.6, -5, 5), W, 0));
  g.push(paint(box(-112, -101, 13, 36, -6, 6), [.045, .10, .20], 0), paint(box(-112.2, -100.8, 29, 33, -6.1, 6.1), [.75, .72, .66], 0), cyl(.9, .9, 4, -108, 36, -2, K), cyl(.9, .9, 4, -105, 36, 2, K), cyl(.35, .5, 16, 118, 17, 0, W)); for (let x = -70; x < 104; x += 14.6) { for (const z of [-15.6, -5, 5, 15.6]) g.push(paint(box(x - .95, x - .45, 13, 25, z - .3, z + .3), [.34, .35, .35], 0)); for (const y of [15.6, 18.2, 20.8, 23.4]) g.push(paint(box(x - 1, x - .4, y, y + .25, -15.8, 15.8), [.34, .35, .35], 0)); }; g.push(paint(box(-130, 104, 12.6, 13.2, -15.4, 15.4), [.22, .10, .07], 0));
  return mergeGeometries(g);
}
function cargo() { const r = rng(12), L = []; for (let b = 0; b < 13; b++) { const x = -69 + b * 14.6, w = b > 11 ? 9 : b > 10 ? 11 : 13; for (const [a, n] of [[-w / 2, Math.floor(w / 2)], [w / 2 - Math.ceil(w / 2) / 2, 0]].slice(0, 1)) { const parts = [[-w / 2, 4], [-w / 2 + 4, w - 8], [w / 2 - 4, 4]]; for (const [z, k] of parts) if (k > 0) L.push([x + 6.7, 13.2, (z + k / 2) * 2.44, 12.2, (3 + Math.floor(r() * 3.6)) * 2.6, k * 2.44, r()]); } } for (const z of [-6, 0, 6]) L.push([-119, 13.2, z * 1.7, 12.2, (2 + Math.floor(r() * 3)) * 2.6, 9.76, r()]); return L; }
function ferry() {
  const c = [.80, .81, .80], st = [[-85, 11.5, 11, 0], [-78, 12.6, 11], [40, 12.6, 11], [58, 10.4, 11.6, 4], [72, 5.8, 12.8, 8], [84, .4, 14, 12]], g = [hull(st, 6, c, [.05, .13, .30])]; g.push(paint(box(-82, 52, 10, 16, -11.8, 11.8), W, 0), paint(box(-79, 46, 16, 19, -11.4, 11.4), W, 0), paint(box(-70, 40, 19, 22, -10.6, 10.6), W, 0), paint(box(18, 38, 22, 25, -12.6, 12.6), W, 0), paint(box(20, 38.2, 22.8, 24.3, -12.4, 12.4), WIN, 3)); for (const y of [11.6, 13.8]) g.push(paint(box(-78, 50, y, y + 1.1, -11.9, 11.9), WIN, 3)); g.push(paint(box(-74, 44, 17, 18.2, -11.5, 11.5), WIN, 3), paint(box(-66, 36, 20, 21.2, -10.7, 10.7), WIN, 3)); g.push(paint(box(-52, -38, 22, 31, -4, 4), [.05, .13, .30], 0), cyl(.3, .4, 11, 26, 25, 0, W)); for (let x = -64; x < 14; x += 13) for (const s of [-1, 1]) g.push(paint(box(x, x + 8, 19.5, 21.7, s * 11.2 - 1.3, s * 11.2 + 1.3), [.80, .22, .03], 0)); return mergeGeometries(g);
}
function fisher() { const st = [[-9, 2.1, 1.9], [-6, 2.4, 1.7], [3, 2.4, 1.9], [7, 1.6, 2.5, 1], [10, .1, 3.2, 2]]; return mergeGeometries([hull(st, 1.3, W, [.10, .22, .34]), paint(box(-5, .5, 1, 4.2, -1.5, 1.5), W, 0), paint(box(-4.8, .55, 2.7, 3.7, -1.54, 1.54), WIN, 3), paint(box(-5.2, .8, 4.2, 4.4, -1.7, 1.7), [.10, .28, .42], 0), cyl(.06, .09, 6, -1.5, 4.4, 0, [.5, .5, .5]), cyl(.06, .08, 4.5, 4.5, 2, 0, [.5, .5, .5])]); }
function tug() { const st = [[-15, 4.2, 3], [-10, 5, 2.8], [6, 5, 3.4], [12, 3.4, 4.4, 1], [15.5, .3, 5.2, 2]]; return mergeGeometries([hull(st, 2.4, K, [.34, .06, .045]), paint(box(-3, 8, 2.4, 6, -3.2, 3.2), W, 0), paint(box(0, 6, 6, 9.2, -2.4, 2.4), W, 0), paint(box(-.05, 6.05, 7.2, 8.6, -2.44, 2.44), WIN, 3), cyl(.7, .8, 5, -4.5, 3, -1.8, [.70, .28, .04]), cyl(.7, .8, 5, -4.5, 3, 1.8, [.70, .28, .04]), cyl(.12, .15, 8, 1.5, 9.2, 0, [.6, .6, .6])]); }
const wake = (l, w0, w1) => { const g = new THREE.BufferGeometry(), n = 24, p = [], u = [], x = []; for (let i = 0; i <= n; i++) { const t = i / n; for (const s of [-1, 1]) { p.push(-l * t, 0, s * (w0 + (w1 - w0) * t)); u.push(1 - t, s * .5 + .5); } if (i < n) x.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x); g.computeVertexNormals(); return g; };
// 항로: 먼바다(-y)에서 사장교 밑을 지나 인천항(+y)으로. k는 오른쪽 통행을 위한 옆 간격
export const LANE = new THREE.CatmullRomCurve3([[-2600, -9500], [-1500, -5600], [-450, -2300], [0, -700], [0, 700], [-420, 2300], [-1500, 5200], [-2150, 8600]].map(p => new THREE.Vector3(p[0], 0, -p[1])), false, 'centripetal'), LEN = LANE.getLength();
export class Ships {
  constructor(scene, hidden) {
    const mat = std({ roughness: .5, side: THREE.DoubleSide }, { ...PAINTED, albedo: 'diffuseColor.rgb=vP.w>2.5?vec3(.035,.045,.055):vP.rgb*(.88+.22*texture2D(uN,vec2((vW.x+vW.z)*.03,vW.y*.09)).r);', emit: 'if(vP.w>2.5) totalEmissiveRadiance+=vP.rgb*uLamp*1.3*(.35+.65*step(.45,h21(floor(vec2((vW.x+vW.z)*.4,vW.y*.35))))); else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.78,.5)*uLamp*.16;' });
    const wm = std({ transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, { vpars: 'varying vec2 vB;', vert: 'vB=uv;', pars: 'varying vec2 vB;', albedo: 'float e=abs(vB.y-.5)*2., n=texture2D(uN,vW.xz*.06+vec2(0.,uT*.004)).r, n2=texture2D(uN,vW.xz*.31).g; diffuseColor=vec4(vec3(.62,.67,.65),(smoothstep(.62,.92,e)*smoothstep(1.,.93,e)*.55+smoothstep(.42,.0,e)*.75*smoothstep(.30,1.,vB.x))*smoothstep(.0,.7,vB.x)*smoothstep(.22,.62,n*.6+n2*.4));' });
    const add = (geo, w) => { const q = new THREE.Group(); q.add(new THREE.Mesh(geo, mat)); const k = new THREE.Mesh(wake(...w), wm); k.renderOrder = 3; k.position.set(w[3] ?? 0, .05, 0); q.add(k); hidden.push(k); scene.add(q); return q; };
    this.big = add(container(), [900, 13, 95, -40]); { const L = cargo(), g = new THREE.BoxGeometry(1, 1, 1), at = new Float32Array(L.length * 4), m = new THREE.InstancedMesh(g, boxMat(), L.length), o = new THREE.Object3D(); L.forEach(([x, y, z, l, h, w, r], i) => { o.position.set(x, y + h / 2, z); o.scale.set(l, h, w); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([l, h, w, r], i * 4); }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); m.frustumCulled = false; this.big.add(m); }
    this.ferry = add(ferry(), [620, 10, 70, -30]);
    // lane: [배, 방향, 옆 간격, 속도, 지금 자리(0~1), 길이의 절반, 돛대등 높이]
    this.lane = [{ q: this.big, d: 1, k: 125, v: 8.5, u: this.near(-1050), h: 59, l: 128 }, { q: this.ferry, d: -1, k: 125, v: 10.5, u: this.near(1500), h: 36, l: 82 }];
    this.small = [[fisher, 620, -760, 420, 260, 4, 0], [fisher, -900, -520, 380, 300, 3.6, 2], [fisher, 930, 700, 300, 240, 3.8, 4], [tug, -620, 900, 460, 380, 5, 1], [tug, 420, 1500, 600, 420, 4.6, 3.2], [fisher, 1500, -900, 420, 300, 3.4, 5], [fisher, -1500, -1500, 500, 420, 4, 1.4]].map(([f, x, y, a, b, v, t]) => ({ q: add(f(), f === tug ? [90, 4, 13, -8] : [55, 1.8, 7, -5]), x, y, a, b, v, t, big: f === tug }));
    // 부표: 항로 양쪽의 초록과 빨강
    const bg = c => mergeGeometries([cyl(1.6, 1.9, 1.6, 0, -.4, 0, c), cyl(.35, 1.2, 4.2, 0, 1.2, 0, c), cyl(.55, .55, .9, 0, 5.4, 0, c)]); this.buoy = []; for (const [k, c] of [[-1, [.03, .30, .12]], [1, [.62, .06, .03]]]) for (const y of [-2600, -1500, -620, 560, 1500, 2600]) { const m = new THREE.Mesh(bg(c), mat), u = LANE.getPointAt(Math.min(.98, Math.max(.02, this.near(y)))); m.position.set(u.x + k * 300, 0, -y); scene.add(m); this.buoy.push([m, k]); }
    this.g = glow(this.lane.length * 5 + this.small.length * 2 + this.buoy.length, true); scene.add(this.g); this.p = new THREE.Vector3(); this.t = new THREE.Vector3();
  }
  near(y) { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; -LANE.getPointAt(m).z < y ? a = m : b = m; } return a; }
  update(dt, time, tide) {
    let n = 0; const { p, t } = this, G = (x, y, z, c, R) => setGlow(this.g, n++, x, y, z, ...c, .0, R);
    for (const s of this.lane) {
      s.u = (s.u + dt * s.v * s.d / LEN + 1) % 1; LANE.getPointAt(s.u, p); LANE.getTangentAt(s.u, t).multiplyScalar(s.d); const x = p.x - t.z * s.k, z = p.z + t.x * s.k, h = Math.atan2(-t.z, t.x); s.x = x; s.z = z; s.a = h; s.q.position.set(x, tide + Math.sin(time * .35) * .12, z); s.q.rotation.set(Math.sin(time * .3) * .006, h, 0, 'YXZ');
      const at = (f, r, y) => [x + t.x * f - t.z * r, y + tide, z + t.z * f + t.x * r]; G(...at(-s.l * .66, 0, s.h), [1.6, 1.5, 1.2], 1.5); G(...at(s.l * .9, 0, s.h * .58), [1.6, 1.5, 1.2], 1.4); G(...at(-s.l * .62, 15, s.h * .7), [.05, 1.4, .3], 1.1); G(...at(-s.l * .62, -15, s.h * .7), [1.5, .06, .04], 1.1); G(...at(-s.l, 0, 16), [1.2, 1.1, .9], .9);
    }
    this.small.forEach((b, i) => { b.t += dt * b.v / Math.max(b.a, b.b); const x = b.x + Math.cos(b.t) * b.a, y = b.y + Math.sin(b.t) * b.b, h = Math.atan2(Math.cos(b.t) * b.b, -Math.sin(b.t) * b.a); b.q.position.set(x, tide + Math.sin(time * .9 + i) * .14, -y); b.q.rotation.set(Math.sin(time * .7 + i * 2) * .035, h, Math.sin(time * .8 + i) * .02, 'YXZ'); G(x, tide + (b.big ? 17.4 : 10.4), -y, [1.4, 1.2, .8], .7); G(x + Math.cos(h) * 3, tide + 4.6, -y - Math.sin(h) * 3, [1, .75, .4], .6); });
    this.buoy.forEach(([m, k], i) => { m.position.y = tide + Math.sin(time * 1.1 + i) * .2; m.rotation.set(Math.sin(time * .8 + i) * .06, 0, Math.sin(time * .9 + i * 2) * .06); const on = Math.sin(time * 1.6 + i * 1.9) > .3 ? 2.2 : .03; G(m.position.x, m.position.y + 6.6, m.position.z, k < 0 ? [.05 * on, on, .3 * on] : [on, .06 * on, .04 * on], .9); });
    glowChanged(this.g);
  }
}
