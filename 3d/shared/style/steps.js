import * as THREE from 'three';
// 여러 화풍이 함께 쓰는 단계. 단계마다 [조각 셰이더, 판 이름, 크기를 나누는 수, 자료형, 밉맵]이고, 판이 없으면 화면에 그린다. 판은 이름, 크기, 자료형이 같으면 하나를 함께 쓴다. 셰이더 안에 쓴 판 이름은 저절로 유니폼이 된다
//   COMMON의 유니폼: tSrc(다 그린 화면) tDepth(깊이) uPI,uCW(화면에서 세계로) uR(배율 1의 한 화소) uS(화소 배율) uAng(한 화소의 각도) uT(초) uN(noiseTex) uV(3차원 잔무늬)
export const HF = THREE.HalfFloatType, B8 = THREE.UnsignedByteType, F32 = THREE.FloatType;
export const COMMON = `varying vec2 vU; uniform sampler2D tSrc,tDepth,uN; uniform mat4 uPI,uCW; uniform vec2 uR; uniform float uS,uAng,uT;
const vec3 LW=vec3(.299,.587,.114); float lum(vec3 c){ return dot(c,LW); }
// 깊이의 역수(1/거리). 평평한 면에서는 화면을 따라 고르게 변하므로, 굽거나 끊긴 곳만 골라낼 수 있다. 하늘은 0
//   spot: 깊이가 d인 곳의 카메라 앞 자리   slack: 깊이의 자릿수 때문에 inv에 생기는 오차의 크기. LOGZ: 깊이를 로그로 적는 페이지(logarithmicDepthBuffer). uLog는 깊이 1의 로그와 화풍이 볼 길이의 배율(unit)
#ifdef LOGZ
uniform vec2 uLog; float inv(vec2 uv){ float d=texture2D(tDepth,uv).r; return d>.9999999?0.:1./max((exp2(d*uLog.x)-1.)*uLog.y,1e-9); }
vec3 spot(vec2 u, float d){ vec4 v=uPI*vec4(u*2.-1.,1.,1.); return v.xyz/-v.z*(exp2(min(d,.9999999)*uLog.x)-1.)*uLog.y; } float slack(float w){ return (w+w*w*uLog.y)*uLog.x*3e-7; }
#else
float inv(vec2 uv){ float d=texture2D(tDepth,uv).r; return d>.9999999?0.:max(uPI[2][3]*(d*2.-1.)+uPI[3][3],1e-7); }
vec3 spot(vec2 u, float d){ vec4 v=uPI*vec4(u*2.-1.,min(d,.9999999)*2.-1.,1.); return v.xyz/v.w; } float slack(float w){ return (uPI[3][3]-uPI[2][3])*4e-7; }
#endif
// 작은 그림(밉맵) l을 네 번 읽어 모난 자국 없이 흐리게
vec4 soft(sampler2D t, vec2 u, float l){ vec2 o=uR*exp2(l); return (textureLod(t,u+o*vec2(.5,1.),l)+textureLod(t,u+o*vec2(-1.,.5),l)+textureLod(t,u+o*vec2(-.5,-1.),l)+textureLod(t,u+o*vec2(1.,-.5),l))*.25; }
`;
export const VERT = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }';

