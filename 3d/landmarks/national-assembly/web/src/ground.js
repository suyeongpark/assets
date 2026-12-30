import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, WATER, ISLES, YW, pts, walk, bridgeHeights, inWater } from './geo.js';
import { std, U, POOL as LAMPLIT } from './look.js';
import { geo } from './day.js';
import { ridged, smooth, rng } from '../../../../shared/noise.js';
// 땅(잠실 롯데월드타워 페이지에서 가져와 고쳤다): 도로, 공원, 물을 그림 두 장(가까운 곳은 0.5m, 먼 곳은 4m)에 그려 두고 셰이더가 읽는다. 겹친 면이 없어 깜박이지 않는다
const NEAR = 1000, FAR = 8900;
// 여의서로 바깥의 한강공원. 지도에 공원으로 안 잡힌 곳을 잔디로 채운다
const RIVERSIDE = [[-420, 260], [-160, 300], [40, 270], [130, 190], [330, 0], [520, -250], [640, -380], [900, -300], [700, 200], [200, 700], [-200, 700]], CAMPUS = [[-240, 100], [-120, 260], [20, 262], [150, 130], [300, -30], [450, -290], [430, -345], [-330, -345]];
function map(E, S, near) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 2 / E, X = p => (p[0] + E) * k, Y = p => (E - p[1]) * k; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round';
  const line = (P, w, s) => { g.strokeStyle = s; g.lineWidth = Math.max(1, w * k); g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p), Y(p))); g.stroke(); }, fill = (P, s) => { g.fillStyle = s; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p), Y(p))); g.closePath(); g.fill(); };
  fill(RIVERSIDE, '#00ff00'); fill(CAMPUS, '#00ff00'); for (const p of G.parks) fill(pts(p, 1), p[0] === 1 ? '#008000' : '#00ff00');
  if (near) for (const b of G.near) { const P = pts(b, 2); line([...P, P[0]], 6, 'rgba(56,0,0,.9)'); }
  for (const P of WATER) fill(P, '#0000ff'); for (const P of ISLES) fill(P, '#00ff00');
  const R = G.roads.map(r => [r[0], r[1] / 10, pts(r, 3), r[2]]).filter(r => near ? r[2].some(p => Math.hypot(...p) < E * 1.5) : r[0] < 3 || Math.hypot(...r[2][0]) < 4200);
  if (near) for (const [lv, w, P] of R) if (lv < 3) line(P, w + 7, '#a00000');
  if (near) for (const [lv, w, P] of R) if (lv === 4) line(P, Math.max(3, w), '#a00000');
  for (const [lv, w, P] of R) if (lv < 4) line(P, near ? w + .4 : Math.max(w, lv < 2 ? 12 : 5), '#ff0000');
  g.globalCompositeOperation = 'source-over'; { const c2 = document.createElement('canvas'); c2.width = c2.height = S; const h = c2.getContext('2d'), f = (P, s) => { h.fillStyle = s; h.beginPath(); P.forEach((p, i) => h[i ? 'lineTo' : 'moveTo'](X(p), Y(p))); h.closePath(); h.fill(); }; for (const P of WATER) f(P, '#0000ff'); h.globalCompositeOperation = 'destination-out'; for (const P of ISLES) f(P, '#000'); g.drawImage(c2, 0, 0); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}
