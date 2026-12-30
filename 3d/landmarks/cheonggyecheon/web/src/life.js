import { rng } from '../../../../shared/noise.js';
import { People, crowd } from '../../../../shared/people.js';
import { Animals, around } from '../../../../shared/animals.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { giveWay } from '../../../../shared/character/index.js';
import { std } from './look.js';
import { LS } from './city.js';
import { D, P, at, EN, ES, TN, TS, FN, FS, HN, PATH, WATER, step, face, lowY, streetY, ST, inCanyon, inPlaza } from './geo.js';
// 사람과 동물, 차. 산책로의 사람은 높이를 길에 직접 적는다(거리와 위아래로 겹치므로)
const PI = Math.PI, TR = D.step3[2], RS = D.step3[1], R = rng(29), pt = (s, t, y) => { const [x, z] = P(s, t); return [x, y ?? at(PATH, s), z]; }, look = (a, b) => Math.atan2(a[2] - b[2], b[0] - a[0]);
const MIX = { man: 10, woman: 10, dress: 3, child: 3, traveler: 2, hiker: .4, hanbokF: .5, hanbokM: .3 };
// 산책로의 가운데 줄: 벽 쪽 등과 물가 사이
const lane = (sd, s, u = .5) => { const e = sd > 0 ? at(EN, s) : -at(ES, s), f = Math.min(sd > 0 ? at(FN, s) : at(FS, s), e + 4.6), a = e + .5, b = f - .7; for (const q of D.steps) if (q[0] === sd && s > Math.min(q[1], q[3]) - 1.5 && s < Math.max(q[1], q[3]) + 1.5) return sd * (e + .55 + .3 * u); if (s < 13 && sd > 0) return e + .5; return sd * (a + (b - a) * u); };
const walk = (sd, a, b, u = .5, d = 4) => { const r = [], n = Math.max(1, Math.round(Math.abs(b - a) / d)); for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; r.push(pt(s, lane(sd, s, u))); } return r; };
// 징검다리로 물을 건너는 길
const cross = r => { const Q = D.stones.filter(q => Math.abs(q[0] - r) < 1).sort((a, b) => a[1] - b[1]), w = at(WATER, r) + .24, p = at(PATH, r), n = at(EN, r), s = at(ES, r); return [pt(r, s - .5), pt(r, s + .30, p), pt(r, s + .62, p - RS), pt(r, s + 1.05, p - 2 * RS), ...Q.map(q => pt(q[0], q[1], w)), pt(r, n - 1.05, p - 2 * RS), pt(r, n - .62, p - RS), pt(r, n - .30, p), pt(r, n + .5)]; };
export class Life {
  constructor(scene, city, sun) {
    const L = [], ways = []; for (const [a, b] of [[14, 118], [60, 205], [150, 262], [228, 330], [290, 440], [380, 520], [470, 640], [560, 760], [680, 830], [800, 950]]) for (const sd of [1, -1]) { if (sd > 0 && a < 226 && b > 190 && a > 100) { ways.push(walk(1, Math.max(a, 226), Math.max(b, 262), .5)); ways.push(walk(1, a, 190, .5)); } else ways.push(walk(sd, a, b, .3 + .4 * R())); }
    // 광통교 밑: 돌기둥 사이의 판석 바닥
    ways.push([192, 200, 206, 212, 218, 226, 236].map(s => pt(s, 10.1))); ways.push([190, 200, 212, 224, 234].map(s => pt(s, 6)));
    crowd(104, MIX, 7).forEach((p, i) => L.push({ ...p, path: ways[i % ways.length], off: .1 + .35 * R(), speed: .85 + .5 * R() }));
    D.rows.forEach((r, i) => { const c = cross(r), ext = [...walk(-1, r - 22, r - 1.5, .5), ...c, ...walk(1, r + 1.5, r + 24, .5)]; crowd(i === 1 ? 3 : 2, { man: 3, woman: 3, child: 1.5, traveler: 1 }, 31 + i).forEach((p, k) => L.push({ ...p, path: ext, off: 0, speed: .62 + .12 * k, s: 26 * k + i * 3 })); });
    // 계단을 오르내리는 사람
    for (const q of D.steps.slice(0, 5)) { const [sd, s0, a, b] = q, d = Math.sign(b - a), F = s => sd > 0 ? at(FN, s) : at(FS, s), y1 = at(PATH, b), o = .78, l = Math.abs(b - a), path = [pt(s0 + d * .5, sd * (F(s0) + 1.6), 0), pt(s0 + d * .8, sd * (F(s0) - o), 0), pt(a, sd * (F(a) - o), 0), pt(a + d * 3.6, sd * (F(a) - o), y1 * .48), pt(a + d * 4.9, sd * (F(a) - o), y1 * .5), pt(b, sd * (F(b) - o), y1), ...walk(sd, b + d * 2, b + d * 24, .5)]; crowd(2, MIX, 51 + s0).forEach((p, i) => L.push({ ...p, path, off: .12, speed: .6, s: i * 14 })); }
    { const y = at(PATH, 10), t = 10.4, path = [[70, 0, -14.2], pt(-1.2, t, 0), pt(.1, t, 0), pt(3.8, t, y * .5), pt(5.2, t, y * .5), pt(8.95, t, y), pt(12, 9.6), ...walk(1, 16, 40, .5)]; crowd(3, MIX, 77).forEach((p, i) => L.push({ ...p, path, off: .3, speed: .62, s: i * 11 })); }
    // 물가 돌계단에 앉은 사람. 맨 아랫단에 앉으면 발이 물에 닿는다
    const busy = (s, sd) => sd > 0 && s > 186 && s < 226 || s < 10 || D.rows.some(r => Math.abs(s - r) < 1.6); let k = 0;
    for (const [a, b, den] of [[14, 42, .62], [72, 190, .50], [226, 240, .8], [317, 343, .6], [344, 390, .5], [426, 442, .5], [558, 574, .5], [692, 708, .5], [754, 770, .5], [894, 910, .4]]) for (let s = a; s < b; s += .72) for (const sd of [1, -1]) { if (R() > den * .55 || busy(s, sd) || !step(s)) continue; const E = sd > 0 ? at(EN, s) : -at(ES, s), T = sd > 0 ? at(TN, s) : -at(TS, s); if (E - T > 1.4) continue; const wet = R() < .5, p = at(PATH, s), t = E - (wet ? 2.35 : .30) * TR, q = pt(s, sd * t, wet ? p - 2 * RS - .43 : p - .44); L.push({ ...crowd(1, { man: 5, woman: 6, dress: 1, child: 1.6 }, 200 + k++)[0], act: 'sit', seat: wet ? .43 : .44, at: q, face: face(s) + (sd > 0 ? -PI / 2 : PI / 2) + (R() - .5) * .5 }); }
    // 구경하는 사람
    const st = (kind, act, s, t, S, T, y) => { const a = pt(s, t, y), b = pt(S, T); return { kind, act, at: a, face: look(a, b) }; };
    L.push(st('woman', 'photo', 27, -8.2, 3, 0), st('man', 'photo', 22, 5.8, 3, 0), st('man', 'look', 31, -8.6, 3, 1), st('child', 'look', 24.5, 5.2, 3, 1), st('traveler', 'photo', 238.6, 6.2, 214, 5), st('woman', 'look', 239.4, 7.4, 214, 6), st('man', 'photo', 588, 7.6, 590, 12), st('woman', 'look', 600, 8.4, 601, 12), st('child', 'look', 601.2, 8.2, 602, 12), st('dress', 'look', 566, 8.3, 566, 12), st('hanbokF', 'photo', 652, 7.4, 653, 12), st('man', 'talk', 668, 8.6, 669.2, 8.9), st('woman', 'talk', 669.2, 8.9, 668, 8.6), st('man', 'talk', 154, -10.4, 155.2, -10.1), st('woman', 'talk', 155.2, -10.1, 154, -10.4), st('woman', 'photo', 466, -5.8, 462, -12));
    // 나무다리에 기댄 사람
    const m = 284, a0 = at(ES, m) - .2, b0 = at(EN, m) + .2, fy = t => at(PATH, m) + .09 + .62 * Math.sin(PI * (t - a0) / (b0 - a0)); L.push({ kind: 'woman', act: 'lean', at: pt(m + .62, .3, fy(.3)), face: face(m) }, { kind: 'man', act: 'lean', at: pt(m + .62, 1.2, fy(1.2)), face: face(m) }, { kind: 'traveler', path: [...walk(-1, 262, m, .5), ...[0, .25, .5, .75, 1].map(u => pt(m - .4, a0 + (b0 - a0) * u, fy(a0 + (b0 - a0) * u))), ...walk(1, m, 304, .5)], off: 0, speed: .8 });
    this.low = new People(scene, std, L, { near: 9, far: 135, keep: 1.5, cast: false });
    // 거리: 보도와 광장
    const up = [], W = city.S.walks({ from: 1.6 }).filter(w => w.some(([x, , z]) => x > -90 && x < 1050 && z > -140 && z < 190)); crowd(150, { ...MIX, child: 1.4 }, 13).forEach((p, i) => { const w = W[Math.floor(R() * W.length)]; if (w) up.push({ ...p, path: w, off: .3 + .5 * R(), s: R() * 400 }); });
    const PW = [[[-36, -9], [-20, -6], [-2, -3], [20, 2], [44, -2.4], [62, -7]], [[-36, 4], [-18, 2], [6, 1], [30, 7.5], [60, 7]], [[-30, 22], [-10, 16.5], [14, 13], [40, 11], [62, 12.2]], [[-38, 28], [-24, 12], [-22, 0], [-34, -11]]]; crowd(36, MIX, 19).forEach((p, i) => up.push({ ...p, path: PW[i % 4].map(([x, y]) => [x, 0, -y]), off: .3 + R(), s: R() * 60 }));
    const u = (kind, act, x, y, X, Y) => ({ kind, act, at: [x, 0, -y], face: Math.atan2(Y - y, X - x) }); up.push(u('traveler', 'photo', -18, 2, -8, 9), u('woman', 'look', -16.6, 1.4, -8, 9), u('man', 'photo', 58, 11, 70, 3), u('child', 'look', 62.6, 6.6, 70, 3), u('woman', 'stand', 62.4, 7.8, 70, 3), u('man', 'talk', 22, 12, 23.2, 12.4), u('dress', 'talk', 23.2, 12.4, 22, 12), u('man', 'look', -4, -1, -8, 9));
    // 난간에 기대어 물길을 내려다보는 사람
    for (const [s, sd] of [[2, 0], [92, 1], [101, -1], [172, 1], [186, -1], [300, 1], [318, -1], [330, -1], [476, 1], [612, -1], [700, 1]]) if (sd) { const h = sd > 0 ? at(HN, s) : at(D_.HS, s), [x, z] = P(s, sd * (h + .75)); up.push({ kind: R() < .5 ? 'man' : 'woman', act: 'lean', at: [x, 0, z], face: face(s) + (sd > 0 ? -PI / 2 : PI / 2) }); }
    this.up = new People(scene, LS, up, { ground: streetY, near: 10, far: 150, keep: 1.6, cast: false });
    const w = (s, t) => pt(s, t, at(WATER, s)), wade = (s, t) => pt(s, t, at(WATER, s) - .10);
    this.A = new Animals(scene, std, [{ kind: 'heron', act: 'stand', at: wade(300.5, -3.1), face: face(300) + 2.6, shy: 4 }, { kind: 'egret', act: 'stand', at: wade(545.5, 2.7), face: face(545) - .6, shy: 4 }, { kind: 'heron', act: 'stand', at: wade(746.5, -2.6), face: face(746) + .4, shy: 4 }, ...[[262, 1.1], [264.2, .2], [265, 1.9], [480, -1], [482, .3], [662, 1.2], [664, .1], [812, -1], [928, .4]].map(([s, t]) => ({ kind: 'duck', act: 'swim', at: w(s, t), face: face(s) + PI + R(), r: 1.4, keep: (x, z) => { const [a, b] = ST(x, z); return b < at(TN, a) - .5 && b > at(TS, a) + .5; } })),
      ...around('pigeon', 22, [-24, 0, -6], 6), ...around('pigeon', 9, pt(168, 8.4), 2.4), ...around('sparrow', 9, pt(498, -7.4), 1.8), { kind: 'magpie', at: pt(588, -6.4) }, { kind: 'cat', act: 'lie', at: [pt(170, 0)[0], -1.40, P(170, 12.0)[1]], face: 1 }, { kind: 'cat', act: 'sit', at: pt(424.5, 8.8), face: -1.4 }, { kind: 'cat', act: 'roam', at: pt(716, -7.6), r: 1.4 }], {});
    this.cars = new Cars(scene, LS, traffic(city.S.roads, { gap: 40, mix: { sedan: 6, hatch: 2, suv: 5, van: 1.4, taxi: 2.4, minitruck: 1.6, truck: .3, bus: 1.2, bike: 1 } }), { ground: streetY, sun });
  }
  // cat: 돌아다니는 고양이의 자리나 null. 사람은 앞에서 멈추고, 새는 다가가면 날아간다
  update(dt, hour, camera, cat = null) {
    const e = camera.position, h = hour, c = h < 5.5 ? .10 : h < 8 ? .35 : h < 11 ? .7 : h < 22 ? 1 : .45; this.low.share = c; this.up.share = c; this.low.update(dt, e); this.up.update(dt, e); giveWay(this.low.list, cat, 1.3, dt); giveWay(this.up.list, cat, 1.3, dt); this.A.update(dt, e, cat ? [...this.low.list, { at: [cat.x, cat.y, cat.z] }] : this.low.list); this.cars.share = flow(h); this.cars.update(dt, camera);
  }
}
import { HS } from './geo.js'; const D_ = { HS };
