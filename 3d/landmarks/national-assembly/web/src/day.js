import { makeDay, equinox } from '../../../../shared/day.js';
// 화면 좌표는 건물 기준이다: +z 가 정면(남동쪽 142도), -z 가 한강 쪽. 서울 위도
const AX = 37.96 * Math.PI / 180;
export const geo = (e, n) => [e * Math.cos(AX) + n * Math.sin(AX), e * Math.sin(AX) - n * Math.cos(AX)];   // (동, 북) -> (x, z)
export const { S, setHour, phase, elevation } = makeDay({ sun: equinox(37.5, geo) });
