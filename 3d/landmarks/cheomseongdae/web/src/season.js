import { elevation } from './day.js';
import { U } from './look.js';
import { $ } from '../../../../shared/ui.js';
// 계절의 빛깔: 잔디, 마른풀, 활엽수 두 색, 잎의 양, 꽃밭 바탕색
const KEYS = ['uLawn', 'uDry', 'uLeafA', 'uLeafB', 'uLeafN', 'uBloom'], SEA = {
  봄: [[.095, .150, .034], [.215, .215, .075], [.36, .50, .12], [.52, .60, .20], .85, [.62, .47, .04]],
  여름: [[.060, .122, .024], [.120, .160, .040], [.19, .33, .07], [.30, .42, .10], 1, [.42, .06, .04]],
  가을: [[.115, .130, .034], [.250, .205, .078], [.34, .36, .08], [.78, .30, .06], .9, [.52, .20, .27]],
  겨울: [[.215, .170, .080], [.320, .250, .125], [.30, .23, .15], [.36, .28, .18], .16, [.26, .20, .11]]
};
export function paint(n) {
  const s = SEA[n]; KEYS.forEach((k, i) => typeof s[i] === 'number' ? U[k].value = s[i] : U[k].value.set(...s[i]));
}
// 시간 막대에 그 철의 하늘빛을 칠한다
export function paintBar(n) {
  const G = []; for (let h = 0; h <= 24; h += .5) { const e = elevation(h, n), c = e < -14 ? '#0c1226' : e < -5 ? '#4a3560' : e < 0 ? '#b5546a' : e < 6 ? '#e2a070' : e < 18 ? '#d9c9a8' : '#8fbbe4'; G.push(`${c} ${(h / 24 * 100).toFixed(1)}%`); }
  $('#hour').style.background = `linear-gradient(90deg,${G.join(',')})`;
}
