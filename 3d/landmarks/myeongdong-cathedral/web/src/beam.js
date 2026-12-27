import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, HEAD, AMB } from './look.js';
// 색유리를 지나 떨어지는 빛줄기: 눈에서 물체까지 그림자 지도와 색유리 그림을 여러 번 읽고, 해가 닿는 먼지의 빛을 더한다.
// 가로세로 절반 크기로 셈한 뒤 깊이가 비슷한 이웃끼리 섞어 키운다 (janggyeong-panjeon의 beam.js를 고친 것)
const quad = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', DEPTH = 'uniform sampler2D tDepth; uniform mat4 uInv; vec3 world(vec2 q){ vec4 p=uInv*vec4(vec3(q,texture2D(tDepth,q).r)*2.-1.,1.); return p.xyz/p.w; }\n';
export class BeamPass extends Pass {
  constructor(camera, sun, comp) {
    super(); this.camera = camera; this.sun = sun; for (const t of [comp.renderTarget1, comp.renderTarget2]) t.depthTexture = new THREE.DepthTexture(4, 4);
    const own = { tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() } }; this.own = own; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.march = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, ...own, uMap: { value: null } }, vertexShader: quad, fragmentShader: HEAD + AMB + DEPTH + `uniform highp sampler2DShadow uMap; uniform vec3 uEye; varying vec2 vUv;
      vec3 tone(vec3 c){ return max(mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.5),0.); }
      float room(vec3 p){ float a=abs(p.z), x=p.x, h=p.y; if(h<.9) return 0.; if(x>9.9&&x<60.4&&a<4.35&&h<17.2) return 1.; if(x>41.4&&x<50.8&&a<12.7&&h<17.2) return 1.; if(x>9.9&&x<58.3&&a<11.05&&h<8.6) return 1.; return x>.5&&x<9.9&&a<2.55&&h<8.?1.:0.; }
      void main(){ vec3 ro=uEye, w=world(vUv), rd=w-ro; float D=length(rd), L=min(D,44.); rd/=max(D,1e-4); vec3 e=(vec3(rd.x>0.?60.4:.3,rd.y>0.?17.2:.9,sign(rd.z)*12.7)-ro)/(rd+vec3(1e-5)); L=clamp(min(e.x,min(e.y,e.z)),.01,L);
        const int N=46; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0.; vec3 c=vec3(0.); for(int i=0;i<N;i++){ float a=(float(i)+j)/float(N), t=L*a*(.35+.65*a), dt=L*(.35+1.3*a)/float(N); vec3 q=ro+rd*t; if(room(q)<.5) continue; vec4 p=uSM*vec4(q,1.); float v=texture(uMap,vec3(p.xy,p.z-.0008)); if(v>0.) c+=v*dt*tone(textureLod(uGM,p.xy,1.8).rgb)*(.75+.5*texture2D(uN,q.xz*.11+q.y*.17+uT*.004).r); }
        gl_FragColor=vec4(uSunC*c*.012*(.42+2.0*pow(max(dot(rd,uSun),0.),3.))*uIn,D); }` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...own, tDiffuse: { value: null }, tBeam: { value: this.rt.texture }, uPx2: { value: new THREE.Vector2() } }, vertexShader: quad, fragmentShader: DEPTH + `uniform sampler2D tDiffuse,tBeam; uniform vec3 uEye; uniform vec2 uPx2; varying vec2 vUv;
      void main(){ float D=length(world(vUv)-uEye), w=1e-4; vec3 s=vec3(0.); vec2 g=(floor(vUv/uPx2)+.5)*uPx2; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec4 b=texture2D(tBeam,g+vec2(float(i),float(j))*uPx2); float k=exp(-abs(b.a-D)*(3./(1.+D*.25)))*(abs(float(i))>1.5||abs(float(j))>1.5?.5:1.); s+=b.rgb*k; w+=k; } gl_FragColor=vec4(texture2D(tDiffuse,vUv).rgb+s/w,1.); }` }));
  }
  setSize(w, h) { const a = Math.max(1, Math.ceil(w / 2)), b = Math.max(1, Math.ceil(h / 2)); this.rt.setSize(a, b); this.mix.material.uniforms.uPx2.value.set(1 / a, 1 / b); }
  render(renderer, write, read) {
    const c = this.camera, o = this.own; o.tDepth.value = read.depthTexture; o.uInv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); o.uEye.value.setFromMatrixPosition(c.matrixWorld); this.march.material.uniforms.uMap.value = this.sun.shadow.map?.depthTexture ?? null;
    renderer.setRenderTarget(this.rt); this.march.render(renderer); this.mix.material.uniforms.tDiffuse.value = read.texture; renderer.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(renderer);
  }
}