// 장면을 그린 판을 뒤의 단계가 다시 쓰는 페이지에서는 깊이가 지워지므로 미리 옮겨 둔다
const KEEP = 'void main(){ gl_FragColor=vec4(texture2D(tDepth,vU).r); }';
// 색을 넷씩 모아 절반 크기로. 작은 그림들(밉맵)은 넓은 둘레의 평균으로 쓴다
export const HALF = 'void main(){ gl_FragColor=vec4(texture2D(tSrc,vU).rgb,inv(vU)>0.?1.:0.); }';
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
//   small: 작은 붓. 네 갈래만 쓰고, 표본을 바둑판처럼 하나씩 건너뛰고, 밋밋한 곳(변화의 세기가 calm 아래)은 큰 붓의 결과를 그대로 쓴다
const KUWA = (src, px, R, lod, small, calm = '.009') => { const q = (x, y = '') => small ? y : x; return `void main(){ vec4 F=texture2D(tFlow,vU); ${q('', `if(F.w<${calm}){ gl_FragColor=texture2D(tKuw,vU); return; }`)} float k=clamp(1.+F.z,1.,2.), r=${R}, a=r*k, b=r/k; vec2 t=F.xy; mat2 M=mat2(.5/a,0.,0.,.5/b)*mat2(t.x,-t.y,t.y,t.x);
  ivec2 N=ivec2(sqrt(a*a*t.x*t.x+b*b*t.y*t.y),sqrt(a*a*t.y*t.y+b*b*t.x*t.x)); float ze=2./r, et=(ze+.3827)/.8536; const vec4 O=vec4(1.); vec4 Wp=vec4(1e-6), Rp=vec4(0.), Gp=Rp, Bp=Rp, Sp=Rp${q(', Wq=Wp, Rq=Rp, Gq=Rp, Bq=Rp, Sq=Rp')};
  for(int j=-N.y;j<=N.y;j++) for(int i=-N.x${q('', '+((N.x+j+64)&1)')};i<=N.x;i${q('++', '+=2')}){ vec2 v=M*vec2(i,j); float d=dot(v,v); if(d>.25) continue; vec3 c=textureLod(${src},vU+vec2(i,j)*uR*${px}.,${lod}).rgb; float s=dot(c,c), g=1.-2.3*d; vec2 v2=ze-et*v*v; vec4 p=max(vec4(v.y+v2.x,v2.y-v.x,v2.x-v.y,v.x+v2.y),0.); p*=p;
    ${q('vec2 u=.70711*vec2(v.x-v.y,v.x+v.y), u2=ze-et*u*u; vec4 q=max(vec4(u.y+u2.x,u2.y-u.x,u2.x-u.y,u.x+u2.y),0.); q*=q; g*=g/(dot(p,O)+dot(q,O)+1e-6); q*=g; Wq+=q; Rq+=c.r*q; Gq+=c.g*q; Bq+=c.b*q; Sq+=s*q;', 'g*=g/(dot(p,O)+1e-6);')} p*=g; Wp+=p; Rp+=c.r*p; Gp+=c.g*p; Bp+=c.b*p; Sp+=s*p; }
  Rp/=Wp; Gp/=Wp; Bp/=Wp; vec4 p=max(Sp/Wp-Rp*Rp-Gp*Gp-Bp*Bp,0.)*260.; p*=p; p=1./(1.+p*p); vec4 o=vec4(dot(Rp,p),dot(Gp,p),dot(Bp,p),dot(p,O));
  ${q('Rq/=Wq; Gq/=Wq; Bq/=Wq; vec4 q=max(Sq/Wq-Rq*Rq-Gq*Gq-Bq*Bq,0.)*260.; q*=q; q=1./(1.+q*q); o+=vec4(dot(Rq,q),dot(Gq,q),dot(Bq,q),dot(q,O));')} gl_FragColor=vec4(o.rgb/o.a,1.); }`; };
