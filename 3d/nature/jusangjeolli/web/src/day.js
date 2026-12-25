import { makeDay, almanac, DAWN, lowSun } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 4월 20일의 해: 군산 왼쪽 어깨로 진다. S.low: 해가 낮은 정도
export const { S, setHour, phase, elevation } = makeDay({ sun: almanac({ lat: 33.2375, lon: 126.4255, dates: { 봄: [2027, 4, 20] }, refract: true }), power: [-.35, .9], night: [-6, -14], lamp: [1, -3.5], more: lowSun, names: { noon: 12.5, high: 14, low: -.6, rise: '해돋이', set: '해넘이' }, keys: DAWN });
