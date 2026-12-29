import { U } from './look.js';
import { Weather, PLOWED, STREET } from '../../../../shared/weather.js';
// 광장의 날씨. 바닥마다 고이는 물의 양과 눈이 쌓이는 정도. 재질의 이름은 model.js, ground.js, city.js가 붙인다
const BED = { Paver: .85, PaverRound: .8, PaverRamp: .3, PaverDark: 1, Paving: .9, Granite: .5, Channel: 1, Wood: .25, Curb: .2, Steel: 0, SteelDark: 0, White2: 0, Lawn: .05, Bed: .05, Dirt: .12, Ground: .5, Road: .5, Walk: .5 };
// 사람이 다니는 곳은 눈이 옅다: 분수 서쪽과 동쪽의 길, 세종대왕상부터 북쪽의 가운데 길. sq(vW): 광장 좌표
const lane = (u, w) => `smoothstep(${(w + 1).toFixed(1)}+z1.r*1.5,${(w * .5).toFixed(1)},abs(sq(vW).x-(${u.toFixed(1)})))`, WALKED = `1.-.74*max(${lane(9.4, .9)},mix(${lane(-14.8, 1.6)},${lane(-7, 3.6)},smoothstep(112.,128.,sq(vW).y)))`;
const SNOW = {
  Paver: { snow: WALKED },
  Channel: { snow: '0.' },      // 역사물길의 물
  // 찻길은 치워서 젖어 있고 차선 사이와 길가에만 남는다(STREET)   vK: 땅의 종류(1 찻길, 4 물)
  Road: { slush: STREET.slush, snow: STREET.snow }, Ground: { slush: 'step(.5,vK)*step(vK,1.5)*.7', snow: `vK>.5&&vK<1.5?${PLOWED}:vK>3.5?0.:1.` },
  Walk: { snow: 'vSr.w>1.5?1.:.34+.66*smoothstep(1.2+z1.r,.3,vSr.x)' }      // 보도의 눈은 차도 쪽에 밀어 둔다
};
// 글자를 새긴 비탈은 비워 둔다. 같은 묶음(model.js의 KITS)은 셰이더를 나눠 쓰므로 함께 적는다. 글자 재질과 비스듬한 받침돌이 들어 있다
const STEEP = /^(Dark|Plaster|Gold|PedestalDark|Bronze.*|Uplight|DoorGlow|Nozzle|StepLight|Sign.*|GLine|Ink.*|GardenLamp|PedestalLight|Lattice)$/;
const surface = ({ name: n }) => n === 'Glass' ? null : n in BED ? { puddle: BED[n], flip: false, ...SNOW[n] } : { reflect: false, puddle: 0, ...STEEP.test(n) && { snow: 'smoothstep(.80,.96,g.y)' } };
// 가로등 밑의 눈이 밤에 하얗게 타지 않게 등빛을 덜 받는다(street.js의 lit)
const tune = f => f.includes('float wxWet=0.') ? f.replace('diffuseColor.rgb*lm.rgb*uLmK', 'diffuseColor.rgb*(1.-.55*wxSnow)*lm.rgb*uLmK') : f;
export const makeWeather = o => new Weather({ U, city: [0, 0, .7], surface, tune, ...o });
