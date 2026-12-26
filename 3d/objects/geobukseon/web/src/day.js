import { makeDay, almanac, DAWN, lowSun } from '../../../../shared/day.js';
// 여수 앞바다. 『난중일기』에 귀선에서 지자포와 현자포를 쏘아 보았다고 적힌 1592년 음력 4월 12일(양력 5월 22일)의 해와 별
export const { S, setHour, phase, elevation } = makeDay({ sun: almanac({ lat: 34.73, lon: 127.75, dates: { d: [1592, 5, 22] }, refract: true }), keys: DAWN, power: [-.35, .9], night: [-6, -14], lamp: [2, -3], more: lowSun, names: { noon: 12.5, high: 14, low: -.6, rise: '아침 해', set: '저녁 해' } });
