import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, HEAD, std } from './look.js';
import { D, rows, tread } from './land.js';
import { rng } from '../../../../shared/noise.js';
import { glow as points } from '../../../../shared/glow.js';
import { People, crowd } from '../../../../shared/people.js';
// 사람, 배, 등대, 빛점. 자리와 움직임은 분위기를 위해 만든 것이다
const R = rng(21), box = (w, h, d, x, y, z, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const hull = (L, W, H, c) => { const g = new THREE.BoxGeometry(L, H, W, 8, 2, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) / L + .5, y = p.getY(i) / H + .5, k = t > .55 ? 1 - Math.pow((t - .55) / .45, 2) * .96 : 1; p.setZ(i, p.getZ(i) * k * (.72 + .28 * y)); p.setY(i, p.getY(i) + (t > .5 ? Math.pow((t - .5) * 2, 2) * H * .5 * y : 0)); p.setX(i, p.getX(i) - (1 - y) * (t > .7 ? (t - .7) * L * .45 : 0)); } g.translate(0, H * .28, 0); const n = p.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const W = [.62, .63, .62], B = [.03, .08, .20], D0 = [.03, .035, .04], O = [.55, .13, .03], paint = () => std({ name: 'Boat', vertexColors: true, roughness: .55 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLamp*.42;' });
// aC.w: 0 보통, 1 오징어 배, 2 이상은 깜박이는 등대(주기 6초)
const glow = n => points(n, { uniforms: U, head: HEAD, min: '2.4', max: '110.', dim: '.26', fade: ['19000.', '1.3'], light: 'vec3 c=aC.rgb*uLamp*(aC.w>1.5?pow(max(0.,sin(uT*1.047+aC.w)),18.)*1.6+.05:aC.w>.5?uSquid:1.);' });
export class Life {
  constructor(scene) {
    this.scene = scene; this.o = new THREE.Object3D();
    // 탐방객: 길을 따라 천천히 오르내린다. 오르는 길과 내려오는 길은 한 방향이라, 끝에 닿으면 처음부터 다시 걷는다
    this.way = Object.fromEntries(['up', 'down', 'gate', 'cove', 'view'].map(k => [k, rows('way.' + k, 3)])); const road = Object.fromEntries(Object.entries(this.way).map(([k, w]) => [k, w.map(v => [v[0], v[2] + .06, -v[1]])])), mix = { hiker: 5, man: 3, woman: 4, dress: 1, child: 1 };
    const Q = rng(33), men = crowd(190, mix, 21).map((p, i) => { const k = i < 92 ? 'up' : i < 150 ? 'down' : i < 168 ? 'gate' : i < 180 ? 'cove' : 'view', one = k === 'up' || k === 'down', path = road[k], u = Q(); return { ...p, path, speed: (one || Q() < .5 ? 1 : -1) * (.48 + .40 * u), off: one ? .65 - 1.2 * u + .1 * Q() : .2 + .5 * Q(),      // 빠른 사람이 왼쪽으로 앞지른다
      ...(one && { once: true, done: q => { q.path = path; q.s = 0; q.first = true; } }) }; });
    // 전망대의 계단식 마루와 그 앞 풀밭에 서서 분화구를 본다
    crowd(26, mix, 5).forEach((p, i) => { const k = Math.floor(Q() * 5), r = -3 + k * 1.9, t = (Q() < .5 ? -1 : 1) * (2.2 + (k > 3 ? 3 : 4.4) * Q()), a = 1.02 + (Q() - .5) * 1.4; men.push({ ...p, at: [D.deck[0] + .854 * r + .52 * t, D.deck[2] + Math.max(.55 - k * .42, -.6), .52 * r - D.deck[1] - .854 * t], face: a - Math.PI / 2, act: ['photo', 'stand', 'look', 'stand', 'talk'][i % 5] }); });
    this.men = new People(scene, std, men, { ground: tread, cast: false }); for (let i = 0; i < 1578; i++) R();       // 뒤에 놓는 오징어 배의 자리가 전과 같게 난수의 차례를 맞춘다
    // 배: 우도 도항선, 어선, 우뭇개의 작은 배
    const ferry = mergeGeometries([hull(44, 11, 5, W), box(30, 3, 9.6, -3, 4.8, 0, W), box(18, 2.6, 8.4, -1, 7.5, 0, W), box(18.4, 1, 8.5, -1, 7.7, 0, D0), box(30.4, 1, 9.7, -3, 5.0, 0, B), box(2, 4, 2, -6, 10, 0, O)]), fish = mergeGeometries([hull(17, 4.4, 2.6, W), box(17, .5, 4.5, -.2, .6, 0, B), box(4.4, 2.6, 3, -3, 3.1, 0, W), box(4.5, .8, 3.1, -3, 3.5, 0, D0), box(.2, 6, .2, .5, 4.5, 0, D0), box(.2, 5, .2, 5, 4, 0, D0), box(11, .12, .12, 1, 6.2, 0, D0), box(11, .12, .12, 1, 5.7, 1.4, D0), box(11, .12, .12, 1, 5.7, -1.4, D0)]), skiff = mergeGeometries([hull(6.4, 2.1, 1.1, W), box(1.2, .8, 1.2, -.6, .9, 0, O)]);
    const mt = paint(), mk = (g, l) => { const m = new THREE.Mesh(g, mt); m.castShadow = true; m.frustumCulled = false; scene.add(m); return Object.assign(l, { m }); };
    this.boats = [mk(ferry, { kind: 'ferry', p: [[-700, 2150], [-560, 2420], [-300, 2900], [420, 3560], [720, 3700]], v: 6 }), mk(ferry, { kind: 'ferry', p: [[720, 3730], [380, 3620], [-420, 2950], [-640, 2430], [-760, 2180]], v: 6, u: .45 }), mk(fish, { kind: 'fish', p: [[900, -700], [1500, 200], [1300, 1500], [700, 1900], [900, 900]], v: 3.4, u: .1 }), mk(fish, { kind: 'fish', p: [[-300, -1200], [500, -1500], [1400, -900], [2400, 600]], v: 3, u: .5 }), mk(fish, { kind: 'fish', p: [[2600, -900], [1900, -2100], [300, -2600]], v: 2.6, u: .3 }), mk(fish, { kind: 'fish', p: [[-900, -1500], [-300, -900], [100, -1000]], v: 1.6, u: .6 }), mk(skiff, { kind: 'skiff', x: -188, y: 420, a: 2.4 }), mk(skiff, { kind: 'skiff', x: -176, y: 398, a: 2.0 }), mk(skiff, { kind: 'skiff', x: 700, y: -330, a: .6 })];
    for (const b of this.boats) if (b.p) { b.c = new THREE.CatmullRomCurve3(b.p.map(([x, y]) => new THREE.Vector3(x, 0, -y)), false, 'centripetal'); b.L = b.c.getLength(); b.u ??= .2; }
    // 오징어 배: 수평선의 흰 집어등
    this.squid = []; for (let i = 0; i < 21; i++) { const a = (i < 15 ? 52 + i * 5.2 + R() * 4 : -8 + (i - 15) * 7 + R() * 4) * Math.PI / 180, d = 7000 + R() * 7500; this.squid.push([Math.sin(a) * d, Math.cos(a) * d]); }
    this.fishers = new THREE.InstancedMesh(fish, mt, this.squid.length); this.fishers.frustumCulled = false; this.squid.forEach(([x, y], i) => { this.o.position.set(x, 0, -y); this.o.scale.setScalar(1.7); this.o.rotation.set(0, i * 1.3, 0); this.o.updateMatrix(); this.fishers.setMatrixAt(i, this.o.matrix); }); scene.add(this.fishers);
    const L = [], lamp = rows('lamps', 3); for (const [x, y, z] of lamp) L.push([x, z, -y, 1, .60, .27, 0, .34]); for (const [x, y, z, c] of rows('lighth', 4)) L.push([x, z + 11, -y, ...(c ? [6, .5, .3] : [6, 5.6, 4.6]), 2 + c * 2, 3.2]);
    for (const [x, y] of this.squid) for (const k of [-6, 0, 6]) L.push([x + k, 9.5, -y, 2.3, 2.75, 2.5, 1, 5.2]);
    for (const [x, y, n] of [[-1250, 1760, 5], [-900, 1760, 5], [-1050, 1500, 4], [-700, 1850, 3]]) for (let i = 0; i < n; i++) L.push([x + i * 60, 14, -y, 1.6, 1.45, 1.1, 0, 1.5]);
    for (const k of ['up', 'down']) this.way[k].forEach((q, i) => { if (i % 9 === 4) L.push([q[0], q[2] + .7, -q[1], .75, .46, .22, 0, .26]); }); this.nb = L.length; for (let i = 0; i < 6; i++) L.push([0, -50, 0, 1.6, 1.4, 1.05, 0, 1.1]);
    this.g = glow(L.length); const a = this.g.geometry.attributes; L.forEach((l, i) => { a.position.setXYZ(i, l[0], l[1], l[2]); a.aC.setXYZW(i, l[3], l[4], l[5], l[6]); a.aR.setX(i, l[7]); }); scene.add(this.g);
  }
  update(dt, t, hour, eye) {
    if (this.men.root.visible = hour > 5 && hour < 20.2) this.men.update(dt, eye);
    const a = this.g.geometry.attributes, y0 = U.uTide.value; let j = 0; for (const b of this.boats) { if (b.c) { b.u = (b.u + b.v * dt / b.L) % 1; const p = b.c.getPointAt(b.u), q = b.c.getTangentAt(b.u); b.m.position.copy(p); b.m.rotation.y = Math.atan2(-q.z, q.x); const k = Math.min(1, Math.min(b.u, 1 - b.u) * 30); b.m.visible = k > .06; if (j < 6) { a.position.setXYZ(this.nb + j, p.x, b.m.visible ? 7 : -60, p.z); j++; } } else { b.m.position.set(b.x, 0, -b.y); b.m.rotation.y = b.a + .05 * Math.sin(t * .4 + b.x); } b.m.position.y = y0 + .25 * Math.sin(t * .8 + b.m.position.x * .01); b.m.rotation.z = .018 * Math.sin(t * .9 + b.m.position.x); b.m.rotation.x = .022 * Math.sin(t * .7 + 1); b.m.updateMatrixWorld(); } a.position.needsUpdate = true;
  }
}
