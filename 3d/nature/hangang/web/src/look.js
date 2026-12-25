import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { $, q } from '../../../../shared/ui.js';
import { baseUniforms, H21, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다. 길이 단위는 100m
const v3 = () => new THREE.Vector3();
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uSunC: { value: v3() }, uBeacon: { value: 0 }, uPx: { value: .001 }, uHz: { value: 300 }, uBr: { value: 1 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) } };
export const HEAD = `uniform sampler2D uN,uWN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform float uNight,uLamp,uCity,uBeacon,uT,uPx,uHz,uBr; uniform vec4 uTint;
${H21}// 모형의 끝은 안개에 묻힌다
float rim(vec2 p){ vec2 a=abs(p-vec2(2.5,-15.))-vec2(202.5,130.); float n=texture2D(uN,p*.006).r*9.; return smoothstep(-1.,-24.+n,max(a.x,a.y)); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/uHz,1.45)); f=1.-(1.-f)*rim(w.xz); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.80,f); }
vec3 hue(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return mix(c*c,vec3(1.),.05); }
vec3 lightOf(vec3 l){ l=max(l,vec3(0.)); float m=max(l.r,max(l.g,l.b)); l=m*pow(l/max(m,.001),vec3(1.7)); return mix(l,uTint.rgb*m,uTint.a)*uBr; }
`;
// 노면 표시. 한 화소가 덮는 넓이를 셈해 칠하므로 멀어질수록 끊김 없이 옅어진다. f: 한 화소의 길이
export const LINES = `
float lineA(float x,float c,float w,float f){ return clamp((min(x+f*.5,c+w*.5)-max(x-f*.5,c-w*.5))/f,0.,1.); }
float dashI(float x,float d){ return floor(x)*d+min(fract(x),d); }
float dashA(float s,float p,float d,float f){ f/=p; s/=p; return clamp((dashI(s+f*.5,d)-dashI(s-f*.5,d))/f,0.,1.); }
`;
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 법선 쪽으로 부풀려 깜박임을 막는다. fade: 부풀린 만큼 옅게 한다
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx;', wrap: ({ thin = 0, px = .5, fade = 0, albedo = '', ...o }) => ({ ...o, albedo: albedo + (fade ? 'diffuseColor.a*=clamp(vThin*1.15,0.,1.);' : ''), pre: 'vThin=1.;' + (thin ? `{ vec4 q=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;
    #endif
    float e=max(0.,min(${px.toFixed(2)}*uPx*distance((modelMatrix*q).xyz,cameraPosition),${(thin * 9).toFixed(4)})-${thin.toFixed(4)}); transformed+=normal*e; vThin=${thin.toFixed(4)}/(${thin.toFixed(4)}+e); }` : '') }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
