import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { G, at, LEN } from './geo.js';
import { std, patch } from './look.js';
import { glow, setGlow } from './glow.js';
import { glowChanged } from '../../../../shared/glow.js';
import { car, carShadow, shadowPlate, carLights, CAR, CARGLOSS, paint, box } from '../../../../shared/cars.js';
// 차량: 상층은 해운대에서 남천동 쪽(-x), 하층은 남천동에서 해운대 쪽(+x). 각 층 4차로 일방통행
const shade = t => carShadow(patch, t, { at: 'vThin=1.;', vpars: 'attribute float aLane; varying float vLane;', vert: 'vLane=aLane;', cut: 'if(abs(vLane-vP.z)>8.7) discard;' });
export class Traffic {
  constructor(scene) {
    this.max = 84; const r = rng(5), cols = [[.85, .85, .84], [.8, .8, .8], [.05, .05, .055], [.04, .04, .05], [.33, .34, .36], [.42, .43, .45], [.10, .15, .30], [.45, .04, .04], [.62, .60, .55]]; this.o = new THREE.Object3D(); this.p = {};
    const mat = std(CARGLOSS, CAR);
    this.cars = []; const count = [0, 0, 0, 0];
    for (const dir of [-1, 1]) for (let i = 0; i < this.max; i++) { const q = r(), type = q < .56 ? 0 : q < .84 ? 1 : q < .91 ? 2 : 3, lane = type > 1 ? 2 + Math.floor(r() * 2) : Math.floor(r() * 4); this.cars.push({ dir, type, lane, s: (i + r() * .7) / this.max, v: 21.5 - lane * 1.6 + r() * 1.2, k: r(), id: count[type]++, col: type === 2 ? [[.1, .28, .55], [.75, .75, .72]][i % 2] : cols[Math.floor(r() * cols.length)] }); }
    this.m = count.map((n, t) => { const m = new THREE.InstancedMesh(car(t), mat, n); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; }); this.cars.forEach(c => this.m[c.type].setColorAt(c.id, new THREE.Color(...c.col)));
    this.g = glow(this.cars.length * 4, true); scene.add(this.g); this.A = -LEN.sw + 30; this.B = LEN.ne - 30; this.lane = [5.2, 1.75, -1.75, -5.2];
    this.sh = this.m.map((m, t) => { const g = shadowPlate(), a = new Float32Array(m.count); this.cars.forEach(c => { if (c.type === t) a[c.id] = this.lane[c.lane]; }); g.setAttribute('aLane', new THREE.InstancedBufferAttribute(a, 1)); const q = new THREE.InstancedMesh(g, shade(t), m.count); q.instanceMatrix = m.instanceMatrix; q.frustumCulled = false; q.receiveShadow = true; q.renderOrder = 1; scene.add(q); return q; });
  }
  // 시간대에 따라 다니는 차의 비율이 바뀐다
  update(dt, hour, time) {
    const rush = Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.3) ** 2) / 5), dens = .22 + .5 * (hour > 6.5 && hour < 23 ? 1 : .15) + .28 * Math.min(1, rush), L = this.B - this.A, { o, p } = this;
    this.cars.forEach((c, i) => {
      c.s = (c.s + dt * c.v / L) % 1; const s = c.dir > 0 ? this.A + c.s * L : this.B - c.s * L, on = c.k < dens; at(s, p); const lat = -this.lane[c.lane] * c.dir * -1, ca = Math.cos(p.a), sa = Math.sin(p.a), lv = c.dir < 0 ? G.road : G.low, y = p.z + lv, x = p.x - sa * lat, w = p.y + ca * lat, h = p.a + (c.dir < 0 ? Math.PI : 0);
      o.position.set(x, on ? y + .02 : -60, -w); o.rotation.set(0, h, Math.atan(p.g) * c.dir * (1), 'YZX'); o.updateMatrix(); this.m[c.type].setMatrixAt(c.id, o.matrix);
      carLights(this.g, i, c.type, x, w, on ? y + .75 : -60, h);
    }); this.m.forEach(m => m.instanceMatrix.needsUpdate = true); glowChanged(this.g);
  }
}
// 배: 요트와 유람선. 천천히 맴돌고 뒤로 물결 자국을 남긴다
export class Boats {
  constructor(scene) {
    const hull = (l, w, h, c) => { const s = new THREE.Shape([[-l, -w], [l * .3, -w], [l, 0], [l * .3, w], [-l, w]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -.4, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setZ(i, p.getZ(i) * .6); p.setX(i, p.getX(i) * .92); } g.computeVertexNormals(); return paint(g, c, 0); }, tri = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return paint(g, [.92, .92, .90], 5); };
    const W = [.85, .85, .83]; const yacht = mergeGeometries([hull(5.5, 1.6, 1.5, W), paint(box(-2, 1.8, 1, 1.7, -.9, .9), W, 0), paint(box(.55, .75, 1, 15, -.1, .1), [.6, .6, .6], 0), tri([[.4, 2.2, 0], [-5, 2.3, .5], [.5, 14.6, 0]]), tri([[.9, 14, 0], [5.3, 1.6, 0], [1.1, 2.2, .7]])]);
    const tour = mergeGeometries([hull(17, 4, 2.8, W), paint(box(-13, 8, 2.2, 5, -3.3, 3.3), W, 0), paint(box(-12.6, 7.6, 3.1, 4.3, -3.34, 3.34), [1, .8, .5], 3), paint(box(-12, 4, 5, 7.4, -2.8, 2.8), W, 0), paint(box(-11.6, 3.6, 5.8, 6.8, -2.84, 2.84), [1, .8, .5], 3), paint(box(-3, -2.7, 7.4, 12, -.15, .15), [.5, .5, .5], 0)]);
    const mat = std({ roughness: .5, side: THREE.DoubleSide }, { vpars: 'attribute vec4 aP; varying vec4 vP;', vert: 'vP=aP;', pars: 'varying vec4 vP;', albedo: 'diffuseColor.rgb=vP.w>2.5&&vP.w<3.5?vec3(.04,.05,.06):vP.rgb;', emit: 'if(vP.w>2.5&&vP.w<3.5) totalEmissiveRadiance+=vP.rgb*uLamp*1.6; else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.75,.5)*uLamp*.10;' });
    const wm = std({ transparent: true, depthWrite: false, roughness: 1, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, { vpars: 'varying vec2 vB;', vert: 'vB=uv;', pars: 'varying vec2 vB;', albedo: 'float e=abs(vB.y-.5)*2.; float n=texture2D(uN,vW.xz*.07).r; diffuseColor=vec4(vec3(.72,.80,.82),(smoothstep(.55,.95,e)*smoothstep(1.,.95,e)*.6+smoothstep(.35,.0,e)*.55*smoothstep(.45,1.,vB.x))*smoothstep(.0,.9,vB.x)*smoothstep(.25,.6,n));' });
    const wake = (l, w0, w1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-l, 0, -w1, -l, 0, w1, 0, 0, -w0, 0, 0, w0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2)); g.setIndex([0, 1, 2, 2, 1, 3]); g.computeVertexNormals(); return g; };
    // [모양, 중심x, 중심y, 반지름x, 반지름y, 속도, 시작]
    this.list = [[yacht, 180, 520, 260, 130, 3, 0], [yacht, -330, 640, 170, 110, 2.6, 2], [yacht, 420, 330, 210, 90, 3.2, 4], [yacht, 640, -520, 260, 160, 3, 1], [yacht, 30, -760, 300, 170, 2.7, 3], [yacht, -640, -480, 200, 130, 2.8, 5], [tour, -80, 60, 560, 330, 5.5, .6], [tour, 500, -420, 620, 300, 6, 3.6]].map(([g, x, y, a, b, v, t]) => { const q = new THREE.Group(), big = g === tour; q.add(new THREE.Mesh(g, mat)); const w = new THREE.Mesh(big ? wake(120, 4, 20) : wake(45, 1.4, 6), wm); w.position.y = .06; q.add(w); scene.add(q); return { q, x, y, a, b, v, t, big }; });
    this.g = glow(this.list.length * 2, true); scene.add(this.g);
  }
  update(dt, time) { this.list.forEach((b, i) => { b.t += dt * b.v / Math.max(b.a, b.b); const x = b.x + Math.cos(b.t) * b.a, y = b.y + Math.sin(b.t) * b.b, dx = -Math.sin(b.t) * b.a, dy = Math.cos(b.t) * b.b, h = Math.atan2(dy, dx); b.q.position.set(x, Math.sin(time * .9 + i) * .12, -y); b.q.rotation.set(Math.sin(time * .7 + i * 2) * .03 + (b.big ? 0 : .10), h, Math.sin(time * .8 + i) * .015, 'YXZ'); setGlow(this.g, i * 2, x, b.big ? 12.2 : 15.2, -y, 1, .9, .7, 0, .5); setGlow(this.g, i * 2 + 1, x - Math.cos(h) * (b.big ? 15 : 4), 2.6, -(y - Math.sin(h) * (b.big ? 15 : 4)), 1, .25, .12, 0, .4); }); glowChanged(this.g); }
}
