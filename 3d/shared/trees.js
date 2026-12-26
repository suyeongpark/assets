import * as THREE from 'three';
import { rng } from './noise.js';
// 나무. 종류마다 가지와 잎을 몇 벌 만들고, 거리에 따라 다섯 단계로 바꿔 심는다. 1 단위 = 1m, 줄기 밑이 y = 0
//   const T = new Trees(scene, std, [...어디], { ground, sun, season });   화면마다 T.update(dt, camera). 그림자를 드리울 나무가 바뀌면 true를 돌려주므로, 그림자 지도를 가끔만 그리는 페이지는 그때 다시 그린다
//   어디: { kind, at: [x, y, z], h: 키[m], turn: 도는 각, tint: [r, g, b] 빛깔에 곱할 값 }. h, turn, tint는 빼도 된다. ground(x, z)를 주면 y 대신 쓴다
//   숲은 wood()로 자리를 뽑는다
// T.setSeason('봄' | '여름' | '가을' | '겨울' 또는 네 철의 비율 [봄, 여름, 가을, 겨울]), T.snow = 0~1 쌓인 눈, T.wind = 바람의 세기, T.hit(p, 여유) 줄기에 부딪히는지(moveKeys의 solid에 쓴다)
export const TREES = ['pine', 'oak', 'zelkova', 'ginkgo', 'maple', 'cherry', 'willow', 'fir', 'shrub', 'azalea'];      // 소나무, 참나무 같은 활엽수, 느티나무, 은행나무, 단풍나무, 벚나무, 버드나무, 전나무, 관목, 철쭉
export const SEASONS = ['봄', '여름', '가을', '겨울'];
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, V = (x, y, z) => new THREE.Vector3(x, y, z), ball = R => { const y = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - y * y); return V(Math.cos(a) * r, y, Math.sin(a) * r); };

// ── 잎 그림 여덟 칸(밝기와 비침): 솔잎, 넓은 잎, 은행잎, 단풍잎, 벚꽃, 버들잎, 전나무 가지, 잔가지
const CELL = 256; let atlas;
function leaves() {
  if (atlas) return atlas; const W = CELL * 4, H = CELL * 2, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), R = rng(11), gray = (a, b) => { const v = Math.round(255 * mix(a, b, R())); return `rgb(${v},${v},${v})`; }, spot = m => { const a = R() * TAU, r = CELL * m * Math.sqrt(R()); return [CELL / 2 + Math.cos(a) * r, CELL / 2 + Math.sin(a) * r]; };
  const line = (x, y, X, Y, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); }, at = (x, y, a, f) => { g.save(); g.translate(x, y); g.rotate(a); f(); g.restore(); };
  const DRAW = [
    () => { g.lineCap = 'round'; for (let k = 0; k < 46; k++) { const [x, y] = spot(.37); for (let i = 0; i < 22; i++) { const a = R() * TAU, l = CELL * (.045 + .05 * R()); g.strokeStyle = gray(.35, 1); line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l - l * .25, 1.8); } } },
    () => { for (let i = 0; i < 120; i++) { const [x, y] = spot(.40), l = CELL * (.034 + .026 * R()); g.fillStyle = gray(.40, 1); g.beginPath(); g.ellipse(x, y, l, l * .55, R() * TAU, 0, TAU); g.fill(); } },
    () => { for (let i = 0; i < 95; i++) { const [x, y] = spot(.40), l = CELL * (.045 + .025 * R()); g.fillStyle = gray(.45, 1); at(x, y, R() * TAU, () => { g.beginPath(); g.moveTo(0, l * .9); g.quadraticCurveTo(-l * .9, 0, -l * .8, -l * .35); g.quadraticCurveTo(0, -l * .8, l * .8, -l * .35); g.quadraticCurveTo(l * .9, 0, 0, l * .9); g.fill(); }); } },
    () => { for (let i = 0; i < 105; i++) { const [x, y] = spot(.40), l = CELL * (.048 + .026 * R()); g.fillStyle = gray(.42, 1); at(x, y, R() * TAU, () => { g.beginPath(); for (let k = 0; k <= 10; k++) { const a = -Math.PI * .85 + k / 10 * Math.PI * 1.7, r = k % 2 ? l * .38 : l; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }); } },
    () => { for (let i = 0; i < 120; i++) { const [x, y] = spot(.40), l = CELL * (.020 + .010 * R()); g.fillStyle = gray(.72, 1); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + i; g.beginPath(); g.arc(x + Math.cos(a) * l * .8, y + Math.sin(a) * l * .8, l * .75, 0, TAU); g.fill(); } g.fillStyle = 'rgb(120,120,120)'; g.beginPath(); g.arc(x, y, l * .35, 0, TAU); g.fill(); } },
    () => { for (let i = 0; i < 10; i++) { let x = CELL * (.10 + .085 * i), a = R() * 9; const end = CELL * (.66 + .32 * R()); for (let y = 6 + CELL * .24 * R(); y < end; y += 6) { x += Math.sin(a + y * .03) * .7; g.fillStyle = gray(.42, 1); for (const s of [-1, 1]) at(x + s * 4, y + 4, s * -.5, () => { g.beginPath(); g.ellipse(0, 0, 2.7, 11, 0, 0, TAU); g.fill(); }); } } },
    () => { g.lineCap = 'round'; const m = CELL / 2; for (let k = 0; k < 15; k++) { const x = CELL * (.05 + .058 * k), L = CELL * .43 * Math.min(1, (17 - k) / 13) * (.8 + .2 * R()); for (const s of [-1, 1]) { const X = x + L * .55, Y = m + s * L; for (let i = 0; i < 16; i++) { const t = i / 15, a = Math.atan2(Y - m, X - x), px = mix(x, X, t), py = mix(m, Y, t); g.strokeStyle = gray(.35, 1); for (const q of [-.9, .9, 0]) line(px, py, px + Math.cos(a + q) * 13, py + Math.sin(a + q) * 13, 2); } } } },
    () => { g.lineCap = 'round'; const br = (x, y, a, l, w) => { if (l < 8) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.strokeStyle = gray(.5, .85); line(x, y, X, Y, w); for (let i = 0; i < 3; i++) br(mix(x, X, .4 + .3 * i), mix(y, Y, .4 + .3 * i), a + (R() - .5) * 1.8, l * .62, Math.max(1.5, w * .72)); }; for (let i = 0; i < 7; i++) br(CELL / 2, CELL / 2, i / 7 * TAU + R(), CELL * .19, 3.6); }];
  DRAW.forEach((f, i) => { g.save(); g.beginPath(); const x = i % 4 * CELL, y = Math.floor(i / 4) * CELL; g.rect(x + 3, y + 3, CELL - 6, CELL - 6); g.clip(); g.translate(x, y); f(); g.restore(); });
  const d = new Uint8Array(g.getImageData(0, 0, W, H).data.buffer); for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) d[i] = d[i + 1] = d[i + 2] = 175;
  atlas = new THREE.DataTexture(d, W, H); atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.anisotropy = 4; atlas.needsUpdate = true; return atlas;
}

