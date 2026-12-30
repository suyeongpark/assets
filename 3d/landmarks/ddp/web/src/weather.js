import * as THREE from 'three';
import { Weather, PLOWED, STREET, WALKWAY } from '../../../../shared/weather.js';
import { U } from './look.js';
import { light } from './town.js';
// 동대문디자인플라자의 날씨. 은빛 외피는 눕는 곳에만 눈이 얹히고, 그 눈에 외벽 영상의 빛이 물든다. 재질의 이름은 모델(building.js)과 city.js, town.js, inside.js, life.js가 붙인다
// 묶음(kit)의 재질은 셰이더를 나눠 쓰므로 눈의 식을 함께 적고 uPart로 가린다: 바닥 묶음은 돌바닥(0, 1)과 잔디(2), 둘레 묶음은 city.js의 PARTS 차례(0 전광판, 3 개울, 4 먼 산)
const WALL = { reflect: false, puddle: 0 }, FLOOR = { puddle: .6, winter: '0.', snow: 'uPart==2?1.:.62+.38*z1.r' }, CITY = { ...WALL, winter: 'uPart==4?1.:0.', snow: 'uPart==0||uPart==3?0.:uPart==4?.60:1.' };
const BED = { Road: STREET, Walk: WALKWAY, Alley: { puddle: .5, flip: false, slush: '.75', snow: PLOWED }, Paving: FLOOR, Plaza: FLOOR, Lawn: { ...FLOOR, puddle: .05 }, Grass: { ...WALL, winter: '0.' }, City: CITY, CityGround: { ...CITY, reflect: true, puddle: .4 }, Room: null };
// 간접광용 하늘의 아래쪽에는 둘레의 건물과 땅이 있으므로 흐린 날에도 하늘보다 어둡게 한다. 외피에 비친 모습이 밋밋해지지 않는다. 가로등 밑의 눈은 하얗게 타지 않게 등빛을 덜 받는다(street.js의 lit)
const tune = f => f.includes('float az=atan(d.z,d.x)') ? f.replace(/\}\s*$/, ' gl_FragColor.rgb*=mix(1.,.55,smoothstep(.13,-.03,normalize(vD).y)*uWxA.x); }') : f.includes('float wxWet=0.') ? f.replace('diffuseColor.rgb*lm.rgb*uLmK', 'diffuseColor.rgb*(1.-.55*wxSnow)*lm.rgb*uLmK') : f;
export const makeWeather = ({ dome, town, ...o }) => new Weather({ U, city: [0, 0, 1], skies: [new THREE.Mesh(...dome)], lamps: () => [...light.heads.map(h => [h.x, h.y, h.z, 1]), ...town.lampsPark.list.map(({ at: [x, y, z] }) => [x, y + 4, z, .8])], trees: () => [town.trees], tune, surface: ({ name }) => { const n = name.split('.')[0]; return n in BED ? BED[n] : WALL; }, ...o });
