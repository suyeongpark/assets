import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { A, lines } from './geo.js';
import { std } from './look.js';
import { isWet } from './land.js';
// 시가지. 가까운 5천여 채는 지도 외곽선을 세우고, 먼 12만여 채는 상자로 놓는다(여러 채를 하나로 합친 것도 있다). 벽과 창, 간판, 지붕은 셰이더가 그린다
//   갈래: 0 단독과 빌라, 1 아파트, 2 사무실과 큰 건물, 3 한옥(기와지붕), 4 상가(명동, 남대문)
//   vB = 벽 위의 자리(가로, 높이), 건물 높이, 난수   vK = 갈래. 지붕은 가로가 -1
const FACADE = `float q=vB.w, H=vB.z, wall=step(-.5,vB.x), cd=distance(vW,cameraPosition), k0=vK; float apt=step(.5,k0)*step(k0,1.5), off=step(1.5,k0)*step(k0,2.5), han=step(2.5,k0)*step(k0,3.5), shop=step(3.5,k0);
  vec2 cs=apt>.5?vec2(3.4,2.9):off>.5?vec2(fract(q*17.)<.5?1.6:3.0,3.9):shop>.5?vec2(2.4,3.4):vec2(2.9,3.1), gu=vec2(vB.x,vB.y)/cs, gf=fract(gu); float fd=smoothstep(700.,2200.,cd), glz=off*step(fract(q*7.7),.55);
  float win=(glz>.5?step(.06,gf.x)*step(.10,gf.y):step(.20,gf.x)*step(gf.x,.80)*step(.32,gf.y)*step(gf.y,.82))*wall*step(vB.y,H-.8)*step(0.,vB.y)*(1.-han*.4); float cov=glz>.5?.80:.30;
  float n1=texture2D(uN,vec2(vW.x+vW.z,vW.y)*.05).r, n2=texture2D(uN,vW.xz*.09).g;
  vec3 br=mix(vec3(.225,.105,.066),vec3(.30,.175,.115),fract(q*91.)), be=mix(vec3(.35,.31,.25),vec3(.42,.40,.37),fract(q*57.)), wh=mix(vec3(.50,.50,.485),vec3(.44,.41,.36),fract(q*23.));
  vec3 wc=apt>.5?wh*mix(1.,.82,step(.86,fract(vB.x/13.6))):off>.5?mix(be*.95,vec3(.27,.275,.28),step(.55,fract(q*37.))):han>.5?mix(vec3(.46,.43,.37),vec3(.16,.085,.05),step(.72,fract(vB.x/2.7))):shop>.5?mix(wh*.9,be,fract(q*5.)):(fract(q*7.1)<.38?br:fract(q*7.1)<.8?be:wh*.85); wc*=.82+.26*n1; wc*=mix(1.,.72,smoothstep(1.2,0.,vB.y));
  vec3 gt=glz>.5?mix(vec3(.045,.075,.095),vec3(.05,.085,.080),fract(q*61.)):vec3(.045,.055,.066), gl=gt*(.7+.7*h21(floor(gu)+q*77.));
  vec3 rf=han>.5?vec3(.066,.070,.078):off+apt>.5?mix(vec3(.24,.24,.235),vec3(.33,.32,.30),fract(q*41.)):fract(q*13.7)<.30?vec3(.075,.175,.110):fract(q*13.7)<.42?vec3(.21,.085,.06):mix(vec3(.19,.188,.18),vec3(.31,.30,.28),fract(q*41.)); rf*=.70+.45*n2;
  float sg=shop*wall*smoothstep(700.,300.,cd); vec2 su=vec2(vB.x/3.1+q*9.,vB.y/2.6), sf=fract(su); float sr=h21(floor(su)+q*31.), sign=step(sr,.42)*step(.08,sf.x)*step(sf.x,.92)*step(.25,sf.y)*step(sf.y,.75)*step(vB.y,min(H-.6,13.))*step(1.,vB.y); vec3 sc=.5+.5*cos(6.283*(fract(sr*13.)+vec3(0.,.33,.67))); sc=mix(sc,vec3(.9),.30);
  diffuseColor.rgb=wall>.5?mix(mix(wc,gl,mix(win,cov*.85,fd)),sc*.42,sign*sg):rf; float gls=mix(win,cov*.6,fd)*wall*(1.-sign*sg);`;
