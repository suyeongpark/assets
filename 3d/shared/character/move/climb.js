// 벽 타기. 벽을 바닥처럼 펴서 걷고(up), 처마 밑에서는 바깥으로 뛰어 처마 끝을 앞발로 잡은 뒤(leap) 몸을 끌어올려 넘는다(over)
//   올라설 길은 route.js가 찾는다. 바로 오를 수 없으면 바깥 기둥으로 돌아 나가 붙는다(swing). 바닥에 닿으면 내려선다(down)
//   w는 벽에 붙은 발밑, n은 벽에서 바깥쪽이다. 몸은 머리가 위, 배가 벽 쪽이다. 편 좌표는 x가 위, y가 바깥, z가 옆(Y×n)
import * as THREE from 'three';
import { Y, V, clamp, wrap, step01, damp, mix } from '../maths.js';
import { aside, skin, route, way, fits, basis, lean, touch, track, swing, hop } from './route.js';
import { say } from '../panel.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), W0 = V(), W1 = V(), W2 = V(), W3 = V();

const GRIP = [-.125, .1];      // 벽을 탈 때 발이 닿는 높이

// 앞의 벽을 잡는다. 올라설 길이 있을 때만. pole: 스친 기둥일 때(조금 비껴 있어도 잡는다)
export function grab(C, s, pole) {
  if (!C.cat.climb) return false;
  if (s.late > 0) return null;
  if (!pole) s.late = .3;
  const p = C.pos, S = C.solid, c = Math.cos(s.aim), k = -Math.sin(s.aim),
    look = o =>
      S.ray(W0.set(p.x - c * .05 - k * o, p.y + .26, p.z - k * .05 + c * o), W1.set(c, 0, k), o === 0 && !pole ? .6 : .62, false);
  let h = null;
  if (!pole) h = look(0);
  else {
    let a = 0, m = 0;
    for (let o = -.36; o < .37; o += .09) {
      const q = look(o);
      if (q && Math.abs(q.n.y) < .3) {
        a += o;
        m++;
      }
    }
    if (!m || m > 6) return false;
    a /= m;
    for (const e of [.5, -.5]) if (look(a + e)) return false;
    if (S.ray(W0.set(p.x - c * 2.2, p.y + .4, p.z - k * 2.2), Y, 18, false)) return false;
    h = look(a);
  }
  if (!h || Math.abs(h.n.y) > .45) return false;
  const n = V(h.n.x, 0, h.n.z).normalize(), w = V(h.p.x, p.y + .2, h.p.z);
  if ((!pole && n.x * c + n.z * k > -.6) || !C.cat.climb(w.x, w.y, w.z, n)) return false;
  if (pole) n.set(-c, 0, -k);
  let r = null;
  if (pole) {
    if (s.post && Math.hypot(s.post[0] - w.x, s.post[1] - w.z) < .3) return false;
    r = aside(C, w, n, w.y + .6, true);
    if (!r?.near) {
      s.post = [w.x, w.z];
      return false;
    }
    w.copy(r.w);
    n.copy(r.n);
    r = r.r;
  } else
    for (const o of [0, .3, -.3, .6, -.6, 1, -1]) {
      W2.set(w.x + n.z * o, w.y, w.z - n.x * o);
      if (o) {
        if (s.bad && Math.hypot(s.bad[0] - w.x, s.bad[1] - w.z) < .5) break;
        const e = skin(C, W2.x, w.y + .3, W2.z, n);
        if (e === null || Math.abs(e) > .12) continue;
      }
      r = route(C, W2.clone(), n);
      if (r) {
        r.side = o;
        break;
      }
    }
  if (!r) {
    r = way(C, w, n);
    if (r?.near) {
      w.copy(r.w);
      n.copy(r.n);
      r = r.r;
    }
  }
  if (!r) return false;
  w.y += clamp(r.a - w.y - .03, 0, .12);      // 벽이 넉넉하면 조금 높이 붙는다. 낮게 붙으면 엉덩이가 바닥에 잠긴다
  s.climb = {
    ph: 'grab', t: 0, fs: C.body.legs && paws(C), n, w, r, q0: C.body.root.quaternion.clone(), p0: p.clone(), at: V(), u: 0, v: 0, sv: 0,
    off: 0, hf: 0, id: (C.nth = (C.nth ?? 0) + 1),
  };
  Object.assign(s, { air: false, vy: 0, sit: false, shut: 0, speed: 0 });
  return true;
}

