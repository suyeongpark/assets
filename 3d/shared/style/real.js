import { B8, FLOW, FOCUS, HF } from './steps.js';
// 실사. 원래 화면에 틈의 그늘, 면의 옅은 얼룩, 사진기의 밝기 반응과 렌즈를 더한다
// 틈의 그늘. 어느 자리의 양쪽을 마주 재어(둘의 거리의 역수를 더해 이 자리의 두 배와 견준다) 가운데가 움푹 들어간 만큼 어둡게 한다
//   평평한 면은 어느 쪽으로 기울어도 정확히 0이고, 하늘을 등진 윤곽과 볼록한 모서리는 음수라 그늘이 생기지 않는다. 앞에 떨어져 있는 것(그 너머로 거리가 더 가까워지지 않는 것)은 둘레에 검은 띠를 만들므로 뺀다(near)
//   재는 방향은 가로세로 네 화소마다 되풀이되는 열여섯 가지다. 뒤의 두 단계가 그 주기에 맞춰 평균 내므로 점무늬가 남지 않는다
const NOOK = `void main(){ vec2 T=vec2(textureSize(tDepth,0)); float w=inv(vU); if(w<=0.){ gl_FragColor=vec4(1.); return; } ivec2 I=ivec2(gl_FragCoord.xy)&3; float n=float(((I.x+I.y*4)*7)&15)/16., e0=slack(w)*3./w, far=mix(26.,64.,smoothstep(2.,10.,1./w)), o=0., s=0., hi=mix(1.4,2.6,smoothstep(2.,8.,1./w));
  for(int i=0;i<9;i++){ float k=(float(i)+fract(n*7.+.03))/9., t=float(i)*2.39996+n*3.14159, r=mix(2.,far,k*k), an=r*uAng; vec2 d=vec2(cos(t),sin(t))*r*uR; float a=inv(vU+d)/w-1., b=inv(vU-d)/w-1., x=max(a+b-e0,0.)/an, g=abs(a-b)*.5/an, m=x/sqrt(1.+g*g), q=mix(1.15,.75,k), near=smoothstep(hi,hi*.3,x-g); if(m>.10&&near<1.){ float y=max(a,b); near=max(near,smoothstep(.07,.20,(inv(vU+d*(a>b?1.3:-1.3))/w-1.-y)/y)); } o+=q*smoothstep(.10,1.5,m)*near; s+=q; }

  // pool: 물. 하늘을 보고 누웠고 땅의 평균보다 푸른 곳에는 그늘을 넣지 않는다. 비친 모습 위에 검은 띠가 생기지 않는다
  vec2 d=1.5*uR; float l=inv(vU-vec2(d.x,0.)), r=inv(vU+vec2(d.x,0.)), u=inv(vU+vec2(0.,d.y)), v=inv(vU-vec2(0.,d.y)); vec2 q=(vU*2.-1.)*vec2(uPI[0][0],uPI[1][1]), W=vec2(abs(r-w)<abs(w-l)?r-w:w-l,abs(u-w)<abs(w-v)?u-w:w-v)/(3.*uR*vec2(uPI[0][0],uPI[1][1]));
  float up=-(mat3(uCW)*normalize(vec3(W,dot(q,W)-w))).y; vec3 c=soft(tHalf,vU,2.).rgb+.02, e=texture2D(tSrc,vU).rgb+.02, L=texture2D(tMean,vec2(.75,.5)).rgb+.02; float cool=max(c.b/c.r,e.b/e.r), pool=smoothstep(.90,.97,up)*max(smoothstep(1.03,1.16,cool*L.r/L.b),smoothstep(1.15,1.4,cool)); gl_FragColor=vec4(1.-o/s*(1.-pool)); }`;
