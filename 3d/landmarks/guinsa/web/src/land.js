import * as THREE from 'three';
import { U, HEAD, std, P, mats, TEX } from './look.js';
import { S } from './day.js';
import { pack, M, soil, kindAt } from './site.js';
import { mountainSky, starDome } from '../../../../shared/sky.js';
import { Trees } from '../../../../shared/trees.js';
import { relief } from '../../../../shared/shader.js';
import { glow, setGlow, glowChanged } from '../../../../shared/glow.js';
import { rng } from '../../../../shared/noise.js';
const { A } = pack, TAU = Math.PI * 2;
export const { skyMat, envMat, sky } = mountainSky(U, HEAD); skyMat.depthTest = true;      // 맨 나중에 그려 산과 전각에 가려질 하늘은 셈하지 않는다
export const { dome, starPx, turn } = starDome(U, S, { ext: ['.0', '.22'], bright: ['3.2', '.26'] }); dome.traverse(o => { o.renderOrder = 10; });
// ── 땅. k: 1 찻길, 2 돌마당, 3 집터, 4 물길 바닥, 5 돌계단과 골목, 6 산길, 7 주차장, 0 산. 산은 가까이는 낙엽과 풀, 나무를 심지 않은 먼 곳은 숲의 지붕을 그린다
const GROUND = `{ float k=vK; vec3 n=normalize(vN0), col; vec2 w=vW.xz; float a=texture2D(uN,w*.021).r, b, c, e, dd=distance(vW,cameraPosition);
  if(k<.5){ vec2 fw=fwidth(w); float px=max(fw.x,fw.y), mr=smoothstep(.45,.10,px), nr=smoothstep(.10,.02,px)*smoothstep(60.,20.,dd); vec3 q0=mixN(w*.063), q1=vn(w*.52,.7)*.6+vn(w*1.27,2.1)*.4, q2=vec3(.5), q3=vec3(.5); if(mr>.01) q2=mix(q2,vn(w*3.1,1.2)*.58+vn(w*7.3,2.9)*.42,mr); if(nr>.01) q3=mix(q3,vn(w*17.,.4)*.55+vn(w*39.,1.8)*.45,nr); gQ=(q0-.5)*.45+(q1-.5)*.60+(q2-.5)*.95+(q3-.5)*.8; b=q1.g; c=q2.b; e=q3.r; gQ=(q0-.5)*.55+(q1-.5)*.65+(q2-.5)*.75*mr+(q3-.5)*.75*nr;
    float r=length((w-vec2(75.,-150.))*vec2(1.,.62)), far=smoothstep(215.,330.,r), sh=vS*(1.-far);
    // 흙, 풀, 낙엽, 이끼 낀 자리를 크기가 다른 얼룩으로 나눈다
    vec3 dirt=mix(vec3(.052,.037,.022),vec3(.125,.085,.048),q1.r*.6+q2.g*.5-.05), grass=mix(vec3(.018,.036,.009),vec3(.086,.112,.030),q2.r*.55+q3.g*.75-.15), moss=mix(vec3(.022,.034,.012),vec3(.060,.074,.022),q3.b);
    float g=smoothstep(.40,.62,q0.r*.55+q1.g*.50+(q2.r-.5)*.35+.05*uSea.y-sh*.16), m0=smoothstep(.55,.72,q0.b*.6+q1.r*.45); vec3 fl=mix(dirt,mix(grass,moss,m0),g*dot(uSea,vec4(.75,1.,.35,.08)));
    fl=mix(fl,mix(vec3(.17,.085,.032),vec3(.23,.060,.026),q2.g)*(.55+q3.r),uSea.z*smoothstep(.42,.66,q1.b*.55+q2.b*.45+sh*.12)*.75);
    // 가까이 보이는 낙엽과 풀잎: 칸마다 하나씩 방향이 다른 조각
    if(nr>.01) for(int i=0;i<3;i++){ float fi=float(i), ta=.7+fi*1.9; vec2 p=mat2(cos(ta),sin(ta),-sin(ta),cos(ta))*w*(5.2+2.3*fi)+fi*7.3, ip=floor(p); vec2 h=vec2(h21(ip+fi),h21(ip+31.+fi)); float an=h.x*6.283; vec2 d=p-ip-.5-(h-.5)*.4; d=vec2(d.x*cos(an)+d.y*sin(an),-d.x*sin(an)+d.y*cos(an)); float lf=smoothstep(1.,.75,length(d/vec2(.34,.15)))*step(h.y,.32+.40*sh+.3*uSea.z-.25*g); fl=mix(fl,mix(vec3(.10,.062,.030),mix(vec3(.22,.15,.080),vec3(.30,.10,.030),uSea.z*h.x),h.x)*(.7+.6*h.y),lf*nr*.8); gQ.xz+=(h-.5)*lf*nr*.8; }
    fl=mix(fl,mix(vec3(.085,.082,.074),vec3(.20,.19,.17),q2.r)*(.6+.8*q3.b),smoothstep(.66,.46,n.y+(q1.r-.5)*.35)*.85); fl*=(.62+.76*q3.g)*mix(1.,.50,sh);
    // 숲의 지붕: 나무 하나하나의 둥근 밝기와 사이의 그늘, 철마다의 빛깔
    if(far<.004) col=fl; else { float big=texture2D(uN,w*.0013).r, mid=texture2D(uN,w*.0061+.3).g; vec2 q=w/8.5; vec2 iq=floor(q); float best=9.; float id=0.; vec2 off; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 h=vec2(h21(iq+vec2(x,y)),h21(iq+vec2(x,y)+71.)); vec2 d=vec2(x,y)+h-fract(q); float l=dot(d,d); if(l<best){ best=l; id=h21(iq+vec2(x,y)+13.); off=d; } }
    float pine=smoothstep(.50,.60,big*.55+mid*.45+(id-.5)*.35), near=smoothstep(1400.,300.,distance(vW,cameraPosition)); float dome=mix(.62,1.25-best*1.15,near*.9);
    vec3 pinec=vec3(.024,.050,.026), sp=mix(vec3(.105,.150,.040),vec3(.16,.19,.075),id), su=mix(vec3(.030,.078,.020),vec3(.062,.115,.030),id), au=id<.35?vec3(.30,.13,.022):id<.62?vec3(.26,.055,.020):id<.85?vec3(.26,.19,.040):vec3(.09,.10,.025), wi=mix(vec3(.105,.085,.070),vec3(.15,.125,.105),id); vec3 cn=mix(sp*uSea.x+su*uSea.y+au*uSea.z+wi*uSea.w,pinec*(.8+.5*id),pine); cn*=dome*(.75+.5*big); if(id>.965) cn=mix(cn,vec3(.42,.32,.34),uSea.x*.8);
    col=mix(fl,cn,far); vCan=far; float sn=uSnow*far*(1.-pine*.62)*smoothstep(.30,.65,n.y+b*.3)*.70; col=mix(col,vec3(.62,.67,.74),sn); } }
  else { b=texture2D(uN,w*.23).g; c=texture2D(uN,w*.9).b; e=texture2D(uN,w*3.1).r;
  if(k<1.5){ col=vec3(.155,.153,.148)*(.80+.28*b)*(.90+.2*e); col*=1.-.25*smoothstep(.62,.78,a); }
  else if(k<2.5){ vec2 t=w/vec2(1.2,.6); t.x+=step(1.,mod(t.y,2.))*.5; vec2 f=abs(fract(t)-.5), px=fwidth(t); float j=max(smoothstep(.5-.012-px.x,.5-.004,f.x),smoothstep(.5-.022-px.y,.5-.008,f.y))*smoothstep(.6,.1,max(px.x,px.y)); col=vec3(.36,.352,.33)*(.86+.22*h21(floor(t)))*(.86+.2*b); col=mix(col,vec3(.16,.155,.14),j*.8); }
  else if(k<3.5) col=vec3(.34,.335,.32)*(.8+.35*b);
  else if(k<4.5) col=mix(vec3(.10,.095,.080),vec3(.20,.19,.165),c)*(.7+.5*e);
  else if(k<5.5){ vec2 t=w/1.05; t+=.18*vec2(b,c); vec2 f=abs(fract(t)-.5); float j=smoothstep(.44,.49,max(f.x,f.y)); col=vec3(.37,.36,.335)*(.75+.4*h21(floor(t)))*(.85+.25*e); col=mix(col,vec3(.10,.10,.075),j*.75); }
  else if(k<6.5) col=mix(vec3(.20,.145,.085),vec3(.28,.215,.14),c)*(.75+.5*b);
  else { col=vec3(.105,.106,.11)*(.82+.3*b)*(.9+.2*e); vec2 u=vec2(w.x*.978+w.y*.21,-w.x*.21+w.y*.978); vec2 o=u-vec2(-20.8,-532.); float s=2.65; if(abs(o.y)<30.&&(abs(o.x-3.2)<2.6)) col=mix(col,vec3(.62),smoothstep(.07+fwidth(o.y),.05,abs(fract(o.y/s)-.5)*s)*.8); } }
  diffuseColor.rgb=col; }`;
