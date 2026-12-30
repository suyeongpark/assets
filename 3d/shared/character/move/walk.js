// 걷기. 물리 엔진 없이 중력을 직접 센다. 몸은 공 넷(route.js의 BODY)이고, 앞뒤 발밑의 높이를 따로 재어 계단을 탄다
//   벽 타기는 climb.js, 오를 수 없는 벽을 짚는 것은 paw.js
//   s(C.S)의 것: speed vy turn 몸의 움직임   hf hb 앞뒤 발밑의 높이   lift 몸의 공마다 들어 올린 높이   air 떠 있는지   fell 떨어진 시간
//     shut 벽에 막힌 시간   jam hang twist 끼인 시간   edge 가장자리에서 민 시간   skid 비켜 걷기   climb 벽 타기   paw 벽 짚기
import * as THREE from 'three';
import { V, Y, wrap, mix, clamp, damp, step01 } from '../maths.js';
import { climb, grab } from './climb.js';
import { paw, nope } from './paw.js';
import { BODY } from './route.js';
import { say } from '../panel.js';
import { first } from '../spot.js';
import { UP, walkable } from './stand.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const F1 = V(), N1 = V(), P0 = V(), P1 = V(), P2 = V(), QA = new THREE.Quaternion(), T3 = V(), W1 = V();

const G = 9.8, WAS = BODY.map(() => V()), NOW = BODY.map(() => V()), RIMS = [.2, .4, .6, .8, 1, 1.2, 1.35].flatMap(a => [a, -a]);

