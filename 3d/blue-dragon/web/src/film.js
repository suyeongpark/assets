// 영상용 카메라. 좌표는 블렌더와 같은 z가 위쪽. 각 장면은 [시작 초, (k 0..1, t, 지난 초) => [카메라, 바라볼 곳, 화각]]
import { Vector3 as V, MathUtils } from 'three';
import { NS } from './spine.js';
const mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
export const DUR = 44, FLY_ON = 15.6, FLY_OFF = 18, ROAR = [11.2, 38.4];
export function makeFilm(spine) {
  const orb = (c, az, el, d) => new V(c.x + d * Math.sin(az) * Math.cos(el), c.y - d * Math.cos(az) * Math.cos(el), c.z + d * Math.sin(el));
  const mean = (a, b) => { const o = new V(), i0 = Math.round(a * (NS - 1)), i1 = Math.round(b * (NS - 1)); for (let i = i0; i <= i1; i++) o.add(spine.pos[i]); return o.divideScalar(i1 - i0 + 1); };
  const at = u => { const x = u * (NS - 1), i = Math.min(NS - 2, Math.floor(x)); return spine.pos[i].clone().lerp(spine.pos[i + 1], x - i); };
  // 물결에 흔들리지 않게 부드럽게 따라가는 기준점과 진행 방향
  const F = { p: null, d: null, c: null }, Z = new V(0, 0, 1), C = new V(.4, 0, 6.3);
  function track(dt) {
    const p = mean(.95, 1), d = mean(.94, 1).sub(mean(.74, .82)).normalize(), c = mean(0, 1);
    if (!F.p) { F.p = p; F.d = d; F.c = c; return; }
    const a = 1 - Math.exp(-12 * dt), b = 1 - Math.exp(-2.2 * dt); F.p.lerp(p, a); F.d.lerp(d, b).normalize(); F.c.lerp(c, b);
  }
  const side = () => F.d.clone().cross(Z).normalize(), rel = (f, r, u) => F.p.clone().addScaledVector(F.d, f).addScaledVector(side(), r).addScaledVector(Z, u);
  const shots = [
    [0, k => { const u = mix(.70, .52, k), p = at(u); return [new V(p.x + mix(-.6, 1.4, k), p.y - mix(5.2, 4.4, k), p.z + mix(1.6, .5, k)), at(u - .03), 34]; }],
    [4.6, k => { const c = mean(.83, .87).lerp(new V(-1, -2.7, 5.1), .8); return [orb(c, mix(-.75, -.15, ease(k)), mix(-.12, .12, k), mix(8, 5.6, ease(k))), c, 32]; }],
    [8.2, k => { const c = at(1).add(new V(1.35, -.75, -.2)); return [orb(c, mix(1.0, .42, ease(k)), mix(.0, .10, k), mix(7.2, 9.6, ease(k))), c, 34]; }],
    [12.3, (k, t, s) => [orb(C, mix(.28, -.10, ease(k)), mix(-.10, .06, k), mix(31, 48, ease(k))), C.clone().lerp(F.c, ease(Math.min(1, Math.max(0, (s - 3.4) / 2.4)))), 32]],
    [20.2, k => [rel(mix(6.5, 11, ease(k)), mix(-11.5, -7.5, k), mix(3.6, 1.2, k)), rel(mix(-.6, 1, k), 0, .2), 38]],
    [25.2, k => [rel(mix(-17, -12, ease(k)), mix(5.5, 3, k), mix(6, 4.8, k)), rel(mix(-1.5, .5, k), 0, 0), 44]],
    [29.6, (k, t, s) => { const e = ease(Math.min(1, s / 11)), c = F.c.clone().lerp(C, ease(Math.min(1, Math.max(0, (s - 3) / 6)))); return [orb(C, mix(-.75, .22, e), mix(.20, .02, e), mix(43, 36, e) - 2.2 * ease(Math.min(1, Math.max(0, (s - 8) / 6.4)))), c, 32]; }],
  ];
  return { track, shot(t) { let i = shots.length - 1; while (i && t < shots[i][0]) i--; const a = shots[i][0], b = i + 1 < shots.length ? shots[i + 1][0] : DUR; return shots[i][1]((t - a) / (b - a), t, t - a); } };
}
