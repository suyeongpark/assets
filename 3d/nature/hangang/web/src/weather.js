import { U } from './look.js';
import { Weather, RAINY } from '../../../../shared/weather.js';
// 한강의 날씨. 1단위가 100m이고 20km 위에서도 몇 미터 앞에서도 보므로 wide로 켠다
// 재질의 성질. 이름의 첫 낱말이 무엇의 재질인지를 나타낸다(look.js). kit으로 묶은 재질끼리는 puddle만 다르게 할 수 있어 uPart로 가른다
const LAND = { reflect: false, puddle: 0, winter: 'uPart==1?1.:kB.x',
  // 숲에서는 나뭇가지 사이로 땅이 비쳐 어둡고, 눈은 볕이 덜 드는 북서쪽 비탈과 평평한 마루, 트인 땅에 남는다. 시가지의 길은 치워서 지붕보다 옅다
  snow: 'uPart==1?.62:mix(1.-.34*smoothstep(.5,.1,cov(vW.xz,-.6).r)*smoothstep(.02,.11,cov(vW.xz,5.4).r),.04+.44*smoothstep(.0,.26,-g.z*.8-g.x*.45)+.26*smoothstep(.980,.997,g.y)+.5*(z1.g-.6),kB.x)' };
// 찻길은 치워서 길가에만 남고 젖어 있다. 다리의 보도는 사람이 다녀 옅다. vL4: 안쪽 끝, 차로 폭, 차로 수   vK.w: 선로인지
const DECK = { flip: false, slush: 'uPart==0&&vK.w<.5?.75:0.', snow: 'uPart==0?(vK.w>.5?.5:mix(smoothstep(-.3,1.3,abs(vR.y)-vL4.x-vL4.y*(vR.y>0.?vL4.z:vL4.w)+(z2.r-.5)*1.2),.10,smoothstep(60.,400.,cd))):vQ.z>.5&&vQ.z<1.5?.45:1.' };
// 공원과 섬의 산책로와 자전거길, 주차장의 통로는 치운다(uPlow, 섬마다의 plow()). wt: 물이 담긴 자리, am: 공원의 그림을 쓰는 정도
const CLEAR = '.02+.13*smoothstep(.62,.80,zb*.7+z1.b*.3)', WAYS = 'texture2D(uPlow,(vG-uBoxP.xy)/uBoxP.zw).r', PLOW = WAYS + '*am', PARK = { puddle: .45, winter: '0.', flip: false };
const BANK = { ...PARK, snow: `(1.-wt)*mix(mix(1.,.34,kB.x),${CLEAR},${PLOW})`, slush: `.6*${PLOW}` }, ISLE = { ...PARK, snow: `mix(1.,${CLEAR},${WAYS})`, slush: `.6*${WAYS}` };
function surface(m) {
  const n = m.name, k = m.userData.kit; if (/^Water|^Light|Rail$|Lamp$|Cable$|Dark$/.test(n)) return null;
  if (n === 'Vehicle') return { move: true, snow: '1.-vCm.z' }; if (n === 'Vehicle Boat') return { move: true, snow: '.85' };      // vCm.z: 달리는 차면 1(shared/cars.js). 세워 둔 차와 배에는 눈이 얇게 얹힌다
  if (n === 'Tree') return { move: true, winter: m.userData.kind === 'willow' ? '1.' : undefined, ever: true }; if (!n || /^(Vehicle|People|Prop)/.test(n)) return { move: true };
  if (k === 'land') return LAND; if (k === 'deck') return { ...DECK, puddle: n === 'Road Deck' ? .55 : 0 };
  if (n === 'Land Park') return m.polygonOffset ? BANK : ISLE;
  if (/^Tree/.test(n)) return { reflect: false, puddle: 0, winter: n === 'Tree Reed' ? '0.' : '1.', snow: n === 'Tree Reed' ? '.55' : '.62' };
  return { reflect: false, puddle: 0 };
}
// 강: 빗방울 동그라미가 일고, 흐린 날에는 물빛이 잿빛으로 옮겨 간다. 비친 다리와 불빛은 남기되 비가 오면 조금 더 번진다. 눈이 와도 얼지 않는다
const water = f => f.replace('vec2 s=slope(vW.xz,d);', `vec2 s=slope(vW.xz,d), wr=vec2(0.); if(d<.9) wr=${RAINY('vW.xz*50.')}*smoothstep(.9,.12,d); s+=wr*.55;`).replace('vec3 col=mix(deep,R', 'deep=mix(deep,vec3(dot(deep,vec3(.3,.5,.2)))*vec3(.92,1.04,1.06)*1.15,uWxA.x*.6)*(1.+dot(wr,V.xz)*.8); vec3 col=mix(deep,R').replace('.5+far*.8', '.5+far*.8+uWxB.x*.7');
// 간접광에만 쓰는 하늘(main.js의 envMat)은 땅 쪽을 어둡게 둔다. 둘레의 땅(kit)은 발광을 눈이 덮이기 전의 빛깔로 셈하므로, 공원의 눈밭도 밤빛의 발광을 빼서 같은 빛깔로 맞춘다
const tune = f => f.includes('if(d.y<0.) c*=.6;') ? f.replace(/\}\s*$/, 'if(vD.y<0.) gl_FragColor.rgb*=.6; }') : f.includes('uLamp*(pool*1.9+.05)') ? f.replace('uLamp*(pool*1.9+.05)', 'uLamp*(pool*1.9+.05*(1.-wxSnow))').replaceAll('vec3(.55,.62,.9)*uNight*.13', 'vec3(.55,.62,.9)*uNight*.13*(1.-wxSnow)')
  : f.replace(/diffuseColor\.rgb\*(\(?vec3\(1\.,\.80,\.56\)\*u(?:Car)?Lamp)/g, 'min(diffuseColor.rgb,vec3(1.-.8*uWxA.w*(1.-vCm.z)))*$1');      // 세워 둔 차의 지붕에 쌓인 눈이 밤에 눈밭보다 밝게 뜨지 않게 한다
export const makeWeather = o => new Weather({ U, unit: 100, layer: 1, wide: true, city: [0, 0, .35], surface, water, tune, ...o });
