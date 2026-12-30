import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { U, std } from './look.js';
import { GY, roads, lenOf } from './ground.js';
import { Cars, flow } from '../../../../shared/cars.js';
// 차. 모양, 그림자, 불빛은 공용 모듈(shared/cars.js)이 그리고, 어느 길로 가서 언제 서는지는 여기서 정한다.
// 지도의 길을 이은 노선 아홉 개가 같은 도로를 나눠 쓰므로, 한 도로 위의 차는 노선이 달라도 서로를 본다. 앞차와 신호를 보고 서고 간다
const MIX = [['sedan', 30], ['suv', 20], ['taxi', 13], ['hatch', 7], ['van', 10], ['bus', 11], ['coach', 2], ['minitruck', 6], ['truck', 2], ['bike', 3]], WIDE = /bus|coach|truck$/;

// ── 신호: 1 세종대로 직진, 2 남대문로 방면과 횡단보도, 3 소월로에서 나오는 차
const CYCLE = [[1, 24], [0, 3], [2, 15], [0, 3], [3, 13], [0, 3]], TOTAL = 61;
export const signal = { t: 6, phase: 1, left: 0, into: 0 };
// 멈춤선: [길, 신호, 길 끝에서 거꾸로 잰 거리 또는 지나는 y]
const STOPS = [[218926711, 1, 'end', 5], [619147734, 1, 'end', 6], [333972428, 2, 'end', 6], [777881147, 3, 'end', 16], [218926711, 12, 'y', -186], [585341901, 12, 'y', -169]];
const ROUTES = [      // 길 번호를 이은 노선, 차의 비율, 오른쪽 차로를 타는 노선인지
  [[218926711, 619147727, 919984684, 619147729, 619147735], 5], [[899373686, 619147734, 198566324, 585341917, 619147736, 585341901], 5], [[218926711, 619147726, 78628775], 2, true], [[218926711, 619147726, 619147730, 1499619449], 2, true],
  [[333972428, 289213613, 619342756, 919984683, 585341917, 619147736, 585341901], 3], [[777881147, 777881148, 619147728, 619147729, 619147735], 3], [[777881147, 777881148, 619342756, 919984683, 585341917, 619147736, 585341901], 3], [[183272713, 619147736, 585341901], 1, true], [[899373686, 619147734, 198566324, 585341917, 438360329], 2, true]];
