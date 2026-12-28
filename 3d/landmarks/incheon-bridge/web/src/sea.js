import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { Mirror, SURFACE } from '../../../../shared/mirror.js';
// 바다: 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 번지게 읽는다(광안대교의 바다). 물 높이가 물때를 따라 움직이고(성산일출봉의 방식),
// 갯벌이 드러난 곳은 그리지 않는다. 갯벌 쪽도 물에 잠긴 곳을 그리지 않으므로 두 면이 겹쳐 깜박이지 않는다
export class Sea extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden);
    const uniforms = { ...U, ...this.uniforms };
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE,
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM;\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0058+vec2(uT*.0021,uT*.0013)).xy-.5, b=texture2D(uWN,p.yx*.0197+vec2(-uT*.0050,uT*.0036)).yx-.5, c=texture2D(uWN,p*.079+vec2(uT*.014,-uT*.011)).xy-.5, e=texture2D(uWN,p.yx*.30+vec2(uT*.031,uT*.027)).yx-.5;
        return a*.55+b*.75+c*.62*exp(-d*.0015)+e*.45*exp(-d*.011); }
      void main(){ float dp=uTide-bedH(vW.xz); if(dp<0.) discard; vec3 V=cameraPosition-vW; float d=length(V); V/=d; float calmK=smoothstep(0.,2.2,dp); vec2 s=slope(vW.xz,d)*mix(.22,1.,calmK), r2=vec2(0.); if(uFly>0.&&d<120.){ vec2 p=vW.xz; r2=((texture2D(uWN,p*.41+vec2(uT*.05,uT*.03)).xy-.5)*.50*exp(-d*.03)+(texture2D(uWN,p.yx*1.13+vec2(-uT*.09,uT*.07)).yx-.5)*.55*exp(-d*.08)+(texture2D(uWN,p*2.9+vec2(uT*.16,-uT*.12)).xy-.5)*.50*exp(-d*.24))*mix(.3,1.,calmK); s+=r2; }
        float calm=.29; vec3 n=normalize(vec3(s.x*calm,1.,s.y*calm)); float c=max(dot(n,V),0.), F=.02+.86*pow(1.-c,4.6); F*=mix(.74,.95,uNight)*mix(1.,.86,smoothstep(100.,1800.,d));
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<8;i++){ float k=(float(i)-3.5+jit*.9)/3.5; vec2 o=vec2(side*.030*(1.-.6*far), along*.19*(1.-.55*far)+k*(.010+.048*far)); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.6+far*.9).rgb,vec3(4.))*g; w+=g; } R/=w;
        // 서해의 흐린 물: 깊은 곳은 짙은 청록, 얕을수록 개흙이 풀린 황갈색. 조류를 따라 띠가 진다
        float dl=max(uSun.y,0.), st=texture2D(uN,vW.xz*vec2(.00033,.00017)+uT*.0004).r*.6+texture2D(uN,vW.xz*vec2(.0019,.0008)).g*.4; vec3 lit=uZen*1.25+uHor*.55+uSunC*.16*dl; vec3 deep=mix(vec3(.016,.066,.074),vec3(.040,.088,.078),smoothstep(.35,.7,st))*lit+vec3(.0008,.0014,.0022);
        vec3 silt=vec3(.150,.128,.085)*lit, mud=vec3(.095,.078,.055)*lit; vec3 body=mix(deep,silt,smoothstep(7.5,.8,dp+(st-.5)*4.)*.72); body=mix(body,mud,smoothstep(.9,.0,dp)*.7);
        if(uFly>0.) body*=1.+clamp(dot(r2,normalize(uSun.xz+vec2(.001)))*2.2,-.45,.7); body*=mix(vec3(1.),vec3(.62,1.08,1.30),uClear); vec3 col=mix(body,R,F*mix(1.,.86,uClear));
        // 해의 반짝임: 거울처럼 비추는 데 필요한 기울기가 물결에 얼마나 흔한가 (성산일출봉의 바다)
        if(uSun.y>-.02&&uSunC.r>.001){ vec3 H=normalize(V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 need=-H.xz/max(H.y,.02); float sg=.0034+.0040*smoothstep(.02,.5,dl); vec2 e=need+s*(.30*(1.-.5*far)); float p=exp(-dot(e,e)/(2.*sg))/(6.283*sg); float sp=.35+1.7*pow(texture2D(uN,vW.xz*.31+uT*.05).r,3.)*exp(-d*.004)+1.4*pow(h21(floor(vW.xz*.6)+floor(uT*7.)),14.)*exp(-d*.0012)+.45*far; float Fh=.02+.98*pow(1.-max(dot(H,V),0.),5.), low=smoothstep(.30,.05,dl); col+=min(uSunC*p*Fh*sp/(4.*max(V.y,.035)*1.6),mix(vec3(2.6,2.3,1.75),vec3(2.1,.86,.27),low))*mix(.45,1.,calmK); }
        // 물가의 옅은 거품과 물띠
        float wf=texture2D(uN,vW.xz*.11+vec2(uT*.012,-uT*.009)).b, ed=smoothstep(.16,.0,abs(dp-.10-.07*sin(uT*.5+st*30.)))*smoothstep(.45,.7,wf); float cap=smoothstep(.74,.90,texture2D(uN,vW.xz*.013+uT*.0045).r*.5+texture2D(uN,vW.xz*vec2(.055,.16)+uT*.007).g*.3+texture2D(uN,vW.xz*.45).b*.2)*exp(-d*.0016)*.16*smoothstep(4.,9.,dp); col=mix(col,vec3(.72,.74,.70)*(uHor*.55+uZen*.75+uSunC*(.20*dl+.03)+vec3(.01,.012,.018)*uNight),clamp(ed*.5*exp(-d*.0016)+cap,0.,1.));
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.mesh.scale.setScalar(30000); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
  }
  render(renderer, cam) {
    const y = U.uTide.value, px = U.uPx.value, fog = U.uFog.value; this.mesh.position.set(cam.position.x, y, cam.position.z); this.mesh.updateMatrixWorld(); this.aim(cam, y);
    U.uPx.value = px * 1.6; U.uFog.value = 0; this.draw(renderer); U.uPx.value = px; U.uFog.value = fog;
  }
}
