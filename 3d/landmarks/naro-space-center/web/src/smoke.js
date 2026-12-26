import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { VOL } from './fire.js';
import { top, SEA } from './data.js';
import { ss } from './mission.js';
import { rng } from '../../../../shared/noise.js';
// 연기, 수증기, 비행운. 덩어리마다 언제 어디서 나왔는지만 정해 두고 지금의 자리와 크기를 시각 T로 셈하므로, 막대를 뒤로 돌려도 그대로 되돌아간다.
// 덩어리는 카메라를 보는 판이고, 공처럼 부푼 법선과 3차원 무늬로 깎아 해와 하늘과 불꽃의 빛을 받는다
const FRAG = `precision highp sampler3D; varying vec2 vU; varying vec3 vC; varying float vR; varying vec4 vK; uniform sampler3D uVol; uniform mat3 uCW; ${HEAD}
void main(){ float r2=dot(vU,vU); if(r2>1.) discard; vec3 n=uCW*vec3(vU,sqrt(1.-r2)); vec3 q=n*.27+vec3(vK.y,vK.y*1.7,vK.y*2.3)+vC*.0021; float a=texture(uVol,q).r, b=texture(uVol,q*2.7+.31).r, g=a*.66+b*.34; float den=(1.-r2)*1.55-(1.-g)*1.25; float hi=vR>5.?texture(uVol,q*7.3+.7).r:.5; den+=(hi-.5)*.34*smoothstep(5.,14.,vR); float trail=max(step(vK.w,-90.),smoothstep(5.,3.,vR)); float al=smoothstep(.0,mix(.38,1.1,trail),den)*vK.x; vec3 w=vC+n*vR; al*=smoothstep(-.05,.34,(w.y-vK.w)/vR); if(al<.004) discard;
  float s2=texture(uVol,q+uSun*.055).r; float sh=clamp(.46+(a-s2)*2.9+(hi-.5)*.45+(g-.5)*.7,0.,1.); vec3 N=normalize(n+vec3(0.,.15,0.)); float wrap=pow(clamp(dot(N,uSun)*.60+.40,0.,1.),1.3)*sh; vec3 v=normalize(w-cameraPosition); float fwd=pow(max(dot(v,uSun),0.),6.)*(1.-r2*.3);
  vec3 c=vec3(.66,.645,.63)*(uSunC*(wrap*.56+fwd*.20)*smoothstep(-.06,.05,uSun.y)+(mix(vec3(dot(mix(uHor,uZen,.4),vec3(.36,.40,.24))),mix(uHor,uZen,.45+.4*N.y),.45)*1.02+vec3(.02,.025,.04)*uNight)*(.38+.62*g)*(.62+.38*clamp((w.y-vK.w)/60.+step(vK.w,-90.),0.,1.)));
  c+=vec3(.9,.86,.78)*uFlood*.62*exp(-length(vC.xz)/110.)*(.25+.75*g)*clamp(dot(N,normalize(vec3(-.6,.3,.6)))*.5+.55,0.,1.);
  if(uFire.w>.001){ vec3 L=uFire.xyz-w; float d=length(L); L/=d; float k=uFire.w*(clamp(dot(N,L)*.6+.4,0.,1.)*(.35+.65*g))/(1.+d*d*.0005); c+=mix(vec3(1.,.40,.12),vec3(1.,.66,.36),clamp(k*.5,0.,1.))*k*1.05; }
  c+=mix(vec3(1.,.28,.05),vec3(1.,.72,.34),clamp(vK.z*1.2-.2+g*.4,0.,1.))*vK.z*(.4+1.6*g)*2.6; gl_FragColor=vec4(hazed(c,w),al); }`;
