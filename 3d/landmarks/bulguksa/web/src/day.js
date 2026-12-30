import { makeDay, equinox } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 경주 위도
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(35.8) });
