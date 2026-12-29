import { makeDay, equinox } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽(궁궐 축). 서울 위도. 모델은 진북보다 3도쯤 돌아가 있다
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(37.5) });
