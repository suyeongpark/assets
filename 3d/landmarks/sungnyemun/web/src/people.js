import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { People, crowd } from '../../../../shared/people.js';
import { Animals, around } from '../../../../shared/animals.js';
import { night, U } from './look.js';
import { GY, PLAZA, inPoly } from './ground.js';
import { signal } from './traffic.js';
// 파수꾼과 구경 온 사람들, 새와 고양이. 구경꾼과 동물의 모습은 공용 모듈(shared/people.js, animals.js)이 만들고 여기서는 자리와 움직임을 정한다
const PI = Math.PI, turn = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); };
// 앞을 지키는 다섯(가운데 한 사람은 수문장)과 뒤뜰에서 기다리는 교대조의 자리: [x, z, 바라보는 방향(0이면 앞)]
const FRONT = [[-1.9, 9.4, 0], [-3.9, 7.6, 0], [3.9, 7.6, 0], [-9.2, 7.6, 0], [9.2, 7.6, 0]], REAR = [[0, -15.2, 0], [-.6, -16.9, 0], [.6, -16.9, 0], [-.6, -18.5, 0], [.6, -18.5, 0]], FIXED = [[-4.6, -7.6, PI], [4.6, -7.6, PI]];
const SPEED = 1.25;
export class Guards {
  // 모형은 문 모델에 들어 있다. body, leg: 종류(0 군사, 1 수문장)마다 그릴 조각들 [모양, 재질]
  constructor(scene, { body, leg }) {
    this.g = []; [FRONT, REAR].forEach((S, t) => S.forEach((p, i) => this.g.push({ team: t, i, kind: i ? 0 : 1, x: p[0], z: p[1], h: p[2], gait: 0, bow: 0, path: null }))); FIXED.forEach((p, i) => this.g.push({ team: 2, i, kind: 0, x: p[0], z: p[1], h: p[2], gait: 0, bow: 0 }));
    const im = ([geo, mat], n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }, count = k => this.g.filter(g => g.kind === k).length;
    this.body = [0, 1].map(k => body[k].map(p => im(p, count(k)))); this.leg = [0, 1].map(k => leg[k].map(p => im(p, count(k) * 2))); this.on = 0; this.t = 0; this.duty = 0; this.cat = null; this.update(0);
  }
  // 바로 앞에 고양이(cat: 자리나 null)가 있으면 4초까지 기다린다
  wait(g, dt) { const c = this.cat, a = c && c.x - g.x, b = c && c.z - g.z, on = !!c && c.y < 1 && Math.hypot(a, b) < 1.1 && a * Math.sin(g.h) + b * Math.cos(g.h) > 0; g.held = on ? (g.held ?? 0) + dt : 0; return on && g.held < 4; }
  // 교대: 1 교대조가 홍예를 지나 앞으로  2 마주 보고 인사  3 자리를 바꾼다  4 근무를 마친 조가 뒤뜰로
  start() { if (this.on) return; this.on = 1; this.t = 0; const N = this.g.filter(g => g.team === 1 - this.duty); N.forEach(g => { const F = FRONT[g.i], lane = g.i ? (g.i % 2 ? -.6 : .6) : 0; g.wait = 0; g.end = PI; g.path = [[lane, 11.4 + (g.i > 2 ? 0 : .8)], [F[0], g.i ? 11.4 : 12.2], [F[0], g.i ? 9.7 : 11.2]]; }); }
  stage(k) {
    this.on = k; this.t = 0; const New = this.g.filter(g => g.team === 1 - this.duty), Old = this.g.filter(g => g.team === this.duty);
    if (k === 3) { Old.forEach(g => { const F = FRONT[g.i], s = F[0] < 0 ? 1 : -1; g.wait = 0; g.end = PI; g.path = [[F[0] + s * 1.15, F[1] + .3], [F[0] + s * 1.15, F[1] + 2.1]]; }); New.forEach(g => { const F = FRONT[g.i]; g.wait = 2.2; g.end = 0; g.path = [[F[0], F[1]]]; }); }
    if (k === 4) Old.forEach(g => { const R = REAR[g.i], lane = g.i ? (g.i % 2 ? -.6 : .6) : 0; g.wait = g.i ? (g.i > 2 ? 3.2 : 1.6) : 0; g.end = 0; g.path = [[lane, 11.6], [lane, -12.5], [lane + (lane < 0 ? -1.2 : 1.2), -14.5], [lane + (lane < 0 ? -1.2 : 1.2), -19.6], [R[0], -19.6], [R[0], R[1]]]; });
  }
  update(dt) {
    let busy = false; this.t += dt;
    for (const g of this.g) {
      let v = 0; if (g.path) { if (g.wait > 0) { g.wait -= dt; busy = true; } else if (g.path.length && this.wait(g, dt)) busy = true; else if (g.path.length) { const [x, z] = g.path[0], a = x - g.x, b = z - g.z, d = Math.hypot(a, b), step = SPEED * dt; busy = true; v = 1; if (d <= step) { g.x = x; g.z = z; g.path.shift(); } else { g.h = turn(g.h, Math.atan2(a, b), dt * 5); g.x += a / d * step; g.z += b / d * step; } } else { const d = Math.abs(Math.atan2(Math.sin(g.end - g.h), Math.cos(g.end - g.h))); if (d > .03) { g.h = turn(g.h, g.end, dt * 4); busy = true; } else { g.h = g.end; g.path = null; } } }
      g.amp = (g.amp ?? 0) + (v - (g.amp ?? 0)) * Math.min(1, dt * 8); if (g.amp > .02) g.gait += dt * 6.6; g.bow = this.on === 2 && g.team < 2 ? Math.sin(Math.min(1, Math.max(0, (this.t - .8) / 2.4)) * PI) * .34 : g.bow * .9;
    }
    if (this.on === 1 && !busy) this.stage(2); else if (this.on === 2 && this.t > 3.8) this.stage(3); else if (this.on === 3 && !busy) this.stage(4); else if (this.on === 4 && !busy) { this.on = 0; this.duty = 1 - this.duty; this.done?.(); }
    const n = [0, 0], M = new THREE.Matrix4(), B = new THREE.Matrix4(), L = new THREE.Matrix4(), o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    for (const g of this.g) { const k = g.kind, i = n[k]++, s = Math.sin(g.gait) * g.amp; o.position.set(g.x, Math.abs(Math.cos(g.gait)) * .035 * g.amp, g.z); o.rotation.set(g.bow, g.h, 0); o.updateMatrix(); B.copy(o.matrix); this.body[k].forEach(m => m.setMatrixAt(i, B)); o.rotation.set(0, g.h, 0); o.updateMatrix(); for (const e of [1, -1]) { L.makeRotationX(-s * e * .46).setPosition(e * .10, .86, 0); M.multiplyMatrices(o.matrix, L); this.leg[k].forEach(m => m.setMatrixAt(i * 2 + (e > 0 ? 0 : 1), M)); } }
    for (const l of [...this.body, ...this.leg].flat()) l.instanceMatrix.needsUpdate = true; return busy || this.on > 0;
  }
}

