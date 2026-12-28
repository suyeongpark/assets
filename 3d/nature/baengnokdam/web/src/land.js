import * as THREE from 'three';
import { U, HEAD, std, NIGHTL, TURF } from './look.js';
import { D, A, rows, att, surf, solid, small, tex } from './data.js';
import { forest } from './plants.js';
// 땅, 바위, 호숫가, 데크, 섬과 바다의 재질. (성산일출봉의 land.js에서 짜임을 가져와 다시 썼다)
U.uSD.value = tex('sdf', 2048, 1152); U.uTW.value = tex('town', 1024, 576); U.uBed.value = tex('bed', 240, 280);

// 풀밭과 누운 덤불. 가까우면 잔결을 더한다
const VEG = `float fp; vec4 gA,gB; const mat2 RT=mat2(.83,.56,-.56,.83); void big(vec3 w){ vec2 q=w.xz/5400.; gA=texture2D(uBig,q); gB=texture2D(uBig,RT*q*2.3+.37); }
vec3 veg(vec3 w, float shrub, float near, float mid){ float a=gA.b*.55+gA.g*.45, b=gB.b*.45+gB.a*.55, c=gB.a, e=.5; if(mid>0.) c=mix(c,texture2D(uN,w.xz*.127).b*.5+texture2D(uN,mat2(.6,.8,-.8,.6)*w.xz*.23).r*.5,mid); if(near>0.) e=mix(.5,texture2D(uN,mat2(.8,.6,-.6,.8)*w.xz*.71).r*.6+texture2D(uN,mat2(.3,.95,-.95,.3)*w.xz*1.33).g*.4,near);
  vec3 g=mix(uGrA,uGrB,clamp((a*.6+b*.4-.33)*2.2+(c-.5)*.5+(gA.r-.5)*.6,0.,1.)); float sh=smoothstep(.22,.72,shrub*1.05+(c-.5)*.80+(b-.5)*.55); g=mix(g,uShA*(.45+1.1*c),sh); return g*(.50+.42*c+.42*e); }
`;
// 바위. tra 1: 조면암(회백색, 세로로 갈라진 기둥과 물자국, 새로 떨어져 나간 밝은 자리)  0: 현무암(검고 구멍이 숭숭하며 이끼가 앉은 덩어리). w: 색과 요철
const ROCK = `vec4 rockC(vec3 w, float s, float tra, float n1, float near){ vec4 wp=texture2D(uBig,vec2(s*.0011,w.y*.0013)+.6)-.5; float u=s+wp.g*9.+wp.b*1.6, v=w.y+wp.g*30.; vec4 p=texture2D(uBig,vec2(u*.00113,v*.00017)), k=texture2D(uBig,vec2(u*.00093+.3,v*.00071+.1));
  float big=p.g, col=p.b, flu=p.a, cut=k.b, blot=k.g, fi=k.a; float f1=smoothstep(.80,.14,fp), f2=smoothstep(.50,.10,fp)*near; float ht=big*(1.1+1.3*f1)+col*2.1*f1+flu*.55*f2+cut*.22*f1+fi*.22*f2;
  float crack=smoothstep(.47,.30,col)*.72+smoothstep(.42,.24,flu)*.42*near+smoothstep(.36,.22,cut)*.16; float t=clamp((big-.5)*1.1+(col-.5)*.95+(flu-.5)*.45+(cut-.5)*.25+(blot-.5)*.25+.52,0.,1.); vec3 c=mix(vec3(.105,.103,.100),vec3(.345,.335,.310),t); c=mix(c,vec3(.47,.445,.40),smoothstep(.54,.80,blot*.6+cut*.4)*.55); c=mix(c,vec3(.075,.076,.074),smoothstep(.54,.80,big*.45+col*.25+wp.g+.35)*.50); c=mix(c,vec3(.20,.150,.095),smoothstep(.60,.80,blot*.4+flu*.6)*.28); c*=1.-.60*crack; c*=.70+.60*mix(.5,fi,near); if(tra>.98) return vec4(c,ht);
  vec4 g=texture2D(uBig,(w.xz+vec2(w.y*.7,-w.y*.5))*.0011), h=texture2D(uBig,vec2(s*.8+w.x*.2,w.y)*.0019+.2); float b0=g.b*.5+g.a*.5, b1=h.b*.5+h.a*.5, b2=.5; if(near>0.) b2=mix(.5,texture2D(uN,mat2(.8,.6,-.6,.8)*(w.xz+w.yy*vec2(.6,.8))*.63).b,near); vec3 bas=mix(vec3(.020,.019,.019),vec3(.100,.091,.086),clamp((b0*.55+b1*.45-.5)*1.7+.42+(b2-.5)*.4,0.,1.)); bas=mix(bas,vec3(.175,.180,.150),smoothstep(.56,.74,b1*.6+b0*.4)*.45*(.5+near*.5)); bas*=mix(1.,.62,smoothstep(.42,.30,b2)*near);
  return vec4(mix(bas,c,tra),mix((b0*.8+b1*.6)*f1+b2*.14*f2,ht,tra)); }
`;
// 멀리서 본 섬: 높이에 따라 숲, 목장과 오름, 밭과 귤밭, 바닷가 마을. 산비탈의 가장자리도 이 색으로 이어진다. tw: 시가지인 정도
const FAR = `vec3 farC(vec3 w3, float up, out float tw){ tw=texture2D(uTW,(vec2(w3.x,-w3.z)-vec2(-37000.,-20000.))/vec2(81920.,46080.)).r; mat2 R=mat2(.83,.56,-.56,.83); float h=w3.y, cd=distance(w3,cameraPosition), fd=smoothstep(26000.,6000.,cd); vec4 A=texture2D(uBig,w3.xz*.0000425), B=texture2D(uBig,R*w3.xz*.000171+.4); float n0=A.r*.65+A.g*.35, n1=B.r*.5+A.g*.5, n2=B.b*.6+B.g*.4, n3=B.a;
  // 숲과 풀밭의 경계는 나무가 드문드문해지며 풀린다
  vec3 wood=mix(uDec,uFir*1.3,smoothstep(.40,.70,n1+smoothstep(700.,1400.,h)*.08))*(.52+.62*n2+.42*n3), past=mix(uGrA,uGrB,n1)*(.72+.45*n2); float hn=h+(n1-.5)*620.+(n0-.5)*500., open=max(smoothstep(.40,.66,n0+.45*(n1-.5))*smoothstep(900.,380.,hn),.88*smoothstep(1250.,1850.,h+(n1-.5)*520.+(n2-.5)*300.)); vec3 c=mix(wood,past,smoothstep(.12,.88,open+(n3-.5)*.75*smoothstep(0.,.25,open)+(n2-.5)*.35)*.85);
  // 밭: 돌담으로 나뉜 작은 필지
  vec2 w=vec2(w3.x+n0*900.,w3.z+n1*160.), cell=vec2(95.,64.), id=floor(w/cell), g=(w+vec2(mod(id.y,2.)*40.,0.))/cell, f=fract(g); id=floor(g); float r=h21(id), r2=h21(id+7.3); vec3 fld=mix(mix(vec3(.052,.090,.026),vec3(.125,.150,.052),r),vec3(.150,.105,.068),step(.72,r2)*.8); fld=mix(fld,vec3(.50,.53,.55),step(.955,r2)*.6); fld*=1.-.5*smoothstep(.42,.49,max(abs(f.x-.5),abs(f.y-.5)))*smoothstep(26000.,5000.,cd); fld=mix(vec3(.105,.120,.052),fld,.35+.65*fd); fld=mix(fld,wood,smoothstep(.50,.60,n1*.6+n0*.4)); c=mix(c,fld,smoothstep(340.,150.,h+(n1-.5)*260.));
  float b=h21(floor(w3.xz/26.)); vec3 roof=mix(mix(vec3(.30,.31,.32),vec3(.52,.52,.50),b),vec3(.10,.20,.34),step(.82,h21(floor(w3.xz/26.)+3.))); c=mix(c,roof,smoothstep(.18,.55,tw+(b-.5)*.35)*.80); c*=.62+.38*smoothstep(.86,1.,up); return mix(c,vec3(.78,.82,.88),uSnow*smoothstep(560.,1150.,h+(n1-.5)*420.)*.85); }
`;
// 큰 면은 가로세로 칸으로 나눈다. 꼭짓점은 함께 쓰고 순서표만 따로 두어, 화면 밖의 칸은 그리지 않게 한다
function tiles(g, k) {
  const P = g.attributes.position, I = g.index.array, n = I.length / 3, T = new Uint8Array(n), C = new Uint32Array(k * k); g.computeBoundingBox(); const b = g.boundingBox, sx = k / (b.max.x - b.min.x + .01), sz = k / (b.max.z - b.min.z + .01);
  for (let i = 0; i < n; i++) { const v = I[i * 3], t = Math.floor((P.getX(v) - b.min.x) * sx) + k * Math.floor((P.getZ(v) - b.min.z) * sz); T[i] = t; C[t]++; }
  const out = []; for (let t = 0; t < k * k; t++) { if (!C[t]) continue; const q = new I.constructor(C[t] * 3), bb = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0, j = 0; i < n; i++) if (T[i] === t) for (let e = 0; e < 3; e++) { const w = I[i * 3 + e]; q[j++] = w; bb.expandByPoint(v.fromBufferAttribute(P, w)); } const h = new THREE.BufferGeometry(); for (const a in g.attributes) h.setAttribute(a, g.attributes[a]); h.setIndex(new THREE.BufferAttribute(q, 1)); h.boundingBox = bb; h.boundingSphere = bb.getBoundingSphere(new THREE.Sphere()); out.push(h); } return out;
}
const meshes = [], add = (scene, g, m, cast = true, recv = true) => { if (g.index?.count > 150000) { const G = new THREE.Group(); for (const h of tiles(g, 6)) add(G, h, m, cast, recv); scene.add(G); return G; } const M = new THREE.Mesh(g, m); M.castShadow = cast; M.receiveShadow = recv; M.matrixAutoUpdate = false; scene.add(M); meshes.push(M); return M; };
const lin = c => new THREE.Color().setRGB(...c, THREE.LinearSRGBColorSpace);