const SMOOTH = v => `void main(){ float w=inv(vU); vec2 d=${v ? 'vec2(0.,1.)' : 'vec2(1.,0.)'}/vec2(textureSize(tNook${v ? 'X' : ''},0)); float a=inv(vU+d), b=inv(vU-d), g=abs(a-w)<abs(w-b)?a-w:w-b, s=0., n=0.; for(int i=-3;i<=3;i++){ float f=float(i), k=4.-abs(f); k*=step(abs(inv(vU+d*f)-w-g*f),w*.012+abs(g)*.6)+1e-4; s+=texture2D(tNook${v ? 'X' : ''},vU+d*f).r*k; n+=k; } gl_FragColor=vec4(s/n); }`;
// 멀리 있는 숲과 거리는 카메라가 움직일 때 잎과 창문 하나하나가 반짝인다. 앞 장의 색을 앞 카메라(uWas)로 되짚은 자리에서 가져와 여덟 장쯤을 겹쳐 고르게 한다. 지금 장의 둘레에 없는 색은 버리므로 움직이는 것이 끌리지 않는다. a: 이 자리가 앞 장에서 움직인 거리(화소)
const STEADY = `uniform mat4 uWas;
// 앞 장을 옮겨 읽을 때마다 조금씩 흐려지므로, 둘레 열두 점으로 날카롭게 읽는다(가운데 네 점씩 묶어 다섯 번)
vec3 past(vec2 u){ vec2 T=vec2(textureSize(tPast,0)), p=u*T, m=floor(p-.5)+.5, f=p-m, a=f*(-.5+f*(1.-.5*f)), b=1.+f*f*(-2.5+1.5*f), c=f*(.5+f*(2.-1.5*f)), d=f*f*(-.5+.5*f), e=b+c, l=(m-1.)/T, r=(m+2.)/T, k=(m+c/e)/T; vec4 s=vec4(texture2D(tPast,k).rgb,1.)*e.x*e.y+vec4(texture2D(tPast,vec2(l.x,k.y)).rgb,1.)*a.x*e.y+vec4(texture2D(tPast,vec2(r.x,k.y)).rgb,1.)*d.x*e.y+vec4(texture2D(tPast,vec2(k.x,l.y)).rgb,1.)*e.x*a.y+vec4(texture2D(tPast,vec2(k.x,r.y)).rgb,1.)*e.x*d.y; return s.rgb/s.a; }
void main(){ vec3 c=texture2D(tSrc,vU).rgb, a=c, b=c, m=vec3(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 q=texture2D(tSrc,vU+vec2(i,j)*uR).rgb; a=min(a,q); b=max(b,q); m+=q; } float w=inv(vU); c=mix(c,m/9.,w>0.?.45*smoothstep(.3,1.2,uAng/w):0.);
  vec4 W=uWas*(uCW*vec4(spot(vU,texture2D(tDepth,vU).r),1.)); vec2 o=W.xy/max(W.w,1e-6)*.5+.5; float in1=step(1e-6,W.w)*step(max(abs(o.x-.5),abs(o.y-.5)),.5); vec3 h=clamp(past(o),a,b); gl_FragColor=vec4(mix(c,h,.9*in1),length((o-vU)/uR)*in1); }`;
