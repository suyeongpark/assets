import { makeDay, almanac, DAWN, lowSun } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 성산일출봉. 해돋이의 하늘빛을 더 잘게 나눈다. S.low: 해가 낮은 정도
export const DATES = { 봄: [2027, 4, 5], 여름: [2027, 7, 15], 가을: [2027, 10, 25], 겨울: [2027, 1, 12] };
export const { S, setHour, phase, elevation, hourAt } = makeDay({ sun: almanac({ lat: 33.4585, lon: 126.9415, dates: DATES, refract: true }), power: [-.35, .9], night: [-6, -14], lamp: [1, -3.5], more: lowSun, names: { noon: 12.4, high: 14, low: -.6, rise: '해돋이', set: '해넘이' }, keys: DAWN });
export const sunriseHour = (date, el) => hourAt(date, el);
export const azimuth = (h, date) => { elevation(h, date); return Math.atan2(S.sun.x, -S.sun.z) * 180 / Math.PI; };
