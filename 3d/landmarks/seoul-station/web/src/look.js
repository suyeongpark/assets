import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch, thicken } from '../../../../shared/shader.js';
import { lightField, lit } from '../../../../shared/street.js';
export const V3 = (...a) => new THREE.Vector3(...a);
// 모든 재질이 함께 쓰는 값. uTw 서울로의 조명, uShow 서울스퀘어 벽 영상의 종류, uSunC 햇빛, uIn 카메라가 건물 안에 있는지
export const U = { ...baseUniforms(S), uTw: { value: V3(.10, .32, 1) }, uShow: { value: 1 }, uShowA: { value: 1 }, uMixS: { value: 1 }, uSunC: { value: V3() }, uPx: { value: .001 }, uDry: { value: V3() } };
// 지붕 밑의 빛. x: 하늘빛이 드는 정도, yzw: 등이 비추는 빛. 중앙홀, 맞이방, 건물 밑의 승강장, 큰 지붕 밑, 철길 마당을 자리로 가른다
const PLACE = `
float roofz(float x){ return 15.8+7.2*pow(clamp((x+71.)/196.,0.,1.),1.25); }
vec4 place(vec3 w){ float x=w.x, y=-w.z, h=w.y; if(h>24.||h<-6.||y<-1030.||y>530.||x<-66.||x>126.) return vec4(1.,0.,0.,0.);
  float u=abs(y-131.);
  if(x>71.4&&x<93.3&&u<10.7&&h>-.3&&(h<6.7||abs(x-81.5)<6.5&&u<6.5&&h<15.3)){ float e=smoothstep(86.,93.,x)*.12; float ring=.62+.55*exp(-pow(abs(h-4.3)*.42,2.))-.012*max(0.,h-7.)*3.; return vec4(.30+e+.10*smoothstep(7.,14.,h),vec3(1.,.80,.54)*(.40+.24*uLamp)*max(.3,ring)); }
  if(x>66.4&&x<82.&&h<4.2&&h>-.3&&(abs(y-87.)<3.2||abs(y-183.)<3.2)) return vec4(.35,vec3(1.,.93,.82)*.45);
  if(h>5.1&&y<-35.9&&y>-95.4+.0033*(x-2.)*(x-2.)&&(x-74.8)*.802+(y+13.5)*.598<.1&&h<roofz(x)+1.25&&(x<66.||y<-13.)||h>5.1&&h<20.&&x>65.&&y<-13.5&&(x-74.8)*.802+(y+13.5)*.598<.1&&y>-79.) { float deep=smoothstep(-58.,-40.,y)*step(h,10.); return vec4(mix(.46,.20,deep),vec3(1.,.95,.86)*(.27+.20*uLamp+.16*deep)); }
  float far=max(max(-59.5-x,x-(y>30.?46.:62.5)),0.);
  if(h<4.3&&y>-100.&&y<172.&&far<4.){ float a=max(smoothstep(-86.,-102.,y),smoothstep(158.,172.,y)), g=smoothstep(28.,32.,y)*smoothstep(48.,44.,y); a=max(a,g*.7); float k=.80+.20*cos((y-2.5)*1.2566); return vec4(mix(.10,.75,a),vec3(.93,.97,1.)*mix(.34*k+.07*uLamp,.24*uLamp,a)); }
  if(y<-96.&&y>-258.5&&x>-60.&&x<69.&&h<13.4){ return vec4(.60,vec3(.96,.97,1.)*uLamp*.40*(.7+.3*cos((y+101.5)*1.047))); }
  if(h<1.&&x<98.) return vec4(.92,vec3(1.,.86,.66)*uLamp*(.10+.12*smoothstep(-370.,-330.,y)*smoothstep(230.,200.,y)));
  return vec4(1.,0.,0.,0.); }
`;
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw,uSunC,uDry; uniform float uNight,uLamp,uCity,uT,uPx,uShow,uShowA,uMixS;
${H21}${haze('6200.', '1.3')}${PLACE}
vec3 hue(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return c*c; }
`;
// 그늘진 곳에서 남색으로 가라앉지 않게 둘레에서 되비친 햇빛을 조금 더한다
const LIGHT = 'vec4 pl=place(vW+vN0*.06); if(vW.y>12.5&&vW.y<24.&&(vN0.y>.35||cameraPosition.y>vW.y+1.)) pl=vec4(1.,0.,0.,0.); { float up=normalize(vN0).y; totalEmissiveRadiance+=diffuseColor.rgb*(pl.yzw*(1.05-.30*up*step(up,0.)+.10*up)+uSunC*vec3(1.1,.98,.76)*(.05+.03*max(up,0.))*pl.x+vec3(1.,.76,.50)*uLamp*.085*pl.x*exp(-max(vW.y,0.)*.03)); }';
// 중앙홀의 위쪽에는 벽 틈으로 새는 햇빛이 없게 한다
const OCC = 'if(abs(vW.x-81.5)<6.74&&abs(vW.z+131.)<6.74&&vW.y>6.6&&vW.y<15.3){ reflectedLight.directDiffuse*=0.; reflectedLight.directSpecular*=0.; } reflectedLight.indirectDiffuse*=pl.x; reflectedLight.indirectSpecular*=mix(pl.x,1.,.25);';
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 부풀리고 그만큼 옅게 한다
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx,uT; uniform sampler2D uN;', wrap: ({ thin = 0, px = .5, most, raw, ...o }) => raw ? { ...o, pre: 'vThin=1.;' + (o.pre || '') } : ({ ...o, emit: LIGHT + (o.emit || ''), occ: OCC + (o.occ || ''), pre: (o.pre || '') + thicken(thin, px, most) }) });
export const plain = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const light = lightField(), std = lit(plain, light);
// 밤의 사람: 바닥에서 되비친 빛을 받아 검은 머리와 옷도 조금은 보인다
export const folk = (o, p = {}) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=max(diffuseColor.rgb,vec3(.10,.095,.10))*vec3(1.,.82,.62)*uLamp*(.20+.08*normalize(vN0).y)*step(.5,pl.x);' });
// 찻길: 밤에 가로등이 닿지 않는 곳도 새까맣게 묻히지 않게 한다
export const road = (o, p = {}) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=(diffuseColor.rgb+.012)*vec3(1.,.80,.58)*uLamp*.16;' });
// 밤의 나무: 아래에서 올라온 불빛
export const leaf = (o, p = {}) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.66)*uLamp*.22*(.65-.25*normalize(vN0).y)*exp(-distance(vW,cameraPosition)*.002);' });
