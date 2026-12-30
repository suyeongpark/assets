// 가는 줄(다리의 케이블, 기둥) 비켜 가기
import { clamp, damp, step01, V } from '../maths.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const T3 = V();

// 가는 줄 비켜 가기. 지금 가는 길이 1.5초 안에 줄의 GAP[m] 안을 지나면, 조금씩 다른 쪽 가운데 걸리지 않으면서 가장 덜 트는 쪽을 고른다. 줄이 촘촘해
//   지날 데가 없으면 줄을 따라 돌아선다
const GAP = 1.35, SLIPS = [];
for (const a of [0, .1, .2, .32, .46, .64, .86, 1.15, 1.5])
  for (const s of a ? [1, -1] : [1]) for (const u of [0, 2.2, -2.2]) SLIPS.push([a * s, u, a + Math.abs(u) * .05]);
SLIPS.sort((a, b) => a[2] - b[2]);
export const GZ = [0, 0],
  graze = (p, x, y, z, w, far, o) => {
    const ax = p.x - w[0], ay = p.y - w[1], az = p.z - w[2], dx = w[3] - w[0], dy = w[4] - w[1], dz = w[5] - w[2],
      A = x * x + y * y + z * z || 1e-6, B = x * dx + y * dy + z * dz, D = dx * dx + dy * dy + dz * dz, E = ax * x + ay * y + az * z,
      F = ax * dx + ay * dy + az * dz, n = A * D - B * B;
    let t = n > 1e-6 * A * D ? clamp((B * F - D * E) / n, 0, far) : 0;
    const s = clamp((F + B * t) / D, 0, 1);
    t = clamp((B * s - E) / A, 0, far);
    o[0] = Math.hypot(ax + x * t - dx * s, ay + y * t - dy * s, az + z * t - dz * s);
    o[1] = t;
    return o;
  };

export function skirt(C, turn, dt) {
  const s = C.S, v = Math.max(s.speed, 3), far = 1.5, W = C.solid.wires(C.pos.x, C.pos.z, v * far + 4);
  s.slip = damp(s.slip ?? 0, 0, dt, .25);
  if (!W.length) return null;
  T3.copy(C.pos).y += C.K.high;
  const see = (a, u) => {
      const y = C.yaw + a, x = Math.cos(y) * v, z = -Math.sin(y) * v;
      let d = 9, t = far;
      for (const w of W) {
        graze(T3, x, s.vy + u, z, w, far, GZ);
        if (!GZ[1]) continue;
        d = Math.min(d, GZ[0]);
        if (GZ[0] < GAP) t = Math.min(t, GZ[1]);
      }
      return [d, t];
    },
    lean = clamp(turn * .3, -.35, .35), [d0, t0] = see(lean, 0);
  if (d0 >= GAP) return null;
  let best = null, m = Infinity;
  for (const [a, u, c] of SLIPS) {
    const [d] = see(lean + a, u), e = c + (d < GAP ? 3 + (GAP - d) * 4 : 0) + (a * s.slip < -.01 ? .12 : 0);
    if (e < m) {
      m = e;
      best = [a, u];
    }
    if (c > m) break;
  }
  s.slip = Math.abs(best[0]) > .01 ? Math.sign(best[0]) : s.slip;
  return { turn: clamp((lean + best[0]) / .38, -2.6, 2.6), up: best[1] * 1.2, k: step01(far, .55, t0) };
}
