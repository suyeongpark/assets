import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, air, relief, FINITE, useFinite, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각, 계절, 호수의 물 높이가 바뀌면 이것만 고친다. (성산일출봉의 look.js를 고쳐 씀)
const v3 = () => new THREE.Vector3(), one = v => { const t = new THREE.DataTexture(new Uint8Array([v]), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t; };
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: { value: v3() }, uLow: { value: 0 }, uPx: { value: .001 }, uLevel: { value: 1839 }, uWet: { value: 0 }, uSea: { value: 0 },
  uGrA: { value: v3() }, uGrB: { value: v3() }, uShA: { value: v3() }, uFir: { value: v3() }, uDec: { value: v3() }, uFlower: { value: 0 }, uSnow: { value: 0 }, uRime: { value: 0 }, uSD: { value: one(128) }, uTW: { value: one(0) }, uBed: { value: one(128) }, uBig: { value: one(128) } };
export const HEAD = `uniform sampler2D uN,uWN,uSD,uTW,uBed,uBig; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uGrA,uGrB,uShA,uFir,uDec; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uLevel,uWet,uSea,uFlower,uSnow,uRime; uniform mat3 uEq;
${H21}${air()}${FINITE}// 높은 곳에서 내려다볼수록 멀리 보인다: 옅은 공기는 고르게, 짙은 공기는 낮은 곳에 깔린다
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), k=1.+1.5*smoothstep(1500.,0.,(w.y+cameraPosition.y)*.5), f=1.-exp(-pow(d*k/((62000.-22000.*uLow)*(1.+3.6*smoothstep(3000.,11000.,cameraPosition.y))),1.12)); vec3 a=mix(airCol(v/d),uZen*1.5+uHor*.35,.35*smoothstep(60000.,8000.,d)*(1.-uLow)); return mix(c,a,f); }
`;
// bump: 높이 hg를 계산하는 코드. 그 기울기로 법선을 흔든다
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uT,uFlower,uSnow;', wrap: ({ bump, ...o }) => ({ ...o, edit: useFinite, bump: relief(bump, 'vec2 lm=.8*vec2(length(dpx),length(dpy)), dh=clamp(dg,-lm,lm)*smoothstep(.12,.66,abs(dot(normal,normalize(vViewPosition)))); dh*=step(max(lm.x,lm.y),16.*uPx*length(vViewPosition));') }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const NIGHTL = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.85;';
