import * as THREE from 'three';
import { TAU } from './lathe.js';
import { glazeMaterial, noiseGLSL, NOISE } from './glaze.js';
import { inlayGLSL } from './inlay.js';
// 단면. (1) 병의 한쪽을 잘라 낸 자리, 두께는 실제 그대로 (2) 원의 가장자리를 떼어 낸 조각, 깊이만 K배로 늘린 것
export const K = 8, GLAZE = .038, WELL = .085;          // 깊이의 배율, 유약의 두께(cm), 흰 흙을 메운 가장 깊은 곳(cm)
// 자른 면의 셰이더. vD.xy = [각, s], vD.z = 유약의 겉에서부터 잰 깊이(cm)
const face = (U, P, flat) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'cut' + flat; m.onBeforeCompile = s => {
  Object.assign(s.uniforms, NOISE, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aD; varying vec4 vD; varying vec3 vQ;').replace('#include <project_vertex>', '#include <project_vertex>\nvD=aD; vQ=position*100.;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vD; varying vec3 vQ; ${noiseGLSL}${inlayGLSL(P)}`).replace('#include <color_fragment>', `
  vec2 ts=vD.xy; float d=vD.z, wall=vD.w, r=radiusAt(ts.y), g=${GLAZE.toFixed(4)}*(1.+.35*(vn(vec3(ts.x*r*1.3,ts.y*1.3,4.))-.5)), px=length(fwidth(vQ))*.7; vec3 q=vec3(ts.x*r,ts.y,d*${flat ? K.toFixed(1) : '1.'}); float a,b,k; vec2 ga,gb; inlayField(ts,a,b,ga,gb,k);
  float gr=vn(q*38.)*.55+vn(q*90.)*.45, pore=smoothstep(.83,.88,vn(q*17.+3.)); vec3 c=mix(vec3(.36,.345,.31),vec3(.47,.45,.40),gr); c=mix(c,vec3(.12,.11,.10),pore*.7); c=mix(c,vec3(.60,.57,.50),smoothstep(.80,.86,vn(q*22.+40.))*.6);
  float w=px*${flat ? (1 / K).toFixed(4) : '1.'}+.0006, z=d-g, rag=(vn(q*60.)-.5)*.004;
  float wa=max(a+rag+max(z,0.)*.45,z-${WELL.toFixed(4)}), wb=max(b+rag+max(z,0.)*.40,z-.050); c=mix(c,vec3(.85,.82,.73)*(.93+.12*gr),clamp(.5-wa/w,0.,1.)); c=mix(c,vec3(.030,.030,.028)*(.8+.5*gr),clamp(.5-wb/w,0.,1.));
  float in1=${flat ? '0.' : 'smoothstep(-w,w,d-(wall-.022))'}; vec3 gz=mix(vec3(.30,.47,.39),vec3(.17,.33,.27),clamp(d/g,0.,1.)); vec2 bc=vec2(ts.x*r+ts.y,d*${flat ? K.toFixed(1) : '1.'})/.030, bi=floor(bc); float br=.14+.24*h13(vec3(bi,2.)), bd=length(fract(bc)-.5-(vec2(h13(vec3(bi,5.)),h13(vec3(bi,6.)))-.5)*.4); float on=step(h13(vec3(bi,9.)),.55); gz=mix(gz,gz*1.75+.05,on*smoothstep(br,br-.10,bd)*smoothstep(br*.3,br*.9,bd)); gz=mix(gz,vec3(.62,.80,.72),on*smoothstep(br*.35,0.,length(fract(bc)-.5-vec2(-.05,-.06)))*.6);
  vec2 cr=crackField(ts); gz=mix(gz,vec3(.10,.085,.05),clamp(.5-(cr.x+.001)/max(w,.0012),0.,1.)*.65);
  c=mix(c,gz,clamp(.5-z/w,0.,1.)); c=mix(c,gz*.9,in1); diffuseColor.rgb=c; float glz=clamp(.5-z/w,0.,1.);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92,.28,glz);'); }; return m; };

const build = (U, P, pts, flat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pts.n, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(pts.d, 4)); g.setIndex(pts.i); return new THREE.Mesh(g, face(U, P, flat)); };

