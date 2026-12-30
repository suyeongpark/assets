import * as THREE from 'three';
import { Weather, PLOWED, STREET, WALKWAY } from '../../../../shared/weather.js';
import { U, HEAD } from './look.js';
// 서울역의 날씨. 재질의 이름은 model.js, ground.js, city.js, trains.js가 붙인다. 역 안과 큰 지붕 밑에는 비도 눈도 들지 않는다
// 골목은 치워서 젖어 있고, 광장과 승강장, 서울로의 바닥은 사람이 다녀 눈이 옅으며, 남산의 숲은 나무 사이로 땅이 비쳐 어둡다. mk: 땅 그림(ground.js. r 숲, g 공원, b 골목)
const WALL = { reflect: false, puddle: 0 }, LAND = { puddle: .5, flip: false, slush: '.75*mk.b', snow: `mix(1.,${PLOWED},mk.b)*mix(1.,.55,smoothstep(.35,.65,mk.r))` }, TROD = { snow: '.66+.34*z1.r' };
const BED = { Road: STREET, Walk: WALKWAY, Ground: LAND, Pave: { ...TROD, puddle: .6 }, Plat: { ...TROD, puddle: .4 }, 'Wall@deck': { ...TROD, puddle: .4 }, Track: { ...WALL, snow: '.8' }, Ballast: { ...WALL, snow: '.8' }, Rail: null, Train: { move: true }, Board: null };
// 가로등 밑의 눈이 밤에 하얗게 타지 않게 등빛을 덜 받는다(street.js의 lit). 간접광용 하늘의 아래쪽은 땅에서 되비친 빛이므로 하늘보다 어둡게 한다
const tune = f => f.includes('float gy=dot(c') ? f.replace(/\}\s*$/, ' gl_FragColor.rgb*=mix(vec3(1.),vec3(.80,.75,.68),smoothstep(.12,-.2,normalize(vD).y)*uWxA.x); }') : f.includes('float wxWet=0.') ? f.replace('diffuseColor.rgb*lm.rgb*uLmK', 'diffuseColor.rgb*(1.-.55*wxSnow)*lm.rgb*uLmK') : f;
export const makeWeather = ({ dome, ...o }) => new Weather({ U, city: [0, 0, 1], skies: [new THREE.Mesh(...dome)], glow: { code: HEAD + 'vec3 wxGlow(vec3 w){ return place(w).yzw*.8; }' }, tune, surface: ({ name: n }) => n in BED ? BED[n] : WALL, ...o });
