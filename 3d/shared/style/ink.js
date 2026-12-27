import { B8, FLOW } from './steps.js';
// 수묵화: 한지에 먹선과 농담, 옅은 담채
// 먹선. 바탕을 흐름을 따라 이어 붙이고, 물체에 붙은 얼룩으로 문턱을 흔들어 굵어졌다 가늘어지고 끊기게 한다. r: 굵은 선, g: 가는 선, b: 마른 붓의 결
const LINE = `void main(){ vec4 G=texture2D(tGrain,vU); vec4 s=vec4(0.); float w=0., d=0.; float len=1.5*mix(.25,1.,smoothstep(.15,.6,texture2D(tFlow,vU).z)); for(int k=0;k<2;k++){ vec2 p=vU, v=texture2D(tFlow,p).xy*(k==0?1.:-1.); for(int i=k;i<9;i++){ float g=1.-float(i)/10.; vec3 e=textureLod(tE,p,1.).rgb; s+=vec4(e,texture2D(tE,p).g)*g; d+=(texture2D(tGrain,p).r-.5)*g; w+=g; p+=v*uR*len; vec2 n=texture2D(tFlow,p).xy; v=dot(n,v)<0.?-n:n; } } s/=w; d=d/w*3.+.5;
  vec3 m=textureLod(tE,vU,4.5).rgb; float n=G.b*.6+G.a*.4, br=smoothstep(.36,.58,n), busy=smoothstep(.22,.5,m.g), t1=mix(.36,.05,br)+m.r*.95, t2=mix(.50,.16,br)+m.r*.8+m.g*.25, t3=mix(.50,.16,br)+m.b*.8;
  float thin=smoothstep(m.g+mix(.16,.0,br),m.g+mix(.42,.26,br),s.a)*busy*(1.-smoothstep(.12,.3,m.r))*.6, c=smoothstep(t2,t2+.28,s.g)*(1.-busy);
  gl_FragColor=vec4(smoothstep(t1,t1+.20,s.r),max(max(c,thin),smoothstep(t3,t3+.30,s.b)*.8),d,1.); }`;
// 먹의 농담과 담채. rgb: 담채의 색, a: 먹의 짙기
const WASH = `float tone(float L, float a){ return 1.-smoothstep(.10,1.,L/a); }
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
  vec3 o=vec3(.945,.922,.872)*(1.+(p1-.5)*.05+(p2-.5)*.035+(p3-.5)*.03)*W.rgb*exp(-vec3(2.35,2.30,2.18)*D); 
  // 밤하늘의 별과 불꽃처럼 가늘고 밝은 것은 번짐에 묻히므로 호분으로 찍는다
  if(inv(vU)<=0.) o=mix(o,vec3(.965,.945,.905),smoothstep(.03,.15,lum(texture2D(tSrc,vU).rgb)-lum(textureLod(tHalf,vU,4.).rgb))*(1.-smoothstep(.10,.32,lum(textureLod(tHalf,vU,5.).rgb)))*.9);
  gl_FragColor=vec4(mix(o,vec3(.085,.080,.082),clamp(line,0.,1.)*.95),1.); }`;

export default { name: '수묵화', plan: [...FLOW, 'grain', 'edge', 'line', 'wash', 'ink'], steps: { line: [LINE, 'tB', 1, B8], wash: [WASH, 'tWash', 1, B8], ink: [INK] } };
