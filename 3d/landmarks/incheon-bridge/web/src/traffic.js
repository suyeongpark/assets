import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { SW, SE, at } from './geo.js';
import { std, patch } from './look.js';
import { glow } from './glow.js';
import { glowChanged } from '../../../../shared/glow.js';
import { car, carShadow, shadowPlate, carLights, CAR, CARGLOSS } from '../../../../shared/cars.js';
// 차량: 왕복 6차로. 오른쪽으로 달리므로 송도 쪽(+)은 먼바다 쪽 차로, 영종도 쪽(-)은 인천항 쪽 차로를 쓴다. 광안대교의 자동차와 그림자를 고쳐 썼다
const shade = t => carShadow(patch, t, { at: 'vThin=1.;', vpars: 'attribute float aLane; varying float vLane;', vert: 'vLane=aLane;', cut: 'if(abs(vLane-vP.z)>7.2) discard;' });
export const LANES = [3.25, 6.85, 10.45];
export class Traffic {
  constructor(scene) {
    this.max = 170; const r = rng(5), cols = [[.85, .85, .84], [.8, .8, .8], [.05, .05, .055], [.04, .04, .05], [.33, .34, .36], [.42, .43, .45], [.10, .15, .30], [.45, .04, .04], [.62, .60, .55]]; this.o = new THREE.Object3D(); this.p = {};
    const mat = std(CARGLOSS, CAR);
    this.cars = []; const count = [0, 0, 0, 0];
    // 공항버스가 많은 다리: 큰 차는 바깥 차로로 다닌다
    for (const dir of [-1, 1]) for (let i = 0; i < this.max; i++) { const q = r(), type = q < .55 ? 0 : q < .80 ? 1 : q < .90 ? 2 : 3, lane = type > 1 ? 1 + Math.floor(r() * 2) : Math.floor(r() * 3); this.cars.push({ dir, type, lane, s: (i + r() * .7) / this.max, v: 28.5 - lane * 2 + r() * .8, k: r(), id: count[type]++, col: type === 2 ? [[.78, .78, .75], [.12, .30, .52], [.55, .30, .08]][i % 3] : cols[Math.floor(r() * cols.length)] }); }
    this.m = count.map((n, t) => { const m = new THREE.InstancedMesh(car(t), mat, n); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; }); this.cars.forEach(c => this.m[c.type].setColorAt(c.id, new THREE.Color(...c.col)));
    this.g = glow(this.cars.length * 4, true); scene.add(this.g); this.A = SW - 500; this.B = SE + 500;
    this.sh = this.m.map((m, t) => { const g = shadowPlate(), a = new Float32Array(m.count); this.cars.forEach(c => { if (c.type === t) a[c.id] = 7.97 - LANES[c.lane]; }); g.setAttribute('aLane', new THREE.InstancedBufferAttribute(a, 1)); const q = new THREE.InstancedMesh(g, shade(t), m.count); q.instanceMatrix = m.instanceMatrix; q.frustumCulled = false; q.receiveShadow = true; q.renderOrder = 1; scene.add(q); return q; });
  }
  // 시간대에 따라 다니는 차의 비율이 바뀐다
  // clear: 주행 시점의 자리. 같은 차로의 바로 앞뒤 차를 치운다
  update(dt, hour, clear = 1e9) {
    const rush = Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.3) ** 2) / 5), dens = .30 + .42 * (hour > 6 && hour < 23 ? 1 : .2) + .28 * Math.min(1, rush), L = this.B - this.A, { o, p } = this;
    this.cars.forEach((c, i) => {
      c.s = (c.s + dt * c.v / L) % 1; const s = c.dir > 0 ? this.A + c.s * L : this.B - c.s * L, on = c.k < dens && !(c.dir < 0 && c.lane === 1 && s > clear - 34 && s < clear + 20); at(s, p); const lat = -LANES[c.lane] * c.dir, ca = Math.cos(p.a), sa = Math.sin(p.a), x = p.x - sa * lat, w = p.y + ca * lat, h = p.a + (c.dir < 0 ? Math.PI : 0), y = on ? p.z : -90;
      o.position.set(x, y + .02, -w); o.rotation.set(0, h, Math.atan(p.g) * c.dir, 'YZX'); o.updateMatrix(); this.m[c.type].setMatrixAt(c.id, o.matrix);
      carLights(this.g, i, c.type, x, w, y + .75, h);
    }); this.m.forEach(m => m.instanceMatrix.needsUpdate = true); glowChanged(this.g);
  }
}
