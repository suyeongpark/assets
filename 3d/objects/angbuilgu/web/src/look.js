import * as THREE from 'three';
import { S } from './time.js';
import { baseUniforms, H21, haze, air, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. uLow: 해가 낮은 정도, uDull: 구름이 해를 가린 정도, uPow: 햇빛의 세기
export const U = { ...baseUniforms(S), uLow: { value: 0 }, uDull: { value: 0 }, uPow: { value: 0 }, uSunC: { value: new THREE.Vector3() } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform float uNight,uLamp,uCity,uT,uLow,uDull,uPow;
${H21}${haze('150.', '1.4')}
vec4 tn(vec3 p, vec3 n){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z+1e-5; return texture2D(uN,p.zy)*w.x+texture2D(uN,p.xz+.37)*w.y+texture2D(uN,p.xy+.71)*w.z; }
float cov(float d, float px){ return clamp(d/px+.5,0.,1.); }
`;
export const patch = makePatch({ uniforms: U, head: HEAD });
export const std = (o, p = {}) => patch(new THREE.MeshStandardMaterial(o), p), phys = (o, p = {}) => patch(new THREE.MeshPhysicalMaterial(o), p);
export const geo = m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(m.c, 2)); g.setIndex(m.i); return g; };
