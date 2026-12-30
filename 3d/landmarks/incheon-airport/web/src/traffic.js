import * as THREE from 'three';
import { site } from './geo.js';
import { ST, PERIOD } from './ops.js';
import { BR } from './tower.js';
import { LIMIT } from './solid.js';
import { Character } from '../../../../shared/character/index.js';
// 새와 비행기. 서 있는 비행기는 부딪히고 내려앉을 수 있는 도형이고, 움직이는 비행기에서는 새가 스스로 비킨다. 자리는 three의 (x, 높이, z)다
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, soup = P => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: P.length / 3 }, (_, i) => i), 1)); return g; };

// ── 움직이는 비행기에서 떨어질 거리. 시간표가 정해져 있으므로 앞으로 있을 자리를 안다. 지금은 비행기를 감싼 상자에서 GAP만큼, t초 뒤의 자리에서는 GAP - EASE * t만큼 떨어지게 한다.
//    그러면 비행기 앞의 비울 곳이 뾰족하게 뻗고, 길 한가운데에 있던 새도 EASE의 빠르기로 옆으로 비키기만 하면 비행기가 닿기 전에 벗어난다
const EASE = 9, TICK = .5, SLOTS = PERIOD / TICK, GAP = v => 14 + 17 * ss(2.2, 6, v) + 14 * ss(12, 40, v), REACH = 10;      // GAP: 날개 끝에서 떨어질 거리[m], v는 비행기의 빠르기. 견인차가 천천히 밀 때는 기수와 터미널 사이가 좁아 14m만 띄운다
export class Traffic {
  constructor(planes, ops, bridges, side, clock) { Object.assign(this, { planes, ops, clock }); this.memo = ops.P.map(() => new Array(SLOTS)); this.side = ops.P.map(() => 0); this.stand = planes.live.map((q, i) => ({ q, i, on: false, items: null })); this.lane = jetty(bridges, side); }
  // i번째 비행기가 시각 t에 새를 비키게 하는 상자. 엔진까지 끄고 서 있거나 하늘에 없으면 null
  box(i, t) {
    const o = {}; if (!this.ops.at(i, (t % PERIOD + PERIOD) % PERIOD, o) || o.st === ST.PARK && o.thr < .01) return null; const s = site.spec[this.ops.P[i].k], c = Math.cos(o.h), n = Math.sin(o.h), m = s.xm - s.L / 2;
    return { x: o.x + c * m, z: -(o.y + n * m), y: o.z, c, n, l: s.L / 2, w: s.half, h: s.h, gap: GAP(Math.abs(o.v)), fast: Math.abs(o.v) > 20, side: ss(4, 9, o.v) };
  }
  slot(i, k) { const j = (k % SLOTS + SLOTS) % SLOTS, m = this.memo[i]; return m[j] === undefined ? m[j] = this.box(i, j * TICK) : m[j]; }
  // 상자 b에서 (x, y, z)까지의 거리와 멀어지는 방향. 위아래로는 덜 떨어져도 된다
  from(b, x, y, z, i, o) {
    const X = x - b.x, Z = z - b.z, u = X * b.c - Z * b.n, w = -X * b.n - Z * b.c, sd = w + this.side[i] * 6 >= 0 ? 1 : -1, a = Math.abs(u) - b.l, e = Math.abs(w) - b.w, up = y - b.y - b.h, dn = b.y - 1 - y - 40 * (1 - ss(8, 30, b.y)), h = Math.max(up, dn), v = h > 0 ? h * (b.fast ? 1.6 : 2.6) : h * 5; let p = Math.max(a, 0), q = Math.max(e, 0), d = Math.hypot(p, q);
    if (!d) { const flat = b.side > .5 || e > a ? e : a; if (flat === e) q = 1; else p = 1; d = v > 0 ? v : Math.max(flat, v); if (d === v) { o.x = o.z = 0; o.y = up > dn ? 1 : -1; return d; } } else if (v > 0) { const l = Math.hypot(d, v); o.y = (up > dn ? 1 : -1) * v / l; p *= d / l; q *= d / l; d = l; const k = Math.sqrt(1 - o.y * o.y) / (Math.hypot(p, q) || 1); p *= k; q *= k; this.turn(b, u, sd, p, q, o); return d; }
    const l = Math.hypot(p, q) || 1; o.y = 0; this.turn(b, u, sd, p / l, q / l, o); return d;
  }
  // 달려오는 비행기의 앞에서는 앞으로 달아나지 않고 옆으로 비킨다
  turn(b, u, sd, p, q, o) { if (u > 0 && b.side) { const l = Math.hypot(p, q); q += p * b.side; p *= 1 - b.side; const k = l / (Math.hypot(p, q) || 1); p *= k; q *= k; } p *= Math.sign(u) || 1; q *= sd; o.x = p * b.c - q * b.n; o.z = -(p * b.n + q * b.c); }
  // 비켜야 하는 비행기마다, 천천히 갈 때와 달릴 때를 따로 셈한 남은 거리(음수면 이만큼 더 비켜야 한다)와 비킬 방향. far보다 멀면 뺀다
  list(x, y, z, far = 60, L = []) {
    const t = this.clock(), k0 = Math.ceil(t / TICK), o = {}; L.length = 0;
    for (let i = 0; i < this.memo.length; i++) {
      const now = this.box(i, t), end = this.slot(i, k0 + REACH / TICK); if (!now && !end) continue; { const a = now ?? end, b = end ?? a, m = Math.hypot(b.x - a.x, b.z - a.z) + a.l + a.w + 60 + far; if (Math.hypot(a.x - x, a.z - z) > m) continue; }
      const best = [null, null]; const see = (b, s) => { if (!b) return; const j = b.side > .5 ? 1 : 0, g = this.from(b, x, y, z, i, o) - b.gap + EASE * s; if (g < far && (!best[j] || g < best[j].gap)) best[j] = { gap: g, i, x: o.x, y: o.y, z: o.z, c: b.c, n: b.n }; };
      see(now, 0); for (let j = 0; j <= REACH / TICK; j++) see(this.slot(i, k0 + j), (k0 + j) * TICK - t); for (const q of best) if (q) L.push(q);
    } return L;
  }
  near(x, y, z, far) { let g = null; for (const q of this.list(x, y, z, far)) if (!g || q.gap < g.gap) g = q; return g; }
  // Character의 zone: 가려는 데가 비킬 곳 안이면 밖으로 나가는 [dx, dz]. 머리를 돌리는 데에만 쓰고, 밀어내는 것은 Bird가 부드럽게 한다
  zone(x, y, z) { const g = this.near(x, y, z, 0); if (!g) return null; const l = Math.hypot(g.x, g.z), e = Math.min(20, -g.gap); return l < .3 ? null : [g.x / l * e, g.z / l * e]; }
  // 새를 켤 때 비행기 곁이면 비킨 자리로 옮긴다. 옮겼으면 true
  clear(p) { let moved = false; for (let i = 0; i < 24; i++) { const g = this.near(p.x, p.y, p.z, 8); if (!g) break; p.x += g.x * (10 - g.gap); p.y += Math.max(0, g.y) * (10 - g.gap); p.z += g.z * (10 - g.gap); moved = true; } return moved; }

