import { U, HEAD } from './look.js';
import { skyMaterial, skyMesh } from '../../../../shared/shader.js';
// 하늘: 도시의 밤하늘이라 별을 줄이고 지평선에 불빛을 더한다
export const skyMat = skyMaterial(U, HEAD, { clouds: ['.52', '.80'], wind: 'uT*.006,uT*.0025', stars: '2.', moon: '.45,.42,-.62', more: 'c+=vec3(.30,.17,.10)*uNight*.20*exp(-y*7.); c+=uFlash*.018*exp(-y*3.);' });
export const sky = skyMesh(skyMat);