// ── 모양. aL: 잎(1)인지 껍질(0)인지, 드러난 정도(안쪽은 어둡다), 난수, 바람에 흔들리는 정도   aC: 껍질의 빛깔
class Shape {
  constructor() { for (const k of ['p', 'n', 'u', 'l', 'c', 'i']) this[k] = []; }
  tube(pts, r0, r1, k, bark, H) {
    const b = this.p.length / 3, n = pts.length, t = V(), x = V(), y = V(), q = V();
    pts.forEach((c, j) => { t.copy(pts[Math.min(n - 1, j + 1)]).sub(pts[Math.max(0, j - 1)]).normalize(); x.set(1, 0, .01).cross(t).normalize(); if (x.lengthSq() < .1) x.set(0, 0, 1); y.crossVectors(t, x); const r = mix(r0, r1, j / (n - 1)), h = c.y / H;
      for (let i = 0; i < k; i++) { const a = i / k * TAU; q.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); this.p.push(c.x + q.x * r, c.y + q.y * r, c.z + q.z * r); this.n.push(q.x, q.y, q.z); this.u.push(i / k, h); this.l.push(0, 1 - .45 * Math.min(1, h * 1.3), .5, h * h * .5); this.c.push(...bark(h)); } });
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < k; i++) { const a = b + j * k + i, e = b + j * k + (i + 1) % k; this.i.push(a, e, a + k, e, e + k, a + k); }
  }
  // 잎 조각: 자리, 명암에 쓸 방향, 가로와 세로 축, 드러난 정도
  card(c, nn, t, b, lit, rnd, w, tip = 0, far = 0) { const k = this.p.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(c.x + t.x * x + b.x * y, c.y + t.y * x + b.y * y, c.z + t.z * x + b.z * y); this.n.push(nn.x, nn.y, nn.z); this.u.push(x * .5 + .5, y * .5 + .5); this.l.push(1, lit * (1 + tip * x), rnd, w); this.c.push(far, 0, 0); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  done() { const g = new THREE.InstancedBufferGeometry(); for (const [k, a, s] of [['p', 'position', 3], ['n', 'normal', 3], ['u', 'uv', 2], ['l', 'aL', 4], ['c', 'aC', 3]]) g.setAttribute(a, new THREE.Float32BufferAttribute(this[k], s)); g.setIndex(this.i); return g; }
}
const gray = (a, b, c) => h => a.map((v, i) => mix(v, b[i], Math.min(1, Math.max(0, (h - c) / .25))));
// H 키, W 갓의 반지름, y0 갓이 시작하는 높이(키의 비율), prof 갓의 옆모습(0 아래 ~ 1 위), n 잎 뭉치의 수, r 뭉치의 크기, flat 납작한 정도, size 잎 조각의 크기, per 뭉치마다 잎 조각의 수, limbs 큰 가지, cells 철마다의 그림
const dome = t => Math.sqrt(Math.max(0, 1 - (1.7 * t - .62) ** 2)), SPEC = {
  oak: { H: 13, W: 4.3, y0: .26, prof: dome, n: 30, r: 1.5, flat: .78, size: .62, per: 34, limbs: 6, trunk: .24, bark: gray([.115, .095, .075], [.13, .11, .09], .3), cells: [1, 1, 1, 7] },
  zelkova: { H: 13, W: 6.6, y0: .24, prof: t => dome(t * .92 + .12), n: 40, r: 1.7, flat: .66, size: .64, per: 34, limbs: 8, trunk: .34, split: .19, bark: gray([.15, .13, .115], [.14, .12, .10], .3), cells: [1, 1, 1, 7] },
  ginkgo: { H: 15, W: 3.2, y0: .20, prof: t => Math.min(1, .55 + 1.6 * t) * Math.sqrt(Math.max(0, 1 - t ** 1.7)), n: 34, r: 1.15, flat: .95, size: .58, per: 34, limbs: 0, trunk: .26, bark: gray([.15, .125, .10], [.17, .14, .11], .3), cells: [2, 2, 2, 7] },
  maple: { H: 7, W: 3.6, y0: .24, prof: t => dome(t * .95 + .08), n: 30, r: 1.05, flat: .42, size: .46, per: 34, limbs: 6, trunk: .15, split: .16, bark: gray([.15, .13, .105], [.13, .11, .08], .3), cells: [3, 3, 3, 7] },
  cherry: { H: 7.5, W: 4.4, y0: .24, prof: t => dome(t * .95 + .10), n: 32, r: 1.2, flat: .62, size: .46, per: 36, limbs: 6, trunk: .24, split: .20, bark: gray([.085, .062, .055], [.10, .075, .065], .3), cells: [4, 1, 1, 7] },
  shrub: { H: 1.3, W: .85, y0: .06, prof: t => Math.sqrt(Math.max(0, 1 - t * t)), n: 13, r: .36, flat: .85, size: .20, per: 30, limbs: 0, trunk: .03, bark: gray([.10, .08, .06], [.10, .08, .06], .3), cells: [1, 1, 1, 1] },
  azalea: { H: 1.1, W: .85, y0: .06, prof: t => Math.sqrt(Math.max(0, 1 - t * t)), n: 13, r: .34, flat: .80, size: .19, per: 30, limbs: 0, trunk: .03, bark: gray([.10, .08, .06], [.10, .08, .06], .3), cells: [4, 1, 1, 7] },
  pine: { H: 12, W: 4.0, size: .60, bark: gray([.125, .095, .075], [.33, .135, .062], .30), cells: [0, 0, 0, 0] }, fir: { H: 17, W: 3.1, size: 1, bark: gray([.12, .085, .065], [.14, .09, .06], .4), cells: [6, 6, 6, 6] }, willow: { H: 10, W: 4.4, size: .5, bark: gray([.10, .085, .065], [.12, .11, .06], .3), cells: [5, 5, 5, 5] }
};
const Q = [{ per: 1, size: 1, k: 8 }, { per: .22, size: 1.75, k: 5 }, { per: .055, size: 3.0, k: 3 }, { per: 1.5, size: 3.0, k: 3, step: 2 }, { per: 1, size: 3.6, k: 0, step: 3 }];      // 단계마다 잎 조각의 수와 크기. step: 먼 단계에서 잎 뭉치를 몇 개마다 하나씩 쓰는지
const willowTop = u => .60 + .37 * Math.sqrt(Math.max(0, 1 - u * u * .94));      // 버드나무 갓의 겉면 높이(키의 비율)
function skeleton(kind, seed) {      // 줄기와 가지, 잎 뭉치 [가운데, 반지름 셋]
  const s = SPEC[kind], R = rng(seed * 97 + kind.length * 13), H = s.H, tubes = [], blobs = [], curve = (a, b, up, n = 4) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return a.clone().lerp(b, t).add(V(0, up * Math.sin(t * Math.PI), 0)); });
  if (kind === 'pine') {
    const w = R() * 6, bx = (R() - .5) * 2.6, bz = (R() - .5) * 2.6, sp = t => V(bx * t * t + .42 * Math.sin(w + t * 5) * t, t * H, bz * t * t + .42 * Math.cos(w + t * 4.3) * t); tubes.push([Array.from({ length: 9 }, (_, i) => sp(i / 8 * .95)), .22, .05]); const n = 13;
    for (let i = 0; i < n; i++) { const t = .42 + .56 * (i / (n - 1)) ** .9, a = i * 2.4 + R() * .9, L = i < n - 1 ? s.W * (1.16 - t) ** .5 * (.72 + .5 * R()) : 0, o = sp(Math.max(.3, t - .06)), c = sp(t).add(V(Math.cos(a) * L, .10 * L + .2, Math.sin(a) * L)), r = 1.75 * (1.22 - .45 * t); if (L) tubes.push([curve(o, c.clone().add(V(0, -.25, 0)), .30 * L * (R() - .25), 5), .075, .018]); blobs.push([c, r, r * .36, r]); if (L > 1.6) blobs.push([o.clone().lerp(c, .58).add(V(-Math.sin(a) * .8, .25, Math.cos(a) * .8)), r * .72, r * .27, r * .72]); }
  } else if (kind === 'fir') {
    const top = V((R() - .5) * .3, H, 0); tubes.push([[V(0, 0, 0), V(0, H * .5, 0), top], .24, .02]); for (let i = 0; i < 30; i++) { const t = i / 29, y = mix(.12, .975, t ** .94) * H, L = s.W * (1 - t) ** .80 * (.80 + .34 * R()) + .28; blobs.push([V(0, y, 0), L, .4, L]); }
  } else if (kind === 'willow') {
    const f = V(.1, H * .28, 0), low = V(.12, H * .14, .05); tubes.push([[V(0, 0, 0), low, f], .32, .22]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R() * .5, g = .34 + .26 * R(), e = V(Math.cos(a) * s.W * g, willowTop(g) * H - .5, Math.sin(a) * s.W * g); tubes.push([curve(low.clone().lerp(f, .7), e, .5, 5), .14, .04]); blobs.push([e, 1.6, .8, 1.6, 1]); for (let j = 0; j < 4; j++) { const b = a + (j - 1.5) * .24 + R() * .2, u = .58 + .42 * R(), q = V(Math.cos(b) * s.W * u, willowTop(u) * H - .35, Math.sin(b) * s.W * u); if (j < 3) tubes.push([curve(e, q, .35, 3), .04, .012]); blobs.push([q, 1.1, .5, 1.1, 1]); } }
  } else {
    const y0 = s.y0 * H, up = H - y0 - s.r * s.flat, env = t => s.W * s.prof(t) - s.r * .45, sy = (s.split ?? .30) * H, lean = V((R() - .5) * .05 * H, 0, (R() - .5) * .05 * H), top = s.limbs ? V(lean.x, sy, lean.z) : V(lean.x, H * .94, lean.z); tubes.push([[V(0, 0, 0), V(lean.x * .3, top.y * .33, 0), V(lean.x * .8, top.y * .66, lean.z * .5), top], s.trunk, s.limbs ? s.trunk * .45 : .03]);
    const fork = V(lean.x * .7, top.y * .72, lean.z * .45), limb = Array.from({ length: s.limbs }, (_, i) => { const a = i / s.limbs * TAU + R() * .6, t = i % 2 ? .82 : .52, e = V(lean.x + Math.cos(a) * env(t) * (i % 2 ? .38 : .66), y0 + up * t, lean.z + Math.sin(a) * env(t) * (i % 2 ? .38 : .66)), c = curve(fork, e, .05 * H * (R() + .3), 6); tubes.push([c, s.trunk * .60, s.trunk * .12]); return c; });
    for (let i = 0; i < s.n; i++) { const t = (i + .5) / s.n, h = 1 - t ** .82, a = i * 2.4 + R() * .8, L = Math.max(0, env(h)) * (i % 4 === 3 ? .45 : .82 + .20 * R()), c = V(lean.x + Math.cos(a) * L, y0 + s.r * .4 + up * h + (R() - .5) * s.r * .5, lean.z + Math.sin(a) * L), r = s.r * (.78 + .44 * R()); let o = V(0, 1e9, 0); if (limb.length) for (const l of limb) for (const q of l.slice(2)) { if (q.distanceTo(c) < o.distanceTo(c)) o = q; } else o = V(lean.x * h, Math.max(.05 * H, c.y - L * .55), lean.z * h); tubes.push([curve(o, c, .04 * L, 4), s.trunk * .17, s.trunk * .045]); blobs.push([c, r, r * s.flat, r]); }
  }
  return { tubes, blobs };
}
function leafy(kind, seed, lod) {
  const s = SPEC[kind], { tubes, blobs: all } = skeleton(kind, seed), S = new Shape(), R = rng(seed * 31 + lod * 7 + 5), q = Q[lod], low = kind === 'shrub' || kind === 'azalea', blobs = q.step ? all.filter((b, i) => i % (low ? q.step / 2 : q.step) === 0) : all, C = all.reduce((a, b) => a.add(b[0]), V()).divideScalar(blobs.length), far = Math.max(...all.map(b => b[0].distanceTo(C) + b[1] * .8)); C.y -= .12 * s.H; if (q.step) core(S, kind, all, R, lod);
  if (lod === 3 && !low) S.tube([tubes[0][0][0], tubes[0][0].at(-1)], tubes[0][1], tubes[0][2], 3, s.bark, s.H);
  if (lod < 3) tubes.forEach(([p, a, b], i) => { if (lod < 2 || i < 1 || (lod === 2 && a > .1)) S.tube(p, a, b, i ? Math.max(3, q.k - 3) : q.k + (lod ? 0 : 2), s.bark, s.H); });
  const bare = q.step ? 1 : 0, put = (p, dir, t, b, up = .35, tip = 0) => { const m = p.clone().sub(C), e = Math.min(1, m.length() / far), n = m.normalize().multiplyScalar(.75).addScaledVector(dir, .55); n.y += up; S.card(p, n.normalize(), t, b, tip ? .74 + .1 * R() : Math.min(1, .30 + .50 * e * e + .24 * Math.max(0, dir.y)), R(), .25 + .75 * p.y / s.H, tip, bare); };
  for (const [c, rx, ry, rz, hang] of blobs) {
    if (kind === 'fir') { const n = [9, 6, 4, 4, 3][lod]; for (let i = 0; i < n; i++) { const a = (i + R() * .6) / n * TAU + c.y * 2.4, g = .20 + .34 * R(), o = (R() - .5) * 1.5, d = V(Math.cos(a), -g, Math.sin(a)).normalize(), e = V(-Math.sin(a), 0, Math.cos(a)), u = d.clone().cross(e), L = rx * (.84 + .34 * R()), w = L * [.44, .58, .82, .92, 1.1][lod]; put(c.clone().add(V(0, (R() - .5) * .7, 0)).addScaledVector(d, L * .50), V(d.x, .35, d.z).normalize(), d.clone().multiplyScalar(L * .56), e.multiplyScalar(Math.cos(o) * w).addScaledVector(u, Math.sin(o) * w), .55, .42); } continue; }
    if (hang) {      // 갓의 겉면을 덮는 조각(가지가 비탈을 따라 흘러내린다)과 그 끝에서 늘어지는 조각
      const n = [15, 6, 2, 2, 2][lod], w = [.42, .72, 1.35, 1.7, 2.3][lod]; for (let i = 0; i < n; i++) { const cap = i % 3 === 0, a = Math.atan2(c.z, c.x) + (R() - .5) * 1.1, u = Math.min(1.04, Math.max(.05, Math.hypot(c.x, c.z) / s.W + (R() - .5) * .42)), d = V(Math.cos(a), 0, Math.sin(a)), y = willowTop(u) * s.H - .9 * R() ** 2 + .25 * Math.sin(a * 5 + seed), side = V(-d.z, 0, d.x), o = d.clone().multiplyScalar(u * s.W), x = side.clone().multiplyScalar(w * (.8 + .4 * R()));
        if (cap) { const g = (willowTop(Math.min(1.02, u + .06)) - willowTop(Math.max(0, u - .06))) * s.H / (.12 * s.W), dn = V(d.x + (R() - .5) * .5, g - .5 * R(), d.z + (R() - .5) * .5).normalize(), L = [.8, 1.0, 1.4, 1.7, 2.2][lod] * (.8 + .4 * R()); put(o.setY(y).addScaledVector(dn, L * .3), V(d.x * -g, 1, d.z * -g).normalize(), x, dn.multiplyScalar(-L), .3); }
        else { const L = y * (.16 + .27 * R() ** .7); put(o.setY(y - L * .93 - .1), d, x, V(d.x * -.16 * L, L, d.z * -.16 * L), .3); } } continue; }
    const per = q.step ? q.per * (kind === 'pine' ? 1.35 : 1) : (s.per ?? 40) * q.per * (kind === 'pine' && lod === 0 ? .95 : 1), n = Math.max(1, Math.floor(per + R())), z = s.size * q.size;
    for (let i = 0; i < n; i++) { const d = ball(R); if (kind === 'pine') d.y = Math.abs(d.y) * 1.1 - .35; const f = lod > 2 ? .35 + .6 * R() : lod === 2 ? .55 * R() : .60 + .40 * R(), p = V(c.x + d.x * rx * f, c.y + d.y * ry * f, c.z + d.z * rz * f), m = ball(R).addScaledVector(d, .5); if (kind === 'pine') m.y += .6; m.normalize(); const t = ball(R).cross(m).normalize(), b = m.clone().cross(t); put(p, d, t.multiplyScalar(z * (.8 + .4 * R())), b.multiplyScalar(z * (.8 + .4 * R()) * (kind === 'pine' && lod > 1 ? .7 : 1)), kind === 'pine' ? .6 : .35); }
  }
  return S.done();
}
// 먼 나무의 속: 갓 안쪽을 채우는 어두운 덩이. 겉에 두른 잎 조각 사이로만 보여, 잎 조각이 적어도 뒤가 비치지 않는다
function core(S, kind, blobs, R, lod) {
  const s = SPEC[kind], g = (lod < 4 ? new THREE.IcosahedronGeometry(1, 0) : new THREE.OctahedronGeometry(1, 0)).attributes.position, C = blobs.reduce((a, b) => a.add(b[0]), V()).divideScalar(blobs.length), lo = Math.min(...blobs.map(b => b[0].y - b[2])), hi = Math.max(...blobs.map(b => b[0].y + b[2])), seen = new Map(), d = V(); C.y = mix(lo, hi, .5);
  for (let i = 0; i < g.count; i++) { d.fromBufferAttribute(g, i).normalize(); const id = d.toArray().map(v => v.toFixed(2)).join(); let p = seen.get(id); if (!p) { let m = 0; for (const [c, a, b, e] of blobs) m = Math.max(m, c.clone().sub(C).dot(d) + Math.hypot(a * d.x, b * d.y, e * d.z)); p = d.clone().multiplyScalar(m * (kind === 'pine' ? .50 : .70) * (.82 + .30 * R())).add(C); if (kind === 'fir') { const t = (p.y - lo) / (hi - lo); p.set(d.x * s.W * (1.02 - t) * .9, p.y, d.z * s.W * (1.02 - t) * .9); } seen.set(id, p); }
    const n = d.clone(); n.y += .5; n.normalize(); S.p.push(p.x, p.y, p.z); S.n.push(n.x, n.y, n.z); S.u.push(i % 3 === 2 ? .5 : .16 + .68 * (i % 3), i % 3 === 2 ? .84 : .16); S.l.push(2, .28 + .42 * Math.min(1, Math.max(0, (p.y - lo) / (hi - lo))), .45, p.y / s.H); S.c.push(1, 0, 0); S.i.push(S.p.length / 3 - 1); }
}

