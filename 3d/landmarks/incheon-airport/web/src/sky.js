import { U, HEAD } from './look.js';
import { skyMaterial, skyMesh } from '../../../../shared/shader.js';
// 하늘: 바닷가의 뭉게구름과 밤 지평선의 도시 불빛
export const skyMat = skyMaterial(U, HEAD, { clouds: ['.50', '.80'], wind: 'uT*.004,uT*.0018', stars: '2.6', moon: '-.52,.40,.55', more: 'c+=vec3(.26,.16,.10)*uNight*.16*exp(-y*8.);' });
export const sky = skyMesh(skyMat);
