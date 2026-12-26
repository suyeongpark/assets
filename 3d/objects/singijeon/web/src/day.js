import { makeDay, almanac, DAWN, lowSun } from '../../../../shared/day.js';
// 서울의 봄날(실록에 화차를 만들어 시험한 일이 적힌 1451년 음력 2월 13일은 양력 3월 중순이다)의 해와 별. 쏘는 쪽(+x)이 남쪽이 되게 80도 돌린다
const real = almanac({ lat: 37.57, lon: 126.98, dates: { d: [2026, 4, 10] }, refract: true }), A = 80 * Math.PI / 180, c = Math.cos(A), s = Math.sin(A);
const turn = (S, h) => { real(S, h, 'd'); const { x, z } = S.sun; S.sun.x = x * c + z * s; S.sun.z = z * c - x * s; const e = S.eq.elements; for (let i = 0; i < 9; i += 3) { const X = e[i], Z = e[i + 2]; e[i] = X * c + Z * s; e[i + 2] = Z * c - X * s; } };
export const { S, setHour, phase, elevation } = makeDay({ sun: turn, keys: DAWN, power: [-.6, 1.2], night: [-6, -14], lamp: [2, -4], more: lowSun, names: { noon: 12.5, high: 12, low: -.8, rise: '아침 해', set: '노을' } });
