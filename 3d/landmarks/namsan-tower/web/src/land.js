import * as THREE from 'three';
import { NA, RINGS, NR, GR, PI2, SITE, FLATS, A, lines, inPoly, height, track } from './geo.js';
import { U, std } from './look.js';
// 땅과 물, 길. 땅은 DEM에서 만든 둥근 격자이고, 무엇이 덮였는지는 지도를 그린 그림 석 장(가운데 1.28km, 6.4km, 26km)에서 읽는다
//   R: 아스팔트, G: 숲과 풀, B: 물과 (가운데 그림에서는) 돌바닥
// NEAR: 이 안의 길에는 공용 자동차(drive.js)가 달리고, 그 밖은 길 띠가 차의 흐름을 그린다
export const NEAR = 1700, ROADS = lines('road', 3), RK = A('roadk'); const WATER = -247, HAN = lines('han'), ISL = lines('isl'), PARK = lines('park'), WOOD = lines('wood'), STREAM = lines('stream');
function mask(half, n, near) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), k = n / half / 2, X = x => (x + half) * k, Y = y => (half - y) * k; g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.lineJoin = g.lineCap = 'round';
  const path = P => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); };
  const fill = (L, col) => { g.fillStyle = col; for (const P of L) { path(P); g.closePath(); g.fill(); } }, draw = (P, w, col) => { g.strokeStyle = col; g.lineWidth = Math.max(near ? 1 : .8, w * k); path(P); g.stroke(); };
  fill(PARK, '#0a0'); fill(WOOD, '#0f0'); fill(HAN, '#00f'); fill(ISL, '#050');
  STREAM.forEach(P => draw(P, 14, '#00c'));
  ROADS.forEach((P, i) => { if (RK[i * 4 + 2] & 2) return; const l = RK[i * 4]; if (near || l < 1) draw(P, RK[i * 4 + 1] / 4 + (near ? .6 : 0), near ? '#f00' : '#700'); });
  if (near) { draw(track('loop'), 7, '#f00'); draw(track('spur'), 6, '#f00'); draw(track('path'), 3.4, '#00f'); for (const P of lines('stairs', 3)) draw(P, 2.6, '#030'); fill([SITE[1214950319]], '#00f'); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return [t, g, n, half];
}
const M0 = mask(640, 2048, true), M1 = mask(3200, 2048), M2 = mask(13000, 4096), uMaps = { uM0: { value: M0[0] }, uM1: { value: M1[0] }, uM2: { value: M2[0] } };
const read = M => { const d = M[1].getImageData(0, 0, M[2], M[2]).data, n = M[2], h = M[3]; return (x, y, c) => { const i = Math.floor((x + h) / h / 2 * n), j = Math.floor((h - y) / h / 2 * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : d[(j * n + i) * 4 + c]; }; };
const wet = read(M2); export const isWet = (x, y) => wet(x, y, 2) > 120;

// ── 땅의 격자: 12조각으로 나눠 보이는 것만 그린다
export function buildLand(scene) {
  const H = new Float32Array(NA * NR), C = [], Sn = []; for (let i = 0; i < NA; i++) { C.push(Math.cos(i / NA * PI2)); Sn.push(Math.sin(i / NA * PI2)); }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const r = RINGS[j], x = r * C[i], y = r * Sn[i]; let h = GR[i * NR + j] / 20 - 300; if (r < 170) { for (const [P, z] of FLATS) if (h > z - .7 && inPoly(P, x, y)) h = z - .7; } else if (r > 2500 && r < 12800 && isWet(x, y) && h < WATER + 14) h = WATER; H[i * NR + j] = h; }
  const V = new Float32Array(NA * NR * 3), N = new Float32Array(NA * NR * 3); for (let i = 0; i < NA; i++) { const a = (i + 1) % NA, b = (i + NA - 1) % NA; for (let j = 0; j < NR; j++) { const k = i * NR + j, r = RINGS[j], j1 = Math.min(NR - 1, j + 1), j0 = Math.max(0, j - 1), dr = (H[i * NR + j1] - H[i * NR + j0]) / (RINGS[j1] - RINGS[j0]), dt = r > 1 ? (H[a * NR + j] - H[b * NR + j]) / (2 * r * PI2 / NA) : 0, nx = -(dr * C[i] - dt * Sn[i]), ny = -(dr * Sn[i] + dt * C[i]), l = Math.hypot(nx, ny, 1); V.set([r * C[i], H[k], -r * Sn[i]], k * 3); N.set([nx / l, 1 / l, -ny / l], k * 3); } }
  const mat = std({ name: 'Land', roughness: .95 }, { pars: 'uniform sampler2D uM0,uM1,uM2; uniform float uFly;',
    albedo: `vec2 P=vec2(vW.x,-vW.z); float e0=max(abs(P.x),abs(P.y)), cd=distance(vW,cameraPosition), nr=smoothstep(150.,30.,cd); vec3 M=texture2D(uM2,P/26000.+.5).rgb*step(e0,12990.); if(e0<3190.) M=mix(texture2D(uM1,P/6400.+.5).rgb,M,smoothstep(3000.,3190.,e0)); float in0=1.-smoothstep(610.,638.,e0); if(in0>0.) M=mix(M,texture2D(uM0,P/1280.+.5).rgb,in0);
      float n0=texture2D(uN,vW.xz*.0011).r, n1=texture2D(uN,vW.xz*.0063).g, n2=texture2D(uN,vec2(vW.x*.8+vW.z*.6,vW.z*.8-vW.x*.6)*.037).b, n3=texture2D(uN,vW.xz*.31).r, up=normalize(vN0).y;
      float hill=smoothstep(.985,.955,up+(n1-.5)*.02)*smoothstep(-228.,-205.,vW.y)*step(640.,e0)*(1.-M.b); float g=max(clamp(M.g*1.3,0.,1.),hill);
      vec3 wood=mix(vec3(.020,.038,.013),vec3(.074,.090,.028),smoothstep(.25,.75,n1*.35+n2*.65)); wood=mix(wood,mix(vec3(.10,.075,.045),vec3(.085,.100,.035),n3),smoothstep(500.,120.,cd)*.75*step(e0,2500.)); wood=mix(wood,vec3(.30,.285,.26)*(.6+.8*n2),smoothstep(.80,.60,up+(n1-.5)*.2)*smoothstep(60.,220.,vW.y));
      wood=mix(wood,wood*vec3(1.5,1.35,.9)+vec3(.02,.012,.012),uSea.x*.6); wood=mix(wood,mix(vec3(.17,.075,.025),vec3(.13,.095,.03),n2),uSea.y*.75);
      vec3 town=mix(vec3(.118,.115,.108),vec3(.19,.182,.168),n2)*(.85+.3*n0), as=vec3(.052,.054,.058)*(.8+.3*n1+.35*n3*nr); town=mix(town,vec3(.066,.082,.032),smoothstep(.60,.74,n0*.5+n2*.5)*.5);
      vec2 tl=vW.xz/vec2(.6,.3); tl.x+=.5*mod(floor(tl.y),2.); vec2 tf=fract(tl); vec3 pv=vec3(.30,.285,.255)*(.72+.30*n2+.25*n3)*(1.+.18*(h21(floor(tl))-.5)*nr)*mix(1.,step(.03,tf.x)*step(.05,tf.y)*.3+.7,nr);
      if(cd<140.&&g>.02){ float n4=texture2D(uN,vW.xz*.23).g, n5=texture2D(uN,vec2(vW.x*.7+vW.z*.7,vW.z*.7-vW.x*.7)*.61).b, nk=smoothstep(140.,25.,cd); vec2 lv=vW.xz*9., lc=floor(lv); vec2 le=fract(lv)-.5-.5*(vec2(h21(lc),h21(lc+7.))-.5); float la=h21(lc+3.)*6.283, lf=smoothstep(.30,.22,length(vec2(le.x*cos(la)+le.y*sin(la),(le.y*cos(la)-le.x*sin(la))*2.1)))*step(.45,h21(lc+11.))*smoothstep(38.,12.,cd); wood*=mix(1.,.55+.55*n4+.40*n5,nk); wood=mix(wood,mix(vec3(.20,.125,.06),vec3(.12,.13,.045),h21(lc+5.))*(.6+.7*n5),lf*.75); wood=mix(wood,vec3(.050,.095,.022)*(.6+.9*n5),smoothstep(.52,.70,n4*.55+n2*.45)*.7*nk); }
      float wa=smoothstep(.45,.62,M.b*(1.-in0)); diffuseColor.rgb=mix(town,wood,g); diffuseColor.rgb=mix(diffuseColor.rgb,as,clamp(M.r*1.1,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,pv,M.b*in0); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.034,.040)*(.8+.5*n1),wa);
      if(uFly>0.&&cd<16.){ float k=uFly*smoothstep(16.,3.,cd), f2=smoothstep(8.,2.,cd), s=texture2D(uN,vW.xz*2.3).r*.5+texture2D(uN,mat2(.8,.6,-.6,.8)*vW.xz*7.1).g*.5; diffuseColor.rgb*=1.+(s-.5)*k*(1.5-.8*(1.-g)*step(.5,M.b+M.r)); if(g>.4){ vec2 q=mat2(.6,.8,-.8,.6)*vW.xz*17., c=floor(q), e=fract(q)-.5-.4*(vec2(h21(c),h21(c+9.))-.5); float a=h21(c+4.)*6.283, l=smoothstep(.34,.24,length(vec2(e.x*cos(a)+e.y*sin(a),(e.y*cos(a)-e.x*sin(a))*2.2)))*step(.35,h21(c+13.)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.17,.105,.055),vec3(.09,.105,.04),h21(c+6.))*(.55+.8*s),l*f2*k*.7); } }`,      // 내려앉은 새의 눈높이에서 보이는 흙알과 낙엽
    rough: 'roughnessFactor=mix(roughnessFactor,.17+.10*n2,wa);',
    bump: 'if(wa>0.){ vec2 q=(texture2D(uN,vW.xz*.013+uT*.004).rg+texture2D(uN,vW.xz*.041-uT*.006).gb-1.)*.09; normal=normalize(mix(normal,normalize((viewMatrix*vec4(q.x,1.,q.y,0.)).xyz),wa)); }',
    emit: `totalEmissiveRadiance+=vec3(1.,.60,.28)*uCity*(1.-g)*(1.-wa)*step(640.,e0)*(1.-smoothstep(9000.,20000.,e0)*.8)*(.010+.05*pow(n2,3.)); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.46)*lamps(vW)*uLamp*3.4;
      totalEmissiveRadiance+=vec3(1.,.55,.25)*uCity*wa*.016*(.3+pow(texture2D(uN,vec2(vW.x*.010,vW.z*.0012)).r,2.)*2.);
      totalEmissiveRadiance+=diffuseColor.rgb*(uTw*.5*exp(-length(vW.xz)/60.)*uLamp+vec3(.05,.07,.13)*uNight*.5);` });
  mat.onBeforeCompile = (f => (s, r) => { f(s, r); Object.assign(s.uniforms, uMaps); })(mat.onBeforeCompile);
  const pa = new THREE.BufferAttribute(V, 3), na = new THREE.BufferAttribute(N, 3), K = 12, w = NA / K, step = r => r < 40 ? 6 : r < 90 ? 2 : 1;
  for (let k = 0; k < K; k++) for (const [j0, j1] of [[0, 125], [125, 250], [250, NR - 1]]) {
    // 바깥으로 갈수록 칸이 길쭉해지므로 가운데 가까이에서는 각도를 건너뛴다. 성긴 고리와 촘촘한 고리의 사이는 부채꼴로 메운다
    const idx = []; for (let j = j0; j < j1; j++) { const st = step(RINGS[j]), s1 = step(RINGS[j + 1]); for (let i = k * w; i < (k + 1) * w; i += st) { const a = i * NR + j, b = ((i + st) % NA) * NR + j; if (j) idx.push(a, b + 1, b); for (let q = 0; q < st; q += s1) idx.push(a, ((i + q) % NA) * NR + j + 1, ((i + q + s1) % NA) * NR + j + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setIndex(idx); const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < idx.length; i += 5) b.expandByPoint(v.fromArray(V, idx[i] * 3)); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 30;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = j0 === 0; m.renderOrder = 2; scene.add(m);
  }
}

// ── 길: 낮에는 차선과 차, 밤에는 차의 불빛이 흐르는 띠. 멀수록 살짝 띄우고 굵혀 땅에 묻히지 않게 한다
// 가까운 길은 12m마다 나누어 땅에 붙인다. 차의 바퀴도 이 높이를 따른다
ROADS.forEach((P, r) => {
  if (!P.some(p => Math.hypot(p[0], p[1]) < NEAR + 150)) return; const w = RK[r * 4 + 1] / 8, Q = [];
  P.forEach((b, j) => { if (!j) return Q.push(b); const a = P[j - 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12)); for (let k = 1; k <= n; k++) Q.push(a.map((v, i) => v + (b[i] - v) * k / n)); });
  const top = Q.map((p, j) => { const a = Q[Math.max(0, j - 1)], b = Q[Math.min(Q.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * w, y = (b[0] - a[0]) / l * w; return Math.max(p[2], height(p[0], p[1]), height(p[0] + x, p[1] + y), height(p[0] - x, p[1] - y)); });
  Q.forEach((p, j) => { p[2] = (top[Math.max(0, j - 1)] + 2 * top[j] + top[Math.min(Q.length - 1, j + 1)]) / 4; }); ROADS[r] = Q;
});
// 겹치는 길은 높은 쪽에 맞춘다. 어긋나면 낮은 길의 차가 높은 길에 파묻힌다. 고가는 2.5m 넘게 높으므로 그대로 둔다
export const surface = (() => {
  const G = new Map(), C = 2, key = (x, y) => Math.round(x / C) * 100003 + Math.round(y / C), across = (P, j, f) => { const a = P[Math.max(0, j - 1)], b = P[Math.min(P.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; f(-(b[1] - a[1]) / l, (b[0] - a[0]) / l); }, near = ROADS.map((P, r) => [P, RK[r * 4 + 1] / 8]).filter(([P]) => P.some(p => Math.hypot(p[0], p[1]) < NEAR));
  const cover = () => { G.clear(); for (const [P, w] of near) for (let j = 1; j < P.length; j++) across(P, j, (nx, ny) => { const a = P[j - 1], b = P[j], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / C)); for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; for (let o = -w; o <= w; o += C * .8) { const q = key(x + nx * o, y + ny * o), e = G.get(q); if (!e) G.set(q, [z]); else if (!e.some(v => Math.abs(v - z) < .02)) e.push(z); } } }); };
  // (x, y)에서 높이 z 가까이에 있는 길 가운데 가장 높은 면
  const top = (x, y, z) => { let m = z; for (const v of G.get(key(x, y)) || []) if (v > m && v < z + 2.5) m = v; return m; };
  for (let n = 0; n < 3; n++) { cover(); for (const [P, w] of near) { const T = P.map((p, j) => { let m = p[2]; across(P, j, (nx, ny) => { for (let o = -w; o <= w; o += C) m = Math.max(m, top(p[0] + nx * o, p[1] + ny * o, p[2])); }); return m; }); P.forEach((p, j) => { p[2] = Math.max(p[2], n < 2 ? (T[Math.max(0, j - 1)] + 2 * T[j] + T[Math.min(T.length - 1, j + 1)]) / 4 : T[j]); }); } } cover(); return top;
})();
export function buildRoads(scene) {
  let nv = 0, ni = 0; for (const P of ROADS) { nv += P.length * 2; ni += (P.length - 1) * 6; } const V = new Float32Array(nv * 3), T = new Float32Array(nv * 3), B = new Float32Array(nv * 4), I = new Uint32Array(ni); let v = 0, i = 0; const piers = [];
  ROADS.forEach((P, r) => { const lv = RK[r * 4], w = Math.max(3, RK[r * 4 + 1] / 4), one = RK[r * 4 + 2] & 1, br = RK[r * 4 + 2] & 2; let u = 0; const id = (r * 7919 % 1000) / 1000;
    P.forEach((p, j) => { const a = P[Math.max(0, j - 1)], b = P[Math.min(P.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; if (j) u += Math.hypot(p[0] - P[j - 1][0], p[1] - P[j - 1][1]);
      for (const s of [-1, 1]) { V.set([p[0], p[2], -p[1]], v * 3); T.set([tx, -ty, s], v * 3); B.set([u, w, 3 - lv + one * 10 + (br ? 20 : 0), id], v * 4); v++; } if (j) { const k = v - 4; I.set([k, k + 1, k + 2, k + 2, k + 1, k + 3], i); i += 6; } });
    if (br && w > 10 && u > 300) for (let j = 1; j < P.length; j++) { const a = P[j - 1], b = P[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 60)); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t, g = isWet(x, y) ? WATER : height(x, y); if (z - g > 4) piers.push([x, y, g - 1, z - .6, Math.atan2(b[1] - a[1], b[0] - a[0]), w, L / n]); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(V, 3)); g.setAttribute('aT', new THREE.BufferAttribute(T, 3)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3).map((_, k) => k % 3 === 1 ? 1 : 0), 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const mat = std({ name: 'Street', roughness: .9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, { vpars: 'attribute vec3 aT; attribute vec4 aB; varying vec4 vB; varying vec3 vT;',
    pre: 'float dd=distance((modelMatrix*vec4(position,1.)).xyz,cameraPosition), hw=max(aB.y*.5,.75*uPx*dd); transformed+=vec3(-aT.y,0.,aT.x)*aT.z*hw; transformed.y+=.35+dd*.0016*smoothstep(1500.,2200.,length(position.xz)); vB=vec4(aB.x,aT.z*hw,aB.z,aB.w); vT=vec3(aT.xy,aB.y*.5/hw);', pars: 'varying vec4 vB; varying vec3 vT;',
    // 차 한 대가 도는 칸(cell)마다 난수로 차를 놓고, 줄마다 다른 빠르기로 민다
    albedo: `float lv=mod(vB.z,10.), one=step(10.,mod(vB.z,20.)), cd=distance(vW,cameraPosition), ln=floor(vB.y/3.2), lf=fract(vB.y/3.2), dir=one>.5?1.:(vB.y>0.?1.:-1.); float sp=(5.+lv*3.6)*(.85+.3*h21(vec2(ln,vB.w*91.))), gap=lv>2.5?26.:lv>1.5?34.:lv>.5?60.:150., su=vB.x*dir-uT*sp+vB.w*300., cell=floor(su/gap), f=(fract(su/gap)-.5)*gap, rn=mix(2.,h21(vec2(cell,ln*7.+vB.w*517.)),step(1700.,length(vW.xz))); f+=(rn-.5)*gap*.5;
      float has=step(rn,.72), far=smoothstep(500.,1500.,cd), n1=texture2D(uN,vW.xz*.05).r; vec3 rd=vec3(.060,.062,.066)*(.8+.4*n1); float mk=step(.47,abs(lf-.5))*step(.45,fract(vB.x/8.)), cen=(1.-one)*step(abs(vB.y),.16); rd=mix(rd,vec3(.55),mk*(1.-smoothstep(120.,420.,cd))*step(1.,lv)); rd=mix(rd,vec3(.55,.38,.05),cen*(1.-smoothstep(200.,600.,cd))*step(1.,lv));
      float len=rn<.08?5.2:2.25, car=has*step(abs(f),len)*step(abs(lf-.5),.30); float cr=fract(rn*77.); vec3 cc=cr<.35?vec3(.62):cr<.6?vec3(.05):cr<.78?vec3(.26):cr<.86?vec3(.35,.04,.03):cr<.93?vec3(.05,.10,.28):vec3(.03,.25,.10); cc=mix(cc,vec3(.03,.04,.05),step(abs(f+.3),1.2)*step(abs(abs(f+.3)-.9),.35)); diffuseColor.rgb=mix(rd,cc,car*(1.-far*.6)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11),far*.5);`,
    emit: `vec3 vv=normalize(cameraPosition-vW); float to=dot(normalize(vec3(vT.x,.0001,vT.y))*dir,vv), wh=smoothstep(-.12,.12,to); vec3 hc=mix(vec3(1.,.05,.02)*.75,vec3(1.,.90,.72)*1.5,wh); float hd=mix(-2.1,2.1,wh), spot=has*exp(-pow((f-hd)/(.7+cd*.0010),2.))*exp(-pow((lf-.5)/.34,2.)); float dens=.72/(gap*.13)*step(1700.,length(vW.xz));
      totalEmissiveRadiance+=uLamp*(hc*mix(spot*(3.2+cd*.0008),dens*(.35+1.25*smoothstep(.45,.75,texture2D(uN,vec2(su*.0021,vB.w*7.)).r)),far)*step(.5,lv)+diffuseColor.rgb*vec3(1.,.66,.36)*.55+vec3(1.,.58,.24)*(.10+.90*far)*(.075+.125*lv)*(.6+.8*step(.6,fract(vB.x/70.))))*vT.z*(.35+.65*vT.z);` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  // 다리의 기둥과 상판
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ color: 0x8d8c86, roughness: .8 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.4)*uLamp*.25;' }), piers.length * 2), o = new THREE.Object3D(); piers.forEach(([x, y, a, b, t, w, L], i) => { o.rotation.set(0, t, 0); o.position.set(x, (a + b) / 2, -y); o.scale.set(3, b - a, w * .7); o.updateMatrix(); pm.setMatrixAt(i * 2, o.matrix); o.position.y = b - .9; o.scale.set(L + 1, 1.8, w * .96); o.updateMatrix(); pm.setMatrixAt(i * 2 + 1, o.matrix); }); pm.frustumCulled = false; scene.add(pm);
}

// ── 등이 땅에 만드는 빛. L: [x, y, 반지름, 세기]
export function lightPools(L) {
  const c = document.createElement('canvas'), N = c.width = c.height = 2048, g = c.getContext('2d'), k = N / 1280; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, a] of L) { const X = (x + 640) * k, Y = (640 - y) * k, R = r * k, q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(255,0,0,${a})`); q.addColorStop(.3, `rgba(255,0,0,${a * .45})`); q.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = q; g.fillRect(X - R, Y - R, 2 * R, 2 * R); }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; U.uLM.value = t;
}
