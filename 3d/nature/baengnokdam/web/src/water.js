import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { Mirror, SURFACE } from '../../../../shared/mirror.js';
// 호수: 장면을 수면에 뒤집어 그린 뒤 잔물결만큼 번지게 읽는다. 바닥 높이를 알고 있어 물 높이를 바꾸면 물가가 저절로 옮겨 간다. (성산일출봉의 sea.js를 고쳐 씀)
export class Lake extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden); this.n = 0; this.box = new THREE.Box3(new THREE.Vector3(-125, 1836, -145), new THREE.Vector3(105, 1843, 125)); this.fr = new THREE.Frustum();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(230, 270).rotateX(-Math.PI / 2).translate(-10, 0, -10), new THREE.ShaderMaterial({ uniforms: { ...U, ...this.uniforms }, polygonOffset: true, polygonOffsetFactor: -1, vertexShader: SURFACE,
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM;\n${HEAD}
      void main(){ vec2 b=vec2((vW.x+130.)/240.,(-vW.z+130.)/280.); if(b.x<0.||b.x>1.||b.y<0.||b.y>1.) discard; float bed=1835.+texture2D(uBed,b).r*12.75+(texture2D(uN,vW.xz*.09).r-.5)*.16, dep=uLevel-bed; if(dep<0.||bed>1843.) discard;
        vec3 V=cameraPosition-vW; float d=length(V); V/=d; float gust=texture2D(uN,vW.xz*.0065+uT*.006).r; vec2 s=(texture2D(uWN,vW.xz*.031+uT*vec2(.008,.005)).xy-.5)*.55+(texture2D(uWN,vW.zx*.11-uT*vec2(.017,.012)).yx-.5)*.42*exp(-d*.006)+(texture2D(uWN,vW.xz*.43+uT*vec2(.05,.03)).xy-.5)*.25*exp(-d*.03); s*=(.10+.9*smoothstep(.35,.65,gust))*smoothstep(0.,.5,dep)*(1.-uSnow);
        vec3 n=normalize(vec3(s.x*.20,1.,s.y*.20)); float c=max(dot(n,V),0.), F=.025+.95*pow(1.-c,4.2);
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float al=dot(s,to), si=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., j=h21(floor(gl_FragCoord.xy))-.5; for(int i=0;i<5;i++){ float k=(float(i)-2.+j)/2.; vec2 q=clamp(uv+vec2(si*.030,al*.12+k*.006*(.3+gust)),.002,.998); float g=exp(-k*k*1.4); R+=min(textureLod(uM,q,.7).rgb,vec3(2.))*g; w+=g; } R/=w;
        float dl=max(uSun.y,0.); vec3 li=uZen*1.3+uHor*.55+uSunC*.20*dl+vec3(.004,.006,.010)*uNight; vec3 nsky=vec3(.018,.026,.050)*uNight; vec3 deep=mix(vec3(.030,.052,.044),vec3(.010,.046,.042),smoothstep(1839.,1841.,uLevel)), shal=vec3(.155,.125,.080); vec3 body=mix(shal,deep,1.-exp(-dep*1.35))*li; body=mix(body,vec3(.10,.075,.055)*li,smoothstep(.22,.0,dep)*.8); vec3 col=mix(body,R,F*smoothstep(0.,.12,dep))+nsky*(.55+.45*F)*smoothstep(0.,.3,dep);
        if(uSunC.r>.001){ vec3 H=normalize(V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 e=-H.xz/max(H.y,.02)+s*.36; float sg=.0016; float p=exp(-dot(e,e)/(2.*sg))/(6.283*sg); col+=min(uSunC*p*(.02+.98*pow(1.-max(dot(H,V),0.),5.))*(.3+1.6*pow(texture2D(uN,vW.xz*.7+uT*.06).r,3.))/(4.*max(V.y,.05)*1.6),vec3(3.5,3.,2.4)); }
        // 겨울: 얼음 위에 눈이 바람에 쓸려 얹힌다
        if(uSnow>.01){ float q=texture2D(uN,vW.xz*vec2(.013,.021)).r*.6+texture2D(uN,vW.xz*.071).g*.4, k=smoothstep(.36,.47,q); vec3 ice=mix(vec3(.16,.21,.25)*li*1.6+R*.25,vec3(.80,.85,.92)*(uZen*1.1+uHor*.75+uSunC*.30*dl+vec3(.012,.016,.028)*uNight),k); float cr=smoothstep(.485,.5,texture2D(uN,vW.xz*.017+.3).b)*smoothstep(.515,.5,texture2D(uN,vW.xz*.017+.3).b); ice=mix(ice,vec3(.7)*li,cr*(1.-k)*.6); col=mix(col,ice,uSnow); }
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  render(renderer, cam) {
    const y0 = U.uLevel.value, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld); this.mesh.position.y = y0; this.mesh.updateMatrixWorld(); const seen = this.fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsBox(this.box) && p.length() < 9000 && p.y > y0; this.mesh.visible = seen; if (!seen || U.uSnow.value > .98 && p.distanceTo(this.mesh.position) > 2500) return;
    if (++this.n % (p.distanceTo(this.mesh.position) > 320 ? 4 : 2) && this.n > 4) return;      // 비친 모습은 몇 장에 한 번만 새로 그린다. 읽는 자리도 그때 것을 쓰므로 어긋나 보이지 않는다
    this.aim(cam, y0, -.1); this.draw(renderer);
  }
}
