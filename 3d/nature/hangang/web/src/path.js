// 일정 간격으로 찍은 길. at(s)는 위치(x, y, z)와 방향(dx, dy), 기울기(g)를 준다. y만큼 옆으로 옮긴 자리는 (x + dy*y, y - dx*y)로, 진행 방향의 오른쪽이 +
// raw: 점을 그대로 쓴다(다리). 상판과 차가 같은 점을 읽어 서로 어긋나지 않는다
export class Path {
  constructor(p, step = .4, raw = false) {
    const D = [0]; for (let i = 1; i < p.length; i++) D.push(D[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.L = D.at(-1); const n = this.n = raw ? p.length : Math.max(2, Math.ceil(this.L / step) + 1); this.st = this.L / (n - 1); const q = this.q = new Float32Array(n * 3), S = this.S = new Float32Array(n), N = this.N = new Float32Array(n * 2); let j = 1;
    for (let i = 0; i < n; i++) { if (raw) { q.set(p[i], i * 3); S[i] = D[i]; continue; } const s = S[i] = i * this.st; while (j < D.length - 1 && D[j] < s) j++; const t = Math.min(1, Math.max(0, (s - D[j - 1]) / (D[j] - D[j - 1] || 1))); for (let k = 0; k < 3; k++) { const a = p[j - 1][k] ?? 0; q[i * 3 + k] = a + ((p[j][k] ?? 0) - a) * t; } }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, x = q[b] - q[a], y = q[b + 1] - q[a + 1], l = Math.hypot(x, y) || 1; N[i * 2] = x / l; N[i * 2 + 1] = y / l; }
  }
  at(s, o) {
    const { q, S, N, n } = this; s = Math.max(0, Math.min(this.L * .999999, s)); let i = Math.min(n - 2, Math.floor(s / this.st)); while (i > 0 && S[i] > s) i--; while (i < n - 2 && S[i + 1] < s) i++;
    const h = S[i + 1] - S[i] || 1, t = (s - S[i]) / h, a = i * 3, b = i * 2; o.x = q[a] + (q[a + 3] - q[a]) * t; o.y = q[a + 1] + (q[a + 4] - q[a + 1]) * t; o.z = q[a + 2] + (q[a + 5] - q[a + 2]) * t; o.g = (q[a + 5] - q[a + 2]) / h; o.dx = N[b] + (N[b + 2] - N[b]) * t; o.dy = N[b + 1] + (N[b + 3] - N[b + 1]) * t; return o;
  }
}
