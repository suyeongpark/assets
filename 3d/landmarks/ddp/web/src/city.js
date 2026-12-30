import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, fbm, ridged, smooth } from '../../../../shared/noise.js';
import { D, G, inside, edgeD, pairs, walk, landY } from './site.js';
import { std, kit } from './look.js';
import { glow, setGlow } from './glow.js';
// 둘레의 시가지. 가까운 건물은 OSM의 윤곽과 높이로 고르고(BLOCKS, 세우는 일은 town.js), 전광판, 골목길, 먼 시가지, 땅과 산은 여기서 만든다
const R = rng(23), o = new THREE.Object3D(), geom = (at, idx) => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, new THREE.Float32BufferAttribute(at[k][0], at[k][1])); if (idx) g.setIndex(idx); return g; };
const ROADS = D.roads.map(([k, n, one, nm, f]) => ({ k, n, one, nm, L: pairs(f) }));
export const cityY = (x, y) => { const r = Math.hypot(x, y); return r > 1000 ? hill(x, y) : 0; };
const HILLS = [[-1750, -1500, 255, 620], [-900, -1750, 90, 420], [150, 1350, 118, 380], [-250, 1900, 110, 420], [-2100, 3100, 330, 700], [900, -2300, 100, 500]];
function hill(x, y) { let h = 0; for (const [a, b, H, w] of HILLS) { const r = Math.hypot(x - a, y - b) / w; if (r < 2.6) h = Math.max(h, H * Math.exp(-r * r * 1.1) * (1 + .5 * (fbm(x * .004 + 9, y * .004, 4) - .5)) - 8); } const r = Math.hypot(x, y), a = Math.atan2(y, x); return h + (r > 5200 ? smooth(5200, 9000, r) * (ridged(x * .00026 + 3, y * .00026 + 8, 5) * 1250 - 170 + 420 * smooth(.2, 1, Math.sin(a + .2))) : 0); }

