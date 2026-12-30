import { U } from './look.js';
import { rows } from './land.js';
import { Weather, RAINY } from '../../../../shared/weather.js';
// 성산일출봉의 날씨. 몇 km를 한눈에 보므로 wide로 켠다
const FLAT = { reflect: false, puddle: 0 };
const BED = {
  // 물보라가 닿는 바위와 물에 잠기는 너럭바위, 모래에는 쌓이지 않는다
  Rock: { ...FLAT, snow: 'smoothstep(4.,12.,vW.y+(z1.g-.5)*10.)*(1.-.35*vM.y)' }, Ground: { ...FLAT, snow: 'smoothstep(1.5,3.2,vW.y-uTide+(z1.g-.5)*2.4)*(1.-isPool)*(1.-.3*vM.y)' },
  Trail: { puddle: .3, flip: false, snow: '.25+.5*smoothstep(.42,.62,z1.g)', slush: '.35' }, Leaf: { ...FLAT, flip: false, snow: '.62' }, Reed: { ...FLAT, flip: false, snow: '.40' }, Boat: { move: true, snow: '.7' }, Lump: { ...FLAT, snow: 'smoothstep(2.,5.,vW.y+(z1.g-.5)*3.)' }
};
const water = f => f.includes('float calm=.27;') ? f.replace('float calm=.27;', `vec2 wr=vec2(0.); if(d<90.) wr=${RAINY('vW.xz*.5')}*smoothstep(90.,12.,d); s+=wr*.8; float calm=.27;`).replace('vec3 col=mix(body,R,F);', 'body=mix(body,vec3(dot(body,vec3(.3,.5,.2)))*vec3(.90,1.03,1.06),uWxA.x*.55)*(1.+dot(wr,V.xz)*.8); vec3 col=mix(body,R,F);') : f;
export const makeWeather = o => { const L = rows('lamps', 3).map(v => [v[0], v[2], -v[1], .8]); return new Weather({ U, wide: true, city: [-1, -.3, .3], water, lamps: () => L, surface: m => BED[m.name] ?? FLAT, ...o }); };