export function walk(C, I, dt) {
  const s = C.S, p = C.pos, v = C.vel, solid = C.solid, pose = (C.P ??= {});
  if (s.speed === undefined)
    Object.assign(s, {
      speed: 0, turn: 0, vy: 0, hf: 0, hb: 0, lift: [-1, -1, -1, -1], air: false, wait: 0, sit: false, still: 0, jam: 0, mark: 0, fell: 0,
      lk: [0, 0], seen: 1,
    });
  s.late = Math.max(0, (s.late ?? 0) - dt);
  if (s.climb) return climb(C, I, dt);
  if (s.paw) return paw(C, I, dt);
  pose.land = 0;
  pose.jumped = false;
  pose.ready = 0;
  // 디딜 바닥. 올라설 곳은 위로 몸이 들어갈 만큼 비어 있어야 한다(난간의 가로대를 사다리처럼 밟지 않게)
  const f = (x, z, y = p.y, up = UP) => {
      const g = solid.floor(x, y + up, z, up + 1.6);
      return g > p.y + .05 && solid.ray(P1.set(x, g + .015, z), Y, .22, false) ? -Infinity : g;
    },
    eyes = C.eyes, cy = C.cam.yaw + (eyes ? C.cam.oy : 0);
  // 가고 싶은 쪽과 빠르기
  let mag = Math.min(1, Math.hypot(I.x, I.y)), back = false, err = 0;
  if (mag > .12) {
    s.sit = false;
    s.still = 0;
  } else {
    mag = 0;
    s.still += dt;
  }
  if (I.down && !s.air) s.sit = true;
  if (s.still > 14 && !s.air) s.sit = true;
  if (mag) {
    if (eyes) {
      err = -I.x * 1.1;
      back = I.y < -.3;
      mag = Math.abs(I.y) > .1 ? Math.abs(I.y) : 0;
    } else {
      err = wrap(cy + Math.atan2(-I.x, I.y) - C.yaw);
      if (s.skid) err = skid(C, I, dt, C.yaw + err) ?? err;
    }
  } else s.skid = null;
  const run = I.run && !back, max = back ? -.35 : run ? 3.7 : mix(.35, 1.05, mag);
  const rate = clamp(err * (run ? 6 : 7), -5.5, 5.5);
  s.turn = damp(s.turn, s.air ? rate * .25 : rate, dt, .06);
  C.yaw += s.turn * dt;
  const tight = (s.block ?? 0) > .3;
  // 막다른 구석에서는 뒷걸음치며 돌아선다
  s.block =
    mag && !s.air && Math.abs(err) > .7 && (s.real ?? 1) < .07 && !tight
      ? (s.block ?? 0) + dt
      : tight && Math.abs(err) > .5 && s.block < 1.2
        ? s.block + dt
        : 0;
  let go = tight ? -.38 : mag ? max * (eyes ? 1 : clamp(Math.cos(err) * 1.15, .12, 1)) : 0;
  if (s.wait > 0 || pose.sit > .5) go = 0;
  if (!s.air) s.speed = damp(s.speed, go, dt, Math.abs(go) > Math.abs(s.speed) ? (run ? .28 : .14) : .1);
  else if (s.hop && mag && s.vy > -2.5) s.speed = !s.leap ? 1.25 : p.y > s.leap - .06 || s.vy < 0 ? 1.8 : -.3;
  else if (go > s.speed) s.speed = damp(s.speed, Math.min(go, 1.6), dt, .5);
  if (!go && Math.abs(s.speed) < .02) s.speed = 0;
  // 무릎 높이의 턱에 막히면 스스로 뛰어오른다. 얇은 난간에는 뛰지 않는다
  s.aim = eyes ? C.yaw : C.yaw + err;
  s.shut =
    mag > .3 && !back && !s.air && s.wait <= 0 && Math.abs(err) < .9 && (s.real ?? 1) < (s.bar > 0 ? .38 : .12)
      ? (s.shut ?? 0) + dt
      : s.shut < 0
        ? s.shut + dt
        : Math.max(0, (s.shut ?? 0) - dt);
  let hop = 0;
  if (s.shut > .22) {
    s.shut = -.5;
    const c = Math.cos(s.aim), k = -Math.sin(s.aim),
      top = q => {
        const x = p.x + c * q, z = p.z + k * q, g = solid.floor(x, p.y + .72, z, 1);
        return g > p.y + .2 && !solid.ray(P1.set(x, g + .02, z), Y, .34, false) ? g - p.y : 0;
      },
      a = top(.36), b = top(.5);
    if (a && b && Math.abs(a - b) < .3 && !solid.ray(P1.set(p.x, p.y + .2, p.z), Y, Math.max(a, b) + .15, false)) hop = Math.max(a, b);
    // 낮고 얇은 울타리는 훌쩍 넘는다
    if (!hop) {
      let y = 0;
      const F = (h, d) => solid.ray(P1.set(p.x, p.y + h, p.z), T3.set(c, 0, k), d, false);
      for (let h = .26; h < (C.cat.vault ?? .66); h += .05)
        if (!F(h, .75) && !F(h + .12, .75) && !F(h + .3, .75)) {
          y = h;
          break;
        }
      if (y) {
        const x = p.x + c * .8, z = p.z + k * .8, g = solid.floor(x, p.y + y, z, 1.4);
        if (g > p.y - .7 && !C.ban?.(x, z, g) && !solid.ray(P1.set(p.x, p.y + .2, p.z), Y, y + .5, false)) {
          hop = y + .14;
          s.leap = p.y + y;
        }
      }
    }
    if (!hop) {
      const g = grab(C, s);
      if (g) return climb(C, I, dt);
      if (g === null) s.shut = .1;
      else if (!eyes && !(s.edge > 0 && s.edge < .56) && along(C, I, cy + Math.atan2(-I.x, I.y))) s.no = null;
      else if (nope(C, s)) return paw(C, I, dt);
    }
  }
  if (s.air && !s.leap && mag && Math.abs(err) < .6 && s.vy > -3 && s.fell < .9 && grab(C, s)) return climb(C, I, dt);      // 벽으로 뛰어올랐으면 붙잡는다
  s.rub = (s.rub ?? 0) + dt;
  // 바깥에서 기둥으로 다가가면 조금 비껴 있어도 붙잡는다
  if (C.cat.climb && mag && !s.skid && !s.air && s.wait <= 0 && !back && Math.abs(err) < .5 && s.speed > .3 && s.rub > .07) {
    s.rub = 0;
    if (grab(C, s, true)) return climb(C, I, dt);
  }
  if (hop) {
    const q = s.tried;
    if (q && Math.hypot(q.x - p.x, q.z - p.z) < .2 && Math.abs(q.y - p.y) < .1) {
      if (++q.n > 2) {
        hop = 0;
        s.leap = 0;
        s.late = 0;
        if (grab(C, s)) return climb(C, I, dt);
        s.no = { x: p.x, z: p.z, t: C.t };
        if (nope(C, s)) return paw(C, I, dt);
      }
    } else s.tried = { x: p.x, y: p.y, z: p.z, n: 1 };
  }
  // 뛰어오르기: 잠깐 웅크렸다가 뛴다
  if ((I.tap || hop) && !s.air && s.wait <= 0) {
    s.wait = s.sit ? .16 : .09;
    s.sit = false;
    s.still = 0;
    s.hop = I.tap ? 0 : hop;
    if (!s.hop) s.leap = 0;
  }
  if (s.wait > 0) {
    pose.ready = 1;
    s.wait -= dt;
    if (s.leap) s.speed = -.55;
    if (s.wait <= 0 && !s.air) {
      s.air = true;
      s.vy = s.hop ? Math.sqrt(2 * G * (s.hop + .14)) : 4.25;
      s.fell = 0;
      if (s.hop) s.speed = 1.25;
      else if ((I.y > .3 && !eyes) || (eyes && I.y > .3)) s.speed = Math.max(s.speed, run ? 3.4 : 1.7);
    }
  }
  s.twist = mag && !eyes && !s.air && Math.abs(err) > .6 ? (s.twist ?? 0) + dt : Math.max(0, (s.twist ?? 0) - dt * 2);
  const m = Math.max(1, Math.ceil((Math.max(Math.abs(s.speed), Math.abs(s.vy)) * dt) / .035)), h = dt / m;
  P0.copy(p);
  P2.copy(p);
  let hit = 0;
  // 앞에 턱이 있으면 몸의 그 부분을 턱 위로 든다
  const place = o => {
    const c = Math.cos(C.yaw), k = Math.sin(C.yaw);
    for (let i = 0; i < 4; i++) {
      const [a, b, r] = BODY[i], t = (a + .13) / .235, y = mix(s.hb, s.hf, t);
      o[i].set(p.x + c * a, p.y + b + Math.max(y, s.lift[i]), p.z - k * a);
    }
  };
  if (!s.was) {
    place(WAS);
    s.was = true;
  }
  for (let j = 0; j < m; j++) {
    const c = Math.cos(C.yaw), k = -Math.sin(C.yaw);
    p.x += c * s.speed * h;
    p.z += k * s.speed * h;
    if (s.air) {
      s.vy = Math.max(-13, s.vy - G * h);
      p.y += s.vy * h;
      s.fell += h;
      const q = Math.exp(-h / .1);
      s.hf *= q;
      s.hb *= q;
      for (let i = 0; i < 4; i++) s.lift[i] = Math.min(s.lift[i], mix(-.25, s.lift[i], q));
    }
    if (!s.air) {
      // 발밑: 앞은 가는 쪽으로 조금 내다본다. 너무 높거나 낮은 곳은 딛지 않는다
      const U = UP, F = (q, u = UP) => f(p.x + c * q, p.z + k * q, p.y, u), mid = F(0), a = F(.115, U),
        a2 = s.speed > .05 ? F(.2, U) : -Infinity, b = F(-.135), ok = (y, u = UP) => y > p.y - .38 && y < p.y + u;
      let g = -Infinity;
      for (const y of [mid, a, b]) if (ok(y, y === a ? U : UP) && y > g) g = y;
      s.over = Math.min(...[mid, a, b].map(y => (ok(y) ? y : 1e9))) > p.y + .15 ? (s.over ?? 0) + h : 0;
      const none = g === -Infinity || (!ok(mid) && !(ok(a, U) && ok(b))) || s.over > .16;
      if (
        none &&
        C.cat.climb &&
        s.firm &&
        solid.floor(p.x, p.y + .1, p.z, 1.7) < -1e8 &&
        (P1.copy(p), p.copy(P0), [0, .115, -.135].some(q => ok(F(q))) || (p.copy(P1), false))
      ) {
        // 높은 곳에서는 모서리 밖으로 걸어 나가지 않는다
        s.speed = 0;
        s.over = 0;
        s.cling = true;
      }
      else if (none) {
        s.firm = false;
        s.air = true;
        s.vy = 0;
        s.fell = 0;
        s.speed = Math.max(s.speed, s.speed > .1 ? .6 : 0);
      } else {
        s.firm = true;
        const lo = g;
        let hf = ok(a, U) ? a : lo, hb = ok(b) ? b : lo;
        if (ok(a2, U) && a2 > hf + .03) hf = mix(hf, a2, .7);
        const go = s.speed > .05, m2 = go ? F(.065) : -Infinity, b2 = go ? F(-.055) : -Infinity, a3 = go ? F(.29, .56) : -Infinity,
          T = [Math.max(a2, a3), Math.max(a, a2), Math.max(mid, m2), Math.max(b, b2)];
        for (let i = 0; i < 4; i++)
          s.lift[i] = damp(
            s.lift[i],
            T[i] > p.y - .8 && T[i] < p.y + (i ? U : .56) ? T[i] - p.y + BODY[i][2] + .014 - BODY[i][1] : -1,
            h,
            .035,
          );
        const y = Math.max((hf + hb) / 2, ok(mid) ? mid - .03 : -Infinity), d = clamp(hf - hb, -.24, .24), e = damp(p.y, y, h, .055),
          q = 1 - Math.exp(-h / .055);
        p.y = e;
        s.hf += (d / 2 - s.hf) * q;
        s.hb += (-d / 2 - s.hb) * q;
      }
    } else if (s.vy <= 0) {
      let g = -Infinity, at = 0, mid = 0;
      for (const o of s.tip > 1 ? [0] : [0, .1, -.12]) {
        const y = solid.floor(p.x + c * o, p.y + Math.max(.13, -s.vy * h * 2), p.z + k * o, 1.2);
        if (!o) mid = y;
        if (y > g + .02) {
          g = y;
          at = o;
        }
      }
      if (p.y <= g + .004) {
        // 끝에 걸쳐 내려앉았으면 몸을 디딜 수 있는 쪽으로 옮긴다. 거듭 걸치면 그냥 떨어진다
        if (C.cat.climb && mid < g - .3) {
          p.x += c * at;
          p.z += k * at;
          s.tip = (s.tip ?? 0) + 1;
        } else s.tip = 0;
        pose.land = clamp(-s.vy / 6, .15, 1);
        p.y = g;
        s.air = false;
        s.vy = 0;
        s.leap = 0;
      }
    }
    // 벽: 공을 밀어낸 만큼 몸을 옮기고, 머리나 엉덩이만 밀리면 몸을 돌린다. 땅에서는 옆으로만 밀린다
    let left = 0, held = false, roof = 0;
    for (let n = 0; n < 5; n++) {
      place(NOW);
      let x = 0, y = 0, z = 0, w = 0, spin = 0;
      roof = 0;
      const tx = -Math.sin(C.yaw), tz = -Math.cos(C.yaw);
      for (let i = 0; i < 4; i++) {
        F1.copy(NOW[i]);
        const e = solid.push(F1, BODY[i][2], N1);
        if (e < 1e-4) continue;
        const dy = F1.y - NOW[i].y;
        if (!s.air && dy > .75 * e) continue;
        let dx = F1.x - NOW[i].x, dz = F1.z - NOW[i].z;
        if (!s.air && dy < -.5 * e) {
          roof = Math.max(roof, -dy);
          const q = Math.min(2.5, e / Math.max(.001, Math.hypot(dx, dz)));
          dx *= q;
          dz *= q;
        }
        const u = BODY[i][0], t = Math.abs(u) > .09 ? (dx * tx + dz * tz) * .6 : 0;
        if (t) {
          spin += t / u;
          dx -= tx * t;
          dz -= tz * t;
        }
        if (Math.abs(dx) > Math.abs(x)) x = dx;
        if (Math.abs(dz) > Math.abs(z)) z = dz;
        if (Math.abs(dy) > Math.abs(y)) y = dy;
        w = Math.max(w, Math.hypot(dx, dz, s.air ? dy : 0));
      }
      left = w;
      if (!w) break;
      hit = Math.max(hit, w);
      p.x += x;
      p.z += z;
      C.yaw += clamp(spin, -.12, .12);
      if (s.air) {
        p.y += y;
        if (y > 0 && s.vy < 0) held = true;
        if (y < 0 && s.vy > 0 && !s.hop) s.vy *= .4;
      }
    }
    // 그래도 얇은 벽을 넘어갔거나 좁은 틈에 끼면 바로 앞의 자리로 되돌린다. 턱으로 뛰어오르는 중(s.hop)에는 모서리에 스쳐도 솟는 힘을 줄이지 않는다.
    //   위가 빈 것은 뛰기 전에 보았다
    place(NOW);
    let cross =
      left > .012 || roof > Math.max(.012, (s.roof ?? 0) + .001) || Math.hypot(p.x - P0.x, p.z - P0.z) > Math.abs(s.speed) * h + .1;
    for (let i = 0; i < 4 && !cross; i++) {
      F1.subVectors(NOW[i], WAS[i]);
      const l = F1.length();
      if (l > 1e-4) cross = !!solid.ray(WAS[i], F1.multiplyScalar(1 / l), l, false);
    }
    if (cross) {
      p.copy(P0);
      C.yaw = s.yaw0 ?? C.yaw;
      if (s.h0) {
        [s.hf, s.hb] = s.h0;
        s.lift = s.h0[2].slice();
      }
      if (s.air) {
        held = s.vy <= 0;
        if (s.vy > 0 && !s.hop) s.vy *= .8;
      }
      s.speed *= .5;
      s.jam += h * .5;
      hit = 1;
      place(NOW);
    }
    for (let i = 0; i < 4; i++) WAS[i].copy(NOW[i]);
    P0.copy(p);
    s.yaw0 = C.yaw;
    if (!cross) s.roof = roof;
    s.h0 = [s.hf, s.hb, s.lift.slice()];
    // 모서리에 걸려 떨어지지 못하면 조금씩 밀어 내린다
    if (s.air && held) {
      s.vy = Math.max(s.vy, -1.2);
      s.hang = (s.hang ?? 0) + h;
      if (s.hang > .15) {
        s.speed = Math.cos(s.hang * 3.1) * 1.1;
        if (s.hang > .5) C.yaw += 2.6 * h;
      }
    } else if (s.air) s.hang = Math.max(0, (s.hang ?? 0) - h * .3);
    else s.hang = 0;
  }
  // 벽에 밀리면 빠르기를 줄이고, 벽을 따라 몸을 돌린다. s.real: 떨림을 뺀, 정말 나아간 빠르기
  const L = C.limit;
  if (L) {
    const x = clamp(p.x, L[0], L[1]), z = clamp(p.z, L[2], L[3]);
    if (x !== p.x || z !== p.z) {
      p.x = damp(p.x, x, dt, .05);
      p.z = damp(p.z, z, dt, .05);
      s.speed = damp(s.speed, 0, dt, .08);
    }
  }
  // 높은 가장자리에서는 멈춰 선다. 계속 밀면 뛰어내린다
  if (C.cat.climb && s.x0 !== undefined && !s.air) {
    const c = Math.cos(C.yaw) * Math.sign(s.speed || 1), k = -Math.sin(C.yaw) * Math.sign(s.speed || 1),
      open = (x, z) =>
        solid.floor(x + c * .13, p.y + .35, z + k * .13, 2) < -1e8 &&
        solid.floor(x + c * .02, p.y + .35, z + k * .02, 2) < p.y + .35;
    const at = open(p.x, p.z);
    if ((at && s.speed) || s.cling) {
      s.cling = false;
      s.edge = (s.edge ?? 0) + (go > .2 ? dt : 0);
      if (s.edge > .55 && !C.ban?.(p.x + c * .7, p.z + k * .7, solid.floor(p.x + c * .7, p.y + .3, p.z + k * .7, 30))) {
        s.edge = 0;
        s.air = true;
        s.vy = 1.5;
        s.fell = 0;
        s.speed = 1.5;
        s.late = .8;
        s.firm = false;
      } else if (at) {
        const x = p.x, z = p.z;
        if (!open(x, s.z0)) p.z = s.z0;
        else if (!open(s.x0, z)) p.x = s.x0;
        else {
          p.x = s.x0;
          p.z = s.z0;
        }
        s.speed = damp(s.speed, 0, dt, .05);
      }
    } else s.edge = Math.max(0, (s.edge ?? 0) - dt * 2);
  }
  if (C.ban && s.x0 !== undefined) {
    // 가지 않을 곳(물) 앞에서는 가장자리를 따라간다. 뛰어서 건너가려 해도 발밑의 바닥으로 본다
    const wet = (x, z) => C.ban(x, z, solid.floor(x, p.y + .3, z, 30));
    if (wet(p.x, p.z)) {
      const { x0, z0 } = s, dx = p.x - x0, dz = p.z - z0;
      if (wet(x0, z0)) s.fell = 9;
      else {
        p.x = x0;
        p.z = z0;
        const l0 = Math.hypot(dx, dz);
        if (l0 > 1e-5)
          for (const a of RIMS) {
            // 나아가려던 쪽에서 조금씩 틀어, 막히지 않는 첫 쪽으로 간다. 많이 틀수록 짧게 간다
            const c = Math.cos(a), k = Math.sin(a), x = x0 + (dx * c - dz * k) * c, z = z0 + (dx * k + dz * c) * c, l = l0 * c;
            if (wet(x, z) || wet(x + ((x - x0) / l) * .03, z + ((z - z0) / l) * .03)) continue;
            p.x = x;
            p.z = z;
            place(NOW);
            F1.set((x - x0) / l, 0, (z - z0) / l);
            if (
              [.12, .24].some(h => solid.ray(P1.set(x0, p.y + h, z0), F1, l + .03, false)) ||
              NOW.some((q, i) => solid.push(T3.copy(q), BODY[i][2], N1) > .004)
            ) {
              p.x = x0;
              p.z = z0;
            } else break;
          }
        hit = Math.max(hit, .001);
      }
    }
  }
  s.bar = hit > .0004 ? .2 : Math.max(0, (s.bar ?? 0) - dt);
  const dx = p.x - (s.x0 ?? p.x), dz = p.z - (s.z0 ?? p.z), real = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
  s.mx = damp(s.mx ?? 0, dx / Math.max(dt, .001), dt, .12);
  s.mz = damp(s.mz ?? 0, dz / Math.max(dt, .001), dt, .12);
  s.real = Math.hypot(s.mx, s.mz);
  s.x0 = p.x;
  s.z0 = p.z;
  if (hit > .0004 && s.speed > .05) {
    s.speed = Math.min(s.speed, Math.max(real, .1));
    if (real > .08 && !s.air) C.yaw += clamp(wrap(Math.atan2(-dz, dx) - C.yaw), -3.5 * dt, 3.5 * dt);
  }
  v.set(Math.cos(C.yaw) * s.speed, s.vy, -Math.sin(C.yaw) * s.speed);
  // 좁은 틈에 걸리면 둘레에서 몸이 들어갈 자리를 찾아 비켜난다
  if (s.hang > .5 || s.jam > .5 || s.twist > 1.6) {
    const y0 = p.y, w0 = C.yaw, m0 = V().copy(WAS[2]);
    P0.copy(p);
    let ok = false;
    for (let i = 0; i < 48 && !ok; i++) {
      const a = i * 2.4, r = .12 + ((s.hang > 1.1 ? .8 : s.twist > 1.6 || s.jam > .8 ? .5 : .3) * i) / 48;
      C.yaw = w0 + ((i % 3) - 1) * .9;
      p.set(P0.x + Math.cos(a) * r, y0 + (i % 2) * .12, P0.z + Math.sin(a) * r);
      place(NOW);
      ok = true;
      for (let k = 0; k < 4 && ok; k++) {
        F1.copy(NOW[k]);
        if (solid.push(F1, BODY[k][2], N1) > .002) ok = false;
      }
      for (let k = 0; k < 3 && ok; k++) {
        F1.subVectors(NOW[k + 1], NOW[k]);
        const l = F1.length();
        ok = !solid.ray(NOW[k], F1.multiplyScalar(1 / l), l, false);
      }
      if (ok) {
        for (const u of [0, 1, 2]) {
          u > 1 ? P1.copy(P2).setY(P2.y + .24) : u ? P1.copy(P0).setY(y0 + .24) : P1.copy(m0);
          u ? F1.copy(p).setY(p.y + .24) : F1.copy(NOW[2]);
          F1.sub(P1);
          const l = F1.length();
          if (solid.ray(P1, F1.multiplyScalar(1 / l), l, false)) ok = false;
        }
        ok = ok && f(p.x, p.z, p.y, .1) > -1e9 && !C.ban?.(p.x, p.z, solid.floor(p.x, p.y + .3, p.z, 30));
      }
    }
    if (ok) {
      place(WAS);
      s.yaw0 = C.yaw;
      s.x0 = p.x;
      s.z0 = p.z;
      s.h0 = null;
      s.speed = s.hang = s.jam = s.block = s.twist = 0;
      C.slip = (C.slip ?? 0) + 1;
    } else {
      p.copy(P0);
      C.yaw = w0;
    }
  }
  // 안전한 자리를 기억해 두고, 떨어지거나 끼면 돌아간다
  s.jam = mag && s.real < .04 && !s.air ? s.jam : Math.max(0, s.jam - dt * 3);
  s.mark += dt;
  if (!s.air && !hit && s.mark > .4) {
    const q = C.safe[C.safe.length - 1];
    if (!q || q.distanceTo(p) > .25) {
      C.safe.push(p.clone());
      if (C.safe.length > 12) C.safe.shift();
    }
    s.mark = 0;
  }
  if (
    p.y < (C.cat.fall ?? -Infinity) ||
    solid.ground?.(p.x, p.z) > p.y + .4 ||
    s.fell > 8 ||
    (s.air && (s.fell > 6 || s.hang > 2.5)) ||
    s.jam > 1.2 ||
    s.twist > 3
  ) {
    C.why = s.jam > 1.2 || s.twist > 3 ? 'jam' : s.hang > 2.5 ? 'hang' : 'fall';
    const q = C.safe.length > 3 ? C.safe.splice(-3)[0] : C.safe[0];
    q ? p.copy(q) : first(C);
    s.air = false;
    s.vy = s.speed = s.jam = s.fell = s.hang = s.twist = s.hf = s.hb = 0;
    s.was = false;
    s.h0 = null;
    s.lift = [-1, -1, -1, -1];
    C.lost = (C.lost ?? 0) + 1;
    C.cam.py = p.y;
    C.cam.vy = 0;
    pose.jumped = true;
  }
  // 몸짓
  const g = s.air ? solid.floor(p.x, p.y + .1, p.z, 12) : p.y;
  C.high = g > -1e9 ? Math.max(0, p.y - g) : 9;
  s.seen -= dt;
  if (s.seen < 0) {
    const r = Math.sin(C.t * 12.9898) * 43758.5453, q = r - Math.floor(r);
    s.lk = q < .25 ? [0, 0] : [(q - .6) * 2.0, (((q * 7) % 1) - .45) * .5];
    s.seen = .9 + ((q * 13) % 1) * 2.6;
  }
  pose.speed = s.air ? 0 : Math.abs(s.speed) * (back ? .6 : 1);
  pose.turn = s.turn * step01(.05, .8, Math.abs(s.speed));
  pose.air = s.air;
  pose.vy = s.vy;
  pose.sit = s.sit && !s.air ? 1 : 0;
  pose.hf = s.hf;
  pose.hb = s.hb;
  pose.look = Math.abs(s.speed) > .1 ? [clamp(s.turn * .14, -.45, .45), 0] : s.lk;
  pose.at = p;
  pose.yaw = C.yaw;
  pose.light = clamp(C.sun.intensity * .9, 0, 1) * (C.cat.dim?.() ? .45 : 1);
  pose.foot ??= (x, z, y) => {
    const q = C.solid.floor(x, y + .38, z, .85);
    return q > -1e9 ? q : null;
  };
  const r = C.body.root;
  r.position.copy(p);
  r.quaternion.setFromAxisAngle(Y, C.yaw);
  if (C.cat.climb) {
    let a = 0;
    if (!s.air && solid.floor(p.x, p.y + .2, p.z, .6) > -1e8) {
      const n = solid.hit.n;
      a = clamp(Math.atan2(n.x * Math.sin(C.yaw) + n.z * Math.cos(C.yaw), n.y), -.7, .7) * .8;
    }
    s.roll = damp(s.roll ?? 0, Math.abs(a) < .06 ? 0 : a, dt, .12);
    r.quaternion.multiply(QA.setFromAxisAngle(W1.set(1, 0, 0), s.roll));
  }
  r.updateMatrixWorld(true);
  C.body.pose(dt, pose);
}

