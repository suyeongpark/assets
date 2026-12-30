import { reshape, rows, lathe } from './lathe.js';
// 만드는 과정. 막대의 값(0~100)에서 병의 모양과 겉모습을 정한다. 단계마다 [처음, 끝, 이름], 글은 locales/의 stage, stageSub, stageText에 있다
export const STAGES = [
  [0, 18, '물레로 빚기'],
  [18, 34, '무늬 새기기'],
  [34, 50, '흙 메우기'],
  [50, 62, '긁어내기'],
  [62, 72, '초벌'],
  [72, 82, '유약'],
  [82, 100, '재벌'],
];
export const DONE = 100, stageAt = v => STAGES.find(s => v < s[1]) || STAGES[STAGES.length - 1];
const clamp = x => Math.max(0, Math.min(1, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, span = (v, a, b) => clamp((v - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;

export function makeMaking(P, U) {
  const geo = lathe(P, 144, rows(P, .05, .7)), L = new Float32Array(P.n); for (let i = 1; i < P.n; i++) L[i] = L[i - 1] + Math.hypot(P.R(i) - P.R(i - 1), P.H(i) - P.H(i - 1)); const Li = L[P.i0];
  // 물레 위의 네 모습: 흙덩이, 사발, 원통, 배부른 병. [바깥 반지름(v), 높이, 벽 두께, 안쪽 바닥의 높이]. v는 아래 0 ~ 위 1
  const F = [
    { r: v => 10.4 * Math.sqrt(Math.max(.02, 1 - (v * .97) ** 2.6)) + .3, h: 9.5, w: 8.6, b: 8.6 },
    { r: v => 8.6 + 2.6 * v ** 1.6, h: 16, w: 1.7, b: 1.8 },
    { r: v => 8.2 - .9 * Math.sin(v * 2.6) - .5 * v, h: 37, w: 1.05, b: 1.75 },
    { r: v => 8.2 - 1.3 * Math.exp(-((v - .24) ** 2) / .02) + 3.4 * Math.exp(-((v - .70) ** 2) / .035) - 1.6 * v ** 9, h: 40.5, w: .8, b: 1.75 },
  ], at = (f, i) => {
    if (i > P.i0 + P.nOuter - 1) return [P.R(i) / P.R(P.i0 + P.nOuter - 1) * f.r(0), P.H(i) * .5];
    if (i >= P.i0) { const v = 1 - (i - P.i0) / (P.nOuter - 1), k = clamp((v - .955) / .045); return [f.r(v) - Math.min(f.w, 1.6) * .5 * (1 - Math.sqrt(1 - k * k * .98)), f.h * v]; }
    const x = L[i] / Li, fb = .13, r = Math.max(.02, f.r(1) * 0 + 1); if (x < fb) { const k = x / fb, rr = Math.max(.3, f.r(f.b / f.h) - f.w); return [rr * k * r, f.b + .25 * k ** 6]; } const v = (x - fb) / (1 - fb), y = f.b + .25 + (f.h - f.b - .25) * v; return [Math.max(.3, f.r(y / f.h) - f.w * (1 - .65 * v ** 8)), y];
  }, fin = i => [P.R(i), P.H(i)], KEY = [0, .2, .5, .74, 1];
  let last = -1;
  function throwing(u) { if (u === last) return; last = u; let k = 0; while (k < 3 && u > KEY[k + 1]) k++; const e = ease(span(u, KEY[k], KEY[k + 1])), A = i => at(F[k], i), B = k === 3 ? fin : i => at(F[k + 1], i); reshape(geo, i => { const a = A(i), b = B(i); return [mix(a[0], b[0], e), mix(a[1], b[1], e)]; }); }
  // 돌려주는 값: 물레가 도는 빠르기, 가마의 열기, 병의 크기(굽기 전에는 더 크다), 빚는 중인지
  function apply(v) {
    const th = v < 18, s = U; if (th) throwing(span(v, .5, 16.5));
    s.uCarve.value = span(v, 19, 33); s.uFill.value = span(v, 35, 49); s.uScrape.value = span(v, 51, 61); s.uBisque.value = ease(span(v, 65, 71)); s.uDip.value = span(v, 73, 80); s.uMelt.value = ease(span(v, 87, 93)); s.uCool.value = span(v, 96, 99.5);
    s.uHeat.value = Math.max(.62 * ease(span(v, 62.5, 66)) * (1 - ease(span(v, 68, 71.5))), 1.02 * ease(span(v, 82.5, 87)) * (1 - ease(span(v, 92, 97.5)))); s.uWet.value = 1 - ease(span(v, 14, 24)); s.uRib.value = 1 - ease(span(v, 15, 20));
    const size = mix(1.14, 1.07, ease(span(v, 14, 34))) * mix(1, 1.055 / 1.07, ease(span(v, 64, 70))) * mix(1, 1 / 1.055, ease(span(v, 87, 92)));
    return { throwing: th, size: v >= 99.9 ? 1 : size, wheel: v < 62, spin: th ? 5.2 * (1 - ease(span(v, 16.5, 18))) + .15 : v < 62 ? .32 : v >= 82 && v < 97 ? 0 : .12, heat: s.uHeat.value };
  }
  return { geo, apply };
}