const byId = new Map(roads.map(r => [r.id, r]));
export const stops = STOPS.map(([id, ph, how, v]) => { const r = byId.get(id), L = lenOf(r.P); let s = L - v; if (how === 'y') { let a = 0; for (let i = 1; i < r.P.length; i++) { const p = r.P[i - 1], q = r.P[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = (v - p[1]) / (q[1] - p[1]); if (t >= 0 && t <= 1) { s = a + l * t; break; } a += l; } } return { id, ph, s }; });
const green = ph => ph === 12 ? signal.phase !== 3 : signal.phase === ph;
class Route {      // 길을 이은 선. 꺾인 곳은 앞뒤를 고르게 섞어 둥글린다
  constructor(ids, right) {
    this.e = []; const P = []; let L = 0; for (const id of ids) { const r = byId.get(id); let Q = r.P; if (id === 619147726 && ids.includes(78628775)) Q = Q.slice(0, Q.findIndex(p => Math.hypot(p[0] + 21, p[1] - 46) < 2.5) + 1 || 3); const l = lenOf(Q); this.e.push({ r, s0: L, s1: L + l }); L += l; P.push(...(P.length ? Q.slice(1) : Q)); }
    this.L = L; this.P = P; this.n0 = Math.min(...this.e.map(e => e.r.n)); this.right = right;      // 노선 내내 이어지는 차로만 쓴다
    this.s = [0]; for (let i = 1; i < P.length; i++) this.s.push(this.s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    this.n = Math.ceil(L) + 1; this.t = new Float32Array(this.n * 4); for (let i = 0; i < this.n; i++) { let x = 0, y = 0; for (let k = -6; k <= 6; k++) { const p = this.raw(i + k); x += p[0] / 13; y += p[1] / 13; } this.t[i * 4] = x; this.t[i * 4 + 1] = y; } for (let i = 0; i < this.n; i++) { const a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 1), x = this.t[b * 4] - this.t[a * 4], y = this.t[b * 4 + 1] - this.t[a * 4 + 1], l = Math.hypot(x, y) || 1; this.t[i * 4 + 2] = x / l; this.t[i * 4 + 3] = y / l; }
  }
  raw(s) { const { s: S, P } = this; let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = P[i - 1], b = P[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  at(s, o) { const i = Math.max(0, Math.min(this.n - 2, Math.floor(s))), f = Math.min(1, Math.max(0, s - i)), t = this.t, k = i * 4; o.x = t[k] + (t[k + 4] - t[k]) * f; o.y = t[k + 1] + (t[k + 5] - t[k + 1]) * f; const a = t[k + 2] + (t[k + 6] - t[k + 2]) * f, b = t[k + 3] + (t[k + 7] - t[k + 3]) * f, l = Math.hypot(a, b) || 1; o.dx = a / l; o.dy = b / l; }
}
const COUNT = 190;
export class Traffic {
  constructor(scene, sun, night) {
    const r = this.r = rng(5), tot = MIX.reduce((a, m) => a + m[1], 0), pick = () => { let q = r() * tot; for (const [k, w] of MIX) if ((q -= w) <= 0) return k; return 'sedan'; };
    this.o = {}; this.routes = ROUTES.map(([ids, w, right]) => Object.assign(new Route(ids, right), { w })); this.sum = ROUTES.reduce((s, r) => s + r[1], 0); this.lanes = new Map();
    this.cars = Array.from({ length: COUNT }, (_, i) => ({ id: i, kind: pick(), q: (i + .5) / COUNT, run: false, hide: true, lamp: true })); this.fleet = new Cars(scene, (o, p) => Object.assign(night(o, p), { name: 'Vehicle' }), this.cars, { sun, haze: 4000 });
    for (const c of this.cars) for (let t = 0; t < 8 && !c.run; t++) this.start(c, r());
    // 신호등: 멈춤선 오른쪽 기둥에서 차로 위로 팔을 뻗었다
    const S = stops.filter(s => s.ph < 4 || s.ph === 12), pole = mergeGeometries([new THREE.CylinderGeometry(.09, .13, 6.3, 10).translate(0, 3.15, 0), new THREE.CylinderGeometry(.05, .07, 6.4, 8).rotateX(Math.PI / 2).translate(0, 6.1, -3.2)]), box = new THREE.BoxGeometry(.22, .42, 1.42).translate(0, 6.05, -5.8), lens = new THREE.CylinderGeometry(.15, .15, .03, 16).rotateZ(Math.PI / 2);
    const o = new THREE.Object3D(), dark = std({ color: 0x24282b, roughness: .6 }), A = new THREE.InstancedMesh(mergeGeometries([pole, box]), dark, S.length); this.lens = new THREE.InstancedMesh(lens, std({}, { albedo: 'vec3 lq=diffuseColor.rgb;', emit: 'totalEmissiveRadiance+=lq*2.2;' }), S.length * 3); this.sig = S;
    S.forEach((s, i) => { const r = byId.get(s.id), R = new Route([s.id]), q = {}; R.at(s.s, q); const e = r.off + r.hw + 1.1, x = q.x + q.dy * e, y = q.y - q.dx * e; o.position.set(x, GY(x, -y), -y); o.rotation.set(0, Math.atan2(q.dy, q.dx), 0); o.updateMatrix(); A.setMatrixAt(i, o.matrix); for (let k = 0; k < 3; k++) this.lens.setMatrixAt(i * 3 + k, o.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(-.12, 6.05, -5.35 - .45 * k))); }); A.castShadow = true; scene.add(A, this.lens); this.paintSignals();
  }
  paintSignals() { const c = new THREE.Color(); this.sig.forEach((s, i) => { const g = green(s.ph), warn = !g && signal.phase === 0 && signal.was && (s.ph === signal.was || s.ph === 12); [[.02, .9, .35, g], [1, .55, .02, warn], [1, .04, .02, !g && !warn]].forEach(([r, G, b, on], k) => this.lens.setColorAt(i * 3 + 2 - k, c.setRGB(r, G, b).multiplyScalar(on ? 1 : .03))); }); this.lens.instanceColor.needsUpdate = true; }
  // 노선에 차를 올린다. f: 처음에 흩어 놓을 때의 자리(0~1), 없으면 출발점에서 들어온다
  start(c, f = 0) {
    let w = this.r() * this.sum, P = this.routes[0]; for (const q of this.routes) { w -= q.w; if (w <= 0) { P = q; break; } } const s = f * P.L; let k = 0; while (k < P.e.length - 1 && s > P.e[k].s1) k++; const e = P.e[k], n = P.n0, l0 = WIDE.test(c.kind) ? n - 1 - (this.r() < .3 && n > 2 ? 1 : 0) : Math.floor(this.r() * n), l = this.lane(P, e.r, l0), loc = s - e.s0;
    for (const o of this.cars) if (o.run && o !== c && o.P.e[o.e].r === e.r && o.l === l && Math.abs(o.s - o.P.e[o.e].s0 - loc) < (c.len + o.len) / 2 + 5) return false;
    Object.assign(c, { run: true, P, s, e: k, l, l0, v: f ? 6 : 9, v0: (11.5 + this.r() * 3.5) * (WIDE.test(c.kind) ? .9 : 1), fade: f ? 1 : 0, w: this.off(e.r, l) }); return true;
  }
  lane(R, r, l) { return R.right ? r.n - R.n0 + l : l; }
  off(r, l) { return r.off + (l - (r.n - 1) / 2) * r.w; }
  step(dt, dens) {
    const { cars, lanes } = this; lanes.forEach(a => a.length = 0); for (const c of cars) { if (!c.run && !(c.q < dens && this.start(c))) continue; const e = c.P.e[c.e], k = e.r.id * 8 + c.l; if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(c); c.u = c.s - e.s0; } lanes.forEach(a => a.sort((p, q) => p.u - q.u));
    for (const c of cars) {
      if (!c.run) continue; const E = c.P.e, e = E[c.e], a = lanes.get(e.r.id * 8 + c.l), i = a.indexOf(c); let gap = 1e3, vl = c.v0;
      if (a[i + 1]) { gap = a[i + 1].u - c.u - (c.len + a[i + 1].len) / 2; vl = a[i + 1].v; }
      else { let d = e.s1 - c.s; for (let k = c.e + 1; k < E.length && d < 45; k++) { const n = E[k], l = this.lane(c.P, n.r, c.l0), b = lanes.get(n.r.id * 8 + l)?.[0]; if (b) { gap = d + b.u - (c.len + b.len) / 2; vl = b.v; break; } d += n.s1 - n.s0; } }
      for (const s of stops) if (s.id === e.r.id && !green(s.ph)) { const d = s.s - c.u - c.len / 2; if (d > -1.2 && d < gap && c.v * c.v / 9 < d + 3) { gap = Math.max(.1, d + 1.6); vl = 0; } }
      if (e.r.id === 183272713 && e.s1 - c.s < 34) { const near = cars.some(q => q.run && q !== c && q.P.e[q.e].r.id === 585341917 && q.u > 6 || q.run && q.P.e[q.e].r.id === 619147736 && q.u < 14 && q !== c); if (near && e.s1 - c.s > 14) { gap = Math.max(.1, Math.min(gap, e.s1 - c.s - 13.5 - c.len / 2)); vl = 0; } }      // 옆길에서 들어오는 차는 큰길이 비기를 기다린다
      const des = 2.4 + Math.max(0, c.v * 1.15 + c.v * (c.v - vl) / 4.4); c.a = 1.9 * (1 - (c.v / c.v0) ** 4 - (des / Math.max(gap, .3)) ** 2);
    }
    for (const c of cars) { if (!c.run) continue; c.v = Math.max(0, c.v + Math.max(-7, c.a) * dt); c.s += c.v * dt; c.fade = Math.min(1, c.fade + dt * 1.5); if (c.q > dens && c.s > c.P.L - 60) c.v0 = 14; const E = c.P.e; while (c.e < E.length - 1 && c.s > E[c.e].s1) { c.e++; c.l = this.lane(c.P, E[c.e].r, c.l0); } if (c.s > c.P.L - 2) c.run = false; const t = this.off(E[c.e].r, c.l); c.w += Math.max(-1, Math.min(1, t - c.w)) * Math.min(1, dt * (.35 + c.v * .12)); }
  }
  // 시간대에 따라 다니는 차의 비율이 바뀐다. cam: 카메라. 주지 않으면 그리지 않고 달리기만 한다
  update(dt, hour, cam) {
    signal.t = (signal.t + dt) % TOTAL; let t = signal.t, i = 0; while (t >= CYCLE[i][1]) { t -= CYCLE[i][1]; i++; } const was = signal.phase; signal.phase = CYCLE[i][0]; signal.was = i ? CYCLE[i - 1][0] : 3; signal.into = t; signal.left = CYCLE[i][1] - t; if (was !== signal.phase) this.paintSignals();
    this.step(dt, flow(hour)); if (!cam) return; const o = this.o;
    for (const c of this.cars) {
      c.hide = !c.run; if (!c.run) continue; const h = c.len * .3; c.P.at(c.s + h, o); const x1 = o.x + o.dy * c.w, z1 = -(o.y - o.dx * c.w); c.P.at(c.s - h, o); const x0 = o.x + o.dy * c.w, z0 = -(o.y - o.dx * c.w);      // 앞바퀴와 뒷바퀴의 자리로 방향을 잡는다
      c.at[0] = (x0 + x1) / 2; c.at[2] = (z0 + z1) / 2; c.at[1] = GY(c.at[0], c.at[2]) + .012; if (Math.hypot(x1 - x0, z1 - z0) > c.len * .2) c.face = Math.atan2(-(z1 - z0), x1 - x0); c.pace = c.v; c.brake += ((c.a < -.7 || c.v < .3 ? 1 : 0) - c.brake) * Math.min(1, dt * 9); c.size = Math.min(c.fade, Math.max(.02, Math.min(1, (c.P.L - c.s) / 12)));
    }
    this.fleet.lamp = U.uLamp.value; this.fleet.update(dt, cam);
  }
}
