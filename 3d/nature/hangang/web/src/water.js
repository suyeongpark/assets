import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { Mirror } from '../../../../shared/mirror.js';
// 강물: 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 위아래로 번지게 읽는다. 지류도 같은 재질을 쓴다
export class Water extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden); this.meshes = [];
    this.material = new THREE.ShaderMaterial({ uniforms: Object.assign(U, this.uniforms), vertexShader: 'uniform mat4 uTM; varying vec4 vS; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vS=uTM*vec4(w.x,0.,w.z,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM;\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.05+vec2(uT*.004,uT*.002)).xy-.5, b=texture2D(uWN,p.yx*.23+vec2(-uT*.011,uT*.008)).yx-.5, c=texture2D(uWN,p*1.1+vec2(uT*.03,-uT*.02)).xy-.5, e=texture2D(uWN,p.yx*4.1+vec2(uT*.07,uT*.05)).yx-.5; return a*.30*exp(-d*.004)+b*.60*exp(-d*.010)+c*.60*exp(-d*.040)+e*.5*exp(-d*.16); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=slope(vW.xz,d); vec3 n=normalize(vec3(s.x*.30,1.,s.y*.30)); float c=max(dot(n,V),0.), F=.03+.90*pow(max(1.-c,0.),4.2);
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)), far=smoothstep(10.,160.,d); vec3 R=vec3(0.); float w=0., jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<9;i++){ float k=(float(i)-4.+jit*.9)/4.; vec2 o=vec2(side*.030*(1.-.6*far),along*.16*(1.-.6*far)+k*(.012+.030*far)*(1.-V.y)); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.5+far*.8).rgb,vec3(5.))*g; w+=g; } R/=w;
        // 한강의 물빛: 낮에는 푸르스름한 회녹색, 넓은 띠 모양의 바람결이 보인다
        float band=texture2D(uN,vW.xz*vec2(.013,.02)+uT*.0006).r*.6+texture2D(uN,vW.xz*.06).g*.4; vec3 deep=vec3(.040,.088,.082)*(uZen*1.0+uHor*.75+uSunC*.17*max(uSun.y,0.))*(.80+.42*band)+vec3(.0022,.0045,.0105)*uNight;
        vec3 col=mix(deep,R,clamp(F*(.93+.25*band),0.,.95)); vec3 H=normalize(V+uSun); float rg=mix(.55,.20,smoothstep(20.,250.,d)); float nh=max(dot(normalize(vec3(s.x*rg,1.,s.y*rg)),H),0.); col+=uSunC*(pow(nh,900.)*2.0+pow(nh,140.)*.10)*smoothstep(-.01,.05,uSun.y);
        col=mix(col,uGlow*.9,pow(max(dot(-V,normalize(uSun*vec3(1.,-.35,1.))),0.),26.)*.30*smoothstep(.36,.02,uSun.y)*smoothstep(-.10,.0,uSun.y));
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` });
  }
  add(m) { m.material = this.material; m.receiveShadow = m.castShadow = false; this.meshes.push(m); }
  render(renderer, cam) {
    const px = U.uPx.value; this.aim(cam, 0, .004); U.uPx.value = px * 1.7; U.uM.value = null; this.draw(renderer, { hide: [...this.hidden, ...this.meshes], shadow: 'keep' }); U.uPx.value = px; U.uM.value = this.rt.texture;
  }
}
