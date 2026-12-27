import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { noiseTex, rng } from './noise.js';
import { btn, mark, q } from './ui.js';
// 화풍: 다 그린 화면을 마지막에 유화, 수묵화, 옛 사진으로 다시 칠한다. 모델과 재질은 건드리지 않는다
//   new Style({ comp, camera })      comp에 단계를 모두 넣은 뒤, fitWindow의 size()와 warm보다 먼저 만든다. 이것으로 끝이고 화면마다 부를 것은 없다
//   comp: makeComposer가 돌려준 것(EffectComposer면 된다)   camera: 장면을 그리는 원근 카메라
//   buttons: 조작판에 '화풍' 단추를 붙일지(기본 true)   start: 처음 화풍(기본은 주소의 ?st=유화). 모르는 이름이면 원래대로
//   style.set('유화')로 바꾸고 style.name으로 읽는다. 이름은 STYLES에 있다
// 원래대로일 때는 단계가 꺼져 있어 화면도 속도도 이 모듈이 없을 때와 같다. 켤 때만 장면의 깊이 텍스처를 붙이고 마지막 단계의 그림을 이 모듈의 판으로 돌린다.
// 붓털과 먹의 얼룩은 세계의 자리에서 읽어 물체에 붙어 있다. 화면에 붙은 것은 캔버스와 한지의 옅은 결, 사진의 입자와 흠뿐이다
// 화풍을 더하려면: 셰이더를 쓰고 STEPS에 이름을, PLANS에 그리는 차례를 적는다. 단추와 셰이더 준비는 저절로 된다

const COMMON = `varying vec2 vU; uniform sampler2D tSrc,tDepth,tHalf,tFlow,tKuw,tFine,tGrain,tA,tB,tE,tWash,uN; uniform mat4 uPI,uCW; uniform vec2 uR; uniform float uS,uAng,uT;
const vec3 LW=vec3(.299,.587,.114); float lum(vec3 c){ return dot(c,LW); }
// 깊이의 역수(1/거리). 평평한 면에서는 화면을 따라 고르게 변하므로, 굽거나 끊긴 곳만 골라낼 수 있다. 하늘은 0
float inv(vec2 uv){ float d=texture2D(tDepth,uv).r; return d>.9999999?0.:max(uPI[2][3]*(d*2.-1.)+uPI[3][3],1e-7); }
`, VERT = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }';

// 색을 넷씩 모아 절반 크기로. 작은 그림들(밉맵)은 넓은 둘레의 평균으로 쓴다
const HALF = 'void main(){ gl_FragColor=vec4(texture2D(tSrc,vU).rgb,inv(vU)>0.?1.:0.); }';
// 구조 텐서: 색과 깊이가 가장 크게 변하는 방향
const TENSOR = `float far(vec2 u){ float w=inv(u); return w>0.?-log2(w):0.; } vec4 at(vec2 o){ vec2 u=vU+o*uR*2.; float w=inv(u); return vec4(texture2D(tHalf,u).rgb,w<=0.?4.5:clamp(-log2(w)*.32,-3.,4.2)); }
void main(){ vec4 a=at(vec2(-1,-1)),b=at(vec2(0,-1)),c=at(vec2(1,-1)),d=at(vec2(-1,0)),e=at(vec2(1,0)),f=at(vec2(-1,1)),g=at(vec2(0,1)),h=at(vec2(1,1));
  vec4 x=(c+2.*e+h-a-2.*d-f)*.25, y=(f+2.*g+h-a-2.*b-c)*.25; gl_FragColor=vec4(dot(x,x),dot(y,y),dot(x,y),far(vU)); }`;
const BLUR = dir => `void main(){ vec4 s=vec4(0.); float w=0.; for(int i=-5;i<=5;i++){ float k=exp(-float(i*i)*.09); s+=texture2D(${dir ? 'tB' : 'tA'},vU+${dir ? 'vec2(0.,1.)' : 'vec2(1.,0.)'}*float(i)*uR*2.)*k; w+=k; } s/=w;
  ${dir ? `// 밋밋한 곳은 더 넓은 둘레의 방향을 따르고, 하늘처럼 아무 방향도 없는 곳은 비스듬한 붓질로 채운다
  vec3 t=s.xyz; for(int l=2;l<6;l++) t+=textureLod(tA,vU,float(l)).xyz*.10; t+=vec3(.00002,.00006,-.00002);
  float D=t.x-t.y, q=sqrt(D*D+4.*t.z*t.z), l1=.5*(t.x+t.y+q); vec2 v=vec2(l1-t.x,-t.z); if(dot(v,v)<1e-14) v=vec2(0.,1.); v=normalize(v); gl_FragColor=vec4(v,q/(t.x+t.y+1e-7),sqrt(l1));` : 'gl_FragColor=s;'} }`;
