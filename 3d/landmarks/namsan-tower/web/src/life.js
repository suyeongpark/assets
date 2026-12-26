import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { flock, pose, birdMove } from '../../../../shared/flock.js';
import { Path, track } from './geo.js';
import { std } from './look.js';
// 움직이는 것: 케이블카 두 대와 새
const CABLE = new Path(track('cable'));
// 두 차는 한 줄에 매달려 번갈아 오르내린다. 실제 빠르기(초당 3.2m)의 세 배로 줄여 한 번에 약 1분이 걸린다
const RUN = CABLE.L / 9.6, STAY = 9, CYC = 2 * (RUN + STAY), ease = t => { const a = .06, v = 1 / (1 - a); return t < a ? v * t * t / (2 * a) : t > 1 - a ? 1 - v * (1 - t) * (1 - t) / (2 * a) : v * (t - a / 2); };
export class Life {
  constructor(scene, cabins) {
    this.cabins = cabins; this.t = STAY + 7; const r = rng(5);
    // 까치와 비둘기
    const part = (g, c, k = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, k], i * 4); g.setAttribute('aC', new THREE.BufferAttribute(a, 4)); return g; }, wing = s => { const v = [[.10, 0, 0], [-.09, 0, 0], [.05, 0, .30], [-.10, 0, .30], [-.10, 0, .52]], f = [[0, 1, 2], [1, 3, 2], [2, 3, 4]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap(i => [v[i][0], .02, v[i][2] * s]), 3)); g.computeVertexNormals(); return g; };
    const bird = mergeGeometries([part(new THREE.SphereGeometry(.075, 8, 6).scale(2.1, .85, .85), [30, 30, 36]), part(new THREE.SphereGeometry(.05, 7, 5).translate(.17, .03, 0), [20, 20, 24]), part(new THREE.SphereGeometry(.06, 7, 5).scale(1.2, .6, .8).translate(.02, -.03, 0), [226, 224, 216]), part(new THREE.BoxGeometry(.24, .012, .06).translate(-.24, .01, 0), [24, 30, 46]), part(wing(-1), [34, 38, 50], 1), part(wing(1), [34, 38, 50], 2)]);
    this.nb = 22; this.birds = flock(std, bird, this.nb, birdMove(false), { bird: true, emit: '' }); this.birds.castShadow = false; scene.add(this.birds); const C = [[-20, 26, 50, 38], [30, 60, -40, 46], [-90, 30, 100, 42]]; this.fl = Array.from({ length: this.nb }, (_, i) => { this.birds.geometry.attributes.aP.setXYZ(i, r() * 6.28, .55, 0); return { c: C[i % 3], a: r() * 6.28, r: .6 + r() * .6, h: r() * 9, v: .12 + r() * .08 }; });
  }
  // 차 k의 자리: [x, y, 줄의 높이, 앞쪽 방향, 멈춰 있는지]
  car(k) {
    const t = (this.t + k * CYC / 2) % CYC, up = t < CYC / 2, u = up ? t : t - CYC / 2, go = Math.max(0, u - STAY) / RUN, e = ease(Math.min(1, go)), s = CABLE.L * (up ? 1 - e : e), [x, y, z, a] = CABLE.at(s), lane = k ? -2.6 : 2.6, head = up ? a + Math.PI : a; // 자료의 줄은 위에서 아래로 놓였다
    const back = up ? a : a + Math.PI, turn = u < STAY ? Math.min(1, Math.max(0, (u - 2) / 4)) : 1, m = turn * turn * (3 - 2 * turn); return [x - Math.sin(a) * lane, y + Math.cos(a) * lane, z, back + Math.PI * m, u < STAY, up, a, head];
  }
  // 차 안에서 내다보는 쪽. 내려갈 때는 시내를, 올라갈 때는 탑을 본다
  heading(k) { return this.car(k)[3]; }
  update(dt, T, hour, S) {
    this.t += dt; this.cabins.forEach((c, k) => { const [x, y, z, , stay, , a] = this.car(k); c.position.set(x, z + .12, -y); c.rotation.set(0, a, stay ? 0 : Math.sin(T * .9 + k) * .012, 'YXZ'); });
    this.birds.visible = S.night < .6; this.fl.forEach((b, i) => { b.a += dt * b.v; const [x, y, z, R] = b.c, e = R * b.r * (1 + .2 * Math.sin(b.a * 3 + i)); pose(this.birds, i, x + Math.cos(b.a) * e, y + b.h + Math.sin(b.a * 2 + i) * 1.5, z + Math.sin(b.a) * e, -b.a - Math.PI / 2, 1.15, 0, .25); }); this.birds.instanceMatrix.needsUpdate = true;
  }
}
