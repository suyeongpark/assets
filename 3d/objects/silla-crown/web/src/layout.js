import * as THREE from 'three';
import { crown, frame, bossH, PLATES, BAND, LAP, TH, WIRE, EYE, DROP, linkArm, HALF } from './shape.js';
import { rng, mix } from './num.js';
// 매달린 것들의 자리: 달개 382, 곱은옥 58, 못, 드리개의 하트 달개. 단위는 mm. b: 어느 판에 달렸는가(0 관테, 1~5 세움장식, 6부터 드리개의 매듭)
const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
export const COUNT = { spangle: 382, jade: 58 };
export function layout() {
  const C = crown(), r = rng(1973), g = () => (r() + r() + r() - 1.5) / 1.5, S = [], J = [], R = [];
  C.forEach((p, b) => {
    for (const [u, v, size] of p.ja) { const f = frame(p, u, v), k = r(); J.push({ b, u, v, P: f.P.addScaledVector(f.N, bossH(p, u, v) + TH / 2), N: f.N, size, k: Math.floor(r() * 5), flip: r() < .5, rest: g() * .16, jade: k < .10 ? [.95, .1, .35, r()] : k < .38 ? [.45 + .25 * r(), .25 * r(), .55 + .3 * r(), r()] : k < .72 ? [.12 + .2 * r(), .35 + .4 * r(), .75 + .25 * r(), r()] : [.05 + .15 * r(), .6 + .4 * r(), .55 + .35 * r(), r()] }); }
    // 하나하나 금실의 길이와 방향이 다르다. 곱은옥 앞에 놓일 것은 옥보다 앞으로 나오게 뺀다
    for (const [u, v] of p.sp) { const f = frame(p, u, v), P = f.P.addScaledVector(f.N, bossH(p, u, v) + TH / 2), near = J.some(j => j.b === b && Math.abs(j.u - u) < 11 && v - j.v < 13 && v - j.v > -25); let L = near ? 14.5 + 4 * r() : 7.5 + 6.5 * r() * r() + 2 * r(); const a = g() * (near ? .45 : .8), e = near ? -.10 - .2 * r() : -.25 - .75 * r(); const N = f.N, side = UP.clone().cross(N).normalize(), up = N.clone().cross(side); S.push({ b, u, v, P, N, D: N.clone().multiplyScalar(Math.cos(e) * Math.cos(a)).addScaledVector(side, Math.cos(e) * Math.sin(a)).addScaledVector(up, Math.sin(e)).normalize(), L, yaw: g() * (r() < .22 ? 1.5 : .55), s: r(), order: 0 }); }
    if (b) for (const [u, v] of [[-9, 6.2], [9, 6.2], [0, 6.2]]) if (p.kind === 'tree' || u) { const f = frame(p, p.kind === 'tree' ? u : u * .6, v); R.push({ b, P: f.P.clone().addScaledVector(f.N, 1.1), N: f.N }, { b, P: f.P.clone().addScaledVector(f.N, -TH / 2), N: f.N.clone().negate() }); }
  });
  // 가까운 달개끼리 겹치지 않게 금실의 방향을 조금 민다
  const at = s => s.P.clone().addScaledVector(s.D, s.L + EYE).add(new V3(0, -4.8, 0)); for (let n = 0; n < 14; n++) { const A = S.map(at); for (let i = 0; i < S.length; i++) for (let j = 0; j < i; j++) { const d = A[i].clone().sub(A[j]), l = d.length(); if (l > 7.5 || l < 1e-3) continue; const k = (7.5 - l) * .035 / l; for (const [q, s] of [[S[i], 1], [S[j], -1]]) { q.D.addScaledVector(d, k * s).normalize(); if (q.D.dot(q.N) < .45) q.D.addScaledVector(q.N, .12).normalize(); } } }
  if (S.length !== COUNT.spangle || J.length !== COUNT.jade) throw new Error(`개수가 다르다: 달개 ${S.length}, 곱은옥 ${J.length}`);
  S.filter(s => s.b === 1).sort((a, b) => a.v - b.v).forEach((s, i, A) => s.order = i / A.length); J.filter(s => s.b === 1).sort((a, b) => a.v - b.v).forEach((s, i, A) => s.order = i / A.length);
  // 드리개: 매듭마다 하트 모양 달개 다섯, 짧은 것에는 두 줄로 여섯씩
  const H = [], drops = [-1, 1].map((side, d) => { const a = side * DROP.angle * Math.PI / 180, top = new V3(Math.sin(a) * (BAND.R + .5), 3, Math.cos(a) * (BAND.R + .5)), b0 = 6 + d * 20;
    for (let i = 0; i < DROP.links; i++) for (let k = 0; k < DROP.hearts; k++) { const m = linkArm(k), q = (i * 2.4 + r()) , c = Math.cos(q), s = Math.sin(q), rot = v => new V3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); H.push({ b: b0 + 1 + i, P: rot(m.P), N: rot(m.N), D: rot(m.N).add(new V3(0, .1 * g(), 0)).normalize(), L: 5.6 + 1.8 * r(), yaw: g() * .7, s: r(), heart: 1 }); }
    for (const y of [-13.6, -20.6]) for (let k = 0; k < 6; k++) { const q = k / 6 * Math.PI * 2 + y, n = new V3(Math.cos(q), 0, Math.sin(q)); H.push({ b: b0 + 17, P: n.clone().multiplyScalar(4).setY(y), N: n, D: n, L: .2, yaw: g() * .4, s: r(), heart: 1, bare: 1 }); }
    return { side, a, top, b0 }; });
  return { C, S, J, R, H, drops };
}
// 셰이더에 넘길 행렬을 짜는 데 쓰는 셈. 금실의 본(+z로 12mm)을 P에서 D쪽으로 L만큼 늘여 놓는다
export function wireMatrix(o, k, P, D, L, roll) { let ax = D.z, ay = 0, az = -D.x; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; const bx = D.y * az - D.z * ay, by = D.z * ax - D.x * az, bz = D.x * ay - D.y * ax, c = Math.cos(roll), s = Math.sin(roll), z = L / WIRE; o[k] = ax * c + bx * s; o[k + 1] = ay * c + by * s; o[k + 2] = az * c + bz * s; o[k + 4] = bx * c - ax * s; o[k + 5] = by * c - ay * s; o[k + 6] = bz * c - az * s; o[k + 8] = D.x * z; o[k + 9] = D.y * z; o[k + 10] = D.z * z; o[k + 12] = P.x * .001; o[k + 13] = P.y * .001; o[k + 14] = P.z * .001; o[k + 15] = 1; }
