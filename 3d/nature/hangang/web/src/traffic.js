import * as THREE from 'three';
import { U, HEAD, std, named } from './look.js';
import G from './geo.json';
import { Cars, traffic } from '../../../../shared/cars.js';
import { frame } from './park.js';
// 차: 크기는 1:100 그대로다. 가까운 차는 shared/cars.js의 모형으로, 먼 차는 화소 하나보다 작아지지 않는 점으로 그린다. 오른쪽 통행이고, 앞차를 보고 달린다. 잠수교에는 차가 다니지 않는다(stroll.js)
const M = .01, NEAR = 24, SH = 13, SKIP = 8, LOT = 14;      // 1m, 모형으로 그리는 거리, 그림자와 노면의 전조등 빛을 그리는 거리, 먼 길은 이만큼의 화면마다 한 번 움직인다(한 화소도 안 되는 거리다), 세워 둔 차를 그리는 거리
const CITY = { sedan: 5, suv: 3.2, hatch: 1, van: 1, taxi: 1.3, minitruck: .8, truck: .6, bus: .8 }, FAST = { sedan: 5, suv: 3.4, hatch: .7, van: 1.1, taxi: .8, minitruck: .8, truck: 1.1, bus: .5, coach: .4 };
// 길 목록. edge: 차로의 왼쪽 끝(off)에서 잰 노면의 왼쪽과 오른쪽 끝[m]. 그림자를 거기서 자른다   gap: 붐빌 때 한 차로에서 차 사이의 거리[m]
function roads() {
  const R = [], add = (path, o) => { const len = path.reduce((a, p, i) => i ? a + Math.hypot(p[0] - path[i - 1][0], p[2] - path[i - 1][2]) : 0, 0) / M; if (len > 300 || len > o.gap / 2) R.push({ path, ...o }); };
  for (const b of G.bridges) { if (b.rail || b.n === '잠수교') continue; const y = b.lay, dk = b.dk.filter(d => !d.rail), P = b.p.map(q => [q[0], q[2], -q[1]]); for (const sg of [1, -1]) { const d = sg > 0 ? dk.at(-1).c : dk[0].c, e = sg > 0 ? d : [-d[1], -d[0]]; add(sg > 0 ? P : [...P].reverse(), { lanes: y.n[sg > 0 ? 0 : 1], lw: y.lw / M, off: y.yi / M, edge: e.map(v => v / M), gap: 92, speed: y.hw ? 25 : 19, mix: y.hw ? FAST : CITY }); } }
  for (const [k, gap, speed] of [['river', 190, 24], ['express', 360, 25], ['primary', 800, 13]]) for (const [one, q] of G[k]) add(q.map(p => [p[0], (p[2] ?? 0) + .0045, -p[1]]), { lanes: one ? 4 : 2, two: !one, lw: 3.4, edge: [-8.5, 8.5], gap, speed, mix: k === 'primary' ? CITY : FAST });
  return R;
}
// 밤에는 가로등과 도시의 빛이 차체에도 든다
const body = (o, p) => std(o, { ...p, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.80,.56)*uLamp*.25*(.4+.6*max(vN0.y,0.))+vec3(.5,.55,.8)*.05*uNight);' });
export class Traffic extends Cars {
  constructor(scene, hidden, sun) {
    super(scene, named('Vehicle', body), traffic(roads(), { unit: M }), { sun, unit: M, far: NEAR / M, shade: SH / M, haze: 25e3, keep: 3 }); this.all = this.list; this.cast = true;      // 화면 밖의 차를 빼는 일은 drive에서 한다(물에 비치는 차는 남긴다)
    const n = this.all.length, g = this.g = new THREE.BufferGeometry(), attr = (g, k, w, B = THREE.BufferAttribute) => { const a = new B(new Float32Array(n * w), w).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a.array; }; this.pos = attr(g, 'position', 3); this.dir = attr(g, 'aD', 3); this.show = attr(g, 'aC', 4); this.all.forEach((c, i) => this.show.set(c.col, i * 4)); this.eye2 = new THREE.Vector3(); this.k = 0; this.seen = new THREE.Frustum(); this.ball2 = new THREE.Sphere(new THREE.Vector3(), .16);
    let id = 0; for (const m of this.R.values()) for (const w in m) { const R = m[w], T = R.T, B = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < T.length; i += 3) B.expandByPoint(v.fromArray(T, i)); R.box = B; R.id = id++; R.wait = 0; R.near = null; }
    // aC.a: 0이면 안 그린다. 밤에는 전조등(앞)이나 미등(뒤)의 빛점이 된다
    const m = new THREE.ShaderMaterial({ name: 'Light Traffic', uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec3 aD; attribute vec4 aC; varying vec4 vC; varying vec3 vN; ${HEAD}
      void main(){ vec4 v=viewMatrix*vec4(position,1.); float d=length(v.xyz), s=mix(.021,.036,uLamp)/(uPx*d), p=max(s,mix(1.0,1.35,uLamp)); float on=step(.01,aC.a), fac=smoothstep(-.25,.25,dot(aD,normalize(cameraPosition-position)));
        float sunl=uSunC.g*max(uSun.y,0.)*.30+uHor.g*.55+uZen.g*.3; vec3 day=aC.rgb*sunl, nt=mix(vec3(1.5,.07,.035),vec3(1.5,1.32,1.02),fac)*(s*s/(p*p)+.42*smoothstep(0.,.8,s)); vec2 sd=(viewMatrix*vec4(aD,0.)).xy; vN=vec3(uLamp,sd); float k=on*exp(-pow(d/(uHz*1.0),1.5))*rim(position.xz); float cov=min(1.,s/p*1.4);
        vC=vec4(mix(day*cov*k,nt*k,uLamp),(1.-uLamp)*cov*k); gl_Position=projectionMatrix*v; gl_PointSize=min(p*2.,40.)*on; }`, fragmentShader: 'varying vec4 vC; varying vec3 vN; void main(){ vec2 g=(gl_PointCoord-.5)*vec2(2.,-2.); float r=length(g), l=max(length(vN.yz),.001), ln=max(l,.42); vec2 e=vN.yz/l; float u=abs(dot(g,e))/ln, w=abs(dot(g,vec2(-e.y,e.x))); gl_FragColor=vC*mix(smoothstep(1.,.86,u)*smoothstep(.46,.36,w),pow(max(0.,1.-r),2.)*.7+smoothstep(.5,.15,r),vN.x); }' });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 7; scene.add(p);
    // 그림자는 다리의 노면 끝에서 자른다(난간 밖의 허공에 떠 보이지 않게)
    this.cut = attr(this.sh.geometry, 'aCut', 2, THREE.InstancedBufferAttribute); const q = this.sh.material, old = q.onBeforeCompile; q.onBeforeCompile = s => { old(s); s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 aCut; varying vec2 vCut; void main() { vCut=aCut;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vCut; void main() { if(vCq.z<vCut.x||vCq.z>vCut.y) discard;'); }; q.customProgramCacheKey = () => 'carshade-cut'; this.sh.renderOrder = this.beam.renderOrder = 5; hidden.push(this.sh, this.beam);
  }
  // 강변 공원의 주차장에 세워 둔 차. 움직이는 차와 함께 그린다
  park(P) { const F = frame(P), L = P.cars().map(c => { const [x, y] = F.to(c.x, c.y), o = { kind: c.kind, at: [x, P.ground(c.x, c.y) * M + .0004, -y], face: c.a + P.turn, col: new THREE.Color(c.hex).toArray() }; this.enter(o, 0); return o; }); if (L.length) this.lots.push({ L, box: new THREE.Box3().setFromPoints(L.map(c => new THREE.Vector3(...c.at))) }); }
  lots = [];
  // 길 하나의 차를 옮기고 점의 자리를 적는다. 가까운 차 가운데 화면이나 물에 비친 모습에 보이는 것만 list에 담아 모형으로 그린다
  drive(R, dt) {
    const e = this.eye2, near = R.box.distanceToPoint(e) < NEAR; R.wait += dt; if (!near && near === R.near && (this.k + R.id) % SKIP) return; super.drive(R, R.wait); R.wait = 0; R.near = near; const { pos, dir, show, ball2: b, seen: f } = this, { T, L, n, unit } = R, C = b.center;
    for (const Q of R.Q) for (const c of Q) {
      const j = c.i * 3, a = c.i * 4 + 3; if (!c.on || c.s < 0) { show[a] = 0; continue; }
      const q = Math.min(c.s, L) / L * n, i = Math.min(n - 1, Math.floor(q)), t = q - i, k = i * 3, X = T[k + 3] - T[k], Z = T[k + 5] - T[k + 2], l = 1 / (Math.hypot(X, Z) || 1), dx = X * l, dz = Z * l, w = c.off * unit;
      const x = pos[j] = T[k] + X * t - dz * w, y = T[k + 1] + (T[k + 4] - T[k + 1]) * t, z = pos[j + 2] = T[k + 2] + Z * t + dx * w; pos[j + 1] = y + .008; dir[j] = dx; dir[j + 2] = dz;
      if (!near || (x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2 > NEAR * NEAR) { show[a] = 1; continue; } show[a] = 0; if (f.intersectsSphere((C.set(x, y, z), b)) || f.intersectsSphere((C.set(x, -y, z), b))) this.list.push(c);
    }
  }
  // 시간대에 따라 다니는 차의 비율이 바뀐다
  update(dt, hour, cam) {
    this.k++; const still = this.list = []; cam.updateMatrixWorld(); this.eye2.setFromMatrixPosition(cam.matrixWorld); this.seen.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.share = Math.min(1, .16 + .5 * (hour > 6 && hour < 24 ? 1 : .1) + .34 * Math.min(1, Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.6) ** 2) / 5))); this.lamp = U.uLamp.value; for (const { L, box } of this.lots) if (box.distanceToPoint(this.eye2) < LOT && this.seen.intersectsBox(box)) for (const c of L) if ((c.at[0] - this.eye2.x) ** 2 + (c.at[2] - this.eye2.z) ** 2 < LOT * LOT) still.push(c); super.update(dt, cam); for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
    const n = this.sh.count, X = this.sh.instanceMatrix.array, E = this.sh.geometry.attributes.aCut; let i = 0; for (const c of this.list) { if (i >= n) break; if (X[i * 16 + 12] !== Math.fround(c.at[0]) || X[i * 16 + 14] !== Math.fround(c.at[2])) continue; const [l, r] = c.road?.edge ?? [-9, 9], o = c.off ?? 0; E.array[i * 2] = l - o; E.array[i++ * 2 + 1] = r - o; } if (n) { E.clearUpdateRanges(); E.addUpdateRange(0, n * 2); E.needsUpdate = true; }
  }
}
