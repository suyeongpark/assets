import { B8, CLUMP, FOCUS, FOREST, HAZE, HERO, MARK, POOL } from './steps.js';
import TOON from './toon.js';
// 수묵화: 한지에 먹의 짙기 몇 단과 붓선. 하늘과 물, 빛을 받은 곳은 비워 둔 한지다
// 먹의 짙기. rgb: 담채의 색, a: 짙기
const WASH = `uniform float uDark; uniform vec4 uMood; ${FOCUS}${HERO}${POOL}${HAZE}${CLUMP}${MARK}${FOREST}void main(){ vec4 F=texture2D(tFlow,vU), G=texture2D(tGrain,vU), H=texture2D(tTone,vec2(.5)), A=texture2D(tMean,vec2(.25,.5)); float w=inv(vU), dark=uDark>1.5?1.-H.x:uDark, clock=step(uDark,1.5), D=0.; vec3 tint=vec3(1.), src=texture2D(tSrc,vU).rgb; float raw=lum(src), up=normalize(mat3(uCW)*spot(vU,.5)).y;
  if(w<=0.){ // 하늘: 낮에는 비우고 아주 옅은 얼룩만, 밤에는 옅은 먹을 고르게 깔고 달과 별을 비운다
    float cl=smoothstep(.45,.75,G.a*.7+G.b*.3); D=.01+.035*cl*smoothstep(.02,.3,up); D=mix(D,mix(.13,.30,smoothstep(.0,.55,up))*(.70+.60*G.a),dark*clock); D=mix(D,.09+.12*G.a,dark*(1.-clock));
    float g=lum(soft(tHalf,vU,4.).rgb); D*=1.-dark*max(smoothstep(.04,.16,raw-g),smoothstep(.45,.75,raw)); tint=vec3(1.,.88,1.); }
  else { float z=1./w, me=hero(z), fo=focus(z,1.), fine=uAng*z; vec3 hz=clock>.5?haze():vec3(0.); vec2 o=((G.gb-.5)*vec2(8.,6.)+(G.a-.5)*vec2(10.,8.))*uR*(1.-me)*(1.-.85*(1.-dark)*smoothstep(.015,.05,F.w)*smoothstep(.10,.04,fine)); float pano=panorama()*(1.-dark)*clock, tree=1.; if(pano>0.){ tree=forest(); o*=1.-.8*pano*(1.-tree); } if(abs(inv(vU+o)/w-1.)>.04) o=vec2(0.);
    vec3 c=mix(textureLod(tKuw,vU+o,0.).rgb,textureLod(tHalf,vU+o*.4,.4).rgb,max(smoothstep(.03,.10,F.w)*.7,max(fo*.6*(1.-uHero)*smoothstep(.004,.02,F.w),me*smoothstep(.035,.08,F.w))));
    float wild; c=mix(c,clump(c,vU+o,w,dark,wild),1.-pano*(1.-tree)); wild*=1.-pano*(1.-tree);
    // 중간 거리의 숲: 잎 하나하나의 밝고 어두운 점을 큰 붓의 색으로 고르고, 옅은 먹을 깔아 흰 벽과 지붕이 숲 앞으로 나오게 한다
    float wood=smoothstep(.06,.18,fine)*(1.-me)*(1.-dark)*clock; if(wood>0.){ vec3 g4=soft(tHalf,vU,4.).rgb; vec2 t4=textureLod(tA,vU,4.).xy; wood*=smoothstep(.10,.28,(max(g4.r,g4.g)-g4.b)/max(max(g4.r,g4.g),.02))*smoothstep(-.02,.08,(g4.g-g4.r)/max(g4.g,.02))*smoothstep(.10,.30,sqrt(t4.x+t4.y)/max(lum(g4),.05))*smoothstep(.10,.20,soft(tRim,vU,5.2).r)*smoothstep(.03,.10,soft(tRim,vU,3.).r); if(wood>0.) c=mix(c,mix(soft(tBroad,vU,1.).rgb,soft(tHalf,vU,2.).rgb,.6),wood*.85); } float wet=pool(w)*clock*(1.-me)*(1.-hz.y);
    float zl=log2(z), open=smoothstep(0.,.04,1.-texture2D(tMean,vec2(.75,.5)).a), f=smoothstep(.4,2.6,zl-A.a)*open, rg=0.;
    // 짙기: 화면의 땅과 둘레에 견준 밝기를 네 단으로 나눈다. 단의 경계는 얼룩으로 흔들어 번진 듯 들쭉날쭉하다
    float l=max(lum(c),.002), near=max(lum(textureLod(tHalf,vU,5.5).rgb),.01), calm=1.-smoothstep(.004,.02,F.w), v=.62+.21*log2(max(l/max(H.y,.05),.03))/clamp(H.z,.6,1.35)+.10*clamp(log2(l/near),0.,1.5)*(1.-wild)-mix(.34,.12,clock)*clamp(-log2(l/max(lum(textureLod(tHalf,vU,3.).rgb),.01))-.03,0.,1.)*(1.-f)*(1.+2.*wild)*(1.-uHero)*smoothstep(.10,.03,abs(textureLod(tA,vU,3.).a-zl)), k=clamp((mix(.71,.68,clock)-v)/.57,0.,1.)*4.; k+=((G.b-.5)*.8+(G.a-.5)*.6)*smoothstep(0.,.5,k)*(1.-.7*me)*(1.-.5*calm); k=max(k,0.);
    D=mix(k,floor(k)+smoothstep(.18,.82,fract(k)),.72-.42*calm-.27*wild*(1.-calm)); D=pow(D*.25,1.45)*.86*(.72+.56*G.a); D=max(D,(1.-clock)*.15*smoothstep(.05,.13,(c.g-c.r)/max(c.g,.02))*smoothstep(.03,-.03,(c.b-c.g)/max(c.g,.02))*(.7+.6*G.a));      // 푸른 자기는 밝아도 옅은 먹을 남겨 흰 무늬가 보이게 한다
    // 밝은 풀밭과 차밭: 종이를 다 비우면 이랑까지 사라지므로 이랑 사이의 그늘을 가는 붓으로 남긴다
    vec3 g3=textureLod(tHalf,vU,3.).rgb; float gl=lum(g3), grn=smoothstep(.10,.28,(g3.g-g3.r)/max(g3.g,.02))*smoothstep(.0,.2,(g3.g-g3.b)/max(g3.g,.02))*smoothstep(.75,1.1,gl/max(H.y,.05))*(1.-uHero*.6), gap=log2(gl/max(lum(textureLod(tHalf,vU,.5).rgb),.01)); D=max(D,grn*(1.-wood)*(.05+.50*smoothstep(.05,.45,gap))*(.55+.9*G.a));
    // 도시를 내려다보는 넓은 화면: 풀밭에 아주 옅은 먹을 깔아 성벽과 길이 흰 띠로 드러나고, 그늘진 틈을 가는 붓으로 남겨 집과 성벽의 모양이 화면 전체에서 읽힌다
    if(pano>0.){ vec3 g1=textureLod(tHalf,vU,1.2).rgb; float mx=max(g1.r,g1.g); D=max(D,pano*(1.-tree)*max(.15*smoothstep(.20,.30,(mx-g1.b)/max(mx,.02))*smoothstep(-.10,-.04,(g1.g-g1.r)/max(mx,.02))*(.7+.6*G.a),.62*smoothstep(.10,.55,gap)*step(.99,textureLod(tHalf,vU,3.).a)*(.6+.8*G.a))); }
    // 가까운 돌담과 석단: 밝은 돌은 비우되, 돌과 돌 사이의 틈은 옅은 붓선으로 남긴다
    D=max(D,.27*smoothstep(.07,.30,gap)*(.5+G.a)*smoothstep(.10,.04,fine)*(1.-wild)*(1.-wood)*(1.-uHero)*(1.-wet)*(1.-dark)*clock);
    // 먼 산: 옅은 먹 한 번. 능선 바로 밑이 짙고 아래로 풀어진다
    if(f>0.) for(int i=0;i<4;i++){ float lv=3.+float(i); vec4 a=soft(tA,vU,lv); rg+=clamp((a.a+(1.-soft(tHalf,vU,lv).a)*(A.a+3.5)-zl)*1.1,0.,1.)*.25; }
    D=mix(D,.05+rg*.42+D*.22,f*(1.-dark));
    D*=1.-.55*uHero*smoothstep(1.4,3.,z/uF.z)*focus(z,0.);      // 동물 뒤의 것은 옅게 칠해 동물이 묻히지 않게 한다
    // 동물의 짙은 깃과 털은 제 짙기의 먹으로 눌러, 밝은 도시나 바다 위에서도 형체가 먼저 읽히게 한다
    D=max(D,me*(1.-dark)*.58*smoothstep(.85,.25,l/max(H.y,.05))*(.75+.5*G.a));
    // 물은 비운다. 비친 그림자는 옅게 남기고, 가로 붓선은 비스듬히 보아 가늘게 눕는 먼 물에만 긋는다
    D=max(D,wood*.17*(.6+.8*G.a)); float str=smoothstep(.60,.70,G.a*.62+G.b*.38)*smoothstep(-.10,-.05,up); D=mix(D,str*.13+.34*smoothstep(.50,.26,l/max(H.y,.05)),wet*(1.-dark)); D*=1.-hz.x*(1.-dark);
    // 유물: 청룡처럼 푸르게 물든 것은 어두운 방에서 밝아 보여도 비우지 않고 제 명암대로 먹을 올린다. 책의 글자는 짙은 먹으로 다시 쓴다
    if(clock<.5){ vec3 s=texture2D(tHalf,vU).rgb; float mc=max(s.g,s.b), cold=smoothstep(.40,.72,(mc-s.r)/max(mc,.02))*smoothstep(-.05,.10,(s.b-s.g)/max(mc,.02)), ls=lum(s); D=max(D,cold*mix(.80,.10,smoothstep(-3.4,-.9,log2(max(ls,.01))))*(.75+.5*G.a)); vec3 m=mark(vU); D=max(D,smoothstep(.20,.85,m.x)*.95*smoothstep(.45,.85,lum(soft(tHalf,vU,2.6).rgb)/max(H.y,.05))*(1.-cold)); }
    // 밤: 옅은 먹 바탕에 불빛을 비운다. 빛이 닿지 않는 것은 바탕보다 조금 짙은 덩어리다
    if(dark>0.&&clock>.5){ float lh=lum(textureLod(tHalf,vU,.8).rgb), lit=smoothstep(.10,.48,max(l,lh*.9)), n=mix(.72,.26,smoothstep(.015,.10,mix(l,lh,.7)))*(.75+.5*G.a); n=mix(n,.0,lit); n=mix(n,min(n,.30)*(.7+.6*G.a),wet); D=mix(D,mix(n,max(D*.8,n*.5),.25),dark); }
    // 담채: 단청, 단풍, 깃발처럼 빛깔이 강한 것에만 아주 옅게
    float mx=max(c.r,max(c.g,c.b)), sat=1.-min(c.r,min(c.g,c.b))/max(mx,.02), red=smoothstep(.30,.55,(c.r-c.g)/max(mx,.02)); tint=mix(vec3(1.),c/max(mx,.03),smoothstep(.50,.75,sat)*red*(1.-wet)*(1.-.8*uMood.y)*(1.-f)*mix(.30,.14,max(max(dark,1.-clock),smoothstep(.0,-.25,H.a-1.)))*smoothstep(.04,.12,l));
    // 물가를 칠할 때 읽을 표시(밤에는 땅보다 뚜렷이 남빛인 물만). 빨강을 덜면 물, 풀빛을 덜면 물이거나 하늘이거나 안개다
    tint=mix(tint,vec3(1.,.88,1.),hz.y); if(wet>0.){ vec3 h1=textureLod(tHalf,vU,1.).rgb; float navy=smoothstep(1.12,1.35,h1.b/max(h1.g,.01))*smoothstep(.04,.07,lum(h1)); tint=mix(tint,vec3(.88,.88,1.),wet*mix(1.,navy,dark)*(1.-smoothstep(mix(1.35,1.,uMood.y),mix(1.7,1.5,uMood.y),lum(textureLod(tHalf,vU,2.).rgb)/max(H.y,.05)))); } }
  gl_FragColor=vec4(tint,clamp(D,0.,1.)); }`;
