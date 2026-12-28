import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { glow as points, setGlow as put } from '../../../../shared/glow.js';
// 모든 재질이 함께 쓰는 값. uLM: 땅에 떨어지는 등빛 그림(R 성곽등, G 가로등), uShow: 성곽 조명 연출(0 은은하게, 1 물결, 2 미디어아트), uCat: 고양이가 되어 걷는 동안 1. 발밑의 땅을 자세히 그린다
export const U = { ...baseUniforms(S), uPx: { value: .001 }, uLM: { value: null }, uMap: { value: new THREE.Vector4() }, uShow: { value: new THREE.Vector2(0, 0) }, uDay: { value: 0 }, uCat: { value: 0 }, uFac: { value: null } };
export const HEAD = `uniform sampler2D uN,uLM; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol; uniform vec4 uMap; uniform vec2 uShow; uniform float uNight,uLamp,uCity,uT,uPx,uDay;
${H21}${haze('(14000.+20000.*uDay)', '1.35')}
vec3 hue(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return mix(c*c,vec3(1.),.05); }
const vec3 AMBER=vec3(1.,.60,.24);
// 성곽등의 빛깔. s: 성벽을 따라간 길이나 자리[m]
vec3 wl(float s){ vec3 c=AMBER; if(uShow.x>.002){ float k=.5+.5*sin(s*.075-uT*1.6); c=mix(c,mix(vec3(1.,.34,.10),vec3(1.2,.95,.55),k*k)*(.35+1.1*k),uShow.x); } if(uShow.y>.002) c=mix(c,hue(s*.0045-uT*.05)*(.8+.5*sin(s*.11+uT*1.1)),uShow.y); return c; }
vec2 lamps(vec3 w){ vec2 u=(vec2(w.x,-w.z)-uMap.xy)/uMap.z; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec2(0.,.06); return texture2D(uLM,u).rg; }
`;
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 부풀려 깜박임을 막는다 (gwangan-bridge/web/src/look.js에서 가져왔다)
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uPx;', at: { albedo: 'map_fragment' }, wrap: ({ thin = 0, ...o }) => ({ ...o, pre: thin ? `{ vec4 q=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;
    #endif
    transformed+=normal*max(0.,.6*uPx*distance((modelMatrix*q).xyz,cameraPosition)-${thin.toFixed(3)}); }` : '' }) });
// 고양이의 눈높이에서 보는 풀밭의 밝기(평균 1쯤). 칸마다 끝이 가늘어지는 잎 하나를 두고, 방향과 크기가 다른 다섯 겹을 겹친다. 4m보다 멀면 세 겹만 그린다. 잎은 뿌리가 어둡고 끝이 밝다. uCat이 있는 재질의 pars에 넣는다
export const TURF = `uniform float uCat; float turf(vec2 p, float cd){
  float v=.46; vec3 z=texture2D(uN,p*.47).rgb; float clump=z.b; vec2 w=(z.rg-.5)*.18;
  for(int i=0;i<5;i++){ float n=float(i); if(n>2.&&cd>4.) break; float a=n*2.4+.5, c=cos(a), s=sin(a); vec2 q=(mat2(c,-s,s,c)*(p+w)+n*vec2(3.7,1.9))*vec2(40.-n*2.6,11.5-n*.9); q.y+=h21(vec2(floor(q.x),n))*7.; vec2 k=floor(q), f=fract(q)-.5; float h=h21(k+n*17.), j=h21(k+n*31.+5.), t=f.y+.5;
    f.x-=(h-.5)*.45+(j-.5)*.8*t*t; float wd=.17*(1.-t*t*.9), e=.05+.035*cd; v=mix(v,(.50+.85*t)*(.72+.56*j),smoothstep(wd+e,wd-e,abs(f.x))*step(.30-.25*clump,h)*smoothstep(0.,.05,t)); }
  return v * 1.12; }`;
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const skyMat = skyMaterial(U, HEAD, { clouds: ['(.50+.07*uDay)', '(.80+.06*uDay)'], moon: '.45,.46,-.62', stars: '4.', more: 'c+=vec3(.30,.17,.09)*uNight*.14*exp(-y*9.);' });
// 간접광을 굽는 하늘: 맑은 낮에는 푸른빛을 덜고 땅에서 튀는 따뜻한 빛을 넣어, 그늘진 돌과 벽돌이 제 빛깔을 지킨다
export const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'float eg=dot(c,vec3(.3,.5,.2)); c=mix(c,mix(vec3(eg),c,.30)*vec3(1.02,1.,.97),uDay); c=mix(c,dot(uHor,vec3(.3,.5,.2))*vec3(.66,.60,.50),uDay*smoothstep(.02,-.10,d.y)); gl_FragColor=vec4(c,1.);');
export const sky = skyMesh(skyMat, 1000);      // 가려지지 않은 곳에만 그린다
// 빛점: 멀어도 최소 크기를 지키고 대신 어두워진다 (gwangan-bridge/web/src/glow.js에서 가져와 고쳤다)
export function glow(n, dynamic) { const p = points(n, { uniforms: U, head: HEAD, dynamic, size: 'aC.w', min: '2.4', max: '70.', dim: '.20', fade: ['6000.', '1.4'], order: 1005, light: 'vec3 c=(aC.r<0.?wl(-aC.r)*aC.g:aC.rgb)*uLamp;' }); p.layers.set(1); return p; }
export const setGlow = (p, i, x, y, z, r, g, b, R) => put(p, i, x, y, z, r, g, b, 0, R);
