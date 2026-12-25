import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, makePatch } from '../../../../shared/shader.js';
import { seaTex, D } from './data.js';
// 모든 재질이 함께 쓰는 값. 시각, 파도, 물속인지가 바뀌면 이것만 고친다.
const v3 = (...a) => new THREE.Vector3(...a);
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: { value: v3() }, uLow: { value: 0 }, uPx: { value: .001 }, uSea: { value: seaTex }, uWave: { value: .5 }, uStorm: { value: 0 }, uUnder: { value: 0 }, uMir: { value: 0 }, uBeam: { value: new THREE.Vector4(1, 0, 0, 0) },
  // 건물 둘레의 땅에 번지는 불빛: x, y, z, 닿는 거리
  uPool: { value: [[c('light'), 17], [c('barracks'), 15], [c('house'), 16], [c('deck'), 9]].map(([p, r]) => new THREE.Vector4(...p, r)) } };
function c(k) { const [x, y, z] = { light: [248, -254, 95], barracks: [209, -245, 85], house: [-113, -92, 7], deck: [247, -347, 53] }[k]; return [x, z, -y]; }
// 물결: 바람을 따라 동남동으로 가는 다섯 물결. 배와 카메라도 같은 식(waveAt)으로 흔들린다
const WV = [[.94, .34, 74, .40, 0], [.80, .60, 47, .27, 1.7], [.99, -.12, 29, .17, 4.1], [.62, .78, 17, .10, 2.6], [.90, -.44, 10.5, .06, 5.2]].map(([x, z, L, a, p]) => { const l = Math.hypot(x, z), k = 2 * Math.PI / L; return [x / l * k, z / l * k, Math.sqrt(9.81 * k), a, p]; });
export const waveAt = (x, z) => { let h = 0; const X = x + 16 * Math.sin(z * .013 + .3), Z = z + 16 * Math.sin(x * .011 + 1.1); for (const [a, b, w, m, p] of WV) h += m * (2 * Math.pow(.5 + .5 * Math.sin(X * a + Z * b - w * U.uT.value + p), 1.7) - .84); const sd = D.sd(x, z), t = Math.min(1, Math.max(0, (sd - 1) / 60)); return h * U.uWave.value * (.22 + .78 * t * t * (3 - 2 * t)); };
const G = v => (+v).toFixed(5);
export const HEAD = `uniform sampler2D uN,uWN,uSea; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uWave,uStorm,uUnder,uMir; uniform mat3 uEq; uniform vec4 uPool[4],uBeam;
${H21}vec3 airCol(vec3 v){ vec2 sh=normalize(uSun.xz+1e-5), vh=normalize(v.xz+1e-5); float a=max(dot(vh,sh),0.); return mix(uHor,uGlow,(pow(a,5.)*.34+pow(a,40.)*.22)*(.35+.65*uLow)*(1.-.8*uStorm))*.90; }
// 물속의 빛깔: 위를 볼수록 밝고 해 쪽이 환하다
vec3 waterCol(vec3 v){ vec3 L=uZen*1.1+uHor*.75+uSunC*(.26*max(uSun.y,0.)+.02)+vec3(.004,.008,.012); float u=smoothstep(-.75,.85,v.y); return mix(vec3(.004,.036,.050),vec3(.046,.290,.285),u*u)*L*(1.+1.6*pow(max(dot(v,normalize(uSun*vec3(.75,1.,.75)+vec3(0.,.4,0.))),0.),7.)*smoothstep(0.,.3,uSun.y)); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v); v/=d; if(uUnder>.5) return mix(c*exp(-d*vec3(.085,.022,.018)),waterCol(v),1.-exp(-pow(d/30.,1.25))); float f=1.-exp(-pow(d/mix(34000.-14000.*uLow,2600.,uStorm*uStorm),1.15)-pow(d/13000.,1.6)); return mix(c,airCol(v),f); }
vec4 seaAt(vec2 p){ vec2 a=vec2((p.x+768.)/1536.,(p.y+896.)/1536.); return a.x>.002&&a.x<.998&&a.y>.002&&a.y<.998?texture2D(uSea,a):vec4(0.,1.,0.,0.); }
// 물가까지의 거리 [m]. 바다 쪽이 양수
float shoreD(vec2 p){ return (128.-seaAt(p).r*255.)/1.5; }
float waveH(vec2 p){ p+=16.*sin(p.yx*vec2(.013,.011)+vec2(.3,1.1)); float h=0.; ${WV.map(([a, b, w, m, p]) => `h+=${G(m)}*(2.*pow(max(.5+.5*sin(dot(p,vec2(${G(a)},${G(b)}))-${G(w)}*uT+${G(p)}),0.),1.7)-.84);`).join(' ')} return h; }
// 물결의 높이와 두 방향의 기울기
vec3 waveG(vec2 q){ vec2 k=q.yx*vec2(.013,.011)+vec2(.3,1.1), p=q+16.*sin(k), j=16.*vec2(.013,.011)*cos(k); float h=0.,s,e; vec2 g=vec2(0.); ${WV.map(([a, b, w, m, p]) => `s=dot(p,vec2(${G(a)},${G(b)}))-${G(w)}*uT+${G(p)}; e=max(.5+.5*sin(s),1e-4); { float u=pow(e,.7); h+=${G(m)}*(2.*u*e-.84); g+=${G(m * 1.7)}*u*cos(s)*vec2(${G(a)},${G(b)}); }`).join(' ')} return vec3(h,g.x+g.y*j.y,g.y+g.x*j.x); }
float calmIn(float sd){ return .22+.78*smoothstep(1.,61.,sd); }
// 물결이 모아 만드는 물속의 빛 그물
float caustic(vec3 w){ vec2 p=w.xz+w.y*uSun.xz/max(uSun.y,.25); float a=texture2D(uN,p*.13+uT*vec2(.021,.013)).r, b=texture2D(uN,mat2(.8,.6,-.6,.8)*p*.15+uT*vec2(-.017,.023)).g, c=texture2D(uN,mat2(.3,.95,-.95,.3)*p*.21+uT*vec2(.019,-.026)).b, e=texture2D(uN,p*.017-uT*.003).b; vec2 l=1.-min(abs(vec2(a-b,b-c))*3.6,1.); l*=l*l; return (l.x+l.y)*.62*(.35+1.3*e); }
vec3 pools(vec3 w, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec3 l=uPool[i].xyz-w; float d=length(l); s+=vec3(1.,.66,.34)*exp(-pow(d/uPool[i].w,1.6))*(.35+.65*max(dot(n,l/d),0.)); } return s*uLamp; }
`;
const NIGHT = 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.10,.13,.22)*uNight*.62+pools(vW,normalize(vN0))*1.1);', WET = 'if(uUnder>.5||vW.y<-.6) totalEmissiveRadiance+=diffuseColor.rgb*uSunC*caustic(vW)*smoothstep(-.4,-1.6,vW.y)*exp(vW.y*.07)*smoothstep(-.1,.7,vN0.y)*.55*smoothstep(0.,.3,uSun.y);';
// bump: 높이 hg를 계산하는 코드. 그 기울기로 법선을 흔든다   nrm: 법선 normal을 바로 고치는 코드
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uT,uWave,uStorm;', wrap: ({ bump, nrm = '', emit = '', ...o }) => ({ ...o, emit: emit + NIGHT + WET, bump: bump ? `{ float hg=0.; ${bump} vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); float fp=max(length(dpx),length(dpy)); vec2 dh=clamp(vec2(dFdx(hg),dFdy(hg)),-fp*1.3,fp*1.3)/(1.+fp*2.2); vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr*(gl_FrontFacing?1.:-1.)+1e-9*normal); }` : nrm }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
