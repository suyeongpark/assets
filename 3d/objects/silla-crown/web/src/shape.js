import * as THREE from 'three';
import { rng, noise, smooth, mix } from './num.js';
// 금관의 도형. 화면(main.js)과 모델 파일(export.mjs)이 함께 쓴다. 판 위의 자리는 u(가로), v(세로)를 mm로 적고, 다 만든 도형은 m다
// 치수: 높이 325, 관테 지름 200은 공개 수치. 나머지는 공개된 정면·뒷면 사진의 비례로 어림했다
export const BAND = { R: 100, H: 43, gap: 5 }, TH = .28, LAP = 12, TOP = 325 - BAND.H + LAP;      // LAP: 세움장식이 관테 안쪽에 겹치는 길이, TOP: 세움장식 판의 길이
export const PLATES = [                                                                          // a: 정면에서 잰 각도, lean: 바깥으로 벌어진 각도
  { key: 'front', kind: 'tree', a: 0, lean: 5.0, seed: 3 }, { key: 'right', kind: 'tree', a: 71, lean: 8.6, seed: 11 }, { key: 'left', kind: 'tree', a: -71, lean: 8.6, seed: 23 },
  { key: 'antR', kind: 'antler', a: 130, lean: 7.4, seed: 31, flip: -1 }, { key: 'antL', kind: 'antler', a: -130, lean: 7.4, seed: 47, flip: 1 } ];
const D2 = Math.PI / 180, sum = (a, b) => a + b, V3 = THREE.Vector3;

// ── 판의 윤곽
const bez = (p, a, b, q, n) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, s = 1 - t; return [0, 1].map(k => s * s * s * p[k] + 3 * s * s * t * a[k] + 3 * s * t * t * b[k] + t * t * t * q[k]); });
// 꽃봉오리. 목의 오른쪽에서 끝을 돌아 목의 왼쪽까지. h: 높이, w: 반너비, n: 목의 반너비, m: 가장 넓은 곳의 높이
const bud = (n, w, h, m, k = 7) => { const R = [...bez([n, 0], [w * .92, .2], [w * 1.03, m * .45], [w, m], k), ...bez([w, m], [w * .97, m + (h - m) * .50], [w * .27, m + (h - m) * .58], [0, h], k)]; return [[n, 0], ...R, ...R.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [-n, 0]]; };
export const TIER = i => 32 + 57.3 * i, ARM = 14.5, NECK = 33, OUT = i => 44.5 - .6 * i, stemW = v => mix(15.6, 12.4, v / 256), VERT = 14;
export function treeOutline(seed = 0, tiers = 4) {
  const r = rng(seed * 77 + 5), j = a => (r() - .5) * a, side = s => { const L = [[stemW(0), 0]]; for (let i = 0; i < tiers; i++) { const b = TIER(i) + j(.8), o = OUT(i) + j(1), t = b + ARM + j(.8), w = stemW(b), c = o - VERT / 2; L.push([w, b], [o, b - .3 + j(.6)], ...bud(VERT / 2 - .5, 11.4 + j(.5), 19.5 + j(.8), 7.6).map(([x, y]) => [c + x + j(.12), b + NECK + y]), [o - VERT, t], [stemW(t), t]); } return L.map(([x, y]) => [x * s, y]); };
  const n = TIER(tiers - 1) + 49, R = side(1), L = side(-1).reverse(), T = bud(stemW(n), 25, TOP - TIER(3) - 49, 14.5, 12).map(([x, y]) => [x, n + y]); return [...R, ...T, ...L];
}
// 사슴뿔 모양: 휘어 오르는 줄기에서 가지가 좌우로 엇갈려 난다
export const ANT = { H: 276, neck: 228, x: v => 5.5 * Math.sin(v / 276 * Math.PI * 1.9) - 3 * smooth(180, 276, v), w: v => mix(10.8, 7.4, v / 228), B: [[62, -1, 27], [101, 1, 27], [141, -1, 26], [178, 1, 25]] };
export function antlerOutline(seed = 0, flip = 1) {
  const r = rng(seed * 91 + 2), j = a => (r() - .5) * a, side = s => { const L = []; let v = 0; const go = to => { while (v < to) { L.push([ANT.x(v) + s * ANT.w(v), v]); v += 6; } }; for (const [b, d, len] of ANT.B) if (d === s) { go(b - 9); const e = [ANT.x(b - 8) + s * ANT.w(b - 8), b - 8], f = [ANT.x(b + 9) + s * ANT.w(b + 9), b + 9], a = 50 * D2, dir = [s * Math.sin(a), Math.cos(a)], nr = [Math.cos(a), -s * Math.sin(a)], c = [ANT.x(b) + s * ANT.w(b) * .5 + dir[0] * len * .8, b + dir[1] * len * .8];
      const at = ([x, y]) => [c[0] + nr[0] * x + dir[0] * y, c[1] + nr[1] * x + dir[1] * y]; let Q = bud(5.2, 9.6 + j(.6), 17.5 + j(1), 6.6).map(at); if (s < 0) Q = Q.reverse(); L.push(e, ...Q, f); v = b + 15; } go(ANT.neck); return L; };
  const n = ANT.neck, T = bud(ANT.w(n), 15.6, ANT.H - n, 17, 10).map(([x, y]) => [ANT.x(n) + x - 3 * (y / 48) ** 2, n + y]), P = [...side(1), ...T, ...side(-1).reverse()]; return flip > 0 ? P : P.map(([x, y]) => [-x, y]).reverse();
}
const dense = (P, step) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / step)); return Array.from({ length: n }, (_, k) => [mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)]); }).filter((p, i, A) => { const q = A[(i + 1) % A.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .02; });
export function sdf(P) {                                                                         // 윤곽까지의 거리. 안쪽이 +
  const n = P.length; return (x, y) => { let d = 1e9, c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12))), dx = wx - ex * t, dy = wy - ey * t; d = Math.min(d, dx * dx + dy * dy); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } return (c ? 1 : -1) * Math.sqrt(d); };
}

