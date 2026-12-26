import * as THREE from 'three';
import { U, noise, light } from './look.js';
import { BALL } from './shape.js';
// 백자의 재질. 흰 흙 위에 얇은 유리층이 덮인 것으로 본다
//   빛은 유리 겉에서 또렷하게 한 번(clearcoat), 흙과 만나는 자리에서 흐리게 한 번 되비치고, 나머지는 흙 속으로 조금 스며들었다가 나온다(그늘의 경계가 부드럽고 따뜻해진다)
//   유약은 고인 곳(목, 굽 둘레, 흘러내린 끝)에서 두꺼워 옅은 푸른 기가 돌고, 모서리에서는 얇다
export const steps = () => ({ uWet: { value: 0 }, uBisque: { value: 1 }, uRaw: { value: 0 }, uMelt: { value: 1 }, uHeat: { value: 0 }, uTool: { value: 0 } });
export const state = S => ({ ...steps(), uCrack: { value: null }, uS: { value: S }, uCut: { value: new THREE.Vector4(0, 0, 1, 0) }, uCmp: { value: 0 }, uSoft: { value: 0 }, uIn: { value: 0 }, uTable: { value: 1 }, uLine: { value: 0 }, uFill: { value: new THREE.Vector3() }, uFront: { value: new THREE.Vector3() } });
const HELP = /* glsl */`float gPart, gGlaze, gPx, gThick; vec3 gNc;
#ifdef BAKED
uniform sampler2D uBakeA, uBakeB; uniform float uS0;
#define ROUGH bakeA.w
#else
#define ROUGH (.055+.05*vn(P*.6+30.)+.02*vn(P*7.))
#endif
bool part(float k){ return abs(gPart-k)<.5; }
// 흙과 유약 속의 티. 세제곱 칸마다 하나씩 두고 겉면에 걸린 것만 보인다. x: 가운데까지의 거리(cm), y: 크기, z: 난수
vec3 spots(vec3 P,float c,float r,float seed){ vec3 q=P/c, i=floor(q); float h=h13(i+seed), rr=r*(.35+.65*h13(i+seed+5.)); vec3 o=(vec3(h13(i+seed+11.),h13(i+seed+17.),h13(i+seed+23.))-.5)*(1.-2.*r/c)+.5; return vec3(length((q-i-o)*c),rr,h); }
float pins(vec3 P){ float h=0.; if(gPx<.05){ float f=smoothstep(.05,.02,gPx); vec3 a1=spots(P,.50,.040,1.); if(a1.z<.80) h-=smoothstep(a1.y*1.25,a1.y*.35,a1.x)*a1.y*5.5*f*uMelt; vec3 a2=spots(P+3.,1.9,.105,40.); if(a2.z<.5) h+=(smoothstep(a2.y*1.6,0.,a2.x)*.10-smoothstep(.022,.010,a2.x)*.12*step(.25,a2.z))*f; } return h; }
// 겉면의 높이(mm)
float relief(vec3 P,float s,float a){
  float h=0., in0=step(gPart,.5), up=1.-in0; float low=smoothstep(14.,34.,s);
  h+=(vn(vec3(a*1.1,s*1.9,3.))-.5)*mix(.060,.40,in0)+(vn(vec3(a*2.3+4.,s*5.1,7.))-.5)*mix(.020,.11,in0);                 // 물레 자국
  h+=(vn(P*.34+3.)-.5)*.42+(vn(P*.82+9.)-.5)*.10;                                                                           // 손으로 다듬은 자국
  h+=(vn(P*4.6)-.5)*.0085*uMelt;                                                                                             // 귤껍질처럼 자잘하게 우는 유약
  float rn=vn(vec3(P.x*.75,P.y*.055,P.z*.75)+5.)*.65+vn(vec3(P.x*1.9,P.y*.09,P.z*1.9)+2.)*.35, end=mix(43.,50.5,vn(vec3(a*3.,1.,8.))); h+=smoothstep(.50,.80,rn)*.16*low*uMelt*up*(1.+1.6*exp(-pow((s-end)/1.5,2.)))*smoothstep(end+1.8,end-.4,s);      // 흘러내린 유약
  h+=pins(P);          // 바늘구멍과 유약 밑의 모래알
  float raw=1.-uMelt; if(raw>0.) h+=raw*((vn(vec3(a*2.,s*22.,1.))-.5)*.10+(vn(P*21.)-.5)*.09+uTool*(vn(vec3(a*7.,s*3.1,4.))-.5)*.7);
  return h; }
`;
// 이음매가 드러난 정도와 골의 넓이(shape.js의 seamK, seamW)
const SEAM = /* glsl */`float seamK(float a){ return smoothstep(-.30,.80,.50*sin(2.*a+4.1)+.35*sin(3.*a+.4)+.30*sin(7.*a+.4)+.16*sin(13.*a+1.)); } float seamW(float a){ return 1.05+.30*sin(4.*a+2.6)+.20*sin(11.*a); }
`;
// 유약의 두께(mm)
const THICK = /* glsl */`  float big=fb(P*.13+3.), mid=vn(P*.55+11.), end=mix(43.,50.5,vn(vec3(a*3.,1.,8.))), low=smoothstep(14.,34.,s); float rn=vn(vec3(P.x*.75,P.y*.055,P.z*.75)+5.)*.65+vn(vec3(P.x*1.9,P.y*.09,P.z*1.9)+2.)*.35, run=smoothstep(.50,.80,rn)*low*(1.+1.6*exp(-pow((s-end)/1.5,2.)))*smoothstep(end+1.8,end-.4,s);
  float T=.30*(1.+(big-.5)*1.3+(mid-.5)*.5)+run*.24; if(up>.5){ T+=.62*exp(-pow((s-2.35)/.42,2.)); T+=.50*exp(-pow((s-(uS-9.1))/.55,2.))*(.6+.8*mid); T*=mix(.36,1.,smoothstep(.0,.55,abs(s))); float jk=seamK(a), jw=.30*seamW(a); T*=mix(1.,.62,jk*exp(-pow((vX.x-.05)/jw,2.))); T+=.13*jk*(.5+mid)*exp(-pow((vX.x+.42)/jw,2.)); } else T*=.75; gThick=T;
`;
// 흙빛의 얼룩: 잿빛과 우윳빛, 안에서 배어 나온 누런 자리. 가운데는 옅고 물이 멈춘 가장자리가 짙다
const TONE = /* glsl */`body*=mix(vec3(.972,.988,1.004),vec3(1.010,.997,.970),smoothstep(.32,.68,big)); body*=1.-.055*smoothstep(.45,.75,fb(P*.31+20.)); if(up<.5) body*=vec3(.93,.915,.88);
  // 안에서 배어 나온 누런 얼룩: 가운데는 옅고 물이 멈춘 가장자리가 짙다
  float st=0., rim=0.; if(up>.5){ vec4 C[3]; C[0]=vec4(10.5,11.,12.5,7.); C[1]=vec4(-10.,14.,-15.,6.); C[2]=vec4(-13.5,34.,7.5,3.8); for(int i=0;i<3;i++){ float d=length((P-C[i].xyz)*vec3(1.,.72,1.))-C[i].w+(fb(P*.27+float(i)*5.)-.5)*9.+(vn(P*1.7)-.5)*1.1; float k=i==2?.55:1.; st=max(st,smoothstep(.8,-3.5,d)*k); rim=max(rim,smoothstep(.55,.05,abs(d+.25))*k); } } else { st=smoothstep(18.,2.,P.y+(big-.5)*22.)*.8; }
  body=mix(body,body*vec3(.955,.875,.715),clamp(st*.62+rim*.20,0.,1.));
`;
export function porcelain(u, { cap = false, ...opt } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .5, metalness: 0, clearcoat: 1, clearcoatRoughness: .07, ior: 1.5, ...opt });
  const baked = !!u.uBakeA; if (baked) m.defines.BAKED = 1; m.customProgramCacheKey = () => 'porcelain' + cap + baked; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC; attribute vec2 aX; varying vec3 vC, vLP, vWP, vTa, vNl; varying vec2 vX;').replace('#include <project_vertex>', '#include <project_vertex>\n vC=aC; vX=aX; vNl=objectNormal; vLP=position*100.; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vTa=normalMatrix*vec3(-sin(aC.x),0.,cos(aC.x));')
      .replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias', 'shadowWorldNormal * (aC.z>.5&&aC.y>1.5?.020:.008)'));        // 그늘의 경계에서 빛이 스며 나올 자리를 남긴다
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vC, vLP, vWP, vTa, vNl; varying vec2 vX; uniform float uWet,uBisque,uRaw,uMelt,uHeat,uTool,uS,uCmp,uSoft,uIn,uTable,uLine; uniform vec4 uCut; uniform vec3 uFill, uFront; uniform sampler2D uCrack; ${noise}${light}
${HELP}${SEAM}vec3 heat(float t){ return vec3(smoothstep(.05,.70,t)*1.55,pow(max(t-.22,0.),1.5)*1.55,pow(max(t-.52,0.),1.8)*1.5); }
`).replace('#include <map_fragment>', cap ? /* glsl */`
  gPart=9.; gGlaze=0.; float ao0=1.; gPx=length(fwidth(vLP)); vec3 P=vLP; float ed=vC.x, el=vX.x;                               // 자른 면: 흙의 속살. 가장자리에 유약 한 겹
  float gr=vn(P*22.)*.6+vn(P*55.)*.4; vec3 col=vec3(.760,.735,.680)*(.93+.12*gr); vec3 po=spots(P,.34,.045,3.); col*=1.-.62*smoothstep(po.y*1.1,po.y*.5,po.x)*step(po.z,.6); po=spots(P+7.,.9,.10,9.); col=mix(col,vec3(.46,.34,.22),smoothstep(po.y,po.y*.4,po.x)*step(po.z,.22)*.55);
  float jo=abs(el+.12+(vn(vec3(P.xz*2.,1.))-.5)*.35); col=mix(col,vec3(.44,.34,.24),smoothstep(.055,.012,jo)*.62*vC.z); col=mix(col,col*vec3(.94,.90,.84),smoothstep(1.3,.2,jo)*.35*vC.z);
  float gl=smoothstep(.040+gPx*.5,.040-gPx*.5,ed)*step(.5,vC.y); col=mix(col,vec3(.62,.70,.68),gl*.8); diffuseColor.rgb=mix(col,mix(vec3(.40,.37,.32),vec3(.24,.21,.175),uWet),(1.-uBisque)*(1.-uMelt)); float AO=mix(.62,1.,smoothstep(0.,.10,P.y*.1+.0)); vec3 V=normalize(vViewPosition);` : /* glsl */`
  gPart=floor(vC.z+.5); if(uCut.w>.5&&dot(vLP,uCut.xyz)>0.) discard;
  vec3 P=vLP; float a=vC.x, s=vC.y, ao0=clamp(vX.y,.05,1.), AO=gPart<1.5?mix(ao0,max(ao0,.66),uIn):ao0; gPx=length(fwidth(vLP)); bool face0=gl_FrontFacing; vec3 V=normalize(vViewPosition); float up=step(.5,gPart);
  // 유약의 두께(mm)
