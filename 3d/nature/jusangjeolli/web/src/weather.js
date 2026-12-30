import { U } from './look.js';
import { Weather, RAINY, PLOWED } from '../../../../shared/weather.js';
// 주상절리대의 날씨. 산방산과 한라산까지 보이므로 wide로 켠다. 너울이 적시는 바위(wv: 흐르는 물, 젖은 정도)에는 눈이 쌓이지 않는다
const FLAT = { reflect: false, puddle: 0 }, DRY = '(1.-smoothstep(.05,.5,max(wv.x,wv.y)))';
const BED = {
  // 바위와 잎은 화면을 여러 겹 덮으므로 가벼운 식(move)으로 젖고 쌓이게 한다. 장마다 2ms쯤 덜 든다
  Rock: { move: true, snow: `${DRY}*smoothstep(3.,9.,vW.y+(texture2D(uN,vW.xz*.043).g-.5)*6.)*(.6+.9*texture2D(uN,vW.xz*.31+vW.y*.17).r)` }, Soil: { ...FLAT, winter: '0.', snow: `${DRY}*(1.-.45*smoothstep(.35,.65,vD.x))` }, Far: { ...FLAT, winter: '0.' }, Field: { ...FLAT, winter: '0.', snow: '.8' },
  Walk: { puddle: .4, snow: '.30+.45*smoothstep(.42,.62,z1.g)', slush: '.35' }, Road: { puddle: .5, snow: PLOWED, slush: '.7' }, Deck: { puddle: .3, flip: false, snow: '.45+.4*smoothstep(.40,.60,z1.g)', slush: '.25' },
  Leaf: { move: true, snow: '.9*vD.y' }, Boat: { move: true, snow: '.7' }, Moving: { move: true }
};
const water = f => f.includes('vec3 n=normalize(vec3(s.x*.27-sw.x') ? f.replace('vec3 n=normalize(vec3(s.x*.27-sw.x', `vec2 wr=vec2(0.); if(d<90.) wr=${RAINY('vW.xz*.5')}*smoothstep(90.,12.,d); s+=wr*.8; vec3 n=normalize(vec3(s.x*.27-sw.x`).replace('vec3 col=mix(body,R,F);', 'body=mix(body,vec3(dot(body,vec3(.3,.5,.2)))*vec3(.90,1.03,1.06),uWxA.x*.55)*(1.+dot(wr,V.xz)*.8); vec3 col=mix(body,R,F);') : f;
export const makeWeather = o => new Weather({ U, wide: true, city: [0, -1, .4], water, surface: m => m.name === 'Lava' ? null : BED[m.name] ?? FLAT, ...o });