// 멀리 있는 숲(0~1). 한 화소에 담긴 길이(미터)가 길고 잔무늬가 빽빽하며, 화면의 평균(A)에 견주어 빛깔이 있고 푸른빛이 적은 곳, 또는 고른 땅에 점이 아주 빽빽한 곳(눈 덮인 숲)이다. 나무를 하나씩 세운 숲과 산에 무늬로만 그린 숲을 다 고르고, 잿빛 바위와 건물은 뺀다. 이런 곳은 아주 큰 붓(tBroad)으로 덩어리를 칠한다
export const CROWD = 'float crowd(vec3 A){ float w=inv(vU); if(w<=0.) return 0.; vec3 c=soft(tBroad,vU,2.).rgb/max(A,.02), e=textureLod(tE,vU,4.5).rgb; float m=max(c.r,c.g), t=(m-c.b)/m; float even=1.-smoothstep(.08,.20,e.g), hue=smoothstep(.015,.06,(max(m,c.b)-min(c.r,min(c.g,c.b)))/max(m,c.b)); return smoothstep(.22,.60,uAng/w)*(1.-smoothstep(.03,.08,e.r))*max(hue*max(smoothstep(.05,.17,t)*smoothstep(.06,.20,e.g),smoothstep(-.14,-.06,t)*even*smoothstep(.006,.025,e.b)),even*smoothstep(.030,.065,e.b)*.85); }\n';
// 붓털과 먹의 얼룩이 될 잔무늬. 세계의 자리에서 읽어 물체에 붙어 있고, 거리에 따라 두 크기를 섞어 화면에서는 늘 비슷한 굵기다. 크기(k)마다 어긋나게 한 만큼은 k로 정한다. 그래야 다음 크기로 넘어가는 자리에 금이 가지 않는다
const GRAIN = `precision highp sampler3D; uniform sampler3D uV; float foot; float solid(vec3 p, float unit, float size){ float s=log2(unit*size), k=floor(s), f=s-k, l=max(log2(foot)-k,0.); vec3 q=p*exp2(-k)/32.; float a=textureLod(uV,q+fract(k*.31),l).r-.5, b=textureLod(uV,q*.5+fract(k*.31+.31),max(l-1.,0.)).r-.5; return (a*(1.-f)+b*f)/sqrt((1.-f)*(1.-f)+f*f)+.5; }
void main(){ float d=texture2D(tDepth,vU).r; bool sky=d>.9999999; vec4 v=vec4(spot(vU,d),1.); vec3 p=sky?normalize(mat3(uCW)*v.xyz)*1000.:(uCW*v).xyz; float unit=(sky?1000.:-v.z)*uAng; foot=max(length(dFdx(p)),length(dFdy(p))); if(foot>.25*max(-v.z,1e-6)) foot=unit;      // 물체의 가장자리는 이웃한 화소와 거리가 크게 달라 그대로 쓰면 무늬가 뭉개진다
  vec4 F=texture2D(tFlow,vU);
  float calm=1.-smoothstep(.01,.09,F.w); gl_FragColor=vec4(solid(p,unit,2.4),solid(p+7.7,unit,mix(6.,13.,calm)),solid(p+3.1,unit,34.),solid(p+5.3,unit,120.)); }`;
