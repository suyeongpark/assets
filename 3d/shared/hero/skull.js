// 고양이의 머리
import { mix, clamp, step01 } from '../character/maths.js';
import { HX, HY } from './coat.js';

// 머리의 표: 코끝에서 뒤통수까지 자른 단면. [앞뒤 자리 x, 윗선 y, 아랫선 y, 가장 넓은 곳의 반너비, 그 높이, 윗쪽의 둥근 정도, 아래쪽의 둥근 정도(2 =
//   타원, 클수록 네모, 작을수록 세모)]   머리 가운데(HX, HY)에서 잰 m
const SKULL = [
  [-.056, .014, -.03, .02, -.008, 2, 2],
  [-.044, .0295, -.037, .031, -.007, 2.1, 2],
  [-.03, .038, -.039, .0385, -.005, 2.3, 1.95],
  [-.014, .042, -.039, .0412, -.005, 2.5, 1.85],
  [.0, .042, -.0385, .041, -.006, 2.6, 1.8],
  [.01, .0398, -.0375, .0393, -.008, 2.4, 1.8],
  [.019, .0343, -.0375, .0365, -.009, 2.3, 1.85],
  [.0265, .024, -.0358, .0308, -.01, 2.2, 1.95],
  [.0322, .0142, -.033, .0215, -.011, 1.7, 2.1],
  [.038, .0066, -.0285, .015, -.012, 1.8, 2.1],
  [.0452, -.0006, -.0205, .0096, -.011, 2, 2],
];
const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * .25;
  },
  bump = (d, w) => Math.exp((-d * d) / (w * w));

// 머리의 거리 함수(대강의 거리). 단면을 이은 바탕에 주둥이, 코, 턱을 녹여 붙이고, 눈자리를 판다. neck(x, y, z): 목의 거리 함수. 이것까지 녹여 붙여
//   턱에서 목으로 단이 없다
export const skull = neck => {
  const N = 160, a = SKULL[0][0], b = SKULL.at(-1)[0], T = new Float32Array((N + 1) * 6);
  for (let i = 0, j = 0; i <= N; i++) {
    const x = mix(a, b, i / N);
    while (x > SKULL[j + 1][0] && j < SKULL.length - 2) j++;
    const p = SKULL[j], q = SKULL[j + 1], d = q[0] - p[0], t = (x - p[0]) / d, o = SKULL[Math.max(0, j - 1)],
      r = SKULL[Math.min(SKULL.length - 1, j + 2)];
    for (let k = 0; k < 6; k++) {
      const m = ((q[k + 1] - o[k + 1]) / (q[0] - o[0])) * d, n = ((r[k + 1] - p[k + 1]) / (r[0] - p[0])) * d;
      T[i * 6 + k] =
        (2 * t ** 3 - 3 * t * t + 1) * p[k + 1] + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * q[k + 1] + (t ** 3 - t * t) * n;
    }
  }
  const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => {
    const u = (x - cx) / rx, v = (y - cy) / ry, w = (z - cz) / rz, l = Math.sqrt(u * u + v * v + w * w),
      g = Math.sqrt((u * u) / (rx * rx) + (v * v) / (ry * ry) + (w * w) / (rz * rz)) || 1;
    return l < 1e-4 ? -Math.min(rx, ry, rz) : (l * (l - 1)) / g;
  };
  const F = (X, Y, Z) => {
    const x = X - HX, y = Y - HY, z = Math.abs(Z), e = clamp((x - a) / (b - a), 0, 1) * N, i = Math.min(N - 1, e | 0), t = e - i,
      o = i * 6, G = k => T[o + k] + (T[o + 6 + k] - T[o + k]) * t, top = G(0), low = G(1), w = G(2), yc = G(3), up = y > yc,
      hh = up ? top - yc : yc - low, n = up ? G(4) : G(5), q = Math.pow(Math.pow(z / w, n) + Math.pow(Math.abs(y - yc) / hh, n), 1 / n);
    let d = (q - 1) * Math.min(w, (top - low) / 2);
    const out = x > b ? x - b : x < a ? a - x : 0;
    if (out) d = Math.hypot(Math.max(d, 0), out) + Math.min(d, 0);
    // 눈자리는 들어가고 볼은 나온다
    d +=
      .0018 * bump(Math.hypot(x - .029, y - .008, (z - .0195) * .9), .0125) -
      .0022 * bump(Math.hypot(x - .004, y + .012, z - .038), .017);
    d = smin(d, egg(x, y, z, .0396, -.0144, .0072, .0118, .0082, .0084), .005);      // 수염 자리
    d = smin(d, egg(x, y, z, .0452, -.006, 0, .0064, .0052, .0064), .006);      // 코
    d = smin(d, egg(x, y, z, .0345, -.0272, 0, .0092, .0066, .0084), .0052);      // 턱
    if (x > .039) d += .001 * bump(z, .0013) * step01(-.0208, -.0182, y) * step01(-.0078, -.0098, y);      // 인중. 입의 틈은 수염 자리와 턱이 만나는 골이다
    F.d = d;
    return smin(d, neck(X, Y, Z), mix(.003, .018, step01(-.024, .004, (x + .058) * .77 + (y + .027) * .64)));
  };
  return F;
};
