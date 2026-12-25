import { makeDay, almanac, KEYS } from '../../../../shared/day.js';
export { eqDir } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 경주. 별이 잘 보이게 밤하늘은 조금 늦게, 조금 밝게 저문다. S.spot: 첨성대를 비추는 투광기
export const DATES = { 봄: [2026, 4, 12], 여름: [2026, 6, 3], 가을: [2026, 10, 18], 겨울: [2027, 1, 12] };
export const { S, setHour, phase, elevation } = makeDay({ sun: almanac({ lat: 35.83, lon: 129.22, dates: DATES }), power: [0, 2.5], night: [-6, -14], more: (S, e, ss) => { S.spot = ss(0, -4.5, e); }, names: { noon: 12.4 },
  keys: [[-60, [.030, .034, .052], [.0035, .006, .018], [0, 0, 0], [0, 0, 0], 0], [-16, [.036, .040, .066], [.004, .007, .022], [.02, .01, .02], [0, 0, 0], 0], ...KEYS.slice(2)] });
