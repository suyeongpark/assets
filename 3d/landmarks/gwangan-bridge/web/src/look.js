import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, haze, thicken, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const v3 = () => new THREE.Vector3();
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uBeacon: { value: 0 }, uPx: { value: .001 },
  uC1: { value: v3() }, uC2: { value: v3() }, uPatA: { value: 0 }, uPatB: { value: 0 }, uPatMix: { value: 1 }, uFlash: { value: v3() }, uFly: { value: 0 } };      // uFly: 갈매기가 되어 날면 1. 가까운 물결, 모래, 노면, 콘크리트의 무늬를 더 잘게 그린다
export const HEAD = `uniform sampler2D uN,uWN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uC1,uC2,uFlash; uniform float uNight,uLamp,uCity,uBeacon,uT,uPx,uPatA,uPatB,uPatMix,uFly;
// 새의 눈높이에서만 보이는 잔무늬: 얼룩과 알갱이. q는 면 위의 자리[m], d는 카메라에서의 거리
float grain(vec2 q, float d){ vec2 a=mat2(.80,.60,-.60,.80)*q, b=mat2(.28,.96,-.96,.28)*q; return (texture2D(uN,q*.083).g-.5)*.45*exp(-d*.03)+(texture2D(uN,a*.29).b-.5)*.55*exp(-d*.08)+(texture2D(uN,b*1.07).g-.5)*.55*exp(-d*.25)+(texture2D(uN,a*3.7).r-.5)*.70*exp(-d*.50); }
${H21}${haze('11500.', '1.3')}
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
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 법선 쪽으로 부풀리고 그만큼 옅게(vThin) 해서 깜박임을 막는다
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx;', wrap: ({ thin = 0, px = .62, parts = '', ...o }) => ({ ...o, pre: thicken(thin, px) + parts }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
