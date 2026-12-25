import * as THREE from 'three';
import { waterNormals, noiseTex } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각, 계절, 물때가 바뀌면 이것만 고친다.
const N2 = noiseTex.clone(); N2.anisotropy = 2; N2.needsUpdate = true;      // 비스듬히 볼 때의 읽기를 줄여 가볍게 한다
const v3 = () => ({ value: new THREE.Vector3() }), tex = () => ({ value: null });
export const U = { ...baseUniforms(S), uN: { value: N2 }, tL: tex(), uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: v3(), uLow: { value: 0 }, uPx: { value: .001 }, uTide: { value: 0 }, uWind: { value: 1 }, uMir: { value: 0 }, uEye: v3(), uFwd: { value: new THREE.Vector2(0, -1) },
  tH: tex(), tM: tex(), tF: tex(), tA: tex(), tB: tex(), uRd: v3(), uRt: v3(), uSua: v3(), uPa: v3(), uPb: v3(), uGrs: v3(), uWood: v3(), uPlume: { value: 1 }, uRice: { value: 1 }, uFall: { value: 0 }, uHour: { value: 12 } };
// 땅의 자료를 읽는 함수들. p는 화면의 (x, z)
//   tH 가까운 땅의 높이, tM 넓은 땅(높이, 숲), tF 먼 땅   tA 갈대, 칠면초, 길, 논둑까지의 거리   tB 논의 상태, 논마다 다른 난수, 물이 드는 곳(+갈대의 짙기), 숲
export const HEAD = `precision highp sampler2D; uniform sampler2D uN,uWN,tL,tH,tM,tF,tA,tB; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uRd,uRt,uSua,uPa,uPb,uGrs,uWood,uEye; uniform vec2 uFwd; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uTide,uWind,uMir,uPlume,uRice,uFall,uHour; uniform mat3 uEq;
${H21}vec3 airCol(vec3 v){ vec2 sh=normalize(uSun.xz+1e-5), vh=normalize(v.xz+1e-5); float a=max(dot(vh,sh),0.); return mix(uHor,uGlow,(pow(a,5.)*.34+pow(a,40.)*.22)*(.35+.65*uLow))*.90; }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/(30000.-11000.*uLow),1.12)); return mix(c,airCol(v/d),f); }
vec2 nuv(vec2 p){ return vec2(p.x+2900.,3100.-p.y)/4608.; }
float nearW(vec2 p){ vec2 q=abs(p-vec2(-596.,796.)); return smoothstep(2290.,2150.,max(q.x,q.y)); }
float wideH(vec2 p,float lod){ vec2 a=vec2(p.x+18000.,24000.-p.y)/36000., q=abs(a-.5); float w=smoothstep(.497,.47,max(q.x,q.y)), h=0.; if(w>0.) h=textureLod(tM,a,max(0.,lod-4.)).r*w; if(w<1.) h+=textureLod(tF,vec2(p.x+46000.,62000.-p.y)/90000.,max(0.,lod-6.)).r*(1.-w); return h; }
float hgt(vec2 p,float lod){ float w=nearW(p), h=0.; if(w>0.) h=textureLod(tH,nuv(p),lod).r*w; if(w<1.) h+=wideH(p,lod)*(1.-w); return h; }
// 물에 잠기는 곳: 가까운 땅에서는 지도와 위성 사진으로 정한 갯벌과 강, 넓은 땅에서는 낮은 곳
bool under(vec2 p,out float h){ float w=nearW(p); if(w>.5){ h=textureLod(tH,nuv(p),0.).r; return textureLod(tB,nuv(p),0.).b>.25&&h<uTide; } h=wideH(p,0.); return h<min(uTide,1.05); }
float gust(vec2 p){ vec2 q=mat2(.86,.5,-.5,.86)*p; return texture2D(uN,q*vec2(.0031,.0055)-vec2(uT*.020,uT*.004)).r*.6+texture2D(uN,q*vec2(.011,.017)-vec2(uT*.052,.0)).g*.4; }
float reedS(vec2 p){ return (textureLod(tA,nuv(p),max(0.,log2(distance(p,uEye.xz)*uPx/2.25))).r*255.-128.)/6.; }
float reedH(vec2 p){ return 1.95+.75*texture2D(uN,p*.013).g+.25*texture2D(uN,p*.09).r; }
`;
// 되풀이가 눈에 띄지 않는 무늬: 자리마다 텍스처를 다른 만큼 밀어 두 장을 섞는다. tni(자리)를 먼저 부른다
export const TN = `vec2 gOa,gOb; float gOf; void tni(vec2 p){ float l=texture2D(uN,p*.0043).g*11.+texture2D(uN,mat2(.8,.6,-.6,.8)*p*.00083).r*13., i=floor(l); gOa=vec2(h21(vec2(i,3.1)),h21(vec2(i,8.7))); gOb=vec2(h21(vec2(i+1.,3.1)),h21(vec2(i+1.,8.7))); gOf=smoothstep(.25,.75,l-i); }
vec4 tn(vec2 q){ vec2 x=dFdx(q), y=dFdy(q); return mix(textureGrad(uN,q+gOa,x,y),textureGrad(uN,q+gOb,x,y),gOf); }
`;
const NIGHT = 'if(uLamp>.01) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.60,.26)*uLamp*.42*texture2D(tL,nuv(vW.xz)).r; totalEmissiveRadiance+=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),.65)*vec3(.11,.145,.24)*uNight*.72;';
// n: 월드 법선을 새로 정하는 코드. emit에는 달밤의 옅은 빛을 늘 더한다
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vK;', vhead: HEAD.replace('precision highp sampler2D;', ''), wrap: ({ n, emit = '', ...o }) => ({ ...o, emit: NIGHT + emit, bump: n ? `{ vec3 wn=vec3(0.,1.,0.); ${n} normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }` : '' }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
