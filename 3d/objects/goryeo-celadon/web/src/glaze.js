import * as THREE from 'three';
// 흙과 유약의 재질. 상감이 없는 도자기에도 쓸 수 있다: glaze({ pattern: '' })로 부르면 무늬 없이 흙, 유약, 잔금만 남는다
// 유약은 흙 위에 덮인 얇은 유리로 본다. 빛이 비스듬히 지날수록, 오목한 곳에 고여 두꺼울수록 빛깔이 짙다. 무늬는 유약 밑에 있어 보는 쪽에 따라 조금 밀려 보인다
// 노이즈는 64칸마다 되풀이되는 입체 그림에서 한 번 읽는다. 화소마다 수십 번 쓰므로 그때그때 계산하면 무겁다. noiseGLSL을 쓰는 재질에는 uNoise를 함께 넣는다
export const NOISE = (() => {
  const n = 64, d = new Uint16Array(n ** 3), t = new THREE.Data3DTexture(d, n, n, n); let s = 0x9e3779b9; for (let i = 0; i < d.length; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; let x = Math.imul(s ^ s >>> 12, 0x297a2d39); d[i] = THREE.DataUtils.toHalfFloat(((x ^ x >>> 15) >>> 0) / 4294967296); }
  t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return { uNoise: { value: t } };
})();
export const noiseGLSL = /* glsl */`
uniform highp sampler3D uNoise;
float h13(vec3 p){ uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec3 p){ vec3 i=floor(p), f=p-i; return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)*(1./64.),0.).r; }
float fb(vec3 p){ return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+19.)*.15+vn(p*8.3+31.)*.08; }
`;
// 유약의 빛깔. absorb: 1mm를 지날 때 빨강, 초록, 파랑이 줄어드는 정도, haze: 속의 잔 기포가 흩뜨리는 빛
export const CELADON = { uAbsorb: { value: new THREE.Vector3(1.46, .90, .98) }, uHaze: { value: new THREE.Color(.215, .255, .235) }, uThick: { value: .34 }, uPool: { value: 1. }, uCrack: { value: 1 }, uBubble: { value: 1 } };
// 만드는 과정. 모두 0~1. 다 구운 모습이 기본값이다
export const steps = () => ({ uCarve: { value: 1 }, uFill: { value: 1 }, uScrape: { value: 1 }, uBisque: { value: 1 }, uDip: { value: 1 }, uMelt: { value: 1 }, uCool: { value: 1 }, uHeat: { value: 0 }, uWet: { value: 0 }, uRib: { value: 0 } });
// 창이나 등잔처럼 넓이가 있는 빛이 유약에 비친 모습. 면마다 가운데(월드), 반쪽 가로, 반쪽 세로, 빛깔과 살의 수
export const AREAS = 3;
export const areas = () => ({ uAC: { value: Array.from({ length: AREAS }, () => new THREE.Vector3()) }, uAU: { value: Array.from({ length: AREAS }, () => new THREE.Vector3(1, 0, 0)) }, uAV: { value: Array.from({ length: AREAS }, () => new THREE.Vector3(0, 1, 0)) }, uAE: { value: Array.from({ length: AREAS }, () => new THREE.Vector3()) }, uAG: { value: Array.from({ length: AREAS }, () => new THREE.Vector4(0, 0, 0, .02)) } });
const areaGLSL = /* glsl */`
uniform vec3 uAC[${AREAS}], uAU[${AREAS}], uAV[${AREAS}], uAE[${AREAS}]; uniform vec4 uAG[${AREAS}];
float edge(float x,float w){ float k=1.6/max(w,1e-4); return .5*(tanh(clamp((1.-x)*k,-9.,9.))+tanh(clamp((1.+x)*k,-9.,9.))); }
// g: 창살의 가로 칸 수, 세로 칸 수, 살의 굵기, 가장자리의 부드러움
// 또렷한 비침과 넓게 번진 비침을 함께 구한다
void areaGlow(vec3 P,vec3 R,vec2 blur,out vec3 sharp,out vec3 wide){ sharp=wide=vec3(0.); for(int i=0;i<${AREAS};i++){ if(uAE[i].x+uAE[i].y+uAE[i].z<=0.) continue; vec3 n=normalize(cross(uAU[i],uAV[i])); float d=dot(R,n), t=dot(uAC[i]-P,n)/(abs(d)<1e-4?1e-4:d); if(t<=0.) continue; vec3 h=P+R*t-uAC[i]; float lu=dot(uAU[i],uAU[i]), lv=dot(uAV[i],uAV[i]); vec2 q=vec2(dot(h,uAU[i])/lu,dot(h,uAV[i])/lv), il=1./sqrt(vec2(lu,lv)), w=blur.y*t*il+uAG[i].w, o=abs(q)-1.; if(max(o.x/w.x,o.y/w.y)>4.) continue; wide+=uAE[i]*edge(q.x,w.x)*edge(q.y,w.y)/(1.+blur.y*4.); w=blur.x*t*il+uAG[i].w; if(max(o.x/w.x,o.y/w.y)>4.) continue; float m=edge(q.x,w.x)*edge(q.y,w.y)/(1.+blur.x*4.);
  if(uAG[i].x>0.){ vec2 k=(q*.5+.5)*uAG[i].xy, b=abs(fract(k)-.5), z=w*uAG[i].xy*.5; m*=mix(1.,smoothstep(.5-uAG[i].z+z.x*.0,.5-uAG[i].z-z.x,b.x)*smoothstep(.5-uAG[i].z,.5-uAG[i].z-z.y,b.y),clamp(1.4-z.x*2.2,0.,1.)); }
  sharp+=uAE[i]*m; } }`;

