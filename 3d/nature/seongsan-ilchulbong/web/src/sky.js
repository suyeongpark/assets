import { U, HEAD } from './look.js';
import { S } from './day.js';
import { seaSky, starDome } from '../../../../shared/sky.js';
// 하늘: 새벽빛, 해, 두 겹의 구름, 은하수, 별
export const { skyMat, envMat, sky } = seaSky(U, HEAD);
export const { dome, starPx, turn } = starDome(U, S);
