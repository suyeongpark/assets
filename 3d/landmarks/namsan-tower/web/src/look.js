import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, thicken, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
//   uTw: 탑 조명의 빛깔, uLM: 가로등과 광장 등이 땅에 만드는 빛(가운데 1280m), uSea: 봄(x), 가을(y), 겨울(z)의 정도, uIn: 전망층 안에서 보는지
//   uVeil: 새가 되었을 때 카메라에서 이만큼[m] 안의 나뭇잎을 그리지 않는다. 꺼져 있을 때는 0   uFly: 새로 나는 동안 1. 가까운 땅을 더 잘게 그린다
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const U = { ...baseUniforms(S), uTw: { value: v3(.03, .22, 1) }, uBeacon: { value: 0 }, uPx: { value: .001 }, uLM: { value: null }, uSea: { value: v3() }, uIn: { value: 0 }, uM: { value: null }, uTM: { value: new THREE.Matrix4() }, uVeil: { value: 0 }, uFly: { value: 0 } };
export const HEAD = `uniform sampler2D uN,uLM; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw,uSea; uniform float uNight,uLamp,uCity,uBeacon,uT,uPx,uIn;
${H21}${haze('15500.', '1.35')}
float lamps(vec3 w){ vec2 u=vec2(w.x,-w.z)/1280.+.5; return texture2D(uLM,u).r*step(abs(u.x-.5),.499)*step(abs(u.y-.5),.499); }
`;
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 부풀리고 그만큼 옅게 한다
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx,uT; uniform sampler2D uN;', wrap: ({ thin = 0, px = .5, most, ...o }) => ({ ...o, pre: (o.pre || '') + thicken(thin, px, most) }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
