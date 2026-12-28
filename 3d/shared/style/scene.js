import * as THREE from 'three';
import { btn, markView } from '../ui.js';
import { extend } from '../style.js';
import { B8, HF, PLACE } from './steps.js';
// 명장면: 한 시점에 맞추어 손으로 다듬은 유화. 단추를 누르면 그 자리와 시각으로 옮겨 가 그림이 되고, 화면을 움직이면 보통 상태로 돌아온다. 쓰는 페이지에서만 불러오므로 다른 페이지에는 실리지 않는다. 쓰는 법과 값의 뜻은 docs/shared/style.md의 '명장면'
//   const still = new Scenes({ style, camera, ctl, scenes: SCENES, place: P, movers, tick, draw, go, hold })
//   화면마다: apply에서 시각은 still.time(hour, dt), 그다음 if (still.frame(dt, 카메라가 다 옮겨 왔는지)) 이면 그 화면의 일은 끝났다
//   still.view(이름): 그 장면의 [카메라, 바라볼 곳], 없으면 undefined   still.on, still.fov: 켜져 있는지와 그때의 화각   still.leave(까닭): 보통 상태로
// 카메라가 멈춰 있으므로 붓질은 처음에 한 번만 다 하고, 그다음에는 움직이는 것(movers)의 둘레만 1초에 RATE번 다시 칠한다. 그 사이의 화면은 그리지 않는다
const NAME = '명장면', RATE = 15, RAW = '원래대로', LIFT = .42;      // LIFT: fitWindow가 조작판의 높이에서 화면을 올리는 몫
const GLOW = `uniform vec3 uAt,uAtR; uniform vec3 uMan,uManR; float pool(vec3 p){ vec3 d=(p-uAt)/uAtR; return 1.-smoothstep(.30,1.25,length(d)); } float folk(vec3 p){ vec3 h=(p-uMan)/uManR; return 1.-smoothstep(.75,1.,length(h)); }
float n2(vec2 p){ return textureLod(uN,p,0.).r; } float fbm(vec2 p){ return n2(p)*.5+n2(p*2.03+.37)*.27+n2(p*4.1+.71)*.15+n2(p*8.3+.13)*.08; }\n`;
const GRADE = `${PLACE}${GLOW}
uniform vec3 uSkyLow,uSkyMid,uSkyTop,uCloudLit,uCloudDim,uLit,uShade,uAirNear,uAirFar; uniform vec4 uTune,uLeaf; uniform vec3 uDeep; uniform vec4 uFit; uniform vec2 uSunAt,uNear;
vec2 vF;      // 구도를 정한 비율(16:9)의 화면으로 친 자리
vec3 sat(vec3 c, float k){ return max(mix(vec3(lum(c)),c,k),0.); }
vec3 heaven(vec3 d){ float el=clamp(d.y*1.9,0.,1.), near=exp(-3.2*length((vF-uSunAt)*vec2(1.,1.25))); vec3 c=mix(mix(uSkyLow,uSkyMid,smoothstep(.0,.38,el)),uSkyTop,smoothstep(.25,.95,el)); c=mix(c,uSkyLow*1.04,near*.75);
  // 비스듬히 흘러가는 큰 구름. 아래는 빛을 받아 밝고 위는 옅게 풀린다
  vec2 u=vec2(d.x/(d.y+.30),1./(d.y+.30))*vec2(.34,.62)+vec2(.18,.05); u+=.05*vec2(fbm(u*2.),fbm(u*2.+.4)); float a=fbm(u), b=fbm(u+vec2(-.045,.05)), k=smoothstep(uTune.x,uTune.x+.16,a), lit=clamp((a-b)*5.+.52+near*.5,0.,1.); vec3 cl=mix(uCloudDim,uCloudLit,lit); return mix(c,cl,k*.92); }
void main(){ vF=vU*uFit.xy+uFit.zw; vec4 q=place(); vec3 c=texture2D(tSrc,vU).rgb; float w=inv(vU); if(w<=0.){ gl_FragColor=vec4(heaven(q.xyz/1000.),0.); return; }
  float z=1./w, l=lum(c), f=pool(q.xyz), who=folk(q.xyz), wood=smoothstep(uNear.y,uNear.y*1.4,z);
  // 숲의 초록을 덜어 올리브와 황토로 모으고 군데군데 단풍을 넣는다
  // 가까운 것의 청록(옷)은 제 빛깔로 둔다
  float teal=smoothstep(.06,.14,c.g-c.r)*smoothstep(.0,.04,c.b-c.r)*smoothstep(uNear.x*.85,uNear.x*.7,z); vec3 cloth=vec3(c.r*1.1+.03,c.g*1.05,c.b*.72); float green=smoothstep(.0,.06,c.g-max(c.r,c.b)*.98)*(1.-smoothstep(.0,.05,c.b-c.r-.02)); float m=smoothstep(.56,.74,fbm(q.xz*.013+q.y*.021)); vec3 leaf=mix(vec3(.95,.38,.10),vec3(1.,.70,.22),smoothstep(.45,.70,fbm(q.zx*.03+.3))); c=mix(c,vec3(l)*vec3(1.10,1.02,.52),green*.62*(1.-teal)); c=mix(c,leaf*(l*1.9+.03),green*wood*m*.62); l=lum(c);
  // 빛과 그늘을 두 무리로 갈라, 그늘은 푸른 보랏빛으로 모으고 빛은 꿀빛으로 데운다
  float fire=smoothstep(.12,.34,c.r-max(c.g,c.b*1.2)); float key=smoothstep(uTune.y*.55,uTune.y*1.45,l); vec3 sh=pow(max(c,0.),vec3(.92))*uShade, li=pow(max(c,0.),vec3(.78))*uLit; c=mix(sh,li,key); c=sat(c,mix(1.12,1.34,f)); c=mix(c,c*vec3(1.22,1.16,.95)+vec3(.03,.012,0.),fire*smoothstep(uNear.x,uNear.x*1.5,z)); float blue=c.b-mix(c.r,max(c.r,c.g*.95),max(who,teal)); c=mix(c,vec3(lum(c))*vec3(.84,.92,1.12),smoothstep(.10,.32,blue)*.72);
  // 나뭇잎 사이로 비쳐 든 볕: 돌벽에 비스듬한 그늘을 얹어 빛이 계단으로 흐르게 한다
  float low=dot(vF-uLeaf.yz,vec2(-.55,-.835)), leaves=smoothstep(-.03,.11,low+(fbm(vec2((q.x-q.z)*.045,q.y*.07))-.5)*1.1)*smoothstep(-.115,-.085,low); c=mix(c,c*vec3(.60,.58,.80),leaves*uLeaf.x*smoothstep(.02,.10,c.r-c.b)*smoothstep(uNear.y*1.35,uNear.y*1.05,z)*smoothstep(uLeaf.w,uLeaf.w-2.5,q.y));
  c=mix(c,cloth*mix(vec3(.92,.90,.95),vec3(1.25,1.1,.9),f),teal);
  l=lum(c); float up=l*l*(3.-2.*l); c=sat(c*mix(1.,up/max(l,.001),mix(.60,.90,f)),1.16); c/=max(1.,max(c.r,max(c.g,c.b)));
  // 공기: 멀수록 옅고 해 쪽은 금빛으로 녹는다
  float side=exp(-2.4*length((vF-uSunAt)*vec2(1.,1.1))), far=1.-exp(-max(z-uNear.x*1.13,0.)/uTune.w); vec3 air=mix(uAirFar,uAirNear,clamp(side*1.7,0.,1.)); c=mix(c,air,far*mix(.34,.80,side));
  // 시선: 무대의 등불처럼 주인공만 밝히고 둘레와 앞쪽 바닥은 가라앉힌다
  float front=smoothstep(uNear.x,uNear.x*.47,z); c*=mix(.80,1.10,max(f,who)); c=mix(c,vec3(lum(c))*vec3(.80,.88,1.12),smoothstep(.02,.16,blue)*(1.-max(f*.6,who))*.95); c=mix(c,c*vec3(.94,.84,1.14),smoothstep(.42,.62,fbm(q.xy*.021+q.z*.017))*(1.-key*.4)*.8); c=mix(c,c*vec3(.58,.62,.86),front*.55*(1.-who));
  // 비껴드는 빛줄기
  vec2 r=vF-uSunAt-vec2(-.25,.35); float an=atan(r.y,r.x), ray=smoothstep(.42,.70,fbm(vec2(an*.42,.21)))*smoothstep(1.5,.2,length(r)); c=1.-(1.-clamp(c,0.,1.))*(1.-uAirNear*ray*uTune.z*smoothstep(uNear.x*.53,uNear.x*2.,z));
  gl_FragColor=vec4(mix(uDeep,vec3(1.),clamp(c,0.,1.)),1.); }`;