// ── 빛깔(선형 RGB) [철마다 두 빛깔 사이], 가을에 덜 물든 나무도 섞인다
const G1 = [[.045, .098, .026], [.080, .150, .036]], TINT = {
  oak: [[[.150, .235, .045], [.230, .300, .070]], G1, [[.42, .17, .035], [.36, .29, .055]], [[.115, .095, .078], [.095, .080, .066]]], zelkova: [[[.145, .240, .045], [.200, .290, .060]], [[.050, .108, .026], [.085, .155, .036]], [[.44, .20, .035], [.40, .11, .030]], [[.110, .095, .080], [.095, .082, .068]]],
  ginkgo: [[[.170, .260, .050], [.220, .300, .060]], [[.065, .130, .030], [.100, .175, .038]], [[.72, .47, .035], [.64, .50, .060]], [[.120, .100, .080], [.105, .090, .072]]], maple: [[[.170, .250, .050], [.210, .260, .055]], [[.055, .115, .026], [.085, .145, .032]], [[.52, .045, .022], [.60, .16, .028]], [[.105, .085, .072], [.095, .078, .062]]],
  cherry: [[[.80, .60, .64], [.86, .73, .75]], [[.052, .112, .028], [.080, .148, .034]], [[.44, .13, .035], [.46, .24, .045]], [[.085, .064, .057], [.095, .074, .066]]], willow: [[[.200, .290, .050], [.260, .340, .070]], [[.095, .170, .036], [.135, .210, .048]], [[.33, .30, .055], [.28, .30, .060]], [[.24, .20, .08], [.21, .18, .08]]],
  pine: [[[.050, .098, .032], [.072, .125, .038]], [[.042, .088, .030], [.066, .118, .036]], [[.045, .088, .030], [.070, .112, .036]], [[.048, .080, .032], [.066, .096, .038]]], fir: [[[.072, .150, .054], [.106, .190, .062]], [[.060, .130, .050], [.088, .164, .056]], [[.052, .108, .046], [.078, .138, .052]], [[.050, .092, .046], [.070, .114, .052]]],
  shrub: [[[.095, .170, .036], [.135, .210, .046]], [[.048, .104, .026], [.075, .140, .034]], [[.080, .120, .034], [.16, .13, .040]], [[.066, .088, .034], [.095, .095, .045]]], azalea: [[[.62, .10, .30], [.72, .28, .46]], [[.055, .112, .028], [.080, .140, .034]], [[.30, .085, .035], [.20, .14, .040]], [[.100, .076, .062], [.090, .072, .058]]]
}, FULL = { oak: .55, zelkova: .6, ginkgo: .5, maple: .6, cherry: .6, willow: .55, azalea: .8 };      // 겨울에 남는 잔가지의 비율. 없으면 늘푸른나무

