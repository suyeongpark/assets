import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, W, YW, pts, walk, bridgeHeights, inHan } from './geo.js';
import { kit, closed } from './look.js';
import STREET from './street.json';
import { fbm } from '../../../../shared/noise.js';
// 땅: 도로, 공원, 물길을 화면 밖 그림 두 장(가까운 곳은 0.5m, 먼 곳은 6m)에 그려 두고 셰이더가 읽는다. 겹친 면이 없어 깜박이지 않는다
const NEAR = 1150, FAR = 6500;
// 몰과 타워 둘레의 벽돌 광장. 이 위에 길을 덧그린다
const PLAZA = [[-178, 22], [-172, 92], [-120, 118], [-40, 150], [90, 208], [255, 278], [330, 160], [300, 70], [190, 10], [80, -52], [-40, -124], [-88, -138]];
function map(E, S, near) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 2 / E, X = p => (p[0] + E) * k, Y = p => (E - p[1]) * k; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round';
  const line = (P, w, s) => { g.strokeStyle = s; g.lineWidth = Math.max(1, w * k); g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p), Y(p))); g.stroke(); }, fill = (P, s) => { g.fillStyle = s; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p), Y(p))); g.closePath(); g.fill(); };
  for (const p of G.parks) fill(pts(p, 1), p[0] === 1 ? '#008000' : '#00ff00');
  if (near) for (const b of G.near) { const P = pts(b, 2); line([...P, P[0]], 7, 'rgba(56,0,0,.9)'); }
  for (const P of [W.lake, ...W.han, ...W.small]) fill(P, '#0000ff');
  if (near) { const L = [...W.lake, W.lake[0]]; line(L, 13, '#5a6000'); fill(W.lake, '#0000ff'); const ring = W.lake; line([...ring, ring[0]], 1.6, '#0000ff'); }   // 호숫가 산책로
  if (near) { fill(PLAZA, '#00005a'); for (const p of G.parks) if (p[0] !== 1) fill(pts(p, 1), '#00ff00'); fill(W.lake, '#0000ff'); }
  const R = G.roads.map(r => [r[0], r[1] / 10, pts(r, 2)]).filter(r => near ? r[2].some(p => Math.hypot(...p) < E * 1.5) : r[0] < 3 || Math.hypot(...r[2][0]) < 3600);
  if (near) for (const [lv, w, P] of R) if (lv < 3) line(P, w + 12, '#a00000');
  for (const [lv, w, P] of R) line(P, near ? w + .6 : Math.max(w, lv < 2 ? 14 : 5), '#ff0000');
  if (near) for (const P of [W.lake]) { g.globalCompositeOperation = 'destination-over'; fill(P, '#0000ff'); g.globalCompositeOperation = 'source-over'; } else for (const P of W.han) fill(P, '#0000ff');
  if (near) for (const P of STREET.pits) fill(P, '#0000ff');      // 지하철 출입구의 구멍
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}
// 가로등이 노면에 떨어뜨리는 빛의 웅덩이. 가로등 자리가 정해진 뒤 lightPools로 그린다
const PS = 2048, pool = (() => { const c = document.createElement('canvas'); c.width = c.height = PS; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; })(), POOL = `float pl=max(abs(vW.x),abs(vW.z))<${NEAR - 4}.?texture2D(uPool,vec2(vW.x,-vW.z)/${NEAR * 2}.+.5).r:.35;`;
export function lightPools(lamps) {
  const g = pool.image.getContext('2d'), k = PS / 2 / NEAR; g.fillStyle = '#000'; g.fillRect(0, 0, PS, PS); g.globalCompositeOperation = 'lighter';
  for (const [x, h, z] of lamps) { if (h < 4 || Math.max(Math.abs(x), Math.abs(z)) > NEAR) continue; const X = (x + NEAR) * k, Y = (z + NEAR) * k, r = (h > 6 ? 21 : h > 4.3 ? 21 : 10) * k, q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, 'rgba(255,0,0,.85)'); q.addColorStop(.35, 'rgba(255,0,0,.45)'); q.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = q; g.fillRect(X - r, Y - r, r * 2, r * 2); }
  pool.needsUpdate = true;
}
// 돌려주는 것: 물가의 비탈과 한강 다리(새가 부딪힐 때 쓴다)
// 땅에 내려앉은 새의 눈높이에서 보는 풀밭의 밝기(평균 1쯤). 칸마다 끝이 가늘어지는 잎 하나를 두고, 방향과 크기가 다른 다섯 겹을 겹친다. 새로 나는 동안(uFly) 16m 안에만 그린다. (보성 녹차밭의 look.js에서 가져옴)
const TURF = `float turf(vec2 p, float cd){
  float v=.46; vec3 z=texture2D(uN,p*.47).rgb; float clump=z.b; vec2 w=(z.rg-.5)*.18;
  for(int i=0;i<5;i++){ float n=float(i); if(n>2.&&cd>4.) break; float a=n*2.4+.5, c=cos(a), s=sin(a); vec2 q=(mat2(c,-s,s,c)*(p+w)+n*vec2(3.7,1.9))*vec2(34.-n*2.2,8.5-n*.7); q.y+=h21(vec2(floor(q.x),n))*7.; vec2 k=floor(q), f=fract(q)-.5; float h=h21(k+n*17.), j=h21(k+n*31.+5.), t=f.y+.5;
    f.x-=(h-.5)*.45+(j-.5)*.8*t*t; float wd=.17*(1.-t*t*.9), e=.05+.035*cd; v=mix(v,(.50+.85*t)*(.72+.56*j),smoothstep(wd+e,wd-e,abs(f.x))*step(.30-.25*clump,h)*smoothstep(0.,.05,t)); }
  return v*1.12; }
`;
export function buildGround(scene) {
  const near = map(NEAR, 4096, true), far = map(FAR, 2048, false);
  const m = kit('land', new THREE.MeshStandardMaterial({ name: 'Land', roughness: .96, envMapIntensity: .8, side: THREE.DoubleSide }), { pars: 'uniform sampler2D uG0,uG1,uPool;\n' + TURF,
    albedo: `if(!gl_FrontFacing) discard; vec2 q=vec2(vW.x,-vW.z); float inN=step(max(abs(q.x),abs(q.y)),${NEAR - 4}.); vec3 mp=mix(texture2D(uG1,q/${FAR * 2}.+.5).rgb,texture2D(uG0,q/${NEAR * 2}.+.5).rgb,inN); if(max(abs(q.x),abs(q.y))>${FAR - 10}.) mp=vec3(0.); if(mp.b>.5) discard;
      float cd=distance(vW,cameraPosition), n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.045).g, n2=texture2D(uN,vW.xz*.6).b, det=exp(-cd*.004);
      float road=mix(smoothstep(.35,.8,mp.r),smoothstep(.72,.86,mp.r),inN), side=inN*smoothstep(.45,.55,mp.r)*(1.-road), apron=inN*smoothstep(.05,.2,mp.r)*(1.-smoothstep(.3,.5,mp.r)), grass=smoothstep(.3,.7,mp.g)*(1.-road)*(1.-side);
      vec2 tl=fract(vW.xz/1.2); float jt=1.-.22*det*max(step(.95,tl.x),step(.95,tl.y));
      vec3 base=mix(vec3(.20,.195,.18),vec3(.30,.285,.255),n0)*(.82+.3*n1); base=mix(base,vec3(.12,.15,.07),smoothstep(.62,.80,n1)*.5*(1.-inN)); base=mix(base,base*.72,apron*step(mp.b,.1));
      base=mix(base,vec3(.34,.32,.29)*(.85+.25*n1)*jt*(.88+.24*h21(floor(vW.xz/.3)))*(1.-.12*exp(-cd*.05)*max(step(.94,fract(vW.x/.3)),step(.94,fract(vW.z/.3)))),side);
      float plz=inN*smoothstep(.12,.30,mp.b)*(1.-road)*(1.-side); if(plz>.01){ vec2 e=mat2(.891,.454,-.454,.891)*vW.xz; float nb=exp(-cd*.035), row=floor(e.y/.12); vec2 bq=vec2(e.x/.24+.5*mod(row,2.),e.y/.12), bf=fract(bq); float bj=max(step(.93,bf.x),step(.88,bf.y)); vec2 bw=abs(fract(e/vec2(9.6))-.5)*9.6; float band=smoothstep(4.42,4.46,max(bw.x,bw.y)), cen=step(.80,h21(floor(e/9.6)+7.)); vec3 br=mix(vec3(.25,.155,.115),vec3(.31,.215,.16),h21(floor(bq))*nb+.5*(1.-nb))*(.82+.36*n1); vec2 sq=e/vec2(.6,.6); vec3 st=vec3(.40,.38,.345)*(.86+.2*h21(floor(sq))*nb+.12*n1); vec3 pv=mix(br*(1.-.30*bj*nb),st*(1.-.3*nb*max(step(.975,fract(sq.x)),step(.975,fract(sq.y)))),max(band,cen)); base=mix(base,pv,plz); } vec3 gr=mix(vec3(.075,.10,.030),vec3(.16,.135,.055),n1*.8+.2*n2); gr=mix(gr,vec3(.30,.20,.12),step(.3,mp.g)*step(mp.g,.7)*.7*inN); base=mix(base,gr*(.75+.5*n2),grass);
      vec3 as=vec3(.058,.060,.064)*(.80+.25*n1+.25*n2*det); diffuseColor.rgb=mix(base,as,road);
      if(uFly>0.&&cd<16.){ float k=uFly*smoothstep(16.,3.,cd), g=k*grass, s=texture2D(uN,vW.xz*2.3).r*.5+texture2D(uN,mat2(.8,.6,-.6,.8)*vW.xz*7.1).g*.5; diffuseColor.rgb*=1.+(s-.5)*k*(1.-grass)*.9; if(g>.01){ diffuseColor.rgb*=mix(1.,turf(vW.xz,cd),g); vec2 u=mat2(.6,.8,-.8,.6)*vW.xz*9., c=floor(u), e=fract(u)-.5-.4*(vec2(h21(c),h21(c+9.))-.5); float a=h21(c+4.)*6.283, l=smoothstep(.34,.24,length(vec2(e.x*cos(a)+e.y*sin(a),(e.y*cos(a)-e.x*sin(a))*2.2)))*step(.72,h21(c+13.)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.36,.13,.035),vec3(.42,.27,.05),h21(c+6.))*(.5+.8*s),l*g*.8); } }`,      // 끝의 묶음은 내려앉은 새의 눈높이에서 보이는 풀잎과 낙엽, 돌가루

    // kB는 날씨(weather.js)가 읽는다
    emit: POOL + `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLamp*inN*(pl*1.8+plz*.26); float lv=road*(.55+.45*n0); totalEmissiveRadiance+=vec3(1.,.56,.24)*uCity*(lv*mix(.34,.030,inN)+side*.02+(1.-road)*(1.-grass)*.016+grass*.010*inN)*(1.-.5*smoothstep(3000.,7000.,cd)); kB=vec4(road,side,plz,pl*inN);` }, { uG0: { value: near }, uG1: { value: far }, uPool: { value: pool } });
  const g = new THREE.Mesh(new THREE.CircleGeometry(17000, 96).rotateX(-Math.PI / 2), m); g.receiveShadow = true; scene.add(g);
  // 물가의 비탈
  const p = [], id = [], v = [];
  for (const [P, d, o] of [[W.lake, 5, 1.2], ...W.han.map(P => [P, 16, 6]), ...W.small.map(P => [P, 9, 5])]) {
    const n = P.length; let a = 0; for (let i = 0; i < n; i++) { const q = P[(i + 1) % n]; a += P[i][0] * q[1] - q[0] * P[i][1]; } const s = a > 0 ? 1 : -1, b0 = p.length / 3;
    for (let i = 0; i < n; i++) { const u = P[(i + n - 1) % n], w = P[(i + 1) % n], dx = w[0] - u[0], dy = w[1] - u[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * s, ny = dx / l * s; p.push(P[i][0] - nx * o, .03, -(P[i][1] - ny * o), P[i][0] + nx * d, YW - .8, -(P[i][1] + ny * d)); v.push(0, 1); }
    for (let i = 0; i < n; i++) { const a = b0 + i * 2, b = b0 + ((i + 1) % n) * 2; id.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bg.setIndex(id); bg.computeVertexNormals();
  const bank = new THREE.Mesh(bg, kit('land', new THREE.MeshStandardMaterial({ name: 'Bank', roughness: .95, side: THREE.DoubleSide }), { albedo: 'float n=texture2D(uN,vW.xz*.09).g, n2=texture2D(uN,vW.xz*.7+vW.y).r; diffuseColor.rgb=mix(vec3(.17,.12,.065),vec3(.11,.115,.04),n)*(.7+.6*n2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.19,.17)*(.7+.5*n2),smoothstep(-3.2,-3.6,vW.y));', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.36)*uLamp*.10;' })); scene.add(bank);
  marks(scene); const deck = bridges(scene); hills(scene); return [bank, deck];
}
// 차선, 정지선, 횡단보도: 다른 큰길과 엇갈리는 곳에서는 끊는다
export const CROSS = [];      // 횡단보도의 가운데
function marks(scene) {
  const R = G.roads.filter(r => r[0] < 3 && r[1] > 78).map(r => ({ w: r[1] / 10, S: walk(pts(r, 2), 4) })).filter(r => r.S.length > 4 && r.S.some(s => Math.hypot(s[0], s[1]) < 1050)), hash = new Map(), K = (x, y) => Math.floor(x / 12) * 8192 + Math.floor(y / 12);
  R.forEach((r, i) => r.S.forEach(s => { const k = K(s[0], s[1]); hash.has(k) ? hash.get(k).push([i, s]) : hash.set(k, [[i, s]]); }));
  const p = [], u = [], id = [], quad = (s0, s1, w0, w1, y, type, W, d0, d1) => { const b = p.length / 3; for (const [s, d] of [[s0, d0], [s1, d1]]) for (const o of [w0, w1]) { p.push(s[0] + s[3] * o, y, -(s[1] - s[2] * o)); u.push(o, d, W, type); } id.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); };
  R.forEach((r, i) => {
    const cut = r.S.map(s => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const [j, q] of hash.get(K(s[0] + a * 12, s[1] + b * 12)) || []) if (j !== i && Math.abs(s[2] * q[3] - s[3] * q[2]) > .5 && Math.hypot(s[0] - q[0], s[1] - q[1]) < R[j].w / 2 + 6) return true; return inHan(s[0], s[1]); });
    for (let k = 1; k < cut.length; k++) if (!cut[k - 1] && cut[k]) { for (let e = k; e < Math.min(cut.length, k + 9); e++) if (!cut[e] && cut.slice(e, e + 9).some(Boolean)) cut[e] = true; }
    for (let k = 0; k < r.S.length - 1; k++) { if (cut[k] || cut[k + 1]) continue; const s = r.S[k], e = r.S[k + 1], ends = k > 2 && cut[k - 1] || cut[k + 2]; if (ends && r.w > 9 && k > 1 && k < r.S.length - 3) CROSS.push([(s[0] + e[0]) / 2, (s[1] + e[1]) / 2]), quad(s, e, -r.w / 2, r.w / 2, .05, 1, r.w, 0, 4); else quad(s, e, -r.w / 2, r.w / 2, .05, 0, r.w, s[4], e[4]); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(u, 4)); g.setIndex(id); g.computeVertexNormals();
  const m = kit('clear', new THREE.MeshStandardMaterial({ name: 'Mark', roughness: .7, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 }), { vpars: 'attribute vec4 aM; varying vec4 vM;', vert: 'vM=aM;', pars: 'varying vec4 vM; uniform sampler2D uPool;',
    albedo: `float w=vM.z, x=vM.x+w*.5, fx=fwidth(x)+1e-4, L=(w-1.)/floor((w-1.)/3.2+.5), lx=(x-.5)/L, nl=abs(fract(lx+.5)-.5)*L, cd=distance(vW,cameraPosition); float edge=min(abs(x-.45),abs(x-w+.45)); float inner=step(.6,x)*step(x,w-.6)*step(.5,lx)*step(lx,(w-1.)/L-.5);
      float dash=smoothstep(.0,.3,abs(fract(vM.y/8.)-.5)*8.-1.7); float ln=inner*(1.-smoothstep(.07,.07+fx,nl))*(1.-dash)*min(1.,.14/fx), ed=(1.-smoothstep(.08,.08+fx,edge))*min(1.,.16/fx); float yl=step(x,w*.5); vec3 c=mix(vec3(.80),mix(vec3(.80),vec3(.85,.52,.06),yl),step(.01,ed)); float a=max(ln,ed);
      if(vM.w>.5){ float z=abs(fract(x/.95)-.5); float fz=fwidth(x/.95); a=mix(smoothstep(.26+fz,.26-fz,z),.5,smoothstep(.5,1.2,fz)); c=vec3(.82); } diffuseColor=vec4(c*(.75+.3*texture2D(uN,vW.xz*.5).r),a*.85*smoothstep(1500.,700.,cd));`,
    emit: POOL + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*uLamp*(.16+1.1*pl);' }, { uPool: { value: pool } });
  const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.renderOrder = 1; scene.add(q);
}
const slabs = [];
// 한강 다리: 상판과 교각(한 그물, aP가 1이면 교각). 올림픽대교는 가운데에 기둥 하나와 케이블이 있다
function bridges(scene) {
  const deck = [], idx = [], piers = [], cab = [];
  for (const r of G.roads) {
    if (r[0] > 2 || r[1] < 75) continue; const S = walk(pts(r, 2), 10); if (S.length < 3 || !S.some(s => inHan(s[0], s[1]))) continue; const h = bridgeHeights(S, 10), w = r[1] / 20 + .5, b = deck.length / 3; let n = 0;
    S.forEach((s, i) => { if (!inHan(s[0], s[1]) && !(S[i + 1] && inHan(S[i + 1][0], S[i + 1][1])) && !(S[i - 1] && inHan(S[i - 1][0], S[i - 1][1]))) { n = -1; return; } const k = deck.length / 3, y = h[i] + .06; for (const [o, d] of [[-w, 1], [-w, 0], [w, 0], [w, 1], [w, -2], [-w, -2]]) deck.push(s[0] + s[3] * o, y + d, -(s[1] - s[2] * o)); if (n > 0) for (let e = 0; e < 6; e++) { const f = (e + 1) % 6; idx.push(k - 6 + e, k + e, k - 6 + f, k - 6 + f, k + e, k + f); } n = 1; if (i % 5 === 0) piers.push(new THREE.BoxGeometry(2.6, y + 7, w * 1.5).translate(0, (y - 11) / 2, 0).rotateY(Math.atan2(s[3], s[2])).translate(s[0], 0, -s[1])); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(deck, 3)); g.setIndex(idx); g.computeVertexNormals();
  const parts = [g, ...piers].map((q, i) => { q.deleteAttribute('uv'); return q.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(i ? 1 : 0), 1)); });
  const span = new THREE.Mesh(mergeGeometries(parts), kit('land', new THREE.MeshStandardMaterial({ name: 'Span', color: 0x8a8984, roughness: .9, side: THREE.DoubleSide }), { vpars: 'attribute float aP; varying float vP;', vert: 'vP=aP;', pars: 'varying float vP;', albedo: 'if(vP<.5) diffuseColor.rgb=mix(vec3(.42,.42,.40),vec3(.075,.077,.08),step(.7,abs(vN0.y)))*(.85+.3*texture2D(uN,vW.xz*.05).r);', emit: 'totalEmissiveRadiance+=vP<.5?vec3(1.,.60,.27)*uCity*.16:diffuseColor.rgb*vec3(1.,.7,.4)*uCity*.08;' })); scene.add(span);
  const O = G.main.filter(m => m.n === '강동대로').flatMap(m => walk(pts(m.p), 10)).filter(s => inHan(s[0], s[1]));
  if (O.length) {
    const mean = O.reduce((a, s) => [a[0] + s[0] / O.length, a[1] + s[1] / O.length], [0, 0]), d = [Math.abs(O[0][2]), O[0][3] * Math.sign(O[0][2])], A = Math.atan2(d[1], d[0]), leg = [], V = (a, b, y) => new THREE.Vector3(a, y, b), rod = (p, q, r, n = 6) => { const L = p.distanceTo(q), c = new THREE.CylinderGeometry(r, r * 1.15, L, n), m = new THREE.Matrix4().lookAt(q, p, new THREE.Vector3(0, .1, 1)); return c.rotateX(Math.PI / 2).applyMatrix4(m).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); };
    for (const a of [-1, 1]) for (const b of [-1, 1]) leg.push(rod(V(a * 13, b * 20, -6), V(a * 2, b * 2, 84), 1.8, 8)); leg.push(rod(V(0, 0, 82), V(0, 0, 96), 2.6, 8));
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 1; i <= 12; i++) cab.push(rod(V(a * i * 11.5, b * 14, 10), V(a * 1.2, b * 1.5, 60 + i * 2.2), .16, 4));
    for (const [L, o] of [[leg, { name: 'Leg', color: 0xcfcdc6, roughness: .7 }], [cab, { name: 'Cable', color: 0xd8d6cf, roughness: .5 }]]) scene.add(new THREE.Mesh(mergeGeometries(L).rotateY(A).translate(mean[0], 0, -mean[1]), kit('land', new THREE.MeshStandardMaterial({ ...o, ...closed }), { thin: L === cab ? .16 : 0, px: .35, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.85,.6)*uCity*.5;' })));
  } return span;
}
// 먼 산: 봉우리의 자리와 높이는 자료, 능선은 노이즈
function hills(scene) {
  const n = 230, E = 19000, p = [], id = [], H = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = -E + 2 * E * i / (n - 1), y = -E + 2 * E * j / (n - 1); let h = 0; for (const [H0, a, b] of G.peaks) { const r = Math.hypot(x - a, y - b) / (H0 * 2.2 + 240); if (r < 3) h = Math.max(h, H0 * Math.exp(-Math.pow(r, 1.35))); } h = h * (1 + .7 * (fbm(x * .0016 + 40, y * .0016 + 9, 5) - .5)) - 34; H.push(h); p.push(x, h, -y); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; if (Math.max(H[a], H[b], H[a + 1], H[b + 1]) > 0) id.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, kit('land', new THREE.MeshStandardMaterial({ name: 'Hill', roughness: 1, envMapIntensity: .5, side: THREE.DoubleSide }), { albedo: `vec2 h2=mat2(.8,.6,-.6,.8)*vW.xz; float l0=texture2D(uN,vW.xz*.00037).r*.6+texture2D(uN,h2*.0013).g*.4, l1=texture2D(uN,h2*.0061+vW.y*.004).g*.5+texture2D(uN,vW.xz*.0173).b*.5; diffuseColor.rgb=mix(mix(vec3(.024,.046,.016),vec3(.085,.080,.030),smoothstep(.35,.7,l0*.7+l1*.35)),vec3(.012,.022,.010),smoothstep(.62,.30,l1)*.7);` })));
}
