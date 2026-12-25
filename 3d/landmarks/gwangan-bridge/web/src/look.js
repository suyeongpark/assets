import * as THREE from 'three';
import { noiseTex, waterNormals } from './noise.js';
import { S } from './day.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const v3 = () => new THREE.Vector3();
export const U = { uN: { value: noiseTex }, uWN: { value: waterNormals }, uSun: { value: S.sun }, uHor: { value: S.hor }, uZen: { value: S.zen }, uGlow: { value: S.glow }, uCloudCol: { value: v3() }, uNight: { value: 0 }, uLamp: { value: 0 }, uCity: { value: 0 }, uBeacon: { value: 0 }, uT: { value: 0 }, uPx: { value: .001 },
  uC1: { value: v3() }, uC2: { value: v3() }, uPatA: { value: 0 }, uPatB: { value: 0 }, uPatMix: { value: 1 }, uFlash: { value: v3() } };
export const HEAD = `uniform sampler2D uN,uWN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uC1,uC2,uFlash; uniform float uNight,uLamp,uCity,uBeacon,uT,uPx,uPatA,uPatB,uPatMix;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/11500.,1.3)); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.85,f); }
vec3 hue(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return mix(c*c,vec3(1.),.04); }
// 다리 조명 연출. w: 월드 위치. 케이블, 행어, 트러스, 앵커블록, 물 위 반사가 모두 같은 무늬를 쓴다
vec3 ledP(float p, vec3 w){ float x=w.x, h=w.y;
  if(p<.5) return mix(uC1,uC2,.5+.5*sin(x*.0065-uT*.35))*(.86+.14*sin(uT*.9+x*.01));
  if(p<1.5){ float s=.5+.5*sin(x*.030-uT*1.7+h*.035); return mix(uC2*.22,uC1*1.35,s*s); }
  if(p<2.5) return hue(x*.0012+h*.0045-uT*.055);
  if(p<3.5){ vec2 g=floor(vec2(x/3.2,h/3.2+w.z*.05)); float r=h21(g), k=pow(max(0.,sin(uT*(1.2+r*1.8)+r*60.)),14.); return uC1*.30+mix(uC1,vec3(1.),.75)*k*2.6; }
  float col=floor(x/9.46+.5), a=h21(vec2(col,floor(uT*2.2))), b=h21(vec2(col,floor(uT*2.2)+1.)), lv=36.+78.*mix(a,b,smoothstep(0.,1.,fract(uT*2.2)))*(.55+.45*sin(uT*.8+col*.35)); return mix(uC1,uC2,smoothstep(44.,96.,h))*(h<lv?1.25:.10); }
vec3 led(vec3 w){ vec3 b=ledP(uPatB,w); return uPatMix<.999?mix(ledP(uPatA,w),b,uPatMix):b; }
// 상현재 높이(bridge.py의 ztop과 같은 식)
float ztop(float x){ float d=abs(x), m=min(d,450.)/250.; return 48.1-.9*m*m-.01296*max(0.,min(d,900.)-450.); }
`;
// 기본 재질에 색(albedo)과 발광(emit) 코드를 끼워 넣고 안개를 바꾼다. vW: 월드 위치, vN0: 월드 법선
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 법선 쪽으로 부풀리고 그만큼 옅게(vThin) 해서 깜박임을 막는다
export function patch(m, { pars = '', vpars = '', vert = '', albedo = '', emit = '', thin = 0, px = .62 }) {
  const pre = thin ? `{ vec4 q=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;
    #endif
    float e=max(0.,${px.toFixed(2)}*uPx*distance((modelMatrix*q).xyz,cameraPosition)-${thin.toFixed(3)}); transformed+=normal*e; vThin=${thin.toFixed(3)}/(${thin.toFixed(3)}+e); }` : '';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0; varying float vThin; uniform float uPx;\n' + vpars).replace('#include <begin_vertex>', '#include <begin_vertex>\nvThin=1.;' + pre).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
      #endif
      vW=(modelMatrix*w).xyz; vN0=normalize(mat3(modelMatrix)*n); ${vert} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0; varying float vThin;\n' + HEAD + pars).replace('#include <color_fragment>', '#include <color_fragment>\n' + albedo)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emit).replace('#include <fog_fragment>', 'gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);');
  }; m.customProgramCacheKey = () => pars + vpars + vert + albedo + emit + thin + px; return m;
}
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