// 비등방 쿠와하라 필터(Kyprianidis): 붓이 닿는 자리를 여러 갈래로 나눠 색이 가장 고른 쪽을 고른다. 자리는 흐름을 따라 길쭉해진다
//   px: 표본 사이의 거리(화소), R: 반지름(표본), lod: 읽을 밉맵. 갈래마다의 합을 네 개씩 묶어(p: 네 갈래, q: 그 사이의 네 갈래) 한꺼번에 더한다
//   small: 작은 붓. 네 갈래만 쓰고, 표본을 바둑판처럼 하나씩 건너뛰고, 밋밋한 곳은 큰 붓의 결과를 그대로 쓴다
const KUWA = (src, px, R, lod, small) => { const q = (x, y = '') => small ? y : x; return `void main(){ vec4 F=texture2D(tFlow,vU); ${q('', 'if(F.w<.009){ gl_FragColor=texture2D(tKuw,vU); return; }')} float k=clamp(1.+F.z,1.,2.), r=${R}, a=r*k, b=r/k; vec2 t=F.xy; mat2 M=mat2(.5/a,0.,0.,.5/b)*mat2(t.x,-t.y,t.y,t.x);
  ivec2 N=ivec2(sqrt(a*a*t.x*t.x+b*b*t.y*t.y),sqrt(a*a*t.y*t.y+b*b*t.x*t.x)); float ze=2./r, et=(ze+.3827)/.8536; const vec4 O=vec4(1.); vec4 Wp=vec4(1e-6), Rp=vec4(0.), Gp=Rp, Bp=Rp, Sp=Rp${q(', Wq=Wp, Rq=Rp, Gq=Rp, Bq=Rp, Sq=Rp')};
  for(int j=-N.y;j<=N.y;j++) for(int i=-N.x${q('', '+((N.x+j+64)&1)')};i<=N.x;i${q('++', '+=2')}){ vec2 v=M*vec2(i,j); float d=dot(v,v); if(d>.25) continue; vec3 c=textureLod(${src},vU+vec2(i,j)*uR*${px}.,${lod}).rgb; float s=dot(c,c), g=1.-2.3*d; vec2 v2=ze-et*v*v; vec4 p=max(vec4(v.y+v2.x,v2.y-v.x,v2.x-v.y,v.x+v2.y),0.); p*=p;
    ${q('vec2 u=.70711*vec2(v.x-v.y,v.x+v.y), u2=ze-et*u*u; vec4 q=max(vec4(u.y+u2.x,u2.y-u.x,u2.x-u.y,u.x+u2.y),0.); q*=q; g*=g/(dot(p,O)+dot(q,O)+1e-6); q*=g; Wq+=q; Rq+=c.r*q; Gq+=c.g*q; Bq+=c.b*q; Sq+=s*q;', 'g*=g/(dot(p,O)+1e-6);')} p*=g; Wp+=p; Rp+=c.r*p; Gp+=c.g*p; Bp+=c.b*p; Sp+=s*p; }
  Rp/=Wp; Gp/=Wp; Bp/=Wp; vec4 p=max(Sp/Wp-Rp*Rp-Gp*Gp-Bp*Bp,0.)*260.; p*=p; p=1./(1.+p*p); vec4 o=vec4(dot(Rp,p),dot(Gp,p),dot(Bp,p),dot(p,O));
  ${q('Rq/=Wq; Gq/=Wq; Bq/=Wq; vec4 q=max(Sq/Wq-Rq*Rq-Gq*Gq-Bq*Bq,0.)*260.; q*=q; q=1./(1.+q*q); o+=vec4(dot(Rq,q),dot(Gq,q),dot(Bq,q),dot(q,O));')} gl_FragColor=vec4(o.rgb/o.a,1.); }`; };
