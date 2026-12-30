// 켤 때 설 자리. 자리는 C.pos에 적는다(C는 Character). 어떤 자리를 찾는지는 움직임(move/)이 정한다
import { V, Y } from './maths.js';

const P1 = V();

// 지금 보는 화면에서 시작한다. was: 켜기 전의 카메라. 마땅한 데가 없으면 null
export function here(C, was) {
  const p = C.pos, far = C.home?.(was);
  if (far) {
    p.set(...far.at);
    p.y = C.move.stand?.(C, p.x, p.y, p.z) ?? p.y;
    C.solid.near(p, 60);
    return { yaw: far.yaw ?? 0, op: far.op ?? 0 };
  }
  const dir = was.getWorldDirection(V()), up = V(0, 1, 0).applyQuaternion(was.quaternion),
    yaw = Math.hypot(dir.x, dir.z) > .05 ? Math.atan2(-dir.z, dir.x) : Math.atan2(-up.z, up.x);
  return C.move.here(C, was, dir, yaw);
}

// 처음 자리(start)에 놓는다
export function first(C) {
  const s = C.from();
  C.pos.set(...s.at);
  C.solid.near(C.pos, 40);
  return C.move.first(C, s);
}

// 적힌 높이가 땅이나 바닥판 밑이면 그 위로 올린다
export function drop(C) {
  const p = C.pos, S = C.solid, u = p.y + .3, e = S.ground?.(p.x, p.z) ?? -Infinity;
  let g = -Infinity;
  for (const y of [u, u + .8, u + 1.6, u + 3]) {
    g = S.floor(p.x, y, p.z, 80);
    if (g > e - .3 && g > -1e9 && !S.ray(P1.set(p.x, g + .02, p.z), Y, .34, false)) break;
  }
  if (g > -1e9) p.y = g;
}
