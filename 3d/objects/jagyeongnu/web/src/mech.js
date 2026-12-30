// 자격루가 움직이는 원리. 시각 하나를 넣으면 물 높이부터 구슬, 지렛대, 인형까지 모든 부분의 자리를 계산해 돌려준다(state).
// 앞의 일이 뒤의 일을 일으키는 순서대로 시간을 셈하므로 시각을 앞뒤로 아무렇게나 옮겨도 늘 맞는 모습이 된다.
// 길이는 m, 시간은 초. x는 동쪽, y는 위, z는 남쪽(보는 쪽). 치수의 근거는 README에 적었다
export const CHI = .207, G = 9.8, HOUR = 3600, RUN0 = 8.75 * HOUR, DAY = 24 * HOUR;             // 주척 한 자, 하루의 물갈이 시각(8시 45분)
const { PI, sin, cos, min, max, abs, hypot, floor, asin } = Math;
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

// ── 자리와 크기
export const POT = { x: [-2.0, -1.12], z: -.80, y0: .082, h: 11.2 * CHI, r: .9 * CHI, t: .019 }; POT.rim = POT.y0 + POT.h;
export const BOX = { w: 6 * .1 * CHI, d: .4 * CHI, h: 11.4 * CHI, y0: POT.rim + .02, z: -.70, wall: .015, si: -.0263, gy: .0211 }; BOX.front = BOX.z + BOX.d / 2; BOX.plate = BOX.front - .1 * CHI;   // 방목. 판은 앞에서 한 치 들어간다
export const ROD = { len: 10.2 * CHI, y0: BOX.y0 + .035, rate: .084 / HOUR, bar: .45 * CHI, z: -.7125 };                                              // 살대. 한 시간에 8.4cm 떠오른다
export const RS = .0085, RB = .0225;                                                                                                           // 작은 구슬과 큰 구슬의 반지름
export const CH = { x0: -.55, x1: 1.12, z: { si: -.8475, gy: -.6425, jm: -.5275 }, tube: { si: -.785, gj: -.585 }, div: [[-.945, -.895], [-.80, -.685], [-.60, -.57], [-.485, -.435]], top: .05, tc: .128, slope: .10, ball: { si: -.92, gy: -.71, jm: -.46 }, pivot: { si: -.815, gy: -.615, jm: -.555 }, tilt: .384 };
export const yf = x => 1.985 - CH.slope * (x - CH.x0);                                                                                           // 비스듬한 넓은 판의 높이
export const holeX = (kind, i) => kind === 'si' ? -.50 + .0776 * i : -.50 + .0645 * i;
export const CUP = { si: [-.80, 2.20, -.70], gj: [-.80, 2.20, -.585] };
export const SEAT = { x0: 1.12, x1: 3.78, z0: -1.86, z1: .10, top: 2.02, mid: 1.19, floor: .07 };
export const WH = { x: 1.86, z: -.585, r: .40, y: .66, foot: .59, base: .75 };                                                                      // 열두 신이 선 바퀴
export const BEAM = { x: WH.x, y: .36, z: -.83, half: 3.3 * CHI, w: .15 * CHI, h: .17 * CHI, finger: 2.2 * CHI }; BEAM.max = asin((.45 / 2) / BEAM.half); BEAM.reach = BEAM.half * cos(BEAM.max); BEAM.zN = BEAM.z - BEAM.reach; BEAM.zS = BEAM.z + BEAM.reach;
export const BELL = { bowl: [1.345, 1.595, CH.z.si], pivot: 1.385, end: 1.475 };
export const COL = { L: 2.53, R: 3.30, z: CH.z.gy, back: -.79, dx: .13, step: .23, B: 3.0, trapZ: -.565, crossZ: -.58 };
export const lv = i => 1.56 - COL.step * i, side = i => i % 2 ? 1 : -1;                                                                            // i층 연잎의 높이와 놓인 쪽(0층부터)
export const RODX = { si: BELL.end, gy: COL.L, jm: COL.R }, RODZ = { si: CH.z.si, gy: COL.back, jm: COL.back };
export const SI = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'], HAN = [...'子丑寅卯辰巳午未申酉戌亥'], GYEONG = ['초경', '이경', '삼경', '사경', '오경'];

