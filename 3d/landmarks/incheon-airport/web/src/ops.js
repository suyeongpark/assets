// 비행기의 시간표와 움직임. 화면과 떼어 놓은 계산뿐이라 노드에서도 돌려 겹침을 확인할 수 있다.
// 좌표는 자료와 같은 (x, y): y는 활주로를 따라 북서쪽. 남풍일 때처럼 북쪽에서 내리고 남쪽으로 뜬다: 내리기 15L과 16R, 뜨기 15R과 16L
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, D2R = Math.PI / 180;
export const PERIOD = 1320, STEP = .25;      // 한 바퀴[초], 자리를 적어 두는 간격
// 자리마다 [내려앉는 시각, 밀려 나오는 시각]. web/plan.mjs로 서로 80m 넘게 떨어지는 때를 찾은 것
export const PLAN = { S0: [996, 234], S1: [326, 867], S2: [814, 28], S3: [110, 653], S4: [602, 1126], S5: [262, 814], Ei1: [1244, 476], Ei2: [1090, 330], Wi1: [128, 695], Wi2: [1254, 508] };
const SPEED = { wide: { v2: 80, app: 72, a: 1.9 }, quad: { v2: 84, app: 71, a: 1.75 }, narrow: { v2: 74, app: 68, a: 2.05 }, cargo: { v2: 84, app: 74, a: 1.75 } };

