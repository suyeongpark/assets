import * as THREE from 'three';
import { Weather, PLOWED } from '../../../../shared/weather.js';
import { U } from './look.js';
// 남산타워의 날씨. 서울을 한눈에 보므로 wide로 켠다. 안개는 산 아래의 시가지에 깔려 정상과 탑이 그 위로 솟는다(main.js의 base)
// 땅(land.js)의 덮개는 main 안의 값으로 읽는다: M.r 찻길, M.g와 hill 숲, M.b와 in0 정상의 돌바닥, wa 물. 한강은 얼지 않고, 숲은 나무 사이로 땅이 비쳐 어둡다
const WALL = { reflect: false, puddle: 0 }, SLUSH = PLOWED, TROD = { puddle: .5, snow: '.64+.34*z1.r' }, WOOD = 'max(clamp(M.g*1.3,0.,1.),hill)', ROAD = 'clamp(M.r*1.1,0.,1.)';
const BED = {
  Land: { puddle: .5, flip: false, slush: `.75*${ROAD}*(1.-wa)`, winter: `${WOOD}*.9`, snow: `(1.-wa)*mix(mix(.66+.34*smoothstep(.36,.58,z1.g),mix(.55,.80,in0),${WOOD}),${SLUSH},${ROAD})*mix(1.,.64+.34*z1.r,M.b*in0)` },
  Street: { ...WALL, flip: false, slush: '.75', snow: SLUSH }, Paving: TROD, Deck: TROD, Asphalt: { puddle: .5, flip: false, slush: '.75', snow: SLUSH }
};
// 유리와 가는 줄, 전망층의 방과 케이블카의 안에는 묻지 않는다
const BARE = /^(Glass|GlassBlue|DeckGlass|Pane|CabinGlass|Rope|Mesh|Lamp|Globe|Beacon|CabinIn|CabinFloor)$/;
// 가로등 밑의 눈이 밤에 하얗게 타지 않게 등빛을 덜 받는다. 탑의 조명도 눈밭을 짙게 물들이지 않게 덜 받는다. 젖은 풀밭에는 둘레가 비치지 않게 하고 돌바닥과 찻길에만 비친다. 간접광용 하늘의 아래쪽은 숲과 도시에서 되비친 빛이므로 하늘보다 어둡게 한다
const tune = f => f.includes('*vec3(.40,.42,.36)') ? f.replace(/\}\s*$/, ' gl_FragColor.rgb*=mix(1.,.50,smoothstep(.10,-.2,normalize(vD).y)*uWxA.x); }') : f.includes('float wxWet=0.') ? f.replaceAll('lamps(vW)', '(lamps(vW)*(1.-.55*wxSnow))').replace('uTw*.5*exp(-length(vW.xz)/60.)', 'uTw*(.5-.36*wxSnow)*exp(-length(vW.xz)/60.)').replace('wn.y>.8&&far>.01', f.includes('in0') ? `wn.y>.8&&far>.01&&max(M.b*in0,${ROAD})>.3` : 'wn.y>.8&&far>.01') : f;
// 탑의 조명이 가까이 내리는 비와 눈을 물들인다
const glow = { code: 'uniform vec3 uTw; uniform float uLamp; vec3 wxGlow(vec3 w){ return uTw*uLamp*.5*exp(-length(w.xz)/55.); }' };
export const makeWeather = ({ dome, ...o }) => new Weather({ U, wide: true, city: [0, 0, 1], skies: [new THREE.Mesh(...dome)], tune, glow, surface: ({ name, userData }) => userData.part === 'Deck' || BARE.test(name) ? null : userData.part === 'Cabin' ? { move: true } : BED[name] ?? WALL, ...o });
