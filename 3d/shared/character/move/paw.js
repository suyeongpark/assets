// 오를 수 없는 벽. 계속 밀면 앞발로 벽을 짚고 서고, 오를 수 없다고 잠깐 알린다. 밀기를 멈추거나 다른 쪽으로 가면 내려선다
import { V, Y, wrap, clamp, mix } from '../maths.js';
import { skin, touch } from './route.js';
import { say } from '../panel.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const W0 = V(), W1 = V();

// ── 오를 수 없는 벽. 계속 밀면 앞발로 벽을 짚고 서고, 오를 수 없다고 잠깐 알린다. 밀기를 멈추거나 다른 쪽으로 가면 내려선다
export function nope(C, s) {
  if (!C.cat.climb) return false;
  const p = C.pos, c = Math.cos(s.aim), k = -Math.sin(s.aim),
    hit = (y, o) => C.solid.ray(W0.set(p.x - k * o, p.y + y, p.z + c * o), W1.set(c, 0, k), .55, false);
  let h = null;
  for (const [y, o] of [[.26, 0], [.4, 0], [.14, 0], [.26, .08], [.26, -.08], [.14, .08], [.14, -.08]]) {
    h = hit(y, o);
    if (h && Math.abs(h.n.y) < .45 && h.n.x * c + h.n.z * k < -.6) break;
  }
  const bare = !h || Math.abs(h.n.y) > .45 || h.n.x * c + h.n.z * k > -.6;      // 벽이 아니라 좁은 틈이나 사람에 막혔으면 말없이 선다
  const q = s.no, same = q && Math.hypot(q.x - p.x, q.z - p.z) < .15 && C.t - q.t < 1;
  s.no = { x: p.x, z: p.z, t: C.t };
  if (!same) {
    s.shut = -.05;
    s.late = 0;
    return false;
  }
  const n = bare ? V(-c, 0, -k) : V(h.n.x, 0, h.n.z).normalize(), w = bare ? V(p.x + c * .25, p.y, p.z + k * .25) : V(h.p.x, p.y, h.p.z),
    out = bare ? 0 : Math.max(0, ...[.06, .14, .2, .33, .5].map(y => skin(C, w.x, p.y + y, w.z, n, .3) ?? 0)), D = .2;
  w.addScaledVector(n, out);
  // 설 자리가 비어 있을 때만 몸을 세운다
  const X = w.x + n.x * D, Z = w.z + n.z * D,
    flat =
      Math.abs(C.solid.floor(X, p.y + .3, Z, .8) - p.y) < .1 &&
      !C.ban?.(X, Z, p.y) &&
      !C.solid.ray(W0.set(X, p.y + .1, Z), Y, .6, false) &&
      C.solid.push(W0.set(X, p.y + .24, Z), .09) < .002 &&
      [.1, .24, .4].every(y => {
        W1.set(X - p.x, 0, Z - p.z);
        const l = W1.length();
        return l < 1e-3 || !C.solid.ray(W0.set(p.x, p.y + y, p.z), W1.multiplyScalar(1 / l), l, false);
      });
  // 한자리에서 네 쪽을 다 밀어 보아도 막혔으면 갇힌 것이다. 전에 걷던 자리로 돌려보낸다
  const b = s.trap && Math.hypot(s.trap.x - p.x, s.trap.z - p.z) < .45 ? s.trap : (s.trap = { x: p.x, z: p.z, q: 0 });
  b.q |= 1 << (Math.round(s.aim / (Math.PI / 2)) & 3);
  if (b.q === 15) {
    C.safe = C.safe.filter(q => q.distanceTo(p) > 1);
    s.trap = null;
    s.fell = 9;
    return false;
  }
  s.paw = {
    n, w, tall: bare || !flat || skin(C, w.x, p.y + .44, w.z, n) === null ? 0 : 1, wall: !bare, t: 0, u: 0, p0: p.clone(), y0: C.yaw,
    at: V(), H: { fL: V(), fR: V() },
  };
  s.speed = 0;
  s.no = null;
  if (!bare) say(C, '여기는 오를 수 없어요');
  return true;
}

export function paw(C, I, dt) {
  const s = C.S, k = s.paw, p = C.pos, n = k.n, pose = C.P, face = Math.atan2(n.z, -n.x), cy = C.cam.yaw + (C.eyes ? C.cam.oy : 0),
    m = Math.hypot(I.x, I.y),
    on =
      !k.off &&
      !I.tap &&
      !I.down &&
      (C.eyes
        ? I.y > .2
        : m > .12 &&
          Math.abs(wrap(cy + Math.atan2(-I.x, I.y) - (k.aim ??= cy + Math.atan2(-I.x, I.y)))) < .3 &&
          (Math.abs(I.x) < .3 || Math.sign(I.x) === (k.side ??= Math.sign(I.x))));
  k.side ??= 0;
  if (!on) k.off = true;      // 누르는 쪽이 바뀌면 손을 떼고, 옆 키를 더했으면 벽을 따라간다

  k.t += dt;
  s.still = 0;
  k.u = clamp(k.u + (on ? dt / .26 : -dt / .2), 0, 1);
  const e = k.u * k.u * (3 - 2 * k.u) * k.tall, d = .2, x = k.w.x + n.x * d, z = k.w.z + n.z * d;
  p.x = mix(k.p0.x, x, e);
  p.z = mix(k.p0.z, z, e);
  C.yaw = k.y0 + wrap(face - k.y0) * e;
  C.vel.set(0, 0, 0);
  C.high = 0;
  const tap = i => .02 * Math.max(0, Math.sin(k.t * 5 + i * Math.PI)) ** 3;
  for (const [q, o, i] of [['fL', .036, 0], ['fR', -.036, 1]]) {
    const a = ((k.a ??= {})[q] ??= clamp(touch(C, k.w.x + n.z * o, k.p0.y + .49 + i * .02, k.w.z - n.x * o, n) ?? 0, -.1, .02) + .008);
    k.H[q].set(k.w.x + n.x * a + n.z * o, p.y + .49 + i * .02 + tap(i), k.w.z + n.z * a - n.x * o);
  }
  const foot = (x, z, y) => {
    const g = C.solid.floor(x, y + .3, z, .7);
    return g > -1e9 ? g : y;
  };
  Object.assign(pose, {
    speed: 0, turn: 0, air: false, vy: 0, sit: 0, ready: 0, land: 0, jumped: false, hf: .245 * e, hb: -.02 * e, hold: e > .35 ? k.H : null,
    at: p, yaw: C.yaw, look: [Math.sin(k.t * 1.3) * .3 * k.u, (k.tall ? .12 : .45) * k.u],
    light: clamp(C.sun.intensity * .9, 0, 1) * (C.cat.dim?.() ? .45 : 1),
  });
  const f = pose.foot, r = C.body.root;
  pose.foot = foot;
  r.position.copy(p);
  r.quaternion.setFromAxisAngle(Y, C.yaw);
  r.updateMatrixWorld(true);
  C.body.pose(dt, pose);
  pose.foot = f;
  if (!on && k.u <= 0) {
    p.copy(k.p0);
    s.paw = null;
    s.was = false;
    s.h0 = null;
    s.x0 = p.x;
    s.z0 = p.z;
    s.hf = s.hb = s.shut = s.mx = s.mz = 0;
    s.real = 1;
    pose.hold = null;
  }
}
