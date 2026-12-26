import * as THREE from 'three';
import { Streets, Lamps } from '../../../../shared/street.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { Buildings } from '../../../../shared/buildings.js';
import { FACES } from '../../../../shared/shader.js';
import { rng } from '../../../../shared/noise.js';
import { std, roadStd, plain, light } from './look.js';
import { pack, land, hill, G, P, uv, sq } from './geo.js';
// 둘레의 시가지: 길, 차, 건물, 한옥, 궁궐 전각, 먼 집. 길과 건물의 자리는 OpenStreetMap
const cum = L => { let s = 0; return L.map((p, i) => s += i ? Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0); };
const near = (L, [x, y]) => { const c = cum(L); let best = [1e9, 0]; for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey))), d = Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t); if (d < best[0]) best = [d, c[i - 1] + Math.hypot(ex, ey) * t]; } return best[1]; };
export const ROADS = G.roads.map((r, i) => ({ ...r, path: r.path.map(([x, y]) => [x, 0, -y]), cross: i ? r.cross : G.cross.map(c => near(r.path, c)) }));
const rows = (n, k) => pack.rows(n, k), F32 = (a, k) => new THREE.Float32BufferAttribute(a, k);

export class City {
  constructor(scene, sun) {
    const root = this.root = new THREE.Group(); scene.add(root); const bed = (x, z) => land(x, z) - .185;
    this.streets = new Streets(root, roadStd, ROADS, { ground: bed, light, haze: 7200, lamps: { kind: 'road', step: 34 } });
    { const [x, , z] = sq(18, -61.5); this.main = this.streets.zebra.reduce((a, b) => { const d = q => Math.hypot((q.a[0] + q.b[0]) / 2 - x, (q.a[2] + q.b[2]) / 2 - z); return d(b) < d(a) ? b : a; }); }      // 사거리 북쪽의 횡단보도
    this.cars = new Cars(root, std, traffic(ROADS, { gap: 40, mix: { sedan: 5, hatch: 1.6, suv: 4, taxi: 2, van: 1, minitruck: .8, bus: 1.6, coach: .3, truck: .1, bike: .8 } }), { ground: (x, z) => bed(x, z) + .03, sun, haze: 7200 });
    const bn = pack.A('bn'), bv = pack.A('bv'), bh = pack.A('bh'), L = []; let o = 0; bn.forEach((n, i) => { const poly = []; for (let k = 0; k < n; k++) poly.push([bv[(o + k) * 2] / 10, -bv[(o + k) * 2 + 1] / 10]); o += n; const c = poly[0]; L.push({ poly, y: Math.min(...poly.map(p => hill(...p))) > 2 ? hill(...c) - .5 : 0, h: bh[i] / 10 }); });
    this.buildings = new Buildings(root, std, L, { roads: ROADS, seed: 8, haze: 7200, near: 420 });
    this.halls(root); this.far(root);
    // 광장의 등: 키 큰 공원등은 서쪽 산책로, 낮은 등은 숲 사이
    const LP = []; for (const v of [-52, -24, 20, 52, 84, 118, 146, 172, 228, 252, 288, 344, 372, 402, 430]) LP.push({ kind: 'park', at: sq(v < 28 ? -16.5 : v < 125 ? -22.4 : -18.6, v), face: 0 }); for (const v of [-40, -12, 60, 76, 92, 152, 158, 204, 212, 266, 274, 346]) LP.push({ kind: 'bollard', at: sq(v < 0 ? -32.8 : v < 110 ? -29 : -22.2, v), face: 0 }); for (const s of [-1, 1]) for (const y of [-44, -30, -16]) LP.push({ kind: 'hanok', at: [s * 18, land(s * 18, -y), -y], face: 0 });
    this.lamps = new Lamps(root, std, LP, { light, haze: 7200 });
  }
  // 담 안의 전각과 북촌, 서촌의 한옥: 벽과 휘어 오른 기와지붕을 크기만 바꿔 되풀이한다
  halls(root) {
    const R = rng(21), O = new THREE.Object3D(), roof = (n, m) => { const p = [], id = [], quad = (f, flip) => { const o = p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) p.push(...f(i / n, j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; flip ? id.push(a, b, a + 1, a + 1, b, b + 1) : id.push(a, a + 1, b, a + 1, b + 1, b); } };
      const X = .80, y = (u, v) => Math.pow(1 - u, 1.35) + .16 * u * u * Math.abs(v) ** 3; for (const s of [1, -1]) { quad((u, t) => { const v = t * 2 - 1; return [v * (X + (1 - X) * u ** 1.5), y(u, v), s * u]; }, s < 0); quad((u, t) => { const v = t * 2 - 1, e = X + (1 - X) * u; return [s * (X + (1 - X) * u), .38 * (1 - u) ** 1.2 + .16 * u * u * Math.abs(v) ** 3, v * (.55 + .45 * u)]; }, s > 0); const o = p.length / 3; p.push(s * X, 1, 0, s * X, .36, .56, s * X, .36, -.56); id.push(...s > 0 ? [o, o + 1, o + 2] : [o, o + 2, o + 1]); }
      { const o = p.length / 3; for (const x of [-.8, .8]) for (const [dy, z] of [[-.02, .06], [.10, .05], [.10, -.05], [-.02, -.06]]) p.push(x, 1 + dy, z); for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) id.push(o + a, o + a + 4, o + b, o + b, o + a + 4, o + b + 4); } { const o = p.length / 3; p.push(-1, .02, -1, 1, .02, -1, 1, .02, 1, -1, .02, 1); id.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g; };
    const v = { vpars: 'attribute vec4 aS; varying vec3 vQ; varying vec4 vS; varying vec3 vO;', vert: 'vQ=position; vS=aS; vO=normal;', pars: 'varying vec3 vQ; varying vec4 vS; varying vec3 vO;' }, side = 'float x=abs(vO.x)>.5?vQ.z*vS.z:vQ.x*vS.x, L=abs(vO.x)>.5?vS.z:vS.x, c=2.*L/max(1.,floor(2.*L/2.6+.5)), q=fract((x+L)/c), y=vQ.y*vS.y-1.2; float pal=step(1.,vS.w), cell=floor((x+L)/c);';
    const wall = plain({ roughness: .85 }, { ...v, albedo: `${side} float n0=texture2D(uN,vec2(x,y)*.2+vS.w).r; vec3 col=vec3(.52,.49,.42)*(.84+.3*n0); float hh=mix(2.2,vS.y-2.3,pal), dr=step(.13,q)*step(q,.87)*step(.95,y)*step(y,hh)*step(mix(.35,.12,pal),h21(vec2(cell,fract(vS.w)*50.))); col=mix(col,mix(vec3(.42,.34,.22),vec3(.20,.27,.20),pal)*(.72+.28*step(.14,fract(x*5.))),dr); col=mix(vec3(.21,.20,.19)*(.8+.5*n0),col,step(.85,y)); col=mix(col,mix(vec3(.13,.065,.035),vec3(.34,.075,.045),pal),max(step(min(q,1.-q)*c,mix(.10,.16,pal)),step(hh+.15,y))); col=mix(col,vec3(.045,.13,.10),pal*step(hh+.45,y)); diffuseColor.rgb=col;`, emit: `{ ${side} totalEmissiveRadiance+=vec3(1.,.62,.28)*uCity*mix(.55,.22,pal)*step(.13,q)*step(q,.87)*step(.95,y)*step(y,2.2+pal)*step(h21(vec2(cell,fract(vS.w)*31.)),.38); }` });
    const tile = plain({ roughness: .62, side: THREE.DoubleSide }, { ...v, albedo: 'float x=vQ.x*vS.x, n0=texture2D(uN,vW.xz*.12).r, fw=fwidth(x/.32), r=abs(fract(x/.32)-.5)*2.; vec3 col=vec3(.080,.084,.090)*(.7+.62*n0)*mix(.70+.66*r,1.,smoothstep(.25,.9,fw)); if(abs(vO.x)>.8&&vQ.y>.3) col=vec3(.42,.39,.33); if(vO.y<-.2) col=mix(vec3(.16,.09,.05),vec3(.05,.12,.09),step(1.,vS.w)); diffuseColor.rgb=col;', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.4)*uLamp*step(1.,vS.w)*.15;' });
    const H = [...rows('ho', 6).map(r => [...r, 0]), ...rows('ph', 6).map(r => [...r, 1])], body = new THREE.BoxGeometry(2, 1, 2).translate(0, .5, 0), nh = H.findIndex(r => r[6]), aw = new Float32Array(H.length * 4), B = new THREE.InstancedMesh(body, wall, H.length);
    const T = [[nh, 3, 5], [H.length - nh, 6, 9]].map(([c, n, m]) => { const g = roof(n, m); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4)); return new THREE.InstancedMesh(g, tile, c); }); this.grid = new Map();      // 한옥은 성긴 지붕, 궁궐은 촘촘한 지붕
    H.forEach(([x, y, a, w, d, h, pal], i) => { const gy = pal ? G.gate : Math.max(0, hill(x, -y)), s = R() * .99 + pal, e = pal ? .9 : .5; w -= e * .7; d -= e * .7; O.position.set(x, gy - 1.2, -y); O.rotation.set(0, a, 0); O.scale.set(w, h + 1.3, d); O.updateMatrix(); B.setMatrixAt(i, O.matrix); aw.set([w, h + 1.3, d, s], i * 4); O.position.y = gy + h - .1; const rw = w + e * 1.6, rd = d + e * 1.6, rh = d * .62 + .8; O.scale.set(rw, rh, rd); O.updateMatrix(); T[pal].setMatrixAt(i - pal * nh, O.matrix); T[pal].geometry.attributes.aS.array.set([rw, rh, rd, s], (i - pal * nh) * 4); const k = Math.floor(x / 60) + ',' + Math.floor(-y / 60); (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push([x, -y, a, w + .5, d + .5, gy + h + rh]); });
    body.setAttribute('aS', new THREE.InstancedBufferAttribute(aw, 4)); for (const m of [B, ...T]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); }
  }
  // 지도 자료 밖의 먼 집: 크기만 다른 상자
  far(root) {
    const F = rows('fb', 7), g = new THREE.BoxGeometry(1, 1, 1), S = new Float32Array(F.length * 4), O = new THREE.Object3D(), R = rng(4); const m = new THREE.InstancedMesh(g, plain({ roughness: .9 }, { ...FACES, albedo: `float t=fract(vR*7.3), fl=vB.y/3.2, bw=vB.x/3.4, w=max(fwidth(fl),fwidth(bw)); vec3 col=t<.35?mix(vec3(.30,.17,.12),vec3(.40,.30,.22),fract(vR*31.)):mix(vec3(.34,.335,.32),vec3(.50,.49,.46),fract(vR*17.)); float wn=step(.25,fract(bw))*step(fract(bw),.75)*step(.3,fract(fl))*step(fract(fl),.78); col*=1.-.62*mix(wn,.24,smoothstep(.25,.7,w))*step(vB.z,.5); if(vB.z>.5) col=t<.4?vec3(.10,.17,.12):vec3(.28,.275,.26); diffuseColor.rgb=col*(.8+.4*texture2D(uN,vW.xz*.004).r);`, emit: 'if(vB.z<.5){ float w2=smoothstep(.25,.7,max(fwidth(vB.y/3.2),fwidth(vB.x/3.4))), on=step(h21(floor(vec2(vB.x/3.4,vB.y/3.2))+floor(vR*999.)),.30)*step(.25,fract(vB.x/3.4))*step(fract(vB.x/3.4),.75)*step(.3,fract(vB.y/3.2))*step(fract(vB.y/3.2),.78); totalEmissiveRadiance+=mix(vec3(1.,.74,.42),vec3(.85,.93,1.),step(.6,fract(vR*13.)))*uCity*mix(on*.7,.055,w2); }' }), F.length);
    F.forEach(([x, y, z, w, d, h, a], i) => { O.position.set(x, z + h / 2 - 1, -y); O.rotation.y = a; O.scale.set(w, h + 2, d); O.updateMatrix(); m.setMatrixAt(i, O.matrix); S.set([w, h + 2, d, R()], i * 4); }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); m.frustumCulled = false; m.name = 'Far'; root.add(m);
  }
  set lamp([l, city]) { this.streets.lamp = this.cars.lamp = this.lamps.lamp = l; light.uLmK.value = l * 1.6; this.buildings.lamp = city * 1.2; }
  hit(p) { const L = this.grid.get(Math.floor(p.x / 60) + ',' + Math.floor(p.z / 60)); if (L && L.some(([x, z, a, w, d, h]) => { const c = Math.cos(a), s = Math.sin(a), X = p.x - x, Z = p.z - z; return p.y < h && Math.abs(X * c - Z * s) < w && Math.abs(X * s + Z * c) < d; })) return true; return this.buildings.hit(p.x, p.y, p.z, .6) || this.cars.hit(p); }
  // 신호를 앞당겨 사거리의 보행 신호를 켠다. 그 시점을 고르면 건너는 사람이 바로 보인다
  cross(camera) { for (let i = 0; i < 80 && !this.main.go(); i++) this.streets.update(1, camera); }
  update(dt, hour, camera) { this.streets.update(dt, camera); this.cars.share = flow(hour); this.cars.update(dt, camera); this.buildings.update(camera); this.lamps.update(camera); }
}
