import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, air, relief, FINITE, useFinite, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각, 계절, 호수의 물 높이가 바뀌면 이것만 고친다. (성산일출봉의 look.js를 고쳐 씀)
const v3 = () => new THREE.Vector3(), one = v => { const t = new THREE.DataTexture(new Uint8Array([v]), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t; };
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: { value: v3() }, uLow: { value: 0 }, uPx: { value: .001 }, uLevel: { value: 1839 }, uWet: { value: 0 }, uSea: { value: 0 },
  uGrA: { value: v3() }, uGrB: { value: v3() }, uShA: { value: v3() }, uFir: { value: v3() }, uDec: { value: v3() }, uFlower: { value: 0 }, uSnow: { value: 0 }, uRime: { value: 0 }, uSD: { value: one(128) }, uTW: { value: one(0) }, uBed: { value: one(128) }, uBig: { value: one(128) }, uVeil: { value: 0 }, uFly: { value: 0 } };
export const HEAD = `uniform sampler2D uN,uWN,uSD,uTW,uBed,uBig; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uGrA,uGrB,uShA,uFir,uDec; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uLevel,uWet,uSea,uFlower,uSnow,uRime; uniform mat3 uEq;
${H21}${air()}${FINITE}// 높은 곳에서 내려다볼수록 멀리 보인다: 옅은 공기는 고르게, 짙은 공기는 낮은 곳에 깔린다
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), k=1.+1.5*smoothstep(1500.,0.,(w.y+cameraPosition.y)*.5), f=1.-exp(-pow(d*k/((62000.-22000.*uLow)*(1.+3.6*smoothstep(3000.,11000.,cameraPosition.y))),1.12)); vec3 a=mix(airCol(v/d),uZen*1.5+uHor*.35,.35*smoothstep(60000.,8000.,d)*(1.-uLow)); return mix(c,a,f); }
`;
// bump: 높이 hg를 계산하는 코드. 그 기울기로 법선을 흔든다
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uT,uFlower,uSnow;', wrap: ({ bump, ...o }) => ({ ...o, edit: useFinite, bump: relief(bump, 'vec2 lm=.8*vec2(length(dpx),length(dpy)), dh=clamp(dg,-lm,lm)*smoothstep(.12,.66,abs(dot(normal,normalize(vViewPosition)))); dh*=step(max(lm.x,lm.y),16.*uPx*length(vViewPosition));') }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const NIGHTL = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.85;';
// 땅에 내려앉은 새의 눈높이에서 보는 풀밭의 밝기(평균 1쯤). 칸마다 끝이 가늘어지는 잎 하나를 두고, 방향과 크기가 다른 다섯 겹을 겹친다. 새로 나는 동안(uFly) 16m 안에만 그린다. (수원화성의 look.js에서 가져옴)
export const TURF = `uniform float uFly; float turf(vec2 p, float cd){
  float v=.46; vec3 z=texture2D(uN,p*.47).rgb; float clump=z.b; vec2 w=(z.rg-.5)*.18;
  for(int i=0;i<5;i++){ float n=float(i); if(n>2.&&cd>4.) break; float a=n*2.4+.5, c=cos(a), s=sin(a); vec2 q=(mat2(c,-s,s,c)*(p+w)+n*vec2(3.7,1.9))*vec2(34.-n*2.2,8.5-n*.7); q.y+=h21(vec2(floor(q.x),n))*7.; vec2 k=floor(q), f=fract(q)-.5; float h=h21(k+n*17.), j=h21(k+n*31.+5.), t=f.y+.5;
    f.x-=(h-.5)*.45+(j-.5)*.8*t*t; float wd=.17*(1.-t*t*.9), e=.05+.035*cd; v=mix(v,(.50+.85*t)*(.72+.56*j),smoothstep(wd+e,wd-e,abs(f.x))*step(.30-.25*clump,h)*smoothstep(0.,.05,t)); }
  return v*1.12; }
`;
