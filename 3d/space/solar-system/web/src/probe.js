import * as THREE from 'three';
import { Mold } from '../../../../shared/mold.js';
import { NOISE } from './glsl.js';
// 우주정거장과 보이저. 1 단위 = 1m로 만들어 0.001배로 놓는다. 공개된 치수에 맞췄고 자잘한 장비는 줄였다. 로고와 글자는 넣지 않는다
//   aP의 넷째 값: 0 흰 칠, 1 태양 전지, 2 금속, 3 금박, 4 방열판, 5 검은 곳, 6 창과 등
const WHITE = [.74, .74, .72, 0], GREY = [.42, .43, .45, 2], DARK = [.05, .05, .055, 5], GOLD = [.95, .60, .20, 3], CELL = [.075, .060, .13, 1], RAD = [.82, .83, .85, 4], GLASS = [.9, .75, .45, 6];
// 삼각 트러스: 네 모서리 막대와 빗대
function truss(M, a, b, w, n, m) { const d = b.map((v, i) => v - a[i]), at = (k, y, z) => [a[0] + d[0] * k, a[1] + d[1] * k + y * w, a[2] + d[2] * k + z * w], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const [y, z] = C[i], [y1, z1] = C[(i + 1) % 4]; M.rod(at(0, y, z), at(1, y, z), .07, 5, m); for (let k = 0; k < n; k++) { M.rod(at(k / n, y, z), at((k + 1) / n, y1, z1), .045, 4, m); M.rod(at(k / n, y, z), at(k / n, y1, z1), .05, 4, m); } } }
// 태양 전지판 한 쌍. x 방향으로 뻗고 폭은 z
function wing(M, x0, x1, y, z, w) { const s = Math.sign(x1 - x0), a = Math.min(x0, x1), b = Math.max(x0, x1); M.box(a, b, y - .02, y + .02, z + .55, z + w, CELL); M.box(a, b, y - .02, y + .02, z - w, z - .55, CELL); M.rod([x0, y, z], [x1, y, z], .16, 6, GREY); for (const q of [w, .55, -w, -.55]) M.box(a, b, y - .035, y + .035, z + q - .03, z + q + .03, GREY); for (const x of [x0, x1]) M.box(x - .18, x + .18, y - .12, y + .12, z - w, z + w, GREY); M.box(x0 - .5 * s - .4, x0 - .5 * s + .4, y - .45, y + .45, z - .6, z + .6, WHITE); }
// 둥근 모듈: 띠와 마개, 손잡이
function can(M, a, b, r, m = WHITE) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), at = k => a.map((v, i) => v + d[i] * k / l); M.rod(at(.35), at(l - .35), r, 24, m); M.rod(at(0), at(.36), r * .62, 24, m, undefined, r); M.rod(at(l - .36), at(l), r, 24, m, undefined, r * .62); for (let k = 1.2; k < l - 1; k += 1.45) M.rod(at(k), at(k + .09), r + .05, 24, GREY); M.rod(at(-.25), at(0), r * .5, 16, DARK); M.rod(at(l), at(l + .25), r * .5, 16, DARK); }
export function station() {
  const M = new Mold(), T = 2.4;   // x: 트러스가 뻗은 쪽(좌우), y: 하늘 쪽, z: 뒤쪽. 폭 약 109m, 모듈이 이어진 길이 약 74m
  truss(M, [-49, T, 0], [49, T, 0], 1.15, 44, GREY); for (let x = -40; x <= 40; x += 8) { M.box(x - 1.3, x + 1.3, T - 1, T + 1, -1.05, 1.05, (x / 8) % 2 ? WHITE : RAD); }
  for (const s of [-1, 1]) for (const [x, y] of [[36, 0], [49.5, 0]]) for (const z of [-1, 1]) { const X = x * s; M.rod([X, T, 0], [X, T, 3.4 * z], .5, 10, GREY); const zz = 3.4 * z; M.box(X - 5.7, X - .5, T - .02, T + .02, Math.min(zz, zz + 33 * z), Math.max(zz, zz + 33 * z), CELL); M.box(X + .5, X + 5.7, T - .02, T + .02, Math.min(zz, zz + 33 * z), Math.max(zz, zz + 33 * z), CELL); M.rod([X, T, zz], [X, T, zz + 33.4 * z], .14, 6, GREY); for (const q of [-5.7, -.5, .5, 5.7]) M.box(X + q - .035, X + q + .035, T - .04, T + .04, Math.min(zz, zz + 33 * z), Math.max(zz, zz + 33 * z), GREY); for (const q of [zz, zz + 33.2 * z]) M.box(X - 5.9, X + 5.9, T - .16, T + .16, q - .2, q + .2, GREY); }
  // 방열판
  for (const x of [-12, 0, 12]) { const n = x ? 1 : 0; if (!n) continue; M.rod([x, T, 1.2], [x, T, 3.4], .3, 8, GREY); for (const q of [-3.6, 0, 3.6]) for (let k = 0; k < 7; k++) { const z = 3.4 + k * 3.05; M.box(x + q - 1.7, x + q + 1.7, T - .03, T + .03, z, z + 2.95, RAD); } }
  // 모듈: 앞쪽(-z)은 하모니와 실험실, 뒤쪽(+z)은 러시아 구역
  can(M, [0, -1.2, -13.5], [0, -1.2, -20.7], 2.2); can(M, [0, -1.2, -4.6], [0, -1.2, -13.1], 2.2); can(M, [0, -1.2, 1.1], [0, -1.2, -4.2], 2.25); can(M, [2.2, -1.2, -17.2], [9, -1.2, -17.2], 2.2); can(M, [-2.2, -1.2, -17.2], [-13.4, -1.2, -17.2], 2.2); can(M, [-7.5, 1.1, -17.2], [-7.5, 5.1, -17.2], 2.0); M.box(-19.5, -13.7, -3.1, -2.7, -19.6, -14.8, WHITE); can(M, [2.3, -1.2, -1.6], [8, -1.2, -1.6], 2.2); can(M, [-2.3, -1.2, -1.6], [-7.8, -1.2, -1.6], 2.2);
  M.rod([-5, -3.4, -1.6], [-5, -4.6, -1.6], 1.45, 6, GREY, undefined, 1.0); M.rod([-5, -4.6, -1.6], [-5, -4.75, -1.6], .8, 6, GLASS);
  can(M, [0, -1.2, 1.6], [0, -1.2, 14.2], 2.05); can(M, [0, -1.2, 14.8], [0, -1.2, 27.8], 2.1); can(M, [0, -3.4, 16.4], [0, -16.6, 16.4], 2.1); can(M, [0, 1, 16.4], [0, 4.6, 16.4], 1.3); wing(M, -2.6, -14, -1.2, 22, 1.7); wing(M, 2.6, 14, -1.2, 22, 1.7);
  // 우주선 둘
  can(M, [0, -1.2, 28.4], [0, -1.2, 35.6], 1.35, GREY); wing(M, -1.6, -5.2, -1.2, 32.6, 1.1); wing(M, 1.6, 5.2, -1.2, 32.6, 1.1); M.rod([0, -1.2, -21], [0, -1.2, -24.6], 2, 28, WHITE, undefined, 1.2); M.rod([0, -1.2, -24.6], [0, -1.2, -25.6], 1.2, 28, WHITE, undefined, .4);
  // 로봇 팔
  M.rod([4, T + 1.4, 1], [10, T + 7, -2], .19, 10, WHITE); M.rod([10, T + 7, -2], [17, T + 3.4, -6], .19, 10, WHITE); M.ball(10, T + 7, -2, .4, .4, .4, WHITE); M.box(16.6, 17.6, T + 2.9, T + 3.9, -6.6, -5.6, GOLD);
  return M.done(.6);
}
// 보이저: 지름 3.66m 접시, 열 면 몸통, 자기장 측정 막대 13m, 원자력 전지와 관측 장비 막대
export function voyager() {
  const M = new Mold(), n = 40, dish = (k, z0) => { const P = (i, j) => { const r = 1.83 * j / 10, a = i / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z0 + .34 * (r / 1.83) ** 2]; }; for (let j = 0; j < 10; j++) for (let i = 0; i < n; i++) k > 0 ? M.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), WHITE) : M.quad(P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1), WHITE); };
  dish(1, .02); dish(-1, 0); M.rod([0, 0, .02], [0, 0, .5], .10, 16, DARK, undefined, .06); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; M.rod([Math.cos(a) * 1.25, Math.sin(a) * 1.25, .17], [Math.cos(a) * .2, Math.sin(a) * .2, 1.22], .018, 6, WHITE); } M.rod([0, 0, 1.2], [0, 0, 1.3], .25, 24, GREY, undefined, .22);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, b = (i + 1) / 10 * Math.PI * 2, P = (t, z, r = .89) => [Math.cos(t) * r, Math.sin(t) * r, z]; M.quad(P(b, -.75), P(a, -.75), P(a, -.28), P(b, -.28), i % 3 ? DARK : GOLD); M.tri([0, 0, -.75], P(a, -.75), P(b, -.75), GOLD); M.tri([0, 0, -.28], P(b, -.28), P(a, -.28), DARK); M.rod(P(a, -.28, .7), [Math.cos(a) * .95, Math.sin(a) * .95, .06], .02, 5, GREY); }
  M.ball(0, 0, -.95, .36, .36, .3, GOLD, 18); M.rod([.89, .1, -.45], [.93, .1, -.45], .15, 24, GOLD);   // 금빛 음반의 자리
  // 관측 장비 막대와 카메라
  truss(M, [.85, 0, -.5], [3.3, 0, -.5], .11, 9, GREY); M.box(3.2, 3.8, -.35, .35, -.85, -.2, DARK); M.rod([3.5, .15, -.2], [3.5, .15, .75], .12, 16, WHITE); M.rod([3.5, -.17, -.2], [3.5, -.17, .45], .09, 16, WHITE); M.rod([3.72, .42, -.5], [3.72, .42, -.05], .25, 20, GOLD); M.box(2.2, 2.55, -.2, .2, -.3, 0, GOLD);
  // 원자력 전지 세 개
  M.rod([-.85, 0, -.5], [-1.7, 0, -.5], .05, 8, GREY); for (let i = 0; i < 3; i++) { const x = -1.75 - i * .56; M.rod([x, 0, -.5], [x - .5, 0, -.5], .16, 16, DARK); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); M.quad([x - .02, c * .15, -.5 + s * .15], [x - .48, c * .15, -.5 + s * .15], [x - .48, c * .23, -.5 + s * .23], [x - .02, c * .23, -.5 + s * .23], GREY); } }
  // 자기장 측정 막대와 안테나 두 가닥
  const m = [-.5, -.75, -.5], e = [-4.2, -12.6, -1.4]; for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, o = [Math.cos(a) * .09, 0, Math.sin(a) * .09]; M.rod(m.map((v, k) => v + o[k]), e.map((v, k) => v + o[k] * .7), .012, 4, GREY); } for (let k = 0; k <= 26; k++) { const p = m.map((v, i) => v + (e[i] - v) * k / 26); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283, b = (i + 1) / 3 * 6.283; M.rod([p[0] + Math.cos(a) * .09, p[1], p[2] + Math.sin(a) * .09], [p[0] + Math.cos(b) * .09, p[1], p[2] + Math.sin(b) * .09], .008, 3, GREY); } } M.box(e[0] - .1, e[0] + .1, e[1] - .15, e[1] + .05, e[2] - .1, e[2] + .1, WHITE); M.rod([.4, -.8, -.6], [7.2, -7.6, -1.2], .013, 4, GREY); M.rod([.2, -.85, -.6], [-1.6, -10.2, 1.8], .013, 4, GREY);
  return M.done(.6);
}
export function craft(geometry) {
  const u = { uV: { value: new THREE.Matrix4() }, uSunL: { value: new THREE.Vector3(0, 1, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uGlow: { value: new THREE.Vector3() }, uDay: { value: 1 } };
  const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aP; varying vec4 vC; varying vec3 vN,vV,vL; varying float vW; void main(){ vC=aP; vL=position; vN=mat3(modelMatrix)*normal; vec4 v=viewMatrix*modelMatrix*vec4(position,1.); vV=(-v.xyz)*mat3(viewMatrix); gl_Position=projectionMatrix*v; vW=gl_Position.w; }',
    fragmentShader: `uniform float logDepthBufFC; ${NOISE} varying vec4 vC; varying vec3 vN,vV,vL; varying float vW; uniform vec3 uSunL,uUp,uGlow; uniform float uDay; float gg(float nh, float r){ float a=r*r*r*r, d=nh*nh*(a-1.)+1.; return a/(3.1416*d*d); }
    void main(){ vec3 N=normalize(vN), V=normalize(vV); if(!gl_FrontFacing) N=-N; float k=vC.w; vec3 c=vC.rgb; float r=.55, s=.06, lod=smoothstep(.05,.012,fwidth(vL.x)+fwidth(vL.y)+fwidth(vL.z));
      if(k>.5&&k<1.5){ vec2 g=fract(vL.xz/vec2(.40,.52)); float w=.04+.02*(1.-lod), l=max(step(g.x,w),step(g.y,w)); c=mix(c*(1.+.35*noise(floor(vec3(vL.xz/vec2(.40,.52),1.))*1.7)),vec3(.36,.30,.20),l*mix(.25,1.,lod)); r=.28; s=.25; }
      else if(k>1.5&&k<2.5){ r=.38; s=.45; } else if(k>2.5&&k<3.5){ vec4 a=noised(vL*7.), b=noised(vL*23.); N=normalize(N+a.yzw*.30+b.yzw*.16); r=.26; s=.85; } else if(k>3.5&&k<4.5){ vec2 g=fract(vL.xz*vec2(.6,1.4)); c*=1.-.10*step(g.y,.05)*lod; r=.5; s=.12; }
      else if(k<.5){ vec4 a=noised(vL*3.1); c*=1.+.06*a.x; N=normalize(N+noised(vL*9.).yzw*.035*lod); vec3 g=fract(vL*.9); c*=1.-.10*step(g.z,.03)*lod; }
      vec3 L=uSunL, H=normalize(L+V); float nl=max(dot(N,L),0.), sp=gg(max(dot(N,H),0.),r)*s; vec3 F=k>1.5&&k<3.5?c:vec3(1.); vec3 col=(c*(1.-.7*step(1.5,k)*step(k,3.5))*nl+F*min(sp,6.)*nl*.55)*1.25*uDay; float up=dot(N,uUp)*.5+.5; col+=c*mix(uGlow,vec3(.018,.020,.028),up); vec3 R=reflect(-V,N); col+=F*s*uGlow*smoothstep(.2,-.5,dot(R,uUp))*.8; if(k>5.5) col+=c*1.1*(1.-uDay*.8);
      gl_FragDepth=log2(1.+vW)*logDepthBufFC*.5; gl_FragColor=vec4(col,1.); }` })); m.frustumCulled = false; m.renderOrder = 45; m.visible = false; return m;
}
