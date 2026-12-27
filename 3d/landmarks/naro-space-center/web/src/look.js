import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, air, thicken, makePatch } from '../../../../shared/shader.js';
import { waterNormals } from '../../../../shared/noise.js';
import { lightField, lit } from '../../../../shared/street.js';
import { skipDark } from '../../../../shared/stage.js';
skipDark();      // 빛이 0인 해나 달은 셈하지 않는다
// 모든 재질이 함께 쓰는 값
//   uH: 카메라의 해발 높이[m], uGeo: 화면의 축을 지구 좌표로 돌리는 행렬, uKm: 구름 무늬의 자리[km], uVeil: 구름 속을 지날 때의 짙기
//   uFire: 엔진 불꽃의 자리(xyz)와 밝기(w), uFrost: 로켓의 성에, uFlood: 투광등
const V3 = (...a) => new THREE.Vector3(...a);
export const U = { ...baseUniforms(S), uLow: { value: 0 }, uEq: { value: S.eq }, uSunC: { value: V3() }, uPx: { value: .001 }, uH: { value: 120 }, uGeo: { value: new THREE.Matrix3() }, uKm: { value: new THREE.Vector2() }, uVeil: { value: 0 }, uFire: { value: new THREE.Vector4(0, 0, 0, 0) }, uFrost: { value: 0 }, uFlood: { value: 0 }, uWave: { value: .7 }, uWN: { value: waterNormals }, uFar: { value: 0 }, uIn: { value: 0 }, uKey: { value: 0 } };
// 공기의 짙기는 8km마다 e배씩 옅어진다. 멀수록, 낮을수록 하늘빛에 묻힌다
export const HEAD = `uniform sampler2D uN,uWN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform vec4 uFire; uniform float uNight,uLamp,uCity,uT,uPx,uLow,uH,uVeil,uFrost,uFlood,uWave,uFar,uIn,uKey; uniform vec2 uKm;
${H21}${air('')}
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), hp=max(uH+v.y,0.); vec3 n=v/max(d,1e-3); float f=1.-exp(-d/8000.*exp(-(uH+hp)*.5/8000.)*.42); vec3 a=mix(mix(uZen,uHor,.72),airCol(n),exp(-uH/9000.)); c=mix(c,a,f); return uVeil>.001?mix(c,mix(uHor,uCloudCol,.4),1.-exp(-d*uVeil/60.)):c; }
`;
// 밤에는 해의 자리에 투광등을 둔다. 발사장 둘레만 비추도록 멀어질수록 줄인다(uKey: 투광등으로 쓰는 정도)
const CHUNK = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=mix(1.,smoothstep(175.,35.,length(vW.xz-vec2(8.,-20.)))*smoothstep(-30.,-4.,vW.y),uKey);'), KEYED = f => f.replace('#include <lights_fragment_begin>', CHUNK);
// 방 안(uIn이 1)에서는 바깥 하늘 대신 벽과 천장에서 되비친 빛을 받는다
const INSIDE = 'if(uIn>.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.97,.92)*(.15+.13*max(vN0.y,0.)+.10*abs(vN0.x)+.04*abs(vN0.z)-.05*min(vN0.y,0.));';
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx,uT; uniform sampler2D uN;', wrap: ({ thin = 0, px = .5, most, ...o }) => ({ ...o, edit: KEYED, emit: (o.emit ?? '') + INSIDE, pre: (o.pre || '') + thicken(thin, px, most) }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 가로등 빛을 받는 재질. 밤에 사람과 길이 새까맣게 묻히지 않게 하늘빛과 투광등의 산란을 조금 더한다
export const LF = lightField(), lamped = lit(std, LF), night = (o, p = {}) => lamped(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=(diffuseColor.rgb+.05)*(vec3(.07,.09,.15)*uNight*1.1+vec3(1.,.93,.82)*uFlood*.34*smoothstep(170.,30.,length(vW.xz-vec2(8.,-20.)))+vec3(1.,.74,.46)*uLamp*.13);' });
export const v3 = a => V3(a[0], a[2], -a[1]);
