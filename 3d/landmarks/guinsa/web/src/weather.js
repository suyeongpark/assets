import * as THREE from 'three';
import { Weather } from '../../../../shared/weather.js';
import { U, HEAD, mats } from './look.js';
import { M } from './site.js';
import { sky, envMat } from './land.js';
// 구인사의 날씨. 겨울은 이미 눈이 쌓인 모습(uSnow)이므로, 비나 눈이 오면 그 눈을 걷고 날씨의 눈만 남긴다(main.js의 apply)
// 땅의 종류 vK는 land.js에 있다. 셔틀버스가 오르내리는 찻길과 주차장은 치우고, 돌계단과 골목, 산길은 사람이 다녀 옅다. 먼 숲(vCan)은 가지 사이로 땅이 비쳐 어둡다
const PLOWED = 'vK>.5&&vK<1.5||vK>6.5', LAND = { puddle: .5, slush: `(${PLOWED})?.75:0.`, flip: false, snow: `vK<.5?1.-.5*vCan:(${PLOWED})?.02+.09*smoothstep(.60,.80,z2.b*.7+z1.b*.3):vK>4.5?.62:vK<2.5?.86:1.` };
for (const k in mats) mats[k].name = k;
const WALL = { move: false, reflect: false, puddle: 0 }, SOFT = { move: true };
export const makeWeather = o => new Weather({ U, city: [0, 0, .12], skies: [new THREE.Mesh(sky.geometry, envMat)], glow: { code: HEAD + '\nvec3 wxGlow(vec3 w){ return lamps(w,vec3(0.,1.,0.))*1.3; }' }, lamps: () => LAMPS, ...o,
  surface: m => { const n = m.name; return n === 'Land' ? LAND : n === 'Water' ? { water: true } : n === 'Vehicle' ? { move: true, snow: '1.-vCm.z' } : n === 'Under' ? { move: true, snow: '.55*vT' } : n === 'Inner' ? null : n in mats && !/Lamp|Gilt/.test(n) ? WALL : SOFT; } });
const LAMPS = M.lamps.map(([x, y, z]) => [x, z + 3.75, -y, .8]);