// ── 두드린 점. 윤곽에서 d만큼 안으로 들어온 줄을 따라 pitch마다 하나씩. order: 두드리는 순서(0~1)
function edgeDots(P, S, d, pitch, r, keep, o0, o1) {
  const Q = dense(P, .3), A = []; let area = 0; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length]; area += p[0] * q[1] - q[0] * p[1]; }); const sg = Math.sign(area); let last = null, go = 0;
  Q.forEach((p, i) => { const a = Q[(i + Q.length - 1) % Q.length], b = Q[(i + 1) % Q.length], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, x = p[0] - sg * ty / l * d, y = p[1] + sg * tx / l * d; if (S(x, y) < d - .12 || !keep(x, y)) return; if (last) go += Math.hypot(x - last[0], y - last[1]); if (!last || go >= pitch * (.94 + .12 * r())) { if (!A.some(q => Math.hypot(q[0] - x, q[1] - y) < pitch * .62)) { A.push([x + (r() - .5) * .16, y + (r() - .5) * .16, .40 + .10 * r()]); go = 0; } } last = [x, y]; });
  return A.map((q, i) => [...q, mix(o0, o1, i / A.length)]);
}

// ── 다섯 세움장식과 관테를 한 가지 꼴로 적는다: 윤곽, 점, 혹(boss), 구멍, 동그라미, 달개와 곱은옥의 자리
export const HALF = Math.PI * BAND.R - BAND.gap / 2;                                               // 관테를 편 길이의 절반
function buildPlate(p) {
  const r = rng(p.seed * 131 + 9), j = a => (r() - .5) * a, tree = p.kind === 'tree', P = tree ? treeOutline(p.seed) : antlerOutline(p.seed, p.flip), S = sdf(P), sp = [], ja = [], bosses = [], holes = [];
  const boss = (u, v, k = 1) => bosses.push([u, v, (5.4 + j(.8)) * k, (1.75 + j(.4)) * k]), hang = (u, v, b = 0) => { u += j(.8); v += j(.8); if (b) boss(u, v, b); holes.push([u, v]); sp.push([u, v]); }, jade = (u, v, size) => { u += j(.8); holes.push([u, v]); ja.push([u, v, size]); };
  if (tree) {
    for (let i = 0; i < 4; i++) { const b = TIER(i), o = OUT(i), c = o - VERT / 2, w = stemW(b + 25) - 4.6; for (const s of [-1, 1]) { hang(s * c, b + NECK + 8, 1); hang(s * c, b + 7.2, .8); hang(s * (stemW(b) + 7), b + 7.4); hang(s * w, b + 21); hang(s * w, b + 47); hang(s * (o - 4.6), b + 19); jade(s * c, b + NECK - 2, 24.5 + j(4)); } hang(0, b + 4, .9); hang(1, b + 17); hang(-1, b + 27, .9); hang(0, b + 49, 1); jade(0, b + 36.5, 28 + j(4)); }
    hang(0, 19, .9); hang(-10.4, 25); hang(10.4, 25); const n = TIER(3) + 49; for (const s of [-1, 1]) { hang(s * 7.6, n - 14); hang(s * 9.5, n + 3); hang(s * 19.4, n + 13); hang(s * 14.8, n + 24); } hang(0, n - 8, 1); hang(0, n + 34); jade(0, n + 25, 25); boss(0, n + 14, 1.35);
  } else {
    const f = p.flip, X = v => ANT.x(v) * f, W = v => ANT.w(v) - 4.2; for (const v of [28, 48, 82, 122, 160, 199]) hang(X(v), v, .85); for (const v of [38, 60, 72, 94, 112, 132, 152, 170, 188, 210]) for (const s of [-1, 1]) { if (v === 60 && s > 0 || v === 210 && s < 0 || v === 94 && s > 0) continue; hang(X(v) + s * W(v), v + j(3)); }
    const n = ANT.neck, x = X(n); hang(x, n + 10, 1); hang(x - 9.4, n + 17); hang(x + 9.4, n + 17); hang(x - 7.6 - f, n + 29); hang(x + 7.0 - f, n + 29); hang(x - 2.2 * f, n + 39); jade(x, n + 25, 24 + j(3)); boss(x - f, n + 22, 1.15);
    for (const [b, d, len] of ANT.B) { const s = d * f, a = 50 * D2, at = q => [X(b) + s * (ANT.w(b) * .5 + Math.sin(a) * q), b + Math.cos(a) * q], c = at(len * .8 + 7), e = at(len * .52); boss(...c, .95); const h = at(len * .8 + 9.5); hang(h[0] - s * 3.4, h[1] + 3.4); hang(h[0] + s * 4.2, h[1] - 4.0); hang(e[0], e[1] - 3); jade(c[0], c[1] - 1, 22.5 + j(4)); }
  }
  const top = (x, y) => y > 1.2, rows = tree ? [[1.45, .5], [3.45, 1]] : [[1.35, 1]]; let o = 0; const dots = rows.flatMap(([d, e]) => { const A = edgeDots(P, S, d, tree ? 1.42 : 1.55, r, top, o, e); o = e; return A; });
  for (const s of [-1, 1]) holes.push([s * 9, 6.2]); holes.push([0, 6.2]);
  return { ...p, P, S, dots, bosses, holes, rings: [], sp, ja, box: [Math.min(...P.map(q => q[0])) - 2, -2, Math.max(...P.map(q => q[0])) + 2, Math.max(...P.map(q => q[1])) + 2] };
}
function buildBand() {
  const r = rng(173), j = a => (r() - .5) * a, H = BAND.H, P = [[-HALF, 0], [HALF, 0], [HALF, H], [-HALF, H]], S = sdf(P), N = 23, L = HALF * 2 / N, sp = [], ja = [], bosses = [], holes = [], rings = [], dots = [];
  const line = f => { for (let u = -HALF + 1.4; u < HALF - 1;) { const v = f(u), k = (f(u + .05) - v) / .05; dots.push([u + j(.12), v + j(.12), .36 + .08 * r(), (u + HALF) / HALF / 2]); u += 1.32 * (.93 + .14 * r()) / Math.hypot(1, k); } }, wave = u => 5 + 2.35 * Math.cos(u / L * Math.PI * 2 + Math.PI);
  line(() => 1.15); line(() => 9.1); line(() => H - 1.15); line(() => H - 9.1); line(wave); line(u => H - wave(u));
  for (let i = 0; i < N; i++) { const u = (i - (N - 1) / 2) * L; if (i) { rings.push([u - L / 2, 6.6], [u - L / 2, H - 6.6]); } for (const [x, v, k] of [[u, H - 6.6, .62], [u + (i < N - 1 ? L / 2 : L * .3), H / 2 + 1, .95], [u, 6.6, .62]]) { const y = v + j(.5), z = x + j(.8); bosses.push([z, y, 5.4 * k, 1.75 * k]); holes.push([z, y]); sp.push([z, y]); } }
  for (const a of [0, 32, 57, 84, 116]) for (const s of a ? [-1, 1] : [1]) { const u = s * a * D2 * BAND.R + j(2), v = H - 11.5 + j(1.5); holes.push([u, v]); ja.push([u, v, a ? 32.5 + j(4) : 33]); }
  for (const s of [-1, 1]) for (const v of [12, 31]) holes.push([s * (HALF - 4), v]);                  // 관테 양 끝의 구멍. 못이나 금실로 이은 자국은 없다
  return { key: 'band', kind: 'band', seed: 5, a: 0, P, S, dots, bosses, holes, rings, sp, ja, box: [-HALF - 2, -2, HALF + 2, H + 2] };
}
let cache = null; export const crown = () => cache ||= [buildBand(), ...PLATES.map(buildPlate)];

