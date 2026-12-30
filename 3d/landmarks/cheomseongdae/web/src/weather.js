import * as THREE from 'three';
import { Weather } from '../../../../shared/weather.js';
import LAY from './layout.json';
import { floodPos } from './model.js';
// 첨성대의 날씨. 재질의 이름은 land.js, model.js, plants.js가 붙인다
// 웅덩이는 마사토 마당과 산책로에 고이고 잔디에는 거의 고이지 않는다. 산책로는 사람이 다녀 눈이 옅고, 울타리 안의 마당에는 고이 쌓인다. 먼 산의 숲은 나무 사이로 땅이 비쳐 어둡다
const BED = { Land: { puddle: .55, flip: false, snow: 'mix(1.,.36+.3*z1.r,smoothstep(.2,-.2,sd+wob)*smoothstep(26.,28.,r0))*mix(1.,.55,hill*smoothstep(6.,30.,vW.y+n1*8.))' }, Leaf: { reflect: false, puddle: 0, snow: '.62' }, Flower: { reflect: false, puddle: 0, snow: '.5' } };
const tune = f => f.includes('float sand=') ? f.replace('.16*(1.-uWxK)', '.16*(1.-uWxK*mix(.1,1.,sand))') : f;
export class Sky extends Weather {
  // 해가 비추는 때와 투광기가 비추는 때는 빛의 수가 달라 셰이더가 따로 필요하다. 날씨를 켠 뒤 swap으로 잠깐씩 다른 쪽으로 바꾸어 하나씩 만들어 두고, 다 되면 both가 참이 된다
  get both() { return this.twin || !this.live && !this.opening && !this.early; }
  // dawn(light.js)은 밤에 무지개를 골랐을 때 빛을 낮 쪽으로 바꾼다. 기다릴 것이 있으면 그 약속을 돌려준다
  open() { if (this.waits) return; const rest = this.dawn?.(); if (!rest) return super.open(); this.waits = true; rest.then(() => { this.waits = false; if (!this.calm && !this.live) this.open(); }); }
  async pair(swap) {
    if (this.twin || this.pairing || !this.live) return; this.pairing = true; const R = this.renderer, L = new Map(), idle = new THREE.Group(), other = f => { const back = swap(), to = R.getRenderTarget(); R.setRenderTarget(this.comp.renderTarget2); try { f(); } finally { back(); R.compile(idle, this.camera, this.scene); R.setRenderTarget(to); } }, frame = () => new Promise(requestAnimationFrame);
    this.scene.traverse(o => { if (!o.isMesh || !this.seen.get(o.material)) return; const k = [o.material.uuid, !!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh, !!o.receiveShadow].join(); if (!L.has(k)) L.set(k, o); });
    for (const o of L.values()) { while (!this.live) await frame(); const kids = o.children, ok = () => [...(R.properties.get(o.material).programs?.values() ?? [])].every(p => p.isReady()); o.children = []; other(() => { try { R.compile(o, this.camera, this.scene); } finally { o.children = kids; } }); while (!ok()) await frame(); await frame(); if (this.live) other(() => this.solo(o)); await this.idle(); }
    this.twin = true;
  }
}
// 빗줄기와 눈송이는 가로등과, 첨성대를 올려 비추는 투광기 네 무리의 빛을 받는다
const GLOW = { code: `uniform vec3 uTw; uniform float uDim,uLamp; const vec3 FL[4]=vec3[4](${floodPos.map(p => `vec3(${p.x.toFixed(2)},.5,${p.z.toFixed(2)})`)});
  vec3 wxGlow(vec3 w){ float s=0.; for(int i=0;i<4;i++){ vec3 d=w-FL[i], a=normalize(vec3(0.,5.4,0.)-FL[i]); float l=length(d)+.1; s+=smoothstep(.76,.95,dot(d/l,a))/(1.+l*l*.012); } return uTw*uLamp*uDim*s*1.1; }` };
export const makeWeather = o => new Sky({ city: [.8, -.6, .25], tune, glow: GLOW, lamps: () => LAY.lamps.map(([x, y]) => [x, 3.9, -y, 1]), ...o, surface: ({ name }) => BED[name] ?? { reflect: false, puddle: 0 } });