// 막혔을 때 비켜 걷기. 벽이나 가지 않을 곳에 비스듬히 막혔으면 그것을 따라가는 쪽을 찾는다. 옆 키를 함께 누르고 있으면 정면으로 막혔어도 그 옆으로
//   간다. want: 가려던 쪽. 찾으면 s.skid에 적고 true
function along(C, I, want) {
  const p = C.pos, side = Math.abs(I.x) > .3 ? -Math.sign(I.x) : 0, last = C.S.skid?.side ?? 0,
    one = k => {
      for (const a of [.35, .7, 1.05, 1.4, 1.75, 2.1])
        if (a < (side === k ? 2.2 : 1.2) && walkable(C, p.x, p.y, p.z, want + a * k, .8) > .7) return a;
      return 9;
    };
  let k = side || last || 1, a = one(k);
  if ((!side && !last) || a > 8) {
    const b = one(-k);
    if (b < a) {
      k = -k;
      a = b;
    }
  }
  if (a > 8) {
    C.S.skid = null;
    return false;
  }
  C.S.skid = { want, yaw: want + a * k, side: k, t: 0 };
  return true;
}

// 비켜 걷는 동안 몸이 향할 쪽과의 차이. 가려던 쪽이 트이거나 키가 바뀌면 끝내고 null
function skid(C, I, dt, want) {
  const s = C.S, k = s.skid, p = C.pos;
  if (Math.abs(wrap(want - k.want)) > .6) {
    s.skid = null;
    return null;
  }
  if ((k.t += dt) > .12 && !s.air && (walkable(C, p.x, p.y, p.z, want, .8) > .7 || !along(C, I, want))) {
    s.skid = null;
    return null;
  }
  return wrap(s.skid.yaw - C.yaw);
}

