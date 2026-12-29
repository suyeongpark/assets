import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
import { smooth } from '../../../../shared/noise.js';
// 모든 재질이 함께 쓰는 값과 셰이더: 실내의 어둠, 등불, 눈, 자른 면
export const YH = 12.35, HX = 30.22, HY = 4.365, ZF = .45, BAY = 60.44 / 15;
export const P = (x, y, z) => new THREE.Vector3(x, z, -y);       // 모델 좌표(z 위) -> 화면 좌표(y 위)

// ── 밤의 등불. 자리는 꾸민 것이다. [시작, 끝, 색, 세기, 닿는 거리]
const W1 = [1, .60, .27], W2 = [1, .72, .42], W3 = [1, .50, .20], L = [], light = (a, b, c, k, r) => L.push([P(...a), P(...b), new THREE.Vector3(...c).multiplyScalar(k), r]);
for (const y of [-YH + HY + .9, YH - HY - .9]) for (const x of [-24, -12, 12, 24]) light([x - 1.5, y, 3.3], [x + 1.5, y, 3.3], W2, .62, 2.7);
for (const x of [-26, -20, -14, -8, 8, 14, 20, 26]) light([x - 1, -YH - HY - .8, 3.35], [x + 1, -YH - HY - .8, 3.35], W2, .95, 2.5); light([-HX - .9, -YH - 2, 3.3], [-HX - .9, -YH + 2, 3.3], W2, .8, 2.4); light([-HX - .9, YH - 2, 3.3], [-HX - .9, YH + 2, 3.3], W2, .8, 2.4);
light([-.9, -23.4, 2.6], [.9, -23.4, 2.6], W2, 1.1, 2.6); light([-1, -20, 2.4], [1, -20, 2.4], W2, .7, 2); light([0, -26, -1.6], [0, -30.5, -4.6], W1, .55, 2.6); light([-1, -YH - HY - 1, 3.2], [1, -YH - HY - 1, 3.2], W2, .9, 2.2); light([-1, -YH + HY + 1, 3.1], [1, -YH + HY + 1, 3.1], W2, .8, 2.4); light([-1, YH - HY - 1, 3.1], [1, YH - HY - 1, 3.1], W2, .9, 2.4);
for (const x of [-26, -14, 14, 26]) light([x - 3, -23.2, -1.9], [x + 3, -23.2, -1.9], W1, 1.0, 2.2);
for (const [x, y, z] of [[-1.6, -84.5, -9.4], [-8.5, -34, -5.6], [16.5, -58.5, -5.6], [-8.6, -58.5, -5.6]]) light([x, y, z + 2], [x, y, z + 2], W1, 1.0, 2.4);
export const LANTERNS = L.slice(-4).map(([a]) => [...a, .5]);      // 석등과 마당의 등. 비와 눈이 올 때 둘레가 뿌옇게 빛난다
light([5.6, -83.2, -9.1], [5.6, -83.2, -9.1], W2, .9, 3); light([-9, -58.6, -4], [16, -58.6, -4], W1, .55, 2.6); light([-8, -56.4, .2], [15, -56.4, .2], W2, .95, 2.6); light([3.8, -64, -8], [3.8, -67, -9], W1, .5, 2.6); light([-10, -96.5, -6.6], [22, -96.5, -6.6], W2, .55, 2.8); light([-11, -98, -6.4], [-11, -72, -6.4], W2, .5, 2.6); light([22.8, -96, -6.4], [22.8, -68, -6.4], W2, .5, 2.6); light([-36, -51, -2.4], [-26, -51, -2.4], W2, .5, 2.4); light([-24.6, -3, 2.4], [-24.6, 3, 2.4], W2, .5, 1.8); light([25.8, -3, 2.4], [25.8, 3, 2.4], W2, .5, 1.8);
// 화소마다 등을 다 더하면 느리다. 공간 격자에 빛의 양과 방향을 미리 담아 두고 한 번에 읽는다.
const G0 = new THREE.Vector3(-48, -11, -26), GS = new THREE.Vector3(96, 18, 132), GN = [128, 28, 176]; let gridE, gridD;
{
  const [nx, ny, nz] = GN, E = new Uint16Array(nx * ny * nz * 4), D = new Uint8Array(nx * ny * nz * 4).fill(128), F = THREE.DataUtils.toHalfFloat, a = new THREE.Vector3(), b = a.clone(), l = a.clone(), acc = new Float32Array(nx * ny * nz * 6), n = [nx, ny, nz];
  for (const [A, B, C, R] of L) {
    const reach = R * 4.6, lo = k => Math.max(0, Math.floor((Math.min(A.getComponent(k), B.getComponent(k)) - reach - G0.getComponent(k)) / GS.getComponent(k) * n[k])), hi = k => Math.min(n[k] - 1, Math.ceil((Math.max(A.getComponent(k), B.getComponent(k)) + reach - G0.getComponent(k)) / GS.getComponent(k) * n[k])); b.subVectors(B, A); const bb = Math.max(b.lengthSq(), 1e-6);
    for (let z = lo(2); z <= hi(2); z++) for (let y = lo(1); y <= hi(1); y++) for (let x = lo(0); x <= hi(0); x++) {
      a.set(G0.x + (x + .5) / nx * GS.x, G0.y + (y + .5) / ny * GS.y, G0.z + (z + .5) / nz * GS.z); l.subVectors(a, A); const k = Math.min(1, Math.max(0, l.dot(b) / bb)); l.subVectors(A, a).addScaledVector(b, k); const d = l.length(); if (d > reach) continue;
      const w = 1 / (1 + d * d / (R * R) * 1.6) * (1 - smooth(R * 1.6, reach, d)), q = ((z * ny + y) * nx + x) * 6; acc[q] += C.x * w; acc[q + 1] += C.y * w; acc[q + 2] += C.z * w; l.multiplyScalar(w * C.x / Math.max(d, .4)); acc[q + 3] += l.x; acc[q + 4] += l.y; acc[q + 5] += l.z;
    }
  }
  for (let i = 0; i < nx * ny * nz; i++) { const q = i * 6, m = Math.max(acc[q], 1e-5); for (let k = 0; k < 3; k++) { E[i * 4 + k] = F(acc[q + k]); D[i * 4 + k] = 127.5 + 127.5 * Math.max(-1, Math.min(1, acc[q + 3 + k] / m)); } }
  const tex = (d, t) => { const x = new THREE.Data3DTexture(d, nx, ny, nz); x.type = t; x.format = THREE.RGBAFormat; x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; return x; }; gridE = tex(E, THREE.HalfFloatType); gridD = tex(D, THREE.UnsignedByteType);
}

