import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, HEAD } from './look.js';
import { rng } from '../../../../shared/noise.js';
// 새벽 물안개. 화면의 5분의 2 크기로 빛줄기를 따라가며 안개의 짙기를 더하고, 장면의 깊이를 읽어 이랑과 나무 뒤로 스며들게 한다. (백록담의 clouds.js에서 가져와 고침)
function volume(n = 48) {      // 이음매 없는 3차원 뭉게 무늬
  const R = rng(91), d = new Uint8Array(n * n * n), F = new Float32Array(n * n * n); let lo = 9, hi = -9;
  for (const [c, a] of [[3, .58], [6, .28], [12, .14]]) { const P = new Float32Array(c * c * c * 3).map(() => R()), s = n / c; for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const X = Math.floor(x / s), Y = Math.floor(y / s), Z = Math.floor(z / s); let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) { const e = (((Z + k + c) % c) * c + (Y + j + c) % c) * c + (X + q + c) % c, u = X + q + P[e * 3] - x / s, v = Y + j + P[e * 3 + 1] - y / s, w = Z + k + P[e * 3 + 2] - z / s, r = u * u + v * v + w * w; if (r < m) m = r; } F[i] += a * (1 - Math.min(1, Math.sqrt(m))); } }
  for (const v of F) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < F.length; i++) d[i] = 255 * (F[i] - lo) / (hi - lo);
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export class Mist extends Pass {
  constructor(camera) {
    super(); this.camera = camera; this.enabled = false; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.rt2 = this.rt.clone(); this.plain = this.rt.clone(); this.direct = false;
    const u = this.u = { ...U, tDepth: { value: null }, uV: { value: volume() }, uPI: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, tC: { value: null }, tV: { value: null }, uR: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() } }, vs = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }', RAY = 'varying vec2 vU; uniform sampler2D tDepth; uniform mat4 uPI,uCW; float ray(vec2 uv, out vec3 rd){ float z=texture2D(tDepth,uv).r; vec4 p=uPI*vec4(uv*2.-1.,min(z,.9999999)*2.-1.,1.); p/=p.w; float L=length(p.xyz); rd=normalize(mat3(uCW)*p.xyz); return z>.9999999?2e5:L; }\n';
    this.march = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: vs, fragmentShader: `precision highp sampler3D; uniform sampler3D uV; uniform vec3 uCam;\n${RAY}${HEAD}
      float mist(vec3 p, bool fine){ vec2 w=p.xz+uT*vec2(1.5,.7); float b=texture2D(uN,w*.00115).r, b2=texture2D(uN,w*.0041+.3).g; float top=uMistTop+(b-.5)*44.+(b2-.5)*20.; float h=(top-p.y)/16.; if(h<-.35) return 0.; vec3 q=vec3(w.x,p.y*1.7-uT*.5,w.y); float n=texture(uV,q/150.).r*.62+(fine?texture(uV,q/47.+.37).r:.5)*.38; float far=smoothstep(5200.,1800.,length(p.xz)); return clamp(min(h,1.)*1.25+n*1.15-.86,0.,1.)*far; }
      void main(){ vec3 rd; float L=ray(vU,rd); vec3 ro=uCam; float jit=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), ry=abs(rd.y)<1e-4?1e-4:rd.y; float hi=uMistTop+36., a=(hi-ro.y)/ry, b=(-250.-ro.y)/ry, t0=max(min(a,b),0.), t1=min(min(max(a,b),L),6000.); vec4 A=vec4(0.);
        if(t1>t0){ vec3 C=vec3(0.); float T=1.; vec3 S=uSun.y>-.03?uSun:normalize(vec3(-.35,.62,.70)); float mu=dot(rd,S), ph=.50+.75*pow(max(mu,0.),5.)+.2*mu*mu; vec3 sc=uSunC*.24+vec3(.030,.040,.070)*uNight, amb=uZen*.75+uHor*.62+vec3(.004,.006,.012)*uNight; float t=t0+max(1.2,(t0+8.)*.05)*jit;
          for(int i=0;i<30;i++){ if(t>t1||T<.02) break; float dt=max(3.,t*.08); vec3 p=ro+rd*t; float d=mist(p,t<900.)*smoothstep(2.,26.,t)*smoothstep(0.,5.,t1-t+3.*step(1e5,L)); if(d>.004){ float l=mist(p+S*14.,false)*27.; float tr=exp(-l*.055)*.8+.2*exp(-l*.012), hh=smoothstep(uMistTop-34.,uMistTop+18.,p.y); vec3 c=sc*tr*ph+amb*(.55+.45*hh); float a=1.-exp(-d*.034*uMist*dt); C+=c*a*T; T*=1.-a; } t+=dt; }
          A=vec4(C,1.-T); } gl_FragColor=A; }` }));
    // 작은 화면에서 이웃 아홉 칸을 깊이가 비슷한 것끼리 고르고, 큰 화면에서는 네 칸만 섞는다
    const DEP = 'uniform sampler2D tV,tDepth; uniform vec2 uR; uniform mat4 uPI; varying vec2 vU; float dep(vec2 q){ float z=min(texture2D(tDepth,q).r,.9999999)*2.-1.; return 1./(uPI[2][3]*z+uPI[3][3]); }\n';
    this.even = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: vs, fragmentShader: DEP + 'void main(){ float L=dep(vU),w=0.; vec4 s=vec4(0.); for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 e=vec2(float(i),float(j)), q=vU+e/uR; float k=exp(-dot(e,e)*.35)/(.01+min(abs(dep(q)-L)/L,1.)); s+=texture2D(tV,q)*k; w+=k; } gl_FragColor=s/w; }' }));
    this.mixer = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: vs, fragmentShader: `uniform sampler2D tC;
${DEP}      void main(){ float L=dep(vU),w=0.; vec4 s=vec4(0.); vec2 b=floor(vU*uR-.5); for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 q=(b+vec2(float(i),float(j))+.5)/uR, e=(q-vU)*uR; float k=(1.-abs(e.x)+.08)*(1.-abs(e.y)+.08)/(.004+min(abs(dep(q)-L)/L,1.)); s+=texture2D(tV,q)*k; w+=k; } s/=w; gl_FragColor=vec4(texture2D(tC,vU).rgb*(1.-s.a)+s.rgb,1.); }` }));
  }
  setSize(w, h) { const a = Math.max(4, Math.round(w * .38)), b = Math.max(4, Math.round(h * .38)); this.rt.setSize(a, b); this.rt2.setSize(a, b); this.plain.setSize(w, h); this.u.uR.value.set(a, b); }
  render(renderer, write, read) {
    const u = this.u, c = this.camera; u.tDepth.value = read.depthTexture; u.tC.value = read.texture; u.uPI.value.copy(c.projectionMatrixInverse); u.uCW.value.copy(c.matrixWorld); u.uCam.value.copy(c.position);
    renderer.setRenderTarget(this.rt); this.march.render(renderer); u.tV.value = this.rt.texture; renderer.setRenderTarget(this.rt2); this.even.render(renderer); u.tV.value = this.rt2.texture; renderer.setRenderTarget(this.direct ? this.plain : write); this.mixer.render(renderer);
  }
}
