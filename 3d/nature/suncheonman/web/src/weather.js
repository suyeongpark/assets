import * as THREE from 'three';
import { Weather, RAINY } from '../../../../shared/weather.js';
import { U, HEAD } from './look.js';
import { sky, envMat } from './sky.js';
// 순천만의 날씨. 멀리까지 한눈에 보므로 wide로 켠다. 재질의 이름은 ground.js, plants.js, life.js가 붙인다
// 땅: 갯벌은 짠물에 잠기지 않는 높은 곳부터 눈이 남고, 물기가 많은 골과 웅덩이(gR이 작은 곳)에는 쌓이지 않는다. 길은 사람과 차가 다녀 옅다. 비가 오면 갯벌은 이미 젖어 있으므로 웅덩이를 적게 둔다
const LAND = { puddle: .35, flip: false, slush: 'wetL?0.:.5*smoothstep(.45,-.35,(a.b*255.-40.)/8.)', snow: 'wetL?.85*smoothstep(.30,1.5,hh-uTide+(z1.r-.5)*1.6+(z2.b-.5)*.8)*smoothstep(.45,.85,gR):gR<.2?0.:mix(1.,.22+.3*z1.r,smoothstep(.25,.7,wd*1.25))*(1.-.7*smoothstep(.45,-.35,(a.b*255.-40.)/8.))' };
// 갈대는 이삭과 윗면에만 옅게 얹혀 마른 빛깔이 비친다
const DRY = { reflect: false, puddle: 0 }, BED = { Land: LAND, Canopy: { ...DRY, snow: '.44*smoothstep(.2,1.,sideK)*smoothstep(.34,.66,texture2D(uN,vW.xz*.093).g*.6+texture2D(uN,vW.zx*.021).r*.4)' }, Reed: { ...DRY, snow: 'mix(.25,.75,vT.y)*smoothstep(.45,.95,vT.x)' }, Wall: { ...DRY, snow: '.55*smoothstep(.6,1.,vT.x)' }, Tree: { ...DRY, snow: '(.04+.34*smoothstep(.50,.70,texture2D(uN,vW.xz*.061+vW.y*.09).g*.6+texture2D(uN,vW.zx*.23).r*.4))*step(.5,vT.x)' }, Tuft: { ...DRY, snow: '.6*smoothstep(.3,1.,vT.x)' },
  Planks: { puddle: .3, slush: '.4', flip: false, snow: '.3+.45*smoothstep(1.1,1.5,abs(vP.x-1.5))' }, Boat: { move: true } };
const water = f => f.replace('vec2 s=slope(p,d)*ruf;', `vec2 s=slope(p,d)*ruf+${RAINY('p*.5')}*smoothstep(90.,10.,d)*1.4;`);
export const makeWeather = ({ lamps, ...o }) => new Weather({ U, wide: true, city: [.22, -.98, .3], water, skies: [new THREE.Mesh(sky.geometry, envMat)], lamps: () => lamps,
  // 등불 그림의 밖에서는 가장자리의 빛깔이 하늘 끝까지 늘어지므로 0으로 둔다
  glow: { code: HEAD.replace('precision highp sampler2D;', '') + 'vec3 wxGlow(vec3 w){ vec2 q=nuv(w.xz),e=smoothstep(.5,.49,abs(q-.5)); return vec3(1.,.66,.34)*uLamp*texture2D(tL,q).r*e.x*e.y*.5*exp(-max(w.y-4.,0.)*.12); }' }, ...o, surface: ({ name }) => BED[name] ?? DRY });
