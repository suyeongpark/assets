import { makeDay, KEYS } from '../../../../shared/day.js';
// 서울의 9월 초(적위 +7도). 화면의 x는 정문에서 제단 쪽(방위 150도), z는 제단을 보고 섰을 때 오른쪽. 한낮은 12시 29분쯤
const RAD = Math.PI / 180, la = 37.563 * RAD, de = 7 * RAD, sun = (S, h) => { const H = (h - 12.48) * 15 * RAD, E = -Math.cos(de) * Math.sin(H), N = Math.cos(la) * Math.sin(de) - Math.sin(la) * Math.cos(de) * Math.cos(H); S.sun.set(.5 * E - .866 * N, Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H), -(.866 * E + .5 * N)); };
export const { S, setHour, phase, elevation } = makeDay({ sun, names: { noon: 12.48 }, keys: [...KEYS.slice(0, 5), [12, [.50, .56, .60], [.085, .20, .46], [1.2, .92, .62], [1, .78, .54], 3.7], [53, [.36, .51, .68], [.055, .165, .44], [.62, .62, .58], [1, .94, .85], 4.6]] });