// ── 구경 온 사람과 길 가는 사람. 길 [x, z]의 끝에 닿으면 돌아선다: 앞뜰과 홍예, 뒤뜰, 성벽 밑, 인도, 시장 골목
const WAYS = [[[-1, 78], [-6, 52], [-3, 26], [1.2, 13], [1.2, -9], [6, -22]], [[2, 90], [-9, 48], [-8, 24], [-14, 14]], [[4, 84], [-4, 55], [6, 22], [11, 12]], [[4, 24], [.6, 12], [.6, -9], [5, -22], [-7, -26]], [[24, 22], [42, 41], [51, 49]], [[-6, -14], [7, -13], [2, -27], [-7, -24]], [[-69.5, 12], [-68.6, 22], [-65.6, 31], [-62.8, 39], [-63.6, 45], [-66.8, 51], [-71.5, 57]], [[-67.5, -43], [-60, -66], [-76, -108]]];
const STREET = [[[62, -12], [84, 12], [98, 32], [108, 37.2], [119, 43]], [[119, 43], [130, 49.6], [141, 55], [152, 60.8], [163, 66.4]], [[92, 8], [70, -19], [47, -45], [28, -76]]], ALLEY = [[[119.8, 46.6], [123, 43.5], [138, 29], [154, 15.5]], [[119.4, 46.4], [130, 37.5], [154, 15], [178, -4], [203, -25]], [[154, 14], [176, -4], [203, -26]], [[154, 15], [134, -8], [113, -31], [95, -54]], [[114, -33], [126, -43], [138, -53], [164, -76]]];
const CROSS = 14, XA = [-60, -77.5], XB = [-17, -104];      // 횡단보도 양 끝 (x, z)
const MIX = { man: 9, woman: 9, dress: 2.4, child: 2.2, traveler: 1.6, hiker: .8, hanbokF: .9, hanbokM: .5 }, face = (a, b) => Math.atan2(a[1] - b[1], b[0] - a[0]), at = (kind, act, p, to, o) => ({ kind, act, at: [p[0], 0, p[1]], face: face(p, to), ...o });
// 제자리에 선 사람: 문을 찍거나 올려다보는 사람, 이야기하는 사람
const STAND = [at('man', 'photo', [-6.4, 33], [0, 5]), at('woman', 'stand', [-5.6, 27.6], [-6.4, 33]), at('traveler', 'look', [3.4, 25], [0, 6]), at('hanbokF', 'stand', [2.2, 17.4], [3.6, 23]), at('hanbokM', 'stand', [3.0, 17.2], [3.6, 23]), at('woman', 'photo', [3.7, 22.6], [2.6, 17]), at('man', 'talk', [-11.8, 24], [-10.6, 24.6]), at('woman', 'talk', [-10.6, 24.6], [-11.8, 24]), at('child', 'look', [-1.2, 21.5], [0, 6]), at('dress', 'look', [-.4, 22.1], [0, 6]), at('man', 'look', [0.4, 56], [0, 6]), at('woman', 'photo', [6.6, -23.4], [0, -6])];
// 정해진 시점에서는 카메라 바로 앞을 지나는 사람과 새를 9m부터 옅게 하고 6m 안에서는 그리지 않는다. 걸어 다닐 때는 그대로 보인다
const faded = (o, p) => night(o, { ...p, albedo: 'if(uClear>.5&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=smoothstep(6.,9.,distance(vW,cameraPosition))) discard;' + (p.albedo ?? '') });
const ground = (x, z) => inPoly(PLAZA, x, -z) ? .025 : GY(x, z);
export class Walkers {
  // spots: 시장의 상인과 손님이 설 자리, props: 앉을 벤치
  constructor(scene, stalls, benches) {
    const r = rng(77), go = (n, W, wide, seed) => crowd(n, MIX, seed).map((p, i) => ({ ...p, path: W[i % W.length].map(([x, z]) => [x, 0, z]), off: .1 + r() * wide })); this.r = r;
    const cross = this.cross = crowd(CROSS, MIX, 9).map((p, i) => ({ ...p, h: undefined, at: [0, 0, 0], u: 0, side: i % 2, lag: r() * 3, o: (r() - .5) * 2, hurry: 1.05 + r() * .35 }));
    const sat = benches.slice(0, 5).map((b, i) => ({ kind: ['man', 'woman', 'traveler', 'dress', 'man'][i], act: 'sit', seat: .43, at: [b.at[0] + Math.cos(b.face ?? 0) * .02 - Math.sin(b.face ?? 0) * (i % 2 ? .4 : -.4), b.at[1], b.at[2] - Math.sin(b.face ?? 0) * .02 - Math.cos(b.face ?? 0) * (i % 2 ? .4 : -.4)], face: b.face ?? 0 }));
    this.P = new People(scene, faded, [...cross, ...go(64, WAYS, .9, 5), ...go(40, STREET, 1.1, 6), ...STAND, ...sat], { ground, near: 26, far: 600, keep: 1.4, cast: false });
    this.M = new People(scene, faded, [...go(46, ALLEY, 1.0, 7), ...stalls], { ground, near: 20, far: 300, keep: 1.2, cast: false });
    const open = (x, z) => inPoly(PLAZA, x, -z) && Math.abs(x) > 16.5 || inPoly(PLAZA, x, -z) && z > 10;
    this.A = new Animals(scene, faded, [...around('pigeon', 20, [12, 0, 25], 4, { keep: open }, 3), ...around('sparrow', 12, [-20, 0, 27], 4, {}, 4), ...around('magpie', 3, [21, 0, 28], 6, {}, 5), { kind: 'magpie', act: 'fly', at: [10, 26, 20], r: 26, speed: 8 }, { kind: 'cat', act: 'sit', at: [125.6, 0, 46.2], face: 2.2 }, { kind: 'cat', act: 'lie', at: [8.6, 0, -30.6], face: 1 }, { kind: 'dog', with: this.P.list[CROSS + 7] }], { ground });
  }
  update(dt, hour, cam) {
    const crowd = hour < 5.5 ? .06 : hour < 8 ? .4 : hour < 20 ? 1 : hour < 23 ? .5 : .15, walk = signal.phase === 2, eye = cam.position;
    for (const p of this.cross) {      // 초록불이 켜지면 저마다 조금씩 늦게 출발하고, 빨간불이면 기다린다
      const T = 50.5; let go = 0; if (walk && signal.into > p.lag * .6 + 1.6 && p.u < 1) go = 1; else if (!walk && p.u > 0 && p.u < 1) go = 1; else if (!walk && signal.phase === 3 && p.u >= 1) { p.u = 0; p.side = 1 - p.side; } if (go) p.u = Math.min(1, p.u + dt * 3.6 * p.hurry / T);
      const A = p.side ? XB : XA, B = p.side ? XA : XB, L = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L, back = p.u > 0 && p.u < 1 ? 0 : p.lag * .5; p.at[0] = A[0] + (B[0] - A[0]) * p.u + nx * p.o * 1.5 - nz * 0 - (p.u < 1 ? 1 : -1) * (B[0] - A[0]) / L * back; p.at[2] = A[1] + (B[1] - A[1]) * p.u + nz * p.o * 1.5 - (p.u < 1 ? 1 : -1) * (B[1] - A[1]) / L * back; p.pace = go ? 1.5 * p.hurry : 0; const f = face(A, B); p.face += Math.atan2(Math.sin(f - p.face), Math.cos(f - p.face)) * Math.min(1, dt * 4);
    }
    this.P.keep = U.uClear.value ? 6 : 1.4; this.M.keep = U.uClear.value ? 6 : 1.2; this.P.share = crowd; this.M.share = crowd * (hour > 9 && hour < 22 ? 1 : .4); this.P.update(dt, eye); const far = Math.hypot(eye.x - 140, eye.z - 30) > 150; this.M.root.visible = !far; if (!far) this.M.update(dt, eye); this.A.root && (this.A.root.visible = hour > 5.5 && hour < 20); if (hour > 5.5 && hour < 20) this.A.update(dt, eye, this.P.list);
  }
}
