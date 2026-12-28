import { B8, FOCUS, FOREST, HAZE } from './steps.js';
// 카툰. 검은 먹선, 몇 단계로 딱 끊은 밝기, 맑고 짙은 색. 빛과 그림자는 원래 화면에 있는 것을 쓴다
// 먹선. 깊이에서 얻은 선(tRim)을 흐름을 따라 모아 끊긴 곳을 잇는다. r: 앞뒤로 떨어진 윤곽, g: 면이 꺾이는 모서리
//   잎, 갈대, 창문처럼 선이 빽빽한 곳은 넓게 보아도 앞뒤가 뚜렷이 떨어진 곳(나무 덩어리와 능선의 바깥)만 남긴다. 멀리 있는 것은 안개에 묻혀 색이 비슷하면 긋지 않는다
// 도시를 한눈에 내려다보는 넓은 화면(panorama)에서는 바라보는 곳만 짙게 하지 않고 온 화면에 고르게 긋는다
// 선의 길이도 잰다(run). 흐름을 따라 앞뒤로 네 걸음(20화소)씩 걸으며 선이 이어지는지 본다. 멀리 있는 나무와 바위처럼 몇 화소짜리 점이 되는 것은 짧아서 저절로 옅어지고, 가까워질수록 천천히 나타난다
const LINE = `${FOCUS}${HAZE}uniform float uHero; float run(vec2 t){ vec2 u=vU; float on=1., n=0.; for(int i=0;i<4;i++){ u+=t*uR*5.; vec2 f=texture2D(tFlow,u).xy, e=textureLod(tRim,u,1.7).rg; t=dot(f,t)<0.?-f:f; on*=smoothstep(.04,.15,max(e.r,e.g)); n+=on; } return n; }
void main(){ vec4 F=texture2D(tFlow,vU); vec2 T=F.xy*uR, N=vec2(-F.y,F.x)*uR; float pano=panorama(), r=0., g=0., n=0.; for(int i=-4;i<=4;i++){ float k=1.-abs(float(i))/5.; vec2 e=texture2D(tRim,vU+T*float(i)*1.3).rg; r+=e.r*k; g+=e.g*k; n+=k; } vec4 e=texture2D(tRim,vU); r=max(r/n,e.r*.75); g=g/n;
  vec2 D=soft(tRim,vU,4.).rg*.5+soft(tRim,vU,5.).rg*.5; float many=smoothstep(.10,.22,max(D.r,D.g)), row=smoothstep(.40,.75,F.z)*.8*(1.-smoothstep(.22,.40,max(D.r,D.g)));      // row: 난간, 계단, 기둥처럼 한 방향으로 가지런한 선. 빽빽해도 가늘게 남긴다
  vec2 a=vU+N*7., b=vU-N*7.; vec4 A=textureLod(tHalf,a,2.), B=textureLod(tHalf,b,2.); float la=lum(A.rgb), lb=lum(B.rgb), w=max(inv(vU),max(inv(vU+N*2.),inv(vU-N*2.))), far=w>0.?-log2(w)-texture2D(tMean,vec2(.25,.5)).a:0., jump=max(abs(textureLod(tA,a,2.).a-textureLod(tA,b,2.).a)*step(.9,min(A.a,B.a)),abs(A.a-B.a)*1.2), see=mix(1.,smoothstep(.02,.09,abs(la-lb)/(la+lb+.05)),smoothstep(.8,2.,far));
  vec2 q=min(vU,1.-vU)/uR; see*=step(2.5,min(q.x,q.y));
  if(max(r,g)>.16){ float bl=below(); if(bl>0.){ vec3 hd=abs(A.rgb-B.rgb)/(A.rgb+B.rgb+.04); see*=mix(1.,smoothstep(.03,.09,max(hd.r,max(hd.g,hd.b))),smoothstep(.2,.6,abs(A.a-B.a))*bl)*(1.-max(haze().y,bl*min(skyish(A.rgb).x,skyish(B.rgb).x))); } }      // 안개에 잠겨 하늘과 색이 같아진 땅끝에는 긋지 않는다
  float thin=smoothstep(.006,.02,1.-max(min(inv(vU+N*3.5),min(inv(vU+N*6.),inv(vU+N*9.))),min(inv(vU-N*3.5),min(inv(vU-N*6.),inv(vU-N*9.))))/max(w,1e-7)); if(w>0.) thin=max(thin,smoothstep(.15,.5,min(textureLod(tA,a,2.).a+(1.-A.a)*12.,textureLod(tA,b,2.).a+(1.-B.a)*12.)+log2(w))); r*=mix(1.,.36,thin); vec2 p=soft(tRim,vU,2.5).rg; float J=jump/mix(.32,.07,mix(focus(1./max(w,1e-7),1.),.82,pano)); see*=mix(.55,1.,max(mix(focus(1./max(w,1e-7),.6),.6,pano),smoothstep(.08,.5,jump)))*(1.-smoothstep(1.3,2.8,far)*(1.-.8*smoothstep(.2,.5,abs(A.a-B.a))))*(1.-.75*smoothstep(.27,.42,max(p.r,p.g))*smoothstep(1.4,.5,J));      // thin: 다리와 줄기처럼 양쪽이 다 빈 가는 것. 두 줄이 붙어 새까매지므로 옅게 긋는다
  // 다리의 줄처럼 가는 것이 촘촘히 늘어선 그물에서는 선이 서로 엉겨 얼룩이 되므로, 빽빽할수록 고르게 옅어진다
  float net=soft(tRim,vU,3.5).r; see*=1.-.9*max(thin*smoothstep(.16,.34,net),smoothstep(.27,.36,net));
  // 잎이 앞을 가린 곳: 가까운 쪽이 빽빽한 잎이고 그 뒤가 하늘이 아니면, 톱니 같은 잎의 윤곽을 거의 긋지 않고 색의 차이로 둔다
  if(r*see>.06&&min(A.a,B.a)>.9){ vec2 m=N*9.*sign(textureLod(tA,b,2.).a-textureLod(tA,a,2.).a); see*=1.-.85*smoothstep(.16,.28,soft(tRim,vU+m,2.7).r)*(1.-uHero*focus(1./max(w,1e-7),1.)); }
  if(max(r,g)*see>.06) see*=mix(smoothstep(2.8,5.4,run(F.xy)+run(-F.xy)),1.,uHero*focus(1./max(w,1e-7),1.));
  gl_FragColor=vec4(smoothstep(.16,.42,r)*mix(1.,max(max(smoothstep(.3,1.,J),row),thin),many)*see,smoothstep(.22,.55,g)*(1.-many*(1.-row))*see,many,1.); }`;
