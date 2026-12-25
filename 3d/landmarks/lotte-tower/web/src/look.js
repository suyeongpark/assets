import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const v3 = () => new THREE.Vector3();
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uBeacon: { value: 0 }, uPx: { value: .001 }, uC1: { value: v3() }, uC2: { value: v3() }, uPatA: { value: 0 }, uPatB: { value: 0 }, uPatMix: { value: 1 }, uFlash: { value: v3() }, uTxt: { value: null }, uTxtOn: { value: 0 } };
export const HEAD = `uniform sampler2D uN,uWN,uTxt; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uC1,uC2,uFlash; uniform float uNight,uLamp,uCity,uBeacon,uT,uPx,uPatA,uPatB,uPatMix,uTxtOn;
${H21}${haze('15000.', '1.3')}
vec3 hue(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return mix(c*c,vec3(1.),.04); }
// 외벽 조명 연출. a: 타워를 도는 각(0~1), h: 높이[m]. 층 띠, 마름모 철골, 세로 틈의 선이 모두 같은 무늬를 쓴다
vec3 ledP(float p, float a, float h){
  if(p<.5) return mix(uC1,uC2,.5+.5*sin(h*.011-uT*.35))*(.80+.20*sin(uT*.8+h*.02));
  if(p<1.5){ float w=fract(h/150.-uT*.16); return uC1*.16+mix(uC1,uC2,w)*pow(w,3.)*2.0; }
  if(p<2.5) return hue(h*.0022-uT*.05+.06*sin(a*12.566));
  if(p<3.5){ float s=.5+.5*sin(a*12.566+h*.045-uT*1.3); return uC2*.10+mix(uC2,uC1,s)*smoothstep(.45,.95,s)*1.7; }
  if(p<4.5){ vec2 g=vec2(floor(a*96.),floor(h/4.03)); float r=h21(g), k=pow(max(0.,sin(uT*(1.+r*1.6)+r*60.)),16.); return uC1*.20+mix(uC1,vec3(1.),.8)*k*3.0; }
  float c=floor(a*28.), b=uT*2.1, l0=h21(vec2(c,floor(b))), l1=h21(vec2(c,floor(b)+1.)), lv=60.+440.*mix(l0,l1,smoothstep(0.,1.,fract(b)))*(.55+.45*sin(uT*.7+c*.45)); return mix(uC1,uC2,smoothstep(80.,440.,h))*(h<lv?1.3:.06); }
vec3 led(vec3 w){ float a=atan(w.z,w.x)/6.28319+.5; vec3 b=ledP(uPatB,a,w.y); return uPatMix<.999?mix(ledP(uPatA,a,w.y),b,uPatMix):b; }
`;
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 법선 쪽으로 부풀리고 그만큼 옅게(vThin) 해서 깜박임을 막는다 (광안대교 페이지에서 가져옴)
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx,uT;', wrap: ({ thin = 0, px = .5, ...o }) => ({ ...o, pre: 'vThin=1.;' + (o.pre || '') + (thin ? `{ vec4 q=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;
    #endif
    float e=max(0.,${px.toFixed(2)}*uPx*distance((modelMatrix*q).xyz,cameraPosition)-${thin.toFixed(3)}); transformed+=normal*e; vThin=${thin.toFixed(3)}/(${thin.toFixed(3)}+e); }` : '') }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
