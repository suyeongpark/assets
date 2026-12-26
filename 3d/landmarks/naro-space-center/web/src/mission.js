import * as THREE from 'three';
import { RE } from './data.js';
import { axes } from './globe.js';
// 발사의 차례와 시각, 나는 길. T는 발사 시각을 0으로 한 초이고, 모든 움직임을 T의 함수로 정해서 막대로 앞뒤로 움직일 수 있다.
// 단 분리, 페어링 분리, 위성 분리의 시각과 고도는 발표된 값이다. 그 사이의 고도와 거리는 이은 값(추정)이다
const H = 3600, DAY = 86400;
export const MISSIONS = {
  '3차': { t0: 18.4, date: '2023년 5월 25일 18시 24분', sep1: 125, fair: 234, sep2: 272, orbit: 763, sat: 783, cubes: [803, 923, 7], end: 1138, alt: [66, 205, 258, 550], name: '차세대소형위성 2호', season: '봄', guess: '3단 정지와 고도 일부' },
  '4차': { t0: 1 + 13 / 60, date: '2025년 11월 27일 01시 13분', sep1: 122.3, fair: 230.2, sep2: 263.1, orbit: 741.2, sat: 790.9, cubes: [813.6, 914.4, 12], end: 1105, alt: [65.7, 211.1, 263, 600.5], name: '차세대중형위성 3호', season: '늦가을' },
  '5차': { t0: 12 + 25 / 60, date: '2026년 10월 7일 12시 25분', sep1: 121, fair: 233, sep2: 268, orbit: 745.5, sat: 810, cubes: [810, 1180, 12], swarm: 5, end: 1284, alt: [66.8, 212, 266, 575.4], name: '초소형군집위성', season: '초가을' }
};
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 단조 3차 보간: 값과 기울기
function curve(P) {
  const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0])); m[0] = P[0][2] ?? d[0]; m[n - 1] = P[n - 1][2] ?? d[n - 2]; for (let i = 1; i < n - 1; i++) { const h0 = P[i][0] - P[i - 1][0], h1 = P[i + 1][0] - P[i][0]; m[i] = P[i][2] ?? (d[i - 1] * d[i] <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i])); }
  return x => { if (x <= P[0][0]) return [P[0][1] + (x - P[0][0]) * m[0], m[0]]; if (x >= P[n - 1][0]) return [P[n - 1][1] + (x - P[n - 1][0]) * m[n - 1], m[n - 1]]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], u = (x - P[i][0]) / h, a = P[i][1], b = P[i + 1][1], p = m[i] * h, q = m[i + 1] * h; return [a * (1 + 2 * u) * (1 - u) ** 2 + p * u * (1 - u) ** 2 + b * u * u * (3 - 2 * u) + q * u * u * (u - 1), ((6 * u * u - 6 * u) * (a - b) + p * (1 - 4 * u + 3 * u * u) + q * (3 * u * u - 2 * u)) / h]; };
}
const LA = 34.43177 * Math.PI / 180, LO = 127.53439 * Math.PI / 180, AZ = 170 * Math.PI / 180;
export class Mission {
  constructor(id) {
    Object.assign(this, MISSIONS[id], { id }); const M = this, [a1, a2, a3, a4] = M.alt, k1 = a1 / 65.7, back = (9 - M.t0) * H - 2 * DAY; this.roll = [back, back + 1.7 * H]; this.lift = [back + 2.2 * H, back + 4.6 * H]; this.fuel = [-4 * H, -1.1 * H]; this.leave = [-1.6 * H, -3720]; this.armsIn = [back + 4.9 * H, back + 5.8 * H]; this.armsOut = [-2.2 * H, -1.7 * H];
    this.up = curve([[10, .26, .054], [15, .62], [20, 1.16], [30, 2.9], [40, 5.6], [50, 9.2 * (1 + (k1 - 1) * .3)], [60, 14], [70, 20], [80, 27], [90, 35.3], [100, 44.3], [M.sep1, a1], [M.fair, a2], [M.sep2, a3], [400, a3 + (a4 - a3) * .47], [560, a3 + (a4 - a3) * .82], [M.orbit, a4, 0.02], [M.orbit + 60, a4 + .8, 0], [3000, a4 + 1, 0]]);
    this.down = curve([[0, 0, 0], [14, 0, 0], [20, .015], [30, .15], [40, .7], [60, 4], [80, 12], [100, 27], [M.sep1, 50], [M.fair, 290], [M.sep2, 395], [400, 980], [600, 2010], [M.orbit, 3000, 6.91], [3000, 3000 + (3000 - M.orbit) * 6.91, 6.91]]);
    // 영상의 차례 [이름, 시작 T, 끝 T, 걸리는 시간(초), 단추]. 사건 둘레는 실제 빠르기, 그 사이는 빠르게
    const S = [['조립동에서 나온다', this.roll[0] - 240, this.roll[0] + 900, 14, '이송'], ['발사대로 옮긴다', this.roll[0] + 900, this.roll[1], 30], ['발사대에 자리를 잡는다', this.roll[1], this.lift[0], 3], ['로켓을 세운다', this.lift[0], this.lift[1], 18, '기립'], ['작업 발판과 엄빌리컬을 잇는다', this.lift[1], this.armsIn[1], 7], ['발사를 기다린다', this.armsIn[1], this.fuel[0] - 600, 9], ['연료와 산화제를 넣는다', this.fuel[0] - 600, this.armsOut[1], 11, '주입'], ['작업 발판과 기립 장치를 물린다', this.armsOut[1], this.leave[1] + 60, 11], ['발사 자동 운용', this.leave[1] + 60, -20, 7], ['초읽기', -20, 0, 20, '점화'], ['이륙', 0, 34, 34, '이륙'], ['1단으로 오른다', 34, M.sep1 - 5, 20], ['1단 분리, 2단 점화', M.sep1 - 5, M.sep1 + 11, 16, '1단 분리'], ['2단으로 오른다', M.sep1 + 11, M.fair - 4, 9], ['페어링 분리', M.fair - 4, M.fair + 9, 13, '페어링'], ['2단으로 오른다', M.fair + 9, M.sep2 - 5, 4], ['2단 분리, 3단 점화', M.sep2 - 5, M.sep2 + 11, 16, '2단 분리'], ['3단으로 오른다', M.sep2 + 11, M.orbit - 3, 15], ['3단 정지, 목표 궤도', M.orbit - 3, M.orbit + 6, 8, '목표 궤도'], ['자세를 잡는다', M.orbit + 6, M.sat - 5, 4], [M.swarm ? '위성을 하나씩 내보낸다' : M.name + ' 분리', M.sat - 5, M.sat + 18, 20, '위성'], ['작은 위성을 하나씩 내보낸다', M.sat + 18, M.cubes[1] + 8, 18], ['비행을 마친다', M.cubes[1] + 8, M.end, 6]];
    let p = 0; this.segs = S.map(([name, a, b, len, key]) => { const s = { name, a, b, p0: p, p1: p + len, key }; p += len; return s; }); this.long = p;
  }
  seg(p) { return this.segs.find(s => p < s.p1) ?? this.segs[this.segs.length - 1]; }
  T(p) { const s = this.seg(p), u = clamp((p - s.p0) / (s.p1 - s.p0), 0, 1); return s.a + (s.b - s.a) * u; }
  at(T) { const s = this.segs.find(s => T < s.b) ?? this.segs[this.segs.length - 1]; return s.p0 + (s.p1 - s.p0) * clamp((T - s.a) / (s.b - s.a), 0, 1); }
  step(key) { const s = this.segs.find(s => s.key === key); return s.p0 + { 점화: 8, 이륙: -1.2, 위성: 2 }[key] || s.p0; }
  hour(T) { return ((this.t0 + T / H) % 24 + 24) % 24; }
  // 고도[m], 지나온 거리[m], 빠르기[m/s], 위를 향한 각
  fly(T) {
    if (T <= 0) return { alt: 0, dist: 0, v: 0, vh: 0, vu: 0, pitch: Math.PI / 2 }; let alt, vu; if (T < 10) { alt = 2.45 * T * T * (1 + .0061 * T); vu = 4.9 * T + .0448 * T * T; } else { const [a, b] = this.up(T); alt = a * 1000; vu = b * 1000; }
    const [d, dv] = this.down(T), dist = d * 1000, vh = dv * 1000 * (1 + alt / RE); let pitch = Math.atan2(vu, vh * (T < 40 ? ss(12, 40, T) : 1)); if (T > this.sep2) pitch = Math.max(0, pitch * .82 - .01); if (T > this.orbit) pitch = 0; return { alt, dist, v: Math.hypot(vu, vh), vh, vu, pitch };
  }
  // 엔진마다 밀어내는 정도(0~1)
  burn(T) { return [ss(-3.6, -1.2, T) * (1 - ss(this.sep1 - 2.4, this.sep1 - .9, T)), T > this.sep1 ? ss(this.sep1 + 1.6, this.sep1 + 3.2, T) * (1 - ss(this.sep2 - 2.6, this.sep2 - 1.2, T)) : 0, T > this.sep2 ? ss(this.sep2 + 2, this.sep2 + 3.4, T) * (1 - ss(this.orbit - .6, this.orbit + .3, T)) : 0]; }
  // 탱크에 남은 정도
  fill(T) { const f = this.fuel, load = [ss(f[0], f[0] + (f[1] - f[0]) * .45, T), ss(f[0] + (f[1] - f[0]) * .3, f[1], T)]; const left = [clamp(1 - (T + 2) / (this.sep1), .03, 1), clamp(1 - (T - this.sep1 - 2) / (this.sep2 - this.sep1 - 3), .03, 1), clamp(1 - (T - this.sep2 - 2) / (this.orbit - this.sep2), .04, 1)]; return left.map(v => [v * load[0], v * load[1]]); }
  frost(T) { const f = this.fuel; return ss(f[0] + (f[1] - f[0]) * .35, f[1], T) * (1 - ss(70, 170, T)); }
  // 지구 위의 자리: 위도, 경도, 나아가는 방위
  geo(dist) { const a = dist / RE, la = Math.asin(Math.sin(LA) * Math.cos(a) + Math.cos(LA) * Math.sin(a) * Math.cos(AZ)), lo = LO + Math.atan2(Math.sin(AZ) * Math.sin(a) * Math.cos(LA), Math.cos(a) - Math.sin(LA) * Math.sin(la)); const az = Math.atan2(Math.sin(AZ) * Math.cos(LA), Math.cos(a) * Math.cos(LA) * Math.cos(AZ) - Math.sin(LA) * Math.sin(a)); return { la, lo, az }; }
}
export const PAD = { la: LA, lo: LO, az: AZ };
// 발사대에서 본 방향을 (la, lo) 자리의 방향으로 바꾸는 회전
const A0 = axes(new THREE.Matrix3(), LA, LO), A1 = new THREE.Matrix3();
export const swing = (out, la, lo) => out.multiplyMatrices(axes(A1, la, lo).transpose(), A0);
export { ss, clamp };
