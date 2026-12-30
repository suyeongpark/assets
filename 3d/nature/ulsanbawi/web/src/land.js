import * as THREE from 'three';
import { U, HEAD, std, named, NIGHTL, CELL } from './look.js';
import { D, A, rows, att, surf, pieces, MODEL } from './data.js';
// 바위벽, 땅, 바다, 시내, 계단과 절의 재질
// 화강암: 크림빛 바탕, 세로로 흘러내린 검은 물자국, 절리, 지의류, 석영과 흑운모 알갱이. aM: 그늘, 덩어리마다 다른 색조, 파인 정도, 풀과 흙
export const ROCK = `float gRun=1.;      // 흘러내린 자국의 세기. 작은 바위에서는 줄인다
float gSm=0.;      // 무늬를 입히는 쪽이 바뀌는 자리(1): 요철을 쉬게 한다
// 한쪽으로 길게 늘인 무늬는 가까이서 나뭇결처럼 보이므로 잔결을 빼고 읽는다. k: 1m에 들어가는 무늬 수, m: 뺄 잔결
vec4 soft(vec2 uv, float k, float m, float px){ return textureLod(uN,uv,max(m,log2(px*512.*k))); }
// 큰 얼룩을 뺀 잔무늬. 좁은 간격으로 되풀이되는 티가 나지 않는다
float grit(vec2 p){ return texture2D(uN,p).r-textureLod(uN,p,5.).r; }
float iso(float v, float w){ return smoothstep(w,0.,abs(v-.5)); }
// 무늬를 입히는 쪽이 바뀌는 자리에 금이 생기지 않게 잔결의 크기를 거리로 정한다.
vec4 tl(vec2 uv, float k, float px){ return textureLod(uN,uv,max(0.,log2(px*512.*k))); }
float gritl(vec2 p, float k, float px){ float l=max(0.,log2(px*512.*k)); return l>=5.?0.:textureLod(uN,p,l).r-textureLod(uN,p,5.).r; }
vec4 gran(vec3 w, vec3 n, float tone, float cav, float near, float mid, out float dark){ vec2 t=normalize(vec2(-n.z,n.x)+1e-4); float a=abs(n.x)/(abs(n.x)+abs(n.z)+1e-4), st=smoothstep(.80,.35,n.y);
  vec3 V=cameraPosition-w; float px=length(V)*uPx/clamp(abs(dot(n,normalize(V))),.35,1.), jg=texture2D(uN,(w.xz+w.y*.31)*.045).b-.5, u=(a+jg*.35>.5?w.z:w.x); vec2 wp=vec2(texture2D(uN,vec2(u*.011,w.y*.009)).r,texture2D(uN,vec2(u*.013+.4,w.y*.012)).g)-.5; float p=u+wp.x*7., q=w.y+wp.y*8.; { float fl=n.y+jg*.25; gSm=min(1.,fwidth(step(.5,a+jg*.35)+2.*step(.72,fl))); if(fl>.72){ p=w.x+wp.x*7.; q=w.z+wp.y*8.; } }      // 평평한 꼭대기에서는 위에서 본 자리로 무늬를 입힌다
 
  float big=tl(vec2(w.x+w.z*.73,w.y*.9+w.z*.31)*.0082,.0082,px).r, blot=tl(vec2(w.x*.7-w.z*.8,w.y+w.x*.42)*.031+.2,.031,px).g, flow=soft(vec2(p*.105,q*.0052),.105,3.2,px).b*.45+soft(vec2(p*.037+.3,q*.0031),.037,2.,px).g*.55, thin=soft(vec2(p*.41,q*.017),.41,3.6,px).r, fi=.5+(tl(mat2(.9,.43,-.43,.9)*vec2(p,q)*.171,.171,px).g-.5)*.75+(tl(mat2(.3,-.95,.95,.3)*vec2(p,q)*.067,.067,px).r-.5)*.75;
  vec3 c=mix(vec3(.385,.325,.250),vec3(.590,.515,.405),clamp(tone*.55+big*.75-.12,0.,1.)); c=mix(c,vec3(.545,.420,.300),smoothstep(.55,.78,blot)*.42); c=mix(c,vec3(.640,.600,.525),smoothstep(.60,.82,big*.6+fi*.4)*.55);
  float run=smoothstep(.52,.68,flow*.80+thin*.20+(cav-.25)*.10)*st*(.45+.55*smoothstep(.35,.6,big)); run*=gRun; c=mix(c,vec3(.115,.108,.100),run*.74);                                   // 물 흐른 자국
  float g0=near>0.?gritl(mat2(.5,.866,-.866,.5)*vec2(p,q)*.31,.31,px):0.; c*=1.+g0*2.8*near; float li=smoothstep(mix(.56,.58,near),mix(.72,.80,near),tl(vec2(w.z+w.x*.6,w.y*.8-w.x*.5)*.083,.083,px).r*.55+fi*.45+g0*1.5*near+.10*n.y-.06*n.z); c=mix(c,vec3(.200,.205,.165),li*mix(.50,.30,near));                             // 지의류
  // 절리: 길게 선 틈과 드문 가로 틈
  float wd=.010+.0008*distance(w,cameraPosition)*.02, j1=iso(soft(vec2(p*.0125,q*.0021),.0125,2.,px).g,wd), j2=iso(tl(mat2(.94,.34,-.34,.94)*vec2(p*.0065,q*.0125)+.6,.0125,px).b,wd*.8)*.8, j3=iso(soft(vec2(p*.052,q*.0095+.3),.052,3.4,px).r,wd*2.2)*.55*near; j1*=smoothstep(.36,.56,big*.6+blot*.4); j2*=.55*smoothstep(.46,.62,blot); { float s1=tl(vec2(w.x-w.z*.5,w.y+w.z*.7)*.93,.93,px).b*.45+(g0*2.2+.5)*.55; c=mix(c,vec3(.115,.118,.095),smoothstep(.62,.74,s1)*.50*near); c=mix(c,vec3(.50,.51,.43),smoothstep(.40,.28,s1)*.35*near); }      // 손바닥만 한 지의류: 검은 것과 희끗한 것
  float jt=max(max(j1,j2)*mid,j3)*st; c*=1.-.72*jt;
  float g1=.5, g2=.5; if(near>0.){ g1+=gritl(mat2(.8,.6,-.6,.8)*vec2(p,q)*.83,.83,px)*1.3; g2+=gritl(mat2(.5,-.866,.866,.5)*vec2(p,q)*2.7,2.7,px)*1.7; } float sp=(g1-.5)*.45+(g2-.5)*.75; c*=1.+sp*.62*near; c=mix(c,vec3(.075,.070,.066),smoothstep(.665,.72,g2)*.60*near); c=mix(c,vec3(.74,.71,.66),smoothstep(.34,.29,g2)*.40*near); c*=.86+.28*mix(.5,fi,mid);
  dark=run; return vec4(c, (g0*.10*near+big*1.1+blot*.7+flow*.16*st+fi*.30*mid+(g1*.05+g2*.018)*near)-jt*.42); }
`;
// 땅: 가까이는 낙엽과 흙, 멀리는 수관을 그린다. 화면에서 나무 한 그루가 몇 점보다 작아지면 고른 색으로 풀어 줄무늬가 생기지 않게 한다
const LAND = `vec3 crown(vec2 p, vec2 wv, out float hh, out vec2 off){ vec2 g=floor(p/${CELL.toFixed(1)}); float m=-9.; vec3 o=vec3(.5); hh=0.; off=vec2(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=g+vec2(float(i),float(j)); vec4 h=texelFetch(uHash,ivec2(mod(c,256.)),0); vec2 d=p+wv-(c+.12+.76*h.xy)*${CELL.toFixed(1)}; float R=2.9+3.6*h.z*h.z, q=dot(d,d)/(R*R), v=(1.-q)*(1.6+1.6*h.z)+h.z*1.2; if(v>m){ m=v; o=vec3(h.z,h.w,fract(h.x*7.+h.y*3.)); off=d/R; hh=clamp(1.-q,0.,1.); } } return o; }
`;
const GROUND = `float cd=distance(vW,cameraPosition); vec2 p=vec2(vW.x,-vW.z); vec3 n0=normalize(vN0); float nr=smoothstep(120.,12.,cd), md=smoothstep(900.,150.,cd); mat2 R1=mat2(.8,.6,-.6,.8), R2=mat2(.5,-.866,.866,.5);
  float a=texture2D(uN,R2*p*.0031).r, b=texture2D(uN,R1*p*.019).g, e=texture2D(uN,R2*p*.097).b, fi=nr>0.?.5+grit(R1*p*.31)*1.3:.5, pw=max(length(dFdx(p)),length(dFdy(p))), wf=smoothstep(1.2,4.,pw); if(wf>0.){ vec3 m=mott(R1*p,34.); b=mix(b,.5+(m.x-.5)*1.2,wf); e=mix(e,.5+(m.y-.5)*.8,wf); }      // 멀리서는 작은 무늬가 바둑판처럼 되풀이되지 않게 바꾼다
  float rd=roadD(p), tw=townD(p), br=bareD(p), sd=streamD(p);
  float low=smoothstep(150.,70.,vW.y+(b-.5)*50.+(texture2D(uN,R1*p*.0011).g-.46)*190.)*smoothstep(.935,.980,n0.y+(a-.5)*.04), open=max(max(smoothstep(11.,7.,rd),smoothstep(.10,.35,tw+(b-.5)*.12)),max(low,br)); float wood=1.-smoothstep(.35,.65,open);
  // 숲 바닥
  vec3 c=litter()*(.52+.75*e+.60*mix(.5,fi,nr)); { float lv=smoothstep(26.,7.,cd); if(lv>0.) for(int i=0;i<3;i++){ vec2 q=(i==0?p:i==1?R1*p+3.3:R2*p+7.7)*(i==2?5.:7.5), id=floor(q); float r=h21(id+float(i)*17.), an=r*6.283; vec2 d=mat2(cos(an),sin(an),-sin(an),cos(an))*(fract(q)-.5-.22*vec2(r-.5,fract(r*7.)-.5)); float m=smoothstep(.30,.22,length(d*vec2(1.,1.9)))*step(.30,fract(r*13.)); c=mix(c,litter()*(.55+1.9*fract(r*31.))*mix(vec3(1.),vec3(1.35,.80,.55),fract(r*5.)*uSea.z),m*lv*.85); } } c=mix(c,vec3(.040,.062,.020)*(1.-.75*uSea.w)+vec3(.045,.035,.02)*uSea.w,smoothstep(.50,.68,b*.6+e*.4)*.7);
  // 들과 논밭
  vec3 fld=vec3(0.); if(max(low,tw)>.001){ fld=mix(vec3(.085,.125,.032),vec3(.150,.160,.055),b)*uSea.y+mix(vec3(.10,.15,.035),vec3(.19,.17,.08),b)*uSea.x+mix(vec3(.225,.190,.075),vec3(.115,.128,.048),smoothstep(.40,.60,b))*uSea.z+mix(vec3(.185,.145,.090),vec3(.140,.115,.075),b)*uSea.w; { vec2 q=R1*(p+(vec2(a,b)-.5)*60.)/vec2(88.,54.), id=floor(q); float r=h21(id); fld*=mix(1.,(.72+.55*r)*(1.-.30*smoothstep(.44,.49,max(abs(fract(q.x)-.5),abs(fract(q.y)-.5)))),smoothstep(9000.,2500.,cd)); } fld*=.75+.5*e; }
  c=mix(c,fld,max(low,smoothstep(.12,.4,tw))*(1.-br)); c=mix(c,vec3(.275,.255,.225)*(.6+.8*b),smoothstep(.18,.6,tw)*.75);
  // 너른 마당과 바위 밑의 마사토
  float gz=grit(R2*p*.9)*nr, gy=(fi-.5)*nr; vec3 sand=vec3(.270,.218,.152)*(.62+.35*b+.40*e)*(.80+.42*mix(.5,fi,nr))*(1.+2.2*gz); c=mix(c,mix(sand,mix(vec3(.080,.092,.036),litter(),.35)*(.6+.8*e)*(1.+2.6*gz+gy),smoothstep(.50,.62,b*.45+e*.45+.05+gy*.55+gz*.5)*.85),smoothstep(.30,.75,br+(e-.5)*.3));
  // 먼 숲의 수관
  float hh=0., k=0., pn0=.5; vec2 off=vec2(0.), fw=vec2(length(dFdx(p)),length(dFdy(p))); float px=max(fw.x,fw.y), far=smoothstep(uTree.x,uTree.y,cd)*wood; vec3 cr=vec3(.5); gC=vec4(0.); if(far>.002){ k=smoothstep(5.,1.4,px); float fq=smoothstep(1.,2.6,px), lv=max(log2(px*2.2/6.),0.), l0=floor(lv), fl=smoothstep(.55,1.,lv-l0); vec2 pr=R1*p, sv=stand(p); vec3 mA=mott(pr,6.*exp2(l0)); if(fl>0.) mA=mix(mA,mott(pr,12.*exp2(l0)),fl); mA=.5+(mA-.5)*1.4;
    float pn=pineP(p)+(sv.y-.5)*.60, gr=.42*smoothstep(430.,90.,vW.y); pn0=pn; vec4 w0=texture2D(uN,R1*p*.071), w1=texture2D(uN,R2*p*.27); if(k>.002) cr=crown(p,((w0.xy-.5)*5.+(w1.xy-.5)*3.2)*smoothstep(2.4,.7,px),hh,off); 
    vec3 one=cr.y<pn?pineC(cr.z):decid(clamp(sv.x+gr+(cr.z-.5)*.32,0.,1.)), avg=mix(decid(clamp(sv.x+gr+(mA.x-.5)*.55,0.,1.)),pineC(mA.y),clamp(pn+(mA.y-.5)*.9,0.,1.));
    vec3 col=mix(avg*(.52+.52*mA.z),one*(.60+.40*hh)*mix(1.,.55+.9*w1.b,smoothstep(2.,.5,px)),k); col*=.84+.32*texture2D(uN,R2*p*.0021).b; c=mix(c,vec3(.040,.042,.022),(1.-uSnow)*.72*wood*smoothstep(30.,150.,cd)); c=mix(c,col,far); gC=vec4(off*k,far,hh); }
  // 가파른 산등성이에 드러난 바위
  float rk=smoothstep(.80,.62,n0.y+(b-.5)*.20+(e-.5)*.10)*smoothstep(1500.,2600.,length(vW.xz)); rk=max(rk,smoothstep(.93,.79,n0.y+(b-.5)*.32)*smoothstep(720.,1200.,vW.y)*.72); c=mix(c,vec3(.300,.275,.240)*(.50+.45*b+.4*e),rk*.80);
  if(sd<12.){ float s=smoothstep(5.5,2.5,sd+(e-.5)*4.); c=mix(c,vec3(.34,.32,.29)*(.45+.9*fi),s*.8); }                                                                                         // 골짜기의 돌바닥
  float pt=pathD(p); { float s=smoothstep(1.75,1.0,pt+(e-.5)*1.3); vec3 way=vec3(.255,.195,.130)*(.62+.45*e+.35*fi); c=mix(c,way,s*.92); }
  { float s=smoothstep(5.6,4.2,rd)*(1.-br)*smoothstep(9500.,5000.,cd); c=mix(c,vec3(.105,.105,.108)*(.85+.3*e),s); }
  float sn=uSnow*smoothstep(.42,.62,n0.y*.75+(e-.5)*.35+(b-.5)*.30)*(1.-far*mix(.40+.40*smoothstep(.1,.5,pn0),(cr.y<pn0?.92:.62)*(.35+.65*hh),k))*(1.-.7*rk); sn*=1.-.75*smoothstep(6.5,4.5,rd); sn*=1.-.5*smoothstep(1.8,.9,pt); c=mix(c,vec3(.76,.81,.90)*(.86+.18*e),sn);
  diffuseColor.rgb=c; gH=(e*.55+fi*.10*nr+b*.6)*(1.-far)*md;`;