const INK = `uniform float uDark; ${FOCUS}${HERO}
void main(){ vec4 G=texture2D(tGrain,vU), W=texture2D(tWash,vU), Z=soft(tWash,vU,2.6); float w=inv(vU), dark=uDark>1.5?1.-texture2D(tTone,vec2(.5)).x:uDark, z=1./max(w,1e-7), me=w>0.?hero(z):0.; vec2 c=mat2(.88,.47,-.47,.88)*gl_FragCoord.xy/uS;
  // 젖은 자리에서는 이웃한 먹이 서로 번진다
  float wet=smoothstep(.40,.60,G.a)*(1.-me); if(wet>0.) for(int i=0;i<4;i++) if(abs(inv(vU+(vec2(i&1,i>>1)*2.-1.)*7.*uR)-w)>.06*w) wet=0.; W=mix(W,Z,wet*.7*mix(1.,smoothstep(.12,.40,min(W.a,Z.a)),smoothstep(.015,.05,texture2D(tFlow,vU).w)*smoothstep(.10,.04,uAng*z)*(1.-dark))); float D=W.a, rim=max(D-soft(tWash,vU,1.3).a,0.); D+=rim*.22;
  // 물가: 물은 비우지만 땅과 만나는 곳은 붓을 뉘여 짙게 대고 안쪽으로 풀어, 강의 굽이와 섬의 자리가 읽힌다. 좁은 물길은 통째로 옅은 먹이 된다
  vec4 s1=textureLod(tWash,vU,1.); float in1=w>0.?clamp((s1.b-s1.r)/.12,0.,1.):0.; if(in1>.02){ vec4 a=soft(tWash,vU,3.2), b=soft(tWash,vU,4.6), g=soft(tWash,vU,6.); float edge=clamp(1.-((a.b-a.g)*.5+(b.b-b.g)*.5)/.12,0.,1.), slim=clamp(1.-(g.b-g.g)/.12,0.,1.); in1*=mix(1.,smoothstep(.15,.40,(b.b-b.r)/.12)*smoothstep(.15,.40,(g.b-g.r)/.12),max(dark,uHero)); D+=in1*(.02+.12*slim+.50*pow(edge,1.2)*(.55+.9*G.a)); }
  if(W.r<=W.b+.004) W.rgb=mix(vec3(1.),vec3(.955,.98,1.),in1);
  // 붓선: 굵기는 얼룩을 따라 변하고, 마른 자리에서는 결이 갈라진다
  float A=texture2D(tMean,vec2(.25,.5)).a, far=w>0.?smoothstep(.2,2.4,log2(z)-A):0., wide=mix(.5,3.2,smoothstep(.34,.66,G.b*.45+G.a*.55))*mix(1.,.45,far)*clamp(1./max(uR.x,uR.y)/700.,.55,1.)+.6*me; vec3 e=vec3(0.); for(int i=0;i<10;i++){ float a=float(i)*2.4, r=sqrt((float(i)+.5)/10.)*wide; e=max(e,texture2D(tLine,vU+vec2(cos(a),sin(a))*r*uR).rgb*vec3(1.,step(float(i),3.),1.)); }
  float dry=smoothstep(.30,.50,G.r*.5+G.g*.5+.22*smoothstep(.30,.6,G.a)), line=max(e.r*mix(.95,.45,far),e.g*.55*smoothstep(.35,.6,G.a*.6+G.b*.4)*(1.-far))*mix(dry,1.,.35+.5*me)*(1.-.6*dark*smoothstep(.0,.35,W.a))*(1.-.6*uHero*smoothstep(1.4,3.,z/uF.z)*focus(z,0.));
  float p1=texture2D(uN,c*.00083).r, p2=texture2D(uN,c*vec2(.0061,.0013)+.3).g, p3=texture2D(uN,c*.0137+.7).b; D*=.88+.24*p3; vec3 pap=vec3(.945,.922,.872)*(1.+(p1-.5)*.05+(p2-.5)*.035+(p3-.5)*.03), o=pap*W.rgb*exp(-vec3(2.35,2.30,2.18)*D);
  gl_FragColor=vec4(mix(o,vec3(.085,.080,.082),clamp(line,0.,1.)*.93),1.); }`;

export default { name: '수묵화', plan: ['half', 'tensor', 'blurX', 'blurY', 'rough', 'broad', 'grain', 'rim', 'mean', 'tone', 'toneWas', 'nib', 'wash', 'ink'], steps: { nib: TOON.steps.nib, wash: [WASH, 'tWash', 1, B8, true], ink: [INK] } };