const FACE = { vpars: 'attribute vec4 aW; attribute vec2 aK; varying vec4 vB; varying vec2 vK;', vert: 'vB=aW; vK=aK;', pars: 'varying vec4 vB; varying vec2 vK;',
  // vB: 벽을 따라간 거리, 땅에서 높이, 건물 높이, 난수   vK: 종류(0 낮은 건물, 1 빌딩, 2 유리, 3 큰 상가), 벽인지
  albedo: `float q=vB.w, wall=vK.y, kd=vK.x, cd=distance(vW,cameraPosition), ms=floor(fract(q*17.3)*4.); vec2 cz=kd>1.5&&kd<2.5?vec2(1.5,3.9):kd>2.5?(ms<.5?vec2(3.0,4.6):ms<1.5?vec2(1.7,4.6):ms<2.5?vec2(2.2,4.2):vec2(4.2,4.6)):vec2(2.5+1.4*fract(q*5.1),3.3); vec2 gu=vB.xy/cz, gf=fract(gu); float fw=max(fwidth(gu.x),fwidth(gu.y)), fd=smoothstep(.35,.95,fw);
    float strip=step(.55,fract(q*9.7)); vec2 a0=kd>2.5?(ms<.5?vec2(.06,.34):ms<1.5?vec2(.24,.06):ms<2.5?vec2(.035,.09):vec2(.16,.24)):kd>1.5?vec2(.05,.12):mix(vec2(.20,.28),vec2(.0,.32),strip); float win=smoothstep(a0.x-fw,a0.x+fw,min(gf.x,1.-gf.x)*2.*.5+a0.x*.5)*smoothstep(a0.y-fw,a0.y+fw,gf.y)*(1.-smoothstep(.90-fw,.90+fw,gf.y))*wall*step(vB.y,vB.z-1.4);
    vec3 cw=mix(mix(vec3(.40,.375,.345),vec3(.60,.58,.545),fract(q*13.7)),vec3(.36,.215,.155),step(.80,fract(q*23.1))*step(kd,.5)); if(kd>.5) cw=mix(vec3(.46,.455,.44),vec3(.66,.65,.63),fract(q*7.7)); if(kd>1.5&&kd<2.5) cw=vec3(.24,.28,.31); if(kd>2.5) cw=ms<.5?mix(vec3(.50,.49,.47),vec3(.62,.61,.58),fract(q*3.3)):ms<1.5?mix(vec3(.42,.36,.30),vec3(.55,.52,.47),fract(q*3.3)):ms<2.5?vec3(.20,.225,.245):mix(vec3(.50,.40,.32),vec3(.34,.36,.38),step(.5,fract(q*3.3)));
    vec3 gl=mix(vec3(.05,.07,.085),vec3(.10,.15,.18),h21(floor(gu)+q*31.)*.7); if(kd>1.5&&kd<2.5) gl=vec3(.045,.085,.10)+.05*h21(floor(gu)+3.); float g0=texture2D(uN,vec2(vB.x*.03+q*7.,vB.y*.008)).r;
    vec3 roof=mix(vec3(.30,.30,.29),mix(vec3(.17,.30,.22),vec3(.36,.34,.31),step(.4,fract(q*41.))),step(kd,.5))*(.7+.5*texture2D(uN,vW.xz*.06).r); vec3 wc=mix(cw*(.80+.30*g0),gl,mix(win,(kd>1.5&&kd<2.5?.8:.42),fd)*wall);
    float shop=(1.-smoothstep(3.4,3.9,vB.y))*wall; wc=mix(wc,mix(vec3(.10,.11,.12),vec3(.45,.43,.40),step(.82,fract(vB.x/4.6))),shop); float band=smoothstep(3.7,3.9,vB.y)*(1.-smoothstep(4.9,5.1,vB.y))*wall*step(kd,1.2); vec3 sg=hue(h21(vec2(floor(vB.x/4.6),floor(q*300.))))*.55+.15; wc=mix(wc,mix(sg,vec3(.8),step(.6,h21(vec2(floor(vB.x/4.6),q*50.)))*.6),band*.85); diffuseColor.rgb=mix(roof,wc,wall); diffuseColor.rgb*=mix(1.,.72+.28*smoothstep(0.,9.,vB.y),wall);`,
  rough: 'roughnessFactor=mix(.86,.16,win*(1.-fd)*wall+(kd>1.5&&kd<2.5?.5*fd:0.));',
  emit: `float amt=uCity*(kd>2.5?.30:kd>1.5?.28:.10+.36*pow(fract(q*7.3),1.5)); vec2 wi=floor(gu); float on=step(h21(wi*vec2(kd>1.5?.25:1.,1.)+floor(q*977.)),amt); vec3 lc=mix(vec3(1.,.68,.38),vec3(.86,.93,1.),step(.45,fract(q*31.7+floor(gu.y)*.37))); totalEmissiveRadiance+=lc*wall*mix(win*on*(.22+.62*h21(wi+q*9.)),amt*.34*(.35+1.3*h21(floor(gu/3.)+q*91.)),fd)*1.05;
    totalEmissiveRadiance+=mix(vec3(1.,.82,.58),vec3(.95,.97,1.),fract(q*3.7))*shop*uCity*(.28+.62*step(.25,h21(vec2(floor(vB.x/4.6),floor(q*200.)))))*step(fract(vB.x/4.6),.82)*.9; totalEmissiveRadiance+=mix(sg*1.5,vec3(1.1),step(.6,h21(vec2(floor(vB.x/4.6),q*50.)))*.6)*band*uCity*.85;
    if(kd>2.5){ float ln=smoothstep(.06,.0,abs(fract(vB.y/4.6)-.12))*wall; totalEmissiveRadiance+=mix(hue(q*3.7),vec3(1.),.35)*ln*uCity*.30*step(.55,q); totalEmissiveRadiance+=mix(hue(q*3.7+.1),vec3(1.),.06)*uCity*wall*smoothstep(1.3,.4,abs(vB.z-1.6-vB.y))*.9*step(.3,fract(q*17.)); } if(wall<.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.6)*uCity*.05;` };
