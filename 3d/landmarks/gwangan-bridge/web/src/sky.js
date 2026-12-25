import { U, HEAD } from './look.js';
import { skyMaterial, skyMesh } from '../../../../shared/shader.js';
// 하늘: 노을, 해, 달, 별, 흐르는 구름
export const skyMat = skyMaterial(U, HEAD, { clouds: ['.55', '.84'], wind: 'uT*.006,uT*.0025', stars: '4.', moon: '.52,.44,.62', more: `c+=vec3(.30,.16,.09)*uNight*.16*exp(-y*9.)*smoothstep(.35,-.5,d.z); c+=uFlash*.05*exp(-y*3.);` });   // more: 도시 쪽 하늘의 빛과 불꽃
export const sky = skyMesh(skyMat);
