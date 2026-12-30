import { treeOutline, antlerOutline } from './shape.js';
import { t as txt } from '../../../../shared/locale.js';
// 설명이 있는 시점, 견해, 만드는 단계의 이름. 글은 locales/의 tell, debate, make에, 근거는 README에 있다
export const TELL = ['전체', '세움장식', '점무늬', '달개', '곱은옥', '관테', '사슴뿔', '드리개', '뒤에서', '출토'];
export const DEBATE = ['cover', 'worn', 'alive'];
export const STEPS = [1, 2, 3, 4, 5, 6];
// 다른 신라 금관과 견주기. h: 높이, d: 관테 지름(cm), g: 무게, au: 금의 비율(%), n: 가지의 단 수
// 시기: 황남대총 북분 5세기 중엽, 금관총과 서봉총 5세기 후반, 금령총 6세기 전반, 천마총 6세기 초
export const OTHERS = [['황남대총 북분', 3, 27.3, null, 1062, 86.2], ['금관총', 3, 27.5, 19, 692, 85.4], ['서봉총', 3, 30.7, 18.4, 803.3, 80.3], ['금령총', 4, 27.0, 15, 356.4, 82.8], ['천마총', 4, 32.5, 20, 1262.6, 83.5]];
export function compareSvg() {
  const W = 1000, H = 372, k = 7.9, pts = (P, x, y, s) => P.map(([u, v]) => (x + u * s).toFixed(1) + ',' + (y - v * s).toFixed(1)).join(' '); let o = ''; const base = 300;
  OTHERS.forEach(([n, t, h, d, g, au], i) => { const x = 100 + i * 200, D = d ?? 17, hb = 4, s = (h - hb + 1) / ((TOPS[t])) * k, w = D * k * .86, y = base - hb * k; const me = i === 4, c = me ? '#f2c65a' : '#c9a251', side = q => `<polygon points="${pts(treeOutline(0, t).map(([u, v]) => [u * .30 + v * .13, v]).map(([u, v]) => [u * q, v]), x + q * w * .44, y + 6, s * .96)}" fill="${c}" opacity=".62"/>`, ant = q => `<polygon points="${pts(antlerOutline(0, q).map(([u, v]) => [u * .7 + q * v * .07, v]), x + q * w * .26, y + 4, s * .97)}" fill="${c}" opacity=".34"/>`;
    o += ant(-1) + ant(1) + side(-1) + side(1) + `<polygon points="${pts(treeOutline(0, t), x, y + 8, s)}" fill="${c}"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="${hb * k}" rx="3" fill="${c}"/>`; if (n === '금령총') o += ''; if (n === '서봉총') o += `<path d="M${x - 9},${base - h * k - 4}q4,-9 10,-6q1,-7 6,-6l-3,4q3,8 -5,10z" fill="${c}" opacity=".8"/>`;
    o += `<text x="${x}" y="326" class="n${me ? ' me' : ''}">${txt('tomb.' + n)}</text><text x="${x}" y="345">${txt('cmp.size', { t, h: h.toFixed(1) })}</text><text x="${x}" y="362">${txt(d ? 'cmp.metal' : 'cmp.metalOnly', { d, g: g.toLocaleString(LOCALE.lang), au })}</text>`; });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${txt('cmp.figure')}"><line x1="10" x2="${W - 10}" y1="${base + .5}" y2="${base + .5}" stroke="#ffffff40"/>${o}</svg>`;
}
const TOPS = { 3: 236.7, 4: 294 };
