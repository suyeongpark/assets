import * as THREE from 'three';
import { NOISE, EQUI } from './glsl.js';
import { gray, CRATER } from './skin.js';
import landURL from './data/earth_land.webp';
import colorURL from './data/earth_color.webp';
import reliefURL from './data/earth_relief.webp';
import nightURL from './data/earth_night.webp';
// 천체 하나를 네모 한 장으로 그린다. 화소마다 시선과 공(타원체)이 만나는 곳을 풀기 때문에 아무리 가까이 가도 가장자리가 각지지 않는다.
// 거리는 모두 그 천체의 반지름으로 나눈 값이고, 카메라와의 차이는 JS의 배정밀도로 빼서 넘긴다. 그래서 실제 비율에서도 떨리지 않는다
export const LIGHT = 1.12;   // 햇빛을 받는 흰 면의 밝기. 태양에서 멀어도 같게 둔다(사진기의 노출을 맞춘 셈)

const VERT = `uniform vec3 uCs; uniform float uH,uR; uniform bool uFull; varying vec3 vRay;
void main(){ if(uFull){ vRay=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.)*mat3(viewMatrix); gl_Position=vec4(position.xy,0.,1.); return; }
  vec3 n=normalize(uCs), a=normalize(cross(abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),n)), b=cross(n,a); vRay=uCs+(a*position.x+b*position.y)*uH; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*vRay*uR,1.); p.z=0.; gl_Position=p; }`;
export const HEAD = `precision highp float; precision highp int; varying vec3 vRay; uniform float logDepthBufFC; uniform mat3 uM; uniform vec3 uC,uAx,uSun; uniform float uPx,uR,uSa,uT; uniform vec4 uOcc[4]; uniform vec3 uRed; uniform vec4 uAtm; uniform float uMie;
#define K ${LIGHT.toFixed(2)}
${NOISE}${EQUI}
float hg(float c, float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5); }
// 다른 천체에 가려 햇빛이 남는 정도(본그림자와 반그림자). 실제 거리와 크기로 계산한다
vec3 eclipse(vec3 P){ float v=1., u=0.; for(int i=0;i<4;i++){ vec4 o=uOcc[i]; if(o.w<=0.) break; vec3 q=o.xyz-P; float l=length(q); if(dot(q,uSun)<0.) continue; float ro=o.w/l, sep=length(cross(q/l,uSun)), x=(uSa+ro-sep)/(2.*min(uSa,ro)); if(x<=0.) continue; float c=smoothstep(0.,1.,x)*min(1.,ro*ro/(uSa*uSa)); v*=1.-c; u=max(u,c); } return vec3(v)+uRed*u*u; }
// 대기: 시선을 열 토막으로 나눠 산란한 빛을 더한다. 해 쪽으로 지나온 공기의 양은 채프먼 함수의 근사식으로 구한다
float chap(float X, float mu){ float c=sqrt(1.5708*X); if(mu>=0.) return c/((c-1.)*mu+1.); float x0=sqrt(max(1.-mu*mu,1e-6))*X, c0=sqrt(1.5708*x0); return min(2.*c0*exp(min(X-x0,60.))-c/((c-1.)*-mu+1.),1e5); }
vec3 air(vec3 c, vec3 d, float tc, float b, float te, vec3 S, out vec3 ext){ ext=vec3(1.); float H=uAtm.w, Ra=1.+7.*H; if(H<=0.||b>Ra||tc<0.&&length(c)>Ra) return vec3(0.); float ha=sqrt(Ra*Ra-b*b), t0=max(0.,tc-ha), t1=b<1.?te:tc+ha, dt=(t1-t0)/10., od=0.; vec3 sum=vec3(0.);
  for(int i=0;i<10;i++){ vec3 x=d*(t0+(float(i)+.5)*dt)-c; float r=length(x), de=exp(-(r-1.)/H)*dt/H; od+=de*.5; sum+=de*exp(-uAtm.rgb*(od+exp(-(r-1.)/H)*chap(r/H,dot(x/r,S)))); od+=de*.5; }
  ext=exp(-uAtm.rgb*od); float m=dot(d,S); return (uAtm.rgb*.75*(1.+m*m)+uMie*hg(m,.76)*.6)*sum*K*.25; }
`;
// 시선과 타원체. p: 공 위의 점, P: 실제 자리, N: 바깥 법선, V: 카메라 쪽, t: 거리, fp: 화소 하나의 크기, cov: 가장자리를 부드럽게 하는 넓이
const HIT = `vec3 D=normalize(vRay), Db=uM*D, c=uC/uAx, d=Db/uAx; float sc=length(d); d/=sc; float tc=dot(c,d); vec3 q=c-d*tc; float b=length(q), w=max(uPx*max(tc,.02),1e-6)*.75, cov=tc>0.?smoothstep(1.+w,1.-w,b):0., h=sqrt(max(0.,1.-b*b)); vec3 p=normalize(-q-d*h), P=p*uAx, N=normalize(p/uAx), V=-Db; float t=(tc-h)/sc, fp=uPx*max(t,.0)/max(.12,dot(N,V)); vec3 col=vec3(0.), ext=vec3(1.); float fwd=-(viewMatrix*vec4(D,0.)).z;`;
const OUT = `float dz=cov>.5?t:1e30; gl_FragDepth=dz>1e29?1.:log2(1.+dz*uR*fwd)*logDepthBufFC*.5; gl_FragColor=vec4(col,al);`;
const AIR = `vec3 Sa=normalize(uSun/uAx), ins=air(c,d,tc,b,tc-h,Sa,ext); if(cov>0.&&uOcc[0].w>0.) ins*=mix(vec3(1.),eclipse(P),cov); col=col*ext*cov+ins; float al=cov;`;