// ── 살대 열두 벌. 두 절기마다 하나씩 쓰고, 밤의 길이에 맞춰 경점 구멍의 자리가 다르다(한양의 위도 37.57도)
export const QI = ['동지·소한', '대한·입춘', '우수·경칩', '춘분·청명', '곡우·입하', '소만·망종', '하지·소서', '대서·입추', '처서·백로', '추분·한로', '상강·입동', '소설·대설'];
export function night(q) { const lon = (277.5 + 30 * q) * PI / 180, dec = asin(sin(23.5 * PI / 180) * sin(lon)), h = Math.acos((sin(-.0145) - sin(.6557) * sin(dec)) / (cos(.6557) * cos(dec))) * 12 / PI; return { set: 12 + h, rise: 36 - h, n0: 12 + h + .6, n1: 36 - h - .6 }; }   // 해가 지고 2각 반 뒤부터 뜨기 2각 반 앞까지

// ── 구슬이 가는 길. 떨어질 때는 중력으로, 구를 때는 기울기만큼 빨라진다
export class Path {
  constructor(p) { this.s = []; this.p = p; this.t = 0; this.v = 0; this.marks = {}; }
  mark(n) { (this.marks[n] ||= []).push(this.t); return this; }
  wait(dt, v = 0) { this.s.push([this.t, dt, this.p, this.p, 0, 0, 1]); this.t += dt; this.v = v; return this; }
  seg(q, a, vmax) { const p = this.p, l = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (l < 1e-6) return this; let v = this.v, left = l, at = p; const go = (len, acc) => { const v1 = Math.sqrt(max(1e-4, v * v + 2 * acc * len)), dt = 2 * len / (v + v1), b = at.map((c, i) => c + (q[i] - p[i]) * len / l); this.s.push([this.t, dt, at, b, v, acc, len]); this.t += dt; at = b; v = v1; left -= len; };
    if (a < 0 && v * v + 2 * a * l < .16) { v = max(v, .3); a = 0; } if (a > 0) { const d = (vmax * vmax - v * v) / 2 / a; if (d > 0 && d < left) go(d, a); if (v >= vmax) a = 0; } if (left > 1e-7) go(left, a); this.v = v; this.p = q; return this; }
  fall(...Q) { for (const q of Q) { const l = hypot(q[0] - this.p[0], q[1] - this.p[1], q[2] - this.p[2]); this.v = max(this.v, .05); this.seg(q, G * (this.p[1] - q[1]) / l, 7); } return this; }
  roll(...Q) { for (const q of Q) { const p = this.p, l = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); this.v = clamp(this.v, .12, 1.6); this.seg(q, G * (5 / 7 * (p[1] - q[1]) / l - .018), 1.6); this.v *= .93; } return this; }
  at(t) { const S = this.s; if (t <= 0 || !S.length) return S.length ? S[0][2] : this.p; if (t >= this.t) return this.p; let a = 0, b = S.length - 1; while (a < b) { const m = a + b + 1 >> 1; S[m][0] <= t ? a = m : b = m - 1; } const [t0, , p, q, v, c, l] = S[a], u = clamp((v * (t - t0) + c * (t - t0) ** 2 / 2) / l); return p.map((x, i) => x + (q[i] - x) * u); }
}
// 방목의 구멍에서 구리 통의 구멍까지: 작은 구슬
export const FEED = (kind, pot) => { const x = POT.x[pot] + BOX[kind], si = kind === 'si', y = si ? 2.385 : 2.418, z = si ? -.572 : -.540, c = CUP[si ? 'si' : 'gj'], d = pot ? .075 : .03; return [[x, BOX.y0 + .018, -.6688], [x, y, z], [-.93, c[1] + d + .02, z], [c[0], c[1] + d, c[2]]]; };
export const TUBE0 = { si: [-.62, yf(-.62) + CH.tc, CH.tube.si], gj: [-.62, yf(-.62) + CH.tc, CH.tube.gj] };
function smallPath(kind, i, pot, y) {
  const g = kind === 'si' ? 'si' : 'gj', k = kind === 'si' ? 'si' : 'gy', x = POT.x[pot] + BOX[k], P = new Path([x, y, BOX.plate - .003]), F = FEED(k, pot), hx = holeX(g, i), tc = yf(hx) + CH.tc;
  P.v = .05; P.roll([x, y - .004, -.6688]).fall([x, F[0][1] + RS, -.6688]).mark('funnel'); P.v = .5; P.roll(...F.slice(1)); P.fall([...CUP[g].slice(0, 1), CUP[g][1] - .01, CUP[g][2]]).mark('cup'); P.v = .3; P.roll([TUBE0[g][0], TUBE0[g][1] - .004, TUBE0[g][2]], [CH.x0, yf(CH.x0) + CH.tc - .004, CH.tube[g]]).mark('tube'); P.roll([hx, tc - .004, CH.tube[g]]).mark('hole'); P.v = .1; P.fall([hx, tc - .034, CH.tube[g]]).mark('bowl'); return P;
}
const lane = (P, kind, x) => { const y = yf(x) + CH.top + RB, zb = CH.ball[kind], z = CH.z[kind], s = Math.sign(z - zb); P.v = .1; P.roll([x + .004, y - .004, zb + s * .024]).fall([x + .02, yf(x + .02) + RB, z]).mark('lane'); P.v = .25; return P; };
export const TROUGH = { si: [[1.12, yf(1.12), CH.z.si], [1.325, yf(1.325), CH.z.si]], gy: [[1.12, yf(1.12), CH.z.gy], [2.38, yf(2.38), CH.z.gy]], jm: [1.12, 1.9, 2.5, 2.7, 2.8, 2.9, 3.0, 3.08, 3.15].map(x => [x, yf(1.12) - .110 * (x - 1.12) / 2.03, mix(CH.z.jm, COL.z, ss(2.65, 3.17, x))]) };
export const PIPE = [[1.335, 1.505, -.862], [1.365, 1.478, -1.10], [1.52, 1.43, -1.38], [1.80, 1.375, BEAM.zN]];                                      // 시 구슬이 둥근 기둥으로 가는 통
const up = (q, d = RB) => [q[0], q[1] + d, q[2]];
function siPath(i) {
  const x = holeX('si', i), P = lane(new Path([x, yf(x) + CH.top + RB, CH.ball.si]), 'si', x); P.roll(...TROUGH.si.map(q => up(q))).mark('tail').fall([BELL.bowl[0], BELL.bowl[1] + RB, CH.z.si]).mark('hit').wait(.05, .3);
  P.fall(up(PIPE[0])); P.v = .35; P.roll(...PIPE.slice(1).map(q => up(q))).fall([WH.x, 1.33, BEAM.zN]).mark('pillar').fall([WH.x, BEAM.y + BEAM.half * sin(BEAM.max) + BEAM.h / 2 + RB, BEAM.zN]).mark('land'); return P;
}
const lotus = (c, i) => [COL[c] + side(i) * COL.dx, lv(i) + .002, COL.z];
// 연잎을 n층까지 굴러 내려가며 숟가락을 하나씩 친다
function cascade(P, c, n) { P.fall([COL[c] - COL.dx, lv(0) + .05 + RB, COL.z]); for (let i = 0; i < n; i++) { P.mark('hit').wait(.045, .25).fall(lotus(c, i).map((v, k) => k === 1 ? v + .004 : v)).mark('lotus'); if (i < n - 1) { P.v = .22; const a = side(i), b = side(i + 1); P.roll([COL[c] + a * .10, lv(i) - .012, COL.z], [COL[c] + b * (COL.dx - .004), lv(i) - .092, COL.z]).fall([COL[c] + b * COL.dx, lv(i + 1) + .05 + RB, COL.z]); } } return P; }
export const restB = i => [COL.B, lv(i) - .205, COL.z], restA = i => [COL.R + side(i) * COL.dx, lv(i) - .125, COL.trapZ], TRAY = { x0: 2.90, y: .145, dx: .051, z: [-.50, -.552] };
const slot = i => [TRAY.x0 + .035 + (i % 13) * TRAY.dx, TRAY.y + RB, TRAY.z[floor(i / 13)]], toTray = (P, i) => { const p = P.p, s = slot(i); P.fall([p[0], .30, p[2] > -.6 ? p[2] : -.60]); P.v = .25; P.roll([s[0] * .5 + p[0] * .5, .235, -.53], s); return P; };
export const CROSS = i => { const x = COL.L + side(i) * COL.dx, y = lv(i); return [[x, y - .045, COL.z], [x + .045, y - .066, COL.crossZ], [2.94, y - .106, COL.crossZ], [COL.B, y - .118, COL.z]]; };
function gyPath(n) { const x = holeX('gj', n * 5), P = lane(new Path([x, yf(x) + CH.top + RB, CH.ball.gy]), 'gy', x); P.roll(...TROUGH.gy.map(q => up(q))).mark('tail'); cascade(P, 'L', n + 1).fall(CROSS(n)[0]).mark('trap'); P.v = .3; P.roll(...CROSS(n).slice(1)).fall([COL.B, lv(n) - .15 + RB, COL.z]).mark('gong').wait(.045, .2).fall(restB(n)).mark('rest'); return P; }
function jmPath(n, m) {
  const x = holeX('gj', n * 5 + m), P = lane(new Path([x, yf(x) + CH.top + RB, CH.ball.jm]), 'jm', x); P.roll(...TROUGH.jm.map(q => up(q))).mark('tail'); cascade(P, 'R', m + 1).fall([P.p[0], lv(m) - .035, COL.trapZ]).mark('trap').fall(restA(m)).mark('rest');
  if (m === 4) { P.wait(.04, .2).fall([P.p[0], lv(m) - .20, COL.trapZ]).mark('pull').wait(.10, .1); toTray(P, n * 4 + 3); } return P;
}
const RELA = [1, 2, 3].map(m => [0, 1, 2, 3, 4].map(n => toTray(new Path(restA(m)), n * 4 + m - 1))), RELB = [0, 1, 2, 3, 4].map(n => toTray(new Path(restB(n)), 20 + n));
const BACK = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => { const P = new Path([WH.x, BEAM.y - BEAM.half * sin(BEAM.max) + BEAM.h / 2 + RB, BEAM.zN]); P.v = .15; return P.roll([WH.x, .128, BEAM.zN - .11], [WH.x, .110, SEAT.z0 + .10], [1.25 + .05 * i, .072 + RB, SEAT.z0 + .10]); });   // 가로나무에서 굴러 나와 홈통에 모인다

