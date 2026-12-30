// 날기. 가만히 두면 활공하며 천천히 가라앉고, 바닥에 가까워지면 날개를 세워 내려앉는다
//   앉아 있을 때는 sit.js, 내려앉는 길은 land.js, 내리꽂기는 stoop.js, 줄 비켜 가기는 wires.js
//   s(C.S)의 것: speed vy turn bank pitch flap brake 몸의 움직임   q 내려가기를 누른 시간   goal 내려앉을 자리   land 내려앉는 길   perch 앉았는지
//     gap hunt past veer 먼 빈터를 찾아가기   out jam side 막힌 데서 빠져나가기   mate row 무리에 끼기   under 잎 밑에 있는지
import * as THREE from 'three';
import { Y, damp, mix, step01, clamp, wrap, TAU, V } from '../maths.js';
import { open, alight, scout, sign } from './land.js';
import { sit } from './sit.js';
import { stoop } from './stoop.js';
import { skirt } from './wires.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const EU = new THREE.Euler(0, 0, 0, 'YZX'), L0 = V(), L1 = V(), N1 = V(), T1 = V(), T2 = V(), T3 = V();

export function fly(C, I, dt) {
  const s = C.S, K = C.K, p = C.pos, v = C.vel, solid = C.solid, L = C.limit;
  s.speed ??= 0;
  s.bank ??= 0;
  s.turn ??= 0;
  s.vy ??= 0;
  s.wait = Math.max(0, (s.wait ?? 0) - dt);
  s.air ??= s.perch ? 0 : 1;
  const pose = (C.P ??= {});
  s.wide = (s.wide ?? 0) - dt;
  if (s.under && !s.land && s.wide < 0) {
    s.wide = .15;
    if (!s.perch && open(C, p)) s.under = false;
  }
  solid.under = !!s.under;      // 잎 밑에 있는 동안에는 잎에 부딪히지 않는다
  if (s.land && !alight(C, I, dt)) s.land = null;
  if (s.land || s.perch) s.r = .08;
  if (s.land || s.perch) C.over = false;
  if (s.land) C.high = s.land.high;
  else if (s.perch) sit(C, I, dt);
  else {
    // 앞으로 내다보고 벽을 피한다
    const hover = I.y < -.3 && !I.down, fast = I.run && !I.down;
    T1.set(Math.cos(C.yaw), 0, -Math.sin(C.yaw));
    const low = solid.floor(p.x, p.y + .1, p.z, 40, true);
    C.high = low > -1e9 ? p.y - low : 99;
    const drop = Math.min(C.high, C.bird.perch?.peak?.(p.x, p.y, p.z) ?? 99);
    C.over = low > -1e9 && !!(solid.hit.shut || (solid.hit.ball && solid.bar?.(p.x, p.z)));
    const n = N1.copy(solid.hit.n), pool = solid.wet && !K.float,
      leafy = solid.hit.ball || C.over || pool || (!!K.wary && low > -1e9 && (C.over = !!C.ban?.(p.x, p.z, low))),
      diving = K.stoop ? stoop(C, I, dt) : false;
    let settle = false;
    if (!diving) {
      // 내려가기를 누르고 있거나, 아무것도 누르지 않고 숲 위에 낮게 떠 있으면 내려앉을 자리를 찾는다. 찻길 덮개 위에서 못 찾으면 길 밖으로 비스듬히
      //   빠진다(veer)
      s.q = I.down && I.y < .4 && !fast ? (s.q ?? 0) + dt : 0;
      s.idle = I.x || I.y || I.up || I.down || fast ? 0 : (s.idle ?? 0) + dt;
      const down = s.q > .25 && (s.wait <= 0 || C.high > 39);
      let H = C.high;
      if (down && H > 39) {
        const f = (x, z) => solid.floor(x, p.y + .1, z, 3000), k = s.speed * .8;
        H = p.y - Math.max(f(p.x, p.z), f(p.x + T1.x * k, p.z + T1.z * k));
        if (H > 1e8) H = 99;
      }
      s.vain = down && !s.goal && drop < 22 ? (s.vain ?? 0) + dt : 0;
      if (down && (H > 22 || C.over || pool || s.vain > 1.5)) s.veer = haven(C, H);
      else {
        s.veer = 0;
        s.gap = s.hunt = null;
        if (!down) s.past = null;
      }
      if (s.wait <= 0 && ((s.q > .25 && drop < 22) || (s.idle > 1.5 && leafy && C.high < 4))) {
        s.scan = (s.scan ?? 0) - dt;
        if (s.scan < 0) {
          s.scan = .22;
          const L = scout(C, false, s.speed < 13 && drop < 12);
          s.goal = L;
          if (L?.T) {
            s.land = L;
            s.speed = Math.max(s.speed, .5);
          }
        }
      } else s.goal = null;
      // 바로 위에 바위가 튀어나온 데에는 내려앉지 않는다
      settle =
        s.wait <= 0 &&
        !I.up &&
        I.y < .4 &&
        C.high < 3.2 &&
        n.y > .74 &&
        !leafy &&
        !solid.ray(T3.set(p.x, p.y + .05, p.z), Y, .7, false);
      // 곁을 나는 무리의 빈자리에 낀다. 다른 키를 누르면 바로 풀리고, 2초 동안은 다시 끌리지 않는다
      s.loose = Math.abs(I.x) > .15 || I.y < -.1 || I.up || I.down || I.run ? 2 : Math.max(0, (s.loose ?? 0) - dt);
      const row = (s.mate = C.bird.join && !settle && s.loose <= 0 ? C.bird.join(p, C.yaw) : null);
      s.row = row ? damp(s.row ?? 0, 1, dt, .9) : 0;
      if (row) T3.set(row.x, row.y, row.z).sub(p);
      let go = hover
        ? 1.2
        : fast
          ? C.bird.swift
            ? mix(27, C.bird.swift, step01(30, 99, C.high))
            : 27
          : I.y > .2
            ? 15
            : s.gap
              ? clamp(Math.hypot(s.gap.x - p.x, s.gap.z - p.z) / (1.6 + sink(H)), 5, 36)
              : 10 - 4 * step01(1.5, 4, s.q);
      if (settle && !hover) go = mix(1.6, go * .6, step01(.5, 3.2, C.high));
      if (row) {
        go = mix(go, Math.hypot(row.vx, row.vz) + clamp(T3.dot(T1) * .6, -4, 5), s.row);
        row.up = clamp(row.vy + T3.y * .8, -2.5, 2.5);
        row.yaw = Math.atan2(-(row.vz + clamp(T3.z * .7, -5, 5)), row.vx + clamp(T3.x * .7, -5, 5));
      }
      s.speed = damp(
        s.speed,
        go,
        dt,
        go > s.speed ? (s.gap ? .5 : .9) : settle || hover ? .42 : I.down ? (s.speed > 13 ? .5 : 1.1) : s.speed > 18 ? 3.2 : 1.6,
      );
      let up = I.up ? (fast ? 9 : 6) : I.down ? (down ? -falls(H) : -8) : hover ? 0 : I.y > .2 ? 0 : -.75;
      if (settle && !hover) up = -clamp(C.high * .9, .55, 1.6);
      else if (!I.up && (I.y > .2 || leafy) && C.high < 1.6) up = (1.6 - C.high) * 3;
      if (pool) up = Math.max(up, (1.4 - C.high) * 1.6);      // 뜨지 못하는 새는 물에 닿지 않는다
      if (row) up = mix(up, row.up, s.row);
      const far = 1.4 + s.speed * .95;
      T2.copy(T1).multiplyScalar(Math.max(s.speed, 1)).setY(s.vy).normalize();
      let dodge = 0;
      const h = settle ? null : solid.ray(p, T2, far, true);
      if (h) {
        const k = (1 - h.d / far) ** 1.5;
        let a = far, b = far;
        for (const q of [-.55, .55]) {
          T3.copy(T2).applyAxisAngle(Y, q);
          const r = solid.ray(p, T3, far, true);
          if (r) q < 0 ? (a = r.d) : (b = r.d);
        }
        s.side = Math.abs(a - b) > .4 ? (b > a ? 1 : -1) : s.side || 1;
        dodge = s.side * k * 2.6;
        up = Math.max(up, k * 7);
        s.speed = damp(s.speed, Math.min(s.speed, 9), dt, .5 / Math.max(.05, k));
      }
      // 바깥으로 나가면 안쪽으로 부드럽게 돌려세운다
      let turn = -I.x * mix(2.1, .95, step01(8, 30, s.speed)) + (s.veer ?? 0) * 1.3;
      if (row) turn = mix(turn, clamp(wrap(row.yaw - C.yaw) * 1.5, -.8, .8), s.row);
      const slip = solid.wires && !settle ? skirt(C, turn, dt) : null;
      if (slip) {
        turn = mix(turn, slip.turn, slip.k);
        up += slip.up;
      }
      if (L) {
        const dx = Math.max(L[0] - p.x, 0, p.x - L[1]) * Math.sign(L[0] - p.x > 0 ? 1 : -1),
          dz = Math.max(L[2] - p.z, 0, p.z - L[3]) * Math.sign(L[2] - p.z > 0 ? 1 : -1), o = Math.hypot(dx, dz);
        if (o > 0) {
          const e = wrap(Math.atan2(-dz, dx) - C.yaw), k = Math.min(1, o / 60);
          turn = mix(turn, clamp(e * 1.6, -1.5, 1.5), k);
          if (o > 160) {
            p.x += dx * dt;
            p.z += dz * dt;
          }
        }
        up = Math.min(up, clamp((Math.min(L[4], C.bird.roof?.(p.x, p.z) ?? L[4]) - p.y) / 12, -3, 9));
      }
      if (C.bird.zone) {
        const k = 4 + s.speed * 1.7, q = C.bird.zone(p.x, p.z), z = q ?? C.bird.zone(p.x + T1.x * k, p.z + T1.z * k);
        if (z) {
          const o = Math.hypot(z[0], z[1]);
          turn = mix(turn, clamp(wrap(Math.atan2(-z[1], z[0]) - C.yaw) * 2, -1.7, 1.7), q ? 1 : Math.min(1, o / (k * .35)));
        }
      }
      if ((Math.abs(dodge) > .05 && dodge * turn >= 0) || Math.abs(turn) < .3) turn += dodge;
      s.turn = damp(s.turn, turn, dt, .22);
      C.yaw += s.turn * dt;
      s.vy = damp(s.vy, up, dt, up < s.vy ? .55 : s.vy < -9 && down ? .09 : pool ? .13 : .38);
      s.rush = damp(s.rush ?? 0, down && !settle ? step01(12, 30, -s.vy) : 0, dt, .25);
    }
    if (s.out) {
      const o = s.out;
      C.yaw += clamp(wrap(o.yaw - C.yaw), -4 * dt, 4 * dt);
      s.turn = 0;
      s.speed = damp(s.speed, 3, dt, .15);
      s.vy = damp(s.vy, o.up * 3, dt, .12);
      if ((o.t -= dt) < 0) s.out = null;
    }
    v.set(Math.cos(C.yaw) * s.speed, s.vy, -Math.sin(C.yaw) * s.speed);
    {
      const e = C.bird.zone?.(p.x, p.z);
      if (e && Math.hypot(e[0], e[1]) > 25) {
        v.x += e[0];
        v.z += e[1];
      }
    }
    // 빠를 때는 한 화면을 여러 번으로 나누어 움직여 얇은 것도 지나치지 않는다
    const r = (s.r = Math.min(settle ? mix(.08, K.r, step01(.2, 1.2, C.high)) : K.r, (s.r ?? K.r) + dt * 1.2, s.out ? .26 : 9)),
      m = Math.ceil((v.length() * dt) / Math.min(.12, r * .7)) || 1, x0 = p.x, y0 = p.y, z0 = p.z;
    for (let i = 0; i < m; i++) {
      p.addScaledVector(v, dt / m);
      T3.copy(p);
      T3.y += K.high;
      const e = solid.push(T3, r, N1);
      if (e > 1e-5) {
        p.copy(T3);
        p.y -= K.high;
        const d = v.dot(N1);
        if (d < 0) v.addScaledVector(N1, -d);
        s.bump = .3;
        s.stoop = null;
      }
      const g = solid.ground?.(p.x, p.z);
      if (g !== undefined && p.y < g + .02) {
        const f = solid.floor(p.x, solid.water?.(p.x, p.z) >= g ? Math.max(p.y + .3, g - .4) : g + 1, p.z, 3);
        if (p.y < f + .02) {
          p.y = f + .02;
          if (v.y < 0) v.y = 0;
        }
      }
    }
    if ((s.bump = Math.max(0, (s.bump ?? 0) - dt)) > 0 && dt > 0) {
      const w = Math.hypot(p.x - x0, p.z - z0) / dt;
      if (w > .8) {
        const a = wrap(Math.atan2(z0 - p.z, p.x - x0) - C.yaw);
        C.yaw += clamp(a, -2.6 * dt, 2.6 * dt);
        s.jam = Math.max(0, (s.jam ?? 0) - dt);
      } else {
        s.turn += (s.side ?? 1) * 3 * dt;
        if ((s.jam = (s.jam ?? 0) + dt) > .5 && !s.out) {
          s.jam = 0;
          s.out = wayOut(C);
        }
      }
      s.speed = damp(s.speed, Math.max(2.5, w), dt, .25);
      s.vy = damp(s.vy, (p.y - y0) / dt, dt, .2);
    }
    if (settle) {
      const g = solid.floor(p.x, p.y + .2, p.z, 2);
      if (g > -1e9 && p.y - g < .16 && solid.hit.n.y > .74 && !solid.hit.shut && (!solid.wet || K.float)) {
        s.perch = true;
        s.swim = solid.wet;
        s.hold = I.down;
        s.seen = 1;
        s.spot = null;
      }
    }
    if (!s.stoop) {
      const a = Math.atan((s.speed * -s.turn) / 9.8);
      s.bank = damp(s.bank, clamp(a, -1.05, 1.05), dt, .16);
      s.brake = damp(s.brake ?? 0, hover ? .75 : settle ? step01(3.2, .7, C.high) : s.rush * .5, dt, .2);
      s.pitch = damp(
        s.pitch ?? 0,
        mix(clamp(Math.atan2(s.vy, Math.max(s.speed, 3)) * (s.vy < 0 ? .5 : .8), -.95, .7), .62, s.brake),
        dt,
        .18,
      );
      // 날갯짓: 오를 때, 앞으로 갈 때, 멈춰 날 때. 활공하다가도 가끔 몇 번 친다
      const cruise = I.y > .2 && !I.down ? (Math.sin(C.t * 1.1) + .35 * Math.sin(C.t * 2.7) > -.25 ? .75 : 0) : 0;
      s.flap = damp(
        s.flap ?? 0,
        I.up
          ? 1.1
          : hover
            ? .62
            : settle
              ? .7 * step01(2.4, .6, C.high)
              : s.mate || s.vy > 1.2
                ? .8
                : I.down
                  ? 0
                  : fast
                    ? .95
                    : Math.max(cruise, s.wait > 0 ? 1.1 : 0),
        dt,
        .14,
      );
    }
  }
  s.air = damp(s.air, s.perch ? 0 : 1, dt, .1);
  pose.air = s.perch ? 0 : 1;
  pose.speed = s.speed;
  pose.flap = s.perch ? (s.dash ? 1 : 0) : s.flap;
  pose.open = s.dash ? 1 : 0;
  pose.dance = s.perch && s.dance ? 1 : 0;
  pose.sync = !s.perch && s.mate && s.row > .3 ? s.mate.beat : undefined;
  pose.bank = s.bank;
  pose.brake = s.perch ? 0 : s.brake;
  pose.low = C.high < 2.4 || (s.rush > .2 && !s.land) ? 1 : 0;
  pose.dive = s.perch ? 0 : clamp((-s.vy - 5) / 14, 0, 1);
  pose.tuck = s.tuck = damp(s.tuck ?? 0, s.stoop && !s.stoop.out && s.stoop.t > .16 ? 1 : 0, dt, s.stoop?.out === false ? .11 : .15);
  pose.level = -s.pitch * (s.perch ? .75 : mix(.8, .25, s.tuck));
  pose.look = s.perch ? (s.lk ?? [0, 0]) : [clamp(s.turn * .28, -.5, .5), -.08];
  const q = s.pitch;
  pose.legA = [.3 - q * .9, -.62, .32 - q * .1];
  pose.stand = s.perch
    ? { h: K.high + (s.swim ? 0 : (s.dip ?? 0)), q, tilt: s.tilt ?? 0, up: s.lift ?? 0, walk: s.feet, step: s.step, go: s.go }
    : null;
  if (C.bird.perch) {
    C.bird.perch.hold(s.spot ?? s.land?.tree ?? s.goal?.tree, dt);
  }
  sign(C, s.land ?? s.goal, dt);
  C.body.pose(dt, pose);
  C.body.root.quaternion.setFromEuler(EU.set(s.bank, C.yaw, q, 'YZX'));
}

