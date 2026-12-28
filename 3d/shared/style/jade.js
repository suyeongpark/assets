import { B8, CROWD, LOOSE } from './steps.js';
// 청록산수: 누런 비단에 석록과 석청으로 산을 칠하고, 먹선 안쪽에 금빛 선을 긋는다
// 물감. rgb: 안료의 색, a: 금빛 선이 어울리는 자연(산, 바위, 숲)인지
const PIGMENT = `${CROWD}void main(){ vec4 F=texture2D(tFlow,vU), G=texture2D(tGrain,vU); vec3 A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb; float w=inv(vU), g=clamp(lum(A),.02,.8), day=smoothstep(.10,.30,g), warm=smoothstep(.30,.65,(A.r-A.b)/g)*day; if(w<=0.){ gl_FragColor=vec4(0.); return; }
  vec2 o=(G.ba-.5)*3.*uR; if(inv(vU+o)<=0.) o=vec2(0.); vec3 raw=texture2D(tKuw,vU).rgb, c=mix(texture2D(tKuw,vU+o).rgb,texture2D(tFine,vU+o*.3).rgb,smoothstep(.006,.04,F.w)); float herd=crowd(A); c=mix(c,texture2D(tBroad,vU+o*2.).rgb,herd*.9);
  c/=mix(vec3(1.),A/max(A.r,max(A.g,A.b)),.55*max(warm,(1.-day)*(1.-smoothstep(0.,.04,(A.g-max(A.r,A.b))/g)))*(1.-smoothstep(.55,.90,lum(c)))); float p=clamp(log(mix(.40,.60,day))/log(clamp(mix(g,lum(L),.8),.03,.85)),.30,1.05); c=pow(max(c,0.),vec3(p)); float l=lum(c), hi=max(c.r,max(c.g,c.b)), sa=(hi-min(c.r,min(c.g,c.b)))/max(hi,.02);
  float far=smoothstep(.10,.45,uAng/w), cliff=1.-smoothstep(.05,.18,sa), green=smoothstep(.0,.12,c.g-max(c.r*.96,c.b*1.02)), leaf=max(green*smoothstep(.4,1.5,1./w),herd), nat=clamp(max(leaf,far*mix(.9,.75,cliff)),0.,1.);
  // 산의 어디쯤인지. top: 위로 더듬어 뒤가 갑자기 멀어지는 곳(능선)에 가까울수록 1, base: 아래로 더듬어 앞의 것에 가리는 곳(기슭)에 가까울수록 1
  float z=-log2(w), top=0., base=0.; if(nat>0.) for(int i=0;i<7;i++){ float d=6.*exp2(float(i)*.72); vec2 u=vU+vec2((G.a-.5)*.5*d,d)*uR; if(u.y>1.) break; float q=inv(u); top=max(top,smoothstep(.12,.35,(q>0.?-log2(q):z+4.)-z)*(1.-float(i)/7.)); u=vU-vec2((G.a-.5)*.4*d,d*.8)*uR; if(u.y>0.){ q=inv(u); base=max(base,smoothstep(.12,.35,z+log2(max(q,1e-7)))*(1.-float(i)/7.)); } }
  // 아래는 갈색, 가운데는 석록, 능선은 석청. 밝고 어두운 면은 안료의 짙기로
  float Lg=max(lum(L),.1), rx=max(raw.r,max(raw.g,raw.b)), pale=(1.-smoothstep(.05,.13,(rx-min(raw.r,min(raw.g,raw.b)))/max(rx,.02)))*smoothstep(.62,.95,rx/Lg)*smoothstep(.45,.60,Lg)*day; float h=clamp(.30+top*.68-base*.50+(G.a-.5)*.40+(G.b-.5)*.10+(l-.5)*.30+herd*(smoothstep(.0,.6,vU.y)-.72)*.46,0.,1.); vec3 m=mix(mix(vec3(.64,.45,.27),vec3(.44,.60,.42),smoothstep(.02,.24,h)),mix(vec3(.24,.55,.47),vec3(.10,.34,.54),smoothstep(.55,.92,h)),smoothstep(.20,.52,h)); m=mix(m,vec3(.86,.80,.64),smoothstep(.62,.95,l)*.45*(1.-.4*top)); m*=.62+.62*smoothstep(.08,.70,l); m=mix(m,mix(vec3(.40,.60,.60),mix(vec3(.72,.78,.72),vec3(.96,.93,.84),smoothstep(.98,1.16,rx/Lg)),smoothstep(.70,.95,rx/Lg)),pale*.90);      // 눈과 구름은 호분으로
  float red=smoothstep(.10,.40,sa)*smoothstep(.02,.20,c.r-max(c.g,c.b)*1.12); m=mix(m,vec3(.78,.32,.20)*(.55+.6*l),red*.55);                       // 단풍은 주사로 드문드문
  // 사람이 만든 것은 제 빛깔을 짙은 안료로 살린다. 잿빛 기와와 돌은 옅은 석청과 비단빛으로
  float S=smoothstep(0.,1.,l); vec3 b=c/max(l,.02)*mix(l,S,.5); b=mix(vec3(lum(b)),b,1.35); b=mix(b,mix(vec3(.20,.32,.42),vec3(.90,.84,.70),smoothstep(.22,.80,l)),(1.-smoothstep(.06,.22,sa))*(1.-smoothstep(.0,.035,c.g-max(c.r,c.b-.02)))*.72); b=mix(b,b*vec3(1.05,.95,.76),.6);
  // 먼 숲: 옅은 얼룩 위에, 앞으로 나온 능선을 따라 모인 작은 점(태점)을 찍는다
  if(herd>0.){ float bl=lum(texture2D(tBroad,vU).rgb), t=(lum(soft(tHalf,vU,2.4).rgb)-bl)/max(bl,.02), rg=0.; for(int i=3;i<6;i++) rg+=clamp((soft(tA,vU,float(i)).a-z)*float(8-i)*2.2,0.,1.)/3.; m*=1.+herd*(.08*smoothstep(.04,.14,t)-.09*smoothstep(.04,.14,-t)); m*=1.-herd*.42*smoothstep(.0,.055,G.g*.62+G.r*.38-mix(.70,.545,smoothstep(.06,.40,rg))); }
  vec3 r=mix(b,m,nat); r=mix(r,(floor(r*6.)+smoothstep(.25,.75,fract(r*6.)))/6.,.35); gl_FragColor=vec4(clamp(r*(1.+(G.r-.5)*.10+(G.g-.5)*.12),0.,1.),max(nat,.02)); }`;
