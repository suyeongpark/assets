import * as THREE from 'three';
import { btn, markView } from '../ui.js';
import { named, say } from '../locale.js';
import { extend } from '../style.js';
import { B8, HF, PLACE } from './steps.js';
// 명장면: 한 시점에 맞추어 손으로 다듬은 유화. 단추를 누르면 그 자리와 시각으로 옮겨 가 그림이 되고, 화면을 움직이면 보통 상태로 돌아온다. 쓰는 페이지에서만 불러오므로 다른 페이지에는 실리지 않는다. 큰 흐름은 docs/implementations/style.md의 '명장면'
//   const still = new Scenes({ style, camera, ctl, scenes: SCENES, place: P, movers, tick, draw, go, hold })
//   화면마다: apply에서 시각은 still.time(hour, dt), 그다음 if (still.frame(dt, 카메라가 다 옮겨 왔는지)) 이면 그 화면의 일은 끝났다
//   still.view(이름): 그 장면의 [카메라, 바라볼 곳], 없으면 undefined   still.on, still.fov: 켜져 있는지와 그때의 화각   still.leave(까닭): 보통 상태로
//   place(x, y, z): 값에 적은 좌표를 세계 좌표(Vector3)로. 없으면 그대로   go(이름): 페이지의 시점 이동. 안에서 still.view(이름)이 있으면 still.enter(이름, 바로)를 부르고 그 자리로, 없으면 still.leave('view')   draw(): 한 화면을 그린다
//   tick(dt): 그림이 된 동안에도 움직일 것(사람)만 움직인다. 0으로도 부르며, 이때 서서히 바뀌는 값(눈이 익는 밝기, 계절, 물때)을 끝까지 바꾼다   movers(): 움직이는 것 [x, y, z, 키] 목록. 없으면 그림이 된 뒤에는 다시 그리지 않는다
//   hold(): 재생과 자동 회전을 멈추고, 되돌리는 함수(나가는 까닭을 받는다)를 돌려준다   lift: fitWindow에 준 lift와 같은 값(기본 .42)   주소로 연 페이지는 warm 다음에 await still.open()
//   페이지가 만든 조작(시각 막대, 재생, 회전, 키보드, 동물)에서는 still.leave(까닭)을 부른다. 드래그, 휠, Esc, 화풍 고르기는 저절로 나간다
// 장면의 값(SCENES[이름]). 좌표는 place에 넣을 것, 크기는 m, 화면의 자리는 왼쪽 아래가 (0, 0)이고 오른쪽 위가 (1, 1)
//   cam, to, fov, hour: 카메라, 바라볼 곳, 화각, 시각   ratio, free: 구도를 정한 화면의 비율(기본 16:9)과 조작판이 가리는 높이의 몫(기본 .126)   tall: 세로 화면에서 바꿀 값들
//   near: 앞이 끝나는 거리와 먼 숲이 시작하는 거리   at, atR: 빛이 고인 곳과 넓이. 여기만 밝고 자세하다   man, manR: 주인공의 자리와 넓이. 제 빛깔과 윤곽을 지킨다   sun: 빛이 들어오는 화면의 자리
//   sky: 하늘의 아래, 가운데, 위   cloud: 구름의 빛과 그늘   air: 해 쪽과 반대쪽의 먼 공기   lit, shade, deep: 빛과 그늘에 곱할 색, 가장 어두운 색
//   tune: 구름이 생기는 문턱(클수록 적다), 빛과 그늘을 가르는 밝기, 빛줄기의 세기, 공기가 짙어지는 거리   streak, turn: 구름의 가로, 세로 잘기와 하늘 붓질의 기울기(라디안)
//   leaf: 왼쪽 아래에 드리울 나뭇잎 그늘의 짙기, 그늘이 끝나는 자리(x, y), 그늘이 닿는 가장 높은 곳(세계의 높이)   frame: 가장자리를 가라앉힐 때의 가운데(x, y), 어두워지기 시작하는 거리와 다 어두워지는 거리
//   leafTone: 초록을 모을 색(빨강, 초록, 파랑의 배수)과 그 정도   hue: 먼 숲의 단풍, 푸른빛을 덜어 내는 정도, 그늘에 얹는 보랏빛 얼룩
//   적었을 때만 쓰는 값   sea: 수면의 높이, 이만큼 위까지 물로 볼 여유, 물건이 비친 것으로 볼 밝기, 하늘이 비친 것으로 볼 밝기   seaLit, seaDeep: 물의 밝은 색과 깊은 색   stone: 1이면 물에 비친 밝은 돌을 볕 받은 돌빛으로 칠한다
//     sunC, disc: 해의 색 / 해의 반지름(화면 높이의 몫), 둘레 빛의 세기, 가운데가 흰 정도. 빛길은 원본의 것을 쓰므로 sun을 진짜 해가 있는 곳에 맞춘다   grass, cliff: [색, 양] 완만한 땅과 가파른 땅. rim이 있어야 칠해진다
//     rim: [색, 세기] 해를 등진 땅의 가장자리와 해 쪽으로 기운 면에 드는 빛   roof: [색, 양] 기와지붕의 골과 빛깔의 얼룩
// 카메라가 멈춰 있으므로 붓질은 처음에 한 번만 다 하고, 그다음에는 움직이는 것(movers)의 둘레만 1초에 RATE번 다시 칠한다. 그 사이의 화면은 그리지 않는다
const NAME = '명장면', RATE = 15, RAW = '원래대로';
const GLOW = `uniform vec3 uAt,uAtR; uniform vec3 uMan,uManR; float pool(vec3 p){ vec3 d=(p-uAt)/uAtR; return 1.-smoothstep(.30,1.25,length(d)); } float folk(vec3 p){ vec3 h=(p-uMan)/uManR; return 1.-smoothstep(.75,1.,length(h)); }
float n2(vec2 p){ return textureLod(uN,p,0.).r; } float fbm(vec2 p){ return n2(p)*.5+n2(p*2.03+.37)*.27+n2(p*4.1+.71)*.15+n2(p*8.3+.13)*.08; }\n`;
const GRADE = `${PLACE}${GLOW}
uniform vec3 uSkyLow,uSkyMid,uSkyTop,uCloudLit,uCloudDim,uLit,uShade,uAirNear,uAirFar; uniform vec4 uCliff,uGrass,uTune,uLeaf,uSea,uLeafTone,uRim,uDisc; uniform vec3 uDeep,uSeaLit,uSeaDeep,uSunC,uSunDir,uHue; uniform vec2 uStreak; uniform float uHz,uRatio; uniform mat4 uVP; uniform vec4 uRoof; uniform vec4 uFit; uniform vec2 uSunAt,uNear;
vec2 vF;      // 구도를 정한 비율(16:9)의 화면으로 친 자리
vec3 sat(vec3 c, float k){ return max(mix(vec3(lum(c)),c,k),0.); }
vec3 heaven(vec3 d, vec2 at){ float el=clamp(d.y*1.9,0.,1.), near=exp(-3.2*length((at-uSunAt)*vec2(1.,1.25))); vec3 c=mix(mix(uSkyLow,uSkyMid,smoothstep(.0,.38,el)),uSkyTop,smoothstep(.25,.95,el)); c=mix(c,uSkyLow*1.04,near*.75);
  // 비스듬히 흘러가는 큰 구름. 아래는 빛을 받아 밝고 위는 옅게 풀린다
  vec2 u=vec2(d.x/(d.y+.30),1./(d.y+.30))*vec2(.34,.62)*uStreak+vec2(.18,.05); u+=.05*vec2(fbm(u*2.),fbm(u*2.+.4)); float a=fbm(u), b=fbm(u+vec2(-.045,.05)), k=smoothstep(uTune.x,uTune.x+.16,a), lit=clamp((a-b)*5.+.52+near*.5,0.,1.); vec3 cl=mix(uCloudDim,uCloudLit,lit); c=mix(c,cl,k*.92);
  float o=length((at-uSunAt)*vec2(uRatio,1.)); if(uDisc.x>0.){ c=mix(c,uSunC,uDisc.y*(.62*exp(-o/(uDisc.x*2.4))+.30*exp(-o/(uDisc.x*8.)))); c=mix(c,mix(uSunC,vec3(1.,.97,.86),uDisc.z),smoothstep(uDisc.x*1.12,uDisc.x*.88,o)); } return c; }
vec3 at3(vec2 o){ vec2 u=vU+o*uR; return (uCW*vec4(spot(u,texture2D(tDepth,u).r),1.)).xyz; }
// 물의 p에서 M으로 튕겨 간 빛이 만나는 것. x: 가까이에서 무엇에 닿았는지(깊이를 견주며 걸어간다), y: 아주 먼 산에 닿았는지. 둘 다 0이면 하늘이 비친 것이다
vec2 met(vec3 p, vec3 M){ vec2 o=vec2(0.); float d=3.; for(int i=0;i<28;i++){ vec4 h=uVP*vec4(p+M*d,1.); vec2 t=h.xy/h.w*.5+.5; for(int j=0;j<6;j++){ float w=inv(t+vec2(j%3-1,j/3)*vec2(16.,10.)*uR)*h.w; if(w>.90&&w<1.11) o.x=1.; } if(o.x>0.) break; d*=1.16; } vec4 h=uVP*vec4(p+M*1e5,1.); o.y=step(1e-9,inv(h.xy/h.w*.5+.5)); return o; }
// 물: 그림의 하늘을 비추고, 물건이 비친 곳은 제 빛깔을 물빛에 적셔 둔다
vec3 water(vec4 q, vec3 c){ float grn=smoothstep(.0,.05,c.g-max(c.r,c.b)); c=mix(c,vec3(lum(c))*vec3(.62,.86,.66),grn*.8); vec3 E=uCW[3].xyz, V=normalize(q.xyz-E); float z=length(q.xyz-E), down=-V.y; vec2 p=q.xz/max(z,1.)*vec2(9.,9.); float n=fbm(vec2(vF.x*1.1,down*.0)+vec2(0.,log(max(down,.002))*1.7)), n2=fbm(vec2(vF.x*.55+.3,log(max(down,.002))*2.9)); float n3=fbm(vec2(vF.x*.8+.6,log(max(down,.002))*2.2+.2)); vec3 R=normalize(vec3(V.x+(n-.5)*.10,max(down,.01)+(n2-.5)*.10,V.z+(n-.5)*.10)); vec2 m=vec2(vF.x+(n-.5)*.05,2.*uHz-vF.y);
  vec3 sky=heaven(R,m); float l=lum(c), key=smoothstep(uSea.z,uSea.w,l+(n2-.5)*.04); float red=smoothstep(.03,.12,c.r-c.g); float hit=1., stone=uDisc.w*smoothstep(.02,.07,c.r-c.b)*smoothstep(.16,.30,l); if(uDisc.w>0.){ vec2 M=met(q.xyz,vec3(V.x,-V.y,V.z)); hit=M.x; key=max(key,(1.-max(hit,M.y))*smoothstep(.06,.12,l)); stone*=hit; } vec3 thing=sat(pow(max(c,0.),vec3(.72)),mix(.9,1.9,hit))*mix(vec3(1.05),uSeaDeep*2.2,.38*(1.-red))+uSeaDeep*.26; thing=mix(thing,vec3(l)*uLit*vec3(1.55,1.22,1.05)*mix(vec3(1.),uSeaLit*1.3,.35),stone*(1.-red*.6)); key*=1.-stone; thing=mix(thing,mix(uCliff.rgb,uGrass.rgb,smoothstep(.40,.72,n*.7+(uHz-vF.y)*3.4-.04))*mix(.55,1.05,smoothstep(.40,.60,n2)),uGrass.w*mix(.42,.80,smoothstep(.38,.58,n3))); vec3 o=mix(thing,sky*mix(vec3(1.),uSeaLit*1.25,.30),key);
  float close=smoothstep(.02,.34,down); o=mix(o,uSeaDeep,close*.48*mix(.7,.8,key)); o=mix(o,uSeaLit,smoothstep(.50,.66,n)*.60*key); o=mix(o,mix(uSeaDeep,uSeaLit,.25),smoothstep(.50,.66,n3)*.50*key);
  float path=smoothstep(.70,.93,l)*step(1e-4,uDisc.x); o=mix(o,uSunC,path*.95); return clamp(o,0.,1.); }
void main(){ vF=vU*uFit.xy+uFit.zw; vec4 q=place(); vec3 c=texture2D(tSrc,vU).rgb; float w=inv(vU); if(w<=0.){ gl_FragColor=vec4(heaven(q.xyz/1000.,vF),0.); return; }
  if(uSea.y>0.&&q.y<uSea.x+uSea.y){ gl_FragColor=vec4(water(q,c),1.); return; }
  float z=1./w, l=lum(c), f=pool(q.xyz), who=folk(q.xyz), wood=smoothstep(uNear.y,uNear.y*1.4,z);
  // 숲의 초록을 덜어 올리브와 황토로 모으고 군데군데 단풍을 넣는다
  // 가까운 것의 청록(옷)은 제 빛깔로 둔다
  float teal=smoothstep(.06,.14,c.g-c.r)*smoothstep(.0,.04,c.b-c.r)*smoothstep(uNear.x*.85,uNear.x*.7,z); vec3 cloth=vec3(c.r*1.1+.03,c.g*1.05,c.b*.72); float green=smoothstep(.0,.06,c.g-max(c.r,c.b)*.98)*(1.-smoothstep(.0,.05,c.b-c.r-.02)); float m=smoothstep(.56,.74,fbm(q.xz*.013+q.y*.021)); vec3 leaf=mix(vec3(.95,.38,.10),vec3(1.,.70,.22),smoothstep(.45,.70,fbm(q.zx*.03+.3))); c=mix(c,vec3(l)*uLeafTone.rgb,green*uLeafTone.w*(1.-teal)); c=mix(c,leaf*(l*1.9+.03),green*wood*m*uHue.x); l=lum(c);
  // 빛과 그늘을 두 무리로 갈라, 그늘은 푸른 보랏빛으로 모으고 빛은 꿀빛으로 데운다
  float fire=smoothstep(.12,.34,c.r-max(c.g,c.b*1.2)); float key=smoothstep(uTune.y*.55,uTune.y*1.45,l); vec3 sh=pow(max(c,0.),vec3(.92))*uShade, li=pow(max(c,0.),vec3(.78))*uLit; c=mix(sh,li,key); c=sat(c,mix(1.12,1.34,f)); c=mix(c,c*vec3(1.22,1.16,.95)+vec3(.03,.012,0.),fire*smoothstep(uNear.x,uNear.x*1.5,z)); float blue=c.b-mix(c.r,max(c.r,c.g*.95),max(who,teal)); c=mix(c,vec3(lum(c))*vec3(.84,.92,1.12),smoothstep(.10,.32,blue)*.72*uHue.y);
  // 나뭇잎 사이로 비쳐 든 볕: 돌벽에 비스듬한 그늘을 얹어 빛이 계단으로 흐르게 한다
  float low=dot(vF-uLeaf.yz,vec2(-.55,-.835)), leaves=smoothstep(-.03,.11,low+(fbm(vec2((q.x-q.z)*.045,q.y*.07))-.5)*1.1)*smoothstep(-.115,-.085,low); c=mix(c,c*vec3(.60,.58,.80),leaves*uLeaf.x*smoothstep(.02,.10,c.r-c.b)*smoothstep(uNear.y*1.35,uNear.y*1.05,z)*smoothstep(uLeaf.w,uLeaf.w-2.5,q.y));
  c=mix(c,cloth*mix(vec3(.92,.90,.95),vec3(1.25,1.1,.9),f),teal);
  l=lum(c); float up=l*l*(3.-2.*l); c=sat(c*mix(1.,up/max(l,.001),mix(.60,.90,f)),1.16); c/=max(1.,max(c.r,max(c.g,c.b)));
  // 공기: 멀수록 옅고 해 쪽은 금빛으로 녹는다
  float side=exp(-2.4*length((vF-uSunAt)*vec2(1.,1.1))), far=1.-exp(-max(z-uNear.x*1.13,0.)/uTune.w); vec3 air=mix(uAirFar,uAirNear,clamp(side*1.7,0.,1.)); c=mix(c,air,far*mix(.34,.80,side));
  // 시선: 무대의 등불처럼 주인공만 밝히고 둘레와 앞쪽 바닥은 가라앉힌다
  float front=smoothstep(uNear.x,uNear.x*.47,z); c*=mix(.80,1.10,max(f,who)); c=mix(c,vec3(lum(c))*vec3(.80,.88,1.12),smoothstep(.02,.16,blue)*(1.-max(f*.6,who))*.95*uHue.y); c=mix(c,c*vec3(.94,.84,1.14),smoothstep(.42,.62,fbm(q.xy*.021+q.z*.017))*(1.-key*.4)*.8*uHue.z);
  // 기와: 한 덩어리로 검은 지붕에 골을 내고, 자리마다 푸른빛과 보랏빛을 달리한다
  if(uRoof.w>0.){ vec3 s0=texture2D(tSrc,vU).rgb, dx=at3(vec2(3,0))-at3(vec2(-3,0)), dy=at3(vec2(0,3))-at3(vec2(0,-3)), n=normalize(cross(dx,dy)+vec3(0.,1e-9,0.)); float s=abs(n.x)>abs(n.z)?q.z:q.x, k=uRoof.w*smoothstep(.22,.38,n.y)*smoothstep(.97,.88,n.y)*smoothstep(.36,.20,lum(s0))*step(uSea.x+4.,q.y)*(1.-wood)*(1.-smoothstep(.04,.10,abs(c.r-c.g)))*(1.-smoothstep(.08,.22,(s0.g-s0.b)/(lum(s0)+.01))), rib=.5+.5*sin(s*6.2832/1.15), a=fbm(q.xz*.012+q.y*.02), b=fbm(q.zx*.03+q.y*.05+.4); vec3 t=uRoof.rgb*mix(vec3(.62,.72,1.02),vec3(1.30,1.08,1.06),smoothstep(.40,.62,a))*(.50+.62*smoothstep(.15,.85,rib))*mix(.75,1.30,smoothstep(.40,.62,b)); c=mix(c,t,k); }
  // 해를 등진 것의 가장자리와, 해 쪽으로 기운 면에 드는 빛
  if(uRim.w>0.){ float l=min(max(lum(c),lum(texture2D(tSrc,vU).rgb)),.20); vec3 dx=at3(vec2(3,0))-at3(vec2(-3,0)), dy=at3(vec2(0,3))-at3(vec2(0,-3)), n=normalize(cross(dx,dy)+vec3(0.,1e-9,0.)); vec2 to=normalize((uSunAt-vF)/uFit.xy*vec2(1.,.6)+1e-5); float up=smoothstep(.34,.74,n.y+(fbm(q.xz*.005)-.5)*.35), shade=fbm(q.xz*.006+q.y*.01); up*=smoothstep(uSea.x+4.,uSea.x+14.,q.y); c=mix(c,uGrass.rgb*(.14+l*3.6)*mix(.35,1.45,smoothstep(.36,.64,shade))*mix(vec3(.80,.95,1.15),vec3(1.40,1.10,.62),smoothstep(.46,.60,fbm(q.zx*.004+.3))),up*uGrass.w); float strata=fbm(vec2(q.x*.010+q.z*.012,q.y*.004)); c=mix(c,uCliff.rgb*(.22+l*3.4)*mix(.55,1.35,smoothstep(.38,.62,strata)),(1.-up)*uCliff.w*smoothstep(uSea.x+4.,uSea.x+14.,q.y)); float edge=0.; for(int i=1;i<7;i++){ float d=float(i*i)*.55+1.; if(inv(vU+to*d*uR)<=0.) edge=max(edge,1.-float(i-1)/6.); } float turn=smoothstep(-.10,.55,dot(n,uSunDir)+(fbm(q.xz*.005+q.y*.007)-.5)*1.1), glow=exp(-1.6*length(vF-uSunAt)); c=mix(c,uRim.rgb*(.42+l*2.4),clamp(turn*(.30+1.15*glow)*uRim.w,0.,.88)); c=mix(c,uRim.rgb,edge*(.15+1.1*glow)*min(uRim.w,1.)*.9); } c=mix(c,c*vec3(.58,.62,.86),front*.55*(1.-who));
  // 비껴드는 빛줄기
  vec2 r=vF-uSunAt-vec2(-.25,.35); float an=atan(r.y,r.x), ray=smoothstep(.42,.70,fbm(vec2(an*.42,.21)))*smoothstep(1.5,.2,length(r)); c=1.-(1.-clamp(c,0.,1.))*(1.-uAirNear*ray*uTune.z*smoothstep(uNear.x*.53,uNear.x*2.,z));
  gl_FragColor=vec4(mix(uDeep,vec3(1.),clamp(c,0.,1.)),1.); }`;