  // ── 부딪힐 도형. 시간표를 따르는 비행기는 서서 엔진을 끈 뒤에만 넣고, 움직이기 전에 뺀다. 탑승교는 붙은 모습과 물러난 모습을 바꿔 넣는다
  *still() { for (const q of this.planes.list) if (q.i < 0) yield* hull(this.planes.sets, q); }
  swap(solid) {
    if (!solid.items) return; const out = new Set(), add = []; for (const s of this.stand) { const on = s.q.on && s.q.st === ST.PARK && s.q.thr < .01; if (on === s.on) continue; s.on = on; if (on) add.push(...s.items ??= [...hull(this.planes.sets, s.q)]); else for (const o of s.items) out.add(o); }
    this.lane.forEach((b, k) => { const g = BR.uBr.value[k].w > -2.7 ? 1 : 0; if (g === b.g) return; if (b.g !== undefined) out.add(b.at[b.g]); b.g = g; add.push(b.at[g]); }); if (out.size || add.length) { solid.items = solid.items.filter(o => !out.has(o)).concat(add); solid.lists = null; }
  }
}
// 비행기 한 대를 20m 칸으로 나눈 도형. 기종마다 한 번만 고르고, 놓는 것은 새가 가까이 갔을 때 한다. 먼 모양을 쓰되, 발이 닿는 윗면은 보이는 모양 그대로 쓴다. 바퀴다리는 뺀다
// 엔진 속을 막는 마개. 속이 빈 통에 새가 들어가지 않게 하고, 엔진이 땅에 바싹 붙은 기종은 그 밑의 좁은 틈도 막는다
const plugs = k => { const { eng, name } = site.spec[k], L = [], tri = (...p) => p.forEach(q => L.push(...q)), N = 12; for (const { o, k: kind } of Object.values(site.hinge[name])) { if (kind !== 'fan') continue; const [, R, l] = eng.find(e => Math.abs(e[0] - Math.abs(o[1])) < .1), x = o[0] + l * .235, y = o[2], z = -o[1], low = y - R < 1.3, ring = (u, r) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, h = Math.sin(a) * r; return [x - u * l, low && h < -.4 * R ? 0 : y + h, z + Math.cos(a) * r]; }), A = [[[x + .12 * R, y, z], ring(.01, .92 * R)], [[x - 1.17 * l, y, z], ring(.8, .8 * R)]];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, [[f, F], [b, B]] = A; tri(f, F[i], F[j], b, B[j], B[i], F[i], B[i], B[j], F[i], B[j], F[j]); } } return L; };
const HULL = {}, cells = (sets, k) => HULL[k] ??= (() => {
  const by = new Map(), a = V(), b = V(), c = V(), n = V(); sets[k].forEach((m, far) => { const g = m.geometry, p = g.attributes.position, K = g.attributes.aK, ix = g.index; for (let t = 0; t < ix.count; t += 3) { const i = ix.getX(t), j = ix.getX(t + 1), l = ix.getX(t + 2); if (K.getX(i) > 4.5) continue; a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j); c.fromBufferAttribute(p, l); if (!far && n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize().y < .6) continue; const q = Math.floor((a.x + b.x + c.x) / 60) * 64 + Math.floor((a.z + b.z + c.z) / 60); let L = by.get(q); if (!L) by.set(q, L = []); L.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); } }); return [...[...by.values()].map(L => [L, 0]), [plugs(k), 1]].map(([L, bar]) => { const P = Float32Array.from(L); return { P, bar, box: new THREE.Box3().setFromArray(P) }; });
})();
function* hull(sets, q) { const M = new THREE.Matrix4().makeRotationY(q.h).setPosition(q.x, 0, -q.y); for (const { P, bar, box } of cells(sets, q.k)) yield { bar, box: box.clone().applyMatrix4(M), make: () => { const A = P.slice(), v = V(); for (let i = 0; i < A.length; i += 3) v.fromArray(A, i).applyMatrix4(M).toArray(A, i); return soup(A); } }; }
// 움직이는 탑승교. tower.js의 셰이더와 같은 식으로 [물러난 모습, 붙은 모습]을 만든다. 움직이므로 내려앉지는 못한다(bar)
function jetty(mesh, side) {
  const p = mesh.geometry.attributes.position, B = mesh.geometry.attributes.aB, ix = mesh.geometry.index;
  return BR.uBr.value.map((b, k) => { const T = []; for (let t = 0; t < ix.count; t++) if (B.getX(ix.getX(t)) === k) T.push(ix.getX(t)); const d = BR.uBd.value[k]; return { at: [0, 1].map(g => { const P = new Float32Array(T.length * 3), a = -.38 * (1 - g) * side[k], w = -5.5 * (1 - g), c = Math.cos(a), s = Math.sin(a); T.forEach((i, j) => { const x = p.getX(i) - b.x - d.x * w * B.getY(i), z = p.getZ(i) - b.y - d.y * w * B.getY(i); P.set([b.x + x * c + z * s, p.getY(i), b.y - x * s + z * c], j * 3); }); return { bar: 1, box: new THREE.Box3().setFromArray(P), make: () => soup(P) }; }) }; });
}

