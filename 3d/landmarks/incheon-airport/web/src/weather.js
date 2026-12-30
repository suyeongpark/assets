import * as THREE from 'three';
import { Weather, PLOWED, RAINY } from '../../../../shared/weather.js';
import { U } from './look.js';
// 인천국제공항의 날씨. 활주로 끝까지 몇 km를 보므로 wide로 켠다. 재질의 이름은 ground.js와 tower.js가 붙인다
// 납작한 포장(ground.js의 flat)은 셰이더 하나를 uPart로 나눠 쓴다: 2 주차장, 3 계류장, 4 갓길, 5 유도로, 6 활주로, 7 도로, 8 유도로의 가장자리, 9 지하차도. vQ.x: 가운데에서 옆으로 떨어진 거리[m]
// 활주로와 유도로는 제설차가 밀어 검게 젖고, 밀어낸 눈은 갓길에 쌓인다. 넓은 계류장에는 눈이 얼룩으로 남는다
const WALL = { reflect: false, puddle: 0 }, SLUSH = PLOWED;
// 계류장의 눈 얼룩. 멀어지면 같은 조각이 되풀이되어 위장 무늬처럼 보이므로, 160m부터 대비를 줄여 650m에서는 고른 눈에 200~600m 크기의 느린 얼룩만 남긴다. 눈의 양은 .10이면 거의 없고 .30이면 거의 덮이므로 그 사이로 옮긴다
const LUMP = 'smoothstep(.60,.72,wxN(vW.xz))', SLOW = '(.56+.9*(texture2D(uN,vW.xz*.0043).r-.65)+.9*(texture2D(uN,vec2(.8*vW.x-.6*vW.z,.6*vW.x+.8*vW.z)*.0017).b-.65))';
const PATCH = `mix(.8*${LUMP},.10+.20*mix(${LUMP},${SLOW},smoothstep(160.,650.,cd)),smoothstep(110.,240.,cd))`;
const PLOW = `(uPart==6?.02+.75*smoothstep(29.4,30.4,abs(vQ.x)):uPart==4?.72+.28*z1.r:uPart==8?.45+.3*z1.b:uPart==3?${PATCH}:uPart==2?.62:uPart==9?.04:${SLUSH})`;
// 고가도로(tower.js의 Asphalt): 터미널 앞 15m는 사람이 다니는 보도다
const DECK = `mix(${SLUSH},.38+.22*z1.r,step(abs(vW.x),196.)*step(-vW.z,60.)*step(10.,vW.y)*step(-vW.z+14.-.0006*vW.x*vW.x,15.1))`;
const BED = {
  Grass: { ...WALL, winter: '0.', snow: '.72+.28*smoothstep(.34,.58,z1.g)' }, Lawn: { ...WALL, winter: '0.' }, Hills: { ...WALL, winter: '1.', snow: '.60' }, Wood: { ...WALL, winter: '1.', snow: '.55' }, Water: { water: true },
  Flat: { puddle: .5, flip: false, slush: '.75', snow: PLOW }, LINE: { ...WALL, flip: false, slush: '.75', snow: PATCH }, Asphalt: { puddle: .45, flip: false, slush: '.6', snow: DECK }, Paving: { puddle: .45, snow: '.62+.34*z1.r' },
  Bridge: { move: true, snow: '1.' }, Mud: { ...WALL, snow: '0.' }
};
const BARE = /^(Glass|RoofGlass|GlassIn|Frost|Name|Pole|LeafIn|Moss|Granite|FloorWood|Board|Desk|Lamp|LampWhite|LampRed|WarmLamp|Led|Screen|Shop|Media|SignYellow|SignText)$/;
// 바다: 빗방울의 동그라미가 일고, 흐리면 물빛이 가라앉는다
const water = f => f.replace('vec3 n=normalize(vec3(s.x*.26,1.,s.y*.26));', `if(d<90.) s+=${RAINY('vW.xz*.5')}*.9*smoothstep(90.,12.,d); vec3 n=normalize(vec3(s.x*.26,1.,s.y*.26));`).replace('vec3 col=mix(body,sky*.92,F);', 'body=mix(body,vec3(dot(body,vec3(.3,.5,.2)))*vec3(.94,1.03,1.04),uWxA.x*.6); vec3 col=mix(body,sky*.92,F);');
// 터미널 안(inHall)은 젖지도 쌓이지도 않는다. 지붕의 윗면(terminal.py의 roof_z)은 밖이므로 뺀다. 등 밑의 눈이 밤에 하얗게 타지 않게 등빛을 덜 받는다. 간접광용 하늘의 아래쪽은 땅에서 되비친 빛이므로 하늘보다 어둡게 한다
const tune = f => f.includes('*vec3(.60,.58,.50)') ? f.replace(/\}\s*$/, ' gl_FragColor.rgb*=mix(1.,.62,smoothstep(.10,-.2,normalize(vD).y)*uWxA.x); }')
  : f.includes('float wxWet=0.') ? f.replace('float wet=', '{ float ha=min(abs(vW.x)/330.,1.), hd=clamp((vW.z-60.)/132.,0.,1.); open*=1.-inHall(vW)*step(vW.y,23.5+14.3*pow(1.-ha*ha,.8)-10.5*(1.-.8*ha*ha)*pow(hd,1.6)); } float wet=').replaceAll('lampAt(vW)*(.42', 'lampAt(vW)*(1.-.55*wxSnow)*(.42') : f;
export const makeWeather = ({ dome, grove, ...o }) => {
  // 이곳의 나무는 네 철을 섞어 심었다(life.js). 눈이 오면 그 섞인 모습에서 겨울로 옮기고, 거두면 그대로 되돌린다
  const own = [0, .72, .28, 0], wood = { setSeason: w => grove.setSeason(Array.isArray(w) ? own.map((v, i) => v * w[1] + (i === 3 ? w[3] : 0)) : own), get snow() { return grove.snow; }, set snow(v) { grove.snow = v; } };
  return new Weather({ U, wide: true, city: [0, 0, .5], skies: [new THREE.Mesh(...dome)], trees: () => [wood], water, tune, surface: ({ name }) => BARE.test(name) ? null : BED[name] ?? WALL, ...o });
};
