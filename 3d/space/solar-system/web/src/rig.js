import * as THREE from 'three';
import { say } from '../../../../shared/locale.js';
// 카메라. 자리는 늘 '따라가는 천체'(focus)에서 잰 값이다. JS의 배정밀도로 다루므로 실제 비율(수십억 km)에서도 떨리지 않는다.
//   focus: { pos: [x, y, z], r, min }   basis: 화면의 세 축을 태양계 좌표로 적은 것. 고리나 우주정거장처럼 위쪽이 다른 곳에서 바꾼다
//   세 가지 상태: 궤도 조작(OrbitControls), 날아가는 중(trip), 자유 비행(free)
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const EYE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// 위쪽(up)이 주어진 축. z는 back에 가깝게
export const basisUp = (up, back) => { const y = unit(up), x = unit(cross(y, back)); return [x, y, cross(x, y)]; };
const KEY = { KeyW: [0, 0, 1], ArrowUp: [0, 0, 1], KeyS: [0, 0, -1], ArrowDown: [0, 0, -1], KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0], KeyD: [1, 0, 0], ArrowRight: [1, 0, 0], KeyQ: [0, -1, 0], KeyE: [0, 1, 0] };
const Vec = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), M4 = new THREE.Matrix4(), UP = new Vec(0, 1, 0), O = new Vec();
const facing = (p, t, q) => q.setFromRotationMatrix(M4.lookAt(p, t, UP));