// ── 판을 휘어 제자리에 놓는다: 판 위의 (u, v) -> 자리[mm]
const wob = (u, v, s, f) => noise(u * f + s * 17.3 + 60, v * f + s * 9.1 + 60) - .5;
function place(p, u, v, o) {
  if (p.kind === 'band') { const a = u / BAND.R, R = BAND.R + 1.1 * (v / BAND.H) + 1.3 * Math.cos(2 * a + .6) + .9 * Math.sin(3 * a + 1) + 1.1 * wob(u, v, 5, .045); return o.set(Math.sin(a) * R, v, Math.cos(a) * R); }
  const l = p.lean * D2, k = smooth(4, 60, v), rc = mix(99, 210, smooth(4, 110, v)), t = Math.max(0, v - 14), r = 99.05 - .1 + Math.sin(l) * t * k, y = BAND.H - LAP + v - (1 - Math.cos(l)) * t, a = u / rc, au = Math.max(0, Math.abs(u) - 15) / 28, s = p.seed;
  const bend = k * (2.6 * wob(u, v, s, .022) + 1.0 * wob(u, v, s + 4, .07) + au * au * 6.5 * (wob(Math.sign(u) * 40, v, s + 8, .03)) + .0016 * (v - 150) * Math.abs(wob(0, v, s, .01)) * u * .2);
  const x = Math.sin(a) * rc, z = r - rc * (1 - Math.cos(a)) + bend, c = Math.cos(p.a * D2), q = Math.sin(p.a * D2); return o.set(x * c + z * q, y, z * c - x * q);
}
const pa = new V3(), pb = new V3();
export function frame(p, u, v) { const e = .25, P = place(p, u, v, new V3()), T = place(p, u + e, v, pa).clone().sub(place(p, u - e, v, pb)).normalize(), B = place(p, u, v + e, pa).clone().sub(place(p, u, v - e, pb)).normalize(), N = T.clone().cross(B).normalize(); B.crossVectors(N, T); return { P, T, B, N }; }
export const bossH = (p, u, v) => { let h = 0; for (const [x, y, r, k] of p.bosses) { const q = ((u - x) ** 2 + (v - y) ** 2) / (r * r); if (q < 1) h += k * (1 - q) ** 2; } return h; };

