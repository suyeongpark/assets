import * as THREE from 'three';
// 시각에 따른 하늘과 빛. x는 다리 축(북동쪽 38도), -z는 광안리 해변 쪽(북서). 해는 부산 위도(35.1도)의 춘분 궤도를 따른다.
const la = 35.1 * Math.PI / 180, V = a => new THREE.Vector3(...a), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const AX = 38.2 * Math.PI / 180, SA = Math.sin(AX), CA = Math.cos(AX); // 다리 축의 방위각
// 해 고도[도], 지평선, 천정, 해 주변, 햇빛 색, 햇빛 세기
const K = [
  [-60, [.026, .031, .056], [.003, .005, .016], [0, 0, 0], [0, 0, 0], 0], [-14, [.034, .038, .070], [.004, .007, .022], [.02, .01, .02], [0, 0, 0], 0], [-7, [.17, .12, .17], [.012, .024, .080], [.40, .14, .08], [0, 0, 0], 0],
  [-1.5, [.62, .33, .24], [.050, .085, .21], [1.5, .52, .16], [1, .30, .10], .1], [3, [.80, .50, .34], [.10, .17, .35], [1.9, .85, .34], [1, .45, .18], 2], [12, [.50, .55, .60], [.085, .20, .46], [1.2, .92, .62], [1, .76, .50], 3.6], [53, [.34, .52, .74], [.050, .165, .46], [.62, .62, .58], [1, .94, .85], 4.4]
].map(k => [k[0], V(k[1]), V(k[2]), V(k[3]), V(k[4]), k[5]]);
export const S = { sun: new THREE.Vector3(), hor: new THREE.Vector3(), zen: new THREE.Vector3(), glow: new THREE.Vector3(), col: new THREE.Vector3(), power: 0, night: 0, lamp: 0, city: 0, elev: 0 };
export function setHour(h) {
  const t = 2 * Math.PI * (h - 6) / 24; const E = Math.cos(t), N = -Math.sin(t) * Math.sin(la); S.sun.set(E * SA + N * CA, Math.sin(t) * Math.cos(la), E * CA - N * SA);
  const e = S.elev = Math.asin(S.sun.y) * 180 / Math.PI; let i = 0; while (i < K.length - 2 && e > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], u = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0])));
  ['hor', 'zen', 'glow', 'col'].forEach((n, k) => S[n].lerpVectors(a[k + 1], b[k + 1], u)); S.power = (a[5] + (b[5] - a[5]) * u) * ss(-1.5, 1.5, e);
  S.night = ss(-5, -13, e); S.lamp = ss(1.5, -3.5, e); S.city = ss(3, -7, e); return S;
}
export function phase(h) { const e = S.elev, am = h < 12; return e > 12 ? '낮' : e > -1 ? (am ? '아침 해' : '노을') : e > -13 ? (am ? '새벽' : '해 질 녘') : '밤'; }