const LIT = `float amt=uCity*(apt>.5?.36:off>.5?.10+.42*pow(fract(q*7.3),1.4):shop>.5?.34:.07+.30*pow(fract(q*7.3),1.7)); float on=step(h21(floor(gu)+floor(q*977.)),amt); vec3 wn=mix(vec3(1.,.66,.34),vec3(.80,.88,1.),step(off>.5?.35:.68,h21(floor(gu)*1.7+q)));
  totalEmissiveRadiance+=wn*mix(win*on*1.05*(.5+.7*h21(floor(gu)+4.)),wall*(amt*cov*.16+amt*cov*4.6*pow(h21(floor(gu/vec2(3.,2.))+q*91.),7.)),fd);
  totalEmissiveRadiance+=sc*sign*sg*uCity*1.25; totalEmissiveRadiance+=vec3(1.,.72,.44)*shop*wall*uCity*.55*exp(-max(vB.y,0.)*.20)*(.4+.9*h21(vec2(floor(vB.x/3.),q)));
  totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.62,.30)*uCity*(.55*exp(-max(vB.y,0.)*.11)+.035)+vec3(.04,.06,.12)*uNight*.35); totalEmissiveRadiance+=vec3(1.,.04,.02)*(1.-wall)*step(110.,H)*uLamp*.9*step(.75,h21(floor(vW.xz/4.)))*(.5+.5*sin(uT*2.+q*40.)); totalEmissiveRadiance*=mix(.34,1.,smoothstep(60.,520.,distance(vW,cameraPosition)));`;
const OPT = { rough: 'roughnessFactor=mix(roughnessFactor,.12,gls*.9);', emit: LIT }, PARS = 'varying vec4 vB; varying float vK;';
export const roofs = new Float32Array(1024 * 1024).fill(-999), RX = -1536, RS = 3;      // 3m 눈금마다 지붕의 높이. 자유 이동 때 건물을 막는다

export function buildNear(scene) {
  const P0 = lines('near'), K = A('neark'), r = rng(4), cells = new Map(); P0.forEach((p, i) => { const v = p.map(a => new THREE.Vector2(...a)); if (THREE.ShapeUtils.isClockWise(v)) v.reverse(); if (Math.hypot(v[0].x, v[0].y) < 260) return; const c = Math.floor(v[0].x / 600) + ',' + Math.floor(v[0].y / 600); cells.has(c) || cells.set(c, []); cells.get(c).push([v, K[i * 3 + 2] / 10, K[i * 3 + 1] / 10, r(), K[i * 3]]); });
  const mat = std({ roughness: .82 }, { ...OPT, vpars: 'attribute vec4 aB; attribute float aK; ' + PARS, vert: 'vB=aB; vK=aK;', pars: PARS, albedo: FACADE });
  for (const L of cells.values()) {
    const P = [], N = [], B = [], Kk = [], I = []; let v = 0; const put = (x, y, z, nx, ny, nz, u, h, H, q, k) => { P.push(x, z, -y); N.push(nx, nz, -ny); B.push(u, h, H, q); Kk.push(k); return v++; };
    const wall = (p, z, z0, h, q, k) => { let u = 0; const n = p.length; for (let j = 0; j < n; j++) { const a = p[j], b = p[(j + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1e-3, nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l, s = v; put(a.x, a.y, z - z0, nx, ny, 0, u, -z0, h, q, k); put(b.x, b.y, z - z0, nx, ny, 0, u + l, -z0, h, q, k); put(b.x, b.y, z + h, nx, ny, 0, u + l, h, h, q, k); put(a.x, a.y, z + h, nx, ny, 0, u, h, h, q, k); I.push(s, s + 1, s + 2, s, s + 2, s + 3); u += l; } };
    const cap = (p, z, h, q, k) => { const s = v; for (const a of p) put(a.x, a.y, z + h, 0, 0, 1, -1, h, h, q, k); for (const f of THREE.ShapeUtils.triangulateShape(p, [])) I.push(s + f[0], s + f[1], s + f[2]); };
    for (const [p, z, h, q, k] of L) {
      let cx = 0, cy = 0; for (const a of p) { cx += a.x / p.length; cy += a.y / p.length; } const c = new THREE.Vector2(cx, cy); wall(p, z, 4, h, q, k);
      if (k === 3 && p.length < 9) { const s = v; for (let j = 0; j < p.length; j++) { const a = p[j], b = p[(j + 1) % p.length], e = t => [c.x + (t.x - c.x) * 1.14, c.y + (t.y - c.y) * 1.14], A1 = e(a), B1 = e(b), C1 = [c.x + (a.x + b.x - 2 * c.x) * .12, c.y + (a.y + b.y - 2 * c.y) * .12], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / l * .6, ny = -(b.x - a.x) / l * .6; const i0 = put(A1[0], A1[1], z + h - .3, nx, ny, .8, -1, h, h, q, k); put(B1[0], B1[1], z + h - .3, nx, ny, .8, -1, h, h, q, k); put(C1[0], C1[1], z + h + 2.3, nx, ny, .8, -1, h, h, q, k); I.push(i0, i0 + 1, i0 + 2); } }
      else cap(p, z, h, q, k);
      if (h > 8 && q < .55 && k !== 3) { const e = p[1].clone().sub(p[0]).normalize().multiplyScalar(h > 40 ? 3.4 : 1.7), f = new THREE.Vector2(-e.y, e.x).multiplyScalar(.75), b = [c.clone().sub(e).sub(f), c.clone().add(e).sub(f), c.clone().add(e).add(f), c.clone().sub(e).add(f)]; wall(b, z + h, 0, h > 40 ? 4 : 2.4, q, 0); cap(b, z + h, h > 40 ? 4 : 2.4, q, 0); }      // 옥탑
      fill(p, z + h);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(Kk, 1)); g.setIndex(I); g.computeBoundingSphere(); scene.add(new THREE.Mesh(g, mat));
  }
  function fill(p, z) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const a of p) { x0 = Math.min(x0, a.x); x1 = Math.max(x1, a.x); y0 = Math.min(y0, a.y); y1 = Math.max(y1, a.y); } for (let j = Math.max(0, Math.floor((y0 - RX) / RS) - 1); j <= Math.min(1023, (y1 - RX) / RS + 1); j++) for (let i = Math.max(0, Math.floor((x0 - RX) / RS) - 1); i <= Math.min(1023, (x1 - RX) / RS + 1); i++) { const x = RX + (i + .5) * RS, y = RX + (j + .5) * RS; let c = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) { if (Math.abs(p[a].x - x) < RS && Math.abs(p[a].y - y) < RS) c = true; else if (p[a].y > y !== p[b].y > y && x < (p[b].x - p[a].x) * (y - p[a].y) / (p[b].y - p[a].y) + p[a].x) { c = !c; } } if (c) roofs[j * 1024 + i] = Math.max(roofs[j * 1024 + i], z); } }
}

