import * as THREE from 'three';
import { noise } from '../../../../shared/noise.js';
// 상자의 모양. 만들 때의 길이는 mm이고 화면에서는 0.001배(1단위 = 1m). 바깥은 옛 상자답게 조금씩 휘어 있다
export const W = 330, D = 185, LID = 40, BODY = 153.4, GAP = .6, WL = 5.5, WB = 9.5, LIP = 8, TOP = 6, H = BODY + GAP + LID;
export const TRAY = { w: 307, d: 162, h: 45, t: 3.5, rim: 4.2, rt: 2.6 };

// 삼각형을 모으는 통. 꼭짓점: 자리, 법선, 면 번호, 면 위의 자리(mm), 면의 가로 방향
class Bag {
  p = []; n = []; f = []; q = []; u = []; i = [];
  grid(A, B, fn, F, U) { const o = this.p.length / 3, na = A.length; for (const b of B) for (const a of A) { const [p, n, q] = fn(a, b); this.p.push(...p); this.n.push(...n); this.f.push(F); this.q.push(...q); this.u.push(...U); } for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < na - 1; i++) { const a = o + j * na + i; this.i.push(a, a + 1, a + na + 1, a, a + na + 1, a + na); } return this; }
  // 네 귀의 자리로 만드는 평평한 면. c: 왼쪽 아래, u와 v: 가로와 세로(mm). 겉은 u x v 쪽
  flat(c, u, v, q0 = [0, 0], F = 9, div = 14) { const lu = Math.hypot(...u), lv = Math.hypot(...v), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map(x => x / lu / lv), S = l => Array.from({ length: Math.max(2, Math.ceil(l / div) + 1) }, (_, i, k = Math.max(1, Math.ceil(l / div))) => i / k); return this.grid(S(lu), S(lv), (a, b) => [c.map((x, k) => x + u[k] * a + v[k] * b), n, [q0[0] + a * lu, q0[1] + b * lv]], F, u.map(x => x / lu)); }
  done() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['aF', this.f, 1], ['aP', this.q, 2], ['aU', this.u, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g.scale(.001, .001, .001); }
}
export { Bag };
const lines = (l, r) => { const a = [0, .25, .5, .75, 1].map(k => r * k), n = Math.round((l - 2 * r) / 9), m = Array.from({ length: n - 1 }, (_, i) => r + (l - 2 * r) * (i + 1) / n); return [...a, ...m, ...a.map(v => l - v).reverse()]; };
const warp = (p, n) => { const k = (noise(p[0] * .017 + 40, p[2] * .017 + p[1] * .021 + 40) - .5) * .9; return p.map((v, i) => v + n[i] * k); };
// 모서리를 둥글린 상자의 겉면. 면 하나를 네모로 펴서 모서리까지 구부린다
function shell(b, y0, h, r, list, rTop = r, rBot = r) {
  const X = W / 2, Z = D / 2, put = (x, y, z) => { const ry = y > y0 + h / 2 ? rTop : rBot, c = [Math.max(-X + r, Math.min(X - r, x)), Math.max(y0 + rBot, Math.min(y0 + h - rTop, y)), Math.max(-Z + r, Math.min(Z - r, z))], d = [x - c[0], y - c[1], z - c[2]], l = Math.hypot(...d) || 1, n = d.map(v => v / l); return [warp(c.map((v, i) => v + n[i] * ry), n), n]; };
  const S = { front: [W, h, (a, t) => put(a - X, y0 + t, Z), [1, 0, 0]], back: [W, h, (a, t) => put(X - a, y0 + t, -Z), [-1, 0, 0]], left: [D, h, (a, t) => put(-X, y0 + t, a - Z), [0, 0, 1]], right: [D, h, (a, t) => put(X, y0 + t, Z - a), [0, 0, -1]], top: [W, D, (a, t) => put(a - X, y0 + h, Z - t), [1, 0, 0]], under: [W, D, (a, t) => put(a - X, y0, t - Z), [1, 0, 0]] };
  for (const [s, F] of list) { const [w, t, f, u] = S[s]; b.grid(lines(w, r), lines(t, r), (a, v) => [...f(a, v), [a, v]], F, u); } return b;
}
// 네모난 테두리 띠(위를 보는 면): 바깥 x0 z0에서 안쪽 x1 z1까지
function rim(b, y, x0, z0, x1, z1, up = 1) { const s = up, q = (ax, az, bx, bz, ex, ez) => { const u = [ax, y, az], v = [bx, y, bz]; b.grid([0, 1], [0, 1], (i, j) => { const A = j ? (i ? [ex[0], ex[1]] : [ez[0], ez[1]]) : (i ? [v[0], v[2]] : [u[0], u[2]]); return [[A[0], y, A[1]], [0, s, 0], [A[0] + 200, A[1] + 100]]; }, 9, [1, 0, 0]); };
  const O = [[-x0, z0], [x0, z0], [x0, -z0], [-x0, -z0]], I = [[-x1, z1], [x1, z1], [x1, -z1], [-x1, -z1]]; for (let k = 0; k < 4; k++) { let a = O[k], c = O[(k + 1) % 4], e = I[(k + 1) % 4], g = I[k]; if (s < 0) [a, c, e, g] = [c, a, g, e]; q(a[0], a[1], c[0], c[1], e, g); } return b; }
