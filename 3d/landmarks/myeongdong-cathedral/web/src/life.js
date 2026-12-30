import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { People, crowd } from '../../../../shared/people.js';
import { Animals, around } from '../../../../shared/animals.js';
import { giveWay } from '../../../../shared/character/index.js';
import { folk, folkIn } from './look.js';
import { W, hill, floorAt } from './geo.js';
// 사람과 비둘기. 마당과 거리(out), 성당 안(room)을 따로 묶는다. 특정한 사람이나 성직자는 만들지 않는다
const PI = Math.PI, R = rng(41), MIX = { man: 8, woman: 9, dress: 2.6, child: 1.8, traveler: 3.4, hiker: .3, hanbokF: .3 }, pick = a => a[Math.floor(R() * a.length)];
const face = (x, y, X, Y) => Math.atan2(Y - y, X - x), stand = (kind, act, x, y, X, Y, h) => ({ kind, act, at: W(x, y, h ?? floorAt(x, y, hill(x, y) + .1)), face: face(x, y, X, Y) });
// 길을 0.8m마다 끊어 계단과 비탈의 높이를 적는다
export const way = P => { const r = []; let f = hill(...P[0]) + .3; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / .8)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a + (c - a) * k / n, y = b + (d - b) * k / n; f = floorAt(x, y, f, .5) ?? f; r.push(W(x, y, f)); } } return r; };
export const PATHS = [
  [[-91, -3.4], [-80, -3.4], [-70, -3.4], [-56, -3.4], [-46, -3.4], [-35, -3.4], [-22, -3], [-10, -5]], [[-90, 1.5], [-80, -2], [-68, -2.2], [-50, -2.2], [-34, -2.2], [-20, 0], [-9, 7], [-4, 14], [6, 19], [30, 19]],
  [[-8, -11], [4, -20], [30, -19.6], [58, -20], [71, -12], [73, 0], [70, 13], [58, 20], [30, 19.6], [4, 20], [-8, 11], [-11, 0], [-8, -11]], [[-22, -31], [-12, -26], [-9, -12], [-7, -3]], [[-28, -6], [-20, -1], [-10, 6], [-7, 14], [2, 24]], [[4, -20], [40, -20], [62, -20], [73, -8], [75.4, -2]],
  [[-32, 1], [-16, 1.5], [-7, 1.2]], [[-30, -9], [-14, -14], [6, -22], [30, -26]]
];
export class Life {
  constructor(scene, city) {
    const up = [], WK = city.S.walks({ from: 1.5 }).map(w => w.filter(([x, , z]) => Math.hypot(x, z) < 420)).filter(w => w.length > 4); crowd(190, MIX, 13).forEach(p => { const w = pick(WK); up.push({ ...p, path: w.map(([x, , z]) => [x, hill(x, -z) + .02, z]), off: .3 + .6 * R(), s: R() * 400 }); });
    const PW = PATHS.map(way); crowd(64, MIX, 19).forEach((p, i) => up.push({ ...p, path: PW[i % PW.length], off: (R() - .5) * 2.0, s: R() * 200, speed: .85 + .45 * R() }));
    up.push(stand('man', 'photo', -26, -4, 5, 0), stand('woman', 'stand', -21, -1.6, -26, -4), stand('child', 'look', -20.4, -.8, 5, 0), stand('traveler', 'look', -18.8, 6.4, 5, 2), stand('woman', 'photo', -17.6, 4.2, 5, 2), stand('dress', 'talk', -13, -10.5, -12, -11.4), stand('man', 'talk', -12, -11.4, -13, -10.5), stand('woman', 'talk', -11.8, -10.1, -12.6, -11), stand('hanbokF', 'photo', -30, 6, 0, 0), stand('man', 'look', -31.5, -5.5, 5, 0), stand('woman', 'greet', 75.6, -.7, 82, 0), stand('man', 'stand', 75.2, 1.3, 82, 0), stand('dress', 'stand', 77.2, -3.0, 78.6, -3.1), stand('woman', 'stand', 77.3, 3.4, 78.6, 3.1), stand('traveler', 'photo', -78, 1.5, -20, -3), stand('woman', 'talk', -83, 4, -82, 5), stand('man', 'talk', -82, 5, -83, 4), stand('child', 'stand', -81.6, 3.8, -83, 4));
    for (const [x, y, f] of [[14, -17.6, 1], [22, -17.6, 1], [46, -17.6, 1], [16, 17.6, -1], [36, 17.6, -1]]) for (const d of [-.45, .45]) if (R() < .7) up.push({ ...crowd(1, MIX, 60 + up.length)[0], act: 'sit', seat: .43, at: W(x + d, y, hill(x, y)), face: f * PI / 2 });
    this.up = new People(scene, folk, up, { near: 12, far: 230, keep: 1.7, cast: false });
    this.A = new Animals(scene, folk, [...around('pigeon', 22, W(-16, -4, 0), 5.5), ...around('pigeon', 12, W(-6, 15, 0), 3), ...around('pigeon', 8, W(-82, 0, -7.38), 3), ...around('sparrow', 9, W(74, 4, 0), 2.4), { kind: 'magpie', at: W(40, 22, 0) }, { kind: 'magpie', at: W(84, -8, 0) }, { kind: 'pigeon', act: 'fly', at: W(5, 0, 33), r: 26 }, { kind: 'pigeon', act: 'fly', at: W(5, 0, 36), r: 30 }, { kind: 'pigeon', act: 'fly', at: W(8, 0, 30), r: 24 }], { ground: (x, z) => floorAt(x, -z, hill(x, -z) + .2) });
    // 나는 새는 카메라에서 4m 안으로 들어오지 않게 비켜 간다
    const A = this.A, wing = A.wing.bind(A); A.wing = (a, dt, ease) => { wing(a, dt, ease); const e = this.eye; if (!a.air || !e) return; const v = [a.at[0] - e.x, a.at[1] - e.y, a.at[2] - e.z], d = Math.hypot(...v), u = a.air.u; if (d > 6 || d < 1e-3) return; const k = a.air.circle ? 1 : Math.min(1, u * 5, (1 - u) * 5), f = 1 + ((4 + d / 3) / d - 1) * k; a.at = [e.x + v[0] * f, e.y + v[1] * f, e.z + v[2] * f]; };
  }
  // 안의 사람: 의자에 앉아 기도하는 사람, 무릎 꿇은 사람, 촛불 앞에 선 사람, 옆 복도를 천천히 걷는 사람
  indoor(parent, seats) {
    const r = [], F = .9; let n = 0; for (const [x, y] of seats) { const near = Math.max(0, Math.min(1, (x - 14) / 26)); if (R() > .05 + .16 * near) continue; n++; r.push({ ...crowd(1, { man: 5, woman: 7, dress: 1.4, child: .6 }, 300 + n)[0], act: 'sit', seat: .45, at: W(x, y, F), face: 0 }); }
    r.push(stand('woman', 'greet', 56.2, 7.4, 57.5, 9, F), stand('man', 'stand', 55.6, 8.6, 57.5, 9, F), stand('traveler', 'look', 14.6, 0.4, 40, 0, F), stand('woman', 'look', 13.8, -1.1, 40, 0, F), stand('dress', 'look', 24, 8.4, 24, 12, F), stand('man', 'look', 34.5, -8.4, 34.5, -12, F), stand('woman', 'stand', 47.6, 6.6, 58, 0, F));
    const I = [[[13, 8], [22, 8], [32, 8], [40, 8], [46, 8.4]], [[13, -8], [24, -8], [36, -8], [45, -8.4]], [[14, 0], [22, 0], [31, 0], [40.5, 0]]].map(P => { const q = []; for (let i = 1; i < P.length; i++) for (let k = i > 1 ? 1 : 0; k <= 8; k++) q.push(W(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k / 8, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k / 8, F)); return q; });
    crowd(9, MIX, 91).forEach((p, i) => r.push({ ...p, path: I[i % 3], off: (R() - .5) * .8, s: R() * 60, speed: .6 + .2 * R() })); this.room = new People(parent, folkIn, r, { near: 11, far: 90, keep: 1.6, cast: true }); this.room.update(0, new THREE.Vector3(1e6, 0, 0));
  }
  get all() { return this.room ? [this.up, this.room] : [this.up]; }
  // cat: 돌아다니는 고양이의 자리나 null. 사람은 앞에서 멈추고, 새는 다가가면 날아간다
  update(dt, hour, e, zone, cat = null) {
    const h = hour; this.up.share = h < 4.6 ? .05 : h < 6.5 ? .3 : h < 9.5 ? .8 : h < 21 ? 1 : h < 23 ? .55 : .2; if (this.room) this.room.share = h < 5.8 ? 0 : h < 8 ? .7 : h < 21 ? 1 : h < 22 ? .3 : 0;
    this.eye = e; if (zone[0]) { this.up.update(dt, e); giveWay(this.up.list, cat, 1.3, dt); this.A.update(dt, e, cat ? [...this.up.list, { at: [cat.x, cat.y, cat.z] }] : this.up.list); } if (zone[1] && this.room) { this.room.update(dt, e); giveWay(this.room.list, cat, 1.3, dt); }
  }
}
