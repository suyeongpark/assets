import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { YW } from './geo.js';
import { Mirror, SURFACE } from '../../../../shared/mirror.js';
// 한강과 샛강(잠실 롯데월드타워 페이지의 호수를 넓은 강물로 고쳤다): 장면을 수면에 뒤집어 그린 뒤 물결의 기울기만큼 번지게 읽는다
export class River extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden); const uniforms = { ...U, ...this.uniforms }; this.on = false;
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE,
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM;\n${HEAD}
      // 크기와 방향이 서로 다른 물결 다섯을 돌려 가며 겹친다. 되풀이되는 무늬가 보이지 않게 넓은 얼룩으로 세기를 바꾼다
      vec2 wv(vec2 p, float a, float k, vec2 v){ float c=cos(a), s=sin(a); mat2 m=mat2(c,s,-s,c); return ((texture2D(uWN,m*p*k+v*uT).xy-.5)*m); }
      vec2 slope(vec2 p, float d){ float g=texture2D(uN,p*.00071+uT*.0002).r*.6+texture2D(uN,p.yx*.0019-uT*.0003).g*.5; return (wv(p,.3,.0043,vec2(.0010,.0007))*.42+wv(p,1.45,.0117,vec2(-.0021,.0016))*.45+wv(p,2.6,.0371,vec2(.0052,-.0040))*.55*exp(-d*.0009)+wv(p,.95,.109,vec2(.012,.010))*.62*exp(-d*.0035)+wv(p,2.1,.33,vec2(-.024,.021))*.45*exp(-d*.012))*(.35+1.25*smoothstep(.30,.80,g)); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=slope(vW.xz,d); vec3 n=normalize(vec3(s.x*.30,1.,s.y*.30));
        float c=max(dot(n,V),0.), F=.025+.86*pow(1.-c,4.2);
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<7;i++){ float k=(float(i)-3.+jit*.9)/3.; vec2 o=vec2(side*.030*(1.-.5*far), along*.15*(1.-.5*far)+k*(.007+.030*far)); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.5+far*1.2).rgb,vec3(5.))*g; w+=g; } R/=w;
        vec3 deep=vec3(.020,.052,.046)*(uZen*1.4+uHor*.6+uSunC*.12*max(uSun.y,0.))+vec3(.0010,.0016,.0020); deep*=.75+.5*texture2D(uN,vW.xz*.0021).g;
        vec3 col=mix(deep,R,F); vec3 H=normalize(V+uSun); float nh=max(dot(normalize(vec3(s.x*.40,1.,s.y*.40)),H),0.); col+=uSunC*(pow(nh,600.)*1.4+pow(nh,80.)*.035)*smoothstep(-.01,.05,uSun.y);
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.mesh.scale.setScalar(16000); this.mesh.position.y = YW; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
  }
  render(renderer, cam) { const px = U.uPx.value; this.aim(cam, YW, .3); U.uPx.value = px * 1.6; this.draw(renderer, { shadow: 'keep' }); U.uPx.value = px; }
}
