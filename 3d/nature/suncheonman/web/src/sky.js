import { U, HEAD } from './look.js';
import { S } from './day.js';
import { seaSky, starDome } from '../../../../shared/sky.js';
// 하늘: 새벽빛, 해, 두 겹의 구름, 은하수, 별. 낮에는 구름이 적고 맑다
export const { skyMat, envMat, sky } = seaSky(U, HEAD, { clouds: ['.57', '.86'], zen: 'mix(.32,.46,uLow)', halo: '(.45+.20*uLow)', thin: 'mix(.18,.62,uLow)' });
export const { dome, starPx, turn } = starDome(U, S);
