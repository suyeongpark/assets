import * as THREE from 'three';
import { rng, noise } from '../../../../shared/noise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, W, pts, walk, inPoly, block, inWater } from './geo.js';
import { std } from './look.js';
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
    vec3 rf=kd==2.?vec3(.21,.21,.205):fract(q*7.7)<.40&&kd<.5?vec3(.050,.14,.085):fract(q*7.7)<.6?vec3(.20,.19,.175):vec3(.29,.28,.265); rf*=.72+.5*fract(q*31.7); diffuseColor.rgb=mix(diffuseColor.rgb,rf*(.75+.4*texture2D(uN,vW.xz*.06).g),top);`,
  rough: 'roughnessFactor=mix(roughnessFactor,kd==2.?.16:.3,mix(win,mid*wall*.6,fd));',
  emit: `float amt=uCity*(kd==2.?.12+.26*fract(q*6.1):kd==1.?.27:.07+.24*fract(q*7.3)); vec2 gc=kd==2.?floor(gu/vec2(4.,1.)):floor(gu); float on=step(h21(gc+floor(q*977.)),amt); vec3 lc=mix(vec3(1.,.62,.30),vec3(.80,.88,1.),step(kd==2.?.55:.78,h21(gc+q*331.)));
    totalEmissiveRadiance+=lc*mix(win*on*(.7+.6*h21(gc+5.)),wall*amt*mid*.75*(.3+1.4*h21(floor(gu/3.)+q*91.)),fd)*1.15; float st=exp(-max(vB.y,0.)*.30)*wall*step(5.2,vH); totalEmissiveRadiance+=vec3(1.,.60,.28)*uCity*st*.30;
    if(kd<.5&&q>.45||kd==2.){ float shop=step(5.2,vH)*smoothstep(4.4,3.9,vB.y)*smoothstep(.6,1.,vB.y); vec3 nc=mix(vec3(1.,.80,.52),hue(q*5.3+floor(vB.x/5.)*.21),.45*step(kd,.5)); totalEmissiveRadiance+=nc*shop*wall*uCity*(.35+.6*h21(vec2(floor(vB.x/5.),floor(q*400.))))*smoothstep(1800.,500.,cd); }
    if(kd==2.&&vH>70.) totalEmissiveRadiance+=mix(vec3(.75,.85,1.),hue(q*3.7),.35)*wall*uCity*smoothstep(1.6,.3,abs(vH-1.6-vB.y))*.9;` };
export function buildCity(scene, hidden) {
  // 가까운 건물은 바닥 모양 그대로 세운다
  const p = [], n = [], b = [], extra = [];
  for (const B of G.near) {
    const P = pts(B, 2), H = B[1] / 10, k = B[0] + R() * .98, m = P.length; block(P, H + 1.5); let d = 0;
    for (let i = 0; i < m; i++) { const a = P[i], c = P[(i + 1) % m], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = dy / L, nz = dx / L; for (const [q, y, s] of [[a, 0, 0], [c, 0, 1], [c, H, 1], [a, 0, 0], [c, H, 1], [a, H, 0]]) { p.push(q[0], y, -q[1]); n.push(nx, 0, nz); b.push(d + s * L, y, k, H); } d += L; }
    for (const t of THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), [])) for (const i of t) { p.push(P[i][0], H, -P[i][1]); n.push(0, 1, 0); b.push(0, H, k, H); }
    const c = P.reduce((s, q) => [s[0] + q[0] / m, s[1] + q[1] / m], [0, 0]), a = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]); if (H > 7 && inPoly(P, ...c)) { const s = H > 40 ? 7 : 3.4; extra.push([0, c[0], c[1], s, s * .8, a, H > 40 ? 5 : 2.6, H]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 4));
  const near = new THREE.Mesh(g, std({ roughness: .8 }, { ...WIN, vpars: 'attribute vec4 aB; varying vec3 vB; varying float vR,vH;', vert: 'vB=vec3(aB.x,aB.y,abs(normal.y)); vR=aB.z; vH=aB.w;' })); near.castShadow = near.receiveShadow = true; scene.add(near);
  // 먼 건물은 상자 하나씩
  const L = extra, B = G.box; for (let i = 0; i < B.length; i += 7) { const e = [B[i], B[i + 1], B[i + 2], B[i + 3], B[i + 4], B[i + 5] * Math.PI / 180, B[i + 6], 0]; L.push(e); if (Math.hypot(e[1], e[2]) < 2600) { const c = Math.cos(e[5]), s = Math.sin(e[5]), f = (i, j) => [e[1] + c * i * e[3] / 2 - s * j * e[4] / 2, e[2] + s * i * e[3] / 2 + c * j * e[4] / 2]; block([f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)], e[6] + 1.5); } }
  // 1km 칸마다 묶어 두면 화면 밖의 칸은 통째로 건너뛴다
  const bx = new THREE.BoxGeometry(1, 1, 1); bx.setIndex([...bx.index.array].filter((_, i) => Math.floor(i / 6) !== 3)); const bins = new Map(), mat = std({ roughness: .8 }, { ...WIN, vpars: 'attribute vec4 aS; varying vec3 vB; varying float vR,vH;', vert: 'vB=vec3(abs(normal.x)>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x,(position.y+.5)*aS.y,abs(normal.y)); vR=aS.w; vH=aS.y;' });
  for (const e of L) { const k = Math.round(e[1] / 1000) * 64 + Math.round(e[2] / 1000); bins.has(k) ? bins.get(k).push(e) : bins.set(k, [e]); }
  for (const Q of bins.values()) {
    const g = bx.clone(), at = new Float32Array(Q.length * 4), m = new THREE.InstancedMesh(g, mat, Q.length); Q.forEach(([k, x, y, w, d, a, h, z], i) => { o.position.set(x, z + h / 2, -y); o.rotation.set(0, a, 0); o.scale.set(w, h, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([w, h, d, z ? .47 : k + R() * .98], i * 4); });
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); m.receiveShadow = true; scene.add(m); hidden.push(m);
  }
}
// 나무: 소나무(가지가 층진 우산 모양), 둥근 나무, 메타세쿼이아(원뿔). 늦가을이라 일부는 물들었다
// 시점 카메라 둘레에는 나무를 두지 않는다: [x, y, 반지름]
const CLEAR = [[-268, 100, 24], [-28, -88, 40], [-135, -535, 55], [-190, -565, 35]];
export function buildTrees(scene, hidden) {
  const lump = (r, cx, cy, cz, sx, sy, k, det = 1) => { const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = .74 + .52 * noise(x * 1.2 + z * .7 + k * 9 + 20, y * 1.2 - z * .6 + 20); p.setXYZ(i, x * q * sx + cx, y * q * sy + cy, z * q * sx + cz); v.set(x + cx * .5, y * 1.3 + (cy - 5) * .3 + .8, z + cz * .5).normalize(); n.setXYZ(i, v.x, v.y, v.z); } g.deleteAttribute('uv'); return g; };
  const trunk = (h, r, n) => { const g = new THREE.CylinderGeometry(r * .7, r, h, n, 1, n < 5).translate(0, h / 2, 0).toNonIndexed(); g.deleteAttribute('uv'); return g; }, tag = (g, k) => { g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; }, C = 6.283;
  // 가까운 나무(D=2)와 중간 나무(D=1)는 덩어리의 촘촘함만 다르고, 먼 나무(D=0)는 덩어리 하나다
  const make = L => { const D = L - 1; if (!L) return [[2.9, 7.3, .5, 1.25], [3.3, 5.4, 1, .95], [2.3, 6.6, .85, 2.3]].map(([a, y, sy, sx], i) => mergeGeometries([tag(trunk(4.5, .24, 3), 0), tag(lump(a * 1.12, 0, y, 0, i === 0 ? sx : i === 1 ? 1 : .85, i === 0 ? sy : i === 1 ? .95 : 2.1, i + 3, 0), 1)])); const r = rng(9), T = (h, w) => tag(trunk(h, w, D ? 6 : 3), 0); return [
    mergeGeometries([T(7.4, .26), ...[0, 1, 2, 3, 4, 5].map(i => tag(lump(1.7 + r() * .6, Math.cos(i * C / 5) * (i < 5 ? 1.9 : 0), 6.8 + (i < 5 ? r() * 1.2 : 1.7), Math.sin(i * C / 5) * (i < 5 ? 1.9 : 0), 1.15, .55, i, D), 1))]),
    mergeGeometries([T(4, .24), ...[0, 1, 2, 3, 4].map(i => tag(lump(2 + r() * .7, Math.cos(i * C / 4) * (i < 4 ? 1.6 : 0), 4.6 + (i < 4 ? r() * 1.4 : 2.4), Math.sin(i * C / 4) * (i < 4 ? 1.6 : 0), 1, .95, i + 7, D), 1))]),
    mergeGeometries([T(4, .24), ...[0, 1, 2, 3, 4, 5].map(i => tag(lump(2.35 - i * .33, (i % 2 - .5) * .5, 2.9 + i * 1.55, (i % 3 - 1) * .35, .95, 1.5, i + 13, D), 1))])]; };
  const bins = [[], [], []], add = (k, x, y, s) => { if (inWater(x, y) || CLEAR.some(c => Math.hypot(x - c[0], y - c[1]) < c[2])) return; bins[k].push([x, y, s]); };
  const roads = G.roads.filter(r => r[0] < 3 && Math.hypot(r[2], r[3]) < 16000).map(r => [r[1] / 20 + 2, pts(r, 2)]), hash = new Set(); for (const [w, P] of roads) for (const s of walk(P, 3)) for (let e = -w; e <= w; e += 2.5) hash.add(Math.round((s[0] + s[3] * e) / 3) * 9000 + Math.round((s[1] - s[2] * e) / 3)); const onRoad = (x, y) => hash.has(Math.round(x / 3) * 9000 + Math.round(y / 3));
  const near = G.near.map(b => pts(b, 2)).filter(P => Math.hypot(...P[0]) < 1700), solid = (x, y) => near.some(P => Math.abs(P[0][0] - x) < 120 && Math.abs(P[0][1] - y) < 120 && inPoly(P, x, y));
  for (const pk of G.parks) { const P = pts(pk, 1), xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), dist = Math.hypot((a + b) / 2, (c + d) / 2); if (pk[0] === 1 || dist > 2600) continue; const n = Math.min(dist < 700 ? 1500 : (b - a) > 900 ? 1300 : 260, (b - a) * (d - c) / (pk[0] === 2 ? 60 : dist < 700 ? 88 : 170)); for (let i = 0; i < n; i++) { const x = a + R() * (b - a), y = c + R() * (d - c); if (!inPoly(P, x, y) || onRoad(x, y) || solid(x, y)) continue; const f = noise(x * .02 + 9, y * .02); add(f < .42 ? 0 : f < .80 ? 1 : 2, x, y, .85 + R() * .6); } }
  // 호숫가 벚나무 두 줄과 큰길의 가로수
  { const L = [...W.lake, W.lake[0]]; for (const s of walk(L, 7.5)) for (const e of [9, 17]) for (const q of [-1, 1]) { const x = s[0] + s[3] * e * q + (R() - .5) * 2, y = s[1] - s[2] * e * q + (R() - .5) * 2; if (!inPoly(W.lake, x, y) && !onRoad(x, y) && !solid(x, y)) add(R() < .8 ? 1 : 2, x, y, .8 + R() * .5); } }
  for (const m of G.main) { const w = m.k * 1.65 + 4.2; for (const s of walk(pts(m.p), 11)) { if (Math.hypot(s[0], s[1]) > 1400) continue; const x = s[0] + s[3] * w, y = s[1] - s[2] * w; if (!onRoad(x, y) && !solid(x, y) && Math.hypot(x, y) > 60) add(m.n === '송파대로' ? 0 : 1, x, y, .75 + R() * .35); } }
  // 매직아일랜드
  for (let i = 0; i < 260; i++) { const x = -335 + R() * 200, y = -490 + R() * 175; if (!inPoly(W.isle, x, y) || G.isleb.some(b => { const P = pts(b); return inPoly(P, x, y) || P.some(p => Math.hypot(p[0] - x, p[1] - y) < 4); }) || Math.hypot(x + 298, y + 424) < 30 || Math.hypot(x + 236, y + 405) < 12) continue; add(R() < .3 ? 2 : 1, x, y, .5 + R() * .35); }
  const TEAR = `if(vL>.5&&ld<220.){ float fc=abs(dot(fn3,normalize(cameraPosition-vW))); if(l3*.6+l2*.4<.24+.42*smoothstep(.62,.05,fc)*smoothstep(220.,120.,ld)) discard; }`;
  const mat = std({ roughness: .95, envMapIntensity: .6 }, { vpars: 'attribute float aL; varying float vL,vS;', vert: 'vL=aL;', inst: 'vS=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);', pars: 'varying float vL,vS;',
    albedo: `vec3 fn3=normalize(cross(dFdx(vW),dFdy(vW))), an=abs(fn3); vec2 lq=an.y>max(an.x,an.z)?vW.xz:an.x>an.z?vW.zy:vW.xy; float ld=distance(vW,cameraPosition), l1=texture2D(uN,lq*.13).g, l2=texture2D(uN,lq*.45).b, l3=texture2D(uN,lq*1.9).r*.6+texture2D(uN,lq.yx*.83+.3).g*.4, lk=exp(-ld*.012), lf=smoothstep(.30,.72,l1*.45+l2*.55); lf=mix(lf,smoothstep(.34,.66,l2*.35+l3*.65),lk*.8);
      DISCARD vec3 c=mix(COL_A,COL_B,vS); diffuseColor.rgb=vL<.5?vec3(.10,.07,.05):c*(.35+1.0*lf)*(.55+.45*smoothstep(-.6,.6,vN0.y));`,
    emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*uLamp*(.20+1.5*lf*lf)*smoothstep(12.,3.,vW.y)*(1.-.6*vN0.y)*.62; totalEmissiveRadiance+=diffuseColor.rgb*vec3(.42,.55,.95)*uLamp*(.25+.75*max(vN0.y,0.))*.42;' });
  const colors = [['vec3(.030,.060,.024)', 'vec3(.055,.085,.030)'], ['vec3(.10,.095,.022)', 'vec3(.17,.065,.022)'], ['vec3(.20,.070,.020)', 'vec3(.14,.060,.018)']];
  // 타워에 가까운 순서로 두면, 물에 비칠 때는 앞의 몇 그루만 그리면 된다
  bins.forEach(L => L.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])));
  const M = [0, 1, 2].map(k => bins[k].map(([x, y, s]) => { o.position.set(x, -.1, -y); o.rotation.set(0, R() * 6.3, 0); o.scale.set(s, s * (.9 + R() * .3), s); o.updateMatrix(); return o.matrix.clone(); }));
  const set = [0, 1, 2].map(D => make(D).map((g, k) => { const m = mat.clone(), was = mat.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('COL_A', colors[k][0]).replace('COL_B', colors[k][1]).replace('DISCARD', D > 1 ? TEAR : ''); }; m.customProgramCacheKey = () => 'tree' + k + (D > 1);
    const q = new THREE.InstancedMesh(g, m, D > 1 ? Math.min(900, M[k].length) : M[k].length); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; scene.add(q); return q; }));
  // 카메라가 움직이면 거리에 따라 세 가지로 다시 나눈다
  let px = 1e9, pz = 0; const inner = [[0, 0, 0], [0, 0, 0]], update = c => { if (Math.hypot(c.x - px, c.z - pz) < 25) return; px = c.x; pz = c.z; M.forEach((L, k) => { const n = [0, 0, 0], cap = set[2][k].instanceMatrix.count; inner[0][k] = inner[1][k] = 0; for (const m of L) { const e = m.elements, d = Math.hypot(e[12] - px, e[13] - c.y, e[14] - pz), D = d < 230 && n[2] < cap ? 2 : d < 620 ? 1 : 0; m.toArray(set[D][k].instanceMatrix.array, n[D]++ * 16); if (D < 2 && Math.hypot(e[12], e[14]) < 640) inner[D][k] = n[D]; } for (const D of [0, 1, 2]) { set[D][k].count = n[D]; set[D][k].instanceMatrix.needsUpdate = true; } }); };
  return { update, mirror: on => [0, 1].forEach(D => set[D].forEach((q, k) => { if (on) { q.userData.n = q.count; q.count = inner[D][k]; } else q.count = q.userData.n; })) };
}