// 붓털과 먹의 얼룩이 될 잔무늬. 세계의 자리에서 읽어 물체에 붙어 있고, 거리에 따라 두 크기를 섞어 화면에서는 늘 비슷한 굵기다
const GRAIN = `precision highp sampler3D; uniform sampler3D uV; float foot; float solid(vec3 p, float unit, float size){ float s=log2(unit*size), k=floor(s), f=s-k, l=max(log2(foot)-k,0.); vec3 q=p*exp2(-k)/32.; float a=textureLod(uV,q,l).r-.5, b=textureLod(uV,q*.5+.31,max(l-1.,0.)).r-.5; return (a*(1.-f)+b*f)/sqrt((1.-f)*(1.-f)+f*f)+.5; }
void main(){ float d=texture2D(tDepth,vU).r; bool sky=d>.9999999; vec4 v=uPI*vec4(vU*2.-1.,min(d,.9999999)*2.-1.,1.); v/=v.w; vec3 p=sky?normalize(mat3(uCW)*v.xyz)*1000.:(uCW*v).xyz; float unit=(sky?1000.:-v.z)*uAng; foot=max(length(dFdx(p)),length(dFdy(p))); if(foot>.25*max(-v.z,1e-6)) foot=unit;      // 물체의 가장자리는 이웃한 화소와 거리가 크게 달라 그대로 쓰면 무늬가 뭉개진다
  vec4 F=texture2D(tFlow,vU);
  float calm=1.-smoothstep(.01,.09,F.w); gl_FragColor=vec4(solid(p,unit,2.4),solid(p+7.7,unit,mix(6.,13.,calm)),solid(p+3.1,unit,34.),solid(p+5.3,unit,120.)); }`;
// 잔무늬를 흐름을 따라 길게 끌어 붓 자국을 만든다. r: 붓털, g: 한 번의 붓질
const STROKE = `void main(){ vec2 s=vec2(0.); float w=0.; for(int k=0;k<2;k++){ vec2 p=vU, v=texture2D(tFlow,p).xy*(k==0?1.:-1.); for(int i=k;i<10;i++){ float g=1.-float(i)/10.5; s+=(texture2D(tGrain,p).rg-.5)*g; w+=g*g; p+=v*uR*2.9; vec2 n=texture2D(tFlow,p).xy; v=dot(n,v)<0.?-n:n; } } s/=sqrt(w)*vec2(1.,1.35); gl_FragColor=vec4(clamp(s*1.5+.5,0.,1.),texture2D(tGrain,vU).ba); }`;
// 붓질 하나는 가운데가 편평하고 가장자리에 물감이 밀려 도톰하다. 그 높이의 기울기에 왼쪽 위의 빛이 스친다
const OIL = `float body(vec2 u){ vec2 b=texture2D(tB,u).rg; return smoothstep(.30,.70,b.g)*.62+(b.r-.5)*.34; }
void main(){ vec4 F=texture2D(tFlow,vU), B=texture2D(tB,vU); vec2 nrm=vec2(-F.y,F.x), px=uR; bool sky=inv(vU)<=0.; float s=smoothstep(.30,.70,B.g)-.5;
  float edge=smoothstep(.010,.065,F.w); vec2 q=vU+nrm*px*(s*6.+(B.r-.5)*3.)*(1.-.6*edge); vec3 big=texture2D(tKuw,q).rgb, fine=texture2D(tFine,vU+nrm*px*(B.r-.5)*1.5).rgb; fine=mix(fine,texture2D(tSrc,vU).rgb,.38*smoothstep(.05,.16,F.w)); vec3 c=mix(big,fine,edge*.9);
  // 앞에 놓인 것의 둘레를 어둡게 눌러, 빛깔이 비슷한 뒤와 나뉘게 한다
  if(!sky){ float z=-log2(inv(vU)), d=0.; for(int i=2;i<5;i++){ float l=float(i), m=textureLod(tHalf,vU,l).a; d+=clamp((z-textureLod(tA,vU,l).a/max(m,.05))*4.,0.,1.)*m/3.; } c*=1.-.42*d; }
  // 붓질마다 색이 조금씩 다르다
  c*=1.+s*(sky?.07:.13); c+=vec3(.030,.004,-.030)*s*(sky?.5:1.);
  float g=mix(textureLod(tHalf,vec2(.5),20.).g,textureLod(tHalf,vU,5.).g,.6); c=pow(max(c,0.),vec3(mix(.62,1.08,smoothstep(.03,.36,g)))); c+=vec3(.010,.022,.026)*(1.-smoothstep(.05,.30,g)); float L=lum(c); c=mix(vec3(L),c,1.12); c=mix(c,c*c*(3.-2.*c),.75); L=lum(c);
  c=mix(c*vec3(.62,.98,.98)+vec3(.010,.040,.044)*(1.-L),c*vec3(1.10,1.,.82)+vec3(.02,.006,0.),smoothstep(.05,.75,L));
  float e=.7; vec2 X=vec2(px.x*e,0.), Y=vec2(0.,px.y*e); vec2 h=vec2(body(vU+X)-body(vU-X),body(vU+Y)-body(vU-Y)); float lit=dot(h,vec2(.55,-.80)); c*=1.+clamp(lit,-.5,.7)*(sky?.35:.55); c+=vec3(1.,.96,.88)*pow(max(lit,0.),2.)*(.05+.30*L);
  vec2 w=gl_FragCoord.xy/uS; c*=1.+sin(w.x*2.1)*sin(w.y*2.1)*.016;
  vec2 z=(vU-.5)*vec2(1.,.9); float vig=smoothstep(.25,.85,length(z)*1.15); c*=mix(vec3(1.),vec3(.42,.50,.52),vig); gl_FragColor=vec4(clamp(c,0.,1.),1.); }`;
