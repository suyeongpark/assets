import * as THREE from 'three';
import { U, std, VEIL, VEIL0 } from './look.js';
import { rng } from '../../../../shared/noise.js';
import { weld } from '../../../../shared/batch.js';
import { Sight } from './cull.js';
// 유채꽃: 가는 줄기가 갈라져 가지 끝마다 네 잎 꽃이 둥글게 모인다. 가까운 포기는 꽃 하나하나, 먼 포기는 꽃 뭉치로 그린다
function plant(seed, hi) {
  const R = rng(seed), p = [], n = [], a = []; // a: 높이(흔들림), 종류(0 줄기·잎, 1 꽃), 꽃잎 좌표 둘
  const tri = (A, B, C, N, k, uv) => [A, B, C].forEach((v, i) => { p.push(...v); n.push(...N); a.push(v[1], k, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0); });
  const quad = (A, B, C, D, N, k, uv) => { tri(A, B, C, N, k, uv && [uv[0], uv[1], uv[2]]); tri(A, C, D, N, k, uv && [uv[0], uv[2], uv[3]]); };
  const rib = (A, B, w0, w1, an) => { const c = Math.cos(an), s = Math.sin(an); quad([A[0] - c * w0, A[1], A[2] - s * w0], [A[0] + c * w0, A[1], A[2] + s * w0], [B[0] + c * w1, B[1], B[2] + s * w1], [B[0] - c * w1, B[1], B[2] - s * w1], [-s * .3, .9, c * .3], 0); };
  const flower = (C, N, s, k) => { const t = Math.abs(N[1]) > .9 ? [1, 0, 0] : [0, 1, 0], u = new THREE.Vector3().crossVectors(new THREE.Vector3(...N), new THREE.Vector3(...t)).normalize(), v = new THREE.Vector3().crossVectors(new THREE.Vector3(...N), u), q = R() * 1.57, cu = u.clone().multiplyScalar(Math.cos(q)).addScaledVector(v, Math.sin(q)), cv = v.clone().multiplyScalar(Math.cos(q)).addScaledVector(u, -Math.sin(q)), P = (x, y) => [C[0] + (cu.x * x + cv.x * y) * s, C[1] + (cu.y * x + cv.y * y) * s, C[2] + (cu.z * x + cv.z * y) * s]; quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [N[0] * .5, .8, N[2] * .5], k, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); };
  const nb = hi ? 7 : 5, top = [];
  for (let i = 0; i < nb; i++) { const an = i * 2.4 + R() * .8, y0 = i ? .30 + .30 * R() : 0, r = i ? .09 + .15 * R() : .02, y1 = i ? .74 + .22 * R() : 1, B = [Math.cos(an) * r, y1, Math.sin(an) * r], M = [B[0] * .62, y0 + (y1 - y0) * .5, B[2] * .62]; if (hi) { rib([0, y0, 0], M, .0055, .0045, an + 1.2); rib(M, B, .0045, .0030, an + 1.2); } else if (i < 3) rib([0, y0, 0], B, .008, .005, an + 1.2); top.push(B); }
  for (let i = 0; i < (hi ? 8 : 3); i++) { const an = i * 2.1 + R(), y = .10 + .50 * (i / 8) + .06 * R(), L = (.20 - .10 * y) * (hi ? 1 : 1.5), w = hi ? .020 : .034, c = Math.cos(an), s = Math.sin(an), A = [0, y, 0], M = [c * L * .55, y + L * .42, s * L * .55], E = [c * L, y + L * .30, s * L]; tri(A, [M[0] - s * w, M[1], M[2] + c * w], [M[0] + s * w, M[1], M[2] - c * w], [0, 1, 0], 0); tri([M[0] - s * w, M[1], M[2] + c * w], E, [M[0] + s * w, M[1], M[2] - c * w], [0, 1, 0], 0); }
  for (const B of top) {
    if (hi) for (let j = 0; j < 13; j++) { const f = j / 12, an = j * 2.4, r = .010 + .036 * Math.sqrt(f), el = 1.25 - 1.45 * f, N = [Math.cos(an) * Math.cos(el), Math.sin(el), Math.sin(an) * Math.cos(el)]; flower([B[0] + Math.cos(an) * r, B[1] + .035 - .085 * f * f, B[2] + Math.sin(an) * r], N, .0165 + .004 * R(), 1); }
    else { flower([B[0], B[1] + .012, B[2]], [.2 * (R() - .5), 1, .2 * (R() - .5)], .052, 2); const an = R() * 3.14; flower([B[0], B[1] - .012, B[2]], [Math.cos(an), .15, Math.sin(an)], .054, 2); flower([B[0], B[1] - .012, B[2]], [-Math.sin(an), .15, Math.cos(an)], .054, 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(a, 4)); return weld(g);
}
const mat = () => std({ roughness: .8, side: THREE.DoubleSide }, {
  vpars: 'attribute vec4 aF; varying vec4 vF;', pars: VEIL0 + 'varying vec4 vF;',
  pre: 'vF=aF; { vec4 q=instanceMatrix*vec4(0.,0.,0.,1.); float g=sin(uT*1.1-q.x*.16+q.z*.07), w=(.35+.65*g*g)*sin(uT*1.9+q.x*.7+q.z*.9)*.5+g*.5; transformed.x+=w*.055*aF.x*aF.x; transformed.z+=w*.028*aF.x*aF.x; transformed*=uFlower; transformed.y-=(1.-uFlower)*3.; }',
  albedo: VEIL + `float cd=distance(vW,cameraPosition); vec3 leaf=mix(vec3(.030,.062,.018),vec3(.105,.165,.045),smoothstep(.05,.85,vF.x));
    if(vF.y>.5){ float r=length(vF.zw), th=atan(vF.w,vF.z); vec3 pet=vec3(.80,.565,.022);
      if(vF.y<1.5){ float k=pow(abs(cos(2.*th)),.55); if(r>.30+.68*k) discard; pet*=.70+.34*smoothstep(.10,.75,r); pet=mix(pet,vec3(.30,.33,.04),smoothstep(.22,.10,r)); }
      else { vec2 q=vF.zw*2.1+vec2(3.1,1.7); vec2 i=floor(q), f=fract(q)-.5; float a=h21(i+floor(vW.xz*3.))*6.28; f+=.16*vec2(cos(a),sin(a)); float t2=atan(f.y,f.x)+a, rr=length(f); if(r>1.02||rr>.24+.30*pow(abs(cos(2.*t2)),.55)) discard; pet*=.80+.30*h21(i+7.); }
      pet*=.62+.42*smoothstep(.72,1.0,vF.x); leaf=mix(pet,vec3(.60,.455,.040),smoothstep(10.,70.,cd)); }
    diffuseColor.rgb=leaf*(.80+.22*vColor.rgb); float ng=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.92,.96,1.0),vec3(1.25,1.02,.42),.70)*ng*.40,uNight*.85);`,
  occ: 'reflectedLight.indirectDiffuse*=.30+.75*smoothstep(.15,.95,vF.x);', emit: 'normal*=faceDirection; totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.45;'
});
export function canola(scene, list) {
  const G = new THREE.Group(), o = new THREE.Object3D(), R = rng(77), NV = 4, m = mat(), M = [], C = []; scene.add(G);
  for (const v of list) { o.position.set(v[0], v[2], -v[1]); o.rotation.set((R() - .5) * .26, v[4], (R() - .5) * .26); const w = v[3] * (.92 + .16 * R()); o.scale.set(w * 1.05, v[3], w * 1.05); o.updateMatrix(); M.push(o.matrix.clone()); C.push([.75 + .5 * R(), .8 + .4 * R(), .5 + .8 * R()]); }
  const im = [0, 1].flatMap(l => [...Array(NV).keys()].map(k => { const I = new THREE.InstancedMesh(plant(11 + k * 7, !l), m, l ? Math.ceil(list.length / NV) + 1 : 1400), c = new THREE.Color(); for (let i = 0; i < I.count; i++) I.setColorAt(i, c); I.frustumCulled = false; I.receiveShadow = true; G.add(I); return I; }));
  const sight = new Sight(1.5), S = Math.max(...list.map(v => v[3])) * 1.5;
  G.userData.lod = cam => { if (!sight.moved(cam)) return; const { p } = sight, n = Array(NV * 2).fill(0), c = new THREE.Color(); M.forEach((x, i) => { const e = x.elements, d = Math.hypot(e[12] - p.x, e[13] - p.y, e[14] - p.z), k = i % NV; if (!sight.has(e[12], e[13], e[14], d, S)) return; let j = d < 13 && n[k] < 1400 ? k : NV + k; im[j].setMatrixAt(n[j], x); im[j].setColorAt(n[j]++, c.setRGB(...C[i])); }); im.forEach((I, j) => { I.count = n[j]; I.instanceMatrix.needsUpdate = I.instanceColor.needsUpdate = true; }); };
  return G;
}
