import * as THREE from 'three';
import { Trees, wood } from '../../../../shared/trees.js';
import { People, crowd } from '../../../../shared/people.js';
import { Animals, around } from '../../../../shared/animals.js';
import { Props, furnish } from '../../../../shared/props.js';
import { rng } from '../../../../shared/noise.js';
import { std, plain, V3, leafStd, folkStd } from './look.js';
import { G, P, sq, uv, turn, floorY, land, hill, inside, edge, PAL, RAMP, KING, pack } from './geo.js';
// 나무, 사람, 비둘기와 개, 벤치. 자리는 거의 모두 광장 좌표 (u, v)로 적는다
const TAU = Math.PI * 2, face = (u, v, a, b) => Math.atan2(b - v, a - u) + turn;      // (u, v)에서 (a, b)를 보는 방향
const line = pts => { const o = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const q = sq(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); o.push([q[0], floorY(q[0], q[2]), q[2]]); } } return o; };

export class Life {
  constructor(scene, sun, city) {
    this.root = new THREE.Group(); scene.add(this.root); this.city = city; const r = this.r = rng(17); this.plant(sun, r); this.things(); this.folk(r); this.pets();
  }
  plant(sun, r) {
    const T = [], put = (kind, u, v, h, o = {}) => { const q = sq(u, v); T.push({ kind, at: [q[0], floorY(q[0], q[2]) - .04, q[2]], h, turn: r() * TAU, ...o }); }, bed = i => G.beds.filter(b => !['elm', 'zelkova'].includes(b[2]))[i][1].map(p => uv(p[0], -p[1]));
    const fill = (B, list, gap, seed, keep = () => true) => { const R = rng(seed), us = B.map(p => p[0]), vs = B.map(p => p[1]), at = []; for (let k = 0; k < 900 && at.length < 90; k++) { const u = Math.min(...us) + R() * (Math.max(...us) - Math.min(...us)), v = Math.min(...vs) + R() * (Math.max(...vs) - Math.min(...vs)), [kind, h0, h1, g = gap] = list[Math.floor(R() * list.length)]; if (!inside(B, u, v) || edge(B, u, v) < .9 || !keep(u, v) || at.some(p => Math.hypot(p[0] - u, p[1] - v) < Math.min(g, p[2]))) continue; at.push([u, v, g]); put(kind, u, v, h0 + R() * (h1 - h0)); } };
    // 광장숲(느티나무, 느릅나무, 팽나무)과 문화쉼터의 화분
    for (const [u, v, w, k] of P.planters) { put(k === 'elm' ? 'oak' : 'zelkova', u, v, 7.4 + r() * 2.6); if (r() < .8) for (let i = 0; i < 3; i++) put('shrub', u + (r() - .5) * 1.5, v + (r() - .5) * 1.5, .5 + r() * .25); }
    fill(bed(0), [['oak', 7.5, 10, 3.4], ['oak', 7, 9, 3.4], ['shrub', .6, 1.1, 1.2], ['shrub', .5, .9, 1.1]], 3, 3); fill(bed(1), [['maple', 4.6, 6.4, 2.8], ['cherry', 5, 7, 3], ['shrub', .6, 1.2, 1.1], ['azalea', .7, 1, 1.1]], 2.6, 5); fill(bed(2), [['cherry', 3.6, 5, 2.4], ['shrub', .5, .9, 1.1], ['azalea', .6, .9, 1.1]], 2.4, 7, u => u < -27.4); fill(bed(3), [['pine', 10.5, 13.5, 3.3], ['pine', 9.5, 12.5, 3.3], ['shrub', .5, .8, 1.3]], 3.3, 9);
    // 해치마당 위의 떨기나무
    for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) put('azalea', RAMP.w - 2.3, RAMP.v0 + 4.8 + i * 6.2 + k * 1.3, .75 + r() * .3);
    for (const [u, v] of [[-24, 441.4], [-33, 446], [-41, 449]]) put('zelkova', u, v, 7 + r() * 2);
    // 세종로공원과 정부서울청사 앞마당
    const park = G.park.map(p => uv(p[0], -p[1])); fill(park, [['zelkova', 9, 13, 6], ['oak', 9, 13, 6], ['pine', 8, 11, 5], ['ginkgo', 9, 13, 5.4], ['shrub', .8, 1.3, 2]], 5.5, 11); fill([[-124, 392], [-76, 392], [-70, 436], [-74, 470], [-124, 470]], [['pine', 7, 10, 6], ['zelkova', 8, 11, 7], ['shrub', .7, 1.2, 3]], 6, 13, (u, v) => Math.abs(v - 439) > 9);
    // 가로수: 세종대로는 은행나무, 다른 길은 느티나무와 은행나무
    const S = this.city.streets, own = p => { const [u, v] = uv(p[0], p[2]); return u > -55 && u < 14 && v > -64 && v < 446; };
    for (const q of S.spots({ step: 9.5, from: 1.0, gap: 12 })) { const d = Math.hypot(q.at[0] - 40, q.at[2] - 400); if (d > 640 || own(q.at)) continue; if (Math.abs(q.at[0]) < 60 && q.at[2] < 75 && q.at[2] > 30) continue; const [u, v] = uv(q.at[0], q.at[2]); T.push({ kind: Math.abs(u - 40) < 14 && v > -300 && v < 450 ? 'ginkgo' : r() < .5 ? 'ginkgo' : 'zelkova', at: q.at, h: 7.5 + r() * 3.5, turn: r() * TAU }); }
    // 궁궐 안과 북악산 자락. 산 위의 나무는 지형에 맞춘다
    const hall = pack.rows('ph', 6), clear = (x, z) => hall.every(h => Math.hypot(h[0] - x, -h[1] - z) > Math.max(h[3], h[4]) + 4);
    for (let k = 0; k < 900; k++) { const x = -290 + r() * 540, y = 40 + r() * 800; if (!inside(PAL, x, y) || edge(PAL, x, y) < 6 || Math.abs(x) < 62 && y < 480 || Math.hypot(x + 128, y - 418) < 72 && x < -66 || !clear(x, -y) || r() < .35 && y < 420) continue; T.push({ kind: r() < .45 ? 'pine' : r() < .6 ? 'zelkova' : 'oak', at: [x, G.gate - .05, -y], h: 7 + r() * 6, turn: r() * TAU }); }
    const W = wood({ area: [-1500, -2700, 1500, -880], step: 18, mix: { pine: 5, oak: 6, zelkova: 1 }, keep: (x, z) => { const h = hill(x, z); return h > 26 && h < 300 && Math.hypot(hill(x + 20, z) - h, hill(x, z + 20) - h) < 17; }, seed: 6 }); for (const t of W) T.push({ ...t, at: [t.at[0], hill(t.at[0], t.at[2]) - .8, t.at[2]] });
    this.trees = new Trees(this.root, leafStd, T, { sun, season: '여름', shade: 320, detail: .72, caps: [60, 460, 2600, 9000, 40000] });
  }
  things() {
    const L = furnish(this.city.streets, { keep: (x, z) => { if (Array.isArray(x)) [x, , z] = x; const [u, v] = uv(x, z); return !(u > -55 && u < 14.5 && v > -64 && v < 446) && Math.hypot(x, z + 10) > 40; } }), put = (kind, u, v, a, o = {}) => L.push({ kind, at: sq(u, v), face: a + turn, ...o });
    for (const v of [122, 128, 172, 178, 226, 236, 246, 288, 296]) put('seat', -17.2, v, 0); for (const v of [-54, -46, -34, 10, 22]) put('bench', -16.8, v, 0); for (const v of [-50, -20, 26, 116, 170, 240, 300, 362]) put('bin', -15.8, v + 2, 0); for (let i = 0; i < 6; i++) put('parasol', -33 + (i % 3) * 4.4, 117.5 + Math.floor(i / 3) * 9.5, 0); for (let i = 0; i < 8; i++) put('bike', -47.6, -34 + i * .62, .1); put('rack', -47.6, -32, .1); for (const [u, v] of [[-46, 74], [-46, 80], [-46, 86]]) put('planter', u, v, 0);
    this.props = new Props(this.root, std, L, { ground: (x, z) => { const [u, v] = uv(x, z); return u > -55 && u < 14 && v > -64 && v < 446 ? floorY(x, z) : land(x, z); } });
  }
  folk(r) { const city = this.city;
    const W = [      // [자리들, 옆으로 벌어지는 폭, 사람 수]
      [[[-8, -56], [-14, -30], [-13.6, -6], [-14.6, 14], [-15.6, 40], [-15.6, 80], [-15.4, 116]], 1.6, 24], [[[10.6, -40], [9.8, 0], [10, 24], [9.6, 60], [9.4, 100], [6.5, 124]], .8, 16], [[[-4, 122], [-6, 160], [-11, 182], [-12.6, 214], [-9, 240], [-6, 300], [-7, 360], [0, 380], [0, 428]], 4.2, 60], [[[8.4, 122], [6.4, 150], [8.4, 200], [8, 232], [4.6, 262], [4.6, 310], [5.4, 366]], .8, 18],
      [[[-18.4, 40], [-18.4, 92]], .7, 11], [[[-1, 118], [-1.6, 92], [-2, 66], [-1.4, 45]], 4.4, 22], [[[-45.6, -54], [-46.6, -12], [-47, 24], [-44.6, 60], [-45, 104], [-49, 122], [-50, 150], [-49.6, 200]], 1.4, 26], [[[-32.6, 20], [-32.8, -8], [-32.6, -44]], .9, 7], [[[-32.6, 46], [-36.9, 60], [-36.8, 90], [-30, 109], [-20, 116]], .8, 10], [[[-20, 126], [-46, 126], [-55, 127]], 5, 12], [[[-55, 131], [-66, 131], [-80, 131]], 6, 10],
      [[[-44, 232], [-20, 234], [-3, 236]], 5, 12], [[[-19.6, 196], [-19.6, 262], [-19.4, 306]], .5, 8], [[[-46.4, 248], [-45.6, 300], [-46, 338]], .9, 8], [[[-36, 385], [-34, 420], [-20, 434], [2, 432]], 2.2, 16], [[[-14, 380], [-12, 418]], 5, 9]];
    const L0 = W.flatMap(([p, w, n]) => { const path = line(p); return Array.from({ length: n }, () => ({ path, off: (r() - .5) * 2 * w })); }), S = this.city.streets;
    // 광화문 앞과 월대, 궁궐로 드나드는 사람
    const xy = pts => { const o = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (i === 1 ? 1 : 4))); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; o.push([x, floorY(x, -y), -y]); } } return o; };
    for (const [p, w, n] of [[[[0, -58], [0, -50], [0, -8], [0, 10], [0, 60]], 2.1, 22], [[[9.4, -10], [9.4, 12], [12, 60]], 1, 6], [[[-9.4, 12], [-9.4, -10], [-6, -44]], 1.2, 7], [[[-60, -30], [-30, -44], [-20, -62], [20, -64], [40, -46], [80, -16]], 2.4, 24], [[[-19, -4.5], [-19, -48]], 1.2, 5], [[[19, -4.5], [19, -48]], 1.2, 5]]) { const path = xy(p); for (let i = 0; i < n; i++) L0.push({ path, off: (r() - .5) * 2 * w, han: r() < .42 }); }
    for (const path of S.walks({ from: 2.0 }).filter(p => p.some(q => Math.hypot(q[0] - 40, q[2] - 400) < 420) && p.filter(q => { const [u, v] = uv(q[0], q[2]); return u > -20 && u < 16 && v > -60 && v < 446; }).length < p.length * .4)) for (let k = 0; k < Math.min(8, path.length * .7 + 1); k++) L0.push({ path, off: (r() - .5) * 1.3 });
    const who = crowd(L0.length, { man: 8, woman: 8, dress: 2.4, child: 1.4, traveler: 1.4, hanbokM: .5, hanbokF: .9 }, 31), X = L0.map((p, i) => ({ ...who[i], ...p, ...(p.han ? { kind: r() < .6 ? 'hanbokF' : 'hanbokM' } : {}) }));
    const at = (kind, act, u, v, a, o) => { const q = sq(u, v); X.push({ kind, act, at: [q[0], floorY(q[0], q[2]), q[2]], face: a, ...o }); }, see = (kind, act, u, v, a, b, o) => at(kind, act, u, v, face(u, v, a, b), o);
    // 동상을 올려다보고 사진 찍는 사람
    see('man', 'look', -4.6, -13, 0, 0); see('woman', 'photo', -5.8, -12.2, 0, 0); see('traveler', 'photo', 5, -11.4, 0, 0); see('child', 'look', 3.9, -10.8, 0, 0); see('hanbokF', 'stand', -1.2, KING[1] - 10.4, -1.6, KING[1] - 16); see('hanbokM', 'stand', -.1, KING[1] - 10.4, -.6, KING[1] - 16); see('woman', 'photo', -.9, KING[1] - 15.4, -.7, KING[1] - 10.4); see('man', 'look', 5.4, KING[1] - 13, 0, KING[1]); see('dress', 'photo', -7, KING[1] - 12, 0, KING[1]); see('traveler', 'look', -8.2, KING[1] - 11.2, 0, KING[1]); see('child', 'look', -4.6, 188, 1.6, 186); see('man', 'talk', -9.6, 226, -8.6, 226.6); see('woman', 'talk', -8.6, 226.6, -9.6, 226);
    see('woman', 'lean', P.pit[0] - 2.4, P.pit[1] - 8.3, P.pit[0] - 2, P.pit[1]); see('man', 'lean', P.pit[0] + 3.2, P.pit[1] - 8.3, P.pit[0] + 3, P.pit[1]); see('child', 'look', P.pit[0] + 8.3, P.pit[1] + 1, P.pit[0], P.pit[1]); see('woman', 'look', P.pit[0] + .4, P.pit[1] - 4.3, P.pit[0], P.pit[1] + 3);
    // 앉은 사람: 해치마당 계단, 화단의 앉음벽, 나무 마루, 벤치
    const sit = (u, v, y, a, o = {}) => { const q = sq(u, v); X.push({ kind: ['man', 'woman', 'dress', 'woman', 'man', 'child'][Math.floor(r() * 6)], act: 'sit', seat: 0, at: [q[0], y, q[2]], face: a + turn, ...o }); };
    for (let i = 0; i < 34; i++) { const k = 1 + Math.floor(r() * 8), v = RAMP.v0 + 1.5 + r() * ((RAMP.v1 - RAMP.v0) * (1 - (k + 1.2) / 10) - 3); sit(RAMP.w + k * .56 - .10, v, -k * .42, (r() - .5) * .3, { fixed: 1 }); }
    const B = G.beds.filter(b => !['elm', 'zelkova'].includes(b[2])).map(b => b[1].map(p => uv(p[0], -p[1]))); for (const b of B) for (let i = 0; i < 6; i++) { const v = Math.min(...b.map(p => p[1])) + 2 + r() * 14; sit(Math.max(...b.map(p => p[0])) - .30, v, .43, 0, { fixed: 1 }); }
    for (const [u, v, w, d] of P.decks) for (let i = 0; i < 7; i++) sit(u + w - .30 - (i % 2) * .75, v - d + 1.6 + i * (2 * d - 3) / 6, .4 + (i % 2) * .4, 0, { fixed: 1 }); for (const [u, v] of P.planters) if (r() < .42) sit(u + 1.2, v + (r() - .5) * 1.6, .40, 0, { fixed: 1 }); for (const q of this.props.list ?? []) if (/bench|seat/.test(q.kind) && Math.hypot(q.at[0] - 30, q.at[2] - 400) < 260 && r() < .5) X.push({ kind: r() < .5 ? 'man' : 'woman', act: 'sit', seat: .43, at: q.at, face: q.face, fixed: 1 });
    for (const [u, v] of [[-34.45, 54.6], [-32.15, 55.4], [-34.45, 57.2], [-32.15, 65], [-34.45, 67.4]]) sit(u, v, .46, u < -33.3 ? 0 : Math.PI, { fixed: 1 }); for (let i = 0; i < 9; i++) { const q = sq(-19 + r() * 13, 378 + r() * 40); X.push({ kind: r() < .5 ? 'woman' : 'man', act: 'sit', seat: .06, at: [q[0], .03, q[2]], face: r() * TAU, fixed: 1 }); }
    // 수문장: 광화문의 세 문과 월대
    const G0 = (x, y, a, o = {}) => X.push({ kind: 'guard', act: 'guard', spear: true, at: [x, floorY(x, -y), -y], face: a, fixed: 1, ...o }), so = -Math.PI / 2; for (const x of [-3.7, 3.7, -6.6, 6.6, -12.4, 12.4]) G0(x, -7.9, so); for (const s of [-1, 1]) for (const y of [-20, -32, -44]) G0(s * 12.6, y, s > 0 ? Math.PI : 0);
    { const path = [[-10, -14], [10, -14], [10, -17], [-10, -17]].map(([x, y]) => [x, floorY(x, -y), -y]); for (let i = 0; i < 8; i++) X.push({ kind: 'guard', spear: i % 2 === 0, path, loop: true, s: 12 + i * 1.15, off: 0, speed: .8, fixed: 1 }); }
    // 분수에서 뛰노는 아이들과 지켜보는 어른
    this.kids = []; const loop = (u, v, a, b, n) => { const s = r() * TAU, d = r() < .5 ? 1 : -1; return Array.from({ length: 14 }, (_, i) => { const t = s + d * i / 14 * TAU, q = 1 + .35 * Math.sin(t * 3 + s); return sq(u + Math.cos(t) * a * q, v + Math.sin(t) * b * q, .01); }); }; for (let i = 0; i < 16; i++) { const v = -44 + r() * 32, k = { kind: 'child', path: loop(-1.6 - 1.6 * Math.max(0, (-14 - v) / 34), v, 1.4 + r() * 1.4, 2 + r() * 3), loop: true, off: 0, speed: 1.9 + r() * 1.4, kid: 1, fixed: 1 }; X.push(k); this.kids.push(k); } for (let i = 0; i < 4; i++) { const k = { kind: 'child', path: loop(0, 189.5, 2 + r() * 1.6, 2 + r() * 1.6), loop: true, off: 0, speed: 1.8 + r(), kid: 1, fixed: 1 }; X.push(k); this.kids.push(k); }
    for (const [u, v, a, b] of [[-11.4, -40, -4, -38], [-10.8, -38.8, -4, -36], [-9.4, -24, -2, -22], [-8.8, -23, -2, -22], [-8, -16, 0, -18], [5.2, -20, 0, -24], [4.6, -31, -2, -30], [-10.2, -31, -3, -30], [6.6, 186, 0, 189], [-6.8, 191, 0, 189]]) see(r() < .5 ? 'man' : 'woman', r() < .5 ? 'look' : r() < .5 ? 'photo' : 'stand', u, v, a, b);
    // 횡단보도: 신호를 기다렸다가 초록이면 건넌다
    this.cross = []; for (const z of S.zebra) { const m = Math.hypot((z.a[0] + z.b[0]) / 2 - 45, (z.a[2] + z.b[2]) / 2 - 380); if (m > 460) continue; const d = V3(z.b[0] - z.a[0], 0, z.b[2] - z.a[2]), len = d.length(); d.normalize(); const busy = z === city.main; for (let i = 0; i < (busy ? 28 : m < 330 ? 12 : 6); i++) { const o = (r() - .5) * (busy ? 5 : 3.6), back = .5 + r() * (busy ? 4.2 : 2.2), w = q => [q[0] - d.z * o, q[1], q[2] + d.x * o], s = r() < .5 ? 1 : 0, a = w([z.a[0] - d.x * back, z.a[1], z.a[2] - d.z * back]), b = w([z.b[0] + d.x * back, z.b[1], z.b[2] + d.z * back]), c = { z, ends: [a, b], side: s, delay: r() * 2.2, len, wait: r() * 6 }; const p = { ...crowd(1, { man: 5, woman: 5, dress: 1, traveler: 1, child: .6 }, 100 + this.cross.length)[0], act: 'stand', at: s ? b : a, face: Math.atan2(-(s ? -d.z : d.z), s ? -d.x : d.x), cross: c }; c.p = p; c.face = [Math.atan2(-d.z, d.x), Math.atan2(d.z, -d.x)]; X.push(p); this.cross.push(c); } }
    this.people = new People(this.root, folkStd, X, { near: 14, far: 330, keep: 1.6, cast: false, max: 0 });
  }
  pets() {
    const w = this.people.list.filter(p => p.path && !p.kid && p.kind !== 'guard'), ok = (x, z) => { const [u, v] = uv(x, z); return u > -30 && u < 8 && Math.abs(floorY(x, z)) < .02 && !(u > -12 && u < 6.4 && v > 27 && v < 114); }; this.animals = new Animals(this.root, std, [...around('pigeon', 16, sq(-13, 134), 6, { keep: ok }), ...around('pigeon', 9, sq(-14, 6), 3.2, { keep: ok }), ...around('pigeon', 12, sq(-8, 272), 6, { keep: ok }), ...around('sparrow', 8, sq(-12, 392), 4, { keep: ok }), { kind: 'dog', with: w[30], breed: 'small' }, { kind: 'dog', with: w[74], breed: 'jindo' }, { kind: 'dog', with: w[120], breed: 'small' }], { ground: floorY });
  }
  walkers(dt) { for (const c of this.cross) { const { p, z } = c; if (p.path) continue; const go = z.go(); if (!go) { c.t = 0; p.act = 'stand'; continue; } c.t = (c.t ?? 0) + dt; if (c.t < c.delay || c.t > c.delay + 1.5) continue; const a = p.at.slice(), b = c.ends[1 - c.side]; p.path = [a, b]; p.s = 0; p.dir = 1; p.off = 0; p.speed = Math.max(1.35, c.len / 14) * (.95 + .2 * this.r()); p.once = true; p.done = q => { c.side = 1 - c.side; q.act = 'stand'; q.face = c.face[c.side]; c.t = 99; }; this.people.route(p); } }
  set lamp(l) { this.props.lamp = l; }
  set season(s) { this.trees.setSeason(s); }
  hit(p) { return this.trees.hit(p) || this.props.hit(p.x, p.y, p.z, .3); }
  update(dt, hour, camera, wet) {
    this.walkers(dt); const day = hour > 9.5 && hour < 21.8; this.people.share = hour > 8.5 && hour < 22.5 ? 1 : hour > 6.5 || hour < .5 ? .5 : .12; this.people.far = camera.position.y > 30 ? 620 : 330; for (const k of this.kids) k.hide = !(day && wet); this.people.update(dt, camera.position); this.animals.update(dt, camera.position, this.people.list); this.props.update(camera); return this.trees.update(dt, camera);
  }
}
