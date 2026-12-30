import * as THREE from 'three';
import { rng, noise } from '../../../../shared/noise.js';
import { G, W, ISLEPATH, pts, walk, inPoly, block, inWater } from './geo.js';
import { std, kit, closed, glowing } from './look.js';
import STREET from './street.json';
import ISLE from './isle.json';
import { Trees } from '../../../../shared/trees.js';
const seg = (x, y, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v))); return Math.hypot(x - a[0] - u * t, y - a[1] - v * t); };
const R = rng(21), o = new THREE.Object3D();
// 창문 격자. vB: 벽을 따라 간 거리, 바닥에서의 높이, 지붕인지   vR: 종류(0 주택과 상가, 1 아파트, 2 높은 건물) + 난수   vH: 건물 높이
const WIN = {
  pars: 'varying vec3 vB; varying float vR,vH;',
  albedo: `float kd=floor(vR), q=fract(vR), wall=1.-step(.5,vB.z), top=1.-wall; vec2 cz=kd==2.?vec2(1.7+fract(q*5.7),3.8):kd==1.?vec2(4.2,2.9):vec2(3.4,3.0); vec2 gu=vB.xy/cz, gf=fract(gu); float fw=max(fwidth(gu.x),fwidth(gu.y)), fd=smoothstep(.40,1.05,fw), cd=distance(vW,cameraPosition);
    float win=kd==2.?step(.08,gf.x)*step(.24,gf.y):kd==1.?step(.08,gf.x)*step(gf.x,.90)*step(.30,gf.y)*step(gf.y,.86):step(.20,gf.x)*step(gf.x,.80)*step(.30,gf.y)*step(gf.y,.78); win*=wall*step(.0,vB.y)*step(vB.y,vH-1.1); float mid=kd==2.?.70:kd==1.?.45:.29;
    vec3 cw=kd==1.?mix(vec3(.58,.57,.54),vec3(.50,.45,.38),step(.7,fract(q*9.1))):kd==2.?mix(mix(vec3(.10,.15,.20),vec3(.42,.43,.43),step(.45,fract(q*3.3))),vec3(.36,.26,.14),step(.84,fract(q*17.3))):mix(mix(vec3(.33,.20,.14),vec3(.50,.47,.42),step(.35,fract(q*13.7))),vec3(.62,.60,.56),step(.72,fract(q*13.7)));
    cw*=.86+.22*texture2D(uN,vec2(vB.x*.03+q*7.,vB.y*.012)).r; vec3 gl=kd==2.?vec3(.045,.085,.12):vec3(.06,.075,.09); gl*=.7+.8*h21(floor(gu)+q*50.);
    if(kd==1.){ float cp=step(.86,fract(vB.x/13.+q*3.)); cw=mix(cw,cw*mix(vec3(.62,.72,.80),vec3(.80,.62,.50),step(.5,fract(q*23.))),cp); }
    diffuseColor.rgb=mix(cw,gl,mix(win,mid*wall,fd));
    vec3 rf=kd==2.?vec3(.21,.21,.205):fract(q*7.7)<.40&&kd<.5?vec3(.050,.14,.085):fract(q*7.7)<.6?vec3(.20,.19,.175):vec3(.29,.28,.265); rf*=.72+.5*fract(q*31.7); if(uFly>0.&&cd<16.) rf*=1.+(texture2D(uN,vW.xz*2.3).r*.5+texture2D(uN,mat2(.8,.6,-.6,.8)*vW.xz*7.1).g*.5-.5)*uFly*smoothstep(16.,3.,cd); diffuseColor.rgb=mix(diffuseColor.rgb,rf*(.75+.4*texture2D(uN,vW.xz*.06).g),top); kB.x=mix(win,mid*wall*.6,fd); kB.y=kd==2.?.16:.3;`,
  rough: 'roughnessFactor=mix(roughnessFactor,kB.y,kB.x);',
  emit: `float amt=uCity*(kd==2.?.12+.26*fract(q*6.1):kd==1.?.27:.07+.24*fract(q*7.3)); vec2 gc=kd==2.?floor(gu/vec2(4.,1.)):floor(gu); float on=step(h21(gc+floor(q*977.)),amt); vec3 lc=mix(vec3(1.,.62,.30),vec3(.80,.88,1.),step(kd==2.?.55:.78,h21(gc+q*331.)));
    totalEmissiveRadiance+=lc*mix(win*on*(.7+.6*h21(gc+5.)),wall*amt*mid*.75*(.3+1.4*h21(floor(gu/3.)+q*91.)),fd)*1.15; float st=exp(-max(vB.y,0.)*.30)*wall*step(5.2,vH); totalEmissiveRadiance+=vec3(1.,.60,.28)*uCity*st*.30;
    if(kd<.5&&q>.45||kd==2.){ float shop=step(5.2,vH)*smoothstep(4.4,3.9,vB.y)*smoothstep(.6,1.,vB.y); vec3 nc=mix(vec3(1.,.80,.52),hue(q*5.3+floor(vB.x/5.)*.21),.45*step(kd,.5)); totalEmissiveRadiance+=nc*shop*wall*uCity*(.35+.6*h21(vec2(floor(vB.x/5.),floor(q*400.))))*smoothstep(1800.,500.,cd); }
    if(kd==2.&&vH>70.) totalEmissiveRadiance+=mix(vec3(.75,.85,1.),hue(q*3.7),.35)*wall*uCity*smoothstep(1.6,.3,abs(vH-1.6-vB.y))*.9;` };
