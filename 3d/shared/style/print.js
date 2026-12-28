import { B8 } from './steps.js';
import INK from './ink.js';
// 목판화: 색마다 판을 하나씩 파서 겹쳐 찍는다. 판은 황토, 붉은색, 쪽빛, 먹 넷이고, 풀빛은 황토와 쪽빛이 겹친 자리다
// 판. r: 황토, g: 붉은색, b: 쪽빛, a: 먹. 0은 파낸 자리, 1은 물감이 묻는 자리다. 밝기가 바뀌는 자리는 빗금(tHatch)으로 문턱을 흔들어 칼로 깎은 뾰족한 자국을 남긴다
const PLATE = `float cut(float e, float x){ return smoothstep(e-.05,e+.05,x); }
void main(){ vec4 G=texture2D(tGrain,vU), H=texture2D(tHatch,vU), F=texture2D(tFlow,vU); vec3 A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb; float w=inv(vU), cv=textureLod(tHalf,vU,.5).a, sky=1.-step(.5,cv), g=clamp(lum(A),.02,.8), day=smoothstep(.10,.30,g), warm=smoothstep(.30,.65,(A.r-A.b)/g)*day;
  vec2 o=(G.ba-.5)*3.*uR; if((inv(vU+o)<=0.)!=(w<=0.)) o=vec2(0.); vec3 c=mix(texture2D(tKuw,vU+o).rgb,texture2D(tHalf,vU).rgb,smoothstep(.03,.12,F.w)*.8);
  float far=(1.-sky)*smoothstep(1.,5.,-log2(max(w,1e-7))-texture2D(tMean,vec2(.25,.5)).a)*smoothstep(0.,.04,1.-texture2D(tMean,vec2(.75,.5)).a);
  vec3 M=mix(A,L,.75*warm), tone=mix(vec3(1.),M/max(M.r,max(M.g,M.b)),.85*max(warm,1.-day)*(1.-sky)), b=c/tone, hu=soft(tKuw,vU+o,1.3).rgb/tone; hu=mix(hu*lum(b)/max(lum(hu),.003),b,.35+.5*smoothstep(.04,.14,F.w)*(1.-smoothstep(.10,.30,textureLod(tE,vU,4.5).g))); float l=lum(c), hi=max(hu.r,max(hu.g,hu.b))+.004, p=clamp(log(mix(.44,.50,day))/log(clamp(mix(g,lum(L),.8),.03,.85)),.28,1.2), t=1.-pow(l,p), near=lum(soft(tHalf,vU,5.).rgb); t+=clamp((near-l)*1.3,-.12,.20);
  float yel=(min(hu.r,hu.g)-hu.b)/hi, red=(hu.r-max(hu.g,hu.b*1.05))/hi, grn=(hu.g-hu.r*.90)/hi, blu=(hu.b-hu.r)/hi, k=(H.r-.5)*.30, k2=(H.g-.5)*.26, n=(G.b-.5)*.10+(G.a-.5)*.08;
  float leaf=cut(.035+.075*(1.-smoothstep(.34,.58,t)),grn+n*.3)*cut(.055,(hu.g-hu.b)/hi+n*.2), ocr=max(max(cut(.17,yel+n*.8)*.95,leaf*.85),cut(.36,t+k*.7+n)*(1.-cut(.05,blu))*.42), rd=cut(.27,red+n*.6)*.95;
  float ind=max(max(leaf*mix(.42,.80,cut(.50,t-k+n)),cut(.10,blu+n*.4)*.62),cut(.60,t-k2+n)*.58*(1.-rd*.6)), blk=cut(.80,t-k*1.1+n)*(1.-.55*far)*.86; rd=max(max(rd,cut(.10,red)*cut(.40,t+k)*.35),warm*.30*cut(.30,t+k*.5));
  float gl=lum(L), dn=max(near-l,0.), snow=day*(1.-warm)*smoothstep(.50,.60,gl)*(1.-sky), back=warm*(1.-smoothstep(.35,.85,gl/g))*(1.-sky); ind=max(ind,max(snow*cut(.24,dn/(dn+.05)+k*.5+n)*.42,back*cut(.02,(gl-l)/max(gl,.02)+k*.5+n)*.66)); ocr*=1.-.55*far;      // 눈밭과 구름바다의 옅은 굴곡, 노을을 등진 그늘은 쪽빛 판으로 나눈다 ind=mix(ind,max(ind*.6,.30),far); rd*=1.-.6*far;
  // 밤에는 쪽빛 판을 온 화면에 덮고, 불빛이 있는 곳만 파낸다
  float lamp=cut(.50,lum(c)/max(near,.02)*.28+smoothstep(.10,.45,l)*.45+n); ind=mix(ind,max(ind*.55,mix(.62,.0,lamp))+.36*cut(.55,t-k2+n),(1.-day)*(1.-sky)); ocr=mix(ocr,max(ocr*.6,lamp*.75),(1.-day)*(1.-sky)); blk=mix(blk,cut(.74,t-k+n)*.85,(1.-day)*(1.-sky));
  if(sky>0.){ vec4 r=uPI*vec4(vU*2.-1.,1.,1.); float y=max(normalize(mat3(uCW)*(r.xyz/r.w)).y,0.); vec3 s=c; float m=max(s.r,max(s.g,s.b)), sa=(m-min(s.r,min(s.g,s.b)))/max(m,.01), cl=(1.-smoothstep(.10,.24,sa+(G.a-.5)*.05))*smoothstep(.45,.7,m)*day*(1.-warm); float e=y+(G.a-.5)*.05;
    // 하늘 바림: 위는 짙고 지평선으로 갈수록 맑게 닦아 낸다
    ind=mix(mix(.10,.92,smoothstep(.05,.62,e))*(1.-cl*.86),smoothstep(.22,.75,e)*.80,warm); ind=mix(mix(.62,1.,smoothstep(.0,.35,e)),ind,day); rd=warm*(1.-smoothstep(.02,.34,e))*.62; ocr=warm*(1.-smoothstep(.10,.55,e))*.85; float star=smoothstep(.03,.12,lum(texture2D(tSrc,vU).rgb)-lum(textureLod(tHalf,vU,4.).rgb))*(1.-day); ind*=1.-star; blk=(1.-day)*smoothstep(.15,.8,e)*.42*(1.-star); }
  gl_FragColor=clamp(vec4(ocr,rd,ind,blk),0.,1.); }`;