// uIn: 카메라가 판전 안에 있는 정도, uSM: 해의 그림자 좌표, uCut: 이보다 +x쪽은 잘라 낸다, uSnow: 쌓인 눈, uPowder: 나무에 얹힌 눈, uSea: 계절(봄, 여름, 가을, 겨울)
export const U = { ...baseUniforms(S), uSunCol: { value: new THREE.Vector3() }, uE: { value: gridE }, uD: { value: gridD }, uIn: { value: 0 }, uSM: { value: new THREE.Matrix4() }, uCut: { value: 99 }, uSnow: { value: 0 }, uPowder: { value: 0 }, uSea: { value: new THREE.Vector4(0, 0, 1, 0) }, uEq: { value: S.eq } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunCol; uniform float uNight,uLamp,uT,uIn,uCut,uSnow; uniform vec4 uSea; uniform mat4 uSM; uniform mat3 uEq; uniform mediump sampler3D uE,uD;
${H21}${haze('9000.', '1.15', '.86')}
vec3 hallp(vec3 w){ return vec3(w.x, w.y-${ZF}, abs(w.z)-${YH}); }                                                          // 두 판전을 한 자리에 겹친 좌표
vec2 warp(vec2 p){ return p+(texture2D(uN,p*.013).rg-.5)*9.+(texture2D(uN,p*.11).ba-.5)*1.6; }                               // 되풀이되는 무늬가 줄지어 보이지 않게 자리를 흩는다
float grit(vec2 p){ return texture2D(uN,p).r-texture2D(uN,p,3.).r; }                                                         // 큰 얼룩을 뺀 잔무늬
float hip(vec3 h){ return min(${HY}-abs(h.z),${HX}-abs(h.x)); }
float indoor(vec3 w){ vec3 h=hallp(w); return step(abs(h.x),${HX})*step(abs(h.z),${HY})*step(-.4,h.y)*step(h.y,4.9+hip(h)*.62); }
float eaves(vec3 w){ vec3 h=hallp(w); return smoothstep(${(HX + 1.9).toFixed(2)},${(HX + 1.2).toFixed(2)},abs(h.x))*smoothstep(${(HY + 1.9).toFixed(2)},${(HY + 1.2).toFixed(2)},abs(h.z))*step(h.y,4.3+max(0.,hip(h)*.6)); }
// 안쪽 등: 통로 위에 기둥 칸마다 하나씩 매단 것으로 본다
vec3 inner(vec3 w, vec3 n){ vec3 h=hallp(w); float s=sign(h.z); vec3 l=vec3((floor(h.x/${(2 * BAY).toFixed(4)})+.5)*${(2 * BAY).toFixed(4)}-h.x,3.55-h.y,s*1.62-h.z); float sz=w.z<0.?-1.:1.; l.z*=sz; float d=length(l); return vec3(1.,.58,.26)*(max(dot(n,l/d),0.)*.95+.10)*1.25/(1.+d*d*.38); }
// 법보전 불단의 촛불은 낮에도 켜 둔다
vec3 altar(vec3 w, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<2;i++){ vec3 l=vec3(i==0?-1.25:1.25,2.55,-11.2)-w; float d=length(l); s+=vec3(1.,.62,.30)*(max(dot(n,l/d),0.)*.9+.06)*.75/(1.+d*d*1.1); } return s*step(length(w-vec3(0.,2.,-12.)),3.6)*step(90.,uCut); }
vec3 lamps(vec3 w, vec3 n){ vec3 q=w+n*.12; if(w.z<-8.&&w.z>-16.&&abs(w.x)<3.&&indoor(q)>.5) return altar(w,n)+inner(w,n)*uLamp*mix(2.4,1.,uIn); if(uLamp<.01) return vec3(0.); if(indoor(q)>.5) return inner(w,n)*uLamp*mix(2.4,1.,uIn); vec3 g=(w+n*.35-vec3(${G0.toArray()}))/vec3(${GS.toArray()}), s=vec3(0.); if(all(greaterThan(g,vec3(0.)))&&all(lessThan(g,vec3(1.)))){ vec3 e=texture(uE,g).rgb, d=texture(uD,g).rgb*2.-1.; s=e*(max(dot(n,d),0.)*.9+.12); } return s*uLamp; }
`;
const OCC = `{ vec3 nW=normalize(vN0)*(gl_FrontFacing?1.:-1.); vec3 q=vW+nW*.12, h=hallp(q); float in_=indoor(q);
  float k=in_>.5 ? (uCut<90.?1.05:.045)+.17*exp(-(${HY}-abs(h.z))*1.0)*(.5+.5*smoothstep(-.2,1.2,h.y)*smoothstep(4.4,3.2,h.y)) : mix(1.,.50+.30*max(-nW.y*.0+abs(nW.z),0.),eaves(q)*smoothstep(-.6,3.6,h.y));
  reflectedLight.indirectDiffuse*=k*mix(vec3(1.),vec3(1.10,1.,.84),1.-uNight); reflectedLight.indirectSpecular*=in_>.5?k*.6:k; if(in_>.5) reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunCol*vec3(1.,.86,.66)*.020*(.6+.4*max(nW.y*-.6+.4,0.))*smoothstep(0.,.3,uSun.y); }`;
const SNOW = `{ vec3 nW=normalize(vN0)*(gl_FrontFacing?1.:-1.); float s=uSnow*smoothstep(.42,.80,nW.y+(texture2D(uN,vW.xz*.31).r-.5)*.35)*(1.-eaves(vW)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90)*(.88+.2*texture2D(uN,vW.xz*.9).g),s*.94); }`;
// 자른 면: 속이 찬 물체의 안쪽(뒷면)이 보이면 한 가지 색으로 칠한다
const SECTION = 'if(uCut<90.&&vW.x>uCut) discard;';
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vI;', wrap: ({ leaf, sway, cut = true, emit = '', albedo = '', snow = true, ...o }) => ({ ...o, pre: 'vI=0.;' + (sway ? 'transformed.x+=sin(uT*1.1+position.y*.6+instanceMatrix[3].x*.3)*.0045*position.y; transformed.z+=cos(uT*.9+position.x+instanceMatrix[3].z*.3)*.003*position.y;' : ''), inst: 'vI=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);' + (o.inst ?? ''),
  albedo: (leaf || !cut ? '' : SECTION) + albedo + (snow && !leaf ? SNOW : ''), occ: leaf ? '' : OCC,
  emit: `{ vec3 nW=normalize(vN0)${leaf ? '' : '*(gl_FrontFacing?1.:-1.)'}; totalEmissiveRadiance+=diffuseColor.rgb*lamps(vW,nW)*1.25; }\n` + emit,
  edit: f => { if (leaf) return f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); return f.replace('gl_FragColor.rgb=hazed(', ' if(uCut<90.&&!gl_FrontFacing&&uCut-vW.x<1.2) gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.55,.33,.17)*(.25+.5*uSunCol.r*.2),.75);\n gl_FragColor.rgb=hazed('); } }) });
export const std = (o, p = {}) => patch(new THREE.MeshStandardMaterial(o), p);
