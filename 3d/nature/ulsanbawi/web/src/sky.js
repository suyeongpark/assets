import { U, HEAD } from './look.js';
import { S } from './day.js';
import { mountainSky, starDome } from '../../../../shared/sky.js';
// 하늘: 새벽빛, 해, 높은 구름, 은하수, 별
export const { skyMat, envMat, sky } = mountainSky(U, HEAD);
export const { dome, starPx, turn } = starDome(U, S, { ext: ['-.02', '.20'], bright: ['3.4', '.28'], back: -4 });
