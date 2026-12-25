// 척추 곡선. 쉬는 자세의 몸길이 구간 [0, LEN] 뒤에 하늘을 한 바퀴 돌아 꼬리 자리로 돌아오는 비행 구간을 이어 닫힌 곡선을 만든다.
// 용이 이 곡선을 따라 미끄러지면 어디서 출발해도 정확히 처음 자세로 돌아온다. 좌표는 블렌더와 같은 z가 위쪽.
import { Vector3 as V, CatmullRomCurve3, Quaternion, Matrix4 } from 'three';
const ss = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const SKY = [[7.5, -4.6, 12.3], [14, -10.5, 11.2], [10, -17, 8.6], [-1, -18, 8.4], [-13, -14.5, 11.5], [-19, -4, 13.5], [-14, 8, 13.8], [-1, 14.5, 11], [12, 13, 6], [18, 5, 1.5], [15.5, -3.2, -2.8], [8.5, -4.6, -5.2], [3.2, -1.8, -4.6]];
export const NS = 256;
export class Spine {
  constructor(meta) {
    const n = meta.path.length / 3, at = (a, i) => new V(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
    let len = 0; for (let i = 1; i < n; i++) len += at(meta.path, i).distanceTo(at(meta.path, i - 1));
    this.len = len; const ds = this.ds = len / (n - 1), P = [], U = [];
    for (let i = 0; i < n; i++) { P.push(at(meta.path, i)); U.push(at(meta.up, i)); }
    const T0 = P[1].clone().sub(P[0]).normalize(), T1 = P[n - 1].clone().sub(P[n - 2]).normalize(), E = P[n - 1], S = P[0];
    const pts = [E.clone().addScaledVector(T1, -2), E, E.clone().addScaledVector(T1, 2), ...SKY.map(p => new V(...p)), S.clone().addScaledVector(T0, -2), S, S.clone().addScaledVector(T0, 2)];
    const c = new CatmullRomCurve3(pts, false, 'centripetal'), k = pts.length - 1, fine = []; for (let i = 0; i <= 6000; i++) fine.push(c.getPoint((1 + (k - 2) * i / 6000) / k));
    const acc = [0]; for (let i = 1; i <= 6000; i++) acc.push(acc[i - 1] + fine[i].distanceTo(fine[i - 1]));
    const m = Math.round(acc[6000] / ds); let j = 0; for (let i = 1; i < m; i++) { const s = acc[6000] * i / m; while (acc[j + 1] < s) j++; P.push(fine[j].clone().lerp(fine[j + 1], (s - acc[j]) / (acc[j + 1] - acc[j]))); }
    const M = this.M = P.length; this.total = M * ds; const w = i => (i + M) % M, T = P.map((_, i) => P[w(i + 1)].clone().sub(P[w(i - 1)]).normalize());
    // 하늘 구간의 등 방향: 위쪽을 향하되 도는 쪽으로 기울고, 끝에서 꼬리의 등 방향으로 굴러 이어진다
    const g = [], perp = (v, t) => v.addScaledVector(t, -v.dot(t)).normalize();
    for (let i = n; i < M; i++) { const h = 24, a = P[Math.max(i - h, n - 1)], b = P[i], d = P[w(Math.min(i + h, M))], q = a.clone().add(d).sub(b.clone().multiplyScalar(2)).divideScalar((h * ds) ** 2); g.push(perp(new V(0, 0, 1).addScaledVector(q, 5 * ss(i, n, n + 60) * ss(M - i, 0, 60)), T[i])); }
    const roll = (u, t, a) => u.clone().multiplyScalar(Math.cos(a)).addScaledVector(t.clone().cross(u), Math.sin(a)), ang = (u, v, t) => Math.atan2(t.clone().cross(u).dot(v), u.dot(v));
    const a0 = ang(g[0], perp(U[n - 1].clone(), T[n]), T[n]), a1 = ang(g[g.length - 1], perp(U[0].clone(), T[M - 1]), T[M - 1]); g.forEach((u, i) => { const s = i * ds, e = (g.length - i) * ds; U.push(roll(u, T[n + i], a0 * (1 - ss(s, 0, 8)) + a1 * ss(-e, -20, 0))); });
    this.P = P; this.U = U; this.n = n; this.tmp = [0, 1, 2, 3, 4, 5, 6].map(() => new V()); this.mat = new Matrix4(); this.qa = new Quaternion();
    this.data = new Float32Array(NS * 3 * 4); this.pos = Array.from({ length: NS }, () => new V()); this.up = Array.from({ length: NS }, () => new V()); this.q = Array.from({ length: NS }, () => new Quaternion()); this.q0 = Array.from({ length: NS }, () => new Quaternion());
    this.place(0, 0, 0); this.frames(this.q0); this.rest = this.pos.map(p => p.clone()); this.rest.forEach((p, i) => p.toArray(this.data, (NS * 2 + i) * 4)); this.q0.forEach(q => q.invert());
  }
  at(A, s, o) { const x = s / this.ds, i = Math.floor(x), f = x - i, M = this.M; return o.copy(A[((i % M) + M) % M]).lerp(A[(((i + 1) % M) + M) % M], f); }
  // 곡선 위의 위치 + 물결
  place(travel, time, idle, fly = 0) {
    const [t, l] = this.tmp;
    for (let i = 0; i < NS; i++) {
      const u = i / (NS - 1), s = u * this.len + travel, p = this.at(this.P, s, this.pos[i]), up = this.at(this.U, s, this.up[i]).normalize();
      // 공간 자체가 천천히 일렁여서 가까이 있는 몸통끼리 함께 움직인다. 그래서 겹치지 않는다
      if (idle) { const x = p.x, y = p.z; p.x += idle * .42 * Math.sin(y * .30 + time * .8); p.y += idle * .85 * Math.sin(x * .34 - y * .16 - time * 1.15); p.z += idle * (.50 * Math.sin(x * .27 + time * .95) + .22 * Math.sin(time * .6)); }
      if (idle || fly) { this.at(this.P, s + .3, t); this.at(this.P, s - .3, l); t.sub(l).normalize(); l.crossVectors(up, t).normalize(); const r = ((s % this.total) + this.total) % this.total, e = fly * ss(r, this.len, this.len + 9) * ss(this.total - r, 0, 12);
        const a = (idle * .13 + e * 1.15) * Math.sin(u * 17 + time * 2.6) * (1 - .55 * ss(u, .8, 1)); p.addScaledVector(l, a); if (e) p.addScaledVector(up, e * .45 * Math.sin(u * 11 + time * 2.1 + 1)); }
    }
  }
  frames(out) {
    const [t, u, l] = this.tmp;
    for (let i = 0; i < NS; i++) { t.copy(this.pos[Math.min(i + 1, NS - 1)]).sub(this.pos[Math.max(i - 1, 0)]).normalize(); u.copy(this.up[i]).addScaledVector(t, -this.up[i].dot(t)).normalize(); l.crossVectors(u, t); out[i].setFromRotationMatrix(this.mat.makeBasis(t, l, u)); }
  }
  update(travel, time, idle, fly) {
    this.place(travel, time, idle, fly); this.frames(this.q); const D = this.data;
    for (let i = 0; i < NS; i++) { const q = this.q[i].multiply(this.q0[i]); if (i && q.dot(this.q[i - 1]) < 0) q.set(-q.x, -q.y, -q.z, -q.w); this.pos[i].toArray(D, i * 4); q.toArray(D, (NS + i) * 4); }
  }
  // 쉬는 자세의 점이 지금 어디 있는지
  carry(p, u, o) { const x = Math.min(u * (NS - 1), NS - 1), i = Math.round(x); return o.copy(p).sub(this.rest[i]).applyQuaternion(this.q[i]).add(this.pos[i]); }
}
