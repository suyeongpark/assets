import { makeDay, equinox } from '../../../../shared/day.js';
// 문을 바로 세워 놓았으므로 해가 지나는 길을 그만큼 돌린다: x는 앞에서 보아 오른쪽(남동), z는 앞(남서). 서울 위도, 춘분
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(37.56, (e, n) => [e * .7438 - n * .6684, -(e * .6684 + n * .7438)]) });
