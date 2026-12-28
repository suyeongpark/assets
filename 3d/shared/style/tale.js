import { B8, FOCUS, HF, LOOSE } from './steps.js';
// 그림책. 큰 붓으로 고른 색의 밝기를 그늘, 가운데, 빛 세 가지 색으로 옮기고, 멀수록 안개에 묻는다. 빛과 그림자는 원래 화면에 있는 것을 그대로 쓰고, 윤곽선은 긋지 않는다
// 화면의 빛(x: 낮 1, 밤 0. 시각을 모르는 페이지에서만 쓰고, 아주 밝거나 어두워질 때만 바뀐다), 하늘을 뺀 곳의 밝기(y), 그곳의 밝기가 퍼진 정도(z, 로그), 물든 빛의 차고 따뜻한 정도(a). 앞 장의 값에서 조금씩 옮겨 가, 카메라를 돌려도 색과 단계가 흔들리지 않는다
const TONE = `void main(){ vec4 A=texture2D(tMean,vec2(.25,.5)), L=texture2D(tMean,vec2(.75,.5)), was=texture2D(tToneWas,vec2(.5)); float g=lum(A.rgb), l=clamp(mix(g,lum(L.rgb),smoothstep(.02,.15,L.a)),.03,.8); float sky=clamp((g-lum(L.rgb)*L.a)/max(1.-L.a,.02),0.,1.); float x=smoothstep(.17,.33,l)*mix(1.,smoothstep(.08,.22,sky),smoothstep(.04,.15,1.-L.a)); x=was.a<.3?step(.55,x):x>.95?1.:x<.15?0.:step(.5,was.x); float n=0., s=0., q=0.; for(int j=0;j<6;j++) for(int i=0;i<8;i++){ vec4 c=textureLod(tHalf,(vec2(i,j)+.5)/vec2(8.,6.),3.5); float v=log2(max(lum(c.rgb),.01)), k=c.a*c.a+.001; n+=k; s+=v*k; q+=v*v*k; } s/=n; vec4 now=vec4(x,l,sqrt(max(q/n-s*s,0.)),1.+(A.b-A.r)/max(max(A.r,A.b),.03)*.45); gl_FragColor=was.a<.3?now:mix(was,now,.06); }`;
const WAS = 'void main(){ gl_FragColor=texture2D(tTone,vec2(.5)); }';
// 색을 절반 크기로 모으면서 밤의 작은 불빛을 덜어 낸다. 둘레 여덟 곳이 거의 다 어두운 밝은 점만 불빛으로 보고, 그 어두운 곳들의 밝기로 누른다. 불빛은 다 칠한 뒤 제자리에 다시 찍는다
const DIM = `uniform float uDark; void main(){ vec3 c=texture2D(tSrc,vU).rgb; float l=lum(c), n=0., s=0.; if(uDark>.01&&l>.12){ for(int i=0;i<8;i++){ float a=float(i)*.7854+.3, v=lum(texture2D(tSrc,vU+vec2(cos(a),sin(a))*(i%2==0?3.5:7.)*uR).rgb), k=smoothstep(.72,.5,v/l); n+=k; s+=v*k; } c*=mix(1.,s/max(n*l,.01),smoothstep(4.8,6.4,n)); } gl_FragColor=vec4(c,inv(vU)>0.?1.:0.); }`;
const TALE = `${FOCUS}uniform vec4 uMood; uniform float uDark;
vec3 pal(vec4 m, vec3 a, vec3 b, vec3 c, vec3 d){ return a*m.x+b*m.y+c*m.z+d*m.w; }
void main(){ vec4 G=texture2D(tGrain,vU), H=texture2D(tTone,vec2(.5)), m=uMood; float rest=max(1.-m.x-m.y-m.z-m.w,0.); m.x+=rest*H.x; m.z+=rest*(1.-H.x); float w=inv(vU), g=H.y, night=m.z, dark=uDark>1.5?1.-H.x:uDark; vec3 src=texture2D(tSrc,vU).rgb; float raw=lum(src);
  // 정해 둔 색: 하늘의 위(zen)와 아래(hor), 빛(li), 가운데(md), 그늘(sh). 순서는 낮, 저녁, 밤, 바다
  vec3 zen=pal(m,vec3(.60,.77,.80),vec3(.78,.52,.61),vec3(.10,.14,.36),vec3(.13,.50,.82)), hor=pal(m,vec3(1.,.90,.75),vec3(1.,.79,.58),vec3(.42,.40,.62),vec3(.74,.95,.91)), li=pal(m,vec3(1.,.92,.78),vec3(1.,.81,.59),vec3(.80,.66,.66),vec3(1.,.94,.85)), md=pal(m,vec3(.89,.71,.58),vec3(.86,.61,.53),vec3(.34,.34,.59),vec3(.55,.81,.81)), sh=pal(m,vec3(.31,.48,.47),vec3(.27,.38,.42),vec3(.10,.13,.32),vec3(.07,.36,.54));
  vec3 dir=normalize(mat3(uCW)*spot(vU,.5)), S=mix(hor,zen,smoothstep(0.,.85,clamp(dir.y*1.7+.03,0.,1.))), fog=mix(S,hor,.55), o=S;
  // 하늘과 만나는 가장자리는 화소 하나만큼만 섞는다
  vec4 L=step(vec4(1e-9),vec4(inv(vU+vec2(uR.x,0.)),inv(vU-vec2(uR.x,0.)),inv(vU+vec2(0.,uR.y)),inv(vU-vec2(0.,uR.y)))); float land=(step(1e-9,w)*2.+dot(L,vec4(1.)))/6.; vec2 back=vec2(L.x-L.y,L.z-L.w)*1.5*uR;      // back: 가장자리에서 땅 쪽. 땅의 색에 하늘빛이 섞이면 능선에 실선이 생긴다
  if(land<1.){ vec3 c=soft(tKuw,vU,1.).rgb; float mx=max(c.r,max(c.g,c.b)), cs=(mx-min(c.r,min(c.g,c.b)))/max(mx,.02), cl=smoothstep(.22,.08,cs)*smoothstep(.45,.75,lum(c)); S=mix(S,mix(li,vec3(1.),.35),cl*.55*(1.-night)); S+=smoothstep(.05,.25,raw-lum(c))*step(textureLod(tHalf,vU,2.5).a,.01)*vec3(1.,.96,.86)*.8; S=mix(S,mix(li,vec3(1.,.99,.95),.75),max(smoothstep(.04,.16,raw-lum(soft(tHalf,vU,5.).rgb)),dark)*smoothstep(mix(.75,.55,dark),mix(.95,.75,dark),raw)*smoothstep(.45,.05,soft(tHalf,vU,3.5).a)*mix(smoothstep(.10,0.,soft(tHalf,vU,4.).a),1.,dark)); }
  if(land>0.){ float z=w>0.?1./w:exp2(textureLod(tA,vU,2.).a); vec4 M=texture2D(tMean,vec2(.25,.5)); vec2 q=vec2(.5/float(textureSize(tFine,0).x),0.); vec3 c=(texture2D(tFine,vU+back+q).rgb+texture2D(tFine,vU+back-q).rgb)*.5;      // 작은 붓은 표본을 하나씩 건너뛰므로, 좌우를 섞어 바둑판 무늬를 지운다
    c=mix(c,src,.25*focus(z,.6)*step(.99,land)); 
    // 밤에는 작은 불빛을 덜어 낸 판(tHalf)보다 밝지 않게 한다. 불빛은 뒤에서 점으로 찍는다
    c*=mix(1.,min(1.,(lum(textureLod(tHalf,vU,.7).rgb)*1.08+.01)/(lum(c)+.01)),dark);
    // 먼 숲의 잔무늬는 거리가 같은 둘레의 평균 쪽으로 명암과 빛깔을 낮춘다. 거리를 가리지 않으면 능선에 띠가 생긴다
    vec3 b=soft(tHalf,vU,3.).rgb; float far=smoothstep(.25,.60,uAng*z)*smoothstep(.0,.10,(max(b.r,b.g)-b.b)/max(max(b.r,b.g),.03));
    if(far>0.){ vec4 s=vec4(c,1.)*.5; for(int i=0;i<10;i++){ float e=float(i)*2.4; vec2 u=vU+vec2(cos(e),sin(e))*sqrt(float(i)+.6)*4.*uR; float v=inv(u); s+=vec4(textureLod(tKuw,u,1.).rgb,1.)*step(abs(v*z-1.),.12)*step(1e-9,v); } b=s.rgb/s.a; c*=pow(max(lum(b),.01)/max(lum(c),.01),far*.5); }
    // wash: 노을과 등불에 온통 물든 빛을 조금 덜어 내는 값
    float x=max((H.a-1.)/.45,-.65)*(1.-.7*m.x); c*=pow(max(x<0.?vec3(1.,1.+x*.5,1.+x):vec3(1.-x,1.-x*.5,1.),.08),vec3(-.6));
    // 밝기의 사다리. 화면의 평균에 견준 밝기를 퍼진 정도로 나눈 값(t)으로 세 색을 부드럽게 잇는다. 아주 밝은 곳도 크림색에서 멈춘다. 밤에는 한 단계쯤 가라앉혀 불빛을 돋보이게 한다
    // 나무와 단청처럼 붉은 것은 그늘을 청록 대신 밤색으로, 바위와 기와처럼 푸른빛이 도는 것은 가운데와 빛을 차게, 풀과 나무처럼 풀빛인 것은 가운데를 풀빛으로 둔다
    float mx=max(c.r,max(c.g,c.b)), sat=(mx-min(c.r,min(c.g,c.b)))/max(mx,.03), warm=smoothstep(.02,.20,(c.r-c.g)/max(mx,.03))*smoothstep(.15,.45,sat)*smoothstep(.06,.16,mx)*(1.-far*.7), cool=smoothstep(mix(.04,.14,night),mix(.18,.36,night),(c.b-c.r)/max(mx,.03))*(1.-smoothstep(.55,.85,raw)*m.y); sh=mix(sh,lum(sh)*vec3(1.30,.90,.82),warm*.8); float leaf=smoothstep(.08,.28,(min(c.r,c.g)-c.b)/max(mx,.03))*(1.-smoothstep(.04,.17,(c.r-c.g)/max(mx,.03)))*(1.-smoothstep(.36,.52,sat)*smoothstep(-.10,-.01,(c.r-c.g)/max(mx,.03)))*(1.-.8*night*smoothstep(-.12,0.,(c.r-c.g)/max(mx,.03))); md=mix(md,pal(m,vec3(.62,.70,.45),vec3(.62,.55,.38),vec3(.25,.36,.44),vec3(.40,.74,.62)),leaf); md=mix(md,pal(m,vec3(.56,.69,.65),vec3(.58,.58,.62),vec3(.27,.32,.60),vec3(.36,.68,.80)),cool); li=mix(li,pal(m,vec3(.86,.93,.86),vec3(.90,.74,.70),vec3(.62,.62,.78),vec3(.88,.96,.95)),cool);
    // 어두운 방의 유물은 밤의 보랏빛을 덜어, 청자와 금빛이 제 빛깔로 보이게 한다
    float own=step(1.5,uDark)*night; md=mix(md,vec3(lum(md)),own*.7*smoothstep(.12,.22,sat)*smoothstep(.10,.25,mx)); li=mix(li,vec3(lum(li))*vec3(1.03,1.,.95),own*smoothstep(.20,.40,mx));
    float l=max(lum(c),.002), t=log2(max(l/g,.05))/clamp(H.z,.35,1.35)-(uDark<1.5?.35:.45)*night, k1=smoothstep(-1.6,-.1,t), k2=.62*smoothstep(0.,1.6,t)+.38*smoothstep(1.2,2.8,t); vec3 r=mix(mix(sh*mix(.82,1.,smoothstep(-3.,-1.4,t)),md,k1),li,k2);
    // 본디 빛깔을 절반쯤 남긴다. 짙은 빛깔일수록 더
    float hb=smoothstep(mix(.004,.012,own),mix(.03,.07,own),l); vec3 h=clamp(c/l,mix(.45,.02,hb),mix(1.6,5.,hb)); h=pow(h,vec3(mix(.45,mix(.62,.74,warm),smoothstep(.10,.50,sat))*(1.-.35*m.y)*(1.-.3*leaf)*(1.+.8*own*smoothstep(.12,.22,sat)))); o=r*h; o*=lum(r)/max(lum(o),.01); o/=max(1.,max(o.r,max(o.g,o.b)));
    float lamp=smoothstep(.10,.30,raw-lum(textureLod(tHalf,vU,.5).rgb)*1.1)*smoothstep(.30,.55,raw)*dark; o=mix(o,vec3(1.,.82,.50),lamp);
    float D=max(exp2(M.a)*1.2,uF.z*uF.w), a=1.-exp(-max(z-D*1.1,0.)/(D*3.2)); o=mix(o,fog,a*mix(.45,.72,1.-smoothstep(0.,.35,dir.y+.12))*(1.-lamp*.6)); }
  o=clamp(mix(S,o,land),0.,1.); o=mix(o,o*o*(3.-2.*o),.30); vec2 v=vU-.5; o*=1.-.20*dot(v,v); gl_FragColor=vec4(o+(G.r-.5)*.026+(G.b-.5)*.016,1.); }`;

// sets: 다시 누르면 차례로 바뀌는 색 묶음. uMood에 넣는 낮, 저녁, 밤, 바다의 몫이다. '자동'은 해의 높이를 따른다(style.js)
export default { name: '그림책', plan: ['dim', ...LOOSE.slice(1, 5), 'fine', 'mean', 'grain', 'tone', 'toneWas', 'tale'], sets: { 노을: [0, 1, 0, 0], 바다: [0, 0, 0, 1], 밤: [0, 0, 1, 0] }, steps: { dim: [DIM, 'tHalf', 2, B8, true], tone: [TONE, 'tTone', 512, HF], toneWas: [WAS, 'tToneWas', 512, HF], tale: [TALE] } };
