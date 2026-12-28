import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { Mirror, SURFACE } from '../../../../shared/mirror.js';
import { SURF, FOAM, surfGrid } from './shore.js';
// 바다: 장면을 수면에 뒤집어 그린 뒤, 물결 기울기만큼 위아래로 번지게 읽는다
export class Sea extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden);
    const uniforms = { ...U, ...this.uniforms, uSunC: { value: new THREE.Vector3() } }; this.u = uniforms;
    const g = new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2);
    // 물의 빛깔과 반사. 파도가 치는 물가는 같은 식에 물마루의 기울기, 얕은 물빛, 거품을 더한다
    const water = ({ pars = '', tilt = '', shallow = '', foam = '', alpha = '1.' } = {}) => `varying vec4 vS; varying vec3 vW; uniform sampler2D uM; uniform vec3 uSunC;\n${HEAD}${pars}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0061+vec2(uT*.0021,uT*.0013)).xy-.5, b=texture2D(uWN,p.yx*.0213+vec2(-uT*.0052,uT*.0037)).yx-.5, c=texture2D(uWN,p*.083+vec2(uT*.014,-uT*.011)).xy-.5, e=texture2D(uWN,p.yx*.31+vec2(uT*.031,uT*.027)).yx-.5;
        return (a*.55+b*.75+c*.60*exp(-d*.0016)+e*.42*exp(-d*.012)); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=slope(vW.xz,d), r2=vec2(0.); if(uFly>0.&&d<120.){ vec2 p=vW.xz; r2=(texture2D(uWN,p*.41+vec2(uT*.05,uT*.03)).xy-.5)*.50*exp(-d*.03)+(texture2D(uWN,p.yx*1.13+vec2(-uT*.09,uT*.07)).yx-.5)*.55*exp(-d*.08)+(texture2D(uWN,p*2.9+vec2(uT*.16,-uT*.12)).xy-.5)*.50*exp(-d*.24); s+=r2; } float calm=.30; ${tilt} vec3 n=normalize(vec3(s.x*calm,1.,s.y*calm));
        float c=max(dot(n,V),0.), F=.02+.86*pow(1.-c,4.6); F*=mix(mix(1.,.80,uNight),mix(.62,.92,uNight),smoothstep(100.,1800.,d));
        // 화면에서 위아래 방향의 기울기가 반사를 길게 늘인다
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<9;i++){ float k=(float(i)-4.+jit*.9)/4.; vec2 o=vec2(side*.030*(1.-.6*far), along*.20*(1.-.55*far)+k*(.010+.050*far)); float g=exp(-k*k*1.6); vec2 q=uv+o; q.y=clamp(q.y,.002,.998); q.x=clamp(q.x,.002,.998); R+=min(textureLod(uM,q,.6+far*.9).rgb,vec3(5.))*g; w+=g; } R/=w;
        float day=clamp(uSunC.g*.25+.02,0.,1.); vec3 deep=vec3(.006,.058,.098)*(uZen*1.6+uHor*.5+uSunC*.13*max(uSun.y,0.))+vec3(.0008,.0016,.003);
        deep+=vec3(.010,.050,.048)*smoothstep(.03,.12,s.x*.5+s.y*.5)*uSunC*.18*max(uSun.y,0.);
        if(uFly>0.) deep*=1.+clamp(dot(r2,normalize(uSun.xz+vec2(.001)))*2.2,-.45,.7);
        ${shallow} vec3 col=mix(deep,R,F); vec3 H=normalize(V+uSun); float nh=max(dot(normalize(vec3(s.x*.42,1.,s.y*.42)),H),0.); col+=uSunC*(pow(nh,700.)*2.2+pow(nh,90.)*.05)*smoothstep(-.01,.05,uSun.y);
        ${foam} gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),${alpha}); }`;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE, fragmentShader: water(), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 24 })); this.mesh.scale.setScalar(26000); this.mesh.frustumCulled = false; scene.add(this.mesh);
    // 광안리 물가: 밀려와 부서지는 파도
    this.surf = new THREE.Mesh(surfGrid(), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12,
      vertexShader: `uniform float uT; uniform mat4 uTM; attribute vec4 aE; varying vec4 vS,vE; varying vec3 vW; varying float vSl; ${SURF} void main(){ float h=sfH(aE.x,aE.y); vSl=(sfH(aE.x+.3,aE.y)-sfH(aE.x-.3,aE.y))/.6; vE=aE; vec4 w=modelMatrix*vec4(position,1.); w.y+=h+.03; vW=w.xyz; vS=uTM*w; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: water({ pars: 'varying vec4 vE; varying float vSl;\n' + SURF + FOAM, tilt: 's+=-vE.zw*vSl*2.6;',
        shallow: 'float sh=smoothstep(-80.,-3.,vE.x); vec3 lit0=uZen*1.1+uHor*.75+uSunC*.26*max(uSun.y,0.); deep=mix(deep,lit0*mix(vec3(.030,.105,.100),vec3(.20,.215,.165),smoothstep(-16.,0.,vE.x)),sh*.86); deep+=lit0*vec3(.03,.14,.11)*clamp(vSl*vSl*3.,0.,.5); F*=mix(1.,.72,sh);',
        foam: `vec2 q=sfX(vE.x,vE.y); q.x+=1.5*(sfTex(vW.xz*.6+q.y*7.)-.5); float amp=sfK(q.y,vE.y), t0=texture2D(uWN,vW.xz*.052+vec2(uT*.006,0.)).x, t1=sfTex(vW.xz+vec2(-uT*.06,uT*.04)), t2=texture2D(uN,mat2(.6,.8,-.8,.6)*vW.xz*.93+uT*.03).g, tx=t1*.6+t2*.4, brk=smoothstep(-31.,-20.,vE.x+6.*(amp-.8)+4.*(t0-.5));
          vec2 sq=vec2(vE.y,vE.x+uT*1.2); float s1=texture2D(uN,sq*vec2(.19,.037)+q.y*.31).r, s2=texture2D(uN,sq*vec2(.63,.083)+q.y*.17).g, st=s1*.55+s2*.45, gap=sfTex(vec2(vE.y*.34,q.y*9.)), bk=smoothstep(.36,.64,gap+.22*(amp-.7)+.10*(t1-.5));
          float crest=smoothstep(mix(.55,1.5,bk),.1,abs(q.x+.15))*mix(.30,1.,bk)*smoothstep(mix(.44,.34,bk),mix(.62,.52,bk),st*.45+t1*.35+gap*.2+.10*amp-.04), roll=mix(.25,1.,bk)*smoothstep(-1.6,-.1,q.x)*smoothstep(mix(3.,9.5,bk),.3,q.x)*smoothstep(.52,.67,st*.55+t1*.45+.13*smoothstep(6.,0.,q.x)+.10*(gap-.5));
          float shade=mix(.34,1.,smoothstep(.38,.62,st*.6+t2*.4))*mix(.84,1.,bk)*mix(1.,.62,smoothstep(-.35,-1.2,q.x))*mix(1.,.80,smoothstep(1.,6.,q.x)); col*=1.-.34*brk*smoothstep(-2.6,-.7,q.x)*smoothstep(.3,-.6,q.x);
          float net=smoothstep(.075,.015,abs(t1-.5+.18*(t2-.5)))*smoothstep(-26.,-7.,vE.x)*.55; float fo=clamp(brk*(crest+roll*.75)+net*brk,0.,1.)*smoothstep(1600.,500.,d); float rim=vE.x+3.2*(t1-.5); fo*=smoothstep(.4,-3.,rim); col=mix(col,(uZen*.55+uHor*.75+uSunC*.27*max(uSun.y+.12,0.))*.72*shade+vec3(.42,.30,.20)*uLamp*.10,fo*.92);`,
        alpha: 'clamp(max(smoothstep(-84.,-58.,vE.x)*smoothstep(1700.,900.,d),fo),0.,1.)*smoothstep(.2,-4.2,rim)' }) })); this.surf.frustumCulled = false; this.surf.renderOrder = 1; scene.add(this.surf); this.hidden = [...hidden, this.surf];
  }
  render(renderer, cam) {
    const px = U.uPx.value; this.aim(cam); U.uPx.value = px * 1.6; this.draw(renderer, { shadow: 'keep' }); U.uPx.value = px;
  }
}
