import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { Streets, Lamps } from '../../../../shared/street.js';
import { Buildings, KINDS } from '../../../../shared/buildings.js';
import { Trees, wood } from '../../../../shared/trees.js';
import { Props, furnish } from '../../../../shared/props.js';
import { Cars, Road, traffic, flow } from '../../../../shared/cars.js';
import { Mold, stuff } from '../../../../shared/mold.js';
import { G, LEN, at, TOWN, EDGE, LAND, WALK, inPoly, lineD, roadD } from './geo.js';
import { COAST, QUAYS, LAWN, even, many } from './shore.js';
// 광안리 둘레의 시가지와 자동차. 길과 건물의 자리는 지도(shore.json), 거리와 건물, 나무, 소품, 차의 모양은 공용 모듈이 만든다
const T3 = (P, y = LAND) => P.map(p => [p[0], y, -p[1]]), CITY = { sedan: 5, suv: 4, hatch: 1.2, van: 1, taxi: 1.8, minitruck: .9, bus: .5, bike: .5 }, D = TOWN.roads;
const until = (P, f) => { const i = P.findIndex(f); return i < 0 ? P : P.slice(0, i); };
// 큰길. path의 오른쪽이 바다다(namcheon, beach, millak, corner). 차로 수는 지도에 적힌 것을 따르고, 적히지 않은 곳은 사진과 폭을 보고 정했다
const MAIN = {
  namcheon: { path: T3(D.namcheon), two: true, lanes: 2, lw: 3.1, walk: [3.4, 3.4], speed: 11 }, beach: { path: T3(D.beach), two: true, lanes: 1, lw: 3.4, walk: [2.8, 3.6], speed: 8 }, millak: { path: T3(until(D.millak, p => p[0] > 980)), two: true, lanes: 2, lw: 3, walk: [2.8, 3.6], speed: 10 },
  corner: { path: T3(D.corner), lanes: 2, lw: 3.1, walk: [2.4, 3.4], speed: 9 }, hill: { path: T3(until(D.hill, p => p[0] > 1236)), two: true, lanes: 1, lw: 3.2, walk: [2, 2], speed: 9 },
  gwangnam: { path: T3(until(D.gwangnam.slice(2), p => p[0] > 900)), two: true, lanes: 2, lw: 3.1, walk: [3, 3], speed: 11 }, bada: { path: T3(D.bada), two: true, lanes: 1, lw: 3.4, walk: [2.6, 2.6], speed: 9 }, gwangan: { path: T3(D.gwangan), two: true, lanes: 2, lw: 3.1, walk: [3.2, 3.2], speed: 10 },
  millakro: { path: T3(D.millakro), two: true, lanes: 1, lw: 3.3, walk: [2.4, 2.4], speed: 9 }, dong: { path: T3(D.dong), two: true, lanes: 1, lw: 3.3, walk: [2.6, 2.6], speed: 9 }
};
export const ROADS = Object.values(MAIN); for (const r of ROADS) r.mix = CITY;
export const half = r => (r.two ? r.lanes : r.lanes / 2) * r.lw + .4;
// 골목: 큰길의 보도에 닿기 전에 끊는다
const LANES = TOWN.lanes.map(P => { let best = [], run = []; for (const p of [...even(P, 3), null]) { if (p && ROADS.every(r => { const w = half(r) + Math.max(...r.walk); r.flat ??= r.path.map(q => [q[0], -q[2]]); return lineD(r.flat, p[0], p[1]) > w + .1; })) run.push(p); else { if (run.length > best.length) best = run; run = []; } } return best; }).filter(P => P.length > 8).map(P => ({ path: T3(P), lanes: 1, lw: 4.6, walk: 0, signal: false }));