// 먹선의 바탕. r: 앞뒤로 떨어진 윤곽, g: 면이 꺾이는 모서리, b: 문살이나 돌 틈처럼 색으로만 보이는 가는 선. 밝기로 나누므로 밤에도 같다
//   깊이는 화소의 한가운데에서만 읽는다. 어긋나게 읽으면 평평한 면에 물결무늬가 생긴다
//   bare: 깊이로 얻는 두 가지(r, g)만 구하고, 벽 앞의 고양이처럼 조금만 떨어진 것과 그림에서 보이지 않는 윤곽도 남긴다
const EDGE = bare => `void main(){ vec2 T=vec2(textureSize(tDepth,0)), c=(floor(vU*T)+.5)/T; float o=max(1.,floor(uS+.5)), w=inv(c), n0=slack(w), r=0., g=0.; vec2 D[4]; D[0]=vec2(1,0); D[1]=vec2(0,1); D[2]=vec2(1,1); D[3]=vec2(1,-1);
  if(w>0.) for(int i=0;i<4;i++){ vec2 d=D[i]*o/T; float an=uAng*o/uS*length(D[i]), a=inv(c+d), b=inv(c-d), k=(2.*w-a-b)/(w*an); k=sign(k)*max(abs(k)-n0/(w*an),0.); float jump=1.-min(a,b)/w; r=max(r,step(0.,k)*${bare ? 'smoothstep(.006,.025,jump)*smoothstep(4.,14.,k)' : 'smoothstep(.012,.12,jump-an*12.)*smoothstep(2.,8.,k)'}); g=max(g,smoothstep(.35,1.3,abs(k))*(k>0.?1.:.7)); }
  ${bare ? 'gl_FragColor=vec4(r,g,0.,1.);' : `vec2 F=texture2D(tFlow,vU).xy, n=vec2(-F.y,F.x)*uR; float a=0., b=0., wa=0., wb=0., lo=9., hi=0.; for(int i=-5;i<=5;i++){ float x=float(i), l=lum(texture2D(tSrc,vU+n*x).rgb); lo=min(lo,l); hi=max(hi,l); float p=exp(-x*x*.55), q=exp(-x*x*.09); a+=l*p; wa+=p; b+=l*q; wb+=q; } a/=wa; b/=wb; float see=smoothstep(mix(.022,.06,smoothstep(6.,10.,-log2(max(w,1e-7)))),mix(.11,.24,smoothstep(6.,10.,-log2(max(w,1e-7)))),(hi-lo)/(b+.04)); vec2 e=min(vU,1.-vU)/uR; see*=smoothstep(1.,4.,min(e.x,e.y));      // 안개나 구름에 묻혀 그림에서 보이지 않는 윤곽은 긋지 않는다
  gl_FragColor=vec4(r*see,g*see,clamp((b-a)/(b+.035)*2.4,0.,1.)*step(4.,min(e.x,e.y)),1.);`} }`;

// 물체에 붙은 자리. xyz: 세계의 자리(하늘은 보는 방향), w: 그 자리에서 화면의 한 화소(배율 1)가 덮는 길이
export const PLACE = `vec4 place(){ float d=texture2D(tDepth,vU).r; bool sky=d>.9999999; vec4 v=vec4(spot(vU,d),1.); return sky?vec4(normalize(mat3(uCW)*v.xyz)*1000.,1000.*uAng):vec4((uCW*v).xyz,-v.z*uAng); }\n`;
// 바라보는 곳에 얼마나 가까운지(0~1). uF: 바라보는 곳의 화면에서의 방향(xy)과 거리(z), 거리도 볼지(w). z: 화소까지의 거리, back: 바라보는 곳의 뒤에 있는 것도 멀어진 만큼 덜 볼지(0~1). 하늘은 0
//   panorama: 도시와 산을 한눈에 내려다보는 넓은 화면인지(0~1). 바라보는 곳에서 한 화소가 몇 미터를 덮는지로 정한다
export const FOCUS = `uniform vec4 uF; float focus(float z, float back){ vec4 v=uPI*vec4(vU*2.-1.,1.,1.); vec2 d=(v.xy/-v.z-uF.xy)/vec2(.56,.36); float e=log2(z/uF.z)*uF.w/.95; if(e>0.) e*=back; return z>1e6?0.:1.-smoothstep(.35,1.20,sqrt(dot(d,d)+e*e)); }
float panorama(){ return uF.w*smoothstep(.12,.50,uAng*uF.z); }\n`;
// 동물이 되었을 때 그 동물이 있는 자리(0~1). z: 화소까지의 거리
export const HERO = 'uniform float uHero; float hero(float z){ vec4 v=uPI*vec4(vU*2.-1.,1.,1.); return uHero*smoothstep(.30,.16,length(vec3(v.xy/-v.z*z-uF.xy*uF.z,z-uF.z))/uF.z); }\n';
// 물인지(0~1). 하늘을 보고 누웠고 푸른 곳이다. 먼바다는 누운 정도를, 케이블 사이로 보이는 바다처럼 면을 알 수 없는 곳은 빛깔을 더 본다. w: 거리의 역수. tMean과 tHalf를 읽는다. 깊이는 EDGE처럼 화소의 한가운데에서만 읽어, 고른 면에 줄무늬가 생기지 않게 한다
export const POOL = `float pool(float w){ float zl=-log2(w)-texture2D(tMean,vec2(.25,.5)).a; vec2 T=vec2(textureSize(tDepth,0)), p=(floor(vU*T)+.5)/T, k=vec2(uPI[0][0],uPI[1][1]), d=floor(mix(2.,5.,smoothstep(.0,2.5,zl))*uS+.5)/T, q=(p*2.-1.)*k; w=inv(p); float l=inv(p-vec2(d.x,0.)), r=inv(p+vec2(d.x,0.)), u=inv(p+vec2(0.,d.y)), v=inv(p-vec2(0.,d.y)); vec2 S=vec2(abs(r-w)<abs(w-l)?r-w:w-l,abs(u-w)<abs(w-v)?u-w:w-v)/(2.*d*k);
  float lie=abs((mat3(uCW)*normalize(vec3(S,dot(q,S)-w))).y); vec3 c=textureLod(tHalf,vU,2.5).rgb+.02, e=texture2D(tSrc,vU).rgb+.02, L=texture2D(tMean,vec2(.75,.5)).rgb+.02; float cool=max(c.b/c.r,e.b/e.r);
  return max(max(smoothstep(.90,.97,lie)*max(smoothstep(1.03,1.16,cool*L.r/L.b)*mix(1.,smoothstep(.90,1.,cool),uMood.x),smoothstep(1.15,1.4,cool)),max(smoothstep(.45,.80,lie),smoothstep(.12,.30,uAng/w))*smoothstep(1.3,1.7,cool)),smoothstep(.97,.995,lie)*smoothstep(1.,1.08,cool)*smoothstep(.4,1.6,zl))*smoothstep(.80,.95,c.b/c.g); }\n`;