// 병을 자른 두 면. a0에서 a1까지가 잘려 나간 자리다. 두께는 실제 비례
export function makeCut(U, P, a0, a1) {
  const G = new THREE.Group(), O = [], nb = P.n - P.i0 - P.nOuter;
  for (let i = P.i0; i < P.i0 + P.nOuter; i += 4) O.push(i);
  for (const [a, sg] of [[a0, 1], [a1, -1]]) {
    const v = { p: [], n: [], d: [], i: [] }, sn = Math.sin(a), cs = Math.cos(a), nx = cs * sg, nz = -sn * sg, put = (r, h, s, d, w) => { v.p.push(r * .01 * sn, h * .01, r * .01 * cs); v.n.push(nx, 0, nz); v.d.push(a + 1e-4 * -sg, s, d, w); };
    // 바깥면의 점마다 안쪽 면에서 가장 가까운 자리를 찾아 띠로 잇는다
    let last = 0; const near = O.map(i => { let b = 1e9, k = 0; for (let j = 0; j <= P.i0; j += 2) { const q = Math.hypot(P.R(j) - P.R(i), P.H(j) - P.H(i)); if (q < b) { b = q; k = j; } } return k; }); near[0] = P.i0; for (let j = 1; j < near.length; j++) near[j] = Math.min(near[j], near[j - 1]);
    O.forEach((i, j) => { const k = near[j], w = Math.hypot(P.R(k) - P.R(i), P.H(k) - P.H(i)), s = (i - P.i0) * P.step; for (const f of [0, .06, .14, .3, 1]) put(P.R(i) + (P.R(k) - P.R(i)) * f, P.H(i) + (P.H(k) - P.H(i)) * f, s, w * f, w); if (j) for (let q = 0; q < 4; q++) { const x = (j - 1) * 5 + q; v.i.push(x, x + 1, x + 5, x + 5, x + 1, x + 6); } });
    // 바닥: 안쪽 바닥과 굽 밑 사이
    const k0 = near[near.length - 1], base = v.p.length / 3, m = 40; for (let j = 0; j <= m; j++) { const f = j / m, i = Math.round(k0 * (1 - f)), b = Math.min(P.n - 1, P.i0 + P.nOuter - 1 + Math.round(nb * f)); const w = Math.max(.1, P.H(i) - P.H(b)); put(P.R(i), P.H(i), P.S + 9, w, w + 1); put(P.R(b), P.H(b), P.S + 9, .5, w + 1); if (j) { const x = base + j * 2; v.i.push(x - 2, x - 1, x, x, x - 1, x + 1); } }
    G.add(build(U, P, v, false));
  } G.traverse(o => { o.castShadow = o.receiveShadow = true; }); return G;
}

// 떼어 낸 조각. 겉면이 위로 오게 눕힌다. th, s: 앞 모서리의 가운데, w, h: 크기(cm), deep: 남긴 깊이(cm)
export function makeSlab(U, P, th, s1, w, h, deep) {
  const G = new THREE.Group(), r = P.r(s1), v = { p: [], n: [], d: [], i: [] }, y0 = deep * K, at = (x, z, d) => [x * .01, (y0 - d * K) * .01, (z - h) * .01], ts = (x, z) => [th + x / r, s1 - h + z];
  const quad = (A, B, n) => { const o = v.p.length / 3; for (const [x, z] of [A, B]) for (const d of [0, deep]) { v.p.push(...at(x, z, d)); v.n.push(...n); v.d.push(...ts(x, z), d, 9); } v.i.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
  quad([-w / 2, h], [w / 2, h], [0, 0, 1]); quad([w / 2, h], [w / 2, 0], [1, 0, 0]); quad([w / 2, 0], [-w / 2, 0], [0, 0, -1]); quad([-w / 2, 0], [-w / 2, h], [-1, 0, 0]); G.add(build(U, P, v, true));
  const g = new THREE.BufferGeometry(), p = [], t = [], n = [], i = [], X = 12, Z = 8; for (let z = 0; z <= Z; z++) for (let x = 0; x <= X; x++) { const a = -w / 2 + w * x / X, b = h * z / Z; p.push(...at(a, b, 0)); n.push(0, 1, 0); t.push(...ts(a, b), 1); if (x < X && z < Z) { const o = z * (X + 1) + x; i.push(o, o + X + 1, o + 1, o + 1, o + X + 1, o + X + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aTS', new THREE.Float32BufferAttribute(t, 3)); g.setIndex(i); G.add(new THREE.Mesh(g, glazeMaterial({ ...U, uCut: { value: new THREE.Vector2() } }, inlayGLSL(P), { slab: true }))); G.traverse(o => { o.castShadow = o.receiveShadow = true; if (o.material) o.material.shadowSide = THREE.DoubleSide; }); return G;
}
export { TAU };
