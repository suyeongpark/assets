import * as THREE from 'three';
import { std, kit, LINES } from './look.js';
import { Path } from './path.js';
import G from './geo.json';
// 다리의 상판: 아스팔트와 차선, 연석, 보도, 난간, 중앙분리대, 가로등, 선로. 자리와 단면은 hangang.py가 정한 값(geo.json)을 그대로 쓴다
// 차선은 텍스처 없이 상판 좌표(s: 다리 방향, y: 가로, 미터)에서 셰이더로 그린다. 선이 한 화소보다 가늘어지면 덮는 넓이만큼만 옅게 칠해 어른거리지 않는다
export const SP = .35, PATH = {}; for (const b of G.bridges) PATH[b.n] = new Path(b.p, 0, true);
// 가로등 자리: 좁은 다리는 어긋나게, 넓은 다리는 양쪽에 마주 세운다. sg: 어느 쪽인가
export function lampSpots() { const o = [], q = {}; G.bridges.forEach((b, bi) => { if (!b.lamp || b.rail) return; const p = PATH[b.n], d = b.dk.filter(d => !d.rail), c0 = d[0].c[0], c1 = d.at(-1).c[1], both = b.lay.n[0] > 2; for (let s = .2, i = 0; s < p.L - .05; s += SP, i++) for (const sg of [-1, 1]) { if (!both && i % 2 === (sg > 0 ? 1 : 0)) continue; p.at(s, q); const y = sg > 0 ? c1 + .0022 : c0 - .0022; o.push({ bi, x: q.x + q.dy * y, y: q.y - q.dx * y, z: q.z, ix: -q.dy * sg, iy: q.dx * sg, c: b.lamp }); } }); return o; }
export const SHAPES = [];      // 상판의 도형 모두(난간까지). 새가 되어 날 때 부딪힐 모양으로 쓴다(solid.js)
const near = [];      // 돌려주는 값: batch로 묶을 불투명한 부재. 노면은 물에 비치지 않게 1번 층에 둔다
export function buildDecks(scene, hidden) {
  const solid = [], road = kit('deck', { name: 'Road Deck', roughness: .93, envMapIntensity: .75 }, {
    vpars: 'attribute vec4 aR,aL,aK; attribute vec3 aB; varying vec2 vR; varying vec4 vL4,vK; varying vec3 vB;', vert: 'vR=aR.xy; vL4=aL; vK=aK; vB=aB;', pars: 'varying vec2 vR; varying vec4 vL4,vK; varying vec3 vB;' + LINES,
    // vL4: 안쪽 끝, 차로 폭, 차로 수(남, 북). vK: 가운데 꼴(1 겹노란선), 고속도로인가, 신축이음 간격, 종류(0 도로, 1 선로)
    albedo: `float s=vR.x, y=vR.y, Y=abs(y), fs=max(fwidth(s),1e-5), fy=max(fwidth(y),1e-5), cd=distance(vW,cameraPosition), mark=0., yel=0.; vec3 pool=vec3(0.);
      if(vK.w<.5){
        float n=y>0.?vL4.z:vL4.w, yi=vL4.x, lw=vL4.y, k=floor((Y-yi)/lw+.5), u=(Y-yi)/lw, wob=texture2D(uN,vec2(s*.006,y*.05)).r, spk=texture2D(uN,vec2(s,y)*.11).g, pat=texture2D(uN,vec2(s*.0021,floor(u)*.37+step(0.,y)*.5)).b;
        vec3 a=vec3(.050,.049,.050)*(.86+.22*wob+.18*spk); a*=mix(1.,.80+.34*smoothstep(.35,.62,pat),.75);                                   // 다시 깐 자리마다 조금씩 다른 아스팔트
        float tr=abs(abs(fract(u)-.5)-.25)*lw, in_=step(0.,u)*step(u,n); a*=1.+in_*(.10*smoothstep(.55,.10,tr)-.05*smoothstep(.35,.0,abs(fract(u)-.5)*lw));   // 바퀴 자국은 밝게, 차로 가운데는 기름때로 어둡게
        float dash=vK.y>.5?dashA(s,20.,.40,fs):dashA(s,8.,.375,fs); if(k>.5&&k<n-.5) mark=max(mark,lineA(Y,yi+k*lw,.15,fy)*dash);
        mark=max(mark,lineA(Y,yi+n*lw+.12,.15,fy)); if(vK.x>.5) yel=max(lineA(Y,.18,.13,fy),0.); else yel=lineA(Y,yi-.12,.15,fy);
        float j=dashA(s+vK.z*.5-.2,vK.z,.4/vK.z,fs), j2=dashA(s+vK.z*.5-.32,vK.z,.16/vK.z,fs); mark*=.90-.25*smoothstep(.45,.75,spk);
        diffuseColor.rgb=mix(mix(mix(a,vec3(.30,.30,.29),j*.8),vec3(.02),j2*.9),mix(vec3(.74,.74,.71),vec3(.80,.47,.04),step(mark,yel)),max(mark,yel)*(1.-j));
      } else {   // 자갈 도상, 침목(0.6m 간격), 레일
        float t=min(abs(y-vL4.x),abs(y-vL4.y)), sl=dashA(s,.62,.40,fs), g=texture2D(uN,vec2(s,y)*.9).r, z=clamp((1.30-t)/fy+.5,0.,1.); diffuseColor.rgb=mix(vec3(.150,.135,.115)*(.6+.8*mix(g,.5,smoothstep(.2,1.5,fs))),mix(vec3(.10,.09,.08),vec3(.30,.285,.26),sl),z);
        float r=lineA(t,.7175,.075,fy); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.37,.32),max(r,lineA(t,.7175,.30,fy)*.35)); }`,
    emit: `if(vK.w<.5){ float q=abs(fract((s-20.)/${(SP * 100).toFixed(1)}+.5)-.5)*${(SP * 100).toFixed(1)}; q=mix(exp(-q*q/110.),.52,smoothstep(4.,14.,fs)); totalEmissiveRadiance+=diffuseColor.rgb*vB*uLamp*(.55+1.9*q); } else totalEmissiveRadiance+=diffuseColor.rgb*vec3(.6,.6,.7)*uLamp*.35; totalEmissiveRadiance+=diffuseColor.rgb*vec3(.5,.55,.8)*.14*uNight;` });
  // 난간벽, 보도, 거더. aT: 0 콘크리트, 1 보도, 2 거더, 3 난간 손잡이
  const body = kit('deck', { name: 'Building Bridge', roughness: .78, envMapIntensity: .85 }, {
    vpars: 'attribute vec4 aR; attribute vec3 aC,aG,aB; varying vec3 vQ,vC,vG,vB;', vert: 'vQ=aR.xyz; vC=aC; vG=aG; vB=aB;', pars: 'varying vec3 vQ,vC,vG,vB;' + LINES,
    albedo: `float s=vQ.x, h=vQ.y, T=vQ.z, fs=max(fwidth(s),1e-5), nn=texture2D(uN,vec2(s*.03,h*.09+T*.3)).r; vec3 a=vC; if(T<.5) a*=(.84+.26*nn)*(1.-.35*dashA(s,10.,.006,fs)); else if(T<1.5) a=mix(vec3(.36,.345,.32),vec3(.44,.42,.385),nn)*(1.-.18*dashA(s,1.,.05,fs)); else if(T<2.5) a*=(.90+.18*nn)*(1.-.30*dashA(s,6.,.028,fs)); diffuseColor.rgb=a;`,
    emit: `totalEmissiveRadiance+=lightOf(vG)*(.55*diffuseColor.rgb+.20)*uLamp*1.1; if(T<1.5||T>2.5) totalEmissiveRadiance+=diffuseColor.rgb*vB*uLamp*.8*(.35+.65*max(vN0.y,0.)); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.5,.55,.8)*.14*uNight;` });
  // 난간: 기둥(2m), 가는 살, 가로대 셋. 판 한 장에 덮는 넓이로 그린다
  const rail = std({ name: 'Building Rail', roughness: .5, metalness: .2, transparent: true, depthWrite: false, side: THREE.DoubleSide }, {
    vpars: 'attribute vec3 aR,aB; varying vec3 vR,vB;', vert: 'vR=aR; vB=aB;', pars: 'varying vec3 vR,vB;' + LINES,
    albedo: `float s=vR.x, h=vR.y, H=vR.z, fs=max(fwidth(s),1e-5), fh=max(fwidth(h),1e-5), a=max(dashA(s,2.,.055,fs),max(lineA(h,H-.05,.10,fh),max(lineA(h,H*.52,.05,fh),lineA(h,.08,.05,fh)))); a=max(a,dashA(s,.25,.15,fs)*.9*step(.08,h)); diffuseColor=vec4(.62,.64,.65,a);`,
    emit: `totalEmissiveRadiance+=diffuseColor.rgb*(vB*uLamp*.55+vec3(.5,.55,.8)*.14*uNight);` });
  for (const b of G.bridges) {
    const P = PATH[b.n], mk = keys => ({ v: [], n: [], i: [], a: Object.fromEntries(keys.map(k => [k, []])) }), R = mk(['aR', 'aL', 'aK', 'aB']), K = mk(['aR', 'aC', 'aG', 'aB']), K2 = mk(['aR', 'aC', 'aG', 'aB']), F = mk(['aR', 'aB']), lamp = b.lamp || (b.n === '잠수교' ? [1, .7, .4] : [.25, .25, .3]);
    // 단면의 두 점 p, q를 다리 방향으로 민다. p = [가로, 높이, 거더 비율]
    const sweep = (o, d, p, q, attr, zAdd = 0) => { let ny = (q[1] - (q[2] || 0) * .03) - (p[1] - (p[2] || 0) * .03), nz = -(q[0] - p[0]); const l = Math.hypot(ny, nz) || 1; ny /= l; nz /= l; const k0 = o.v.length / 3, [i0, i1] = d.i;
      for (let i = i0; i <= i1; i++) { const dx = P.N[i * 2], dy = P.N[i * 2 + 1], z0 = d.z ? d.z[i - i0] : P.q[i * 3 + 2], de = d.d[i - i0]; for (const r of [p, q]) { o.v.push(P.q[i * 3] + dy * r[0], z0 + r[1] - (r[2] || 0) * de + zAdd, -(P.q[i * 3 + 1] - dx * r[0])); o.n.push(dy * ny, nz, dx * ny); const A = attr(P.S[i] * 100, r); for (const k in A) o.a[k].push(...A[k]); } if (i > i0) { const k = k0 + (i - i0) * 2; o.i.push(k - 2, k, k - 1, k, k + 1, k - 1); } } };
    for (const d of b.dk) {
      const [c0, c1] = d.c, L = b.lay, x = L || {}, aL = d.rail ? [d.rail[0] * 100, (d.rail[1] ?? 99) * 100, 0, 0] : [L.yi * 100, L.lw * 100, L.n[0], L.n[1]], aK = [L?.c === 'y' ? 1 : 0, L?.hw ? 1 : 0, 80 + b.n.length * 7 + b.w * 60, d.rail ? 1 : 0]; sweep(R, d, [c1, 0, 0], [c0, 0, 0], (s, r) => ({ aR: [s, r[0] * 100, 0, 0], aL, aK, aB: lamp }));
      const col = t => t === 2 ? d.m : [.46, .45, .42], seg = (p, q, t, g) => { sweep(t === 2 ? K : K2, d, p, q, (s, r) => ({ aR: [s, r[1] * 100, t], aC: t === 3 ? [.55, .57, .58] : col(t), aG: g || (t === 2 ? d.l : [0, 0, 0]), aB: lamp })); };
      d.o.slice(1).forEach((q, i) => seg(d.o[i], q, d.o[i][3]));
      const bar = (y, w, h) => { const o = [[y - w, 0], [y - w * .55, h * .35], [y - w * .30, h], [y + w * .30, h], [y + w * .55, h * .35], [y + w, 0]].reverse(); for (let i = 0; i < 5; i++) seg(o[i], o[i + 1], 0); };
      if (!d.rail && L.c === 'b' && c0 < 0 && c1 > 0) { if (L.yi > .012) { const e = L.yi - .0062; bar(-e, .003, .0082); bar(e, .003, .0082); seg([e - .003, .0022], [-e + .003, .0022], 1); } else bar(0, Math.min(.003, L.yi - .0022), .0082); }
      if (!d.rail) d.y.forEach((y, e) => { const hi = d.hi[e], t = .0125; if (hi > .006) return; const c = y + (e ? -1 : 1) * .0013; sweep(F, d, [c, hi], [c, t], (s, r) => ({ aR: [s, (r[1] - hi) * 100, (t - hi) * 100], aB: lamp })); seg([c + .0006, t], [c - .0006, t], 3); });
    }
    const add = (o, m, ord, cast) => { if (!o.v.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); for (const k in o.a) g.setAttribute(k, new THREE.Float32BufferAttribute(o.a[k], o.a[k].length / (o.v.length / 3))); g.setIndex(o.i); SHAPES.push(g); const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.castShadow = cast; q.renderOrder = ord; g.computeBoundingSphere(); scene.add(q); near.push({ q, c: g.boundingSphere.center, r: g.boundingSphere.radius, far: ord ? 26 : 130 }); ord ? hidden.push(q) : solid.push(q); return q; };
    add(R, road, 0, false)?.layers.set(1); add(K, body, 0, true); add(K2, body, 0, false);   // 난간벽은 그림자 지도에 넣으면 톱니가 져서 거더만 넣는다
    add(F, rail, 5, false);
  }
  // 가로등: 기둥과 안쪽으로 뻗은 팔, 등. 다리마다 묶어 화면 밖과 먼 곳은 그리지 않는다
  const parts = [[new THREE.CylinderGeometry(.0006, .0011, .097, 6, 1, true).translate(0, .0485, 0)], [new THREE.CylinderGeometry(.00045, .0006, .021, 5, 1, true).rotateZ(Math.PI / 2 + .12).translate(.0095, .0978, 0)], [new THREE.BoxGeometry(.0085, .0011, .0032).translate(.0215, .0990, 0)], [new THREE.CylinderGeometry(.0022, .0024, .006, 6).translate(0, .003, 0)]].map(([g], k) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(n).fill(k === 2 ? 1 : 0), 1)); return g; }), P = [], N = [], H = []; for (const g of parts) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); H.push(...g.attributes.aH.array); }
  const lm = std({ name: 'Prop Lamp', roughness: .5, metalness: .3, transparent: true, color: 0xffffff }, { thin: .0009, px: .55, fade: 1, vpars: 'attribute float aH; varying float vH;', vert: 'vH=aH;', pars: 'varying float vH;', albedo: 'vec3 lc=diffuseColor.rgb; diffuseColor.rgb=vec3(.50,.52,.53);', emit: 'totalEmissiveRadiance+=lc*uLamp*(vH*step(vN0.y,-.5)*7.+vH*.8+.10)+vec3(.02,.025,.04)*uNight;' }), by = new Map(); for (const l of lampSpots()) { if (!by.has(l.bi)) by.set(l.bi, []); by.get(l.bi).push(l); } const M = new THREE.Matrix4(), C = new THREE.Color();
  for (const L of by.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); const m = new THREE.InstancedMesh(g, lm, L.length); L.forEach((l, i) => { M.set(l.ix, 0, l.iy, l.x, 0, 1, 0, l.z, -l.iy, 0, l.ix, -l.y, 0, 0, 0, 1); m.setMatrixAt(i, M); m.setColorAt(i, C.setRGB(...l.c)); }); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = false; m.renderOrder = 6; scene.add(m); hidden.push(m); near.push({ q: m, c: m.boundingSphere.center, r: m.boundingSphere.radius, far: 40 }); }
  return solid;
}
// 멀리 있는 다리의 잔 부재는 끈다
export function deckLOD(cam) { for (const n of near) n.q.visible = n.c.distanceTo(cam.position) - n.r < n.far; }
// 상판 속으로 카메라가 들어가지 않게 한다. p: three 좌표
const BB = G.bridges.map(b => { const x = b.p.map(q => q[0]), y = b.p.map(q => q[1]); return [Math.min(...x) - .5, Math.max(...x) + .5, Math.min(...y) - .5, Math.max(...y) + .5]; });
const over = (x, y, f) => { for (let k = 0; k < BB.length; k++) { const B = BB[k]; if (x < B[0] || x > B[1] || y < B[2] || y > B[3]) continue; const b = G.bridges[k], q = PATH[b.n]; let m = 1e9, j = 0; for (let i = 0; i < q.n; i++) { const d = (q.q[i * 3] - x) ** 2 + (q.q[i * 3 + 1] - y) ** 2; if (d < m) { m = d; j = i; } } if (m < b.w * b.w && f(b, q, j, (x - q.q[j * 3]) * q.N[j * 2 + 1] - (y - q.q[j * 3 + 1]) * q.N[j * 2])) return true; } return false; };
export const underDeck = (x, y) => over(x, y, (b, q, j, l) => Math.abs(l) < b.w / 2 + .06);
export const inDeck = p => over(p.x, -p.z, (b, q, j, l) => b.dk.some(d => { if (j < d.i[0] || j > d.i[1] || l < d.y[0] - .02 || l > d.y[1] + .02) return false; const i = j - d.i[0], z = d.z ? d.z[i] : q.q[j * 3 + 2]; return p.y > z - d.d[i] - .03 && p.y < z + .035; }));
