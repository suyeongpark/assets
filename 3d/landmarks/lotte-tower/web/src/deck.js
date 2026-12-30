import * as THREE from 'three';
import D from './deck.json';
import { U, HEAD } from './look.js';
import { S } from './day.js';
import { rng } from '../../../../shared/noise.js';
import { People, crowd } from '../../../../shared/people.js';
// 서울스카이 118층의 안(deck.py). 방 안의 빛은 여기서 따로 계산한다: 창까지의 거리에 따라 어두워지는 하늘빛, 창틀 무늬로 드는 햇빛, 등, 바닥과 유리에 비친 방.
// 좌표는 (u, v, 높이). u는 두 세로 틈을 잇는 축이다
const A = -22 * Math.PI / 180, C = Math.cos(A), Sn = Math.sin(A), [F0, F1, FC] = D.floor, N = D.r0.length, W = 2048, TAU = Math.PI * 2, f = v => v.toFixed(4);
export const toUV = (x, z) => [x * C - z * Sn, -x * Sn - z * C], toW = (u, v) => [u * C - v * Sn, -(u * Sn + v * C)];
const table = new THREE.DataTexture(new Float32Array(W * 4), W, 1, THREE.RGBAFormat, THREE.FloatType);
{ const a = table.image.data, T = i => -Math.PI + (i + .5) / N * TAU; for (let j = 0; j < W; j++) { const t = -Math.PI + (j + .5) / W * TAU, x = (t + Math.PI) / TAU * N - .5, i0 = (Math.floor(x) + N) % N, i1 = (i0 + 1) % N, k = x - Math.floor(x), i = Math.min(N - 1, Math.floor((j + .5) / W * N)), b = D.bay[i] + (t - T(i)) / D.wid[i]; a.set([D.r0[i0] + (D.r0[i1] - D.r0[i0]) * k, D.r1[i0] + (D.r1[i1] - D.r1[i0]) * k, Math.max(0, Math.min(1, b)), D.wid[i]], j * 4); } table.wrapS = THREE.RepeatWrapping; table.needsUpdate = true; }
const radius = (u, v, h = F0) => { const x = ((Math.atan2(v, u) + Math.PI) / TAU * N - .5 + N) % N, i = Math.floor(x), j = (i + 1) % N, k = x - i, q = Math.max(0, Math.min(1, (h - F0) / (FC - F0))), r = i => D.r0[i] + (D.r1[i] - D.r0[i]) * q; return r(i) + (r(j) - r(i)) * k; };
export const wallR = radius;
const uni = { ...U, uDk: { value: table }, uSunC: { value: new THREE.Vector3() }, uDim: { value: 1 } };
const ROOM = `uniform sampler2D uDk; uniform vec3 uSunC; uniform float uDim;
vec3 loc(vec3 a){ return vec3(a.x*${f(C)}-a.z*${f(Sn)}, -a.x*${f(Sn)}-a.z*${f(C)}, a.y); }
vec4 dk(vec2 d){ return texture2D(uDk,vec2(atan(d.y,d.x)/6.28318531+.5,.5)); }
float Rad(vec4 k, float h){ return mix(k.x,k.y,clamp((h-${f(F0)})/${f(FC - F0)},0.,1.)); }
// p에서 d로 나가 창에 닿는 자리(xyz)와 거리(w)
vec4 toGlass(vec3 p, vec3 d, out vec4 k){ float A=dot(d.xy,d.xy)+1e-5, B=dot(p.xy,d.xy), P=dot(p.xy,p.xy), R=17.5, t=0.; vec3 q=p; for(int i=0;i<4;i++){ t=max(0.,(-B+sqrt(max(0.,B*B-A*(P-R*R))))/A); q=p+d*t; k=dk(q.xy); R=Rad(k,q.z); } return vec4(q,t); }
float toCore(vec3 p, vec3 d){ float A=dot(d.xy,d.xy)+1e-5, B=dot(p.xy,d.xy), D=B*B-A*(dot(p.xy,p.xy)-61.); return D>0.&&B<0.?(-B-sqrt(D))/A:1e4; }
// 창틀을 뺀 유리인 정도. s: 흐린 정도 [m]
float pane(vec3 q, vec4 k, float s){ float w=k.w*length(q.xy), e=min(k.z,1.-k.z)*w, h=q.z; return smoothstep(.07-s,.07+s,e)*smoothstep(.07-s,.07+s,abs(h-480.3))*smoothstep(.07-s,.07+s,abs(h-482.9))*smoothstep(${f(F0 + .16)},${f(F0 + .24)}+s,h)*smoothstep(${f(FC - .06)},${f(FC - .14)}-s,h); }
float sunIn(vec3 p, vec3 s){ if(dot(uSunC,vec3(1.))<.01) return 0.; vec4 k,q=toGlass(p,s,k); if(q.z>${f(FC)}||q.z<${f(F0)}||toCore(p,s)<q.w) return 0.; if(p.z<481.6&&s.z>.01){ vec3 g=p+s*(481.66-p.z)/s.z; if(abs(g.y)>7.2&&abs(g.y)<10.25&&abs(g.x)<6.9&&(481.66-p.z)/s.z<q.w) return 0.; } return pane(q.xyz,k,.015+q.w*.006); }
vec3 screenCol(vec2 a, float seed){ float t=uT*.12+seed; vec3 c=mix(vec3(.50,.20,.12),vec3(.02,.05,.17),smoothstep(-.05,.85,a.y+.10*sin(a.x*1.1+t))); float n=texture2D(uN,a*vec2(.10,.30)+vec2(t*.05,-t*.03)).r, m=texture2D(uN,a*vec2(.23,.61)-vec2(t*.04,0.)).g; c+=vec3(.30,.45,.62)*smoothstep(.45,.85,n*.6+m*.4)*.35+vec3(.9,.95,1.)*step(.993,h21(floor(a*vec2(60.,55.))))*smoothstep(.4,.9,a.y)*.8;
  float b=h21(vec2(floor(a.x*9.),3.+seed)), sk=step(a.y,.10+.22*b*(.6+.4*sin(a.x*2.))); c=mix(c,vec3(.02,.03,.07)+vec3(1.,.75,.4)*step(.72,h21(floor(a*vec2(45.,40.))+seed))*.55,sk); return c; }
// 방 안에서 d 쪽으로 보이는 것: 천장의 빛줄, 바닥, 승강기 벽과 화면, 창밖의 하늘과 도시
vec3 room(vec3 p, vec3 d, float soft){
  vec4 k,q=toGlass(p,d,k); float tc=toCore(p,d), tz=d.z>1e-3?(${f(FC)}-p.z)/d.z:d.z<-1e-3?(${f(F0)}-p.z)/d.z:1e4; vec3 sky=uHor*.55+uZen*.35, lamp=vec3(1.,.88,.70)*(.10+.24*uLamp)*uDim;
  if(tz<min(q.w,tc)){ vec3 h=p+d*tz; vec4 kk=dk(h.xy); float w=Rad(kk,h.z)-length(h.xy); if(d.z<0.) return vec3(.30,.28,.26)*(sky*exp(-w*.13)+lamp); float s=.10+soft; float l=smoothstep(s,s*.3,abs(w-3.05))+smoothstep(s,s*.3,abs(w-6.35)); return vec3(.72,.71,.68)*(sky*.6*exp(-w*.13)+lamp)+vec3(1.,.93,.80)*l*(.9+.5*uLamp)*uDim*(.1/s)*1.2; }
  if(tc<q.w){ vec3 h=p+d*tc; float pod=step(abs(h.y),4.)*step(481.5,h.z)*step(h.z,484.5); return mix(vec3(.45,.36,.28)*(sky*.25+lamp),screenCol(vec2(h.y,(h.z-481.5)/3.),1.)*.55,pod); }
  float g=pane(q.xyz,k,.02+soft*.3); vec3 o=d.z>0.?mix(uHor,uZen,sqrt(d.z)):mix(uHor*.8,uHor*.35+vec3(.05),smoothstep(0.,-.3,d.z))*mix(vec3(1.),vec3(.8),.5)+vec3(1.,.62,.3)*uCity*.05; return mix(vec3(.05,.055,.055)*(sky+lamp),o,g); }
vec3 lit(vec3 p, vec3 n){
  vec4 k=dk(p.xy); float r=length(p.xy), w=max(0.,Rad(k,p.z)-r); vec2 o=p.xy/max(r,.1); vec3 s=loc(uSun), sky=uHor*1.15+uZen*.75+uGlow*.10; sky=mix(sky,vec3(dot(sky,vec3(.3,.55,.15)))*vec3(1.05,1.,.93),.62); float under=smoothstep(11.2,8.6,abs(p.y))*step(p.z,481.7)*smoothstep(8.4,5.8,abs(p.x));
  float face=.42+.58*dot(n.xy,o)+.22*max(n.z,0.)+.10*max(-n.z,0.); vec3 e=sky*(max(face,.10)*exp(-w*.115)*.95+.10)*(1.-.35*under);
  float b=dot(n,s); if(b>0.) e+=uSunC*.27*b*sunIn(p+n*.02,s); e+=uSunC*.018*max(s.z,.1);
  float a=atan(p.y,p.x)*24./6.28319, pl=exp(-pow(abs(fract(a)-.5)*r*.35,2.))*(exp(-pow((w-1.6)*.55,2.))+exp(-pow((w-4.7)*.55,2.))), dn=.55+.45*n.z; float up=smoothstep(484.,478.,p.z);
  e+=vec3(1.,.86,.66)*uDim*(.16+.55*uLamp)*(.42+1.15*pl*max(dn,.15)*(.35+.65*up)+.35*under); return e; }
`;
const VERT = `varying vec3 vP,vN;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=mat3(modelMatrix)*normal; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
// 재질마다 b(빛깔), lk(빛을 받는 정도), kr(되비침), soft(되비침이 흐린 정도), add(스스로 내는 빛), al(불투명도), gain만 정한다. 빛과 되비침의 셈은 한 번만 하고, 셰이더는 모든 재질이 함께 쓴다
const MATTE = (base, more = '') => `b=${base}; ${more}`, METAL = (base, k, s) => `b=${base}; lk=${1 - k}; kr=b*${(k * 1.6).toFixed(3)}; soft=${s};`, SHINE = (a, k, s) => ` kr=vec3(${a}+${k}*pow(1.-c,4.)); soft=${s};`, GLASSY = (tint, a, F0, k) => `float F=${F0}+(1.-${F0})*pow(1.-c,5.)*${k}; lk=0.; kr=vec3(F); soft=.05; add=${tint}*${a}*(uHor*.4+.02); al=${a}+F*.6;`;
const KIND = {
  DkFloor: `vec2 q=p.xy/vec2(1.2,.6); q.x+=.5*mod(floor(q.y),2.); vec2 t=abs(fract(q)-.5); float w=fwidth(q.x)+fwidth(q.y), jt=max(smoothstep(.496-w*.3,.5,t.x),smoothstep(.492-w*.3,.5,t.y))*det, id=h21(floor(q)); float sp=texture2D(uN,p.xy*2.7).r, s2=texture2D(uN,p.xy*.21).g; b=vec3(.40,.385,.36)*(.90+.12*id)*(.92+.16*s2)*mix(1.,.80+.40*smoothstep(.35,.65,sp),det); b*=1.-.45*jt; kr=vec3((.045+.75*pow(1.-c,4.))*(1.-.6*jt)); gain=.72+.28*smoothstep(0.,.7,length(p.xy)-7.5);`,
  DkCeil: MATTE('vec3(.74,.73,.70)', 'float a=atan(p.y,p.x)*24./6.28319, r=length(p.xy); b*=1.-.16*det*smoothstep(.02/r*4.,.0,min(fract(a),1.-fract(a)))*step(484.,p.z);'),
  DkWall: MATTE('vec3(.70,.69,.66)', 'b*=1.-.35*det*step(abs(n.z),.5)*smoothstep(.012,.006,abs(fract(p.z/2.44+.02)-.5)*2.44)*step(length(p.xy),7.7);') + SHINE('.03', '.25', '.4'),
  DkWood: MATTE('vec3(.30,.175,.09)', 'float g=texture2D(uN,vec2(side.x*2.3+p.x*.7,p.z*.16)).r, g2=texture2D(uN,vec2(side.x*9.,p.z*.5+side.x)).g; b*=.62+.5*g+.35*g2*det;'),
  DkFrame: METAL('vec3(.17,.20,.19)', .35, '.3'), DkSteel: METAL('vec3(.52,.53,.54)', .6, '.12'), DkBlack: MATTE('vec3(.022,.024,.028)') + SHINE('.03', '.4', '.2'),
  DkLight: 'lk=0.; add=vec3(1.,.92,.78)*(1.25+.75*uLamp)*uDim;', DkGlow: 'lk=0.; add=vec3(1.,.96,.88)*(.95+.35*uLamp);', DkText: MATTE('vec3(.05,.055,.06)'),
  DkScreen: 'vec2 a=vec2(abs(n.x)>.7?p.y:p.x,0.); float big=step(481.4,p.z)*step(length(p.xy),8.6); a.y=big>.5?(p.z-481.55)/2.9:length(p.xy)<8.2?(p.z-478.5)/2.4:n.z>.3?fract(p.z*2.)*.3+.6:(p.z-478.5)/1.2; lk=0.; add=screenCol(a,big>.5?1.:floor(atan(p.y,p.x)*5.))*(big>.5?1.15:.8); kr=vec3(.03+.5*pow(1.-c,5.)); soft=.05;',
  DkFabric: MATTE('vec3(.27,.23,.20)', 'b*=.8+.4*texture2D(uN,p.xy*6.).g;'), DkPlant: MATTE('vec3(.075,.17,.045)', 'b*=.7+.6*h21(floor(p.xy*9.)); '), DkAccent: MATTE('vec3(.46,.10,.06)'), DkPaper: MATTE('vec3(.62,.54,.42)'),
  DkPane: GLASSY('vec3(.5,.68,.62)', '.05', '.055', '.9'), DkFloorGlass: GLASSY('vec3(.42,.62,.56)', '.11', '.040', '.40') + ' float fr=step(.55,length(fract(p.xy/.045)-.5)*2.); al+=.05*fr*det; add+=vec3(.5,.6,.58)*.05*fr*det*(uHor+.05);', DkRail: GLASSY('vec3(.45,.66,.60)', '.07', '.06', '.8')
};
const FRAG = `varying vec3 vP,vN; uniform int uKind; ${HEAD}${ROOM}
void main(){ vec3 p=loc(vP), n=normalize(loc(normalize(vN))), V=loc(normalize(cameraPosition-vP)); if(dot(n,V)<0.) n=-n; float c=max(dot(n,V),0.), cd=distance(cameraPosition,vP), det=exp(-cd*.12), al=1., lk=1., soft=.1, gain=1.; vec3 b=vec3(0.), kr=vec3(0.), add=vec3(0.); vec2 side=vec2(dot(p.xy,vec2(-n.y,n.x)),p.z);
${Object.values(KIND).map((k, i) => `  ${i ? 'else ' : ''}if(uKind==${i}){ ${k} }`).join('\n')}
  vec3 col=add; if(lk>0.) col+=b*lit(p,n)*lk; if(kr.x>0.) col+=kr*room(p,reflect(-V,n),soft); gl_FragColor=vec4(clamp(col*gain,0.,12.),al); }`;
const mat = (kind, o) => new THREE.ShaderMaterial({ uniforms: { ...uni, uKind: { value: Object.keys(KIND).indexOf(kind) } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, ...o });
// 관람객도 방의 빛으로 칠한다
const roomStd = o => { const m = new THREE.MeshStandardMaterial({ ...o, name: 'Room' }); m.onBeforeCompile = s => {
  Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${HEAD}${ROOM}`).replace('#include <opaque_fragment>', 'gl_FragColor=vec4(clamp(diffuseColor.rgb*lit(loc(vWp),normalize(loc(inverseTransformDirection(normal,viewMatrix)))),0.,12.),1.);'); }; m.customProgramCacheKey = () => 'room'; return m; };
