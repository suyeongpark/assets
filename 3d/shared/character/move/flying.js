// 나는 동물의 움직임. 화면마다의 셈은 fly.js에 있고, 여기에는 Character가 묻는 것을 모은다(무엇을 갖추는지는 docs/implementations/character.md)
import { peek, shut, tether } from '../camera.js';
import { V, Y, clamp, damp, step01 } from '../maths.js';
import { drop } from '../spot.js';
import { fly } from './fly.js';
import { open, ring } from './land.js';
import { STRUT } from './sit.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const P0 = V(), P1 = V(), P2 = V(), AHEAD = V();

export const flying = {
  group: 'bird',
  names: import.meta.env.VITE_TEST && ['roof', 'zone', 'swift', 'top', 'shun', 'flee', 'perch', 'join', 'evade'],
  pads: ['오르기', '내려가기'],
  tip({ K }, touch) {
    const on = K.float ? '땅이나 물에 ' : K.wade ? '땅이나 얕은 물에 ' : '';
    if (touch)
      return (
        '왼쪽 원을 밀어 날기 · 끝까지 밀면 빠르게<br>' +
        (K.stoop ? '끝까지 민 채 내려가기를 누르면 내리꽂기<br>' : '') +
        `내려가기를 누르고 있으면 ${on}내려앉기<br>` +
        (K.dance ? '앉아서 내려가기를 누르고 있으면 춤추기<br>' : '') +
        '화면을 끌면 둘러보기'
      );
    return (
      'W 날갯짓 · A D 방향 · S 제자리 날기<br>Space 오르기 · Shift 빠르게 · V 새의 눈<br>' +
      (K.stoop ? 'Shift+Q 내리꽂기 · ' : '') +
      `Q를 누르고 있으면 ${on}내려앉기<br>앉아서 W ` +
      (K.walk ? '걷기' : '깡충 뛰기') +
      (K.float ? '나 헤엄치기' : '') +
      (K.dance ? ' · Q 춤추기' : '') +
      ' · Space 날아오르기<br>끌면 둘러보기 · H 이 안내 · Esc 나가기'
    );
  },

  // 내려앉을 자리를 알리는 고리
  make(C) {
    C.legs = { ...STRUT, ...C.K.walk };
    C.gait = C.Hero.gait;
    return [(C.mark = ring())];
  },
  // 카메라 바로 앞의 빈 공중에서 시작한다
  here(C, was, dir, yaw) {
    if (!air(C, was.position, dir)) return null;
    C.solid.near(C.pos, 60);
    return { yaw, op: clamp(-Math.asin(clamp(dir.y, -1, 1)) - C.K.tilt, -1, 1.35), under: !!C.solid.round && !open(C, C.pos) };
  },
  first(C, s) {
    if (s.perch) drop(C);
    return s;
  },
  begin(C, s) {
    if (s.perch) C.S.perch = true;
    else Object.assign(C.S, { speed: C.K.speed?.[0] ?? 8, under: !!s.under, wait: s.at ? 0 : 2 });
  },
  step(C, I, dt) {
    const p = C.pos, s = C.S, { evade } = C.bird;
    evade?.before(C);
    C.solid.near(p, C.tick % 6 ? 0 : 400, s.stoop && AHEAD.copy(C.vel));
    fly(C, I, dt);
    C.body.root.position.copy(p).y += C.K.high + (s.perch ? (s.dip ?? 0) : 0);
    evade?.after(C, dt);
    C.solid.fine = !!s.perch;      // 앉아 있을 때는 카메라가 가는 줄에도 막힌다
  },
  end(C) {
    C.mark.visible = C.solid.fine = false;
    C.bird.perch?.hold(null, 0);
  },

  // 그림자. 낮게 날면 판의 아래쪽이 땅속에서 시작하지 않게 해 쪽으로 물린다(날개가 넓다)
  blob: (C, high) => .55 * step01(1.0, .05, high),
  back: 1.4,

  // 카메라. 몸의 바로 뒤를 따르고, 나무와 잎에도 막힌다
  cam: {
    behind: true,
    round: true,
    over: .25,
    view(C, cam, dt) {
      const s = C.S, { eyes, K } = C, { first } = cam, dive = s.stoop, fall = dive && !dive.out,
        bank = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : (s.bank ?? 0),
        pitch = dive ? dive.g : clamp((C.vel.y ?? 0) * .028, -.5, .4);
      cam.want = eyes ? 58 : K.fov + 8 * step01(14, 34, dive?.v ?? s.speed ?? 0);
      cam.pitch = first ? pitch : damp(cam.pitch, pitch, dt, .35);
      cam.turn = first ? 0 : damp(cam.turn, s.mate && !eyes ? (s.mate.look ?? 0) * s.row : 0, dt, 1);      // 낀 무리가 보이게
      cam.roll = damp(cam.roll, bank * (eyes ? .3 : .1), dt, eyes ? .2 : .3);
      if (eyes) return;
      // 내려갈 때는 위로 올라가, 배가 아니라 등과 내려앉을 곳이 보이게 한다
      const p = C.pos, to = s.land?.to,
        dip = s.perch
          ? 0
          : Math.max(
              to ? .62 * Math.atan2(p.y - to.y, Math.hypot(to.x - p.x, to.z - p.z) + .8) : 0,
              -(s.pitch ?? 0) * 1.1,
              dive ? -dive.g * 1.12 : 0,
              0,
            );
      cam.dip = first ? dip : damp(cam.dip, dip, dt, fall ? .17 : .3);
      // 빠르면 물러나고, 내리꽂거나 잎 밑으로 내려앉을 때는 다가간다
      cam.near_ = first ? 1 : damp(cam.near_ ?? 1, fall ? .72 : 1, dt, .35);
      cam.leaf = first ? 0 : damp(cam.leaf ?? 0, s.land?.under && s.land.high > 2.5 ? 1 : 0, dt, .22);
      cam.far = (1 + .35 * step01(10, 34, s.speed ?? 0)) * cam.near_ * (1 - .5 * cam.leaf);
      cam.foot = !!s.perch && !s.spot;
      if (first) cam.lost = false;
    },
    eye(C, e, yaw, dt) {
      const { at } = C.cam;
      at.y = damp(at.y, e.y, dt, .05);
      tether(at, e, .12);
      peek(C, at, Math.max(C.K.high, .12), .2);
      // 가파른 물결에서 눈이 물에 잠기지 않게 한다
      if (C.S.swim) for (const k of [0, .3]) at.y = Math.max(at.y, C.solid.water(at.x + Math.cos(yaw) * k, at.z - Math.sin(yaw) * k) + .085);
      return .1;
    },
    follow(C, look, dt) {
      const { at } = C.cam, p = C.pos, k = 1 - Math.exp(-dt / .05);
      at.addScaledVector(C.vel, dt);
      at.x += (p.x - at.x) * k;
      at.z += (p.z - at.z) * k;
      at.y += (p.y - at.y) * (1 - Math.exp(-dt / .06));
      tether(at, p, .6);
      look.copy(at).y += C.K.look;
    },
    stop: (d, edge) => Math.max(.12, d - (edge ? .12 : .22)),
    lens(C, c, dt) {
      const s = C.S, cam = C.cam;
      if (C.eyes) {
        C.veil = s.perch ? 0 : .9;
        return !tight(C, c, .24) && !(s.swim && shut(C, c, .16)) ? .12 : .03;
      }
      cam.veil = damp(cam.veil ?? 0, s.perch ? 0 : s.land || s.under ? 1.7 : .4, dt, .25);
      C.veil = cam.free * (s.perch ? .6 : 1) + cam.veil;
      C.body.root.visible = cam.free > (C.K.near ?? .3);
      return s.perch ? .08 : .2;
    },
  },
};

