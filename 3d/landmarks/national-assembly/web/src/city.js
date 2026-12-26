import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { G, pts, inPoly, block, isOffice } from './geo.js';
import { std } from './look.js';
// 도심(잠실 롯데월드타워 페이지에서 가져와 고쳤다). 가까운 건물은 지도의 바닥 모양, 먼 건물은 상자 하나씩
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
  for (const B of G.near) { if (isOffice(B)) continue;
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
// 파크원의 붉은 모서리 기둥
export function parcOne(scene) { const g = []; for (const b of G.near) { if (b[1] < 2500 || Math.abs(b[3] + 11392) > 60) continue; const P = pts(b, 2), xs = P.map(p => p[0]), ys = P.map(p => p[1]), h = b[1] / 10; for (const x of [Math.min(...xs), Math.max(...xs)]) for (const y of [Math.min(...ys), Math.max(...ys)]) g.push(new THREE.BoxGeometry(4.2, h + 8, 4.2).translate(x, h / 2 + 3, -y)); } if (g.length) scene.add(new THREE.Mesh(mergeGeometries(g), std({ color: 0x9c1f22, roughness: .5 }, { emit: 'totalEmissiveRadiance+=vec3(1.,.08,.05)*uCity*.25;' }))); }
