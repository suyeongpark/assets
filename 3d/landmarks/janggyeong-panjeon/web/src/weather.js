import { Weather } from '../../../../shared/weather.js';
import { U, HEAD, LANTERNS } from './look.js';
// 장경판전의 날씨. 겨울은 이미 눈이 쌓인 모습(uSnow)이므로, 비나 눈이 오면 그 눈을 걷고 날씨의 눈만 남긴다
// 마당의 흙에는 얕은 웅덩이가 고인다. 보안문에서 판전 사이로 이어지는 가운데 길은 쓸어서 눈이 옅고, 먼 숲은 나무 사이로 땅이 비쳐 어둡다
const SWEPT = '(1.-.72*smoothstep(1.9+1.2*z1.r,.7,abs(vW.x))*step(-24.,vW.z)*step(vW.z,34.))', YARD = 'texture2D(uYard,(vec2(vW.x,-vW.z+40.)+136.)/272.).r', FAR = 'smoothstep(170.,330.,length(vW.xz))';
const BED = { Land: { puddle: .62, snow: `${SWEPT}*mix(1.-.10*${YARD},.44+.30*smoothstep(.0,.3,-g.z*.8-g.x*.4),${FAR})` }, Ground: { puddle: .62, snow: SWEPT }, Stone: { puddle: .3, snow: SWEPT } };
export const makeWeather = o => new Weather({ U, city: [0, 0, .12], glow: { code: HEAD.replace(/float grit[^\n]*\n/, '') + 'vec3 wxGlow(vec3 w){ return lamps(w,vec3(0.,1.,0.))*1.4; }' }, lamps: () => LANTERNS, ...o,
  surface: ({ name }) => { const n = name.split('.')[0]; return BED[n] ?? (n === 'Bird' || n === 'Paper' ? { move: true } : { reflect: false, puddle: 0 }); } });
