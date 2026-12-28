import { B8, HAZE, MARK, POOL } from './steps.js';
// 픽셀: 화면을 큰 칸으로 나누고 정해 둔 색 53개로만 칠한다
// 칸의 크기는 화면의 짧은 쪽에 맞춘다(배율 1의 화소)
const CELL = `float cell(){ return clamp(floor(1./max(uR.x,uR.y)/175.+.25),2.,5.); }\n`;
// 앞 장의 칸. 색이 두 색의 가운데쯤이면 앞 장의 색을 그대로 두어, 움직일 때 두 색을 오가며 반짝이지 않게 한다
//   칸은 화면에 붙어 있다. 장면을 따라 칸을 함께 밀면 점무늬가 화면 위를 흘러 오히려 더 반짝인다
// 시야가 빨리 돌 때(mv)만 다르게 칠한다. 먼 곳의 칸이 장마다 여러 칸씩 움직이므로 점무늬를 거두고, 움직인 길을 따라 색을 고르고, 앞 장의 색도 움직인 만큼 옮긴 자리(uWas)에서 읽는다
//   동물과 발밑처럼 가까운 것(3~9m)은 그대로 둔다. 카메라와 함께 움직이는 것은 세계에 멈춰 있다고 보고 셈한 자리가 맞지 않기 때문이다
const BEFORE = 'void main(){ gl_FragColor=texelFetch(tCell,ivec2(gl_FragCoord.xy),0); }';
// 칸 하나의 색. 판의 화소 하나가 칸 하나다
//   하늘의 색은 시각을 따른다. 저녁은 노랑에서 분홍을 지나 보라로, 밤은 남색으로 올라간다
const PIXEL = `${CELL}uniform mat4 uWas; uniform vec4 uMood; uniform float uDark; vec2 gU;
#define vU gU
${POOL}${HAZE}${MARK} const vec3 PAL[53]=vec3[53](
  vec3(.055,.055,.11),vec3(.11,.11,.20),vec3(.18,.19,.32),vec3(.27,.30,.44),vec3(.40,.44,.56),vec3(.56,.60,.68),vec3(.73,.76,.79),vec3(.88,.89,.88),vec3(.985,.98,.95),
  vec3(.09,.15,.42),vec3(.15,.29,.66),vec3(.24,.48,.86),vec3(.42,.68,.96),vec3(.64,.84,.98),vec3(.83,.94,.99),
  vec3(.05,.15,.15),vec3(.07,.27,.22),vec3(.14,.41,.25),vec3(.29,.56,.27),vec3(.51,.71,.31),vec3(.75,.84,.44),
  vec3(.17,.10,.10),vec3(.31,.18,.14),vec3(.46,.29,.19),vec3(.62,.43,.27),vec3(.77,.60,.40),vec3(.88,.76,.56),vec3(.95,.88,.73),
  vec3(.36,.07,.13),vec3(.62,.13,.16),vec3(.85,.25,.19),vec3(.95,.46,.21),vec3(.99,.67,.27),vec3(1.,.87,.48),
  vec3(.23,.13,.33),vec3(.41,.22,.47),vec3(.63,.35,.56),vec3(.85,.52,.60),vec3(.98,.67,.62),vec3(.10,.44,.50),
  vec3(.44,.40,.37),vec3(.61,.57,.51),vec3(.77,.73,.66),vec3(.89,.86,.79),
  vec3(.07,.09,.23),vec3(.11,.15,.34),vec3(.18,.25,.48),vec3(.27,.22,.47),vec3(.50,.36,.62),vec3(.73,.50,.70),vec3(.99,.78,.60),vec3(.10,.31,.17),vec3(.40,.85,.70));
vec3 band(vec3 a, vec3 b, vec3 c, vec3 d, float x){ return x<.25?a:x<.5?b:x<.75?c:d; }
float bayer(ivec2 p){ p&=3; int a=p.x^p.y; return (float(((a&1)<<3)|((p.y&1)<<2)|(a&2)|((p.y&2)>>1))+.5)/16.-.5; }
float dist(vec2 u, float own){ vec4 h=textureLod(tHalf,u,1.); return h.a>.35?textureLod(tA,u,1.).a/h.a:own+4.; }
void main(){ float s=cell(); vec2 id=floor(gl_FragCoord.xy), u=(id+.5)*s*uR, e=uR*s; if(u.x>1.+e.x||u.y>1.+e.y){ gl_FragColor=vec4(0.); return; } u=clamp(u,uR,1.-uR); gU=u; vec3 hz=uDark<1.5?haze():vec3(0.);
  // go: 이 자리가 앞 장에서 있던 곳까지의 칸 수
  vec4 W=uWas*(uCW*vec4(spot(u,texture2D(tDepth,u).r),1.)); vec2 go=W.w>0.?(W.xy/W.w*.5+.5-u)/e:vec2(0.); float w=inv(u), mv=smoothstep(1.,2.5,length(go))*(w>0.?smoothstep(3.,9.,1./w):1.);
  // 칸보다 조금 넓게 고른 색. 잔무늬는 큰 붓으로 눌러 두어야 움직일 때 색이 바뀌지 않는다
  vec4 c4=vec4(0.); vec3 peak=vec3(0.); for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec4 q=textureLod(tHalf,u+(vec2(i,j)-.5)*e*.56,max(log2(s*.5)-.6,0.)); c4+=q*.25; peak=max(peak,q.rgb); }
  vec3 A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb, k=textureLod(tKuw,u,0.).rgb, c=mix(c4.rgb,k,.45*step(.9,c4.a)); if(mv>0.){ float z=dist(u,0.); vec4 m=vec4(0.); vec2 v=go*e/3.; for(int i=-3;i<=3;i++){ vec2 q=clamp(u+v*float(i),uR,1.-uR); m+=vec4(textureLod(tKuw,q,1.).rgb*.45+textureLod(tHalf,q,max(log2(s*.5),0.)).rgb*.55,1.)*step(abs(dist(q,z)-z),.4); } c=mix(c,m.rgb/max(m.a,1.),mv*step(.5,m.a)); } float g=clamp(lum(A),.02,.8), clock=step(uDark,1.5), day=mix(smoothstep(.10,.30,g),1.-uDark,clock), off=w>0.?-log2(w)-texture2D(tMean,vec2(.25,.5)).a:0., sky=max(max(1.-smoothstep(.3,.7,c4.a),smoothstep(3.4,4.4,off)),hz.x), warm=mix(smoothstep(.30,.65,(A.r-A.b)/g)*day,uMood.y,clock); c/=mix(vec3(1.),A/max(A.r,max(A.g,A.b)),.62*max(warm,.7*(1.-day))*(1.-sky));
  float p=clamp(log(mix(.30,.56,day))/log(clamp(mix(g,lum(L),.6*(1.-sky)),.03,.85)),.42,1.1); c=pow(max(c,0.),vec3(p)); float l=lum(c), sa=1.-min(c.r,min(c.g,c.b))/max(max(c.r,max(c.g,c.b)),.01); c=max(mix(vec3(l),c,1.30+.9*(1.-sa)*smoothstep(.05,.16,sa)),0.); c=mix(c,smoothstep(0.,1.,c),.45);
  // 저녁의 그늘은 보랏빛, 밤의 그늘은 남색이다. 창문과 지붕이 어지러운 거리에 넣으면 분홍 점이 흩어지므로 보랏빛은 고른 면(calm)에만 넣는다. 저녁의 물은 남보랏빛 한 줄기로 읽히게 한다. 나뭇잎(leaf)은 노을이나 등불에 물들어도 풀빛을 지키고, 밤의 밝은 곳은 노란 불빛이 된다
  if(clock<.5||sky>.5) c=mix(c,c*vec3(.94,.78,1.25)+vec3(.05,.0,.10),warm*(1.-sky)*(1.-smoothstep(.15,.60,l))*.8);
  else { float n=1.-day, mx=max(max(c.r,max(c.g,c.b)),.02), low=.20*warm*smoothstep(.34,.22,l), leaf=smoothstep(-.12-low,.02-low,(c.g-c.r)/mx)*smoothstep(.28,.46,(c.g-c.b)/mx)*smoothstep(.75,.5,l)*max(n,warm), dim=1.-smoothstep(.12,.55,l), calm=1.-smoothstep(.012,.04,texture2D(tFlow,u).w); c=mix(c,l*vec3(.50,1.22,.62)+vec3(0.,.03,.03),leaf*.85); c=mix(c,c*vec3(.90,.74,1.30)+vec3(.05,.01,.12),warm*dim*(1.-.7*leaf)*calm); c*=mix(vec3(1.),vec3(1.,.95,1.08),warm*(1.-dim)*smoothstep(.34,.12,1.-min(c.r,min(c.g,c.b))/max(max(c.r,max(c.g,c.b)),.02))); c=mix(c,c*vec3(1.06,1.,.92),warm*(1.-dim)); c=mix(c,c*vec3(.50,.72,1.30)+vec3(.012,.025,.10),n*dim*(1.-.6*leaf)); c=mix(c,c*vec3(1.12,1.02,.72),n*(1.-dim)*smoothstep(-.30,-.05,(c.r-c.g)/mx)); { float k=warm*(1.-calm*dim)*step(c.b,c.r*1.02); c.g+=max(min(c.r,c.b)-c.g,0.)*k; c.b=mix(c.b,min(c.b,c.g*.90),k); } if(uMood.y>0.&&w>0.) c=mix(c,vec3(.30,.36,.60)*(.65+.8*l),pool(w)*uMood.y*.8*(1.-smoothstep(.45,.75,l))); }
  if(clock>.5&&sky>.5&&day<1.||clock>.5&&sky>.5&&warm>0.){ vec3 r=normalize(mat3(uCW)*spot(u,.5)); float y=r.y*2.+bayer(ivec2(id))*.035, wide=lum(soft(tHalf,u,5.).rgb), rel=clamp((lum(c4.rgb)-wide)/(wide+.08),-1.,1.); vec3 eve=band(vec3(.99,.78,.60),vec3(.98,.67,.62),vec3(.85,.52,.60),vec3(.73,.50,.70),y)*(1.+.30*rel)+smoothstep(.75,.95,lum(peak))*vec3(.3,.3,.2), deep=band(vec3(.18,.25,.48),vec3(.11,.15,.34),vec3(.07,.09,.23),vec3(.07,.09,.23),y*1.2); c=mix(c,eve,uMood.y*.85); c=mix(c,deep,(1.-day)*(1.-smoothstep(.35,.6,lum(peak)))); }
  // 윤곽: 뒤가 갑자기 멀어지는 칸 한 줄을 어둡게. 거리는 칸만큼 고른 값으로 견주어 잎이 자글거리지 않게 한다
  if(textureLod(tHalf,u,1.).a>.35){ float z=dist(u,0.), a=dist(u+vec2(e.x,0.),z)-z, b=dist(u-vec2(e.x,0.),z)-z, d=dist(u+vec2(0.,e.y),z)-z, f=dist(u-vec2(0.,e.y),z)-z, t=max(max(min(a,a+b),min(b,a+b)),max(min(d,d+f),min(f,d+f))); c*=1.-.62*smoothstep(.14,.24,t)*(1.-max(hz.y,below()*skyish(c4.rgb).x))*(1.-smoothstep(1.4,2.6,z-texture2D(tMean,vec2(.25,.5)).a)); }      // 아주 먼 능선과 수평선, 안개에 잠긴 땅끝에는 긋지 않는다
  if(sky>.5&&day<.9) c=mix(c,vec3(1.,.97,.86),step(.10,lum(peak)-lum(textureLod(tHalf,u,5.).rgb))*(1.-day)*(1.-step(.02,textureLod(tHalf,u,3.).a)));      // 별은 칸 하나로. 물체의 가장자리에서는 찍지 않는다
  // 책의 글자: 칸 안에 걸린 획이 있으면 먹빛으로 누른다. 촛불에 물든 종이에는 풀빛을 고르지 않는다(warmth)
  float warmth=0.; if(clock<.5&&w>0.){ float k=0.; for(int i=0;i<5;i++) k+=smoothstep(.35,1.1,mark(u+(i<4?vec2(i&1,i>>1)-.5:vec2(0.))*e*.6).x)*.2; c*=1.-.85*smoothstep(.12,.55,k)*smoothstep(.45,.9,lum(soft(tHalf,u,2.6).rgb)/max(lum(L),.02)); warmth=step(c4.g,c4.r)*step(c4.b,c4.g); }
  // 가장 가까운 색을 고른다. 두 색 사이는 고른 점무늬(디더링)로 섞는다
  //   하늘과 벽처럼 고른 곳은 점무늬를 거의 거두어 색 띠로 둔다
  float b=bayer(ivec2(id)); c+=b*mix(.055*mix(.2,1.,smoothstep(.006,.03,texture2D(tFlow,u).w))*(1.-smoothstep(1.,2.2,off)),.010,sky)*(1.-mv)*mix(vec3(1.),vec3(.9,1.,1.15),.5); float best=9.; vec3 o=vec3(0.); for(int i=0;i<53;i++){ vec3 d=PAL[i]-c; float y=dot(d,LW), m=dot(d*d,vec3(.8,1.,.6))+y*y*2.2+warmth*step(PAL[i].r,PAL[i].g-.02); if(m<best){ best=m; o=PAL[i]; } }
  vec3 was=texelFetch(tBefore,ivec2(id+floor(go+.5)*step(.5,mv)),0).rgb, d=was-c; float y=dot(d,LW); if(dot(d*d,vec3(.8,1.,.6))+y*y*2.2<best+mix(mix(.010,.001,sky),.020,mv)) o=was; gl_FragColor=vec4(o,1.); }`;
const SHOW = `${CELL}void main(){ ivec2 n=textureSize(tCell,0)-1; gl_FragColor=vec4(texelFetch(tCell,clamp(ivec2(floor(vU/uR/cell())),ivec2(0),n),0).rgb,1.); }`;

export default { name: '픽셀', plan: ['half', 'tensor', 'blurX', 'blurY', 'rough', 'mean', 'before', 'pixel', 'show'], steps: { before: [BEFORE, 'tBefore', 1.4, B8], pixel: [PIXEL, 'tCell', 1.4, B8], show: [SHOW] } };