// 먹선의 바탕. r: 앞뒤로 떨어진 윤곽, g: 면이 꺾이는 모서리, b: 문살이나 돌 틈처럼 색으로만 보이는 가는 선. 밝기로 나누므로 밤에도 같다
//   깊이는 화소의 한가운데에서만 읽는다. 어긋나게 읽으면 평평한 면에 물결무늬가 생긴다
const EDGE = `void main(){ vec2 T=vec2(textureSize(tDepth,0)), c=(floor(vU*T)+.5)/T; float o=max(1.,floor(uS+.5)), w=inv(c), n0=uPI[3][3]-uPI[2][3], r=0., g=0.; vec2 D[4]; D[0]=vec2(1,0); D[1]=vec2(0,1); D[2]=vec2(1,1); D[3]=vec2(1,-1);
  if(w>0.) for(int i=0;i<4;i++){ vec2 d=D[i]*o/T; float an=uAng*o/uS*length(D[i]), a=inv(c+d), b=inv(c-d), k=(2.*w-a-b)/(w*an); k=sign(k)*max(abs(k)-n0*4e-7/(w*an),0.); float jump=1.-min(a,b)/w; r=max(r,step(0.,k)*smoothstep(.012,.12,jump-an*12.)*smoothstep(2.,8.,k)); g=max(g,smoothstep(.35,1.3,abs(k))*(k>0.?1.:.7)); }
  vec2 F=texture2D(tFlow,vU).xy, n=vec2(-F.y,F.x)*uR; float a=0., b=0., wa=0., wb=0., lo=9., hi=0.; for(int i=-5;i<=5;i++){ float x=float(i), l=lum(texture2D(tSrc,vU+n*x).rgb); lo=min(lo,l); hi=max(hi,l); float p=exp(-x*x*.55), q=exp(-x*x*.09); a+=l*p; wa+=p; b+=l*q; wb+=q; } a/=wa; b/=wb; float see=smoothstep(mix(.022,.06,smoothstep(6.,10.,-log2(max(w,1e-7)))),mix(.11,.24,smoothstep(6.,10.,-log2(max(w,1e-7)))),(hi-lo)/(b+.04)); vec2 e=min(vU,1.-vU)/uR; see*=smoothstep(1.,4.,min(e.x,e.y));      // 안개나 구름에 묻혀 그림에서 보이지 않는 윤곽은 긋지 않는다
  gl_FragColor=vec4(r*see,g*see,clamp((b-a)/(b+.035)*2.4,0.,1.)*step(4.,min(e.x,e.y)),1.); }`;
// 먹선. 바탕을 흐름을 따라 이어 붙이고, 물체에 붙은 얼룩으로 문턱을 흔들어 굵어졌다 가늘어지고 끊기게 한다. r: 굵은 선, g: 가는 선, b: 마른 붓의 결
const LINE = `void main(){ vec4 G=texture2D(tGrain,vU); vec4 s=vec4(0.); float w=0., d=0.; float len=1.5*mix(.25,1.,smoothstep(.15,.6,texture2D(tFlow,vU).z)); for(int k=0;k<2;k++){ vec2 p=vU, v=texture2D(tFlow,p).xy*(k==0?1.:-1.); for(int i=k;i<9;i++){ float g=1.-float(i)/10.; vec3 e=textureLod(tE,p,1.).rgb; s+=vec4(e,texture2D(tE,p).g)*g; d+=(texture2D(tGrain,p).r-.5)*g; w+=g; p+=v*uR*len; vec2 n=texture2D(tFlow,p).xy; v=dot(n,v)<0.?-n:n; } } s/=w; d=d/w*3.+.5;
  vec3 m=textureLod(tE,vU,4.5).rgb; float n=G.b*.6+G.a*.4, br=smoothstep(.36,.58,n), busy=smoothstep(.22,.5,m.g), t1=mix(.36,.05,br)+m.r*.95, t2=mix(.50,.16,br)+m.r*.8+m.g*.25, t3=mix(.50,.16,br)+m.b*.8;
  float thin=smoothstep(m.g+mix(.16,.0,br),m.g+mix(.42,.26,br),s.a)*busy*(1.-smoothstep(.12,.3,m.r))*.6, c=smoothstep(t2,t2+.28,s.g)*(1.-busy);
  gl_FragColor=vec4(smoothstep(t1,t1+.20,s.r),max(max(c,thin),smoothstep(t3,t3+.30,s.b)*.8),d,1.); }`;
