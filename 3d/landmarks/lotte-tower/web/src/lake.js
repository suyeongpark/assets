import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { YW } from './geo.js';
import { Mirror, SURFACE } from '../../../../shared/mirror.js';
// 석촌호수와 한강: 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 번지게 읽는다 (광안대교 페이지의 바다를 잔잔한 물로 고침)
export class Lake extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden);
    const uniforms = { ...U, ...this.uniforms, uSunC: { value: new THREE.Vector3() } }; this.u = uniforms;
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE,
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM; uniform vec3 uSunC;\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0061+vec2(uT*.0014,uT*.0009)).xy-.5, b=texture2D(uWN,p.yx*.0213+vec2(-uT*.0036,uT*.0026)).yx-.5, c=texture2D(uWN,p*.083+vec2(uT*.010,-uT*.008)).xy-.5, e=texture2D(uWN,p.yx*.31+vec2(uT*.022,uT*.019)).yx-.5;
        return (a*.35+b*.5+c*.55*exp(-d*.0016)+e*.45*exp(-d*.010))*(.55+.9*texture2D(uN,p*.0035+uT*.0004).r); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=slope(vW.xz,d); vec3 n=normalize(vec3(s.x*.22,1.,s.y*.22));
        float c=max(dot(n,V),0.), F=.025+.86*pow(1.-c,4.2);
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<7;i++){ float k=(float(i)-3.+jit*.9)/3.; vec2 o=vec2(side*.022*(1.-.6*far), along*.13*(1.-.55*far)+k*(.006+.034*far)); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.4+far*.9).rgb,vec3(5.))*g; w+=g; } R/=w;
        vec3 deep=vec3(.010,.052,.046)*(uZen*1.5+uHor*.5+uSunC*.13*max(uSun.y,0.))+vec3(.0010,.0016,.0018); deep*=.8+.5*texture2D(uN,vW.xz*.004).g;
        vec3 col=mix(deep,R,F); vec3 H=normalize(V+uSun); float nh=max(dot(normalize(vec3(s.x*.34,1.,s.y*.34)),H),0.); col+=uSunC*(pow(nh,700.)*1.8+pow(nh,90.)*.04)*smoothstep(-.01,.05,uSun.y);
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.mesh.scale.setScalar(16000); this.mesh.position.y = YW; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
  }
  render(renderer, cam) {
    const px = U.uPx.value; this.aim(cam, YW); U.uPx.value = px * 1.6; this.draw(renderer, { shadow: 'keep' }); U.uPx.value = px;
  }
}
