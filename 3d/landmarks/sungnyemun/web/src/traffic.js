import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { U, std, patch } from './look.js';
import { GY, roads, lenOf } from './ground.js';
// 차. 모형과 그림자는 한강 페이지(3d/nature/hangang/web/src/traffic.js)의 것을 가져와 단위를 1m로 고쳤다.
// 지도의 길을 이은 노선을 따라 오른쪽으로 다니고, 앞차와 신호를 보고 서고 간다
const FINE = 60, SH = 170;      // 바퀴까지 그리는 거리, 그림자를 그리는 거리
const paint = (g, c, k) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, k], i * 4); g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const slab = (pts, w0, w1, y1 = 1) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }).translate(0, 0, -1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getY(i) > y1 ? w1 : w0)); g.computeVertexNormals(); return g; };
const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// 0 승용차, 1 승합차, 2 버스, 3 화물차. k: 0 차체(색), 1 유리, 2 타이어·검정, 3 전조등, 4 후미등. 단위는 m, 앞은 +x
function car(type, fine) {
  const g = [], GL = [.03, .04, .05], BK = [.02, .02, .022], W = (xs, r, w) => xs.forEach(x => [-1, 1].forEach(s => { g.push(paint(fine ? new THREE.CylinderGeometry(r, r, .24, 14).rotateX(Math.PI / 2).translate(x, r, s * w) : box(x - r * .8, x + r * .8, 0, r * 1.5, s * w - .12, s * w + .12), BK, 2)); if (fine) g.push(paint(new THREE.CylinderGeometry(r * .55, r * .55, .26, 8).rotateX(Math.PI / 2).translate(x, r, s * w), [.40, .41, .42], 2)); })), lights = (f, b, y, w) => [-1, 1].forEach(s => { g.push(paint(box(f - .06, f + .03, y - .09, y + .09, s * w - .2, s * w + .2), [1, 1, 1], 3)); g.push(paint(box(b - .03, b + .06, y, y + .16, s * w - .2, s * w + .2), [.7, .03, .03], 4)); });
  if (type < 2) {
    const u = type ? .28 : 0, l = type ? 2.3 : 2.35; g.push(paint(slab([[-l, .32], [l, .32], [l + .05, .62 + u * .5], [l - .15, .80 + u], [1.0, .98 + u], [-1.7, 1.0 + u], [-l + .05, .95 + u], [-l - .03, .62]], .91, .91), [1, 1, 1], 0));
    g.push(paint(slab(type ? [[1.0, 1.26], [.25, 1.72], [-1.75, 1.74], [-2.15, 1.27]] : [[1.0, .97], [.2, 1.43], [-1.0, 1.44], [-1.85, .99]], .84, type ? .74 : .68, type ? 1.4 : 1.1), GL, 1)); g.push(paint(type ? box(-1.7, .2, 1.72, 1.78, -.72, .72) : box(-.98, .18, 1.42, 1.47, -.66, .66), [1, 1, 1], 0));
    if (fine) { for (const s of [-1, 1]) { g.push(paint(box(.62, .80, .98 + u, 1.12 + u, s * .98 - .09, s * .98 + .09), [1, 1, 1], 0)); g.push(paint(slab(type ? [[-.62, 1.26], [-.50, 1.26], [-.50, 1.74], [-.62, 1.74]] : [[-.42, .98], [-.30, .98], [-.36, 1.44], [-.48, 1.44]], .85, type ? .75 : .69, type ? 1.4 : 1.1), [1, 1, 1], 0)); } g.push(paint(box(l - .02, l + .06, .34, .52, -.55, .55), BK, 2)); g.push(paint(box(-l - .05, -l + .02, .55, .68, -.26, .26), [.8, .8, .76], 2)); }
    W([-1.42, 1.42], type ? .36 : .32, .82); lights(l + .02, -l, .70 + u * .6, .66);
  } else if (type === 2) { g.push(paint(box(-5.4, 5.4, .45, 3.1, -1.24, 1.24), [1, 1, 1], 0)); g.push(paint(box(-5.0, 5.2, 1.5, 2.6, -1.255, 1.255), GL, 1)); g.push(paint(box(5.35, 5.43, 1.1, 2.8, -1.15, 1.15), GL, 1)); g.push(paint(box(-5.43, -5.35, 1.7, 2.6, -1.0, 1.0), GL, 1)); g.push(paint(box(-3.6, -1.2, 3.1, 3.34, -.9, .9), [.8, .8, .8], 0)); if (fine) { for (let x = -3.4; x < 5; x += 1.7) g.push(paint(box(x - .05, x + .05, 1.45, 2.65, -1.262, 1.262), [1, 1, 1], 0)); } W([-3.4, 3.5], .48, 1.1); lights(5.42, -5.4, .8, .95); }
  else { g.push(paint(box(-3.4, 1.7, .95, 3.2, -1.2, 1.2), [.78, .78, .77], 5)); g.push(paint(slab([[1.9, .5], [3.7, .5], [3.72, 1.3], [3.35, 2.4], [1.9, 2.5]], 1.05, 1.0), [1, 1, 1], 0)); g.push(paint(slab([[3.70, 1.45], [3.42, 2.25], [3.36, 2.25], [3.60, 1.45]], .95, .92), GL, 1)); if (fine) g.push(paint(box(2.2, 3.1, 1.45, 2.1, -1.06, 1.06), GL, 1)); g.push(paint(box(-3.3, 3.5, .5, .95, -.5, .5), BK, 2)); W([-2.4, 2.8], .46, 1.0); lights(3.73, -3.4, .75, .85); }
  return mergeGeometries(g);
}
// 차 그림자. 그림자 지도는 시각이나 시점이 바뀔 때만 다시 그리므로 움직이는 차는 여기에 넣지 않는다.
// 대신 차와 같은 행렬을 쓰는 판을 길에 깔고 해 쪽으로 광선을 쏘아 계산한다. 이미 그늘인 곳에서는 바퀴 밑 어둠만 남는다
const BOX = [[[-2.35, 2.35, .22, .97, .91], [-1.5, .7, .9, 1.44, .71]], [[-2.32, 2.32, .28, 1.27, .91], [-1.98, .7, 1.2, 1.76, .79]], [[-5.4, 5.4, .40, 3.1, 1.24]], [[-3.4, 1.7, .70, 3.2, 1.2], [1.8, 3.7, .45, 2.45, 1.03]]], f1 = v => v.toFixed(3), uSunK = { value: 0 };
function shade(t) {
  const B = BOX[t], hl = Math.max(...B.map(b => Math.max(-b[0], b[1]))), hw = B[0][4], H = Math.max(...B.map(b => b[3])), m = patch(new THREE.ShadowMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 }), { snow: 0, vpars: `uniform vec3 uSun; varying vec3 vL,vP; //${t}\n` }), was = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    was(s, r); s.uniforms.uSunK = uSunK;
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vL=normalize(uSun*mat3(instanceMatrix)); { vec2 o=vL.y>.01?-vL.xz/vL.y*${f1(H)}:vec2(0.); o*=min(1.,26./max(length(o),.01)); vec2 h=vec2(${f1(hl)},${f1(hw)}), a=min(-h,o-h)-.7, b=max(h,o+h)+.7; transformed.xz=mix(a,b,position.xz+.5); transformed.y=.03; vP=transformed; }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uSunK; varying vec3 vL,vP;
      float hit(vec3 a, vec3 b){ vec3 q=1./(vL+vec3(1e-5)), u=(a-vP)*q, v=(b-vP)*q, n=min(u,v), f=max(u,v); float t0=max(max(n.x,n.y),max(n.z,0.)), t1=min(min(f.x,f.y),f.z); float h=smoothstep(0.,.22+t0*.05,t1-t0); return h>=0.?h:0.; }
      void main() {`).replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `float s=0.; if(uSunK>.001){ ${B.map(b => `s=max(s,hit(vec3(${f1(b[0])},${f1(b[2])},${f1(-b[4])}),vec3(${f1(b[1])},${f1(b[3])},${f1(b[4])})));`).join(' ')} s*=getShadowMask()*uSunK; }
      vec2 d=abs(vP.xz)-vec2(${f1(hl)},${f1(hw)}); float ao=.55*smoothstep(.45,-.55,length(max(d,0.))+min(max(d.x,d.y),0.)); gl_FragColor=vec4(0.,0.,0.,(1.-(1.-s*.78)*(1.-ao))*smoothstep(${f1(SH)},${f1(SH * .7)},distance(vW,cameraPosition)));`).replace('gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);', '');
  }; return m;
}
const COLS = [[.85, .85, .84], [.8, .8, .8], [.72, .73, .74], [.05, .05, .055], [.04, .04, .05], [.33, .34, .36], [.42, .43, .45], [.10, .15, .30], [.45, .04, .04], [.62, .60, .55], [.80, .30, .03], [.80, .30, .03]], BUS = [[.05, .17, .50], [.05, .17, .50], [.10, .42, .16], [.62, .06, .05]], LEN = [4.8, 4.7, 10.9, 7.2];

// ── 신호: 1 세종대로 직진, 2 남대문로 방면과 횡단보도, 3 소월로에서 나오는 차
const CYCLE = [[1, 24], [0, 3], [2, 15], [0, 3], [3, 13], [0, 3]], TOTAL = 61;
export const signal = { t: 6, phase: 1, left: 0, into: 0 };
// 멈춤선: [길, 신호, 길 끝에서 거꾸로 잰 거리 또는 지나는 y]
const STOPS = [[218926711, 1, 'end', 5], [619147734, 1, 'end', 6], [333972428, 2, 'end', 6], [777881147, 3, 'end', 16], [218926711, 12, 'y', -186], [585341901, 12, 'y', -169]];
const ROUTES = [      // 길 번호를 이은 노선, 차의 비율, 오른쪽 차로를 타는 노선인지
  [[218926711, 619147727, 919984684, 619147729, 619147735], 5], [[899373686, 619147734, 198566324, 585341917, 619147736, 585341901], 5], [[218926711, 619147726, 78628775], 2, true], [[218926711, 619147726, 619147730, 1499619449], 2, true],
  [[333972428, 289213613, 619342756, 919984683, 585341917, 619147736, 585341901], 3], [[777881147, 777881148, 619147728, 619147729, 619147735], 3], [[777881147, 777881148, 619342756, 919984683, 585341917, 619147736, 585341901], 3], [[183272713, 619147736, 585341901], 1, true], [[899373686, 619147734, 198566324, 585341917, 438360329], 2, true]];
const byId = new Map(roads.map(r => [r.id, r]));
export const stops = STOPS.map(([id, ph, how, v]) => { const r = byId.get(id), L = lenOf(r.P); let s = L - v; if (how === 'y') { let a = 0; for (let i = 1; i < r.P.length; i++) { const p = r.P[i - 1], q = r.P[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = (v - p[1]) / (q[1] - p[1]); if (t >= 0 && t <= 1) { s = a + l * t; break; } a += l; } } return { id, ph, s }; });
const green = ph => ph === 12 ? signal.phase !== 3 : signal.phase === ph;
class Route {      // 길을 이은 선. 꺾인 곳은 앞뒤를 고르게 섞어 둥글린다
  constructor(ids, right) {
    this.e = []; const P = []; let L = 0; for (const id of ids) { const r = byId.get(id); let Q = r.P; if (id === 619147726 && ids.includes(78628775)) Q = Q.slice(0, Q.findIndex(p => Math.hypot(p[0] + 21, p[1] - 46) < 2.5) + 1 || 3); const l = lenOf(Q); this.e.push({ r, s0: L, s1: L + l }); L += l; P.push(...(P.length ? Q.slice(1) : Q)); }
    this.L = L; this.P = P; this.n0 = Math.min(...this.e.map(e => e.r.n)); this.right = right;      // 노선 내내 이어지는 차로만 쓴다
    this.s = [0]; for (let i = 1; i < P.length; i++) this.s.push(this.s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    this.n = Math.ceil(L) + 1; this.t = new Float32Array(this.n * 4); for (let i = 0; i < this.n; i++) { let x = 0, y = 0; for (let k = -6; k <= 6; k++) { const p = this.raw(i + k); x += p[0] / 13; y += p[1] / 13; } this.t[i * 4] = x; this.t[i * 4 + 1] = y; } for (let i = 0; i < this.n; i++) { const a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 1), x = this.t[b * 4] - this.t[a * 4], y = this.t[b * 4 + 1] - this.t[a * 4 + 1], l = Math.hypot(x, y) || 1; this.t[i * 4 + 2] = x / l; this.t[i * 4 + 3] = y / l; }
  }
  raw(s) { const { s: S, P } = this; let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = P[i - 1], b = P[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  at(s, o) { const i = Math.max(0, Math.min(this.n - 2, Math.floor(s))), f = Math.min(1, Math.max(0, s - i)), t = this.t, k = i * 4; o.x = t[k] + (t[k + 4] - t[k]) * f; o.y = t[k + 1] + (t[k + 5] - t[k + 1]) * f; const a = t[k + 2] + (t[k + 6] - t[k + 2]) * f, b = t[k + 3] + (t[k + 7] - t[k + 3]) * f, l = Math.hypot(a, b) || 1; o.dx = a / l; o.dy = b / l; }
}
const COUNT = 190, INST = 200;
export class Traffic {
  constructor(scene) {
    this.r = rng(5); this.o = {}; this.routes = ROUTES.map(([ids, w, right]) => Object.assign(new Route(ids, right), { w })); this.sum = ROUTES.reduce((s, r) => s + r[1], 0); this.cars = Array.from({ length: COUNT }, (_, i) => ({ i, k: (i + .5) / COUNT, on: false })); this.lanes = new Map();
    for (const c of this.cars) for (let t = 0; t < 8 && !c.on; t++) this.enter(c, this.r());
    const mat = std({ roughness: .30, metalness: .25 }, { snow: 0, vpars: 'attribute vec4 aP; varying vec4 vP;', vert: 'vP=aP;', pars: 'varying vec4 vP;', albedo: 'float k=vP.w; diffuseColor.rgb=(k<.5?diffuseColor.rgb:vec3(1.))*vP.rgb; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.81,.86),uSnow*.55*smoothstep(.7,.95,normalize(vN0).y));', emit: 'if(vP.w>2.5&&vP.w<4.5) totalEmissiveRadiance+=vP.w<3.5?vec3(1.,.93,.80)*uLamp*4.:vec3(1.,.03,.02)*(.12+uLamp*2.2); else totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.78,.52)*uCity*.50*(.4+.6*max(vN0.y,0.))+vec3(.5,.55,.8)*.05*uNight);' });
    const inst = (geo, mt, ord) => { const q = new THREE.InstancedMesh(geo, mt, INST); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.castShadow = false; q.receiveShadow = true; q.renderOrder = ord; q.count = 0; scene.add(q); return q; };
    this.far = [0, 1, 2, 3].map(t => inst(car(t, false), mat, 300)); this.fine = [0, 1, 2, 3].map(t => inst(car(t, true), mat, 100)); for (const q of [...this.far, ...this.fine]) q.setColorAt(0, new THREE.Color(1, 1, 1));
    this.sh = [0, 1, 2, 3].map(t => inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade(t), 902));
    // 전조등이 비추는 노면
    this.beam = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), std({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -60 }, { snow: 0, vpars: 'varying vec2 vB;', vert: 'vB=uv;', pars: 'varying vec2 vB;', albedo: 'diffuseColor=vec4(0.,0.,0.,1.);', emit: `float x=vB.x*15., w=abs(vB.y-.5)*5.6, sp=.9+x*.14; totalEmissiveRadiance+=vec3(1.,.92,.78)*uLamp*.15*smoothstep(.2,2.4,x)*exp(-x*.21)*exp(-w*w/(sp*sp))*smoothstep(${f1(SH)},${f1(SH * .6)},distance(vW,cameraPosition));` }), 903); this.mx = new Float32Array(16);
    // 신호등: 멈춤선 오른쪽 기둥에서 차로 위로 팔을 뻗었다
    const S = stops.filter(s => s.ph < 4 || s.ph === 12), pole = mergeGeometries([new THREE.CylinderGeometry(.09, .13, 6.3, 10).translate(0, 3.15, 0), new THREE.CylinderGeometry(.05, .07, 6.4, 8).rotateX(Math.PI / 2).translate(0, 6.1, -3.2)]), box = new THREE.BoxGeometry(.22, .42, 1.42).translate(0, 6.05, -5.8), lens = new THREE.CylinderGeometry(.15, .15, .03, 16).rotateZ(Math.PI / 2);
    const o = new THREE.Object3D(), dark = std({ color: 0x24282b, roughness: .6 }, { snow: 0 }), A = new THREE.InstancedMesh(mergeGeometries([pole, box]), dark, S.length); this.lens = new THREE.InstancedMesh(lens, std({}, { snow: 0, albedo: 'vec3 lq=diffuseColor.rgb;', emit: 'totalEmissiveRadiance+=lq*2.2;' }), S.length * 3); this.sig = S;
    S.forEach((s, i) => { const r = byId.get(s.id), R = new Route([s.id]), q = {}; R.at(s.s, q); const e = r.off + r.hw + 1.1, x = q.x + q.dy * e, y = q.y - q.dx * e; o.position.set(x, GY(x, -y), -y); o.rotation.set(0, Math.atan2(q.dy, q.dx), 0); o.updateMatrix(); A.setMatrixAt(i, o.matrix); for (let k = 0; k < 3; k++) this.lens.setMatrixAt(i * 3 + k, o.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(-.12, 6.05, -5.35 - .45 * k))); }); A.castShadow = true; scene.add(A, this.lens); this.paintSignals();
  }
  paintSignals() { const c = new THREE.Color(); this.sig.forEach((s, i) => { const g = green(s.ph), warn = !g && signal.phase === 0 && signal.was && (s.ph === signal.was || s.ph === 12); [[.02, .9, .35, g], [1, .55, .02, warn], [1, .04, .02, !g && !warn]].forEach(([r, G, b, on], k) => this.lens.setColorAt(i * 3 + 2 - k, c.setRGB(r, G, b).multiplyScalar(on ? 1 : .03))); }); this.lens.instanceColor.needsUpdate = true; }
  // 노선에 차를 올린다. f: 처음에 흩어 놓을 때의 자리(0~1), 없으면 출발점에서 들어온다
  enter(c, f = 0) {
    let w = this.r() * this.sum, R = this.routes[0]; for (const q of this.routes) { w -= q.w; if (w <= 0) { R = q; break; } } const q = this.r(), type = q < .62 ? 0 : q < .80 ? 1 : q < .91 ? 2 : 3, s = f * R.L; let k = 0; while (k < R.e.length - 1 && s > R.e[k].s1) k++; const e = R.e[k], n = R.n0, l0 = type > 1 ? n - 1 - (this.r() < .3 && n > 2 ? 1 : 0) : Math.floor(this.r() * n), l = this.lane(R, e.r, l0), loc = s - e.s0;
    for (const o of this.cars) if (o.on && o !== c && o.R.e[o.e].r === e.r && o.l === l && Math.abs(o.s - o.R.e[o.e].s0 - loc) < (LEN[type] + LEN[o.type]) / 2 + 5) return false;
    Object.assign(c, { on: true, R, s, e: k, l, l0, type, v: f ? 6 : 9, v0: 11.5 + this.r() * 3.5, fade: f ? 1 : 0, w: this.off(e.r, l), col: type === 2 ? BUS[Math.floor(this.r() * 4)] : COLS[Math.floor(this.r() * COLS.length)] }); return true;
  }
  lane(R, r, l) { return R.right ? r.n - R.n0 + l : l; }
  off(r, l) { return r.off + (l - (r.n - 1) / 2) * r.w; }
  step(dt, dens) {
    const { cars, lanes } = this; lanes.forEach(a => a.length = 0); for (const c of cars) { if (!c.on && !(c.k < dens && this.enter(c))) continue; const e = c.R.e[c.e], k = e.r.id * 8 + c.l; if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(c); c.u = c.s - e.s0; } lanes.forEach(a => a.sort((p, q) => p.u - q.u));
    for (const c of cars) {
      if (!c.on) continue; const E = c.R.e, e = E[c.e], a = lanes.get(e.r.id * 8 + c.l), i = a.indexOf(c); let gap = 1e3, vl = c.v0;
      if (a[i + 1]) { gap = a[i + 1].u - c.u - (LEN[c.type] + LEN[a[i + 1].type]) / 2; vl = a[i + 1].v; }
      else { let d = e.s1 - c.s; for (let k = c.e + 1; k < E.length && d < 45; k++) { const n = E[k], l = this.lane(c.R, n.r, c.l0), b = lanes.get(n.r.id * 8 + l)?.[0]; if (b) { gap = d + b.u - (LEN[c.type] + LEN[b.type]) / 2; vl = b.v; break; } d += n.s1 - n.s0; } }
      for (const s of stops) if (s.id === e.r.id && !green(s.ph)) { const d = s.s - c.u - LEN[c.type] / 2; if (d > -1.2 && d < gap && c.v * c.v / 9 < d + 3) { gap = Math.max(.1, d + 1.6); vl = 0; } }
      if (e.r.id === 183272713 && e.s1 - c.s < 34) { const near = cars.some(q => q.on && q !== c && q.R.e[q.e].r.id === 585341917 && q.u > 6 || q.on && q.R.e[q.e].r.id === 619147736 && q.u < 14 && q !== c); if (near && e.s1 - c.s > 14) { gap = Math.max(.1, Math.min(gap, e.s1 - c.s - 13.5 - LEN[c.type] / 2)); vl = 0; } }      // 옆길에서 들어오는 차는 큰길이 비기를 기다린다
      const des = 2.4 + Math.max(0, c.v * 1.15 + c.v * (c.v - vl) / 4.4); c.a = 1.9 * (1 - (c.v / c.v0) ** 4 - (des / Math.max(gap, .3)) ** 2);
    }
    for (const c of cars) { if (!c.on) continue; c.v = Math.max(0, c.v + Math.max(-7, c.a) * dt); c.s += c.v * dt; c.fade = Math.min(1, c.fade + dt * 1.5); if (c.k > dens && c.s > c.R.L - 60) c.v0 = 14; const E = c.R.e; while (c.e < E.length - 1 && c.s > E[c.e].s1) { c.e++; c.l = this.lane(c.R, E[c.e].r, c.l0); } if (c.s > c.R.L - 2) c.on = false; const t = this.off(E[c.e].r, c.l); c.w += Math.max(-1, Math.min(1, t - c.w)) * Math.min(1, dt * (.35 + c.v * .12)); }
  }
  // 시간대에 따라 다니는 차의 비율이 바뀐다. cam: 카메라 위치
  update(dt, hour, cam, sunK) {
    signal.t = (signal.t + dt) % TOTAL; let t = signal.t, i = 0; while (t >= CYCLE[i][1]) { t -= CYCLE[i][1]; i++; } const was = signal.phase; signal.phase = CYCLE[i][0]; signal.was = i ? CYCLE[i - 1][0] : 3; signal.into = t; signal.left = CYCLE[i][1] - t; if (was !== signal.phase) this.paintSignals();
    const rush = Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.6) ** 2) / 5), dens = Math.min(1, .16 + .5 * (hour > 6 && hour < 24 ? 1 : .15) + .34 * Math.min(1, rush)); this.step(dt, dens); uSunK.value = sunK;
    const { o, mx, far, fine, sh, beam } = this, nf = [0, 0, 0, 0], nn = [0, 0, 0, 0], ns = [0, 0, 0, 0]; let nb = 0;
    for (const c of this.cars) {
      if (!c.on) continue; c.R.at(c.s, o); const x = o.x + o.dy * c.w, z = -(o.y - o.dx * c.w), y = GY(x, z) + .01, d = Math.hypot(x - cam.x, y - cam.y, z - cam.z), t = c.type, k = Math.min(c.fade, Math.max(.02, Math.min(1, (c.R.L - c.s) / 12)));
      const fx = o.dx, fz = -o.dy; mx.set([fx * k, 0, fz * k, 0, 0, k, 0, 0, -fz * k, 0, fx * k, 0, x, y, z, 1]); const hi = d < FINE, q = hi ? fine[t] : far[t], j = hi ? nn[t]++ : nf[t]++; q.instanceMatrix.array.set(mx, j * 16); q.instanceColor.array.set(c.col, j * 3);
      if (d < SH) { sh[t].instanceMatrix.array.set(mx, ns[t]++ * 16); if (U.uLamp.value > .02) { const f = 2.4 + (t > 1 ? 1.4 + (t === 2 ? 1.7 : 0) : 0) + 7.5, B = beam.instanceMatrix.array, e = nb++ * 16; for (let v = 0; v < 16; v++) B[e + v] = mx[v]; for (let v = 0; v < 3; v++) { B[e + v] *= 15; B[e + 8 + v] *= 5.6; B[e + 12 + v] += mx[v] * f + mx[4 + v] * .04; } } }
    }
    const put = (q, n) => { q.count = n; q.visible = n > 0; if (n) { q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; } }; for (let t = 0; t < 4; t++) { put(far[t], nf[t]); put(fine[t], nn[t]); put(sh[t], ns[t]); } put(beam, nb);
  }
}