const CLEARLY = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export class Deck {
  // node: 모델 속의 방, high: 안에 있을 때 숨길 바깥 껍질
  constructor(node, high, scene) {
    this.node = node; this.high = high; this.on = false; this.lid = []; const M = {};
    node.traverse(m => { if (!m.isMesh) return; const n = m.material.name.split('.')[0]; if (!KIND[n]) { if (import.meta.env.VITE_TEST) console.log('전망대 재질 없음', n); return; } if (n === 'DkCeil') this.lid.push(m); m.material = M[n] ??= mat(n, /Pane|FloorGlass|Rail/.test(n) ? CLEARLY : {}); m.castShadow = m.receiveShadow = false; m.renderOrder = n === 'DkFloorGlass' ? 6 : n === 'DkPane' ? 7 : n === 'DkRail' ? 8 : 0; m.frustumCulled = false; });
    this.crowd(); node.visible = false;
  }
  crowd() {
    const r = rng(77), L = [], add = (u, v, face, act, more) => { const [x, z] = toW(u, v); if (L.every(q => Math.hypot(q.at[0] - x, q.at[2] - z) > .6)) L.push({ at: [x, F0 + .005, z], face: face + A, act, ...more }); };
    for (const sd of [1, -1]) {
      for (const [t, w, n] of [[.32, 1.35, 2], [.55, 1.3, 1], [.78, 1.45, 2], [1.02, 1.3, 1], [1.30, 1.5, 2], [1.62, 1.35, 1], [1.95, 1.45, 2], [2.35, 1.3, 1], [2.72, 1.4, 2]]) for (let i = 0; i < n; i++) { const a = t + i * .042 + (r() - .5) * .03, R = radius(Math.cos(a), Math.sin(a)) - w, k = r(); add(sd * Math.cos(a) * R, sd * Math.sin(a) * R, a + (sd < 0 ? Math.PI : 0) + (r() - .5) * .7, k < .34 ? 'photo' : k < .55 ? 'lean' : k < .7 ? 'talk' : 'stand'); }
      add(sd * 15.6, sd * 3.3, sd > 0 ? .3 : 3.4, 'photo'); add(sd * 14.4, -sd * 3.2, sd > 0 ? -.4 : 2.7, 'stand'); add(sd * 14.9, -sd * 3.6, sd > 0 ? 1.2 : 4.3, 'talk'); add(sd * 9.3, sd * 4.6, sd > 0 ? 3.1 : 0, 'look'); add(sd * 9.0, sd * 5.4, sd > 0 ? 3.4 : .3, 'look', { kind: 'child' }); add(sd * 3.1, sd * 10.9 + (sd > 0 ? 1.8 : -1.8), 1.2, 'stand');
    }
    crowd(L.length, { man: 4, woman: 4, dress: 2, child: 1, hanbokF: .5 }, 21).forEach((q, i) => { L[i].kind ??= q.kind; }); this.walkers = [0, 1, 2, 3, 4, 5].map(i => ({ s: i * 1.9, h: 1, w: 5.2 + (i % 3) * .5, v: .5 + i * .06, p: { kind: ['woman', 'man', 'dress', 'traveler', 'man', 'woman'][i], at: [0, F0 + .005, 0] } }));
    this.people = new People(this.node, roomStd, [...L, ...this.walkers.map(w => w.p)], { near: 16, far: 60, keep: 3, cast: false, blob: .55, seed: 12 });
  }
  show(on) { if (on === this.on) return; this.on = on; this.node.visible = on; this.high.forEach(o => o.visible = !on); }
  // 비와 눈이 오는 동안 천장이 하늘을 가려 방 안에 들지 않게 한다. 안에서는 바깥 껍질을 감추기 때문이다. 바뀌었으면 true
  roof(on) { if (this.lid[0]?.castShadow === on) return false; for (const m of this.lid) m.castShadow = on; return true; }
  update(dt, T, cam) {
    if (!this.on) return; uni.uSunC.value.copy(S.col).multiplyScalar(S.power); uni.uDim.value = 1 - .45 * S.lamp;
    this.walkers.forEach((w, i) => { const v = dt * w.v / 9; w.s += v; const a = (i % 2) * Math.PI + .78 * Math.sin(w.s), R = radius(Math.cos(a), Math.sin(a)) - w.w, p = w.p; w.h += (Math.sign(Math.cos(w.s)) - w.h) * Math.min(1, dt * 3); [p.at[0], p.at[2]] = toW(Math.cos(a) * R, Math.sin(a) * R); p.face = a + w.h * Math.PI / 2 + A; p.pace = .78 * Math.abs(Math.cos(w.s)) * w.v / 9 * R; }); this.people.update(dt, cam);
  }
}
// ── 걸을 수 있는 곳
const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
const stairAt = (u, v) => { for (const s of [1, -1]) { const [u0, u1, v0, v1, u2] = D.stair[0], a = u * s, b = v * s; if (b > v0 - .15 && b < v1 + .1 && a > u0 - .3 && a < u2) return a > u1 ? 1 : Math.max(0, (a - u0) / (u1 - u0)); } return -1; };
const onGallery = (u, v) => Math.abs(v) > 7.2 && Math.abs(v) < 10.3 && Math.abs(u) < 7.6 - (Math.abs(v) - 7.2) * .4;
// 눈높이. 계단을 오르면 119층이고, 쉼터 아래는 118층이다
export function floorUV(u, v, y) { const st = stairAt(u, v), up = y > F0 + 3.3; if (st >= 0 && (up || st < .45 || y - 1.6 > F0 + st * (F1 - F0) - .9)) return F0 + st * (F1 - F0) + 1.6; if (onGallery(u, v) && up) return F1 + 1.6; return F0 + 1.6; }
export function blockedUV(u, v, y) {
  const r = Math.hypot(u, v), pad = .55; if (r > radius(u, v) - pad) return true; const k = 1 + .5 / 7.2; if (inPoly(D.core, u / k, v / k)) return true; const up = y > F0 + 3.3;
  if (!up) { for (const [a, b, c] of [...D.cols, ...D.boxes]) if (Math.hypot(u - a, v - b) < c + .28) return true; const st = stairAt(u, v); if (st >= .45 && y < F0 + 2.2) return true; if (Math.abs(v) < 7.95 && Math.abs(u) < 4.9) return true; }
  else { if (stairAt(u, v) < 0 && !onGallery(u, v)) return true; const s = Math.sign(v), a = u * s; if (Math.abs(v) < 8.9 && a > -4.9 && a < -1) return true; for (const q of [3.4, 5.6]) if (Math.hypot(a - q, Math.abs(v) - 8.7) < .7) return true; }
  if (y > (up ? FC : onGallery(u, v) ? F1 - .5 : FC) - .3) return true; return false;
}
