import { U } from './look.js';
import { D } from './data.js';
import { Weather, RAINY } from '../../../../shared/weather.js';
// 독도의 날씨. 몇 km를 한눈에 보므로 wide로 켠다. '거친 날'은 물결의 세기라 바다 단추에 그대로 있고, 비나 눈과 함께 고를 수 있다
const FLAT = { reflect: false, puddle: 0 };
const BED = {
  // 물보라가 닿는 물가에는 쌓이지 않는다. vM: 모델의 꼭짓점 색(g 풀, a 자갈). 풀은 겨울 빛깔로 옮기고, 바위의 누른빛은 그대로 둔다
  Rock: { ...FLAT, winter: '0.', snow: 'smoothstep(5.,14.,vW.y+(z1.g-.5)*12.)*(.72+.28*smoothstep(.4,.6,z1.r))' },
  Grass: { ...FLAT, winter: '0.', snow: '.55*vT' }, Shrub: { ...FLAT, winter: '0.', snow: '.6' },
  Concrete: { puddle: .4, flip: false, snow: 'smoothstep(3.5,6.,vW.y+(z1.g-.5)*3.)*.85' }, HeliPad: { puddle: .4, flip: false, snow: '.12+.5*smoothstep(.5,.65,z1.g)', slush: '.5' }, Boat: { move: true, snow: '.7' }, Moving: { move: true }
};
const [lx, ly, lz] = D.lamp;   // 빛 무리는 등대 등에만 둔다. uPool은 땅에 번지는 불빛의 한가운데라 등이 있는 자리가 아니다
const water = f => f.includes('float calm=.27') ? f.replace('float calm=.27', `vec2 wr=vec2(0.); if(d<90.) wr=${RAINY('vW.xz*.5')}*smoothstep(90.,12.,d); s+=wr*.8; float calm=.27`).replace('vec3 col=mix(body,R,F);', 'body=mix(body,vec3(dot(body,vec3(.3,.5,.2)))*vec3(.90,1.03,1.06),uWxA.x*.55)*(1.+dot(wr,V.xz)*.8); vec3 col=mix(body,R,F);') : f;
export const makeWeather = ({ sunk, ...o }) => { const under = new Set(); sunk.forEach(g => g.traverse(m => m.material && under.add(m.material))); return new Weather({ U, wide: true, city: [0, 0, .06], water, lamps: () => [[lx, lz, -ly, 1]], surface: m => under.has(m) || /^(Window|Lantern|Rail)$/.test(m.name) ? null : BED[m.name] ?? FLAT, ...o }); };