// ── 얇은 판의 도형. 윤곽을 잔 격자로 잘라 앞면과 뒷면을 만들고 가장자리에 두께를 두른다. aE: 0 앞, -1 뒤, 1 가장자리
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
function clip(P, k, lim, sg) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = (a[k] - lim) * sg, db = (b[k] - lim) * sg; if (da >= 0) o.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; }
export function sheet(p, step = 1.8, P0 = p.P, bosses = true) {
  const P = dense(P0, step), x0 = Math.min(...P.map(q => q[0])), y0 = Math.min(...P.map(q => q[1])), nx = Math.ceil((Math.max(...P.map(q => q[0])) - x0) / step), ny = Math.ceil((Math.max(...P.map(q => q[1])) - y0) / step), cut = new Uint8Array(nx * ny), id = new Map(), V = [], I = [];
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = 8; for (let k = 0; k <= n; k++) for (const [ex, ey] of [[-1e-3, -1e-3], [1e-3, 1e-3], [-1e-3, 1e-3], [1e-3, -1e-3]]) { const cx = Math.floor((mix(a[0], b[0], k / n) + ex - x0) / step), cy = Math.floor((mix(a[1], b[1], k / n) + ey - y0) / step); if (cx >= 0 && cy >= 0 && cx < nx && cy < ny) cut[cy * nx + cx] = 1; } });
  const vert = (u, v) => { const k = Math.round(u * 200) + ',' + Math.round(v * 200); let i = id.get(k); if (i === undefined) { i = V.length; V.push([u, v]); id.set(k, i); } return i; };
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = x0 + x * step, b = y0 + y * step; if (!cut[y * nx + x]) { if (inside(P, a + step / 2, b + step / 2)) { const q = [vert(a, b), vert(a + step, b), vert(a + step, b + step), vert(a, b + step)]; I.push(q[0], q[1], q[2], q[0], q[2], q[3]); } continue; }
    let Q = P; for (const [k, l, s] of [[0, a, 1], [0, a + step, -1], [1, b, 1], [1, b + step, -1]]) { Q = clip(Q, k, l, s); if (Q.length < 3) break; } if (Q.length < 3) continue; Q = Q.filter((q, i) => { const n = Q[(i + 1) % Q.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 1e-4; }); if (Q.length < 3) continue; const C = Q.map(q => new THREE.Vector2(...q)); if (THREE.ShapeUtils.area(C) < 0) C.reverse(); for (const f of THREE.ShapeUtils.triangulateShape(C, [])) { const t = f.map(i => vert(C[i].x, C[i].y)); if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) I.push(...t); } }
  const F = V.map(([u, v]) => { const f = frame(p, u, v); f.P.addScaledVector(f.N, bosses ? bossH(p, u, v) : 0); return f; }), n = V.length, pos = [], nor = [], tan = [], uv = [], aE = [], idx = [], h = TH / 2;
  const put = (f, z, N, T, u, v, e) => { pos.push(f.P.x + f.N.x * z, f.P.y + f.N.y * z, f.P.z + f.N.z * z); nor.push(N.x, N.y, N.z); tan.push(T.x, T.y, T.z); uv.push(u, v); aE.push(e); };
  F.forEach((f, i) => put(f, h, f.N, f.T, ...V[i], 0)); F.forEach((f, i) => put(f, -h, f.N.clone().negate(), f.T, ...V[i], -1)); for (let i = 0; i < I.length; i += 3) { idx.push(I[i], I[i + 1], I[i + 2], n + I[i], n + I[i + 2], n + I[i + 1]); }
  let area = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }); const sg = Math.sign(area);
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ou = sg * (b[1] - a[1]) / l, ov = -sg * (b[0] - a[0]) / l, o = pos.length / 3; for (const q of [a, b]) { const f = frame(p, ...q); f.P.addScaledVector(f.N, bosses ? bossH(p, ...q) : 0); const O = f.T.clone().multiplyScalar(ou).addScaledVector(f.B, ov); put(f, h, O.clone().addScaledVector(f.N, .8).normalize(), f.T, ...q, 1); put(f, 0, O, f.T, ...q, 1); put(f, -h, O.clone().addScaledVector(f.N, -.8).normalize(), f.T, ...q, 1); } const s = sg > 0 ? [0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4] : [0, 4, 1, 0, 3, 4, 1, 5, 2, 1, 4, 5]; idx.push(...s.map(k => o + k)); });
  return geom({ position: pos.map(q => q * .001), normal: nor, aT: tan, uv, aE }, idx);
}
export function geom(A, idx) { const g = new THREE.BufferGeometry(), n = A.position.length / 3; for (const k in A) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], A[k].length / n)); if (idx) g.setIndex(idx); return g; }
// 자르고 남은 금판: 네모난 금판에서 세움장식을 도려낸 나머지
export const wasteOutline = p => { const [a, , c, d] = p.box, P = p.P.slice(), k = P.reduce((m, q, i) => q[1] < .01 && q[0] > 0 ? i : m, 0), Q = [...P.slice(k), ...P.slice(0, k)]; return [[c + 2, 0], [c + 2, d + 2], [a - 2, d + 2], [a - 2, 0], ...Q.slice().reverse()]; };

