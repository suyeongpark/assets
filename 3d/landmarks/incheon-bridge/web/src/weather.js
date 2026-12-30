import { G } from './geo.js';
import { U } from './look.js';
import { Weather, RAINY, PLOWED } from '../../../../shared/weather.js';
// 인천대교의 날씨. 몇 km를 한눈에 보므로 wide로 켠다. '해무'는 이 페이지가 전부터 그리던 안개층(look.js의 fogK)이라, 모듈은 거들지 않고 이름만 단추에 붙인다
// 재질의 성질. 이름은 재질을 만드는 곳에서 붙인다. 다리의 재질은 셰이더를 나눠 쓰므로 uPart로 가른다. 물거품과 가는 줄에는 쌓지 않는다
const FLAT = { reflect: false, puddle: 0 };
const BED = {
  // 시가지의 길은 치워 지붕보다 옅다. rw와 air는 land.js의 색에서 셈한 길의 가운데까지의 거리와 비행장인 정도
  Land: { ...FLAT, winter: '0.', snow: `mix(1.,${PLOWED},smoothstep(13.,7.,rw)*(1.-air))` },
  Hill: { ...FLAT, winter: '1.', snow: '.62-.30*smoothstep(.35,.7,l1)' },
  // 하루 두 번 잠기는 갯벌은 물이 잘 닿지 않는 높은 곳에만 쌓인다. gone은 물의 깊이
  Mud: { ...FLAT, snow: 'smoothstep(1.4,4.2,-gone+(m0-.5)*2.5)*.85*(1.-pud)' },
  Runway: { ...FLAT, snow: PLOWED, slush: '.6' },
  Ship: { move: true, snow: '.8' }, Vehicle: { move: true }
};
const water = f => f.includes('float calmK=') ? f.replace('float calm=.29;', `vec2 wr=vec2(0.); if(d<90.) wr=${RAINY('vW.xz*.5')}*smoothstep(90.,12.,d); s+=wr*.8; float calm=.29;`).replace('vec3 col=mix(body,R', 'body=mix(body,vec3(dot(body,vec3(.3,.5,.2)))*vec3(.92,1.03,1.05),uWxA.x*.6)*(1.+dot(wr,V.xz)*.8); vec3 col=mix(body,R') : f;
export const makeWeather = ({ part, ...o }) => {
  // 찻길은 치워서 가장자리에만 남고 젖어 있다. 사장교 구간(가운데에서 740m)은 곧아서 가장자리를 알 수 있고, 나머지는 군데군데만 남긴다
  const road = ['Asphalt', 'Marking', 'Yellow'].map(n => 'uPart==' + part(n)).join('||'), deck = { flip: false, puddle: .5, slush: `(${road})?.75:0.`, snow: `(${road})?max(${PLOWED},.8*smoothstep(13.9,15.2,abs(vW.z)+(wxN(vW.xz)-.64)*4.)*step(abs(vW.x),740.)):1.` };
  return new Weather({ U, wide: true, city: [.8, -.6, .8], own: { 해무: {} }, water, lamps: () => G.lamps.map(([x, y, z]) => [x, z, -y, 1]),
    surface: m => { const n = m.name.split('.')[0], k = m.userData.kit; if (n === 'Wake' || k === 'thin') return null; return k === 'deck' ? (n === 'Asphalt' ? deck : { ...deck, puddle: 0 }) : BED[n] ?? FLAT; }, ...o });
};