// ── 유도로 그래프와 가장 짧은 길
export function graph(D) {
  const N = D.node.length / 2, X = i => D.node[i * 2], Y = i => D.node[i * 2 + 1], E = Array.from({ length: N }, () => []);
  for (const [rw, ...w] of D.way) for (let i = 1; i < w.length; i++) { const a = w[i - 1], b = w[i], L = Math.hypot(X(a) - X(b), Y(a) - Y(b)), c = L * (rw ? 9 : 1); E[a].push([b, c]); E[b].push([a, c]); }
  const near = (x, y, ok = () => true) => { let m = 1e18, k = -1; for (let i = 0; i < N; i++) { if (!E[i].length || !ok(X(i), Y(i))) continue; const d = (X(i) - x) ** 2 + (Y(i) - y) ** 2; if (d < m) { m = d; k = i; } } return k; };
  // 꺾이는 각이 크면 값을 더한다. 상태는 (점, 어디서 왔는지)
  function route(a, b, dir, ban = () => false) {
    const key = (i, p) => i * 8192 + p, best = new Map(), from = new Map(), Q = [[0, a, 8191]]; best.set(key(a, 8191), 0);
    const push = e => { let i = Q.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (Q[p][0] <= Q[i][0]) break; [Q[p], Q[i]] = [Q[i], Q[p]]; i = p; } }, pop = () => { const r = Q[0], l = Q.pop(); if (Q.length) { Q[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= Q.length) break; if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++; if (Q[c][0] >= Q[i][0]) break; [Q[c], Q[i]] = [Q[i], Q[c]]; i = c; } } return r; };
    while (Q.length) {
      const [d, i, p] = pop(), k = key(i, p); if (d > best.get(k)) continue; if (i === b) { const P = []; let c = k; while (c !== undefined) { P.push(Math.floor(c / 8192)); c = from.get(c); } return P.reverse().map(i => [X(i), Y(i)]); }
      let ux, uy; if (p === 8191) { if (dir) [ux, uy] = dir; } else { ux = X(i) - X(p); uy = Y(i) - Y(p); const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; }
      for (const [j, c] of E[i]) { if (j === p || ban(X(j), Y(j))) continue; let vx = X(j) - X(i), vy = Y(j) - Y(i); const l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l; const q = ux === undefined ? 1 : ux * vx + uy * vy; if (q < .34) continue; const n = d + c + (1 - q) * 160, kk = key(j, i); if (n < (best.get(kk) ?? 1e18)) { best.set(kk, n); from.set(kk, k); push([n, j, i]); } }
    }
    return null;
  }
  return { X, Y, E, near, route };
}
// 꺾은선을 2m마다 끊고 모서리를 둥글린 뒤 방향과 굽은 정도를 구한다. soft: 둥글리는 폭[m]
export function curve(P, soft = 13) {
  const Q = [P[0]]; for (const p of P) { const q = Q[Q.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > .4) Q.push(p); } const c = [0]; for (let i = 1; i < Q.length; i++) c.push(c[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  const L = c[c.length - 1], n = Math.max(2, Math.round(L / 2)), h = L / n; let A = []; for (let i = 0, j = 0; i <= n; i++) { const s = i * h; while (j < Q.length - 2 && c[j + 1] < s) j++; const u = clamp((s - c[j]) / (c[j + 1] - c[j]), 0, 1); A.push([Q[j][0] + (Q[j + 1][0] - Q[j][0]) * u, Q[j][1] + (Q[j + 1][1] - Q[j][1]) * u]); }
  // 끝에서는 바깥으로 곧게 늘린 것으로 보고 섞으므로 시작과 끝의 자리와 방향이 남는다
  const w = Math.round(soft / h), at = i => i < 0 ? [2 * A[0][0] - A[-i][0], 2 * A[0][1] - A[-i][1]] : i > n ? [2 * A[n][0] - A[2 * n - i][0], 2 * A[n][1] - A[2 * n - i][1]] : A[i];
  for (let r = 0; r < 3 && w > 0 && n > w * 2; r++) { const B = []; for (let i = 0; i <= n; i++) { let x = 0, y = 0; for (let k = -w; k <= w; k++) { const p = at(i + k); x += p[0]; y += p[1]; } B.push([x / (2 * w + 1), y / (2 * w + 1)]); } A = B; }
  const S = [0]; for (let i = 1; i <= n; i++) S.push(S[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); const H = A.map((_, i) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(n, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }); for (let i = 1; i <= n; i++) H[i] = H[i - 1] + Math.atan2(Math.sin(H[i] - H[i - 1]), Math.cos(H[i] - H[i - 1]));
  const K = H.map((_, i) => { const a = Math.max(0, i - 3), b = Math.min(n, i + 3); return Math.abs(H[b] - H[a]) / Math.max(.1, S[b] - S[a]); }); return { A, S, H, K, L: S[n], n };
}
// 길 위의 빠르기: 굽은 곳에서는 옆으로 쏠리는 힘을 줄이고, 앞뒤로 서서히 바꾼다. 돌려주는 T는 점마다의 시각
export function timing(C, { v0 = 0, v1 = 0, vmax = 13, up = .55, down = .6, side = .75, stops = [] }) {
  const V = C.K.map(k => Math.min(vmax, Math.sqrt(side / Math.max(k, 1e-5)))); V[0] = Math.min(V[0], v0); if (v0 > vmax) V[0] = v0; V[C.n] = v1; for (const [s] of stops) V[C.S.findIndex(q => q >= s)] = 0;
  if (v0 > vmax) for (let i = 1; i <= C.n; i++) { const v = Math.sqrt(Math.max(0, V[i - 1] ** 2 - 2 * 1.8 * (C.S[i] - C.S[i - 1]))); if (v <= V[i]) break; V[i] = v; } else for (let i = 1; i <= C.n; i++) V[i] = Math.min(V[i], Math.sqrt(V[i - 1] ** 2 + 2 * up * (C.S[i] - C.S[i - 1])));
  for (let i = C.n - 1; i >= 0; i--) { const q = Math.sqrt(V[i + 1] ** 2 + 2 * (v0 > vmax ? 1.8 : down) * (C.S[i + 1] - C.S[i])); if (i > 0 || v0 <= vmax) V[i] = Math.min(V[i], q); }
  const T = [0]; for (let i = 1; i <= C.n; i++) T.push(T[i - 1] + 2 * (C.S[i] - C.S[i - 1]) / Math.max(.25, V[i] + V[i - 1])); return { V, T, time: T[C.n] };
}
const find = (T, t) => { let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= t ? a = m : b = m; } return [a, clamp((t - T[a]) / Math.max(1e-6, T[b] - T[a]), 0, 1)]; };

// ── 비행기 하나의 하루: 내려와 바퀴가 닿고(시각 0), 유도로를 지나 주기장에 서고, 밀려 나와(push) 뜬다
export const RW = { E: { land: 1447.1, take: 1033.6, y0: 1092, ref: ['15L', '15R'] }, W: { land: -1455.3, take: -1039.3, y0: 1346, ref: ['16R', '16L'] } }, TOUCH = 640, AWAY = 125, CLIMB = 150;
export const ST = { AIR: 1, IN: 2, PARK: 3, PUSH: 4, START: 5, OUT: 6, ROLL: 7, UP: 8 };
const G3 = Math.tan(3 * D2R);
// 돌려주는 값: 내리기 arr(t), 뜨기 dep(t). o = { x, y, z, h 기수 방향, pitch, bank, v 앞으로 가는 빠르기, flap, gear(1 접음), spoil, thr, st }
export function trip(G, s) {
  const E = s.x > 0, R = RW[E ? 'E' : 'W'], sg = E ? 1 : -1, K = SPEED[s.k], a = s.a * D2R, hx = Math.cos(a), hy = Math.sin(a), S = [s.px, s.py], south = s.n[0] === 'S';
  // 주기장에서 곧게 뒤로 가서 만나는 유도로. 들어올 때는 가운데 길, 나갈 때는 바깥 길로 한쪽으로만 돈다
  const lp = south ? [s.px, -347] : [E ? 189 : -195, s.py - hy * ((s.px - (E ? 189 : -195)) / hx)], ld = south ? [sg, 0] : [0, -1], mid = (x, y) => Math.abs(x - (E ? -2 : -2)) < 6 && y < -380 && y > -700;
  const ban = (x, y) => y > -370 && y < -330 && Math.abs(x) > 230, top = (x, y) => Math.abs(y + 348) < 8 && x * sg > 20 && x * sg < 160;
  // ── 들어오기
  const e = G.near(R.land, -900, (x, y) => Math.abs(x - R.land) < 6), m = G.near(-2, -520, mid), r1 = G.route(e, m, [0, -1], ban); const P1 = [[R.land, TOUCH], [R.land, -300], ...r1]; let tail;
  if (south) tail = [[-2, -347], lp]; else { const t = G.near(sg * 120, -348, top); tail = [[-2, -347], [E ? 189 : -195, -347], lp]; }
  if (south) P1.push(...tail, [s.px, -330], S); else P1.push(...tail, S); const C1 = curve(P1), T1 = timing(C1, { v0: K.app, v1: 0, vmax: 12.5, down: .5 }), tPark = T1.time;
  // ── 나가기: 뒤로 밀려 꼬리가 유도로 안쪽으로 돌고, 멈췄다가 앞으로
  const back = 92, end = [lp[0] - ld[0] * back, lp[1] - ld[1] * back], C2 = curve([S, lp, end], 11), T2 = timing(C2, { vmax: 2.1, up: .12, down: .12, side: .12 });
  const j = south ? G.near(sg * 150, -347, (x, y) => Math.abs(y + 348) < 8) : G.near(lp[0], lp[1] - 70, (x) => Math.abs(x - lp[0]) < 6), T = G.near(R.take, R.y0 - 20, x => Math.abs(x - R.take) < 6), r2 = G.route(j, T, ld, (x, y) => Math.abs(y + 765) < 16 && Math.abs(x) > 270 && Math.abs(x) < 900), C3 = curve([end, ...r2.filter(p => (p[0] - end[0]) * ld[0] + (p[1] - end[1]) * ld[1] > 30 || Math.hypot(p[0] - end[0], p[1] - end[1]) > 200), [R.take, R.y0 - 130]]), T3 = timing(C3, { vmax: 12.5, v0: 0, v1: 0 }), WAIT = 38, HOLD = 7;
  const tOut = T2.time + WAIT, tRoll = tOut + T3.time + HOLD, y1 = R.y0 - 130;
  // ── 뜨기: 미리 적분해 둔다
  const F = []; { let x = R.take, y = y1, z = 0, h = -Math.PI / 2, v = 0, p = 0, vz = 0, b = 0, up = -1; const n = Math.ceil((CLIMB + 60) / STEP); for (let i = 0; i <= n; i++) {
    const t = i * STEP; F.push([x, y, z, h, p, b, v, up < 0 ? 0 : t - up]); const air = up >= 0 ? t - up : 0; v += (up < 0 ? K.a * (1 - .28 * v / K.v2) : v < 108 && air > 12 ? .55 : .15) * STEP; if (v > K.v2 * .94) p = Math.min(p + 2.6 * D2R * STEP, (air > 40 ? 10 : 13) * D2R); if (up < 0 && p > 7.5 * D2R) up = t; if (up >= 0) { vz += ((air > 40 ? 11 : 14) - vz) * STEP * .32; z += vz * STEP; }
    const want = air > 26 && air < 74 ? 21 * D2R * sg : 0; b += clamp(want - b, -.055 * STEP * 1.6, .055 * STEP * 1.6); h += 9.81 * Math.tan(b) / Math.max(30, v) * STEP; x += Math.cos(h) * v * STEP; y += Math.sin(h) * v * STEP; } }
  const tUp = tRoll + CLIMB, on = (C, T, t, o, rev) => { const [i, u] = find(T.T, t), q = Math.min(C.n, i + 1), w = v => C.A[i][v] + (C.A[q][v] - C.A[i][v]) * u; o.x = w(0); o.y = w(1); o.z = 0; o.h = C.H[i] + (C.H[q] - C.H[i]) * u + (rev ? Math.PI : 0); o.v = (T.V[i] + (T.V[q] - T.V[i]) * u) * (rev ? -1 : 1); o.bank = 0; o.pitch = 0; };
  const arr = (t, o) => {
    if (t < -AWAY) return false; o.gear = 0; o.spoil = 0; o.flap = 1; o.thr = .35;
    if (t < 0) { const d = -t * K.app; o.x = R.land; o.y = TOUCH + d; o.z = d > 250 ? (d - 125) * G3 : G3 * d * d / 500; o.h = -Math.PI / 2; o.v = K.app; o.pitch = (2.6 + 3.2 * ss(380, 40, d)) * D2R; o.bank = .012 * Math.sin(t * .37) * ss(0, 900, d); o.gear = 1 - ss(-AWAY + 8, -AWAY + 20, t); o.flap = .55 + .45 * ss(-AWAY + 10, -AWAY + 30, t); o.st = ST.AIR; return true; }
    if (t < tPark) { on(C1, T1, t, o); o.pitch = 5.8 * D2R * (1 - ss(.8, 5.2, t)); o.spoil = ss(.2, 1.1, t) * ss(14, 22, o.v); o.flap = 1 - ss(45, 60, t); o.thr = t < 14 ? .3 + .5 * ss(1.5, 3, t) * ss(14, 11, t) : .22; o.st = ST.IN; return true; }
    o.x = S[0]; o.y = S[1]; o.z = 0; o.h = a; o.v = 0; o.pitch = o.bank = 0; o.flap = 0; o.thr = .22 * ss(tPark + 25, tPark + 5, t); o.st = ST.PARK; return true; };
  const dep = (t, o) => {
    if (t < 0 || t > tUp) return false; o.gear = 0; o.spoil = 0; o.flap = 0; o.thr = 0;
    if (t < T2.time) { on(C2, T2, t, o, true); o.st = ST.PUSH; return true; }
    if (t < tOut) { on(C2, T2, T2.time, o, true); o.v = 0; o.thr = .2 * ss(T2.time + 4, T2.time + 20, t); o.st = ST.START; return true; }
    if (t < tRoll) { on(C3, T3, t - tOut, o); o.flap = .4 * ss(tOut, tOut + 12, t); o.thr = .22; o.st = ST.OUT; return true; }
    const q = (t - tRoll) / STEP, i = Math.min(F.length - 2, Math.floor(q)), u = q - i, A = F[i], B = F[i + 1], w = k => A[k] + (B[k] - A[k]) * u, air = w(7); o.x = w(0); o.y = w(1); o.z = w(2); o.h = w(3); o.pitch = w(4); o.bank = w(5); o.v = w(6); o.gear = ss(4, 12, air); o.flap = .4 * (1 - ss(28, 42, air)); o.thr = ss(0, 4, t - tRoll) * (1 - .15 * ss(20, 30, air)); o.st = air > 0 ? ST.UP : ST.ROLL; return true; };
  return { R, E, arr, dep, tPark, tPush: T2.time, tOut, tRoll, tUp, C1, C2, C3, T1, T3, k: s.k, S, a };
}
// 시간표 전체. at(i, 시각, o)는 i번째 비행기의 지금 자리를 o에 적고, 하늘 멀리 있으면 false를 돌려준다
export function makeOps(site, D, plan = PLAN) {
  const G = graph(D), P = site.stand.map((s, i) => ({ s, i })).filter(q => q.s.live && plan[q.s.n]).map(q => ({ ...q, ...trip(G, q.s), t0: plan[q.s.n][0], t1: plan[q.s.n][1] })), mod = (t, m = PERIOD) => (t % m + m) % m;
  const at = (i, t, o) => {
    const p = P[i], since = mod(t - p.t0 + AWAY) - AWAY, out = mod(t - p.t1);      // 내려앉은 뒤, 밀려 나온 뒤 지난 시간
    const park = mod(p.t1 - p.t0); o.push = since >= 0 && since < park ? park - since : -out; o.since = since;
    if (since < park) return p.arr(since, o); return p.dep(out, o); };
  return { G, P, at, PERIOD, mod };
}