const TOON = `${FOCUS}${FOREST}uniform vec4 uMood; uniform float uDark;
// 단계로 끊는다. 경계는 한두 화소만 부드럽고, 잔무늬가 많은 곳은 저절로 흐려져 부스러기가 생기지 않는다
float cut(float x, float soft){ float f=fract(x), e=clamp(fwidth(x)*1.5,soft,.5); return floor(x)+smoothstep(.5-e,.5+e,f); }
vec3 bands(vec3 a, vec3 b, vec3 c, vec3 d, float x){ float k=cut(x*3.,.002); return k<1.?mix(a,b,k):k<2.?mix(b,c,k-1.):mix(c,d,min(k-2.,1.)); }
void main(){ vec4 F=texture2D(tFlow,vU), H=texture2D(tTone,vec2(.5)), M=texture2D(tMean,vec2(.25,.5)), m=uMood; float w=inv(vU), dark=uDark>1.5?1.-H.x:uDark, clock=step(uDark,1.5), day=1.-dark; vec3 src=texture2D(tSrc,vU).rgb; float raw=lum(src); vec3 o;
  if(w>0.){ vec2 q=vec2(.5/float(textureSize(tFine,0).x),0.); vec3 c=(texture2D(tFine,vU+q).rgb+texture2D(tFine,vU-q).rgb)*.5; float z=1./w, D=max(exp2(M.a),uF.z*uF.w), wild=smoothstep(.2,.7,uAng*z)*(1.-dark*.7), pack=wild>0.?smoothstep(.0,.5,forest()):0.;
    vec3 wd=c; if(pack>0.){ vec3 hu=textureLod(tHalf,vU,1.6).rgb; wd=mix(soft(tKuw,vU,1.5).rgb,soft(tBroad,vU,.5).rgb,.5); wd=mix(c,mix(wd,hu*clamp(lum(wd)/max(lum(hu),.004),.4,2.5),.6),pack); }      // 밝기는 덩어리를 따르고 빛깔은 나무마다의 것을 반쯤 남긴다. 빛깔까지 뭉치면 단풍 숲이 고른 주황 얼룩이 된다
    c=mix(c,wd,wild*mix(.8,1.,pack)); float calm=1.-smoothstep(.006,.03,F.w), even=lum(soft(tHalf,vU,1.5).rgb), l=max(mix(lum(c),even,calm),.002), k=max(mix(mix(mix(lum(texture2D(tKuw,vU).rgb),lum(soft(tKuw,vU,1.5).rgb),wild),lum(wd),wild*pack),even,calm),.002);      // wild: 한 화소가 1미터쯤 되는 먼 곳. 빽빽한 숲(pack)은 나무 몇 그루를 한 덩어리로 묶고, 거리와 바위는 제 모양을 지키되 옅은 무늬는 나누지 않는다
    l=exp2(mix(log2(k),log2(l),smoothstep(.15,.45,abs(log2(l/k)))*(1.-mix(.7,.95,pack)*wild)));      // 돌의 얼룩처럼 옅은 무늬는 큰 붓의 밝기를 따라 단계를 나누지 않게 한다
    l*=mix(1.,min(1.,(lum(textureLod(tHalf,vU,.7).rgb)*1.08+.01)/(l+.01)),dark);
    float x=max((H.a-1.)/.45,-.65)*(m.y+m.z*.5)*(1.-smoothstep(.55,.85,raw)); c*=pow(max(x<0.?vec3(1.,1.+x*.5,1.+x):vec3(1.-x,1.-x*.5,1.),.08),vec3(-.45));      // 노을과 등불에 온통 물든 빛을 조금 덜어 낸다
    float t=log2(max(l/max(H.y,max(.26*(1.-clock)*dark,.15+.01*m.y)),.03))/clamp(H.z,.55,1.35), v=clamp(.61+.21*t-.14*dark,.0,1.), b=mix(cut(v*4.5-.1,max(mix(.07,.45,dark*(1.-clock)*smoothstep(.26,.15,l)),.14*wild))/4.5+.06,v,.12); b=1.-pow(max(1.-b,0.),1.5);
    vec3 h=c/max(lum(c),.004); float mx=max(h.r,max(h.g,h.b)), sat=1.-min(h.r,min(h.g,h.b))/mx; h=pow(max(h,.02),vec3(mix(1.05,1.45-.28*smoothstep(.55,.9,sat)-.42*m.y-.25*smoothstep(0.,.25,(h.g-max(h.r,h.b))/mx),smoothstep(.08,.35,sat)))); h/=max(lum(h),.01);
    vec3 cool=mix(vec3(.80,.88,1.22),vec3(.62,.74,1.45),dark); o=h*mix(cool,vec3(1.02,1.,.96),smoothstep(.40,.75,b))*b*1.02+cool*.045*(1.-b); o/=max(1.,max(o.r,max(o.g,o.b))); o=mix(o,vec3(.15,.27,.70)*o.b,.75*dark*smoothstep(.45,.85,(o.b-max(o.r,o.g))/max(o.b,.05)));      // 밤의 물과 그늘이 형광 파랑이 되지 않게 쪽빛으로 눌러 둔다
    float lamp=smoothstep(.10,.28,raw-lum(textureLod(tHalf,vU,.5).rgb)*1.1)*smoothstep(.30,.55,raw)*dark; vec3 lc=src/max(max(src.r,max(src.g,src.b)),.01); o=mix(o,mix(vec3(1.,.84,.40),lc,smoothstep(.25,.6,1.-min(lc.r,min(lc.g,lc.b)))),lamp);
    float far=1.-exp(-max(z/D-1.2,0.)*.30); o=mix(o,mix(mix(vec3(.72,.86,.97),vec3(.98,.70,.55),m.y),vec3(.17,.22,.46),dark),far*.32*clock);
    // 먹선. 가깝고 바라보는 것은 굵고 짙게, 먼 것은 가늘고 옅게. 휴대전화처럼 좁은 화면에서는 그만큼 가늘게 긋는다
    float wide=mix(.7,1.8,smoothstep(2.2,.45,z/D))+.4*focus(z,.8); wide*=(1.-.55*texture2D(tLine,vU).b)*clamp(1./max(uR.x,uR.y)/700.,.55,1.); vec3 e=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*2.4, r=sqrt((float(i)+.5)/8.)*wide; e=max(e,texture2D(tLine,vU+vec2(cos(a),sin(a))*r*uR).rgb*vec3(1.,.85,1.)); } float ink=max(e.r,e.g*mix(.9,.35,smoothstep(1.,3.,z/D)))*mix(1.,.45,far); o=mix(o,mix(vec3(.07,.06,.10),vec3(.015,.02,.06),dark),ink*(1.-lamp)*.94); }
  else { vec4 s=soft(tHalf,vU,2.5); vec3 c=mix(mix(s.rgb,soft(tHalf,vU,1.).rgb,smoothstep(0.,.1,s.a)),src,smoothstep(.1,.35,s.a));      // 다리 케이블 사이의 하늘은 둘레의 색이 섞이면 구름으로 잘못 보이므로 제 색만 본다
    vec4 wide=soft(tHalf,vU,5.); float open=smoothstep(.25,.0,wide.a); float l=lum(c); if(clock>.5){ float up=normalize(mat3(uCW)*spot(vU,.5)).y, low=smoothstep(.02,.09,up), y=clamp(up*1.5,0.,.98), mx=max(c.r,max(c.g,c.b)), sa=(mx-min(c.r,min(c.g,c.b)))/max(mx,.02), cl=smoothstep(.24,.06,sa)*smoothstep(.45,.75,l), rel=(l-lum(wide.rgb))/(l+.1)*open;
      vec3 noon=bands(vec3(.70,.90,.98),vec3(.47,.78,.98),vec3(.27,.63,.96),vec3(.14,.48,.90),y), dusk=bands(vec3(1.,.82,.46),vec3(1.,.62,.42),vec3(.88,.44,.52),vec3(.46,.32,.62),y), deep=bands(vec3(.20,.25,.50),vec3(.12,.16,.40),vec3(.07,.10,.30),vec3(.04,.06,.21),y);
      float puff=cut(mix(1.,clamp(cl*2.2-.1,0.,2.),low),.03)*.5;      // low: 수평선 가까이는 구름을 나누지 않고 한 가지 옅은 색으로 둔다. 고른 안개의 색이 문턱에 걸리면 색의 한 단계 차이만으로 흰 점이 줄지어 생긴다
      noon=mix(noon,mix(vec3(.82,.92,1.),vec3(1.),step(.75,puff)),min(puff*2.,1.)); dusk+=vec3(.12,.10,.06)*(cut(clamp(rel*6.*low+1.,0.,2.),.03)-1.);
      o=noon*(m.x+m.w)+dusk*m.y+deep*m.z;
      o=mix(o,vec3(1.,.98,.88),smoothstep(mix(.92,.62,dark),mix(.96,.72,dark),raw)*max(dark,smoothstep(.06,.10,raw-lum(wide.rgb))*open)); o+=smoothstep(.05,.2,raw-l)*step(textureLod(tHalf,vU,2.5).a,.01)*dark; }
    else o=mix(c,src*1.2,smoothstep(.02,.08,raw-l)*dark)*1.05;      // 궤도와 별처럼 가늘고 밝은 것은 큰 붓에 지워지므로 제 색으로 되돌린다
    float e=0.; for(int i=0;i<6;i++){ float a=float(i)*1.0472; e=max(e,texture2D(tLine,vU+vec2(cos(a),sin(a))*1.1*uR).r); } o=mix(o,vec3(.05,.05,.09),e*.7); }
  gl_FragColor=vec4(clamp(o,0.,1.),1.); }`;
export default { name: '카툰', plan: ['dim', 'tensor', 'blurX', 'blurY', 'rough', 'broad', 'fine', 'rim', 'mean', 'tone', 'toneWas', 'nib', 'toon'], steps: { nib: [LINE, 'tLine', 1, B8], toon: [TOON] } };