const JADE = `float weave(vec2 c){ return sin(c.x*2.2)*.5+sin(c.y*2.2)*.5; }
void main(){ vec4 G=texture2D(tGrain,vU), P=texture2D(tPig,vU), F=texture2D(tFlow,vU), E=vec4(0.); vec2 T=F.xy*uR, c=gl_FragCoord.xy/uS; float w=inv(vU), ws=0., g=lum(texture2D(tMean,vec2(.25,.5)).rgb), day=smoothstep(.10,.30,g), warm=0.; { vec3 A=texture2D(tMean,vec2(.25,.5)).rgb; warm=smoothstep(.30,.65,(A.r-A.b)/max(g,.02))*day; } for(int i=-4;i<=4;i++){ float k=1.-abs(float(i))/5.; E+=texture2D(tE,vU+T*float(i)*1.4)*k; ws+=k; } E/=ws;
  // 비단: 고운 올과 오래된 얼룩. 밤에는 조금 가라앉은 빛
  float p1=texture2D(uN,c*.0011).r, p2=texture2D(uN,c*.0043+.3).g, p3=texture2D(uN,c*vec2(.0021,.021)).b; vec3 silk=mix(vec3(.36,.36,.39),vec3(.84,.72,.50),mix(.0,1.,day)); silk*=1.+(p1-.5)*.16+(p2-.5)*.10+(p3-.5)*.05; silk*=1.+weave(c)*.014;
  vec4 r=uPI*vec4(vU*2.-1.,1.,1.); vec3 dir=normalize(mat3(uCW)*(r.xyz/r.w)); float a=atan(dir.x,dir.z), y=dir.y; vec3 s=texture2D(tSrc,vU).rgb; float ls=lum(s), cv=textureLod(tHalf,vU,.5).a;
  // 하늘: 비단을 비우고, 구름은 흰 안료를 옅게. 해질 무렵과 밤은 원래의 빛을 조금 빌린다
  vec3 sky=silk; vec4 M=texture2D(tMean,vec2(.75,.5)); float ground=max(lum(soft(tHalf,vU,5.).rgb),(g-lum(M.rgb)*M.a)/max(1.-M.a,.02)*step(M.a,.97)*.92), haze=smoothstep(.62,.95,ls/max(ground,.05)*.72); sky=mix(sky,vec3(.95,.90,.78)*mix(.72,1.,day),haze*.45); sky=mix(sky,silk*vec3(.62,.78,.92),smoothstep(.12,.7,y)*.42);
  sky=mix(sky,vec3(.88,.50,.30),warm*.62*(1.-smoothstep(.0,.42,y+(p2-.5)*.10)));      // 노을은 지평선에 옅은 주사
  float star=smoothstep(.03,.14,ls-lum(textureLod(tHalf,vU,4.).rgb))*(1.-day); sky=mix(sky,vec3(.98,.86,.52),star);
  vec3 o=mix(sky,P.rgb*(.90+.10*silk/.72),smoothstep(.30,.62,cv)*step(.001,P.a)); o=mix(o,o*silk*1.35,.22); o*=mix(vec3(.80,.84,1.),vec3(1.),day); 
  // 골짜기와 먼 산허리의 구름 띠. 보는 방향에 붙어 있어 화면을 따라 미끄러지지 않는다
  float Zm=texture2D(tMean,vec2(.25,.5)).a, cz=w>0.?-log2(w):Zm+3., open=smoothstep(0.,.04,1.-texture2D(tMean,vec2(.75,.5)).a), far=w>0.?smoothstep(120.,900.,1./w):1., rg=0.; bool misty=open*far>0.; if(misty) for(int i=0;i<3;i++){ float l=3.5+float(i); rg+=clamp((soft(tA,vU,l).a+(1.-soft(tHalf,vU,l).a)*(Zm+3.)-cz)*1.1,0.,1.)/3.; }
  float n=texture2D(uN,vec2(a*.60,y*3.2)).r*.6+texture2D(uN,vec2(a*1.7+.3,y*7.)).g*.4, behind=0.; if(misty) for(int i=0;i<6;i++){ vec2 dn=vU-vec2((n-.5)*60.,9.*exp2(float(i)*.62)*(.30+1.5*n))*uR; vec2 dx=vec2(70.*uR.x,0.); float q=min(inv(dn),min(inv(dn+dx),inv(dn-dx))); behind+=q>0.&&dn.y>0.?smoothstep(.25,.9,cz+log2(q))*smoothstep(120.,500.,1./q)/6.:0.; } float band=open*far*smoothstep(.50,.66,n*.50+behind*.55)*(1.-smoothstep(.25,.6,y));
  float rim=open*far*(1.-smoothstep(.0,.014,abs(n*.50+behind*.55-.53)))*smoothstep(.04,.22,behind)*(1.-smoothstep(.2,.5,y)); o=mix(o,vec3(.95,.91,.80)*mix(.74,1.,day),band*.80); o=mix(o,vec3(.80,.60,.24),rim*.55);
  // 먹선은 가늘고 고르게, 자연에는 선 바로 안쪽에 금선을 하나 더
  float busy=smoothstep(.10,.30,textureLod(tE,vU,4.5).g), dist=w>0.?smoothstep(9.,13.,-log2(w)):1., ln=max(E.r,max(E.g*.85,E.b*.55)*(1.-.75*busy))*(1.-.55*dist); ln=smoothstep(.16,.44,ln)*(1.-band*.85); vec2 dn=vec2(.6,2.6)*uR; float gd=max(texture2D(tE,vU+dn).r,texture2D(tE,vU+dn).g*.7*(1.-busy))+max(texture2D(tE,vU+dn+T*2.).r,texture2D(tE,vU+dn-T*2.).r)*.5; gd=smoothstep(.16,.55,gd)*P.a*step(1e-6,w)*(1.-band)*(.55+.45*smoothstep(.35,.6,G.b));
  float glint=.75+.45*smoothstep(.35,.7,p2+dot(vU-.5,vec2(.3,.5))); o=mix(o,vec3(.93,.74,.33)*glint,clamp(gd,0.,1.)*.85); o=mix(o,vec3(.16,.12,.09),ln*.80);
  vec2 z=vU-.5; o*=1.-.20*smoothstep(.35,.80,length(z*vec2(1.,.9))*1.15); gl_FragColor=vec4(o,1.); }`;

export default { name: '청록산수', plan: [...LOOSE, 'grain', 'edge', 'mean', 'pigment', 'jade'], steps: { pigment: [PIGMENT, 'tPig', 1, B8], jade: [JADE] } };
