import * as THREE from 'three';
import { U, HEAD } from './look.js';
// 물: 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 번지게 읽는다(성산일출봉 페이지의 바다를 가져와 고침).
// 잔잔한 하구라 물결이 작고, 흙탕물이라 바닥이 비치지 않는다. 물이 닿는 자리는 땅과 같은 높이 자료로 화소마다 정한다.
export const WAKE = 4;
export class Water {
  constructor(scene, hidden) {
    this.scene = scene; this.hidden = hidden; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4(); this.wakes = Array.from({ length: WAKE }, () => new THREE.Vector4(0, 0, 0, 0));
    const uniforms = { ...U, uM: { value: this.rt.texture }, uTM: { value: this.mat }, uBoat: { value: this.wakes } };
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, vertexShader: 'uniform mat4 uTM; varying vec4 vS; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vS=uTM*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM; uniform vec4 uBoat[${WAKE}];\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0091+vec2(uT*.0028,uT*.0011)).xy-.5, b=texture2D(uWN,p.yx*.033+vec2(-uT*.0066,uT*.0043)).yx-.5, c=texture2D(uWN,p*.137+vec2(uT*.018,-uT*.012)).xy-.5, e=texture2D(uWN,p.yx*.53+vec2(uT*.041,uT*.033)).yx-.5, f=texture2D(uWN,p*1.9+vec2(-uT*.08,uT*.06)).xy-.5;
        return a*.18+b*.30+c*.34*exp(-d*.0022)+e*.30*exp(-d*.010)+f*.20*exp(-d*.05); }
      void main(){ float bed; if(!under(vW.xz,bed)) discard; float dp=uTide-bed; vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 p=vW.xz; float bay=smoothstep(-300.,-2600.,-p.y)*.0+smoothstep(700.,3200.,p.y);
        // 바람이 스치는 자리와 잔잔한 자리가 띠처럼 갈린다
        float wn=texture2D(uN,mat2(.9,.43,-.43,.9)*p*vec2(.0021,.0052)+vec2(uT*.0015,0.)).r, wm=texture2D(uN,mat2(.8,-.6,.6,.8)*p*.0113-uT*.002).g, ruf=mix(.35,1.,smoothstep(.38,.62,wn*.6+wm*.4))*(1.+.9*bay)*mix(.45,1.,smoothstep(.1,1.3,dp)); vec2 s=slope(p,d)*ruf; float foam=0.;
        for(int i=0;i<${WAKE};i++){ vec4 b=uBoat[i]; float sp=length(b.zw); if(sp<.05) continue; vec2 f=b.zw/sp, r=p-b.xy; float al=-dot(r,f), ac=dot(r,vec2(-f.y,f.x)); if(al<-9.||al>260.||abs(ac)>90.) continue; float ab=abs(ac), arm=ab-1.4-max(0.,al+6.)*.30, fade=exp(-max(al,0.)*.011)*smoothstep(-8.,2.,al); float wv=exp(-arm*arm/(1.+.02*max(al,0.)))*fade; s+=(vec2(-f.y,f.x)*sign(ac)*.55-f*.35)*wv*sin(arm*2.2+al*.35-uT*2.)*.9; float in_=smoothstep(.6,-1.5,arm)*fade; s+=vec2(sin(al*1.1-uT*2.2+ac*.4),cos(ac*1.7+al*.3))*.10*in_; float n=texture2D(uN,p*.33+uT*.02).r; foam+=smoothstep(.56,.98,n+.30*exp(-max(al-5.,0.)*.05))*smoothstep(1.7,.4,ab-.012*max(al,0.))*smoothstep(5.,7.,al)*exp(-max(al-6.,0.)*.045)*.55+wv*smoothstep(.55,.8,n)*.45*exp(-max(al,0.)*.03); }
        vec3 n=normalize(vec3(s.x*.30,1.,s.y*.30)); float c=clamp(dot(n,V),0.,1.), F=.02+.90*pow(1.-c,4.3); F*=mix(.86,1.,max(uNight,uLow));
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<6;i++){ float k=(float(i)-2.5+jit*.9)/2.5; vec2 o=vec2(side*.030*(1.-.6*far), along*.16*(1.-.5*far)+k*(.006+.022*far)*ruf); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.3+far*.7).rgb,vec3(2.2))*g; w+=g; } R/=w;
        // 물빛: 강은 청록빛 흙탕물, 얕은 곳은 갯벌 빛
        float dl=max(uSun.y,0.); vec3 lt=uZen*1.15+uHor*.75+uSunC*.24*dl+vec3(.012,.018,.034)*uNight; float plume=texture2D(uN,p*.0011+uT*.0004).r*.6+texture2D(uN,mat2(.8,.6,-.6,.8)*p*.0047).g*.4; vec3 deep=mix(vec3(.070,.110,.100),vec3(.112,.122,.098),smoothstep(.35,.65,plume)); deep=mix(deep,vec3(.045,.098,.108),bay*.7); vec3 body=mix(vec3(.140,.122,.098),deep,smoothstep(.0,.9,dp))*lt;
        vec3 col=mix(body,R,F);
        if(uSun.y>-.02&&uSunC.r>.001){ vec3 H=normalize(vec3(0.,1e-3,0.)+V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 need=-H.xz/max(H.y,.02); float sg=(.0020+.0024*smoothstep(.02,.5,dl))*(.5+.8*ruf); vec2 e=need+s*.22*(1.-.4*far); float pr=exp(-dot(e,e)/(2.*sg))/(6.283*sg); float sp=.40+1.7*pow(texture2D(uN,p*.41+uT*.05).r,3.)*exp(-d*.004)+1.3*pow(h21(floor(p*.7)+floor(uT*7.)),14.)*exp(-d*.0012)+.40*far; float Fh=.02+.98*pow(1.-clamp(dot(H,V),0.,1.),5.); float gn=clamp((texture2D(uN,mat2(.82,.57,-.57,.82)*p*vec2(.61,1.13)+uT*.05).r*.34+texture2D(uN,mat2(.35,.94,-.94,.35)*p*2.3-uT*.11).g*.36+texture2D(uN,p*5.3+uT*.19).b*.30-.5)*3.4+.5,0.,1.), gk=smoothstep(500.,30.,d)*(1.-uLow); vec3 G0=uSunC*pr*Fh*sp/(4.*max(V.y,.05)*1.6), G=min(G0,mix(vec3(1.15,1.10,1.0),vec3(2.7,1.35,.52),uLow)); float I=1.-exp(-G0.r*.45); col+=mix(G*mix(.75,1.,uLow),G*.10+vec3(1.0,.97,.90)*smoothstep(1.06-.46*I,1.30-.46*I,gn)*I,gk); }
        float lap=smoothstep(.10,.02,dp)*smoothstep(.45,.7,texture2D(uN,p*.37+uT*.01).r)*smoothstep(500.,60.,d)*.16; col=mix(col,vec3(.62,.62,.57)*(uHor*.55+uZen*.75+uSunC*(.20*dl+.045)+vec3(.010,.014,.024)*uNight*2.),clamp(foam+lap,0.,.85));
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.mesh.scale.setScalar(60000); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  render(renderer, cam) {
    this.k = (this.k || 0) + 1; this.mesh.position.set(cam.position.x, U.uTide.value, cam.position.z); if (this.k % 2 === 0 && !this.now) return;      // 비친 모습은 한 장 걸러 그린다
    const y0 = U.uTide.value; this.mesh.position.set(cam.position.x, y0, cam.position.z); this.mesh.updateMatrixWorld();
    const v = this.cam, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), rot = new THREE.Matrix4().extractRotation(cam.matrixWorld), look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot), py = 2 * y0 - p.y;
    v.position.set(p.x, py, p.z); v.up.set(up.x, -up.y, up.z); v.lookAt(p.x + look.x, py - look.y, p.z + look.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    this.mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y0 - .02).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, Q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(Q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const vis = this.hidden.map(o => o.visible); this.hidden.forEach(o => o.visible = false); this.mesh.visible = false; const old = renderer.getRenderTarget(); U.uMir.value = 1;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, v); renderer.setRenderTarget(old); renderer.shadowMap.needsUpdate = false; U.uMir.value = 0;
    this.hidden.forEach((o, i) => o.visible = vis[i]); this.mesh.visible = true;
  }
}
