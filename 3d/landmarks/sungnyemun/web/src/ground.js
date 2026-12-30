import * as THREE from 'three';
import { fbm, smooth } from '../../../../shared/noise.js';
import { U, RINGF, std } from './look.js';
import D from './data.json';
// 땅: 문 둘레는 평평하고 멀리는 지형 자료(Copernicus DEM)를 따라 남산이 솟는다. 도로, 잔디, 물의 자리는 지도로 그린 그림(가까운 것, 먼 것)에서 읽는다.
// 자료의 y는 성 안쪽이고 화면의 z는 그 반대다
export const ROAD = -.15, inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
export const pts = (a, k = 0) => { const r = []; for (let i = k; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
export const PLAZA = [[6.9,-98],[.4,-86.3],[-18.3,-52.2],[-21.4,-46.1],[-26.4,-36],[-28.5,-28.2],[-30.8,-19.1],[-31.3,-13.7],[-30.9,-5],[-30,2.3],[-27.8,10.4],[-24.5,17.4],[-18.4,27.8],[-14.3,31.3],[-9.7,33.4],[-5.9,34.6],[-1.2,34.4],[2.9,33.3],[6.7,31],[11.8,26.2],[16.7,21.1],[26,9.7],[42.1,-10.6],[58.4,-32.1],[63.2,-44],[63.6,-47.7],[64.5,-77.1],[65.7,-86.6],[14.2,-96.6]];
const { n: N, step: ST, half: HALF, h: H } = D.dem, dem = (x, y) => { const u = Math.min(N - 1.001, Math.max(0, (x + HALF) / ST)), v = Math.min(N - 1.001, Math.max(0, (y + HALF) / ST)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + N] * (1 - a) + H[k + N + 1] * a) * b; };
export const GY = (x, z) => { const r = Math.hypot(x, z), k = smooth(230, 640, r); if (!k) return ROAD; const h = Math.max(-12, dem(x, -z)); return ROAD + k * (h + smooth(35, 120, h) * (fbm(x * .011, z * .011, 4) - .5) * 26); };

// ── 도로. 차로 수 자료가 없는 곳은 길의 등급으로 정하고, 문 둘레는 사진을 보고 고쳤다. off: 지도 선에서 진행 방향 오른쪽으로 밀린 거리
const FIX = { 585341901: { n: 5 }, 218926711: { w: 3.15, off: 1.2 }, 619147736: { w: 3.15, off: 1.2 }, 585341917: { w: 3.15, off: .6 }, 78628775: { n: 4, w: 3.05, off: 2.9 }, 777881147: { n: 4, w: 3.05, off: 2.9 }, 777881148: { n: 3 }, 619147726: { n: 2 }, 619147730: { n: 3 }, 1499619449: { n: 3 }, 183272713: { n: 2 }, 438360329: { n: 3 }, 919984683: { n: 3 }, 619342756: { n: 3 }, 619147728: { n: 2 }, 585341914: { n: 1 }, 198691704: { n: 1 }, 619147733: { n: 1 }, 1572334177: { n: 2 } };
export const roads = D.road.map(r => { const [id, c, l, one] = r, f = FIX[id] ?? {}, n = f.n ?? (one ? Math.min(5, l || [5, 2, 2, 1, 1, 1][c]) : l || [8, 4, 4, 2, 1, 1][c]), w = f.w ?? [3.3, 3.3, 3.2, 3, 4, 5][c]; return { id, c, n, w, off: f.off ?? 0, one, hw: n * w / 2, P: pts(r, 4) }; });
const near = roads.filter(r => r.P.some(p => Math.hypot(...p) < 460)), seg = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)); return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); };
// 진행 방향 오른쪽으로 d만큼 민 선
export const shift = (P, d) => { if (!d) return P; return P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + (b[1] - a[1]) / l * d, p[1] - (b[0] - a[0]) / l * d]; }); };
for (const r of near) { r.Q = shift(r.P, r.off); r.bb = [0, 1].flatMap(k => [Math.min(...r.Q.map(p => p[k])) - r.hw, Math.max(...r.Q.map(p => p[k])) + r.hw]); }
export const onRoad = (x, y, skip, pad = 0) => near.some(r => r !== skip && r.c < 5 && x > r.bb[0] - pad && x < r.bb[1] + pad && y > r.bb[2] - pad && y < r.bb[3] + pad && r.Q.some((q, i) => i && seg([x, y], r.Q[i - 1], q) < r.hw + pad));

