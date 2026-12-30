import { Weather, PLOWED } from '../../../../shared/weather.js';
import { U, HEAD, RINGF } from './look.js';
// 숭례문의 날씨. 재질의 이름은 문 모델(gate.js)과 ground.js, traffic.js가 붙인다
// 찻길은 치워서 길가에만 눈이 남고 젖어 있다. 광장의 한가운데와 시장 골목은 사람이 다녀 옅고, 남산의 숲은 나무 사이로 땅이 비쳐 어둡다. mk: 땅 그림(r 찻길, g 잔디, b 포장, g와 b 물)
const LAND = { puddle: .5, flip: false, slush: '.75*mk.r', snow: `(1.-mk.g*mk.b*(1.-mk.r))*mix(mix(1.,.50,mk.b*(1.-mk.g)*(.5+.5*z1.r)),${PLOWED}+.45*smoothstep(.6,1.,kb)*smoothstep(.58,.74,wxN(vW.xz*.05)),mk.r)*mix(1.,.55,smoothstep(150.,420.,mx)*max(mk.g,hill))` };
const BED = { Land: LAND, Mark: { puddle: .5, flip: false, slush: '.75', snow: PLOWED }, Sand: { puddle: .5, snow: 'uSn*(1.-.45*smoothstep(3.6,1.6,abs(vW.x)))' }, Grass: { puddle: .1, snow: 'uSn' }, Paver: { puddle: .5, snow: 'uSn' } };
const WALL = { reflect: false, puddle: 0 }, GATE = { ...WALL, snow: 'uSn' };      // uSn: 재질마다 눈이 쌓이는 정도(gate.js). 깃발과 옷, 등에는 쌓이지 않는다
export const makeWeather = o => new Weather({ U, city: [0, 0, .7], glow: { code: HEAD + RINGF + 'vec3 wxGlow(vec3 w){ return uTw*uLamp*upl(w,vec3(0.,1.,0.))*1.5; }' }, ...o,
  surface: m => { const n = m.name.split('.')[0]; return BED[n] ?? (n === 'Vehicle' ? { move: true, snow: '1.-vCm.z' } : m.userData.gate ? GATE : WALL); } });
