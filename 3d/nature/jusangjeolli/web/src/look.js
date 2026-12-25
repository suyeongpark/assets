import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각과 파도가 바뀌면 이것만 고친다. (성산일출봉의 look.js를 고친 것)
const v3 = () => new THREE.Vector3(), one = v => { const t = new THREE.DataTexture(new Uint8Array([v]), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t; };
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: { value: v3() }, uLow: { value: 0 }, uPx: { value: .001 }, uWave: { value: 0 }, uSea: { value: 0 }, uHex: { value: 0 }, uForm: { value: 9 }, uHM: { value: one(0) }, uSN: { value: one(128) }, uSF: { value: one(128) } };
// ── 너울. 바다, 바위, 물보라가 같은 식으로 움직인다. p = (동쪽, 북쪽) [m]
//   phase: 정수일 때 물마루가 지난다. 정수 부분은 파도의 번호   swell: 수면의 높이   after: 물마루가 지난 뒤의 초
export const PERIOD = 8.6, LEN = 66, DIR = [.26, .966];
export const WAVE = `uniform sampler2D uHM,uSN,uSF;
float hash1(float n){ return fract(sin(n*12.9898)*43758.5453); }
float shoreD(vec2 p){ vec2 b=(p+vec2(1000.,600.))/vec2(2208.,2008.); float f=400.; if(b.x>.002&&b.x<.998&&b.y>.002&&b.y<.998) f=(128.-texture2D(uSF,b).r*255.)*400./127.; vec2 a=(p+vec2(200.,170.))/vec2(400.,280.); vec2 e=smoothstep(0.,.05,a)*smoothstep(1.,.95,a); float k=e.x*e.y; if(k<=0.) return f; float s=(128.-texture2D(uSN,a).r*255.)*40./127.; return mix(f,s,k*smoothstep(39.,26.,s)); }
float rockH(vec2 p){ vec2 a=(p+vec2(200.,170.))/vec2(400.,280.); return a.x>.002&&a.x<.998&&a.y>.002&&a.y<.998?texture2D(uHM,a).r*34.-6.:-6.; }
float phase(vec2 p){ return uT/${PERIOD}-(dot(p,vec2(${DIR}))+7.*sin(p.x*.021+1.)+4.*sin(p.x*.047-p.y*.013))/${LEN}.; }
float big(float id){ return .62+.55*hash1(id)+.35*step(.82,hash1(id+7.)); }
float train(float ph){ float c=cos(6.2832*ph); return exp(2.1*(c-1.))*1.55-.62; }
float swellD(vec2 p, float sd){ float ph=phase(p), near=exp(-max(sd,0.)/14.), A=big(floor(ph+.5)); float a=mix(.20,1.55,uWave)*(1.+.55*near);
  float h=a*A*train(ph-.05*near); h+=mix(.05,.42,uWave)*(sin(dot(p,vec2(.21,.11))-uT*1.35)+.7*sin(dot(p,vec2(-.13,.27))-uT*1.62+2.)+.45*sin(dot(p,vec2(.38,-.24))-uT*2.1)); return h*exp(-dot(p,p)/9.e6)+uSea; }
float swell(vec2 p){ return swellD(p,shoreD(p)); }
float after(vec2 p){ return fract(phase(p))*${PERIOD}; }
`;
export const HEAD = `uniform sampler2D uN,uWN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uWave,uSea,uHex,uForm; uniform mat3 uEq;
${H21}vec3 airCol(vec3 v){ vec2 sh=normalize(uSun.xz+1e-5), vh=normalize(v.xz+1e-5); float a=max(dot(vh,sh),0.); return mix(uHor,uGlow,(pow(a,5.)*.34+pow(a,40.)*.22)*(.35+.65*uLow))*.90; }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/(27000.-11000.*uLow),1.15)); return mix(c,airCol(v/d),f); }
`;
export const HEADW = HEAD + WAVE;
// bump: 높이 hg를 계산하는 코드. 그 기울기로 법선을 흔든다
export const patch = makePatch({ uniforms: U, head: HEADW, vhead: 'uniform float uT,uWave,uForm;', wrap: ({ bump, ...o }) => ({ ...o, bump: bump ? `{ float hg=0.; ${bump} vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); vec2 dh=clamp(vec2(dFdx(hg),dFdy(hg)),-.9,.9); vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr*(gl_FrontFacing?1.:-1.)+1e-9*normal); }` : '' }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const MOON = `totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.62;`;
