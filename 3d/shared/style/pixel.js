import { B8 } from './steps.js';
// 픽셀: 화면을 큰 칸으로 나누고 정해 둔 색 44개로만 칠한다
// 칸의 크기는 화면의 짧은 쪽에 맞춘다(배율 1의 화소)
const CELL = `float cell(){ return clamp(floor(1./max(uR.x,uR.y)/175.+.25),2.,5.); }\n`;
// 앞 장의 칸. 색이 두 색의 가운데쯤이면 앞 장의 색을 그대로 두어, 움직일 때 두 색을 오가며 반짝이지 않게 한다
//   칸은 화면에 붙어 있다. 장면을 따라 칸을 함께 밀면 점무늬가 화면 위를 흘러 오히려 더 반짝인다
// 시야가 빨리 돌 때(mv)만 다르게 칠한다. 먼 곳의 칸이 장마다 여러 칸씩 움직이므로 점무늬를 거두고, 움직인 길을 따라 색을 고르고, 앞 장의 색도 움직인 만큼 옮긴 자리(uWas)에서 읽는다
//   동물과 발밑처럼 가까운 것(3~9m)은 그대로 둔다. 카메라와 함께 움직이는 것은 세계에 멈춰 있다고 보고 셈한 자리가 맞지 않기 때문이다
const BEFORE = 'void main(){ gl_FragColor=texelFetch(tCell,ivec2(gl_FragCoord.xy),0); }';
// 칸 하나의 색. 판의 화소 하나가 칸 하나다
const PIXEL = `${CELL}uniform mat4 uWas; const vec3 PAL[44]=vec3[44](
  vec3(.055,.055,.11),vec3(.11,.11,.20),vec3(.18,.19,.32),vec3(.27,.30,.44),vec3(.40,.44,.56),vec3(.56,.60,.68),vec3(.73,.76,.79),vec3(.88,.89,.88),vec3(.985,.98,.95),
  vec3(.09,.15,.42),vec3(.15,.29,.66),vec3(.24,.48,.86),vec3(.42,.68,.96),vec3(.64,.84,.98),vec3(.83,.94,.99),
  vec3(.05,.15,.15),vec3(.07,.27,.22),vec3(.14,.41,.25),vec3(.29,.56,.27),vec3(.51,.71,.31),vec3(.75,.84,.44),
  vec3(.17,.10,.10),vec3(.31,.18,.14),vec3(.46,.29,.19),vec3(.62,.43,.27),vec3(.77,.60,.40),vec3(.88,.76,.56),vec3(.95,.88,.73),
  vec3(.36,.07,.13),vec3(.62,.13,.16),vec3(.85,.25,.19),vec3(.95,.46,.21),vec3(.99,.67,.27),vec3(1.,.87,.48),
  vec3(.23,.13,.33),vec3(.41,.22,.47),vec3(.63,.35,.56),vec3(.85,.52,.60),vec3(.98,.67,.62),vec3(.10,.44,.50),
  vec3(.44,.40,.37),vec3(.61,.57,.51),vec3(.77,.73,.66),vec3(.89,.86,.79));
float bayer(ivec2 p){ p&=3; int a=p.x^p.y; return (float(((a&1)<<3)|((p.y&1)<<2)|(a&2)|((p.y&2)>>1))+.5)/16.-.5; }
float dist(vec2 u, float own){ vec4 h=textureLod(tHalf,u,1.); return h.a>.35?textureLod(tA,u,1.).a/h.a:own+4.; }
void main(){ float s=cell(); vec2 id=floor(gl_FragCoord.xy), u=(id+.5)*s*uR, e=uR*s; if(u.x>1.+e.x||u.y>1.+e.y){ gl_FragColor=vec4(0.); return; } u=clamp(u,uR,1.-uR);
  // go: 이 자리가 앞 장에서 있던 곳까지의 칸 수
  vec4 W=uWas*(uCW*vec4(spot(u,texture2D(tDepth,u).r),1.)); vec2 go=W.w>0.?(W.xy/W.w*.5+.5-u)/e:vec2(0.); float w=inv(u), mv=smoothstep(1.,2.5,length(go))*(w>0.?smoothstep(3.,9.,1./w):1.);
  // 칸보다 조금 넓게 고른 색. 잔무늬는 큰 붓으로 눌러 두어야 움직일 때 색이 바뀌지 않는다
  vec4 c4=vec4(0.); vec3 peak=vec3(0.); for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec4 q=textureLod(tHalf,u+(vec2(i,j)-.5)*e*.56,max(log2(s*.5)-.6,0.)); c4+=q*.25; peak=max(peak,q.rgb); }
  vec3 A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb, k=textureLod(tKuw,u,0.).rgb, c=mix(c4.rgb,k,.45*step(.9,c4.a)); if(mv>0.){ float z=dist(u,0.); vec4 m=vec4(0.); vec2 v=go*e/3.; for(int i=-3;i<=3;i++){ vec2 q=clamp(u+v*float(i),uR,1.-uR); m+=vec4(textureLod(tKuw,q,1.).rgb*.45+textureLod(tHalf,q,max(log2(s*.5),0.)).rgb*.55,1.)*step(abs(dist(q,z)-z),.4); } c=mix(c,m.rgb/max(m.a,1.),mv*step(.5,m.a)); } float g=clamp(lum(A),.02,.8), day=smoothstep(.10,.30,g), sky=1.-smoothstep(.3,.7,c4.a), warm=smoothstep(.30,.65,(A.r-A.b)/g)*day; c/=mix(vec3(1.),A/max(A.r,max(A.g,A.b)),.62*max(warm,.7*(1.-day))*(1.-sky));
  float p=clamp(log(mix(.30,.56,day))/log(clamp(mix(g,lum(L),.6*(1.-sky)),.03,.85)),.42,1.1); c=pow(max(c,0.),vec3(p)); float l=lum(c), sa=1.-min(c.r,min(c.g,c.b))/max(max(c.r,max(c.g,c.b)),.01); c=max(mix(vec3(l),c,1.30+.9*(1.-sa)*smoothstep(.05,.16,sa)),0.); c=mix(c,smoothstep(0.,1.,c),.45); c=mix(c,c*vec3(.94,.78,1.25)+vec3(.05,.0,.10),warm*(1.-sky)*(1.-smoothstep(.15,.60,l))*.8);
  // 윤곽: 뒤가 갑자기 멀어지는 칸 한 줄을 어둡게. 거리는 칸만큼 고른 값으로 견주어 잎이 자글거리지 않게 한다
  if(textureLod(tHalf,u,1.).a>.35){ float z=dist(u,0.), a=dist(u+vec2(e.x,0.),z)-z, b=dist(u-vec2(e.x,0.),z)-z, d=dist(u+vec2(0.,e.y),z)-z, f=dist(u-vec2(0.,e.y),z)-z, t=max(max(min(a,a+b),min(b,a+b)),max(min(d,d+f),min(f,d+f))); c*=1.-.62*smoothstep(.14,.24,t); }
  if(sky>.5&&day<.9) c=mix(c,vec3(1.,.97,.86),step(.10,lum(peak)-lum(textureLod(tHalf,u,5.).rgb))*(1.-day)*(1.-step(.02,textureLod(tHalf,u,3.).a)));      // 별은 칸 하나로. 물체의 가장자리에서는 찍지 않는다
  // 가장 가까운 색을 고른다. 두 색 사이는 고른 점무늬(디더링)로 섞는다
  float b=bayer(ivec2(id)); c+=b*mix(.055,.12,sky)*(1.-mv)*mix(vec3(1.),vec3(.9,1.,1.15),.5); float best=9.; vec3 o=vec3(0.); for(int i=0;i<44;i++){ vec3 d=PAL[i]-c; float y=dot(d,LW), m=dot(d*d,vec3(.8,1.,.6))+y*y*2.2; if(m<best){ best=m; o=PAL[i]; } }
  vec3 was=texelFetch(tBefore,ivec2(id+floor(go+.5)*step(.5,mv)),0).rgb, d=was-c; float y=dot(d,LW); if(dot(d*d,vec3(.8,1.,.6))+y*y*2.2<best+mix(.010,.020,mv)) o=was; gl_FragColor=vec4(o,1.); }`;
const SHOW = `${CELL}void main(){ ivec2 n=textureSize(tCell,0)-1; gl_FragColor=vec4(texelFetch(tCell,clamp(ivec2(floor(vU/uR/cell())),ivec2(0),n),0).rgb,1.); }`;

export default { name: '픽셀', plan: ['half', 'tensor', 'blurX', 'blurY', 'rough', 'mean', 'before', 'pixel', 'show'], steps: { before: [BEFORE, 'tBefore', 1.4, B8], pixel: [PIXEL, 'tCell', 1.4, B8], show: [SHOW] } };
