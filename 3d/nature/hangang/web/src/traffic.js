import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { U, HEAD, std, patch } from './look.js';
import { Path } from './path.js';
import { PATH } from './bridge.js';
import G from './geo.json';
import { fineCar, carShadow, carBeam, shadowPlate, PAINTED, uSunK } from '../../../../shared/cars.js';
// 차: 크기는 1:100 그대로다(승용차 4.7m, 버스 10.8m). 가까운 차는 차체, 유리, 바퀴, 전조등이 있는 모형으로,
// 먼 차는 화소 하나보다 작아지지 않는 점으로 그린다. 오른쪽 통행이고, 한 차로의 차는 모두 같은 빠르기라 서로 겹치지 않는다
const NEAR = 24, FINE = 4.5, SH = 13, M = .01; // 모형으로 그리는 거리, 바퀴까지 그리는 거리, 그림자를 그리는 거리, 1m
const shade = t => carShadow(patch, t, { lift: 'transformed.y=.03;', reach: '26.', units: -12, near: SH, vpars: 'attribute vec2 aE; varying vec2 vE;', vert: 'vE=aE;', cut: 'if(vP.z<vE.x||vP.z>vE.y) discard;' });
const COLS = [[.85, .85, .84], [.8, .8, .8], [.72, .73, .74], [.05, .05, .055], [.04, .04, .05], [.33, .34, .36], [.42, .43, .45], [.10, .15, .30], [.45, .04, .04], [.62, .60, .55], [.80, .42, .05]], BUS = [[.08, .22, .55], [.10, .42, .16], [.75, .75, .72], [.62, .06, .05]], ALL = [900, 420, 90, 220], FEW = [110, 50, 14, 30];
export class Traffic {
  constructor(scene, hidden) {
    const r = rng(5), L = this.L = []; this.o = {};
    // lanes: [가로 자리, 방향] 목록. gap: 붐빌 때 한 차로에서 차 사이 거리. e: 노면의 왼쪽·오른쪽 끝(그림자를 자를 곳)
    const put = (p, lanes, gap, v, dz, e, ease) => lanes.forEach(([w, dir, slow]) => { const n = Math.max(p.L > 3 ? 1 : 0, Math.round(p.L / gap * (.85 + r() * .3))), f = v * (1.06 - .10 * slow + r() * .03), s0 = r(); for (let i = 0; i < n; i++) { const q = r(), t = q < .60 ? 0 : q < .84 ? 1 : q < .90 ? 2 : 3, type = t > 1 && slow < 1 ? 0 : t; L.push({ p, dir, s: ((i + s0 + r() * .62) / n % 1) * p.L, v: f, w: w, dz, e, ease, k: r(), type, col: type === 2 ? BUS[Math.floor(r() * 4)] : COLS[Math.floor(r() * COLS.length)] }); } });
    for (const b of G.bridges) { if (b.rail) continue; const y = b.lay, dk = b.dk.filter(d => !d.rail); for (const sg of [1, -1]) { const n = y.n[sg > 0 ? 0 : 1], d = sg > 0 ? dk.at(-1) : dk[0]; put(PATH[b.n], Array.from({ length: n }, (_, i) => [sg * (y.yi + (i + .5) * y.lw), sg, i]), b.n === '잠수교' ? 1.6 : .92, y.hw ? .25 : .19, 0, d.c, 1); } }
    const lane = (one, n) => Array.from({ length: n }, (_, i) => one ? [(i - (n - 1) / 2) * .034, 1, i] : [((i >> 1) + .5) * .034 * (i % 2 ? 1 : -1), i % 2 ? 1 : -1, i >> 1]);
    for (const [k, gap, v] of [['river', 1.9, .24], ['express', 3.6, .25], ['primary', 8, .13]]) for (const [one, q] of G[k]) put(new Path(q), lane(one, 4), gap, v, .0045, [-.085, .085], 0);
    const n = L.length, g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.dir = new Float32Array(n * 3); const c = new Float32Array(n * 4); L.forEach((q, i) => { c.set([...q.col, 0], i * 4); q.lum = new THREE.Color(...q.col); }); this.show = c;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aD', new THREE.BufferAttribute(this.dir, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4).setUsage(THREE.DynamicDrawUsage)); this.g = g;
    // aC.a: 0 안 그림, 1 먼 차(점), 그 사이는 모형으로 그리는 가까운 차라 밤의 불빛만 겹친다
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec3 aD; attribute vec4 aC; varying vec4 vC; varying vec3 vN; ${HEAD}
      void main(){ vec4 v=viewMatrix*vec4(position,1.); float d=length(v.xyz), s=mix(.021,.036,uLamp)/(uPx*d), p=max(s,mix(1.0,1.35,uLamp)); float on=step(.01,aC.a)*max(step(.99,aC.a),uLamp), fac=smoothstep(-.25,.25,dot(aD,normalize(cameraPosition-position)));
        float sunl=uSunC.g*max(uSun.y,0.)*.30+uHor.g*.55+uZen.g*.3; vec3 day=aC.rgb*sunl, nt=mix(vec3(1.5,.07,.035),vec3(1.5,1.32,1.02),fac)*(s*s/(p*p)+.42*smoothstep(0.,.8,s)); vec2 sd=(viewMatrix*vec4(aD,0.)).xy; vN=vec3(uLamp,sd); float k=on*aC.a*exp(-pow(d/(uHz*1.0),1.5))*rim(position.xz); float cov=min(1.,s/p*1.4);
        vC=vec4(mix(day*cov*k,nt*k,uLamp),(1.-uLamp)*cov*k); gl_Position=projectionMatrix*v; gl_PointSize=min(p*2.,40.)*on; }`, fragmentShader: 'varying vec4 vC; varying vec3 vN; void main(){ vec2 g=(gl_PointCoord-.5)*vec2(2.,-2.); float r=length(g), l=max(length(vN.yz),.001), ln=max(l,.42); vec2 e=vN.yz/l; float u=abs(dot(g,e))/ln, w=abs(dot(g,vec2(-e.y,e.x))); gl_FragColor=vC*mix(smoothstep(1.,.86,u)*smoothstep(.46,.36,w),pow(max(0.,1.-r),2.)*.7+smoothstep(.5,.15,r),vN.x); }' });
    this.m = new THREE.Points(g, m); this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m);
    const mat = std({ roughness: .32, metalness: .25 }, { ...PAINTED, albedo: 'float k=vP.w; diffuseColor.rgb=(k<.5?diffuseColor.rgb:vec3(1.))*vP.rgb;', emit: 'if(vP.w>2.5&&vP.w<4.5) totalEmissiveRadiance+=vP.w<3.5?vec3(1.,.93,.80)*uLamp*4.:vec3(1.,.03,.02)*(.12+uLamp*2.2); else totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.80,.56)*uLamp*.34*(.4+.6*max(vN0.y,0.))+vec3(.5,.55,.8)*.05*uNight);' });
    const inst = (geo, mt, n, ord) => { const q = new THREE.InstancedMesh(geo, mt, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.castShadow = false; q.receiveShadow = true; q.renderOrder = ord; q.count = 0; scene.add(q); return q; };
    this.far = ALL.map((n, t) => inst(fineCar(t, false), mat, n, 0)); this.fine = FEW.map((n, t) => inst(fineCar(t, true), mat, n, 0)); for (const q of [...this.far, ...this.fine]) q.setColorAt(0, new THREE.Color(1, 1, 1));
    this.sh = ALL.map((n, t) => { const g = shadowPlate(); g.setAttribute('aE', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage)); return inst(g, shade(t), n, 5); });
    // 전조등이 비추는 노면
    this.beam = inst(shadowPlate(), carBeam(std, { near: SH }), 420, 5);
    hidden.push(...this.sh, ...this.fine, this.beam); this.mx = new Float32Array(16);
  }
  // 시간대에 따라 다니는 차의 비율이 바뀐다. cam: 카메라 위치
  update(dt, hour, cam, sunK) {
    const rush = Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.6) ** 2) / 5), dens = Math.min(1, .16 + .5 * (hour > 6 && hour < 24 ? 1 : .1) + .34 * Math.min(1, rush)), { o, pos, dir, L, show, far, fine, sh, beam, mx } = this, nf = [0, 0, 0, 0], nn = [0, 0, 0, 0], ns = [0, 0, 0, 0]; let nb = 0; uSunK.value = sunK;
    for (let i = 0; i < L.length; i++) {
      const c = L[i], len = c.p.L; c.s += dt * c.v * c.dir; if (c.s > len) c.s -= len; else if (c.s < 0) c.s += len; if (c.k > dens) { show[i * 4 + 3] = 0; continue; }
      c.p.at(c.s, o); const x = o.x + o.dy * c.w, y = o.z + c.dz, z = -(o.y - o.dx * c.w), X = x - cam.x, Y = y - cam.y, Z = z - cam.z, d2 = X * X + Y * Y + Z * Z, i3 = i * 3, D = c.dir, t = c.type;
      pos[i3] = x; pos[i3 + 1] = y + .008; pos[i3 + 2] = z; const fx = o.dx * D, fz = -o.dy * D; dir[i3] = fx; dir[i3 + 1] = 0; dir[i3 + 2] = fz; let a = 1;
      if (d2 < NEAR * NEAR && nf[t] < ALL[t]) {
        // 앞 F=(fx, 기울기, fz), 오른쪽 R=(-fz, 0, fx), 위 U=R×F. 길 끝에서는 작아지며 사라진다
        const gy = o.g * D, h = 1 / Math.hypot(1, gy), k = M * (c.ease ? Math.min(1, Math.min(c.s, len - c.s) * 4 + .02) : 1), F0 = fx * h, F1 = gy * h, F2 = fz * h, R0 = -fz, R2 = fx; mx[0] = F0 * k; mx[1] = F1 * k; mx[2] = F2 * k; mx[4] = -R2 * F1 * k; mx[5] = (R2 * F0 - R0 * F2) * k; mx[6] = R0 * F1 * k; mx[8] = R0 * k; mx[9] = 0; mx[10] = R2 * k; mx[12] = x; mx[13] = y; mx[14] = z; mx[15] = 1;
        const d = Math.sqrt(d2), hi = d < FINE && nn[t] < FEW[t], q = hi ? fine[t] : far[t], j = hi ? nn[t]++ : nf[t]++; q.instanceMatrix.array.set(mx, j * 16); q.instanceColor.array.set(c.col, j * 3);
        if (d < SH) { const j = ns[t]++; sh[t].instanceMatrix.array.set(mx, j * 16); const E = sh[t].geometry.attributes.aE.array, w = c.w * 100; if (D > 0) { E[j * 2] = c.e[0] * 100 - w; E[j * 2 + 1] = c.e[1] * 100 - w; } else { E[j * 2] = w - c.e[1] * 100; E[j * 2 + 1] = w - c.e[0] * 100; }
          if (U.uLamp.value > .02 && nb < 420) { const f = 2.4 + (t > 1 ? 1.4 + (t === 2 ? 1.7 : 0) : 0) + 7.5, B = beam.instanceMatrix.array, e = nb++ * 16; for (let v = 0; v < 16; v++) B[e + v] = mx[v]; for (let v = 0; v < 3; v++) { B[e + v] *= 15; B[e + 8 + v] *= 5.6; B[e + 12 + v] += mx[v] * f + mx[4 + v] * .04; } } }
        a = .85 * Math.min(1, Math.max(0, (d - 5) / 15)) + .012;
      }
      show[i * 4 + 3] = a;
    }
    const put = (q, n) => { q.count = n; q.visible = n > 0; if (!n) return; for (const b of [q.instanceMatrix, q.instanceColor, q.geometry.attributes.aE]) if (b) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; } };
    for (let t = 0; t < 4; t++) { put(far[t], nf[t]); put(fine[t], nn[t]); put(sh[t], ns[t]); } put(beam, nb); for (const k of ['position', 'aD', 'aC']) this.g.attributes[k].needsUpdate = true;
  }
}