const VERT = `attribute vec4 aL,aT,aU; attribute vec3 aC; uniform float uWT,uTreeWind; uniform vec3 uToSun; varying vec4 vLf,vTn; varying vec3 vBk,vTW; varying vec2 vLu,vLc;\n`, SWAY = `{ vec4 o=instanceMatrix*vec4(0.,0.,0.,1.); float g=uWT*1.1+o.x*.06+o.z*.04, w=sin(g)*.6+sin(g*2.3+position.y*.6)*.3; transformed.xz+=vec2(w,w*.6)*uTreeWind*aL.w*aL.w*.09; if(aL.x>.5&&aL.x<1.5) transformed+=normal*sin(uWT*3.1+aL.z*40.+o.x)*uTreeWind*.018;
  vLf=aL; vTn=aT; vBk=aC; vLu=uv; vLc=aU.xy; vTW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz; }`;
const HEAD = `uniform sampler2D uLeafT; uniform float uSnowT; varying vec4 vLf,vTn; varying vec3 vBk,vTW; varying vec2 vLu,vLc; float th(vec3 p){ return fract(sin(dot(floor(p),vec3(12.99,78.23,37.72)))*43758.55); }
// 껍질: 세로로 길게 갈라진 골과 잔결. 이어지는 무늬라 가까이서도 칸이 보이지 않는다. 멀면 셈을 건너뛴다
float bn(vec3 p){ vec3 i=floor(p)+.5, f=fract(p); f*=f*(3.-2.*f); vec2 o=vec2(0.,1.); return mix(mix(mix(th(i),th(i+o.yxx),f.x),mix(th(i+o.xyx),th(i+o.yyx),f.x),f.y),mix(mix(th(i+o.xxy),th(i+o.yxy),f.x),mix(th(i+o.xyy),th(i+o.yyy),f.x),f.y),f.z); }
float rind(vec3 p){ float k=1.-smoothstep(14.,46.,distance(p,cameraPosition)); if(k<=0.) return 1.; float a=bn(p*vec3(2.1,.9,2.1)), g=abs(bn(p*vec3(15.,2.3,15.)+a*2.2)*2.-1.), h=bn(p*vec3(52.,13.,52.)); return mix(1.,(.50+.66*smoothstep(.03,.42,g))*(.80+.40*h)*(.86+.28*a),k); }
float leafA(out float lum){ vec2 z=vLu, k=vec2(.25,.5); float edge=1.;
  #ifdef FAR
    if(vTn.w<4.5||vTn.w>6.5){ float g=vLf.z*61.; vec2 c=vLu-.5; edge=1.45-1.45*smoothstep(.42,.66,length(c)+.08*sin(atan(c.y,c.x)*3.+g)); z=mat2(cos(g),-sin(g),sin(g),cos(g))*c*1.8+vLf.z*vec2(7.3,3.1); }      // 먼 단계의 조각은 크다. 잎 무늬를 잘게 되풀이하고 조각마다 돌려 놓는다
    else if(vTn.w<5.5){ float e=abs(vLu.x-.5)*2.; edge=1.3-.75*e*e-.55*smoothstep(.45,1.,1.-vLu.y+.22*sin(vLu.x*19.+vLf.z*40.)); z=vec2(vLu.x*2.1+vLf.z*7.3,vLu.y*.62+.34); }      // 버들은 늘어진 결을 살리고 아래 끝을 들쭉날쭉하게 자른다
  #endif
  vec2 a=clamp(z==vLu?z:fract(z),.012,.988), q=(vec2(mod(vTn.w,4.),floor(vTn.w/4.))+a)*k, dx=dFdx(z), dy=dFdy(z); vec4 t=textureGrad(uLeafT,q,dx*k,dy*k); dx*=256.; dy*=256.; float m=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6)); lum=t.r; return vLf.z>vLc.x?0.:t.a*(1.+m*.20)*edge; }\n`;
