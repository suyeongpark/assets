import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각, 계절, 물때가 바뀌면 이것만 고친다.
const v3 = () => new THREE.Vector3(), one = (v, f = THREE.RedFormat) => { const t = new THREE.DataTexture(new Uint8Array([v]), 1, 1, f); t.needsUpdate = true; return t; };
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: { value: v3() }, uLow: { value: 0 }, uPx: { value: .001 }, uTide: { value: 0 }, uSquid: { value: 1 },
  uGrA: { value: v3() }, uGrB: { value: v3() }, uFld: { value: v3() }, uShA: { value: v3() }, uWood: { value: v3() }, uFlower: { value: 0 }, uSilver: { value: 0 }, uSnow: { value: 0 }, uSA: { value: one(128) }, uSB: { value: one(128) } };
export const HEAD = `uniform sampler2D uN,uWN,uSA,uSB; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uGrA,uGrB,uFld,uShA,uWood; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uTide,uSquid,uFlower,uSilver,uSnow; uniform mat3 uEq;
${H21}vec3 airCol(vec3 v){ vec2 sh=normalize(uSun.xz+1e-5), vh=normalize(v.xz+1e-5); float a=max(dot(vh,sh),0.); return mix(uHor,uGlow,(pow(a,5.)*.34+pow(a,40.)*.22)*(.35+.65*uLow))*.90; }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/(34000.-14000.*uLow),1.15)); return mix(c,airCol(v/d),f); }
// 물가까지의 거리 [m]. 바다 쪽이 양수
float shoreD(vec2 p){ vec2 a=vec2((p.x+2048.)/3072.,(p.y+1024.)/2048.); if(a.x>.002&&a.x<.998&&a.y>.002&&a.y<.998) return (128.-texture2D(uSA,a).r*255.)/1.5; vec2 b=vec2((p.x+8192.)/16384.,(p.y+8192.)/16384.); if(b.x>.001&&b.x<.999&&b.y>.001&&b.y<.999) return (128.-texture2D(uSB,b).r*255.)*2.; return 254.; }
`;
// bump: 높이 hg를 계산하는 코드. 그 기울기로 법선을 흔든다
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uT,uFlower,uSilver,uTide;', wrap: ({ bump, ...o }) => ({ ...o, bump: bump ? `{ float hg=0.; ${bump} vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); vec2 dh=clamp(vec2(dFdx(hg),dFdy(hg)),-1.5,1.5); vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr*(gl_FrontFacing?1.:-1.)+1e-9*normal); }` : '' }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
