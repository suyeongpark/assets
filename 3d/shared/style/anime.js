import { CROWD, FLOW } from './steps.js';
// 맑은 애니메이션 배경 그림. 잔무늬를 누른 색을 빛깔과 밝기로 나누어, 밝기는 몇 단계로 고르고 그늘에는 푸른빛을 넣는다
const ANIME = `${CROWD}vec3 ramp(vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, vec4 k, float x){ return mix(mix(mix(mix(a,b,smoothstep(0.,k.x,x)),c,smoothstep(k.x,k.y,x)),d,smoothstep(k.y,k.z,x)),e,smoothstep(k.z,k.w,x)); }
void main(){ vec4 F=texture2D(tFlow,vU); float busy=smoothstep(.12,.40,textureLod(tE,vU,4.5).g); vec3 src=texture2D(tSrc,vU).rgb, A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb, k=texture2D(tKuw,vU).rgb; float leaf=busy*smoothstep(0.,.08,k.g-max(k.r*.94,k.b*1.1)); vec3 c=mix(k,texture2D(tFine,vU).rgb,smoothstep(.006,.04,F.w)*(1.-.6*leaf)); c=mix(c,src,.35*smoothstep(.05,.16,F.w)*(1.-leaf));     // 잎이 빽빽한 곳은 덩어리로, 나머지는 윤곽이 또렷하게
  float g=clamp(lum(A),.02,.8), day=smoothstep(.10,.30,g), w=inv(vU), sky=1.-smoothstep(.2,.7,textureLod(tHalf,vU,.5).a), warm=smoothstep(.30,.65,(A.r-A.b)/g), gl=lum(L);
  // dusk: 노을  back: 노을을 등져 땅만 어두운 화면  snow: 온통 흰 화면(눈, 구름바다)
  float dusk=warm*day, back=dusk*(1.-smoothstep(.35,.80,gl/g)), snow=day*(1.-warm)*smoothstep(.50,.60,gl)*(1.-smoothstep(.02,.06,max(L.r,max(L.g,L.b))-min(L.r,min(L.g,L.b))));
  float herd=crowd(A)*(1.-snow); if(herd>0.){ vec3 B=texture2D(tBroad,vU).rgb; float l=lum(B), t=(lum(soft(tHalf,vU,2.6).rgb)*.75+lum(soft(tHalf,vU,1.2).rgb)*.25-l)/max(l,.02); B=max(mix(vec3(l),B,1.45),0.)*(1.05+.20*smoothstep(-.03,.05,t)+.22*smoothstep(.09,.17,t)-.20*smoothstep(.06,.14,-t)-.06); c=mix(c,B,herd*.94); }      // 먼 숲은 더 넓은 덩어리로 칠하고, 우거진 갓의 밝고 어두운 자리만 몇 단계로 또렷하게 얹는다
  // 밝기: 화면의 평균에 맞춰 밝히고, 빛과 그늘을 부드러운 단계로 나눈다. 밤은 덜 밝혀 불빛을 또렷하게 둔다
  float p=clamp(log(mix(.25,.62,day))/log(clamp(mix(g,gl,.7*(1.-sky)),.02,.8)),mix(.42,.36,back),1.05), v=max(c.r,max(c.g,c.b)), V=pow(v,p); vec3 h=c/max(v,.004);
  h/=mix(vec3(1.),A/max(A.r,max(A.g,A.b)),mix(.30,.62,day)*warm*(1.-sky)*(1.-smoothstep(.62,.92,lum(c)))); h/=max(h.r,max(h.g,h.b));      // 노을과 등불에 온통 물든 화면은 물든 빛을 조금 덜어 낸다. 하얗게 빛나는 곳까지 덜어 내면 푸른 얼룩이 되므로 거기는 둔다
  float S=smoothstep(0.,1.,V), st=mix(V,S,.45)*4.; V=mix(mix(V,S,.45),(floor(st)+smoothstep(.3,.7,fract(st)))/4.,.35); V=mix(V,pow(V,.74),(1.-day)*(1.-sky));
  // 빛깔: 옅은 색일수록 더 맑게. 풀과 잎은 연둣빛으로
  float sat=1.-min(h.r,min(h.g,h.b)); h=max(1.-(1.-h)*(1.+.6*(1.-sat)*smoothstep(.02,.12,sat)),0.); float gr=smoothstep(.04,.30,h.g-max(h.r*.92,h.b))*(1.-sky); h=mix(h,h*vec3(1.08,1.,.74),gr*V);
  vec3 lo=mix(vec3(.46,.62,1.18),vec3(.68,.80,1.16),day), hi=vec3(1.03,1.01,.97); lo=mix(lo,vec3(.78,.62,1.20),warm*day); hi=mix(hi,vec3(1.08,.98,.92),warm*day); vec3 o=h*V*mix(lo,hi,smoothstep(.12,.70,V))+mix(mix(vec3(.060,.100,.235),vec3(.035,.050,.10),day),vec3(.10,.05,.16),warm*day)*(1.-V)*(1.-V);
  // 노을을 등진 땅은 그늘을 보라와 분홍으로 들어 올리고, 빛이 닿은 쪽만 주황으로
  float lit=smoothstep(.75,2.1,lum(c)/max(gl,.01)); o=mix(o,mix(mix(vec3(.40,.32,.66),vec3(.76,.50,.77),smoothstep(.12,.50,V)),vec3(1.08,.70,.45),lit)*(.52+.75*V)*mix(vec3(1.),h*1.25,.13),back*(1.-sky)*.86);
  float pale=(1.-smoothstep(.04,.16,sat))*day*(1.-warm)*(1.-sky)*smoothstep(.30,.60,V); o=mix(o,mix(vec3(.62,.76,.98),vec3(1.,1.,.99),smoothstep(.45,.80,V))*(.27+.77*V),pale*.75);
  // 온통 흰 화면은 하늘빛, 연보랏빛, 흰빛 세 단계로 나누어 굴곡을 남긴다
  float near=lum(soft(tHalf,vU,5.).rgb), d=max(k.r,max(k.g,k.b))-near, x=.53+.40*d/(abs(d)+.045)+clamp((near-gl)*.9,-.35,.14); vec3 white=ramp(vec3(.40,.51,.76),vec3(.58,.70,.91),vec3(.75,.82,.96),vec3(.89,.90,.975),vec3(1.,.995,.985),vec4(.22,.44,.62,.84),x); o=mix(o,white,snow*(1.-smoothstep(.08,.16,1.-min(k.r,min(k.g,k.b))/max(max(k.r,max(k.g,k.b)),.01)))*smoothstep(.0,.2,v-.35)*(1.-sky)*.92);      // 눈과 흰 벽은 희게, 그 그늘은 하늘빛으로
  // 하늘은 위로 갈수록 짙게. 낮에는 옅은 구름과 파란 하늘을 나누어 다시 칠한다
  vec4 r=uPI*vec4(vU*2.-1.,1.,1.); float y=max(normalize(mat3(uCW)*(r.xyz/r.w)).y,0.);
  if(sky>0.){ vec3 q=src; float m=max(q.r,max(q.g,q.b)), sa=(m-min(q.r,min(q.g,q.b)))/max(m,.01), blue=smoothstep(-.02,.06,q.b-q.r)*smoothstep(.25,.5,m), cl=1.-smoothstep(.08,.20,sa); blue=max(blue,cl*(1.-warm)*smoothstep(.5,.75,m));
    vec3 clear=mix(mix(vec3(.72,.91,.98),vec3(.34,.68,.96),smoothstep(0.,.28,y)),vec3(.13,.42,.86),smoothstep(.18,.85,y)), cloud=mix(mix(vec3(.80,.88,.98),vec3(1.,.995,.985),smoothstep(.60,.90,m)),white,snow);
    // 노을: 아래는 노랑과 주황, 위로 갈수록 분홍, 보라, 파랑. 빛을 받은 구름은 그 자리보다 아래쪽의 색을 띤다
    float glow=smoothstep(.12,.46,(q.r-q.b)/max(m,.01)), e=y*(.82-.10*glow); vec3 set=ramp(vec3(1.,.87,.52),vec3(1.,.69,.45),vec3(.97,.57,.62),vec3(.66,.49,.83),vec3(.33,.40,.80),vec4(.07,.17,.33,.68),e)*mix(.82,1.10,smoothstep(.35,.95,m/max(lum(soft(tHalf,vU,5.).rgb),.05)));
    vec3 night=o*.9+mix(vec3(.05,.10,.24),vec3(.0,.01,.07),smoothstep(0.,.6,y)); o=mix(o,mix(mix(night,mix(o,set,warm),day),mix(clear,cloud,cl),blue),sky);
    o=mix(o,q*1.2+vec3(.045,.040,.085),day*(1.-smoothstep(.06,.16,m))*sky); }      // 물건이 밝아도 빈 뒤편이 까만 전시실은 하늘이 아니므로 어둡게 둔다
  // 먼 곳은 옅은 하늘빛 공기에 잠긴다. 거리는 화면의 평균에 견준다
  float far=(1.-sky)*smoothstep(1.,5.5,-log2(max(w,1e-7))-texture2D(tMean,vec2(.25,.5)).a)*smoothstep(0.,.04,1.-texture2D(tMean,vec2(.75,.5)).a); vec3 air=mix(mix(vec3(.15,.23,.50),vec3(.95,.66,.64),day),vec3(.66,.85,.97),(1.-warm)*day); o=mix(o,air,far*.42);
  // 윤곽은 그 자리의 색을 짙게 한 가는 선
  vec2 T=F.xy*uR; vec3 E=(texture2D(tE,vU)*2.+texture2D(tE,vU+T)+texture2D(tE,vU-T)+texture2D(tE,vU+T*2.)+texture2D(tE,vU-T*2.)).rgb/6.; float ln=max(E.r,max(E.g*.55,E.b*.45)*(1.-busy))*(1.-.6*busy)*(1.-far)*(1.-herd*.8); o=mix(o,o*o*vec3(.62,.50,.66),clamp(ln,0.,1.)*.62);
  // 밝은 곳에서 번지는 빛
  vec3 b=max(soft(tHalf,vU,2.5).rgb-mix(.30,mix(.72,1.,snow),day),0.)*.5+max(soft(tHalf,vU,4.5).rgb-mix(.22,mix(.62,1.,snow),day),0.)*.6; o=1.-(1.-clamp(o,0.,1.))*(1.-clamp(b*mix(1.1,.55,day)*vec3(1.05,1.,.92),0.,.8));
  gl_FragColor=vec4(o,1.); }`;

export default { name: '애니', plan: [...FLOW, 'broad', 'fine', 'edge', 'mean', 'anime'], steps: { anime: [ANIME] } };