const TR = [.1336, .991], N1 = 430, N2 = 400, N3 = 150, N4 = 70, N5 = 44, MAX = N1 + N2 + N3 + N4 + N5;
export class Smoke {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), at = (n, a) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.P = at('aP'); this.K = at('aK'); g.instanceCount = 0; this.uCW = { value: new THREE.Matrix3() };
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, uVol: VOL, uCW: this.uCW }, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aP,aK; varying vec2 vU; varying vec3 vC; varying float vR; varying vec4 vK; void main(){ vU=position.xy; vC=aP.xyz; vR=aP.w; vK=aK; vec4 v=viewMatrix*vec4(aP.xyz,1.); v.xy+=position.xy*aP.w; v.z+=min(aP.w*.5,max(0.,-v.z-.5)*.5); gl_Position=projectionMatrix*v; }', fragmentShader: FRAG });
    this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.renderOrder = 8; scene.add(this.o); this.buf = Array.from({ length: MAX }, () => new Float32Array(9)); this.r = Array.from({ length: MAX }, (_, i) => { const R = rng(i * 7 + 3); return [R(), R(), R(), R(), R(), R()]; }); this.e = new THREE.Vector3();
  }
  add(x, y, z, r, a, seed, heat, floor) { if (a < .004 || r <= 0) return; const b = this.buf[this.n++]; b[0] = x; b[1] = y; b[2] = z; b[3] = r; b[4] = a; b[5] = seed; b[6] = heat; b[7] = floor; }
  // M 비행, T 시각, off 화면 좌표의 원점(발사대에서 본 자리), sky 높은 하늘에서 보는지, vent 증기 구멍의 자리들
  update(M, T, camera, off, sky, now, vents, rocket) {
    this.n = 0; const R = this.r, wind = [2.2, -.9]; let i0 = 0;
    // ① 화염유도로에서 뿜어 나와 남쪽 비탈 위로 솟는 구름
    if (!sky && T > -4 && T < 150) for (let i = 0; i < N1; i++) {
      const q = R[i], te = -3.5 + 15.5 * (i / N1) ** 1.12, a = T - te; if (a <= 0) continue; const spill = q[0] > .94, late = ss(5, 12, te); let x, y, z, r, al; const fade = 1 - ss(12 + q[4] * 22, 40 + q[4] * 50, a);
      if (spill) { const an = q[1] * 6.283, d = 5 + (10 + 26 * q[2]) * (1 - Math.exp(-a / 3)); x = Math.cos(an) * d; z = Math.sin(an) * d * .8 + 4; y = .5 + 1.1 * a ** .8 * (.5 + q[3]); r = 1.6 + 2.3 * a ** .62; al = .34 * ss(0, .6, a) * (1 - ss(4, 14, a)); }
      else { const v = (44 + 44 * q[1]) * (1 - .5 * late), s = 9 + v * 2.7 * (1 - Math.exp(-a / 2.7)) + a * .8, out = Math.max(0, s - 36), side = (q[2] - .5) * (7 + out * .95 + a * .35), rise = (q[3] * .85 + .3) * (2.7 * Math.max(0, a - .5) ** 1.02) * (1 - .35 * ss(30, 90, a)); x = TR[0] * s + TR[1] * side; z = TR[1] * s - TR[0] * side; y = -6.4 + ss(24, 40, s) * 6 + rise + out * .05; r = 2.6 + 3.1 * a ** .56 * (.6 + .8 * q[4] ** 1.6) + out * .032; al = (.93 - .3 * late) * ss(0, .35, a) * fade; const lim = s < 38 ? 4 : 99; r = Math.min(r, lim + a * 1.2); }
      const gy = Math.abs(z) < 44 && z > 0 && z < 38 && Math.abs(x - z * .135) < 8 ? -8.5 : top(x, z); x += wind[0] * a * ss(0, 20, a) * .8; z += wind[1] * a * ss(0, 20, a) * .8; y = Math.max(y, gy + r * .30); this.add(x, y, z, r, al, q[5] * 9, spill ? 0 : Math.exp(-a * 3.4) * .9 * (1 - late), gy);
    }
    // ② 지나온 길에 남는 연기와 비행운
    if (T > 1 && T < 420) for (let i = 0; i < N2; i++) {
      const q = R[N1 + i], u = (i + q[5] * .8) / N2, te = u < .5 ? 1.2 + u / .5 * 26 : 27.2 + (u - .5) / .5 * 45, a = T - te; if (a <= 0) continue; const f = this.path(M, i, te), h = f[1], con = ss(6800, 8600, h) * (1 - ss(12500, 15500, h)), low = 1 - ss(300, 2600, h), dr = Math.min(a, 260) * (.7 + h * .0011); const gap = f[3] * (u < .5 ? .13 : .225); let r = Math.max(gap * 1.05, 7 + 3.2 * a ** .62) * (1 + h * .00012) * (1 + con * (1.2 + a * .035)) * (.7 + .6 * q[1]), al = (.24 * low + .08 + .72 * con) * ss(.02, .5, a) * (1 - ss(60 + con * 140, 150 + con * 250, a)); if (h < 60) al *= .6;
      const j = r * .7, x = f[0] + (q[2] - .5) * j + dr * .8 - off.x, y = f[1] - 14 - r * .8 * ss(2, 9, te) + (q[3] - .5) * j - off.y, z = f[2] + (q[4] - .5) * j - dr * .3 - off.z; const px = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z) * U.uPx.value * 1.6; al *= ss(r * .5, r * 1.7, px / (U.uPx.value * 1.6)); if (r < px) { al *= Math.max(.35, r / px); r = px; } this.add(x, y, z, r, al, q[5] * 9, Math.exp(-a * 5) * .5 * (1 - ss(20000, 40000, h)), h < 300 ? -99 : -1e6);
    }
    // ③ 산화제 탱크에서 새어 나오는 흰 김. 로켓을 타고 흘러내리다 바람에 풀린다
    const vent = M.frost(T) * (1 - ss(-6, 3, T) * .9) * +(T < 6); if (!sky && vent > .02) for (let i = 0; i < N3; i++) {
      const q = R[N1 + N2 + i], life = 4.5 + 3.5 * q[0], a = (now + q[1] * life) % life, k = vents[i % vents.length], cyc = Math.floor((now + q[1] * life) / life), w = ((cyc * .618 + q[2]) % 1), big = i % vents.length === 0 ? 1.35 : .85, x = k.x + k.dx * (.5 + a * 1.1) + (wind[0] * .55 + (w - .5) * .5) * a * (.4 + a * .16), z = k.z + k.dz * (.5 + a * 1.1) + (wind[1] * .55 + (q[3] - .5) * .5) * a * (.4 + a * .16), y = k.y - .85 * a + .06 * a * a; this.add(x, y - .5 * q[4] * a, z, (.13 + .30 * a) * big, .17 * vent * ss(0, .35, a) * (1 - ss(life * .25, life, a)), w * 9, 0, .1);
    }
    // ④ 물을 뿌릴 때 이는 물안개
    const wet = ss(-7, -4, T) * (1 - ss(14, 24, T)); if (!sky && wet > .02) for (let i = 0; i < N4; i++) { const q = R[N1 + N2 + N3 + i], life = 1.6 + 2 * q[0], a = (now + q[1] * life) % life, s = -3 + 23 * q[2], side = (i % 2 ? 1 : -1) * (4 - a * 1.5); this.add(TR[0] * s + TR[1] * side, -1.2 + 1.5 * a - 1.3 * a * a * .3, TR[1] * s - TR[0] * side, .7 + 1.3 * a, .34 * wet * ss(0, .3, a) * (1 - ss(life * .4, life, a)), q[3] * 9, 0, -8.5); }
    // ⑤ 단과 페어링이 떨어질 때의 가스. 공기가 없는 곳에서는 뭉게뭉게 머물지 않고 눈 깜짝할 사이에 퍼져 사라진다
    if (T > 60) for (const [k, t0] of [M.sep1, M.sep2, M.fair].entries()) { const a = T - t0 + .15, L = k ? .9 : 1.8; if (a <= 0 || a > L) continue; for (let i = 0; i < 11; i++) { const q = R[N1 + N2 + N3 + N4 + k * 11 + i], an = q[0] * 6.283, sp = 6 + 12 * q[1], v = this.e.set(Math.cos(an) * (1.2 + sp * a), [22.8, 35.3, 39.6][k] + (q[2] - .5) * 4 * a, Math.sin(an) * (1.2 + sp * a)).applyMatrix4(rocket.matrixWorld); this.add(v.x, v.y, v.z, .5 + 4 * a, .16 * ss(0, .08, a) * (1 - ss(.2 * L, L, a)), q[3] * 9, 0, -1e6); } }
    const e = camera.position, L = this.buf; for (let i = 0; i < this.n; i++) { const b = L[i]; b[8] = (b[0] - e.x) ** 2 + (b[1] - e.y) ** 2 + (b[2] - e.z) ** 2; } const S = L.slice(0, this.n).sort((a, b) => b[8] - a[8]); S.forEach((b, i) => { this.P.array.set(b.subarray(0, 4), i * 4); this.K.array.set(b.subarray(4, 8), i * 4); }); this.o.geometry.instanceCount = this.n; this.o.visible = this.n > 0; for (const a of [this.P, this.K]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } this.uCW.value.setFromMatrix4(camera.matrixWorld);
  }
  path(M, i, te) { if (this.M !== M) { this.M = M; this.cache = []; } return this.cache[i] ??= (() => { const f = M.fly(te); return [Math.sin(M.az ?? 2.967) * f.dist, f.alt + 1.25, -Math.cos(M.az ?? 2.967) * f.dist, f.v]; })(); }
}
