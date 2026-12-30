import { U } from './look.js';
import { Weather, RAINY, PLOWED, STREET, WALKWAY } from '../../../../shared/weather.js';
// 광안대교의 날씨. 몇 km를 한눈에 보므로 wide로 켠다. 이름은 재질을 만드는 곳에서 붙인다
const FLAT = { reflect: false, puddle: 0 };
const BED = {
  Land: { ...FLAT, winter: '0.', snow: 'mix(1.,.45+.45*smoothstep(.40,.62,z1.g),town(vW.xz))' },      // 시가지의 바닥은 다니는 자리가 많아 얼룩지게 남는다
  Hill: { ...FLAT, winter: '1.', snow: '.62-.30*smoothstep(.35,.7,l1)' },
  // 파도가 밀려오는 모래에는 쌓이지 않는다. vB.x: 물가에서 떨어진 거리[m]
  Beach: { ...FLAT, flip: false, snow: 'smoothstep(8.5,13.,vB.x+(z1.b-.5)*7.)*(.72+.28*smoothstep(.35,.6,z1.g))' }, Sand: { ...FLAT, snow: 'smoothstep(.45,.70,vB.y)' },
  Pave: { puddle: .45, flip: false, snow: '.40+.45*smoothstep(.42,.62,z1.g)', slush: '.25' }, Quay: { puddle: .4, flip: false, snow: 'mix(1.,.10,step(2.6,abs(vB.y))*step(abs(vB.y),5.2))', slush: '.35' },      // 부두 산책로의 자전거길은 치운다
  Lot: { puddle: .5, flip: false, snow: '.25+.5*smoothstep(.45,.65,z1.g)', slush: '.5' }, Grass: { ...FLAT, winter: '0.' }, Street: STREET, Walk: WALKWAY,
  Boat: { move: true, snow: '.8' }
};
// 바다: 빗방울 동그라미가 일고 흐리면 물빛이 잿빛으로 옮겨 간다. 비친 다리의 불빛은 비가 오면 조금 더 번진다. 파도가 치는 물가도 같은 식을 쓴다
const water = f => f.includes('float calm=.30;') ? f.replace('float calm=.30;', `vec2 wr=vec2(0.); if(d<90.) wr=${RAINY('vW.xz*.5')}*smoothstep(90.,12.,d); s+=wr*.8; float calm=.30;`).replace('vec3 col=mix(deep,R,F);', 'deep=mix(deep,vec3(dot(deep,vec3(.3,.5,.2)))*vec3(.92,1.03,1.06)*1.1,uWxA.x*.6)*(1.+dot(wr,V.xz)*.8); vec3 col=mix(deep,R,F);').replace('.6+far*.9)', '.6+far*.9+uWxB.x*.6)') : f;
export const makeWeather = ({ part, heads, ...o }) => {
  // 위층의 찻길은 치워서 가장자리에만 남고 젖어 있다. 아래층은 위층이 덮는다(깊이 맵)
  const road = ['Asphalt', 'Marking'].map(n => 'uPart==' + part(n)).join('||'), deck = { flip: false, puddle: .5, slush: `(${road})?.75:0.`, snow: `(${road})?max(${PLOWED},.8*smoothstep(8.6,9.8,abs(vW.z)+(wxN(vW.xz)-.64)*4.)*step(abs(vW.x),1000.)):1.` };
  return new Weather({ U, wide: true, city: [0, -1, 1.1], water, lamps: () => [...heads().map(h => [h.x, h.y, h.z, .8])],
    surface: m => { const n = m.name.split('.')[0], k = m.userData.kit; if (n === 'Wake' || k === 'thin') return null; return k === 'main' ? (n === 'Asphalt' ? deck : { ...deck, puddle: 0 }) : BED[n] ?? FLAT; }, ...o });
};
