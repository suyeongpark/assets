import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값과 셰이더. 시각, 계절, 눈이 바뀌면 이것만 고친다
//   uSea: 계절(봄, 여름, 가을, 겨울)  uSnow: 쌓인 눈  uFresh: 새순  uFest: 빛축제  uPx: 거리 1에서 한 화소의 크기  uBare: 잎이 진 나무
//   uVeil: 새가 되었을 때 카메라에서 이만큼[m] 안의 나뭇잎을 그리지 않는다. 꺼져 있을 때는 0   uFly: 새로 나는 동안 1. 가까운 땅을 더 잘게 그린다
export const U = { ...baseUniforms(S), uEq: { value: S.eq }, uSea: { value: new THREE.Vector4(1, 0, 0, 0) }, uSnow: { value: 0 }, uFresh: { value: 1 }, uFest: { value: 0 }, uPx: { value: .001 }, uSunC: { value: new THREE.Vector3() }, uMist: { value: 0 }, uMistTop: { value: 0 }, uVeil: { value: 0 }, uFly: { value: 0 } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform float uNight,uLamp,uT,uSnow,uFresh,uFest,uPx,uMist,uMistTop; uniform vec4 uSea; uniform mat3 uEq;
${H21}${haze('30000.', '1.15', '.92')}
vec2 warp(vec2 p){ return p+(texture2D(uN,p*.013).rg-.5)*9.+(texture2D(uN,p*.11).ba-.5)*1.6; }       // 되풀이되는 무늬가 줄지어 보이지 않게 자리를 흩는다
vec3 teaDark(){ return vec3(.034,.082,.014)*uSea.x+vec3(.020,.060,.012)*uSea.y+vec3(.032,.062,.014)*uSea.z+vec3(.034,.052,.018)*uSea.w; }
vec3 teaLight(){ return vec3(.122,.238,.033)*uSea.x+vec3(.090,.200,.030)*uSea.y+vec3(.135,.190,.036)*uSea.z+vec3(.115,.145,.042)*uSea.w; }
vec3 teaMean(){ return mix(teaDark(),teaLight(),.60+.12*uFresh); }
// 줄무늬 한 주기가 화소 몇 개인지: 두세 개가 안 되면 이랑과 고랑을 같은 색으로 섞어 깜박임을 없앤다
float rowsSeen(vec3 w, float n){ vec3 v=w-cameraPosition; float d=length(v); return smoothstep(1.3,3.3,1.95*mix(1.,clamp(abs(v.y)/d*1.6+.10,0.,1.),.75)/(d*uPx)); }
// 수관 사이로 드는 햇살: 해를 따라 땅으로 내린 자리마다 숲 전체를 꿰뚫는 틈을 둔다. 그림자와 빛줄기가 같은 틈을 쓴다
float gap(vec3 w){ vec2 q=w.xz-uSun.xz/max(uSun.y,.22)*w.y; return smoothstep(.55,.60,texture2D(uN,q*.052).r*.62+texture2D(uN,q*.21+.4).g*.38); }
// 이랑이 화소보다 촘촘해진 곳에 남기는 옅은 고랑 그늘. k: 그 줄이 2로 나누어떨어지는 횟수. 그늘 사이가 늘 네 화소쯤 되게 줄을 솎아 어른거리지 않는다
float furrow(vec3 w, float k){ vec3 v=w-cameraPosition; float d=length(v), px=1.95*mix(1.,clamp(abs(v.y)/d*1.6+.10,0.,1.),.75)/(d*uPx), L=clamp(log2(4.2/px),0.,5.); return 1.06-.34*smoothstep(0.,1.,k-L+1.)*smoothstep(5.,3.6,L); }
// 빛축제: 이랑 위의 전구. 빛깔이 물결치며 비탈을 오르내린다
vec3 fest(vec2 p){ float a=p.x*.045+p.y*.030, t=uT*.35, k=.5+.5*sin(a*2.2-t*2.6+sin(p.y*.05+t)*1.6), q=.5+.5*sin(p.x*.021-p.y*.052+t); vec3 c=mix(vec3(1.,.50,.10),vec3(.07,.38,1.),smoothstep(.35,.75,q)); c=mix(c,vec3(.08,1.,.30),smoothstep(.62,.95,.5+.5*sin(a*1.3+t*.7))); return c*(.25+.95*k*k); }
float festAt(vec2 p){ return uFest*smoothstep(-300.,-285.,p.x)*smoothstep(75.,55.,p.x)*smoothstep(-150.,-130.,p.y)*smoothstep(135.,120.,p.y); }
`;
// 땅에 내려앉은 새의 눈높이에서 보는 풀밭의 밝기(평균 1쯤). 칸마다 끝이 가늘어지는 잎 하나를 두고, 방향과 크기가 다른 다섯 겹을 겹친다. 새로 나는 동안(uFly) 16m 안에만 그린다. (백록담의 look.js에서 가져옴)
export const TURF = `uniform float uFly; float turf(vec2 p, float cd){
  float v=.46; vec3 z=texture2D(uN,p*.47).rgb; float clump=z.b; vec2 w=(z.rg-.5)*.18;
  for(int i=0;i<5;i++){ float n=float(i); if(n>2.&&cd>4.) break; float a=n*2.4+.5, c=cos(a), s=sin(a); vec2 q=(mat2(c,-s,s,c)*(p+w)+n*vec2(3.7,1.9))*vec2(34.-n*2.2,8.5-n*.7); q.y+=h21(vec2(floor(q.x),n))*7.; vec2 k=floor(q), f=fract(q)-.5; float h=h21(k+n*17.), j=h21(k+n*31.+5.), t=f.y+.5;
    f.x-=(h-.5)*.45+(j-.5)*.8*t*t; float wd=.17*(1.-t*t*.9), e=.05+.035*cd; v=mix(v,(.50+.85*t)*(.72+.56*j),smoothstep(wd+e,wd-e,abs(f.x))*step(.30-.25*clump,h)*smoothstep(0.,.05,t)); }
  return v*1.12; }
`;
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vI;', vhead: 'uniform float uT;', wrap: o => ({ ...o, pre: 'vI=0.;' + (o.pre ?? ''), inst: 'vI=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);' + (o.inst ?? '') }) });
export const std = (o, p = {}) => patch(new THREE.MeshStandardMaterial(o), p);
// 무늬만 다른 재질들이 셰이더 하나를 함께 쓴다. 이름이 같은 묶음의 무늬 코드를 모두 한 셰이더에 담고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 셰이더가 많으면 페이지가 열리기까지 몇 초씩 더 걸린다
//   p: 재질마다의 무늬(albedo, emit, occ), common: 묶음이 똑같이 쓰는 코드, values: 재질마다의 값
const KITS = {};
export function kit(name, t, p, common = {}, values = {}) {
  const L = KITS[name] ??= [], i = L.push({ paint: [p.albedo, p.emit].filter(Boolean).join('\n'), occ: p.occ }) - 1;
  const pick = k => { const C = new Map(); L.forEach((q, j) => q[k] && C.set(q[k], [...(C.get(q[k]) ?? []), j])); return [...C].map(([c, I]) => `if(${I.map(j => 'uPart==' + j).join('||')}){ ${c} }`).join('\nelse '); };
  t.onBeforeCompile = s => { const m = {}; patch(m, { ...common, pars: 'uniform int uPart;\n' + (common.pars ?? ''), albedo: pick('paint'), occ: (common.occ ?? '') + pick('occ') }); m.onBeforeCompile(s); Object.assign(s.uniforms, { uPart: { value: i } }, values); };
  t.customProgramCacheKey = () => 'kit ' + name; return t;
}
export const SNOWY = (k, lo = '.35', hi = '.85') => `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.85,.93),uSnow*${k}*smoothstep(${lo},${hi},normalize(vN0).y+(texture2D(uN,vW.xz*.31).r-.5)*.4));`;
