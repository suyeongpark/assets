import * as THREE from 'three';
import { Weather, PLOWED, RAINY } from '../../../../shared/weather.js';
import { U } from './look.js';
// 롯데월드타워의 날씨. 타워에서 십몇 km를 한눈에 보므로 wide로 켠다. 재질의 이름은 모델(tower.js, fold.js)과 ground.js, city.js, life.js, deck.js가 붙인다
// 찻길은 치워서 젖어 있고, 보도와 벽돌 광장은 사람이 다녀 눈이 옅다. kB: 땅의 종류(ground.js. 찻길, 보도, 광장, 등불의 웅덩이)   vP: 한강 다리의 교각인지. 유리 외벽에는 눈이 붙지 않는다
const WALL = { reflect: false, puddle: 0 }, SLUSH = PLOWED, PAINT = { ...WALL, flip: false, slush: '.75', snow: PLOWED };
const BED = {
  Land: { puddle: .55, flip: false, slush: '.75*kB.x', snow: `mix(mix(.70+.30*smoothstep(.36,.58,z1.g),.60+.34*z1.r,max(kB.y,kB.z)),${SLUSH},kB.x)`, winter: '0.' }, Bank: { ...WALL, winter: '0.' }, Hill: { ...WALL, winter: '1.', snow: '.60' }, Span: { ...WALL, flip: false, slush: '.75*step(vP,.5)*step(.7,abs(vN0.y))', snow: `vP<.5?${SLUSH}:1.` },
  Mark: PAINT, StPaint: PAINT, StTactile: { ...WALL, snow: '.6' }, StHedge: { ...WALL, winter: '.6' }, StFlower: { ...WALL, winter: '0.' }, Fold_ride: { move: true }
};
const BARE = /^(Glass|LobbyGlass|ShopGlass|StShop|StPane|Fin|SeamLED|Cable|Pole|Room)$/;
// 호수와 한강: 빗방울의 동그라미가 일고, 흐리면 물빛이 가라앉는다
const water = f => f.replace('vec3 n=normalize(vec3(s.x*.22,1.,s.y*.22));', `vec2 wr=vec2(0.); if(d<90.) wr=${RAINY('vW.xz*.5')}*smoothstep(90.,12.,d); s+=wr*.9; vec3 n=normalize(vec3(s.x*.22,1.,s.y*.22));`).replace('vec3 col=mix(deep,R,F);', 'deep=mix(deep,vec3(dot(deep,vec3(.3,.5,.2)))*vec3(.92,1.03,1.06),uWxA.x*.6); vec3 col=mix(deep,R,F);');
// 땅의 등빛은 눈이 쌓이기 전의 빛깔로 셈하므로(look.js의 kit) 쌓인 눈의 빛깔로 다시 셈한다. 간접광용 하늘의 아래쪽은 땅에서 되비친 빛이므로 하늘보다 어둡게 한다
const tune = f => f.includes('c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.62)') ? f.replace(/\}\s*$/, ' gl_FragColor.rgb*=mix(1.,.62,smoothstep(.10,-.2,normalize(vD).y)*uWxA.x); }')
  : f.includes('float wxWet=0.') && f.includes('uG0') ? f.replace('#include <emissivemap_fragment>', 'if(wxSnow>.01&&uPart==0) totalEmissiveRadiance=mix(totalEmissiveRadiance,diffuseColor.rgb*(vec3(1.,.80,.56)*uLamp*(kB.w*.55+kB.z*.10)+vec3(1.,.62,.34)*uCity*.022),wxSnow);\n#include <emissivemap_fragment>')
  // 놀이섬과 건물의 등빛도 같은 까닭으로, 눈이 쌓인 곳은 밝기만 남기고 눈의 빛깔로 물들인다
  : f.includes('float wxWet=0.') ? f.replace('#include <emissivemap_fragment>', 'if(wxSnow>.01) totalEmissiveRadiance=mix(totalEmissiveRadiance,diffuseColor.rgb*vec3(1.,.84,.64)*min(1.7*dot(totalEmissiveRadiance,vec3(.3,.5,.2)),.5),wxSnow);\n#include <emissivemap_fragment>') : f;
// 탑의 조명이 가까이 내리는 비와 눈을 물들인다
const glow = { code: 'uniform vec3 uC1,uC2; uniform float uLamp; vec3 wxGlow(vec3 w){ float r=max(0.,length(w.xz)-mix(44.,14.,clamp(w.y/555.,0.,1.))); return mix(uC1,uC2,.5+.5*sin(w.y*.011))*uLamp*.55*exp(-r/45.); }' };
export const makeWeather = ({ dome, ...o }) => new Weather({ U, wide: true, city: [0, 0, 1], leaf: '가을', skies: [new THREE.Mesh(...dome)], water, tune, glow, surface: ({ name }) => { const n = name.split('.')[0]; return BARE.test(n) ? null : BED[n] ?? WALL; }, ...o });
