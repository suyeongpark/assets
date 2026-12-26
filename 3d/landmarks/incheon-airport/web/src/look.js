import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { F3 } from './geo.js';
import { baseUniforms, H21, haze, thicken, makePatch, relief } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다
export const MAP = [-1750, -3500, 3500, 5000];      // 밤에 바닥을 비추는 등을 모은 그림의 범위 [x, y, 너비, 길이]
const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uPx: { value: .001 }, uSunC: { value: new THREE.Vector3() }, uLM: { value: blank }, uIn: { value: 0 }, uBeacon: { value: 0 } };
const f = v => v.toFixed(2);
export const HEAD = `uniform sampler2D uN,uWN,uLM; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform float uNight,uLamp,uCity,uT,uPx,uIn,uBeacon;
${H21}${haze('42000.', '1.25')}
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