// order: 무거운 땅을 나무와 바위 뒤에 그려, 가려진 점을 칠하지 않게 한다
const add = (scene, g, m, order, cast = true, recv = true) => { if (g.index.count > 200000) return pieces(g, order === 5 ? 4500 : order === 4 ? 1500 : order === 3 ? 600 : 260).forEach(q => add(scene, q, m, order, cast, recv)); const M = new THREE.Mesh(g, m); M.renderOrder = order; M.castShadow = cast; M.receiveShadow = recv; M.matrixAutoUpdate = false; scene.add(M); return M; };
// 작은 바위의 알갱이와 이끼: 큰 얼룩의 가장자리를 알갱이로 잘게 부순다
export const MOSSY = '{ vec3 nb=abs(normalize(vN0)); vec2 gq=nb.y>.7?vW.xz:(nb.x>nb.z?vW.zy:vW.xy); float s0=grit(gq*.9), s1=grit(gq*2.3+.4), sp=s0*.9+s1*1.1; diffuseColor.rgb*=1.+1.5*sp*smoothstep(60.,14.,cd); float ms=texture2D(uN,vW.xz*.23+vW.y*.17).g*.75+.125+sp*1.5+.10*normalize(vN0).y; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.112,.070),smoothstep(.60,.86,ms)*.62); }';
export const SNOWY = 'float sn0=uSnow*smoothstep(.55,.85,normalize(vN0).y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.83,.90),sn0*.95);';

