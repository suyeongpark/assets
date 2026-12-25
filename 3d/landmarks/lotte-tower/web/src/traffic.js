import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { G, pts, walk, bridgeHeights } from './geo.js';
import { std, patch } from './look.js';
import { glow } from './glow.js';
import { glowChanged } from '../../../../shared/glow.js';
import { car, carShadow, shadowPlate, carLights, CAR, CARGLOSS } from '../../../../shared/cars.js';
// 자동차: 송파대로, 올림픽로 같은 큰길을 차로를 지켜 달리고, 앞차와 신호에 맞춰 선다. 차 모양과 그림자는 광안대교 페이지에서 가져왔다
const shade = t => carShadow(patch, t, { at: 'vThin=1.;' });
const STEP = 6, REACH = 2300;
export class Traffic {
  constructor(scene) {
    const r = rng(5), cols = [[.85, .85, .84], [.8, .8, .8], [.05, .05, .055], [.04, .04, .05], [.33, .34, .36], [.42, .43, .45], [.10, .15, .30], [.45, .04, .04], [.80, .32, .05]]; this.o = new THREE.Object3D();
    // 길마다 6m 간격의 점, 높이, 교차로를 미리 구한다
    this.P = []; for (const m of G.main) { let S = walk(pts(m.p), STEP); const a = S.findIndex(s => Math.hypot(s[0], s[1]) < REACH); if (a < 0) continue; let b = S.length - 1; while (Math.hypot(S[b][0], S[b][1]) > REACH) b--; S = S.slice(a, b + 1); if (S.length < 40) continue; const h = bridgeHeights(S, STEP); this.P.push({ n: m.n, k: Math.min(m.k, 5), S, h, L: (S.length - 1) * STEP, X: [] }); }
    const J = [], hash = new Map(), K = (x, y) => Math.floor(x / 8) * 8192 + Math.floor(y / 8);
    this.P.forEach((p, i) => p.S.forEach((s, k) => { const q = K(s[0], s[1]); hash.has(q) ? hash.get(q).push([i, k]) : hash.set(q, [[i, k]]); }));
    this.P.forEach((p, i) => { if (/대로$/.test(p.n) && /올림픽대로/.test(p.n)) return; p.S.forEach((s, k) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [j, e] of hash.get(K(s[0] + a * 8, s[1] + b * 8)) || []) { const u = this.P[j], q = u.S[e]; if (j <= i || /올림픽대로|강변북로/.test(p.n + u.n) || Math.abs(p.h[k] - u.h[e]) > 3 || Math.abs(s[2] * q[3] - s[3] * q[2]) < .5 || Math.hypot(s[0] - q[0], s[1] - q[1]) > 6) continue; let c = J.find(c => Math.hypot(c.x - s[0], c.y - s[1]) < 55); if (!c) J.push(c = { x: s[0], y: s[1], d: [s[2], s[3]], t: J.length * 7.3 }); p.X.push([k * STEP, c]); u.X.push([e * STEP, c]); } }); });
    this.P.forEach(p => { const m = new Map(); for (const [s, c] of p.X) if (!m.has(c) || m.get(c) > s) m.set(c, s); p.X = [...m].map(([c, s]) => { const q = p.S[Math.min(p.S.length - 1, Math.round(s / STEP))]; return { s: s - 17, c, ax: Math.abs(q[2] * c.d[0] + q[3] * c.d[1]) > .7 ? 0 : 1 }; }).sort((a, b) => a.s - b.s); }); this.J = J;
    // 차를 고르게 뿌린다. Q[길][차로]는 앞에서 뒤 순서
    this.cars = []; this.Q = []; const count = [0, 0, 0, 0], tot = this.P.reduce((a, p) => a + p.L * p.k, 0), gap = Math.max(34, tot / 900);
    for (const p of this.P) for (let l = 0; l < p.k; l++) { const row = []; for (let s = p.L - r() * gap; s > 4; s -= gap * (.55 + r() * .9)) { const q = r(), type = q < .58 ? 0 : q < .86 ? 1 : (l === p.k - 1 || p.k === 1) && q < .95 ? 2 : q < .93 ? 0 : 3, c = { p, l, type, s, v: 9, v0: 13.5 + r() * 4 + (/올림픽대로|강변북로/.test(p.n) ? 7 : 0), k: r(), id: count[type]++, col: type === 2 ? [[.05, .20, .55], [.10, .42, .16], [.05, .20, .55]][Math.floor(r() * 3)] : cols[Math.floor(r() * cols.length)] }; row.push(c); this.cars.push(c); } this.Q.push(row); }
    const mat = std(CARGLOSS, CAR);
    this.m = count.map((n, t) => { const m = new THREE.InstancedMesh(car(t), mat, n); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; }); this.cars.forEach(c => this.m[c.type].setColorAt(c.id, new THREE.Color(...c.col)));
    this.sh = this.m.map((m, t) => { const q = new THREE.InstancedMesh(shadowPlate(), shade(t), m.count); q.instanceMatrix = m.instanceMatrix; q.frustumCulled = false; q.receiveShadow = true; q.renderOrder = 3; scene.add(q); return q; });
    this.g = glow(this.cars.length * 4, true); scene.add(this.g); this.hidden = [...this.sh, ...this.m];
  }
  // 신호: 18초마다 방향이 바뀌고, 바뀌기 전 3초는 모두 선다
  red(x, T) { const t = (T + x.c.t) % 36, on = t < 18 ? 0 : 1; return x.ax !== on || t % 18 > 15; }
  update(dt, hour, T) {
    const rush = Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.3) ** 2) / 5), dens = .30 + .42 * (hour > 6.5 && hour < 24 ? 1 : .15) + .28 * Math.min(1, rush), o = this.o;
    for (const row of this.Q) {
      let lead = null; const n = row.length; if (!n) continue; const p = row[0].p;
      for (let i = 0; i < n; i++) {
        const c = row[i]; if (c.k > dens) continue; let g = lead ? lead.s - c.s - (lead.type === 2 ? 9 : 6) : 400; for (const x of p.X) { const d = x.s - c.s; if (d > -1 && d < 70) { if (this.red(x, T) && !(d < 6 && c.v > 7)) g = Math.min(g, d + 2.5); break; } }
        const want = Math.min(c.v0, Math.sqrt(Math.max(0, g - 2.5) * 6)); c.v += Math.max(-9 * dt, Math.min(2.6 * dt, want - c.v)); c.v = Math.max(0, c.v); if (lead && c.s > lead.s - 5) { c.s = Math.max(c.s - 6 * dt, lead.s - 5); c.v = Math.min(c.v, lead.v); } c.s += c.v * dt; lead = c;
      }
      for (const c of row) if (c.s > p.L) { c.s = Math.min(0, row.reduce((m, o) => Math.min(m, o.s), 0) - 14); c.v = 9; } row.sort((a, b) => b.s - a.s);   // 끝까지 간 차는 맨 뒤로
    }
    this.cars.forEach((c, i) => {
      const p = c.p, on = c.k <= dens && c.s > 0, f = Math.max(0, Math.min(p.S.length - 1.001, c.s / STEP)), k = Math.floor(f), t = f - k, a = p.S[k], b = p.S[k + 1] || a, dx = a[2] + (b[2] - a[2]) * t, dy = a[3] + (b[3] - a[3]) * t, l = (c.l - (p.k - 1) / 2) * 3.2, x = a[0] + (b[0] - a[0]) * t + dy * l, y = a[1] + (b[1] - a[1]) * t - dx * l, hh = p.h[k] + (p.h[k + 1] - p.h[k]) * t, z = on ? hh + (hh > .5 ? .10 : .06) : -60, h = Math.atan2(dy, dx);
      o.position.set(x, z, -y); o.rotation.set(0, h, Math.atan(((p.h[k + 1] || 0) - p.h[k]) / STEP), 'YZX'); o.updateMatrix(); this.m[c.type].setMatrixAt(c.id, o.matrix);
      carLights(this.g, i, c.type, x, y, z + .75, h, [[1.3, 1.2, 1.0], .50], [[c.v < c.v0 * .4 ? 2.2 : 1.2, .04, .02], .36]);
    }); this.m.forEach(m => m.instanceMatrix.needsUpdate = true); glowChanged(this.g);
  }
}
