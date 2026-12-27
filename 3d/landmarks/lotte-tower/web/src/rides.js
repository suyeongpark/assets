import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import ISLE from './isle.json';
import { People } from '../../../../shared/people.js';
import { glowing } from './look.js';
const dim = glowing(0, 'vec3(1.)');      // 셰이더를 호숫가 사람들과 함께 쓴다. 여기서는 등불을 받지 않는다
// 움직이는 것: 섬의 놀이기구와 열차, 꼭대기의 외벽 청소 곤돌라. 물체는 모델(이름 Ride*, Gondola*)에서 가져온다
const TIP = 556.9, V = new THREE.Vector3(), E = new THREE.Vector3(), smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 함께 움직이는 조각들을 한 그물로 합친다. 재질은 이미 하나로 접혀 있다(fold.js)
const weld = o => { const L = []; o.traverse(m => m.isMesh && L.push(m)); if (L.length < 2) return L[0]; const q = new THREE.Mesh(mergeGeometries(L.map(m => m.geometry)), L[0].material); L.forEach(m => m.removeFromParent()); q.receiveShadow = true; o.add(q); return q; };
// 닫힌 선로를 거리로 따라간다
class Track {
  constructor(P) { this.p = P.map(q => new THREE.Vector3(q[0], q[2], -q[1])); this.s = [0]; const n = P.length; for (let i = 0; i < n; i++) this.s.push(this.s[i] + this.p[i].distanceTo(this.p[(i + 1) % n])); this.L = this.s[n]; }
  put(o, d) {
    d = ((d % this.L) + this.L) % this.L; let a = 0, b = this.p.length; while (b - a > 1) { const m = (a + b) >> 1; this.s[m] <= d ? a = m : b = m; }
    const p = this.p[a], q = this.p[(a + 1) % this.p.length], r = this.p[(a + 2) % this.p.length], f = (d - this.s[a]) / (this.s[a + 1] - this.s[a]); o.position.lerpVectors(p, q, f); V.subVectors(q, p).normalize().multiplyScalar(1 - f * .5).addScaledVector(r.clone().sub(q).normalize(), f * .5);
    o.rotation.set(0, Math.atan2(-V.z, V.x), Math.atan2(V.y, Math.hypot(V.x, V.z)), 'YXZ');
  }
}
export class Rides {
  constructor(node, scene) {
    const g = n => node(new RegExp('^' + n + '$'))[0]; this.o = {}; for (const n of ['RideHorse', 'RideDrop', 'RideBungee', 'RideSwing', 'RideDisc', 'RideDisk', 'Gondola', 'GondolaRope']) this.o[n] = g(n);
    for (const o of node(/^Ride|^Gondola/)) { weld(o); o.traverse(m => { m.castShadow = false; }); }      // 그림자는 가끔만 다시 그리므로 움직이는 것은 뺀다
    this.loop = new Track(ISLE.loop); this.flume = new Track(ISLE.flume); // 열차와 배는 한 그물을 여러 번 그린다. 물체(Object3D)는 자리만 맡는다
    const line = (n, k, track) => { const o = g(n), m = weld(o), im = new THREE.InstancedMesh(m.geometry, m.material, k), box = new THREE.Box3().setFromPoints(track.p); o.removeFromParent(); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.receiveShadow = true; im.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); im.boundingSphere.radius += 6; scene.add(im); return Object.assign(Array.from({ length: k }, () => new THREE.Object3D()), { im }); };
    this.cars = line('RideCar', 10, this.loop); this.boats = line('RideBoat', 4, this.flume); this.disk0 = this.o.RideDisk.position.clone(); const { RideSwing: s, RideDisc: d } = this.o; this.yaw = s.rotation.y; d.position.set(0, -ISLE.arm, 0); d.rotation.set(0, 0, 0); s.add(d); s.rotation.order = 'YXZ';
    // 탄 사람. 기울거나 도는 기구에는 사람 묶음을 통째로 매달고, 열차와 배의 사람은 자리를 옮긴다
    const who = (n, i, o) => { const [x, y, z, a, sit] = ISLE.seats[n][i]; return { kind: ['man', 'woman', 'man', 'woman', 'dress'][i % 5 === 4 && n === 'RideHorse' ? 4 : i % 4], act: sit ? 'sit' : 'talk', seat: .45, h: 1.6 + (i * 7 % 5) * .035, at: [x, z - (sit ? .45 : 0), -y], face: a, o, l: [x, z - (sit ? .45 : 0), -y], a }; };
    this.on = [['RideHorse', o0 => o0.RideHorse], ['RideDrop', o0 => o0.RideDrop], ['RideBungee', o0 => o0.RideBungee], ['RideDisc', () => d], ['RideDisk', o0 => o0.RideDisk], ['Gondola', o0 => o0.Gondola]].map(([n, f]) => { const o = f(this.o), k = n === 'RideDisc' || n === 'RideDisk' ? 1 : 0; return { o, far: n === 'Gondola' ? 160 : 420, P: new People(o, dim, ISLE.seats[n].map((_, i) => who(n, i)).filter((_, i) => n === 'Gondola' || (i * 7 + k) % 5), { near: 40, far: 1e4, keep: 0, cast: false, blob: 0 }) }; });
    this.mov = [['RideCar', this.cars], ['RideBoat', this.boats]].flatMap(([n, L]) => L.flatMap((o, j) => ISLE.seats[n].map((_, i) => who(n, i, o)).filter((_, i) => (i * 3 + j) % 4))); this.P = new People(scene, dim, this.mov, { near: 40, far: 420, cast: false, blob: 0 }); this.hidden = [this.P.root, ...this.on.map(e => e.P.root)];
  }
  update(dt, T, cam) {
    const o = this.o; o.RideHorse.rotation.y = T * .42;
    { const t = (T % 34) / 34, h = t < .5 ? 5 + 57 * Math.min(1, t / .45) : t < .62 ? 62 : t < .70 ? 62 - 52 * Math.pow((t - .62) / .08, 2) : 10 - 5 * Math.min(1, (t - .70) / .08); o.RideDrop.position.y = h; o.RideDrop.rotation.y = T * .25; }
    { const t = T % 22; o.RideBungee.position.y = t < 7 ? 3 + 31 * smooth(0, 6, t) : t < 18 ? 14 + 20 * Math.cos((t - 7) * 1.7) * Math.exp(-(t - 7) * .24) - 4 * smooth(7, 9, t) : 10 - 7 * smooth(18, 21, t); }
    { const e = .25 + .75 * Math.pow(Math.sin(T * .035), 2), th = 1.15 * e * Math.sin(T * 1.05); o.RideSwing.rotation.set(th, this.yaw, 0); o.RideDisc.rotation.y = T * .8; }
    { const [R, z, a] = ISLE.half, p = 1.12 * Math.sin(T * .95), x = R * Math.sin(p); o.RideDisk.position.set(this.disk0.x + x * Math.cos(a), z + R * (1 - Math.cos(p)), this.disk0.z - x * Math.sin(a)); o.RideDisk.rotation.set(0, a, p, 'YXZ'); }
    this.cars.forEach((c, i) => this.loop.put(c, T * 4.2 - (i % 5) * 3.5 - (i > 4 ? this.loop.L / 2 : 0))); this.boats.forEach((b, i) => this.flume.put(b, T * 3 + i * this.flume.L / 4)); for (const L of [this.cars, this.boats]) { L.forEach((c, i) => { c.updateMatrix(); L.im.setMatrixAt(i, c.matrix); }); L.im.instanceMatrix.needsUpdate = true; }
    { const y = 515 + 21 * Math.sin(T * .012 + .9); o.Gondola.position.y = y; o.GondolaRope.scale.y = TIP - y - 2.2; }
    for (const r of this.on) { r.o.updateWorldMatrix(true, false); E.setFromMatrixPosition(r.o.matrixWorld); r.P.root.visible = E.distanceTo(cam) < r.far; if (r.P.root.visible) r.P.update(dt, r.o.worldToLocal(E.copy(cam))); }
    if (this.P.root.visible = Math.hypot(cam.x + 235, cam.y, cam.z - 410) < 520) { for (const p of this.mov) { E.set(...p.l).applyMatrix4(p.o.matrix); p.at[0] = E.x; p.at[1] = E.y; p.at[2] = E.z; p.face = p.a + p.o.rotation.y; } this.P.update(dt, cam); }
  }
}