export function build(scene) {
  const rock = surf('rock'); att(rock, 'aM', A('rock.m'), 4);
  add(scene, rock, std({ roughness: .93 }, { vpars: 'attribute vec4 aM; varying vec4 vM;', vert: 'vM=aM;', pars: 'varying vec4 vM; float gH;\n' + ROCK, albedo: `{ float cd=distance(vW,cameraPosition), nr=smoothstep(60.,6.,cd), md=smoothstep(2600.,300.,cd), dk; vec3 n0=normalize(vN0); vec4 g=gran(vW,n0,vM.y,vM.z,nr,md,dk); vec3 c=g.rgb; vec2 q0=n0.y>.65?vW.xz:vec2(abs(n0.x)>abs(n0.z)?vW.z:vW.x,vW.y); float e=texture2D(uN,vW.xz*.11+vW.y*.05).g, fi=.5+grit(mat2(.8,.6,-.6,.8)*q0*.37)*1.6;
      c*=.36+.64*vM.x; c*=1.-.50*vM.z*(.6+.8*e); float moss=smoothstep(.30,.75,vM.z*1.1+(e-.5)*.7)*(1.-.5*uSnow); c=mix(c,vec3(.070,.080,.040),moss*.34);        // 틈에 낀 이끼
      float vg=smoothstep(.42,.66,vM.w+(e-.5)*.55+(fi-.5)*.25*md); vec3 gs=mix(litter()*.8,vec3(.050,.075,.024),(.62*uSea.y+.35*uSea.x+.15*uSea.z)*(.5+e))*(.5+.9*mix(.5,fi,md)); gs=mix(gs,mix(pineC(.7)*1.3,decAvg(),smoothstep(.45,.6,fi*.5+e*.5)*.55)*(.45+1.1*fi),.72*(1.-.4*uSea.w)); c=mix(c,gs,vg*.92);
      float sn=uSnow*smoothstep(.50,.72,n0.y*.80+(e-.5)*.30+vM.w*.18+vM.z*.10); c=mix(c,vec3(.80,.84,.91),sn*.95); diffuseColor.rgb=c; gH=g.a*(1.-.8*max(sn,vg))+(vg*(fi*.05+e*.35))*md; gH*=smoothstep(5000.,700.,cd)*1.15; }`,
    bump: 'hg=gH; hs=1.-gSm;', occ: 'reflectedLight.indirectDiffuse*=.22+.78*vM.x*vM.x; reflectedLight.directDiffuse*=.62+.38*smoothstep(.05,.45,vM.x);', emit: NIGHTL }), 2);
  const gm = std({ roughness: .97 }, { pars: 'float gH; vec4 gC;\nfloat grit(vec2 p){ return texture2D(uN,p).r-textureLod(uN,p,5.).r; }\n' + LAND, albedo: GROUND, bump: 'hg=gH; if(gC.z>.01){ vec3 q=normalize(vN0); normal=normalize((viewMatrix*vec4(normalize(q+vec3(gC.x,0.,-gC.y)*.62*gC.z),0.)).xyz); }', occ: 'reflectedLight.indirectDiffuse*=1.-.30*gC.z*(1.-gC.w); reflectedLight.directDiffuse*=smoothstep(-.02,.16,dot(normalize(vN0),uSun));', emit: NIGHTL + 'totalEmissiveRadiance+=vec3(1.,.62,.28)*uCity*smoothstep(.25,.9,townD(vec2(vW.x,-vW.z)))*.035;' });
  add(scene, surf('land'), gm, 3); add(scene, surf('mid'), gm, 4); add(scene, surf('far'), gm, 5, false, false);
  { // 바다: 땅보다 먼저 그려 물가에서 깜박이지 않게 한다 (백록담의 land.js에서 가져와 줄임)
    const M = new THREE.Mesh(new THREE.CircleGeometry(75000, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vW;\n${HEAD}
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=(texture2D(uWN,vW.xz*.00031+uT*.0004).xy-.5)*.5+(texture2D(uWN,vW.zx*.0013-uT*.0010).yx-.5)*.6; vec3 n=normalize(vec3(s.x*.22,1.,s.y*.22)); float c=max(dot(n,V),0.), F=.02+.80*pow(1.-c,5.); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 sky=mix(airCol(R),uZen*1.15,pow(R.y,.45));
        float dl=max(uSun.y,0.); vec3 col=mix(vec3(.005,.042,.088)*(uZen*1.7+uHor*.6+uSunC*.14*dl)+vec3(.0010,.0020,.0036),sky,F); if(uSunC.r>.001){ vec3 H=normalize(V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 e=-H.xz/max(H.y,.02)+s*.25; float sg=.010; float p=exp(-dot(e,e)/(2.*sg))/(6.283*sg); col+=min(uSunC*p*(.02+.98*pow(1.-max(dot(H,V),0.),5.))*(.5+texture2D(uN,vW.xz*.0021+uT*.003).r)/(4.*max(V.y,.035)*1.6),mix(vec3(3.),vec3(2.4,1.2,.5),uLow)); }
        gl_FragColor=vec4(hazed(min(col,6.),vW),1.); }` })); M.frustumCulled = false; M.renderOrder = -3; scene.add(M);
  }
  // 모델(.glb)에서 읽는 것: 철계단, 쉼터, 흔들바위, 계조암, 신흥사, 통일대불, 건물, 호수
  const BV = 'float a0=texture2D(uN,vW.xz*.9+vW.y*.7).r, a1=texture2D(uN,vW.xz*.13+vW.y*.11).g;', M = {
    Steel: std({ vertexColors: true, roughness: .62, metalness: .15, flatShading: true }, { albedo: BV + 'diffuseColor.rgb*=.75+.5*a0; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.09,.045),smoothstep(.62,.8,a0)*.4);' + SNOWY.replace('.95);', '.7);'), emit: NIGHTL }),
    Timber: std({ vertexColors: true, roughness: .9, flatShading: true }, { albedo: BV + 'diffuseColor.rgb*=.6+.8*a0;' + SNOWY, emit: NIGHTL }),
    Boulder: std({ roughness: .93 }, { pars: 'float gB;\n' + ROCK, albedo: `{ float cd=distance(vW,cameraPosition), dk; gRun=.30; vec4 g=gran(vW,normalize(vN0),.62,.1,smoothstep(60.,6.,cd),smoothstep(900.,100.,cd),dk); diffuseColor.rgb=g.rgb*(.62+.38*smoothstep(-.6,.3,normalize(vN0).y)); gB=g.a*.55; ${MOSSY} }` + SNOWY, emit: NIGHTL, bump: 'hg=gB; hs=1.-gSm;' }),
    Temple: std({ vertexColors: true, roughness: .85, flatShading: true }, { albedo: BV + `{ vec3 n=normalize(vN0); float wood=step(.05,diffuseColor.r-diffuseColor.b); float gr=smoothstep(.07,.03,abs(fract(vW.y*4.2)-.5))+0.; if(wood>.5&&abs(n.y)<.5&&diffuseColor.r<.42&&diffuseColor.r>.25&&diffuseColor.g>.12) diffuseColor.rgb*=1.-.5*gr; else if(wood<.5) diffuseColor.rgb*=(.8+.4*a0)*(1.-.35*smoothstep(.06,.0,abs(fract(vW.y*1.8+.5)-.5))); }` + SNOWY, emit: NIGHTL + '{ float w=step(.10,diffuseColor.r-diffuseColor.b)*step(.12,diffuseColor.g)*step(abs(normalize(vN0).y),.5); totalEmissiveRadiance+=vec3(1.,.56,.22)*uLamp*w*.30; }' }),
    Roof: std({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }, { albedo: BV + `{ vec3 n=normalize(vN0); vec2 d=normalize(abs(n.x)+abs(n.z)>.02?n.xz:vec2(1.,0.)); float cd=distance(vW,cameraPosition), u=dot(vW.xz,vec2(-d.y,d.x)), r=.5+.5*cos(u*19.); diffuseColor.rgb*=mix(.85,.45+.85*r,smoothstep(160.,50.,cd))*(.8+.4*a0)*(1.-.25*smoothstep(.62,.75,a1)); }` + SNOWY, emit: NIGHTL }),
    Bronze: std({ vertexColors: true, roughness: .42, metalness: .55 }, { albedo: BV + 'diffuseColor.rgb*=(.8+.5*a1)*1.6; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.17,.13),smoothstep(.55,.8,a0*.5+a1*.5)*.5);' + SNOWY, emit: NIGHTL + 'totalEmissiveRadiance+=vec3(1.,.62,.30)*uLamp*(.045+.10*max(0.,-normalize(vN0).y+.45))*(.5+1.2*a1);' }),
    House: std({ vertexColors: true, roughness: .85, flatShading: true }, { pars: 'float gW;', albedo: BV + `{ vec3 n=normalize(vN0); float wl=step(abs(n.y),.4); vec2 q=vec2(dot(vW.xz,vec2(-n.z,n.x))/3.4,vW.y/3.1), f=fract(q); float win=wl*step(.25,f.x)*step(f.x,.75)*step(.35,f.y)*step(f.y,.8)*step(.42,diffuseColor.r); gW=win*step(.55,h21(floor(q)+3.)); diffuseColor.rgb=mix(diffuseColor.rgb*(.85+.3*a0),vec3(.10,.13,.16),win*.8); }` + SNOWY, emit: NIGHTL + 'totalEmissiveRadiance+=vec3(1.,.66,.34)*uLamp*gW*.9;' }),
    Water: named('Water', std({ color: 0x0c2a2e, roughness: .12 }, { albedo: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.78,.85),uSnow*.6);', emit: 'totalEmissiveRadiance+=mix(uZen,uHor,.4)*.10;' }))
  }; const parts = {};
  MODEL.scene.updateMatrixWorld(true); const L = []; MODEL.scene.traverse(o => o.isMesh && L.push(o)); for (const o of L) { const m = M[o.material.name]; if (!m) continue; o.material = m; o.castShadow = o.receiveShadow = true; parts[o.name] = o; scene.add(o); }
  { // 흔들바위는 밑점을 축으로 흔들리게 따로 둔다
    const [x, y, z] = D.stone, o = parts.RockingStone, p = new THREE.Group(); p.position.set(x, z - .02, -y); o.position.sub(p.position); p.add(o); scene.add(p); parts.stone = p;
  }
  { // 속초: 건물 자리와 층수는 지도, 층수가 없는 것은 추정
    const T = rows('town', 6), g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), I = new THREE.InstancedMesh(g, std({ roughness: .85 }, { vpars: 'varying float vHi;', vert: 'vHi=length(instanceMatrix[1].xyz);', pars: 'varying float vHi; float gW;', albedo: '{ vec3 n=normalize(vN0); vec2 q=vec2(dot(vW.xz,vec2(-n.z,n.x))/3.6,vW.y/3.); float w=step(abs(n.y),.4), f=smoothstep(9000.,2000.,distance(vW,cameraPosition)); vec2 r=fract(q); float win=w*step(.22,r.x)*step(r.x,.78)*step(.3,r.y)*step(r.y,.8); gW=w*mix(.09,win*step(.5,h21(floor(q))),f); diffuseColor.rgb=mix(vColor.rgb,vec3(.12,.15,.18),win*.65*f+.18*w*(1.-f)); }' + SNOWY, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.1,.13,.22)*uNight*.8+vec3(1.,.68,.36)*uLamp*gW*.75;' }), T.length), o = new THREE.Object3D(), c = new THREE.Color();
    T.forEach((t, i) => { o.position.set(t[0], t[2] - 2, -t[1]); o.scale.set(t[3], t[5] + 2, t[4]); o.updateMatrix(); I.setMatrixAt(i, o.matrix); const h = (i * 37 % 97) / 97, k = (i * 53 % 89) / 89; t[5] > 15 ? c.setRGB(.62 - .1 * h, .60 - .08 * h, .56 - .05 * k, THREE.LinearSRGBColorSpace) : h < .3 ? c.setRGB(.10, .17, .28, THREE.LinearSRGBColorSpace) : h < .5 ? c.setRGB(.33, .13, .08, THREE.LinearSRGBColorSpace) : c.setRGB(.42 + .15 * k, .40 + .13 * k, .36 + .1 * k, THREE.LinearSRGBColorSpace); I.setColorAt(i, c); }); I.frustumCulled = false; scene.add(I);
  }
  return parts;
}