#ifndef BAKED
${THICK}#else
  float T, rn=.5; vec2 bt=vec2(a/6.2831853,clamp((s-uS0)/(uS-uS0),.006,.994)); vec4 bakeA=texture(uBakeA,bt), bakeB=texture(uBakeB,bt); T=bakeA.z; gThick=T;
#endif
  // 유약이 없는 곳: 땅에 닿는 굽 바닥. 군데군데 모래가 붙어 있다
  float edge=gPart<2.5?0.:(vn(vec3(a*8.,s*.8,2.))-.5)*.36+(vn(P*3.7)-.5)*.16, bare=0.; if(gPart>2.5&&gPart<3.5) bare=smoothstep(uS-7.15,uS-6.98,s+edge); else if(part(4.)) bare=1.; else if(part(5.)) bare=smoothstep(uS-5.72,uS-5.95,s+edge*.8);
  float sk=gPart<2.5?0.:smoothstep(.70,.76,vn(vec3(a*6.,s*1.3,5.)))*smoothstep(uS-8.4,uS-7.6,s)*step(2.5,gPart)*step(gPart,3.5); bare=max(bare,sk); gGlaze=(1.-bare);
  // 흰 흙. 잿빛, 우윳빛으로 자리마다 조금씩 다르다
  float gr=vn(P*31.)*.55+vn(P*73.)*.45; vec3 body=vec3(.890,.872,.832)*(.975+.05*gr); 
