import * as THREE from 'three';
import { waterNormals } from '../../../../shared/noise.js';
import { S } from './day.js';
import { baseUniforms, H21, haze, thicken, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const v3 = () => new THREE.Vector3();
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uBeacon: { value: 0 }, uPx: { value: .001 }, uC1: { value: v3() }, uC2: { value: v3() }, uPatA: { value: 0 }, uPatB: { value: 0 }, uPatMix: { value: 1 }, uFlash: { value: v3() }, uTxt: { value: null }, uTxtOn: { value: 0 }, uVeil: { value: 0 }, uFly: { value: 0 } };      // uVeil: 새가 되었을 때 카메라에서 이만큼[m] 안의 나뭇잎을 그리지 않는다   uFly: 새로 나는 동안 1. 가까운 땅을 더 잘게 그린다
export const HEAD = `uniform sampler2D uN,uWN,uTxt; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uC1,uC2,uFlash; uniform float uNight,uLamp,uCity,uBeacon,uT,uPx,uPatA,uPatB,uPatMix,uTxtOn,uFly;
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
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx,uT;', wrap: ({ thin = 0, px = .5, ...o }) => ({ ...o, pre: (o.pre || '') + (thin === 'kit' ? KITTHIN : thicken(thin, px)) }) });
const KITTHIN = thicken(1, 1).replace('vThin=1.;', 'vThin=1.; if(uThin.x>0.)').replaceAll('1.0000', 'uThin.x').replace('1.00*uPx', 'uThin.y*uPx');
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 무늬만 다른 재질들이 셰이더 하나를 함께 쓴다. 이름이 같은 묶음의 무늬 코드를 모두 한 셰이더에 담고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 셰이더가 많으면 페이지가 열리기까지 몇 초씩 더 걸린다
//   kit(묶음, 재질, 무늬, 재질마다의 값)   묶을 재질은 셰이더의 갈래(인스턴스, 양면, 투명)가 같아야 한다. 양면이 아니던 닫힌 물체는 closed를 쓴다
// albedo와 emit은 한자리에서 이어 돈다. rough와 bump가 쓸 값은 kB에 넣어 넘긴다
const KITS = {}, WORD = /(uniform|varying|attribute)\s+(\w+)\s+([\w\s,]+);/g;
export const closed = { side: THREE.DoubleSide, shadowSide: THREE.BackSide };
export function kit(name, t, { thin = 0, px = .5, E, ...p } = {}, uniforms = {}) {
  const L = KITS[name] ??= [], i = L.push({ ...p, uniforms, paint: [p.albedo, p.emit].filter(Boolean).join('\n') }) - 1; if (E) Object.assign(uniforms, { uE1: { value: new THREE.Vector4(...E[0]) }, uE2: { value: new THREE.Vector4(...E[1]) }, uEh: { value: E[2] } });
  const decl = k => { const D = new Set(), F = new Set(); for (const q of L) { const rest = (q[k] || '').replace(WORD, (_, a, b, c) => { c.split(',').forEach(v => D.add(`${a} ${b} ${v.trim()};`)); return ''; }).trim(); if (rest) F.add(rest); } return [...D, ...F].join('\n') + '\n'; };
  const pick = k => { const C = new Map(); L.forEach((q, j) => q[k] && C.set(q[k], [...(C.get(q[k]) ?? []), j])); return [...C].map(([c, I]) => `if(${I.map(j => 'uPart==' + j).join('||')}){ ${c} }`).join('\nelse '); };
  t.onBeforeCompile = s => { const m = {}; patch(m, { thin: 'kit', vpars: 'uniform int uPart; uniform vec2 uThin;\n' + decl('vpars'), vert: pick('vert'), pars: 'uniform int uPart;\n' + decl('pars'), albedo: 'vec4 kB=vec4(0.);\n' + pick('paint'), rough: pick('rough'), bump: pick('bump') }); m.onBeforeCompile(s); Object.assign(s.uniforms, ...L.map(q => q.uniforms), { uPart: { value: i }, uThin: { value: new THREE.Vector2(thin, px) } }, uniforms); };      // 제가 안 쓰는 값도 채운다. 그림이 비면 그리지 못한다
  t.customProgramCacheKey = () => 'kit ' + name; return t;
}

// 밤에 등불을 받아 내는 빛의 세기(k)만 다른 재질. 세기는 값으로 넘겨 셰이더를 함께 쓴다
export const glowing = (k, light, more) => (o, p = {}) => { const m = std({ ...more, ...o }, { ...p, pars: (p.pars || '') + 'uniform float uGlowK;\n', emit: `totalEmissiveRadiance+=diffuseColor.rgb*${light}*uLamp*uGlowK;` }), was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.uniforms.uGlowK = { value: k }; }; return m; };
