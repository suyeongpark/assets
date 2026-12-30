import * as THREE from 'three';
import { S } from './day.js';
import { smooth } from '../../../../shared/noise.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
import { roomUniforms, ROOM_GLSL, LIT } from './room.js';
import ROOM from './inside.json';
// 재질과 밤 조명. 모델 좌표(x 동, y 북, z 위) -> 화면 좌표(x, 위, -북)
export const P = (x, y, z) => new THREE.Vector3(x, z, -y);
export const ZC = 7, ZG = 4.2;      // 대웅전 마당과 극락전 마당의 높이

// ── 밤 조명: 선분 모양의 등. [시작, 끝, 색, 세기, 닿는 거리]
export const LIGHTS = [];
const W1 = [1, .60, .27], W2 = [1, .70, .40], W3 = [1, .50, .20];
const light = (a, b, c, k, r) => LIGHTS.push([P(...a), P(...b), new THREE.Vector3(...c).multiplyScalar(k), r]);
for (const x of [-11.25, 11.25]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) light([x + i * 3.5, 14.4 + j * 3.5, ZC + .15], [x + i * 3.5, 14.4 + j * 3.5, ZC + .15], W2, 1.6, 4.8);
light([-28, -13.2, .2], [-9, -12.5, .2], W1, 1.5, 3.6); light([9, -12.5, .2], [28, -12, .2], W1, 1.5, 3.6);
light([-5.5, -17, .2], [-5.5, -21, .2], W1, 1.1, 3.4); light([5.5, -17, .2], [5.5, -21, .2], W1, 1.1, 3.4);
light([-65, -6.8, .2], [-52, -6.8, .2], W1, 1.3, 3.2); light([-40, -6.8, .2], [-30.5, -6.8, .2], W1, 1.3, 3.2);
light([-46, -15, .4], [-46, -15, .4], W1, 1.0, 5);
light([-18.5, -5.2, 3.2], [-8, -5.2, 3.2], W1, 1.2, 2.6); light([8, -5.2, 3.2], [28, -5.2, 3.2], W1, 1.2, 2.6);
light([-23.7, -6.3, 3.5], [-23.7, -5.5, 3.5], W1, 1.3, 2.6);
light([-3.5, -2.2, ZC + 1.6], [3.5, -2.2, ZC + 1.6], W3, 1.2, 2.6); light([-23.7, -2, ZC + 1.7], [-23.7, 3, ZC + 1.7], W3, 1.2, 2.4);
light([24.9, -2, ZC + 1.7], [24.9, 3, ZC + 1.7], W3, 1.2, 2.4); light([-49, -1.5, ZG + 1.6], [-43, -1.5, ZG + 1.6], W3, 1.2, 2.4);
light([-19, .45, ZC + 2.1], [-6, .45, ZC + 2.1], W3, .85, 1.9); light([6, .45, ZC + 2.1], [21, .45, ZC + 2.1], W3, .85, 1.9);
light([24.9, 8, ZC + 2.1], [24.9, 62, ZC + 2.1], W3, .85, 1.9); light([-23.7, 8, ZC + 2.1], [-23.7, 62, ZC + 2.1], W3, .85, 1.9);
light([-62.8, 2, ZG + 2.1], [-62.8, 37, ZG + 2.1], W3, .8, 1.9); light([-60, .45, ZG + 2.1], [-51, .45, ZG + 2.1], W3, .8, 1.9);
light([-41, .45, ZG + 2.1], [-29, .45, ZG + 2.1], W3, .8, 1.9); light([-60, 38.6, ZG + 2.1], [-29, 38.6, ZG + 2.1], W3, .8, 1.9);
light([-7.5, 24.4, ZC + .5], [7.5, 24.4, ZC + .5], W2, 1.25, 3.6); light([-4, 33.5, ZC + 3.4], [4, 33.5, ZC + 3.4], W3, 1.5, 3.2);
light([-51, 13.6, ZG + .4], [-41, 13.6, ZG + .4], W2, 1.1, 3.3); light([-48, 21, ZG + 3.2], [-44, 21, ZG + 3.2], W3, 1.4, 3);
light([-13, 55.2, ZC + .5], [13, 55.2, ZC + .5], W2, 1.0, 3.2);
light([0, 17.6, ZC + 2.2], [0, 17.6, ZC + 2.2], W3, .7, 1.8); light([-19, 32.1, ZC + 2.1], [-11, 32.1, ZC + 2.1], W3, .85, 1.9);
light([11, 32.1, ZC + 2.1], [19, 32.1, ZC + 2.1], W3, .85, 1.9);
light([-27, -30, .3], [-27, -30, .3], W2, 1.1, 5); light([33, -11, 1], [33, -11, 1], W2, 1.1, 5);
// 등이 많아 화소마다 더하면 느리다. 공간 격자에 [색, 세기]와 [평균 방향]을 미리 담아 두고 한 번에 읽는다.
const G0 = new THREE.Vector3(-74, -1, -70), GS = new THREE.Vector3(122, 24, 106), GN = [150, 32, 130];
function bake() {
  const [nx, ny, nz] = GN, E = new Uint16Array(nx * ny * nz * 4), D = new Uint8Array(nx * ny * nz * 4).fill(128), F = THREE.DataUtils.toHalfFloat, a = new THREE.Vector3(), b = new THREE.Vector3(), l = new THREE.Vector3(), acc = new Float32Array(nx * ny * nz * 6);
  for (const [A, B, C, R] of LIGHTS) {
    const reach = R * 5.4, i0 = (v, k, n) => Math.max(0, Math.floor((v - reach - G0.getComponent(k)) / GS.getComponent(k) * n)), i1 = (v, k, n) => Math.min(n - 1, Math.ceil((v + reach - G0.getComponent(k)) / GS.getComponent(k) * n));
    b.subVectors(B, A); const bb = Math.max(b.lengthSq(), 1e-6);
    for (let z = i0(Math.min(A.z, B.z), 2, nz); z <= i1(Math.max(A.z, B.z), 2, nz); z++) for (let y = i0(Math.min(A.y, B.y), 1, ny); y <= i1(Math.max(A.y, B.y), 1, ny); y++) for (let x = i0(Math.min(A.x, B.x), 0, nx); x <= i1(Math.max(A.x, B.x), 0, nx); x++) {
      a.set(G0.x + (x + .5) / nx * GS.x, G0.y + (y + .5) / ny * GS.y, G0.z + (z + .5) / nz * GS.z); l.subVectors(a, A);
      const k = Math.min(1, Math.max(0, l.dot(b) / bb)); l.subVectors(A, a).addScaledVector(b, k); const d = l.length(); if (d > reach) continue;
      const w = 1 / (1 + d * d / (R * R) * 1.6) * (1 - smooth(R * 2, reach, d)), q = ((z * ny + y) * nx + x) * 6; acc[q] += C.x * w;
      acc[q + 1] += C.y * w; acc[q + 2] += C.z * w; l.multiplyScalar(w * C.x / Math.max(d, .4)); acc[q + 3] += l.x; acc[q + 4] += l.y;
      acc[q + 5] += l.z;
    }
  }
  for (let i = 0; i < nx * ny * nz; i++) { const q = i * 6, m = Math.max(acc[q], 1e-5); for (let k = 0; k < 3; k++) { E[i * 4 + k] = F(acc[q + k]); D[i * 4 + k] = 127.5 + 127.5 * Math.max(-1, Math.min(1, acc[q + 3 + k] / m)); } }
  const tex = (d, t) => { const x = new THREE.Data3DTexture(d, nx, ny, nz); x.type = t; x.format = THREE.RGBAFormat; x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; return x; };
  return [tex(E, THREE.HalfFloatType), tex(D, THREE.UnsignedByteType)];
}
const [gridE, gridD] = bake();