// xy: 붓의 방향, z: 자세한 정도, w: 무엇인지(0 하늘, 1 바닥, 2 벽, 3 지붕, 4 잎)
const LEAD = `${PLACE}${GLOW}uniform vec4 uSea,uGrass; uniform float uTurn;
vec3 at(vec2 o){ vec2 u=vU+o*uR; return (uCW*vec4(spot(u,texture2D(tDepth,u).r),1.)).xyz; }
vec2 onto(vec3 p, vec3 t){ mat3 R=transpose(mat3(uCW)); vec3 a=R*(p-uCW[3].xyz), b=R*t; vec2 v=b.xy*-a.z+a.xy*b.z; return normalize(v+1e-6); }
void main(){ vec4 F=texture2D(tFlow,vU); float w=inv(vU); vec2 dir; float kind=0., m=F.w; for(int i=0;i<6;i++){ float a=float(i)*1.05; m=max(m,texture2D(tFlow,vU+vec2(cos(a),sin(a))*5.*uR).w*.8); }
  vec4 q=place(); if(w>0.&&uSea.y>0.&&q.y<uSea.x+uSea.y){ float a=.5*(fbm(vU*vec2(.3,.9))-.5); vec2 t=F.xy; if(t.x<0.) t=-t; gl_FragColor=vec4(normalize(mix(vec2(cos(a),sin(a)),t,.15)),m*.8,1.); return; } if(w<=0.){ vec3 d=q.xyz/1000.; float a=uTurn+.9*(fbm(vU*vec2(.10,.16)+.2)-.5); dir=vec2(cos(a),sin(a)); }
  else { vec3 x=at(vec2(4,0))-at(vec2(-4,0)), y=at(vec2(0,4))-at(vec2(0,-4)), n=normalize(cross(x,y)+vec3(0.,1e-9,0.)); float bend=0.; for(int i=0;i<4;i++){ float a=float(i)*.785; vec2 o=vec2(cos(a),sin(a))*5.*uR; bend=max(bend,abs(2.*w-inv(vU+o)-inv(vU-o))/w); } float flatly=1.-smoothstep(.004,.02,bend);
    if(uGrass.w<=0.&&(flatly<.35&&1./w>45.||flatly<.2)){ kind=4.; float a=6.28*fbm(q.xz*.07+q.y*.05)*1.6; dir=vec2(cos(a),sin(a)); }
    else if(n.y>.72){ kind=1.; dir=onto(q.xyz,vec3(1.,0.,.12)); }
    else if(n.y<.30){ kind=2.; dir=onto(q.xyz,normalize(cross(n,vec3(0.,1.,0.)))); float a=.9*(fbm(q.xy*.05+q.z*.04)-.5)+.25; dir=vec2(dir.x*cos(a)-dir.y*sin(a),dir.x*sin(a)+dir.y*cos(a)); }
    else { kind=3.; dir=onto(q.xyz,normalize(vec3(0.,1.,0.)-n*n.y)); } }
  float e=smoothstep(.025,.09,F.w)*smoothstep(.25,.7,F.z)*(kind>3.5?.35:1.); vec2 t=F.xy; if(dot(t,dir)<0.) t=-t; dir=normalize(mix(dir,t,e)); gl_FragColor=vec4(dir,m,kind); }`;
