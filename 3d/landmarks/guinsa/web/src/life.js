import * as THREE from 'three';
import { std, U } from './look.js';
import { S } from './day.js';
import { M, floorAt, soil } from './site.js';
import { People } from '../../../../shared/people.js';
import { Cars } from '../../../../shared/cars.js';
import { rng } from '../../../../shared/noise.js';
import { giveWay } from '../../../../shared/character/index.js';
// 사람과 차. 길을 오르내리는 방문객, 스님, 마당에서 합장하는 신도, 법당의 예불, 어귀와 일주문 사이를 오가는 셔틀버스
const Y = p => [p[0], p[2], -p[1]], cat = (...L) => { const r = []; for (const l of L) for (const p of l) if (!r.length || Math.hypot(p[0] - r.at(-1)[0], p[1] - r.at(-1)[1]) > .8) r.push(p); return r; };
const near = (L, x, y) => { let b = 0, d = 1e9; L.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; b = i; } }); return b; };
const R0 = M.path.road, g0 = near(R0, 148, 376), g1 = near(R0, 185, 327);
// 걸어 오르는 길: 어귀 - 일주문 - 사천왕문 - 대법당 밑 - 공양간 마당 - 골목 - 돌계단 - 대조사전 앞
const at = Object.fromEntries(M.chunks.map(c => [c.id, c.at])), front = (id, u, v, z) => { const [x, y, h, r] = at[id], c = Math.cos(r), s = Math.sin(r); return [x + u * c - v * s, y + u * s + v * c, h + z]; };
export const WALK = cat(M.path.low, [[97.5, 548, -52.6], [96, 525, -52], [96, 500, -50.9]], R0.slice(0, g0), M.path.gatewalk, R0.slice(g1), M.path.up1, [[46, 17, 58], [38, 2, 58], [30.5, -9, 58], [25.5, -20, 58], [23, -31, 58], [22, -39, 58.1]], M.path.lane.slice(1), M.path.up2, [[-28.6, -149, 100]], M.path.up3, M.path.up4, [[-71, -172, 116], [-73, -190, 116], [-78, -208, 116], front('daejo', 0, 20, -1.7), front('daejo', 0, 14.5, -1.7), front('daejo', 0, 11.6, 0), front('daejo', 0, 8.2, .1)]);
const J = (L, i, j) => L.slice(i, j).map(Y), front3 = (id, u, v, z) => Y(front(id, u, v, z)), faceIn = id => at[id][3] - Math.PI / 2;
export function life(scene, sun) {
  const r = rng(21), n = WALK.length, folk = [], K = ['man', 'woman', 'hiker', 'man', 'woman', 'dress', 'child', 'traveler', 'hanbokF', 'monk', 'woman', 'man', 'hiker', 'monk'];
  for (let i = 0; i < 40; i++) { const a = Math.floor(r() * (n - 40)), b = Math.min(n - 5, a + 26 + Math.floor(r() * 40)), p = J(WALK, a, b); if (r() < .5) p.reverse(); folk.push({ kind: K[i % K.length], path: p, off: (r() - .3) * 1.1, speed: .7 + r() * .4, s: r() * 60, tag: K[i % K.length] === 'monk' ? 'monk' : 'day' }); }
  const put = (kind, x, y, z, face, act, tag = 'day', o = {}) => folk.push({ kind, at: [x, z, -y], face, act, tag, ...o }), q = (k, id, u, v, z, act, tag, d = 0, o) => { const [x, y, h] = front(id, u, v, z); put(k, x, y, h, faceIn(id) + d, act, tag, o); };
  // 대조사전 마당
  q('hanbokF', 'daejo', -1.4, 15.6, -1.7, 'greet'); q('man', 'daejo', 1.2, 16.4, -1.7, 'greet'); q('woman', 'daejo', 3.4, 21, -1.7, 'photo'); q('dress', 'daejo', -5, 23, -1.7, 'look'); q('child', 'daejo', -4.2, 23.4, -1.7, 'look'); q('monk', 'daejo', 6, 13.6, -1.7, 'stand', 'monk', 2.4); for (const [k, x, y, f, a] of [['man', -52, -205, 2.8, 'photo'], ['woman', -53, -203.6, -.5, 'stand'], ['hiker', -45, -230, 2.6, 'look'], ['woman', -58, -190, 1, 'talk'], ['woman', -56.8, -189.4, 4.0, 'talk'], ['hanbokF', -50.8, -179.2, -1.4, 'greet']]) put(k, x, y, 116, f, a);
  // 공양간 마당과 장독대
  for (const [k, x, y, f, a] of [['woman', 34, -13, .8, 'talk'], ['hanbokF', 35.2, -12.4, 3.8, 'talk'], ['monk', 40, -6, 2, 'stand'], ['man', 46, -20, 1.2, 'look'], ['woman', 30.6, -25, 2.8, 'stand'], ['child', 47.4, -20.6, 1.2, 'look']]) put(k, x, y, 58, f, a);
  // 대법당 앞과 설법보전 마당
  for (const [k, x, y, f, a] of [['man', 74.5, 65, 0, 'greet'], ['woman', 74.6, 67, -.1, 'greet'], ['dress', 73, 76, -.6, 'photo']]) put(k, x, y, soil(x, y), f, a); for (const [k, u, v, a, d] of [['man', -3, 16.6, 'look', 0], ['woman', 6.5, 14.8, 'greet', 0], ['hanbokF', -7, 14.6, 'greet', 0], ['monk', 9, 18, 'stand', 1.5], ['woman', 2.2, 18.5, 'photo', 0]]) q(k, 'seolbeop', u, v, -2, a, k === 'monk' ? 'monk' : 'day', d);
  // 어귀
  for (const [k, x, y, f, a] of [['traveler', 76, 505, 2, 'stand'], ['woman', 77.2, 506, 4.2, 'talk'], ['hiker', 78, 512, 5, 'stand'], ['man', 93, 547, 1.5, 'photo'], ['woman', 88, 490, 5, 'stand'], ['child', 88.8, 490.4, 5, 'look'], ['man', 158, 352, 2.0, 'photo'], ['woman', 160.4, 365.4, 5, 'photo']]) put(k, x, y, soil(x, y), f, a);
  // 법당 안: 예불. 저녁에는 자리를 채운다
  const RITE = []; for (let i = 0; i < 18; i++) for (let j = 0; j < 6; j++) { if (Math.abs(i - 8.5) < .9 && !j || r() < .30) continue; const k = ['hanbokF', 'woman', 'man', 'monk', 'hanbokM'][Math.floor(r() * (j < 1 ? 5 : 4.4))]; q(j < 1 ? 'monk' : k, 'seolbeop', (i - 8.5) * 1.5, -.4 + j * 1.25, .44, 'kneel', 'in1'); RITE.push([folk.at(-1), (i + j) * .11]); if (r() < .78) folk.at(-1).tag = 'in1e'; }
  q('monk', 'seolbeop', 0, -.6, .44, 'greet', 'in1'); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { if (r() < .45) continue; q(j ? ['woman', 'man', 'hanbokF'][Math.floor(r() * 3)] : 'monk', 'daejo', (i - 2.5) * 1.25, 2.4 + j * 1.1, .5, 'kneel', 'in0'); RITE.push([folk.at(-1), i * .2 + j * .3]); }
  const people = new People(scene, (a, b) => std(a, { ...b, snow: false }), folk, { near: 16, far: 230, cast: false });
  // 차: 세워 둔 차와 셔틀버스
  const cars = [], pk = ['sedan', 'suv', 'hatch', 'sedan', 'van', 'suv']; for (let i = 0; i < 17; i++) { if (r() < .22) continue; const t = i * 2.65 - 21.2, y = 524 + t; cars.push({ kind: pk[i % 6], at: [81.5 + t * .20, soil(81.5 + t * .20, y), -y], face: -.21 + (i % 3 ? 0 : Math.PI) }); } for (const [k, x, y, f] of [['coach', 99.5, 541, 1.45], ['coach', 99.8, 526, 1.5], ['minitruck', 101, 512, 1.5]]) cars.push({ kind: k, at: [x, soil(x, y), -y], face: f });
  const way = cat(M.path.low, [[97.5, 548, -52.6], [93, 525, -52], [93, 500, -50.9]], R0).map(Y), len = [0]; for (let i = 1; i < way.length; i++) len.push(len[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2])); const total = len.at(-1), bus = { kind: 'bus', at: [...way[4]], face: 0, lamp: true, col: [.80, .80, .74], pace: 0 }; cars.push(bus); const C = new Cars(scene, (a, b) => std({ ...a, name: 'Vehicle' }, { ...b, snow: false }), cars, { sun });
  const pos = s => { s = Math.min(total, Math.max(0, s)); let i = 1; while (len[i] < s && i < len.length - 1) i++; const t = (s - len[i - 1]) / (len[i] - len[i - 1]); return way[i].map((v, k) => way[i - 1][k] + (v - way[i - 1][k]) * t); };
  const A0 = 30, A1 = total - 26, GO = 70, REST = 16, T = 2 * (GO + REST); let last = 0;
  // 스물 몇 초쯤 서 있다가 골짜기를 오르내린다. 길이 좁아 한 대만 다닌다
  function shuttle(t, dt) { t %= T; const e = u => u * u * (3 - 2 * u), s = t < REST ? A0 : t < REST + GO ? A0 + (A1 - A0) * e((t - REST) / GO) : t < 2 * REST + GO ? A1 : A1 - (A1 - A0) * e((t - 2 * REST - GO) / GO), up = t < REST + GO; const a = pos(s - 3), b = pos(s + 3), m = pos(s), d = up ? 1 : -1; bus.at = [m[0], m[1] + .02, m[2]]; bus.face = Math.atan2(-(b[2] - a[2]) * d, (b[0] - a[0]) * d); bus.pace = Math.abs(s - last) / Math.max(dt, .001); if (bus.pace > 30) bus.pace = 0; last = s; }
  const SEQ = [['kneel', 9], ['greet', 3], ['bow', 6], ['stand', 2], ['bow', 6], ['stand', 2], ['bow', 6], ['greet', 4]], LONG = SEQ.reduce((a, b) => a + b[1], 0);
  // cat: 돌아다니는 고양이의 자리나 null. 사람은 앞에서 멈추고, 셔틀버스는 12m 앞에서부터 브레이크를 밟아 비킬 때까지 기다린다. lag: 기다리느라 늦어진 시간
  let lag = 0, go = 1; const ahead = c => { const C = Math.cos(bus.face), S = Math.sin(bus.face), x = c.x - bus.at[0], z = c.z - bus.at[2], u = x * C - z * S, w = x * S + z * C; return u > -7 && u < 18 && Math.abs(w) < 2.2 + Math.max(0, u - 5) * .12 && Math.abs(c.y - bus.at[1]) < 3; };
  return { people, cars: C, folk, bus, update(dt, camera, inside, near, hour, cat = null) {
    const t = U.uT.value, eve = hour > 17.8 && hour < 20.2 || hour > 3 && hour < 5.5; for (const [o, d] of RITE) { let k = (t + d) % LONG, i = 0; while (k > SEQ[i][1]) k -= SEQ[i++][1]; o.act = SEQ[i][0]; }
    let i = 0; for (const o of folk) { i++; o.hide = o.tag === 'in0' ? near !== 0 : o.tag === 'in1' ? near !== 1 : o.tag === 'in1e' ? near !== 1 || !eve : inside >= 0 ? true : o.tag === 'monk' ? S.night > .6 && i % 2 : S.night > .5 && i % 5 !== 0 || S.night <= .5 && S.lamp > .7 && i % 2; }
    people.update(dt, camera.position); giveWay(people.list, cat, 1.3, dt); go = Math.min(1, Math.max(0, go + (cat && ahead(cat) ? -1 : .5) * dt)); lag += dt * .6 * (1 - go); shuttle(t * .6 + 24 - lag, dt); C.lamp = S.lamp; if (inside < 0) C.update(dt, camera);
  } };
}
