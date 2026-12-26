import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, HEAD, HX, HY, YH, ZF } from './look.js';
// 살창 빛줄기: 그려진 화면의 깊이를 읽어, 눈에서 물체까지 그림자 지도를 여러 번 읽고 해가 닿는 먼지의 빛을 더한다.
// 가로세로 절반 크기로 셈한 뒤 깊이가 비슷한 이웃끼리 섞어 키운다. 화소마다 한 번만 셈하므로 겹쳐 그린 물체가 많아도 느려지지 않는다
const quad = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', DEPTH = 'uniform sampler2D tDepth; uniform mat4 uInv; vec3 world(vec2 q){ vec4 p=uInv*vec4(vec3(q,texture2D(tDepth,q).r)*2.-1.,1.); return p.xyz/p.w; }\n';
export class BeamPass extends Pass {
  constructor(camera, sun, comp) {
    super(); this.camera = camera; this.sun = sun; for (const t of [comp.renderTarget1, comp.renderTarget2]) t.depthTexture = new THREE.DepthTexture(4, 4);
    const own = { tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() } }; this.own = own; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.march = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, ...own, uMap: { value: null } }, vertexShader: quad, fragmentShader: HEAD + DEPTH + `uniform highp sampler2DShadow uMap; uniform vec3 uEye; varying vec2 vUv;
      void main(){ vec3 ro=uEye, w=world(vUv), rd=w-ro; float D=length(rd), L=min(D,13.); rd/=D; vec3 e=(vec3(sign(rd.x)*${HX},rd.y>0.?${(ZF + 7.6).toFixed(2)}:${(ZF - .4).toFixed(2)},sign(ro.z)*${YH}+sign(rd.z)*${HY})-ro)/(rd+vec3(1e-5)); L=clamp(min(e.x,min(e.y,e.z)),.01,L);
        const int N=40; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), st=L/float(N), s=0.; for(int i=0;i<N;i++){ vec3 q=ro+rd*st*(float(i)+j); if(indoor(q)<.5) continue; vec4 c=uSM*vec4(q,1.); s+=texture(uMap,vec3(c.xy,c.z-.0006)); }
        gl_FragColor=vec4(uSunCol*s*st*.0075*(.7+2.6*pow(max(dot(rd,uSun),0.),3.))*uIn,D); }` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...own, uEye: own.uEye, tDiffuse: { value: null }, tBeam: { value: this.rt.texture }, uPx: { value: new THREE.Vector2() } }, vertexShader: quad, fragmentShader: DEPTH + `uniform sampler2D tDiffuse,tBeam; uniform vec3 uEye; uniform vec2 uPx; varying vec2 vUv;
      void main(){ float D=length(world(vUv)-uEye), w=1e-4; vec3 s=vec3(0.); vec2 g=(floor(vUv/uPx)+.5)*uPx; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec4 b=texture2D(tBeam,g+vec2(float(i),float(j))*uPx); float k=exp(-abs(b.a-D)*2.2)*(abs(float(i))>1.5||abs(float(j))>1.5?.5:1.); s+=b.rgb*k; w+=k; } gl_FragColor=vec4(texture2D(tDiffuse,vUv).rgb+s/w,1.); }` }));
  }
  setSize(w, h) { const a = Math.max(1, Math.ceil(w / 2)), b = Math.max(1, Math.ceil(h / 2)); this.rt.setSize(a, b); this.mix.material.uniforms.uPx.value.set(1 / a, 1 / b); }
  warm(renderer) { const to = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); for (const q of [this.march, this.mix]) renderer.compile(q._mesh, this.camera); renderer.setRenderTarget(to); }
  render(renderer, write, read) {
    const c = this.camera, o = this.own; o.tDepth.value = read.depthTexture; o.uInv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); o.uEye.value.setFromMatrixPosition(c.matrixWorld); this.march.material.uniforms.uMap.value = this.sun.shadow.map?.depthTexture ?? null;
    renderer.setRenderTarget(this.rt); this.march.render(renderer); this.mix.material.uniforms.tDiffuse.value = read.texture; renderer.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(renderer);
  }
}
