import { SEC, FACS, height } from './data.js';
import { $ } from '../../../../shared/ui.js';
import { say } from '../../../../shared/locale.js';
// 성곽 한 바퀴: 팔달문 서쪽에서 시작해 시계 방향으로 서장대, 화서문, 장안문, 화홍문, 창룡문, 봉돈을 지나 팔달문으로 돌아온다
//   walk: 성벽 윗길 안쪽을 걷는 눈높이   fly: 벽 바깥 위를 나는 드론   둘은 같은 번호가 같은 자리다
const F = n => FACS.find(f => f.n === n).p, smooth = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, bump = (s, a, b, m) => smooth(a - m, a, s) * (1 - smooth(b, b + m, s));
// 길을 막는 시설은 안쪽으로 비켜 간다. [구간, 시작, 끝, 비키는 폭]
const DODGE = [[3, 9, 48, 14], [3, 728, 758, 14.5], [1, 8, 22, 1.2], [4, 802, 828, 2.4], [3, 938, 950, 6], [4, 0, 8, 6]], CUT = [[0, 1668, 1717], [4, 1171, 1217]], raw = [];      // CUT: 서북각루와 동남각루가 선 모서리는 안쪽으로 가로지른다
const push = (x, y, z, mx, my, out, up, k, s) => { const l = Math.hypot(mx, my) || 1; raw.push([x, y, z, x + mx / l * out, y + my / l * out, z + up, k, s]); };
SEC.forEach((P, k) => {
  for (const p of P) { const l = Math.hypot(p.mx, p.my), d = 3 + DODGE.reduce((a, [c, s0, s1, w]) => c === k ? a + w * bump(p.s, s0, s1, 9) : a, 0), x = p.x - p.mx / l * d, y = p.y - p.my / l * d; push(x, y, Math.max(d > 9 ? -99 : p.z, height(x, y)) + 1.65, p.mx, p.my, 17, 11 + 5 * Math.sin(p.s * .006) + (k ? 0 : 4 * bump(p.s, 650, 735, 40)), k, p.s); }
  for (const [c, s0, s1] of CUT) if (c === k) { const I = raw.map((_, i) => i).filter(i => raw[i][6] === k && raw[i][7] > s0 && raw[i][7] < s1), A = raw[I[0] - 1], B = raw[I.at(-1) + 1]; I.forEach((i, j) => { const t = (j + 1) / (I.length + 1); for (const o of [0, 1, 2]) raw[i][o] = A[o] + (B[o] - A[o]) * t; }); }
  // 문과 다리에서 다음 구간으로: 안쪽으로 돌아 지난다. [시설, 비키는 방향, 거리, 떠오르는 높이]
  const a = P.at(-1), b = SEC[(k + 1) % SEC.length][0], [n, dx, dy, up] = [['화서문', 13, 0, 0], ['장안문', 9.5, -14, .5], ['화홍문', 0, -8, 0], ['창룡문', -18, 0, 0], ['남수문', 0, 7.4, 0], ['', 0, 0, 22]][k], c = n ? F(n) : [(a.x + b.x) / 2, (a.y + b.y) / 2], N = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2.2) + 3;
  for (let i = 1; i < N; i++) { const t = i / N, w = Math.sin(t * Math.PI) ** (/수문|화홍|창룡/.test(n) ? .4 : .7), lx = a.x + (b.x - a.x) * t, ly = a.y + (b.y - a.y) * t, x = lx + (c[0] + dx - (a.x + b.x) / 2) * w, y = ly + (c[1] + dy - (a.y + b.y) / 2) * w; push(x, y, a.z + (b.z - a.z) * t + 1.65 + up * w, a.mx + (b.mx - a.mx) * t, a.my + (b.my - a.my) * t, 17 + 14 * w, 13 + 6 * w, k, a.s); }
});
// 거리 2m마다 고르게 다시 찍고 부드럽게 고른다
const path = (o, win) => { const n = raw.length, w = 40, q = raw.map((_, i) => { let x = 0, y = 0, z = 0, t = 0; for (let j = -w; j <= w; j++) { const e = Math.exp(-j * j / win), p = raw[(i + j + n) % n]; x += p[o] * e; y += p[o + 1] * e; z += p[o + 2] * e; t += e; } return [x / t, y / t, z / t]; }); return q; };
const WALK = path(0, 3), FLY = path(3, 160), N = raw.length, mix = (P, u) => { u = ((u % N) + N) % N; const i = u | 0, a = P[i], b = P[(i + 1) % N], t = u - i; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const walkAt = u => mix(WALK, u), flyAt = u => mix(FLY, u);
// 빠르기 v[m/s]로 dt초 나아간 번호
export const ahead = (at, u, d) => { const a = at(u), b = at(u + 1); return u + d / Math.max(.6, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); };
export const offWalk = (x, y, d) => WALK.every(p => Math.abs(p[0] - x) > d || Math.hypot(p[0] - x, p[1] - y) > d);
export const nearest = (x, y) => { let b = 0, d = 1e9; WALK.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; b = i; } }); return b; };

// ── 지도: 점을 누르면 그곳으로 간다
const el = (n, a, box) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); box.append(e); return e; };
export const PLACES = FACS.filter(f => !/^옹성|치$|포루|적대|암문|노대/.test(f.n));
const LABEL = { 팔달문: [0, 100], 장안문: [0, -50], 창룡문: [-60, 100], 화서문: [-20, -50], 서장대: [60, 105], 방화수류정: [50, -60] };
export function buildMap(onPick) {
  const m = $('#map'); el('rect', { x: -700, y: -640, width: 1880, height: 1880, fill: 'transparent' }, m); SEC.forEach(P => el('polyline', { points: P.filter((_, i) => i % 3 === 0 || i === P.length - 1).map(p => `${p.x.toFixed(0)},${(-p.y).toFixed(0)}`).join(' '), fill: 'none', stroke: '#e8c48a', 'stroke-width': 17, 'stroke-linejoin': 'round' }, m));
  const me = el('path', { d: 'M0,-58 L36,40 L0,20 L-36,40 Z', fill: '#ff6a3c', stroke: '#12151c', 'stroke-width': 8 }, m);
  for (const f of PLACES) { const c = el('circle', { cx: f.p[0], cy: -f.p[1], r: 27, fill: f.k > 0 ? '#ffe2b0' : '#b3a184', stroke: '#12151c', 'stroke-width': 8 }, m); say(el('title', {}, c), 'place.' + f.n); c.onclick = () => onPick(f); }
  for (const n in LABEL) { const p = F(n); say(el('text', { x: p[0] + LABEL[n][0], y: -p[1] + LABEL[n][1], 'text-anchor': 'middle' }, m), 'map.' + n); }
  let was = ''; const NAMED = FACS.filter(f => f.n !== '옹성'); return (x, y, a, far) => { const cx = Math.max(-660, Math.min(1140, x)), cy = Math.max(-600, Math.min(1200, -y)); me.setAttribute('transform', `translate(${cx.toFixed(0)} ${cy.toFixed(0)}) rotate(${(a * 57.3).toFixed(0)})`); let b = null, d = 95; for (const f of far ? [] : NAMED) { const e = Math.hypot(f.p[0] - x, f.p[1] - y) - Math.max(...f.h); if (e < d) { d = e; b = f; } } const t = b ? b.n : ''; if (t !== was) say($('#place'), (was = t) && 'place.' + t); };
}
