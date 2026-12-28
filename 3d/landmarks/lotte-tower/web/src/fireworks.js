import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { U } from './look.js';
import { wallAt } from './shape.js';
// 불꽃놀이: 알갱이의 위치를 터진 뒤의 시간으로 셰이더에서 바로 구한다. 하늘에서 터지는 불꽃은 광안대교 페이지의 것을 고쳤고,
// 타워 외벽 26개 높이에서 나선으로 쏟아지는 불꽃은 이 페이지에서 만들었다
const N = 10, K = 960, LV = 26, AR = 22, ST = 16, TJ = 5, WAVE = 6.2;
const FS = 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=max(0.,1.-d); gl_FragColor=vec4(vC*(k*k*1.6+smoothstep(.4,.1,d)),1.); }', OPT = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fragmentShader: FS };
const PT = 'vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v;';
export class Fireworks {
  constructor(scene) {
    const r = rng(77); this.r = r; this.t = 0; this.next = 0; this.i = 0; this.on = false; this.t0 = -99; this.pal = [[1, .18, .12], [.2, .5, 1], [.25, 1, .45], [1, .70, .15], [.85, .25, 1], [1, .9, .75], [.15, .95, 1], [1, .35, .6]];
    { // 하늘 불꽃
      const n = N * K, a = new Float32Array(n * 3), b = new Float32Array(n * 2), c0 = new Float32Array(n); for (let i = 0; i < n; i += 5) { const z = r() * 2 - 1, t = r() * Math.PI * 2, q = Math.sqrt(1 - z * z), e = r(); for (let j = 0; j < 5; j++) { a.set([q * Math.cos(t), z, q * Math.sin(t)], (i + j) * 3); b.set([Math.floor(i / K), e], (i + j) * 2); c0[i + j] = j; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 2)); g.setAttribute('aJ', new THREE.BufferAttribute(c0, 1)); this.sh = Array.from({ length: N }, () => new THREE.Vector4(0, -900, 0, -99)); this.co = Array.from({ length: N }, () => new THREE.Vector4(1, 1, 1, 0));
      this.u = { uT0: { value: 0 }, uPx: U.uPx, uS: { value: this.sh }, uC: { value: this.co } };
      this.p = new THREE.Points(g, new THREE.ShaderMaterial({ ...OPT, uniforms: this.u, vertexShader: `uniform float uT0,uPx; varying vec3 vC; attribute vec2 aB; attribute float aJ; uniform vec4 uS[${N}],uC[${N}]; void main(){ int i=int(aB.x+.5); vec4 S=uS[i],C=uC[i]; float t=(uT0-S.w)*(1.-aJ*.055)-aJ*.018, r=aB.y, e=0.; vec3 p=vec3(0.,-900.,0.), d=position; vC=vec3(0.);
        if(t>0.){ float will=step(.5,C.w), dr=1.15, sp=mix(96.,66.,will)*(.80+.24*r); p=S.xyz+d*sp*(1.-exp(-dr*t))/dr+vec3(3.*t,-mix(3.,5.4,will)*t*t*.8,1.*t); float life=mix(2.5,4.2,will)*(.75+.35*r); e=smoothstep(life,life*.35,t)*mix(.10,1.,smoothstep(0.,.45,t)); e*=mix(1.,.55+.9*step(.5,fract(r*37.+t*9.)),smoothstep(life*.45,life*.7,t)); vC=mix(C.rgb,vec3(1.,.72,.34),max(will*.8,step(.80,r)*.6))*e*1.5*pow(.62,aJ); }
        ${PT} float s=1.9/(uPx*length(v.xyz)), z=max(s,2.2); gl_PointSize=min(z*2.,26.); vC*=min(1.,.30+s*s/(z*z)); if(e<.004) gl_Position=vec4(9.); }` })); }
    { // 외벽 불꽃. aE: 높이 비율, 각 비율, 난수, 꼬리 순서   aD: 퍼지는 방향
      const n = LV * AR * ST * TJ, a = new Float32Array(n * 3), e = new Float32Array(n * 4), d = new Float32Array(n * 4); let i = 0;
      for (let l = 0; l < LV; l++) for (let k = 0; k < AR; k++) { const f = (k + (l % 2) * .5) / AR, h = 62 + (l / (LV - 1)) * 480, [x, z, nx, nz] = wallAt(f * Math.PI * 2, h, 1); for (let s = 0; s < ST; s++) { const q = r(), sx = (r() - .5) * 1.0, sy = r(); for (let j = 0; j < TJ; j++) { a.set([x, h, z], i * 3); e.set([l / (LV - 1), f, q, j], i * 4); d.set([nx, nz, sx, sy], i * 4); i++; } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 4)); g.setAttribute('aD', new THREE.BufferAttribute(d, 4)); this.w = { uT1: { value: 0 }, uAmp: { value: 0 }, uPx: U.uPx };
      this.q = new THREE.Points(g, new THREE.ShaderMaterial({ ...OPT, uniforms: this.w, vertexShader: `uniform float uT1,uAmp,uPx; varying vec3 vC; attribute vec4 aE,aD; void main(){ float w=floor(uT1/${WAVE}), T=uT1-w*${WAVE}, k=mod(w+3.,4.), l=aE.x, f=aE.y, r=aE.z, j=aE.w;
        // 물결마다 터지는 순서가 다르다. 3부터 시작한다: 0 감아 오르는 나선, 1 아래에서 위로 층층이, 2 두 줄 나선이 감아 내려옴, 3 한꺼번에
        float D=k<.5?l*2.5+fract(f*2.-l*3.)*.9+2.2*step(.5,fract(r*7.)):k<1.5?floor(l*13.)/13.*1.9+2.3*step(.5,fract(r*7.)):k<2.5?(1.-l)*2.3+fract(f*2.+l*2.5)*.9+2.2*step(.5,fract(r*7.)):floor(fract(r*5.)*3.)*1.6+r*.10+abs(l-.5)*.35, big=k>2.5?1.35:1.;
        float t=T-D-j*.065; vec3 N=vec3(aD.x,0.,aD.y), S=vec3(-aD.y,0.,aD.x), p=position; float life=1.75+.55*r, e=0.; vC=vec3(0.);
        if(t>0.&&T-D<life+.4){ vec3 V=N*(30.+26.*r)*big+S*aD.z*(16.+20.*r)+vec3(0.,9.+10.*aD.w,0.); p+=V*(1.-exp(-1.35*t))/1.35-vec3(0.,4.3*t*t,0.); e=smoothstep(life,life*.35,t)*(.35+.65*smoothstep(0.,.12,t))*pow(.72,j); e*=.7+.6*step(.45,fract(r*53.+t*11.));
          vec3 A=k<.5?vec3(1.,.66,.28):k<1.5?mix(vec3(1.,.95,.88),vec3(.62,.34,1.),l):k<2.5?mix(vec3(1.,.24,.14),vec3(1.,.70,.25),aD.w):mix(vec3(.45,.70,1.),vec3(1.,.92,.80),r); vC=mix(vec3(1.,.95,.85),A,smoothstep(0.,.35,t))*e*uAmp*1.25; }
        ${PT} float s=1.25/(uPx*length(v.xyz)), z=max(s,1.5); gl_PointSize=min(z*2.,18.); vC*=min(1.,.36+s*s/(z*z)); if(e<.004) gl_Position=vec4(9.); }` })); }
    this.p.frustumCulled = this.q.frustumCulled = false; this.p.renderOrder = this.q.renderOrder = 6; scene.add(this.p, this.q);
  }
  start(on) { this.on = on; if (on) { this.t0 = this.t; this.next = 0; } }
  update(dt, night) {
    const on = this.on && night > .5, r = this.r, t = this.u.uT0.value = this.t += dt;
    if (on && t > this.next && t - this.t0 > .1) { const k = 1 + (r() < .5) + (r() < .2) * 2, b = this.shy?.(); for (let j = 0; j < k; j++) { const s = this.sh[this.i], c = this.co[this.i], pc = this.pal[Math.floor(r() * 8)], a = r() * 6.28, d = 130 + r() * 190; s.set(Math.cos(a) * d, 390 + r() * 190, Math.sin(a) * d, t + j * .22); for (let n = 0; b && Math.hypot(s.x - b.x, s.z - b.z) < 170; n++) { if (n > 9) { s.w = -99; break; } const a = r() * 6.28, d = 130 + r() * 190; s.x = Math.cos(a) * d; s.z = Math.sin(a) * d; } c.set(...pc, r() < .62 ? 0 : 1); this.i = (this.i + 1) % N; } this.next = t + .7 + r() * .9; }
    const A = this.w.uAmp, c0 = this.shy?.(); this.mute = !!c0 && Math.hypot(c0.x, c0.z) < (this.mute ? 135 : 115); A.value += ((on && !this.mute ? 1 - .45 * U.uTxtOn.value : 0) - A.value) * Math.min(1, dt * (this.mute ? 5 : on ? 9 : 1.6)); this.w.uT1.value = Math.max(0, t - this.t0); this.q.visible = A.value > .01;
    const F = U.uFlash.value.set(0, 0, 0); let live = false; this.sh.forEach((s, i) => { const e = t - s.w; if (e > -.1 && e < 4.8) live = true; if (e > 0 && e < 2.5) { const k = Math.exp(-e * 2.2); F.x += this.co[i].x * k; F.y += this.co[i].y * k; F.z += this.co[i].z * k; } }); const c = (t - this.t0) % WAVE, k = A.value * Math.exp(-Math.max(0, c - 4.6) * 1.1) * Math.min(1, c * 2) * 1.5; F.x += k; F.y += k * .72; F.z += k * .42; this.p.visible = live;
  }
  // 날고 있는 새가 비켜 갈 둥근 모양: 하늘에서 터져 퍼지는 불꽃. 새의 자리(shy)를 넘기면 그 둘레에는 쏘지 않고, 새가 탑 가까이 있으면 외벽 불꽃도 잠깐 쉰다
  balls() { const L = []; if (this.shy?.()) for (const s of this.sh) { const e = this.t - s.w; if (e > -.3 && e < 4.4) { const R = 8 + 84 * (1 - Math.exp(-1.15 * Math.max(0, e))); L.push([s.x + 3 * e, s.y - 3 * e * e, s.z + e, R, R]); } } return L; }
}
// 외벽에 띄우는 글자. 카운트다운 숫자와 새해 인사
export class Letters {
  constructor() { const c = this.c = document.createElement('canvas'); c.width = 256; c.height = 512; this.g = c.getContext('2d'); this.x = new THREE.CanvasTexture(c); this.x.colorSpace = THREE.NoColorSpace; U.uTxt.value = this.x; this.s = null; this.set(''); }
  set(s) { if (s === this.s) return; this.s = s; const g = this.g; g.fillStyle = '#000'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = [...s], n = L.length;
    if (/^\d+$/.test(s)) { g.font = '900 ' + (n > 1 ? 250 : 400) + 'px "Helvetica Neue",Arial,sans-serif'; g.save(); g.translate(128, 262); g.scale(n > 1 ? .84 : 1, 1.25); g.fillText(s, 0, 8); g.restore(); } else L.forEach((ch, i) => { g.font = '900 215px "Apple SD Gothic Neo","Noto Sans KR",sans-serif'; g.fillText(ch, 128, 256 + (i - (n - 1) / 2) * 236 + 10); }); this.x.needsUpdate = true; }
}
