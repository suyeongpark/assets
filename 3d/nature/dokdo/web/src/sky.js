import { U, HEAD } from './look.js';
import { S } from './day.js';
import { seaSky, starDome } from '../../../../shared/sky.js';
// 하늘: 새벽빛, 해, 두 겹의 구름, 은하수, 별. 거친 날(uStorm)에는 구름이 하늘을 덮고, 물속(uUnder)에서는 물빛만 보인다. 먼 하늘은 바다의 안개 빛으로 서서히 이어진다
export const { skyMat, envMat, sky } = seaSky(U, HEAD, { clouds: ['.50-.24*uStorm', '.80-.16*uStorm'], first: 'if(uUnder>.5&&uEnv<.5){ gl_FragColor=vec4(waterCol(d),1.); return; }',
  day: 'dayC=mix(dayC,uHor*(.42+.75*lit),uStorm*.85);', burn: 'uLow*(1.-uStorm)', air: 'c=mix(c,airCol(d),exp(-y*38.)*(1.-.45*uLow));', sun: '(1.-a*(.9-.75*uLow))*(1.-uStorm)', ground: 'c=mix(c,airCol(d),smoothstep(.006,-.004,d.y));' });
const stars = starDome(U, S); export const { dome, starPx } = stars, turn = (show = true) => stars.turn(show && U.uStorm.value < .5 && U.uUnder.value < .5);
