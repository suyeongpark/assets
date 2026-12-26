import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
import { lightField, lit } from '../../../../shared/street.js';
// ── 야간 조명. RINGS: 문을 두른 네모난 등줄 [중심 x, z, 반폭 x, z, 등 높이, 비추는 위쪽 끝, 거리, 세기]
export const RINGS = [[0, 0, 13.0, 5.5, 8.7, 12.95, 3.4, 1.15], [0, 0, 12.4, 5.0, 12.95, 20.5, 3.6, 1.1], [0, 0, 16.8, 9.3, .1, 8.75, 5.2, 1.5]];
// 성벽 밑을 따라 놓인 바닥 등 [x0, z0, x1, z1, 거리, 세기]
export const LINES = [[18.6, 8.6, 49.4, 44.2, 3.6, 1.15], [-18.8, 9, -21.7, 14.8, 3.4, 1.]];
export const U = { ...baseUniforms(S), uTw: { value: new THREE.Vector3(1, .58, .18) }, uSnow: { value: 0 }, uClear: { value: 0 }, uNear: { value: null }, uFar: { value: null },
  uRA: { value: RINGS.map(r => new THREE.Vector4(...r.slice(0, 4))) }, uRB: { value: RINGS.map(r => new THREE.Vector4(...r.slice(4))) }, uLA: { value: LINES.map(r => new THREE.Vector4(...r.slice(0, 4))) }, uLB: { value: LINES.map(r => new THREE.Vector2(...r.slice(4))) } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw; uniform float uNight,uLamp,uCity,uT,uSnow,uClear;
${H21}${haze('6800.', '1.2')}// 지붕과 홍예 아래에는 눈이 오지 않는다
float open(vec3 w){ vec2 a=abs(w.xz); return a.x<3.1&&a.y<6.5&&w.y<6.2||a.x<14.6&&a.y<7.4&&w.y>7.4&&w.y<11.6||a.x<14.&&a.y<6.6&&w.y>13.2&&w.y<16.2?0.:1.; }
`;
export const RINGF = `uniform vec4 uRA[${RINGS.length}],uRB[${RINGS.length}],uLA[${LINES.length}]; uniform vec2 uLB[${LINES.length}];
float upl(vec3 w, vec3 n){ float s=0.; if(uLamp<.002||w.y>21.||dot(w.xz,w.xz)>5200.) return s; for(int i=0;i<${RINGS.length};i++){ vec4 A=uRA[i],B=uRB[i]; vec2 p=w.xz-A.xy, q=clamp(p,-A.zw,A.zw), d=A.zw-abs(p); if(max(abs(p.x)-A.z,abs(p.y)-A.w)>22.||w.y>B.y||w.y<B.x-2.5) continue;
  float ins=1.; if(d.x>0.&&d.y>0.){ ins=1.-smoothstep(3.,6.5,min(d.x,d.y)); if(d.x<d.y) q.x=sign(p.x)*A.z; else q.y=sign(p.y)*A.w; } vec3 L=vec3(q.x-p.x,B.x-w.y,q.y-p.y); float r=length(L)+.05, k=q.x+q.y;
  s+=ins*B.w*max(dot(n,L/r)*.92+.08,0.)/(1.+pow(r/B.z,1.7))*(.80+.20*cos(k*1.75))*smoothstep(B.y,B.y-.6,w.y)*smoothstep(B.x-2.5,B.x-.3,w.y); }
  if(w.y<11.) for(int i=0;i<${LINES.length};i++){ vec4 A=uLA[i]; vec2 e=A.zw-A.xy, p=w.xz-A.xy; float u=clamp(dot(p,e)/dot(e,e),0.,1.); vec2 q=p-e*u; vec3 L=vec3(-q.x,.15-w.y,-q.y); float r=length(L)+.05; s+=uLB[i].y*max(dot(n,L/r)*.92+.08,0.)/(1.+pow(r/uLB[i].x,1.7))*(.78+.22*cos(u*length(e)*1.57)); }
  return s; }
`;
// 눈: 위를 보는 면에 얇게 쌓인다. snow: 얼마나 잘 쌓이는지
const wrap = ({ snow = 1, bare = '1.', ...o }) => snow ? { ...o, occ: (o.occ ?? ''), albedo: (o.albedo ?? '') + `{ float sn=uSnow*${snow.toFixed?.(2) ?? snow}*smoothstep(.35,.80,normalize(vN0).y*(gl_FrontFacing?1.:-1.)+(texture2D(uN,vW.xz*.21).r-.5)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.83,.88),clamp(sn*open(vW)*(${bare}),0.,1.)*.93); }` } : o;
export const patch = makePatch({ uniforms: U, head: HEAD, at: { albedo: 'color_fragment' }, wrap }), std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const V3 = (...a) => new THREE.Vector3(...a);
// 가로등이 바닥에 떨어뜨리는 빛(shared/street.js). LF를 가로등에 넘기면 땅, 차, 사람, 나무가 그 빛을 받는다
export const LF = lightField(), lamped = lit(std, LF), night = (o, p = {}) => lamped(o, { snow: 0, ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.72,.42)*uLamp*.16+vec3(.05,.06,.10)*uNight);' });