// 판을 조금씩 어긋나게 겹쳐 찍는다. 물감이 얹힌 자리에는 나뭇결이 비치고, 먹선은 칼로 깎아 굵기가 변한다
const PRINT = `vec4 plate(vec2 d){ vec2 e=uR*.45; return (texture2D(tPlate,vU+d*uR+e)+texture2D(tPlate,vU+d*uR-e))*.5; }
void main(){ vec2 c=gl_FragCoord.xy/uS, e=uR*.9; vec4 G=texture2D(tGrain,vU); float w=inv(vU);
  float bend=(texture2D(uN,c*vec2(.0006,.0011)).r-.5)*46.+(texture2D(uN,c*vec2(.0017,.0026)+.4).g-.5)*12., ring=sin((c.y+bend)*.62)*.5+.5, fib=texture2D(uN,vec2(c.x*.0007,(c.y+bend)*.021)).r, wood=(ring*.30*smoothstep(.3,.7,texture2D(uN,c*vec2(.0008,.0023)+.6).r)+fib*1.1-.62), bar=texture2D(uN,c*.0036+.2).b-.5;
  float ocr=plate(vec2(1.7,-1.1)).r, rd=plate(vec2(-1.4,-1.5)).g, ind=plate(vec2(-1.1,1.5)).b, blk=plate(vec2(.0)).a; vec3 full=vec3(ocr,rd,ind), cov=clamp(full*(1.+wood*mix(.42,.30,step(1e-6,w))+bar*.34),0.,1.);
  vec3 pap=vec3(.945,.905,.815)*(1.+(texture2D(uN,c*.0095).g-.5)*.05+(texture2D(uN,c*vec2(.0012,.0041)).r-.5)*.05), o=pap*mix(vec3(1.),vec3(.93,.72,.36),cov.r)*mix(vec3(1.),vec3(.86,.34,.24),cov.g)*mix(vec3(1.),vec3(.20,.42,.58),cov.b);
  // 먹판: 짙은 그늘과 굵은 선
  vec4 B=texture2D(tB,vU); float lr=max(B.r,max(max(texture2D(tB,vU+vec2(e.x,0.)).r,texture2D(tB,vU-vec2(e.x,0.)).r),max(texture2D(tB,vU+vec2(0.,e.y)).r,texture2D(tB,vU-vec2(0.,e.y)).r))*smoothstep(.30,.62,G.b*.6+G.a*.4)), ln=max(smoothstep(.34,.58,lr),smoothstep(.40,.66,B.g)*.9); float key=1.-(1.-blk*(1.+wood*.34+bar*.2))*(1.-ln*(.94+wood*.10));
  o=mix(o,vec3(.105,.100,.125),clamp(key,0.,1.)*.95);
  float bd=min(min(vU.x,1.-vU.x)/uR.x,min(vU.y,1.-vU.y)/uR.y)+(texture2D(uN,vU*vec2(2.1,1.3)).r-.5)*7.; o=mix(pap,o,smoothstep(11.,13.5,bd)); gl_FragColor=vec4(o,1.); }`;

export default { name: '목판화', plan: ['half', 'tensor', 'blurX', 'blurY', 'rough', 'grain', 'edge', 'mean', 'hatch', 'line', 'plate', 'print'], steps: { line: INK.steps.line, plate: [PLATE, 'tPlate', 1, B8], print: [PRINT] } };
