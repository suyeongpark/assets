import * as THREE from 'three';
import { Weather, RAINY, PLOWED } from '../../../../shared/weather.js';
import { U, HEAD, sky, envMat } from './look.js';
import { LAMPS, broads } from './land.js';
import { height } from './data.js';
// 수원화성의 날씨. 2km 밖에서도 성벽 위에서도 보므로 wide로 켠다. 재질의 이름은 모델(hwaseong.py)과 land.js, life.js가 붙인다
// 땅(M: 지도 그림의 r 아스팔트, g 풀, b 흙길, wt 차선): 찻길은 치워서 젖어 있고, 흙길과 성벽 안팎의 길은 사람이 다녀 옅다. 팔달산의 숲은 나무 사이로 땅이 비쳐 어둡다
const LAND = { puddle: .5, flip: false, slush: '.75*max(M.r,wt)', snow: 'mix(mix(.86,1.,M.g),.48,clamp(M.b*1.15,0.,1.))*(1.-max(clamp(M.r*1.15,0.,1.),wt*.9))+M.r*' + PLOWED };
const WALL = { reflect: false, puddle: 0 }, BED = { Land: LAND, Far: { ...WALL, snow: 'mix(.8,.55,hill)' }, Pine: { ...WALL, snow: '.8' }, Broad: { ...WALL, winter: '1.', snow: '.5' }, Water: { water: true }, Vehicle: { move: true, snow: '1.-vCm.z' }, Life: { move: true } };
// Plaster, Slab, Asphalt, Reed, Grass, Dark는 셰이더 하나를 나눠 쓴다(model.js의 KITS). 다리의 아스팔트는 치우고 갈대에는 옅게 얹힌다
const FLAT = { ...WALL, flip: false, slush: 'uPart==2?.75:0.', snow: 'uPart==2?.08:uPart==3?.6:1.' };
const water = f => f.replace('float f=.14+', `vec2 wr=${RAINY('p*.5')}*smoothstep(90.,10.,dist); r*=1.+dot(wr,V.xz)*.7; float f=.14+`);
export const makeWeather = o => new Weather({ U, layer: 1, wide: true, city: [0, 0, .8], water, skies: [new THREE.Mesh(sky.geometry, envMat)], base: () => height(o.ctl.target.x, -o.ctl.target.z), crowns: () => broads, lamps: () => LAMPS.map(([x, y, z, a]) => [x + Math.cos(a) * 1.35, z + 6.7, -(y + Math.sin(a) * 1.35), 1]),
  glow: { code: HEAD + 'vec3 wxGlow(vec3 w){ vec2 l=lamps(w); return uLamp*(wl((w.x-w.z)*.7)*l.r*1.8+vec3(1.,.74,.46)*l.g*.5)*exp(-max(w.y-uWxT.w-3.,0.)*.12); }' }, ...o,
  surface: ({ name }) => { const n = name.split('.')[0]; return BED[n] ?? (/^(Plaster|Slab|Asphalt|Reed|Grass|Dark)$/.test(n) ? FLAT : WALL); } });
