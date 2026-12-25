import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각, 계절, 호수의 물 높이가 바뀌면 이것만 고친다. (성산일출봉의 look.js를 고쳐 씀)
const v3 = () => new THREE.Vector3(), one = v => { const t = new THREE.DataTexture(new Uint8Array([v]), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t; };
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: { value: v3() }, uLow: { value: 0 }, uPx: { value: .001 }, uLevel: { value: 1839 }, uWet: { value: 0 }, uSea: { value: 0 },
  uGrA: { value: v3() }, uGrB: { value: v3() }, uShA: { value: v3() }, uFir: { value: v3() }, uDec: { value: v3() }, uFlower: { value: 0 }, uSnow: { value: 0 }, uRime: { value: 0 }, uSD: { value: one(128) }, uTW: { value: one(0) }, uBed: { value: one(128) }, uBig: { value: one(128) } };
export const HEAD = `uniform sampler2D uN,uWN,uSD,uTW,uBed,uBig; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uGrA,uGrB,uShA,uFir,uDec; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uLevel,uWet,uSea,uFlower,uSnow,uRime; uniform mat3 uEq;
${H21}vec3 airCol(vec3 v){ vec2 sh=normalize(uSun.xz+1e-5), vh=normalize(v.xz+1e-5); float a=max(dot(vh,sh),0.); return mix(uHor,uGlow,(pow(a,5.)*.34+pow(a,40.)*.22)*(.35+.65*uLow))*.90; }
// 넓이가 없는 면에서 나온 잘못된 값이 빛 번짐을 타고 화면 전체로 퍼지지 않게 막는다
vec3 finite(vec3 c){ return c.r>=0.&&c.g>=0.&&c.b>=0.&&c.r<1e4&&c.g<1e4&&c.b<1e4?min(c,8.):vec3(.04); }
// 높은 곳에서 내려다볼수록 멀리 보인다: 옅은 공기는 고르게, 짙은 공기는 낮은 곳에 깔린다
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), k=1.+1.5*smoothstep(1500.,0.,(w.y+cameraPosition.y)*.5), f=1.-exp(-pow(d*k/((62000.-22000.*uLow)*(1.+3.6*smoothstep(3000.,11000.,cameraPosition.y))),1.12)); vec3 a=mix(airCol(v/d),uZen*1.5+uHor*.35,.35*smoothstep(60000.,8000.,d)*(1.-uLow)); return mix(c,a,f); }
`;
// bump: 높이 hg를 계산하는 코드. 그 기울기로 법선을 흔든다
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uT,uFlower,uSnow;', wrap: ({ bump, ...o }) => ({ ...o, edit: f => f.replace('clamp(gl_FragColor.rgb,0.,8.)', 'finite(gl_FragColor.rgb)'), bump: bump ? `{ float hg=0.; ${bump} vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); vec2 lm=.8*vec2(length(dpx),length(dpy)), dh=clamp(vec2(dFdx(hg),dFdy(hg)),-lm,lm)*smoothstep(.12,.66,abs(dot(normal,normalize(vViewPosition)))); vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); dh*=step(max(lm.x,lm.y),16.*uPx*length(vViewPosition)); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr*(gl_FrontFacing?1.:-1.)+1e-9*normal); }` : '' }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const NIGHTL = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.85;';