// 붓질 하나하나의 자리와 길. 여덟 칸씩 묶어, 묶음 안의 차례(ph)를 먼저 돌고 묶음을 돈다. 그래서 화면의 한 귀퉁이만 다시 칠해도(uCells) 전체를 칠할 때와 겹치는 차례가 같다
const VERT = `precision highp float; precision highp int; in vec3 position; uniform sampler2D tLead,tHalf,tGr,tDepth,uN; uniform mat4 uPI,uCW; uniform vec2 uR,uGrid,uBrush,uNear,uSunAt; uniform vec4 uFit,uDisc; uniform ivec4 uCells; uniform vec4 uLayer; uniform vec3 uAt,uAtR,uMan,uManR; uniform float uN0,uRatio;
out vec3 vC; out vec4 vP; flat out vec4 vS; 
float inv(vec2 u){ float d=textureLod(tDepth,u,0.).r; return d>.9999999?0.:max(uPI[2][3]*(d*2.-1.)+uPI[3][3],1e-7); }
vec3 where(vec2 u){ float d=textureLod(tDepth,u,0.).r; vec4 v=uPI*vec4(u*2.-1.,d*2.-1.,1.); return (uCW*vec4(v.xyz/v.w,1.)).xyz; }
vec3 rnd(uvec2 i){ uvec3 v=uvec3(i,uint(uLayer.w)*977u+13u)*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v&65535u)/65535.; }
const vec3 LW=vec3(.299,.587,.114);
void main(){ gl_Position=vec4(2.,2.,2.,1.); int nb=uCells.z*uCells.w, ph=(gl_InstanceID/nb)*37%64, b=gl_InstanceID%nb; ivec2 at=(uCells.xy+ivec2(b%uCells.z,b/uCells.z))*8+ivec2(ph%8,ph/8); if(at.x>=int(uGrid.x)||at.y>=int(uGrid.y)) return; uvec2 c=uvec2(at); vec3 r=rnd(c), h=rnd(c+7777u); vec2 u=(vec2(c)+.5+(r.xy-.5)*1.1)/uGrid; u=clamp(u,.001,.999);
  vec4 L=textureLod(tLead,u,0.); float w=inv(u), sky=w<=0.?1.:0., f=0., who=0.; if(sky<.5){ vec3 p=where(u); f=1.-smoothstep(.30,1.25,length((p-uAt)/uAtR)); who=1.-smoothstep(.75,1.,length((p-uMan)/uManR)); }
  // 자세한 곳과 주인공에만 가는 붓을 놓는다
  float fore=w>0.?smoothstep(uNear.x,uNear.x*.6,1./w)*step(1.5,L.w):0.; float halo=sky*exp(-length((u*uFit.xy+uFit.zw-uSunAt)*vec2(uRatio,1.))/max(uDisc.x*2.4,1e-4))*step(1e-4,uDisc.x); float want=halo*.4+L.z*mix(.55,1.5,max(max(f,who),fore*.9))*(L.w>3.5?.75:1.)*(sky>.5?.5:1.); if(uLayer.y>0.&&want<uLayer.y*(.7+.6*h.x)) return;
  float len=uBrush.x*(.75+.5*h.y)*(L.w>3.5?.62:1.)*mix(1.12,.85,f)*(sky>.5?mix(1.7,.7,min(halo*2.,1.)):1.), wid=uBrush.y*(.75+.5*h.z)*mix(1.12,.86,f)*(sky>.5?.9:1.)*(L.w>3.5?1.1:1.);
  vec3 col=textureLod(tHalf,u,uLayer.x).rgb; if(uLayer.x<.5) col=mix(col,textureLod(tGr,u,0.).rgb,.6); float l0=dot(col,LW), a0=(r.z-.5)*(L.w>3.5?1.6:sky>.5?.35:.42), side=position.y;
  // 붓이 지나갈 길을 흐름을 따라 걸어간다. 다른 물체나 아주 다른 색을 만나면 멈춘다
  vec2 p=u, d=L.xy, go=vec2(d.x*cos(a0)-d.y*sin(a0),d.x*sin(a0)+d.y*cos(a0)); float s=position.x, sg=s<0.?-1.:1., n=abs(s)*4., walked=0.; go*=sg; vec2 last=go;
  for(int i=0;i<4;i++){ float k=clamp(n-float(i),0.,1.); if(k<=0.) break; vec2 t=p+go*len*.125*k*uR; float w2=inv(t); vec3 c2=textureLod(tHalf,t,max(uLayer.x-1.,0.)).rgb; if((w2<=0.)!=(w<=0.)||w>0.&&abs(w2/w-1.)>.10||distance(c2,col)>uLayer.z) break; p=t; walked+=k; last=go; vec2 g=textureLod(tLead,p,0.).xy; if(dot(g,L.xy)<0.) g=-g; g=vec2(g.x*cos(a0)-g.y*sin(a0),g.x*sin(a0)+g.y*cos(a0))*sg; go=normalize(mix(go,g,.6)); }
  vec2 nrm=vec2(-last.y,last.x)*sg; p+=nrm*side*wid*.5*uR; gl_Position=vec4(p*2.-1.,0.,1.);
  // 붓질마다 밝기와 빛깔이 조금씩 다르다. 그늘에서는 빛깔이, 빛에서는 따뜻함이 흔들린다
  float v=uN0*(sky>.5?.5:1.); col*=1.+(h.x-.5)*.26*v; vec3 warm=vec3(1.10,1.,.80), cool=vec3(.86,.97,1.18), rose=vec3(1.10,.93,1.02); col=mix(col,col*(h.z<.42?warm:h.z<.80?cool:rose),(.25+.55*h.y*(1.-l0))*v*(sky>.5?.55:1.));
  vC=col; vP=vec4(s,side,s*walked*len*.125/max(abs(s)*4.,.01)*4.,side*wid*.5); vS=vec4(r.xy,h.x,wid); }`;
