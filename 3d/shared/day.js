import * as THREE from 'three';
// 시각에 따른 해의 자리와 하늘빛. 페이지마다 web/src/day.js에서 자리와 색을 정해 makeDay로 만든다.
const RAD = Math.PI / 180, V = a => new THREE.Vector3(...a), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 해 고도[도], 지평선, 천정, 해 주변, 햇빛 색, 햇빛 세기
export const KEYS = [
  [-60, [.026, .031, .056], [.003, .005, .016], [0, 0, 0], [0, 0, 0], 0], [-14, [.034, .038, .070], [.004, .007, .022], [.02, .01, .02], [0, 0, 0], 0], [-7, [.17, .12, .17], [.012, .024, .080], [.40, .14, .08], [0, 0, 0], 0],
  [-1.5, [.62, .33, .24], [.050, .085, .21], [1.5, .52, .16], [1, .30, .10], .1], [3, [.80, .50, .34], [.10, .17, .35], [1.9, .85, .34], [1, .45, .18], 2], [12, [.60, .62, .62], [.10, .23, .50], [1.2, .92, .62], [1, .76, .50], 3.6], [53, [.50, .66, .82], [.075, .21, .52], [.7, .7, .66], [1, .94, .85], 4.4]
];
// 해돋이와 해넘이를 더 잘게 나눈 자연 페이지의 하늘빛. 앞의 네 줄(밤과 새벽)은 다른 페이지도 이어 쓴다
export const DAWN = [
  [-60, [.030, .036, .056], [.0036, .0062, .019], [0, 0, 0], [0, 0, 0], 0], [-17, [.036, .042, .068], [.0042, .0075, .024], [.02, .01, .02], [0, 0, 0], 0], [-11, [.085, .070, .105], [.008, .016, .052], [.30, .085, .035], [0, 0, 0], 0], [-6, [.20, .125, .165], [.018, .038, .115], [.82, .20, .055], [0, 0, 0], 0],
  [-2, [.36, .20, .19], [.036, .070, .185], [1.25, .36, .085], [1, .30, .10], .1], [.8, [.44, .26, .21], [.052, .098, .235], [1.45, .47, .11], [1, .36, .11], 1.2], [4, [.55, .40, .32], [.078, .150, .33], [1.45, .68, .24], [1, .50, .22], 2.5], [12, [.58, .60, .62], [.095, .22, .49], [1.2, .92, .62], [1, .77, .52], 3.7], [50, [.44, .60, .80], [.055, .175, .48], [.7, .7, .66], [1, .94, .85], 4.4]
];
// 지금 해의 고도[도]. 화풍(style.js)이 색을 정할 때 본다. 시각이 없는 페이지에서는 NaN으로 남는다
export const SKY = { elev: NaN };
// S.low: 해가 낮은 정도. makeDay의 more에 넣는다
export const lowSun = (S, e, ss) => { S.low = ss(16, 3, e) * ss(-13, -5, e); };

// 춘분 궤도: 6시에 뜨고 18시에 진다. turn은 (동, 북)을 화면의 (x, z)로 바꾼다
export const equinox = (lat, turn = (e, n) => [e, -n]) => (S, h) => { const t = 2 * Math.PI * (h - 6) / 24, la = lat * Math.PI / 180, [x, z] = turn(Math.cos(t), -Math.sin(t) * Math.sin(la)); S.sun.set(x, Math.sin(t) * Math.cos(la), z); };
// 실제 날짜의 해와 별하늘(한국 표준시). S.eq: 적도 좌표(J2000) -> 화면 좌표. 항성시로 하늘 전체를 돌린다. refract: 지평선 근처의 대기 굴절 약 0.5도
export const almanac = ({ lat, lon, dates, refract = false }) => (S, h, date) => {
  const la = lat * RAD, [y, m, d] = dates[date], n = Date.UTC(y, m - 1, d) / 864e5 - 10957.5 + (h - 9) / 24, th = (280.46061837 + 360.98564736629 * n + lon) * RAD, c = Math.cos(th), s = Math.sin(th), sp = Math.sin(la), cp = Math.cos(la);
  S.eq.set(-s, c, 0, cp * c, cp * s, sp, sp * c, sp * s, -cp);
  const g = (357.529 + .98560028 * n) * RAD, L = (280.459 + .98564736 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD; S.sun.set(Math.cos(L), Math.cos(e) * Math.sin(L), Math.sin(e) * Math.sin(L)).applyMatrix3(S.eq);
  if (refract) { S.sun.y += .0085 * Math.exp(-Math.max(0, S.sun.y) * 22); S.sun.normalize(); }
};
export const eqDir = (ra, de) => new THREE.Vector3(Math.cos(de * RAD) * Math.cos(ra * RAD), Math.cos(de * RAD) * Math.sin(ra * RAD), Math.sin(de * RAD));

// sun(S, 시각, 날짜): 해의 자리   power, night, lamp, city: 해 고도[도]의 이 구간에서 0 -> 1로 바뀐다   more(S, 고도, ss): 페이지만의 값   names: 때의 이름과 경계
export function makeDay({ sun, keys = KEYS, power = [-1.5, 1.5], night = [-5, -13], lamp = [1.5, -3.5], city = [3, -7], more, names = {} }) {
  const K = keys.map(k => [k[0], V(k[1]), V(k[2]), V(k[3]), V(k[4]), k[5]]), N = { noon: 12, high: 12, low: -1, dark: -13, rise: '아침 해', set: '노을', ...names };
  const S = { sun: new THREE.Vector3(), hor: new THREE.Vector3(), zen: new THREE.Vector3(), glow: new THREE.Vector3(), col: new THREE.Vector3(), power: 0, night: 0, lamp: 0, city: 0, elev: 0, eq: new THREE.Matrix3() };
  const elevation = (h, date) => { sun(S, h, date); return Math.asin(S.sun.y) * 180 / Math.PI; };
  function setHour(h, date) {
    const e = SKY.elev = S.elev = elevation(h, date); let i = 0; while (i < K.length - 2 && e > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], u = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0])));
    ['hor', 'zen', 'glow', 'col'].forEach((n, k) => S[n].lerpVectors(a[k + 1], b[k + 1], u)); S.power = (a[5] + (b[5] - a[5]) * u) * ss(...power, e);
    S.night = ss(...night, e); S.lamp = ss(...lamp, e); S.city = ss(...city, e); more?.(S, e, ss); return S;
  }
  const phase = h => { const e = S.elev, am = h < N.noon; return e > N.high ? '낮' : e > N.low ? (am ? N.rise : N.set) : e > N.dark ? (am ? '새벽' : '해 질 녘') : '밤'; };
  // 해가 고도 el[도]를 지나는 시각. dir: 1 아침, -1 저녁
  const hourAt = (date, el = 0, dir = 1) => { let [a, b] = dir > 0 ? [3, 10] : [14, 21]; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; elevation(m, date) * dir < el * dir ? a = m : b = m; } return a; };
  return { S, setHour, phase, elevation, hourAt };
}
