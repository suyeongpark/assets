import { People, crowd } from '../../../../shared/people.js';
import { rng } from '../../../../shared/noise.js';
import { floor, W, track } from './geo.js';
import { std } from './look.js';
import { ROOM, Z } from './room.js';
// 사람: 광장과 데크를 걷는 사람, 자물쇠를 거는 사람, 의자에 앉은 사람, 전망층의 관람객, 케이블카의 손님. 몸과 자세는 공용 people.js
const TA = .2653, PI = Math.PI, P3 = (L, z) => L.map(([x, y, h]) => [x, z ?? h ?? floor(x, y), -y]);
// 길 [x 동쪽, y 북쪽]
const PLAZA = [[-6, 71], [14, 72.8], [23, 75.6], [34, 80], [46, 73], [36, 64], [20, 60], [9, 55], [-3, 46], [-19, 50], [-28, 57], [-35, 63], [-29, 68], [-16, 71]], IN = [[0, 20], [-2.5, 31], [-1, 45], [9, 56], [14, 72]], CROSS = [[-26, 50], [-15, 53], [3, 54], [22, 58], [42, 64]], EAST = [[72, 9], [53, 5], [51, -7], [66, -3.5]];
const TERR = [[-8, -20.9], [-28, -20.9], [-28.6, -20.9]].map(q => W(...q)), TERR2 = [[-27, -11], [-27, -15.8], [-14, -16.6], [4, -16.4]].map(q => W(...q)), TERR3 = [[24, -14], [28, -6], [23, 1]].map(q => W(...q));
// 등받이 의자: summit.py의 bench 자리와 같다. a: 의자의 방향
const BENCH = [[-14, 77, .6], [-28, 72, .35], [20, 88.5, 0], [30, 87.2, -.1], [-20, 49, .25], [34, 72, 1.2], [-36, 66, -1.2], [-2, 50, .25], [24, 62, .2]], TABLE = [[10, -20.4], [13, -18.4], [16.2, -20.4], [19, -18.5], [22.3, -20.4], [28.6, -13], [29.4, -8], [30.4, -3], [24.5, -14.8], [-20.5, 6], [-28, 5.5]];
export class Folk {
  constructor(scene) {
    const r = rng(21), L = [], add = (kind, x, y, face, act, more) => { L.push({ kind, at: [x, more?.z ?? floor(x, y), -y], face, act, ...more }); }, walk = (n, path, w, seed, loop, mix) => crowd(n, mix, seed).forEach(p => { L.push({ ...p, path: P3(path), loop, off: loop ? .4 + r() * w : .3 + r() * w }); });
    walk(20, PLAZA, 2.2, 1, true, { man: 4, woman: 4, dress: 2, child: 1, hiker: 2, traveler: 1 }); walk(16, IN, 1.4, 2); walk(12, CROSS, 1.2, 3, false, { man: 3, woman: 3, dress: 1, hanbokF: 1, hanbokM: .6 }); walk(6, EAST, 1, 4); walk(3, TERR, .15, 5); walk(5, TERR2, .15, 6); walk(4, TERR3, .5, 7); walk(8, track('path').slice(2, -4), .7, 8, false, { hiker: 3, man: 2, woman: 2 });
    // 자물쇠 난간 앞: 거는 사람과 사진 찍는 사람
    [[-24, 'lean'], [-22.9, 'talk'], [-17, 'photo'], [-12.5, 'lean'], [-3, 'lean'], [1.4, 'photo'], [5, 'lean']].forEach(([u, act], i) => { const [x, y] = W(u, -21.5); add(['woman', 'man', 'dress', 'man', 'woman', 'man', 'child'][i], x, y, TA - PI / 2 + (act === 'talk' ? 1.1 : 0), act); }); [[-31.4, -9, PI], [-31.4, -3.4, PI], [-29, -16.2, -.5]].forEach(([u, v, a], i) => { const [x, y] = W(u, v); add(['man', 'woman', 'dress'][i], x, y, TA + a, i ? 'photo' : 'look'); });
    // 옥상 데크의 탁자와 광장의 의자
    TABLE.forEach(([u, v], i) => { const [x, y] = W(u, v), n = i % 2 ? 4 : 3; for (let k = 0; k < n; k++) if (r() < .55) { const a = TA + k * PI / 2 + .1; add(['man', 'woman', 'dress', 'woman'][(i + k) % 4], x + Math.cos(a) * .80, y + Math.sin(a) * .80, a + PI, 'sit', { seat: .455 }); } });
    BENCH.forEach(([x, y, a], i) => { for (const s of [-.45, .42]) if (r() < .72) add(['woman', 'man', 'hiker', 'child', 'dress'][(i * 2 + (s > 0)) % 5], x + Math.cos(a) * s, y + Math.sin(a) * s, a + PI / 2, 'sit', { seat: .46 }); }); for (const x of [2.6, 6.4, 10.5]) add('woman', 7 + x - 7, 85.6, -PI / 2 + PI, 'sit', { seat: .46 });
    // 탑을 올려다보거나 사진 찍는 사람, 팔각정과 북쪽 난간의 사람
    [['man', -8, 58, 'photo', -1.43], ['dress', -7.2, 53.4, 'greet', 1.4], ['woman', 12, 64, 'look', -1.75], ['child', 13, 63.6, 'look', -1.75], ['hanbokF', -41.6, 46.3, 'stand', -.6], ['hanbokM', -40.9, 47.2, 'stand', -.6], ['traveler', 6, 40, 'look', -1.6], ['hiker', 41, 85.6, 'lean', 1.4], ['woman', 24.4, 90.6, 'lean', 1.5], ['man', 25.3, 90.6, 'lean', 1.5], ['man', -50.6, 52.4, 'talk', .4], ['woman', -49.4, 52.9, 'talk', 3.5], ['woman', 62, 2, 'photo', -1.2], ['man', 48, 69.5, 'talk', -2]].forEach(([k, x, y, act, f]) => add(k, x, y, f, act === 'greet' ? 'stand' : act));
    const lamp = (o, p) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.78,.52)*uLamp*(.10+1.5*lamps(vW))*(.65+.35*vN0.y);' });
    this.out = new People(scene, lamp, L, { near: 26, far: 420, keep: 1.0, cast: false });
    // 전망층
    const I = [], put = (kind, R, a, act, f = 0, more) => I.push({ kind, at: [R * Math.cos(a), Z, -R * Math.sin(a)], face: a + f, act, ...more }), kinds = ['woman', 'man', 'dress', 'man', 'child', 'woman', 'traveler', 'hanbokF']; [.12, .55, .62, 1.18, 1.5, 2.2, 2.28, 2.9, 3.6, 4.05, 4.4, 4.48, 5.05, 5.62, 5.7, 6.05].forEach((a, i) => put(kinds[i % 8], 13.86, a, ['lean', 'photo', 'lean', 'look', 'photo', 'lean', 'talk', 'photo'][i % 8], i % 8 === 6 ? -1.4 : 0));
    [[.86, 'woman'], [.95, 'man'], [2.56, 'dress'], [5.16, 'man'], [5.25, 'child']].forEach(([a, k]) => put(k, 9.86, a, 'sit', 0, { seat: .46 })); put('woman', 8.28, 3.3, 'stand', 0, { at: [8.1 * Math.cos(3.3), Z + .16, -8.1 * Math.sin(3.3)] }); put('man', 9.75, 3.45, 'stand', PI);
    const ring = R => Array.from({ length: 40 }, (_, i) => [R * Math.cos(i / 40 * 2 * PI), Z, -R * Math.sin(i / 40 * 2 * PI)]); crowd(6, { man: 2, woman: 2, dress: 1, child: 1 }, 5).forEach((p, i) => I.push({ ...p, path: ring(i % 2 ? 12.75 : 10.9), loop: true, off: 0, speed: (i % 2 ? -1 : 1) * (.55 + i * .05), s: i * 11.5 }));
    const lit = ROOM('Body'); this.inn = new People(scene, (o, p) => std(o, { ...p, ...lit }), I, { near: 14, far: 40, keep: .9, cast: false });
    // 케이블카: 차마다 다섯. 자리는 차에 매달린 좌표(앞, 옆)
    this.seat = [[-.5, -.72, 'photo', PI / 2], [-1.7, .72, 'look', -PI / 2], [-1.9, -.70, 'stand', PI / 2], [.35, .74, 'photo', -PI / 2], [-2.1, .1, 'stand', PI]]; this.car = new People(scene, (o, p) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.66)*uLamp*.30*(.7+.3*vN0.y);' }), [0, 1].flatMap(c => this.seat.map(([, , act], i) => ({ kind: ['woman', 'man', 'dress', 'child', 'traveler'][(i + c) % 5], at: [0, 0, 0], act }))), { near: 20, far: 300, keep: .55, cast: false, blob: 0 });
  }
  update(dt, eye, mode, night, life) {
    this.inn.root.visible = mode === 'deck'; this.out.root.visible = mode !== 'deck'; if (mode === 'deck') { this.inn.update(dt, eye); this.car.root.visible = false; return; } this.car.root.visible = true; this.out.share = 1 - .5 * night; this.out.update(dt, eye);
    for (let c = 0; c < 2; c++) { const [x, y, z, , , , a] = life.car(c), h = life.heading(c), C = Math.cos(h), S = Math.sin(h); this.seat.forEach(([u, v, , f], i) => { const p = this.car.list[c * 5 + i]; p.at[0] = x + u * C - v * S; p.at[1] = z + .12 - 5.15 + .10; p.at[2] = -(y + u * S + v * C); p.face = h - f; }); } this.car.update(dt, eye);
  }
}
