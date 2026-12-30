import { makeDay, equinox, KEYS } from '../../../../shared/day.js';
// x는 다리 축(북동쪽 38도), -z는 광안리 해변 쪽(북서). 부산 위도. 낮 하늘은 바다에 맞춰 조금 짙다
const AX = 38.2 * Math.PI / 180, SA = Math.sin(AX), CA = Math.cos(AX); // 다리 축의 방위각
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(35.1, (e, n) => [e * SA + n * CA, e * CA - n * SA]),
  keys: [...KEYS.slice(0, 5), [12, [.50, .55, .60], [.085, .20, .46], [1.2, .92, .62], [1, .76, .50], 3.6], [53, [.34, .52, .74], [.050, .165, .46], [.62, .62, .58], [1, .94, .85], 4.4]] });
