import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { Mirror } from '../../../../shared/mirror.js';
import { D, P, at, TN, TS, WATER, PATH, NX, NZ, step, depth, L, YC, BR } from './geo.js';
import { S } from './day.js';
// 물: 흐르는 쪽으로 밀리는 물결, 여울의 흰 물살, 징검다리 둘레의 물살, 비친 모습. 자리마다 흐르는 속도와 거품을 정점에 적어 둔다
const RK = D.stones.map(q => [q[0], q[1], .42, q[3] / 2]);
function flow(s, t) {      // [물길 방향, 가로 방향, 거품]
  const c = (at(TN, s) + at(TS, s)) / 2, h = (at(TN, s) - at(TS, s)) / 2, e = Math.min(1, Math.abs(t - c) / h), dp = Math.max(.10, depth(s, t)); let r = 0; for (const q of D.riffle) r += Math.exp(-(((s - q - .3) / (s < q + .3 ? 1.2 : 2.7)) ** 2)); r = Math.min(1, r);
  let v = Math.min(1.75, .125 / dp * (4.4 / h) * 1.35) * (1 - .62 * e * e), w = (at(TN, s + 1) + at(TS, s + 1) - at(TN, s - 1) - at(TS, s - 1)) / 4 * v, f = r * (.44 + .26 * Math.sin(t * 4.1 + s * 1.3) * Math.sin(t * 1.7 + s * .4)) * (1 - .5 * e ** 6) + .10 * Math.exp(-((1 - e) / .05)) ;
  if (s < 9) f = Math.max(f, Math.exp(-Math.max(0, s - 3.4) / 1.9) * .95 * (t > D.fall.t[0] - .3 && t < D.fall.t[1] + .3 ? 1 : 0));
  for (const q of D.rows) if (Math.abs(s - q) < 5) { v *= 1.18; for (const [a, b, ry, rx] of RK) { const x = s - a, y = t - b; if (Math.abs(x) > 5 || Math.abs(y) > 2) continue; const R2 = ry * ry * 1.35, d2 = Math.max(x * x + y * y, R2 * .8), k = R2 / (d2 * d2); w += -v * k * 2 * x * y * .8; const du = -v * k * (x * x - y * y); v += Math.max(-.5, Math.min(.5, du)) * .6; const wake = x > 0 ? Math.exp(-x / 1.5) * Math.exp(-((y / (.24 + x * .10)) ** 2)) : 0, bow = Math.exp(-(((x + rx + .05) / .13) ** 2)) * Math.exp(-((y / .34) ** 2)), gap = Math.exp(-(((x - .25) / .5) ** 2)) * Math.exp(-(((Math.abs(y) - .42) / .09) ** 2)); f = Math.max(f, bow * .62, wake * .34, gap * .42); } }
  return [Math.max(.04, v), w, Math.min(1, f)];
}
function strip(ss, tn, lo, hi, y, fl) {      // ss: 물길 방향의 자리, tn: 가로 칸 수
  const n = tn + 1, m = ss.length, p = new Float32Array(n * m * 3), f = new Float32Array(n * m * 4), q = new Float32Array(n * m * 3), I = [];
  ss.forEach((s, i) => { for (let j = 0; j < n; j++) { const a = lo(s), t = a + (hi(s) - a) * j / tn, [x, z] = P(s, t), k = i * n + j; p.set([x, y(s), z], k * 3); const [v, w, fo] = fl(s, t); f.set([v * -at(NZ, s) + w * at(NX, s), v * at(NX, s) + w * at(NZ, s), fo, v], k * 4); q.set([s, t, step(s) && s > 3 ? Math.min(1, Math.abs(2 * j / tn - 1)) : 0], k * 3); if (i && j) I.push(k - n - 1, k - 1, k, k - n - 1, k, k - n); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aF', new THREE.BufferAttribute(f, 4)); g.setAttribute('aQ', new THREE.BufferAttribute(q, 3)); g.setIndex(m * n > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : I.map(i => i)); g.computeBoundingSphere(); return g;
}
export class Water extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden); this.uY = { value: -4.9 }; this.meshes = []; const u = { ...U, ...this.uniforms, uY: this.uY, uPl: { value: 0 } };
    const mat = (pl) => new THREE.ShaderMaterial({ uniforms: { ...u, uPl: { value: pl } }, transparent: true, depthWrite: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: 'attribute vec4 aF; attribute vec3 aQ; uniform mat4 uTM; uniform float uY; varying vec4 vS,vF; varying vec3 vW; varying vec3 vQ; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vF=aF; vQ=aQ; vS=uTM*vec4(w.x,uY,w.z,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec4 vS,vF; varying vec3 vW; varying vec3 vQ; uniform sampler2D uM; uniform float uPl;\n${HEAD}
      vec2 nm(vec2 p){ return texture2D(uWN,p).xy-.5; }
      vec2 rip(vec2 p, vec2 v, float a, float b){ return nm(p*a-v*a+b)*.62+nm(p.yx*a*2.3-v.yx*a*2.3+b*3.)*.5; }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; float sp=vF.w, T=uT*.55, k0=fract(T), k1=fract(T+.5), w0=1.-abs(1.-2.*k0), w1=1.-w0; vec2 vel=vF.xy*1.8;
        // 두 벌의 물결이 번갈아 나타나며 물살을 따라 흘러간다
        vec2 fine=rip(vW.xz,vel*k0,.55,.13)*w0+rip(vW.xz,vel*k1,.55,.57)*w1, mid=nm(vW.xz*.16-vF.xy*uT*.05)+nm(vW.zx*.09+uT*.006); float near=exp(-d*.035); vec2 s=fine*(.10+.30*min(sp,1.3))*(.35+.65*near)+mid*(.05+.06*sp); s+=(nm(vec2(vQ.x*.35-uT*sp*.30,vQ.y*2.2))*vec2(.25,1.))*.10*min(sp,1.)*near;
        // 흰 물살: 물길 방향으로 길게 늘어난 무늬
        float f=vF.z; vec2 a0=vec2(vQ.x*.42-sp*1.8*.42*k0,vQ.y*.95), a1=vec2(vQ.x*.42-sp*1.8*.42*k1+.37,vQ.y*.95+.21); float st=texture2D(uN,a0).r*w0+texture2D(uN,a1).r*w1, st2=texture2D(uN,a0*vec2(3.1,3.7)).g*w0+texture2D(uN,a1*vec2(3.1,3.7)).g*w1; float foam=smoothstep(.93-f*.62,1.24-f*.38,st*.62+st2*.62)*step(.02,f); s*=1.+f*1.4; foam*=mix(.75,1.,near);
        vec3 n=normalize(vec3(s.x,1.,s.y)); float c=max(dot(n,V),.02), F=.02+.98*pow(1.-c,5.); F=min(F,.92);
        vec2 to=normalize(vW.xz-cameraPosition.xz+1e-4); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., jit=h21(floor(gl_FragCoord.xy))-.5; vec2 uv=vS.xy/vS.w;
        if(uPl<.5){ for(int i=0;i<5;i++){ float k=(float(i)-2.+jit*.9)/2.; vec2 o=vec2(side*.34,along*.42+k*(.010+.035*min(sp,1.2)+.06*f)*(1.1-V.y)); float g=exp(-k*k*1.4); R+=min(textureLod(uM,clamp(uv+o,.002,.998),.4+1.4*f+.8*(1.-near)).rgb,vec3(5.))*g; w+=g; } R/=w; }
        else { vec3 r=reflect(-V,n); R=mix(uHor,uZen,sqrt(max(r.y,0.)))*.8; }
        // 물속으로 지나간 거리만큼 흐려진다. 맑은 물에 옅은 초록빛이 돈다
        float eg=pow(vQ.z,8.)*uLamp*(.35+1.1*texture2D(uN,vW.xz*.35+s*.6).r)*(1.-uPl)*step(vQ.x,342.); float dp=uPl>.5?.12:.34-.16*min(1.,f*1.6), tr=exp(-dp/max(V.y,.16)*.62); vec3 light=uSkyC*.75+uSunC*.09, body=vec3(.052,.072,.050)*light+uTw*uLamp*(.006+.12*pow(vQ.z,9.))*(1.-uPl)*step(vQ.x,342.); float A=1.-(1.-F)*tr;
        vec3 col=R*F+body*(1.-F)*(1.-tr); vec3 H=normalize(V+uSun); float rg=dot(normalize(vec3(s.x*1.3,1.,s.y*1.3)),H); col+=uSunC*(pow(max(rg,0.),700.)*1.7+pow(max(rg,0.),90.)*.05)*smoothstep(.0,.1,uSun.y)*smoothstep(.0,1.,min(1.,dot(R,vec3(.8))));
        col+=uTw*eg*(.05+.50*max(0.,s.x+s.y+.10)); A=mix(A,1.,eg*.25); vec3 L=low(vec3(vW.x,vW.y,vW.z),1.), fc=(uSkyC*.62+uSunC*.16)*.92+L*.55+uTw*uLamp*.05; col=mix(col,fc,foam*.86); A=mix(A,1.,foam*.86); col+=L*pow(max(0.,1.-c),2.)*.10;
        vec3 hz=hazed(clamp(col/max(A,.05),0.,9.),vW); gl_FragColor=vec4(hz*A,A); }` });
    const lo = s => at(TS, s) - (step(s) ? .06 : .5), hi = s => at(TN, s) + (step(s) ? .06 : .5), wy = s => at(WATER, s), m = this.material = mat(0), add = (g, q = m) => { const o = new THREE.Mesh(g, q); o.renderOrder = 2; scene.add(o); this.meshes.push(o); return o; };
    // 징검다리 둘레는 촘촘하게 나눈다
    const cut = new Set([0, 70, 140, 205, 270, 960]); for (const r of D.rows) { cut.add(r - 5); cut.add(r + 7); } for (let s = 380; s < 960; s += 75) if (!D.rows.some(r => Math.abs(s - r) < 14)) cut.add(s); const C = [...cut].sort((a, b) => a - b);
    const seq = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
    for (let i = 0; i < C.length - 1; i++) { const [a, b] = [C[i], C[i + 1]], row = D.rows.some(r => r > a && r < b); add(strip(seq(i ? a : 3.25, b, row ? .16 : .5), row ? 72 : 22, lo, hi, wy, flow)); }
    for (let a = 960; a < L; a += 300) add(strip(seq(a, Math.min(L, a + 300), 3), 8, s => at(TS, s) - .8, s => at(TN, s) + .8, wy, (s, t) => { let r = 0; for (let q = 1040; q < L; q += 88) r += Math.exp(-(((s - q) / 3) ** 2)); return [.45, 0, r * .6]; }));
    // 광장의 물길 모형과 분수 못
    this.flat = mat(1); const g = strip(seq(-3.6, 63, .5), 2, () => -.31, () => .31, () => -.10, () => [.55, 0, .12]), p = g.attributes.position; { const n = 3; for (let k = 0; k < p.count; k++) { const x = -3.6 + 66.6 * Math.floor(k / n) / (p.count / n - 1), o = (k % n - 1) * .31; p.setXYZ(k, x, -.10, -(YC(x) + o)); g.attributes.aF.setXYZW(k, .55, 0, .12, .55); g.attributes.aQ.setXYZ(k, x, o, 0); } g.computeBoundingSphere(); add(g, this.flat); }
    const [x0, x1, y0, y1] = D.plaza.pool, pool = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 14, 14).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, -.10, -(y0 + y1) / 2), k = pool.attributes.position.count, F = new Float32Array(k * 4), Q = new Float32Array(k * 3); for (let i = 0; i < k; i++) { F.set([.22, 0, .02, .22], i * 4); Q.set([pool.attributes.position.getX(i), -pool.attributes.position.getZ(i), 0], i * 3); } pool.setAttribute('aF', new THREE.BufferAttribute(F, 4)); pool.setAttribute('aQ', new THREE.BufferAttribute(Q, 3)); add(pool, this.flat);
    this.lead = this.meshes.slice(0, -2);
  }
  // 카메라에서 가장 가까운 물의 높이로 뒤집는다
  render(renderer, cam, y, extra) { this.uY.value = y; this.aim(cam, y, .02); const px = U.uPx.value; U.uPx.value = px * 1.8; this.draw(renderer, { hide: [...this.hidden, ...this.meshes, ...extra], shadow: 'keep' }); U.uPx.value = px; }
}
