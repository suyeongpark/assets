import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { U, HEAD, std } from './look.js';
import G from './geo.json';
import { Path } from './path.js';
import { PATH, lampSpots } from './bridge.js';
// 움직이는 것들: 전철, 배, 분수. 그리고 가로등 빛점. 차는 traffic.js
// 빛점. 멀어도 최소 크기를 지키고 대신 어두워진다
export function lamps() {
  const P = [], C = [], add = (x, y, z, c, k) => { P.push(x, z, -y); C.push(c[0] * k, c[1] * k, c[2] * k); }, o = {};
  for (const l of lampSpots()) add(l.x + l.ix * .0215, l.y + l.iy * .0215, l.z + .098, l.c, .85);
  for (const [, r] of G.river) { const p = new Path(r); for (let s = .2, i = 0; s < p.L; s += .55, i++) { p.at(s, o); const w = .1 * (i % 2 ? 1 : -1); add(o.x + o.dy * w, o.y - o.dx * w, o.z + .09, [1, .58, .24], .62); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3));
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 aC; varying vec3 vC; ${HEAD}
    void main(){ vec4 v=viewMatrix*vec4(position,1.); float d=length(v.xyz), s=.055/(uPx*d), p=max(s,1.5); vC=aC*min(1.,s*s/(p*p)+.30*smoothstep(0.,.8,s))*uLamp*exp(-pow(d/(uHz*1.2),1.4))*rim(position.xz); gl_Position=projectionMatrix*v; gl_PointSize=min(p*2.,60.); }`, fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2., a=max(0.,1.-r); gl_FragColor=vec4(vC*(a*a*a*.8+smoothstep(.40,.10,r)*1.5),1.); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 8; return p;
}
// 전철: 노선 색 띠를 두른 객차가 철교를 건넌다. 선로가 놓인 상판(dk)의 줄을 그대로 따라간다(청담대교는 아래층)
const RAIL = [['당산철교', [.05, .55, .28], 10, .021], ['잠실철교', [.05, .55, .28], 10, .021], ['동호대교', [.95, .42, .05], 10, .021], ['동작대교', [.0, .42, .75], 10, .021], ['청담대교', [.40, .42, .08], 8, .020], ['마곡대교', [.0, .40, .70], 8, .021], ['한강철교', [.05, .20, .55], 10, .30, 1], ['한강철교', [.05, .20, .55], 10, .06, 1], ['한강철교', [.12, .15, .35], 18, -.17, 1], ['한강철교', [.62, .10, .12], 8, -.33, 1]];
export class Trains {
  constructor(scene) {
    const T = this.T = []; let n = 0; for (const [name, c, cars, w, one] of RAIL) { const b = G.bridges.find(b => b.n === name), k = b.dk.find(d => d.rail), p = new Path(b.p.slice(k.i[0], k.i[1] + 1).map((q, i) => k.z ? [q[0], q[1], k.z[i]] : q), 0, true); for (const d of one ? [1] : [1, -1]) { T.push({ p, c, cars, w: one ? w : w * d, d, s: (n * .37 % 1) * (p.L + 8), i0: n }); n += cars; } }
    const g = mergeGeometries([new THREE.BoxGeometry(.19, .036, .030).translate(0, .032, 0), ...[-.065, .065].map(x => new THREE.BoxGeometry(.034, .010, .020).translate(x, .0105, 0))]); this.m = new THREE.InstancedMesh(g, std({ roughness: .4 }, { vpars: 'varying vec3 vP;', vert: 'vP=position;', pars: 'varying vec3 vP;', albedo: 'float y=(vP.y-.014)/.036, wd=step(.5,y)*step(y,.82)*step(.22,fract(vP.x/.024)); vec3 line=diffuseColor.rgb; diffuseColor.rgb=vec3(.74,.75,.76); if(vP.y<.0139) diffuseColor.rgb=vec3(.05); else if(abs(vN0.y)<.5){ if(y<.42&&y>.22) diffuseColor.rgb=line; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.05,.06),wd); }', emit: 'if(abs(vN0.y)<.5) totalEmissiveRadiance+=vec3(1.,.93,.80)*wd*uLamp*1.6; totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.10;' }), n); this.m.frustumCulled = false; this.m.castShadow = false; T.forEach(t => { for (let k = 0; k < t.cars; k++) this.m.setColorAt(t.i0 + k, new THREE.Color(...t.c)); }); scene.add(this.m); this.o = {}; this.q = new THREE.Object3D();
  }
  update(dt) { const { o, q } = this; for (const t of this.T) { const len = t.p.L + t.cars * .2 + 7; t.s = (t.s + dt * .20) % len; for (let k = 0; k < t.cars; k++) { const u = t.s - k * .2, on = u > .1 && u < t.p.L - .1, s = t.d > 0 ? u : t.p.L - u; t.p.at(Math.max(0, Math.min(t.p.L, s)), o); q.position.set(o.x + o.dy * t.w, on ? o.z - .0045 : -5, -(o.y - o.dx * t.w)); q.rotation.set(0, Math.atan2(o.dy, o.dx), 0); q.updateMatrix(); this.m.setMatrixAt(t.i0 + k, q.matrix); } } this.m.instanceMatrix.needsUpdate = true; }
}
// 배: 한강버스는 실제 항로(마곡~잠실)를 오가고, 유람선과 요트는 여의도와 반포 앞을 돈다
export class Boats {
  constructor(scene) {
    const paint = (g, c, k) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, k], i * 4); g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }, box = (x0, x1, y0, y1, z) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z * 2).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), hull = (l, w, h, c) => { const s = new THREE.Shape([[-l, -w], [l * .45, -w], [l, 0], [l * .45, w], [-l, w]].map(p => new THREE.Vector2(...p))); return paint(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -.008, 0), c, 0); };
    const W = [.86, .87, .88], bus = mergeGeometries([hull(.175, .047, .030, W), paint(box(-.15, .10, .02, .048, .040), W, 0), paint(box(-.145, .095, .028, .042, .0405), [1, .86, .62], 3), paint(box(.0, .06, .048, .062, .025), [.10, .30, .55], 0)]), yacht = mergeGeometries([hull(.06, .017, .014, W), paint(box(.0, .003, .006, .15, .0015), [.7, .7, .7], 0), paint((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.002, .02, 0, -.05, .022, .006, 0, .145, 0, .008, .14, 0, .055, .014, 0, .01, .02, .008], 3)); g.computeVertexNormals(); return g; })(), [.95, .95, .93], 0)]);
    const mat = std({ roughness: .5, side: THREE.DoubleSide }, { vpars: 'attribute vec4 aP; varying vec4 vP;', vert: 'vP=aP;', pars: 'varying vec4 vP;', albedo: 'diffuseColor.rgb=vP.w>2.?vec3(.05,.06,.07):vP.rgb;', emit: 'totalEmissiveRadiance+=vP.w>2.?vP.rgb*uLamp*1.7:vP.rgb*uLamp*.16;' });
    const wm = std({ transparent: true, depthWrite: false, roughness: 1 }, { vpars: 'varying vec2 vB;', vert: 'vB=uv;', pars: 'varying vec2 vB;', albedo: 'float e=abs(vB.y-.5)*2., n=texture2D(uN,vW.xz*2.1).r; diffuseColor=vec4(vec3(.75,.82,.84),(smoothstep(.6,.95,e)*smoothstep(1.,.95,e)*.5+smoothstep(.35,.0,e)*.5*smoothstep(.45,1.,vB.x))*smoothstep(.0,.9,vB.x)*smoothstep(.2,.6,n)*(1.-uNight*.65));' }), wake = (l, a, b) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-l, 0, -b, -l, 0, b, 0, 0, -a, 0, 0, a], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2)); g.setIndex([0, 1, 2, 2, 1, 3]); g.computeVertexNormals(); return g; };
    const P = this.P = new Path(G.bus.map(p => [p[0], p[1], 0])), mk = (g, big) => { const q = new THREE.Group(); q.add(new THREE.Mesh(g, mat)); const w = new THREE.Mesh(big ? wake(2.4, .04, .34) : wake(.5, .015, .06), wm); w.position.y = .005; w.renderOrder = 2; q.add(w); scene.add(q); return q; };
    this.bus = Array.from({ length: 12 }, (_, i) => ({ q: mk(bus, 1), s: P.L * (i + .3) / 12 * 2 })); this.y = [[-57.5, 2.6, 1.9, .9], [-52.5, .6, 1.7, .7], [9.6, -24.6, 1.6, 1.0], [13.4, -30.2, 1.3, .8], [80, -16.4, 2, .8], [-42.8, -5.6, 1.3, .7], [60, -7.6, 2, .7]].map(([x, y, a, b], i) => ({ q: mk(i % 3 ? yacht : bus, i % 3 === 0), x, y, a, b, t: i * 1.7 })); this.o = {};
  }
  update(dt) { const o = this.o, L = this.P.L; for (const b of this.bus) { b.s = (b.s + dt * .075) % (2 * L); const back = b.s > L; this.P.at(back ? 2 * L - b.s : b.s, o); const d = back ? -1 : 1; b.q.position.set(o.x + o.dy * .22 * d, 0, -(o.y - o.dx * .22 * d)); b.q.rotation.y = Math.atan2(o.dy * d, o.dx * d); } for (const b of this.y) { b.t += dt * .05 / b.a; b.q.position.set(b.x + Math.cos(b.t) * b.a, 0, -(b.y + Math.sin(b.t) * b.b)); b.q.rotation.y = Math.atan2(Math.cos(b.t) * b.b, -Math.sin(b.t) * b.a); } }
}
// 달빛무지개분수: 노즐 380개에서 나온 물줄기가 포물선으로 떨어진다. 색과 흔들림은 셰이더에서 만든다
export function fountain(scene) {
  const N = G.fountain.length, K = 15, P = [], A = [], I = [], c = G.bridges.find(b => b.n === '반포대교'), p = PATH[c.n], o = {}; p.at((c.a + c.b) / 2 - c.s0, o); const ax = [o.dx, o.dy];
  G.fountain.forEach(([x, y, z, q], i) => { const nx = ax[1] * q, ny = -ax[0] * q, u = i % (N / 2) / (N / 2); for (let k = 0; k <= K; k++) for (const s of [-1, 1]) { P.push(x, z, -y); A.push(nx, ny, u, k / K * s + (k ? 0 : s * 1e-4)); if (k && s > 0) { const b = (i * (K + 1) + k) * 2; I.push(b - 2, b, b - 1, b - 1, b, b + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); U.uFo = { value: 0 }; U.uAx = { value: new THREE.Vector3(ax[0], 0, -ax[1]) };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 aA; uniform float uFo; uniform vec3 uAx; varying vec3 vW; varying vec4 vC; ${HEAD}
    void main(){ float t=abs(aA.w), s=sign(aA.w), u=aA.z, md=floor(mod(uT*.07,3.)), f=smoothstep(0.,.15,fract(uT*.07)); float a=sin(uT*.8+u*38.), b=sin(uT*.6+u*9.), w=.62+.38*(md<.5?a:md<1.5?b*a:sin(uT*1.3+u*75.)*.6+.3); w=mix(.62,w,f);
      vec3 p=position; float T=t*(.62+.50*w); p.xz+=vec2(aA.x,-aA.y)*(.36+.16*w)*T; p.xz+=uAx.xz*sin(uT*.45+u*6.)*.10*T; p.y+=(.06+.17*w)*T-.36*T*T; p.y=max(p.y,.0);
      float d=distance(p,cameraPosition), h=max(.004+.013*t,.62*uPx*d); vec3 sd=normalize(cross(vec3(aA.x,.2,-aA.y),cameraPosition-p)); p+=sd*s*h; vW=p; vC=vec4(u,t,min(1.,(.004+.013*t)/h),w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 vW; varying vec4 vC; uniform float uFo; ${HEAD}
    void main(){ float n=texture2D(uN,vec2(vC.x*31.,vC.y*1.1-uT*.55)).r, a=(.72-.42*vC.y)*smoothstep(.12,.62,n+.25*(1.-vC.y))*vC.z*uFo*smoothstep(1.,.86,vC.y); vec3 c=hue(vC.x*1.25-uT*.03+vC.y*.12); c=mix(c,vec3(1.),.06); float l=uSunC.g*.22+uHor.g*.6; vec3 day=vec3(.92,.96,1.)*l; vec3 col=mix(day*a,c*a*(1.25-.6*vC.y),uLamp); gl_FragColor=vec4(col,a*mix(.85,.10,uLamp)); }` });
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 6; scene.add(q); return q;
}