// 돌려주는 것: 먼 건물의 묶음과 가까운 건물(near). main.js가 batch로 묶는다
export function buildCity(scene) {
  // 가까운 건물은 바닥 모양 그대로 세운다
  const p = [], n = [], b = [], extra = [], out = [];
  for (const B of G.near) {
    const P = pts(B, 2), H = B[1] / 10, k = B[0] + R() * .98, m = P.length; block(P, H + 1.5); let d = 0; if (STREET.pits.some(q => inPoly(P, (q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2))) continue;      // 지하철 출입구는 모델에 있다
    for (let i = 0; i < m; i++) { const a = P[i], c = P[(i + 1) % m], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = dy / L, nz = dx / L; for (const [q, y, s] of [[a, 0, 0], [c, 0, 1], [c, H, 1], [a, 0, 0], [c, H, 1], [a, H, 0]]) { p.push(q[0], y, -q[1]); n.push(nx, 0, nz); b.push(d + s * L, y, k, H); } d += L; }
    for (const t of THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), [])) for (const i of t) { p.push(P[i][0], H, -P[i][1]); n.push(0, 1, 0); b.push(0, H, k, H); }
    const c = P.reduce((s, q) => [s[0] + q[0] / m, s[1] + q[1] / m], [0, 0]), a = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]); if (H > 7 && inPoly(P, ...c)) { const s = H > 40 ? 7 : 3.4; extra.push([0, c[0], c[1], s, s * .8, a, H > 40 ? 5 : 2.6, H]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 4));
  const near = new THREE.Mesh(g, kit('town', new THREE.MeshStandardMaterial({ roughness: .8, ...closed }), { ...WIN, vpars: 'attribute vec4 aB; varying vec3 vB; varying float vR,vH;', vert: 'vB=vec3(aB.x,aB.y,abs(normal.y)); vR=aB.z; vH=aB.w;' })); near.castShadow = near.receiveShadow = true; scene.add(near); out.near = near;
  // 먼 건물은 상자 하나씩
  const L = extra, B = G.box; for (let i = 0; i < B.length; i += 7) { const e = [B[i], B[i + 1], B[i + 2], B[i + 3], B[i + 4], B[i + 5] * Math.PI / 180, B[i + 6], 0]; L.push(e); if (Math.hypot(e[1], e[2]) < 2600) { const c = Math.cos(e[5]), s = Math.sin(e[5]), f = (i, j) => [e[1] + c * i * e[3] / 2 - s * j * e[4] / 2, e[2] + s * i * e[3] / 2 + c * j * e[4] / 2]; block([f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)], e[6] + 1.5); } }
  // 1km 칸마다 나눠 두면 화면 밖의 칸은 건너뛴다. 종류와 난수, 가로, 세로는 인스턴스 색에 싣고(표면의 색은 셰이더가 새로 정한다) 높이는 행렬에서 읽는다
  const bx = new THREE.BoxGeometry(1, 1, 1); bx.setIndex([...bx.index.array].filter((_, i) => Math.floor(i / 6) !== 3)); const bins = new Map(), mat = kit('far', new THREE.MeshStandardMaterial({ roughness: .8 }), { ...WIN, vpars: 'varying vec3 vB; varying float vR,vH;', vert: 'vec4 aS=vec4(instanceColor.g,instanceMatrix[1].y,instanceColor.b,instanceColor.r); vB=vec3(abs(normal.x)>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x,(position.y+.5)*aS.y,abs(normal.y)); vR=aS.w; vH=aS.y;' });
  for (const e of L) { const k = Math.round(e[1] / 1000) * 64 + Math.round(e[2] / 1000); bins.has(k) ? bins.get(k).push(e) : bins.set(k, [e]); }
  for (const Q of bins.values()) {
    const at = new Float32Array(Q.length * 3), m = new THREE.InstancedMesh(bx, mat, Q.length); Q.forEach(([k, x, y, w, d, a, h, z], i) => { o.position.set(x, z + h / 2, -y); o.rotation.set(0, a, 0); o.scale.set(w, h, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([z ? .47 : k + R() * .98, w, d], i * 3); });
    m.instanceColor = new THREE.InstancedBufferAttribute(at, 3); m.receiveShadow = true; scene.add(m); out.push(m);
  } return out;
}
// 나무: 소나무(가지가 층진 우산 모양), 둥근 나무, 메타세쿼이아(원뿔). 늦가을이라 일부는 물들었다
// 시점 카메라 둘레에는 나무를 두지 않는다: [x, y, 반지름]
const CLEAR = [...STREET.keep, ...STREET.shelters.map(s => [s[0], s[1], 5.5]), [-187, 66, 9], [-172, 60, 12], [-150, 52, 9], [-130, 47, 9], [-268, 100, 24], [-28, -88, 40], [-135, -535, 55], [-190, -565, 35]];
const PARK = ['zelkova', 'zelkova', 'oak', 'maple', 'cherry', 'ginkgo'], pick = a => a[Math.floor(R() * a.length)];
// 심을 자리와 종류. 나무의 모양은 공용 모듈이 만든다. 메타세쿼이아는 없어서 전나무에 붉은 빛깔을 곱해 대신한다
const VEIL = 'if(uVeil>0.&&vLf.x>.5&&distance(vW,cameraPosition)<uVeil*(.7+.6*fract(vLf.z*7.13))) discard;', leafy = (...a) => { const f = glowing(...a); return (o, p) => f(o, { ...p, pars: 'uniform float uVeil;', albedo: VEIL }); };
export function buildTrees(scene, sun) {
  const L = [], add = (kind, x, y, s, z = -.05) => { if (inWater(x, y) || CLEAR.some(c => Math.hypot(x - c[0], y - c[1]) < c[2])) return; L.push({ kind: kind === 'meta' ? 'fir' : kind, at: [x, z, -y], h: H[kind] * s, tint: kind === 'meta' ? [3.6, .95, .55] : undefined }); }, H = { pine: 10, oak: 10, zelkova: 11, ginkgo: 11, maple: 7.5, cherry: 7.5, willow: 9.5, meta: 15 };
  const roads = G.roads.filter(r => r[0] < 3 && Math.hypot(r[2], r[3]) < 16000).map(r => [r[1] / 20 + 2, pts(r, 2)]), hash = new Set(); for (const [w, P] of roads) for (const s of walk(P, 3)) for (let e = -w; e <= w; e += 2.5) hash.add(Math.round((s[0] + s[3] * e) / 3) * 9000 + Math.round((s[1] - s[2] * e) / 3)); const onRoad = (x, y) => hash.has(Math.round(x / 3) * 9000 + Math.round(y / 3));
  const near = G.near.map(b => pts(b, 2)).filter(P => Math.hypot(...P[0]) < 1700), solid = (x, y) => near.some(P => Math.abs(P[0][0] - x) < 120 && Math.abs(P[0][1] - y) < 120 && inPoly(P, x, y));
  for (const pk of G.parks) { const P = pts(pk, 1), xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), dist = Math.hypot((a + b) / 2, (c + d) / 2); if (pk[0] === 1 || dist > 2600) continue; const n = Math.min(dist < 700 ? 1500 : (b - a) > 900 ? 8000 : 500, (b - a) * (d - c) / (pk[0] === 2 ? 60 : dist < 700 ? 88 : 110)); for (let i = 0; i < n; i++) { const x = a + R() * (b - a), y = c + R() * (d - c); if (!inPoly(P, x, y) || inPoly(W.isle, x, y) || onRoad(x, y) || solid(x, y)) continue; if (dist > 700 && noise(x * .011 + 40, y * .011) < .43) continue; const f = noise(x * .02 + 9, y * .02); add(f < (dist > 700 ? .5 : .42) ? 'pine' : f < .80 ? pick(PARK) : 'meta', x, y, .85 + R() * .45); } }
  // 호숫가 벚나무 두 줄과 큰길의 가로수
  { const L = [...W.lake, W.lake[0]]; for (const s of walk(L, 7.5)) for (const e of [9, 17]) for (const q of [-1, 1]) { const x = s[0] + s[3] * e * q + (R() - .5) * 2, y = s[1] - s[2] * e * q + (R() - .5) * 2; if (!inPoly(W.lake, x, y) && !onRoad(x, y) && !solid(x, y)) add(R() < .82 ? 'cherry' : R() < .5 ? 'willow' : 'meta', x, y, .85 + R() * .35); } }
  for (const m of G.main) { const w = m.k * 1.65 + 4.2; for (const s of walk(pts(m.p), 11)) { if (Math.hypot(s[0], s[1]) > 1400) continue; const x = s[0] + s[3] * w, y = s[1] - s[2] * w; if (!onRoad(x, y) && !solid(x, y) && Math.hypot(x, y) > 60) add(m.n === '송파대로' ? 'pine' : m.n === '올림픽로' ? 'zelkova' : 'ginkgo', x, y, .8 + R() * .3); } }
  // 섬의 놀이공원
  for (let i = 0; i < 620; i++) { const x = -335 + R() * 200, y = -490 + R() * 175; if (!inPoly(W.isle, x, y) || G.isleb.some(b => { const P = pts(b); return inPoly(P, x, y) || P.some(p => Math.hypot(p[0] - x, p[1] - y) < 4); }) || ISLE.keep.some(([a, b, c]) => Math.hypot(x - a, y - b) < c + 1.5) || ISLEPATH.some(([P]) => P.some(([a, b], i) => i && seg(x, y, P[i - 1], P[i]) < 2.4))) continue; { const south = y < -455 && x > -285; if (south && R() < .45) continue; add(south ? pick(['maple', 'cherry', 'willow']) : pick(['maple', 'maple', 'ginkgo', 'cherry', 'meta', 'pine']), x, y, (south ? .66 : .68) + R() * .25, .6); } }
  for (const [x, y, z, h, pink] of STREET.beds) L.push({ kind: pink ? 'azalea' : 'shrub', at: [x, z, -y], h });
  // 호수와 섬, 타워 둘레는 멀리서도 잎이 보이게, 나머지는 가볍게
  const mine = t => Math.hypot(t.at[0], t.at[2] - 250) < 520, look = k => leafy(k, '(vec3(1.,.66,.34)*(.10+.62*smoothstep(13.,2.,vW.y))+vec3(.42,.55,.95)*.16)', { envMapIntensity: .7 });
  const both = [[L.filter(mine), 1.25, [40, 420, 1800, 4000, 4000], 900, true], [L.filter(t => !mine(t)), .8, [20, 200, 1500, 6000, 30000], 500, false]].map(([l, detail, caps, shade, receive]) => new Trees(scene, look(receive ? 1 : .35), l, { sun, season: '가을', detail, caps, shade, receive })); if (import.meta.env.VITE_TEST) console.log('나무', ...both.map(T => T.n));
  // 메타세쿼이아는 겨울에 잎이 진다. 전나무로 대신했으므로 겨울의 몫만큼 붉은 빛깔을 마른 가지의 빛깔로 옮기고 잎을 성기게 한다. 다른 계절에는 그대로다
  for (const T of both) { const RED = [3.6, .95, .55], DRY = [1.75, .80, 1.35], I = [], own = T.setSeason; T.list.forEach((t, i) => { if (t.tint) I.push(i); }); T.setSeason = s => { const k = Array.isArray(s) ? s[3] : +(s === '겨울'); for (const i of I) T.list[i].tint = RED.map((v, j) => v + (DRY[j] - v) * k); own.call(T, s); for (const i of I) T.V[i * 4] = 1.01 - .56 * k; }; }
  // 물에 비칠 때는 가장 자세한 단계와 아주 먼 단계를 뺀다
  return { both, hit: p => both.some(T => T.hit(p)), update: (dt, cam) => both.map(T => T.update(dt, cam)).some(Boolean), mirror: on => { both[1].root.visible = !on; for (const S of both[0].sets) if (S) S.forEach((m, l) => { m.visible = m.count > 0 && !(on && (l < 1 || l > 3)); }); } };
}
