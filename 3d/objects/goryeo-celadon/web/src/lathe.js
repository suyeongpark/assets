import * as THREE from 'three';
// 물레로 빚은 그릇의 윤곽과 돌림 도형. 다른 도자기에도 쓴다. 윤곽의 단위는 cm, 장면은 m
//   loop: 안쪽 바닥 가운데 → 입술 → 바깥 → 굽 → 바닥 가운데의 [반지름, 높이]가 이어진 배열. nInner, nOuter: 안쪽과 바깥쪽 점의 수
//   바깥면을 입술에서부터 잰 길이를 s라 한다. r(s), h(s), at(높이)
export const TAU = Math.PI * 2;
export function profile(loop, nInner, nOuter, S) {
  const n = loop.length / 2, i0 = nInner - 1, R = i => loop[i * 2], H = i => loop[i * 2 + 1], step = S / (nOuter - 1);
  const pick = (f, s) => { const x = Math.max(0, Math.min(nOuter - 1.001, s / step)), i = Math.floor(x), k = x - i; return f(i0 + i) * (1 - k) + f(i0 + i + 1) * k; };
  const P = { loop, n, i0, nOuter, S, step, R, H, r: s => pick(R, s), h: s => pick(H, s),
    at(h, from = 0) { for (let s = from; s < S; s += step) if (P.h(s) <= h) return s; return S; },
    // 높이 h(cm)에서 바깥 반지름. 카메라가 속으로 들어가지 않게 하는 데 쓴다
    wide(h) { let r = 0; for (let i = i0; i < i0 + nOuter; i++) if (Math.abs(H(i) - h) < .25) r = Math.max(r, R(i)); return r; } };
  // 오목한 곳(+)과 볼록한 곳(-). 유약이 고이거나 흘러내려 얇아지는 정도에 쓴다
  const m = 1024, bend = new Float32Array(m), a = i => { const j = Math.max(1, Math.min(n - 2, i)); return Math.atan2(H(j + 1) - H(j - 1), R(j + 1) - R(j - 1)); };
  for (let k = 0; k < m; k++) { const i = i0 + Math.round(k / (m - 1) * (nOuter - 1)), w = 4; let d = a(i + w) - a(i - w); d -= TAU * Math.round(d / TAU); bend[k] = d / (2 * w * step); }
  P.bend = bend; P.radii = Float32Array.from({ length: m }, (_, k) => P.r(k / (m - 1) * S)); return P;
}
// 셰이더가 s로 반지름(R)과 굽은 정도(G)를 읽는 그림
export function profileTexture(P) { const m = P.bend.length, d = new Float32Array(m * 4); for (let i = 0; i < m; i++) { d[i * 4] = P.radii[i]; d[i * 4 + 1] = P.bend[i]; } const t = new THREE.DataTexture(d, m, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }

// 돌림 도형. 속성 aTS = [각, s, 갈래]. 갈래: 0 안쪽, 1 바깥, 2 바닥. 많이 굽은 곳은 촘촘하게 나눈다
export function rows(P, turn = .055, far = 1.3) {
  const out = [0]; let a0 = null, len = 0;
  for (let i = 1; i < P.n; i++) {
    const a = Math.atan2(P.H(i) - P.H(i - 1), P.R(i) - P.R(i - 1)); len += Math.hypot(P.H(i) - P.H(i - 1), P.R(i) - P.R(i - 1)); a0 ??= a;
    let d = Math.abs(a - a0); d = Math.min(d, TAU - d); if (d > turn || len > far || i === P.i0 || i === P.i0 + P.nOuter - 1 || i === P.n - 1) { out.push(i); a0 = a; len = 0; }
  } return out;
}
export function lathe(P, seg = 192, idx = rows(P)) {
  const m = idx.length, w = seg + 1, pos = new Float32Array(m * w * 3), nor = new Float32Array(m * w * 3), ts = new Float32Array(m * w * 3), ix = [];
  idx.forEach((i, j) => {
    const a = Math.max(0, i - 2), b = Math.min(P.n - 1, i + 2); let nr = -(P.H(b) - P.H(a)), nh = P.R(b) - P.R(a); const l = Math.hypot(nr, nh) || 1; nr /= l; nh /= l; if (i === 0) { nr = 0; nh = 1; } if (i === P.n - 1) { nr = 0; nh = -1; }
    const part = i < P.i0 ? 0 : i < P.i0 + P.nOuter ? 1 : 2, s = part === 1 ? (i - P.i0) * P.step : part ? P.S + (i - P.i0 - P.nOuter) * .05 : (P.i0 - i) * .05;
    for (let k = 0; k <= seg; k++) { const t = k / seg * TAU, o = (j * w + k) * 3, sn = Math.sin(t), cs = Math.cos(t), r = P.R(i) * .01; pos.set([r * sn, P.H(i) * .01, r * cs], o); nor.set([nr * sn, nh, nr * cs], o); ts.set([t, s, part], o); if (j < m - 1 && k < seg) { const p = j * w + k; ix.push(p, p + w, p + 1, p + 1, p + w, p + w + 1); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aTS', new THREE.BufferAttribute(ts, 3)); g.setIndex(ix); g.userData = { idx, seg }; return g;
}
// 물레 위에서 자라나는 모습처럼 윤곽을 바꾼다. shape(i): 점 i의 [반지름, 높이](cm)
export function reshape(g, shape) {
  const { idx, seg } = g.userData, w = seg + 1, p = g.attributes.position, n = g.attributes.normal, q = idx.map(shape), m = q.length;
  for (let j = 0; j < m; j++) {
    const a = q[Math.max(0, j - 1)], b = q[Math.min(m - 1, j + 1)]; let nr = a[1] - b[1], nh = b[0] - a[0]; const l = Math.hypot(nr, nh) || 1; nr /= l; nh /= l; if (j === 0) { nr = 0; nh = 1; }
    for (let k = 0; k <= seg; k++) { const t = k / seg * TAU, o = j * w + k, sn = Math.sin(t), cs = Math.cos(t); p.setXYZ(o, q[j][0] * .01 * sn, q[j][1] * .01, q[j][0] * .01 * cs); n.setXYZ(o, nr * sn, nh, nr * cs); }
  } p.needsUpdate = n.needsUpdate = true;
}