#ifndef BAKED
  ${TONE}
#else
  body*=bakeB.rgb;
#endif
  // 티: 쇳가루가 녹은 갈색 점, 옅게 번진 점
  if(gPx<.09){ float f=smoothstep(.09,.03,gPx); vec3 k=spots(P+1.,1.05,.034,60.); if(k.z<.42){ body=mix(body,vec3(.15,.085,.045),smoothstep(k.y+gPx*.5,k.y*.35,k.x)*.85*f); body=mix(body,body*vec3(.86,.72,.52),smoothstep(k.y*4.5,k.y,k.x)*.30*f); } k=spots(P+9.,4.2,.13,80.); if(k.z<.5) body=mix(body,vec3(.40,.29,.17),smoothstep(k.y,k.y*.1,k.x)*.42); }
  // 잔금. 유약의 얇은 켜 속에 있어 비스듬히 보면 조금 밀려 보인다
  vec3 Ng=normalize(vNormal)*(face0?1.:-1.), Ta=normalize(vTa), Bt=normalize(cross(Ng,Ta)); float cr=0.;
  if(up>.5&&gPart<3.5){ float R=max(5.,length(P.xz)); vec2 uv=vec2(a/6.2831853,s/uS); vec4 ck=textureGrad(uCrack,uv,dFdx(uv),dFdy(uv)); float d=ck.r*.16-.012, w=gPx*.8+.0020; cr=clamp(.5-d/w,0.,1.)*mix(1.,.35,smoothstep(.02,.09,gPx)); body=mix(body,mix(body*.80,vec3(.36,.25,.14),ck.g),cr*uMelt*.92); body=mix(body,body*vec3(.93,.86,.74),smoothstep(.16,.0,ck.r*.16)*ck.g*.38*uMelt); }
  // 유리층을 두 번 지난 빛
  float cv=clamp(dot(V,Ng),.08,1.), cs=sqrt(1.-(1.-cv*cv)/2.25), path=T*(1./cs+1.15); vec3 fin=body*exp(-vec3(.066,.040,.054)*path)+vec3(.010,.013,.013)*(1.-exp(-.8*path));
  // 굽 바닥의 맨흙과 모래
  if(bare>0.){ vec3 c0=mix(vec3(.66,.565,.44),vec3(.57,.41,.26),smoothstep(.35,.7,fb(P*1.1+4.)))*(.86+.24*gr); float sd=smoothstep(.60,.72,vn(P*13.)*.7+vn(P*29.)*.3)*smoothstep(.35,.6,vn(P*.9+2.)); vec3 gc=mix(vec3(.80,.76,.68),vec3(.50,.40,.29),step(.55,h13(floor(P*15.)))); c0=mix(c0,gc,sd*.8); fin=mix(fin,c0,bare); fin=mix(fin,fin*vec3(.95,.78,.55),.6*bare*(1.-bare)*2.); }
  // 굽기 전의 모습: 젖은 흙 → 마른 흙 → 초벌 → 잿물을 입힌 앙금
  float raw=1.-uMelt; if(raw>0.){ vec3 cl=mix(mix(vec3(.485,.455,.395),vec3(.275,.245,.205),uWet),vec3(.66,.575,.475),uBisque)*(.93+.14*gr); cl*=1.+.10*(vn(vec3(a*2.,s*22.,1.))-.5); float lv=uS-s+(vn(vec3(a*4.,1.,1.))-.5)*1.2, dip=uRaw>0.?smoothstep(uS*uRaw+.25,uS*uRaw-.15,up>.5?s-(vn(vec3(a*4.,1.,1.))-.5)*1.4:0.):0.; cl=mix(cl,vec3(.655,.650,.600)*(.93+.12*vn(P*9.)+.05*rn),dip*.93*(1.-smoothstep(3.5,4.,gPart)*step(gPart,4.5))); fin=mix(cl,fin,uMelt); gGlaze*=uMelt; gGlaze=max(gGlaze,uWet*.55*(1.-uBisque)); }
  // 완전한 구와 견주기. 바깥으로 나온 곳은 붉은 쪽, 안으로 들어간 곳은 푸른 쪽
  float cmpLine=0.; if(uCmp>0.&&gPart>1.5&&gPart<2.5){ float d=length(P-vec3(${BALL.c.map(v => v.toFixed(4)).join()}))-${BALL.R.toFixed(1)}; vec3 c=d>0.?mix(vec3(.80,.78,.72),vec3(.95,.36,.13),pow(smoothstep(0.,.30,d),.7)):mix(vec3(.80,.78,.72),vec3(.020,.115,.40),pow(smoothstep(0.,1.25,-d),.85)); float q=d/.2, w=max(fwidth(q),1e-4); cmpLine=(1.-smoothstep(.6,1.5,abs(fract(q+.5)-.5)/w))*(abs(d)<.1?0.:.34)+(1.-smoothstep(1.,2.2,abs(d)/fwidth(d)))*.45; c=mix(c,c*.35,clamp(cmpLine,0.,1.)); fin=mix(fin,c,uCmp); }
  diffuseColor.rgb=fin;`)
      .replace('#include <roughnessmap_fragment>', cap ? 'float roughnessFactor=.82;' : 'float roughnessFactor=mix(.86,.46,gGlaze);').replace('#include <normal_fragment_maps>', cap ? 'gNc=normal;' : /* glsl */`{ float e=clamp(gPx*.8,.006,.12), R=max(2.,length(P.xz)); vec3 Tl=vec3(-sin(a),0.,cos(a)), Bl=normalize(cross(normalize(vNl),Tl));
#ifndef BAKED
   float h0=relief(P,s,a);
   vec2 gd=vec2(relief(P+Tl*e,s,a+e/R)-h0,relief(P+Bl*e,s+e,a)-h0)/e*.1;
#else
   vec2 gd=bakeA.xy; if(gPx<.05){ float h1=pins(P); gd+=vec2(pins(P+Tl*e)-h1,pins(P+Bl*e)-h1)/e*.1; }
#endif
   vec3 g3=Ta*gd.x+Bt*gd.y; gNc=normalize(Ng-g3); normal=normalize(Ng-g3*mix(1.,.45,uMelt)); }`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=gNc;').replace('#include <clearcoat_normal_fragment_maps>', '')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat=gGlaze*mix(1.,.35,uCmp); material.specularF90*=.6;' + (cap ? 'material.clearcoat=0.;' : 'material.clearcoatRoughness=max(material.clearcoatRoughness,mix(.45,ROUGH,uMelt));'))
      .replace('#include <lights_physical_pars_fragment>', /* glsl */`#include <lights_physical_pars_fragment>
