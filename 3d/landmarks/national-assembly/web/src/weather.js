import { Weather, PLOWED, RAINY } from '../../../../shared/weather.js';
import { U } from './look.js';
// 국회의사당의 날씨. 재질의 이름은 모델(building.js)과 ground.js, campus.js가 붙인다. 강은 얼지 않고, 찻길은 치워서 젖어 있으며, 앞마당의 돌길은 사람이 다녀 눈이 옅다
// 앞마당의 묶음(building.js의 KITS)은 셰이더를 나눠 쓰므로 식을 함께 적고 uPart로 가린다: 0 잔디, 1 포장, 2 돌길, 3 경계석, 4 울타리, 5 기단
const WALL = { reflect: false, puddle: 0 }, YARD = { winter: 'uPart==4?.6:0.', snow: 'uPart==1||uPart==2?.08+.30*z1.r:1.' }, SLUSH = PLOWED;
const BED = {
  Land: { puddle: .5, flip: false, slush: '.75*road', snow: `mix(mix(1.,.78,side),${SLUSH},road)`, winter: '0.' }, Mark: { ...WALL, flip: false, slush: '.75', snow: PLOWED }, Deck: { ...WALL, flip: false, slush: '.75*step(.7,abs(vN0.y))', snow: SLUSH }, Bank: { ...WALL, winter: '0.' }, Far: { ...WALL, winter: '1.', snow: '.60' }, Garden: { ...WALL, winter: '0.' },
  Grass: { ...YARD, puddle: .05 }, Paving: { ...YARD, puddle: .55 }, PathStone: { ...YARD, puddle: .6 }, Kerb: { ...YARD, puddle: .1 }, Hedge: { ...YARD, puddle: 0 }, PodiumStone: { ...YARD, puddle: .3 }, Water: { water: true }, Room: null
};
// 강물에 빗방울의 동그라미를 더하고, 흐린 날에는 물빛을 가라앉힌다
const water = f => f.replace('vec3 n=normalize(vec3(s.x*.30,1.,s.y*.30));', `vec2 wr=${RAINY('vW.xz*.5')}*smoothstep(75.,10.,d); s+=wr*.8; vec3 n=normalize(vec3(s.x*.30,1.,s.y*.30));`).replace('vec3 col=mix(deep,R,F);', 'deep=mix(deep,vec3(dot(deep,vec3(.3,.5,.2))),uWxA.x*.6); vec3 col=mix(deep,R,F);');
// 가로등 밑의 눈이 밤에 하얗게 타지 않게 등빛을 덜 받는다
const tune = f => f.includes('float wxWet=0.') ? f.replaceAll('uLamp*pool(vW)*', '(1.-.6*wxSnow)*uLamp*pool(vW)*').replaceAll('uLamp*pl*inN*', '(1.-.6*wxSnow)*uLamp*pl*inN*') : f;
export const makeWeather = o => new Weather({ U, city: [0, 0, .8], water, tune, surface: ({ name }) => { const n = name.split('.')[0]; return n in BED ? BED[n] : /^Flag/.test(n) ? { move: true } : WALL; }, ...o });