const COLOR = `if(vLf.x>.5){ float lum=.66, a=leafA(lum);
  #ifdef FAR
    if(a<(vLf.x<1.5?.30:vLc.x<.99?.34:-1.)) discard; lum=.19+.70*lum*min(1.,a+.25); if(vLf.x<1.5) lum=.22+1.62*lum; else lum=.26+1.45*lum; if(vTn.w>4.5&&vTn.w<5.5) lum*=.84;
  #else
    diffuseColor.a=a; if(distance(vTW,cameraPosition)<.55) discard;
  #endif
    diffuseColor.rgb=vTn.rgb*(.22+1.45*lum)*(.78+.44*fract(vLf.z*7.13))*vLf.y*1.12; }
  else diffuseColor.rgb=vBk*rind(vTW)*vLf.y;`;
const LIGHT = `{ reflectedLight.directSpecular*=.15; reflectedLight.indirectSpecular*=.25;
  #if NUM_DIR_LIGHTS > 0
    if(vLf.x>.5) reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*(.030+.10*pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),3.))*vLf.y;
  #endif
  }`;
// 먼 단계의 잎 조각은 그림자를 드리우는 잎(자세한 단계) 안쪽에 놓여 스스로 그늘진다. 갓의 두께만큼 해 쪽으로 옮긴 자리에서 그림자를 읽는다
const FARSHADE = `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if(aL.x>.5) worldPosition.xyz+=uToSun*aC.x*length(instanceMatrix[1].xyz);
#endif\n`;
// far: 먼 단계. 잎 무늬를 오려 내되 가장자리를 섞지 않아(alphaToCoverage 없음) 나무가 많아도 가볍다
function dress(m, U, depth, far) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r); Object.assign(s.uniforms, U); const put = (k, a, b) => { s[k] = s[k].replace(a, () => b); };
    put('vertexShader', 'void main() {', VERT + 'void main() {'); put('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY); put('fragmentShader', 'void main() {', (far ? '#define FAR\n' : '') + HEAD + 'void main() {'); if (!depth) put('vertexShader', '#include <shadowmap_vertex>', FARSHADE + '#include <shadowmap_vertex>');
    if (depth) put('fragmentShader', '#include <map_fragment>', 'float lum; if(vLf.x>.5&&vLf.x<1.5&&leafA(lum)<.22) discard;');
    else { put('fragmentShader', '#include <color_fragment>', '#include <color_fragment>\n' + COLOR); put('fragmentShader', '#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') + '\nif(uSnowT>0.){ float k=uSnowT*smoothstep(.15,.75,dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)+(th(vTW*4.)-.5)*.5)*(vLf.x>1.5?.6:vLf.x>.5?(.12+1.9*smoothstep(.45,.95,fract(vLf.z*5.71))):.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.83,.90),k); }'); put('fragmentShader', '#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LIGHT); }
  }; m.customProgramCacheKey = () => 'trees' + (far ? 'F' : '') + (key ? key() : ''); return m;
}

// 숲의 자리. area: [x0, z0, x1, z1], step: 나무 사이[m], mix: { 종류: 비율 }, keep(x, z): 심을 확률(0~1). 길이나 건물에서는 0을 돌려준다
export function wood({ area: [x0, z0, x1, z1], step = 6, mix: M = { pine: 1, oak: 1 }, keep, h = 1, seed = 5 }) {
  const R = rng(seed), E = Object.entries(M), T = E.reduce((a, e) => a + e[1], 0), L = [];
  for (let z = z0, j = 0; z < z1; z += step * .87, j++) for (let x = x0 + (j & 1) * step * .5; x < x1; x += step) { const X = x + (R() - .5) * step * .85, Z = z + (R() - .5) * step * .85, q = R(); let r = R() * T, k = E[0][0]; for (const [n, v] of E) if ((r -= v) <= 0) { k = n; break; } if (keep && q >= keep(X, Z)) continue; L.push({ kind: k, at: [X, 0, Z], h: SPEC[k].H * h * (.72 + .5 * R()) }); } return L;
}
const NV = 3, O = new THREE.Object3D(), LOOK = V();
export class Trees {
  // detail: 자세히 그리는 거리의 배율. 넓은 숲이 무거우면 줄인다   far: 이보다 멀면 그리지 않는다   sun: 그림자를 드리우는 DirectionalLight. 주면 화면 밖의 나무도 그림자를 드리운다   shade: 그림자를 드리우는 나무의 최대 수   caps: 단계마다 그리는 최대 수
  constructor(scene, std, list, { ground, sun, season = '여름', detail = 1, far = 1e5, wind = 1, shade = 1500, receive = true, caps = [90, 700, 5000, 14000, 80000], seed = 9 } = {}) {
    Object.assign(this, { sun, detail, far, list, shade, caps }); this.root = new THREE.Group(); scene.add(this.root); const U = this.U = { uLeafT: { value: leaves() }, uWT: { value: 0 }, uTreeWind: { value: wind }, uSnowT: { value: 0 }, uToSun: { value: V() } }, R = rng(seed), N = this.n = list.length; this.kinds = [...new Set(list.map(t => t.kind))];
    this.M = new Float32Array(N * 16); this.X = new Float32Array(N * 4); this.T = new Float32Array(N * 4); this.V = new Float32Array(N * 4); this.id = new Uint8Array(N); this.rnd = new Float32Array(N); this.cells = new Map();
    list.forEach((t, i) => { const s = SPEC[t.kind], h = t.h ?? s.H * (.86 + .28 * R()), k = h / s.H, w = k * (.92 + .16 * R()), [x, , z] = t.at, y = (ground ? ground(x, z) ?? t.at[1] : t.at[1]) - .04 * k; O.position.set(x, y, z); O.rotation.set(0, t.turn ?? R() * TAU, 0); O.scale.set(w, k, w); O.updateMatrix(); O.matrix.toArray(this.M, i * 16); this.X.set([x, y, z, h], i * 4); this.id[i] = this.kinds.indexOf(t.kind) * NV + Math.floor(R() * NV); this.rnd[i] = R(); const c = Math.floor(x / 48) + ',' + Math.floor(z / 48); let e = this.cells.get(c); if (!e) this.cells.set(c, e = { i: [], b: new THREE.Box3() }); e.i.push(i); e.b.expandByPoint(V(x - s.W * w, y, z - s.W * w)).expandByPoint(V(x + s.W * w, y + h, z + s.W * w)); });
    for (const c of this.cells.values()) { c.s = c.b.getBoundingSphere(new THREE.Sphere()); c.top = Math.max(...c.i.map(i => this.X[i * 4 + 3])); }
    const mat = dress(std({ side: THREE.DoubleSide, roughness: .9, alphaTest: .42, alphaToCoverage: true }, {}), U), rough = dress(std({ side: THREE.DoubleSide, roughness: .9 }, {}), U, false, true), deep = dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), U, true), many = new Int32Array(this.kinds.length * NV); Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); for (const v of this.id) many[v]++;
    this.sets = Array.from(many, (n, v) => { const kind = this.kinds[Math.floor(v / NV)], seed = v % NV + 1; return n ? [0, 1, 2, 3, 4].map(l => this.mesh(leafy(kind, seed, l), l < 3 ? mat : rough, Math.min(n, caps[l]), receive)) : null; });
    if (sun) this.cast = this.sets.map((s, v) => { if (!s) return null; const k = this.kinds[Math.floor(v / NV)], m = this.mesh(leafy(k, v % NV + 1, k === 'pine' ? 1 : 2), new THREE.MeshBasicMaterial(), Math.min(many[v], shade), false); m.customDepthMaterial = deep; m.castShadow = true; m.onBeforeShadow = () => { m.count = m.want; }; m.onAfterShadow = () => { m.count = 0; }; m.want = 0; m.visible = true; return m; });
    this.setSeason(season); this.last = V(1e9, 0, 0); this.lq = new THREE.Quaternion(0, 0, 0, 0); this.key = '';
  }
  mesh(g, mat, n, receive) { for (const a of ['aT', 'aU']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = receive; m.count = 0; this.root.add(m); return m; }
  get snow() { return this.U.uSnowT.value; } set snow(v) { this.U.uSnowT.value = v; } get wind() { return this.U.uTreeWind.value; } set wind(v) { this.U.uTreeWind.value = v; }
  setSeason(s) {
    const w = Array.isArray(s) ? s : SEASONS.map(n => +(n === s)), top = w.indexOf(Math.max(...w)), c = [0, 0, 0];
    for (let i = 0; i < this.n; i++) { const k = this.kinds[Math.floor(this.id[i] / NV)], P = TINT[k], r = this.rnd[i], t = (r * 7) % 1; c.fill(0); for (let q = 0; q < 4; q++) if (w[q]) { const lag = q === 2 && k !== 'pine' && k !== 'fir' ? Math.max(0, r - .72) * 1.9 : 0; for (let j = 0; j < 3; j++) c[j] += w[q] * mix(mix(P[q][0][j], P[q][1][j], t), P[1][1][j] * 1.5, lag); } const b = this.list[i].tint; if (b) for (let j = 0; j < 3; j++) c[j] *= b[j];
      this.T.set([c[0], c[1], c[2], SPEC[k].cells[top]], i * 4); this.V[i * 4] = FULL[k] ? mix(1.01, FULL[k], w[3]) : 1.01; } this.stale = true;
  }
  put(m, i) { const n = m.want ?? m.count; if (n >= m.instanceMatrix.count) return false; m.instanceMatrix.array.set(this.M.subarray(i * 16, i * 16 + 16), n * 16); const a = m.geometry.attributes; a.aT.array.set(this.T.subarray(i * 4, i * 4 + 4), n * 4); a.aU.array.set(this.V.subarray(i * 4, i * 4 + 4), n * 4); m.want !== undefined ? m.want++ : m.count++; return true; }
  send(m, n) { for (const [a, k] of [[m.instanceMatrix, 16], [m.geometry.attributes.aT, 4], [m.geometry.attributes.aU, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; } }
  update(dt, cam) {
    this.U.uWT.value += dt; if (!this.root.visible) return false; cam.updateMatrixWorld(); const p = LOOK.setFromMatrixPosition(cam.matrixWorld), q = cam.quaternion; const cast = this.sun ? this.throw() : false; if (this.sun) this.U.uToSun.value.copy(this.sun.position).sub(this.sun.target.position).setLength(3.4);
    const f = cam.projectionMatrix.elements[5] * .35; if (!this.stale && this.last.distanceTo(p) < .5 && Math.abs(this.lq.dot(q)) > .99985 && Math.abs(f / this.f - 1) < .02) return cast; this.last.copy(p); this.lq.copy(q); this.f = f; this.stale = false;      // 카메라가 움직였을 때만 고른다
    const fr = this.fr ??= new THREE.Frustum(), pm = this.pm ??= new THREE.Matrix4(), used = [0, 0, 0, 0, 0], near = []; pm.copy(cam.projectionMatrix); pm.elements[0] *= .82; pm.elements[5] *= .82; pm.elements[8] *= .82; pm.elements[9] *= .82; fr.setFromProjectionMatrix(pm.multiply(cam.matrixWorldInverse)); for (const s of this.sets) if (s) for (const m of s) m.count = 0;
    for (const c of this.cells.values()) { const e = Math.max(0, c.s.center.distanceTo(p) - c.s.radius); if (e > this.far || !fr.intersectsSphere(c.s)) continue; const all = e / f / this.detail > Math.max(66 * c.top, 170);
      for (const i of c.i) { let l = 4; if (!all) { const x = this.X[i * 4] - p.x, y = this.X[i * 4 + 1] + this.X[i * 4 + 3] * .5 - p.y, z = this.X[i * 4 + 2] - p.z, h = this.X[i * 4 + 3], d = Math.hypot(x, y, z) / f / this.detail / h; l = d < (h < 3 ? 7 / h : 2.4) ? 0 : d < (h < 3 ? 24 / h : 8.5) ? 1 : d < (h < 3 ? 90 / h : 32) ? 2 : d < (h < 3 ? 160 / h : 62) ? 3 : 4; } if (l < 2) { near.push([this.X[i * 4 + 3], i, l]); continue; } this.lay(i, l, used); } }
    for (const e of near) { const i = e[1], k = i * 4; e[0] = (this.X[k] - p.x) ** 2 + (this.X[k + 2] - p.z) ** 2; } near.sort((a, b) => a[0] - b[0]); for (const [, i, l] of near) this.lay(i, l, used);
    for (const s of this.sets) if (s) for (const m of s) { m.visible = m.count > 0; if (m.count) this.send(m, m.count); } return cast;
  }
  lay(i, l, used) { const s = this.sets[this.id[i]]; while (l < 4 && used[l] >= this.caps[l]) l++; for (; l < 5; l++) if (this.put(s[l], i)) { used[l]++; return; } }
  throw() {      // 해가 비추는 범위가 바뀌면 그림자를 드리울 나무를 다시 고른다
    const s = this.sun, c = s.shadow.camera, t = s.target.position, r = Math.max(c.right, c.top, 1) * 1.45, k = [t.x, t.y, t.z].map(v => Math.round(v / r * 8)) + '|' + Math.round(Math.log(r) * 8) + '|' + (this.stale ? this.T[0] + this.V[0] : this.key.split('|')[2]); if (k === this.key) return false; this.key = k; const L = []; for (const m of this.cast) if (m) m.want = 0;
    for (const e of this.cells.values()) { if (Math.hypot(e.s.center.x - t.x, e.s.center.z - t.z) - e.s.radius > r) continue; for (const i of e.i) { const d = Math.hypot(this.X[i * 4] - t.x, this.X[i * 4 + 2] - t.z); if (d < r) L.push([d, i]); } } if (L.length > this.shade) { L.sort((a, b) => a[0] - b[0]); L.length = this.shade; } for (const [, i] of L) this.put(this.cast[this.id[i]], i); for (const m of this.cast) if (m && m.want) this.send(m, m.want); s.shadow.needsUpdate = true; return true;
  }
  hit(p, pad = .35) { const a = Math.floor(p.x / 48), b = Math.floor(p.z / 48); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const c = this.cells.get((a + i) + ',' + (b + j)); if (c) for (const t of c.i) { const k = t * 4, h = this.X[k + 3]; if (h > 2.5 && p.y < this.X[k + 1] + h * .5 && Math.hypot(this.X[k] - p.x, this.X[k + 2] - p.z) < pad + h * .02) return true; } } return false; }
}
