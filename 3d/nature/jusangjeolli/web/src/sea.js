import * as THREE from 'three';
import { U, HEADW } from './look.js';
import { Mirror } from '../../../../shared/mirror.js';
// 바다 (성산일출봉의 sea.js를 고친 것): 물가에서는 너울을 따라 실제로 오르내리는 그물이고, 멀리서는 물결 무늬만 남는다.
// 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 번지게 읽고, 바위 높이 지도로 얕은 곳의 물빛과 거품을 정한다.
function net() {          // 물가(기둥 앞바다)는 1.25m, 멀어질수록 성긴 격자
  const line = (c, a, b, ds, k) => { const r = [c]; let s = ds, x = c; while (x < b) { if (x > c + a) s *= k; x += s; r.push(x); } const l = []; s = ds; x = c; while (x > -b) { if (x < c - a) s *= k; x -= s; l.unshift(x); } return [...l, ...r]; };
  const X = line(-40, 112, 68000, 1.25, 1.13), Z = line(78, 70, 68000, 1.25, 1.13), n = X.length, m = Z.length, p = new Float32Array(n * m * 3), I = new Uint32Array((n - 1) * (m - 1) * 6); let q = 0;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { p[(j * n + i) * 3] = X[i]; p[(j * n + i) * 3 + 2] = Z[j]; }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], q); q += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// 갈매기를 따라다니는 그물: 새 둘레 80m는 1.25m, 멀어질수록 두 배씩 성긴 칸. 줄을 40m의 배수에 맞추어, 가운데를 옮겨도 가까운 점의 자리가 그대로다