// 안개에 잠긴 땅끝. 조각 지도(한강)처럼 땅이 지평선보다 훨씬 아래에서 끝나 안개로 풀리는 곳이다. 하늘처럼 칠하고 윤곽을 긋지 않는다. x: 하늘과 같은 곳, y: 하늘로 옮겨 가는 곳까지, z: 더 넓게
//   지평선 가까이(up이 0 언저리)의 바다와 먼 산은 하늘과 색이 같아도 넣지 않는다. skyish(색): 하늘의 평균색과 얼마나 같은지
export const HAZE = `vec3 skyish(vec3 c){ vec4 l=texture2D(tMean,vec2(.75,.5)); if(l.a>.97) return vec3(0.); vec3 k=(texture2D(tMean,vec2(.25,.5)).rgb-l.rgb*l.a)/(1.-l.a), d=abs(c-k)/(c+k+.06); return smoothstep(vec3(.10,.24,.45),vec3(.05,.10,.25),vec3(max(d.r,max(d.g,d.b)))); }
float below(){ return smoothstep(-.16,-.26,normalize(mat3(uCW)*spot(vU,.5)).y); }
vec3 haze(){ float b=below(), c=b>0.?soft(tHalf,vU,6.).a:1.; return c>.999?vec3(0.):skyish(textureLod(tHalf,vU,2.5).rgb)*smoothstep(1.,.96,c)*b; }\n`;
// 먼 숲을 덩어리의 색으로 바꾼다. 한 화소가 1미터쯤 되고(wild) 점이 사방으로 빽빽한 곳은 나무 하나하나가 아니라 큰 붓(tBroad)의 색을 따른다. 붓이 밝은 쪽으로 뭉갠 어두운 곳은 제 밝기로 되돌린다. u: 읽을 자리, w: 거리의 역수
export const CLUMP = `vec3 clump(vec3 c, vec2 u, float w, float dark, out float wild){ vec3 B=texture2D(tBroad,u).rgb, E=textureLod(tA,vU,4.).xyz; float bl=lum(B), e=E.x+E.y, iso=length(vec2(E.x-E.y,2.*E.z))/(e+1e-7), t=(max(B.r,B.g)-B.b)/max(max(B.r,B.g),.02), g=.13*smoothstep(.76,1.03,bl/max(texture2D(tTone,vec2(.5)).y,.03)); wild=smoothstep(.22,.60,uAng/w)*smoothstep(.10+g,.24+g,t)*(1.-dark);
  float wood=wild*smoothstep(.02,.05,sqrt(e)/max(bl,.05)*.3)*(1.-smoothstep(.55,.85,iso)); c=mix(c,B*(1.+clamp((lum(textureLod(tHalf,u,3.).rgb)-bl)/max(bl,.02),-.35,.35)),wood*.92); float dim=lum(textureLod(tHalf,vU,1.).rgb)/max(lum(c),.02); return c*mix(1.,clamp(dim,.25,1.),smoothstep(.90,.65,dim)*(1.-wild)); }\n`;