// 벽에서 걷기로 돌아간다
function letGo(C, s, more) {
  s.climb = null;
  s.was = false;
  s.h0 = null;
  s.lift = [-1, -1, -1, -1];
  s.hf = s.hb = s.turn = s.jam = s.hang = s.twist = s.fell = s.block = s.edge = s.roll = s.mx = s.mz = 0;
  s.x0 = C.pos.x;
  s.z0 = C.pos.z;
  s.real = 1;
  Object.assign(s, more);
  Object.assign(C.P, { frame: 0, wall: 0, hold: null, reach: null, slant: 0, at: C.pos, yaw: C.yaw, turn: 0 });
  C.body.root.position.copy(C.pos);
  C.body.root.quaternion.setFromAxisAngle(Y, C.yaw);
}

// 화면에서 본 키의 방향을 벽의 위아래와 옆으로 바꾼다. 벽을 잡을 때 밀던 키는 뗄 때까지 '위'이다. 새로 누르면 카메라가 옆에서 볼 때만 돌려 읽는다
function turnKeys(C, k, I, face) {
  const m = Math.min(1, Math.hypot(I.x, I.y)), a = Math.atan2(-I.x, I.y);
  if (C.eyes) return I;
  if (m < .12) {
    k.held = null;
    return I;
  }
  if (k.held === undefined) k.held = a;
  let t = a;
  if (k.held !== null) t = a - k.held;
  else {
    const q = Math.round(wrap(C.cam.yaw - face) / (Math.PI / 2));
    if (Math.abs(q) === 1) t = a + (q * Math.PI) / 2;
  }
  return { ...I, x: -m * Math.sin(t), y: m * Math.cos(t) };
}

// 네 발의 지금 자리(세계)
const PAWS = ['fL', 'fR', 'hL', 'hR'],
  paws = C => Object.fromEntries(PAWS.map(n => [n, C.body.root.localToWorld(C.body.legs[n].loc.clone())]));

// 벽에서 바닥에 내려선다. o: 설 자리. 앞발은 벽을 짚고 있다가 나중에 내린다
function down(C, k, o) {
  const R = C.body.root, c = Math.cos(C.yaw), q = -Math.sin(C.yaw),
    g = (x, z) => {
      const a = V(o.x + c * x - q * z, 0, o.z + q * x + c * z), y = C.solid.floor(a.x, o.y + .3, a.z, .7);
      a.y = y > -1e8 ? y : o.y;
      return a;
    };
  Object.assign(k, {
    ph: 'down', t: 0, p0: C.pos.clone(), q0: R.quaternion.clone(), to: o.clone(), f0: paws(C),
    f1: { fL: g(.112, .033), fR: g(.112, -.033), hL: g(-.138, .036), hR: g(-.138, -.036) }, H: { fL: V(), fR: V(), hL: V(), hR: V() },
  });
}

// 벽 w 앞의 바닥에서 설 자리. 없으면 null
function below(C, k, far, loose) {
  const n = k.n, face = Math.atan2(n.z, -n.x);
  for (const d of [.38, .32, .46]) {
    const o = V(k.w.x + n.x * d, k.w.y, k.w.z + n.z * d), g = C.solid.floor(o.x, o.y + .2, o.z, far + .2);
    if (!(g > o.y - far) || C.ban?.(o.x, o.z, g)) continue;
    o.y = g;
    if (fits(C, o, face) || (loose && d === .38)) return o;
  }
  return null;
}

