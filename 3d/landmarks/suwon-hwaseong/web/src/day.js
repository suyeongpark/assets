import { makeDay, equinox, KEYS } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 수원 위도. 해가 높은 낮은 더 맑고 푸르게, 노을과 밤은 공용 값 그대로. day: 맑은 낮의 정도
const keys = [...KEYS.slice(0, -1), [22, [.40, .58, .82], [.038, .135, .44], [.80, .78, .70], [1, .89, .72], 5.2], [53, [.36, .57, .86], [.026, .115, .43], [.55, .60, .62], [1, .94, .82], 5.9]];
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(37.29), keys, more: (S, e, ss) => { S.day = ss(13, 23, e); } });