// 먹의 농담과 담채. rgb: 담채의 색, a: 먹의 짙기
const WASH = `vec4 soft(sampler2D t, vec2 u, float l){ vec2 o=uR*exp2(l); return (textureLod(t,u+o*vec2(.5,1.),l)+textureLod(t,u+o*vec2(-1.,.5),l)+textureLod(t,u+o*vec2(-.5,-1.),l)+textureLod(t,u+o*vec2(1.,-.5),l))*.25; }
float tone(float L, float a){ return 1.-smoothstep(.10,1.,L/a); }
void main(){ vec4 G=texture2D(tGrain,vU), A=textureLod(tHalf,vec2(.5),20.); vec2 wob=((G.ba-.5)*vec2(9.,7.)+(G.g-.5)*3.)*uR; float w=inv(vU+wob*.4), cv=textureLod(tHalf,vU+wob*.4,.7).a; bool sky=cv<.12; if(!sky&&inv(vU+wob)<=0.) wob=vec2(0.);      // cv: 하늘이 아닌 것이 덮은 비율. 잎 사이로 하늘이 비치는 곳을 부드럽게 나눈다
  // 거리는 화면에 보이는 것들의 평균에 견준다. 먼 곳은 넓게 번진 색을 쓴다(하늘이 보이지 않는 집 안에서는 아니다)
  float zm=textureLod(tA,vec2(.5),20.).a/max(A.a,.02), z=sky?zm+3.5:w>0.?-log2(w):textureLod(tA,vU,2.).a/max(textureLod(tHalf,vU,2.).a,.05), f=smoothstep(.5,4.5,z-zm), mist=smoothstep(-2.2,1.,z-zm)*smoothstep(0.,.04,1.-A.a);
  vec3 k=mix(texture2D(tKuw,vU+wob).rgb,texture2D(tHalf,vU+wob*.3).rgb,smoothstep(.04,.16,texture2D(tFlow,vU).w)*.7*(1.-min(mist*1.2,1.))); k=mix(k,soft(tKuw,vU+wob,1.5).rgb,mist*.62);
  // 둘레의 밝기에 견준 농담. 그래서 밤도 먹빛으로 뒤덮이지 않는다. 석 단으로 겹쳐 칠하고, 칠의 가장자리에 먹이 고인다
  float L=lum(k), a=min(mix(lum(A.rgb),lum(soft(tHalf,vU,5.).rgb)*.5+lum(soft(tHalf,vU,6.).rgb)*.5,.68)*1.45+.02,.74), D=tone(L,a), rim=max(D-tone(lum(soft(tKuw,vU,3.).rgb),a),0.);
  float st=D*3.+(G.b-.5)*.5, D4=(floor(st)+smoothstep(.35,.65,fract(st)))/3.; D=clamp(mix(D,D4,.55),0.,1.); D=D*mix(.40,.72,D)+rim*.30;
  // 겹친 능선은 뒤가 더 먼 쪽, 곧 능선 바로 밑이 짙고 아래로 풀어진다
  float rg=0., hz=0., q; for(int i=0;i<4;i++){ float l=3.+float(i); q=(1.-smoothstep(.55,.85,L))*clamp((soft(tA,vU,l).a+(1.-soft(tHalf,vU,l).a)*(zm+3.5)-z)*(i<3?.9:1.6),0.,1.); rg+=i<3?q/3.:0.; hz+=i>0?q/3.:0.; }
  D*=mix(1.,mix(.38,1.12,smoothstep(0.,.75,hz+(G.a-.5)*.5)),mist*.85)*(.80+.40*G.a);
  D=mix((1.-smoothstep(.05,.40,L))*(.40+.34*G.a)*(.75+.25*vU.y),mix(D*(.80+.55*rg)+rg*.08,rg*.62+D*.26,f),smoothstep(.12,.55,cv)); D+=soft(tE,vU,3.).r*.16*(.3+G.a);
  float p1=texture2D(uN,vU*vec2(1.1,.7)).r, bd=min(min(vU.x,1.-vU.x),min(vU.y,1.-vU.y)); D*=mix(sky?.55:.25,1.,smoothstep(-.02,.17,bd+(p1-.5)*.16+(G.a-.5)*.10));
  vec3 tint=k/max(max(k.r,max(k.g,k.b)),.04); tint=mix(vec3(1.),tint,.19*(1.-f)*(sky?.35:1.)*smoothstep(.03,.16,L)*(1.-.5*D)); gl_FragColor=vec4(mix(vec3(1.),tint,smoothstep(0.,.25,D+.08)),clamp(D/1.5,0.,1.)); }`;