// 고른 면에 쓴 글자와 새긴 무늬. 붓이 지운 책의 글자와 도자기의 무늬를 되살릴 때 쓴다. x: 양쪽이 다 밝은 가는 획이 그 둘레보다 어두운 정도, y: 둘레에 견준 밝기(로그 2), z: 둘레에 무늬가 있는 정도(0~1)
//   앞뒤로 떨어진 곳과 밝은 종이의 바깥은 한쪽만 밝으므로 글자로 보지 않는다. 푸른 도자기와 비늘의 어두운 틈, 촛불에 물든 종이보다 붉은 책상의 나뭇결도 글자가 아니다
export const MARK = `vec3 mark(vec2 u){ float w=inv(u); if(w<=0.) return vec3(0.); vec4 b=soft(tHalf,u,2.6); float g=lum(b.rgb)+.006, l=lum(texture2D(tSrc,u).rgb)+.006, e=0.; for(int i=0;i<12;i++){ float a=float(i)*.7854; vec2 o=vec2(cos(a),sin(a))*(i<4?3.:i<8?6.:12.)*uR; if(max(abs(inv(u+o)/w-1.),abs(inv(u-o)/w-1.))<.05) e=max(e,min(lum(texture2D(tHalf,u+o).rgb),lum(texture2D(tHalf,u-o).rgb))); }
  vec4 t=soft(tA,u,5.); return vec3(max(log2((e+.006)/l),0.)*smoothstep(.05,.0,(b.g-b.r)/max(b.g,.02))*smoothstep(1.3,1.05,b.b/max(b.r,.02))*smoothstep(.52,.65,b.g/max(b.r,.02)),log2(l/g),smoothstep(.04,.14,sqrt(t.x+t.y)/g)*step(.99,b.a)); }\n`;
