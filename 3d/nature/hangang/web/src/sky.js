import { U, HEAD } from './look.js';
import { skyMaterial, skyMesh } from '../../../../shared/shader.js';
// 하늘: 노을, 해, 달, 별, 흐르는 구름
export const skyMat = skyMaterial(U, HEAD, { clouds: ['.55', '.84'], wind: 'uT*.006,uT*.0025', stars: '4.', moon: '.62,.40,.52',
  disc: ['.99984', '.99993', '.99992', '.99995', '1.1'], more: 'c+=vec3(.30,.17,.10)*uNight*.17*exp(-y*8.);',      // 도시 하늘의 빛
  below: '{ float a=max(dot(d,uSun),0.); c=mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.80,smoothstep(.012,-.03,d.y)); }' });
export const sky = skyMesh(skyMat);