const FRAG = `precision highp float; uniform sampler2D uN; uniform float uThick; in vec3 vC; in vec4 vP; flat in vec4 vS; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ float br=texture(uN,vec2(vP.w/1.5+vS.x*200.,vP.z/46.+vS.y*200.)/256.).r, br2=texture(uN,vec2(vP.w/3.6+vS.y*200.,vP.z/90.+vS.x*200.)/256.).r; float b=clamp((br*.55+br2*.45-.5)*2.2+.5,0.,1.);
  // 옆은 조금 들쭉날쭉하고, 끝으로 갈수록 물감이 마르며 붓털 사이로 갈라진다
  float x=vP.x, y=abs(vP.y)*(1.+.55*smoothstep(.62,1.,abs(x))*(1.+.8*(b-.5))+.10*sin(x*5.+vS.x*6.)); float edge=1.-smoothstep(.80,1.,y+(b-.5)*.30), head=1.-smoothstep(.86,1.,-x+(b-.5)*.22), tail=1.-smoothstep(-.12,.10,(x-.45)*1.5-(1.-b)*1.05+.18); float a=edge*head*(x>0.?tail:1.); if(a<.02) discard;
  float ht=(.30+.42*b+.26*smoothstep(.55,.92,y)+.20*smoothstep(-.6,-.95,x))*uThick; o0=vec4(vC*(.965+.07*b),a); o1=vec4(ht,0.,0.,a); }`;
