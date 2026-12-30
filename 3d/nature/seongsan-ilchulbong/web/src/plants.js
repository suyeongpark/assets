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
const mat = () => std({ name: 'Reed', roughness: .8, side: THREE.DoubleSide }, {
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
// 억새: 아래에서 가는 잎이 휘어 퍼지고, 줄기 끝에 은빛 술이 한쪽으로 쏠린다. n: 줄기, 잎, 술의 가닥 수, 잎의 마디 수
// aG: 높이(흔들림, 0~1), 종류(0 잎, 1 줄기, 2 술), 띠의 가로 -1~1, 띠를 따라간 자리 0~1.  aS: 띠의 반 너비만큼 옆으로
function clump(seed, [stems, leaves, silk, seg], wide) {
  const R = rng(seed), p = [], n = [], a = [], s = [], I = [];
  const strip = (P, W, side, N, k) => { const m = P.length, b = p.length / 3; P.forEach((v, i) => { for (const e of [-1, 1]) { p.push(...v); n.push(...N); a.push(Math.min(1, Math.max(0, v[1] / 1.4)), k, e, i / (m - 1)); s.push(side[0] * W[i] * e, side[1] * W[i] * e, side[2] * W[i] * e); } if (i) { const o = b + i * 2; I.push(o - 2, o - 1, o + 1, o - 2, o + 1, o); } }); };
  for (let i = 0; i < leaves; i++) { const an = i * 2.4 + R(), r = .05 + .16 * R(), c = Math.cos(an), z = Math.sin(an), L = .42 + .34 * R(), H = .62 + .42 * R(), dr = .12 + .38 * R(), P = [], W = []; for (let j = 0; j <= seg; j++) { const t = j / seg, u = r * .6 + L * t * t; P.push([c * u, H * (1.55 * t - t * t * (.55 + dr)), z * u]); W.push(.0052 * wide * (j === seg ? .15 : 1 - .35 * t)); } strip(P, W, [-z, 0, c], [c * .3, .9, z * .3], 0); }
  for (let i = 0; i < stems; i++) {
    const an = i * 2.4 + R() * .9, r = .04 + .15 * Math.sqrt(R()), c = Math.cos(an), z = Math.sin(an), h = 1.02 + .30 * R(), lean = .10 + .20 * R(), at = t => [c * (r + lean * t * t), h * t, z * (r + lean * t * t)], T = at(1); strip(seg > 2 ? [at(0), at(.5), T] : [at(0), T], [.0030 * wide, .0026 * wide, .0020 * wide], [-z, 0, c], [c * .4, .8, z * .4], 1);
    // 술: 줄기 끝 12cm에서 갈라져 위로 오르다 바람 쪽으로 처진다
    const wa = .5 + (R() - .5) * 1.1; for (let j = 0; j < silk; j++) { const f = j / silk, y0 = T[1] - .11 + .11 * f, an2 = j * 2.4 + R(), out = .035 + .03 * R(), l = (.21 + .08 * R()) * (1.1 - .35 * f), dx = Math.cos(an2) * out + Math.cos(wa) * .075, dz = Math.sin(an2) * out + Math.sin(wa) * .075, dy = l * (.80 - .25 * R()), q = [[0, 0, 0], [dx * .35, dy * .55, dz * .35], [dx * .85, dy * .93, dz * .85], [dx * 1.35, dy * (1.22 - .20 * R()), dz * 1.35]], P = (seg > 2 ? q : [q[0], q[1], q[3]]).map(v => [T[0] + v[0], y0 + v[1], T[2] + v[2]]), l2 = Math.hypot(dx, dz) || 1, tw = R() * 3.1, sd = [-dz / l2 * Math.cos(tw), Math.sin(tw) * .4, dx / l2 * Math.cos(tw)], w = .0074 * wide; strip(P, seg > 2 ? [w * .5, w, w * .95, w * .25] : [w * .6, w, w * .3], sd, [dx * 3, .8, dz * 3], 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3)); g.setIndex(I); return g;
}
const silk = () => std({ name: 'Reed', roughness: .8, side: THREE.DoubleSide }, {
  vpars: 'attribute vec4 aG; attribute vec3 aS; varying vec4 vG;', pars: VEIL0 + 'varying vec4 vG;',
  // 먼 띠는 화소보다 가늘어지지 않게 조금 넓힌다
  pre: 'vG=aG; { vec4 q=instanceMatrix*vec4(0.,0.,0.,1.); float d=distance(q.xyz,cameraPosition); transformed+=aS*clamp(d*mix(.0004,.0008,step(1.5,aG.y))/max(length(aS),1e-5),1.,5.); float w=sin(uT*1.7+q.x*.21+q.z*.17)*.6+sin(uT*3.1+q.x*.5)*.25, f=sin(uT*5.3+q.x*3.+position.x*21.+position.z*17.)*.012*step(1.5,aG.y); vec2 W=normalize((vec4(1.,0.,.35,0.)*instanceMatrix).xz+1e-5); transformed.xz+=W*(w*.13*aG.x*aG.x+f); transformed*=uSilver; transformed.y-=(1.-uSilver)*3.; }',
  albedo: VEIL + `float cd=distance(vW,cameraPosition), nr=smoothstep(16.,7.,cd), sh=smoothstep(.0,.62,vG.x); vec3 c;
    if(vG.y>1.5){ float e=abs(vG.z), h=fract(vG.w*19.+e*1.7+h21(floor(vW.xz*7.))*3.), hair=mix(.80,.22+.78*abs(h*2.-1.),nr); if(e>hair) discard; c=mix(vec3(.50,.39,.29),mix(vec3(.66,.58,.48),vec3(.80,.74,.65),nr),smoothstep(.0,.40,vG.w))*(.86+.14*e); }
    else if(vG.y>.5) c=mix(uGrA*.8,vec3(.46,.34,.17),smoothstep(.15,.8,vG.x)); else { c=mix(uGrA*1.1,mix(uGrB,vec3(.42,.33,.13),.45),smoothstep(.0,.8,vG.w))*(1.+.5*nr*smoothstep(.22,.08,abs(vG.z))); }
    diffuseColor.rgb=c*mix(vec3(1.),vec3(dot(vColor.rgb,vec3(.34))),.35)*mix(.72,1.,sh);`,
  occ: 'reflectedLight.indirectDiffuse*=.50+.50*smoothstep(.05,.6,vG.x);',
  // 해를 마주 보면 술이 빛을 머금는다
  emit: 'normal*=faceDirection; totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.45; if(vG.y>1.5) totalEmissiveRadiance+=diffuseColor.rgb*uSunC*pow(max(dot(normalize(vW-cameraPosition),uSun),0.),6.)*.22;'
});
// far: 먼 포기의 무리. 카메라에서 70m쯤 안의 포기를 가는 것으로 바꿔 세운다. 바뀌는 거리는 포기마다 달라 띠가 보이지 않는다
export function silver(scene, far) {
  const G = new THREE.Group(), M = far.instanceMatrix.array.slice(), C = far.instanceColor.array.slice(), N = far.count, m = silk(), NV = 3, cap = [160, 900]; scene.add(G); G.add(far);
  const im = [[9, 30, 17, 4], [7, 12, 6, 2]].flatMap((q, l) => [...Array(NV).keys()].map(k => { const I = new THREE.InstancedMesh(clump(5 + k * 9 + l, q, l ? 2 : 1), m, cap[l]); I.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap[l] * 3).fill(1), 3); I.count = 0; I.frustumCulled = false; I.receiveShadow = true; G.add(I); return I; })), sight = new Sight(1.5); let was = 0;
  G.userData.lod = cam => {
    if (!sight.moved(cam)) return; const { p } = sight, n = Array(NV * 2).fill(0), gone = new Set();
    for (let i = 0; i < N; i++) { const e = i * 16, d = Math.hypot(M[e + 12] - p.x, M[e + 13] - p.y, M[e + 14] - p.z), l = d < 13 ? 0 : 1, j = l * NV + i % NV; if (d > 64 + i * 37 % 23 || n[j] >= cap[l]) continue; gone.add(i); if (!sight.has(M[e + 12], M[e + 13], M[e + 14], d, 1.6)) continue; im[j].instanceMatrix.array.set(M.subarray(e, e + 16), n[j] * 16); im[j].instanceColor.array.set(C.subarray(i * 3, i * 3 + 3), n[j] * 3); n[j]++; }
    im.forEach((I, j) => { I.count = n[j]; I.visible = n[j] > 0; I.instanceMatrix.needsUpdate = I.instanceColor.needsUpdate = true; });
    if (gone.size || was) { let k = 0; for (let i = 0; i < N; i++) if (!gone.has(i)) { far.instanceMatrix.array.set(M.subarray(i * 16, i * 16 + 16), k * 16); far.instanceColor.array.set(C.subarray(i * 3, i * 3 + 3), k * 3); k++; } far.count = k; far.instanceMatrix.needsUpdate = far.instanceColor.needsUpdate = true; } was = gone.size;
  }; return G;
}
