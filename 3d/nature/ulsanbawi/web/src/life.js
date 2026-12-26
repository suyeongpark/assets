import * as THREE from 'three';
import { U, HEAD, std, NIGHTL } from './look.js';
import { D, rows, small, height } from './data.js';
import { rng } from '../../../../shared/noise.js';
import { S } from './day.js';
import { glow as points } from '../../../../shared/glow.js';
import { flock as herd, pose, birdMove } from '../../../../shared/flock.js';
import { People, crowd } from '../../../../shared/people.js';
import { Cars, traffic } from '../../../../shared/cars.js';
// 등산객, 까마귀, 미시령로의 차, 마을의 불빛. 움직임은 분위기를 위해 만든 것이다 (새의 움직임과 glow는 백록담의 life.js에서 가져옴)
const R = rng(21);
const MOVE = { bird: birdMove(false) };
// 바위를 미는 몸짓. 공용 모듈의 관절 차례(엉덩이, 무릎, 어깨, 팔꿈치 좌우, 허리, 고개 숙임과 돌림, 팔 벌림, 두 손 모음, 앞뒤)로 적었다
const REST = [.02, -.02, .03, .03, .02, .02, .16, .16, 0, .04, 0, .06, 0, 0], PUSH = [.55, -.42, .62, .10, 1.12, 1.12, .92, .92, .30, -.18, 0, .04, .10, 0];
const glow = n => points(n, { uniforms: U, head: HEAD, wide: false, min: '1.9', max: '40.', dim: '.30', fade: ['42000.', '1.3'], more: '*(.86+.14*sin(uT*(2.+fract(position.x)*3.)+position.z))', core: ['a*a', '.9', '.40', '1.2'] });      // 먼 불빛은 아른거린다
export class Life {
  constructor(scene, sun) {
    const flock = (n, N) => { const I = herd(std, small(n), N, MOVE[n], { bird: n === 'bird', emit: NIGHTL }); scene.add(I); return I; };
    // 등산객. 서 있는 사람(정상, 쉼터, 흔들바위 둘레)과 흔들바위를 미는 사람. 해가 움직일 때만 그림자 지도를 그리므로, 걷는 사람은 발밑 어둠만 둔다
    const still = rows('crowd', 4), kind = (() => { const k = crowd(200, { hiker: 7, man: 1.5, woman: 2.5, child: .4 }, 6); let i = 0; return () => k[i++]; })(), at = p => [p[0], p[2], -p[1]]; still.forEach(() => R()); this.pusher = { kind: 'hiker', at: at([D.push[0] - .15 * Math.cos(D.push[3]), D.push[1] - .15 * Math.sin(D.push[3]), D.push[2]]), face: D.push[3], act: 'stand', top: [.35, .04, .03] };
    this.men = new People(scene, std, [...still.map((p, i) => ({ ...kind(), at: at(p), face: p[3], act: ['photo', 'look', 'stand', 'talk', 'stand'][i % 5] })), this.pusher], { near: 24, far: 1200, keep: 1.7, seed: 9 });
    // 계단과 산길을 오가는 사람. 오른쪽으로 걷는다. 흔들바위 아래쪽(z > 737)의 숲길에서는 비탈진 땅에 발을 맞춘다
    const walk = []; for (const [n, N, off] of [['climb', 34, .55], ['woods', 26, 1.0]]) { const w = rows(n, 3), path = w.slice(0, w.length - (n === 'climb' ? 12 : 2)).map(p => [p[0], p[2] + .03, -p[1]]), L = path.reduce((a, p, i) => i ? a + Math.hypot(p[0] - path[i - 1][0], p[2] - path[i - 1][2]) : 0, 0); for (let i = 0; i < N; i++) { const d = R() < .55 ? 1 : -1, s = R() * L, v = n === 'climb' ? .34 + .16 * R() : .55 + .3 * R(); walk.push({ ...kind(), n, path, s, pace0: v, speed: d * v, off: off * (.45 + .2 * R()) }); R(); } }
    this.walkers = new People(scene, std, walk, { near: 24, far: 1200, keep: 1.7, cast: false, seed: 5, ground: (x, z) => z > 737 ? height(x, -z) + .02 : null }); for (const m of walk) m.pace0 = m.speed; for (let i = 0; i < 2 * (still.length + 60) + 1; i++) R();       // 뒤에 놓는 새와 불빛의 자리가 전과 같게 난수의 차례를 맞춘다
    this.fly = []; for (let i = 0; i < 16; i++) { const k = i < 7 ? [D.top[0] - 50 - 60 * R(), D.top[1] + 30 + 60 * R(), 800 + 26 * R()] : [-500 + 700 * R(), 380 - 480 * R(), 880 + 40 * R()]; this.fly.push({ c: k, r: 18 + 46 * R(), e: .5 + .5 * R(), w: (R() < .5 ? -1 : 1) * (8 + 3 * R()), p: R() * 6.28, k: R() * 9 }); } this.bm = flock('bird', 16);
    // 미시령로의 차
    const road = rows('road', 3).map(p => [p[0], p[2], -p[1]]); this.cars = new Cars(scene, (o, p) => std(o, { ...p, emit: NIGHTL }), traffic([{ path: road, two: true, lanes: 1, lw: 3.4, off: .1, speed: 16 }], { gap: road.length * 12 / 27, mix: { sedan: 5, suv: 3.4, hatch: 1, van: 1, minitruck: .8, truck: .5, coach: .5 } }), { sun, haze: 12000 }); for (let i = 0; i < 162; i++) R();
    // 도로와 속초 시내, 신흥사의 불빛, 먼바다의 오징어 배
    const L = rows('lamps', 3), T = rows('town', 6).filter((_, i) => i % 2 === 0), Q = rows('lights', 4), n = L.length + T.length + Q.length + 40; this.g = glow(n); const q = this.g.geometry.attributes; let i = 0; const put = (x, y, z, k, r) => { q.position.setXYZ(i, x, z, -y); q.aC.setXYZ(i, ...k); q.aR.setX(i++, r); }; for (const l of L) put(l[0], l[1], l[2], R() < .7 ? [1.5, .92, .42] : [1.2, 1.2, 1.1], 7 + 5 * R()); for (const t of T) put(t[0], t[1], t[2] + 4 + t[5] * R(), R() < .6 ? [1.3, .85, .45] : R() < .6 ? [1.1, 1.15, 1.1] : [.6, .9, 1.4], 6 + 6 * R()); for (const l of Q) put(l[0], l[1], l[2], [1.4, .78, .34], 1.7 * l[3]); while (i < n) put(24000 + 22000 * R(), -16000 + 38000 * R(), 12, [2.4, 2.9, 2.6], 30); scene.add(this.g);
  }
  // 길을 걷기 시작할 때 앞을 막는 사람을 멀리 보낸다. 걷는 동안 앞서가는 사람은 걸음을 맞춰 거리를 둔다. n: 길, s: 길의 몇째 점에 있는지
  clear(n, s) { for (const m of this.walkers.list) if (m.n === n) { const a = m.cum[Math.min(m.cum.length - 1, s | 0)]; if (m.s > a - 4 && m.s < a + 22) { m.s = (a + 22 + (m.s - a + 4) * 1.5) % m.long; m.first = true; } } }
  update(dt, t, hour, push, cam, walk) {
    const day = hour > 5.4 && hour < 19, eye = cam.position; this.men.root.visible = this.walkers.root.visible = day; this.g.visible = S.lamp > .001;
    if (day) {
      const p = this.pusher; if (push > .01) p.J = REST.map((v, i) => v + (PUSH[i] - v) * (i > 3 && i < 8 ? Math.min(1, push * 2.5) : push)); this.men.update(dt, eye);
      for (const m of this.walkers.list) { const a = walk && m.n === walk.n && m.dir > 0 ? m.cum[Math.min(m.cum.length - 1, walk.s | 0)] : 1e9; m.speed = m.pace0 + (m.s > a && m.s < a + 20 ? .9 : 0); } this.walkers.update(dt, eye);
    }
    this.cars.lamp = S.lamp; this.cars.update(dt, cam);
    const Q = this.bm.geometry.attributes.aP; this.bm.visible = S.night < .5; this.fly.forEach((c, i) => { const v = c.w / c.r, a = c.p + t * v, x = c.c[0] + Math.cos(a) * c.r, y = c.c[1] + Math.sin(a) * c.r * c.e, h = c.c[2] + 3.5 * Math.sin(t * .31 + c.k) + 1.5 * Math.sin(t * .83 + c.p), dx = -Math.sin(a) * v, dy = Math.cos(a) * c.e * v, fl = Math.max(0, Math.sin(t * .55 + c.k * 3)); Q.setXYZ(i, c.k * 3, .12 + .62 * Math.min(1, fl * 2.2), 0); pose(this.bm, i, x, h, -y, Math.atan2(dy, dx), 1.3, .06 * Math.cos(t * .31 + c.k), (v > 0 ? -1 : 1) * .38); }); Q.needsUpdate = true; this.bm.instanceMatrix.needsUpdate = true;
  }
}