// 가로등이 노면에 떨어뜨리는 빛의 웅덩이. 가로등 자리가 정해진 뒤 lightPools로 그린다
const PS = 2048, pool = (() => { const c = document.createElement('canvas'); c.width = c.height = PS; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; })(), POOL = `float pl=max(abs(vW.x),abs(vW.z))<${NEAR - 4}.?texture2D(uPool,vec2(vW.x,-vW.z)/${NEAR * 2}.+.5).r:.35;`;
const withPool = m => { const was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.uniforms.uPool = { value: pool }; }; return m; };
export function lightPools(lamps) {
  const g = pool.image.getContext('2d'), k = PS / 2 / NEAR; g.fillStyle = '#000'; g.fillRect(0, 0, PS, PS); g.globalCompositeOperation = 'lighter';
  for (const [x, h, z] of lamps) { if (h < 4 || h > 12 || Math.max(Math.abs(x), Math.abs(z)) > NEAR) continue; const X = (x + NEAR) * k, Y = (z + NEAR) * k, r = (h > 6 ? 20 : 10) * k, q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, 'rgba(255,0,0,.85)'); q.addColorStop(.35, 'rgba(255,0,0,.45)'); q.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = q; g.fillRect(X - r, Y - r, r * 2, r * 2); }
  pool.needsUpdate = true;
}
export function buildGround(scene) {
  const near = map(NEAR, 4096, true), far = map(FAR, 4096, false);
  const m = std({ name: 'Land', roughness: .96, envMapIntensity: .8 }, { pars: 'uniform sampler2D uG0,uG1,uPool;\n' + LAMPLIT,
    albedo: `vec2 q=vec2(vW.x,-vW.z); float inN=step(max(abs(q.x),abs(q.y)),${NEAR - 4}.); vec3 mp=mix(texture2D(uG1,q/${FAR * 2}.+.5).rgb,texture2D(uG0,q/${NEAR * 2}.+.5).rgb,inN); if(max(abs(q.x),abs(q.y))>${FAR - 10}.) mp=vec3(0.); if(mp.b>.5) discard;
      float cd=distance(vW,cameraPosition), n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.045).g, det=exp(-cd*.004), n2=mix(.5,texture2D(uN,vW.xz*.6).b,exp(-cd*.012));
      float road=mix(smoothstep(.35,.8,mp.r),smoothstep(.72,.86,mp.r),inN), side=inN*smoothstep(.45,.55,mp.r)*(1.-road), apron=inN*smoothstep(.05,.2,mp.r)*(1.-smoothstep(.3,.5,mp.r)), grass=smoothstep(.3,.7,mp.g)*(1.-road)*(1.-side);
      vec2 tl=fract(vW.xz/1.2); float jt=1.-.22*det*max(step(.95,tl.x),step(.95,tl.y));
      vec3 base=mix(vec3(.20,.195,.18),vec3(.30,.285,.255),n0)*(.82+.3*n1); base=mix(base,vec3(.12,.15,.07),smoothstep(.62,.80,n1)*.5*(1.-inN)); base=mix(base,base*.72,apron);
      base=mix(base,vec3(.34,.32,.29)*(.85+.25*n1)*jt,side); vec3 gr=mix(vec3(.058,.090,.024),vec3(.120,.135,.045),n1*.6+.25*n2+.2*n0); gr=mix(gr,gr*vec3(1.5,1.,.55),uSeason.z*.7); vec2 rq=mat2(.8,.6,-.6,.8)*vW.xz; gr*=.62+.36*texture2D(uN,rq*.0117).g+.28*texture2D(uN,rq*.029+.3).b; gr=mix(gr,vec3(.30,.20,.12),step(.3,mp.g)*step(mp.g,.7)*.7*inN); base=mix(base,gr*(.75+.5*n2),grass);
      vec3 as=vec3(.058,.060,.064)*(.80+.25*n1+.25*n2*det); diffuseColor.rgb=mix(base,as,road);`,
    emit: POOL + `pl+=pool(vW)*.5; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.78,.52)*uLamp*pl*inN*1.8; float lv=road*(.55+.45*n0); totalEmissiveRadiance+=vec3(1.,.56,.24)*uCity*(lv*mix(.30,.026,inN)+side*.016+(1.-road)*(1.-grass)*.014+grass*.006*inN)*(1.-.5*smoothstep(3000.,7000.,cd));` });
  const was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.uniforms.uG0 = { value: near }; s.uniforms.uG1 = { value: far }; s.uniforms.uPool = { value: pool }; };
  const g = new THREE.Mesh(new THREE.CircleGeometry(17000, 96).rotateX(-Math.PI / 2), m); g.receiveShadow = true; g.position.y = -.12; scene.add(g);
  // 물가의 비탈
  const p = [], id = [];
  for (const [P, d, o, f] of [...WATER.map(P => [P, P.length > 300 ? 13 : 7, P.length > 300 ? 5 : 3, 1]), ...ISLES.map(P => [P, 12, 4, -1])]) {
    const n = P.length; let a = 0; for (let i = 0; i < n; i++) { const q = P[(i + 1) % n]; a += P[i][0] * q[1] - q[0] * P[i][1]; } const s = (a > 0 ? 1 : -1) * f, b0 = p.length / 3;
    for (let i = 0; i < n; i++) { const u = P[(i + n - 1) % n], w = P[(i + 1) % n], dx = w[0] - u[0], dy = w[1] - u[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * s, ny = dx / l * s; p.push(P[i][0] - nx * o, -.09, -(P[i][1] - ny * o), P[i][0] + nx * d, YW - 1, -(P[i][1] + ny * d)); }
    for (let i = 0; i < n; i++) { const a = b0 + i * 2, b = b0 + ((i + 1) % n) * 2; if (Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 2] - p[b * 3 + 2]) < 400) id.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bg.setIndex(id); bg.computeVertexNormals();
  scene.add(new THREE.Mesh(bg, std({ name: 'Bank', roughness: .95, side: THREE.DoubleSide }, { albedo: 'float n=texture2D(uN,vW.xz*.09).g, n2=texture2D(uN,vW.xz*.7+vW.y).r, n3=texture2D(uN,vW.xz*.31+vW.y*.4).b; diffuseColor.rgb=mix(vec3(.075,.105,.030),vec3(.13,.115,.05),n)*(.7+.6*n2); float ro=smoothstep(-2.2,-2.9,vW.y+n*.8); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.22,.20)*(.45+.9*n3),ro);', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.36)*uLamp*.10;' })));
  marks(scene); mountains(scene); return bridges(scene);
}
// 차선, 정지선, 횡단보도: 다른 큰길과 엇갈리는 곳에서는 끊는다
function marks(scene) {
  // 지도의 꺾인 선을 둥글린다. 양 끝은 그대로 둔다
  const ease = S => { const n = S.length, Q = S.map((s, i) => { const e = Math.min(3, i, n - 1 - i); let x = 0, y = 0; for (let k = -e; k <= e; k++) { x += S[i + k][0]; y += S[i + k][1]; } return [x / (2 * e + 1), y / (2 * e + 1), s[2], s[3], s[4]]; }); return Q.map((s, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l ? [s[0], s[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, s[4]] : s; }); };
  const R = G.roads.filter(r => r[0] < 3 && r[1] > 78).map(r => ({ w: r[1] / 10, two: r[2] > 1, S: ease(walk(pts(r, 3), 4)) })).filter(r => r.S.length > 4 && r.S.some(s => Math.hypot(s[0], s[1]) < 1150)), hash = new Map(), K = (x, y) => Math.floor(x / 12) * 8192 + Math.floor(y / 12);
  R.forEach((r, i) => r.S.forEach(s => { const k = K(s[0], s[1]); hash.has(k) ? hash.get(k).push([i, s]) : hash.set(k, [[i, s]]); }));
  const p = [], u = [], id = [], quad = (s0, s1, w0, w1, y, type, W, d0, d1) => { const b = p.length / 3; for (const [s, d] of [[s0, d0], [s1, d1]]) for (const o of [w0, w1]) { p.push(s[0] + s[3] * o, y, -(s[1] - s[2] * o)); u.push(o, d, W, type); } id.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); };
  R.forEach((r, i) => {
    const cut = r.S.map(s => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const [j, q] of hash.get(K(s[0] + a * 12, s[1] + b * 12)) || []) if (j !== i && Math.abs(s[2] * q[3] - s[3] * q[2]) > .5 && Math.hypot(s[0] - q[0], s[1] - q[1]) < R[j].w / 2 + 6) return true; return inWater(s[0], s[1]); });
    for (let k = 1; k < cut.length; k++) if (!cut[k - 1] && cut[k]) { for (let e = k; e < Math.min(cut.length, k + 9); e++) if (!cut[e] && cut.slice(e, e + 9).some(Boolean)) cut[e] = true; }
    for (let k = 0; k < r.S.length - 1; k++) { if (cut[k] || cut[k + 1]) continue; const s = r.S[k], e = r.S[k + 1], ends = k > 2 && cut[k - 1] || cut[k + 2]; if (ends && r.w > 9 && k > 1 && k < r.S.length - 3) quad(s, e, -r.w / 2, r.w / 2, -.05, 1, r.w, 0, 4); else quad(s, e, -r.w / 2, r.w / 2, -.05, r.two ? 2 : 0, r.w, s[4], e[4]);
      // 정지선: 건널목 1m 앞. 양방통행이면 들어가는 쪽(오른쪽) 절반만
      if (ends && r.w > 9 && k > 1 && k < r.S.length - 3) { const a = cut[k + 2], bar = (s0, s1, w0, w1) => quad(s0, s1, w0, w1, -.049, 3, r.w, 0, 4); if (a && !cut[k - 1]) bar(r.S[k - 1], s, r.two ? .2 : -r.w / 2 + .5, r.w / 2 - .5); else if (!a && r.two && !cut[k + 2]) bar(r.S[k + 2], e, -r.w / 2 + .5, -.2); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(u, 4)); g.setIndex(id); g.computeVertexNormals();
  const m = std({ name: 'Mark', roughness: .7, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 }, { vpars: 'attribute vec4 aM; varying vec4 vM;', vert: 'vM=aM;', pars: 'varying vec4 vM; uniform sampler2D uPool;',
    albedo: `float w=vM.z, x=vM.x+w*.5, fx=fwidth(x)+1e-4, L=(w-1.)/floor((w-1.)/3.2+.5), lx=(x-.5)/L, nl=abs(fract(lx+.5)-.5)*L, cd=distance(vW,cameraPosition); float edge=min(abs(x-.45),abs(x-w+.45)); float inner=step(.6,x)*step(x,w-.6)*step(.5,lx)*step(lx,(w-1.)/L-.5);
      float dash=smoothstep(.0,.3,abs(fract(vM.y/8.)-.5)*8.-1.7); float ln=inner*(1.-smoothstep(.07,.07+fx,nl))*(1.-dash)*min(1.,.14/fx), ed=(1.-smoothstep(.08,.08+fx,edge))*min(1.,.16/fx); float two=step(1.5,vM.w)*step(vM.w,2.5), mid=abs(x-w*.5); ln*=1.-two*step(mid,1.); float yl=step(x,w*.5)*(1.-two); vec3 c=mix(vec3(.80),mix(vec3(.80),vec3(.85,.52,.06),yl),step(.01,ed)); float a=max(ln,ed); float ct=two*(1.-smoothstep(.07,.07+fx,abs(mid-.16)))*min(1.,.14/fx); c=mix(c,vec3(.85,.52,.06),step(.01,ct)); a=max(a,ct);
      if(vM.w>2.5){ a=smoothstep(2.45,2.5,vM.y)*smoothstep(3.0,2.95,vM.y); c=vec3(.82); } else if(vM.w>.5&&vM.w<1.5){ float z=abs(fract(x/.95)-.5); float fz=fwidth(x/.95); a=mix(smoothstep(.26+fz,.26-fz,z),.5,smoothstep(.5,1.2,fz)); c=vec3(.82); } diffuseColor=vec4(c*(.75+.3*texture2D(uN,vW.xz*.5).r),a*.85*smoothstep(1500.,700.,cd));`,
    emit: POOL + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*uLamp*(.16+1.1*pl);' }); withPool(m);
  const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.renderOrder = 1; scene.add(q);
}
// 한강 다리: 상판과 교각, 난간. 서강대교에는 붉은 아치 한 쌍, 당산철교는 지도에 없어 자리만 어림했다
function bridges(scene) {
  const deck = [], idx = [], conc = [], red = [], lamps = [], O = [];
  for (const r of G.roads) {
    if (r[0] > 2 || r[1] < 75) continue; const S = walk(pts(r, 3), 10); if (S.length < 20 || !S.some(s => inWater(s[0], s[1]))) continue; const h = bridgeHeights(S, 10), w = r[1] / 20 + .5; let on = false;
    S.forEach((s, i) => { if (h[i] < .05) { on = false; return; } const k = deck.length / 3, y = h[i] - .06; for (const [o, d] of [[-w, 1], [-w, 0], [w, 0], [w, 1], [w, -2], [-w, -2]]) deck.push(s[0] + s[3] * o, y + d, -(s[1] - s[2] * o)); if (on) for (let e = 0; e < 6; e++) { const f = (e + 1) % 6; idx.push(k - 6 + e, k + e, k - 6 + f, k - 6 + f, k + e, k + f); } on = true; const wet = inWater(s[0], s[1]);
      if (i % 5 === 0 && h[i] > 3) conc.push(new THREE.BoxGeometry(2.4, y + (wet ? 7 : 1), w * 1.4).translate(0, (y - (wet ? 11 : 5)) / 2, 0).rotateY(Math.atan2(s[3], s[2])).translate(s[0], 0, -s[1])); if (i % 4 === 0) lamps.push([s[0] + s[3] * (w - .4), h[i] + 9, -(s[1] - s[2] * (w - .4))]); if (wet && s[0] > 600 && s[0] < 1500 && s[1] > -400 && s[1] < 400) O.push([...s, h[i]]); });
  }
  // 서강대교 아치
  if (O.length) { const xm = O.map(s => s[0]).sort((a, b) => a - b)[Math.floor(O.length * .46)], N = O.filter(s => Math.abs(s[0] - xm) < 25), x = N.reduce((a, s) => a + s[0], 0) / N.length, y = N.reduce((a, s) => a + s[1], 0) / N.length, an = Math.atan2(N[0][3] * Math.sign(N[0][2]), Math.abs(N[0][2])), P = g => g.rotateY(an).translate(x, 0, -y), Y = 10;
    for (const k of [-1, 1]) { const at = t => new THREE.Vector3((t - .5) * 150, Y + 1 + 30 * Math.sin(t * Math.PI), k * (13.5 - 4.5 * Math.sin(t * Math.PI))), c = new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => at(i / 16))); red.push(P(new THREE.TubeGeometry(c, 40, 1.3, 8))); for (let i = 1; i < 16; i++) { const v = at(i / 16); red.push(P(new THREE.CylinderGeometry(.13, .13, v.y - Y, 5).translate(v.x, (v.y + Y) / 2, v.z + k * 1.2))); } } for (let i = 4; i < 13; i += 2) { const t = i / 16, z = 13.5 - 4.5 * Math.sin(t * Math.PI), h = Y + 1 + 30 * Math.sin(t * Math.PI); red.push(P(new THREE.BoxGeometry(1.2, 1.2, z * 2).translate((t - .5) * 150, h, 0))); } }
  { const [ax, az] = geo(-900, 700), [bx, bz] = geo(-560, 1950), L = Math.hypot(bx - ax, bz - az), an = Math.atan2(bx - ax, bz - az), P = (g, s) => g.rotateY(an).translate(ax + (bx - ax) * s, 0, az + (bz - az) * s); conc.push(P(new THREE.BoxGeometry(11, 2.4, L).translate(0, 13, 0), .5)); for (let s = 25; s < L; s += 50) conc.push(P(new THREE.CylinderGeometry(2, 2.4, 19, 12).translate(0, 2.4, 0), s / L)); for (const k of [-1, 1]) for (let s = 0; s < L; s += 12) conc.push(P(new THREE.BoxGeometry(.25, 1.2, 11.6).translate(k * 5.4, 14.8, 0), s / L)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(deck, 3)); g.setIndex(idx); g.computeVertexNormals(); const q = m => (m.index ? m.toNonIndexed() : m);
  const D = new THREE.Mesh(g, std({ name: 'Deck', roughness: .9, side: THREE.DoubleSide }, { albedo: 'diffuseColor.rgb=mix(vec3(.42,.42,.40),vec3(.075,.077,.08),step(.7,abs(vN0.y)))*(.85+.3*texture2D(uN,vW.xz*.05).r);', emit: 'totalEmissiveRadiance+=vec3(1.,.60,.27)*uCity*.13;' })), C = new THREE.Mesh(mergeGeometries(conc.map(q)), std({ color: 0x8a8984, roughness: .9 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.4)*uCity*.12;' })), A = new THREE.Mesh(mergeGeometries(red.map(q)), std({ color: 0xa8281f, roughness: .5 }, { emit: 'totalEmissiveRadiance+=vec3(1.,.16,.08)*uCity*.42;' }));
  scene.add(D, C, A); return lamps;
}
// 먼 산줄기: 북쪽(북한산)이 높고 남쪽(관악산)이 그다음
function mountains(scene) {
  const A = 420, R = [7600, 8300, 9100, 10200, 12000, 14500, 18000], p = [], ix = [], n = R.length; for (let i = 0; i <= A; i++) for (const r of R) { const a = i / A * 6.28319, e = r * Math.cos(a), nn = r * Math.sin(a), [x, z] = geo(e, nn), up = .5 + .5 * Math.sin(a), k = Math.pow(up, 2.2) * .95 + .42 * Math.exp(-Math.pow((a - 4.95) / .35, 2)) + .10; p.push(x, -14 + smooth(7000, 12000, r) * k * (180 + 950 * ridged(e * .00026 + 3, nn * .00026 + 8, 5)), z); }
  for (let i = 0; i < A; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(3) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, std({ name: 'Far', roughness: 1, envMapIntensity: .5, side: THREE.DoubleSide }, { albedo: 'float l0=texture2D(uN,vW.xz*.0004).r, l1=texture2D(uN,vW.xz*.006+vW.y*.004).g; diffuseColor.rgb=mix(vec3(.018,.036,.014),vec3(.075,.078,.032),smoothstep(.3,.75,l0*.5+l1*.55));' })); m.frustumCulled = false; scene.add(m);
}
// 국회 뒤 운동장, 물가의 요트 계류장
export function grounds(scene) {
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), std({ name: 'Garden', roughness: .95 }, { albedo: 'vec2 f=vec2(vW.x+44.,vW.z+172.); float r=length(vec2(max(abs(f.x)-38.,0.),f.y)); vec3 c=r<31.?vec3(.05,.13,.035)*(.85+.3*step(.5,fract(f.x/11.)))*(.8+.4*texture2D(uN,vW.xz*.3).g):vec3(.26,.075,.045)*(.85+.3*texture2D(uN,vW.xz*.2).r); if(r>31.&&abs(fract((r-31.)/1.6)-.5)>.46) c=vec3(.5); if(abs(r-31.)<.3||(abs(f.x)<.12&&r<31.)||abs(length(f)-9.)<.12) c=vec3(.6); if(r>41.) discard; diffuseColor.rgb=c;' })); pit.rotation.x = -Math.PI / 2; pit.scale.set(164, 84, 1); pit.position.set(-44, -.04, -172); pit.receiveShadow = true; scene.add(pit);
  const hull = [], dark = [], r = rng(4), add = (L, g, a, x, z, y = 0) => L.push(g.rotateY(a).translate(x, YW + y, z)), a = .62;
  for (let j = 0; j < 3; j++) { const x0 = -28 + j * 26, z0 = -452 + j * 14; add(dark, new THREE.BoxGeometry(2.2, .35, 52), a, x0, z0, .35); for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, d = (Math.floor(i / 2) - 3.5) * 6.2, x = x0 + Math.sin(a) * d + Math.cos(a) * s * 5.6, z = z0 + Math.cos(a) * d - Math.sin(a) * s * 5.6; if (!inWater(x, -z) || r() < .2) continue; const l = 6.5 + r() * 3.5, h = new THREE.Shape([[-.5, -.16], [.18, -.16], [.5, 0], [.18, .16], [-.5, .16]].map(p => new THREE.Vector2(p[0] * l, p[1] * l * .95)));
      add(hull, new THREE.ExtrudeGeometry(h, { depth: 1.1, bevelEnabled: false }).rotateX(-Math.PI / 2), a + (s < 0 ? Math.PI : 0), x, z, .1); add(hull, new THREE.BoxGeometry(l * .36, .75, l * .19).translate(-.4, 1.5, 0), a + (s < 0 ? Math.PI : 0), x, z); add(dark, new THREE.BoxGeometry(l * .37, .28, l * .195).translate(-.4, 1.6, 0), a + (s < 0 ? Math.PI : 0), x, z); if (r() < .7) add(hull, new THREE.CylinderGeometry(.05, .07, 11, 6).translate(.4, 6.4, 0), a, x, z); } }
  for (const [L, c] of [[hull, 0xe4e5e1], [dark, 0x4a453d]]) scene.add(new THREE.Mesh(mergeGeometries(L.map(g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; })), std({ color: c, roughness: .45 }, { emit: 'totalEmissiveRadiance+=vec3(1.,.8,.55)*uCity*.05;' })));
}