const shrink = (P, s, dx = 0, dy = 0) => { const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]); return P.map(p => [c[0] + dx + (p[0] - c[0]) * s, c[1] + dy + (p[1] - c[1]) * s]); }, ringP = (x, y, r, n = 28) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * Math.PI * 2), y + r * Math.sin(i / n * Math.PI * 2)]);
const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const SCREENS = [];
// 공용 건물 모듈에 넘길 목록. 두산타워와 밀리오레처럼 낮은 상가 위에 탑이 선 건물은 층층이 나눠 적는다
export const BLOCKS = [], tops = [], NEON = [];
{
  // 밤의 동대문답게 가까운 높은 건물은 불 켜진 창이 많은 난수를 고른다(공용 모듈은 fract(q*97.3)이 클수록 창을 많이 켠다)
  const busy = q => (Math.floor(q * 97) + .72 + .26 * (q * 31 % 1)) / 97.3;
  const put = (P, y, h, kind, q, o = {}) => BLOCKS.push({ poly: P.map(([x, y]) => [x, -y]), y, h, kind, q: h > 20 ? busy(q) : q, ...o }), neon = (P, h, q) => NEON.push({ P, h, q });
  for (const [h0, f] of D.buildings) {
    const P = pairs(f), A = area(P), c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]), r = Math.hypot(...c), q = R(); if (inside(G.site, ...c) && !(c[0] < -90)) continue;
    const h = h0 || (A < 90 ? 5.5 : A < 400 ? 8 + R() * 8 : 11 + R() * 13), mall = r < 330 && (h > 40 || A > 2300);
    if (Math.abs(h - 156) < 1 && r < 300) { put(P, 0, 38, 'mall', .83, { bare: true }); put(shrink(P, .60, 5, 10), 38, 112, 'glass', .31, { shop: false, bare: true }); put(shrink(P, .48, 5, 10), 150, 6, 'glass', .31, { shop: false }); tops.push([c[0] + 5, c[1] + 10, 156, 1]); neon(P, 38, .12); neon(shrink(P, .60, 5, 10), 150, .56); continue; }          // 두산타워
    if (h === 100 && r < 300) { put(P, 0, 47, 'office', .62, { bare: true, shop: 'all' }); put(shrink(P, .62, -6, 4), 47, 53, 'office', .44, { shop: false }); neon(P, 47, .92); neon(shrink(P, .62, -6, 4), 100, .33); continue; }      // 밀리오레
    put(P, 0, h, mall ? h > 24 ? 'office' : 'mall' : h > 62 ? (q < .55 ? 'glass' : 'office') : h > 24 ? (q < .25 ? 'glass' : 'office') : h < 9 && A < 160 && q < .5 ? 'house' : 'shop', q); if (h === 77) { put(ringP(-150, -44, 8.5), 0, 92, 'glass', .7, { shop: false, bare: true }); put(ringP(-150, -44, 11), 88, 2.2, 'glass', .7, { shop: false, bare: true }); tops.push([-150, -44, 92, 1]); }
    if (h > 45) tops.push([...c, h + 4, 0]); if (mall && h > 14 && q > .3) neon(P, h, q);
    if (mall && h > 24) {                                     // 광장을 바라보는 벽의 전광판
      let best = null; P.forEach((p, i) => { const s = P[(i + 1) % P.length], l = Math.hypot(s[0] - p[0], s[1] - p[1]), n = [(s[1] - p[1]) / l, -(s[0] - p[0]) / l], m = [(p[0] + s[0]) / 2, (p[1] + s[1]) / 2], f = -(n[0] * m[0] + n[1] * m[1]) / Math.hypot(...m); if (l > 14 && f > .45 && (!best || l * f > best.v)) best = { v: l * f, m, n, l }; }); if (best) SCREENS.push({ ...best, h: Math.min(h, 47), q });
    }
  }
}
// 땅과 먼 산, 개울, 흥인지문, 전광판처럼 무늬만 다른 재질은 셰이더 하나에 담는다. vQ: 전광판의 자리와 번호
const PARTS = {
  screen: { emit: 'vec2 q=vQ.xy; float s=floor(uT*.12+vQ.z), k=h21(vec2(s,vQ.z)); float n=texture2D(uN,q*vec2(.5,.35)+vec2(k,uT*.02+k)).r; vec3 a=mix(hue(k),vec3(1.),.25), b=mix(hue(k+.35),vec3(.9),.2); float sh=k<.4?smoothstep(.02,.0,abs(length((q-.5)*vec2(1.5,1.))-.12-.3*fract(uT*.12+vQ.z))-.06):k<.7?step(.5,fract(q.x*3.+q.y*2.-uT*.2)):smoothstep(.45,.55,n+q.y*.3); float ed=step(.02,min(min(q.x,1.-q.x),min(q.y,1.-q.y))); totalEmissiveRadiance+=mix(a*.35,b,sh)*(.35+1.25*uCity)*ed;' },
  neon: { emit: 'totalEmissiveRadiance+=mix(hue(vQ.z*3.7+.1),vec3(1.),.10)*uCity*1.15;' },
  ground: {
    albedo: 'float cd=distance(vW,cameraPosition), n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.05).g; vec2 bq=vW.xz/vec2(.9,.45); float bp=length(fwidth(bq)); bq.x+=.5*mod(floor(bq.y),2.); vec2 bf=fract(bq); float jl=(1.-smoothstep(0.,.04+bp,min(bf.x,bf.y)))*smoothstep(.9,.15,bp); diffuseColor.rgb=mix(vec3(.27,.262,.25),vec3(.36,.35,.335),n0)*(.8+.35*n1)*(1.-.25*jl); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.115,.11),smoothstep(700.,1200.,length(vW.xz)));',
    emit: 'float rr=length(vW.xz); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uCity*.22*(1.-.6*smoothstep(600.,1500.,rr)); totalEmissiveRadiance+=vec3(1.,.62,.28)*uCity*.05*smoothstep(700.,1400.,rr)*texture2D(uN,vW.xz*.011).r;' },
  stream: { emit: 'totalEmissiveRadiance+=vec3(1.,.7,.4)*uCity*.05*texture2D(uN,vW.xz*.05).r;' },
  hill: { albedo: 'float l0=texture2D(uN,vW.xz*.0009).r, l1=texture2D(uN,vec2(vW.x+vW.y*.7,vW.z-vW.y*.5)*.017).g; diffuseColor.rgb=mix(vec3(.022,.040,.014),vec3(.075,.085,.028),smoothstep(.3,.75,l0*.6+l1*.4))*(.6+.6*l1); if(vW.y<2.) diffuseColor.rgb=vec3(.15,.15,.14);' },
  tower: { emit: 'totalEmissiveRadiance+=vec3(.25,.45,1.)*uLamp*.55;' },
  gateStone: { albedo: 'diffuseColor.rgb*=.7+.6*texture2D(uN,vec2(vW.x+vW.z,vW.y*2.)*.12).r;', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.36)*uLamp*(.35+.9*exp(-vW.y*.2));' },
  gateWood: { albedo: 'float b=step(.5,fract((vW.x+vW.z)/2.6)); diffuseColor.rgb=mix(vec3(.23,.055,.03),vec3(.06,.15,.12),smoothstep(.55,.8,fract(vW.y/4.2+.3))*.8+.1*b);', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.44)*uLamp*1.7;' },
  gateRoof: { albedo: 'diffuseColor.rgb*=.6+.5*smoothstep(.2,.5,abs(fract(dot(vW.xz,vec2(.75,.1)))-.5));', emit: 'totalEmissiveRadiance+=vec3(1.,.72,.4)*uLamp*.035;' },
  door: { emit: 'totalEmissiveRadiance+=vec3(1.,.86,.64)*(.10+.42*uLamp)*(.6+.5*texture2D(uN,vW.xy*.13).r);' }
};
const flat = kit(PARTS, { vpars: 'attribute float aQ; varying vec3 vQ;', vert: 'vQ=vec3(uv,aQ);', pars: 'varying vec3 vQ;' });
export const paint = (o, n) => flat(new THREE.MeshStandardMaterial({ name: n === 'ground' ? 'CityGround' : 'City', side: THREE.DoubleSide, ...o }), n);
export function buildCity(scene) {
  // 전광판: 색면이 천천히 흐르는 추상 영상
  const sg = SCREENS.map((s, i) => { const w = Math.min(s.l * .5, 17), h = Math.min(s.h * .34, w * .72), g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(s.n[0], -s.n[1])).translate(s.m[0] + s.n[0] * .4, s.h * .60, -(s.m[1] + s.n[1] * .4)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(new Float32Array(4).fill(s.q * 9 + i), 1)); return g; });
  if (sg.length) scene.add(new THREE.Mesh(mergeGeometries(sg), paint({ roughness: .3, color: 0x050607 }, 'screen')));
  // 상가 옥상의 테두리를 두르는 빛띠
  const ng = NEON.map(({ P, h, q }) => { const n = P.length, w = area(P) > 0 ? 1 : -1, p = [], id = []; let run = 0; for (let i = 0; i <= n; i++) { const a = P[(i + n - 1) % n], b = P[i % n], c = P[(i + 1) % n], u = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, v = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, x = ((b[1] - a[1]) / u + (c[1] - b[1]) / v) * w, y = -((b[0] - a[0]) / u + (c[0] - b[0]) / v) * w, l = Math.max(.6, Math.hypot(x, y)); for (const k of [-1.5, -.75]) p.push(b[0] + x / l * .14, h + k, -(b[1] + y / l * .14)); if (i) { const k = i * 2; id.push(k - 2, k, k - 1, k - 1, k, k + 1); } } const g = geom({ position: [p, 3], aQ: [new Array(p.length / 3).fill(q), 1] }, id); g.computeVertexNormals(); return g; });
  if (ng.length) scene.add(new THREE.Mesh(mergeGeometries(ng), paint({ roughness: .5, color: 0x8a8a88 }, 'neon')));
  // 옥상의 붉은 장애등
  const gl = glow(tops.length); tops.forEach(([x, y, h, k], i) => setGlow(gl, i, x, h + 2, -y, 1.6, .08, .05, 0, k ? 1.4 : .8)); scene.add(gl);
  // 먼 시가지
  const L = []; for (let i = 0; i < 26000; i++) { const r = 830 + Math.pow(R(), .8) * 4300, a = R() * 6.2832, x = r * Math.cos(a), y = r * Math.sin(a); if (Math.max(Math.abs(x) / 885, Math.abs(y) / 830) < 1) continue; const z = hill(x, y); if (z > 34) continue; const d = noise(x * .0014 + 31, y * .0014 + 4), h = 8 - Math.log(R() * R() + 1e-5) * 6 * (.35 + 1.9 * d * d) + (R() < .07 && d > .42 ? 30 + R() * 80 : 0), w = 12 + R() * 20 + (h > 60 ? 10 : 0); L.push([x, y, Math.max(0, z), w, h, 10 + R() * 15, Math.round(noise(x * .0012, y * .0012 + 50) * 5) * .32, R()]); }
  const bg = new THREE.BoxGeometry(1, 1, 1), at = new Float32Array(L.length * 4), im = new THREE.InstancedMesh(bg, std({ roughness: .8 }, { ...FACE, vpars: 'attribute vec4 aS; varying vec4 vB; varying vec2 vK;', vert: 'vB=vec4(abs(normal.x)>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x,(position.y+.5)*aS.y,aS.y,aS.w); vK=vec2(aS.y>55.?(aS.w<.4?2.:1.):0.,1.-abs(normal.y));' }), L.length);
  L.forEach(([x, y, z, w, h, d, r, k], i) => { o.position.set(x, z + h / 2 - 2, -y); o.rotation.set(0, r, 0); o.scale.set(w, h + 4, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); at.set([w, h + 4, d, k], i * 4); }); bg.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); im.frustumCulled = false; scene.add(im);
}