export function climb(C, I, dt) {
  const s = C.S, k = s.climb, p = C.pos, pose = C.P, n = k.n, r = k.r, R = C.body.root, S = C.solid, y0 = p.y,
    face = Math.atan2(n.z, -n.x);
  k.t += dt;
  s.still = 0;
  C.high = 0;
  I = turnKeys(C, k, I, face);
  basis(QB, Y, n);
  if (k.ph !== 'grab') C.yaw = face;
  Object.assign(pose, {
    land: 0, jumped: false, ready: 0, sit: 0, turn: 0, look: [0, 0], light: clamp(C.sun.intensity * .9, 0, 1), wall: 1, hold: null,
    frame: k.id, at: k.at.set(k.u, k.off, (k.s ??= 0)), yaw: 0, air: true, speed: 0, hf: 0, hb: 0, slant: 0, reach: GRIP,
  });
  const wall = (x, z) => {
      const b = lean(k.off), a = touch(C, k.w.x + n.z * (z - k.s) + n.x * b, k.w.y + x - k.u, k.w.z - n.x * (z - k.s) + n.z * b, n);
      return a === null ? null : a + b;
    },
    H = (k.H ??= { fL: V(), fR: V(), hL: V(), hR: V() });
  let foot = () => k.off;      // 발의 높이는 벽면(k.w)에서 바깥으로 잰다. 디딘 발은 몸이 나아가도 그 돌에 남는다
  if (k.ph === 'grab') {
    // 앞발로 벽을 짚고 몸을 세운다
    const t = Math.min(1, k.t / (k.T ??= Math.max(.26, k.p0.distanceTo(k.w) / 3))), e = t * t * (3 - 2 * t);
    p.lerpVectors(k.p0, k.w, e).addScaledVector(n, Math.sin(Math.PI * e) * .06);
    R.quaternion.copy(k.q0).slerp(QB, e);
    C.yaw += wrap(face - C.yaw) * Math.min(1, dt * 14);
    pose.vy = 1.6;
    if (t >= 1) k.ph = 'up';
    if (!k.f1) {
      k.f0 = k.fs;
      k.f1 = {};
      for (const q of PAWS) {
        const f = q[0] === 'f', x = f ? .157 : -.138, z = (f ? .046 : .05) * (q[1] === 'L' ? 1 : -1),
          a = clamp(wall(k.u + x, z) ?? 0, GRIP[0], GRIP[1]);
        k.f1[q] = k.w
          .clone()
          .addScaledVector(Y, x)
          .addScaledVector(n, a)
          .add(W1.set(n.z * z, 0, -n.x * z));
      }
    }
    // 앞발부터 벽을 짚고, 뒷발은 바닥을 밀다가 따라 올린다
    if (k.f0) {
      for (const [i, q] of PAWS.entries()) {
        const e = i < 2 ? step01(i * .08, .62 + i * .1, t) : step01(.34 + (i - 2) * .1, .86 + (i - 2) * .14, t);
        H[q].lerpVectors(k.f0[q], k.f1[q], e).addScaledVector(n, Math.sin(Math.PI * e) * .05);
      }
      pose.hold = H;
    }
  } else if (k.ph === 'up') {
    // 벽을 차고 뛰어내린다
    if (
      ((I.tap && k.t > .45) || I.down) &&
      [[.24, 0], [.24, 1.57], [.24, -1.57], [.13, 1.57], [.13, -1.57]].some(([d, a]) => {
        const o = p.clone().addScaledVector(n, d + Math.max(0, -k.off)), w = Math.atan2(-n.z, n.x) + a;
        if (!fits(C, o, w)) return false;
        p.copy(o);
        C.yaw = w;
        return true;
      })
    ) {
      return letGo(C, s, { air: true, vy: 1.6, speed: 1.5, late: .9 });
    }
    k.sink = Math.max(0, (k.sink ?? 0) - dt);
    const up = k.sink > 0 ? -1 : r.side && !k.sided ? 0 : I.y > .15 ? (I.run ? 2.1 : 1.25) : I.y < -.15 ? -1 : 0;
    let side = Math.abs(I.x) > .3 ? I.x * .7 : 0;
    // 길이 옆에 있으면 비켜 간다
    if (r.side && !k.sided && I.y > .15 && !side) {
      side = Math.sign(r.side) * .7;
      if (Math.abs(r.side) < Math.abs(k.sv) * dt * 1.5) k.sided = true;
    }
    k.v = damp(k.v, up, dt, .1);
    k.sv = damp(k.sv, side, dt, .08);
    if (Math.abs(k.sv) > .02) {
      const d = k.sv * dt,
        a = skin(
          C,
          k.w.x + n.z * (d + Math.sign(d) * .09),
          k.w.y + .15,
          k.w.z - n.x * (d + Math.sign(d) * .09),
          n,
          .35,
          .2 - lean(k.off),
        );
      if (a !== null && Math.abs(a - k.off) < .15) {
        k.w.x += n.z * d;
        k.w.z -= n.x * d;
        k.s += d;
        if (r.side) r.side -= d;
        k.moved = Math.abs(side) > 0 && !r.side;
      } else {
        k.sv = 0;
        if (r.side && !k.sided) k.sided = k.moved = true;
      }
    }
    // 옆으로 옮겼으면 길을 다시 찾는다
    if (k.moved && k.v > .1) {
      k.moved = false;
      k.r = r.next ? way(C, k.w, n) : route(C, k.w, n, k.off);
      if (!k.r || k.r.near) k.r = { ...r, a: k.w.y };
      k.dead = k.r.a === k.w.y;
    }
    // 비켜 간 자리에서도 길이 없으면 다시 내려선다. 바닥이 멀면 뒷걸음으로 내려간다(sink)
    if (k.dead && I.y > .15) {
      k.no = (k.no ?? 0) + dt;
      if (k.no > .35) {
        k.no = 0;
        say(C, '여기는 오를 수 없어요');
        const o = below(C, k, .7);
        if (o) {
          s.bad = [k.w.x, k.w.z];
          down(C, k, o);
        } else k.sink = .9;
      }
    }
    let q = k.v * dt, go = false;
    if (q > 0 && k.w.y + q >= k.r.a) {
      q = Math.max(0, k.r.a - k.w.y);
      go = !k.dead && !(k.r.side && !k.sided);
    }
    k.w.y += q;
    k.u += q;
    k.idle = Math.abs(k.v) + Math.abs(k.sv) < .12 && !up && !side ? (k.idle ?? 0) + dt : 0;
    // 내려오다 바닥에 닿았거나, 바닥 가까이에서 멈췄으면 내려선다
    if ((q < 0 && !(k.idle > 0)) || k.idle > .3) {
      const o = below(C, k, q < 0 && !k.idle ? .32 : .55, q < 0);
      if (o) down(C, k, o);
      else if (k.idle) k.idle = -2;
    }
    // 몸은 발이 닿은 돌에 붙인다. 배 밑에 튀어나온 돌이 있으면 그만큼 뜬다
    const F = (o, z = 0) => {
        const a = wall(k.u + o, k.s + z);
        return a === null ? null : clamp(a, k.off - .22, k.off + .22);
      },
      top = (...l) => {
        const a = l.filter(v => v !== null);
        return a.length ? Math.max(...a) : null;
      },
      a = top(F(.157, .046), F(.157, -.046)), b = top(F(-.138, .05), F(-.138, -.05)),
      m = top(F(0), F(.1), F(-.07), k.v > 0 ? F(.22) : null), hi = a ?? b ?? m ?? k.off, lo = b ?? a ?? m ?? k.off;
    k.off = damp(k.off, Math.max((hi + lo) / 2, (m ?? -9) - .055), dt, .07);
    k.hf = damp(k.hf, clamp((hi - lo) / 2, -.09, .09), dt, .07);
    p.copy(k.w).addScaledVector(n, k.off);
    R.quaternion.copy(QB);
    k.at.set(k.u, k.off, k.s);
    Object.assign(pose, {
      air: false, vy: 0, speed: Math.hypot(k.v, k.sv), slant: Math.abs(k.sv) + Math.abs(k.v) > .05 ? Math.atan2(k.sv, k.v) : 0, hf: k.hf,
      hb: -k.hf,
    });
    foot = wall;
    if (go) {
      k.t = 0;
      if (k.r.next) {
        k.ph = 'swing';
        const q = k.r.next, A = q.pts[0];
        A.copy(k.w).addScaledVector(n, k.off);
        q.pts[1].copy(A).addScaledVector(n, .4);
        track(q.pts, q.pts.low ?? 0);
        k.T = .36 + .17 * q.pts.len;
        k.was = p.clone();
        k.turn = Math.abs(wrap(Math.atan2(q.n.z, -q.n.x) - C.cam.yaw)) > 1.2;
      } else if (k.r.flat) {
        k.ph = 'over';
        k.r.lip.set(k.w.x + n.x * k.r.e, k.r.lip.y, k.w.z + n.z * k.r.e);
        k.o0 = k.off - k.r.e;
      } else {
        k.ph = 'leap';
        k.T = .3 + .15 * k.r.e;
        k.w.addScaledVector(n, 0);
      }
    }
  } else if (k.ph === 'down') {
    // 벽에서 바닥으로 내려선다
    const t = Math.min(1, k.t / (.3 + .25 * (k.p0.y - k.to.y))), e = t * t * (3 - 2 * t);
    p.lerpVectors(k.p0, k.to, e).addScaledVector(n, Math.sin(Math.PI * e) * .03);
    R.quaternion.copy(k.q0).slerp(QA.setFromAxisAngle(Y, face), e);
    pose.wall = 1 - e;
    for (const [i, q] of PAWS.entries()) {
      const u = i < 2 ? step01(.3 + i * .14, .86 + i * .14, t) : step01((i - 2) * .12, .5 + (i - 2) * .12, t);
      H[q].lerpVectors(k.f0[q], k.f1[q], u).addScaledVector(n, Math.sin(Math.PI * u) * .05);
    }
    pose.hold = H;
    if (t >= 1) {
      p.copy(k.to);
      letGo(C, s, { late: .3 });
      Object.assign(pose, { air: false });
      foot = null;
    }
  } else if (k.ph === 'swing') {
    // 벽을 차고 기둥 사이로 나가, 기둥을 감고 돌아 바깥쪽에 붙는다
    const q = r.next, t = Math.min(1, k.t / k.T), e = mix(t, t * t * (3 - 2 * t), .35), t1 = Math.min(1, e + .12 / q.pts.len);
    swing(q.pts, e, p);
    swing(q.pts, t1, W2).sub(p);
    if (W2.lengthSq() < 1e-6) W2.copy(q.n).negate();
    const a = Math.atan2(-W2.z, W2.x);
    k.fa = k.fa === undefined ? a : k.fa + wrap(a - k.fa) * Math.min(1, dt * 16);
    const run = q.pts.low !== null && p.y < q.pts.low + .02, tilt = run ? 0 : q.pts.low === null ? mix(.45, -.1, e) : e < .5 ? -.35 : .5;
    W1.set(Math.cos(k.fa) * Math.cos(tilt), Math.sin(tilt), -Math.sin(k.fa) * Math.cos(tilt));
    W2.set(-Math.cos(k.fa) * Math.sin(tilt), Math.cos(tilt), Math.sin(k.fa) * Math.sin(tilt));
    basis(R.quaternion, W1, W2);
    const d = e * q.pts.len, l = q.pts.len - d;
    if (d < 1) R.quaternion.slerp(QB, 1 - step01(0, 1, d));
    if (l < 1) R.quaternion.slerp(basis(QB, Y, q.n), 1 - step01(0, 1, l));
    pose.vy = q.pts.low === null ? mix(1.6, -.6, t) : e < .5 ? -1 : 1.4;
    if (run) {
      Object.assign(pose, { frame: 0, wall: 0, air: false, at: p, yaw: k.fa, speed: 3.6 });
      foot = (x, z, y) => q.pts.low;
    }
    C.yaw = k.fa;
    if (k.turn) C.cam.yaw += clamp(wrap(Math.atan2(q.n.z, -q.n.x) - C.cam.yaw) * 4.5, -4, 4) * dt;
    if (t >= 1) {
      k.n = q.n;
      k.w.copy(q.w);
      k.r = q.r;
      k.ph = 'up';
      k.t = .3;
      k.u = k.off = k.hf = k.sv = k.s = 0;
      k.v = .6;
      k.sided = k.moved = k.dead = false;
      k.id = C.nth = (C.nth ?? 0) + 1;
    }
  } else if (k.ph === 'leap') {
    const t = Math.min(1, k.t / k.T), e = clamp((t - .12) / .88, 0, 1), m = mix(e, Math.sin((e * Math.PI) / 2), .6);
    hop(r, k.w, n, m, p);
    p.addScaledVector(n, k.off * (1 - m));
    if (t < .12) p.y -= Math.sin((t / .12) * Math.PI) * .02;
    W1.copy(Y)
      .addScaledVector(n, .38 * Math.sin(e * Math.PI))
      .normalize();
    W2.set(n.z, 0, -n.x).cross(W1);
    basis(R.quaternion, W1, W2);
    pose.vy = 1.7 - e;
    if (t >= 1) {
      k.ph = 'over';
      k.t = 0;
    }
  } else {
    // 앞발로 모서리를 붙들고 몸을 끌어올려 넘는다
    const t = Math.min(1, k.t / .62), L = r.lip, a = step01(.22, .86, t) * (Math.PI / 2 - r.slope),
      d = mix(-(k.d0 ??= clamp(L.y - y0, .04, .36)), r.in ?? .24, step01(.02, .96, t));
    W1.set(-n.x * Math.sin(a), Math.cos(a), -n.z * Math.sin(a));
    W2.set(n.x * Math.cos(a), Math.sin(a), n.z * Math.cos(a));
    p.copy(L)
      .addScaledVector(W2, mix(r.flat ? 0 : .05, .015, step01(0, .4, t)) + Math.sin(Math.PI * t) * .055)
      .addScaledVector(W1, d);
    if (k.o0) p.addScaledVector(n, k.o0 * (1 - step01(0, .45, t)));
    basis(R.quaternion, W1, W2);
    pose.vy = mix(1.4, -1.2, step01(.08, .45, t));
    pose.hold = {};
    k.f0 = k.of ??= paws(C);
    // 뒷발은 벽을 끝까지 밀고, 떨어지면 몸 밑으로 끌어온다
    if (r.flat) {
      for (const q of ['hL', 'hR']) {
        if (!k.f0[q]) continue;
        W3.copy(p).addScaledVector(W1, -.13).addScaledVector(W2, .19);
        if (t > .5 || W3.distanceTo(k.f0[q]) > .25) k.f0[q] = null;
        else pose.hold[q] = k.f0[q];
      }
    }
    if (t < .82) {
      const i = mix(.03, .12, step01(.45, .6, t));
      for (const [q, z] of [['fL', .034], ['fR', -.034]]) {
        const o = H[q].set(L.x - n.x * i + n.z * z, 0, L.z - n.z * i - n.x * z), g = S.floor(o.x, L.y + .35, o.z, .8);
        o.y = Math.max(L.y - .03, g > -1e8 ? g : L.y);
        if (t < .22) o.lerp(k.f0[q], 1 - step01(0, .22, t)).addScaledVector(n, Math.sin(Math.PI * step01(0, .22, t)) * .03);
        pose.hold[q] = o;
      }
    }
    if (t >= 1) {
      const g = S.floor(p.x, p.y + .3, p.z, .8), m = Math.tan(r.slope) * .117;
      if (g > -1e8) p.y = g;
      letGo(C, s, { firm: g > -1e8, air: !(g > -1e8), vy: 0, speed: r.in < .2 ? 0 : .3, late: .5, hf: m, hb: -m, edge: -.6 });
      C.topped = (C.topped ?? 0) + 1;
      C.safe.push(p.clone());
      if (C.safe.length > 12) C.safe.shift();
      Object.assign(pose, { air: false, vy: 0, hf: m, hb: -m });
      foot = null;
    }
  }
  C.vel.set(0, dt > 0 ? (p.y - y0) / dt : 0, 0);
  R.position.copy(p);
  R.updateMatrixWorld(true);
  const f = pose.foot;
  if (foot) pose.foot = foot;
  C.body.pose(dt, pose);
  pose.foot = f;
}
