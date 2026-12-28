import { FOCUS, HERO, PLACE } from './steps.js';
// 설계도: 파란 종이에 흰 선. 앞뒤로 떨어진 윤곽은 굵게, 면이 꺾이는 모서리는 가늘게, 색으로만 보이는 선은 옅게 긋는다
// 글자와 치수처럼 장면에 없는 정보는 넣지 않는다. 멀리 있는 땅의 등고선은 실제 높이다
// 동물이 되었을 때는 떠 있는 새의 면을 밝히고(air: 둘레가 새보다 훨씬 먼 곳. 고양이가 붙은 벽과 바닥은 밝히지 않는다) 뒤에 있는 것의 선을 옅게 해 묻히지 않게 한다
const BLUE = `${PLACE}${FOCUS}${HERO}float rule(float x, float w){ float a=abs(fract(x-.5)-.5)/max(fwidth(x),1e-6); return 1.-smoothstep(w,w+1.,a); }
void main(){ vec4 F=texture2D(tFlow,vU), G=texture2D(tGrain,vU), H=texture2D(tHatch,vU), q=place(); vec2 T=F.xy*uR, c=gl_FragCoord.xy/uS; float w=inv(vU), cv=textureLod(tHalf,vU,.6).a, sky=1.-smoothstep(.2,.6,cv); vec3 A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb; float g=clamp(lum(A),.02,.8), day=smoothstep(.10,.30,g), busy=smoothstep(.10,.30,textureLod(tE,vU,4.5).g), away=texture2D(tMean,vec2(.25,.5)).a, open=smoothstep(0.,.04,1.-texture2D(tMean,vec2(.75,.5)).a);
  float far=(1.-sky)*open*smoothstep(1.2,5.,-log2(max(w,1e-7))-away), wide=(1.-sky)*smoothstep(.12,.40,uAng/max(w,1e-7));
  // 자를 대고 그은 선: 흐름과 나란히 고른다
  vec3 E=vec3(0.); float ws=0.; for(int i=-3;i<=3;i++){ float k=1.-abs(float(i))/4.5; E+=texture2D(tE,vU+T*float(i)*1.5).rgb*k; ws+=k; } E/=ws; vec2 e=uR*.8; float r=max(E.r,max(max(texture2D(tE,vU+vec2(e.x,0.)).r,texture2D(tE,vU-vec2(e.x,0.)).r),max(texture2D(tE,vU+vec2(0.,e.y)).r,texture2D(tE,vU-vec2(0.,e.y)).r))*.8);
  float bold=smoothstep(.22,.50,r)*(1.-.55*far)*(1.-.66*busy), thin=smoothstep(.18,.46,E.g)*(1.-.75*far)*(1.-.62*busy)*(1.-.5*wide), fine=smoothstep(.20,.60,E.b)*(1.-far)*(1.-.75*busy)*(1.-.8*wide);
  // 면: 밝은 면일수록 옅게 비친다. 그늘에는 빗금을 옅게 긋는다
  vec3 k=mix(texture2D(tKuw,vU).rgb,texture2D(tHalf,vU).rgb,smoothstep(.02,.10,F.w)*.6); float l=lum(k), a=clamp(mix(g,lum(L),.8*(1.-sky)),.03,.85), t=pow(l,clamp(log(mix(.36,.50,day))/log(a),.28,1.3)); t=smoothstep(.05,.95,t); float dim=(1.-t)*(1.-sky)*(1.-far), hat=(1.-smoothstep(.05,.42,H.r))*smoothstep(.45,.75,dim)*.20*(1.-.6*busy);
  float face=(1.-sky)*(.02+.26*t*t)*(1.-.6*far)*(1.+wide)+sky*mix(.0,.10,smoothstep(.55,.95,l))*day*(1.-smoothstep(.30,.65,(A.r-A.b)/g));
  // 먼 땅의 등고선. 간격은 거리에 따라 두 곱절씩 넓어지고, 다섯 줄마다 조금 굵다
  float cont=0.; if(wide>0.){ float gap=exp2(ceil(log2(q.w*11.))), y=q.y/gap, dy=fwidth(y); cont=(rule(y,.0)*.34+rule(y*.2,.35)*.34)*(1.-smoothstep(.16,.34,dy))*wide*(1.-.45*far); }
  float star=sky*(1.-day)*smoothstep(.05,.15,lum(texture2D(tSrc,vU).rgb)-lum(textureLod(tHalf,vU,2.).rgb)), lamp=(1.-day)*(1.-sky)*smoothstep(.35,.75,l)*.30;
  // 종이: 고르지 않게 물든 파랑과 모눈
  float p1=texture2D(uN,c*.0009).r, p2=texture2D(uN,c*.0051+.3).g, p3=texture2D(uN,c*.0137+.7).b; vec3 pap=mix(vec3(.050,.165,.360),vec3(.075,.255,.520),day)*(1.+(p1-.5)*.22+(p2-.5)*.10+(p3-.5)*.05); vec2 m=abs(fract(c/16.-.5)-.5)*16., M=abs(fract(c/80.-.5)-.5)*80.; float grid=max((1.-smoothstep(.2,1.,min(m.x,m.y)))*.055,(1.-smoothstep(.3,1.1,min(M.x,M.y)))*.13)*(1.-face*1.6);
  float z=1./max(w,1e-7), me=w>0.?hero(z):0., back=uHero*smoothstep(1.4,3.,z/uF.z)*focus(z,0.); vec4 na=soft(tA,vU,5.); float air=me*smoothstep(.25,.9,na.a+(1.-soft(tHalf,vU,5.).a)*(log2(z)+4.)-log2(z)); face=mix(face,.30+.34*t,air); bold=max(bold,me*smoothstep(.10,.30,r)); bold*=1.-.55*back; thin*=1.-.70*back; fine*=1.-.75*back; hat*=1.-.8*back; face*=1.-.45*back;
  float hand=.80+.40*(G.g*.5+G.b*.5), ink=1.-(1.-bold*.96)*(1.-thin*.60*hand)*(1.-fine*.34*hand)*(1.-cont)*(1.-hat)*(1.-star*.9); vec3 white=vec3(.90,.955,1.); vec3 o=mix(pap,white,clamp(face+lamp+grid,0.,1.)); o=mix(o,white,clamp(ink,0.,1.)*(.93+(p2-.5)*.2));
  gl_FragColor=vec4(o,1.); }`;

export default { name: '설계도', plan: ['half', 'tensor', 'blurX', 'blurY', 'rough', 'grain', 'edge', 'mean', 'hatch', 'blueprint'], steps: { blueprint: [BLUE] } };