// mode: 'pot' 병, 'sheet' 펼친 그림. field: 무늬 코드(inlay.js), U: 셰이더 값, opt: three 재질 값
export function glazeMaterial(U, field, { sheet = false, slab = false, pattern = true, ...opt } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .4, metalness: 0, clearcoat: sheet ? 0 : 1, clearcoatRoughness: .09, ior: 1.5, ...opt });
  m.customProgramCacheKey = () => 'glaze' + sheet + slab + pattern; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, NOISE, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTS; varying vec3 vTS, vTan, vWP, vLP;').replace('#include <project_vertex>', `#include <project_vertex>
      vTS=aTS; vTan=normalMatrix*${sheet || slab ? 'vec3(1.,0.,0.)' : 'vec3(cos(aTS.x),0.,-sin(aTS.x))'}; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vLP=position*100.;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTS, vTan, vWP, vLP; uniform vec3 uAbsorb, uHaze; uniform float uThick, uPool, uCrack, uBubble, uCarve, uFill, uScrape, uBisque, uDip, uMelt, uCool, uHeat, uWet, uRib, uDim, uOpen; uniform vec2 uCut; uniform mat4 uCam;
${noiseGLSL}${field}${areaGLSL}
// 속의 잔 기포. 깊이마다 한 켜씩, 보는 쪽에 따라 다르게 밀린다. dens: 기포가 몰린 정도
vec2 bubbles(vec2 cm,vec2 slip,float t,float px,float dens){ vec2 s=vec2(0.); for(int l=0;l<3;l++){ float k=float(l), c=.0095+.0075*k, fade=smoothstep(.45,.12,px/c); if(fade<=0.) continue; vec2 p=(cm+slip*(.25+.3*k))/c, i=floor(p); float q=h13(vec3(i,3.+k)); if(q>dens) continue; vec2 o=vec2(h13(vec3(i,11.+k)),h13(vec3(i,17.+k)))*.5+.25; float r=.12+.20*h13(vec3(i,23.+k)), d=length(fract(p)-o), a=px/c;
   float ring=smoothstep(r+a,r-a*.5,d)*smoothstep(r*.35-a,r*.85,d), dot1=smoothstep(r*.32+a,0.,length(fract(p)-o-vec2(-.33,-.33)*r)); s+=vec2(ring*.55+dot1*.9,smoothstep(r*1.5+a,r*.9,d)*.35)*fade; } return s; }
