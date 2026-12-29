import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다
export const U = { ...baseUniforms(S) };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol; uniform float uNight,uLamp,uCity,uT;
${H21}${haze('9000.', '1.25')}`;
export const patch = makePatch({ uniforms: U, head: HEAD });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