export function build(scene) {
  const ground = far => std({ roughness: .96 }, { vpars: 'attribute vec4 aM,aE; attribute vec2 aB; varying vec4 vM,vE; varying vec2 vB;', vert: 'vM=aM; vE=aE; vB=vec2(aB.x/15.,aB.y/255.);', pars: 'varying vec4 vM,vE; varying vec2 vB; float gH, wetK=0.;\n' + TURF + VEG + ROCK + FAR,
    albedo: `float cd=distance(vW,cameraPosition), nr=smoothstep(260.,30.,cd), nm=smoothstep(480.,110.,cd); big(vW); fp=max(length(dFdx(vW)),length(dFdy(vW))); vec4 rk=vec4(.1,.1,.1,1.); if(vM.x>.10||vE.w>.04) rk=rockC(vW,vB.x,vE.y,0.,smoothstep(480.,60.,cd));      // 바위가 없는 풀밭에서는 셈을 건너뛴다
      float sel=gB.a*.6+gB.b*.4, fine=gB.a; if(nm>0.) fine=mix(gB.a,texture2D(uN,RT*vW.xz*.31+vW.y*.21).r,nm); float rm=smoothstep(.36,.60,vM.x+(sel-.5)*.40+(fine-.5)*.30*nm);
      vec3 gr=vec3(.1); if(vM.x<.92) gr=veg(vW,vM.y,nr,nm);
      // 바깥 비탈 아래쪽의 넓은잎나무 숲: 둥근 나무갓이 모인 결
      if(vB.y>.02){ vec2 q=vW.xz*.115; float cr=gB.a, cd2=gB.b; if(nm>0.) cr=mix(cr,texture2D(uN,q).r*.55+texture2D(uN,mat2(.8,.6,-.6,.8)*q*2.3).g*.45,nm); vec3 dec=mix(uDec,uFir*1.35,smoothstep(.56,.64,cd2+.10*(sel-.5)))*(.35+1.25*smoothstep(.30,.72,cr)); gr=mix(gr,dec,smoothstep(.18,.86,vB.y+(sel-.5)*.9+(cr-.5)*.5*step(.05,vB.y))); }
      // 맨땅: 무너진 비탈의 밝은 흙과 호숫가의 붉은 송이(스코리아)
      vec3 c=gr; if(vM.z>.05||vE.z>.02){ vec3 soil=mix(vec3(.265,.205,.142),vec3(.175,.130,.088),gB.a)*(.55+.55*fine+.35*sel); vec3 red=mix(vec3(.115,.048,.034),mix(vec3(.070,.040,.034),vec3(.27,.200,.135),smoothstep(.50,.64,gB.b)),smoothstep(.35,.62,sel))*(.55+.9*fine); soil=mix(soil,red,vE.z);
      float bare=smoothstep(.28,.70,vM.z+(sel-.5)*.35+(fine-.5)*.35*nm); c=mix(gr,soil,bare); } vec3 st=rk.rgb*(.55+.9*smoothstep(.35,.65,fine)); c=mix(c,st,smoothstep(.35,.75,vE.w+(fine-.5)*.9)*.62*(1.-.4*nr)); c=mix(c,rk.rgb,rm); c=mix(c,vec3(.165,.135,.100)*(.7+.6*fine),vM.w*.7);
      // 물가의 젖은 띠와 물이 빠지며 남긴 줄
      float lk=vE.z*step(vW.y,1846.); wetK=lk*smoothstep(uLevel+.55,uLevel+.05,vW.y+(sel-.5)*.5); c*=1.-.55*wetK; c*=1.-.16*lk*smoothstep(.62,.40,fract(vW.y*2.1+sel*.6))*smoothstep(0.,.2,vW.y-uLevel);
      c*=.46+.54*vE.x; if(uFly>0.&&cd<16.){ float ga=uFly*(1.-rm)*(1.-smoothstep(.25,.6,vM.z))*(1.-vM.w)*(1.-uSnow)*smoothstep(16.,4.,cd), a=texture2D(uN,vW.xz*1.7).r-.5; c*=mix(vec3(1.),turf(vW.xz,cd)*mix(vec3(1.),vec3(1.14,1.02,.74),smoothstep(-.1,.3,a)),ga); }      // 풀잎
      diffuseColor.rgb=c; float sn1=0.; if(uSnow>0.) sn1=uSnow*smoothstep(.50,.66,gA.b*.34+gB.a*.30+vN0.y*.62-.10+.10*(1.-rm)*(1.-vM.y)-.12*rm*(fine)-.10*vM.y*sel); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.70,.76,.86),vec3(.86,.89,.93),vE.x),sn1*.95);
      { float q=max(abs(vW.x),abs(vW.z)), e=smoothstep(1700.,2620.,q+(sel-.5)*260.); if(e>0.){ float t0; diffuseColor.rgb=mix(diffuseColor.rgb,farC(vW,normalize(vN0).y,t0),e); } }
      float fk=.25+.75*smoothstep(.35,.04,fp), gn=0.; if(nr>0.) gn=texture2D(uN,mat2(.96,.28,-.28,.96)*vW.xz*.53).b*.09*nr*fk; float gm=gB.a*.75+gA.b*1.3; if(nm>0.) gm=mix(gm,gA.b*1.3+gB.a*.3+fk*texture2D(uN,mat2(.8,.6,-.6,.8)*vW.xz*.071).r*.9+texture2D(uN,mat2(.45,.89,-.89,.45)*vW.xz*.19).g*.30*fk,nm); gH=mix((gm-.95+gn)*(1.+.8*vM.y)-.7,(rk.a-mix(.45,2.25,vE.y))*mix(1.1,2.6,vE.y),rm)*(1.-.75*sn1*(1.-rm))*smoothstep(4200.,500.,cd);`,
    rough: 'roughnessFactor=mix(roughnessFactor,.42,wetK*.7);', bump: 'hg=gH;', occ: 'reflectedLight.indirectDiffuse*=.24+.76*vE.x*vE.x; reflectedLight.directDiffuse*=mix(smoothstep(.0,.20,dot(normalize(vN0),uSun)),1.,smoothstep(.0,-.05,uSun.y));', emit: NIGHTL });
  const m = ground(), hit = { ground: [] }; for (const n of ['land', 'slope']) { const g = surf(n); att(g, 'aM', A(n + '.m'), 4); att(g, 'aE', A(n + '.e'), 4); att(g, 'aB', A(n + '.b'), 2, false); hit.ground.push(g); add(scene, g, m); }

  // 제주도: 높이에 따라 숲, 목장과 오름, 밭과 귤밭, 바닷가 마을이 이어진다
  add(scene, surf('far'), std({ roughness: 1 }, { pars: 'float tw0;\n' + FAR, bump: '{ float e=1.2+2.2*smoothstep(7000.,26000.,distance(vW,cameraPosition)); vec3 q=normalize(vN0); normal=normalize((viewMatrix*vec4(normalize(vec3(q.x*e,q.y,q.z*e)),0.)).xyz); }',      // 멀리서도 오름과 골짜기의 음영이 읽히게 기울기를 키운다
     albedo: `vec3 c=farC(vW,normalize(vN0).y,tw0);
      diffuseColor.rgb=c;`, emit: NIGHTL + `{ float q=h21(floor(vW.xz/38.)); totalEmissiveRadiance+=mix(vec3(1.,.60,.26),vec3(.85,.90,1.),step(.72,h21(floor(vW.xz/38.)+5.)))*uCity*smoothstep(.12,.7,tw0)*(.10+1.5*pow(q,7.)); }` }), false, false);
  { // 바다: 땅보다 먼저 그려 물가에서 깜박이지 않게 한다. 물가까지의 거리는 지도의 해안선
    const M = new THREE.Mesh(new THREE.CircleGeometry(85000, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vW;\n${HEAD}
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 a=(vec2(vW.x,-vW.z)-vec2(-37000.,-20000.))/vec2(81920.,46080.); float sd=(a.x>0.&&a.x<1.&&a.y>0.&&a.y<1.)?(128.-texture2D(uSD,a).r*255.)*12.:1500.;
        if(sd<-400.){ gl_FragColor=vec4(0.,0.,0.,1.); return; }      // 뭍에 가려지는 곳은 셈하지 않는다
        vec2 s=(texture2D(uWN,vW.xz*.00031+uT*.0004).xy-.5)*.5+(texture2D(uWN,vW.zx*.0013-uT*.0010).yx-.5)*.6+(texture2D(uWN,vW.xz*.0061+uT*.003).xy-.5)*.5*exp(-d*.00005); vec3 n=normalize(vec3(s.x*.22,1.,s.y*.22)); float c=max(dot(n,V),0.), F=.02+.80*pow(1.-c,5.); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 sky=mix(airCol(R),uZen*1.15,pow(R.y,.45));
        float dl=max(uSun.y,0.); vec3 deep=vec3(.005,.040,.082)*(uZen*1.7+uHor*.6+uSunC*.14*dl)+vec3(.0010,.0020,.0036), sh=vec3(.020,.115,.120)*(uZen*1.1+uHor*.6+uSunC*.2*dl); vec3 col=mix(mix(deep,sh,smoothstep(700.,40.,sd)*.7),sky,F);
        if(uSunC.r>.001){ vec3 H=normalize(V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 e=-H.xz/max(H.y,.02)+s*.25; float sg=.010; float p=exp(-dot(e,e)/(2.*sg))/(6.283*sg); col+=min(uSunC*p*(.02+.98*pow(1.-max(dot(H,V),0.),5.))*(.5+texture2D(uN,vW.xz*.0021+uT*.003).r)/(4.*max(V.y,.035)*1.6),mix(vec3(3.),vec3(2.4,1.2,.5),uLow)); }
        float fm=smoothstep(130.,20.,sd+60.*(texture2D(uN,vW.xz*.0031+uT*.002).r-.5)); col=mix(col,vec3(.55,.60,.62)*(uHor*.55+uZen*.75+uSunC*.18*dl+vec3(.01,.014,.024)*uNight),fm*.45); gl_FragColor=vec4(hazed(min(col,6.),vW),1.); }` })); M.frustumCulled = false; M.renderOrder = -3; scene.add(M); U.seaMesh = M;
  }

  // 데크, 밧줄, 표지목, 초소, 대피소, 표지석. 겨울에는 상고대가 앉는다
  const RIME = k => `{ float rm=max(uSnow*smoothstep(.6,.9,normalize(vN0).y),uRime*${k}*smoothstep(.25,.6,texture2D(uN,vW.xz*.9+vW.y*1.3).r+.25)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.86,.92),rm*.92); }`;
  const flat = (n, col, alb, k = '.95', o = {}) => add(scene, hit[n] = solid(n), std({ roughness: .9, flatShading: true, color: lin(col), ...o }, { albedo: alb + RIME(k), emit: NIGHTL }));
  const deck = [flat('wood', [.215, .185, .152], 'float a=texture2D(uN,vW.xz*vec2(.9,2.3)).r, b=texture2D(uN,vW.xz*.11).g, id=h21(floor(vW.xz*3.7)); diffuseColor.rgb*=(.55+.55*a+.35*b)*(.90+.2*id)*mix(1.,.55,smoothstep(.4,-.2,normalize(vN0).y));', '.55'), flat('rope', [.17, .085, .045], '', '1.')];
  flat('sign', [.105, .062, .036], 'diffuseColor.rgb*=.7+.6*texture2D(uN,vec2((vW.x+vW.z)*2.,vW.y*.3)).r;'); flat('hut', [.44, .45, .44], 'vec3 q=vW-vec3(' + [D.hutAt[0], D.hutAt[2], -D.hutAt[1]].map(v => v.toFixed(2)).join(',') + '); diffuseColor.rgb*=(.82+.3*texture2D(uN,vW.xz*.4+vW.y*.3).r); diffuseColor.rgb*=1.-.35*smoothstep(.03,.0,abs(fract((atan(q.z,q.x)+3.1416)*1.9099)-.5))*step(q.y,1.6);', '.95', { flatShading: false }); flat('shelter', [.17, .115, .075], 'if(normalize(vN0).y>.3) diffuseColor.rgb=vec3(.10,.115,.11);', '.5');
  const [x, y, z, a] = D.stoneAt, st = (n, col, alb) => { const M = add(scene, small(n), std({ roughness: .92, flatShading: n === 'stone', color: lin(col) }, { albedo: alb, emit: NIGHTL })); M.position.set(x, z, -y); M.rotation.y = a; M.updateMatrix(); return M; }; hit.stone = st('stone', [.235, .230, .215], 'float a=texture2D(uN,vW.xz*.9+vW.y*.7).r, b=texture2D(uN,vW.xz*3.1+vW.y*2.3).g; diffuseColor.rgb*=.55+.6*a+.35*b; { float s=uSnow*smoothstep(.5,.8,normalize(vN0).y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.86,.92),s); }'); st('ink', [.010, .010, .011], '');
  { // 표지목의 글: '명승 제90호 한라산 백록담'(자료), 방향 표지의 두 길
    const board = (t, w, h, vert) => { const c = document.createElement('canvas'), s = 160; c.width = w * s * 2; c.height = h * s * 2; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#efe6cf'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (vert) { const L = [...t], q = c.height / (L.length + .6); g.font = `700 ${Math.min(q * .92, c.width * .8)}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`; L.forEach((k, i) => g.fillText(k, c.width / 2, q * (i + .8))); } else { g.font = `600 ${c.height * .56}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`; g.fillText(t, c.width / 2, c.height / 2); } const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; const M = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: T, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }, { emit: NIGHTL })); scene.add(M); return M; };
    const face = (M, p, d) => { M.position.set(p[0], p[2], -p[1]); M.rotation.y = Math.atan2(d[0], -d[1]); };
    const [s0, s1] = D.signs, dir = (a, t = 0) => [Math.cos(a + t), Math.sin(a + t)], a0 = s0[3], e = dir(a0), l = [-e[1], e[0]]; for (const sg of [-1, 1]) face(board('명승 제90호 한라산 백록담', .24, 1.9, 1), [s0[0] + e[0] * sg * .125, s0[1] + e[1] * sg * .125, s0[2] + s0[4] * .53], [e[0] * sg, e[1] * sg]);
    for (const [t, zz, o, q] of [['관음사  8.7km', 2.0, .5, .1], ['성판악  9.6km', 1.62, -.5, -.2]]) for (const sg of [-1, 1]) { const d = dir(a0, q); face(board(t, 1.0, .24), [s1[0] + l[0] * o + d[0] * sg * .03, s1[1] + l[1] * o + d[1] * sg * .03, s1[2] + zz], [d[0] * sg, d[1] * sg]); }
  }
  const F = forest(scene); return { hide: [...deck, ...F.hide], lod: F.lod, solid: Object.assign(hit, F.solid) };
}
