import { makeDay, KEYS } from '../../../../shared/day.js';
// 서울의 초여름(적위 +20도). 물길은 높은 건물 사이에 있어서 해가 높은 철이라야 한낮에 볕이 든다. x 동쪽, z 남쪽
const RAD = Math.PI / 180, la = 37.57 * RAD, de = 20 * RAD, sun = (S, h) => { const H = (h - 12.4) * 15 * RAD; S.sun.set(-Math.cos(de) * Math.sin(H), Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H), -(Math.cos(la) * Math.sin(de) - Math.sin(la) * Math.cos(de) * Math.cos(H))); };
export const { S, setHour, phase, elevation } = makeDay({ sun, names: { noon: 12.4 }, keys: [...KEYS.slice(0, 5), [12, [.50, .56, .60], [.085, .20, .46], [1.2, .92, .62], [1, .78, .54], 3.7], [53, [.36, .51, .68], [.055, .165, .44], [.62, .62, .58], [1, .94, .85], 4.6]] });