// 안쪽 벽(안을 보는 면)과 바깥 벽
function walls(b, x, z, y0, y1, inn = true, q = 0) { const h = y1 - y0; for (const [c, u] of inn ? [[[x, y0, -z], [-2 * x, 0, 0]], [[-x, y0, z], [2 * x, 0, 0]], [[-x, y0, -z], [0, 0, 2 * z]], [[x, y0, z], [0, 0, -2 * z]]].map(([c, u]) => [c.map((v, i) => v + u[i]), u.map(v => -v)]) : [[[-x, y0, z], [2 * x, 0, 0]], [[x, y0, -z], [-2 * x, 0, 0]], [[-x, y0, -z], [0, 0, 2 * z]], [[x, y0, z], [0, 0, -2 * z]]]) b.flat(c, u, [0, h, 0], [q, 0]); return b; }

export function buildBody() {                                                 // 원점: 바닥 한가운데
  const b = new Bag(), X = W / 2, Z = D / 2, ix = X - WB, iz = Z - WB, lx = X - WL - .5, lz = Z - WL - .5; shell(b, 0, BODY, .9, [['front', 5], ['back', 6], ['left', 7], ['right', 8], ['under', 9]], .9, .7);
  rim(b, BODY, X - .6, Z - .6, lx, lz); walls(b, lx, lz, BODY, BODY + LIP - .8, false, 20); rim(b, BODY + LIP, lx - .8, lz - .8, ix + .5, iz + .5); { const o = [[lx, BODY + LIP - .8, lz], [lx - .8, BODY + LIP, lz - .8]]; bevel(b, o[0], o[1]); }
  walls(b, ix, iz, 8, BODY + LIP - .4, true, 40); b.flat([-ix, 8, iz], [2 * ix, 0, 0], [0, 0, -2 * iz]); return b.done();
}
function bevel(b, [x0, y0, z0], [x1, y1, z1]) { const s = Math.SQRT1_2; for (const [A, B, C, E, n, u] of [[[-x0, y0, z0], [x0, y0, z0], [-x1, y1, z1], [x1, y1, z1], [0, s, s], [1, 0, 0]], [[x0, y0, -z0], [-x0, y0, -z0], [x1, y1, -z1], [-x1, y1, -z1], [0, s, -s], [-1, 0, 0]], [[-x0, y0, -z0], [-x0, y0, z0], [-x1, y1, -z1], [-x1, y1, z1], [-s, s, 0], [0, 0, 1]], [[x0, y0, z0], [x0, y0, -z0], [x1, y1, z1], [x1, y1, -z1], [s, s, 0], [0, 0, -1]]]) b.grid([0, 1], [0, 1], (i, j) => [j ? (i ? E : C) : (i ? B : A), n, [i * 100, j]], 9, u); }
export function buildLid() {                                                  // 원점: 뚜껑 아랫면 한가운데
  const b = new Bag(), X = W / 2, Z = D / 2; shell(b, 0, LID, .9, [['front', 1], ['back', 2], ['left', 3], ['right', 4], ['top', 0]], 1.1, .6); rim(b, 0, X - .3, Z - .3, X - WL, Z - WL, -1); walls(b, X - WL, Z - WL, 0, LID - TOP, true, 30); b.flat([-X + WL, LID - TOP, -Z + WL], [W - 2 * WL, 0, 0], [0, 0, D - 2 * WL], [10, 10]); return b.done();
}
export function buildTray() {                                                 // 속상자. 원점: 테두리 아랫면 한가운데
  const b = new Bag(), { w, d, h, t, rim: r, rt } = TRAY, X = w / 2, Z = d / 2, ix = X - t, iz = Z - t; walls(b, X, Z, -h, 0, false, 10); b.flat([-X, -h, -Z], [w, 0, 0], [0, 0, d], [60, 0]); walls(b, X + r, Z + r, 0, rt - .8, false, 5); bevel(b, [X + r, rt - .8, Z + r], [X + r - .8, rt, Z + r - .8]); rim(b, rt, X + r - .8, Z + r - .8, ix, iz); rim(b, 0, X + r, Z + r, X, Z, -1); walls(b, ix, iz, -h + t, rt, true, 25); b.flat([-ix, -h + t, iz], [2 * ix, 0, 0], [0, 0, -2 * iz], [5, 5]); return b.done();
}
