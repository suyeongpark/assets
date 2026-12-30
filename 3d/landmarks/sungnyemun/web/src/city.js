import * as THREE from 'three';
import { Buildings } from '../../../../shared/buildings.js';
import { std, night } from './look.js';
import { GY, PLAZA, inPoly, pts } from './ground.js';
import D from './data.json';
// ── 건물: 지도의 외곽선을 세운다. 높이 자료가 없으면 넓이와 자리로 정한다. 사람이 다가가는 가까운 건물은 공용 모듈(shared/buildings.js)이 창 안의 방과 가게까지 그리고,
// 그 바깥은 여기서 창문만 셰이더로 그린다
const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, hash = i => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
// 창 모양(type) 0 네모 창, 1 가로 띠창, 2 유리벽, 3 낮은 상가
export const blocks = [], dense = new Set(), spot = (x, y) => Math.round(x / 22) + ',' + Math.round(y / 22);      // 부딪히는 건물, 건물이 있는 22m 칸
function shape(b) {
  const [id, h0] = b, P = pts(b, 2), A = area(P), c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), r = Math.hypot(...c), k = hash(id % 100003), g = GY(c[0], -c[1]), market = c[0] > 55 && c[0] < 420 && c[1] > -20 && c[1] < 330;
  let h = h0; if (!h) h = market ? (A < 700 ? 8 + k * 9 : 14 + k * 14) : A < 90 ? 5 + k * 5 : A < 260 ? 7 + k * 13 : A < 800 ? 13 + k * 24 : 20 + k * 42; if (!h0 && g > 25) h = Math.min(h, 7 + k * 8); if (g > 120) h = Math.min(h, 8);      // 산 위의 낮은 건물. 탑은 tower()가 만든다
 
  const type = h > 38 ? (k < .40 ? 2 : k < .70 ? 1 : 0) : h > 21 || !market && k > .6 ? (k < .5 ? 0 : 1) : 3; return { id, P, A, c, r, k, h, g, type, near: r < 420 };
}
const CLOSE = 290;
export function buildings(scene) {
  const close = [], B = D.build.map(shape), bins = new Map(), PAL = [[.46, .42, .36], [.54, .51, .46], [.36, .33, .30], [.27, .15, .11], [.42, .36, .29], [.47, .48, .49], [.20, .21, .23], [.33, .25, .20]], GL = [[.16, .20, .24], [.12, .17, .19], [.20, .22, .24], [.10, .13, .18]];
  for (const b of B) {
    dense.add(spot(...b.c)); for (const p of b.P) dense.add(spot(...p));
    if (inPoly(PLAZA, ...b.c)) continue; if (b.r < 900) blocks.push(b); if (b.r < CLOSE) { close.push(b); continue; } const key = b.near ? (b.c[0] > 0) + '' + (b.c[1] > 0) : 'f' + Math.floor((Math.atan2(b.c[1], b.c[0]) + Math.PI) * 1.9); if (!bins.has(key)) bins.set(key, { p: [], n: [], a: [], c: [], near: b.near }); const o = bins.get(key), y0 = b.g - 6, top = b.g + b.h;
    const col = b.type === 2 ? GL[Math.floor(b.k * 97) % 4] : PAL[Math.floor(b.k * 977) % 8], V = (x, y, z, n, u, v) => { o.p.push(x, y, z); o.n.push(...n); o.a.push(u, v, b.h, b.type + b.k * .98); o.c.push(...col); };
    const wall = (P, y0, y1, base) => { let u = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < .05) return; const n = [(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l], A = [p[0], -p[1]], C = [q[0], -q[1]]; for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) V(s ? C[0] : A[0], t ? y1 : y0, s ? C[1] : A[1], n, u + s * l, (t ? y1 : y0) - base); u += l; }); };
    const lid = (P, y, u = -1) => { const s = P.map(p => new THREE.Vector2(...p)); for (const f of THREE.ShapeUtils.triangulateShape(s, [])) for (const k of f) V(P[k][0], y, -P[k][1], [0, 1, 0], u, 0); };
    const shrink = (P, k, o = b.c) => P.map(p => [o[0] + (p[0] - o[0]) * k, o[1] + (p[1] - o[1]) * k]);
    const lip = b.near && b.h > 6 ? 1.1 : 0; wall(b.P, y0, top + lip, b.g); lid(b.P, top + (b.near ? .1 : 0));
    if (lip) { const I = shrink(b.P, Math.max(.8, 1 - .8 / Math.sqrt(b.A))); wall([...I].reverse(), top, top + lip, b.g - 400); b.P.forEach((_, i) => { const j = (i + 1) % I.length; for (const [R, k] of [[b.P, i], [b.P, j], [I, j], [b.P, i], [I, j], [I, i]]) V(R[k][0], top + lip, -R[k][1], [0, 1, 0], -1, 0); }); }      // 난간벽의 안쪽과 윗면
    if (b.near || b.h > 40) { const I = shrink(b.P, .42 + b.k * .2, inPoly(b.P, ...b.c) ? b.c : b.P[0].map((v, i) => (v * 2 + b.P[1][i] + b.P[2][i]) / 4)); if (b.h > 12) { const t = 3 + b.k * 3; wall(I, top, top + t, b.g - 400); lid(I, top + t); }      // 옥탑과 설비
      if (b.near) for (let i = 0; i < Math.min(6, b.A / 60); i++) { const e = b.P[i % b.P.length], t = .35 + hash(b.id + i * 7) * .4, x = e[0] + (b.c[0] - e[0]) * t, y = e[1] + (b.c[1] - e[1]) * t, s = .5 + hash(b.id + i) * .9; if (!inPoly(b.P, x, y)) continue; const q = [[x - s, y - s * .7], [x + s, y - s * .7], [x + s, y + s * .7], [x - s, y + s * .7]], z = .9 + hash(i + b.id * 3) * 1.1; wall(q, top, top + z, b.g - 400); lid(q, top + z, i % 3 ? -1 : -2); } }
  }
  const mat = std({ vertexColors: true, roughness: .78 }, { vpars: 'attribute vec4 aB; varying vec4 vB;', vert: 'vB=aB;', pars: 'varying vec4 vB; float gW, gOn; vec2 gC;',
    albedo: `float ty=floor(vB.w), sd=fract(vB.w)*1.02, wall=step(-.5,vB.x)*step(-.4,vB.y)*(1.-step(.5,normalize(vN0).y)), top=smoothstep(vB.z-.2,vB.z-1.2,vB.y);
      vec2 cs=ty<.5?vec2(2.4+sd,3.5):ty<1.5?vec2(6.,3.7):ty<2.5?vec2(1.55,3.9):vec2(2.7,3.3), gu=vB.xy/cs, gf=fract(gu), fw=fwidth(gu); float fd=clamp(max(fw.x,fw.y)*1.6-.35,0.,1.); gC=floor(gu);
      vec2 a0=ty<.5?vec2(.20,.28):ty<1.5?vec2(.0,.34):ty<2.5?vec2(.035,.10):vec2(.13,.30), a1=ty<.5?vec2(.80,.80):ty<1.5?vec2(1.,.84):ty<2.5?vec2(.965,.97):vec2(.87,.80); vec2 e=fw*.7+.002;
      vec2 s=smoothstep(a0-e,a0+e,gf)*(1.-smoothstep(a1-e,a1+e,gf)); if(ty>.5&&ty<1.5) s.x=1.-.8*(1.-smoothstep(.0,.02+e.x,abs(gf.x-.5)-.005)); float cov=(a1.x-a0.x)*(a1.y-a0.y), win=mix(s.x*s.y,cov,fd)*wall*top, shop=0., sgn=0.;
      vec3 wc=diffuseColor.rgb*(.86+.22*texture2D(uN,vec2(vB.x,vB.y*.3)*.05+sd).r), gc=ty>1.5&&ty<2.5?diffuseColor.rgb*.32:vec3(.045,.055,.065); wc*=mix(1.,.80+.2*smoothstep(0.,.03,gf.y),(1.-fd)*wall); if(vB.y>200.&&normalize(vN0).y<.5) wc=diffuseColor.rgb*mix(1.,.72+.28*step(.35,fract(vW.y*2.6)),smoothstep(260.,90.,distance(vW,cameraPosition)))*.85; else if(wall<.5) wc=vB.x<-1.5?vec3(.10,.22,.13):mix(vec3(.20,.20,.195),vec3(.30,.29,.27),fract(sd*7.7))*(.8+.4*texture2D(uN,vW.xz*.05).r);
      vec3 sc=vec3(0.); if(ty>2.5&&wall>.5){ float nx=floor(vB.x/3.3), r=h21(vec2(nx,sd*991.)), r2=h21(vec2(nx+7.,sd*331.)); vec2 g=vec2(fract(vB.x/3.3),vB.y); if(vB.y<2.9){ shop=step(.05,g.x)*step(g.x,.95)*step(.25,vB.y); win=shop; gc=mix(vec3(.06,.055,.05),vec3(.16,.12,.08),r); }
        float hi=2.9+3.3*floor(r2*2.4); sgn=step(.04,g.x)*step(g.x,.96)*step(2.95,vB.y)*step(vB.y,3.85)+step(.80,r)*step(.72,g.x)*step(g.x,.94)*step(4.1,vB.y)*step(vB.y,min(hi+4.,vB.z-.8)); sgn=min(1.,sgn)*step(.18,r);
        sc=r<.35?vec3(.62,.60,.55):r<.5?vec3(.50,.06,.05):r<.62?vec3(.05,.16,.42):r<.74?vec3(.62,.42,.05):r<.86?vec3(.05,.28,.14):vec3(.05,.05,.06); float tx=step(.35,h21(floor(vec2(vB.x*3.2,vB.y*1.0))+nx))*step(.28,fract(vB.y*1.08))*step(fract(vB.y*1.08),.72)*step(.15,g.x)*step(g.x,.85); sc=mix(sc,r<.35?vec3(.08):vec3(.8),tx*.75*(1.-fd)); wc=mix(wc,sc,sgn); win*=1.-sgn; }
      gW=win; float lum=h21(gC+floor(sd*977.)); gc*=.7+.6*lum; if(ty<2.5&&vB.y<4.5&&wall>.5) win=max(win,.0); diffuseColor.rgb=mix(wc,gc,win);
      float amt=uCity*mix(.62,.16,smoothstep(.2,1.,uNight))*(.5+.9*fract(sd*7.3)); gOn=step(h21(gC*1.7+floor(sd*577.)),amt)*(1.-fd)+amt*fd;`,
    rough: 'roughnessFactor=mix(roughnessFactor,.10,gW);',
    emit: `vec3 Vv=normalize(vW-cameraPosition), Rr=reflect(Vv,normalize(vN0)); float fr=.10+.75*pow(1.-abs(dot(Vv,normalize(vN0))),4.); vec3 skr=mix(uHor*.85,uZen,sqrt(max(Rr.y,0.))); totalEmissiveRadiance+=skr*fr*gW*(.65+.5*fract(sd*17.))*(1.-.6*step(2.5,ty));
      totalEmissiveRadiance+=mix(vec3(1.,.66,.36),vec3(.80,.90,1.),step(.45,fract(sd*31.7)))*gW*gOn*(.35+.5*lum)*(ty>2.5&&vB.y<2.9?1.1:.8); totalEmissiveRadiance+=sc*sgn*uCity*.9; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.40)*uCity*.55*exp(-max(vB.y,0.)*.13)*wall+diffuseColor.rgb*vec3(.05,.06,.10)*uNight;` });
  for (const [, o] of bins) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(o.a, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); const m = new THREE.Mesh(g, mat); m.castShadow = o.near; m.receiveShadow = true; m.renderOrder = 700; scene.add(m); }
  // 가까운 건물. 시장 안은 둘레가 모두 가게이고, 큰길가의 높은 건물은 사무실이나 유리 건물이다
  return new Buildings(scene, night, close.map(b => { const market = b.type === 3 && b.c[0] > 55 && b.c[1] < 330 && b.c[1] > -60; return { poly: b.P.map(([x, y]) => [x, -y]), y: b.g, h: Math.max(3.6, b.h), q: b.k, kind: b.h > 60 ? (b.k < .5 ? 'glass' : 'office') : market || b.h < 14 ? 'shop' : b.type === 2 ? 'glass' : b.h > 20 ? 'office' : 'shop', shop: market ? 'all' : b.h > 60 ? undefined : true }; }), { haze: 4000, near: 700 });
}
// 남산 위의 N서울타워: 산꼭대기에서 236m
export function tower(scene) {
  const x = 1493.9, z = -37.3, y = GY(x, z) - 4, glows = (o, ...e) => { const m = std(o, { pars: 'uniform vec3 uGlowC;', emit: 'totalEmissiveRadiance+=uGlowC*uLamp;' }), f = m.onBeforeCompile, v = { value: new THREE.Vector3(...e) }; m.onBeforeCompile = s => { f(s); s.uniforms.uGlowC = v; }; return m; }, lm = glows({ color: 0xcfcabb, roughness: .6 }, .09, .306, .9), cyl = (r0, r1, a, b, mt = lm) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, b - a, 28), mt); c.position.set(x, y + (a + b) / 2, z); scene.add(c); }, glass = glows({ color: 0x8a8678 }, .8, .56, .32), mast = c => glows({ color: c }, .45, .125, .1);
  cyl(16, 15, -12, 9); cyl(6.8, 6, 5, 104); cyl(6, 11, 100, 106); cyl(14, 14.6, 106, 113, glass); cyl(15.2, 15.2, 113, 115); cyl(14, 13, 115, 122, glass); cyl(13.6, 13.6, 122, 124); cyl(9, 8, 124, 135); [[135, 156, 3.2, 2.6, 0xb8483c], [156, 176, 2.6, 2.2, 0xd8d4cc], [176, 196, 2.2, 1.6, 0xb8483c], [196, 216, 1.5, 1, 0xd8d4cc], [216, 236, .9, .4, 0xb8483c]].forEach(([a, b, r, s, c]) => cyl(r, s, a, b, mast(c)));
}