export class Rig {
  // solids(): 들어가면 안 되는 천체 [{ pos, r }]   nearest(world): 자유 비행 때 함께 움직일 천체   onFree(): 자유 비행을 시작할 때
  constructor({ camera, ctl, solids, nearest, can = () => true, onFree }) {
    Object.assign(this, { camera, ctl, solids, nearest, can, onFree }); this.basis = EYE; this.focus = null; this.trip = null; this.free = false; this.reach = 1000; const held = this.held = new Set(); this.vel = new Vec(); this.fast = false; let drag = null; const el = ctl.domElement;
    addEventListener('keydown', e => { if (e.key === 'Meta' || e.metaKey || e.ctrlKey || e.altKey) return held.clear(); this.fast = e.shiftKey; if (!KEY[e.code]) return; if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' && (e.code.startsWith('Arrow') || e.target.type === 'date')) return; e.preventDefault(); if (!can()) return; held.add(e.code); this.start(); });
    addEventListener('keyup', e => { this.fast = e.shiftKey; held.delete(e.code); }); addEventListener('blur', () => { held.clear(); this.fast = false; });
    el.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { drag = null; }); addEventListener('pointercancel', () => { drag = null; });
    addEventListener('pointermove', e => { if (!drag) return; const k = camera.fov * Math.PI / 180 / innerHeight, dx = (e.clientX - drag[0]) * k, dy = (e.clientY - drag[1]) * k; drag = [e.clientX, e.clientY]; this.look?.(dx, dy); if (!this.free) return; const E = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); E.y += dx; E.x = clamp(E.x + dy, -1.5, 1.5); E.z = 0; camera.quaternion.setFromEuler(E); this.aim(); });
    el.addEventListener('wheel', e => { if (!this.free) return; e.preventDefault(); const f = new Vec(0, 0, -1).applyQuaternion(camera.quaternion), from = camera.position.clone(); camera.position.addScaledVector(f, this.clearance() * clamp(-e.deltaY, -300, 300) * .0009); this.keepOut(from); this.aim(); }, { passive: false });
    this.tip = document.createElement('div'); this.tip.id = 'keys'; say(this.tip, 'keys.fly'); document.getElementById('clock').append(this.tip);
  }
  world(v = this.camera.position) { const [x, y, z] = this.basis, f = this.focus.pos; return [0, 1, 2].map(k => f[k] + x[k] * v.x + y[k] * v.y + z[k] * v.z); }
  local(w) { return this.turn(sub(w, this.focus.pos)); }
  turn(v, out = new Vec()) { const [x, y, z] = this.basis; return out.set(dot(v, x), dot(v, y), dot(v, z)); }
  // 가장 가까운 천체의 겉까지의 거리
  clearance(w = this.world()) { let m = Infinity; for (const s of this.solids()) m = Math.min(m, len(sub(w, s.pos)) - s.r); return Math.max(m, 1e-4); }
  inside(w) { return this.solids().some(s => len(sub(w, s.pos)) < s.r); }
  // 천체 속으로 들어가면 겉으로 밀어낸다
  keepOut() { for (let n = 0; n < 2; n++) for (const s of this.solids()) { const c = this.local(s.pos), d = this.camera.position.clone().sub(c), l = d.length(); if (l < s.r) this.camera.position.copy(c).addScaledVector(l > 0 ? d.divideScalar(l) : UP, s.r); } }
  aim() { this.ctl.target.set(0, 0, -this.reach).applyQuaternion(this.camera.quaternion).add(this.camera.position); }
  start() { if (this.free) return; this.free = true; this.trip = null; this.vel.set(0, 0, 0); this.ctl.enabled = false; this.reach = 1000; const E = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ'); E.z = 0; this.camera.quaternion.setFromEuler(E); this.aim(); this.onFree?.(); }
  // 따라갈 천체를 바꾼다. 카메라의 자리와 방향은 그대로다
  attach(focus, basis = this.basis) { if (this.focus) { const w = this.world(), q = this.camera.quaternion, ax = [new Vec(1, 0, 0), new Vec(0, 1, 0), new Vec(0, 0, 1)].map(v => { v.applyQuaternion(q); const [x, y, z] = this.basis; return [0, 1, 2].map(k => x[k] * v.x + y[k] * v.y + z[k] * v.z); }); this.focus = focus; this.basis = basis; this.camera.position.copy(this.local(w)); const c = ax.map(a => this.turn(a)); q.setFromRotationMatrix(M4.makeBasis(...c)); } else { this.focus = focus; this.basis = basis; } }
  // focus에서 p1만큼 떨어진 곳으로 날아가 그 천체를 본다. 떠날 때는 천천히 멀어지고 다가갈수록 느려진다
  go(focus, basis, p1, { secs = 2.8, instant } = {}) {
    this.free = false; this.held.clear(); if (this.focus) this.attach(focus, basis); else { this.focus = focus; this.basis = basis; instant = true; } this.ctl.target.set(0, 0, 0); this.ctl.enabled = false; this.ctl.minDistance = 0; this.ctl.maxDistance = Infinity; this.pace(p1.length());
    if (instant) { this.camera.position.copy(p1); this.camera.lookAt(O); this.trip = null; this.settled(); return; }
    const p0 = this.camera.position.clone(), D = Math.max(p0.distanceTo(p1), 1e-6), away = Math.max(Math.min(this.clearance() + this.focus.r * .1, D), D * 1e-9); this.trip = { p0, p1, q0: this.camera.quaternion.clone(), u: 0, secs, a: Math.log(away / D), b: Math.log(D / Math.min(D, p1.length())) };
  }
  settled() { const f = this.focus; this.ctl.enabled = true; this.ctl.target.set(0, 0, 0); this.ctl.minDistance = f.min ?? f.r * 1.15; this.ctl.maxDistance = f.max ?? Infinity; this.ctl.update(); this.onSettled?.(); }
  // 배치가 바뀌어 따라가던 천체의 크기가 k배가 되면 카메라도 그만큼 물러난다
  rescale(k) { if (this.trip) { this.trip.p0.multiplyScalar(k); this.trip.p1.multiplyScalar(k); } this.camera.position.multiplyScalar(k); if (this.free) this.aim(); else { this.ctl.minDistance *= k; this.ctl.maxDistance *= k; } }
  pace(d) { this.ctl.rotateSpeed = Math.round(600 * clamp((d - this.focus.r) / d * 1.4, .04, 1)) / 1000; }   // 가까울수록 천천히 돈다
  update(dt) {
    const { camera, ctl, trip: t } = this;
    if (t) {
      t.u = Math.min(1, t.u + dt / t.secs); const e = t.u * t.u * t.u * (t.u * (t.u * 6 - 15) + 10), g = k => { const x = Math.exp(t.a + (t.b - t.a) * k); return x / (1 + x); }, f0 = g(0), f1 = g(1), w = Math.min(1, Math.max(0, (g(e) - f0) / (f1 - f0 || 1))); camera.position.copy(t.p1).addScaledVector(t.p0.clone().sub(t.p1), (1 - w)); if (t.u < 1) this.keepOut();
      const q = facing(camera.position, O, new THREE.Quaternion()), k = Math.min(1, e / .42); camera.quaternion.copy(t.q0).slerp(q, k * k * (3 - 2 * k)); if (t.u >= 1) { this.trip = null; this.settled(); } return;
    }
    if (!this.free) { ctl.zoomSpeed = clamp((camera.position.length() - (this.focus.r || 0)) / camera.position.length() * 1.1, .05, .9); this.pace(camera.position.length()); ctl.update(dt); return; }
    const want = new Vec(); for (const k of this.held) want.add(O.clone().fromArray(KEY[k])); const w0 = this.world(), gap = this.clearance(w0), sp = clamp(gap * 1.15, .004, 6e9) * (this.fast ? 3 : 1); if (want.lengthSq()) want.normalize(); this.vel.lerp(want, 1 - Math.exp(-dt * 8)); if (this.vel.lengthSq() > 1e-6) { const f = new Vec(0, 0, -1).applyQuaternion(camera.quaternion), r = new Vec(1, 0, 0).applyQuaternion(camera.quaternion); camera.position.addScaledVector(f, this.vel.z * sp * dt).addScaledVector(r, this.vel.x * sp * dt); camera.position.y += this.vel.y * sp * dt; } this.keepOut();
    const n = this.nearest(this.world()); if (n !== this.focus) this.attach(n); this.aim();
  }
}