// ── 달개. 가위로 오려 조금씩 모난 원판에 구멍을 뚫었다. 구멍이 원점이고 아래로 늘어진다
export function disc(seed, R = 5.2, heart = false) {
  const r = rng(seed), n = heart ? 36 : 34, hole = .72, hy = heart ? 1.35 : 1.45, cy = heart ? -3.6 : hy - R, ph = [r() * 7, r() * 7, r() * 7], bx = (r() - .5) * .035, by = (r() - .5) * .03, dome = (r() < .5 ? -1 : 1) * (.012 + .012 * r()), pos = [], uv = [], idx = [], ring = [];
  const edge = a => { if (!heart) { const k = R * (1 + .012 * Math.sin(a * 5 + ph[0]) + .012 * Math.sin(a * 3 + ph[1]) + .008 * Math.sin(a * 9 + ph[2])); return [Math.sin(a) * k, cy + Math.cos(a) * k]; } const c = Math.cos(a), s = Math.sin(a), f = (1 - c) / 2; return [s * 3.95 * (1 - .30 * f ** 2.2 + .05 * Math.sin(a * 4 + ph[0])) * Math.pow(Math.max(0, 1 - Math.pow(f, 7)), .5), -3.55 + 3.9 * c - 1.7 * f ** 6 - 1.0 * Math.exp(-a * a * 9) - 1.0 * Math.exp(-((a - 2 * Math.PI) ** 2) * 9)]; };
  const Z = (x, y) => dome * ((x * x) + (y - cy) ** 2) + bx * x * (y - cy) + by * x * Math.abs(x) * .4, K = 3; for (let k = 0; k <= K; k++) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, e = edge(a), h = [Math.sin(a) * hole, Math.cos(a) * hole], t = (k / K) ** .85; ring.push([mix(h[0], e[0], t), mix(h[1], e[1], t)]); }
  const N = [], h = .11, m = ring.length, nn = (x, y) => { const e = .05, a = (Z(x + e, y) - Z(x - e, y)) / e / 2, b = (Z(x, y + e) - Z(x, y - e)) / e / 2, l = Math.hypot(a, b, 1); return [-a / l, -b / l, 1 / l]; };
  for (const s of [1, -1]) ring.forEach(([x, y]) => { const q = nn(x, y); pos.push(x, y, Z(x, y) + s * h); N.push(q[0] * s, q[1] * s, q[2] * s); uv.push(x, y); }); for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d, m + a, m + b, m + c, m + b, m + d, m + c); }
  for (const [k, sg] of [[K, 1], [0, -1]]) { const o = pos.length / 3; for (let i = 0; i < n; i++) { const [x, y] = ring[k * n + i], [x1, y1] = ring[k * n + (i + 1) % n], [x2, y2] = ring[k * n + (i + n - 1) % n], tx = x1 - x2, ty = y1 - y2, l = Math.hypot(tx, ty), nx = -ty / l * sg, ny = tx / l * sg; for (const s of [1, -1]) { pos.push(x, y, Z(x, y) + s * h); N.push(nx, ny, s * .5); uv.push(x, y); } } for (let i = 0; i < n; i++) { const a = o + i * 2, b = o + (i + 1) % n * 2; sg > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = geom({ position: pos.map(q => q * .001), normal: N, uv }, idx); fixWinding(g); return g;
}
// 면의 방향을 법선에 맞춘다
export function fixWinding(g) { const p = g.attributes.position.array, n = g.attributes.normal.array, I = g.index.array; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map(k => p[b + k] - p[a + k]), v = [0, 1, 2].map(k => p[c + k] - p[a + k]), f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if ([0, 1, 2].map(k => f[k] * (n[a + k] + n[b + k] + n[c + k])).reduce(sum) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } return g; }

// ── 금실. 길을 따라 둥근 단면을 잇는다. 길이 단위는 mm
export function tube(path, r, n = 6, closed = false) {
  const pos = [], nor = [], idx = [], m = path.length, T = path.map((p, i) => { const a = path[closed ? (i + m - 1) % m : Math.max(0, i - 1)], b = path[closed ? (i + 1) % m : Math.min(m - 1, i + 1)]; return b.clone().sub(a).normalize(); }); let N = new V3(.31, .87, .39).cross(T[0]).normalize();
  path.forEach((p, i) => { N.addScaledVector(T[i], -N.dot(T[i])).normalize(); const B = T[i].clone().cross(N); for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); nor.push(d.x, d.y, d.z); } });
  for (let i = 0; i < (closed ? m : m - 1); i++) for (let k = 0; k < n; k++) { const j = (i + 1) % m, a = i * n + k, b = i * n + (k + 1) % n, c = j * n + k, d = j * n + (k + 1) % n; idx.push(a, b, c, b, d, c); }
  if (!closed) for (const [i, s] of [[0, -1], [m - 1, 1]]) { const o = pos.length / 3; pos.push(path[i].x, path[i].y, path[i].z); nor.push(...T[i].clone().multiplyScalar(s).toArray()); for (let k = 0; k < n; k++) idx.push(o, i * n + k, i * n + (k + 1) % n); }
  return { pos, nor, idx };
}
export function join(L, scale = .001) { const pos = [], nor = [], idx = []; for (const { pos: p, nor: n, idx: q } of L) { const o = pos.length / 3; for (const x of p) pos.push(x * scale); for (const x of n) nor.push(x); for (const i of q) idx.push(o + i); } const g = geom({ position: pos, normal: nor }, idx); return fixWinding(g); }
// 두 가닥을 꼰 금실: 판의 구멍(원점)에서 +z로 12mm 나가 고리로 끝난다. 앞은 판을 뚫고 뒤에서 접힌다
export const WIRE = 12, EYE = 1.35;
export function twist(seed, L = WIRE, back = true, seg = 7, n = 5) {
  const r = rng(seed), rw = .235, ro = .235, turns = L / 2.75, S = [], sag = t => new V3((r0 - .5) * 1.3 * Math.sin(t * 3.1), (.9 + r1) * Math.sin(t * Math.PI) * .9, 0), r0 = r(), r1 = r(), N = Math.round(turns * seg);
  for (const s of [0, Math.PI]) { const P = []; if (back) { const a = s + 1.1 + r0; P.push(new V3(Math.cos(a) * 1.9, Math.sin(a) * 1.9 - .4, -.45), new V3(Math.cos(a) * .9, Math.sin(a) * .9 - .1, -.62), new V3(Math.cos(a) * .25, Math.sin(a) * .25, -.42)); } for (let i = 0; i <= N; i++) { const t = i / N, a = s + t * turns * Math.PI * 2 * (1 + .06 * Math.sin(t * 9 + r1 * 6)), k = ro * smooth(-.05, .06, t); P.push(sag(t).add(new V3(Math.cos(a) * k, Math.sin(a) * k, t * L))); } S.push(tube(P, rw, n)); }
  const e = []; for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; e.push(new V3(Math.sin(a) * .12, -Math.sin(a) * EYE, L + EYE - Math.cos(a) * EYE)); } S.push(tube(e, rw, n, true)); return join(S);
}
// 곱은옥을 매단 금실: 판의 구멍에서 나와 옥의 머리를 넘어 옥의 구멍으로 들어간다. +z가 판의 앞쪽, 옥의 구멍은 (0, -4.2)
export const JHANG = 4.2;
export function jadeLoop() { const k = [[0, .2, -.7], [0, .3, 1.5], [.1, 1.5, 4.5], [.1, 2.4, 8.5], [0, 1.6, 12.6], [0, -1.2, 14.0], [-.1, -3.4, 13.2], [0, -4.0, 11], [0, -4.1, 6], [0, -3.6, 1.6], [0, -1.6, .9], [0, -.4, -.6]].map(q => new V3(...q)); return join([tube(new THREE.CatmullRomCurve3(k).getPoints(44), .36, 7)]); }

