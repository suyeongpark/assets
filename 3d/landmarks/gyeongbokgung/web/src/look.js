import * as THREE from 'three';
import { S } from './day.js';
import { ROOM, ROOM_EMIT, ROOM_OCC } from './room.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값과 밤 조명. x 동쪽, -z 북쪽이고 광화문 중심이 원점, 궁궐 바닥이 0m다
export const V3 = (...a) => new THREE.Vector3(...a);
// ── 야간 조명: 건물을 두른 네모난 등줄. [중심 x, z, 반폭 x, z, 등 높이, 비추는 위쪽 끝, 거리, 세기]
const RINGS = [
  [0, 0, 14.5, 5.7, 9.2, 13.6, 4.2, 1.5], [0, 0, 13.6, 4.6, 13.7, 22.5, 4.0, 1.3], [0, 0, 17.6, 9.2, .1, 9.1, 5.0, .60],
  [0, -114.8, 9.0, 4.9, 1.0, 8.2, 4.0, 1.0], [0, -114.8, 8.4, 4.2, 8.3, 14.6, 3.2, .9], [0, -201.5, 9.0, 4.9, 1.0, 8.2, 4.0, 1.0], [0, -201.5, 8.4, 4.2, 8.3, 14.6, 3.2, .9],
  [0, -291.5, 18.2, 13.4, 2.9, 12.0, 5.6, 1.5], [0, -291.5, 15.6, 10.8, 12.3, 24.5, 4.6, 1.35], [-93.7, -418, 18.6, 15.7, .4, 6.6, 6.0, 1.0], [-93.7, -418, 22.2, 19.2, .3, 22, 13.0, 2.1], [-93.7, -418, 9, 8, .8, 6.6, 6.0, .7],
  [0, -264.8, 47.2, 57.5, .2, 5.5, 3.6, .55], [0, -158, 47.2, 37, .2, 5.5, 3.2, .35], [0, -396, 17, 9.5, 1.3, 9.5, 4, .6], [0, -350, 10, 7, 1, 10, 4, .6], [-24, 50, 2.3, 2.0, -.7, 4, 2.6, 1.5], [24, 50, 2.3, 2.0, -.7, 4, 2.6, 1.5], [0, 31, 14.1, 24, .25, 2.4, 1.5, .55],
  [159.1, -623.9, 5.8, 5.8, 15.2, 40, 10, 1.7], [141, -677.2, 12.6, 7.8, 7.4, 22, 6, 1.3], [205.4, -656.3, 7, 8.2, 7.4, 26, 7, 1.3], [168.7, -648, 55.5, 66, .3, 7.2, 5, .8], [159.1, -622, 13.2, 14, 7.2, 14.9, 4.5, .7], [-11.4, -717.9, 3.4, 3.2, .4, 11, 5, 1.0]      // 국립민속박물관과 향원정
];
// ── 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
export const U = { ...baseUniforms(S), uTw: { value: V3(1, .58, .18) }, uMask: { value: null }, uGreen: { value: null },
  uRA: { value: RINGS.map(r => new THREE.Vector4(...r.slice(0, 4))) }, uRB: { value: RINGS.map(r => new THREE.Vector4(...r.slice(4))) } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw; uniform float uNight,uLamp,uCity,uT;
${H21}${haze('7600.', '1.25')}`;
// upl(자리, 법선): 등줄이 비추는 빛
export const RINGF = `uniform vec4 uRA[${RINGS.length}],uRB[${RINGS.length}];
float upl(vec3 w, vec3 n){ float s=0.; if(uLamp<.002) return s; for(int i=0;i<${RINGS.length};i++){ vec4 A=uRA[i],B=uRB[i]; vec2 p=w.xz-A.xy, q=clamp(p,-A.zw,A.zw), d=A.zw-abs(p); if(max(abs(p.x)-A.z,abs(p.y)-A.w)>22.||w.y>B.y||w.y<B.x-2.5) continue;
  float ins=1.; if(d.x>0.&&d.y>0.){ ins=1.-smoothstep(3.,6.5,min(d.x,d.y)); if(d.x<d.y) q.x=sign(p.x)*A.z; else q.y=sign(p.y)*A.w; } vec3 L=vec3(q.x-p.x,B.x-w.y,q.y-p.y); float r=length(L)+.05, k=q.x+q.y;
  s+=ins*B.w*max(dot(n,L/r)*.92+.08,0.)/(1.+pow(r/B.z,1.7))*(.82+.18*cos(k*2.1))*smoothstep(B.y,B.y-.6,w.y)*smoothstep(B.x-2.5,B.x-.3,w.y); } return s; }
`;
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uT;', at: { albedo: 'map_fragment' } });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 무늬가 없는 재질. 밤에 내는 빛 c만 다르고 셰이더는 하나를 나눠 쓴다
export const plain = (o, c = [0, 0, 0]) => {
  const m = std(o, { pars: 'uniform vec3 uShine;\n', emit: 'totalEmissiveRadiance+=uShine*uLamp;' }), was = m.onBeforeCompile, v = { value: V3(...c) };
  m.onBeforeCompile = s => { was(s); s.uniforms.uShine = v; }; return m;
};
// nn: 보이는 쪽의 법선   ul: 거기에 닿는 등줄의 빛
export const NN = 'vec3 nn=normalize(vN0)*(gl_FrontFacing?1.:-1.); float ul=upl(vW,nn);';
// 고양이의 털: 밤에는 전각을 비추는 등줄과 방 안의 빛을 함께 받는다
export const fur = (o, p) => std(o, { ...p, pars: RINGF + ROOM + (p.pars ?? ''),
  emit: (p.emit ?? '') + NN + 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*(ul*1.6+.10)+vec3(.05,.07,.12)*.7)*uLamp;' + ROOM_EMIT(() => 'false'), occ: ROOM_OCC });
