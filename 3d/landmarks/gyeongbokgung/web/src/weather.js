import { Weather, RAINY } from '../../../../shared/weather.js';
import { RINGF } from './look.js';
import { GY } from './land.js';
import { KITS } from './model.js';
// 날씨. 등줄이 비추는 전각 둘레의 비와 눈, 어도의 등불과 큰길의 가로등 밑이 밤에 빛난다
const GLOW = { code: 'uniform float uLamp; uniform vec3 uTw;' + RINGF.replace('float upl(vec3 w, vec3 n)', 'float uplAir(vec3 w)').replace('max(dot(n,L/r)*.92+.08,0.)', '.55') + 'vec3 wxGlow(vec3 w){ return uTw*uplAir(w)*uLamp*1.5; }' };
// 바닥마다 고이는 물의 양. 사람이 다니는 어도와 마당 가운데는 눈이 옅고, 큰길은 치워서 길가에만 남는다
const BED = { Paving: 1, Granite: .6, Stone: .5, WhiteG: .3, Sago: .5, Soil: .12, Slab: .8, Grass: .05, Plaza: .8, Land: .4, Road: .55 };
const WALKED = '1.-.62*smoothstep(6.5+2.5*z1.r,2.5,abs(vW.x))*step(-290.,vW.z)*step(vW.z,62.)*step(vW.y,1.2)',
  PLOWED = 'mix(.45,mix(.0,1.,smoothstep(1.9,.5,vR.z-abs(vR.x)+(z2.r-.5)*1.6))*smoothstep(.5,1.,vM),step(15.,vR.w))';
const surface = ({ name }) => { const n = name.split('.')[0]; return n in BED ? { puddle: BED[n], ...KITS[1].includes(n) && { snow: WALKED }, ...n === 'Road' && { snow: PLOWED, slush: '.75', reflect: false } } : { reflect: false, puddle: 0 }; };
// 못에 떨어지는 빗방울이 비친 모습을 흔든다
const water = f => f.replace('vec2 uv=vU.xy/vU.w', `vec2 wr=${RAINY('p*.5')}*smoothstep(75.,10.,dist); rp+=wr*.020; vec2 uv=vU.xy/vU.w`)
  .replace(/gl_FragColor=vec4\(hazed\(([^]*?),vW\),1\.\);/, (m, c) => `gl_FragColor=vec4(hazed(${c}*(1.+dot(wr,V.xz)*.55),vW),1.);`);
// 처마 밑 그늘의 되풀이문(ao)을 break가 없는 같은 식으로 바꾼다. 그대로 두면 처음 그릴 때 0.13초를 더 멈춘다
const tune = f => f.replace(/for\(int i=0;i<10;i\+\+\)(\{ vec4 A=uRA\[i\]; [^;]*;) if\((.*?)&&(.*?)&&(.*?)\) \{ a\*=\.78; break; \} \}/, '{ float hid=0.; for(int i=0;i<10;i++)$1 hid+=float($2)*float($3)*float($4); } if(hid>0.) a*=.78; }');
// lanterns: 궁궐의 등불 [x, y, z, 세기]. 모델을 읽은 뒤에 찬다   street: 큰길 가로등의 자리 [x, z]
export const makeWeather = ({ lanterns, street, ...o }) => {
  let lights = null;
  return new Weather({ layer: 1, glow: GLOW, lamps: () => lights ??= [...lanterns, ...street.map(([x, z]) => [x, GY(x, z) + 7.1, z, 1])], water, city: [0, 1], surface, tune, ...o });
};
