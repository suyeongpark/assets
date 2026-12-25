import * as THREE from 'three';
import { noiseTex, waterNormals } from './noise.js';
import { S } from './day.js';
// 모든 재질이 함께 쓰는 값. 시각, 계절, 물때가 바뀌면 이것만 고친다.
const v3 = () => new THREE.Vector3(), one = (v, f = THREE.RedFormat) => { const t = new THREE.DataTexture(new Uint8Array([v]), 1, 1, f); t.needsUpdate = true; return t; };
export const U = { uN: { value: noiseTex }, uWN: { value: waterNormals }, uSun: { value: S.sun }, uHor: { value: S.hor }, uZen: { value: S.zen }, uGlow: { value: S.glow }, uEq: { value: S.eq }, uCloudCol: { value: v3() }, uSunC: { value: v3() }, uNight: { value: 0 }, uLamp: { value: 0 }, uCity: { value: 0 }, uLow: { value: 0 }, uT: { value: 0 }, uPx: { value: .001 }, uTide: { value: 0 }, uSquid: { value: 1 },
  uGrA: { value: v3() }, uGrB: { value: v3() }, uFld: { value: v3() }, uShA: { value: v3() }, uWood: { value: v3() }, uFlower: { value: 0 }, uSilver: { value: 0 }, uSnow: { value: 0 }, uSA: { value: one(128) }, uSB: { value: one(128) } };
export const HEAD = `uniform sampler2D uN,uWN,uSA,uSB; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uGrA,uGrB,uFld,uShA,uWood; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uTide,uSquid,uFlower,uSilver,uSnow; uniform mat3 uEq;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 airCol(vec3 v){ vec2 sh=normalize(uSun.xz+1e-5), vh=normalize(v.xz+1e-5); float a=max(dot(vh,sh),0.); return mix(uHor,uGlow,(pow(a,5.)*.34+pow(a,40.)*.22)*(.35+.65*uLow))*.90; }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/(34000.-14000.*uLow),1.15)); return mix(c,airCol(v/d),f); }
// 물가까지의 거리 [m]. 바다 쪽이 양수
float shoreD(vec2 p){ vec2 a=vec2((p.x+2048.)/3072.,(p.y+1024.)/2048.); if(a.x>.002&&a.x<.998&&a.y>.002&&a.y<.998) return (128.-texture2D(uSA,a).r*255.)/1.5; vec2 b=vec2((p.x+8192.)/16384.,(p.y+8192.)/16384.); if(b.x>.001&&b.x<.999&&b.y>.001&&b.y<.999) return (128.-texture2D(uSB,b).r*255.)*2.; return 254.; }
`;
// 기본 재질에 색(albedo), 발광(emit), 가려짐(occ), 요철(bump: 높이 hg를 계산) 코드를 끼워 넣고 안개를 바꾼다. vW: 월드 위치, vN0: 월드 법선
export function patch(m, { pars = '', vpars = '', pre = '', vert = '', albedo = '', bump = '', emit = '', occ = '', rough = '' }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0; uniform float uT,uFlower,uSilver,uTide;\n' + vpars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + pre).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
      #endif
      vW=(modelMatrix*w).xyz; vN0=normalize(mat3(modelMatrix)*n); ${vert} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;\n' + HEAD + pars).replace('#include <color_fragment>', '#include <color_fragment>\n' + albedo)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (bump ? `{ float hg=0.; ${bump} vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); vec2 dh=clamp(vec2(dFdx(hg),dFdy(hg)),-1.5,1.5); vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr*(gl_FrontFacing?1.:-1.)+1e-9*normal); }` : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emit).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + occ).replace('#include <fog_fragment>', 'gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);');
  }; m.customProgramCacheKey = () => pars + vpars + pre + vert + albedo + bump + emit + occ + rough; return m;
}
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
