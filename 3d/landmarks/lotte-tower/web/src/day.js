import { makeDay, equinox, KEYS } from '../../../../shared/day.js';
// x 동쪽, -z 북쪽. 서울 위도. 낮 하늘은 늦가을답게 조금 짙다
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(37.5),
  keys: [...KEYS.slice(0, 5), [12, [.46, .53, .60], [.080, .19, .45], [1.2, .92, .62], [1, .78, .54], 3.8], [53, [.32, .47, .66], [.050, .155, .43], [.62, .62, .58], [1, .94, .85], 4.7]] });
