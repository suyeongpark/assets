import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { BED, bedTex } from './geo.js';
import { baseUniforms, H21, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각, 물때, 안개가 바뀌면 이것만 고친다.
const v3 = (...a) => new THREE.Vector3(...a);
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uBeacon: { value: 0 }, uPx: { value: .001 }, uSunC: { value: v3() }, uTide: { value: 0 }, uFog: { value: 0 }, uClear: { value: 0 }, uBed: { value: bedTex }, uC1: { value: v3(.1, 1, .5) }, uC2: { value: v3(.8, .92, 1) } };
const f = v => v.toFixed(1);
export const HEAD = `uniform sampler2D uN,uWN,uBed; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uC1,uC2; uniform float uNight,uLamp,uCity,uBeacon,uT,uPx,uTide,uFog,uClear;
// 맑은 낮에 높은 곳에서 볼 때(uClear)는 먼 곳만 옅어진다
float airK(float d){ return 1.-exp(-pow(d/mix(11500.,27000.,uClear),mix(1.25,1.6,uClear))); }
vec3 clearSky(vec3 c, float y){ return mix(c,c*mix(vec3(.74,.93,1.12),vec3(.47,.79,1.12),smoothstep(0.,.35,y)),uClear); }
${H21}
// 해무: 바다에 깔린 안개층. 높이에 따라 옅어지는 짙기를 시선을 따라 적분하고, 층을 지나는 자리의 노이즈로 뭉치게 한다
const float FH=40.;
float fogK(vec3 cam, vec3 v, float d){ if(uFog<.002) return 0.; float y0=max(cam.y,0.), dy=v.y*d, k=dy/FH, a=exp(-y0/FH); float m=abs(k)<.02?d*a:FH*a*(1.-exp(-clamp(k,-60.,60.)))/v.y;
  float hit=abs(v.y)>1e-4?clamp((52.-y0)/v.y,0.,d):d; if((52.-y0)*v.y<0.) hit=min(d,700.); vec2 p=(cam+v*min(hit,9000.)).xz; float n=texture2D(uN,p*.00021+vec2(uT*.0011,uT*.0004)).r*.62+texture2D(uN,p*.00093+vec2(uT*.0021,-uT*.0009)).g*.38; n=mix(n,.5,smoothstep(2500.,7500.,hit));
  return 1.-exp(-m*uFog*mix(.0004,.0105,smoothstep(.30,.72,n))); }
// 안개의 빛깔: 뭉친 곳의 해 쪽은 밝고 뒤쪽은 어둡다. 멀리서는 지평선 빛에 섞인다
vec3 fogCol(vec3 v, float d){ float a=max(dot(v,uSun),0.), t=clamp((52.-cameraPosition.y)/(abs(v.y)<1e-3?1e-3:v.y),0.,min(d,9000.)); vec2 p=(cameraPosition+v*t).xz*.00055+vec2(uT*.0014,0.), l=normalize(uSun.xz+1e-4)*.05; float n0=texture2D(uN,p).r, n1=texture2D(uN,p+l).r; float s=mix(clamp(.5+(n0-n1)*2.6,0.,1.),.5,smoothstep(2500.,7500.,t));
  vec3 c=(uCloudCol*.36+uHor*.36)*mix(.70,1.12,s)+uGlow*pow(a,6.)*.25+vec3(.020,.019,.020)*uLamp; return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.86,(1.-exp(-pow(d/11500.,1.25)))*.85); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v); v/=max(d,1e-3); float h=airK(d); float a=max(dot(v,uSun),0.); c=mix(c,clearSky(mix(uHor,uGlow,pow(a,5.)*.5)*.86,0.),h); float k=fogK(cameraPosition,v,d); return k<.002?c:mix(c,fogCol(v,d),k); }
// 바다 밑과 갯벌의 높이(평균해수면 기준). 자료 밖은 깊은 바다
float bedH(vec2 p){ vec2 u=(vec2(p.x-(${f(BED.x)}),-p.y-(${f(BED.y)}))/${f(BED.s)}+.5)/vec2(${f(BED.n)},${f(BED.m)}); return any(greaterThan(abs(u-.5),vec2(.499)))?-12.:texture2D(uBed,u).r; }
// 사장교 구간의 노면 높이(bridge.py의 zroad와 같은 식)
float zroad(float x){ float d=abs(x), m=min(d,500.); return 83.3-3.05e-5*m*m-.0305*max(0.,d-500.); }
// 케이블 조명: 주탑에서 부챗살로 번지는 빛의 흐름
float fan(vec3 w){ float d=abs(abs(w.x)-400.); return .80+.20*sin(d*.035-uT*.8+w.y*.02); }
`;
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 법선 쪽으로 부풀리고 그만큼 옅게(vThin) 해서 깜박임을 막는다. bump: 높이 hg의 기울기로 법선을 흔든다
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx,uTide,uT;', wrap: ({ thin = 0, px = .62, bump, ...o }) => ({ ...o, pre: 'vThin=1.;' + (thin ? `{ vec4 q=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;
    #endif
    float e=max(0.,${px.toFixed(2)}*uPx*distance((modelMatrix*q).xyz,cameraPosition)-${thin.toFixed(3)}); transformed+=normal*e; vThin=${thin.toFixed(3)}/(${thin.toFixed(3)}+e); }` : ''),
  bump: bump ? `{ float hg=0.; ${bump} vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); vec2 dh=clamp(vec2(dFdx(hg),dFdy(hg)),-1.5,1.5); vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr+1e-9*normal); }` : '' }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