const ROCK = `uniform samplerCube uCol,uNor; uniform float uSoft,uPit; ${CRATER}
void main(){ ${HIT} if(cov<=0.&&uAtm.w<=0.) discard;
  if(cov>0.){ vec3 a=textureCube(uCol,p).rgb; a*=a; a/=1.+.45*a*a; vec3 n=p+(textureCube(uNor,p).xyz-.502)/.75;
    // 가까이서만 보이는 잔무늬
    if(fp<.006){ float k=smoothstep(.006,.0015,fp); vec4 u=fbm(p*70.,3); n-=(u.yzw-p*dot(u.yzw,p))*.0011*70.*.09*k*(1.-uSoft); a*=1.+.10*u.x*k; } if(fp<.0014){ float k=smoothstep(.0014,.0004,fp); vec4 u=fbm(p*330.,4); n-=(u.yzw-p*dot(u.yzw,p))*.00022*330.*.10*k*(1.-uSoft); a*=1.+.14*u.x*k; }
    // 공기가 없는 천체: 구운 그림보다 작은 충돌구를 가까울 때만 더한다
    if(uPit>0.&&fp<.0034){ vec3 g=vec3(0.); float tn=0., k=smoothstep(.0034,.0016,fp); craters(p,54.,.34*uPit,.15,.55*k,61,g,tn); a*=1.+tn*.22*k; tn=0.; k=smoothstep(.0014,.0006,fp); if(k>0.){ craters(p,142.,.36*uPit,.1,.50*k,71,g,tn); a*=1.+tn*.20*k; } tn=0.; k=smoothstep(.0005,.0002,fp); if(k>0.){ craters(p,410.,.36*uPit,.1,.45*k,81,g,tn); a*=1.+tn*.20*k; } n-=g-p*dot(g,p); }
    n=normalize(n/uAx); float NL=dot(n,uSun), N0=dot(N,uSun), l=max(NL,0.)*smoothstep(-.05,.09,N0), nv=max(dot(n,V),.04); l=uAtm.w>.004&&uAtm.w<.006?l:mix(l,l*2./(l+nv),.55); col=a*(K*l*eclipse(P)+.006); }
  ${AIR} ${OUT} }`;

