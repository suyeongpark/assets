// 내리꽂기
import { clamp, damp, V } from '../maths.js';
import { graze, GZ } from './wires.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const Q0 = V(), Q1 = V(), Q2 = V();

// ── 내리꽂기. 날개를 접고 머리부터 떨어진다. 몸은 빗길을 따라가고(fall), 화면마다 '조금 더 떨어진 뒤에 펴도 되는지'를 미리 셈해 보아(ahead) 안
//   되면 그때 편다
//   d: { t 지난 시간, g 길의 기울기(음수가 아래), v 빠르기, gr 기울기가 바뀌는 빠르기, w 도는 빠르기, yaw, x 돌고 싶은 만큼, out 날개를 폈는지 }
const DIVE = -1.05,
  fall = (d, dt) => {
    for (let n = Math.ceil(dt * 60 - .01), h = dt / n; n > 0; n--) {
      d.t += h;
      const want = d.out
        ? clamp((.05 - d.g) * 4.2, 0, Math.min(3.2, 46 / Math.max(d.v, 6)))
        : d.t < .16
          ? .7
          : clamp((DIVE - d.g) * 5, -3.6, 3.6);
      d.gr = damp(d.gr, want, h, d.out ? .07 : .1);
      d.g += d.gr * h;
      d.w = damp(d.w, d.x, h, .16);
      d.yaw += d.w * h;
      d.v = Math.max(3, d.v + (-9.8 * Math.sin(d.g) - (d.out ? .013 : .0066) * d.v * d.v) * h);
    }
  };

// hold초 더 떨어진 뒤 x로 돌며 날개를 펴면 부딪히지 않고 빠져나오는지
function ahead(C, d, hold, x) {
  const S = C.solid, h = 1 / 15, q = { ...d };
  let after = 0;
  Q0.copy(C.pos).y += C.K.high;
  for (let i = 0; i < 48; i++) {
    const t = i * h;
    if (!q.out && t >= hold) {
      q.out = true;
      q.x = x;
    }
    fall(q, h);
    const c = Math.cos(q.g) * q.v * h;
    Q1.set(Q0.x + Math.cos(q.yaw) * c, Q0.y + Math.sin(q.g) * q.v * h, Q0.z - Math.sin(q.yaw) * c);
    const g = S.ground?.(Q1.x, Q1.z);
    if (g !== undefined && Q1.y < g + 1) return false;
    const e = C.bird.zone?.(Q1.x, Q1.z);
    if (e && Math.hypot(e[0], e[1]) > 15) return false;
    const l = Q2.subVectors(Q1, Q0).length();
    if (S.wires?.(Q1.x, Q1.z, l + 3).some(w => graze(Q0, Q2.x, Q2.y, Q2.z, w, 1, GZ)[0] < 1)) return false;
    if (S.ray(Q0, Q2.multiplyScalar(1 / l), l, true) || S.push(Q2.copy(Q1), .8) > .02) return false;
    Q0.copy(Q1);
    if (q.g > -.05 && (after += h) > .5) return true;
  }
  return true;
}

export function stoop(C, I, dt) {
  const s = C.S, want = I.down && I.run && !I.up;
  let d = s.stoop;
  s.side ??= 1;
  if (!want) s.dived = false;
  const hold = Math.max(.14, dt * 2.5), side = (h, q) => [-I.x * .5, 0, .8, -.8, 1.5, -1.5].find(x => ahead(C, q, h, x));
  if (!d) {
    s.try = (s.try ?? 0) - dt;
    if (!want || s.dived || s.wait > 0 || s.under || s.try > 0) return false;
    s.try = .2;
    d = {
      t: 0, g: Math.atan2(s.vy, Math.max(s.speed, .5)), v: Math.max(3, Math.hypot(s.speed, s.vy)), gr: 0, w: s.turn, yaw: C.yaw, x: 0,
      out: false,
    };
    // 낮으면 보통 내려가기로 한다
    if (C.high < 9 || side(.9, d) === undefined) return false;
    s.stoop = d;
    s.goal = null;
  }
  d.yaw = C.yaw;
  if (!d.out) {
    d.x = -I.x * .7;
    const x = side(hold, d);
    if (x !== undefined) d.plan = x;
    if (!want || x === undefined || outside(C) > 20) {
      d.out = true;
      d.x = x ?? d.plan ?? 0;
      s.dived = want;
    }
  }
  fall(d, dt);
  C.yaw = d.yaw;
  s.turn = d.w;
  s.speed = d.v * Math.cos(d.g);
  s.vy = d.v * Math.sin(d.g);
  s.q = I.down && !I.run ? .3 : 0;
  s.idle = 0;
  s.flap = damp(s.flap ?? 0, 0, dt, .08);
  s.brake = damp(s.brake ?? 0, d.t < .16 ? .35 : d.out ? .22 : 0, dt, .08);
  s.bank = damp(s.bank, clamp(Math.atan((d.v * -d.w) / 9.8), -.95, .95), dt, .14);
  s.pitch = damp(s.pitch ?? 0, d.t < .16 ? .35 : Math.max(d.g * .88, -.12 - (C.cam.dip ?? 9) * .8) + (d.out ? .2 : 0), dt, .09);
  if (d.out && d.g > -.1) s.stoop = null;
  return true;
}
const outside = C => {
  const L = C.limit, p = C.pos, z = C.bird.zone?.(p.x, p.z);
  return Math.max(
    z ? Math.hypot(z[0], z[1]) + 20 : 0,
    L ? Math.hypot(Math.max(L[0] - p.x, 0, p.x - L[1]), Math.max(L[2] - p.z, 0, p.z - L[3])) : 0,
  );
};