// 한지 위에 담채, 먹, 선을 차례로 얹는다. 한지의 섬유와 얼룩은 화면에 붙어 있으므로 아주 옅게 둔다
const INK = `void main(){ vec2 e=uR*.65; vec4 G=texture2D(tGrain,vU), B=(texture2D(tB,vU+e)+texture2D(tB,vU-e)+texture2D(tB,vU+vec2(e.x,-e.y))+texture2D(tB,vU+vec2(-e.x,e.y)))*.25, W=texture2D(tWash,vU)*.2; e*=2.; W+=(texture2D(tWash,vU+vec2(e.x,0.))+texture2D(tWash,vU-vec2(e.x,0.))+texture2D(tWash,vU+vec2(0.,e.y))+texture2D(tWash,vU-vec2(0.,e.y)))*.2;
  float m=max(textureLod(tHalf,vU,2.).a,.02), zm=textureLod(tA,vec2(.5),20.).a/max(textureLod(tHalf,vec2(.5),20.).a,.02), f=smoothstep(.5,4.5,textureLod(tA,vU,2.).a/m-zm); vec2 c=mat2(.88,.47,-.47,.88)*gl_FragCoord.xy/uS;
  float p1=texture2D(uN,c*.00083).r, p2=texture2D(uN,c*vec2(.0061,.0013)+.3).g, p3=texture2D(uN,c*.0137+.7).b, D=W.a*1.5*(.86+.28*p3), line=max(B.r,B.g*mix(.55,.85,G.a))*(.66+.5*smoothstep(.3,.62,B.b))*mix(1.,.5,f);
  vec3 o=vec3(.945,.922,.872)*(1.+(p1-.5)*.05+(p2-.5)*.035+(p3-.5)*.03)*W.rgb*exp(-vec3(2.35,2.30,2.18)*D); gl_FragColor=vec4(mix(o,vec3(.085,.080,.082),clamp(line,0.,1.)*.95),1.); }`;
const PHOTO = `const vec3 OR=vec3(.17,.35,.48); float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float soft(float l){ vec2 o=uR*exp2(l); return dot(textureLod(tHalf,vU+o*vec2(.5,1.),l).rgb+textureLod(tHalf,vU+o*vec2(-1.,.5),l).rgb+textureLod(tHalf,vU+o*vec2(-.5,-1.),l).rgb+textureLod(tHalf,vU+o*vec2(1.,-.5),l).rgb,OR)*.25; }
void main(){ vec2 c=gl_FragCoord.xy/uS, z=(vU-.5)*vec2(1.,.92)*2., S=1./(uR); float r=length(z), rad=.8+4.2*pow(r*.72,4.), L=0.; for(int i=0;i<14;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/14.)*rad; L+=dot(texture2D(tSrc,vU+vec2(cos(a),sin(a))*q*uR).rgb,OR); } L/=14.;
  // 밝은 곳이 번지고, 어두운 장면은 오래 연 셔터처럼 밝힌다. 당시 건판은 파랑에 민감해 하늘이 희게 날아간다
  float g=dot(textureLod(tHalf,vec2(.5),20.).rgb,OR), s3=soft(2.5), s5=soft(4.5); L=mix(L,s3,.22)+max(s5-.38,0.)*.25; if(inv(vU)<=0.) L=mix(L,1.,smoothstep(.12,.5,s3)*.30); L=pow(clamp(L*1.06,1e-4,1.2),clamp(mix(1.,log(.50)/log(clamp(g,.02,.9)),.85),.33,1.3));
  float n1=texture2D(uN,vU*vec2(1.3,.9)+.2).r, n2=texture2D(uN,vU*vec2(5.,3.6)+.6).g; L*=1.-.60*smoothstep(.62,1.5,r+(n1-.5)*.35); L=mix(L,L*L*(3.-2.*L),.9)*.96+.03;
  float t=floor(uT*12.), gr=h(c*.8+t*17.)+h(floor(c/1.7)+t*31.)-1.; L+=gr*.080*(.35+L*(1.-L)*2.6);
  L+=smoothstep(.60,.80,n1*.6+n2*.4)*.05-smoothstep(.58,.78,texture2D(uN,vU*.8+.55).b)*.07;
  // 유리판의 흠: 휘어진 긁힘 몇 줄, 먼지, 가장자리의 들뜬 유제
  for(int i=0;i<4;i++){ float k=float(i)+2., a=h(vec2(k,3.))*3.14, y=dot(c-S*vec2(h(vec2(k,7.)),h(vec2(k,11.))),vec2(cos(a),sin(a))), x=dot(c-S*vec2(h(vec2(k,7.)),h(vec2(k,11.))),vec2(-sin(a),cos(a))); y+=x*x*.0002*(h(vec2(k,5.))-.5)*9.; float l=60.+240.*h(vec2(k,13.)); L+=(1.-smoothstep(.3,1.1,abs(y)))*smoothstep(l,l*.6,abs(x))*smoothstep(.40,.62,texture2D(uN,vec2(x*.013,k*.37)).r)*.13; }
  vec2 b=floor(c/90.), q=(b+.15+.7*vec2(h(b),h(b+9.)))*90.; float w=h(b+4.); L+=(w>.80?1.:0.)*(1.-smoothstep(.5,1.+2.2*h(b+2.),length((c-q)*vec2(1.,.6+w))))*(h(b+6.)>.35?.35:-.3);
  float e=min(min(vU.x,1.-vU.x)*S.x,min(vU.y,1.-vU.y)*S.y)+(n2-.5)*26.+(texture2D(uN,c*.009).r-.5)*10.; float pe=smoothstep(.42,.62,texture2D(uN,vU*vec2(2.1,1.7)+.13).g); L=mix(L,.34+.2*n1,(1.-smoothstep(0.,7.,e))*.45*pe); L-=(1.-smoothstep(6.,44.,e))*.05;
  L=clamp(L,0.,1.); vec3 o=L<.5?mix(vec3(.072,.059,.055),vec3(.468,.420,.382),L*2.):mix(vec3(.468,.420,.382),vec3(.945,.912,.862),L*2.-1.); gl_FragColor=vec4(o,1.); }`;