const RING = `uniform sampler2D uRing; uniform vec2 uRr;
vec4 ringAt(float r){ float u=(r-uRr.x)/(uRr.y-uRr.x); vec4 a=texture2D(uRing,vec2(u,.5)); a.a=u>0.&&u<1.?-log(max(1.-a.a,.012)):0.; return a; }   // a: 광학적 두께
// 고리: 시선이 적도면과 만나는 곳. 행성 그림자가 지고, 해의 반대쪽에서 보면 빛이 스며 나온 만큼만 밝다
vec4 ring(vec3 Db, out float tr){ tr=1e30; if(uRr.y<=0.||abs(Db.z)<1e-7) return vec4(0.); float k=uC.z/Db.z; if(k<=0.) return vec4(0.); vec3 X=Db*k-uC; float r=length(X.xy); vec4 a=ringAt(r); if(a.a<=0.) return vec4(0.); tr=k;
  float mu=max(abs(Db.z),.02), m0=max(abs(uSun.z),.02), op=1.-exp(-a.a/mu), fpr=uPx*k; bool lit=uSun.z*uC.z<0.; if(fpr<.0006){ float th=atan(X.y,X.x), g=noise(vec3(r*900.,th*34.,1.))+.6*noise(vec3(r*3600.,th*150.,4.)); a.rgb*=1.+.22*g*smoothstep(.0006,.0001,fpr); }
  float L=lit?mix(.42,1.,smoothstep(.0,.30,m0))*(1.-exp(-a.a*(1./mu+1./m0)))/max(op,.05):1.7*a.a*exp(-a.a*2.1)+.035; L=min(L,1.15);
  vec3 x=X/uAx, s=normalize(uSun/uAx); float u=dot(x,s); float sh=u<0.?smoothstep(.988,1.010,length(x-s*u)):1.; float ph=1.+.35*pow(max(dot(-Db,uSun),0.),8.); return vec4(a.rgb*K*.52*L*ph*(sh+.012),op); }
float ringShade(vec3 P){ if(uRr.y<=0.||P.z*uSun.z>=0.) return 1.; vec2 x=P.xy-uSun.xy*P.z/uSun.z; return mix(1.,exp(-min(ringAt(length(x)).a/max(abs(uSun.z),.10),4.)),.92); }
`;
const GAS = `uniform samplerCube uCol; uniform float uLimb,uFine; ${RING}
void main(){ ${HIT} float tr; vec4 rg=ring(Db,tr); if(cov<=0.&&uAtm.w<=0.&&rg.a<=0.) discard;
  if(cov>0.){ vec3 pw=p; if(fp<.0022&&uFine>0.) pw+=fbm(vec3(p.xy*70.,p.z*150.),3).yzw*.0011*smoothstep(.0022,.0006,fp); vec3 a=textureCube(uCol,pw).rgb; if(fp<.004&&uFine>0.){ float k=smoothstep(.004,.0007,fp)*uFine, l=dot(a,vec3(.4)); vec4 u=fbm(vec3(p.xy*34.,p.z*150.)+l*9.,4); a*=1.+.075*u.x*k; } a*=a; float NL=dot(N,uSun), nv=max(dot(N,V),0.), l=smoothstep(-.02,.22,NL)*max(NL+.02,0.); l=pow(l,.86); col=a*(K*l*mix(1.,pow(nv,.32),uLimb)*eclipse(P)*ringShade(P)+.004); }
  ${AIR} if(rg.a>0.){ bool front=tr<t; float v=front?1.:1.-cov; col=mix(col,rg.rgb,front?rg.a:rg.a*v); al=front?1.-(1.-al)*(1.-rg.a):al+(1.-al)*rg.a; if(front&&rg.a>.5) { t=tr; cov=1.; } else if(cov<=.5&&rg.a>.5){ t=tr; cov=1.; } } ${OUT} }`;

