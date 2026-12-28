import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { F3 } from './geo.js';
import { baseUniforms, H21, haze, thicken, makePatch, relief } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다
export const MAP = [-1750, -3500, 3500, 5000];      // 밤에 바닥을 비추는 등을 모은 그림의 범위 [x, y, 너비, 길이]
const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uPx: { value: .001 }, uSunC: { value: new THREE.Vector3() }, uLM: { value: blank }, uIn: { value: 0 }, uBeacon: { value: 0 }, uVeil: { value: 0 }, uFly: { value: 0 } };      // uVeil: 새가 되었을 때 카메라에서 이만큼[m] 안의 나뭇잎을 그리지 않는다   uFly: 새로 나는 동안 1. 가까운 땅과 물을 더 잘게 그린다
const f = v => v.toFixed(2);
export const HEAD = `uniform sampler2D uN,uWN,uLM; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform float uNight,uLamp,uCity,uT,uPx,uIn,uBeacon,uFly;
${H21}${haze('42000.', '1.25')}
// 새의 눈높이에서만 쓰는 잔무늬(-.4~.4쯤). d: 카메라에서의 거리
float grain(vec2 q, float d){ vec2 a=mat2(.80,.60,-.60,.80)*q, b=mat2(.28,.96,-.96,.28)*q; return (texture2D(uN,q*.083).g-.5)*.45*exp(-d*.03)+(texture2D(uN,a*.29).b-.5)*.55*exp(-d*.08)+(texture2D(uN,b*1.07).g-.5)*.55*exp(-d*.25)+(texture2D(uN,a*3.7).r-.5)*.70*exp(-d*.50); }
// 제2여객터미널 안인 정도
float inHall(vec3 w){ return smoothstep(195.2,194.7,abs(w.x))*step(${f(F3 - .4)},w.y)*step(w.y,41.)*step(-w.z,-14.+.0006*w.x*w.x+.25)*step(-193.6,-w.z); }
// 안의 빛: 앞뒤 유리벽에 가까울수록 하늘빛이 많고, 등은 고르게 비춘다
vec3 hallLight(vec3 w, vec3 n){ float a=-14.+.0006*w.x*w.x+w.z, b=193.5-w.z, core=smoothstep(-92.,-97.,-w.z)*smoothstep(-140.,-135.,-w.z); float win=exp(-max(a,0.)*.020)*(.55+.45*max(0.,-n.z))+exp(-max(b,0.)*.030)*(.55+.45*max(0.,n.z)); vec3 sky=uHor*.75+uZen*.55; sky=mix(sky,vec3(dot(sky,vec3(.33))),.45);
  float dn=n.y>0.?.62+.38*n.y:.62-.42*n.y; return sky*(win*.72+.20)+vec3(1.,.90,.76)*(.24+.34*uLamp)*dn; }
// 밤의 바닥 불빛: r 흰 등, g 주황 등
vec3 lampAt(vec3 w){ if(uLamp<.01) return vec3(0.); vec3 mo=vec3(.062,.074,.104)*uNight; vec2 q=(vec2(w.x,-w.z)-vec2(${f(MAP[0])},${f(MAP[1])}))/vec2(${f(MAP[2])},${f(MAP[3])}); if(any(greaterThan(abs(q-.5),vec2(.5)))) return mo; vec4 t=texture2D(uLM,q); return (vec3(1.,.93,.80)*t.r+vec3(1.,.66,.34)*t.g)*uLamp*exp(-max(w.y-9.,0.)*.055)+mo; }
`;
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 법선 쪽으로 부풀려 깜박임을 막는다. bump: 높이 hg. night: 밤에 드러나는 최소 밝기
const LIT = 'float ih=inHall(vW); { vec3 wn=normalize(vN0)*(gl_FrontFacing?1.:-1.); totalEmissiveRadiance+=diffuseColor.rgb*(ih>.5?hallLight(vW,wn):lampAt(vW)*(.42+.58*max(wn.y,0.)+.25*max(-wn.y,0.))); }';
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx,uT;', wrap: ({ thin = 0, px = .5, pre = '', bump, emit = '', occ = '', plain, ...o }) => ({ ...o, pre: pre + thicken(thin, px), ...(bump ? { bump: relief(bump) } : {}), emit: (plain ? '' : LIT) + emit, occ: (plain ? '' : 'reflectedLight.indirectDiffuse*=mix(1.,.10,ih); reflectedLight.indirectSpecular*=mix(1.,.30,ih);') + occ }) });
// 수식만 다른 재질 여럿을 한 셰이더에 담는다. 어느 것인지는 재질마다의 값(uPart)으로 고른다. 처음 열 때 만들 셰이더가 그만큼 준다
//   parts(재질들, 자리): 그 자리에 넣을 코드   give(재질, 값): 재질에만 있는 값을 더한다
export const parts = (C, f) => { const M = new Map(); Object.keys(C).forEach((n, i) => { const c = C[n][f]; if (c) M.set(c, [...(M.get(c) ?? []), i]); }); return [...M].map(([c, I]) => `if(${I.map(i => 'uPart==' + i).join('||')}){ ${c} }`).join('\n else '); };
export const give = (m, u) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, u); }; return m; };
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 땅에 내려앉은 새의 눈높이에서 보는 풀밭의 밝기(평균 1쯤). 칸마다 끝이 가늘어지는 잎 하나를 두고, 방향과 크기가 다른 다섯 겹을 겹친다. 새로 나는 동안(uFly) 16m 안에만 그린다. (보성 녹차밭의 look.js에서 가져옴)
export const TURF = `float turf(vec2 p, float cd){
  float v=.46; vec3 z=texture2D(uN,p*.47).rgb; float clump=z.b; vec2 w=(z.rg-.5)*.18;
  for(int i=0;i<5;i++){ float n=float(i); if(n>2.&&cd>4.) break; float a=n*2.4+.5, c=cos(a), s=sin(a); vec2 q=(mat2(c,-s,s,c)*(p+w)+n*vec2(3.7,1.9))*vec2(34.-n*2.2,8.5-n*.7); q.y+=h21(vec2(floor(q.x),n))*7.; vec2 k=floor(q), f=fract(q)-.5; float h=h21(k+n*17.), j=h21(k+n*31.+5.), t=f.y+.5;
    f.x-=(h-.5)*.45+(j-.5)*.8*t*t; float wd=.17*(1.-t*t*.9), e=.05+.035*cd; v=mix(v,(.50+.85*t)*(.72+.56*j),smoothstep(wd+e,wd-e,abs(f.x))*step(.30-.25*clump,h)*smoothstep(0.,.05,t)); }
  return v*1.12; }
`;