// 카메라 앞에서 날 수 있을 만큼 빈 데를 찾아 C.pos에 놓고 true
function air(C, c, dir) {
  const S = C.solid, L = C.limit, p = C.pos, K = C.K, flat = V(dir.x, 0, dir.z).normalize(), top = (C.bird.top ?? L?.[4]) - 15;
  let t0 = K.dist;
  // 나는 범위 밖에서 보고 있으면 보는 쪽으로 당긴다
  if (L && (Math.max(L[0] - c.x, c.x - L[1], L[2] - c.z, c.z - L[3]) > 120 || c.y > L[4] - 5)) {
    const lo = [L[0] + 40, -1e9, L[2] + 40], hi = [L[1] - 40, top, L[3] - 40], o = c.toArray(), d = dir.toArray();
    let a = 0, b = 1e9;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-6) {
        if (o[i] < lo[i] || o[i] > hi[i]) return false;
        continue;
      }
      const u = (lo[i] - o[i]) / d[i], v = (hi[i] - o[i]) / d[i];
      a = Math.max(a, Math.min(u, v));
      b = Math.min(b, Math.max(u, v));
    }
    if (a > b) return false;
    if (a > 0) t0 = a + 2;
  }
  for (const ahead of [6, 0])
    for (const k of [0, 2, 4, 7, 11, 16, 24, 36]) {
      P0.copy(c).addScaledVector(dir, t0 + k);
      S.near(P0, 60);
      const shut = t0 < 9 && S.ray(c, dir, t0 + k + .3, false);
      if (shut) P0.copy(c);      // 앞이 막혔으면 카메라 위의 빈 데를 본다
      for (const h of [0, .8, 1.6, 3, 5, 8, 12]) {
        p.set(P0.x, P0.y - K.look + h, P0.z);
        const g = S.ground?.(p.x, p.z) ?? -Infinity;
        if (
          p.y < g + 1 ||
          p.y - Math.max(g, S.floor(p.x, p.y + .2, p.z, 60)) < 1 ||
          S.push(P1.copy(p), .6) > .01 ||
          (ahead && S.ray(P1.copy(p), flat, ahead, true))
        )
          continue;
        if (h && S.ray(P1.copy(p), Y, 40, false)) continue;
        return true;
      }
      if (shut) break;
    }
  return false;
}

// 카메라 앞 r 안에, 화면 네 귀퉁이와 가운데 쪽으로 벽이 있는지
function tight(C, c, r) {
  c.updateMatrixWorld();
  const t = Math.tan((c.fov * Math.PI) / 360);
  return [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([x, y]) =>
    C.solid.ray(
      c.position,
      P2.set(x * t * c.aspect, y * t, -1)
        .normalize()
        .transformDirection(c.matrixWorld),
      r,
      false,
    ),
  );
}
