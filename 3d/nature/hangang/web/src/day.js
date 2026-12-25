import * as THREE from 'three';
// 시각에 따른 하늘과 빛. x는 동쪽, -z는 북쪽. 해는 서울(북위 37.5도)의 6월 하순 궤도를 한국 표준시로 따른다.
// 이 무렵 해는 서쪽에서 북쪽으로 30도쯤 치우친 곳, 방화·행주 쪽 물길 끝으로 진다.
const la = 37.54 * Math.PI / 180, de = 23.2 * Math.PI / 180, V = a => new THREE.Vector3(...a), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 해 고도[도], 지평선, 천정, 해 주변, 햇빛 색, 햇빛 세기
const K = [
  [-60, [.030, .036, .066], [.004, .007, .021], [0, 0, 0], [0, 0, 0], 0], [-12.5, [.040, .046, .084], [.006, .010, .030], [.02, .01, .02], [0, 0, 0], 0], [-7, [.17, .12, .17], [.014, .027, .088], [.42, .15, .08], [0, 0, 0], 0],
  [-2, [.60, .33, .25], [.050, .085, .21], [1.5, .52, .16], [1, .30, .10], .1], [2.5, [.80, .40, .22], [.10, .16, .34], [2.0, .66, .17], [1, .43, .16], 2.2], [12, [.56, .53, .52], [.085, .20, .46], [1.2, .92, .62], [1, .76, .50], 3.6], [53, [.40, .54, .70], [.055, .165, .43], [.62, .62, .58], [1, .95, .87], 5.2]
].map(k => [k[0], V(k[1]), V(k[2]), V(k[3]), V(k[4]), k[5]]);
export const S = { sun: new THREE.Vector3(), hor: new THREE.Vector3(), zen: new THREE.Vector3(), glow: new THREE.Vector3(), col: new THREE.Vector3(), power: 0, night: 0, lamp: 0, city: 0, elev: 0 };
export function setHour(h) {
  const H = (h - 12.53) * Math.PI / 12, up = Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H), E = -Math.cos(de) * Math.sin(H), N = Math.cos(la) * Math.sin(de) - Math.sin(la) * Math.cos(de) * Math.cos(H); S.sun.set(E, up, -N);
  const e = S.elev = Math.asin(up) * 180 / Math.PI; let i = 0; while (i < K.length - 2 && e > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], u = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0])));
  ['hor', 'zen', 'glow', 'col'].forEach((n, k) => S[n].lerpVectors(a[k + 1], b[k + 1], u)); S.power = (a[5] + (b[5] - a[5]) * u) * ss(-1.2, 1.5, e);
  S.night = ss(-3, -9.5, e); S.lamp = ss(2, -4, e); S.city = ss(4, -6, e); return S;
}
export function phase(h) { const e = S.elev, am = h < 12.5; return e > 12 ? '낮' : e > -1 ? (am ? '아침 해' : '노을') : e > -11 ? (am ? '새벽' : '해 질 녘') : '밤'; }