const ribbon = (L, w, y, out) => { const n = L.length; let run = 0; for (let i = 0; i < n; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if (i) run += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); for (const s of [1, -1]) { out.p.push(L[i][0] + nx * w * s, y, -(L[i][1] + ny * w * s)); out.u.push(w * s, run); } if (i) { const k = out.p.length / 3; out.i.push(k - 4, k - 3, k - 2, k - 2, k - 3, k - 1); } } return run; };
export function buildGround(scene, near) {   // near(x, y): 공용 거리 모듈로 만든 큰길까지의 거리
  // 평평한 도심 바닥. DDP 터는 따로 만들었으므로 비워 둔다
  const s = new THREE.Shape(ringP(0, 0, 5400, 90).map(p => new THREE.Vector2(...p))); s.holes.push(new THREE.Path(G.site.map(p => new THREE.Vector2(...p)))); const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, -.16, 0), gm = new THREE.Mesh(g, paint({ roughness: .92 }, 'ground')); gm.receiveShadow = true; scene.add(gm);
  // 골목과 먼 길. 큰길은 town.js가 만든다. uv = 가운데에서 옆으로, 길을 따라 [m]
  const FAR = ROADS.filter(r => r.k > 2 ? !r.L.every(p => near(...p) < 4) : !r.L.some(p => near(...p) < 14));
  const jn = new Map(); ROADS.forEach(r => { if (r.k < 4) for (const p of [r.L[0], r.L.at(-1)]) { const k = p.join(); jn.set(k, (jn.get(k) ?? 0) + 1); } });
  FAR.sort((a, b) => b.k - a.k); const O = { p: [], u: [], i: [], r: [] }; for (const r of FAR) { const w = (r.n * 3.2 + (r.k < 3 ? 2.4 : .6)) / 2, len = ribbon(r.L, w, -.145 + .004 * (5 - r.k), O), J = p => (jn.get(p.join()) ?? 0) > 2 ? 1 : 0; while (O.r.length < O.p.length / 3 * 4) O.r.push(r.n + (r.one ? 0 : 100), w, r.k + J(r.L[0]) * 10 + J(r.L.at(-1)) * 20, len); }
  const rg = geom({ position: [O.p, 3], uv: [O.u, 2], aR: [O.r, 4] }, O.i); rg.computeVertexNormals(); const rm = new THREE.Mesh(rg, std({ name: 'Alley', roughness: .9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }, { vpars: 'attribute vec4 aR; varying vec2 vS; varying vec4 vR;', vert: 'vS=uv; vR=aR; vN0=vec3(0.,1.,0.);', pars: 'varying vec2 vS; varying vec4 vR;',
    albedo: `float n0=texture2D(uN,vW.xz*.03).r, n1=texture2D(uN,vW.xz*.9).g, x=vS.x, s=vS.y, two=step(50.,vR.x), n=mod(vR.x,100.), W=n*3.2, kk=mod(vR.z,10.), px=length(fwidth(vS)), ja=step(9.5,mod(vR.z,20.)), jb=step(19.5,vR.z); diffuseColor.rgb=vec3(.052,.052,.055)*(.75+.35*n0+.35*n1); float t=(x+W*.5)/3.2, ln=abs(fract(t+.5)-.5)*3.2, in_=step(.4,t)*step(t,n-.4); float clr=step(ja*17.,s)*step(jb*17.,vR.w-s); float lw=max(.075,px*.6), k0=min(1.,.09/lw+.15);
      float dash=smoothstep(lw*1.4,lw*.7,ln)*in_*step(fract(s/8.),.42)*k0, side=smoothstep(lw*1.4,lw*.7,abs(abs(x)-W*.5))*k0, mid=two*smoothstep(lw*1.4,lw*.7,min(abs(x-.16),abs(x+.16)))*k0; if(two>.5) dash*=step(.8,abs(x)); vec3 mk=vec3(.62); float a=max(dash,side*step(kk,2.5))*clr; if(kk<3.5) diffuseColor.rgb=mix(mix(diffuseColor.rgb,mk,a*.85),vec3(.60,.42,.08),mid*clr*.85);
      float st=smoothstep(14.4,14.5,vR.w-s)*smoothstep(15.1,15.,vR.w-s)*jb*step(abs(x),W*.5); if(kk<1.5) diffuseColor.rgb=mix(diffuseColor.rgb,mk,st*.8);`, rough: 'roughnessFactor=.86-.22*n0;',
    emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*uCity*(kk<2.5?(.55+.75*smoothstep(.45,.0,abs(fract(vS.y/32.)-.5)))*(1.-.35*smoothstep(0.,W*.6,abs(abs(x)-W*.5))):.5);' })); rm.receiveShadow = true; scene.add(rm);
  // 청계천
  for (const L of D.stream) { const W = { p: [], u: [], i: [] }; ribbon(L, 9, -.02, W); const g = geom({ position: [W.p, 3], uv: [W.u, 2] }, W.i); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, paint({ color: 0x16201e, roughness: .12, metalness: .2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 }, 'stream'))); }
  // 먼 산과 땅
  const N = 200, rs = []; for (let r = 950; r < 11500; r *= 1.034) rs.push(r); const p = [], id = [], n = rs.length; for (let i = 0; i <= N; i++) for (const r of rs) { const a = i % N / N * 6.28318, x = r * Math.cos(a), y = r * Math.sin(a); p.push(x, hill(x, y) - (r < 5300 ? 1.5 : 0), -y); } for (let i = 0; i < N; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; id.push(a, a + 1, b, a + 1, b + 1, b); } const hg = geom({ position: [p, 3] }, id); hg.computeVertexNormals();
  scene.add(new THREE.Mesh(hg, paint({ roughness: 1, envMapIntensity: .5 }, 'hill')));
  // 남산의 탑
  const tw = mergeGeometries([[0, 0, 135, 6, 7], [0, 88, 26, 17, 18], [0, 135, 90, 1, 3]].map(([, y, h, a, b]) => new THREE.CylinderGeometry(a, b, h, 14).translate(0, y + h / 2, 0))); tw.translate(-1750, 240, 1500); scene.add(new THREE.Mesh(tw, paint({ color: 0x9a9894 }, 'tower')));
}
// 흥인지문: 홍예가 난 돌 축대, 반달 모양 옹성, 두 층 우진각지붕. 배경이라 단순하게 만든다
export function buildGate(scene) {
  const S = [], W = [], T = [], put = (A, g, x, y, z) => A.push(g.index ? g.translate(x, y, z).toNonIndexed() : g.translate(x, y, z)), roof = (w, d, y, h, e) => { const p = [], K = 16; for (let i = 0; i <= K; i++) for (let j = 0; j <= 8; j++) { const u = i / K * 2 - 1, v = j / 8 * 2 - 1, m = Math.max(Math.abs(v), Math.max(0, (Math.abs(u) - .42) / .58)); p.push(u * w / 2, y + h * Math.pow(Math.max(0, 1 - m), 1.35) + e * Math.pow(Math.abs(u), 5) * Math.abs(v) ** 3, v * d / 2); } const id = []; for (let i = 0; i < K; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j; id.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); } const g = geom({ position: [p, 3] }, id); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return g; };
  const base = new THREE.Shape([[-17, 0], [17, 0], [16, 8], [-16, 8]].map(p => new THREE.Vector2(...p))), h = new THREE.Path(); h.moveTo(-2.7, 0.01); h.lineTo(2.7, .01); h.lineTo(2.7, 3.2); h.absarc(0, 3.2, 2.7, 0, Math.PI, false); base.holes.push(h); put(S, new THREE.ExtrudeGeometry(base, { depth: 13, bevelEnabled: false }), 0, 0, -6.5); put(W, new THREE.BoxGeometry(23, 4.2, 8.4), 0, 10, 0); put(W, new THREE.BoxGeometry(19, 3.4, 6), 0, 15.6, 0); put(T, roof(31, 15.5, 11.9, 3.4, .9), 0, 0, 0); put(T, roof(28, 13.5, 16.8, 4.6, 1.0), 0, 0, 0);
  const os = new THREE.Shape(); os.absarc(0, 0, 21, -1.45, 1.45, false); os.absarc(0, 0, 17.5, 1.45, -1.45, true); put(S, new THREE.ExtrudeGeometry(os, { depth: 7, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), 0, 0, 7);
  const q = new THREE.Group(), add = (A, m) => { const x = new THREE.Mesh(mergeGeometries(A), m); x.castShadow = x.receiveShadow = true; q.add(x); }; add(S, paint({ color: 0x8c8370, roughness: .95, shadowSide: THREE.BackSide }, 'gateStone')); add(W, paint({ color: 0x4a2a1c, roughness: .8, shadowSide: THREE.BackSide }, 'gateWood')); add(T, paint({ color: 0x3a3d40, roughness: .7 }, 'gateRoof'));
  q.position.set(27, 0, -493); q.rotation.y = -1.35; scene.add(q);
}
// 바닥등과 조명탑의 불빛
export function buildGlows(scene) {
  const lamps = [];
  G.spots.forEach(([x, y, z]) => lamps.push([x, z + .12, -y, 1.3, 1.02, .66, 0, .5])); G.dots.forEach(([x, y, z], i) => lamps.push([x, z + .06, -y, ...(i % 3 ? [.35, .75, 1.3] : [1.2, 1., .75]), 0, .20])); for (const [x, y, yaw] of G.towers) for (let r = 0; r < 9; r += 2) for (let c = 0; c < 9; c += 2) { const b = -4.4 + c * 1.1, f = .32; lamps.push([x + Math.cos(yaw) * f - Math.sin(yaw) * b, 34.7 + r * 1.08, -(y + Math.sin(yaw) * f + Math.cos(yaw) * b), .55, .52, .45, 0, .6]); }
  const g = glow(lamps.length); lamps.forEach((l, i) => setGlow(g, i, ...l)); scene.add(g);
}
