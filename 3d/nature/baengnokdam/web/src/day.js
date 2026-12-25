import { makeDay, almanac, DAWN, lowSun } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 백록담. S.low: 해가 낮은 정도
export const DATES = { 봄: [2027, 5, 30], 여름: [2027, 7, 25], 가을: [2027, 10, 20], 겨울: [2027, 1, 15] };
export const { S, setHour, phase, elevation, hourAt } = makeDay({ sun: almanac({ lat: 33.362, lon: 126.5334, dates: DATES, refract: true }), power: [-1.6, .4], night: [-6, -14], lamp: [1, -3.5], more: lowSun, names: { noon: 12.5, high: 14, low: -1.6, rise: '해돋이', set: '해넘이' }, keys: [
  ...DAWN.slice(0, 4),
  [-2, [.36, .20, .19], [.036, .070, .185], [1.25, .36, .085], [1, .30, .10], .1], [.8, [.44, .26, .21], [.050, .092, .225], [1.45, .47, .11], [1, .36, .11], 1.2], [4, [.55, .40, .32], [.070, .135, .31], [1.45, .68, .24], [1, .50, .22], 2.5], [12, [.56, .60, .64], [.075, .19, .46], [1.2, .92, .62], [1, .77, .52], 3.7], [50, [.40, .57, .80], [.035, .130, .42], [.7, .7, .66], [1, .94, .85], 4.6]
] });
export const sunriseHour = (date, el) => hourAt(date, el);
