import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, fbm, smooth } from '../../../../shared/noise.js';
import { G, WEST, EAST, onLand, coastD, lineD, hill, roadD, inTown, resample, height } from './geo.js';
import { std } from './look.js';
import { FACES } from '../../../../shared/shader.js';
import { Trees } from '../../../../shared/trees.js';
import { keep, crowd, HILL } from './solid.js';
const o = new THREE.Object3D(), R = rng(21);
const strip = (rows, uvY) => { const n = rows[0].length, p = [], u = [], x = []; rows.forEach((r, k) => r.forEach((q, i) => { p.push(...q); u.push(i, uvY[k]); })); for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; x.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x); g.computeVertexNormals(); return g; };
export function buildLand(scene) {
  // 평지: 해안선 다각형을 3m 높이로 세운다
  const land = std({ name: 'Land', roughness: .95 }, {
    pars: `float town(vec2 p){ vec2 q=vec2(p.x,-p.y); vec2 a=max(vec2(-1600.,480.)-q,q-vec2(1000.,1460.)), b=max(vec2(780.,150.)-q,q-vec2(1330.,500.)); return smoothstep(30.,-10.,min(max(a.x,a.y),max(b.x,b.y))); }
    float edge(vec2 p){ vec2 n=floor(p), f=fract(p); vec2 mg,mr; float md=8.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j), o=vec2(h21(n+g),h21(n+g+57.)); vec2 r=g+o-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
      md=8.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j), o=vec2(h21(n+g),h21(n+g+57.)); vec2 r=g+o-f; if(dot(mr-r,mr-r)>1e-5) md=min(md,dot(.5*(mr+r),normalize(r-mr))); } return md; }`,
    albedo: `float n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.03).g; diffuseColor.rgb=mix(mix(vec3(.12),vec3(.24,.235,.21),n0),vec3(.055,.075,.035),smoothstep(.55,.75,n1)*.6); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.17,.166,.158),vec3(.235,.228,.215),texture2D(uN,vW.xz*.013).g)*(.82+.32*texture2D(uN,vW.xz*.41).r),town(vW.xz)); { float cd0=distance(vW,cameraPosition); vec2 sl=vW.xz*mat2(.985,.174,-.174,.985)/1.5, sf=abs(fract(sl)-.5); diffuseColor.rgb*=1.-town(vW.xz)*smoothstep(45.,14.,cd0)*(.34*smoothstep(.485,.497,max(sf.x,sf.y))+.10*(h21(floor(sl))-.5)); } if(vN0.y<.5) { vec2 bk=vec2((vW.x+vW.z)/2.4+.5*mod(floor(vW.y/.75),2.),vW.y/.75); float jn=smoothstep(.44,.49,max(abs(fract(bk.x)-.5),abs(fract(bk.y)-.5)))*smoothstep(90.,30.,distance(vW,cameraPosition)); diffuseColor.rgb=vec3(.25,.235,.21)*(.80+.3*h21(floor(bk))*smoothstep(120.,40.,distance(vW,cameraPosition)))*(1.-.4*jn)*mix(.38,1.,smoothstep(.25,1.5,vW.y+n1*.7)); } if(uFly>0.) diffuseColor.rgb*=1.+grain(vN0.y>.5?vW.xz:vec2(vW.x+vW.z,vW.y),distance(vW,cameraPosition))*1.1;`,
    emit: `float cd=distance(vW,cameraPosition); if(vN0.y>.5&&cd<9000.){ float e0=edge(vW.xz/95.), e1=edge(vW.xz/430.+9.), wd=.010+cd*4e-6; float st=smoothstep(wd*2.6,wd*.6,e0)*.35+smoothstep(wd,wd*.2,e1)*1.1; st=mix(st,.07,smoothstep(2500.,5000.,cd)); totalEmissiveRadiance+=vec3(1.,.55,.22)*st*uCity*(.35+n1*.8)*.7*(1.-town(vW.xz)); }` });
  for (const P of [WEST, EAST]) { const s = new THREE.Shape(P.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -3, 0); const m = new THREE.Mesh(g, land); m.receiveShadow = false; scene.add(m); }
  // 산: 해안선 안쪽에서만 솟는다. 잔굴곡은 노이즈, 숲은 셰이더로 칠한다
  const { nx, ny } = HILL, p = [], id = [], H = [], X = i => HILL.x + i * HILL.sx, Y = j => HILL.y + j * HILL.sy; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = X(i), y = Y(j); let h = -20; if (onLand(x, y)) { const b = hill(x, y); h = b > 12 ? b * smooth(0, 90, coastD(x, y)) * (1 + .22 * (fbm(x * .004 + 9, y * .004 + 3, 4) - .5)) - 16 : -14; } H.push(h); p.push(x, h, -y); } HILL.H = H;
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) { const a = i * ny + j, b = a + ny; if (Math.max(H[a], H[b], H[a + 1], H[b + 1]) > 0) id.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); if (g.attributes.normal.getY(id[0]) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  scene.add(new THREE.Mesh(g, std({ name: 'Hill', roughness: 1, envMapIntensity: .5 }, { albedo: `vec2 h2=mat2(.8,.6,-.6,.8)*vW.xz; float l0=texture2D(uN,vW.xz*.00037).r*.6+texture2D(uN,h2*.0013).g*.4, l1=texture2D(uN,h2*.0061+vW.y*.004).g*.5+texture2D(uN,vW.xz*.0173).b*.5, l2=texture2D(uN,vec2(h2.x-vW.y*.6,h2.y+vW.y*.8)*.053).b, cd=distance(vW,cameraPosition); float lf=l1*.5+mix(l2,.5,smoothstep(1500.,5000.,cd))*.5;
      diffuseColor.rgb=mix(mix(vec3(.022,.046,.014),vec3(.080,.092,.026),smoothstep(.35,.7,l0*.7+l1*.35)),vec3(.010,.020,.007),smoothstep(.62,.30,lf)*.75); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.18,.15)*(.6+l2*.7),smoothstep(.80,.55,vN0.y)*.8+smoothstep(14.,4.,vW.y)*.6);` })));
  // 해운대의 모래사장(멀리서만 보인다). 광안리는 shore.js가 만든다
  const sand = std({ name: 'Sand', roughness: 1, side: THREE.DoubleSide }, { vpars: 'varying vec2 vB;', vert: 'vB=uv;', pars: 'varying vec2 vB;',
    albedo: `float n=texture2D(uN,vW.xz*.05).r, n2=texture2D(uN,vW.xz*.9).g; float wave=.30+.075*sin(uT*.45+vB.x*.35)+.05*sin(uT*.27+vB.x*.9)+.05*(n-.5); float wet=smoothstep(wave+.18,wave+.02,vB.y); diffuseColor.rgb=vec3(.52,.42,.29)*(.80+.18*n+.16*n2)*mix(1.,.42,wet); float ft=texture2D(uN,vW.xz*.16+uT*.01).b; float foam=smoothstep(.05,.0,abs(vB.y-wave))*smoothstep(.3,.6,ft)+smoothstep(.02,.0,abs(vB.y-wave+.10))*smoothstep(.45,.7,ft)*.7; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85),clamp(foam,0.,1.));`,
    emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*uLamp*.34*smoothstep(.25,1.,vB.y);' });
  { const b = G.beachH, n = 90, s = resample(b.sea, n), l = resample(b.land, n), mix = (a, c, t, h) => a.map((q, i) => [q[0] + (c[i][0] - q[0]) * t, h, -(q[1] + (c[i][1] - q[1]) * t)]); const q = strip([mix(s, l, -.55, -1.4), mix(s, l, 0, .12), mix(s, l, .25, .9), mix(s, l, 1.02, 3.15)], [0, .3, .5, 1]); keep(q, 60); scene.add(new THREE.Mesh(q, sand)); }
}

// 마린시티의 큰 건물: 제니스(둥근 잎 세 장이 층지는 평면)와 아이파크(돛 모양 옆모습). 위치와 높이는 자료, 모양은 사진을 보고 단순화
const SIG = [[1964, -499, 300, 0], [1926, -397, 284, 0], [1853, -511, 268, 0], [1668, -271, 293, 1], [1777, -241, 273, 1], [1616, -353, 206, 1]];
function signature(scene) {
  const gs = [], tag = (g, h) => { const n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(n).fill(h), 1)); gs.push(g.index ? g.toNonIndexed() : g); };
  for (const [x, y, H, k] of SIG) {
    if (!k) for (let i = 0; i < 4; i++) { const a = i * 2.094 + .5, c = i === 3, r = c ? 19 : 18, h = c ? H : H * (.955 - i * .055), s = new THREE.Shape(); for (let j = 0; j <= 24; j++) { const t = j / 24 * Math.PI * 2, q = r / Math.pow(Math.pow(Math.abs(Math.cos(t)), 3.2) + Math.pow(Math.abs(Math.sin(t)), 3.2), 1 / 3.2) * .92; s[j ? 'lineTo' : 'moveTo'](q * Math.cos(t), q * Math.sin(t)); } const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).rotateY(a).translate(x + (c ? 0 : Math.cos(a) * 17), 2, -y + (c ? 0 : Math.sin(a) * 17)); tag(g, h + 2); }
    else for (const m of [-1, 1]) { const w = 42, h = m > 0 ? H : H * .84, s = new THREE.Shape(); s.moveTo(-w * .5, 0); s.lineTo(w * .5, 0); for (let j = 0; j <= 22; j++) { const t = j / 22; s.lineTo(w * .5 + 3.5 * Math.sin(t * 2.2) - w * .93 * Math.pow(t, 2.7), h * (.18 + .82 * t)); } s.lineTo(-w * .5, h * .97); const g = new THREE.ExtrudeGeometry(s, { depth: 27, bevelEnabled: false }).translate(m * 16, 2, -13).rotateY(.5 + (H % 7) * .35); g.translate(x, 0, -y); tag(g, h + 2); }
  }
  const all = mergeGeometries(gs); keep(all, 60); scene.add(new THREE.Mesh(all, std({ roughness: .20, metalness: .2, side: THREE.DoubleSide }, { vpars: 'attribute float aH; varying float vH;', vert: 'vH=aH;', pars: 'varying float vH;',
    albedo: `float along=dot(vW.xz,normalize(vec2(-vN0.z,vN0.x)+1e-4)); vec2 gu=vec2(along/2.6,vW.y/3.6), gf=fract(gu); float wall=step(abs(vN0.y),.5), fw=max(fwidth(gu.x),fwidth(gu.y)), fd=smoothstep(.45,1.1,fw); float win=step(.10,gf.x)*step(.24,gf.y); diffuseColor.rgb=mix(vec3(.26,.32,.37),mix(vec3(.030,.070,.11),vec3(.09,.16,.22),h21(floor(gu))*.6),mix(win,.72,fd)*wall); diffuseColor.rgb*=.85+.3*texture2D(uN,vec2(along*.004,vW.y*.0016)).r;`,
    emit: `float on=step(h21(floor(gu)+3.),uCity*.26); totalEmissiveRadiance+=mix(vec3(1.,.66,.34),vec3(.85,.92,1.),step(.6,h21(floor(gu/vec2(5.,1.)))))*wall*mix(win*on*1.4,uCity*.10*(.4+1.2*h21(floor(gu/3.))),fd); totalEmissiveRadiance+=vec3(.8,.9,1.)*wall*uCity*smoothstep(3.6,1.8,vH-vW.y)*.45;` })));
}
// 건물: 상자마다 창문 격자를 셰이더로 그린다
export function buildCity(scene) {
  const L = [], add = (x, y, w, d, h, a, k, base = 2) => L.push([x, y, w, d, h, a, k, base]);
  for (const [x, y, w, d, h, a] of G.tall) if (!inTown(x, y) && !SIG.some(s => Math.hypot(s[0] - x, s[1] - y) < 30)) add(x, y, Math.max(12, w * .86), Math.max(12, d * .86), h, a, h > 180 ? 2 + R() * .2 : h > 145 ? 1.2 + R() * .5 : R() * .9);
  signature(scene);
  G.lct.forEach(([x, y, h], i) => add(x, y, 58, 46, h, .6 + i * .25, 2.1));
  const T = G.tall, bh = [...G.beachH.land];
  for (let i = 0; i < 30000; i++) {
    const x = -5200 + R() * 10600, y = -3000 + R() * 8200; if (!onLand(x, y) || inTown(x, y)) continue; const hh = hill(x, y); if (hh > 46) continue; if (coastD(x, y) < 26 || roadD(x, y) < 36 || lineD(bh, x, y) < 60) continue; if (T.some(t => Math.abs(t[0] - x) < t[2] * .5 + 20 && Math.abs(t[1] - y) < t[3] * .5 + 22)) continue;
    const d = noise(x * .0019 + 31, y * .0019 + 4); let h = 9 - Math.log(R() * R() + 1e-5) * 6 * (.4 + 1.9 * d * d) + (R() < .07 && d > .42 ? 40 + R() * 70 : 0); const w = 12 + R() * 18 + (h > 70 ? 10 : 0); add(x, y, w, 10 + R() * 13, h, Math.round(noise(x * .0014, y * .0014 + 50) * 5) * .32, R(), Math.max(2, hh - 18));
  }
  const g = new THREE.BoxGeometry(1, 1, 1), at = new Float32Array(L.length * 4), m = new THREE.InstancedMesh(g, std({ roughness: .62, envMapIntensity: 1.45 }, {
    ...FACES,
    albedo: `vec2 cz=vR>=2.&&vR<3.?vec2(2.2,3.6):vec2(3.6,3.1); vec2 gu=vB.xy/cz, gf=fract(gu); float kd=floor(vR), q=fract(vR), wall=1.-step(.5,vB.z), cd=distance(vW,cameraPosition), fw=max(fwidth(gu.x),fwidth(gu.y)), fd=smoothstep(.45,1.1,fw); float win=step(.18,gf.x)*step(gf.x,.86)*step(.26,gf.y)*step(gf.y,.82)*wall;
      vec3 cw=mix(vec3(.26,.25,.24),vec3(.56,.54,.50),fract(q*13.7)); if(kd==2.) cw=vec3(.10,.17,.24); if(kd==1.) cw=vec3(.36,.40,.44); float glass=kd==2.?.9:.75; diffuseColor.rgb=mix(cw,kd==2.?vec3(.035,.075,.12):vec3(.05,.065,.08),mix(win*glass,wall*(kd==2.?.6:.26),fd)); if(uFly>0.&&wall<.5&&cd<120.){ vec2 jr=abs(fract(vW.xz*mat2(.94,.34,-.34,.94)/vec2(2.4,6.))-.5)*vec2(2.4,6.); diffuseColor.rgb*=1.+grain(vW.xz,cd)*1.5-.30*smoothstep(.03,.01,min(1.2-jr.x,3.-jr.y))*exp(-cd*.05); }`,
    emit: `float amt=uCity*(kd==2.?.24:.10+.42*pow(fract(q*7.3),1.6)); float on=step(h21(floor(gu)+floor(q*977.)),amt); totalEmissiveRadiance+=mix(vec3(1.,.62,.30),vec3(.80,.88,1.),step(.62,fract(q*31.7)))*mix(win*on*1.5,wall*amt*.34*(.3+1.4*h21(floor(gu/3.)+q*91.)),fd); totalEmissiveRadiance+=vec3(1.,.5,.2)*uCity*.16*exp(-max(vB.y,0.)*.16)*wall;
      if(kd==3.){ float shop=smoothstep(7.5,6.5,vB.y)*smoothstep(1.8,2.4,vB.y); vec3 nc=hue(q*5.3+floor(vB.x/6.)*.21); totalEmissiveRadiance+=mix(vec3(1.,.72,.42),nc,.55)*shop*wall*uCity*(.7+.7*h21(vec2(floor(vB.x/6.),floor(q*400.)))); float sg=step(.55,q)*smoothstep(aSy-1.,aSy-2.,vB.y)*smoothstep(aSy-6.,aSy-5.,vB.y); totalEmissiveRadiance+=nc*sg*wall*uCity*.9; }
      if(kd==2.) totalEmissiveRadiance+=vec3(.75,.85,1.)*wall*uCity*smoothstep(3.5,1.,abs(aSy-3.5-vB.y))*1.3; roughnessFactor=kd==2.?.22:roughnessFactor;`.replaceAll('aSy', 'vH') }), L.length);
  const mat = m.material, obc = mat.onBeforeCompile; mat.onBeforeCompile = s => { obc(s); s.vertexShader = s.vertexShader.replace('varying float vR;', 'varying float vR; varying float vH;').replace('vR=aS.w;', 'vR=aS.w; vH=aS.y;'); s.fragmentShader = s.fragmentShader.replace('varying float vR;', 'varying float vR; varying float vH;'); };
  L.forEach(([x, y, w, d, h, a, k, b], i) => { o.position.set(x, b + h / 2 - 2, -y); o.rotation.set(0, a, 0); o.scale.set(w, h + 4, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([w, h + 4, d, k], i * 4); }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); m.frustumCulled = false; scene.add(m); crowd(m, 200);
  return L;
}
// 이기대와 동백섬의 숲(공용 모듈 shared/trees.js)
export function buildWoods(scene, std, sun) {
  const F = [], r = rng(8); for (let i = 0; i < 14000 && F.length < 3800; i++) { const e = r() < .72, x = e ? -3300 + r() * 2100 : 1750 + r() * 750, y = e ? -2200 + r() * 2100 : -1330 + r() * 420; if (!onLand(x, y)) continue; const h = height(x, y); if (h < 6) continue; F.push({ kind: r() < .62 ? 'pine' : 'oak', at: [x, h - 2, -y], h: 8 + r() * 7 }); }
  return new Trees(scene, std, F, { sun, shade: 600 });
}