void RE_Soft(const in IncidentLight L,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial M,inout ReflectedLight o){ RE_Direct_Physical(L,gp,gn,gv,gc,M,o); float d=dot(gn,L.direction); vec3 w=(vec3(.138,.118,.104)*gGlaze+uSoft)*uMelt; vec3 k=pow(clamp((d+w)/(1.+w),0.,1.),vec3(1.35)); o.directDiffuse+=max(k-clamp(d,0.,1.),0.)*L.color*BRDF_Lambert(M.diffuseContribution)*(gPart<.5?0.:1.); }
#undef RE_Direct
#define RE_Direct RE_Soft`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color*=gobo(vWP);'))
      .replace('#include <aomap_fragment>', /* glsl */`{ vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz); float ao=AO; if(uTable>0.&&gPart>.5) ao*=mix(1.,mix(.56,1.,smoothstep(0.,.15,vWP.y))*mix(1.,.72,smoothstep(.2,-.8,Nw.y)),uTable); vec3 al=material.diffuseContribution; vec3 mb=pow(vec3(ao),1.-.35*al);
   reflectedLight.indirectDiffuse+=(uFill*(.62+.38*Nw.y)+uFront*max(.25+.75*Nw.z,0.)+(uIn+(gPart<1.5?2.8*smoothstep(1.,.45,ao0):0.))*vec3(.075,.074,.070))*al; reflectedLight.indirectDiffuse*=mb; reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=mix(1.,AO,gPart<.5?.0:.35); clearcoatSpecularIndirect*=1.25*mix(1.,ao,.85)*(gPart<.5?ao:1.); }`)
      .replace('#include <emissivemap_fragment>', `if(uHeat>0.){ float n=fb(P*.4+vec3(0.,-uT*.5,0.)); totalEmissiveRadiance+=heat(clamp(uHeat*(.93+.14*n)+(20.-P.y)*.0016,0.,1.))*(.72+.34*clamp(dot(normal,normalize(vViewPosition)),0.,1.)); }${cap ? 'totalEmissiveRadiance+=col*vec3(.30,.285,.26);' : ''}`);
  }; return m;
}

