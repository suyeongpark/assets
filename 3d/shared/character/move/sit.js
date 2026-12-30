// 앉은 새. 나무에서 흔들리고, 땅에서 걷거나 깡충 뛰고, 물에서 헤엄치고, 날아오른다
import { damp, V, Y, clamp, step01, TAU } from '../maths.js';
import { near, scout } from './land.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const L0 = V(), L1 = V(), L3 = V();

// 걷는 새의 크기: 걷고 달리는 빠르기, 그것에 이르는 시간, 앞을 보는 거리(걷기, 달리기), 부딪히는 공(반지름, 높이), 오르고 내릴 수 있는 턱   모두
//   갈매기에 맞춘 값이고, KIND.walk에 다른 것만 적는다
export const STRUT = { pace: [.5, 1], ease: .12, reach: [.17, .32], room: [.1, .17], step: [.24, .3] };

// 앉아 있을 때. 나무에서는 가지와 함께 흔들리고, 땅과 바위에서는 깡충 뛰어 옮겨 다닌다
export function sit(C, I, dt) {
  const s = C.S, K = C.K, W = C.legs, G = C.gait, p = C.pos, S = C.solid, tree = s.spot;
  if (K.dash && !tree && !s.swim && !s.dash && (I.tap || I.up)) s.dash = K.dash;
  const run = I.run || s.dash > 0, fwd = I.y > .3 || s.dash > 0;
  C.high = 0;
  C.vel.set(0, 0, 0);
  s.speed = 0;
  s.vy = 0;
  s.brake = 0;
  s.bank = damp(s.bank, 0, dt, .1);
  s.turn = damp(s.turn, -I.x * 2.2, dt, .12);
  C.yaw += s.turn * dt;
  s.rest = Math.max(0, (s.rest ?? 0) - dt);
  let g = p.y, up = 0;
  const fly = v => {
    s.perch = false;
    s.wait = 1.1;
    s.vy = v;
    s.speed = Math.max(3.2, s.dash ? s.go : 0);
    s.dash = 0;
    s.flap = 1.25;
    s.jump = null;
    s.q = s.idle = 0;
    s.dip = s.lift = 0;
    s.goal = null;
    if (tree) {
      C.bird.perch.push(tree, -Math.cos(C.yaw) * .5, Math.sin(C.yaw) * .5);
      s.spot = null;
    }
    s.swim = false;
    s.feet = null;
    s.go = 0;
  };
  // 배가 다가오거나 파도가 덮치려 하면 스스로 날아오른다
  if (
    (!s.dash && (I.tap || I.up)) ||
    (s.dash && (s.dash -= dt) <= 0) ||
    (tree && fwd) ||
    near(C, p.x, p.y, p.z, s.swim ? 12 : 3) ||
    (!s.swim && C.bird.flee?.(p.x, p.y, p.z))
  )
    return fly(3.4);
  if (tree) {
    C.bird.perch.at(tree, p);
    s.tilt = damp(s.tilt ?? 0, 0, dt, .1);
    if (!I.down) s.hold = false;
    if (I.down && !s.hold) {
      s.q = (s.q ?? 0) + dt;
      s.scan = (s.scan ?? 0) - dt;
      if (s.q > .12 && s.rest <= 0 && s.scan < 0) {
        s.scan = .3;
        const L = scout(C, true, true);
        if (L) {
          fly(2);
          s.land = L;
          s.speed = .6;
        }
      }
    } else s.q = 0;
  } else if (s.swim) {
    // 물에 떠서 헤엄친다. 물결을 따라 오르내리고 기운다
    const v = (s.go = damp(s.go ?? 0, fwd ? (I.run ? 1.1 : .6) : 0, dt, .35)), c = Math.cos(C.yaw), k = -Math.sin(C.yaw), w = S.water;
    g = w(p.x, p.z);
    // 낮은 바위에 닿으면 올라선다
    if (v > .02) {
      const f = S.floor(p.x + c * .3, p.y + .4, p.z + k * .3, 3), land = !S.wet && f > g - .05;
      if (land && f < g + .38 && S.hit.n.y > .7) {
        if (fwd) s.jump = { a: p.clone(), b: V(p.x + c * .3, f, p.z + k * .3), t: 0, T: .24, h: .06 + Math.max(0, f - g) * .6 };
      } else if (land || S.push(L0.set(p.x + c * .2, g + .16, p.z + k * .2), .16) > .004) {
        s.go = 0;
        s.stuck = (s.stuck ?? 0) + dt;
        if (fwd && s.stuck > .8) {
          s.stuck = 0;
          return fly(3.4);
        }
      } else {
        p.x += c * v * dt;
        p.z += k * v * dt;
        s.stuck = 0;
      }
    }
    g = w(p.x, p.z);
    p.y = damp(p.y, g, dt, .03);
    const a = (w(p.x + c * .3, p.z + k * .3) - w(p.x - c * .3, p.z - k * .3)) / .6,
      b = (w(p.x - k * .3, p.z + c * .3) - w(p.x + k * .3, p.z - c * .3)) / .6;
    s.tilt = damp(s.tilt ?? 0, Math.atan(a) * .8, dt, .15);
    s.bank = damp(s.bank, Math.atan(b) * -.7 - s.turn * .05, dt, .15);
    // 물이 빠져 바닥이나 바위가 드러나면 선다. 가파르면 날아오른다
    if (s.jump) {
      s.swim = false;
      s.lift = 0;
    } else {
      const f = S.floor(p.x, p.y + .32, p.z, .6);
      if (!S.wet && f > g + .03) {
        if (S.hit.n.y < .6) return fly(3.4);
        s.swim = false;
      }
    }
  } else if (s.jump) {
    // 뛰는 동안
    const j = s.jump;
    j.t = Math.min(1, j.t + dt / j.T);
    p.lerpVectors(j.a, j.b, j.t);
    up = 4 * j.h * j.t * (1 - j.t);
    p.y += up;
    C.high = up;
    if (j.t >= 1) {
      s.jump = null;
      s.swim = !!j.wet;
      s.rest = I.run ? .05 : .09;
      s.dip = -.01;
    }
  } else {
    const lid = up => {
      const h = S.ray(L3.set(p.x, p.y + .13, p.z), Y, up, false);
      return h ? Math.min(up, .12 + h.d) : up;
    };
    g = S.floor(p.x, p.y + lid(.25), p.z, 3);
    const n = S.hit.n.clone(), wet = S.wet;
    // 발밑만 비었으면 바위 틈이다. 빠지지 않는다
    if (
      g < p.y - .04 &&
      [[.07, 0], [-.07, 0], [0, .07], [0, -.07]].filter(([a, b]) => S.floor(p.x + a, p.y + .1, p.z + b, 1) > p.y - .04).length > 2
    )
      g = p.y;
    if (g > -1e9 && Math.abs(g - p.y) < (wet && K.float ? .12 : .4)) p.y = damp(p.y, g, dt, .05);
    s.tilt = damp(s.tilt ?? 0, g > -1e9 ? clamp(Math.atan2(-(n.x * Math.cos(C.yaw) - n.z * Math.sin(C.yaw)), n.y), -.6, .6) : 0, dt, .1);
    if (K.float && S.water?.(p.x, p.z) > p.y + .3) {
      s.swim = true;
      return;
    }
    if (wet && !K.float) return fly(3.4);      // 물이 갑자기 차오르면 뜬다. 뜨지 못하는 새는 날아오른다
    if (K.walk) s.go = damp(s.go ?? 0, fwd ? W.pace[run ? 1 : 0] : 0, dt, W.ease);
    if (wet && K.float && g !== p.y && g > p.y - .5) {
      // 물결이 발밑까지 들어왔다. 물가의 턱이면 바위를 비켜 물 쪽으로 뛰어내린다
      if (g > p.y - .12) s.swim = true;
      else
        for (const a of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.14]) {
          const x = p.x + Math.cos(C.yaw + a) * .32, z = p.z - Math.sin(C.yaw + a) * .32, y = S.floor(x, p.y + .2, z, 2);
          if (!S.wet || y > p.y - .1 || S.push(L0.set(x, y + .16, z), .15) > .004) continue;
          s.jump = { a: p.clone(), b: V(x, y, z), t: 0, T: .24, h: .05, wet: true };
          return;
        }
    }
    if (fwd && s.rest <= 0) {
      const l = W.reach[run ? 1 : 0], [rr, rh] = W.room;
      let to = null;
      for (const a of [0, .5, -.5, 1, -1]) {
        const c = Math.cos(C.yaw + a), k = -Math.sin(C.yaw + a), x = p.x + c * l, z = p.z + k * l, y = S.floor(x, p.y + .38, z, 40);
        if (
          y > p.y + W.step[0] ||
          S.hit.shut ||
          (S.wet && !K.float) ||
          C.ban?.(x, z, y) ||
          S.push(L0.set(x, Math.max(y, p.y) + rh, z), rr) > .004 ||
          S.push(L0.set(x, y + rh, z), rr) > .004 ||
          S.ray(L0.set(p.x, p.y + .16, p.z), L1.set(c, .25, k).normalize(), l + .12, true)
        )
          continue;
        if (S.wet && K.float && y > p.y - .45 && !a) {
          s.jump = { a: p.clone(), b: V(x, y, z), t: 0, T: .22, h: .03, wet: true };
          return;
        }
        // 가장자리에서는 날아오른다
        if (y < p.y - W.step[1]) {
          if (a) continue;
          s.stuck = 0;
          fly(1.6);
          return;
        }
        to = V(x, y, z);
        if (a) C.yaw += a * .5;
        break;
      }
      if (to && K.walk) {
        if (dt > 0) {
          const e = Math.min(1, (s.go * dt) / l);
          p.x += (to.x - p.x) * e;
          p.z += (to.z - p.z) * e;
          const q = S.floor(p.x, p.y + Math.max(lid(.38), to.y > p.y + .04 ? to.y - p.y + .06 : 0), p.z, 3);
          if (q > p.y - .12) p.y = Math.max(damp(p.y, q, dt, .04), q - .11);
        }
        s.stuck = 0;
      } else if (to) {
        s.jump = { a: p.clone(), b: to, t: 0, T: I.run ? .2 : .17, h: .03 + Math.max(0, to.y - p.y) * .6 + (I.run ? .015 : 0) };
        s.stuck = 0;
      } else {
        // 막힌 데서 계속 밀면 날아오른다
        s.stuck = (s.stuck ?? 0) + dt;
        if (s.stuck > (s.dash ? .06 : .5)) {
          s.stuck = 0;
          return fly(3.4);
        }
      }
    }
  }
  if (K.walk) {
    // 두 발을 번갈아 딛는다. 디딘 발은 몸이 나아간 만큼 뒤로 간다
    const v = s.swim || s.jump ? 0 : (s.go ?? 0), m = step01(.02, .2, v);
    s.step = ((s.step ?? 0) + (v * dt) / (G ? G.stride(v) : .15)) % 1;
    s.feet =
      m > 0
        ? G
          ? G.feet(s.step, v)
          : [0, .5].map(o => {
              const u = (s.step + o) % 1, a = .045 * m;
              return u < .6
                ? [a - (2 * a * u) / .6, 0]
                : [-a + 2 * a * step01(.6, 1, u), Math.sin(((u - .6) / .4) * Math.PI) * .024 * m];
            })
        : null;
  }
  s.dip = damp(
    s.dip ?? 0,
    s.swim
      ? K.float - K.high
      : s.jump
        ? .012
        : G
          ? 0
          : K.walk
            ? Math.abs(Math.sin((s.step ?? 0) * TAU)) * .006 * step01(.02, .2, s.go ?? 0)
            : s.rest > 0 && fwd
              ? -.012
              : 0,
    dt,
    s.swim ? .1 : .05,
  );
  s.lift = s.swim ? 0 : up;
  s.pitch = damp(
    s.pitch ?? .3,
    s.swim ? .06 + (s.tilt ?? 0) : .34 - .12 * step01(.05, .5, s.go ?? 0) + (s.tilt ?? 0) * .75 + (s.jump ? -.1 : 0),
    dt,
    s.jump ? .06 : .12,
  );
  if (!I.down) s.hold = false;
  s.dance = K.dance && I.down && !s.hold && !fwd && !tree && !s.swim;
  s.seen = (s.seen ?? 0) - dt;
  if (s.seen < 0) {
    const r = Math.sin(C.t * 12.9898) * 43758.5453, q = r - Math.floor(r);
    s.lk = [(q - .5) * 2.4, (((q * 7) % 1) - .4) * .5];
    s.seen = .7 + ((q * 13) % 1) * 2.2;
  }
}
