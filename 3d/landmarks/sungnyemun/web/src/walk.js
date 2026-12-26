import { F1, F2, WALK } from './room.js';
// 석축 위와 문루 안을 걷기. 바닥이 겹쳐 있으므로 발 높이에서 가장 가까운 바닥을 고른다. 좌표는 화면(z는 앞)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), COL = [];      // 기둥 [x, z, 반지름, 아래, 위]
for (const s of [1, -1]) for (const x of [3.5115, 7.3755]) { COL.push([s * x, 0, .30, 7, 16.4]); for (const t of [1, -1]) COL.push([s * x, t * 3.864, .27, 7, 9.7], [s * x, t * .33, .13, 12.4, 16]); }
for (const s of [1, -1]) { COL.push([s * 11.2395, 0, .27, 7, 9.7]); for (const t of [1, -1]) COL.push([s * 11.2395, t * 3.864, .27, 7, 9.7], [s * 10.5035, t * 3.128, .27, 7, 14.2]); }
const HOLE = [3.80, 6.05, -2.35, -.95], ST = [3.56, 7.78, -2.27, -1.03];      // 위층 바닥의 구멍, 나무 계단
const stairY = x => F1 - .04 + (F2 - F1 + .04) * clamp((ST[1] - x) / (ST[1] - ST[0]), 0, 1), inBox = (x, z, [a, b, c, d], m = 0) => x > a - m && x < b + m && z > c - m && z < d + m;
const ramp = x => 7.45 * (1 - clamp((x - 14.05) / 10.85, 0, 1)), EASTGATE = z => z > -2.0 && z < -.70, FOOT = [24.95, 28.6, -6.6, 0];      // 석축 옆의 돌계단, 동쪽 협문, 계단 발치의 잔디 턱
// 겹친 바닥들 가운데 foot보다 높지 않은 가장 높은 것. 석축과 계단을 벗어나면 null
export function deck(x, z, foot) {
  const X = Math.abs(x), Z = Math.abs(z), up = foot + .1, F = []; if (X < 14.05 && Z < 6.3) F.push(X < 3.51 && Z < 4.28 ? F1 : X < 11.26 && Z < 3.88 ? 7.53 : WALK); if (x >= 14.05 && x < 24.95 && z > -4.95 && z < .35 || x <= -14.05 && x > -24.95 && z > -4.95 && z < -1.70) F.push(ramp(X));
  if (inBox(x, z, FOOT)) F.push(.35); if (inBox(x, z, ST)) F.push(stairY(x)); if (X < 10.42 && Z < 3.05 && !inBox(x, z, HOLE)) F.push(F2); const L = F.filter(y => y < up); return L.length ? Math.max(...L) : F.length && (foot > 5 || F[0] === .35) ? Math.min(...F) : null;
}
// 눈이 이보다 높으면 창방에 가린다. 아래층에서는 기둥 사이를 지날 때, 위층에서는 창 앞에 섰을 때 몸을 낮춘다
export const lintel = (x, z, y) => { const X = Math.abs(x), Z = Math.abs(z); if (y > 12.6 && y < 14.9 && X < 10.4 && Z < 3.1) return Math.max(Z - (z < 0 && x > 2.4 && x < 8 ? 2.6 : 2.1), X - 9.3) > 0 ? 13.24 : 1e3; return y < 9.75 && y > 7.6 && X < 12 && Z < 4.6 && (Math.abs(Z - 3.864) < .62 || Math.abs(X - 11.24) < .62) ? 8.86 : 1e3; };
// 석축, 여장, 문루의 벽과 기둥에 막히는지. 정해지지 않으면 null을 돌려준다
export function gateSolid(p, m = .2) {
  const { x, y, z } = p, X = Math.abs(x), Z = Math.abs(z);
  if (x > 14 && x < 25.1 && z > -4.75 && z < .15) return y < ramp(x) + .5; if (x < -14 && x > -25.1 && z > -4.75 && z < -1.9) return y < ramp(X) + .5;      // 돌계단 위
  if (inBox(x, z, FOOT, .3)) return y < .9; if (X > 14.05 + m || Z > 6.35 + m) return null;
  if (y < 7.6) return !(X < 2.05 && y < 4.4 || X < 2.4 && Z < 3 && y < 5.6);
  if (y < 9.25 && (X > 13.42 - m || Z > 5.68 - m)) return !(x > 13 && EASTGATE(z)); if (y > 9.25 && y < 10.3 && X > 13.1 && z > -3.2 && z < .5) return true;      // 여장과 협문 지붕
  if (y > 18.4 || X > 11.6 + m || Z > 4.2 + m) return null;
  for (const [a, b, r, y0, y1] of COL) if (y > y0 && y < y1 && Math.hypot(x - a, z - b) < r + m) return true;
  const st = inBox(x, z, ST), h = inBox(x, z, HOLE, -.02);
  if (y < 12.1) { if (y > 8.92 && (Z > 3.55 || X > 10.95)) return true; if (st) { const s = stairY(x); return y < s + .5 && y > s - .45; } return y > 11.6 && !h; }
  if (y < F2 + .45) return !(h || st) || h && y < stairY(x) + .4; if (h && stairY(x) < y - 2.35) return true;      // 바닥 속, 계단 구멍의 난간
  if (Z > 2.86 - m * .3 || X > 10.24 - m * .3) return true; return y > 14.9;
}
// 바닥에서 2.4m 안에 있으면 걷는 것으로 보고 눈높이를 지키며 오르내린다. Q와 E로 눈높이를 바꾼다. 석축과 계단에서는 천천히 걷는다. out(x, z): 문 바깥 땅의 높이
export function walker({ camera, ctl, out }) {
  let tall = 1.5, was = false, qe = 0; addEventListener('keydown', e => { if (e.code === 'KeyQ' || e.code === 'KeyE') qe = 1; }); for (const n of ['keyup', 'blur']) addEventListener(n, () => qe = 0);
  const under = (x, z, y) => deck(x, z, y - .8) ?? out(x, z);
  return {
    ground: (x, z) => { const y = deck(x, z, camera.position.y - .8); return y === null ? out(x, z) + 1.5 : y + .8; },      // moveKeys에 넘길 가장 낮은 높이
    move(dt, keys) {
      const p = camera.position; if (!keys.free) { was = false; return; } if (!was) { was = true; tall = clamp(p.y - under(p.x, p.z, p.y), .75, 1.72); }
      const near = p.y - under(p.x, p.z, p.y) < 2.4, slow = !near ? 1 : inBox(p.x, p.z, ST, .4) && p.y > 8 ? .32 : deck(p.x, p.z, p.y - .8) === null ? 1 : .5; keys.move(dt * slow); const f = under(p.x, p.z, p.y); if (qe) { tall = clamp(p.y - f, .85, 2.2); return; } if (!near || p.y - f > 2.8) return;
      const k = clamp((Math.min(f + tall, lintel(p.x, p.z, p.y)) - p.y) * (1 - Math.exp(-dt * 11)), -dt * 7, dt * 7); p.y += k; ctl.target.y += k;
    },
  };
}