export const EARTH = `uniform samplerCube uCol; uniform sampler2D uLand,uTint,uRelief,uNight; uniform float uCloud,uDrift;
vec3 turn(vec3 p, float a){ float s=sin(a), k=cos(a); return vec3(k*p.x-s*p.y,s*p.x+k*p.y,p.z); }
float cloud(vec3 p, float fp, float bias){ vec3 x=turn(p,-uDrift); float a=textureLod(uCol,x,max(0.,log2(max(fp,1e-6)*640.))+bias).a; if(fp<.003&&bias<1.){ float k=smoothstep(.003,.0006,fp); vec4 u=fbm(x*52.,3); a=clamp(a+(u.x*.34*k)*smoothstep(.02,.25,a)*smoothstep(1.,.55,a),0.,1.); if(fp<.0006) a=clamp(a+fbm(x*260.,4).x*.30*smoothstep(.0006,.0002,fp)*smoothstep(.02,.30,a)*smoothstep(1.,.6,a),0.,1.); } return a; }
void main(){ ${HIT} if(cov<=0.&&b>1.+7.*uAtm.w) discard;
  if(cov>0.){ float la=p.z; vec3 e=normalize(vec3(-p.y,p.x,1e-5)), nn=cross(p,e); float ln=equi(uLand,p,0.,1.).r; if(fp<.0012) ln+=noise(p*620.)*.10*smoothstep(.0012,.0004,fp); float aa=clamp(fp*260.,.05,.45), land=smoothstep(.5-aa,.5+aa,ln);
    float hh=equi(uRelief,p,2.,3.).r, sx=slope(equi(uRelief,p,0.,3.).r)*.05, sy=slope(equi(uRelief,p,1.,3.).r)*.05;
    // 땅: 식생 지도의 빛깔을 위성에서 본 밝기로 낮춘다
    vec3 g=equi(uTint,p,0.,1.).rgb; g=pow(g,vec3(2.2)); float lum=dot(g,vec3(.3,.6,.1)), ice=smoothstep(.03,.085,g.b-g.r)*smoothstep(.5,.62,g.b); ice=max(ice,smoothstep(-.905,-.93,la)); float pale=(1.-ice)*smoothstep(.16,.03,g.r-g.b)*smoothstep(.45,.60,g.r); float veg=clamp((g.g-g.r*.93)*5.5,0.,1.); vec3 soil=mix(g*g,vec3(dot(g*g,vec3(.4,.4,.2))),.25)*vec3(.84,.64,.44)*.92, green=mix(vec3(.036,.062,.012),vec3(.125,.135,.035),smoothstep(.25,.66,lum)); vec3 a=mix(soil,green,veg); a=pow(a,vec3(1.08))*.92; a=mix(a,mix(vec3(.21,.155,.095),vec3(.135,.130,.075),smoothstep(.80,.90,la))*(lum*1.45),pale); a=mix(a,vec3(.80,.84,.88),max(ice,smoothstep(.90,.96,hh+.05*noise(p*160.)*smoothstep(.02,.004,fp)+length(vec2(sx,sy))*.8-.03)*.75*(1.-ice)));
    float dt=0.; if(fp<.004){ vec4 u=fbm(p*95.,4); dt=u.x*smoothstep(.004,.001,fp); a*=1.+.22*dt; }
    // 바다: 얕은 곳은 옥빛, 깊은 곳은 짙은 남색
    float dep=clamp((.502-hh)/.5,0.,1.); vec3 sea=mix(vec3(.010,.060,.082),vec3(.0045,.020,.058),smoothstep(.05,.42,dep)); sea=mix(sea,vec3(.0025,.0095,.034),smoothstep(.4,.95,dep)); float si=smoothstep(.962,.985,abs(la)+.012*noise(p*22.)+.006*noise(p*70.))*(la>0.?1.:.6); 
    vec3 n=normalize(N-(e*sx+nn*sy)*7.*land); float NL=dot(N,uSun), l=max(dot(n,uSun),0.)*smoothstep(-.04,.10,NL); vec3 sunT=exp(-uAtm.rgb*min(chap(1./uAtm.w,NL),60.)), ec=eclipse(P);
    float cl=cloud(p,fp,0.)*uCloud, cs=cloud(normalize(p+(uSun-p*NL)*.006),fp,1.)*uCloud; vec3 base=mix(sea,vec3(.62,.68,.73),si*.85); 
    vec3 Hh=normalize(uSun+V); float nh=max(dot(N,Hh),0.), ro=.38+.05*noise(p*30.), a2=ro*ro*ro*ro, dd=nh*nh*(a2-1.)+1., fr=.02+.98*pow(1.-max(dot(V,Hh),0.),5.); float gt=a2/(3.14159*dd*dd)*fr*.30/max(.08,dot(N,V)); vec3 dif=mix(base,a,land)*K*l*(1.-.62*cs); dif+=vec3(1.,.93,.80)*K*gt*max(NL,0.)*(1.-land)*(1.-si)*(1.-cs)*1.15;
    float cd=clamp(1.-(cs-cl)*1.3,.45,1.15); vec3 cc=vec3(.97,.98,1.)*K*pow(max(NL,0.),.9)*smoothstep(-.03,.12,NL)*cd; col=(dif*(1.-cl*.94)*sunT+cc*cl*.94*mix(sunT,vec3(1.),smoothstep(-.02,.32,NL)*.92))*ec+vec3(.0012,.0018,.0035);
    // 밤의 불빛
    float dk=smoothstep(.02,-.16,NL); if(dk>0.){ float ni=equi(uNight,p,0.,1.).r; ni*=ni; if(fp<.0016) ni*=1.+.9*noise(p*700.)*smoothstep(.0016,.0005,fp); col+=mix(vec3(1.,.60,.27),vec3(1.,.88,.66),smoothstep(.0,.6,ni))*ni*1.5*dk*(1.-.80*cl); } }
  ${AIR} ${OUT} }`;