// R 도로, G 잔디와 숲, B 돌을 깐 광장. G와 B가 함께면 물
function chart(half, size, wide) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.setTransform(size / 2 / half, 0, 0, -size / 2 / half, size / 2, size / 2); g.lineJoin = g.lineCap = 'round';
  const poly = (P, f) => { g.beginPath(); P.forEach(p => g.lineTo(...p)); g.fillStyle = f; g.fill(); }; D.plaza.forEach(p => poly(pts(p), '#00f'));
  D.green.filter(g => !g[1]).forEach(p => poly(pts(p, 2), '#0f0')); D.green.filter(g => g[1]).forEach(p => poly(pts(p, 2), '#0ff'));
  for (const f of [r => r.c === 5, r => r.c < 5]) for (const r of roads.filter(f)) { g.strokeStyle = r.c === 5 ? '#00f' : '#f00'; g.lineWidth = r.hw * 2 + wide; g.beginPath(); (r.Q ?? r.P).forEach(p => g.lineTo(...p)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}
export function ground(scene) {
  U.uNear.value = chart(150, 4096, .6); U.uFar.value = chart(1500, 4096, 0);
  const ax = [0]; { let v = 0, s = 12; while (v < 15000) { if (v > 260) s = Math.min(s * (v > 2600 ? 1.12 : 1.03), 900); v += s; ax.push(v); } } const xs = [...ax.slice(1).reverse().map(v => -v), ...ax], n = xs.length, p = new Float32Array(n * n * 3), idx = [];
  xs.forEach((x, i) => xs.forEach((z, j) => { p.set([x, GY(x, z) - .012, z], (i * n + j) * 3); if (i && j) { const d = i * n + j, c = d - 1, b = d - n, a = b - 1; idx.push(a, c, b, b, c, d); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx.map((v, i) => i % 3 === 1 ? idx[i + 1] : i % 3 === 2 ? idx[i - 1] : v)); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, std({ roughness: .94 }, { pars: 'uniform sampler2D uNear,uFar;' + RINGF,
    albedo: `float n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.03).g, n2=texture2D(uN,vec2(vW.x+vW.y*.6,vW.z-vW.y*.4)*.011).b, cd=distance(vW,cameraPosition), nr=smoothstep(170.,50.,cd), n3=mix(n2,texture2D(uN,vW.xz*.6).r,smoothstep(45.,12.,cd));
      vec2 q=abs(vW.xz); float mx=max(q.x,q.y); vec3 mk=mx<149.?texture2D(uNear,vW.xz/300.+.5).rgb:mx<1490.?texture2D(uFar,vW.xz/3000.+.5).rgb:vec3(0.); float kb=mx<149.?smoothstep(.02,.4,mk.r)*smoothstep(.98,.6,mk.r)*smoothstep(90.,30.,cd):0.; mk=smoothstep(.25,.75,mk);
      vec2 tl=vW.xz/vec2(.6,.3); tl.x+=.5*mod(floor(tl.y),2.); vec2 tf=fract(tl); float jn=step(.03,tf.x)*step(.05,tf.y);
      vec3 pave=vec3(.215,.205,.190)*(.80+.40*n1)*mix(1.,(.9+.2*h21(floor(tl)))*(.72+.28*jn),nr), town=mix(pave,mix(vec3(.12,.12,.118),vec3(.20,.19,.175),n0),smoothstep(140.,320.,mx));
      vec3 lawn=mix(vec3(.040,.062,.018),vec3(.098,.112,.036),n1*.55+n3*.45), wood=mix(vec3(.018,.030,.011),vec3(.066,.080,.026),smoothstep(.3,.7,n1*.5+n2*.25+texture2D(uN,vec2(vW.x+vW.y,vW.z)*.09).r*.35));
      vec3 slab=vec3(.30,.285,.262)*(.84+.3*n1)*mix(1.,.8+.2*step(.02,fract(vW.x/1.2))*step(.02,fract(vW.z/1.2)),nr), road=vec3(.052,.053,.057)*(.78+.34*n1+.20*n3)*(1.-.18*smoothstep(.55,.75,n2));
      vec3 c=mix(town,slab,mk.b*(1.-mk.g)); c=mix(c,mix(lawn,wood,smoothstep(150.,420.,mx)),mk.g*(1.-mk.b)); c=mix(c,vec3(.02,.035,.035),mk.g*mk.b); c=mix(c,road,mk.r); c=mix(c,vec3(.33,.32,.30),kb*.8); float hill=smoothstep(26.,60.,vW.y+(n2-.5)*30.)*step(300.,mx); c=mix(c,wood,hill*(1.-mk.r)); diffuseColor.rgb=c;`,
    occ: '{ float l=dot(reflectedLight.indirectDiffuse,vec3(.3,.55,.15)), a=max(dot(diffuseColor.rgb,vec3(.3,.55,.15)),.01); reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,l*1.25*vec3(1.05,1.,.93)*mix(vec3(1.),diffuseColor.rgb/a,.85),.62*(1.-uNight)); }',      // 낮 그늘의 푸른빛을 누른다
    rough: 'roughnessFactor=mix(roughnessFactor,.08,mk.g*mk.b*(1.-mk.r)); roughnessFactor=mix(roughnessFactor,.8,mk.r);',
    emit: `vec2 lp=fract(vW.xz/26.)-.5; totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.70,.42)*uCity*(mk.r*.55+.16)*(1.-hill)*(.65+.7*exp(-dot(lp,lp)*9.))+vec3(.05,.06,.10)*uNight*.5)+vec3(1.,.62,.30)*uCity*(1.-hill)*smoothstep(500.,1500.,cd)*(mk.r*.05+.010*n1);
      totalEmissiveRadiance+=diffuseColor.rgb*uTw*uLamp*upl(vW,vec3(0.,1.,0.))*1.6;` })); m.material.name = 'Land'; m.receiveShadow = true; m.renderOrder = 900; scene.add(m);
}

// ── 차선, 중앙선, 정지선, 횡단보도. 멀리서 땅과 겹쳐 깜박이지 않게 400m 안쪽에만 둔다. stops: [길, 거리]
const at = (P, s) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b); if (s <= l || i === P.length - 1) { const t = s / l; return [a + (c - a) * t, b + (d - b) * t, (c - a) / l, (d - b) / l]; } s -= l; } };
export const lenOf = P => P.reduce((s, p, i) => i ? s + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0, 0);
export function markings(scene, stops) {
  const pos = [], col = [], W = [.62, .62, .60], Y = [.62, .40, .06], quad = (x, y, dx, dy, l, w, c) => { const ax = dx * l / 2, ay = dy * l / 2, bx = dy * w / 2, by = -dx * w / 2, v = [[x - ax - bx, y - ay - by], [x + ax - bx, y + ay - by], [x + ax + bx, y + ay + by], [x - ax + bx, y - ay + by]]; for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(v[k][0], 0, -v[k][1]); col.push(...c); } };
  const cross = D.cross.map(c => pts(c)), clear = (x, y) => !cross.some(P => P.some((q, i) => i && seg([x, y], P[i - 1], q) < 4.6));
  const JOIN = [619147727, 919984683, 919984684, 619342756, 619147726, 777881148, 619147728, 289213613];      // 교차로 안의 짧은 길에는 차선을 긋지 않는다
  for (const r of near) { if (r.c > 3 || r.n < 2 || JOIN.includes(r.id)) continue; const L = lenOf(r.P), side = (o, c, w, dash) => { for (let s = 1; s < L - 1; s += dash ? 8 : 2) { const l = dash ? 3.2 : 2.06, p = at(r.P, Math.min(L - .1, s + l / 2)), x = p[0] + p[3] * (o + r.off), y = p[1] - p[2] * (o + r.off); if (Math.hypot(x, y) < 420 && !onRoad(x, y, r, .2) && !inPoly(PLAZA, x, y) && clear(x, y)) quad(x, y, p[2], p[3], l, w, c); } };
    for (let i = 1; i < r.n; i++) if (!r.one && i === r.n / 2) { side(-.13, Y, .12); side(.13, Y, .12); } else side((i - r.n / 2) * r.w, W, .13, true);
    if (r.one && r.c < 2 && r.n > 2) side(-r.hw + .12, Y, .15); if (r.c < 3) side(r.hw - .15, W, .12); }
  for (const [id, s, both] of stops) { const r = near.find(r => r.id === id), p = at(r.P, s); quad(p[0] + p[3] * r.off, p[1] - p[2] * r.off, p[3], -p[2], r.hw * 2 - .5, .45, W); }
  for (const P of cross) { const L = lenOf(P); if (L < 7) continue; for (let s = .5; s < L; s += .95) { const p = at(P, s); if (onRoad(p[0], p[1], null, -.6) && !inPoly(PLAZA, p[0], p[1])) quad(p[0], p[1], -p[3], p[2], 5.2, .5, W); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => +(i % 3 === 1)), 3));
  { const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, GY(a.getX(i), a.getZ(i)) + .006); }
  const m = new THREE.Mesh(g, std({ vertexColors: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40, transparent: true, depthWrite: false }, { albedo: 'diffuseColor.a=(.72+.28*smoothstep(.25,.5,texture2D(uN,vW.xz*.45).r))*smoothstep(430.,300.,distance(vW,cameraPosition));', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.75,.5)*uCity*.42;' })); m.material.name = 'Mark'; m.receiveShadow = true; m.renderOrder = 901; scene.add(m);
}