// 붓이 닿지 않은 틈에 보일 밑칠
const BASE = `precision highp float; uniform sampler2D tHalf; uniform vec2 uSize; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ o0=vec4(textureLod(tHalf,gl_FragCoord.xy/uSize,2.).rgb*.92,1.); o1=vec4(.2,0.,0.,1.); }`;
const FINISH = `${PLACE}uniform sampler2D tScene,tHigh; uniform vec4 uFrame; uniform vec2 uNear; uniform float uShow; ${GLOW}void main(){ if(uShow<=0.){ gl_FragColor=vec4(texture2D(tSrc,vU).rgb,1.); return; } vec2 e=uR*.75; vec3 c=texture2D(tScene,vU).rgb;
  // 주인공의 윤곽만 붓질 위에 가는 붓으로 다시 짚는다
  vec4 F=texture2D(tFlow,vU), q=place(); vec3 g=vec3(0.); for(int i=-3;i<=3;i++) g+=texture2D(tGr,vU+F.xy*float(i)*smoothstep(.2,.75,F.z)*uR).rgb/7.; g=mix(textureLod(tHalf,vU,.6).rgb,g,.62+.38*smoothstep(.2,.75,F.z)); float w0=inv(vU), near=w0<=0.?.3:max(max(smoothstep(0.,.6,pool(q.xyz)),folk(q.xyz)),smoothstep(uNear.x*.8,uNear.x*.55,1./w0)*.9); c=mix(c,g,.88*max(near*smoothstep(.05,.22,F.w),.65*smoothstep(.16,.40,F.w)));
  float dx=texture2D(tHigh,vU+vec2(e.x,0.)).r-texture2D(tHigh,vU-vec2(e.x,0.)).r, dy=texture2D(tHigh,vU+vec2(0.,e.y)).r-texture2D(tHigh,vU-vec2(0.,e.y)).r, l=lum(c), lit=clamp(dx*.55-dy*.8,-.5,.5); vec3 o=c*(1.+lit*mix(.22,.50,smoothstep(.05,.45,l)))+vec3(1.,.95,.85)*max(lit-.06,0.)*.40*smoothstep(.10,.7,l);
  vec3 b=max(soft(tHalf,vU,5.).rgb-.46,0.); o=1.-(1.-clamp(o,0.,1.))*(1.-b*.40*vec3(1.08,.95,.76)); vec2 w=gl_FragCoord.xy/uS; o*=1.+sin(w.x*2.1)*sin(w.y*2.1)*.016;
  vec2 z=(vU-uFrame.xy)*vec2(1.,.92); o*=mix(vec3(1.),vec3(.52,.48,.62),smoothstep(uFrame.z,uFrame.w,length(z))); gl_FragColor=vec4(mix(texture2D(tSrc,vU).rgb,clamp(o,0.,1.),uShow),1.); }`;