// 천천히 변하는 것(겉면의 기울기, 유약의 두께와 거칠기, 얼룩)은 처음에 한 번만 셈해 그림 두 장에 담는다. 가로는 둘레의 각, 세로는 속 바닥에서 굽 바닥까지 윤곽선을 따라 잰 길이
export function bake(renderer, g, S, S0, u, size = 2048) {
  const rt = new THREE.WebGLRenderTarget(size, size, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); for (const t of rt.textures) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; }
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { uS0: { value: S0 }, uS: { value: S }, uMelt: { value: 1 }, uTool: { value: 0 } }, vertexShader: 'in vec3 aC; in vec2 aX; out vec3 vC, vLP, vNl; out vec2 vX; uniform float uS, uS0; void main(){ vC=aC; vX=aX; vLP=position*100.; vNl=normal; gl_Position=vec4(aC.x/3.14159265-1.,(aC.y-uS0)/(uS-uS0)*2.-1.,0.,1.); }',
    fragmentShader: `layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; in vec3 vC, vLP, vNl; in vec2 vX; uniform float uS, uMelt, uTool; ${noise} bool part(float k){ return false; } ${HELP.replace('bool part(float k){ return abs(gPart-k)<.5; }', '').replace(/#ifdef BAKED[\s\S]*?#endif/, '')}${SEAM}
void main(){ gPart=floor(vC.z+.5); gPx=1.; vec3 P=vLP; float a=vC.x, s=vC.y, up=step(.5,gPart); ${THICK} vec3 body=vec3(1.); ${TONE}
  float e=.05, R=max(2.,length(P.xz)), h0=relief(P,s,a); vec3 Tl=vec3(-sin(a),0.,cos(a)), Bl=normalize(cross(normalize(vNl),Tl)); oA=vec4(vec2(relief(P+Tl*e,s,a+e/R)-h0,relief(P+Bl*e,s+e,a)-h0)/e*.1,T,.055+.05*vn(P*.6+30.)+.02*vn(P*7.)); oB=vec4(body,1.); }` });
  const sc = new THREE.Scene(), o = new THREE.Mesh(g, m), c = new THREE.Color(), al = renderer.getClearAlpha(); renderer.getClearColor(c); o.frustumCulled = false; sc.add(o); const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(sc, new THREE.Camera()); renderer.setRenderTarget(old); renderer.setClearColor(c, al); m.dispose(); [u.uBakeA.value, u.uBakeB.value] = rt.textures; return rt;
}