// 화풍마다 그리는 차례. [셰이더, 그릴 판]. 판이 없으면 화면
const PLANS = { 유화: ['half', 'tensor', 'blurX', 'blurY', 'kuwa', 'fine', 'grain', 'stroke', 'oil'], 수묵화: ['half', 'tensor', 'blurX', 'blurY', 'kuwa', 'grain', 'edge', 'line', 'wash', 'ink'], '옛 사진': ['half', 'photo'] };
const H = THREE.HalfFloatType, B8 = THREE.UnsignedByteType;
// 이름: [조각 셰이더, 판 이름, 크기를 나누는 수, 자료형, 밉맵]
const STEPS = {
  half: [HALF, 'tHalf', 2, B8, true], tensor: [TENSOR, 'tA', 2, H, true], blurX: [BLUR(0), 'tB', 2, H], blurY: [BLUR(1), 'tFlow', 2, H], kuwa: [KUWA('tHalf', 3, '4.', '.6'), 'tKuw', 3, B8, true], fine: [KUWA('tSrc', 1, '2.8', '0.', true), 'tFine', 1, B8],
  grain: [GRAIN, 'tGrain', 1, B8], stroke: [STROKE, 'tB', 1, B8], edge: [EDGE, 'tE', 1, B8, true], line: [LINE, 'tB', 1, B8], oil: [OIL], wash: [WASH, 'tWash', 1, B8], ink: [INK], photo: [PHOTO],
};
export const STYLES = ['원래대로', ...Object.keys(PLANS)];