// 내려앉을 만한 빈터를 560m 안에서 찾는다. 높은 데서 내려갈 때, 앉지 못하는 곳(갈대밭, 숲, 찻길 덮개, 뜨지 못하는 새의 물) 위일 때, 한참 못 앉을 때
//   쓴다. 한 화면에 세 곳씩 보고, 고르면 끝까지 그리로 간다. 가 보아도 못 앉은 곳은 다시 고르지 않는다
const RINGS = [];
for (const d of [0, 20, 40, 70, 110, 160, 220, 300, 420, 560])
  for (let i = 0; i < (d ? 12 : 1); i++) RINGS.push([d, (((i + 1) >> 1) * (i & 1 ? 1 : -1) * TAU) / 12]);

function haven(C, H) {
  const s = C.S, p = C.pos, S = C.solid;
  let g = s.gap;
  if (g && ((H < 22 && Math.hypot(g.x - p.x, g.z - p.z) < 9) || C.t > g.t)) {
    (s.past ??= []).push(g);
    g = s.gap = s.hunt = null;
  }
  if (!g) {
    s.hunt ??= { i: H < 22 ? 1 : 0, x: p.x, z: p.z, yaw: C.yaw };
    const u = s.hunt;
    for (let n = 0; n < 3 && !g; n++) {
      const [d, w] = RINGS[u.i++], a = u.yaw + w, x = u.x + Math.cos(a) * d, z = u.z - Math.sin(a) * d;
      if (u.i >= RINGS.length) {
        s.hunt = null;
        n = 9;
      }
      if (s.past?.some(q => Math.hypot(q.x - x, q.z - z) < 25)) continue;
      let y0;
      if (
        [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].some(([u, v]) => {
          const y = S.floor(x + u, p.y + 20, z + v, 3000);
          y0 ??= y;
          return y < -1e8 || Math.abs(y - y0) > 3.5 || S.hit.shut || S.hit.n.y < .87 || (S.wet && !C.K.float) || C.ban?.(x + u, z + v, y);
        }) ||
        S.round?.(x, z, 30).some(b => b[6] && b[3] > 1 && Math.hypot(b[0] - x, b[2] - z) < 32 + b[3])
      )
        continue;
      if (H > 22) {
        const l = L1.set(x, y0 + 14, z)
          .sub(L0.copy(p))
          .length();
        if (l > 1 && S.ray(L0, L1.divideScalar(l), l, false)) continue;
      }
      g = s.gap = { x, y: y0, z, t: C.t + d / 12 + 5 + H / 60 };
    }
  }
  // 빈터의 바로 위에서는 느긋하게 맴돈다
  return g
    ? clamp(wrap(Math.atan2(p.z - g.z, g.x - p.x) - C.yaw), -1.57, 1.57) *
        (H > 22 ? .3 + .7 * step01(10, 40, Math.hypot(g.x - p.x, g.z - p.z)) : 1)
    : 0;
}

