import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { $, q } from '../../../../shared/ui.js';
import { baseUniforms, H21, thicken, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다. 길이 단위는 100m
const v3 = () => new THREE.Vector3();
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uSunC: { value: v3() }, uBeacon: { value: 0 }, uPx: { value: .001 }, uHz: { value: 300 }, uBr: { value: 1 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uFly: { value: 0 } };      // uFly: 갈매기가 되어 날면 1. 가까운 물결, 풀, 지붕의 무늬를 더 잘게 그린다
export const HEAD = `uniform sampler2D uN,uWN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform float uNight,uLamp,uCity,uBeacon,uT,uPx,uHz,uBr,uFly; uniform vec4 uTint;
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
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx;', wrap: ({ thin = 0, px = .5, fade = 0, albedo = '', pre = '', ...o }) => ({ ...o, albedo: albedo + (fade ? 'diffuseColor.a*=clamp(vThin*1.15,0.,1.);' : ''), pre: pre + (thin === 'kit' ? KITTHIN : thicken(thin, px, thin * 9)) }) });
const KITTHIN = thicken(1, 1, 9).replace('vThin=1.;', 'vThin=1.; if(uThin.x>0.)').replaceAll('9.0000', 'uThin.x*9.').replaceAll('1.0000', 'uThin.x').replace('1.00*uPx', 'uThin.y*uPx');
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 재질의 이름. 첫 낱말이 무엇의 재질인지를 나타낸다: Water 물, Land 땅과 공원의 바닥(잔디와 포장이 한 그림에 있다), Tree 나무와 풀, Road 찻길과 다리의 바닥, Building 건물과 다리, Prop 작은 물건, People 사람, Vehicle 탈것, Light 빛
export const named = (name, f = std) => (o, p) => { const m = f(o, p); m.name ||= name; return m; };
// 무늬만 다른 재질들이 셰이더 하나를 함께 쓴다. 이름이 같은 묶음의 무늬 코드를 모두 한 셰이더에 담고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 셰이더가 많으면 페이지가 열리기까지 몇 초씩 더 걸린다
//   묶을 재질은 셰이더의 갈래(인스턴스, 양면, 투명)가 같아야 한다. albedo와 emit은 한자리에서 이어 돌고, bump가 쓸 값은 kB에 넣어 넘긴다
const KITS = {}, WORD = /(uniform|varying|attribute)\s+(\w+)\s+([\w\s,]+);/g;
export function kit(name, o, { thin = 0, px = .5, fade, ...p } = {}) {
  const L = KITS[name] ??= [], i = L.push({ ...p, paint: [p.albedo, p.emit].filter(Boolean).join('\n') }) - 1, t = new THREE.MeshStandardMaterial(o);
  const decl = k => { const D = new Set(), F = new Set(); for (const q of L) { const rest = (q[k] || '').replace(WORD, (_, a, b, c) => { c.split(',').forEach(v => D.add(`${a} ${b} ${v.trim()};`)); return ''; }).trim(); if (rest) F.add(rest); } return [...D, ...F].join('\n') + '\n'; };
  const pick = k => { const C = new Map(); L.forEach((q, j) => q[k] && C.set(q[k], [...(C.get(q[k]) ?? []), j])); return C.size === 1 && L.every(q => q[k]) ? [...C.keys()][0] : [...C].map(([c, I]) => `if(${I.map(j => 'uPart==' + j).join('||')}){ ${c} }`).join('\nelse '); };
  t.onBeforeCompile = s => { const m = {}; patch(m, { thin: 'kit', fade, vpars: 'uniform int uPart; uniform vec2 uThin;\n' + decl('vpars'), vert: pick('vert'), pars: 'uniform int uPart;\n' + decl('pars'), albedo: 'vec4 kB=vec4(0.);\n' + pick('paint'), bump: pick('bump') }); m.onBeforeCompile(s); Object.assign(s.uniforms, { uPart: { value: i }, uThin: { value: new THREE.Vector2(thin, px) } }); };
  t.customProgramCacheKey = () => 'kit ' + name; t.userData.kit = name; return t;
}
