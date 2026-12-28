import * as THREE from 'three';
import { D, F3, wallY, roofZ, pairs, inPoly } from './geo.js';
import { std } from './look.js';
import { split, cover, gather, grove } from '../../../../shared/character.js';
// 새가 되었을 때 날아도 되는 곳, 부딪힐 것, 앉을 곳. 길이 1이 1m이다. 자리는 x와 y(북서쪽)로 적고, three에서는 z = -y다
const I = new THREE.Matrix4(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// ── 날아도 되는 두 곳. 나머지는 활주로, 유도로, 주기장과 비행기가 뜨고 내리는 길이라 들어가지 않는다. 비행기가 다니는 길에서 100m 넘게 떨어뜨렸고, 두 곳 사이에는 유도로(y 735)가 지나가 서로 이어지지 않는다
export const FRONT = [[-195, -95], [195, -95], [195, 430], [250, 480], [250, 590], [-250, 590], [-250, 480], [-195, 430]];      // 제2여객터미널의 지붕과 앞마당
export const COAST = [[-70, 865], [215, 865], [215, 1690], [330, 1760], [330, 2480], [800, 2560], [800, 4200], [-800, 4200], [-800, 2560], [-330, 2480], [-330, 1760], [-70, 1690]];      // 북쪽 진입도로와 바닷가
export const LIMIT = [-820, 820, -4220, 115, 230], KEEP = 150;      // KEEP: 움직이는 비행기에서 떨어질 거리[m]
const near = (P, x, y, out) => { let m = Infinity; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length], u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))), X = a + u * t, Y = b + v * t, q = (X - x) ** 2 + (Y - y) ** 2; if (q < m) { m = q; out[0] = X; out[1] = Y; } } return Math.sqrt(m); }, E = [0, 0], F = [0, 0];
// 날아도 되면 null, 아니면 가장 가까운 날아도 되는 데까지의 [dx, dz]
export const zone = (x, z) => { const y = -z; if (inPoly(FRONT, x, y) || inPoly(COAST, x, y)) return null; const e = near(FRONT, x, y, E) < near(COAST, x, y, F) ? E : F; return [e[0] - x, y - e[1]]; };
// 비행기를 넣은 zone과, 앉아 있던 새가 날아오를 때. live: 시간표를 따르는 비행기 목록(planes.live)
export const guard = live => { const by = (x, z) => { let m = KEEP, b = null; for (const q of live) if (q.on && q.st !== 3) { const d = Math.hypot(q.x - x, q.y + z); if (d < m) { m = d; b = q; } } return b && [(x - b.x) / (m || 1) * (KEEP - m), (z + b.y) / (m || 1) * (KEEP - m)]; }; return { zone: (x, z) => zone(x, z) ?? by(x, z), flee: (x, y, z) => !!by(x, z) }; };
// 켜기 전의 화면에서 새가 시작할 자리. 보는 길이 날아도 되는 곳을 지나면 그 길에서, 아니면 보는 곳에 가까운 쪽의 가장자리에서 시작한다. p, t: 카메라와 바라보는 곳, indoors: 터미널 안인지
export function enter(p, t, indoors) {
  const y = -p.z; if (!indoors && !zone(p.x, p.z) && p.y < LIMIT[4]) return null; const to = near(COAST, t.x, -t.z, F) < near(FRONT, t.x, -t.z, E) && !inPoly(FRONT, t.x, -t.z) || inPoly(COAST, t.x, -t.z) ? COAST : FRONT, d = V().subVectors(t, p), at = V(); let hit = false;
  for (let k = 0; k <= 1.6 && !hit; k += .01) { at.copy(p).addScaledVector(d, k); hit = inPoly(to, at.x, -at.z) && near(to, at.x, -at.z, E) > 25; }
  if (!hit) { near(to, p.x, y, E); const c = to === FRONT ? [0, 240] : [0, 3000], l = Math.hypot(c[0] - E[0], c[1] - E[1]) || 1; at.set(E[0] + (c[0] - E[0]) / l * 40, p.y, -(E[1] + (c[1] - E[1]) / l * 40)); }
  const look = (hit || Math.hypot(t.x - at.x, t.z - at.z) > 60 ? V(t.x - p.x, 0, t.z - p.z) : V(-at.x, 0, (to === FRONT ? -240 : -3000) - at.z)).normalize(), out = k => !!zone(at.x + look.x * k, at.z + look.z * k); for (let i = 0; i < 16 && out(130) && !out(-35); i++) at.addScaledVector(look, -10);      // 켜자마자 돌아서지 않도록 앞을 130m쯤 비워 둔다
  const low = to === FRONT ? at.z > -60 ? roofZ(at.x, -at.z) + 14 : 34 : 26; at.y = Math.max(low, Math.min(150, at.y)); return { at, look };
}

