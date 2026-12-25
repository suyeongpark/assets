import { makeDay, almanac, DAWN, lowSun } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 독도의 5월 20일. 해돋이의 하늘빛을 더 잘게 나눈다. S.low: 해가 낮은 정도
export const DAY = '5월'; const DATES = { [DAY]: [2027, 5, 20] };
export const { S, setHour, phase, elevation } = makeDay({ sun: almanac({ lat: 37.2415, lon: 131.8670, dates: DATES, refract: true }), power: [-.35, .9], night: [-6, -14], lamp: [1, -3.5], more: lowSun, names: { noon: 12.2, high: 14, low: -.6, rise: '해돋이', set: '해넘이' }, keys: DAWN });
