import * as THREE from 'three';
// 시각과 계절에 따른 해, 별하늘, 빛. x 동쪽, -z 북쪽. 성산일출봉(북위 33.4585도, 동경 126.9415도)의 한국 표준시 기준.
const RAD = Math.PI / 180, la = 33.4585 * RAD, LON = 126.9415, V = a => new THREE.Vector3(...a), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const DATES = { 봄: [2027, 4, 5], 여름: [2027, 7, 15], 가을: [2027, 10, 25], 겨울: [2027, 1, 12] };
// 해 고도[도], 지평선, 천정, 해 주변, 햇빛 색, 햇빛 세기
const K = [
  [-60, [.030, .036, .056], [.0036, .0062, .019], [0, 0, 0], [0, 0, 0], 0], [-17, [.036, .042, .068], [.0042, .0075, .024], [.02, .01, .02], [0, 0, 0], 0], [-11, [.085, .070, .105], [.008, .016, .052], [.30, .085, .035], [0, 0, 0], 0], [-6, [.20, .125, .165], [.018, .038, .115], [.82, .20, .055], [0, 0, 0], 0],
  [-2, [.36, .20, .19], [.036, .070, .185], [1.25, .36, .085], [1, .30, .10], .1], [.8, [.44, .26, .21], [.052, .098, .235], [1.45, .47, .11], [1, .36, .11], 1.2], [4, [.55, .40, .32], [.078, .150, .33], [1.45, .68, .24], [1, .50, .22], 2.5], [12, [.58, .60, .62], [.095, .22, .49], [1.2, .92, .62], [1, .77, .52], 3.7], [50, [.44, .60, .80], [.055, .175, .48], [.7, .7, .66], [1, .94, .85], 4.4]
].map(k => [k[0], V(k[1]), V(k[2]), V(k[3]), V(k[4]), k[5]]);
export const S = { sun: new THREE.Vector3(), hor: new THREE.Vector3(), zen: new THREE.Vector3(), glow: new THREE.Vector3(), col: new THREE.Vector3(), power: 0, night: 0, lamp: 0, city: 0, low: 0, elev: 0, eq: new THREE.Matrix3() };
export const eqDir = (ra, de) => new THREE.Vector3(Math.cos(de * RAD) * Math.cos(ra * RAD), Math.cos(de * RAD) * Math.sin(ra * RAD), Math.sin(de * RAD));
// 적도 좌표(J2000) -> 화면 좌표. 항성시로 하늘 전체를 돌린다.
function sky(h, date) {
  const [y, m, d] = DATES[date], n = Date.UTC(y, m - 1, d) / 864e5 - 10957.5 + (h - 9) / 24, th = (280.46061837 + 360.98564736629 * n + LON) * RAD, c = Math.cos(th), s = Math.sin(th), sp = Math.sin(la), cp = Math.cos(la);
  S.eq.set(-s, c, 0, cp * c, cp * s, sp, sp * c, sp * s, -cp);
  const g = (357.529 + .98560028 * n) * RAD, L = (280.459 + .98564736 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD; S.sun.set(Math.cos(L), Math.cos(e) * Math.sin(L), Math.sin(e) * Math.sin(L)).applyMatrix3(S.eq);
  S.sun.y += .0085 * Math.exp(-Math.max(0, S.sun.y) * 22); S.sun.normalize();       // 지평선 근처의 대기 굴절 약 0.5도
}
export const elevation = (h, date) => { sky(h, date); return Math.asin(S.sun.y) / RAD; };
export const sunriseHour = (date, el = 0) => { let a = 3, b = 10; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; elevation(m, date) < el ? a = m : b = m; } return a; };
export const azimuth = (h, date) => { sky(h, date); return Math.atan2(S.sun.x, -S.sun.z) / RAD; };
export function setHour(h, date) {
  sky(h, date); const e = S.elev = Math.asin(S.sun.y) / RAD; let i = 0; while (i < K.length - 2 && e > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], u = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0])));
  ['hor', 'zen', 'glow', 'col'].forEach((n, k) => S[n].lerpVectors(a[k + 1], b[k + 1], u)); S.power = (a[5] + (b[5] - a[5]) * u) * ss(-.35, .9, e);
  S.night = ss(-6, -14, e); S.lamp = ss(1., -3.5, e); S.city = ss(3, -7, e); S.low = ss(16, 3, e) * ss(-13, -5, e); return S;
}
export function phase(h) { const e = S.elev, am = h < 12.4; return e > 14 ? '낮' : e > -.6 ? (am ? '해돋이' : '해넘이') : e > -13 ? (am ? '새벽' : '해 질 녘') : '밤'; }