// 나무가 빽빽한 곳인지(0~1). 둘레의 평균이 풀빛이거나 단풍빛이고, 앞뒤로 떨어진 윤곽이나 사방으로 얽힌 색의 무늬가 빽빽하다. 벽돌집과 잿빛 지붕이 섞인 거리, 바위는 빼낸다
export const FOREST = `float forest(){ vec3 g=soft(tHalf,vU,4.).rgb; vec4 E=textureLod(tA,vU,4.); float e=E.x+E.y, m=max(max(g.r,g.g),.02), t=(m-g.b)/m; return max(smoothstep(.10,.28,t)*smoothstep(-.06,.04,(g.g-g.r)/m),smoothstep(.30,.42,t))*max(smoothstep(.09,.17,soft(tRim,vU,5.).r),smoothstep(.16,.34,sqrt(e)/max(lum(g),.05))*(1.-smoothstep(.55,.85,length(vec2(E.x-E.y,2.*E.z))/(e+1e-7)))); }\n`;
// 빗금 세 벌(rgb). 비스듬한 평면들로 물체를 얇게 썬 자리라, 벽에서는 곧고 바위에서는 굽은 면을 따라 휜다. 0: 선의 한가운데, 1: 선과 선의 사이
//   한 줄은 여러 번 그은 선으로 나뉘고 끝으로 갈수록 1에 가까워진다. 그래서 문턱을 두면 선이 뾰족하게 끝난다. 화면에서 선의 사이가 늘 비슷하도록 두 곱절마다 다른 벌로 옮겨 간다
const HATCH = `${PLACE}float rnd(float x){ return fract(sin(mod(x,1013.)*12.9898)*43758.5453); }
float row(float u, float t){ float i=floor(u), h=rnd(i), v=t*(.7+.6*h)+h*17., e=abs(fract(v)-.5)*2., q=rnd(i*3.+floor(v)*7.+2.); return clamp(abs(fract(u)-.5+(h-.5)*.36)*2.+smoothstep(.55,1.,e)*.75+(q-.35)*.34,0.,1.); }
float band(vec3 p, vec3 a, vec3 b, float unit, float gap, float n){ vec3 X=dFdx(p), Y=dFdy(p); float r=clamp(length(vec2(dot(X,a),dot(Y,a)))*uS,unit*.22,unit*1.6), k=log2(r*gap), f=fract(k), o=floor(k), z=exp2(-o), u=dot(p,a)*z, t=dot(p,b)*z*.085; return mix(row(u+n+o*31.,t),row(u*.5+n+o*31.+31.,t*.5),smoothstep(.35,.65,f)); }
void main(){ vec4 q=place(), G=texture2D(tGrain,vU); float n=(G.a-.5)*.55+(G.b-.5)*.24; gl_FragColor=vec4(band(q.xyz,vec3(.619,.699,.359),vec3(.51,-.71,.48),q.w,6.4,n),band(q.xyz,vec3(-.55,.62,.56),vec3(.60,.76,-.25),q.w,7.,n*.8),band(q.xyz,vec3(.300,.929,-.220),vec3(.81,-.12,.57),q.w,5.6,-n),1.); }`;

// 화면 전체의 평균. 왼쪽 반: 색의 평균과 평균 거리(로그), 오른쪽 반: 하늘을 뺀 색의 평균과 하늘 아닌 곳의 몫. 가장 작은 밉맵은 가로세로가 홀수인 단계에서 끝줄을 버려 한쪽으로 치우치므로 쓰지 않는다
const MEAN = `void main(){ vec4 s=vec4(0.), l=vec4(0.); float z=0.; for(int j=0;j<6;j++) for(int i=0;i<8;i++){ vec2 u=(vec2(i,j)+.5)/vec2(8.,6.); vec4 c=textureLod(tHalf,u,4.5); s+=c; l+=vec4(c.rgb,1.)*c.a*c.a; z+=textureLod(tA,u,4.5).a; } gl_FragColor=vU.x<.5?vec4(s.rgb/48.,z/max(s.a,.01)):vec4(l.rgb/max(l.a,.01),s.a/48.); }`;