// ── 곱은옥. 머리가 둥글고 꼬리가 휜 꼴을 거리식으로 적고 겉면을 뽑는다. 구멍이 원점, 구멍은 z 쪽으로 뚫렸다. 길이 30mm를 1로 본 크기
export const JADES = [{ bend: 175, r0: 6.7, r1: 5.0, r2: 3.7, L: 27, notch: 0 }, { bend: 140, r0: 6.4, r1: 5.4, r2: 4.3, L: 26, notch: 2 }, { bend: 205, r0: 7.0, r1: 4.7, r2: 3.4, L: 29, notch: 0 }, { bend: 110, r0: 6.2, r1: 5.6, r2: 4.6, L: 25, notch: 1 }, { bend: 160, r0: 6.0, r1: 5.2, r2: 4.9, L: 27, notch: 0 }];
export function gogok(k, step = .8) {
  const J = JADES[k], n = 26, pts = [], B = J.bend * D2, R = J.L / B; for (let i = 0; i <= n; i++) { const t = i / n, a = t * B - 20 * D2; pts.push([R * Math.cos(a) - R, -R * Math.sin(a), mix(mix(J.r0, J.r1, smooth(0, .42, t)), J.r2, smooth(.35, 1, t))]); }
  const hx = pts[2][0] + .9, hy = pts[2][1] + .6; for (const p of pts) { p[0] -= hx; p[1] -= hy; }
  const f = (x, y, z) => { const zz = z * 1.16; let d = 1e9; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey))), dx = x - a[0] - ex * t, dy = y - a[1] - ey * t, q = Math.hypot(dx, dy, zz) - mix(a[2], b[2], t); d = Math.min(d, q); }
    d += .22 * (noise(x * .16 + k * 9 + 40, y * .16 + z * .11 + 40) - .5) * 2; const wx = x - pts[0][0], wy = y - pts[0][1]; for (let i = 0; i < J.notch; i++) { const a = .5 + i * .75, g = wx * Math.sin(a) - wy * Math.cos(a) - 1.2, far = Math.max(0, 1 - Math.hypot(wx, wy) / (J.r0 * 1.7)); d += .62 * Math.exp(-g * g * 5) * smooth(-1.5, 2.5, wx * -Math.cos(a) - wy * Math.sin(a) + 3) * smooth(0, .25, far); }
    const h = Math.hypot(x, y) - (1.25 + .16 * Math.abs(z)), m = .7, q = Math.max(0, m - Math.abs(d + h)) / m; return Math.max(d, -h) + q * q * m * .25; };
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), lo = [Math.min(...xs) - 8, Math.min(...ys) - 8, -7.5], hi = [Math.max(...xs) + 8, Math.max(...ys) + 8, 7.5], N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / step) + 1), at = (i, j, l) => (l * N[1] + j) * N[0] + i, F = new Float32Array(N[0] * N[1] * N[2]);
  for (let l = 0; l < N[2]; l++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) F[at(i, j, l)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + l * step);
  const id = new Int32Array(F.length).fill(-1), pos = [], nor = [], idx = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let l = 0; l < N[2] - 1; l++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) { const c = C.map(([a, b, d]) => F[at(i + a, j + b, l + d)]); let s = [0, 0, 0], m = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); for (let q = 0; q < 3; q++) s[q] += mix(C[a][q], C[b][q], t); m++; } if (!m) continue;
    let p = [i, j, l].map((q, a) => lo[a] + (q + s[a] / m) * step), g; for (let it = 0; it < 3; it++) { const e = .06, d = f(...p); g = [0, 1, 2].map(a => { const u = p.slice(), w = p.slice(); u[a] += e; w[a] -= e; return (f(...u) - f(...w)) / e / 2; }); const L2 = g.reduce((q, v) => q + v * v, 0) || 1; p = p.map((q, a) => q - Math.max(-.3, Math.min(.3, d)) * g[a] / L2); } const L = Math.hypot(...g) || 1; id[at(i, j, l)] = pos.length / 3; pos.push(...p); nor.push(...g.map(q => q / L)); }
  const quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) idx.push(a, b, c, a, c, d); }; for (let l = 1; l < N[2] - 1; l++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) { const a = F[at(i, j, l)] < 0; if (a !== F[at(i + 1, j, l)] < 0) quad(id[at(i, j, l)], id[at(i, j - 1, l)], id[at(i, j - 1, l - 1)], id[at(i, j, l - 1)]); if (a !== F[at(i, j + 1, l)] < 0) quad(id[at(i, j, l)], id[at(i - 1, j, l)], id[at(i - 1, j, l - 1)], id[at(i, j, l - 1)]); if (a !== F[at(i, j, l + 1)] < 0) quad(id[at(i, j, l)], id[at(i - 1, j, l)], id[at(i - 1, j - 1, l)], id[at(i, j - 1, l)]); }
  // 살의 두께: 겉면에서 안으로 들어갔을 때 가운데 줄까지의 깊이. 빛이 스미는 정도에 쓴다
  const th = []; for (let i = 0; i < pos.length; i += 3) { const p = [0, 1, 2].map(q => pos[i + q] - nor[i + q] * 3.2), d = -f(...p); th.push(Math.max(0, Math.min(1, d / 4.5))); }
  let cx = 0, cy = 0, w = 0; for (const [x, y, r] of pts) { cx += x * r * r; cy += y * r * r; w += r * r; } const g = fixWinding(geom({ position: pos.map(q => q * .001), normal: nor, aD: th }, idx)); g.userData = { com: [cx / w, cy / w], h: Math.max(...ys) - Math.min(...ys) + J.r0 + J.r2, half: J.r0 / 1.16 }; return g;
}