vec3 pA; vec2 pN, pNc; float pR, pCoat, pAO, pSat; vec3 pEmit;`)
      .replace('#include <map_fragment>', `
  vec2 ts=vTS.xy; float part=vTS.z, outer=step(.75,part)*step(part,1.25); vec2 cm=vec2(ts.x*radiusAt(ts.y),ts.y); vec2 dx=dFdx(ts), dy=dFdy(ts); float rr=${sheet ? 'uFlat' : slab ? 'radiusAt(ts.y)' : 'max(length(vLP.xz),.2)'}; float px=max(length(dx*vec2(rr,1.)),length(dy*vec2(rr,1.)));
  if(outer<.5) cm=vec2(ts.x*rr,ts.y);
  ${sheet ? 'if(ts.x>uOpen*TAU) discard;' : 'if(uCut.y>0.){ float a=mod(vTS.x-uCut.x,TAU); if(a<uCut.y) discard; }'}
  vec3 V=normalize(vViewPosition), Ng=normalize(vNormal)*(gl_FrontFacing?1.:-1.), Tg=normalize(vTan), Dg=cross(Tg,Ng); // Dg: s가 커지는 쪽(아래)
  float cv=clamp(dot(V,Ng),.05,1.), cr=sqrt(1.-(1.-cv*cv)/2.25); vec2 vt=vec2(dot(V,Tg),dot(V,Dg));
  // 유약의 두께(mm): 오목한 곳에 고이고 입술과 굽의 모서리에서는 얇다. 물레 자국과 흘러내린 자국만큼 고르지 않다
  vec4 prof=texture2D(uProf,vec2(ts.y/SLEN*(1023./1024.)+.5/1024.,.5)); vec3 q3=vLP*.16; float big=fb(q3*vec3(1.,2.4,1.)+3.), mid=vn(vLP*.9+11.)*.68+vn(vLP*2.6+18.)*.32;
  float bend=outer>.5?prof.g:0., thick=uThick*(1.+(big-.5)*.75+(mid-.5)*.4); if(outer>.5){ thick*=1.+uPool*2.6*smoothstep(.25,1.6,bend)*step(ts.y,4.); thick*=1.+uPool*1.1*smoothstep(.12,.7,bend)*step(20.,ts.y); thick*=mix(1.,.28,smoothstep(.35,2.2,-bend)*(1.-smoothstep(1.2,1.9,ts.y)*step(ts.y,30.))); thick*=mix(.5,1.,smoothstep(0.,1.55,ts.y)); thick*=1.+.35*smoothstep(SLEN-9.,SLEN-2.,ts.y); } else thick*=.55;
  float t=thick*.1, melt=uMelt; vec2 slip=-vt/(1.5*cr)*t*melt;      // 유약 바닥까지 내려간 눈길이 밀리는 거리(cm)
  vec2 slipT=slip/vec2(rr,1.);
  // 무늬. 다가가면 거리를 직접 재고, 멀면 미리 그린 그림을 읽는다
  float near=1.-smoothstep(.013,.021,px), dW=.1, dB=.1, cW=0., cB=0., cP=0.; vec2 gW=vec2(0.), gB=vec2(0.), ck=vec2(.03,0.); float cC=0., soft=0.;
  ${pattern ? `if(outer>.5){ vec2 tb=ts+slipT; if(near>0.){ float dP; inlayField(tb,dW,dB,gW,gB,dP); float fz=(vn(vec3(cm*95.,2.))-.5)*.0042+(vn(vec3(cm*31.,5.))-.5)*.0045, w=px*.75+.0011; cW=clamp(.5-(dW+fz)/w,0.,1.); cB=clamp(.5-(dB+fz)/w,0.,1.); cP=clamp(.5-dP/w,0.,1.); }
    if(near<1.){ vec4 b=textureGrad(uBake,vec2(tb.x/TAU,1.-tb.y/SLEN),vec2(dx.x/TAU,-dx.y/SLEN),vec2(dy.x/TAU,-dy.y/SLEN)); cW=mix(b.r,cW,near); cB=mix(b.g,cB,near); cP=mix(b.b,cP,near); cC=min(1.,b.a*1.5)*(1.-near); } }` : ''}
  if(outer>.5&&near>0.&&uCrack*uCool>0.){ ck=crackField(ts+slipT*.45); float w=px*.75+.0006; cC+=clamp(.5-(ck.x+.0012)/w,0.,1.)*(.45+.55*ck.y)*near; }
  cW*=1.-cB;
  // ── 흙. 젖은 흙 → 마른 흙 → 초벌. 과정의 막대가 1이면 다 구운 모습
  float grain=.5, speck=0., tiny=smoothstep(.028,.01,px); if(tiny>0.){ grain=mix(.5,vn(vLP*42.)*.6+vn(vLP*95.)*.4,tiny); speck=smoothstep(.86,.95,vn(vLP*27.+5.)*.8+.2*vn(vLP*61.))*tiny; } // 화소보다 잔 결은 멀리서 읽지 않는다
  vec3 mat0=vec3(0.); float cut=1., fw=1., fr=1., scr=0.; if(melt<1.){ float order=outer>.5?ts.y/SLEN*.86+.14*vn(vec3(ts.x*3.,ts.y*.4,9.)):0.; ${pattern ? 'if(outer>.5) soft=textureLod(uBake,vec2(ts.x/TAU,1.-ts.y/SLEN),4.5).r;' : ''}
  vec3 clay=mix(vec3(.262,.250,.226),vec3(.150,.143,.130),uWet), bisq=vec3(.565,.455,.365), body=mix(clay,bisq,uBisque)*(.90+.20*grain); body=mix(body,body*vec3(.55,.45,.36),speck*.55);
  cut=smoothstep(order-.02,order+.02,uCarve*1.06); float sc=smoothstep(order-.012,order+.012,uScrape*1.04); fw=smoothstep(0.,.45,uFill); fr=smoothstep(.55,1.,uFill);
  vec3 wh=mix(vec3(.60,.575,.52),vec3(.80,.755,.69),uBisque), red=mix(vec3(.265,.088,.043),vec3(.40,.145,.075),uBisque);
  vec3 cl=body; float gv=max(cW*(1.-fw),cB*(1.-fr))*cut; cl=mix(cl,body*.42,gv); cl=mix(cl,wh,cW*fw*cut); cl=mix(cl,red,cB*fr*cut);
  float brush=vn(vec3(ts.x*2.2,ts.y*9.,4.))*.6+vn(vec3(ts.x*6.,ts.y*22.,6.))*.4, cw=smoothstep(.015,.10,soft+(brush-.5)*.11)*fw*(1.-sc), crd=smoothstep(.52,.68,fb(vec3(ts.x*3.6,ts.y*1.3,1.))+(brush-.5)*.22)*fr*(1.-sc); if(uFill<=0.) cw=crd=0.; cl=mix(cl,wh*(.86+.2*brush),cw*.94); cl=mix(cl,red*(.8+.35*brush),crd*.9);
  scr=(1.-uBisque)*sc*step(.001,uScrape)*(vn(vec3(ts.x*1.5,ts.y*36.,2.))-.5); cl*=1.+scr*.16;
  // ── 유약을 바른 뒤(굽기 전): 잿빛 앙금이 무늬를 덮는다
  float dl=ts.y+(vn(vec3(ts.x*5.,1.,1.))-.5)*.5, dip=outer>.5?smoothstep(SLEN*(1.-uDip)-.25,SLEN*(1.-uDip)+.05,dl+.3*step(1.,uDip)):step(.6,uDip); vec3 raw=vec3(.335,.345,.275)*(.92+.16*vn(vLP*14.)); mat0=mix(cl,mix(raw,cl,.13),dip*step(.0001,uDip)); }
  // ── 다 구운 뒤: 회색 몸, 흰 흙, 검게 바뀐 붉은 흙 위에 유리층
  float bub=0.; vec2 bb=vec2(0.); vec3 low=vec3(.465,.455,.425)*(.93+.14*grain)*mix(vec3(1.),vec3(1.10,.98,.93),smoothstep(.50,.64,big)); low=mix(low,low*vec3(.45,.40,.34),speck*.5);
  float halo=smoothstep(.055,.0,abs(dW))*near; low=mix(low,vec3(.90,.865,.765)*(tiny>0.?.95+.1*vn(vLP*25.):1.),cW*mix(mix(.62,1.,smoothstep(.003,-.055,dW)),.93,1.-near)*(cW>0.?.80+.20*smoothstep(.25,.7,vn(vLP*vec3(3.,5.,3.))*.65+vn(vLP*vec3(9.,15.,9.))*.35):1.)); low=mix(low,vec3(.026,.027,.025),cB*(tiny>0.?.80+.20*smoothstep(.25,.6,vn(vLP*60.)):.92));
  if(near>0.) low=mix(low,low*vec3(.86,.70,.47),smoothstep(.030,.004,abs(dW+.004))*near*.40*smoothstep(.45,.75,vn(vLP*1.7+4.)));
  if(uBubble>0.&&px<.012) bb=bubbles(cm,slip,t,px,uBubble*(.07+.62*halo*smoothstep(.35,.62,vn(vLP*2.3+8.))+.30*smoothstep(.55,.75,mid)));
  float path=thick*(1./cr+1.12)*(1.-.64*cW); vec3 T=exp(-uAbsorb*path); vec3 gl=low*T+uHaze*(1.-exp(-.30*path))*(1.-.8*cB); gl+=bb.x*vec3(.16,.19,.17); gl*=1.-bb.y*.28;
  vec3 stain=mix(vec3(.20,.17,.125),vec3(.23,.135,.055),ck.y); cC*=uCrack*uCool; gl=mix(gl,mix(gl*.62,stain,.45),clamp(cC*1.05,0.,.72));
  ${sheet ? 'vec3 pap=vec3(.150,.215,.180)*(.90+.2*fb(vec3(cm*.5,1.)))*(.96+.08*vn(vec3(cm*vec2(3.,40.),1.))); gl=mix(pap,vec3(.80,.80,.70),cW*.95); gl=mix(gl,vec3(.018,.020,.019),cB);' : ''}
  // 굽 바닥에서는 유약을 닦아 낸 자리와 받침 자국이 드러난다
  float bare=0.; ${sheet ? '' : `if(part>1.5){ float fr2=length(vLP.xz); bare=smoothstep(7.15,7.35,fr2+(vn(vLP*2.)-.5)*.3); bare=max(bare,.35*smoothstep(.55,.7,fb(vLP*.7+2.))); float a3=atan(vLP.z,vLP.x); vec2 pp=vLP.xz; for(int i=0;i<3;i++){ float a=float(i)*2.094+.5; bare=max(bare,smoothstep(.42,.30,length((pp-vec2(cos(a),sin(a))*7.75)*vec2(1.,1.))+(vn(vLP*5.)-.5)*.2)); } }
  if(outer>.5&&ts.y>SLEN-1.){ bare=max(bare,smoothstep(SLEN-.34,SLEN-.10,ts.y+(vn(vec3(ts.x*7.,1.,2.))-.5)*.34)); bare=max(bare,smoothstep(.66,.74,vn(vec3(ts.x*9.,ts.y*2.6,3.)))*smoothstep(SLEN-.9,SLEN-.4,ts.y)*.8); }`}
  float spur=0.; if(part>1.5) for(int i=0;i<3;i++){ float a=float(i)*2.094+.5; spur=max(spur,smoothstep(.36,.22,length(vLP.xz-vec2(cos(a),sin(a))*7.72)+(vn(vLP*6.)-.5)*.16)); } vec3 bodyF=mix(vec3(.40,.31,.215),vec3(.47,.42,.34),vn(vLP*3.))*(.8+.35*grain); bodyF=mix(bodyF,vec3(.66,.64,.58)*(.75+.5*grain),spur); gl=mix(gl,bodyF,bare); float gloss=melt*(1.-bare);
  pA=mix(mat0,gl,melt); ${pattern ? 'float dimK=uPick<-.5?0.:(1.-cP)*max(cW,cB); pA=mix(pA,' + (sheet ? 'vec3(.16,.22,.19)' : 'vec3(.17,.23,.20)') + ',.78*dimK); if(uPick>-.5) pA=mix(pA,pA*1.12,cP);' : ''}
  // ── 겉의 잔 굴곡. 유약은 두께가 고르지 않아 비친 모습이 살짝 일렁인다
  float rib=uRib<=0.?0.:uRib*sin(vLP.y*7.5+ts.x+fb(vec3(ts.y*.5,2.+sin(ts.x)*.35,2.+cos(ts.x)*.35))*9.)*(.03+.09*vn(vec3(ts.y*.8,7.+sin(ts.x)*.6,7.+cos(ts.x)*.6))); vec2 e=vec2(.0,.02);
  vec2 slow=vec2(vn(vLP*1.3+vec3(.35,0.,0.))-vn(vLP*1.3-vec3(.35,0.,0.)),vn(vLP*vec3(.5,2.6,.5)+vec3(0.,-.35,0.))-vn(vLP*vec3(.5,2.6,.5)+vec3(0.,.35,0.))); vec2 fine=px<.06?vec2(vn(vLP*11.+3.)-vn(vLP*11.+8.),vn(vLP*11.+13.)-vn(vLP*11.+23.))*smoothstep(.06,.015,px):vec2(0.);
  vec2 gn=(gW*smoothstep(.02,.0,abs(dW))*(1.-fw)+gB*smoothstep(.015,.0,abs(dB))*(1.-fr))*cut*near*1.1;
  pN=gn*(1.-melt)+vec2(0.,rib)*(1.-melt)+vec2(0.,scr*.5); if(gloss<1.&&px<.03) pN+=(vec2(vn(vLP*60.),vn(vLP*60.+9.))-.5)*.35*(1.-gloss)*smoothstep(.03,.01,px);
  pNc=slow*vec2(.016,.022)+fine*.0035+${pattern ? 'gW*smoothstep(.028,.0,abs(dW))*near*.020' : 'vec2(0.)'}; pN+=pNc*gloss; if(cC>0.) pNc+=vec2(.05,.05)*clamp(cC,0.,1.)*near;
  pR=mix(mix(.86,.42,uWet),.47,gloss); pCoat=gloss*(1.-.35*clamp(cC,0.,1.)*near); pSat=gloss; pAO=1.;
  ${sheet ? 'pR=.9; pCoat=0.; pSat=0.;' : ''}
  if(outer<.5&&part<.5){ float dep=clamp((42.1-vLP.y)/9.,0.,1.); pAO=mix(1.,.05,smoothstep(0.,1.,dep)); if(uCut.y>0.) pAO=mix(pAO,.85,.95); pA=mix(pA,pA*.85,.5); float in1=smoothstep(40.,38.,vLP.y); pCoat*=1.-.55*in1; pNc.y+=.09*sin(vLP.y*6.2+sin(vTS.x)*.9+vn(vLP*.5)*4.)*in1; pN.y+=.10*sin(vLP.y*6.2+sin(vTS.x)*.9+vn(vLP*.5)*4.)*in1; }
  float hot=uHeat*(.75+.5*big); pEmit=vec3(1.,.25,.035)*hot*hot*.95+vec3(1.,.70,.28)*pow(hot,5.)*.34; pEmit*=.80+.42*cW-.35*cB; ${sheet ? 'pEmit=pA*uDim; pA*=.25;' : ''}
  diffuseColor.rgb=pA;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pR;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+Tg*pN.x+Dg*pN.y);')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n #ifdef USE_CLEARCOAT\n clearcoatNormal=normalize(clearcoatNormal+Tg*pNc.x+Dg*pNc.y);\n #endif')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=pEmit;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat*=pCoat;\n #endif')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=pAO; reflectedLight.directDiffuse*=pAO; reflectedLight.indirectSpecular*=pAO; ` + `
  if(pSat>0.){ vec3 nC=normalize(Ng+Tg*pNc.x+Dg*pNc.y), vW=(uCam*vec4(V,0.)).xyz, nW=normalize((uCam*vec4(nC,0.)).xyz), R=reflect(-vW,nW); float c=clamp(dot(vW,nW),0.,1.), F=.04+.96*pow(1.-c,5.); vec3 sharp, wide; areaGlow(vWP,R,vec2(.018,.20),sharp,wide); reflectedLight.directSpecular+=(sharp*F*pCoat+wide*F*.20*pSat)*pAO; }`);
  }; return m;
}