// xy: 붓의 방향, z: 자세한 정도, w: 무엇인지(0 하늘, 1 바닥, 2 벽, 3 지붕, 4 잎)
const LEAD = `${PLACE}${GLOW}
vec3 at(vec2 o){ vec2 u=vU+o*uR; return (uCW*vec4(spot(u,texture2D(tDepth,u).r),1.)).xyz; }
vec2 onto(vec3 p, vec3 t){ mat3 R=transpose(mat3(uCW)); vec3 a=R*(p-uCW[3].xyz), b=R*t; vec2 v=b.xy*-a.z+a.xy*b.z; return normalize(v+1e-6); }
void main(){ vec4 F=texture2D(tFlow,vU); float w=inv(vU); vec2 dir; float kind=0., m=F.w; for(int i=0;i<6;i++){ float a=float(i)*1.05; m=max(m,texture2D(tFlow,vU+vec2(cos(a),sin(a))*5.*uR).w*.8); }
  vec4 q=place(); if(w<=0.){ vec3 d=q.xyz/1000.; float a=.22+.9*(fbm(vU*vec2(.10,.16)+.2)-.5); dir=vec2(cos(a),sin(a)); }
  else { vec3 x=at(vec2(4,0))-at(vec2(-4,0)), y=at(vec2(0,4))-at(vec2(0,-4)), n=normalize(cross(x,y)+vec3(0.,1e-9,0.)); float bend=0.; for(int i=0;i<4;i++){ float a=float(i)*.785; vec2 o=vec2(cos(a),sin(a))*5.*uR; bend=max(bend,abs(2.*w-inv(vU+o)-inv(vU-o))/w); } float flatly=1.-smoothstep(.004,.02,bend);
    if(flatly<.35&&1./w>45.||flatly<.2){ kind=4.; float a=6.28*fbm(q.xz*.07+q.y*.05)*1.6; dir=vec2(cos(a),sin(a)); }
    else if(n.y>.72){ kind=1.; dir=onto(q.xyz,vec3(1.,0.,.12)); }
    else if(n.y<.30){ kind=2.; dir=onto(q.xyz,normalize(cross(n,vec3(0.,1.,0.)))); float a=.9*(fbm(q.xy*.05+q.z*.04)-.5)+.25; dir=vec2(dir.x*cos(a)-dir.y*sin(a),dir.x*sin(a)+dir.y*cos(a)); }
    else { kind=3.; dir=onto(q.xyz,normalize(vec3(0.,1.,0.)-n*n.y)); } }
  float e=smoothstep(.025,.09,F.w)*smoothstep(.25,.7,F.z)*(kind>3.5?.35:1.); vec2 t=F.xy; if(dot(t,dir)<0.) t=-t; dir=normalize(mix(dir,t,e)); gl_FragColor=vec4(dir,m,kind); }`;