// 붓 한 벌씩. [길이, 너비, 간격, 읽을 색의 넓이(밉맵), 이만큼 자세한 곳에만, 색이 이만큼 다르면 멈춘다, 두께, 빛깔의 흔들림]. 길이는 1600x900 화면의 화소이고, 화면이 작으면 넓이에 맞추어 줄인다
const COATS = [[210, 60, 40, 4.6, 0, .60, .6, 1], [120, 34, 22, 3.6, 0, .34, .8, 1], [70, 18, 12.5, 2.5, .016, .24, 1, .9], [40, 9.5, 7.5, 1.3, .045, .20, 1, .7], [24, 5, 4.6, .4, .085, .18, .75, .45], [14, 2.6, 3.1, 0, .14, .16, .5, .25]];
const strip = S => { const P = [], I = [], g = new THREE.InstancedBufferGeometry(); for (let i = 0; i <= S; i++) P.push(i / S * 2 - 1, -1, 0, i / S * 2 - 1, 1, 0); for (let i = 0; i < S; i++) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), raw = o => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, ...o }), tick0 = ms => new Promise(r => setTimeout(r, ms)), ss = u => u * u * (3 - 2 * u), v = new THREE.Vector3(), hex = c => new THREE.Vector3(c >> 16 & 255, c >> 8 & 255, c & 255).divideScalar(255);

