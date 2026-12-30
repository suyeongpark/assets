import { Weather } from '../../../../shared/weather.js';
import { U, HEAD, LIGHTS } from './look.js';
// 불국사의 날씨. 재질의 이름은 모델(bulguksa.py)과 land.js가 붙인다. 좌표는 화면(x 동쪽, z 남쪽)
// 마당과 앞뜰의 흙에는 웅덩이가 고여 탑과 회랑이 비친다. 자하문에서 대웅전까지와 앞뜰의 긴 길은 사람이 다녀 눈이 옅고, 둘레의 산비탈은 나무 사이로 땅이 비쳐 어둡다
const WALKED = '(1.-.62*max(smoothstep(2.4+z1.r,.9,abs(vW.x))*step(-31.,vW.z)*step(vW.z,-2.),smoothstep(2.6+z1.g,1.,abs(vW.z-22.4))*step(abs(vW.x+16.),46.)))';
const BED = { Ground: { puddle: .6, flip: false, snow: `${WALKED}*mix(1.,.6,smoothstep(70.,150.,length(vW.xz-vec2(-17.,-20.))))` }, Stone: { puddle: .35, flip: false }, Hill: { reflect: false, puddle: 0, snow: '.62' } };
const WALL = { reflect: false, puddle: 0 };
// 처마 밑과 회랑의 등 [x, y, z, 세기]. 긴 등줄은 6m마다 하나씩 둔다
const lampAt = (A, B) => { const l = A.distanceTo(B), n = Math.max(1, Math.round(l / 6)); return Array.from({ length: n }, (_, i) => [...A.clone().lerp(B, (i + .5) / n).toArray(), .35]); };
const HALO = LIGHTS.filter(([A]) => A.y > 4).flatMap(([A, B]) => lampAt(A, B));
// 나무는 늦여름과 가을이 섞인 모습이라, 눈이 오는 만큼만 겨울로 옮긴다
export const LEAF = [0, .3, .7, 0];
const winter = wood => ({ setSeason: s => { const w = Array.isArray(s) ? s[3] : 0; wood().setSeason(LEAF.map((v, i) => i === 3 ? w : v * (1 - w))); }, set snow(v) { wood().snow = v; } });
// wood(): 나무(shared/trees.js). 날씨보다 나중에 만들어지므로 함수로 받는다. 집 안(inn)은 구운 빛으로 그리는 마른 자리라 그대로 둔다
export const makeWeather = ({ wood, ...o }) => { const grove = winter(wood); return new Weather({ U, city: [-.6, .8, .2], glow: { code: HEAD + 'vec3 wxGlow(vec3 w){ return lamps(w,vec3(0.,1.,0.))*1.4; }' }, lamps: () => HALO, trees: () => [grove], ...o, surface: m => m.userData.inn ? null : BED[m.name.split('.')[0]] ?? WALL }); };
