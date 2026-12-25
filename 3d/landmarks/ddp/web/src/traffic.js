import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { D, pairs } from './site.js';
import { std } from './look.js';
import { glow, setGlow } from './glow.js';
// 자동차. 차의 모양은 광안대교 페이지(gwangan-bridge/web/src/traffic.js)에서 가져왔고, 길은 OSM의 도로를 이은 그물이다.
// 앞차와 거리를 두고 달리며, 을지로와 장충단로가 만나는 네거리에서는 신호에 맞춰 선다
const paint = (g, c, k) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, k], i * 4); g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const slab = (pts, w0, w1) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }).translate(0, 0, -1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getY(i) > 1.0 ? w1 : w0)); g.computeVertexNormals(); return g; };
const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// k: 0 차체(색), 1 유리, 2 타이어·검정, 3 전조등, 4 후미등, 5 그림자 판. 앞은 +x
function car(type) {
  const g = [], W = (xs, r, w) => xs.forEach(x => [-1, 1].forEach(s => g.push(paint(new THREE.CylinderGeometry(r, r, .24, 12).rotateX(Math.PI / 2).translate(x, r, s * w), [.02, .02, .022], 2)))), lights = (f, b, y, w) => [-1, 1].forEach(s => { g.push(paint(box(f - .06, f + .03, y - .09, y + .09, s * w - .2, s * w + .2), [1, 1, 1], 3)); g.push(paint(box(b - .03, b + .06, y, y + .16, s * w - .2, s * w + .2), [.7, .03, .03], 4)); });
  if (type < 2) { const u = type ? .28 : 0, l = type ? 2.3 : 2.35; g.push(paint(slab([[-l, .32], [l, .32], [l + .05, .62 + u * .5], [l - .15, .80 + u], [1.0, .98 + u], [-1.7, 1.0 + u], [-l + .05, .95 + u], [-l - .03, .62]], .91, .91), [1, 1, 1], 0)); g.push(paint(slab(type ? [[1.0, 1.26], [.25, 1.72], [-1.75, 1.74], [-2.15, 1.27]] : [[1.0, .97], [.2, 1.43], [-1.0, 1.44], [-1.85, .99]], .84, type ? .74 : .68), [.03, .04, .05], 1)); g.push(paint(type ? box(-1.7, .2, 1.72, 1.78, -.7, .7) : box(-.95, .15, 1.42, 1.47, -.62, .62), [1, 1, 1], 0)); W([-1.42, 1.42], type ? .36 : .32, .82); lights(l + .02, -l, .70 + u * .6, .66); }
  else if (type === 2) { g.push(paint(box(-5.4, 5.4, .45, 3.1, -1.24, 1.24), [1, 1, 1], 0)); g.push(paint(box(-5.0, 5.2, 1.5, 2.6, -1.255, 1.255), [.03, .04, .05], 1)); g.push(paint(box(5.35, 5.43, 1.1, 2.8, -1.15, 1.15), [.03, .04, .05], 1)); g.push(paint(box(-4, 2, 3.1, 3.35, -.9, .9), [.85, .85, .85], 0)); W([-3.4, 3.5], .48, 1.1); lights(5.42, -5.4, .8, .95); }
  else { g.push(paint(box(-3.4, 1.7, .95, 3.2, -1.2, 1.2), [.75, .75, .74], 0)); g.push(paint(slab([[1.9, .5], [3.7, .5], [3.72, 1.3], [3.35, 2.4], [1.9, 2.5]], 1.05, 1.0), [1, 1, 1], 0)); g.push(paint(slab([[3.70, 1.45], [3.42, 2.25], [3.36, 2.25], [3.60, 1.45]], .95, .92), [.03, .04, .05], 1)); g.push(paint(box(-3.3, 3.5, .5, .95, -.5, .5), [.03, .03, .03], 2)); W([-2.4, 2.8], .46, 1.0); lights(3.73, -3.4, .75, .85); }
  return mergeGeometries(g);
}
const LEN = [4.7, 4.6, 10.9, 7.1], X = [-150, -80];            // 차 길이, 네거리
export class Traffic {
  constructor(scene, count = 190) {
    const E = this.E = [], from = new Map(), key = p => p.join(); // 한 방향 길 조각들
    for (const [k, n, one, , f] of D.roads) { if (k > 2) continue; const L = pairs(f); for (const P of one ? [L] : [L, [...L].reverse()]) { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const m = one ? n : Math.max(1, Math.floor(n / 2)), e = { P, S, len: S.at(-1), n: m, off: one ? 0 : m * 1.6, cars: [], a0: Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]), a1: Math.atan2(P.at(-1)[1] - P.at(-2)[1], P.at(-1)[0] - P.at(-2)[0]) }; e.i = E.length; E.push(e); from.has(key(P[0])) || from.set(key(P[0]), []); from.get(key(P[0])).push(e); } }
    for (const e of E) { const q = e.P.at(-1), near = Math.hypot(q[0] - X[0], q[1] - X[1]) < 60, start = Math.hypot(e.P[0][0] - X[0], e.P[0][1] - X[1]); e.next = (from.get(key(q)) ?? []).filter(b => Math.cos(b.a0 - e.a1) > -.3 && b.P[1].join() !== e.P.at(-2).join()).map(b => [b, Math.exp(3.2 * Math.cos(b.a0 - e.a1)) * b.n]); e.sig = near && start > 62 ? (Math.abs(Math.cos(e.a1 - 1.1)) > .7 ? 1 : 2) : 0; }
    const r = this.r = rng(5), cols = [[.80, .80, .79], [.74, .74, .74], [.05, .05, .055], [.04, .04, .05], [.30, .31, .33], [.40, .41, .43], [.10, .15, .30], [.42, .05, .04], [.80, .42, .06]]; this.o = new THREE.Object3D();
    this.pool = E.filter(e => e.len > 14 && Math.min(...e.P.map(p => Math.hypot(...p))) < 620); this.gate = this.pool.filter(e => Math.hypot(...e.P[0]) > 380 && Math.hypot(...e.P.at(-1)) < Math.hypot(...e.P[0])); if (!this.gate.length) this.gate = this.pool;
    const mat = std({ roughness: .32, metalness: .25 }, { vpars: 'attribute vec4 aP; attribute float aB; varying vec4 vP; varying float vBr;', vert: 'vP=aP; vBr=aB;', pars: 'varying vec4 vP; varying float vBr;', albedo: 'float k=vP.w; diffuseColor.rgb=(k<.5?diffuseColor.rgb:vec3(1.))*vP.rgb;', emit: 'if(vP.w>2.5) totalEmissiveRadiance+=vP.w<3.5?vec3(1.,.95,.86)*uLamp*4.:vec3(1.,.03,.02)*(.08+uLamp*1.3+vBr*2.); else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLamp*.28;' });
    const cnt = [0, 0, 0, 0]; this.cars = []; for (let i = 0; i < count; i++) { const q = r(), type = q < .55 ? 0 : q < .80 ? 1 : q < .93 ? 2 : 3; this.cars.push({ type, id: cnt[type]++, k: r(), v: 0, lat: 0, vm: (type === 2 ? 11 : 13) + r() * 3, br: 0, col: type === 2 ? [[.09, .26, .52], [.10, .38, .20], [.09, .26, .52], [.70, .70, .67]][i % 4] : type === 3 ? [.16, .30, .52] : cols[Math.floor(r() * cols.length)] }); }
    this.br = cnt.map(n => new Float32Array(n)); this.m = cnt.map((n, t) => { const g = car(t); g.setAttribute('aB', new THREE.InstancedBufferAttribute(this.br[t], 1)); const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; }); this.cars.forEach(c => this.m[c.type].setColorAt(c.id, new THREE.Color(...c.col)));
    // 차 밑의 어둠
    const sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.sh = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20 }), count); this.sh.material.onBeforeCompile = s => { s.vertexShader = 'varying vec2 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xz*2.;'); s.fragmentShader = 'varying vec2 vQ;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'vec2 q=smoothstep(vec2(1.),vec2(.62,.45),abs(vQ)); gl_FragColor=vec4(0.,0.,0.,q.x*q.y*.62);'); }; this.sh.frustumCulled = false; this.sh.renderOrder = 2; scene.add(this.sh);
    this.g = glow(count * 4, true); scene.add(this.g); this.cars.forEach(c => this.put(c, this.pool)); this.t = 0; for (let i = 0; i < 160; i++) this.step(.12, 1);
  }
  put(c, pool) { for (let k = 0; k < 12; k++) { const e = pool[Math.floor(this.r() * pool.length)], lane = c.type === 2 ? e.n - 1 : Math.floor(this.r() * e.n), s = pool === this.gate ? .5 : this.r() * e.len; if (e.cars.some(q => q.lane === lane && Math.abs(q.s - s) < 14)) continue; c.e = e; c.lane = lane; c.s = s; c.v = c.vm * .7; c.lat = this.lateral(e, lane); c.next = null; e.cars.push(c); return; } c.e = null; }
  lateral(e, l) { return -(e.off + (l - (e.n - 1) / 2) * 3.2); }        // 오른쪽으로 다닌다. 0번이 안쪽 차로
  pick(c) { const N = c.e.next; if (!N.length) return null; let w = N.reduce((a, b) => a + b[1], 0) * this.r(); for (const [b, p] of N) if ((w -= p) <= 0) return b; return N[0][0]; }
  step(dt, dens) {
    this.t += dt; const ph = this.t % 46, green = ph < 21 ? 1 : ph < 23 ? 0 : ph < 44 ? 2 : 0;
    for (const e of this.E) if (e.cars.length > 1) e.cars.sort((a, b) => b.s - a.s);
    for (const c of this.cars) {
      const on = c.k < dens; if (!c.e) { if (on) this.put(c, this.gate); continue; } const e = c.e; c.next ??= this.pick(c); let gap = 1e3; const i = e.cars.indexOf(c);
      for (let j = i - 1; j >= 0; j--) if (e.cars[j].lane === c.lane) { gap = e.cars[j].s - c.s - (LEN[c.type] + LEN[e.cars[j].type]) / 2; break; }
      if (gap > 60 && c.next) for (const q of c.next.cars) if (Math.min(c.next.n - 1, c.lane) === q.lane) gap = Math.min(gap, e.len - c.s + q.s - (LEN[c.type] + LEN[q.type]) / 2);
      if (e.sig && green !== e.sig) { const d = e.len - 16 - c.s - LEN[c.type] / 2; if (d > -1.5) gap = Math.min(gap, d + 2); }
      const turn = c.next ? 1 - Math.max(0, Math.cos(c.next.a0 - e.a1)) : 0, lim = Math.min(c.vm, e.len - c.s < 18 ? c.vm - turn * 9 : 99), want = Math.min(lim, Math.max(0, (gap - 2.2) * .75)), a = Math.max(-6, Math.min(2.2, (want - c.v) * 1.6)); c.v = Math.max(0, c.v + a * dt); c.br += ((a < -.5 || c.v < .3 ? 1 : 0) - c.br) * Math.min(1, dt * 6); c.s += c.v * dt; c.lat += (this.lateral(e, c.lane) - c.lat) * Math.min(1, dt * .9 * Math.min(1, c.v * .2));
      if (c.s >= e.len) { e.cars.splice(e.cars.indexOf(c), 1); const n = c.next; if (!n || !on || Math.hypot(...n.P[0]) > 640) { c.e = null; continue; } const was = c.lat; c.s -= e.len; c.e = n; c.lane = Math.min(n.n - 1, c.lane); c.lat = Math.max(-16, Math.min(16, was)); c.next = null; n.cars.push(c); }
    }
  }
  update(dt, hour) {
    const rush = Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.8) ** 2) / 6); this.step(dt, .30 + .5 * (hour > 6.5 || hour < 1 ? 1 : .1) + .2 * Math.min(1, rush)); const { o } = this;
    this.cars.forEach((c, i) => {
      let x = 0, y = -1e3, h = c.h ?? 0; if (c.e) { const { P, S } = c.e; let j = 1; while (j < S.length - 1 && S[j] < c.s) j++; const a = P[j - 1], b = P[j], t = (c.s - S[j - 1]) / (S[j] - S[j - 1] || 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l; x = a[0] + (b[0] - a[0]) * t - dy * c.lat; y = a[1] + (b[1] - a[1]) * t + dx * c.lat; const w = Math.atan2(dy, dx), d = Math.atan2(Math.sin(w - h), Math.cos(w - h)); h = c.h === undefined || Math.abs(d) > 1.6 ? w : h + d * Math.min(1, dt * 1.1 * Math.max(.6, c.v * .28)); c.h = h; }
      const up = c.e ? 0 : -60; o.position.set(x, up - .02, -y); o.rotation.set(0, h, 0); o.scale.setScalar(1); o.updateMatrix(); this.m[c.type].setMatrixAt(c.id, o.matrix); this.br[c.type][c.id] = c.br; o.position.y = up + .012; o.scale.set(LEN[c.type] + 1, 1, c.type > 1 ? 3.4 : 2.7); o.updateMatrix(); this.sh.setMatrixAt(i, o.matrix);
      const f = [2.4, 2.4, 5.5, 3.8][c.type], hx = Math.cos(h), hy = Math.sin(h); for (let k = 0; k < 4; k++) { const e = k < 2 ? f : -f, l = k % 2 ? .66 : -.66; setGlow(this.g, i * 4 + k, x + hx * e - hy * l, up + .75, -(y + hy * e + hx * l), ...(k < 2 ? [1.4, 1.3, 1.1] : [1.2 + c.br, .05, .03]), 0, k < 2 ? 1.1 : .62); }
    }); this.m.forEach(m => { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aB.needsUpdate = true; }); this.sh.instanceMatrix.needsUpdate = true; for (const k in this.g.geometry.attributes) this.g.geometry.attributes[k].needsUpdate = true;
  }
}
