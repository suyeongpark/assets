// 걷는 동물의 움직임. 화면마다의 셈은 walk.js와 climb.js에 있고, 여기에는 Character가 묻는 것을 모은다(무엇을 갖추는지는
//   docs/implementations/character.md)
import * as THREE from 'three';
import { peek, steer, tether } from '../camera.js';
import { V, Y, clamp, damp, step01 } from '../maths.js';
import { drop } from '../spot.js';
import { clearest, ground, stand } from './stand.js';
import { halt, walk } from './walk.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const P0 = V(), QA = new THREE.Quaternion();

export const walking = {
  group: 'cat',
  names: import.meta.env.VITE_TEST && ['paths', 'off', 'rise', 'climb', 'tops', 'tall', 'vault', 'low', 'fall', 'dim'],
  pads: ['뛰기', '앉기'],
  tip(C, touch) {
    const up = C.cat.climb && C.cat.tops !== false ? '벽 앞에서 계속 밀면 지붕까지 오르기<br>' : '';
    return touch
      ? `왼쪽 원을 밀어 걷기 · 끝까지 밀면 달리기<br>${up}화면을 끌면 둘러보기`
      : `W A S D 걷기 · Shift 달리기 · Space 뛰어오르기<br>C 앉기 · V 고양이의 눈 · 끌면 둘러보기<br>${up}H 이 안내 · Esc 나가기`;
  },

  // 낮은 틈(low)도 가지 않을 곳으로 친다
  make(C) {
    if (!C.cat.low) return;
    const no = C.ban, a = V();
    C.ban = (x, z, y) => !!no?.(x, z, y) || (y > -1e8 && !!C.solid.ray(a.set(x, y + .06, z), Y, C.cat.low - .06, false));
  },
  stand,
  // 화면 가운데가 가리키는 바닥에서 시작한다
  here(C, was, dir, yaw) {
    const y = ground(C, was, dir, yaw);
    return y === null ? null : { yaw: y, op: -(C.cat.rise ?? 0) };
  },
  first(C, s) {
    drop(C);
    return { ...s, yaw: clearest(C, s.yaw ?? 0) };
  },
  step(C, I, dt) {
    if (!C.eyes) steer(C, I);
    C.solid.near(C.pos, C.tick % 6 ? 0 : 60);
    walk(C, I, dt);
    C.body.root.position.copy(C.pos);
    halt(C, I, dt);
    C.wall = C.S.climb?.n;
    const on = !!C.wall;
    if (C.pads && on !== !!C.wallOn) {
      C.wallOn = on;
      C.pads[1].textContent = on ? '놓기' : '앉기';
    }
  },

  // 그림자. 벽을 타는 동안에는 벽에 드리운다
  blob(C, high) {
    const w = C.S.climb;
    return .62 * step01(.8, .05, high) * (w ? (w.ph === 'up' ? Math.min(1, w.t * 4) : 0) : 1);
  },

  // 카메라. 몸의 방향에 매이지 않아 둘레를 마음대로 돌려 볼 수 있다
  cam: {
    slim: .05,
    over: .06,
    view(C, cam) {
      cam.want = C.eyes ? 62 : C.K.fov;
      cam.pitch = cam.turn = cam.dip = 0;
      cam.far = 1 + .25 * (cam.wall ?? 0);
      cam.foot = true;
    },
    eye(C, e, yaw, dt) {
      const { at } = C.cam;
      at.y = damp(at.y, e.y, dt, .12);
      tether(at, e, .12);
      peek(C, at, .18, .05);
      return C.wall ? -.9 : .02;
    },
    // 높이는 더 천천히 따라가 계단에서 덜컥거리지 않는다. 벽을 타는 동안(cam.wall)에는 벽에서 조금 떨어진 데를 본다
    follow(C, look, dt) {
      const { cam, wall, pos: p } = C, { at, first } = cam, k = 1 - Math.exp(-dt / .07);
      if (wall && !first) {
        at.x += p.x - cam.pp.x;
        at.z += p.z - cam.pp.z;
      } else at.addScaledVector(C.vel, dt);
      (cam.pp ??= V()).copy(p);
      at.x += (p.x - at.x) * k;
      at.z += (p.z - at.z) * k;
      cam.vy = first ? 0 : damp(cam.vy, clamp((p.y - cam.py) / Math.max(dt, .001), -6, 6), dt, .14);
      cam.py = p.y;
      at.y += (cam.vy - C.vel.y) * dt;
      at.y += (p.y - at.y) * (1 - Math.exp(-dt / .16));
      at.y = clamp(at.y, p.y - .12, p.y + .02 + .3 * cam.free);
      tether(at, p, .6);
      look.copy(at).y += C.K.look;
      if (wall) {
        cam.wn ??= V();
        (cam.wall ?? 0) < .02 ? cam.wn.copy(wall) : cam.wn.lerp(wall, 1 - Math.exp(-dt / .15));
      }
      cam.wall = first ? 0 : damp(cam.wall ?? 0, wall ? 1 : 0, dt, .18);
      if (cam.wall > .001) look.addScaledVector(cam.wn, cam.wall * .17).y -= cam.wall * .1;
      peek(C, look, .18, .05);
    },
    stop: (d, edge) => Math.max(d * .5, d - (edge ? .12 : .1)),
    lens(C, c) {
      C.veil = C.eyes ? .9 : 0;
      if (C.eyes) return .03;
      C.body.root.visible = !within(C, c.position, C.K.hide);
      return clamp(C.cam.free * .15, .03, .12);
    },
    head: (C, out) => out.set(C.pos.x + Math.cos(C.yaw) * .25, C.pos.y + .3 + (C.S.hf ?? 0), C.pos.z - Math.sin(C.yaw) * .25),
  },
};

// 점 e가 몸(꼬리뿌리에서 머리까지) 둘레 r 안인지
function within(C, e, r) {
  const b = C.body.root;
  P0.copy(e).sub(b.position).applyQuaternion(QA.copy(b.quaternion).invert());
  P0.x -= clamp(P0.x, -.2, .25);
  P0.y -= .2;
  return P0.lengthSq() < r * r;
}
