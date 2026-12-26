import { makeDay, almanac, DAWN, lowSun } from '../../../../shared/day.js';
// 나로우주센터의 자리와 실제로 발사한 날짜의 해와 별
export const DATES = { '3차': [2023, 5, 25], '4차': [2025, 11, 27], '5차': [2026, 10, 7] };
export const { S, setHour, phase, elevation } = makeDay({ sun: almanac({ lat: 34.4318, lon: 127.5344, dates: DATES, refract: true }), keys: DAWN, power: [-1.2, 1.6], lamp: [2, -4], more: lowSun, names: { rise: '아침 해', set: '저녁 해' } });
