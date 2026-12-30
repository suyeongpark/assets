import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, HEAD } from './look.js';
import { volume, SCREEN, RAY } from '../../../../shared/volume.js';
// 운해: 골짜기를 메우고 바위벽 밑동을 감싸는 낮은 구름. (백록담의 clouds.js에서 가져와 높이와 짙기를 고침) 화면의 0.4배 크기로 빛줄기를 따라가며 구름의 짙기를 더하고, 장면의 깊이를 읽어 산과 나무 뒤로 스며들게 한다
export class Vapor extends Pass {
  constructor(camera) {
    super(); this.camera = camera; this.sea = 0; this.deep = () => null; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const u = { ...U, tDepth: { value: null }, uV: { value: volume() }, uPI: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, uS: { value: 0 }, tC: { value: null }, tV: { value: this.rt.texture }, uR: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() } }; this.u = u; const vs = SCREEN;
    this.march = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: vs, fragmentShader: `precision highp sampler3D; uniform sampler3D uV; uniform float uS; uniform vec3 uCam;\n${RAY}${HEAD}
      float sea(vec3 p, bool fine){ if(p.y<200.||p.y>745.) return 0.; vec2 w=p.xz+uT*vec2(5.,-2.); float b=texture2D(uN,w*8.5e-5).r, b2=texture2D(uN,w*3.1e-4+.3).g; float cv=b*.55+b2*.45, top=mix(465.,712.,smoothstep(.25,.75,cv)); float e=(top-p.y)/105.; if(e<-.6) return 0.; vec3 q=vec3(w.x,p.y*1.6,w.y); float n=texture(uV,q/1050.).r*.60+(fine?texture(uV,q/300.+.37).r:.5)*.40; return clamp((min(e,1.)+n*1.35-1.02)*2.2,0.,1.)*smoothstep(200.,290.,p.y)*smoothstep(.16,.28,cv)*mix(1.,.0,smoothstep(330.,120.,length(p.xz-vec2(402.,753.)))); }
      vec4 go(vec3 ro, vec3 rd, float t0, float t1, float jit){ vec3 C=vec3(0.); float T=1.; vec3 L=uSun.y>-.03?uSun:normalize(vec3(-.35,.62,.70)); float mu=dot(rd,L), ph=.55+.55*pow(max(mu,0.),6.)+.25*mu*mu; vec3 sc=uSunC*.34+vec3(.050,.066,.110)*uNight, amb=uZen*.95+uHor*.62+vec3(.004,.006,.012)*uNight; float dt=min(max(22.,t0*.014),max((t1-t0)/6.,8.)), t=t0+dt*jit;
        for(int i=0;i<36;i++){ if(t>t1||T<.02) break; vec3 p=ro+rd*t; float d=sea(p,true)*smoothstep(0.,34.,t1-t+34.*step(9e4,t1))*smoothstep(4.,60.,t); if(d>.004){ float s1=42., l=sea(p+L*s1*1.5,false)*s1*3.; float k=.026, tr=exp(-l*k*.9)*.82+.18*exp(-l*k*.18), hh=smoothstep(300.,620.,p.y); vec3 c=sc*tr*ph+amb*(.42+.58*hh); c=mix(c,airCol(rd),1.-exp(-pow(t/34000.,1.25))); float a=1.-exp(-d*k*dt); C+=c*a*T; T*=1.-a; } dt=min(max(22.,t*.014)*(d<.004?1.6:1.),max((t1-t0)/6.,8.)); t+=dt; }
        if(T<.03) T=0.; return vec4(C,1.-T); }
      void main(){ vec3 rd; float L=ray(vU,rd); vec3 ro=uCam;      // 화면을 덮는 판의 카메라가 아니라 장면의 카메라
        float jit=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); vec4 A=vec4(0.); float ry=abs(rd.y)<1e-4?1e-4:rd.y;
        if(uS>.01){ float a=(745.-ro.y)/ry, b=(200.-ro.y)/ry, t0=max(min(a,b),0.), t1=min(min(max(a,b),L),60000.); if(L>1e5&&rd.y<0.) t1=min(t1,ro.y/-ry); if(t1>t0){ A=go(ro,rd,t0,t1,jit); A*=uS; } }
        gl_FragColor=A; }` }));
    this.mixer = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: vs, fragmentShader: `uniform sampler2D tC,tV; uniform vec2 uR;\n${RAY}
      float dz(vec2 uv){ float z=min(texture2D(tDepth,uv).r,.9999999)*2.-1.; return 1./(uPI[2][3]*z+uPI[3][3]); }
      void main(){ float L=dz(vU); vec4 s=vec4(0.); float w=0.; vec2 b=floor(vU*uR); for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 q=(b+vec2(float(i),float(j))+.5)/uR; float l=dz(q); vec2 e=(q-vU)*uR; float k=exp(-dot(e,e)*.95)/(.002+min(abs(l-L)/L,1.)); s+=texture2D(tV,q)*k; w+=k; } s/=w; gl_FragColor=vec4(texture2D(tC,vU).rgb*(1.-s.a)+s.rgb,1.); }` }));
  }
  // deep(): 장면의 깊이가 앞 단계의 판에 없을 때 그것을 돌려준다(날씨를 켠 동안에는 weather.js가 장면을 한 겹인 판으로 옮긴다)
  // 구름이 없을 때는 그대로 옮기기만 한다. 뒤의 빛 번짐이 계단 줄임(MSAA) 그림 위에 겹쳐 그려 느려지는 것을 막는다
  copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, vertexShader: SCREEN, fragmentShader: 'uniform sampler2D t; varying vec2 vU; void main(){ gl_FragColor=texture2D(t,vU); }' }));
  setSize(w, h) { const a = Math.max(4, w * .4 | 0), b = Math.max(4, h * .4 | 0); this.rt.setSize(a, b); this.u.uR.value.set(a, b); }
  render(renderer, write, read) {
    if (this.sea <= .012) { this.copy.material.uniforms.t.value = read.texture; renderer.setRenderTarget(write); this.copy.render(renderer); return; }
    const u = this.u, c = this.camera; u.tDepth.value = this.deep() ?? read.depthTexture; u.tC.value = read.texture; u.uPI.value.copy(c.projectionMatrixInverse); u.uCW.value.copy(c.matrixWorld); u.uS.value = this.sea; u.uCam.value.copy(c.position);
    renderer.setRenderTarget(this.rt); this.march.render(renderer); renderer.setRenderTarget(this.renderToScreen ? null : write); this.mixer.render(renderer);
  }
}