// 땅에서 높이 H[m]일 때 내려가는 빠르기. 높을수록 빠르고, 가까워지면 저절로 느려진다. sink는 14m까지 내려가는 데 걸릴 시간
const DROP = 150, falls = H => Math.min(DROP, 8 + Math.max(0, H - 14) * .7),
  sink = H => {
    const v = falls(H);
    return Math.log(v / 8) / .7 + Math.max(0, H - 14 - (DROP - 8) / .7) / DROP;
  };

// 좁은 데에 막혀 0.5초 동안 나아가지 못했을 때 빠져나갈 쪽: 둘레에서 가장 멀리 트인 곳
function wayOut(C) {
  let b = null, d0 = 0;
  T3.copy(C.pos).y += C.K.high;
  for (const e of [0, .5, 1.1, -.5])
    for (let i = 0; i < 12; i++) {
      const a = C.yaw + (i * TAU) / 12, c = Math.cos(e),
        h = C.solid.ray(T3, T1.set(Math.cos(a) * c, Math.sin(e), -Math.sin(a) * c), 14, true),
        d = (h ? h.d : 14) - .05 * Math.min(i, 12 - i);
      if (d > d0) {
        d0 = d;
        b = { yaw: a, up: Math.tan(e), t: 1.3 };
      }
    }
  return b;
}
