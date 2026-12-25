import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, HEAD } from './look.js';
import { rng } from '../../../../shared/noise.js';
// 구름바다와 분화구를 넘는 안개. 화면의 0.4배 크기로 빛줄기를 따라가며 구름의 짙기를 더하고, 장면의 깊이를 읽어 산과 나무 뒤로 스며들게 한다
function volume(n = 64) {      // 이음매 없는 3차원 뭉게 무늬: 점까지의 거리로 만든 덩어리를 세 겹 겹친다
  const R = rng(91), d = new Uint8Array(n * n * n), F = new Float32Array(n * n * n); let lo = 9, hi = -9;
  for (const [c, a] of [[4, .58], [8, .28], [16, .14]]) { const P = new Float32Array(c * c * c * 3).map(() => R()), s = n / c; for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const X = Math.floor(x / s), Y = Math.floor(y / s), Z = Math.floor(z / s); let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) { const e = (((Z + k + c) % c) * c + (Y + j + c) % c) * c + (X + q + c) % c, u = X + q + P[e * 3] - x / s, v = Y + j + P[e * 3 + 1] - y / s, w = Z + k + P[e * 3 + 2] - z / s, r = u * u + v * v + w * w; if (r < m) m = r; } F[i] += a * (1 - Math.min(1, Math.sqrt(m))); } }
  for (const v of F) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < F.length; i++) d[i] = 255 * (F[i] - lo) / (hi - lo);
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export class Vapor extends Pass {
  constructor(camera) {
    super(); this.camera = camera; this.sea = 0; this.fog = 0; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const u = { ...U, tDepth: { value: null }, uV: { value: volume() }, uPI: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, uS: { value: 0 }, uF: { value: 0 }, tC: { value: null }, tV: { value: this.rt.texture }, uR: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() } }; this.u = u; const vs = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }', RAY = `varying vec2 vU; uniform sampler2D tDepth; uniform mat4 uPI,uCW; float ray(vec2 uv, out vec3 rd){ float z=texture2D(tDepth,uv).r; vec4 p=uPI*vec4(uv*2.-1.,min(z,.9999999)*2.-1.,1.); p/=p.w; float L=length(p.xyz); rd=normalize(mat3(uCW)*p.xyz); return z>.9999999?2e5:L; }\n`;
    this.march = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: vs, fragmentShader: `precision highp sampler3D; uniform sampler3D uV; uniform float uS,uF; uniform vec3 uCam;\n${RAY}${HEAD}
      float sea(vec3 p, bool fine){ if(p.y<820.||p.y>1700.) return 0.; vec2 w=p.xz+uT*vec2(9.,-4.); float b=texture2D(uN,w*5.3e-5).r, b2=texture2D(uN,w*1.9e-4+.3).g; float cv=b*.55+b2*.45, top=mix(1160.,1680.,smoothstep(.25,.75,cv)); float e=(top-p.y)/260.; if(e<-.6) return 0.; vec3 q=vec3(w.x,p.y*1.5,w.y); float n=texture(uV,q/2300.).r*.62+(fine?texture(uV,q/690.+.37).r:.5)*.38; return clamp((min(e,1.)+n*1.35-1.02)*2.2,0.,1.)*smoothstep(820.,960.,p.y)*smoothstep(2400.,3900.,length(p.xz))*smoothstep(.20,.31,cv); }
      // 안개: 남서쪽에서 밀려와 능선을 넘고 분화구 안으로 가라앉는다
      float fog(vec3 p){ vec2 q=p.xz-vec2(-70.,75.); float r=length(q); if(r>1150.) return 0.; float al=dot(q,vec2(.80,-.60)), e=length(q/vec2(300.,232.)), in1=smoothstep(1.22,.92,e); float top=mix(mix(1965.,1900.,smoothstep(-150.,500.,al)),mix(1952.,1856.,smoothstep(-255.,40.,al)),in1); float h=(top-p.y)/42.; if(h<0.) return 0.; vec3 w=p-vec3(uT*6.5,-uT*1.1*in1,-uT*4.9); float n=texture(uV,w/310.).r*.60+texture(uV,w/104.+.21).r*.40; float pl=texture2D(uN,vec2(al,dot(q,vec2(.6,.8)))*.00055-vec2(uT*.0046,0.)).r; return clamp((n+pl*.75-.98)*3.6,0.,1.)*min(h,1.)*smoothstep(1150.,520.,r)*smoothstep(1780.,1840.,p.y); }
      vec4 go(vec3 ro, vec3 rd, float t0, float t1, bool deck, float jit){ vec3 C=vec3(0.); float T=1.; vec3 L=uSun.y>-.03?uSun:normalize(vec3(-.35,.62,.70)); float mu=dot(rd,L), ph=.55+.55*pow(max(mu,0.),6.)+.25*mu*mu; vec3 sc=uSunC*.34+vec3(.050,.066,.110)*uNight, amb=uZen*.95+uHor*.62+vec3(.004,.006,.012)*uNight; float dt=deck?min(max(52.,t0*.018),max((t1-t0)/6.,12.)):max((t1-t0)/22.,5.), t=t0+dt*jit;
        for(int i=0;i<30;i++){ if(t>t1||T<.02) break; vec3 p=ro+rd*t; float d=deck?sea(p,true)*smoothstep(0.,70.,t1-t+30.*step(1e5,t1)):fog(p)*smoothstep(3.,70.,t)*smoothstep(0.,16.,t1-t); if(d>.004){ float s1=deck?95.:22., l=deck?sea(p+L*s1*1.5,false)*s1*3.:fog(p+L*s1)*s1*1.6; float k=deck?.0135:.017, tr=exp(-l*k*.9)*.82+.18*exp(-l*k*.18), hh=deck?smoothstep(900.,1420.,p.y):smoothstep(1840.,1950.,p.y); vec3 c=sc*tr*ph+amb*(deck?.26+.74*hh:.42+.58*hh); if(deck) c=mix(c,airCol(rd),1.-exp(-pow(t/46000.,1.25))); float a=1.-exp(-d*k*dt); C+=c*a*T; T*=1.-a; } if(deck) dt=min(max(52.,t*.018)*(d<.004?1.7:1.),max((t1-t0)/6.,12.)); t+=dt; }
        if(deck&&T<.03) T=0.; return vec4(C,1.-T); }
      void main(){ vec3 rd; float L=ray(vU,rd); vec3 ro=uCam;      // 화면을 덮는 판의 카메라가 아니라 장면의 카메라
        float jit=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); vec4 A=vec4(0.), B=vec4(0.); float ry=abs(rd.y)<1e-4?1e-4:rd.y;
        if(uS>.01){ float a=(1700.-ro.y)/ry, b=(820.-ro.y)/ry, t0=max(min(a,b),0.), t1=min(min(max(a,b),L),90000.); if(L>1e5&&rd.y<0.) t1=min(t1,ro.y/-ry); if(t1>t0){ A=go(ro,rd,t0,t1,true,jit); A*=uS; } }
        if(uF>.01){ vec3 lo=vec3(-1100.,1780.,-950.), hi=vec3(960.,1968.,1100.), a=(lo-ro)/rd, b=(hi-ro)/rd, m0=min(a,b), m1=max(a,b); float t0=max(max(max(m0.x,m0.y),m0.z),0.), t1=min(min(min(m1.x,m1.y),m1.z),L); if(t1>t0){ B=go(ro,rd,t0,min(t1,t0+2400.),false,jit); B*=uF; } }
        gl_FragColor=vec4(B.rgb+A.rgb*(1.-B.a),1.-(1.-A.a)*(1.-B.a)); }` }));
    this.mixer = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: vs, fragmentShader: `uniform sampler2D tC,tV; uniform vec2 uR;\n${RAY}
      float dz(vec2 uv){ float z=min(texture2D(tDepth,uv).r,.9999999)*2.-1.; return 1./(uPI[2][3]*z+uPI[3][3]); }
      void main(){ float L=dz(vU); vec4 s=vec4(0.); float w=0.; vec2 b=floor(vU*uR-.5); for(int j=-1;j<3;j++) for(int i=-1;i<3;i++){ vec2 q=(b+vec2(float(i),float(j))+.5)/uR; float l=dz(q); vec2 e=(q-vU)*uR; float k=exp(-dot(e,e)*.55)/(.002+min(abs(l-L)/L,1.)); s+=texture2D(tV,q)*k; w+=k; } s/=w; gl_FragColor=vec4(texture2D(tC,vU).rgb*(1.-s.a)+s.rgb,1.); }` }));
  }
  setSize(w, h) { const a = Math.max(4, w * .4 | 0), b = Math.max(4, h * .4 | 0); this.rt.setSize(a, b); this.u.uR.value.set(a, b); }
  render(renderer, write, read) {
    const u = this.u, c = this.camera; u.tDepth.value = read.depthTexture; u.tC.value = read.texture; u.uPI.value.copy(c.projectionMatrixInverse); u.uCW.value.copy(c.matrixWorld); u.uS.value = this.sea; u.uF.value = this.fog; u.uCam.value.copy(c.position);
    renderer.setRenderTarget(this.rt); this.march.render(renderer); renderer.setRenderTarget(this.renderToScreen ? null : write); this.mixer.render(renderer);
  }
}
