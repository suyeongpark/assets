import * as THREE from 'three';
import { Weather, PLOWED, RAINY, STREET, WALKWAY } from '../../../../shared/weather.js';
import { U, HEAD } from './look.js';
// 청계천의 날씨. 물은 얼지 않고 빗방울의 동그라미만 인다. 다리 밑에는 비도 눈도 들지 않는다
// 재질의 이름은 stream.js, grass.js, city.js가 붙인다. 셰이더를 나눠 쓰는 묶음(stream.js의 KITS)은 uPart로 가린다: 산책로의 돌바닥은 사람이 다녀 눈이 옅고, 아스팔트는 치워서 젖어 있다
const WALL = { reflect: false, puddle: 0 }, STONE = { snow: '(uPart==1||uPart==2)?.62+.38*z1.r:1.' }, METAL = { ...WALL, slush: 'uPart==2?.75:0.', snow: `uPart==2?.4*${PLOWED}:1.` };
// 광장의 분수 못과 물길 모형, 폭포의 턱은 물이 흐르므로 그 밑의 돌에는 눈이 쌓이지 않는다
const UNDER = { ...WALL, snow: '(vW.x<82.6&&vW.y<-.04&&(vW.x>63.2||vW.y>-.3)&&vW.x>-4.3)?0.:1.' };
const BED = {
  Dark: UNDER, Granite: UNDER,
  Road: STREET, Walk: WALKWAY, Land: { puddle: .4 }, Lane: { ...WALL, slush: '.75', snow: PLOWED }, Ashlar: { ...STONE, puddle: 0 }, Old: { ...STONE, puddle: 0 }, OldSlab: { ...STONE, puddle: .35 }, Pave: { ...STONE, puddle: .55 }, Flag: { ...STONE, puddle: .6 },
  Metal: METAL, Steel: METAL, Asphalt: METAL, Wood: METAL, Spiral: METAL, Lamp: METAL, Globe: METAL, Warm: METAL, Cool: METAL, Bank: { ...WALL, winter: '0.' }, Bed: null, Rail: null,
  // 풀과 갈대는 마른 짚빛으로, 관목과 담쟁이, 꽃은 진 빛깔로 옮기고 끝에 눈을 얹는다   vG.z: 0 잎, 1 이삭과 꽃, 2 관목과 담쟁이
  Grass: { move: true, winter: 'vG.z>1.5||vG.z>.5&&vCo.a>.5?1.:0.', snow: '(vG.z>1.5?.95:.55)*vG.x' }, Lantern: { move: true, snow: '.8' }
};
// 물: 빗방울의 동그라미를 물결에 더하고, 흐린 날에는 조금 더 되비친다. 물막과 물기둥(falls.js)은 그대로 둔다
const water = f => f.replace('vec3 n=normalize(vec3(s.x,1.,s.y)); float c=', `vec2 wr=${RAINY('vW.xz*.5')}*smoothstep(70.,8.,d); s+=wr*.42; vec3 n=normalize(vec3(s.x,1.,s.y)); float c=`).replace('gl_FragColor=vec4(hz*A,A);', 'hz*=1.+dot(wr,V.xz)*.7; gl_FragColor=vec4(hz*A,A);');
// 물은 빛깔에 투명도를 곱해 그리므로 먼 곳을 묻는 빛깔에도 곱한다. 간접광용 하늘의 아래쪽은 땅에서 되비친 빛이므로 하늘보다 어둡게 한다. 가로등과 낮은 등 밑의 눈은 하얗게 타지 않게 등빛을 덜 받는다
const tune = f => f.includes('uPl;') ? f.replace('mix(gl_FragColor.rgb,k.rgb,k.a); }', 'mix(gl_FragColor.rgb,k.rgb*gl_FragColor.a,k.a); }') : f.includes('float gy=dot(c') ? f.replace(/\}\s*$/, ' gl_FragColor.rgb*=mix(vec3(1.),vec3(.78,.74,.68),smoothstep(.12,-.2,normalize(vD).y)*uWxA.x); }')
  : f.includes('float wxWet=0.') ? f.replace('diffuseColor.rgb*lm.rgb*uLmK', 'diffuseColor.rgb*(1.-.55*wxSnow)*lm.rgb*uLmK').replace('diffuseColor.rgb*low(', 'diffuseColor.rgb*(1.-.45*wxSnow)*low(') : f;
export const makeWeather = ({ dome, ...o }) => new Weather({ U, city: [0, 0, 1], skies: [new THREE.Mesh(...dome)], glow: { code: HEAD + 'vec3 wxGlow(vec3 w){ return low(w,1.)*.8; }' }, water, tune, surface: ({ name: n }) => n in BED ? BED[n] : WALL, ...o });
