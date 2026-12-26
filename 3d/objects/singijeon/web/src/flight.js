import * as THREE from 'three';
import { SLOTS, INFO } from './model.js';
import { rng } from '../../../../shared/noise.js';
// 날아가는 길. 쏘는 각도가 정해지면 화살마다 1/60초 간격으로 한 번에 셈해 두고, 시각 T만으로 자리를 꺼낸다. 막대를 뒤로 돌려도 그대로 되돌아간다.
// 힘은 약통이 미는 힘, 무게, 공기의 저항 셋이다. 미는 힘과 저항은 알려진 사거리(중신기전 약 200~250m, 산화신기전 약 500~600m)에 맞춘 어림값이다
const RD = Math.PI / 180, G = 9.8, DT = 1 / 60, V = (...a) => new THREE.Vector3(...a);
export const TILT = [0, 40], PIVOT = V(0, INFO.axh, 0);
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const M = { arrow: { thrust: 75, burn: .90, drag: .0019 }, big: { thrust: 40, burn: 2.65, drag: .00052 }, seed: { thrust: 46, burn: .85, drag: .006 } };
// p, v에서 출발. rail: 이 거리까지는 받침이 붙들어 곧게 나간다
function trace(p, v, k, { t0, rail = 0, burn = k.burn, thrust = k.thrust, dir, limit = 40, floor = 0, sway = 0, seed = 0 }) {
  const P = [], D = []; p = p.clone(); v = v.clone(); const d = dir.clone().normalize(), a = V(), side = V(0, 1, 0).cross(dir).normalize(); let gone = 0, t = 0, down = false;
  while (t < limit) {
    P.push(p.x, p.y, p.z); if (v.lengthSq() > 1) d.copy(v).normalize(); D.push(d.x, d.y, d.z); const s = v.length(), on = t < burn ? ss(0, .05, t) * (1 - ss(burn - .12, burn, t)) : 0; a.copy(d).multiplyScalar(thrust * on).addScaledVector(v, -k.drag * s); if (gone > rail) { a.y -= G; if (sway) a.addScaledVector(side, Math.sin(t * 5.1 + seed) * sway * on).y += Math.cos(t * 4.3 + seed * 2) * sway * .5 * on; }
    v.addScaledVector(a, DT); p.addScaledVector(v, DT); gone += v.length() * DT; t += DT; if (p.y < floor && v.y < 0) { down = true; break; }
  }
  return { t0, t1: t0 + burn, t2: t0 + t, down, n: P.length / 3, P: new Float32Array(P), D: new Float32Array(D), v: v.clone() };
}
// 시각 T의 자리와 방향. 돌려주는 값: 날아가기 전 -1, 나는 중 0, 떨어진 뒤 1
export function at(b, T, p, d) { const u = (T - b.t0) / DT; if (u < 0) return -1; const i = Math.min(b.n - 1, Math.floor(u)), j = Math.min(b.n - 1, i + 1), f = Math.min(1, u - i); p.set(b.P[i * 3] + (b.P[j * 3] - b.P[i * 3]) * f, b.P[i * 3 + 1] + (b.P[j * 3 + 1] - b.P[i * 3 + 1]) * f, b.P[i * 3 + 2] + (b.P[j * 3 + 2] - b.P[i * 3 + 2]) * f); d?.set(b.D[i * 3] + (b.D[j * 3] - b.D[i * 3]) * f, b.D[i * 3 + 1] + (b.D[j * 3 + 1] - b.D[i * 3 + 1]) * f, b.D[i * 3 + 2] + (b.D[j * 3 + 2] - b.D[i * 3 + 2]) * f).normalize(); return T < b.t2 ? 0 : 1; }
export const speed = (b, T) => { const i = clamp(Math.floor((T - b.t0) / DT), 0, b.n - 2) * 3, P = b.P; return T < b.t0 || T >= b.t2 ? 0 : Math.hypot(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]) / DT; };

