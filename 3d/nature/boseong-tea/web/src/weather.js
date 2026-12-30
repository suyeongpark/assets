import { Weather } from '../../../../shared/weather.js';
import { U, HEAD } from './look.js';
import { D, height } from './data.js';
// 보성 녹차밭의 날씨. 골짜기를 한눈에 보므로 wide로 켠다. 땅과 이랑, 건물은 겨울의 눈을 스스로 그리므로(uSnow) 이 모듈은 눈을 쌓지 않는다. 비가 오면 그 눈을 걷는다(main.js)
const WALL = { reflect: false, puddle: 0, snow: '0.' }, BED = { Land: { puddle: .5, flip: false, snow: '0.' }, Wood: { ...WALL, reflect: true }, Leaf: { move: true } };
// 웅덩이는 길과 마당에만 생긴다. gPath: 땅 그림에서 길인 정도(land.js)
const tune = f => f.includes('gPath') ? f.replace('.16*(1.-uWxK)', '.16*(1.-uWxK*smoothstep(.3,.8,gPath))+.2*(1.-smoothstep(.3,.8,gPath))') : f;
export const makeWeather = o => new Weather({ U, wide: true, city: [.7, .7, .15], tune, base: () => Math.max(-60, height(o.ctl.target.x, -o.ctl.target.z)), lamps: () => D.lamps.map(([x, y]) => [x, height(x, y) + 3, -y, .7]),
  glow: { code: HEAD + 'vec3 wxGlow(vec3 w){ vec2 p=vec2(w.x,-w.z); float e=festAt(p); return e>.001?fest(p)*e*.35:vec3(0.); }' }, ...o, surface: ({ name }) => BED[name] ?? WALL });