// ── 못
export const rivet = () => { const P = []; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; P.push(new THREE.Vector2(Math.cos(a) * 1.55, Math.sin(a) * .85)); } const g = new THREE.LatheGeometry(P.reverse(), 18).rotateX(Math.PI / 2).scale(.001, .001, .001); g.computeVertexNormals(); g.deleteAttribute('uv'); return fixWinding(g); };

// ── 드리개. 고리 아래에 긴 것과 짧은 것이 하나씩 매달린다
export const DROP = { angle: 70, links: 14, pitch: 12.6, ring: 8.6, leaf: 52, hearts: 5, short: { ball: 9, leaf: 33 } };
const circle = (r, n, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r));
export const dropRing = () => { const P = []; for (let i = 0; i <= 40; i++) { const a = (205 + i / 40 * 340) * D2; P.push(new V3(Math.cos(a) * 7.4, Math.sin(a) * 7.4 - 7.4, 0)); } return join([tube(P, 1.55, 12)]); };
// 매듭 하나: 위 고리, 금실을 감은 몸, 아래 고리. 원점이 위 고리의 꼭대기, 아래로 pitch
export function dropLink(seed) { const L = DROP.pitch, S = [], r = rng(seed); S.push(tube(circle(1.75, 14, (x, y) => new V3(x, y - 1.75, 0)), .33, 6, true)); const H = [], n = 6.2, y0 = -3.4, y1 = -7.6; for (let i = 0; i <= 74; i++) { const t = i / 74, a = t * n * Math.PI * 2; H.push(new V3(Math.cos(a) * (1.12 + .05 * Math.sin(a * .3)), mix(y0, y1, t), Math.sin(a) * 1.12)); } S.push(tube(H, .33, 5)); S.push(tube([new V3(0, -3.2, 0), new V3(.05, -5.5, 0), new V3(0, -7.8, 0)], .8, 6)); S.push(tube(circle(1.9, 14, (x, y) => new V3(0, y * 1.35 - 10.0, x)), .33, 6, true)); return join(S); }
export const linkArm = i => { const a = i / DROP.hearts * Math.PI * 2 + .4, y = -3.9 - 3.4 * (i * 2 % DROP.hearts) / DROP.hearts; return { P: new V3(Math.cos(a) * .9, y, Math.sin(a) * .9), N: new V3(Math.cos(a), .16, Math.sin(a)).normalize() }; };
// 세 날개 잎: 반쪽 잎 셋이 가운데 축에서 만난다(펜촉 모양)
export function triLeaf(L, w) { const pos = [], nor = [], uv = [], idx = [], n = 22, m = 5, half = t => w * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .80) * (1 - .30 * t) + .12 * (1 - t); for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + .35, c = Math.cos(a), s = Math.sin(a); for (const f of [1, -1]) { const o = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, x = half(t) * j / m, z = .05 * x * x * .4 + f * .16; pos.push(c * x - s * z, -L * t, s * x + c * z); const b = .04 * x; nor.push((-s * 1 - c * b) * f, 0, (c * 1 - s * b) * f); uv.push(x, -L * t); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = o + i * (m + 1) + j; idx.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); } } const o = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, x = half(t); for (const f of [1, -1]) { const z = .02 * x * x + f * .16; pos.push(c * x - s * z, -L * t, s * x + c * z); nor.push(c, 0, s); uv.push(x, -L * t); } } for (let i = 0; i < n; i++) { const q = o + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g = geom({ position: pos.map(q => q * .001), normal: nor, uv }, idx); return fixWinding(g); }
// 짧은 드리개의 샛장식: 작은 고리를 엮은 속 빈 공과 달개를 다는 테 둘
export function dropBall() { const S = [], T = (c, n, r, w, seg = 12) => { const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), n); S.push(tube(circle(r, seg, (x, y) => new V3(x, y, 0).applyQuaternion(q).add(c)), w, 5, true)); }; T(new V3(0, -1.8, 0), new V3(0, 0, 1), 1.8, .34, 14); const c = new V3(0, -8, 0); for (const [lat, k, r] of [[38, 5, 1.55], [-6, 6, 1.75], [-50, 5, 1.45]]) for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2 + lat, d = new V3(Math.cos(a) * Math.cos(lat * D2), Math.sin(lat * D2), Math.sin(a) * Math.cos(lat * D2)); T(c.clone().addScaledVector(d, 3.9), d, r, .26); } T(new V3(0, -4.1, 0), new V3(0, 1, 0), 1.5, .4, 14); T(new V3(0, -11.9, 0), new V3(0, 1, 0), 1.6, .42, 14); T(new V3(0, -13.6, 0), new V3(0, 1, 0), 3.9, .4, 20); T(new V3(0, -20.6, 0), new V3(0, 1, 0), 4.1, .4, 20); const H = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 9 * Math.PI * 2; H.push(new V3(Math.cos(a) * 1.25, -12 - 11 * t, Math.sin(a) * 1.25)); } S.push(tube(H, .33, 5)); S.push(tube([new V3(0, -11.8, 0), new V3(0, -23, 0)], .95, 6)); for (const y of [-13.6, -20.6]) for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; S.push(tube([new V3(0, y, 0), new V3(Math.cos(a) * 4, y, Math.sin(a) * 4)], .3, 5)); } return join(S); }
