import { makeDay, almanac, DAWN, lowSun } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 울산바위. S.low: 해가 낮은 정도 (짜임은 백록담의 day.js에서 가져옴)
export const DATES = { 봄: [2027, 5, 4], 여름: [2027, 7, 25], 가을: [2027, 10, 20], 겨울: [2027, 1, 20] };
export const { S, setHour, phase, elevation, hourAt } = makeDay({ sun: almanac({ lat: 38.1965, lon: 128.4705, dates: DATES, refract: true }), power: [-1.4, .5], night: [-6, -14], lamp: [1, -3.5], more: lowSun, names: { noon: 12.5, high: 14, low: -1.6, rise: '해돋이', set: '해넘이' }, keys: [
  ...DAWN.slice(0, 4),
  [-2, [.36, .20, .19], [.036, .070, .185], [1.25, .36, .085], [1, .26, .09], .1], [.8, [.44, .26, .21], [.050, .092, .225], [1.45, .47, .11], [1, .30, .10], 2.6], [4, [.52, .39, .33], [.066, .135, .32], [1.45, .68, .24], [1, .43, .18], 4.4], [12, [.50, .57, .64], [.065, .175, .45], [1.2, .92, .62], [1, .77, .52], 4.7], [50, [.36, .53, .78], [.032, .125, .42], [.7, .7, .66], [1, .94, .85], 5.0]
] });
export const sunrise = (date, el) => hourAt(date, el);