// ── 비행기를 비키는 새. 비울 곳에 가까워지면 다가가는 빠르기만 덜어 내므로 옆에서 나란히 날 수 있고, 비행기가 다가오면 그만큼 옆으로 흘러간다
const T = V(), P0 = V(), W = V(), Q = [];
export class Bird extends Character {
  step(dt, I) {
    const p = this.pos, s = this.S, F = this.traffic, w = this.waft ??= V(); F.swap(this.solid); P0.copy(p); super.step(dt, I); if (!(dt > 0)) return; if (s.perch) { w.set(0, 0, 0); return; } const L = F.list(p.x, p.y, p.z, 60, Q); if (!L.length && w.lengthSq() < 1e-4) return; T.subVectors(p, P0).divideScalar(dt); if (T.length() > 200) return w.set(0, 0, 0); let min = 1e9; W.set(0, 0, 0); F.side.fill(0);
    for (const q of L) { min = Math.min(min, q.gap); if (q.gap < 30) F.side[q.i] = Math.sign(-(q.x * q.n + q.z * q.c)); } if (min < 26) { s.wait = Math.max(s.wait ?? 0, .3); s.goal = null; if (min < 6) s.land = null; }
    for (let k = 0; k < 4; k++) for (const q of L) { const want = Math.min(26, -q.gap * (q.gap > 0 ? 1.1 : 1.7)), have = (T.x + W.x) * q.x + (T.y + W.y) * q.y + (T.z + W.z) * q.z; if (have < want) { W.x += q.x * (want - have); W.y += q.y * (want - have); W.z += q.z * (want - have); } }
    if (min < -9) W.y = Math.max(W.y, Math.min(9, -min - 9)); if (this.high < 2) W.y = Math.max(0, W.y);      // 좁은 데서 더 비킬 데가 없으면 위로 오른다
    W.sub(w).multiplyScalar(1 - Math.exp(-dt / .16)); w.add(W.clampLength(0, 45 * dt)); if (w.lengthSq() < 1e-4) return;      // 밀리는 느낌이 튀지 않게 빠르기를 조금씩 바꾼다
    T.copy(p); p.addScaledVector(w, dt); p.y += this.K.high; this.solid.push(p, Math.min(s.r ?? this.K.r, this.K.r)); p.y -= this.K.high; p.y = Math.min(p.y, Math.max(T.y, LIMIT[4])); const g = this.solid.ground(p.x, p.z) + .02; if (p.y < g) p.y = g; T.subVectors(p, T); this.vel.addScaledVector(T, 1 / dt); this.body.root.position.add(T); this.ctl.target.copy(p);
  }
}
