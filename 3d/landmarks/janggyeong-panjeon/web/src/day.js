import * as THREE from 'three';
import { makeDay, almanac } from '../../../../shared/day.js';
// 해인사의 해(한국 표준시). 화면의 x는 판전의 긴 쪽(남남동), z는 판전의 앞쪽(서남서)이라 하늘을 그만큼 돌린다.
export const SEASON = { 봄: '봄', 여름: '여름', 가을: '가을', 겨울: '겨울' };
const real = almanac({ lat: 35.80, lon: 128.10, refract: true, dates: { 봄: [2025, 4, 25], 여름: [2025, 7, 20], 가을: [2025, 10, 28], 겨울: [2025, 12, 22] } });
const A = 58 * Math.PI / 180, c = Math.cos(A), s = Math.sin(A), R = new THREE.Matrix3().set(c, 0, s, 0, 1, 0, -s, 0, c);
export const { S, setHour, phase, elevation } = makeDay({ sun: (S, h, d) => { real(S, h, d); S.eq.premultiply(R); S.sun.applyMatrix3(R); } });