// ── 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
export const U = { ...baseUniforms(S), uSunCol: { value: new THREE.Vector3() }, uUp: { value: 1 }, uLotus: { value: 0 },
  uE: { value: gridE }, uD: { value: gridD }, ...roomUniforms(ROOM) };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunCol; uniform float uNight,uLamp,uUp,uLotus,uT; uniform mediump sampler3D uE,uD;
${H21}${haze('3000.', '1.2', '.82')}
vec3 lamps(vec3 w, vec3 n){ if(uLamp<.01) return vec3(0.); vec3 g=(w+n*.35-vec3(${G0.toArray()}))/vec3(${GS.toArray()}); vec3 s=vec3(0.); if(all(greaterThan(g,vec3(0.)))&&all(lessThan(g,vec3(1.)))){ vec3 e=texture(uE,g).rgb, d=texture(uD,g).rgb*2.-1.; s=e*(max(dot(n,d),0.)*.9+.12); }
  float cy=exp(-pow(length(w.xz-vec2(0.,-14.))/15.,2.))*smoothstep(6.,8.,w.y)*exp(-max(w.y-10.5,0.)*.35); s+=vec3(1.,.42,.24)*cy*uLotus*.5*(.6+.4*max(n.y,-n.y*.3)); return s*uLamp*mix(.16,1.,uUp); }
${ROOM_GLSL}`;
// 등불에 비친 빛은 모든 재질에 더한다. 집 안에 든 곳은 구운 빛으로 바꾼다. inn: 구운 빛을 정점에 담은 것, roof: 집 안에 들 일이 없는 것, vI: 인스턴스마다 다른 값(0~1)
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vI;', wrap: ({ emit = '', roof, inn, vpars = '', vert = '', pars = '', ...o }) => ({ ...o, vpars: vpars + (inn ? 'attribute vec2 uv1; varying vec2 vBk;' : ''), vert: vert + (inn ? 'vBk=uv1;' : ''), pars: pars + (inn ? 'varying vec2 vBk;' : ''), occ: roof ? '' : LIT(inn), pre: (o.pre ?? '') + 'vI=0.;', inst: 'vI=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);',
  emit: `inH=${roof ? '0.' : 'hallAt(vW)'}; if(inH<.5){ vec3 nW=normalize(vN0)*(gl_FrontFacing?1.:-1.); totalEmissiveRadiance+=diffuseColor.rgb*lamps(vW,nW)*1.25; }\n`+ emit }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
