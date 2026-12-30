import { makeDay, equinox } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 서울 위도
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(37.57) });
