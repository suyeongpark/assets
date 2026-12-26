import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { track, height, Path } from './geo.js';
import { ROADS, RK, NEAR } from './land.js';
import { std } from './look.js';
// 달리는 차. 차의 모양과 달리는 법은 공용 자동차(3d/shared/cars.js)를 쓴다. 먼 시가지는 land.js의 길 띠가 불빛의 흐름만 그린다
export const LOOP = new Path(track('loop')); const LIFT = .35, STOP = [226, -20];

// ── 시가지의 길: 지도에서 조각난 길을 곧게 이어지는 것끼리 한 줄로 잇는다
function chains() {
  const L = []; ROADS.forEach((P, r) => { const lv = RK[r * 4], w = RK[r * 4 + 1] / 4, one = RK[r * 4 + 2] & 1; let run = []; const cut = () => { if (run.length > 1) L.push({ lv, w, one, p: run }); run = []; }; for (const p of P) Math.hypot(p[0], p[1]) < NEAR ? run.push(p) : cut(); cut(); });
  const key = p => Math.round(p[0]) + ',' + Math.round(p[1]), ends = new Map(), add = c => { for (const e of [0, 1]) { const k = key(e ? c.p.at(-1) : c.p[0]); ends.has(k) || ends.set(k, new Set()); ends.get(k).add(c); } }, drop = c => { for (const p of [c.p[0], c.p.at(-1)]) ends.get(key(p))?.delete(c); }; L.forEach(add);
  const dir = (p, tail) => { const a = tail ? p.at(-1) : p[0], b = tail ? p.at(-2) : p[1], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / l, (a[1] - b[1]) / l]; }, all = new Set(L);
  for (const c of L) { if (!all.has(c)) continue; for (let on = true; on;) { on = false; for (const tail of c.one ? [true] : [true, false]) { const d = dir(c.p, tail), at = ends.get(key(tail ? c.p.at(-1) : c.p[0])); let best = null, top = .86; for (const o of at) { if (o === c || o.lv !== c.lv || !!o.one !== !!c.one || Math.abs(o.w - c.w) > 4) continue; for (const t of o.one ? [false] : [false, true]) { if (key(t ? o.p.at(-1) : o.p[0]) !== key(tail ? c.p.at(-1) : c.p[0])) continue; const e = dir(o.p, t), q = -(d[0] * e[0] + d[1] * e[1]); if (q > top) { top = q; best = [o, t]; } } }
    if (best) { const [o, t] = best, q = t ? [...o.p].reverse() : o.p; drop(c); drop(o); all.delete(o); c.p = tail ? [...c.p, ...q.slice(1)] : [...[...q].reverse(), ...c.p.slice(1)]; c.w = Math.min(c.w, o.w); add(c); on = true; } } } }
  return [...all].filter(c => { c.s = [0]; c.p.forEach((p, i) => { if (i) c.s.push(c.s[i - 1] + Math.hypot(p[0] - c.p[i - 1][0], p[1] - c.p[i - 1][1])); }); return c.s.at(-1) > (c.lv > 2 ? 90 : 60); });
}
// 큰길끼리 만나는 곳의 신호: 한쪽이 빨간불이면 다른 쪽은 파란불이다
function signals(C, time) {
  const big = C.filter(c => c.lv < 3); for (const c of C) { c.stops = []; c.b = [Math.min(...c.p.map(p => p[0])), Math.max(...c.p.map(p => p[0])), Math.min(...c.p.map(p => p[1])), Math.max(...c.p.map(p => p[1]))]; }
  const add = (c, s, m, red) => { const L = c.s.at(-1); if (s > 25 && s < L - 25 && !c.stops.some(q => Math.abs(q.x - s) < 45)) c.stops.push({ x: s, s: s - m, back: L - s - m, red }); };
  big.forEach((a, n) => { for (let m = n + 1; m < big.length; m++) { const b = big[m]; if (a.b[0] > b.b[1] || b.b[0] > a.b[1] || a.b[2] > b.b[3] || b.b[2] > a.b[3]) continue;
    for (let i = 1; i < a.p.length; i++) { const [x0, y0, z0] = a.p[i - 1], [x1, y1] = a.p[i], ux = x1 - x0, uy = y1 - y0; for (let j = 1; j < b.p.length; j++) { const [X0, Y0, Z0] = b.p[j - 1], [X1, Y1] = b.p[j]; if (Math.abs(X0 - x0) > 40 || Math.abs(Y0 - y0) > 40) continue; const vx = X1 - X0, vy = Y1 - Y0, D = ux * vy - uy * vx; if (Math.abs(D) < .42 * Math.hypot(ux, uy) * Math.hypot(vx, vy) || Math.abs(z0 - Z0) > 3) continue; const t = ((X0 - x0) * vy - (Y0 - y0) * vx) / D, u = ((X0 - x0) * uy - (Y0 - y0) * ux) / D; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const f = Math.round(x0 / 90) * 7 + Math.round(y0 / 90) * 3, ph = () => ((time.t + f) % 44 + 44) % 44; add(a, a.s[i - 1] + t * Math.hypot(ux, uy), b.w / 2 + 5, () => ph() > 20); add(b, b.s[j - 1] + u * Math.hypot(vx, vy), a.w / 2 + 5, () => { const p = ph(); return p < 22 || p > 42; }); } } } });
}
export class Drive {
  constructor(city, park, sun) {
    const time = this.time = { t: 0 }, C = chains(); signals(C, time); const gap = [60, 58, 85, 420], roads = C.map(c => { const lanes = Math.max(1, Math.min(4, Math.round((c.one ? c.w : c.w / 2) / 3.3))), lw = c.one ? c.w / lanes : c.w / 2 / lanes; return { path: c.p.map(([x, y, z]) => [x, z + LIFT, -y]), lanes, lw: Math.min(3.4, lw), two: !c.one, speed: [17, 13, 11, 6][c.lv], gap: gap[c.lv], stops: c.stops, ...(c.lv > 2 && { mix: { sedan: 5, suv: 4, hatch: 2, minitruck: 1.5, taxi: .5, bike: 1 } }) }; });
    this.city = new Cars(city, std, traffic(roads), { sun, far: 2600, haze: 7000 });
    // 남산공원길에는 일반 차가 들어오지 못한다. 순환버스가 대부분이고 가끔 관광버스가 오른다. 정상 정류장에 잠시 선다
    let s0 = 0, d0 = 1e9; for (let s = 0; s < LOOP.L; s += 2) { const [x, y] = LOOP.at(s), d = Math.hypot(x - STOP[0], y - STOP[1]); if (d < d0) { d0 = d; s0 = s; } }
    const path = []; for (let s = 0; s <= LOOP.L; s += 6) { const [x, y, z] = LOOP.at(s); path.push([x, z, -y]); }
    const L = traffic([{ path, lanes: 1, lw: 3, off: 0, speed: 7.5, gap: LOOP.L / 6, mix: { bus: 6, coach: 1 }, stops: [{ s: s0 + 4, red: () => time.t % 34 < 13 }] }]); let n = 0; for (const c of L) if (c.kind === 'bus') c.col = n++ % 2 ? [.045, .30, .10] : [.66, .47, .04];
    this.park = new Cars(park, std, L, { sun, ground: (x, z) => height(x, -z) + .05 }); this.all = [this.city, this.park];
  }
  update(dt, cam, hour, lamp) { this.time.t += dt; this.city.share = flow(hour); this.park.share = hour > 5 && hour < 23.5 ? 1 : .2; for (const c of this.all) { c.lamp = lamp; c.update(dt, cam); } }
  hit(p) { return this.all.some(c => c.hit(p)); }
}
