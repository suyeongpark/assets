import * as THREE from 'three';
import { U, HEAD } from './look.js';
// 바다(성산일출봉 화면의 것을 고쳐 썼다): 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 번지게 읽는다.
// 얕은 물은 깊이와 해조류에 따라 색이 다르고, 물가의 거품, 부서지는 물마루, 배가 지나간 자국을 얹는다. 물속에서는 아래에서 올려다본 수면이 된다.
export class Sea {
  constructor(scene, hidden, isl) {
    this.scene = scene; this.hidden = [...hidden, ...isl.solid]; this.mirror = isl.mirror; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4();
    this.boats = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)); const uniforms = { ...U, uM: { value: this.rt.texture }, uTM: { value: this.mat }, uB: { value: this.boats }, uAt: { value: new THREE.Vector2() } };
    // 카메라 둘레에서 촘촘하고 멀수록 성긴 동심원 그물
    const A = 288, R = 250, p = new Float32Array((A * R + 1) * 3), ix = []; for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const q = 1.2 * (Math.pow(1.0447, r) - 1) * 1.02 + .6 + r * .35, t = (a + (r % 2) * .5) / A * Math.PI * 2, i = (r * A + a) * 3; p[i] = Math.cos(t) * q; p[i + 2] = Math.sin(t) * q; }
    for (let r = 0; r < R - 1; r++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, i = r * A + a, j = r * A + b; ix.push(i, j, i + A, j, j + A, i + A); } for (let a = 0; a < A; a++) ix.push(A * R, (a + 1) % A, a);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, vertexShader: `uniform mat4 uTM; uniform vec2 uAt; varying vec4 vS; varying vec3 vW; varying float vH;\n${HEAD}
      void main(){ vec3 w=vec3(position.x+uAt.x,0.,position.z+uAt.y); vS=uTM*vec4(w,1.); float d=length(position.xz), sd=shoreD(w.xz); vH=waveH(w.xz); w.y=vH*uWave*calmIn(sd)*exp(-d*d/3.2e6)-d*d*1.0e-8; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec4 vS; varying vec3 vW; varying float vH; uniform sampler2D uM; uniform vec4 uB[4];\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0047+vec2(uT*.0018,uT*.0011)).xy-.5, b=texture2D(uWN,p.yx*.0173+vec2(-uT*.0046,uT*.0033)).yx-.5, c=texture2D(uWN,p*.071+vec2(uT*.013,-uT*.010)).xy-.5, e=texture2D(uWN,p.yx*.29+vec2(uT*.031,uT*.027)).yx-.5, f=texture2D(uWN,p*1.07+vec2(-uT*.06,uT*.05)).xy-.5;
        return a*.55+b*.80+c*.62*exp(-d*.0011)+e*.42*exp(-d*.008)+f*.24*exp(-d*.04); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec4 sx=seaAt(vW.xz); float sd=(128.-sx.r*255.)/1.5, dep=sx.g*42.5; vec2 s=slope(vW.xz,d); float cl=calmIn(sd), h0; vec3 wg=waveG(vW.xz); h0=wg.x; vec2 gw=wg.yz*uWave*cl*exp(-d*.0008);
        float dl=max(uSun.y,0.);
        if(uUnder>.5){ // 물속에서 올려다본 수면: 위쪽 둥근 창으로만 하늘이 보이고 바깥은 물빛을 되비춘다
          vec3 n=normalize(vec3(-(s.x*.42+gw.x*1.1),1.,-(s.y*.42+gw.y*1.1))); float c=dot(-V,n); float win=smoothstep(.60,.72,c); vec3 sk=mix(uHor,uZen,.45)*1.5+uSunC*pow(max(dot(normalize(-V+n*.35),normalize(uSun+vec3(0.,.35,0.))),0.),90.)*2.2; vec3 col=mix(waterCol(reflect(-V,vec3(0.,-1.,0.)))*1.25,sk,win*.85); col*=.8+.5*texture2D(uN,vW.xz*.09+uT*.02).r; gl_FragColor=vec4(hazed(col,vW),1.); return; }
        // 밀려드는 물마루: 물가와 나란한 줄이 다가와 부서진다
        float wn=texture2D(uN,vW.xz*.0043).r, wm=texture2D(uN,vW.xz*.021+uT*.004).g, wf=texture2D(uN,vW.xz*.11+vec2(uT*.012,-uT*.009),.8).b, wx=texture2D(uN,vW.xz*.47-uT*.011,1.4).r; float ph=sd/19.+uT*.135+wn*3.2, cr=fract(ph), id=floor(ph); float expo=smoothstep(-.4,.6,texture2D(uN,vW.xz*.0021+.3).g-.35+.5*uStorm); float amp=mix(.12,1.1,uStorm)*smoothstep(.30,.62,wm)*smoothstep(.42,.66,texture2D(uN,vW.xz*.0061+id*.37).g*.6+wm*.4+.10)*expo;
        // 방향과 크기가 다른 세 무늬를 겹쳐 되풀이되는 격자가 보이지 않게 한다
        float cn=texture2D(uN,mat2(.80,.60,-.60,.80)*vW.xz*.0137+uT*.0045).r*.36+texture2D(uN,mat2(.31,-.95,.95,.31)*vW.xz*.0331-uT*.006).g*.34+texture2D(uN,mat2(.97,.24,-.24,.97)*vW.xz*.0873+uT*vec2(.011,-.007)).b*.30;
        float crest=smoothstep(.0,.05,cr)*smoothstep(.34,.05,cr)*amp*smoothstep(66.,30.,sd)*smoothstep(-6.,3.,sd); s*=1.+1.1*crest;
        float calm=.27+.16*uStorm; vec3 n=normalize(vec3(-s.x*calm-gw.x,1.,-s.y*calm-gw.y)); float c=clamp(dot(n,V),0.,1.), F=.02+.88*pow(1.-c,4.6); F*=mix(.72,.94,max(uNight,uLow))*mix(1.,.88,smoothstep(100.,1800.,d));
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz), q0=s+gw*2.2; float along=dot(q0,to), side=dot(q0,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<5;i++){ float k=(float(i)-2.+jit*.9)/2.; vec2 o=vec2(side*.030*(1.-.6*far), along*.18*(1.-.55*far)+k*(.012+.045*far)*(1.+uStorm)); float g=exp(-k*k*1.6); vec2 q=uv+o; q=clamp(q,.002,.998); R+=min(textureLod(uM,q,.6+far*1.0).rgb,vec3(1.6))*g; w+=g; } R/=w;
        // 물빛: 깊은 남색, 얕은 청록, 바닥의 해조류와 바위로 얼룩진 짙은 녹갈색
        vec3 L=uZen*1.3+uHor*.55+uSunC*.20*dl; vec3 deep=vec3(.006,.046,.090)*L+vec3(.0010,.0020,.0036), shal=vec3(.018,.150,.150)*L, lit=vec3(.085,.290,.255)*L;
        vec2 rp=vW.xz+q0*dep*.8; float w1=texture2D(uN,rp*.031).r, w2=texture2D(uN,rp*.107+.3).g, w3=texture2D(uN,rp*.36).b, wd=clamp(smoothstep(.40,.62,w1*.42+w2*.36+w3*.22+.40*(seaAt(rp).b-.45)),0.,1.); vec3 bot=mix(lit,vec3(.018,.050,.034)*L,wd*.90); bot=mix(vec3(.12,.125,.095)*L*(.6+.8*w3),bot,smoothstep(.3,2.6,dep));
        float vis=exp(-dep*.155/max(V.y*.6+.4,.3)); vec3 body=mix(mix(shal,deep,smoothstep(3.,17.,dep)),bot,vis*(1.-.45*uStorm)); body*=mix(1.,.86+.28*w1,smoothstep(20.,4.,dep)); body+=lit*crest*.8+shal*smoothstep(.2,1.,h0)*uWave*cl*.42*smoothstep(.36,.66,cn)*exp(-d*.0022); body=mix(body,vec3(dot(body,vec3(.3,.5,.2)))*vec3(.82,1.02,1.),uStorm*.45);
        vec3 col=mix(body,R,F);
        // 해의 반짝임: 거울처럼 비추는 데 필요한 기울기가 물결에 얼마나 흔한가
        if(uSun.y>-.02&&uSunC.r>.001){ vec3 H=normalize(V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 need=-H.xz/max(H.y,.02); float sg=.0042+.0030*smoothstep(.02,.5,dl); vec2 e=need-gw+s*(.30*(1.-.5*far)); float p=exp(-dot(e,e)/(2.*sg))/(6.283*sg); float sp=.35+1.9*pow(texture2D(uN,vW.xz*vec2(.31,.31)+uT*.05).r,3.)*exp(-d*.004)+1.6*pow(h21(floor(vW.xz*.6)+floor(uT*7.)),14.)*exp(-d*.0012)+.45*far; float Fh=.02+.98*pow(1.-max(dot(H,V),0.),5.); col+=min(uSunC*p*Fh*sp/(4.*max(V.y,.035)*1.6),mix(vec3(5.,4.6,4.),vec3(2.9,1.5,.62),uLow)); }
        // 거품: 바위 밑의 흰 물, 부서지는 물마루, 물러가며 남는 그물 무늬, 거친 날의 흰 물결머리
        float lace=smoothstep(.50,.80,wf*.55+wx*.45+.05); float ew=(3.+9.*smoothstep(.35,.75,wm))*(1.+1.9*uStorm*expo); float edge=smoothstep(ew,.3,sd+2.*sin(uT*.55+wn*22.)+4.*(wm-.5))*(.30+.70*lace); float wash=smoothstep(40.,6.,sd)*smoothstep(.62,.05,cr)*amp*lace*.6; float brk=crest*smoothstep(.36,.60,wf*.6+wx*.5)*1.15; float far2=smoothstep(3200.,1200.,d);
        float fr=mix(cn,wf*.55+wx*.45,exp(-d*.004)); float cap=smoothstep(.60,.76,cn+.05*h0)*(.35+.65*smoothstep(.35,.65,fr))*exp(-d*.0024)*.30*smoothstep(80.,200.,sd); float hc=h0+(cn-.5)*1.5+(fr-.5)*.7; cap=max(cap,uStorm*exp(-d*.0010)*(smoothstep(.50,1.05,hc)*.85+smoothstep(.10,.7,hc)*smoothstep(.45,.70,fr)*.35));
        float wk=0., aer=0.; for(int i=0;i<4;i++){ vec2 q=vW.xz-uB[i].xy, dr=uB[i].zw; float k=length(dr); if(k<.01) continue; float t=-dot(q,dr)/k, x=abs(q.x*dr.y-q.y*dr.x)/k; if(t<-26.||t>420.||x>150.) continue; float cw=2.4+max(t,0.)*.035, tail=smoothstep(-24.,-14.,t)*exp(-max(t,0.)/130.); aer=max(aer,smoothstep(cw*1.5,cw*.3,x)*tail*k); wk=max(wk,(smoothstep(cw,cw*.35,x)*(.25+.75*lace)+smoothstep(2.6+t*.02,.2,abs(x-3.2-max(t+18.,0.)*.30))*smoothstep(.45,.7,wf*.6+wx*.4)*.7*exp(-max(t,0.)/70.))*tail*k); }
        col=mix(col,lit*1.35,aer*.55); float foam=clamp(max(max(edge,brk+wash)*mix(.55,1.,far2)+cap,wk),0.,1.)*step(-14.,sd); vec3 fc=vec3(.80,.86,.88)*(uHor*.55+uZen*.75+uSunC*(.20*dl+.045)+vec3(.010,.014,.024)*uNight*2.); col=mix(col,fc,foam*.88); col+=vec3(1.,.66,.34)*uLamp*.05*exp(-pow(distance(vW.xz,vec2(-104.,84.))/34.,2.));
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.at = uniforms.uAt.value; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  render(renderer, cam) {
    this.at.set(cam.position.x, cam.position.z); if (U.uUnder.value > .5) return;
    const v = this.cam, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), rot = new THREE.Matrix4().extractRotation(cam.matrixWorld), look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot);
    v.position.set(p.x, -p.y, p.z); v.up.set(up.x, -up.y, up.z); v.lookAt(p.x + look.x, -p.y - look.y, p.z + look.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    this.mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.05).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, Q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(Q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const vis = this.hidden.map(o => o.visible), nu = renderer.shadowMap.needsUpdate; this.hidden.forEach(o => o.visible = false); this.mirror.forEach(o => o.visible = true); this.mesh.visible = false; const old = renderer.getRenderTarget(); renderer.shadowMap.needsUpdate = false;
    U.uMir.value = 1; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, v); renderer.setRenderTarget(old); U.uMir.value = 0; renderer.shadowMap.needsUpdate = nu; this.hidden.forEach((o, i) => o.visible = vis[i]); this.mirror.forEach(o => o.visible = false); this.mesh.visible = true;
  }
}
