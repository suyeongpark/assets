import { makeDay, equinox, KEYS } from '../../../../shared/day.js';
// 화면의 x는 활주로에서 북동쪽, -z는 북서쪽이다. 동과 북을 그만큼 돌린다
const X = (e, n) => .816 * e + .578 * n, Y = (e, n) => -.578 * e + .816 * n;
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(37.46, (e, n) => [X(e, n), -Y(e, n)]),
  keys: [...KEYS.slice(0, 5), [12, [.46, .55, .67], [.068, .185, .48], [1.2, .92, .62], [1, .79, .55], 3.8], [53, [.34, .53, .78], [.043, .155, .48], [.62, .62, .58], [1, .95, .87], 4.9]] });