// 태양. 쌀알무늬는 알아볼 수 있게 실제보다 훨씬 크게 그렸다
export const SUN = `uniform float uGlare;
vec3 heat(float v){ return mix(mix(vec3(.22,.028,.002),vec3(.88,.27,.025),smoothstep(0.,.42,v)),mix(vec3(1.02,.60,.13),vec3(1.28,1.04,.62),smoothstep(.56,.92,v)),smoothstep(.34,.70,v)); }
vec2 cells(vec3 q){ ivec3 o=ivec3(floor(q)); float a=9., b=9.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){ ivec3 v=o+ivec3(i,j,k); vec3 r=h33(v,3); float d=distance(q,vec3(v)+.5+.42*sin(uT*.35+r*6.283)); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return vec2(a,b); }
// 흑점: 위도 8~30도에 짝지어 있다
vec2 spots(vec3 p){ float u=0., pn=0.; for(int i=0;i<16;i++){ vec3 r=h33(ivec3(i/2,5,1),7), s=h33(ivec3(i,8,2),9); vec3 m=at(r.x*360.+(float(i%2)-.5)*(9.+6.*r.z),(r.y<.5?-1.:1.)*(9.+20.*r.z)+s.y*2.5); float R=(i%2==0?2.9:1.9)*(.35+1.0*s.x*s.x), t=arc(p,m)/R+.16*noise(p*42.+float(i)); u=max(u,smoothstep(.52,.38,t)); pn=max(pn,smoothstep(1.06,.90,t)*(.72+.28*sin(atan(dot(p-m,cross(m,vec3(0.,0.,1.))),p.z-m.z)*26.))); } return vec2(u,pn); }
void main(){ ${HIT} float al=cov; vec3 lit=vec3(0.);
  if(cov>0.){ float mu=sqrt(max(0.,1.-b*b)); vec4 lo=fbm(p*5.+vec3(0.,0.,uT*.01),4); vec3 q=p+lo.yzw*.006; float f1=smoothstep(.016,.0022,fp), f2=smoothstep(.010,.0016,fp), v=.60+.10*lo.x; vec2 s=spots(p);
    if(f1>0.){ vec2 g=cells(q*44.); v+=(smoothstep(.0,.42,g.y-g.x)-.62)*.27*f1*(1.-.8*s.y); } if(f2>0.){ vec2 g=cells(q*150.+3.); v+=(smoothstep(.0,.42,g.y-g.x)-.62)*.20*f2*(1.-.8*s.y); }
    float act=smoothstep(.10,.55,noise(p*4.2+2.)+.35*noise(p*13.)-1.6*abs(abs(p.z)-.30)+.1); v+=.16*act*smoothstep(.0,.5,noise(p*36.+vec3(uT*.03)))*(1.3-mu); v=mix(v,.33+.10*noise(p*90.),s.y*.9); v=mix(v,.05,s.x); float ld=.42+.58*pow(mu,.62); col=heat(clamp(v*mix(.72,1.,mu)+.04,0.,1.))*ld*1.08; }
  // 가장자리의 불꽃과 홍염: 시선이 태양에 가장 가까워지는 점에서 읽으므로 태양과 함께 돈다
  if(tc>0.&&b>.985&&b<1.34){ vec3 m=-q/b; float hh=b-1.; vec4 n=noised(m*7.+1.); float big=smoothstep(.10,.42,noise(m*3.1+4.)+.25*n.x); vec3 w=m*20.+n.yzw*.55+vec3(0.,0.,uT*.05); float r1=1.-abs(noise(w+m*hh*30.))*2.9, r2=1.-abs(noise(w*2.6+m*hh*70.-uT*.09))*2.6; float top=.022+.17*big*(.4+.6*smoothstep(-.3,.5,n.x)); float fl=clamp(r1*.7+r2*.45,0.,1.)*smoothstep(top,top*.1,hh)*(big*1.15+.05); fl+=.8*exp(-max(hh,0.)/.0065)*(.55+.45*noise(m*90.+uT*.2)); lit+=mix(vec3(1.05,.20,.03),vec3(1.4,.62,.16),clamp(fl*.7-.1,0.,1.))*fl*(1.-cov); }
  // 코로나와 눈부심
  if(tc>0.&&b>.98){ vec3 m=uM[1]; vec3 x=vRay-uCsF*dot(vRay,uCsF)/dot(uCsF,uCsF); vec3 nq=-q/max(b,1e-3); float st=.62+.55*noise(nq*2.6+3.)+.32*noise(nq*7.)+.16*noise(nq*19.); float r=max(b,1.); vec3 co=vec3(1.,.72,.42)*pow(r,-3.6)*max(st,.0)*.40+vec3(1.,.60,.28)*pow(r,-2.)*.035*max(st,.2); lit+=co*(1.-cov)*smoothstep(uH2,uH2*.35,b); }
  col=col*cov+lit; ${OUT} }`.replace('vec3 m=uM[1]; vec3 x=vRay-uCsF*dot(vRay,uCsF)/dot(uCsF,uCsF); ', '').replace('uniform float uGlare;', 'uniform float uH2;');

