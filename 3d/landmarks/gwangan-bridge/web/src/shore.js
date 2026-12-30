import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { relief } from '../../../../shared/shader.js';
import { Mold, stuff } from '../../../../shared/mold.js';
import { SEA, EDGE, TOWN, LAND, WALK, lineD, lengthOf, resample, sandH, onLand } from './geo.js';
// 광안리 바닷가: 모래사장, 산책로와 계단, 남천동과 민락동의 안벽과 난간, 방파제. 자리는 지도 자료, 단면과 재료는 사진을 보고 정한 것이다
const V2 = (x, y) => new THREE.Vector2(x, y), TAU = Math.PI * 2;

// ── 파도. d: 물가에서 뭍 쪽으로 간 거리, s: 물가를 따라간 거리[m]. 물마루는 17m 간격으로 6초 남짓마다 밀려오고, 자리마다 조금씩 어긋난다. 바다(sea.js)와 모래가 같은 식을 쓴다
export const SURF = `float sfPh(float s){ return uT*.155+.30*sin(s*.0093+uT*.011)+.18*sin(s*.031+1.7)+.05*sin(s*.113); }
float sfK(float k, float s){ return .62+.38*sin(k*2.4+s*.021+1.3*sin(k*1.7+s*.0067)); }
// 물마루에서의 거리(+ 뒤쪽, - 앞쪽)와 그 물결의 번호
vec2 sfX(float d, float s){ float a=sfPh(s)-d/17., k=floor(a+.5); return vec2((a-k)*17.,k); }
float sfH(float d, float s){ vec2 q=sfX(d,s); return .62*smoothstep(-78.,-22.,d)*smoothstep(2.,-13.,d)*sfK(q.y,s)*exp(-pow(q.x/(q.x<0.?1.1:3.6),2.)); }
// 모래 위로 물이 올라온 거리. sfTop: 그 물결이 가장 멀리 닿은 자리
float sfTop(float s){ float k=floor(sfPh(s)); return .5+(1.6+4.4*sfK(k,s))+.35*sin(s*.41+k)+.2*sin(s*1.13+k*3.); }
float sfRun(float s){ float f=fract(sfPh(s)), k=floor(sfPh(s)); return .5+(1.6+4.4*sfK(k,s))*(f<.32?sin(f/.32*1.5708):.5+.5*cos((f-.32)/.68*3.1416))+.35*sin(s*.41+k)+.2*sin(s*1.13+k*3.); }
`;
// 거품의 얼룩: 방향과 크기가 어긋난 무늬 셋을 겹쳐 되풀이되는 것이 보이지 않게 한다
export const FOAM = 'float sfTex(vec2 p){ float a=texture2D(uN,mat2(.921,.390,-.390,.921)*p*.217).r, b=texture2D(uN,mat2(.454,-.891,.891,.454)*p*.131+.37).g, c=texture2D(uN,mat2(-.755,.656,-.656,-.755)*p*.053+.71).b; return .5+(a+b+c-1.5)*.62; }\n';
// 격자: rows[줄][칸] = [x, 높이, z]
function grid(rows, attrs = {}, up = true) {
  const n = rows[0].length, p = [], ix = []; rows.forEach(r => r.forEach(q => p.push(...q))); for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); for (const k in attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(attrs[k].flat(2), attrs[k][0][0].length)); g.setIndex(ix); g.computeVertexNormals(); if (up && g.attributes.normal.getY(n * 2 + 2) < 0) { ix.reverse(); g.setIndex(ix); g.computeVertexNormals(); } return g;
}
const tangent = (L, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const SL = lengthOf(SEA);
// 물가의 칸마다 바다 쪽으로 out[m] 나간 자리
const seaward = (i, out) => { const t = tangent(SEA, i); return [SEA[i][0] + t[1] * out, SEA[i][1] - t[0] * out]; };
// 파도가 치는 얕은 바다의 격자. aE = d, s, 뭍 쪽 방향
export function surfGrid() {
  const D = []; for (let d = -84; d < 3.1; d += d < -40 ? 2.6 : d < -28 ? 1.4 : .9) D.push(d); const rows = [], E = [];
  for (const d of D) { rows.push(SEA.map((_, i) => { const [x, y] = seaward(i, -d); return [x, 0, -y]; })); E.push(SEA.map((_, i) => { const t = tangent(SEA, i); return [d, i / (SEA.length - 1) * SL, -t[1], -t[0]]; })); }
  return grid(rows, { aE: E });
}

function sand(scene, L) {
  const n = SEA.length, E = resample(EDGE, n), rows = [], B = [], at = [-34, -20, -11, -5, -2.5, 0, .03, .06, .1, .15, .21, .28, .36, .45, .55, .65, .75, .84, .91, .96, .99, 1.02];
  for (const t of at) { const r = [], b = []; for (let i = 0; i < n; i++) { const [x, y] = t < 0 ? seaward(i, -t) : [SEA[i][0] + (E[i][0] - SEA[i][0]) * t, SEA[i][1] + (E[i][1] - SEA[i][1]) * t], d = t < 0 ? t : lineD(SEA, x, y), e = lineD(EDGE, x, y); r.push([x, sandH(d, e, x, y), -y]); b.push([d, i / (n - 1) * SL, e]); } rows.push(r); B.push(b); }
  // 발자국: 낮은 물결무늬 위에 작은 구덩이. 물이 닿는 곳은 매끈하다
  const m = new THREE.Mesh(grid(rows, { aB: B }), L({ name: 'Beach', roughness: 1 }, { vpars: 'attribute vec3 aB; varying vec3 vB;', vert: 'vB=aB;', pars: 'varying vec3 vB;\n' + SURF + FOAM,
    albedo: `float n=texture2D(uN,vW.xz*.021).r, n2=texture2D(uN,vW.xz*.83).g, n3=texture2D(uN,vW.xz*.12).b, cd=distance(vW,cameraPosition), sp=h21(floor(vW.xz*90.)); float run=sfRun(vB.y), top=7.4+2.2*sin(vB.y*.05)+1.6*(n3-.5)*3., wet=smoothstep(top+1.6,top-1.2,vB.x);
      vec3 c=mix(vec3(.60,.49,.34),vec3(.50,.40,.275),n)*(.84+.20*n2+.10*(sp-.5)*smoothstep(26.,4.,cd)); c*=1.-.30*smoothstep(.62,.80,n3)*(1.-wet)*.5;
      // 물이 밀려 올라온 끝에 남은 검은 해초와 조개껍데기 줄
      float ln=exp(-pow((vB.x-top-.7-.9*(n2-.5))/.35,2.)); c=mix(c,vec3(.075,.062,.040),ln*smoothstep(.55,.72,texture2D(uN,vW.xz*.31+.2).r)*.85);
      c=mix(c,c*vec3(.36,.37,.40),wet);
      // 밀려온 물: 앞 끝은 굵기가 변하고 끊기는 얇은 거품 테두리, 그 뒤는 얇은 물막과 흩어지는 레이스. 빠질 때는 가장 멀리 닿은 자리까지 번들거리는 자국과 희미한 거품이 남는다
      float t1=sfTex(vW.xz+vec2(uT*.05,0.)), t2=texture2D(uN,vW.xz*.93).r, t3=sfTex(vW.zx*2.7+11.), t4=texture2D(uN,mat2(.8,.6,-.6,.8)*vW.xz*2.3).g, wob=1.5*(t1-.5)+.55*(t3-.5)+.12*(t4-.5); float f0=fract(sfPh(vB.y)), back=smoothstep(.32,.5,f0), top0=sfTop(vB.y)+wob, x=vB.x-run-wob; run+=wob;
      float film=smoothstep(.05,-.04,x), late=back*(1.-smoothstep(.72,1.,f0))*smoothstep(.10,-.10,vB.x-top0)*(1.-film); c=mix(c,c*.66+vec3(.010,.022,.024),film*.85); c*=1.-.22*late; c*=1.-.20*film*smoothstep(-.32,-.03,x);
      float wd=.035+.34*pow(clamp(t3*1.5-.30,0.,1.),2.2), gate=smoothstep(.36,.50,t1*.5+t3*.35+t4*.15), rim=smoothstep(wd,wd*.25,abs(x+wd*.6))*gate*mix(1.,.55,back); rim*=.55+.45*smoothstep(.35,.6,t4);
      float cell=abs(t3*.55+t2*.28+t4*.17-.5), web=smoothstep(.034,.006,cell)*film*exp(x/1.7)*smoothstep(.38,.56,t1); float bub=film*exp(x/.55)*smoothstep(.60,.74,t4*.6+t2*.4)*.8;
      float rest=late*smoothstep(.16,.02,abs(vB.x-top0+.05))*smoothstep(.50,.62,t3*.6+t4*.4)*.5; float foam=clamp(max(rim,max(web*.75,bub))+rest,0.,1.); c=mix(c,vec3(.72,.76,.76)*(.80+.25*t4),foam*.88); if(uFly>0.&&cd<60.){ float g=grain(vW.xz,cd); c*=1.+g*mix(1.25,.5,wet); vec2 sq=vW.xz*7., si=floor(sq); float sr=h21(si); c=mix(c,mix(vec3(.62,.58,.52),vec3(.16,.13,.10),step(.93,fract(sr*91.))),step(.955,sr)*smoothstep(.16,.06,length((fract(sq)-.5-(vec2(fract(sr*37.),fract(sr*71.))-.5)*.5)*vec2(1.,1.6)))*exp(-cd*.12)*(1.-foam)*.8); } diffuseColor.rgb=c;`,
    rough: 'roughnessFactor=mix(mix(1.,.42,wet),.07,max(film,late*.8)*(1.-foam));',
    bump: relief('float dc=distance(vW,cameraPosition), dry=smoothstep(8.,12.,vB.x)*smoothstep(75.,20.,dc); vec2 q=vW.xz*1.6+texture2D(uN,vW.xz*.09).rg*2.4, ip=floor(q), fp=fract(q)-.5; vec2 jt=vec2(h21(ip),h21(ip+19.))-.5; float an=h21(ip+3.)*6.28, sz=.6+.8*h21(ip+5.); vec2 fq=mat2(cos(an),sin(an),-sin(an),cos(an))*(fp-jt*.5); float pit=smoothstep(.34*sz,.0,length(fq*vec2(1.,1.7)))*step(.45,h21(ip+7.)); hg=dry*(-.030*pit+.075*texture2D(uN,vW.xz*.55).r+.030*texture2D(uN,vW.xz*1.37+.4).b+.012*texture2D(uN,vW.xz*3.1).g);'),
    emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.42)*uLamp*(.045+.26*exp(-vB.z*.075));' })); m.receiveShadow = true; scene.add(m); return m;
}

// 단면(뭍 쪽 거리, 높이)을 선을 따라 민다. 단면마다 면을 따로 두어 모서리가 또렷하다
function sweep(L, sec, side = 1) {
  const p = [], u = [], ix = [], T = L.map((_, i) => tangent(L, i)); let s = 0; const S = L.map((q, i) => s += i ? Math.hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) : 0);
  for (let k = 0; k < sec.length - 1; k++) { const b = p.length / 3; L.forEach((q, i) => { for (const [o, h] of [sec[k], sec[k + 1]]) { p.push(q[0] - T[i][1] * o * side, h, -(q[1] + T[i][0] * o * side)); u.push(S[i], o); } }); for (let i = 0; i < L.length - 1; i++) { const a = b + i * 2; side > 0 ? ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const flatPoly = (P, y) => { const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(p => V2(...p)))).rotateX(-Math.PI / 2).translate(0, y, 0); return g; };
const chunk = (list, size = 120) => { const m = new Map(); for (const q of list) { const k = Math.floor(q[0] / size) + ',' + Math.floor(q[2] / size); m.has(k) ? m.get(k).push(q) : m.set(k, [q]); } return m.values(); };
const O = new THREE.Object3D();
// 같은 모양을 여럿. 120m 칸마다 묶어 화면 밖의 칸은 건너뛴다. list: [x, y, z, 방향, 크기, 빛깔]
export function many(scene, g, mat, list, { cast = true, far = 0 } = {}) {
  const R = []; for (const L of chunk(list)) { const m = new THREE.InstancedMesh(g, mat, L.length); L.forEach(([x, y, z, a = 0, k = 1, c], i) => { O.position.set(x, y, z); O.rotation.set(0, a, 0); O.scale.setScalar(k); O.updateMatrix(); m.setMatrixAt(i, O.matrix); if (c !== undefined) m.setColorAt(i, new THREE.Color(c)); }); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); R.push(m); m.userData.far = far; } return R;
}

// 산책로의 안쪽 끝: 해변로의 바다 쪽 보도에 조금 겹친다
const lineOff = (L, o) => L.map((q, i) => { const t = tangent(L, i); return [q[0] + t[1] * o, q[1] - t[0] * o]; });
export const COAST = [...TOWN.roads.namcheon, ...TOWN.roads.beach.slice(1), ...TOWN.roads.millak.slice(1)];
// 남천동과 민락동의 안벽: 지도 해안선의 토막 [시작, 끝, 포장의 폭, 바깥에 테트라포드를 두는지]
const at = p => TOWN.coast.reduce((m, q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return d < m[0] ? [d, i] : m; }, [1e9, 0])[1], part = (a, b) => TOWN.coast.slice(at(a), at(b) + 1);
const clean = (L, d) => L.filter((q, i) => !i || i === L.length - 1 || Math.hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) > d);
export const QUAYS = { samik: [clean(part([-1286, 475], [-682, 984]), 3), 8.5, true], millak: [clean(part([498, 934], [573, 615]), 3), 9, false], fishing: [clean(part([605, 609], [878, 418]), 3), 7, false], park: [clean(part([981, 309], [1331, 266]), 3), 10, false] };
export const LAWN = resample(part([-1039, 410], [-583, 751]), 120);
export const even = (L, st) => resample(L, Math.max(2, Math.round(lengthOf(L) / st) + 1));

const TILE = `float cd=distance(vW,cameraPosition), n=texture2D(uN,vW.xz*.06).r, n2=texture2D(uN,vW.xz*.9).g; vec2 q=vW.xz*mat2(.985,.174,-.174,.985);`;
export function buildShore(scene, L) {
  const root = new THREE.Group(); scene.add(root); sand(root, L);
  // 계단: 산책로에서 모래로 내려가는 걸터앉기 좋은 단. 군데군데 오르내리는 디딤돌이 있다. 디딤판은 나무 널, 옆면은 화강석
  const wood = 'float cd=distance(vW,cameraPosition), top=step(.5,vN0.y), pl=vB.y*7.2, g=smoothstep(.42,.49,abs(fract(pl)-.5))*smoothstep(26.,9.,cd), pc=h21(vec2(floor(pl),floor(vB.x/3.1))); vec3 w=mix(vec3(.30,.205,.135),vec3(.39,.29,.20),pc)*(.80+.35*texture2D(uN,vec2(vB.x*.35,pl*.31)).r); w*=1.-.6*g; w*=1.-.45*step(fract(vB.x/3.1),.012)*smoothstep(26.,9.,cd); vec3 st=vec3(.40,.385,.36)*(.80+.3*texture2D(uN,vec2(vB.x*.2,vW.y*.9)).g)*(1.-.4*step(fract(vB.x/1.6),.012)); diffuseColor.rgb=mix(st,w,top);', uvs = { vpars: 'varying vec2 vB;', vert: 'vB=uv;', pars: 'varying vec2 vB;' };
  const steps = new THREE.Mesh(sweep(EDGE, [[.42, WALK + .012], [0, WALK + .012], [0, WALK - .42], [-.85, WALK - .42], [-.85, 1.2]]), L({ roughness: .85, side: THREE.DoubleSide }, { ...uvs, albedo: wood })); steps.receiveShadow = steps.castShadow = true; root.add(steps);
  { const m = new Mold(), C = [.40, .385, .355, 5]; m.box(-.42, .01, -.42, -.21, -1.4, 1.4, C).box(-1.27, -.84, -1.6, -.63, -1.4, 1.4, C); const E = even(EDGE, 26), at = []; for (let i = 1; i < E.length - 1; i++) { const t = tangent(E, i); at.push([E[i][0], WALK, -E[i][1], Math.atan2(t[0], -t[1])]); } many(root, m.done(), stuff(L, { uLit: { value: 0 } }), at, { cast: false, far: 500 }); }
  // 산책로 바닥: 붉은 벽돌과 화강석 띠. 만남의 광장에는 동심원 무늬
  const a = COAST.findIndex(p => p[0] > -750), b = COAST.findIndex(p => p[0] > 596), inner = even(COAST.slice(a, b + 1), 6), R = even(TOWN.roads.corner.slice(0, 7), 6), turn = R.findIndex(p => p[1] < 925), poly = [...EDGE, ...lineOff(R.slice(1, turn), -6).reverse(), ...lineOff(inner, 4.6).reverse()];
  const pave = L({ name: 'Pave', roughness: .9, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }, { albedo: TILE + `vec2 b=q/vec2(.20,.10); float row=floor(b.y); b.x+=.5*mod(row,2.); vec2 id=floor(b), f=abs(fract(b)-.5); float near=smoothstep(34.,10.,cd), gap=smoothstep(.40,.47,max(f.x*1.03,f.y*.94))*near; vec3 c=mix(vec3(.285,.165,.125),vec3(.34,.235,.185),h21(id)*near+.5*(1.-near))*(.82+.34*n);
      vec3 gr=vec3(.40,.385,.36)*(.82+.25*n2); vec2 pc=vW.xz-vec2(258.,-1200.); float r=length(pc), ring=step(r,15.)*step(fract(r/2.9),.24), band=step(fract(q.x/7.5),.09); c=mix(c,gr,max(ring,band*step(15.,r))); c=mix(c,vec3(.36,.30,.25)*(.8+.3*n2),step(r,15.)*(1.-ring)); c*=1.-.45*gap; c=mix(c,c*vec3(1.16,1.08,.92)+.02,smoothstep(.55,.8,n2*.6+n*.4)*.5); if(uFly>0.) c*=1.+grain(vW.xz,cd)*1.1; diffuseColor.rgb=c;` });
  { const m = new THREE.Mesh(flatPoly(poly, WALK - .006), pave); m.receiveShadow = true; root.add(m); }
  // 공원의 잔디와 주차장, 삼익비치 앞의 녹지
  const grass = L({ name: 'Grass', roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, { albedo: `float a=texture2D(uN,vW.xz*.05).r, b=texture2D(uN,vW.xz*1.7).g, c=texture2D(uN,vW.xz*.21).b; diffuseColor.rgb=mix(vec3(.060,.092,.030),vec3(.125,.135,.052),a*.6+b*.45)*(.75+.5*b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.18,.12),smoothstep(.62,.78,c)*.7);` });
  const G = TOWN.green.map(P => flatPoly(P, WALK + .05)); { const m = new THREE.Mesh(mergeGeometries(G), grass), Y = WALK + .05, q = new THREE.Mesh(sweep(LAWN, [[10.5, Y], [36, Y]]), grass), c = new THREE.Mesh(mergeGeometries([10.38, 35.88].map(o => sweep(LAWN, [[o, LAND], [o, Y + .09], [o + .24, Y + .09], [o + .24, LAND]]))), L({ roughness: .9, side: THREE.DoubleSide, color: 0x9b978e }, {})); m.receiveShadow = q.receiveShadow = c.receiveShadow = true; root.add(m, q, c); } { const m = new THREE.Mesh(mergeGeometries(TOWN.green.map(P => sweep([...P, P[0]], [[-.12, LAND], [-.12, WALK + .14], [.12, WALK + .14], [.12, LAND]]))), L({ roughness: .9, side: THREE.DoubleSide, color: 0x9b978e }, {})); m.receiveShadow = true; root.add(m); }
  const lot = L({ name: 'Lot', roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, { albedo: `diffuseColor.rgb=vec3(.085,.087,.090)*(.8+.4*texture2D(uN,vW.xz*.09).r);` }), lots = new THREE.Mesh(mergeGeometries(TOWN.lots.map(P => flatPoly(P, LAND + .02))), lot); lots.receiveShadow = true; root.add(lots);
  // 안벽의 포장과 난간
  const strips = [], curbs = [], rails = [], legs = [], quay = L({ name: 'Quay', roughness: .92, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, side: THREE.DoubleSide }, { ...uvs, albedo: TILE + `vec2 b=q/vec2(.6,.3); b.x+=.5*mod(floor(b.y),2.); vec2 f=abs(fract(b)-.5); float near=smoothstep(40.,12.,cd); vec3 c=mix(vec3(.33,.315,.29),vec3(.26,.245,.225),h21(floor(b))*near+.4*(1.-near))*(.82+.3*n); c*=1.-.4*smoothstep(.45,.49,max(f.x,f.y))*near; float o=abs(vB.y); c=mix(c,vec3(.15,.26,.24)*(.85+.3*n2),step(2.6,o)*step(o,5.2)); c=mix(c,vec3(.62),step(2.5,o)*step(o,2.62)+step(5.18,o)*step(o,5.3)); if(uFly>0.) c*=1.+grain(vW.xz,cd)*1.1; diffuseColor.rgb=c;` }), r = rng(31);
  for (const k in QUAYS) {
    const [P, w, tetra] = QUAYS[k], Q = even(P, 2.4), mid = Math.floor(Q.length / 2), t = tangent(Q, mid), side = onLand(Q[mid][0] - t[1] * 3, Q[mid][1] + t[0] * 3) ? 1 : -1;
    strips.push(sweep(P.length > 3 ? even(P, 4) : P, [[.3, WALK - .004], [w, WALK - .004]], side)); curbs.push(sweep(Q, [[-.02, LAND - .3], [-.02, WALK + .2], [.34, WALK + .2], [.34, LAND]], side));
    for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], m = [(a[0] + b[0]) / 2 - u[1] * .16 * side, (a[1] + b[1]) / 2 + u[0] * .16 * side]; rails.push([m[0], WALK + .2, -m[1], Math.atan2(u[1], u[0]), 1]); if (tetra) for (let j = 0; j < 3; j++) if (r() < .86) { const o = 1.3 + j * 2.1 + r(), s = r() * 2.4; legs.push([a[0] + u[0] * s + u[1] * o * side, 1.75 - j * .95 + r() * .4, -(a[1] + u[1] * s - u[0] * o * side), r() * TAU, .95 + r() * .2]); } }
  }
  for (const [g, m] of [[strips, quay], [curbs, L({ roughness: .9, color: 0xa7a39a, side: THREE.DoubleSide }, {})]]) { const q = new THREE.Mesh(mergeGeometries(g), m); q.receiveShadow = true; root.add(q); }
  const metal = stuff(L, { uLit: { value: 0 } }), rail = new Mold(), C = [.62, .64, .65, 8]; rail.post(-1.2, 0, 0, .98, .032, .032, 6, C).post(0, 0, 0, .95, .018, .018, 5, C); for (const [y, q] of [[.98, .034], [.66, .016], [.42, .016], [.18, .016]]) rail.rod([-1.2, y, 0], [1.2, y, 0], q, 5, C);
  // 테트라포드: 네 갈래의 뿔
  const tet = new Mold(), K = [.42, .41, .385, 5], dirs = [[0, 1, 0], [.943, -.333, 0], [-.471, -.333, .816], [-.471, -.333, -.816]]; for (const d of dirs) tet.rod([0, 0, 0], d.map(v => v * 1.5), .62, 7, K, undefined, .40); const block = tet.done();
  // 민락방파제의 바깥쪽에도 테트라포드
  const pier = even(part([549, 572], [749, 290]), 2.6); pier.forEach((q, i) => { const t = tangent(pier, i); for (let j = 0; j < 3; j++) if (r() < .88) { const o = 1.2 + j * 2.1 + r(), [x, y] = [q[0] + t[1] * o, q[1] - t[0] * o]; if (!onLand(x, y)) legs.push([x, 1.8 - j * .95 + r() * .4, -y, r() * TAU, .95 + r() * .2]); } });
  root.userData.rails = many(root, rail.done(), metal, rails, { far: 320 }); root.userData.tetra = many(root, block, L({ roughness: .95 }, { albedo: 'float n=texture2D(uN,vW.xz*.31+vW.y*.2).r; diffuseColor.rgb=vec3(.40,.39,.365)*(.72+.45*n)*mix(.42,1.,smoothstep(.2,1.5,vW.y+n*.8));' }), legs, { far: 1500 });
  // 민락항 안쪽 방파제 끝의 등대. 자리는 지도, 모양과 빛깔은 짐작이다
  const lh = new Mold(), RED = [.50, .035, .025, 5], WH = [.75, .75, .73, 5]; lh.post(0, 0, 0, .9, 1.9, 1.7, 16, WH).post(0, 0, .9, 7.2, 1.15, .85, 18, RED).post(0, 0, 7.2, 7.45, 1.35, 1.35, 18, WH).post(0, 0, 7.45, 8.7, .55, .55, 12, [.9, 1, .95, 6]).post(0, 0, 8.7, 9.5, .75, .08, 12, RED); for (let i = 0; i < 8; i++) lh.post(Math.cos(i * TAU / 8) * 1.25, Math.sin(i * TAU / 8) * 1.25, 7.45, 8.3, .03, .03, 4, WH); const lit = { uLit: { value: 0 } }, tower = new THREE.Mesh(lh.done(), stuff(L, lit)); tower.position.set(737, LAND, -398); tower.castShadow = true; root.add(tower);
  root.userData.lit = lit; root.userData.poly = poly; return root;
}