export function buildFar(scene) {
  const X = A('bxy'), S = A('bs'), H = A('bh'), n = X.length / 2, r = rng(12), cells = new Map(); for (let i = 0; i < n; i++) { const x = X[i * 2], y = X[i * 2 + 1], d = Math.hypot(x, y); if (d > 2400 && isWet(x, y)) continue; const c = d < 6500 ? 1300 : 2600, k = c + ',' + Math.floor(x / c) + ',' + Math.floor(y / c) + (S[i * 4 + 3] === 3 ? 'h' : ''); cells.has(k) || cells.set(k, []); cells.get(k).push(i); }
  // 밑면이 없는 상자. 한옥은 맞배지붕을 얹는다
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0); { const ix = [...box.index.array].filter((_, i) => Math.floor(i / 6) !== 3); box.setIndex(ix); }
  const gab = (() => { const g = box.toNonIndexed(), p = [...g.attributes.position.array].slice(0, 72), q = [...g.attributes.normal.array].slice(0, 72), a = .5, b = .60, t = .68, s = 1.45; const tri = (v, m) => { v.forEach(c => p.push(...c)); for (let i = 0; i < v.length; i++) q.push(...m); }; for (const e of [1, -1]) tri(e > 0 ? [[-b, t, b], [b, t, b], [b, s, 0], [-b, t, b], [b, s, 0], [-b, s, 0]] : [[b, t, -b], [-b, t, -b], [-b, s, 0], [b, t, -b], [-b, s, 0], [b, s, 0]], [0, .8, .6 * e]); for (const e of [1, -1]) tri(e > 0 ? [[a, t, a], [a, t, -a], [a, s, 0]] : [[-a, t, -a], [-a, t, a], [-a, s, 0]], [e, 0, 0]); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); return o; })();
  const mat = std({ roughness: .82 }, { ...OPT, vpars: 'attribute vec4 aS; attribute float aK; ' + PARS, vert: 'float sd=step(.5,abs(normal.x)); vB=vec4(abs(normal.y)>.3?-1.:(sd>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x),position.y*aS.y-4.,aS.y-4.,aS.w); vK=aK;', pars: PARS, albedo: FACADE }), o = new THREE.Object3D();
  for (const [key, L] of cells) {
    const g = (key.endsWith('h') ? gab : box).clone(), m = new THREE.InstancedMesh(g, mat, L.length), aS = new Float32Array(L.length * 4), aK = new Float32Array(L.length); L.forEach((i, j) => { const h = H[i * 2] + 4, w = S[i * 4], d = S[i * 4 + 1]; o.position.set(X[i * 2], H[i * 2 + 1] - 4, -X[i * 2 + 1]); o.rotation.set(0, S[i * 4 + 2] * Math.PI / 180, 0); o.scale.set(w, h, d); o.updateMatrix(); m.setMatrixAt(j, o.matrix); aS.set([w, h, d, r()], j * 4); aK[j] = S[i * 4 + 3]; });
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(aK, 1)); m.computeBoundingSphere(); scene.add(m);
  }
}
// 건물의 지붕 높이(없으면 -999)
export const roofAt = (x, y) => { const i = Math.floor((x - RX) / RS), j = Math.floor((y - RX) / RS); return i < 0 || j < 0 || i > 1023 || j > 1023 ? -999 : roofs[j * 1024 + i]; };
