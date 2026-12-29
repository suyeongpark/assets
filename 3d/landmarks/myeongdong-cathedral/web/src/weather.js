import * as THREE from 'three';
import { Weather, PLOWED, STREET, WALKWAY } from '../../../../shared/weather.js';
import { U } from './look.js';
// 명동성당의 날씨. 겨울은 이미 눈이 쌓인 모습(uSnow)이므로, 비나 눈이 오면 그 눈을 걷고 날씨의 눈만 남긴다(main.js의 apply)
// 골목은 치워서 젖어 있고, 언덕 위의 돌바닥은 사람이 다녀 조금 옅으며, 남산의 숲은 나무 사이로 땅이 비쳐 어둡다. mk, ms: 땅 그림(ground.js. mk 숲, 공원, 골목   ms 잔디, 돌바닥, 찻길)
const LAND = { puddle: .55, flip: false, slush: '.75*max(mk.b,ms.b)', snow: `mix(mix(1.,.72+.28*z1.r,ms.g),${PLOWED},max(mk.b,ms.b))*mix(1.,.55,smoothstep(.35,.65,mk.r))` };
const WALL = { reflect: false, puddle: 0 }, FLOOR = { puddle: .4 };
// 성당 밖의 재질은 셰이더 하나를 함께 쓴다. 바닥과 계단만 둘레가 비치게 나눈다. 성당 안(In)과 색유리, 종, 전구는 그대로 둔다
const surface = ({ name }) => { const n = name.replace(/ cut$/, ''); return n === 'Ground' ? LAND : n === 'Road' ? STREET : n === 'Walk' ? WALKWAY : /^(In|Bell(?!fry))|Stained$|^Bulb$/.test(n) ? null : /^yard(Pave|Granite)$/.test(n) ? FLOOR : WALL; };
// 가로등 밑의 눈이 밤에 하얗게 타지 않게 등빛을 덜 받는다(street.js의 lit). 간접광용 하늘의 아래쪽은 땅에서 되비친 빛이므로 하늘보다 어둡게 한다
const tune = f => f.includes('float gy=dot(c') ? f.replace(/\}\s*$/, ' gl_FragColor.rgb*=mix(vec3(1.),vec3(.80,.75,.68),smoothstep(.12,-.2,normalize(vD).y)*uWxA.x); }') : f.includes('float wxWet=0.') ? f.replace('diffuseColor.rgb*lm.rgb*uLmK', 'diffuseColor.rgb*(1.-.55*wxSnow)*lm.rgb*uLmK') : f;
export const makeWeather = ({ dome, ...o }) => new Weather({ U, city: [0, 0, .8], skies: [new THREE.Mesh(...dome)], surface, tune, ...o });