const STEPS = [[1.25, 80], [2.5, 120], [5, 200], [10, 360], [20, 680], [40, 1320]], lines = c => { const o = [0]; for (const [s, e] of STEPS) while (o[o.length - 1] < e) o.push(o[o.length - 1] + s); while (o[o.length - 1] < 68000) o.push(o[o.length - 1] * 1.45); return [...o.slice(1).reverse().map(v => c - v), ...o.map(v => c + v)]; };
class Follow {
  constructor() { const n = this.n = lines(0).length, I = new Uint32Array((n - 1) * (n - 1) * 6), g = new THREE.BufferGeometry(); let q = 0; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], q); q += 6; } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); this.x = this.z = 1e9; this.move(0, 0, g); this.nets = [g, coarse(g, 2)]; }
  move(x, z, g = this.nets[0]) { if (Math.abs(x - this.x) < 34 && Math.abs(z - this.z) < 34) return; this.x = Math.round(x / 40) * 40; this.z = Math.round(z / 40) * 40; const X = lines(this.x), Z = lines(this.z), P = g.attributes.position, a = P.array; for (let j = 0, q = 0; j < this.n; j++) for (let i = 0; i < this.n; i++, q += 3) { a[q] = X[i]; a[q + 2] = Z[j]; } P.needsUpdate = true; this.lines = { X, Z }; }
}
// 같은 점을 k칸씩 건너 잇는 성긴 그물: 높이 올라가면 1.25m 칸은 점보다 작아 헛계산이 된다
function coarse(g, k) {
  const P = g.attributes.position; let n = 1; while (P.getX(n) > P.getX(n - 1)) n++; const m = P.count / n, pick = c => { const r = []; for (let i = 0; i < c - 1; i += k) r.push(i); r.push(c - 1); return r; }, X = pick(n), Z = pick(m), I = [];
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const a = Z[j] * n + X[i], b = Z[j] * n + X[i + 1], c = Z[j + 1] * n + X[i], d = Z[j + 1] * n + X[i + 1]; I.push(a, c, b, b, c, d); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', P); q.setIndex(I); return q;
}
export class Sea extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden);
    const uniforms = { ...U, ...this.uniforms, uJet: { value: new THREE.Vector4(0, 0, 1, 0) } }; this.jet = uniforms.uJet.value;
    this.mesh = new THREE.Mesh(net(), new THREE.ShaderMaterial({ uniforms, vertexShader: `uniform float uLev; uniform mat4 uTM; varying vec4 vS; varying vec3 vW; varying vec2 vG;\n${HEADW}
      void main(){ vec3 w=position; vec2 p=vec2(w.x,-w.z); float d=length(w.xz-cameraPosition.xz), k=smoothstep(2600.,900.,d); float h=0.; vec2 g=vec2(0.); float sd=k>0.?shoreD(p):-99.; if(sd>-30.){ h=swellD(p,sd); float e=1.1+d*.006; g=vec2(swellD(p+vec2(e,0.),sd)-h,swellD(p+vec2(0.,e),sd)-h)/e; } w.y=mix(uSea,h,k); vG=g*k; vW=w; vS=uTM*vec4(w.x,uSea+uLev,w.z,1.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec4 vS; varying vec3 vW; varying vec2 vG; uniform sampler2D uM; uniform vec4 uJet; uniform float uFly;\n${HEADW}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0047+vec2(uT*.0018,uT*.0011)).xy-.5, b=texture2D(uWN,p.yx*.0173+vec2(-uT*.0046,uT*.0033)).yx-.5, c=texture2D(uWN,p*.071+vec2(uT*.013,-uT*.010)).xy-.5, e=texture2D(uWN,p.yx*.29+vec2(uT*.031,uT*.027)).yx-.5, f=d>190.?vec2(0.):texture2D(uWN,p*1.07+vec2(-uT*.06,uT*.05)).xy-.5;
        return a*.55+b*.80+c*.62*exp(-d*.0011)+e*.42*exp(-d*.008)+f*.24*exp(-d*.04); }
      // 거품 그물: 물 위에 남은 흰 거품이 늘어나며 뚫린 모양. a가 클수록 빈틈이 메워진다
      float web(vec2 p, float a, float d){ vec2 q=p+(texture2D(uN,p*.031+uT*.004).rg-.5)*7.; float n1=texture2D(uN,q*.047+vec2(uT*.0016,0.)).r, n2=texture2D(uN,mat2(.8,.6,-.6,.8)*q*.115-vec2(0.,uT*.0025)).g, n3=texture2D(uN,mat2(.3,.95,-.95,.3)*q*.41).b, n4=d>90.?.5:texture2D(uN,q*1.35+.3).r; float w1=.13+a*.30, r=max(max(smoothstep(w1,0.,abs(n1-.5)*1.7),smoothstep(w1*.9,0.,abs(n2-.5)*1.7)),.72*smoothstep(w1*.8,0.,abs(n3-.5)*1.6)); r*=.62+.75*mix(.5,n4,smoothstep(90.,15.,d)); return clamp(r*smoothstep(0.,.34,a)+smoothstep(.52,1.05,a+(n2-.5)*.7+(n3-.5)*.4),0.,1.); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 p=vec2(vW.x,-vW.z); float sd=shoreD(p), rk=rockH(p), dep=vW.y-rk; vec2 s=slope(vW.xz,d);
        float ph=phase(p)+(texture2D(uN,p*.043).r-.5)*.16*exp(-max(sd,0.)/60.), fr=fract(ph), A=big(floor(ph+.5)), back=fr*8.6, storm=uWave;
        vec2 sw=vec2(vG.x,-vG.y); vec3 n=normalize(vec3(s.x*.27-sw.x,1.,s.y*.27-sw.y)); float c=max(dot(n,V),0.), F=.02+.88*pow(1.-c,4.6); F*=mix(.72,.94,max(uNight,uLow))*mix(1.,.88,smoothstep(100.,1800.,d));
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); vec2 S2=s-sw*1.5; float along=dot(S2,to), side=dot(S2,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<5;i++){ if(d>260.&&(i==1||i==3)) continue; float k=(float(i)-2.+jit*.9)/2.; vec2 o=vec2(side*.034*(1.-.6*far), along*.18*(1.-.55*far)+k*(.014+.045*far)); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.8+far*1.0).rgb,vec3(1.6))*g; w+=g; } R/=w;
        // 물빛: 깊은 남색에서, 거품이 섞인 물가의 옥색으로
        float dl=max(uSun.y,0.); vec3 lit=uZen*1.4+uHor*.55+uSunC*.17*dl, deep=vec3(.006,.050,.088)*lit*1.15+vec3(.0010,.0020,.0036), teal=vec3(.020,.200,.205)*lit, bed=vec3(.060,.062,.042)*lit; float sh1=texture2D(uN,p*.013+3.).r; float shal=smoothstep(48.,2.,sd+(sh1-.5)*26.);
        vec3 body=mix(deep,teal,shal*(.50+.30*storm)); body=mix(body,teal*1.25+vec3(0.,.02,.02)*lit,smoothstep(.25,.95,(vW.y-uSea)/(1.2+1.6*storm))*.55*smoothstep(240.,20.,d)); body=mix(body,bed,smoothstep(2.4,.2,dep)*.55*(1.-storm*.6));
        vec3 col=mix(body,R,F);
        if(uSun.y>-.02&&uSunC.r>.001){ vec3 H=normalize(V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 need=-H.xz/max(H.y,.02); float sg=.0042+.0030*smoothstep(.02,.5,dl); vec2 e=need+S2*(.30*(1.-.5*far)); float pr=exp(-dot(e,e)/(2.*sg))/(6.283*sg); float sp=.35+1.9*pow(texture2D(uN,vW.xz*vec2(.31,.31)+uT*.05).r,3.)*exp(-d*.004)+1.6*pow(h21(floor(vW.xz*.6)+floor(uT*7.)),14.)*exp(-d*.0012)+.45*far; float Fh=.02+.98*pow(1.-max(dot(H,V),0.),5.); col+=min(uSunC*pr*Fh*sp/(4.*max(V.y,.035)*1.6),mix(vec3(5.,4.6,4.),vec3(2.9,1.5,.62),uLow)); }
        { vec3 ml=normalize(vec3(-.35,.62,.70)), H=normalize(V+ml); vec2 e=-H.xz/max(H.y,.02)+S2*.3; col+=vec3(.75,.85,1.1)*uNight*.10*exp(-dot(e,e)/.012)*(.4+1.6*pow(texture2D(uN,vW.xz*.31+uT*.05).r,3.)); }
        // 거품. hit: 바위에 부딪혀 하얗게 뒤집힌 물, wash: 물러가며 퍼지는 그물, brk: 앞바다에서 무너지는 물마루
        float wob=texture2D(uN,p*.09+uT*.012).r-.5, surge=exp(-back*.38)*A*smoothstep(0.,1.1,back), reach=mix(2.4,15.,storm)*(.35+.9*surge); float hit=smoothstep(reach,reach*.25,sd+wob*5.)*(.45+.55*surge)*mix(.50,.92,storm);
        float cont=smoothstep(mix(.75,1.7,storm),.05,dep+wob*.8)*step(-.4,dep); float wash=storm*(exp(-max(sd,0.)/34.)*.52+.05)*(.55+.6*surge)*smoothstep(260.,60.,sd)+(1.-storm)*exp(-max(sd,0.)/9.)*.30;
        float cr=smoothstep(.10,.0,abs(fr-.02-.05*wob))*step(.72,A)*smoothstep(130.,50.,sd)*storm*smoothstep(.48,.64,texture2D(uN,p*.017+floor(ph+.5)*.37).g); float a=clamp(max(max(hit,cont),wash)+cr*.75,0.,1.2);
        float cap=smoothstep(mix(.80,.735,storm),.90,texture2D(uN,vW.xz*vec2(.017,.011)+uT*.0045).r*.55+texture2D(uN,vW.xz*.11+vec2(uT*.012,-uT*.009)).b*.45)*exp(-d*.0009)*mix(.16,.62,storm)*smoothstep(40.,150.,sd);
        // 제트보트가 남긴 물살
        vec2 jp=p-uJet.xy, jd=normalize(uJet.zw+1e-6); float jl=-dot(jp,jd), js=abs(dot(jp,vec2(-jd.y,jd.x))); float jw=step(0.,jl)*step(1e-3,dot(uJet.zw,uJet.zw))*exp(-jl/75.)*smoothstep(1.3+jl*.075,.2+jl*.028,js)*(.35+.65*smoothstep(.0,1.2,abs(js-jl*.06)+1.2-jl*.01));
        float foam=a>.01?web(p-vec2(.26,.966)*sin(uT*.73)*1.2,a,d):0.; foam=clamp(foam+cap+(jw>0.?jw*(.5+.7*texture2D(uN,p*.4).r):0.),0.,1.)*smoothstep(3500.,1500.,d); vec3 fc=vec3(.80,.86,.88)*(uHor*.36+uZen*.52+uSunC*(.125*dl+.035)+vec3(.010,.014,.024)*uNight*2.); fc*=.62+.62*texture2D(uN,p*.6).r*(.6+.8*texture2D(uN,p*.17+uT*.01).g)+.25*clamp(dot(n,uSun)-uSun.y,-.5,.5); if(uFly>0.&&d<14.){ float k=smoothstep(14.,3.,d); vec2 q=p-vec2(.26,.966)*sin(uT*.73)*1.2; float bb=texture2D(uN,q*3.7).r*.40+texture2D(uN,mat2(.8,.6,-.6,.8)*q*9.1).g*.35+texture2D(uN,q*23.).b*.25; foam*=mix(1.,smoothstep(.20,.60,bb+foam*.20),k); fc*=mix(1.,.45+1.1*bb,k); }      // 물에 뜬 갈매기 둘레: 거품 알갱이
        body=mix(body,teal*1.7,clamp(a,0.,1.)*.4*(1.-foam)); col=mix(mix(col,body,clamp(a,0.,1.)*.45),fc,foam*.92);
        // 용암 장면: 용암 앞의 물은 붉게 비친다
        if(uForm<2.6){ float gl=smoothstep(14.,0.,sd)*smoothstep(-78.,-74.,p.x)*smoothstep(36.,30.,p.x)*smoothstep(-126.,-122.,p.y)*smoothstep(2.6,1.6,uForm)*smoothstep(.2,.9,uForm); col+=vec3(1.6,.32,.03)*gl*.35*(.5+texture2D(uN,p*.2+uT*.02).r); }
        col*=1.-.93*smoothstep(1.2,2.4,-dep)*step(-39.,sd);       // 기둥 사이 틈으로 보이는 물은 어둡다
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.nets = [this.mesh.geometry, coarse(this.mesh.geometry, 2)]; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  // bird: 날고 있는 갈매기의 자리. 있으면 그 둘레를 따라다니는 그물로 바꾼다
  lod(y, bird) { if (bird) { this.near ??= new Follow(); this.near.move(bird.x, bird.z); } const N = bird ? this.near.nets : this.nets, c = this.mesh.geometry === N[1]; this.mesh.geometry = N[y > (c ? 48 : 54) ? 1 : 0]; }
  get lines() { return (this.near ??= new Follow()).lines; }      // 물 높이를 셈할 그물의 줄(solid.js)
  render(renderer, cam) {
    this.aim(cam, U.uSea.value + U.uLev.value, -.1); this.draw(renderer, { shadow: 'keep' });
  }
}