// 붓질 하나하나의 자리와 길. 여덟 칸씩 묶어, 묶음 안의 차례(ph)를 먼저 돌고 묶음을 돈다. 그래서 화면의 한 귀퉁이만 다시 칠해도(uCells) 전체를 칠할 때와 겹치는 차례가 같다
const VERT = `precision highp float; precision highp int; in vec3 position; uniform sampler2D tLead,tHalf,tGr,tDepth,uN; uniform mat4 uPI,uCW; uniform vec2 uR,uGrid,uBrush,uNear; uniform ivec4 uCells; uniform vec4 uLayer; uniform vec3 uAt,uAtR,uMan,uManR; uniform float uN0;
out vec3 vC; out vec4 vP; flat out vec4 vS; 
float inv(vec2 u){ float d=textureLod(tDepth,u,0.).r; return d>.9999999?0.:max(uPI[2][3]*(d*2.-1.)+uPI[3][3],1e-7); }
vec3 where(vec2 u){ float d=textureLod(tDepth,u,0.).r; vec4 v=uPI*vec4(u*2.-1.,d*2.-1.,1.); return (uCW*vec4(v.xyz/v.w,1.)).xyz; }
vec3 rnd(uvec2 i){ uvec3 v=uvec3(i,uint(uLayer.w)*977u+13u)*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v&65535u)/65535.; }
const vec3 LW=vec3(.299,.587,.114);
void main(){ gl_Position=vec4(2.,2.,2.,1.); int nb=uCells.z*uCells.w, ph=(gl_InstanceID/nb)*37%64, b=gl_InstanceID%nb; ivec2 at=(uCells.xy+ivec2(b%uCells.z,b/uCells.z))*8+ivec2(ph%8,ph/8); if(at.x>=int(uGrid.x)||at.y>=int(uGrid.y)) return; uvec2 c=uvec2(at); vec3 r=rnd(c), h=rnd(c+7777u); vec2 u=(vec2(c)+.5+(r.xy-.5)*1.1)/uGrid; u=clamp(u,.001,.999);
  vec4 L=textureLod(tLead,u,0.); float w=inv(u), sky=w<=0.?1.:0., f=0., who=0.; if(sky<.5){ vec3 p=where(u); f=1.-smoothstep(.30,1.25,length((p-uAt)/uAtR)); who=1.-smoothstep(.75,1.,length((p-uMan)/uManR)); }
  // 자세한 곳과 주인공에만 가는 붓을 놓는다
  float fore=w>0.?smoothstep(uNear.x,uNear.x*.6,1./w)*step(1.5,L.w):0.; float want=L.z*mix(.55,1.5,max(max(f,who),fore*.9))*(L.w>3.5?.75:1.)*(sky>.5?.5:1.); if(uLayer.y>0.&&want<uLayer.y*(.7+.6*h.x)) return;
  float len=uBrush.x*(.75+.5*h.y)*(L.w>3.5?.62:1.)*mix(1.12,.85,f)*(sky>.5?1.7:1.), wid=uBrush.y*(.75+.5*h.z)*mix(1.12,.86,f)*(sky>.5?.9:1.)*(L.w>3.5?1.1:1.);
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
  constructor({ style, camera, ctl, scenes, place = (x, y, z) => new THREE.Vector3(x, y, z), movers = () => [], tick, draw, go, hold, box = '#views' }) {
    Object.assign(this, { style, camera, ctl, scenes, place, movers, tick, draw, go, hold }); this.on = false; this.phase = ''; this.wait = this.k = 0; this.boxes = []; this.old = []; this.panel = document.getElementById('panel');
    const css = document.createElement('style'); css.textContent = '@layer page{#panel .still{position:absolute;left:0;top:-40px}#panel .still:not([aria-pressed=true]){background:var(--panel)}#panel .still[aria-pressed=true]::after{content:" 나가기"}@media(max-height:440px){body.still #panel>:not(:first-child){height:0;margin:0;padding:0;visibility:hidden}body.still #panel :is(.still,.hero-btn){visibility:visible}}}'; document.head.append(css);      // 단추는 조작판 위에 띄워 조작판의 높이를 바꾸지 않고, 낮은 화면에서는 그림을 보는 동안 조작판을 한 줄로 접는다. 접어도 떠 있는 단추는 남아, 눌러서 나가면 다시 펴진다
    const u = style.u, F = v => ({ value: v }); for (const k of ['uAt', 'uAtR', 'uMan', 'uManR', 'uSkyLow', 'uSkyMid', 'uSkyTop', 'uCloudLit', 'uCloudDim', 'uLit', 'uShade', 'uAirNear', 'uAirFar', 'uDeep']) u[k] = F(new THREE.Vector3()); for (const k of ['uTune', 'uLeaf', 'uFrame', 'uFit']) u[k] = F(new THREE.Vector4()); for (const k of ['uSunAt', 'uNear']) u[k] = F(new THREE.Vector2()); u.uShow = F(0);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, depthBuffer: false }); u.tScene = F(this.rt.textures[0]); u.tHigh = F(this.rt.textures[1]);
    const own = { uGrid: F(new THREE.Vector2()), uBrush: F(new THREE.Vector2()), uCells: F(new THREE.Vector4()), uLayer: F(new THREE.Vector4()), uThick: F(1), uN0: F(1) }; this.brush = new THREE.Mesh(strip(8), raw({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...u, ...own }, transparent: true, side: THREE.DoubleSide })); this.long = this.brush.geometry; this.short = strip(4);
    this.under = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)), raw({ vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position,1.); }', fragmentShader: BASE, uniforms: { tHalf: u.tHalf, uSize: F(new THREE.Vector2()) } })); this.brush.frustumCulled = this.under.frustumCulled = false;
    extend({ name: NAME, plan: ['sceneGrade', 'halfG', 'tensor', 'blurX', 'blurY', 'sceneLead', 'scenePaint', 'sceneEnd'], steps: { sceneGrade: [GRADE, 'tGr', 1, B8], sceneLead: [LEAD, 'tLead', 2, HF], scenePaint: { run: () => this.paint(), warm: () => this.warm() }, sceneEnd: [FINISH] } });
    for (const n in scenes) btn(box, n, () => this.on && this.name === n ? this.leave('button') : go(n), 'still', '손으로 다듬은 한 장면을 유화로 봅니다. 다시 누르거나 화면을 움직이면 돌아옵니다').dataset.v = n;
    // 화면을 끌거나 휠을 돌리면 그 자리에서 보통 상태로 돌아온다. 누르기만 하면 그대로 둔다
    const el = ctl.domElement; let from = null; el.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { from = null; }); el.addEventListener('pointermove', e => { if (this.on && from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 4) this.leave('camera'); }); el.addEventListener('wheel', () => this.leave('camera'), { passive: true }); addEventListener('keydown', e => { if (e.key === 'Escape') this.leave('camera'); });
    style.picked = n => { if (n !== NAME) this.leave('style'); }; addEventListener('resize', () => { if (this.on && this.phase) { this.stand(); this.style.u.uShow.value = 1; this.phase = 'live'; this.draw(); } });
  }
  // 세로 화면이면 tall의 값으로 덮는다
  of(n) { const s = this.scenes[n]; return s && (innerWidth < innerHeight ? { ...s, ...s.tall } : s); }
  view(n) { const s = this.of(n); return s && [s.cam, s.to]; }
  // 구도는 ratio 비율의 화면에서 아래의 free만큼을 조작판이 가릴 때의 것이다. 화면이 더 좁거나 조작판이 더 크면, 옆이 잘리지 않고 구도가 모두 조작판 위에 들어가게 넓게 본다
  //   돌려주는 것: [화각, 그림의 가운데를 화면에서 위로 올릴 화소, 구도의 크기, 구도의 위 끝이 화면의 어디인지(위가 0)]
  fit() { const s = this.of(this.name), w = innerWidth, h = innerHeight, P = this.panel.offsetHeight / h, free = s.free ?? .126, k = Math.min(1, w / h / (s.ratio ?? 16 / 9), (1 - P) / (1 - free)), top = 1 - P - (1 - free) * k; return [Math.atan(Math.tan(s.fov * Math.PI / 360) / k) * 360 / Math.PI, (.5 - top - (.5 - LIFT * free) * k) * h, k, top]; }
  get fov() { return this.fit()[0]; }
  // 옮겨 가는 동안 화면을 올리는 정도도 서서히 바꾼다. fitWindow가 정한 것과 구도에 맞는 것의 사이
  shift(k) { this.k = k; const w = innerWidth, h = innerHeight, a = this.panel.offsetHeight * LIFT, b = this.fit()[1]; this.camera.setViewOffset(w, h, 0, a + (b - a) * k, w, h); }
  // 페이지의 go가 부른다. 지금의 화풍과 시각 따위를 적어 두고, 옮겨 가는 동안 셰이더를 준비한다
  enter(n, instant) {
    if (!this.on) { this.back = { style: this.style.want, hold: this.hold() }; this.style.set(RAW); } this.on = true; document.body.classList.add('still'); this.name = n; this.phase = ''; this.u = 0; this.k0 = this.k; this.from = instant ? this.of(n).hour : this.h; if (instant) this.u = 1; this.ready = false; const id = this.id = {}; this.style.prepare(NAME).then(() => { if (this.id === id) this.ready = true; });
  }
  // why: 무엇 때문에 나가는지. 'style', 'hour'는 방금 고른 것을 따르고 나머지는 앞의 상태로 되돌린다
  leave(why) {
    if (!this.on) return; this.on = false; document.body.classList.remove('still'); this.id = null; this.phase = ''; this.style.apply(RAW); if (why !== 'style') this.style.set(this.back.style); this.u = 0; this.k0 = this.k; this.from = this.h; if (why === 'hour') { this.from = undefined; this.shift(0); } this.back.hold(why); if (why !== 'view') markView('');
  }
  // 보일 시각. 켤 때는 장면의 시각으로, 끌 때는 페이지의 시각(hour)으로 가까운 쪽을 따라 옮겨 간다
  time(hour, dt) {
    if (!this.on && this.from === undefined) return this.h = hour; const to = this.on ? this.of(this.name).hour : hour, a = this.from ?? to; this.u = Math.min(1, this.u + dt / 2.2); const d = ((to - a) % 24 + 36) % 24 - 12; this.h = ((a + d * ss(this.u)) % 24 + 24) % 24; this.shift(this.k0 + (this.on - this.k0) * ss(this.u)); if (this.u >= 1) { this.h = to; if (!this.on) this.from = undefined; } return this.h;
  }
  // 카메라를 정한 자리에 정확히 세우고 장면의 값을 넣는다
  stand() {
    const s = this.of(this.name), c = this.camera, u = this.style.u, set = (k, a) => u[k].value.set(...a), at = (k, p) => u[k].value.copy(this.place(...p)), size = (k, p) => { const o = this.place(0, 0, 0); at(k, p); const r = u[k].value.sub(o); r.set(Math.abs(r.x), Math.abs(r.y), Math.abs(r.z)); };
    c.position.copy(this.place(...s.cam)); this.ctl.target.copy(this.place(...s.to)); c.lookAt(this.ctl.target); this.eye = c.position.clone(); this.aim = this.ctl.target.clone(); const [fov, , k, top] = this.fit(), b = c.aspect / (s.ratio ?? 16 / 9) / k; c.fov = fov; this.shift(1); c.updateProjectionMatrix(); c.updateMatrixWorld(); u.uFit.value.set(b, 1 / k, .5 - b * .5, 1 - (1 - top) / k);
    at('uAt', s.at); size('uAtR', s.atR); at('uMan', s.man); size('uManR', s.manR); ['uSkyLow', 'uSkyMid', 'uSkyTop'].forEach((k, i) => u[k].value.copy(hex(s.sky[i]))); u.uCloudLit.value.copy(hex(s.cloud[0])); u.uCloudDim.value.copy(hex(s.cloud[1])); u.uAirNear.value.copy(hex(s.air[0])); u.uAirFar.value.copy(hex(s.air[1])); u.uDeep.value.copy(hex(s.deep)); set('uSunAt', s.sun); set('uNear', s.near); set('uLit', s.lit); set('uShade', s.shade); set('uTune', s.tune); set('uLeaf', s.leaf); set('uFrame', s.frame); this.coat = -1; this.wait = 9; this.tick(0);
  }
  // 주소로 연 첫 화면: 셰이더를 기다렸다가 다 그린 그림으로 시작한다
  async open() { await this.style.prepare(NAME); this.stand(); this.style.u.uShow.value = 1; this.phase = 'live'; this.style.apply(this.style.want = NAME); this.draw(); }
  // 옮겨 온 뒤의 화면을 맡는다. 붓질을 한 벌씩 쌓고(paint), 서서히 그림으로 바뀐 다음(show), 움직이는 것만 고친다(live)
  frame(dt, there) {
    if (!this.on) return false; const u = this.style.u, R = this.style.comp.renderer;
    if (!this.phase) { if (!there || !this.ready || this.u < 1) return false; this.stand(); this.phase = 'paint'; this.style.apply(this.style.want = NAME); u.uShow.value = 0; this.coat = 0; this.draw(); return true; }
    if (this.phase === 'paint') { this.lay([null], this.coat); if (++this.coat < COATS.length) return true; this.coat = -1; this.phase = 'show'; this.wait = 0; return true; }
    if (this.phase === 'show') { this.wait += dt; u.uShow.value = ss(Math.min(1, this.wait / .9)); this.style.draw(R, ['sceneEnd']); if (this.wait >= .9) { this.phase = 'live'; this.wait = 0; } return true; }
    this.wait += dt; if (this.wait < 1 / RATE - .004) return true; this.tick(Math.min(.1, this.wait)); this.wait = 0; this.camera.position.copy(this.eye); this.ctl.target.copy(this.aim); this.camera.lookAt(this.aim); this.draw(); return true;      // 떼기 전의 작은 끌림은 되돌린다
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