// 깊이만 다시 적는 판(b.shape). 천체는 먼 것부터 덧그리므로, 앞에 있는 천체의 대기나 고리 둘레의 빈 곳이 뒤에 있는 천체의 깊이를 지운다. 깊이를 읽는 화풍을 켰을 때만 그린다
const SHAPE = ring => `void main(){ ${HIT} float tr=1e30; ${ring} if(cov<=.5) discard; gl_FragDepth=log2(1.+t*uR*fwd)*logDepthBufFC*.5; gl_FragColor=vec4(0.); }`;
const geo = new THREE.PlaneGeometry(2, 2), PARTS = { rock: ROCK, gas: GAS, earth: EARTH, sun: SUN };
const v3 = () => ({ value: new THREE.Vector3() });
export const REACH = { sun: 5 };   // 네모의 크기 [반지름]
export function makeBall(b, U) {
  const own = { uCs: v3(), uC: v3(), uH: { value: 1 }, uR: { value: 1 }, uFull: { value: false }, uM: { value: new THREE.Matrix3() }, uAx: { value: new THREE.Vector3(...b.ax) }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uSa: { value: .005 }, uOcc: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uRed: { value: new THREE.Vector3() }, uAtm: { value: new THREE.Vector4() }, uMie: { value: 0 }, uCol: { value: null }, uNor: { value: null }, uPit: { value: { io: 0, europa: 0, triton: 0, enceladus: .3, pluto: .35, eris: .5, makemake: .5, mars: .30, ganymede: .7 }[b.n] ?? 1 }, uSoft: { value: b.n === 'europa' || b.n === 'enceladus' || b.n === 'pluto' ? .5 : 0 } };
  if (b.atm) { own.uAtm.value.set(...b.atm.slice(0, 4)); own.uMie.value = b.atm[4]; }
  if (b.kind === 'gas') Object.assign(own, { uRing: { value: b.ring ? ringTexture(b.n) : null }, uRr: { value: new THREE.Vector2(...(b.ring || [0, 0])) }, uLimb: { value: { jupiter: 1, saturn: 1, uranus: .8, neptune: 1 }[b.n] ?? .25 }, uFine: { value: { jupiter: 1, saturn: .5, neptune: .5 }[b.n] ?? 0 } });
  if (b.kind === 'earth') Object.assign(own, { uLand: U.uLand, uTint: U.uTint, uRelief: U.uRelief, uNight: U.uNightMap, uCloud: { value: 1 }, uDrift: { value: 0 } });
  if (b.kind === 'sun') own.uH2 = { value: REACH.sun };
  const m = new THREE.ShaderMaterial({ uniforms: { ...own, uPx: U.uPx, uT: U.uT }, vertexShader: VERT, fragmentShader: HEAD + PARTS[b.kind], blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; b.shape = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: VERT, fragmentShader: HEAD + (b.kind === 'gas' ? RING + SHAPE('vec4 rg=ring(Db,tr); if(rg.a>.5&&(tr<t||cov<=.5)){ t=tr; cov=1.; }') : SHAPE('')), colorWrite: false, side: THREE.DoubleSide })); b.shape.frustumCulled = b.shape.visible = false; b.shape.renderOrder = 40; mesh.add(b.shape); b.reach = b.ring ? b.ring[1] + .02 : REACH[b.kind] || 1.02 + 7 * (b.atm?.[3] || 0); return mesh;
}
export async function loadEarth(U) { const im = await createImageBitmap(await (await fetch(colorURL)).blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none' }), t = new THREE.Texture(im); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; const [a, r, n] = await Promise.all([gray(landURL), gray(reliefURL), gray(nightURL)]); U.uTint = { value: t }; U.uLand = { value: a }; U.uRelief = { value: r }; U.uNightMap = { value: n }; }

// ── 고리의 단면: 빛깔과 불투명도. 틈의 자리는 공개된 값[행성 반지름], 가는 줄무늬는 만든 것
export function ringProfile(n, N = 4096) {
  const [r0, r1] = n === 'saturn' ? [1.11, 2.35] : [1.6, 2.02], d = new Uint8Array(N * 4); let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, ln = f => { const t = Array.from({ length: Math.ceil(f) + 3 }, rnd); return u => { const x = u * f, i = Math.floor(x), k = x - i, w = k * k * (3 - 2 * k); return t[i] * (1 - w) + t[i + 1] * w - .5; }; }, L = [23, 61, 170, 470, 1300].map(ln), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, band = (x, a, b, w = .004) => ss(a - w, a + w, x) * (1 - ss(b - w, b + w, x));
  const U = [[1.6372, .0004, .3], [1.6522, .0004, .3], [1.6659, .0004, .3], [1.7496, .0005, .4], [1.7863, .0006, .4], [1.8341, .0004, .3], [1.8627, .0004, .5], [1.9003, .0005, .5], [2.0012, .0022, .85]];
  for (let i = 0; i < N; i++) {
    const u = (i + .5) / N, r = r0 + u * (r1 - r0), f = L.reduce((q, l, k) => q + l(u) * [.5, .8, .8, .7, .5][k], 0); let tau, c = [1, .88, .70];
    if (n === 'saturn') {
      const B1 = band(r, 1.525, 1.66), B2 = band(r, 1.66, 1.95), A = band(r, 2.026, 2.2695, .0025), C = band(r, 1.239, 1.525); tau = .012 * band(r, 1.12, 1.239, .02) + C * (.09 + .09 * Math.max(0, f + .2) + .05 * ss(1.24, 1.5, r)) + B1 * (1.0 + 1.1 * f) + B2 * (2.0 + 1.9 * f) + band(r, 1.95, 2.026, .003) * (.09 + .07 * f) + A * (.62 + .30 * f - .10 * ss(2.1, 2.26, r)) + .10 * Math.exp(-(((r - 2.326) / .0016) ** 2));
      for (const [g, w] of [[1.2905, .0015], [1.4525, .0022], [1.9545, .003], [1.990, .0012], [2.2142, .0028], [2.2635, .0006]]) tau *= 1 - Math.exp(-(((r - g) / w) ** 2) * 1.2); tau = Math.max(0, tau);
      const b = B1 * .92 + B2 + A * .80 + C * .42 + band(r, 1.95, 2.026) * .52 + .3 * band(r, 1.1, 1.239) + band(r, 2.27, 2.35) * .7, v = b * (1 + .16 * f); c = [v, v * (.905 - .045 * B2 - .02 * B1 + .02 * A), v * (.775 - .10 * B2 - .05 * B1 + .05 * A)];
    } else { tau = 0; for (const [g, w, o] of U) tau += o * 1.6 * Math.exp(-(((r - g) / w) ** 2)); c = [.36, .36, .38]; }
    d[i * 4] = 255 * Math.min(1, c[0]); d[i * 4 + 1] = 255 * Math.min(1, c[1]); d[i * 4 + 2] = 255 * Math.min(1, c[2]); d[i * 4 + 3] = 255 * (1 - Math.exp(-tau));
  }
  return d;
}
function ringTexture(n) { const d = ringProfile(n), t = new THREE.DataTexture(d, d.length / 4, 1); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