// 화면의 빛(x: 낮 1, 밤 0. 시각을 모르는 페이지에서만 쓰고, 아주 밝거나 어두워질 때만 바뀐다), 하늘을 뺀 곳의 밝기(y), 그곳의 밝기가 퍼진 정도(z, 로그), 물든 빛의 차고 따뜻한 정도(a). 앞 장의 값에서 조금씩 옮겨 가, 카메라를 돌려도 색과 단계가 흔들리지 않는다
const TONE = `void main(){ vec4 A=texture2D(tMean,vec2(.25,.5)), L=texture2D(tMean,vec2(.75,.5)), was=texture2D(tToneWas,vec2(.5)); float g=lum(A.rgb), l=clamp(mix(g,lum(L.rgb),smoothstep(.02,.15,L.a)),.03,.8); float sky=clamp((g-lum(L.rgb)*L.a)/max(1.-L.a,.02),0.,1.); float x=smoothstep(.17,.33,l)*mix(1.,smoothstep(.08,.22,sky),smoothstep(.04,.15,1.-L.a)); x=was.a<.3?step(.55,x):x>.95?1.:x<.15?0.:step(.5,was.x); float n=0., s=0., q=0.; for(int j=0;j<6;j++) for(int i=0;i<8;i++){ vec4 c=textureLod(tHalf,(vec2(i,j)+.5)/vec2(8.,6.),3.5); float v=log2(max(lum(c.rgb),.01)), k=c.a*c.a+.001; n+=k; s+=v*k; q+=v*v*k; } s/=n; vec4 now=vec4(x,l,sqrt(max(q/n-s*s,0.)),1.+(A.b-A.r)/max(max(A.r,A.b),.03)*.45); gl_FragColor=was.a<.3?now:mix(was,now,.06); }`;
const WAS = 'void main(){ gl_FragColor=texture2D(tTone,vec2(.5)); }';
// 색을 절반 크기로 모으면서 밤의 작은 불빛을 덜어 낸다. 둘레 여덟 곳이 거의 다 어두운 밝은 점만 불빛으로 보고, 그 어두운 곳들의 밝기로 누른다. 불빛은 다 칠한 뒤 제자리에 다시 찍는다
const DIM = `uniform float uDark; void main(){ vec3 c=texture2D(tSrc,vU).rgb; float l=lum(c), n=0., s=0.; if(uDark>.01&&l>.12){ for(int i=0;i<8;i++){ float a=float(i)*.7854+.3, v=lum(texture2D(tSrc,vU+vec2(cos(a),sin(a))*(i%2==0?3.5:7.)*uR).rgb), k=smoothstep(.72,.5,v/l); n+=k; s+=v*k; } c*=mix(1.,s/max(n*l,.01),smoothstep(4.8,6.4,n)); } gl_FragColor=vec4(c,inv(vU)>0.?1.:0.); }`;

export const STEPS = {
  keep: [KEEP, 'tKeep', 1, F32], half: [HALF, 'tHalf', 2, B8, true], tensor: [TENSOR, 'tA', 2, HF, true], blurX: [BLUR(0), 'tB', 2, HF], blurY: [BLUR(1), 'tFlow', 2, HF],
  kuwa: [KUWA('tHalf', 3, '4.', '.6'), 'tKuw', 3, B8, true], rough: [KUWA('tHalf', 3, '4.', '.6'), 'tKuw', 4, B8, true], fine: [KUWA('tSrc', 1, '2.8', '0.', true), 'tFine', 1, B8], loose: [KUWA('tSrc', 1, '1.8', '0.', true, '.02'), 'tFine', 1, B8], broad: [KUWA('tHalf', 9, '4.', '2.2'), 'tBroad', 8, B8, true], grain: [GRAIN, 'tGrain', 1, B8], edge: [EDGE(), 'tE', 1, B8, true], rim: [EDGE(true), 'tRim', 1, B8, true], mean: [MEAN, 'tMean', 64, HF], hatch: [HATCH, 'tHatch', 1, B8],
  dim: [DIM, 'tHalf', 2, B8, true], tone: [TONE, 'tTone', 512, HF], toneWas: [WAS, 'tToneWas', 512, HF],
};
// 형태를 따르는 화풍이 먼저 거치는 차례. 색을 줄이고, 흐름의 방향을 구하고, 면을 고르게 한다
export const FLOW = ['half', 'tensor', 'blurX', 'blurY', 'kuwa'];
// 번지고 겹쳐 칠하는 화풍(수채화, 청록산수)은 같은 판에 조금 성기게 그려 시간을 아낀다
export const LOOSE = ['half', 'tensor', 'blurX', 'blurY', 'rough', 'broad', 'loose'];