// ── 땅의 높이. 뭍은 0으로 평평하고, 북쪽 바닷가에서는 돌로 쌓은 비탈과 갯벌로 낮아진다. 바다의 높이는 ground.js와 같은 -4다
export const SEA = -4; const SHORE = D.land.flatMap(pairs).filter(([x, y]) => x > -4070 && x < 2310 && y > 2480 && y < 3450).sort((a, b) => a[0] - b[0]);
const coast = x => { for (let i = 1; i < SHORE.length; i++) if (x <= SHORE[i][0]) { const [a, b] = SHORE[i - 1], [c, d] = SHORE[i]; return b + (d - b) * (x - a) / (c - a); } return SHORE.at(-1)[1]; };
const sin = Math.sin, wave = (x, y) => sin(x * .031 + 1.3 * sin(y * .023)) * .5 + sin(x * .013 - y * .027 + 1.9) * .5, bed = (x, y, d) => d < 9 ? -3.35 * d / 9 : -3.35 - Math.min(d - 9, 420) * .0045 + (.34 * wave(x, y) - .42 * Math.exp(-((((x + 60 * sin(d * .013) + 140) % 320 + 320) % 320 - 160) ** 2) / 90)) * Math.min(1, (d - 9) / 30);
const POND = D.water.map(pairs).map(P => ({ P, b: [Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))] })).filter(({ b }) => b[0] < 900 && b[1] > -900 && b[2] < 3500 && b[3] > 2400), pond = (x, y) => POND.some(({ P, b }) => x > b[0] && x < b[1] && y > b[2] && y < b[3] && inPoly(P, x, y));
export function ground(x, z) { const y = -z; if (y < 2700) return 0; const d = y - coast(x); return d > 0 ? bed(x, y, d) : pond(x, y) ? -1.2 : 0; }
export function water(x, z) { const y = -z; if (y < 2700) return -Infinity; return y > coast(x) ? SEA : pond(x, y) ? 0 : -Infinity; }
// 바닷가의 비탈과 갯벌. 멀리서는 뭍의 끝이 바로 바다라서, 새로 나는 동안에만 그린다
export function shore(scene) {
  const X = [], Dd = [0, 1.5, 3, 4.5, 6, 7.5, 9]; for (let x = -1000; x <= 1000; x += 5) X.push(x); for (let d = 14; d < 420; d += d < 200 ? 6 : 14) Dd.push(d); const n = X.length, p = [], id = [], hash = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  Dd.forEach((d, j) => X.forEach((x, i) => { const y = coast(x) + d; p.push(x, bed(x, y, d) + (j && j < 6 ? (hash(i, j) - .5) * .5 : 0), -y); if (i && j) { const k = j * n + i; id.push(k - n - 1, k - n, k - 1, k - 1, k - n, k); } })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals();
  // 갯벌의 무늬는 인천대교의 land.js에서 가져왔다
  const m = new THREE.Mesh(g, std({ roughness: .9, envMapIntensity: 1 }, { pars: 'float mudH(vec2 p, float cd){ float a=texture2D(uN,p*.017).r, b=texture2D(uN,p*vec2(.21,.34)).g, c=texture2D(uN,p*1.7).b; return (a-.5)*.9+(b-.5)*.24*exp(-cd*.004)+(c-.5)*.05*exp(-cd*.03); }',
    albedo: `float cd=distance(vW,cameraPosition), up=vW.y+4., m0=texture2D(uN,vW.xz*.0017).r, m1=texture2D(uN,vW.xz*.023).g, m2=texture2D(uN,vW.xz*vec2(.19,.27)).b, dry=smoothstep(.05,.75,up+(m0-.5)*.6), pud=smoothstep(.60,.72,texture2D(uN,vW.xz*vec2(.011,.019)).r*.55+m1*.35+m2*.1)*(1.-dry*.6), wet=max(smoothstep(.35,.0,up),pud), rock=smoothstep(-3.30,-3.12,vW.y);
      diffuseColor.rgb=mix(vec3(.092,.080,.060),vec3(.178,.158,.122),dry)*(.74+.30*m1+.22*m2*exp(-cd*.003))*mix(1.,.55,wet); float hole=0.; if(cd<40.){ vec2 q=vW.xz*2.6, id=floor(q); float r=h21(id); hole=step(.62,r)*smoothstep(.13,.06,length(fract(q)-.5-(vec2(fract(r*17.),fract(r*43.))-.5)*.5))*exp(-cd*.07)*(1.-pud)*(1.-rock); diffuseColor.rgb*=(1.+grain(vW.xz,cd)*1.2)*(1.-.72*hole); }
      float sh=0.; if(rock>0.){ vec2 q=vW.xz*.85, c=floor(q); float a=9., b=9., s=0.; for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 o=vec2(float(i),float(j)), e=c+o; float l=length(o+vec2(h21(e),h21(e+7.3))*.9-fract(q)); if(l<a){ b=a; a=l; s=h21(e+3.1); } else b=min(b,l); } vec3 st=mix(vec3(.150,.143,.130),vec3(.25,.238,.212),s)*(.75+.5*m2)*mix(.25,1.,smoothstep(.0,.09,b-a)); sh=rock*(smoothstep(0.,.45,b-a)*.22+s*.10); st*=mix(vec3(.50,.52,.44),vec3(1.),smoothstep(-2.5,-1.7,vW.y+m1-.5)); if(cd<40.) st*=1.+grain(vW.xz,cd); diffuseColor.rgb=mix(diffuseColor.rgb,st,rock); }`,
    rough: 'roughnessFactor=mix(mix(mix(.62,.95,dry),.12,max(pud,smoothstep(.25,.0,up)*.8)),.95,rock);', bump: 'hg=mudH(vW.xz,cd)*(1.-pud)*.8*(1.-rock); if(cd<40.) hg+=((texture2D(uN,vW.xz*3.3).g-.5)*.05+(texture2D(uN,vW.xz*9.7).b-.5)*.016)*exp(-cd*.16)-hole*.02; hg+=sh;' }));
  m.receiveShadow = true; m.visible = false; scene.add(m); return m;
}

// ── 칸. W: main.js가 넘기는 { by: 모델의 부품, bld: 건물, shore: 바닷가, roads: 차가 달리는 길 }
const BOX = [FRONT, COAST].map(P => [Math.min(...P.map(p => p[0])) - 90, Math.max(...P.map(p => p[0])) + 90, -Math.max(...P.map(p => p[1])) - 90, -Math.min(...P.map(p => p[1])) + 90]), here = b => BOX.some(q => b.max.x > q[0] && b.min.x < q[1] && b.max.z > q[2] && b.min.z < q[3]);
function* only(L) { for (const c of L) yield c && here(c.box) ? c : undefined; }
// 터미널의 문과 도착층으로 들어가지 못하게 앞 유리벽을 따라 세운 보이지 않는 벽
function curtain() { const p = [], ix = []; let n = 0; for (let x = -200; x <= 200; x += 8, n++) for (const h of [-1, F3 + 5.5]) p.push(x, h, -(wallY(x) + .3)); for (let i = 0; i < n - 1; i++) { const k = i * 2; ix.push(k, k + 2, k + 3, k, k + 3, k + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }
export const PART = /^(T2|Pylon)/; export const chunks = (W, seats) => function* () {
  yield* seats.ready(); yield* split(curtain(), I, 40, { lid: 1 });
  for (const n in W.by) if (PART.test(n)) { const L = []; W.by[n].updateWorldMatrix(true, true); W.by[n].traverse(m => m.isMesh && L.push(m)); for (const m of L) yield* only(split(m.geometry, m.matrixWorld, 24)); }
  yield* only(gather(W.bld.root, 60)); yield* split(W.shore.geometry, I, 60);
  // 찻길 위의 덮개. 버스보다 높은 4.5m까지 막아 차가 다니는 높이로 내려가지 않는다
  for (const r of W.roads) { const a = r.two ? -r.lanes * r.lw - .4 : r.off - .4, b = r.two ? r.lanes * r.lw + .4 : r.off + r.lanes * r.lw + .4, P = []; r.path.forEach((p, i) => { const q = r.path[i + 1]; P.push(p); if (q) { const n = Math.floor(Math.hypot(q[0] - p[0], q[2] - p[2]) / 60); for (let k = 1; k <= n; k++) P.push(p.map((v, j) => v + (q[j] - v) * k / (n + 1))); } }); yield* only(cover(P, [[a, .3], [a, 2.4], [a + .9, 4.5], [b - .9, 4.5], [b, 2.4], [b, .3]], 6)); }
};

// ── 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름, 잎인지]: 나무와 서 있는 차
const SC = 24, key = (x, z) => Math.floor(x / SC) * 4096 + Math.floor(z / SC), put = (M, x, z, s) => { const k = key(x, z); M.has(k) ? M.get(k).push(s) : M.set(k, [s]); }, around = (M, x, z, r, f) => { for (let i = Math.floor((x - r) / SC); i <= Math.floor((x + r) / SC); i++) for (let j = Math.floor((z - r) / SC); j <= Math.floor((z + r) / SC); j++) M.get(i * 4096 + j)?.forEach(f); };
export function rounds({ trees, cars }) { const T = grove(trees), M = new Map(); for (const c of cars.list) if (!c.R && !zone(c.at[0], c.at[2])) put(M, c.at[0], c.at[2], c); return (x, z, r) => { const L = T(x, z, r + 4); around(M, x, z, r, c => { if (Math.hypot(c.at[0] - x, c.at[2] - z) < r + 3) for (const u of [-.3, .3]) L.push([c.at[0] + Math.cos(c.face) * c.len * u, c.at[1] + .7, c.at[2] - Math.sin(c.face) * c.len * u, 1.25, 1.1]); }); return L; }; }
// 가는 줄 [x0, y0, z0, x1, y1, z1]: 길가의 등기둥과 그 팔. post: [x, y, 바닥 높이, 방향]
const arm = ([x, y, z, a], k) => [x - Math.sin(a) * k, z + 9.15, -(y + Math.cos(a) * k)];
export function wires(post) { const M = new Map(); for (const p of post) if (!zone(p[0], -p[1])) put(M, p[0], -p[1], p); return (x, z, r) => { const L = []; around(M, x, z, r, p => { if (Math.hypot(p[0] - x, p[1] + z) < r + 2) L.push([p[0], p[2], -p[1], p[0], p[2] + 9, -p[1]], [p[0], p[2] + 9, -p[1], ...arm(p, 2)]); }); return L; }; }
export const ban = (x, z) => !!zone(x, z);

// ── 앉을 자리: 가로등의 팔, 고가도로와 정원의 난간, 나무의 우듬지
export function perches({ by, trees: T, post, twig }) {
  const M = new Map(), add = (x, y, z) => { if (!zone(x, z)) put(M, x, z, { x, y, z }); }; let done = false;
  function* ready() {      // 난간: 위를 보는 길고 좁은 삼각형을 찾아 그 가운데에 자리를 둔다. 위에 다른 가로대가 있거나 바닥에 가까우면 뺀다
    if (done) return; const a = V(), b = V(), c = V(), u = V(), v = V(), w = V(), col = new Map(), A = []; for (const p of post) for (const k of [.9, 1.7]) add(...arm(p, k));
    for (const [n, mat] of [['T2Deck', /^(Steel|Frame)$/], ['T2Front', /^(FrameD|Silver|Concrete)$/]]) { const L = []; by[n].updateWorldMatrix(true, true); by[n].traverse(m => m.isMesh && mat.test(m.material.name) && L.push(m)); for (const o of L) {
      const p = o.geometry.attributes.position, ix = o.geometry.index, N = ix ? ix.count : p.count, at = i => ix ? ix.getX(i) : i, get = (q, i) => q.fromBufferAttribute(p, at(i)).applyMatrix4(o.matrixWorld);
      for (let t = 0; t < N; t += 3) { if (t % 6000 === 5997) yield; get(a, t); get(b, t + 1); get(c, t + 2); w.crossVectors(u.subVectors(b, a), v.subVectors(c, a)); const s = w.length(); if (w.y < s * .93 || s < .02) continue; const [e, f, g] = [[a.distanceTo(b), a, b], [a.distanceTo(c), a, c], [b.distanceTo(c), b, c]].sort((p, q) => q[0] - p[0])[0], d = s / e; if (d < .035 || d > .30 || e < .9) continue; const m = Math.max(1, Math.round(e / 1.4)); for (let i = 0; i < m; i++) { v.lerpVectors(f, g, (i + .5) / m); if (v.y > 7.9) A.push([v.x, v.y + .005, v.z]); } } yield; } }
    A.sort((p, q) => q[1] - p[1]); for (const [x, y, z] of A) { const k = `${Math.round(x * 2.5)},${Math.round(z * 2.5)}`, q = col.get(k); if (q !== undefined && q - y < 2.6) continue; col.set(k, y); add(x, y, z); } done = true;
  }
  // 우듬지: 나무의 모양마다 가장 높은 잎 다발(점 넷)의 가운데. 앉은 나무에만 마른 가지(twig)를 세우고 그 끝에 앉힌다. 키는 나무의 단위로 셈한다
  const O = new THREE.Object3D(), m = new THREE.Matrix4(), leaf = grove(T), spots = new Map(), TIP = T.sets.map(s => { if (!s) return null; const p = s[0].geometry.attributes.position, l = s[0].geometry.attributes.aL; let q = [0, -9, 0]; for (let i = 0; i < p.count; i++) if (l.getX(i) > .5) { let X = 0, Y = 0, Z = 0; for (let k = 0; k < 4; k++) { X += p.getX(i + k) / 4; Y += p.getY(i + k) / 4; Z += p.getZ(i + k) / 4; } if (Y > q[1]) q = [X, Y, Z]; i += 3; } return q; });
  const spot = i => { let q = spots.get(i); if (q !== undefined) return q; const X = T.X[i * 4], Z = T.X[i * 4 + 2], h = T.X[i * 4 + 3], t = TIP[T.id[i]]; q = null; if (h > 5 && t && !zone(X, Z)) { const v = V(...t).applyMatrix4(m.fromArray(T.M, i * 16)); q = { x: v.x, y: v.y + .05, z: v.z, i, tree: true, h: t[1], ox: X, oz: Z, c: m.elements[0], s: m.elements[2] }; if (leaf(q.x, q.z, 9).some(b => b[5] && Math.hypot(b[0] - X, b[2] - Z) > .3 && ((q.x - b[0]) ** 2 + (q.z - b[2]) ** 2) / b[3] ** 2 + ((q.y + .1 - b[1]) / b[4]) ** 2 < 1.1)) q = null; } spots.set(i, q); return q; };      // 이웃 나무의 잎 속에 묻히는 우듬지는 뺀다
  // 바람에 흔들리는 지금의 자리: trees.js의 SWAY와 같은 식. 새가 앉고 뜰 때 가지가 조금 휜다
  const bend = { q: null, x: 0, z: 0, u: 0, v: 0 }, at = (q, out) => { if (!q.tree) return out.set(q.x, q.y, q.z); const g = T.U.uWT.value * 1.1 + q.ox * .06 + q.oz * .04, w = (Math.sin(g) * .6 + Math.sin(g * 2.3 + q.h * .6) * .3) * T.wind * .09, a = w * q.c + w * .6 * -q.s, b = w * q.s + w * .6 * q.c, on = bend.q === q; return out.set(q.x + a + (on ? bend.x : 0), q.y, q.z + b + (on ? bend.z : 0)); };
  return { at, ready, cost: -4, near(x, z, r) { const L = [], put = q => { if (q && Math.hypot(q.x - x, q.z - z) < r) L.push(q); }, c = v => Math.floor(v / 48); around(M, x, z, r, put); for (let i = c(x - r); i <= c(x + r); i++) for (let j = c(z - r); j <= c(z + r); j++) for (const t of T.cells.get(i + ',' + j)?.i ?? []) if (Math.hypot(T.X[t * 4] - x, T.X[t * 4 + 2] - z) < r + 2) put(spot(t)); return L; },
    push(q, x, z) { if (!q.tree) return; if (bend.q !== q) Object.assign(bend, { q, x: 0, z: 0, u: 0, v: 0 }); bend.u += x * .25; bend.v += z * .25; },
    hold(q, dt) { for (const [p, u] of [['x', 'u'], ['z', 'v']]) { bend[u] += (-70 * bend[p] - 5 * bend[u]) * dt; bend[p] += bend[u] * dt; } if (!(twig.visible = !!q?.tree)) return; at(q, O.position); O.rotation.y = q.ox * 3.7; O.scale.set(1, .75, 1); O.updateMatrix(); twig.setMatrixAt(0, O.matrix); twig.instanceMatrix.needsUpdate = true; } };
}