// ── 하루치 일의 목록. q: 절기, pot: 쓰는 수수호
const cache = new Map(), SIP = [...Array(12)].map((_, i) => siPath(i)), GYP = [0, 1, 2, 3, 4].map(gyPath), JMP = [0, 1, 2, 3, 4].map(n => [0, 1, 2, 3, 4].map(m => m ? jmPath(n, m) : null));
export const rodY = t => ROD.y0 + ROD.rate * (t - RUN0);                                                                                          // 가로쇠의 높이. t는 그날 0시부터의 초
export function plan(q, pot) {
  const key = q * 2 + pot; if (cache.has(key)) return cache.get(key); const N = night(q), E = [];
  for (let i = 0; i < 12; i++) E.push({ kind: 'si', i, t: (9 + 2 * i) * HOUR, sig: (5 + i) % 12 }); for (let j = 0; j < 25; j++) E.push({ kind: j % 5 ? 'jm' : 'gy', i: j, n: floor(j / 5), m: j % 5, t: (N.n0 + (N.n1 - N.n0) * j / 25) * HOUR });
  E.forEach((e, id) => { e.id = id; e.y = rodY(e.t); e.small = smallPath(e.kind, e.i, pot, e.y); e.t1 = e.small.marks.bowl[0]; e.t2 = e.t1 + .16; e.big = e.kind === 'si' ? SIP[e.i] : e.kind === 'gy' ? GYP[e.n] : JMP[e.n][e.m]; const M = e.big.marks, a = e.t2; e.hits = (M.hit || []).map(t => t + a); e.gong = (M.gong || []).map(t => t + a); e.strikes = e.kind === 'si' ? [['bell', e.hits[0] + .06]] : e.kind === 'gy' ? [...e.hits.map(t => ['drum', t + .06]), ['gong', e.gong[0] + .06]] : e.hits.map(t => ['gong', t + .06]); if (e.kind === 'si') e.land = a + M.land[0]; e.end = a + e.big.t + (e.kind === 'si' ? 1.2 : .6); });
  const S = E.filter(e => e.kind === 'si'), J = E.filter(e => e.kind !== 'si'), P = { E, S, J, N, order: [...E].sort((a, b) => a.t - b.t), end: N.n1 * HOUR }; cache.set(key, P); return P;
}
const bump = u => u < 0 || u > .42 ? 0 : u < .06 ? ss(0, .06, u) : 1 - ss(.10, .42, u);                                                             // 구슬에 맞은 숟가락이 기울었다 돌아온다
const topS = a => BEAM.y - BEAM.half * sin(a) * -1 + BEAM.finger;                                                                                  // 손가락 나무의 끝. a가 +면 앞쪽이 올라간 상태

