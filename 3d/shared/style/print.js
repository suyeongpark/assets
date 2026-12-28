import { B8, CLUMP, FOCUS, HAZE, HERO, MARK, PLACE, POOL } from './steps.js';
import TOON from './toon.js';
// 목판화: 색마다 판을 하나씩 파서 고르게 찍는다. 판은 황토, 붉은색, 쪽빛, 먹 넷이고, 풀빛은 황토와 쪽빛이 겹친 자리다. 하늘과 물은 판을 닦아 한쪽으로 짙어지게 한다(바림)
// 판. r: 황토, g: 붉은색, b: 쪽빛, a: 먹. 0은 파낸 자리, 1은 물감이 묻는 자리다. 물감의 짙기는 몇 단계뿐이다
const PLATE = `uniform float uDark; uniform vec4 uMood; ${FOCUS}${HERO}${POOL}${HAZE}${CLUMP}${MARK}float cs=0.; float cut(float e, float x){ float d=clamp(fwidth(x)*1.3,.024+cs,.09+cs); return smoothstep(e-d,e+d,x); }
void main(){ vec4 G=texture2D(tGrain,vU), F=texture2D(tFlow,vU), H=texture2D(tTone,vec2(.5)), A=texture2D(tMean,vec2(.25,.5)); float w=inv(vU), dark=uDark>1.5?1.-H.x:uDark, clock=step(uDark,1.5), n=(G.a-.5)*.6+(G.b-.5)*.4; vec4 o; vec3 src=texture2D(tSrc,vU).rgb; float raw=lum(src), up=normalize(mat3(uCW)*spot(vU,.5)).y;
  if(w<=0.){ // 하늘: 낮에는 위가 짙고 지평선이 맑다. 저녁에는 지평선에 붉은빛과 황토를 닦아 넣고, 밤에는 쪽빛을 온통 깐다
    vec4 s=soft(tHalf,vU,3.); vec3 c=mix(s.rgb,src,smoothstep(.0,.08,s.a)); float e=max(up,0.)+smoothstep(.70,1.,vU.y)*smoothstep(.02,.12,up)*.30+n*.05, mx=max(c.r,max(c.g,c.b)), cl=smoothstep(.26,.10,(mx-min(c.r,min(c.g,c.b)))/max(mx,.02))*smoothstep(.5,.75,lum(c)), puff=cut(.5,cl+n*.5)*smoothstep(.02,.10,up);
    vec4 day=vec4(0.,0.,mix(.08,.95,smoothstep(.03,.60,e))*(1.-puff*.70),0.), dusk=vec4(.80*(1.-smoothstep(.10,.60,e)),.52*(1.-smoothstep(.0,.30,e)),.75*smoothstep(.22,.75,e),0.), deep=vec4(0.,0.,mix(.50,1.,smoothstep(.0,.40,e)),.10+.50*smoothstep(.10,.75,e));
    o=day*(uMood.x+uMood.w)+dusk*uMood.y+deep*uMood.z; if(clock<.5) o=vec4(.10,0.,mix(.30,.75,dark),.45*dark)*(.92+.16*G.a);
    float star=dark*max(smoothstep(.04,.14,raw-lum(textureLod(tHalf,vU,4.).rgb)),smoothstep(.45,.7,raw)); o*=1.-star; o.r=max(o.r,star*.25); }
  else { float z=1./w, me=hero(z), wild; vec3 hz=clock>.5?haze():vec3(0.); float wet=pool(w)*clock*(1.-me)*(1.-smoothstep(.0,.35,hz.y)); vec2 q=(G.gb-.5)*vec2(5.,4.)*uR*(1.-me); if(abs(inv(vU+q)/w-1.)>.04) q=vec2(0.);
    vec3 c=mix(textureLod(tKuw,vU+q,0.).rgb,textureLod(tHalf,vU+q*.4,.4).rgb,max(smoothstep(.025,.09,F.w)*.8,me*smoothstep(.02,.05,F.w))); c=clump(c,vU+q,w,dark,wild);
    // 밝기 세 단: 종이가 비치는 밝은 곳, 가운데, 그늘. 가장 짙은 그늘에만 먹을 더한다
    float calm=(1.-smoothstep(.008,.04,F.w))*(1.-me), l=max(mix(lum(c),lum(soft(tHalf,vU,3.).rgb),calm*step(.99,textureLod(tHalf,vU,3.).a)),.002), near=max(lum(soft(tHalf,vU,4.7).rgb),.01); cs=calm*min(.0024/l,.12); float v=.62+.21*log2(max(l/max(H.y,.05),.03))/clamp(H.z,.6,1.35)+.08*clamp(log2(l/near),-.6,1.2)*(1.-wild)+n*.10*(1.-me), mid=1.-cut(.62,v), low=1.-cut(.40,v), pit=1.-cut(.17,v);
    // 빛깔: 온 화면을 물들인 빛을 덜고 본다
    float fur=me*uMood.x*smoothstep(.35,.55,(c.r-c.b)/max(c.r,.02)), x=clamp((H.a-1.)/.45,-.65,.5)*(1.-.8*fur); c=mix(c,soft(tHalf,vU,3.).rgb,calm*.9*step(.99,textureLod(tHalf,vU,3.).a)); vec3 h=c/(x<0.?vec3(1.,1.+x*.42,1.+x*.80):vec3(1.-x*.5,1.-x*.25,1.)); if(clock<.5&&c.r>c.g&&c.r>c.b){ h.g=min(h.g,h.r*.97); h.b=min(h.b,h.g*.97); }      // 촛불에 물든 흰 종이가 풀빛이나 쪽빛으로 넘어가지 않게 한다
     h=max(mix(vec3(lum(h)),h,1.+.7*wild),0.); float hi=max(h.r,max(h.g,h.b))+.004, sat=1.-min(h.r,min(h.g,h.b))/hi, yel=(min(h.r,h.g)-h.b)/hi, red=(h.r-max(h.g,h.b*1.05))/hi, grn=(h.g-h.r*.93)/hi, blu=max(h.b-h.r,(min(h.g,h.b)-h.r-max(h.b-h.g,0.)*3.)*2.2)/hi, seen=smoothstep(.015,.06,l);
    float leaf=cut(mix(.16,.035,clock),grn+n*.04)*cut(.09,(h.g-h.b)/hi+n*.05)*seen, rd=cut(.34,red+n*.08)*seen, or=cut(.17-.07*fur,red+n*.06)*(1.-rd)*(1.-leaf)*seen, oc=cut(.22,yel+n*.08)*(1.-leaf)*seen, sea=cut(.12,blu+n*.06)*seen*(1.-smoothstep(.1,.6,hz.z));
    o.r=max(max(leaf*mix(.72,.95,mid),oc*.80),max(or*mix(.70,.95,fur),rd*.45)); o.r=max(o.r,.24*mid*(1.-sea)); o.g=max(rd*mix(.80,1.,low),or*mix(.30,.55,mid));
    o.b=max(leaf*(.40+.26*mid+.26*low),max(sea*(.30+.28*mid+.30*low),(1.-leaf)*(1.-sea)*(.30*mid+.38*low)*mix(1.,.45,max(rd,or)))); o.a=.62*pit;
    if(clock<.5) o.a=max(o.a,smoothstep(.20,.75,mark(vU).x)*smoothstep(.45,.85,lum(soft(tHalf,vU,2.6).rgb)/max(H.y,.05)));      // 책의 글자는 먹판에 새긴다
    // 동물이 되었을 때 그 뒤의 것은 조금 옅게 찍어 동물이 묻히지 않게 한다
    float back=uHero*smoothstep(1.4,3.,z/uF.z)*focus(z,0.); o*=vec4(1.-.40*back,1.-.45*back,1.-.25*back,1.-.5*back);
    // 멀어질수록 판을 옅게 찍고 쪽빛만 남긴다
    float open=smoothstep(0.,.04,1.-texture2D(tMean,vec2(.75,.5)).a), far=smoothstep(1.2,4.,log2(z)-A.a)*open*(1.-dark); o=mix(o,vec4(o.r*.35,o.g*.35,.12+.40*o.b+.12*mid,0.),far);
    // 물의 바림: 먼 곳은 맑고 발밑으로 올수록 짙다. 물결과 거품은 파낸 자리다
    float dn=smoothstep(.0,.55,-up+n*.05), foam=cut(.60,smoothstep(.45,.80,raw)*smoothstep(.40,.15,sat)*smoothstep(.03,.10,raw-near)+n*.3), refl=cut(.24,.5-v); vec4 sea1=vec4(0.,0.,mix(.26,.92,dn),0.), sea2=vec4(.62*(1.-dn),.50*(1.-smoothstep(.0,.30,dn)),mix(.10,.80,dn),0.); vec4 wa=mix(sea1,sea2,uMood.y); wa.b=min(wa.b+refl*.28,1.); wa*=1.-foam*.9*(1.-uMood.y*.5); o=mix(o,wa,wet*(1.-dark));
    // 하늘빛 안개에 잠긴 땅끝은 지평선의 하늘처럼 찍어 하늘로 풀리게 한다
    if(hz.z>0.) o=mix(o,vec4(0.,0.,.08,0.)*(uMood.x+uMood.w)+vec4(.80,.52,0.,0.)*uMood.y,mix(smoothstep(.0,.6,hz.y),hz.z,uMood.y)*(1.-dark));
    // 밤: 쪽빛 판을 온 화면에 깔고 불빛이 있는 곳만 파낸다
    if(dark>0.&&clock>.5){ float t=mix(lum(src),l,calm), lit=max(smoothstep(.24,.42,max(l,t*.8)+n*.006),0.), glow=cut(.13,max(l,t*.6)+n*.012); vec4 b=vec4(max(o.r*.75,glow*.42),o.g*.75,.90-.28*glow,.42*(1.-glow)*(1.-cut(.035,l+n*.01)*.75)); b=mix(b,vec4(.62,o.g*.55,.0,0.),cut(.5,lit)); b=mix(b,vec4(.0,0.,mix(.62,.98,dn),.12+.25*dn)*(1.-cut(.5,lit)*.95)+vec4(.6,o.g*.4,0.,0.)*cut(.5,lit),wet); b.a=max(b.a,me*.62*(1.-smoothstep(.35,.65,l/near))); o=mix(o,b,dark); } }
  gl_FragColor=clamp(o,0.,1.); }`;