// 길 여럿을 이어 달리는 차의 노선. 지나는 길의 정지선과 신호를 그대로 옮겨 온다
function route(names, dir, opt) {
  const path = []; for (const [i, n] of names.entries()) { const P = dir[i] > 0 ? MAIN[n].path : [...MAIN[n].path].reverse(); path.push(...(i ? P.slice(1) : P)); } const d = { path, mix: CITY, ...opt }, R = new Road(d, 1, 1), stops = [], o = [0, 0, 0];
  const find = (x, z) => { let b = 1e9, e = 0; for (let k = 0; k <= R.n; k++) { const q = Math.hypot(R.T[k * 3] - x, R.T[k * 3 + 2] - z); if (q < b) { b = q; e = k; } } return b < 9 ? e / R.n * R.L : -1; };
  names.forEach((n, i) => { const m = MAIN[n], F = new Road(m, 1, 1); for (const q of m.stops) for (const way of [1, -1]) { const s = way > 0 ? q.s : F.L - q.back; if (way > 0 ? q.s < 0 : q.back < 0) continue; F.at(s, 0, o); const t = find(o[0], o[2]); if (t < 0) continue; const w = way * dir[i]; stops.push(w > 0 ? { s: t, back: -99, red: v => v < 0 || q.red(way) } : { s: -99, back: R.L - t, red: v => v > 0 || q.red(way) }); } }); d.stops = stops; return d;
}
// 다리의 두 층. 상층은 해운대에서 남천동 쪽(-x), 하층은 남천동에서 해운대 쪽(+x). 층마다 4차로, 차로의 폭은 3.5m
const FAST = { sedan: 5, suv: 4.4, hatch: .8, van: 1.2, taxi: 1.1, minitruck: 1, truck: .45, coach: .35, bus: .25 }, S0 = -LEN.sw + 24, S1 = LEN.ne - 24;
const deck = dir => { const path = [], n = Math.ceil((S1 - S0) / 8); for (let i = 0; i <= n; i++) { const p = at(dir > 0 ? S0 + (S1 - S0) * i / n : S1 - (S1 - S0) * i / n); path.push([p.x, p.z + (dir < 0 ? G.road : G.low) + .02, -p.y]); } return { path, lanes: 4, lw: 3.5, speed: 21, mix: FAST, gap: 74, stops: [] }; };

