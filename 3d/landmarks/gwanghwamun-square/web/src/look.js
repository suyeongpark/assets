import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch, relief } from '../../../../shared/shader.js';
import { lightField, lit } from '../../../../shared/street.js';
import { UVGLSL, G } from './geo.js';
export const V3 = (...a) => new THREE.Vector3(...a);
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다. uTw 분수 빛깔, uShow 밤 영상의 종류, uJet 분수의 세기, uDry 철마다 마른 잔디와 단풍 든 산(잔디, 단풍, 앙상한 숲), uSunC 햇빛, uAir 빗겨 드는 하늘빛
export const U = { ...baseUniforms(S), uTw: { value: V3(.25, .62, 1) }, uTw2: { value: V3(.9, .4, 1) }, uShow: { value: 1 }, uShowA: { value: 1 }, uMixS: { value: 1 }, uJet: { value: 1 }, uDry: { value: V3() }, uSunC: { value: V3() }, uAir: { value: V3() }, uPx: { value: .001 } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw,uTw2,uSunC,uAir,uDry; uniform float uNight,uLamp,uCity,uT,uPx,uShow,uShowA,uMixS,uJet;
${H21}${UVGLSL}mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
vec3 hue(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return c*c; }
${haze('7200.', '1.3')}`;
// 돌 깔기: 어긋나게 놓은 판돌. x 돌마다 다른 밝기, y 줄눈(가까이에서만), z 돌의 난수
export const PAVE = `vec3 pave(vec2 p, vec2 s){ p/=s; p.x+=.5*mod(floor(p.y),2.); vec2 f=fract(p), id=floor(p); float w=max(fwidth(p.x)*1.0,fwidth(p.y)), near=smoothstep(.45,.10,w); vec2 e=min(f,1.-f)*s; float j=1.-smoothstep(.004,.010+w*.5*s.y,min(e.x,e.y)); float r=h21(id); return vec3(mix(1.,.86+.28*r,near),j*near,r); }\n`;
// 밤에 벽에 비추는 영상: 1 물결, 2 단청, 3 별자리, 4 한글. p는 미터로 잰 벽의 자리
export const MEDIA = `
vec3 mWave(vec2 p){ float a=texture2D(uN,p*.011+vec2(uT*.004,0.)).r, b=texture2D(uN,p*.027-vec2(uT*.006,uT*.002)+a*.12).g; float k=(p.y*.16+a*5.+b*2.2-uT*.12), f=abs(fract(k)-.5)*2.; vec3 c=mix(uTw,uTw2,fract(k*.13+a)); return c*(.10+.9*pow(1.-f,3.))+vec3(1.,.96,.88)*smoothstep(.93,1.,1.-f)*.8; }
vec3 mTile(vec2 p){ vec2 q=p/5.2, id=floor(q), f=(fract(q)-.5)*2.; float r=h21(id), t=uT*.10+r*4., l=length(f), a=atan(f.y,f.x)+floor(t)*.4+smoothstep(.7,1.,fract(t))*.4; float pet=.62+.20*cos(a*8.), k=smoothstep(pet,pet-.06,l); vec3 g=vec3(.02,.20,.15), c=mix(vec3(.75,.10,.07),vec3(.05,.16,.62),step(.5,fract(r*3.7+floor(l*4.)*.5)));
  vec3 o=g*.45; o=mix(o,vec3(.95,.55,.40),k); o=mix(o,c,smoothstep(pet*.8,pet*.8-.05,l)); o=mix(o,vec3(.9,.86,.72),smoothstep(.04,.01,abs(l-.86))*step(.2,r)); o=mix(o,vec3(1.,.66,.15),smoothstep(.22,.18,l)); float br=.55+.45*sin(uT*.5+r*6.3); return o*br*1.1; }
vec3 mStar(vec2 p){ vec2 q=p*.052; float l=length(q), ring=0.; for(int i=1;i<5;i++) ring+=smoothstep(.022,.004,abs(l-float(i)*.42)); float a=atan(q.y,q.x)+uT*.018, sp=smoothstep(.02,.004,abs(fract(a/6.2832*28.)-.5)/28.*l*6.2832)*step(.42,l)*step(l,1.68); vec2 r=rot(uT*.018)*q*9., id=floor(r), f=fract(r)-.5; float h=h21(id+3.), d=length(f-(vec2(h21(id),h21(id+7.))-.5)*.6); float st=step(.62,h)*smoothstep(.10+.10*fract(h*7.),.0,d)*(.6+.4*sin(uT*1.7+h*60.));
  vec2 g=vec2(h21(id+vec2(1.,0.)+3.),h21(id+vec2(0.,1.)+3.)); return vec3(.01,.02,.07)+uTw*(ring*.35+sp*.16)+vec3(1.,.93,.75)*st*1.6; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
float jamo(vec2 p, float k){ float d; if(k<1.) d=min(seg(p,vec2(-.3,.3),vec2(.3,.3)),seg(p,vec2(.3,.3),vec2(.3,-.35))); else if(k<2.) d=min(seg(p,vec2(-.3,.35),vec2(-.3,-.3)),seg(p,vec2(-.3,-.3),vec2(.32,-.3))); else if(k<3.) d=abs(max(abs(p.x),abs(p.y))-.3); else if(k<4.) d=min(seg(p,vec2(0.,.35),vec2(-.33,-.33)),seg(p,vec2(0.,.1),vec2(.33,-.33))); else if(k<5.) d=abs(length(p)-.31); else if(k<6.) d=min(seg(p,vec2(-.35,-.2),vec2(.35,-.2)),seg(p,vec2(0.,-.2),vec2(0.,.3))); else d=min(seg(p,vec2(-.1,.4),vec2(-.1,-.4)),seg(p,vec2(-.1,0.),vec2(.3,0.))); return smoothstep(.075,.05,d); }
vec3 mHan(vec2 p){ vec3 o=uTw*.05; for(int i=0;i<2;i++){ float s=i==0?3.4:1.7; vec2 q=p/s+vec2(float(i)*.37,-uT*(i==0?.05:.11)), id=floor(q); float r=h21(id+float(i)*19.), on=smoothstep(.35,.9,sin(uT*.35+r*40.)); o+=mix(uTw,mix(uTw2,vec3(1.,.9,.7),fract(r*5.)),fract(r*3.))*jamo(fract(q)-.5,floor(r*7.))*on*(i==0?1.:.55); } return o; }
vec3 mOne(float k, vec2 p){ return k<.5?vec3(0.):k<1.5?mWave(p):k<2.5?mTile(p):k<3.5?mStar(p):mHan(p); }
vec3 media(vec2 p){ vec3 b=mOne(uShow,p); return uMixS<.999?mix(mOne(uShowA,p),b,uMixS):b; }
`;
export const patch = makePatch({ uniforms: U, head: HEAD }), plain = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 가로등과 광장 등이 비추는 빛을 받는 재질
export const light = lightField(), std = lit(plain, light), bump = code => relief(code, 'vec2 dh=clamp(dg,-.8,.8);');
// 밤의 나무: 등보다 높은 잎도 아래에서 올라온 빛을 받고, 등에서 먼 잎은 광장에 번진 빛으로 모양만 보인다. 큰길과 산으로 갈수록 약해진다
// 빛은 꼭짓점에서 셈해 화소마다 드는 일을 줄인다
const NIGHTLEAF = `vNl=vec3(0.); if(uLamp>.01){ float far=distance(vW.xz,vec2(${(G.p0[0] - 20).toFixed(1)},${(-G.p0[1] - 180).toFixed(1)}));
  vNl=vec3(1.,.88,.70)*uLamp*.26*smoothstep(420.,250.,far)*(.62+.38*vN0.y); vec2 lq=(vW.xz-uLmB.xy)/uLmB.zw; if(uLmK>0.&&lq.x>0.&&lq.y>0.&&lq.x<1.&&lq.y<1.){ vec4 lm=textureLod(uLmT,lq,0.); vNl+=lm.rgb*uLmK*smoothstep(lm.a-1.4,lm.a+.2,vW.y)*exp(-max(vW.y-lm.a,0.)*.22)*(.62-.30*vN0.y); } }`;
export const leafStd = (o, p = {}) => std(o, { ...p, vpars: (p.vpars ?? '') + 'uniform sampler2D uLmT; uniform vec4 uLmB; uniform float uLmK,uLamp; varying vec3 vNl;', vert: (p.vert ?? '') + NIGHTLEAF, pars: (p.pars ?? '') + 'varying vec3 vNl;', emit: (p.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*vNl;' });
// 밤의 사람: 바닥에서 되비친 빛을 고루 받는다. 검은 머리와 옷도 조금은 보이게 한다
export const DOWN = {};      // 지하의 사람(garden.js가 채운다)
export const folkStd = (o, p = {}) => std(o, { ...p, albedo: (p.albedo ?? '') + (DOWN.albedo ?? ''), emit: (p.emit ?? '') + (DOWN.emit ?? '') + 'totalEmissiveRadiance+=max(diffuseColor.rgb,vec3(.10,.095,.10))*vec3(1.,.80,.58)*uLamp*(.20+.08*normalize(vN0).y);' });
// 고양이: 밤에는 광장의 등과 바닥에서 되비친 빛을 조금 더 받고, 지하에서는 사람과 같은 등을 받는다
export const fur = (o, p = {}) => std(o, { ...p, albedo: (p.albedo ?? '') + (DOWN.albedo ?? ''), emit: (p.emit ?? '') + (DOWN.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*vec3(.15,.125,.10);' });
// 찻길과 보도: 하늘빛만 받는 그늘에서 남색으로 가라앉지 않게 둘레 건물과 바닥에서 되비친 햇빛을 더한다
export const BOUNCE = 'totalEmissiveRadiance+=diffuseColor.rgb*uSunC*vec3(1.12,.98,.74)*.16;';
export const roadStd = (o, p = {}) => std(o, o.roughness === .93 ? { ...p, emit: (p.emit ?? '') + BOUNCE } : p);
export { G };