// 판을 조금씩 어긋나게 겹쳐 찍는다. 먹선은 칼로 깎아 끝이 뾰족하고, 먼 곳의 선은 쪽빛이다. 나뭇결은 아주 옅게 비친다
const PRINT = `uniform float uDark; ${FOCUS}${HERO}${PLACE}// 칼자국: 비스듬한 평면으로 물체를 얇게 썬 자리라 면을 따라 휜다. 한 줄은 여러 번 그은 자국으로 나뉘고 끝이 뾰족하다
float cutline(float u, float t){ float i=floor(u), h=fract(sin(mod(i,1013.)*12.9898)*43758.5453), v=t*(.7+.6*h)+h*17.; return abs(fract(u)-.5+(h-.5)*.36)*2.+smoothstep(.45,1.,abs(fract(v)-.5)*2.)*.75; }
float gash(vec4 q, float n){ float k=log2(q.w*7.), o=floor(k), z=exp2(-o), u=dot(q.xyz,vec3(.619,.699,.359))*z+n, t=dot(q.xyz,vec3(.51,-.71,.48))*z*.085; return 1.-smoothstep(.06,.34,mix(cutline(u+o*31.,t),cutline(u*.5+o*31.+31.,t*.5),smoothstep(.35,.65,k-o))); }
vec4 plate(vec2 d){ return texture2D(tPlate,vU+d*uR); }
void main(){ vec2 c=gl_FragCoord.xy/uS; vec4 G=texture2D(tGrain,vU); float w=inv(vU), z=1./max(w,1e-7), me=w>0.?hero(z):0., k=(1.-.6*me)*clamp(1./max(uR.x,uR.y)/700.,.6,1.), dark=uDark>1.5?1.-texture2D(tTone,vec2(.5)).x:uDark;
  float bend=(texture2D(uN,c*vec2(.0006,.0011)).r-.5)*46., fib=texture2D(uN,vec2(c.x*.0007,(c.y+bend)*.021)).r-.5, bar=texture2D(uN,c*.0036+.2).b-.5, spk=texture2D(uN,c*.021+.4).g-.5;
  vec4 K=plate(vec2(0.)); vec3 full=vec3(plate(vec2(1.6,-1.)*k).r,plate(vec2(-1.3,-1.4)*k).g,plate(vec2(-1.,1.4)*k).b), cov=clamp(full*(1.+fib*.09+bar*.16+spk*.10),0.,1.);
  vec3 pap=vec3(.935,.892,.800)*(1.+(texture2D(uN,c*.0095).g-.5)*.05+(texture2D(uN,c*vec2(.0012,.0041)).r-.5)*.04); float leaf=smoothstep(.45,.70,cov.r)*smoothstep(.15,.45,cov.b)*(1.-smoothstep(.1,.4,cov.g));
  vec3 o=pap*mix(vec3(1.),vec3(.92,.74,.42),cov.r)*mix(vec3(1.),vec3(.80,.38,.29),cov.g)*mix(vec3(1.),mix(vec3(.27,.43,.55),vec3(.34,.60,.46),leaf),cov.b);
  // 먹판. 아주 짙은 그늘에는 면을 따라 드물게 칼자국을 남긴다
  float g=K.a>.35&&w>0.?gash(place(),(G.a-.5)*.55+(G.b-.5)*.24)*smoothstep(.35,.6,K.a)*(1.-me):0., blk=K.a*(1.+fib*.08)*(1.-g*.65); float many=texture2D(tLine,vU).b; vec4 e=vec4(0.); for(int i=0;i<8;i++){ float a=float(i)*2.4, r=sqrt((float(i)+.5)/8.)*mix(.7,1.9,smoothstep(.36,.62,G.b*.6+G.a*.4))+.8*me*float(i)/8.; r*=1.-.65*many; e=max(e,texture2D(tLine,vU+vec2(cos(a),sin(a))*r*uR*k)*vec4(1.,step(float(i),4.),1.,1.)); }
  float far=w>0.?smoothstep(1.,3.,log2(z)-texture2D(tMean,vec2(.25,.5)).a):0., ln=max(mix(smoothstep(.10,.62,e.r),e.r*.85,many),smoothstep(.45,.75,e.g)*.8*(1.-far)); vec3 ink=mix(vec3(.13,.12,.15),mix(vec3(.20,.31,.42),vec3(.10,.12,.18),dark),far);
  o=mix(o,vec3(.12,.115,.15),clamp(blk,0.,1.)*.92); o=mix(o,ink,ln*mix(.93,.70,far));
  float bd=min(min(vU.x,1.-vU.x)/uR.x,min(vU.y,1.-vU.y)/uR.y)+(texture2D(uN,vU*vec2(2.1,1.3)).r-.5)*7.; o=mix(pap,o,smoothstep(11.,13.5,bd)); gl_FragColor=vec4(o,1.); }`;

export default { name: '목판화', plan: ['half', 'tensor', 'blurX', 'blurY', 'rough', 'broad', 'grain', 'rim', 'mean', 'tone', 'toneWas', 'nib', 'plate', 'print'], steps: { nib: TOON.steps.nib, plate: [PLATE, 'tPlate', 1, B8], print: [PRINT] } };
