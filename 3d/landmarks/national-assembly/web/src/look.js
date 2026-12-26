import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch, thicken } from '../../../../shared/shader.js';
import { waterNormals } from '../../../../shared/noise.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다
export const LAMPS = [];           // 앞마당과 기단의 가로등 자리(모델과 같은 값). 밤에 바닥에 빛 웅덩이를 만든다
for (const s of [-1, 1]) { for (let y = -300; y < -128; y += 21) if (Math.abs(y + 223) > 24) LAMPS.push([s * 11, -y]); for (let x = 30; x < 96; x += 21) LAMPS.push([s * x, 121]); for (const [x, y] of [[46, -60], [60, -60], [78, -60], [78, -30], [78, 30], [78, 60], [52, 60], [31, 60]]) LAMPS.push([s * x, -y]); LAMPS.push([s * 15.5, 92.5]); }
export const V3 = (...a) => new THREE.Vector3(...a);
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uLate: { value: 0 }, uTw: { value: V3(.8, 1, .92) }, uSeason: { value: V3(1, 0, 0) }, uPx: { value: .001 }, uL: { value: LAMPS.map(p => new THREE.Vector2(...p)) },
  uSunC: { value: V3() }, uSkyC: { value: V3() }, uHouse: { value: 0 }, uMeet: { value: 0 }, uIn: { value: 0 } };
export const HEAD = `uniform sampler2D uN,uWN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw,uSeason,uSunC,uSkyC; uniform float uNight,uLamp,uCity,uLate,uT,uPx,uHouse,uMeet,uIn;
${H21}vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); }\n${haze('9000.', '1.25')}`;
export const POOL = `uniform vec2 uL[${LAMPS.length}]; float pool(vec3 w){ float s=0.; if(max(abs(w.x),abs(w.z-110.))<215.) for(int i=0;i<${LAMPS.length};i++){ vec2 d=w.xz-uL[i]; s+=1./(1.+dot(d,d)*.085); } return min(s,1.6); }\n`;
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin; ', vhead: 'uniform float uPx;', wrap: ({ thin = 0, px = .5, pre = '', ...o }) => ({ ...o, pre: pre + (thin ? thicken(thin, px) : 'vThin=1.;') }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const sheet = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