// ── 화차. 맨 위층부터 한 층씩, 층 안에서는 조금씩 어긋나게 나간다
export const LIT = 1.5, STEP = .62; const R0 = rng(77), JIT = SLOTS.map(() => [R0(), R0(), R0(), R0(), R0(), R0()]);
export const slotAt = (i, tilt, out = V()) => { const [, , y, z] = SLOTS[i], c = Math.cos(tilt * RD), s = Math.sin(tilt * RD); return out.set(INFO.x * c - z * s, PIVOT.y + INFO.x * s + z * c, -y); };
export function volley(tilt) {
  const L = SLOTS.map(([r, c, y], i) => { const j = JIT[i], e = tilt * RD + (j[0] - .5) * .034, w = (j[1] - .5) * .050 - y * .015, d = V(Math.cos(e) * Math.cos(w), Math.sin(e), -Math.sin(w) * Math.cos(e)); const b = trace(slotAt(i, tilt), V(), M.arrow, { t0: LIT + (6 - r) * STEP + ((c * .618 + j[2] * .5) % 1) * .46, rail: .25, burn: M.arrow.burn * (.93 + .14 * j[3]), thrust: M.arrow.thrust * (.95 + .10 * j[4]), dir: d, floor: .10, sway: 1.6, seed: j[5] * 6.3 }); b.i = i; b.row = r; return b; });
  return { kind: '화차', L, lead: L.findIndex(b => SLOTS[b.i][0] === 3 && SLOTS[b.i][1] === 7), end: Math.max(...L.map(b => b.t2)) + 7, boom: L.map(b => ({ t: b.t2 + .10 + .5 * JIT[b.i][2], p: V().fromArray(b.P, (b.n - 1) * 3), k: 1 })) };
}
// ── 산화신기전 한 발. 내려오기 시작하면 속에 든 지화가 튀어나와 불을 흩는다. 낱개의 수와 흩어지는 모양은 추정이다
export const SAN = V(-1.2, 0, 8.6), TRE = 1.75;
export function scatter(tilt) {
  const e = Math.max(24, tilt) * RD, K = INFO.rocket.san, d = V(Math.cos(e), Math.sin(e), 0), tail = V(SAN.x, .02, SAN.z), p0 = tail.clone().addScaledVector(d, -K.xb), b = trace(p0, V(), M.big, { t0: LIT, rail: 3.2, dir: d, floor: .32, sway: .4 }), P = V(), D = V(); let i = 0; while (i < b.n - 1 && b.D[i * 3 + 1] > -.10) i++; const ts = b.t0 + i * DT; at(b, ts, P, D); const v = D.clone().multiplyScalar(speed(b, ts)), up = V(0, 1, 0), s = V().crossVectors(D, up).normalize(), u = V().crossVectors(s, D), L = [b], R = rng(5); b.i = 0; b.big = true; const boom = [{ t: ts, p: P.clone(), k: 1.6, air: 1 }];
  for (let j = 0; j < 4; j++) { const g = j * Math.PI / 2 + .6, o = D.clone().addScaledVector(s, Math.cos(g) * .85).addScaledVector(u, Math.sin(g) * .85 + .35).normalize(), c = trace(P, v.clone().multiplyScalar(.75), M.seed, { t0: ts + j * .07, dir: o, floor: .05, sway: 14, seed: j * 2.1, burn: .8 + R() * .35, limit: 9 }); c.i = j + 1; c.seed = true; const tb = c.t0 + 1.15 + R() * .5; const q = V(); at(c, tb, q); c.t2 = Math.min(c.t2, tb); L.push(c); boom.push({ t: c.t2, p: q, k: 2.2, air: 1 }); }
  return { kind: '산화신기전', L, lead: 0, end: b.t2 + 6, boom, e: e / RD, split: ts };
}
export const range = r => { const X = r.L.filter(b => !b.seed && b.down).map(b => b.P[(b.n - 1) * 3]).sort((a, b) => a - b); return X.length ? [X[Math.floor(X.length * .1)], X[Math.floor(X.length * .5)], X[Math.floor(X.length * .9)]] : [0, 0, 0]; }, top = r => Math.max(...r.L.map(b => { let m = 0; for (let i = 1; i < b.P.length; i += 3) m = Math.max(m, b.P[i]); return m; }));