export class Scenes {
  constructor({ style, camera, ctl, scenes, place = (x, y, z) => new THREE.Vector3(x, y, z), movers = () => [], tick, draw, go, hold, box = '#views', lift = .42 }) {
    Object.assign(this, { style, camera, ctl, scenes, place, movers, tick, draw, go, hold, lift });      // lift: fitWindow에 준 것과 같은 값
    this.on = false; this.phase = ''; this.wait = this.k = 0; this.boxes = []; this.old = []; this.panel = document.getElementById('panel');
    const css = document.createElement('style'); css.textContent = '@layer page{#panel .still{position:absolute;left:0;top:-40px}#panel .still:not([aria-pressed=true]){background:var(--panel)}#panel .still[aria-pressed=true]::after{content:" " attr(data-out)}@media(max-height:440px){body.still #panel>:not(:first-child){height:0;margin:0;padding:0;visibility:hidden}body.still #panel :is(.still,.hero-btn){visibility:visible}}}'; document.head.append(css);      // 단추는 조작판 위에 띄워 조작판의 높이를 바꾸지 않고, 낮은 화면에서는 그림을 보는 동안 조작판을 한 줄로 접는다. 접어도 떠 있는 단추는 남아, 눌러서 나가면 다시 펴진다
    const u = style.u, F = v => ({ value: v }); for (const k of ['uAt', 'uAtR', 'uMan', 'uManR', 'uSkyLow', 'uSkyMid', 'uSkyTop', 'uCloudLit', 'uCloudDim', 'uLit', 'uShade', 'uAirNear', 'uAirFar', 'uDeep']) u[k] = F(new THREE.Vector3()); for (const k of ['uSeaLit', 'uSeaDeep', 'uSunC', 'uSunDir', 'uHue']) u[k] = F(new THREE.Vector3()); u.uStreak = F(new THREE.Vector2()); u.uHz = F(0); u.uVP = F(new THREE.Matrix4()); u.uTurn = F(.22); u.uRatio = F(16 / 9); for (const k of ['uCliff', 'uGrass', 'uRoof', 'uTune', 'uLeaf', 'uFrame', 'uFit', 'uSea', 'uLeafTone', 'uRim', 'uDisc']) u[k] = F(new THREE.Vector4()); for (const k of ['uSunAt', 'uNear']) u[k] = F(new THREE.Vector2()); u.uShow = F(0);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, depthBuffer: false }); u.tScene = F(this.rt.textures[0]); u.tHigh = F(this.rt.textures[1]);
    const own = { uGrid: F(new THREE.Vector2()), uBrush: F(new THREE.Vector2()), uCells: F(new THREE.Vector4()), uLayer: F(new THREE.Vector4()), uThick: F(1), uN0: F(1) }; this.brush = new THREE.Mesh(strip(8), raw({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...u, ...own }, transparent: true, side: THREE.DoubleSide })); this.long = this.brush.geometry; this.short = strip(4);
    this.under = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)), raw({ vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position,1.); }', fragmentShader: BASE, uniforms: { tHalf: u.tHalf, uSize: F(new THREE.Vector2()) } })); this.brush.frustumCulled = this.under.frustumCulled = false;
    extend({ name: NAME, plan: ['sceneGrade', 'halfG', 'tensor', 'blurX', 'blurY', 'sceneLead', 'scenePaint', 'sceneEnd'], steps: { sceneGrade: [GRADE, 'tGr', 1, B8], sceneLead: [LEAD, 'tLead', 2, HF], scenePaint: { run: () => this.paint(), warm: () => this.warm() }, sceneEnd: [FINISH] } });
    for (const n in scenes) { const b = btn(box, named('view', n), () => this.on && this.name === n ? this.leave('button') : go(n), 'still', 'ui.scene'); b.dataset.v = n; say(b, 'ui.leave', null, 'data-out'); new ResizeObserver(() => document.querySelector('#panel').style.setProperty('--still', b.offsetWidth + 6 + 'px')).observe(b); }
    // 화면을 끌거나 휠을 돌리면 그 자리에서 보통 상태로 돌아온다. 누르기만 하면 그대로 둔다
    const el = ctl.domElement; let from = null; el.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { from = null; }); el.addEventListener('pointermove', e => { if (this.on && from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 4) this.leave('camera'); }); el.addEventListener('wheel', () => this.leave('camera'), { passive: true }); addEventListener('keydown', e => { if (e.key === 'Escape') this.leave('camera'); });
    style.picked = n => { if (n !== NAME) this.leave('style'); }; addEventListener('resize', () => { if (this.on && this.phase) { this.stand(); this.style.u.uShow.value = 1; this.phase = 'live'; this.draw(); } });
  }
  // 세로 화면이면 tall의 값으로 덮는다
  of(n) { const s = this.scenes[n]; return s && (innerWidth < innerHeight ? { ...s, ...s.tall } : s); }
  view(n) { const s = this.of(n); return s && [s.cam, s.to]; }
  // 구도는 ratio 비율의 화면에서 아래의 free만큼을 조작판이 가릴 때의 것이다. 화면이 더 좁거나 조작판이 더 크면, 옆이 잘리지 않고 구도가 모두 조작판 위에 들어가게 넓게 본다
  //   돌려주는 것: [화각, 그림의 가운데를 화면에서 위로 올릴 화소, 구도의 크기, 구도의 위 끝이 화면의 어디인지(위가 0)]
  fit() { const s = this.of(this.name), w = innerWidth, h = innerHeight, P = this.panel.offsetHeight / h, free = s.free ?? .126, k = Math.min(1, w / h / (s.ratio ?? 16 / 9), (1 - P) / (1 - free)), top = 1 - P - (1 - free) * k; return [Math.atan(Math.tan(s.fov * Math.PI / 360) / k) * 360 / Math.PI, (.5 - top - (.5 - this.lift * free) * k) * h, k, top]; }
  get fov() { return this.fit()[0]; }
  // 옮겨 가는 동안 화면을 올리는 정도도 서서히 바꾼다. fitWindow가 정한 것과 구도에 맞는 것의 사이
  shift(k) { this.k = k; const w = innerWidth, h = innerHeight, a = this.panel.offsetHeight * this.lift, b = this.fit()[1]; this.camera.setViewOffset(w, h, 0, a + (b - a) * k, w, h); }
  // 페이지의 go가 부른다. 지금의 화풍과 시각 따위를 적어 두고, 옮겨 가는 동안 셰이더를 준비한다
  enter(n, instant) {
    if (!this.on) { this.back = { style: this.style.want, hold: this.hold() }; this.style.set(RAW); } this.on = true; document.body.classList.add('still'); this.name = n; this.phase = ''; this.u = 0; this.k0 = this.k; this.from = instant ? this.of(n).hour : this.h; if (instant) this.u = 1; this.ready = false; const id = this.id = {}; this.style.prepare(NAME).then(() => { if (this.id === id) this.ready = true; });
  }
  // why: 무엇 때문에 나가는지. 'style', 'hour'는 방금 고른 것을 따르고 나머지는 앞의 상태로 되돌린다
  leave(why) {
    if (!this.on) return; this.on = false; document.body.classList.remove('still'); this.id = null; this.phase = ''; this.style.apply(RAW); if (why !== 'style') this.style.set(this.back.style); this.u = 0; this.k0 = this.k; this.from = this.h; if (why === 'hour') this.from = undefined; if (why === 'hour' || why === 'hero') this.shift(this.k0 = 0); this.back.hold(why); if (why !== 'view') markView('');
  }
  // 보일 시각. 켤 때는 장면의 시각으로, 끌 때는 페이지의 시각(hour)으로 가까운 쪽을 따라 옮겨 간다
  time(hour, dt) {
    if (!this.on && this.from === undefined) return this.h = hour; const to = this.on ? this.of(this.name).hour : hour, a = this.from ?? to; this.u = Math.min(1, this.u + dt / 2.2); const d = ((to - a) % 24 + 36) % 24 - 12; this.h = ((a + d * ss(this.u)) % 24 + 24) % 24; this.shift(this.k0 + (this.on - this.k0) * ss(this.u)); if (this.u >= 1) { this.h = to; if (!this.on) this.from = undefined; } return this.h;
  }
  // 카메라를 정한 자리에 정확히 세우고 장면의 값을 넣는다
  stand() {
    const s = this.of(this.name), c = this.camera, u = this.style.u, set = (k, a) => u[k].value.set(...a), at = (k, p) => u[k].value.copy(this.place(...p)), size = (k, p) => { const o = this.place(0, 0, 0); at(k, p); const r = u[k].value.sub(o); r.set(Math.abs(r.x), Math.abs(r.y), Math.abs(r.z)); };
    c.position.copy(this.place(...s.cam)); this.ctl.target.copy(this.place(...s.to)); c.lookAt(this.ctl.target); this.eye = c.position.clone(); this.aim = this.ctl.target.clone(); const [fov, , k, top] = this.fit(), b = c.aspect / (s.ratio ?? 16 / 9) / k; c.fov = fov; this.shift(1); c.updateProjectionMatrix(); c.updateMatrixWorld(); u.uFit.value.set(b, 1 / k, .5 - b * .5, 1 - (1 - top) / k);
    at('uAt', s.at); size('uAtR', s.atR); at('uMan', s.man); size('uManR', s.manR); ['uSkyLow', 'uSkyMid', 'uSkyTop'].forEach((k, i) => u[k].value.copy(hex(s.sky[i]))); u.uCloudLit.value.copy(hex(s.cloud[0])); u.uCloudDim.value.copy(hex(s.cloud[1])); u.uAirNear.value.copy(hex(s.air[0])); u.uAirFar.value.copy(hex(s.air[1])); u.uDeep.value.copy(hex(s.deep)); set('uSunAt', s.sun); set('uNear', s.near); set('uLit', s.lit); set('uShade', s.shade); set('uTune', s.tune); set('uLeaf', s.leaf); set('uFrame', s.frame); set('uSea', s.sea ?? [0, 0, 0, 0]); u.uSeaLit.value.copy(hex(s.seaLit ?? 0)); u.uSeaDeep.value.copy(hex(s.seaDeep ?? 0)); u.uSunC.value.copy(hex(s.sunC ?? 0xffffff)); set('uDisc', [...(s.disc ?? [0, 0, 0]), s.stone ?? 0]); set('uLeafTone', s.leafTone ?? [1.10, 1.02, .52, .62]); for (const [k, a] of [['uGrass', s.grass], ['uCliff', s.cliff], ['uRoof', s.roof]]) { const g = hex(a?.[0] ?? 0); set(k, [g.x, g.y, g.z, a?.[1] ?? 0]); } set('uHue', s.hue ?? [.62, 1, 1]); set('uStreak', s.streak ?? [1, 1]); u.uTurn.value = s.turn ?? .22; u.uRatio.value = s.ratio ?? 16 / 9; { const g = hex(s.rim?.[0] ?? 0); set('uRim', [g.x, g.y, g.z, s.rim?.[1] ?? 0]); const f = u.uFit.value, uv = (x, y) => [(x - f.z) / f.x, (y - f.w) / f.y], [sx, sy] = uv(...s.sun); u.uSunDir.value.set(sx * 2 - 1, sy * 2 - 1, .5).unproject(c).sub(c.position).normalize(); v.subVectors(this.aim, this.eye).setY(0).normalize().multiplyScalar(5000).add(c.position).project(c); u.uHz.value = (v.y * .5 + .5) * f.y + f.w; u.uVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); } this.coat = -1; this.wait = 9; this.tick(0);
  }
  // 주소로 연 첫 화면: 셰이더를 기다렸다가 다 그린 그림으로 시작한다
  async open() { await this.style.prepare(NAME); this.stand(); this.style.u.uShow.value = 1; this.phase = 'live'; this.style.apply(this.style.want = NAME); this.draw(); }
  // 옮겨 온 뒤의 화면을 맡는다. 붓질을 한 벌씩 쌓고(paint), 서서히 그림으로 바뀐 다음(show), 움직이는 것만 고친다(live)
  frame(dt, there) {
    if (!this.on) return false; const u = this.style.u, R = this.style.comp.renderer;
    if (!this.phase) { if (!there || !this.ready || this.u < 1) return false; this.stand(); this.phase = 'paint'; this.style.apply(this.style.want = NAME); u.uShow.value = 0; this.coat = 0; this.draw(); return true; }
    if (this.phase === 'paint') { this.lay([null], this.coat); if (++this.coat < COATS.length) return true; this.coat = -1; this.phase = 'show'; this.wait = 0; return true; }
    if (this.phase === 'show') { this.wait += dt; u.uShow.value = ss(Math.min(1, this.wait / .9)); this.style.draw(R, ['sceneEnd']); if (this.wait >= .9) { this.phase = 'live'; this.wait = 0; } return true; }
    this.wait += dt; if (this.wait < 1 / RATE - .004 || !this.movers().length) return true; this.tick(Math.min(.1, this.wait)); this.wait = 0; this.camera.position.copy(this.eye); this.ctl.target.copy(this.aim); this.camera.lookAt(this.aim); this.draw(); return true;      // 떼기 전의 작은 끌림은 되돌린다
  }
  // 그리는 차례(plan)의 붓질. 크기가 바뀌었거나 새로 세웠으면 모두, 아니면 움직인 곳만
  paint() {
    if (this.phase === 'paint') return; const { w, h } = this.style; if (this.coat < 0 && this.wait === 9 || this.rt.width !== w || this.rt.height !== h) { this.coat = -1; this.wait = 0; this.lay([null]); this.look(); return; }
    this.look(); const L = []; for (const b of [...this.boxes, ...this.old]) { const o = L.find(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]); if (o) { o[0] = Math.min(o[0], b[0]); o[1] = Math.min(o[1], b[1]); o[2] = Math.max(o[2], b[2]); o[3] = Math.max(o[3], b[3]); } else L.push([...b]); } if (L.length) this.lay(L);
  }
  // 움직이는 것 [x, y, z, 키]가 화면에서 차지하는 네모(왼쪽, 아래, 오른쪽, 위. 화소)
  look() {
    const { w, h, k } = this.style, c = this.camera; this.old = this.boxes; this.boxes = []; for (const [x, y, z, t] of this.movers()) { v.set(x, y, z).applyMatrix4(c.matrixWorldInverse); const d = -v.z; if (d < .5) continue; const s = c.projectionMatrix.elements[5] * h * .5 / d; v.applyMatrix4(c.projectionMatrix); const X = (v.x * .5 + .5) * w, Y = (v.y * .5 + .5) * h, m = 60 * k, r = t * .42 * s + m, b = [Math.max(0, Math.floor(X - r)), Math.max(0, Math.floor(Y - m)), Math.min(w, Math.ceil(X + r)), Math.min(h, Math.ceil(Y + t * 1.06 * s + m))]; if (b[2] > b[0] && b[3] > b[1]) this.boxes.push(b); }
  }
  // boxes의 네모마다 밑칠과 붓질을 다시 한다(null은 화면 전체). only: 한 벌만
  lay(boxes, only = -1) {
    const { style: { w, h, k: px, comp }, rt, brush, under } = this, R = comp.renderer, k = Math.sqrt(w * h / 1.44e6) / px, U = brush.material.uniforms, auto = R.autoClear, fine = px / Math.min(Math.max(px, 1), Math.max(1, Math.sqrt(w * h / 1.3e6))); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); under.material.uniforms.uSize.value.set(w, h); R.autoClear = false;
    for (const b of boxes) {
      rt.scissorTest = !!b; if (b) rt.scissor.set(b[0], b[1], b[2] - b[0], b[3] - b[1]); else rt.scissor.set(0, 0, w, h); R.setRenderTarget(rt); if (only <= 0) R.render(under, flat);
      COATS.forEach(([len, wid, gap, lod, need, stop, thick, vary], i) => {
        if (only >= 0 && only !== i) return; const nx = Math.round(w / px / gap / k), ny = Math.round(h / px / gap / k), e = len * k * px * .8, X = p => p / w * nx / 8, Y = p => p / h * ny / 8, x0 = b ? Math.max(0, Math.floor(X(b[0] - e))) : 0, y0 = b ? Math.max(0, Math.floor(Y(b[1] - e))) : 0, x1 = b ? Math.min(Math.ceil(nx / 8), Math.ceil(X(b[2] + e))) : Math.ceil(nx / 8), y1 = b ? Math.min(Math.ceil(ny / 8), Math.ceil(Y(b[3] + e))) : Math.ceil(ny / 8);
        U.uGrid.value.set(nx, ny); U.uCells.value.set(x0, y0, x1 - x0, y1 - y0); U.uBrush.value.set(len * k, wid * k); U.uLayer.value.set(Math.max(0, lod + Math.log2(k * fine)), need, stop, i); U.uThick.value = thick; U.uN0.value = vary; brush.geometry = i < 3 ? this.long : this.short; brush.geometry.instanceCount = (x1 - x0) * (y1 - y0) * 64; R.render(brush, flat);
      });
    } R.autoClear = auto;
  }
  async warm() { const R = this.style.comp.renderer, to = R.getRenderTarget(), L = [this.brush, this.under]; R.setRenderTarget(this.rt); for (const o of L) R.compile(o, flat); R.setRenderTarget(to); while (!L.every(o => [...(R.properties.get(o.material).programs?.values() ?? [])].every(p => p.isReady()))) await tick0(10); }
}
