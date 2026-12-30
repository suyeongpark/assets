import * as THREE from 'three';
import { S } from './day.js';
import LAY from './layout.json';
import { skipDark } from '../../../../shared/stage.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값과 밤 조명. 시각과 계절이 바뀌면 U만 고친다. 자료(LAY)는 x 동쪽, y 북쪽이고 화면은 (x, 위, -북)이다
export const [FX, FY, FW, FH] = LAY.field;      // 꽃밭의 가운데와 반쪽 크기
const lamps = LAY.lamps.map(([x, y]) => new THREE.Vector2(x, -y)), segs = LAY.paths.map(([a, b]) => new THREE.Vector4(a[0], -a[1], b[0], -b[1]));
export const U = { ...baseUniforms(S), uEq: { value: S.eq }, uTw: { value: new THREE.Vector3(1, .6, .24) }, uDim: { value: 1 },
  uLawn: { value: new THREE.Vector3() }, uDry: { value: new THREE.Vector3() }, uLeafA: { value: new THREE.Vector3() }, uLeafB: { value: new THREE.Vector3() }, uLeafN: { value: 1 }, uBloom: { value: new THREE.Vector3() }, 
  uLp: { value: lamps }, uPath: { value: segs }, uField: { value: new THREE.Vector4(FX, -FY, FW, FH) }, uCat: { value: new THREE.Vector4() } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw,uLawn,uDry,uLeafA,uLeafB,uBloom; uniform float uNight,uLamp,uCity,uT,uDim; uniform mat3 uEq; uniform vec2 uLp[${lamps.length}]; uniform vec4 uPath[${segs.length}]; uniform vec4 uField;
${H21}${haze('10500.', '1.2')}
float pools(vec3 w){ float s=0.; if(uLamp<.001) return s; for(int i=0;i<${lamps.length};i++){ vec2 d=w.xz-uLp[i]; s+=1./(1.+dot(d,d)*.09+pow(w.y-3.9,2.)*.05); } return s; }
`;
// 꼭짓점마다 구하는 가로등 빛(vP)
export const POOLV = 'uniform float uLamp; uniform vec2 uLp[' + lamps.length + ']; varying float vP;\n' + HEAD.slice(HEAD.indexOf('float pools'));

// 투광기 넷은 마당 안(반지름 30m)만 비춘다. 그 밖의 점과 돌의 등진 면에서는 그림자를 찾지 않고, 멀리 있는 재질(far)은 아예 계산을 뺀다.
skipDark();
const LB = THREE.ShaderChunk.lights_fragment_begin, SA = LB.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )'), SB = LB.indexOf('#if ( NUM_SUN_LIGHTS > 0 )'), SPOT = LB.slice(SA, SB), LOOP = '#pragma unroll_loop_start', LEND = '#pragma unroll_loop_end';
const LNEAR = LB.slice(0, SA) + SPOT.replace(LOOP, 'if(dot(vW.xz,vW.xz)<900.){\n' + LOOP).replace(LEND, LEND + '\n}').replace('directLight.visible && receiveShadow', 'directLight.visible && receiveShadow && dot(geometryNormal,directLight.direction)>0.') + LB.slice(SB),
  LFAR = LB.slice(0, SA) + LB.slice(SB);

// 꽃밭의 낮은 정원등: 8m 간격으로 엇갈려 놓는다. 셰이더(garden)와 기구 위치(gardenAt)가 같은 식을 쓴다.
const GS = 8;
export const gardenAt = (i, j) => [FX + (i + .5 + .5 * (((j % 2) + 2) % 2) + .13 * Math.sin(i * 1.7 + j * 2.3)) * GS, -FY + (j + .5 + .13 * Math.cos(i * 2.9 + j * 1.3)) * GS];
export const GARDEN = `float garden(vec3 w){ vec2 g=(w.xz-uField.xy)/8.; float j=floor(g.y), k=.5*mod(j,2.), i=floor(g.x-k); vec2 d=(g-vec2(i+.5+k+.13*sin(i*1.7+j*2.3),j+.5+.13*cos(i*2.9+j*1.3)))*8.; float q=dot(d,d); return smoothstep(9.6,0.,q)/(1.+q*.22); }
`;
// 잔디의 결(g0~g3)과 색(lawn)
export const GRASS = `float g0=texture2D(uN,vW.xz*.021).r, g1=texture2D(uN,vW.xz*.13).g, g2=texture2D(uN,vW.xz*.9).b, g3=texture2D(uN,vW.zx*4.1).r; vec3 lawn=mix(uLawn,uDry,clamp(smoothstep(.35,.75,g0*.6+g1*.4)*.75+(g2-.5)*.6,0.,1.))*(.62+.5*g2+.35*g3);`;
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uLeafN,uT;', wrap: ({ far, ...o }) => ({ ...o, edit: f => f.replace('#include <lights_fragment_begin>', far ? LFAR : LNEAR) }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 고양이의 털: 가로등 빛을 받는다
export const fur = (a, b = {}) => std(a, { ...b, vpars: (b.vpars ?? '') + POOLV.replace('float vP;', 'float vLamp;'), vert: (b.vert ?? '') + 'vLamp=pools(vW);', pars: (b.pars ?? '') + 'varying float vLamp;',
  emit: (b.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.66,.34)*vLamp*.9+vec3(.10,.085,.07))*uLamp*uDim;' });
