import * as THREE from 'three';
// 시각과 계절에 따른 해, 별하늘, 빛. x 동쪽, -z 북쪽. 경주(북위 35.83도, 동경 129.22도)의 한국 표준시 기준.
const RAD = Math.PI / 180, la = 35.83 * RAD, LON = 129.22, V = a => new THREE.Vector3(...a), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const DATES = { 봄: [2026, 4, 12], 여름: [2026, 6, 3], 가을: [2026, 10, 18], 겨울: [2027, 1, 12] };
// 해 고도[도], 지평선, 천정, 해 주변, 햇빛 색, 햇빛 세기
const K = [
  [-60, [.030, .034, .052], [.0035, .006, .018], [0, 0, 0], [0, 0, 0], 0], [-16, [.036, .040, .066], [.004, .007, .022], [.02, .01, .02], [0, 0, 0], 0], [-7, [.17, .12, .17], [.012, .024, .080], [.40, .14, .08], [0, 0, 0], 0],
  [-1.5, [.62, .33, .24], [.050, .085, .21], [1.5, .52, .16], [1, .30, .10], .1], [3, [.80, .50, .34], [.10, .17, .35], [1.9, .85, .34], [1, .45, .18], 2], [12, [.60, .62, .62], [.10, .23, .50], [1.2, .92, .62], [1, .76, .50], 3.6], [53, [.50, .66, .82], [.075, .21, .52], [.7, .7, .66], [1, .94, .85], 4.4]
].map(k => [k[0], V(k[1]), V(k[2]), V(k[3]), V(k[4]), k[5]]);
export const S = { sun: new THREE.Vector3(), hor: new THREE.Vector3(), zen: new THREE.Vector3(), glow: new THREE.Vector3(), col: new THREE.Vector3(), power: 0, night: 0, lamp: 0, spot: 0, city: 0, elev: 0, eq: new THREE.Matrix3() };
export const eqDir = (ra, de) => new THREE.Vector3(Math.cos(de * RAD) * Math.cos(ra * RAD), Math.cos(de * RAD) * Math.sin(ra * RAD), Math.sin(de * RAD));
// 적도 좌표(J2000) -> 화면 좌표. 항성시로 하늘 전체를 돌린다.
function sky(h, date) {
  const [y, m, d] = DATES[date], n = Date.UTC(y, m - 1, d) / 864e5 - 10957.5 + (h - 9) / 24, th = (280.46061837 + 360.98564736629 * n + LON) * RAD, c = Math.cos(th), s = Math.sin(th), sp = Math.sin(la), cp = Math.cos(la);
  S.eq.set(-s, c, 0, cp * c, cp * s, sp, sp * c, sp * s, -cp);
  const g = (357.529 + .98560028 * n) * RAD, L = (280.459 + .98564736 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD; S.sun.set(Math.cos(L), Math.cos(e) * Math.sin(L), Math.sin(e) * Math.sin(L)).applyMatrix3(S.eq);
}
export const elevation = (h, date) => { sky(h, date); return Math.asin(S.sun.y) / RAD; };
export function setHour(h, date) {
  sky(h, date); const e = S.elev = Math.asin(S.sun.y) / RAD; let i = 0; while (i < K.length - 2 && e > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], u = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0])));
  ['hor', 'zen', 'glow', 'col'].forEach((n, k) => S[n].lerpVectors(a[k + 1], b[k + 1], u)); S.power = (a[5] + (b[5] - a[5]) * u) * ss(0, 2.5, e); S.spot = ss(0, -4.5, e);
  S.night = ss(-6, -14, e); S.lamp = ss(1.5, -3.5, e); S.city = ss(3, -7, e); return S;
}
export function phase(h) { const e = S.elev, am = h < 12.4; return e > 12 ? '낮' : e > -1 ? (am ? '아침 해' : '노을') : e > -13 ? (am ? '새벽' : '해 질 녘') : '밤'; }