const out = { small: [], big: [], lever: [], spoon: [], casL: [], casR: [], casB: [], gateL: [], gateR: [], god: [], arm: {}, last: {} };
/** T: 첫날 0시부터의 초(이어지는 날을 세려고 하루를 넘겨도 된다), q: 절기 번호 */
export function state(T, q) {
  const run = floor((T - RUN0) / DAY), t = T - run * DAY, pot = ((run % 2) + 2) % 2, P = plan(q, pot), o = out; Object.assign(o, { run, t, pot, plan: P });
  o.bar = rodY(t); o.water = [0, 1].map(p => p === pot ? o.bar - ROD.len - .035 : mix(o.bar - ROD.len - .035 + ROD.rate * DAY, .30, ss(0, 1.6 * HOUR, t - RUN0) ** .8)); o.dae = 1 - (t - RUN0) / DAY;
  let bellHit = 0, liftL = 0, liftR = 0, pull = 0; for (let i = 0; i < 5; i++) o.casL[i] = o.casR[i] = o.casB[i] = o.gateL[i] = o.gateR[i] = 0; const last = o.last = { bell: 99, drum: 99, gong: 99 }; o.busy = null; o.next = null;
  for (const e of P.E) {
    const u = t - e.t, id = e.id; for (const [k, s] of e.strikes) if (u >= s && u - s < last[k]) last[k] = u - s;
    o.lever[id] = u < 0 ? .38 * ss(-420, 0, u) : mix(.38, 1, ss(0, .10, u)); const sp = o.spoon[id] = ss(e.t1, e.t2, u);
    if (u < e.t1) o.small[id] = e.small.at(u); else { const k = e.kind === 'si' ? 'si' : e.kind, x = holeX(k === 'si' ? 'si' : 'gj', e.i), tc = yf(x) + CH.tc, a = sp * CH.tilt, s = Math.sign(CH.tube[k === 'si' ? 'si' : 'gj'] - CH.pivot[k]), ry = .009, rz = .03; o.small[id] = [x, tc - .043 + ry * cos(a) - rz * sin(a), CH.pivot[k] + s * (rz * cos(a) + ry * sin(a))]; }
    const b = u - e.t2; let p = e.big.at(b);
    if (e.kind === 'si') { if (e.hits[0] <= u) bellHit = max(bellHit, bump(u - e.hits[0])); }
    else {
      const c = e.kind === 'gy' ? o.casL : o.casR; e.hits.forEach((h, i) => { c[i] = max(c[i], bump(u - h)); }); e.gong.forEach(h => { o.casB[e.n] = max(o.casB[e.n], bump(u - h)); });
      if (e.kind === 'gy') { if (b >= e.big.marks.trap[0]) o.gateL[e.n] = ss(0, .12, b - e.big.marks.trap[0] - .05); const r = t - P.end; if (r > 0) { p = RELB[e.n].at(r - .08 * (4 - e.n)); o.gateL[e.n] = 1 - ss(0, .3, r); } }
      else { const five = P.J[e.n * 5 + 4], r = t - five.t - five.t2 - five.big.marks.pull[0]; if (b >= e.big.marks.trap[0] && e.m < 4) o.gateR[e.m] = ss(0, .12, b - e.big.marks.trap[0] - .05) * (1 - ss(.05, .3, r)); if (e.m < 4 && r > 0) p = RELA[e.m - 1][e.n].at(r - .05 * (3 - e.m)); if (e.m === 4) pull = max(pull, ss(0, .08, r) * (1 - ss(.7, 1.1, r))); }
    }
    o.big[id] = p; if (u >= -.5 && u < e.end + .4 && (!o.busy || u < t - o.busy.t)) o.busy = e;
  }
  for (const e of P.order) if (e.t > t && !o.next) o.next = e; o.pull = pull; o.bars = max(pull, t > P.end ? 1 - ss(8, 10, t - P.end) : 0) * 1; o.barB = t > P.end ? ss(0, .1, t - P.end) * (1 - ss(6, 7, t - P.end)) : 0;
  // 숟가락이 기둥 속의 막대를 밀어 올리고, 막대가 인형의 팔을 치받는다
  o.bell = bellHit; liftL = max(...o.casL); liftR = max(...o.casR, ...o.casB); o.lift = { si: .038 * bellHit, gy: .018 * liftL, jm: .018 * liftR }; o.arm = { si: bellHit, gy: liftL, jm: liftR };
  // 가로나무, 바퀴, 열두 신. cur: 지금 북쪽 끝을 누르는 구슬(0은 어제 것)
  let cur = -1, e = null; for (const s of P.S) if (t >= s.t + s.hits[0]) { cur = s.i; e = s; } const h = e ? t - e.t - e.hits[0] : 99, l = e ? t - e.t - e.land : 99; o.gate = e ? ss(0, .08, h) * (1 - ss(1.2, 1.5, h)) : 0;
  const down = ss(.22, .70, h) ** 1.3, rise = l < 0 ? 0 : (1 - (1 - clamp(l / .6)) ** 2) * (1 + .05 * sin(clamp((l - .5) / .5) * PI * 2) * (1 - clamp((l - .5) / .5))); o.beam = BEAM.max * clamp(e ? l >= 0 ? -1 + 2 * rise : 1 - 2 * down : 1, -1, 1.03);
  o.turn = 4 + cur + (e ? ss(.74, 1.52, h) : 1) - 0; const tip = topS(o.beam), slope = e ? .026 * (1 - ss(.74, 1.52, h)) : 0; o.finger = tip;                                                 // 바퀴가 돈 칸 수(앞에 선 신의 번호)
  const now = (5 + cur + 12) % 12, was = (now + 11) % 12; for (let i = 0; i < 12; i++) o.god[i] = 0; const lift = max(0, tip - WH.foot); if (!e || l >= 0) o.god[e ? now : 4] = lift; else o.god[was] = max(slope, h < .74 ? lift : 0); o.now = !e ? 4 : l >= 0 ? now : was; o.flap = clamp(e ? l >= 0 ? ss(0, .2, l) * (1 - ss(.62, .8, l)) : ss(.25, .35, h) * (1 - ss(.7, .9, h)) : 0);
  if (e) { const N = BEAM.y - BEAM.half * sin(o.beam) + BEAM.h / 2 + RB; if (l >= 0) o.big[e.id] = [WH.x, N, BEAM.zN]; for (const s of P.S) if (s.i < cur) { const nx = P.S[s.i + 1], r = t - nx.t - nx.hits[0] - .08; o.big[s.id] = r < 0 ? o.big[s.id] : BACK[s.i + 1].at(r); } o.old = BACK[0].at(t - P.S[0].t - P.S[0].hits[0] - .08); } else o.old = [WH.x, BEAM.y - BEAM.half * sin(BEAM.max) + BEAM.h / 2 + RB, BEAM.zN];
  if (e && l < 0) for (const s of P.S) if (s.i === cur - 1) o.big[s.id] = BACK[s.i + 1].at(h - .08);
  o.night = t >= P.N.n0 * HOUR && t < P.end; return o;
}
// 시각의 이름. 자시는 밤 11시에 시작한다. 한 시를 초와 정으로 나누고, 하루는 100각이다. 옛 시의 이름(si)과 locales에 있는 이름(half, ke, gyeong, jeom)을 돌려준다. 밤이 아니면 gyeong이 없다
export function names(t, P) {
  const h = (t / HOUR + 1) % 24, i = floor(h / 2), half = h / 2 - i, jeong = half >= .5, k = min(4, floor((half % .5) * 200 / 24)); let gyeong, jeom; if (t >= P.N.n0 * HOUR && t < P.end) { const j = min(24, floor((t / HOUR - P.N.n0) / (P.N.n1 - P.N.n0) * 25)); gyeong = 'gyeong.' + GYEONG[floor(j / 5)]; jeom = 'jeom.' + (j % 5 + 1); }
  return { si: SI[i], han: HAN[i], half: jeong ? 'half.정' : 'half.초', ke: 'ke.' + k, gyeong, jeom };
}