const PAST = 'void main(){ gl_FragColor=texture2D(tSteady,vU); }';
const REAL = `${FOCUS}uniform float uDark; uniform float uHero;
void main(){ vec4 G=texture2D(tGrain,vU); float w=inv(vU), z=1./max(w,1e-7), land=step(1e-9,w); vec4 A=texture2D(tMean,vec2(.25,.5)); vec3 L=texture2D(tMean,vec2(.75,.5)).rgb, src=texture2D(tSrc,vU).rgb, c=src; float clock=step(uDark,1.5), g=clamp(lum(L),.03,.8), day=clock>.5?1.-uDark:smoothstep(.10,.27,lum(A.rgb));
  vec3 n4=(texture2D(tSrc,vU+vec2(uR.x,0.)).rgb+texture2D(tSrc,vU-vec2(uR.x,0.)).rgb+texture2D(tSrc,vU+vec2(0.,uR.y)).rgb+texture2D(tSrc,vU-vec2(0.,uR.y)).rgb)*.25; vec4 S=texture2D(tSteady,vU); float fuzz=max(smoothstep(.04,.25,uAng*z)*land*smoothstep(.02,.25,S.a),smoothstep(.3,2.,S.a)*.6*(1.-uHero*focus(z,1.))); c+=clamp((c-n4)*.30,-.05,.05)*(1.-fuzz); if(fuzz>0.) c=mix(c,S.rgb+clamp((S.rgb-(texture2D(tSteady,vU+vec2(uR.x,0.)).rgb+texture2D(tSteady,vU-vec2(uR.x,0.)).rgb+texture2D(tSteady,vU+vec2(0.,uR.y)).rgb+texture2D(tSteady,vU-vec2(0.,uR.y)).rgb)*.25)*.15,-.05,.05),fuzz);
  // 렌즈: 바라보는 것이 9미터 안에 있고 화면이 넓은 경치가 아닐 때만 그 앞뒤가 조금 흐리다
  float macro=uF.w*smoothstep(9.,3.,uF.z)*smoothstep(6.5,4.5,A.a), blur=land*macro*clamp(abs(1.-uF.z/z)*7.-1.2,0.,4.);
  if(blur>.4){ vec4 s=vec4(c,1.); for(int i=0;i<18;i++){ float r=sqrt((float(i)+.5)/18.)*blur, t=float(i)*2.39996; vec2 u=vU+vec2(cos(t),sin(t))*r*uR; float q=inv(u); s+=vec4(texture2D(tSrc,u).rgb,1.)*step(abs(q/w-1.),.10+.02*blur); } c=mix(c,s.rgb/s.a,smoothstep(.4,1.,blur)); }
  // 그늘은 햇빛이 덜 닿는 곳에서 짙고, 본디 빛깔을 조금 남긴다. 얼룩(stone)은 빛깔이 옅고 푸르지 않은 돌, 벽, 땅에만. 가까운 것(사람과 동물이 크게 보이는 거리)과 시각이 없는 유물 페이지에는 넣지 않는다
  float l=lum(c), low=0.;
  if(land>.5){ float ao=texture2D(tNookY,vU).r, lit=smoothstep(.9,1.7,l/max(g,.05)); lit+=smoothstep(.72,.9,l)*.8*day; float k=clamp((1.-ao)*1.8,0.,.78)*mix(1.,.4,smoothstep(500.,4000.,z))*smoothstep(12000.,5000.,z)*mix(mix(1.15,.7,max(clock,day)),1.,smoothstep(2.,10.,z)); k*=max(1.-.45*lit,.1)*mix(mix(1.05,.86,clock),.85,day); vec3 body=c/max(max(c.r,max(c.g,c.b)),.02); c*=mix(vec3(1.),vec3(.14)+body*.14,k);
    float mx=max(src.r,max(src.g,src.b)), sat=(mx-min(src.r,min(src.g,src.b)))/max(mx,.02), stone=(1.-smoothstep(.28,.45,sat))*smoothstep(-.03,.03,src.r-src.b)*clock*smoothstep(4.,12.,z)*(1.-smoothstep(.05,.4,uAng*z))*smoothstep(.10,.2,l); c*=1.+((G.a-.5)*.9+(G.b-.5)*.7+(G.g-.5)*.4)*.18*stone; }
  // 하늘: 푸른 곳은 더 푸르게, 흰 구름은 그대로. 수평선 가까이는 바다와 같은 색이라 건드리지 않는다
  else { low=smoothstep(.0,.16,normalize(mat3(uCW)*spot(vU,.5)).y); float mx=max(c.r,max(c.g,c.b)), blue=smoothstep(.06,.34,(mx-min(c.r,min(c.g,c.b)))/max(mx,.02))*step(c.r,c.b)*day*clock*low; c=mix(vec3(lum(c)),c,1.+.45*blue)*mix(1.+.05*day*clock*low,.90,blue); }
  // 사진기의 밝기 반응: 땅의 밝기(p)를 지키며 명암을 벌리고, 어두운 곳은 0.86배 아래로 잠기지 않게 한다. 밤에는 덜 벌린다
  l=lum(c); float p=mix(.30,mix(g,.45,.5),day), k=mix(mix(1.20,1.12,clock),1.24,day), y=l<p?max(p*pow(l/p,k),l*.86):1.-(1.-p)*pow(max(1.-l,0.)/(1.-p),k); c*=y/max(l,.004);
  c=mix(vec3(lum(c)),c,1.04); c*=mix(vec3(1.),mix(vec3(.97,.99,1.04),vec3(1.018,1.003,.975),smoothstep(.15,.65,y)),day*clock*land*smoothstep(4000.,300.,z));
  // 밝은 불빛의 번짐, 옅은 비네트, 필름 알갱이
  //   밤에는 문턱을 낮춰 등불과 창문, 물에 비친 불빛의 둘레가 은은하게 물든다. 문턱은 땅의 평균 밝기(g)를 따라 올라가므로 등불에 고르게 밝은 마당은 뿌옇게 되지 않는다
  vec3 b3=soft(tHalf,vU,3.).rgb, b5=soft(tHalf,vU,5.).rgb, b6=soft(tHalf,vU,6.).rgb, B=max(b3-.42,0.)*.5+max(b5-.34,0.)*.5, N=max(b3-max(.26,1.9*g),0.)*.45+max(b5-max(.16,1.5*g),0.)*.75+max(b6-max(.13,1.3*g),0.)*.8; c+=mix(N*mix(.45,.62,clock),B*.05,day)*(1.-c)*(1.-c);
  vec2 q=vU-.5; c*=1.-.11*smoothstep(.12,.5,dot(q,q));
  vec2 s=mod(gl_FragCoord.xy,512.)+fract(uT*7.)*97.; c+=(fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5)-.5)*mix(.020,.012,smoothstep(.1,.7,y)); gl_FragColor=vec4(clamp(c,0.,1.),1.); }`;
export default { name: '실사', plan: [...FLOW.slice(0, 4), 'grain', 'mean', 'nook', 'nookX', 'nookY', 'steady', 'past', 'real'], steps: { nook: [NOOK, 'tNook', 1, B8], nookX: [SMOOTH(0), 'tNookX', 1, B8], nookY: [SMOOTH(1), 'tNookY', 1, B8], steady: [STEADY, 'tSteady', 1, HF], past: [PAST, 'tPast', 1, HF], real: [REAL] } };