export function buildLand(scene) {
  const p = A('land|p'), n = A('land|n'), g = new THREE.BufferGeometry(), q = new Float32Array(p.length), w = new Int8Array(p.length / 3 * 4); for (let i = 0, j = 0; i < p.length; i += 3, j += 4) { q[i] = p[i]; q[i + 1] = p[i + 2]; q[i + 2] = -p[i + 1]; w[j] = n[i]; w[j + 1] = n[i + 2]; w[j + 2] = -n[i + 1]; }
  g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(w, 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(A('land|k')), 1)); g.setAttribute('aS', new THREE.BufferAttribute(new Uint8Array(p.length / 3), 1, true)); g.setIndex(new THREE.BufferAttribute(A('land|i'), 1));
  const m = new THREE.Mesh(g, std({ roughness: .95 }, { vpars: 'attribute float aK,aS; varying float vK,vS;', vert: 'vK=aK; vS=aS;', pars: `varying float vK,vS; float vCan=0.;
vec3 gQ=vec3(0.);
// 되풀이가 눈에 띄지 않게, 방향과 크기가 다른 두 무늬를 얼룩마다 바꿔 쓴다
vec3 mixN(vec2 p){ return mix(texture2D(uN,mat2(.80,.60,-.60,.80)*p).rgb,texture2D(uN,mat2(.36,-.93,.93,.36)*p*.71+.4).gbr,smoothstep(.38,.62,texture2D(uN,p*.083+.2).b)); }
vec3 h3(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec3 vn(vec2 p, float r){ p=mat2(cos(r),sin(r),-sin(r),cos(r))*p; vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(h3(i),h3(i+vec2(1.,0.)),f.x),mix(h3(i+vec2(0.,1.)),h3(i+1.),f.x),f.y); }`, albedo: GROUND, rough: 'if(vK>.5&&vK<1.5||vK>6.5) roughnessFactor=.82;', bump: 'if(vK<.5) normal=normalize(normal+mat3(viewMatrix)*gQ*.95);' })); m.material.name = 'Land'; m.receiveShadow = true; m.renderOrder = 2; m.castShadow = false; m.matrixAutoUpdate = false; scene.add(m); return m;
}
// ── 계곡물: 바위 사이로 비탈을 타고 흐르는 띠. 겨울에는 가장자리부터 언다
export function buildWater(scene) {
  for (const [k, wid] of [['stream', 4.2], ['stream2', 4.8]]) {
    const L = M.path[k], n = L.length, C = 9, p = [], uv = [], ix = []; let s = 0;
    for (let i = 0; i < n; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d; if (i) s += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); for (let j = 0; j < C; j++) { const t = (j / (C - 1) - .5) * wid; p.push(L[i][0] + nx * t, L[i][2] + .20 - .05 * Math.abs(t), -(L[i][1] + ny * t)); uv.push(t, s); if (i && j) { const e = i * C + j; ix.push(e - C - 1, e - 1, e - C, e - C, e - 1, e); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
    const down = L[0][2] > L[n - 1][2] ? 1 : -1;
    const WAVE = `vec2 q=vF; float sp=uT*${(down * 1.5).toFixed(2)}*(1.-.75*uSea.w); float st=floor(q.y/2.6), fr=fract(q.y/2.6); float a=texture2D(uN,vec2(q.x*.16,(q.y-sp)*.07)).r, b=texture2D(uN,vec2(q.x*.42+.3,(q.y-sp*1.5)*.15)).g, c=texture2D(uN,vec2(q.x*1.3,(q.y-sp*2.1)*.42)).b; float fall=smoothstep(.62,1.,${down > 0 ? 'fr' : '1.-fr'}+(a-.5)*.7)*.8;`;
    const m = new THREE.Mesh(g, std({ roughness: .12, metalness: 0 }, { snow: false, vpars: 'varying vec2 vF;', vert: 'vF=uv;', pars: 'varying vec2 vF;', albedo: `${WAVE} float foam=clamp(smoothstep(.56,.80,b*.55+c*.45+fall*.42),0.,1.); float ice=uSea.w*smoothstep(.2,1.4,abs(q.x)+(a-.5)*2.); diffuseColor.rgb=mix(mix(vec3(.022,.050,.040),vec3(.07,.115,.085),a),vec3(.74,.80,.82),foam*(1.-ice)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.74,.80)*(.8+.3*c),ice*.85);`, rough: 'roughnessFactor=mix(.10,.8,smoothstep(.2,.5,diffuseColor.r));', bump: relief(`${WAVE} hg=(b*.6+c*.25)*.16+fall*.10;`) })); m.material.name = 'Water'; m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
  }
}
// 숲 그늘: 나무가 덮은 정도를 땅의 꼭짓점마다 적어, 나무 사이의 바닥을 어둡게 하고 낙엽을 늘린다
export function shadeLand(land, list) {
  const n = 400, s = 4, x0 = -700, z0 = -1000, G = new Float32Array(n * n), p = land.geometry.attributes.position, a = land.geometry.attributes.aS;
  for (const { kind, at, h } of list) { const r = h * (kind === 'pine' ? .30 : .38) + 1.2, i0 = (at[0] - x0) / s, j0 = (at[2] - z0) / s, q = r / s; for (let j = Math.max(0, Math.floor(j0 - q)); j <= Math.min(n - 1, j0 + q); j++) for (let i = Math.max(0, Math.floor(i0 - q)); i <= Math.min(n - 1, i0 + q); i++) G[j * n + i] += Math.max(0, 1.1 - Math.hypot(i - i0, j - j0) / q) * (h < 3 ? .3 : .8); }
  for (let v = 0; v < p.count; v++) { const x = (p.getX(v) - x0) / s, z = (p.getZ(v) - z0) / s, i = Math.floor(x), j = Math.floor(z); if (i < 0 || j < 0 || i > n - 2 || j > n - 2) continue; const u = x - i, w = z - j, g = (i, j) => G[j * n + i]; a.setX(v, Math.min(1, (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w)); }
  a.needsUpdate = true;
}
// ── 숲
// lines: 시점마다 카메라에서 바라볼 곳까지의 선분. 그 앞을 막는 나무는 심지 않는다
export function buildTrees(scene, sun, lines, o = {}) {
  const k = A('trees|k'), p = A('trees|p'), L = [], R = rng(17); const shut = (x, y, z, h) => lines.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = Math.max(-.04, Math.min(.8, ((x - a[0]) * dx + (y - a[1]) * dy) / q)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < h * .34 + 1.2 && z + h > a[2] + (b[2] - a[2]) * t - 2.4; });
  for (let i = 0; i < k.length; i++) if (!shut(p[i * 4] / 20, p[i * 4 + 1] / 20, p[i * 4 + 2] / 20, p[i * 4 + 3] / 20)) L.push({ kind: M.trees[k[i]], at: [p[i * 4] / 20, p[i * 4 + 2] / 20, -p[i * 4 + 1] / 20], h: p[i * 4 + 3] / 20, tint: (v => [v * (.92 + .16 * R()), v, v * (.85 + .2 * R())])(.72 + .34 * R()) });
  const T = new Trees(scene, (a, b) => std(a, { ...b, snow: false }), L, { sun, season: '여름', ...o }); T.root.traverse(m => { m.renderOrder = 3; });
  return T;
}
// ── 꽃: 길섶의 수국과 축대를 타고 내린 능소화. 6월에만 핀다
export function buildFlowers(scene) {
  const f = A('flowers'), n = f.length / 4, R = rng(4), o = new THREE.Object3D(), root = new THREE.Group(); scene.add(root);
  const quads = (list) => { const p = [], nn = [], c = [], ix = []; for (const [x, y, z, s, col, kind] of list) { const a = R() * TAU, b = (R() - .5) * 1.2, u = [Math.cos(a), 0, Math.sin(a)], v = [-Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)], i = p.length / 3; for (const [h, k] of [[-1, 0], [0, -.55], [1, 0], [0, .9]]) { p.push(x + (u[0] * h + v[0] * k) * s, y + (u[1] * h + v[1] * k) * s, z + (u[2] * h + v[2] * k) * s); nn.push(x * .6, y * .6 + .5, z * .6); c.push(...col, kind); } ix.push(i, i + 1, i + 2, i, i + 2, i + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix); return g; };
  const LEAF = [.035, .095, .022], paint = (extra = '') => std({ side: THREE.DoubleSide, roughness: .85 }, { vpars: 'attribute vec4 aP; varying vec4 vP;', vert: 'vP=aP;', pars: 'varying vec4 vP;', albedo: `if(vP.w>.5&&uSea.y<.3) discard; diffuseColor.rgb=vP.rgb*(.75+.5*fract(vI*7.)); if(vP.w<.5){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.12,.03),uSea.z*.7+uSea.w*.6); if(uSea.w>.5&&h21(floor(vW.xz*14.))<.55) discard; } ${extra}` });
  const heads = [[.16, .24, .72], [.34, .20, .62], [.62, .22, .46], [.62, .66, .74]];
  heads.forEach((c, h) => { const L = []; for (let i = 0; i < 300; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .66; L.push([Math.cos(a) * r, .06 + (.35 + .65 * R()) * .72 * (1 - r * r * 1.3), Math.sin(a) * r, .066, LEAF.map(v => v * (.7 + R() * .9)), 0]); } for (let q = 0; q < 11; q++) { const a = q * 2.4, r = .10 + .055 * q, cx = Math.cos(a) * r * .95, cz = Math.sin(a) * r * .95, cy = .86 - r * r * .75; for (let i = 0; i < 26; i++) { const t = R() * TAU, y = R() * 1.5 - .5, s = Math.sqrt(Math.max(0, 1 - y * y)); L.push([cx + Math.cos(t) * s * .125, cy + y * .10, cz + Math.sin(t) * s * .125, .034, c.map(v => v * (.75 + R() * .5)), 1]); } }
    const g = quads(L), at = []; for (let i = h; i < n; i += 4) at.push(i); const m = new THREE.InstancedMesh(g, paint(), at.length); at.forEach((i, j) => { o.position.set(f[i * 4], f[i * 4 + 2] - .05, -f[i * 4 + 1]); o.rotation.set(0, R() * 6, 0); o.scale.setScalar(f[i * 4 + 3] * 1.15); o.updateMatrix(); m.setMatrixAt(j, o.matrix); }); m.castShadow = m.receiveShadow = true; root.add(m); });
  // 능소화: 담장 위에서 늘어진 덩굴
  const L = []; for (let i = 0; i < 520; i++) { const x = (R() - .5) * 2.9, y = .12 - R() * 1.9 * (1 - Math.abs(x) * .30) * (.6 + .4 * Math.sin(x * 5)), z = .08 + R() * .18; L.push([x, y, z, .062, LEAF.map(v => v * (.8 + R())), 0]); } for (let i = 0; i < 78; i++) { const x = (R() - .5) * 2.4, y = -.05 - R() * 1.6 * (1 - Math.abs(x) * .3); L.push([x, y, .27 + R() * .06, .055, [.90, .22 + R() * .16, .035], 1]); }
  const spots = []; for (const k of ['lane', 'up1', 'road']) { const q = M.path[k]; for (let i = 2; i < q.length - 2; i += k === 'road' ? 5 : 2) { const a = q[i], b = q[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; for (const s of [-1, 1]) if (Math.hypot(a[0] - 171.5, a[1] - 236.5) > 13) for (let w = 1.5; w < 6; w += .5) { const x = a[0] + u[0] * s * w, y = a[1] + u[1] * s * w, h = soil(x + u[0] * s * 1.2, y + u[1] * s * 1.2) - a[2]; if (h > 1.3 && h < 4.5) { spots.push([x + u[0] * s * .15, a[2] + h + .25, y + u[1] * s * .15, Math.atan2(-u[0] * s, u[1] * s)]); break; } } } }
  const m = new THREE.InstancedMesh(quads(L), paint(), Math.max(1, spots.length)); spots.forEach(([x, h, y, a], i) => { o.position.set(x, h, -y); o.rotation.set(0, a, 0); o.scale.setScalar(.9 + R() * .4); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.receiveShadow = true; root.add(m); root.userData.vines = spots.length; return root;
}
// ── 연등: 길과 마당 위의 줄에 매단다
export function buildLotus(scene) {
  const root = new THREE.Group(), R = rng(6), at = [], rope = [], pole = []; root.visible = false; scene.add(root);
  const line = (a, b, sag, st) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(d / st)); let p = null; for (let i = 0; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)]; if (p) rope.push(...p, ...q); p = q; if (i < n || n < 3) at.push([q[0], q[1], q[2] - .34, at.length]); } };
  for (const [k, w, st] of [['road', 3.75, 5], ['low', 3.75, 6], ['gatewalk', 2.1, 3], ['lane', 2.1, 3]]) { const q = M.path[k]; for (const s of [-1, 1]) { let p = null; for (let i = 1; i < q.length - 1; i += st) { const a = q[i - 1], b = q[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), x = q[i][0] - (b[1] - a[1]) / d * w * s, y = q[i][1] + (b[0] - a[0]) / d * w * s, h = q[i][2]; if (k === 'road' && Math.hypot(x - 171.5, y - 236.5) < 10) { p = null; continue; } const c = [x, y, h + 3.5]; pole.push([x, y, h, 3.5]); if (p) line(p, c, .22, .95); p = c; } } }
  // 대조사전으로 나아가는 길 양옆
  { const [hx, hy] = [-107.5, -231.5], u = [Math.sin(1.1694), Math.cos(1.1694)], q = (v, w) => [hx + u[0] * v - u[1] * w, hy + u[1] * v + u[0] * w]; for (const w of [-15, -12.4, -9.8, 9.8, 12.4, 15]) { const a = q(17, w), b = q(33, w), c = q(49, w); line([...a, 120.6], [...b, 120.6], .3, 1.15); line([...b, 120.6], [...c, 120.6], .3, 1.15); if (Math.abs(w) !== 12.4) for (const e of [a, b, c]) pole.push([...e, 116, 4.6]); } }
  for (let i = 0; i < 6; i++) line([24 + i * 4, -12 - i * .6, 61.9], [38 + i * 2.6, 8 - i * 3.4, 61.9], .3, 1.1);
  const pts = []; for (let i = 0; i <= 6; i++) { const a = -1.3 + i / 6 * 2.6; pts.push(new THREE.Vector2(.27 * Math.cos(a), .23 * Math.sin(a))); } const g = new THREE.LatheGeometry(pts, 10), m = new THREE.InstancedMesh(g, std({ roughness: .75, side: THREE.DoubleSide }, { snow: false, vpars: 'varying vec3 vL;', vert: 'vL=position;', pars: 'varying vec3 vL;', albedo: 'diffuseColor.rgb*=.82+.18*cos(atan(vL.z,vL.x)*24.);', emit: 'totalEmissiveRadiance+=(diffuseColor.rgb*1.05+vec3(.18,.07,.02)*smoothstep(.2,-.2,vL.y))*uLamp*(.94+.06*sin(uT*2.+vI*40.))+diffuseColor.rgb*uSunCol*.08;' }), at.length), o = new THREE.Object3D(), c = new THREE.Color(), CC = [[1, .10, .28], [1, .60, .06], [.10, .60, .18], [.07, .24, .88], [1, .08, .04]];
  at.forEach(([x, y, z], i) => { o.position.set(x, z, -y); o.rotation.y = R() * 6; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setRGB(...CC[i % 5], THREE.LinearSRGBColorSpace)); }); m.computeBoundingSphere(); root.add(m);
  const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .045, 1, 6).translate(0, .5, 0), std({ color: 0x68705f, roughness: .7 }), pole.length); pole.forEach(([x, y, z, h], i) => { o.position.set(x, z, -y); o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); }); root.add(pm);
  const lg = new THREE.BufferGeometry(); const rp = []; for (let i = 0; i < rope.length; i += 3) rp.push(rope[i], rope[i + 2], -rope[i + 1]); lg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); root.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2620 }))); // 멀리서도 줄지어 보이게 빛점을 겹친다
  const gl = glow(Math.ceil(at.length / 2), { uniforms: U, head: HEAD, min: '1.6', max: '7.', dim: '.5', ramp: '.0', fade: ['2600.', '1.4'], light: 'vec3 c=aC.rgb*uLamp*smoothstep(35.,150.,d);' }); for (let i = 0; i < at.length; i += 2) setGlow(gl, i / 2, at[i][0], at[i][2], -at[i][1], .42, ...CC[i % 5].map(v => v * 1.1 + .12)); glowChanged(gl); gl.frustumCulled = false; root.add(gl); return root;
}
// 길가 등의 빛점
export function buildLamps(scene) { const L = M.lamps, g = glow(L.length, { uniforms: U, head: HEAD, min: '2.', max: '26.', dim: '.45', ramp: '.0', fade: ['3000.', '1.4'] }); L.forEach(([x, y, z], i) => setGlow(g, i, x, z + 3.75, -y, .8, 1.5, .92, .44)); glowChanged(g); g.frustumCulled = false; scene.add(g); return g; }
