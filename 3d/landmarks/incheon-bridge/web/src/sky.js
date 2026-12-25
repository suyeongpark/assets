import { U, HEAD } from './look.js';
import { skyMaterial, skyMesh } from '../../../../shared/shader.js';
// 하늘: 노을, 해, 달, 별, 흐르는 구름. 도시 쪽 지평선의 빛과 해무를 더한다
export const skyMat = skyMaterial(U, HEAD, { clouds: ['.50', '.82'], wind: 'uT*.006,uT*.0025', stars: '3.2', moon: '-.42,.46,.60', disc: ['.99982', '.99991', '.99985', '.99990', '1.6'], more: `c=mix(c,clearSky(c,y),1.-a*.85); c+=vec3(.30,.17,.10)*uNight*.20*exp(-y*9.)*smoothstep(-.3,.8,dot(normalize(d.xz+1e-5),vec2(.8,-.6))); c=mix(c,fogCol(d,30000.),d.y>.002?fogK(cameraPosition,d,min(30000.,900./d.y)):1.*step(.01,uFog));` });
export const sky = skyMesh(skyMat);