export class Town {
  constructor(scene, std, L, light, sun, shore) {
    const root = this.root = new THREE.Group(); scene.add(root); const r = rng(12); this.sun = sun;
    // ── 길과 건물
    const S = this.streets = new Streets(root, L, ROADS, { light, lamps: { kind: 'road', step: 36 } }), A = this.alleys = new Streets(root, L, LANES, { light, signals: false, lamps: { kind: 'road', step: 58 } }); for (const q of [S, A]) { q.road.material.name = 'Street'; q.walkway.material.name = 'Walk'; } LANES.forEach(d => { d.flat = d.path.map(q => [q[0], -q[2]]); });
    const list = TOWN.bld.map(([h, k, , ...p]) => { const poly = []; for (let i = 0; i < p.length; i += 2) poly.push([p[i], -p[i + 1]]); const c = poly.reduce((s, q) => [s[0] + q[0] / poly.length, s[1] - q[1] / poly.length], [0, 0]); return { poly, h, y: LAND, kind: k < 0 ? undefined : KINDS[k], c0: c, ...(TWINS.some(t => Math.hypot(c[0] - t[0], c[1] - t[1]) < 9) ? { kind: 'glass', h: 50, bare: true } : {}) }; }).filter(b => roadD(...b.c0) > 24);
    const B = this.buildings = new Buildings(root, L, list, { roads: [...ROADS, ...LANES], near: 460, haze: 5000 }); this.twins(root, L);
    // ── 산책로의 등
    const post = []; const E = even(EDGE, 21); for (let i = 1; i < E.length - 1; i++) { const t = dirOf(E, i); post.push([E[i][0] - t[1] * 5.7, E[i][1] + t[0] * 5.7]); } for (const k in QUAYS) { const [P, w] = QUAYS[k], Q = even(P, 27), s = this.inward(P); for (let i = 1; i < Q.length - 1; i++) { const t = dirOf(Q, i); post.push([Q[i][0] - t[1] * (w - 1.2) * s, Q[i][1] + t[0] * (w - 1.2) * s]); } }
    for (const [P, w, o] of [[LAWN, 40, 23], [QUAYS.park[0], 30, 28]]) { const Q = even(P, w), s = this.inward(P); for (let i = 1; i < Q.length - 1; i++) { const t = dirOf(Q, i); post.push([Q[i][0] - t[1] * o * s, Q[i][1] + t[0] * o * s]); } }
    this.lamps = new Lamps(root, L, post.filter(([x, y]) => !B.hit(x, 4, -y, .6) && ROADS.every(q => lineD(q.flat, x, y) > half(q) + .5)).map(([x, y]) => ({ kind: 'park', at: [x, WALK, -y], face: 0 })), { light, pool: .2 });
    // ── 나무: 산책로와 공원의 소나무(지도의 나무 자리 포함), 삼익비치 벚꽃길, 나머지 길의 가로수
    const clear = (x, y, d = 1.6) => !B.hit(x, 4, -y, d), wide = (x, y, d) => ROADS.every(q => lineD(q.flat, x, y) > half(q) + d), pines = [], T = [], add = (x, y, h) => { if (clear(x, y) && lineD(EDGE, x, y) > 6.4 && pines.every(p => Math.hypot(p[0] - x, p[1] - y) > 4.6)) pines.push([x, y, h]); };
    for (const [x, y] of TOWN.trees) if (y > 1040 && x < 0 && lineD(EDGE, x, y) < 24 && wide(x, y, 1)) add(x, y, 5.4 + r() * 1.8);
    { const C = even(COAST.slice(COAST.findIndex(p => p[0] > -690)), 7.4); for (let i = 2; i < C.length - 2; i++) { const [x, y] = C[i], t = dirOf(C, i); if (x > 596) break; for (const o of [14.2, 21, 27.5]) { const X = x + t[1] * (o + (r() - .5)), Y = y - t[0] * (o + (r() - .5)), e = lineD(EDGE, X, Y), m = Math.hypot(X - 258, Y - 1200); if (e < 6.6 || m < 19 || inBayOnly(X, Y) || x < 230 && (i % 4 || o > 15) || r() < .12) continue; add(X, Y, 6 + r() * 3); } } }
    const [WG, EG] = [[-690, 1030], [545, 1010]].map(c => TOWN.green.reduce((m, P) => { const q = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), d = Math.hypot(q[0] - c[0], q[1] - c[1]); return d < m[0] ? [d, P] : m; }, [1e9, null])[1]);
    for (const P of [WG, EG]) { const b = P.reduce((m, p) => [Math.min(m[0], p[0]), Math.min(m[1], p[1]), Math.max(m[2], p[0]), Math.max(m[3], p[1])], [1e9, 1e9, -1e9, -1e9]); for (const t of wood({ area: b, step: 8, mix: { pine: 1 }, seed: 4 })) { const [x, , y] = t.at; if (inPoly(P, x, y) && lineD([...P, P[0]], x, y) > 2) add(x, y, 6 + r() * 3.2); } }
    this.beds = pines.filter(([x, y]) => ![WG, EG].some(P => inPoly(P, x, y))); for (const [x, y, h] of pines) T.push({ kind: 'pine', at: [x, WALK + .02, -y], h });
    const kindOf = { 0: 'cherry', 4: 'cherry', 5: 'zelkova', 6: 'ginkgo', 7: 'zelkova', 9: 'cherry' }, spots = S.spots({ step: 9.5, from: 1 }).filter(q => kindOf[q.road] && clear(q.at[0], -q.at[2], 2)); for (const q of spots) T.push({ kind: kindOf[q.road], at: q.at, h: 6 + r() * 2.4 });
    const pits = [], inLot = (x, y) => TOWN.lots.some(P => inPoly(P, x, y)), alley = (x, y) => LANES.every(q => lineD(q.flat, x, y) > 3.6);
    for (const t of wood({ area: [-1590, 485, -560, 1070], step: 11, mix: { cherry: 3, zelkova: 2, pine: 2, shrub: 1.5 }, seed: 6, h: .8 })) { const [x, , y] = t.at; if (inPoly(TOWN.coastPoly ??= [...TOWN.coast, [1000, 2000], [-1900, 2000]], x, y) && lineD(TOWN.coast, x, y) > 13 && lineD(EDGE, x, y) > 20 && clear(x, y, 2.4) && wide(x, y, 4) && alley(x, y) && !inLot(x, y)) { const g = lineD(LAWN, x, y) < 35 && x > -1052, d = lineD(TOWN.coast, x, y); if (!g && t.kind === 'shrub') continue; T.push({ kind: t.kind, at: [x, g ? WALK + .04 : LAND, -y], h: t.h }); if (!g && d > 13) pits.push([x, LAND, -y, 0, .9 + r() * .3]); } }
    for (const P of TOWN.green) if (P !== WG && P !== EG) { const b = P.reduce((m, p) => [Math.min(m[0], p[0]), Math.min(m[1], p[1]), Math.max(m[2], p[0]), Math.max(m[3], p[1])], [1e9, 1e9, -1e9, -1e9]); for (const t of wood({ area: b, step: 9.5, mix: { pine: 3, zelkova: 1, shrub: 2 }, seed: 8, h: .8 })) { const [x, , y] = t.at; if (inPoly(P, x, y) && lineD([...P, P[0]], x, y) > 3 && lineD(TOWN.coast, x, y) > 18 && wide(x, y, 1) && clear(x, y)) T.push({ kind: t.kind, at: [x, WALK + .03, -y], h: t.h }); } }
    { const [P, w] = QUAYS.park, Q = even(P, 11), s = this.inward(P); for (let i = 1; i < Q.length - 1; i++) { const t = dirOf(Q, i), o = w + 13, x = Q[i][0] - t[1] * o * s, y = Q[i][1] + t[0] * o * s; if (!clear(x, y, 3) || !wide(x, y, 3) || TOWN.green.some(G => inPoly(G, x, y))) continue; T.push({ kind: 'zelkova', at: [x, LAND, -y], h: 6 + r() * 1.5 }); pits.push([x, LAND, -y, 0, 1.1]); } }
    this.trees = new Trees(root, L, T, { sun, shade: 700 });
    // 산책로 소나무의 돌 화단
    const bed = new Mold(), ST = [.42, .405, .38, 5]; for (const [a, b, c, d] of [[-1.2, 1.2, -1.2, -.96], [-1.2, 1.2, .96, 1.2], [-1.2, -.96, -.96, .96], [.96, 1.2, -.96, .96]]) bed.box(a, b, -.1, .22, c, d, ST); bed.box(-.97, .97, .06, .12, -.97, .97, [.10, .082, .055, 2]); many(root, bed.done(), stuff(L, { uLit: { value: 0 } }), this.beds.map(([x, y]) => [x, WALK, -y, r() * .4]), { cast: false, far: 420 });
    { const m = new Mold(); m.post(0, 0, -.1, .15, 1.15, 1.15, 14, ST).post(0, 0, .1, .17, .95, .95, 14, [.10, .085, .055, 2]); many(root, m.done(), stuff(L, { uLit: { value: 0 } }), pits, { cast: false, far: 420 }); }
    // ── 소품: 보도에는 furnish, 산책로에는 바다를 보는 벤치와 화분, 자전거 거치대, 안벽 쪽 가게 앞의 파라솔 탁자
    const O = furnish(S, { bench: 70, bus: 330, bike: 210, plant: 46, keep: (x, z) => clear(x, -z, .7) && T.every(t => Math.abs(t.at[0] - x) > 1.7 || Math.abs(t.at[2] - z) > 1.7) }), P1 = even(EDGE, 5.5), free = (x, y, d) => this.beds.every(b => Math.hypot(b[0] - x, b[1] - y) > d + 1.4) && post.every(b => Math.hypot(b[0] - x, b[1] - y) > d) && wide(x, y, 4) && clear(x, y);
    this.benches = []; for (let i = 3; i < P1.length - 3; i++) { const t = dirOf(P1, i), f = Math.atan2(-t[0], t[1]), p = o => [P1[i][0] - t[1] * o, P1[i][1] + t[0] * o]; if (i % 5 === 1) { const q = p(5.6); if (free(...q, 1.2)) { O.push({ kind: 'bench', at: [q[0], WALK, -q[1]], face: f }); this.benches.push({ at: [q[0], WALK, -q[1]], face: f }); } } else if (i % 10 === 3) { const q = p(5.4); if (free(...q, .8)) O.push({ kind: 'pot', at: [q[0], WALK, -q[1]] }); } else if (i % 30 === 9) { const q = p(5.7); if (free(...q, 1.6)) O.push({ kind: 'bin', at: [q[0], WALK, -q[1]], face: f }); } else if (i % 40 === 19) { const q = p(6); if (free(...q, 1.8)) O.push({ kind: 'guide', at: [q[0], WALK, -q[1]], face: f }); } }
    { const [P, w] = QUAYS.millak, Q = even(P, 6.5), s = this.inward(P); for (let i = 3; i < Q.length - 3; i++) { const t = dirOf(Q, i), o = i % 2 ? w - 2.6 : w + .6, x = Q[i][0] - t[1] * o * s, y = Q[i][1] + t[0] * o * s; if (Q[i][1] < 910 && Q[i][1] > 770 && wide(x, y, 4) && clear(x, y)) O.push({ kind: 'parasol', at: [x, WALK, -y], face: r() * 6 }); else if (i % 4 === 0) { const q = [Q[i][0] - t[1] * 1.7 * s, Q[i][1] + t[0] * 1.7 * s], f = Math.atan2(-(-t[0]) * s, t[1] * s); O.push({ kind: 'seat', at: [q[0], WALK, -q[1]], face: f }); } } }
    // 민락수변공원: 바다를 보고 앉는 돌 단 두 줄
    { const [P, w] = QUAYS.park, Q = even(P, 2.6), s = this.inward(P); this.stands = []; for (const o of [w + 3.5, w + 7.5]) for (let i = 4; i < Q.length - 6; i++) { if (i % 9 > 6) continue; const t = dirOf(Q, i), q = [Q[i][0] - t[1] * o * s, Q[i][1] + t[0] * o * s], f = Math.atan2(-t[0] * s, t[1] * s); if (!wide(...q, 3) || !clear(...q)) continue; O.push({ kind: 'seat', at: [q[0], LAND + .02, -q[1]], face: f }); this.stands.push({ at: [q[0], LAND + .02, -q[1]], face: f }); } }
    this.props = new Props(root, L, O);
    // ── 자동차. 광안해변로를 끝까지 달리는 안쪽 차로, 광안로와 남천바다로로 꺾는 바깥 차로, 다른 큰길, 다리의 두 층, 주차장
    const C = [route(['namcheon', 'beach', 'millak'], [1, 1, 1], { two: true, lanes: 1, lw: 3.1, speed: 8.5, gap: 46 }), route(['bada', 'namcheon'], [-1, -1], { lanes: 1, lw: 3.1, off: 3.1, speed: 9, gap: 60 }), route(['millak', 'gwangan'], [-1, 1], { lanes: 1, lw: 3, off: 3, speed: 9, gap: 60 }), route(['gwangan'], [1], { two: true, lanes: 1, lw: 3.1, gap: 50, speed: 9 }), route(['corner'], [1], { lanes: 2, lw: 3.1, speed: 9, gap: 70 }), ...['hill', 'gwangnam', 'bada', 'millakro', 'dong'].map(n => ({ ...MAIN[n], gap: 58 }))];
    this.deck = { '-1': deck(-1), 1: deck(1) }; const ego = d => ({ kind: 'sedan', road: this.deck[d], way: 1, lane: 1, s: d < 0 ? S1 - 640 : -640 - S0, speed: 22.5, hide: true }); this.ego = { '-1': ego(-1), 1: ego(1) }; const run = traffic([...C, ...Object.values(this.deck)], {}).filter(c => !Object.values(this.ego).some(e => c.road === e.road && c.lane === e.lane && Math.abs(c.s - e.s) < 26));
    this.cars = new Cars(root, L, [...run, ...this.parked(r), ...Object.values(this.ego)], { sun, far: 1700, shade: 170, haze: 5200 }); for (const e of Object.values(this.ego)) e.k = 0;
    this.solid = p => B.hit(p.x, p.y, p.z, .7) || this.trees.hit(p) || this.props.hit(p.x, p.y, p.z, .25);
  }
  inward(P) { const Q = even(P, 4), i = Q.length >> 1, t = dirOf(Q, i); return inPoly(TOWN.coastPoly ??= [...TOWN.coast, [1000, 2000], [-1900, 2000]], Q[i][0] - t[1] * 3, Q[i][1] + t[0] * 3) ? 1 : -1; }
  // 주차장의 차: 긴 변을 따라 나란히
  parked(r) {
    const L = []; for (const P of TOWN.lots) { let b = [0]; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > b[0]) b = [l, p, q]; }); const [l, p, q] = b, u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], c = P.reduce((s, v) => [s[0] + v[0] / P.length, s[1] + v[1] / P.length], [0, 0]), s = -u[1] * (c[0] - p[0]) + u[0] * (c[1] - p[1]) > 0 ? 1 : -1, n = [-u[1] * s, u[0] * s], f = Math.atan2(n[1], n[0]), near = lineD(EDGE, ...c) < 330 || c[1] < 900;
      for (let row = 0; row < 3 && near; row++) for (let a = 1.6; a < l - 1.4; a += 2.55) { const o = [2.9, 13.4, 18.8][row], x = p[0] + u[0] * a + n[0] * o, y = p[1] + u[1] * a + n[1] * o; if (r() > .55 || L.length > 330 || ![2.5, -2.5].every(d => inPoly(P, x + n[0] * d, y + n[1] * d)) || this.buildings.hit(x, 4, -y, 1.6)) continue; L.push({ kind: ['sedan', 'sedan', 'suv', 'suv', 'hatch', 'van', 'minitruck'][Math.floor(r() * 7)], at: [x, LAND + .03, -y], face: f + (r() < .8 ? 0 : Math.PI) }); } } return L;
  }
  // 민락동 물가의 쌍둥이 건물: 흰 틀이 안으로 휘어 들어오고 가운데에 네모난 구멍 모양의 창이 있다. 사진을 보고 단순하게 만들었다
  twins(root, L) {
    const M = new Mold(), W = [.74, .75, .74, 5], K = [.045, .06, .075, 1], H = 50; for (const [x, y] of TWINS) M.put(x, LAND, -y, FACE, m => {
      const d = 11.6, w = 11.7, n = 26, X = d + .1, cur = t => w - 1.2 - 4.6 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 1.4; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = i / n, b = (i + 1) / n, z0 = s * w, z1 = s * cur(a), z2 = s * cur(b), ya = 5 + a * (H - 5), yb = 5 + b * (H - 5); const q = [[X + .55, ya, z0], [X + .55, ya, z1], [X + .55, yb, z2], [X + .55, yb, z0]]; m.quad(...(s > 0 ? q.reverse() : q), W); const e = [[X, ya, z1], [X, yb, z2], [X + .55, yb, z2], [X + .55, ya, z1]]; m.quad(...(s > 0 ? e.reverse() : e), W); }
      for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const y0 = 7.4 + i * 3.5; m.box(X + .54, X + .60, y0, y0 + 1.5, Math.min(s * (w - 3), s * (w - .7)), Math.max(s * (w - 3), s * (w - .7)), K); }
      m.box(X, X + .8, 27, 35.4, -4.2, 4.2, W).box(X + .72, X + .86, 28.2, 34.2, -3, 3, [.03, .035, .04, 2]).box(X + .5, X + .95, 29.5, 32.6, -1.5, 1.5, [.60, .52, .40, 5]);
      for (const s of [-1, 1]) m.box(-d, d, H, H + 1.6, Math.min(s * w, s * (w - .7)), Math.max(s * w, s * (w - .7)), W); m.box(d - .7, d, H, H + 2.4, -w, w, W).box(-4, 5, H - .5, H + 7, -4.2, 4.2, W).box(-5.4, 6.4, H + 7, H + 7.6, -5.6, 5.6, W); for (const z of [-4, 0, 4]) m.box(5.2, 5.6, H, H + 7, z - .25, z + .25, W); m.box(X, X + 1.2, 3.6, 5, -w, w, [.55, .56, .55, 5]); });
    const [a, b] = TWINS, g = Math.atan2(b[1] - a[1], b[0] - a[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]); M.put((a[0] + b[0]) / 2, LAND, -(a[1] + b[1]) / 2, g, m => m.box(-l / 2 + 11, l / 2 - 11, 45, 45.5, -1.6, 1.6, W).box(-l / 2 + 11, l / 2 - 11, 48, 48.4, -1.6, 1.6, W).box(-l / 2 + 11, l / 2 - 11, 45.5, 48, -1.3, 1.3, K)); this.twinLit = { uLit: { value: 0 } }; const q = new THREE.Mesh(M.done(), stuff(L, this.twinLit)); q.castShadow = q.receiveShadow = true; root.add(q);
  }
  // 주행 시점: 운전하는 차도 흐름에 섞여 달리므로 앞차와 옆차가 진짜처럼 다가온다. s는 다리 가운데에서 잰 거리. 그 자리 둘레에서 앞뒤가 가장 빈 곳에 끼어든다
  seat(dir, s, exact) { const e = this.ego[dir], Q = e.R.Q[1].filter(c => c !== e && c.on !== false), want = dir < 0 ? S1 - s : s - S0; let best = [-1, want]; for (let o = exact ? 0 : -70; o <= (exact ? 0 : 70); o += 5) { const a = want + o, f = Math.min(60, ...Q.filter(c => c.s >= a).map(c => c.s - a)), b = Math.min(26, ...Q.filter(c => c.s < a).map(c => a - c.s)), k = Math.min(b, f > 24 ? 60 - f + 20 : f - 10); if (k > best[0]) best = [k, a]; } e.s = best[1]; e.v = 19; }
  spot(dir, ahead, up, o) { const e = this.ego[dir]; e.R.at(e.s + ahead, e.R.lane[1], o); o[1] += up; return o; }
  far(dir) { return dir < 0 ? S1 - this.ego[dir].s : this.ego[dir].s + S0; }
  update(dt, cam, lamp, hour) {
    const { streets: S, alleys: A, buildings: B, lamps: P, props: O, cars: C } = this, d = Math.hypot(Math.max(0, Math.abs(cam.position.x + 150) - 1350), Math.max(0, Math.abs(-cam.position.z - 830) - 620), cam.position.y), close = d < 900; for (const q of [S, A, B, P, O, C]) q.lamp = lamp; this.twinLit.uLit.value = lamp; C.share = flow(hour);
    O.root.visible = close; S.update(dt, cam); A.update(dt, cam); B.update(cam); P.update(cam); if (close) O.update(cam); C.update(dt, cam); this.trees.root.visible = d < 4200; return this.trees.update(dt, cam);
  }
}
const TWINS = [[504, 859], [480, 827]], FACE = Math.atan2(.62, -.79);
const dirOf = (L, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const inBayOnly = (x, y) => { let b = 1e9, e = 0; EDGE.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < b) { b = d; e = i; } }); const t = dirOf(EDGE, e); return -t[1] * (x - EDGE[e][0]) + t[0] * (y - EDGE[e][1]) < 0; };      // 산책로 끝선보다 모래 쪽인지