// 걷는 동물이 미는데도 자리와 방향이 그대로면 0.7초 뒤에 까닭을 알리고, 미는 동안 그대로 둔다
export function halt(C, I, dt) {
  const p = C.pos, s = C.S, H = (C.at_ ??= { p: V(1e9, 0, 0), yaw: 0, t: 0 });
  if (Math.hypot(I.x, I.y) < .12 || I.down || p.distanceTo(H.p) > .05 || Math.abs(wrap(C.yaw - H.yaw)) > .1) {
    H.p.copy(p);
    H.yaw = C.yaw;
    H.t = 0;
    return;
  }
  if ((H.t += dt) < .7) return;
  const a = C.eyes ? C.yaw : C.cam.yaw + Math.atan2(-I.x, I.y), L = C.limit,
    end = [.2, .45, .7].some(d => {
      const x = p.x + Math.cos(a) * d, z = p.z - Math.sin(a) * d;
      return (L && (x < L[0] || x > L[1] || z < L[2] || z > L[3])) || C.ban?.(x, z, C.solid.floor(x, p.y + .3, z, 30));
    });
  say(C, end ? '여기까지만 갈 수 있어요' : s.climb || s.paw?.wall ? '여기는 오를 수 없어요' : '이쪽으로는 갈 수 없어요', true);
}