export class Style extends Pass {
  constructor({ comp, camera, buttons = true, start = q.get('st') }) {
    super(); this.comp = comp; this.camera = camera; this.name = STYLES[0]; this.enabled = false; this.h = 4; this.own = []; this.rt = {}; this.quads = {};      // h: 화면의 높이(배율을 곱하기 전)
    const v = k => ({ value: k }); this.u = { tSrc: v(null), tDepth: v(null), uPI: v(new THREE.Matrix4()), uCW: v(new THREE.Matrix4()), uR: v(new THREE.Vector2()), uS: v(1), uAng: v(1), uT: v(0), uN: v(noiseTex), uV: v(null) };
    this.src = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    for (const k in STEPS) { const [f, t, d, type, mip] = STEPS[k]; if (t) { const id = t + d + type; const r = this.rt[id] ??= new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, generateMipmaps: !!mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter }); r.div = d; this.u[t] ??= v(null); this.quads[k] = [null, r, t]; } else this.quads[k] = [null, null]; this.quads[k][0] = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: COMMON + f, depthTest: false, depthWrite: false, toneMapped: false })); }
    comp.addPass(this); const prep = new Pass(); prep.enabled = false; prep.render = r => this.draw(r, Object.keys(STEPS)); comp.addPass(prep);      // 늘 꺼 둔 단계. warm이 이것을 보고 모든 화풍의 셰이더를 첫 화면 뒤에 준비한다
    if (buttons) this.buttons(); this.set(start);
  }
  // 칠하는 판은 화소 배율이 높아도 130만 화소를 크게 넘지 않게 둔다. 붓과 선의 굵기는 배율에 상관없이 화면의 크기로 정한다(uR: 배율 1의 한 화소)
  setSize(w, h) { const k = this.comp._pixelRatio, m = Math.min(Math.max(k, 1), Math.max(1, Math.sqrt(w * h / 1.3e6))); this.h = h / k; this.src.setSize(w, h); for (const r of Object.values(this.rt)) r.setSize(Math.ceil(w / m / r.div), Math.ceil(h / m / r.div)); this.u.uR.value.set(k / w, k / h); this.u.uS.value = k; }
  set(name) {
    if (!STYLES.includes(name)) name = STYLES[0]; const on = name !== STYLES[0], was = this.enabled; this.name = name; this.enabled = on; mark('#styles button', b => b.dataset.st === name); document.body.dataset.look = name; if (on === was) return;
    if (on) this.hook(); else { for (const f of this.own) f(); this.own = []; }
  }
  hook() {
    if (!this.u.uV.value) { const R = rng(5), d = new Uint8Array(32768).map(() => R() * 256), t = new THREE.Data3DTexture(d, 32, 32, 32); t.format = THREE.RedFormat; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; this.u.uV.value = t; }
    const P = this.comp.passes, swap = (p, f) => { const had = Object.hasOwn(p, 'render'), old = p.render; p.render = f(old.bind(p)); this.own.push(() => { if (had) p.render = old; else delete p.render; }); };
    // 장면을 그린 판의 깊이를 읽을 수 있게 한다
    swap(P.find(p => p.scene && p.camera), draw => (r, w, read, ...a) => { if (!read.depthTexture) { read.dispose(); read.depthTexture = new THREE.DepthTexture(4, 4); this.own.push(() => { read.dispose(); read.depthTexture.dispose(); read.depthTexture = null; }); } this.u.tDepth.value = read.depthTexture; draw(r, w, read, ...a); });
    // 화면에 그리던 마지막 단계는 이 화풍이 읽을 판에 그린다
    const last = P.filter(p => p.enabled && p !== this).at(-1); swap(last, draw => (r, w, ...a) => { last.renderToScreen = false; draw(r, this.src, ...a); });
  }
  // 조작판의 첫 줄(시각 막대 옆)에 단추를 붙인다. 조작판의 높이가 그대로여서 화면의 구도도 그대로다. 휴대폰에서는 다음 줄로 내려간다
  // 수묵화는 화면이 밝으므로 시계와 출처의 색을 뒤집는다(뒤에 깐 판과 글자의 그림자까지)
  buttons() {
    const row = document.querySelector('#panel .row') ?? document.getElementById('panel'), box = document.createElement('div'), css = document.createElement('style'); box.className = 'group'; box.id = 'styles'; box.innerHTML = '<span>화풍</span>'; row.append(box);
    css.textContent = '@layer page{#panel .row:has(>#styles){flex-wrap:wrap}#panel #track{min-width:210px}} body[data-look=수묵화] :is(#clock,#credit){filter:invert(1)} body[data-look=수묵화] :is(#clock,#keys,#credit){text-shadow:0 0 3px #080f1f,0 0 8px #080f1f,0 0 14px #080f1f}'; document.head.append(css); for (const n of STYLES) btn('#styles', n, () => this.set(n)).dataset.st = n;
  }
  render(renderer) { if (this.name !== STYLES[0]) this.draw(renderer, PLANS[this.name]); }
  draw(renderer, list) {
    const u = this.u, c = this.camera; u.tSrc.value = this.src.texture; u.uPI.value.copy(c.projectionMatrixInverse); u.uCW.value.copy(c.matrixWorld); u.uAng.value = 2 / (c.projectionMatrix.elements[5] * this.h); u.uT.value = performance.now() / 1000;
    for (const k of list) { const [q, r, t] = this.quads[k]; renderer.setRenderTarget(r); q.render(renderer); if (r) u[t].value = r.texture; }
  }
}
