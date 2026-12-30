import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { btn, mark, q, cutTo } from './ui.js';
import { named, say } from './locale.js';
import { CLEAN } from './stage.js';
import { AIR, GLOWFIX, HASH, OPEN, POOL, REFLECT, RINGS, SKY, parsOf, shared, surface } from './weather/shader.js';
import { Drops } from './weather/drops.js';
// 날씨: 맑음, 흐림, 비, 눈, 무지개, 안개. 페이지의 재질과 하늘에 날씨를 덧입히고 비와 눈을 내린다
//   const weather = new Weather({ scene, camera, renderer, comp, ctl, U, sky: envLight, ... });      재질과 합성, 화풍(Style)을 만든 뒤, warm보다 먼저
//   화면마다   setHour(시각); weather.update(dt, S); follow(U, S, sun);      S의 하늘빛과 햇빛을 날씨에 맞게 고친다. 맑으면 아무 일도 하지 않는다
//   envLight(시각, .92 * weather.air);  moon.intensity = 세기 * weather.through;      맑으면 둘 다 1이다
//   weather.set('비' 또는 'rain')   지금 고른 것은 weather.name. 주소의 ?wx=비 나 ?wx=rain 으로도 연다
// 꼭 줄 것   U: 모든 재질이 함께 쓰는 유니폼(baseUniforms)   ctl: 조작기(바라보는 곳을 읽는다)   sky: skyLight가 돌려준 함수(간접광을 다시 굽게 한다)
// 골라 줄 것   unit: 장면의 길이 1이 몇 미터인지(기본 1)   layer: 비와 눈을 둘 층(카메라가 그 층을 보아야 한다)   buttons: 단추를 붙일지(기본 true)
//   glow: 페이지의 밤 조명이 떠 있는 알갱이를 비추는 빛 { uniforms, code: 'vec3 wxGlow(vec3 w){ ... }' }   lamps(): 가로등과 등불 [[x, y, z, 세기], ...]   lampColor: 등빛(기본 노란빛)
//   water(코드): 물 셰이더(ShaderMaterial, varying vec3 vW)에 물결을 더하는 함수. RAINY(자리)를 쓰면 빗방울 동그라미의 기울기를 얻는다. 돌려준 코드를 쓴다. 물이 아닌 코드는 그대로 돌려준다
//   trees(): 공용 나무(Trees)의 목록. 눈이 오면 겨울 모습으로 바꾸고 눈을 얹는다   leaf: 그 나무의 본디 계절(기본 '여름')
//   season: { get(), set(이름) } 계절 단추가 있는 페이지. 눈을 고르면 겨울로 바꾸고, 눈을 거두면 되돌린다. 단추로 다른 계절을 고르면 페이지가 weather.leave('snow')를 부른다
//   day: { get(), set(시각), elevation(시각) } 무지개를 볼 수 있는 시각으로 옮길 때 쓴다
//   surface(재질): 바닥의 성질 { puddle, reflect, snow, slush }. 적지 않은 것은 기본값을 쓴다. 셰이더를 나눠 쓰는 재질끼리는 puddle만 다르게 할 수 있다
//     puddle: 웅덩이의 양 0~1(기본 .5, 0이면 젖기만 한다)   reflect: 둘레의 모습이 비칠지(기본 true). 지붕과 벽은 false로 두면 가볍다
//     winter: 공용 나무(Trees)가 아닌 풀과 나무에 준다. 눈이 쌓이면 겨울 빛깔로 옮긴다. 나무인 정도를 나타낸 GLSL 식('0.' 풀, '1.' 나무)   ever: true면 늘푸른나무의 잎을 겨울에 옅고 어둡게 한다(move와 함께)   move: true면 젖기만 하고 눈은 쌓이지 않는다(탈것, 사람). snow 식을 함께 주면 위를 보는 면에 무늬 없이 얇게 얹는다(세워 둔 차)   flip: 뒤집힌 길을 바로 세울지(기본은 slush가 있으면)
//     move: false면 화면마다 자리를 다시 적는 묶음(InstancedMesh)이어도 제자리에 있는 것으로 보고 눈을 쌓는다(거리에 따라 골라 그리는 난간과 바위). 적지 않으면 그런 묶음과 꼭짓점을 화면마다 다시 적는 것(새의 날개)은 움직이는 것으로 본다
//     water: true면 기본 재질(MeshStandardMaterial)로 만든 못과 개울. 젖거나 쌓이지 않고 빗방울의 동그라미만 인다
//     객체 대신 null을 돌려주면 그 재질은 그대로 둔다(물거품, 가는 난간)
//     snow: 쌓이는 눈에 곱할 GLSL 식. '0.'이면 쌓지 않는다(페이지가 스스로 눈을 그릴 때. 그때는 weather.v.cover를 따른다). vW(자리)와 재질의 varying, z1과 z2(얼룩)를 쓸 수 있다. 치운 길과 사람이 다녀 옅어진 곳에 쓴다   slush: 눈이 올 때 젖는 정도(치운 길, '.75'처럼)
//   wide: true면 몇 km를 한눈에 보는 페이지. 안개의 두께와 짙기, 깊이 맵의 범위, 눈의 얼룩을 보는 거리에 맞춘다   skies: 간접광에만 쓰는 다른 하늘이 있으면 그 물체의 목록(재질은 skyLight에 준 것)
//   city: [x, z, 세기] 시가지가 있는 쪽. 밤에 구름의 그쪽 아래만 옅게 밝힌다. 세기의 기본은 1, 사방이 시가지면 [0, 0, 세기]
//   mist(): 안개의 짙기에 곱할 값(기본 1). 시점마다 다르게 할 때 쓴다   crowns(): 잎이 무성한 채로 그림자를 드리우는 단순한 나무들. 눈이 올 때는 깊이 맵에서 빼어 나무 밑에도 쌓이게 한다
//   mirror(): 물에 비친 모습(mirror.js의 Mirror)을 그리는 페이지는 그것을 돌려준다. 그 판에 처음 그릴 때의 준비도 미리 치러, 날씨를 처음 고를 때 덜 멈칫한다
//   look(): 무지개를 골랐을 때 카메라를 그쪽으로 돌려도 되면 자동 회전을 멈추고 각도 제한을 풀어 true를 돌려주는 함수. 없으면 돌리지 않는다. 무지개가 이미 화면에 들어올 때도 돌리지 않는다
//   bow: () => ({ eye: [x, y, z], to: [x, y, z], hour }) 무지개를 볼 자리(화면의 좌표). 무지개를 고르면 그곳의 주인공이 무지개와 한 화면에 들어오게 카메라와 시각을 그대로 옮긴다. look()이 true일 때만 옮기므로 look도 함께 준다. 주지 않거나 아무것도 돌려주지 않으면 제자리에서 고개만 돌린다
//     hour를 빼면 eye에서 to를 볼 때 무지개의 한가운데가 바라보는 쪽에 가장 가깝게 서는 때를 스스로 찾는다(계절마다 다르다). 옮기는 순간에 부르므로 화각이나 시점을 함께 바꾸려면 그 안에서 한다
//     동물이 되어 있을 때(look이 false), 주소에 v나 ch를 붙여 무지개로 열 때는 옮기지 않는다
//   own: { '해무': { haze: .0002 }, '비 온 뒤': {} } 그곳만의 날씨. 여섯 가지 뒤에 단추를 붙이고 weather.set('해무'), 주소의 ?wx=해무 로도 고른다. 값은 KEYS의 목표값이며, 비워 두면 이 모듈은 맑음처럼 아무 일도 하지 않는다. 그 모습은 페이지가 weather.name을 보고 스스로 그린다
//   start: 처음의 날씨(기본은 주소의 wx). 페이지가 전부터 쓰던 주소도 열리게 할 때 준다
//   picked(이름): 단추로 날씨를 고르기 바로 앞에 부른다. 명장면이 있는 페이지는 여기서 still.leave('weather')를 부른다
//   명장면은 맑은 날에 맞추어 다듬은 그림이라 날씨를 걷는다. hold에서 const back = weather.aside(), 나갈 때 back(), tick에서는 apply(0) 앞에 weather.jump()
//   tune(코드): 다 된 날씨 셰이더를 페이지가 한 번 더 고치는 함수(골라 줄 것). 되풀이문 안의 break처럼 펼치면 갈래가 겹겹이 생기는 식은 처음 그릴 때 0.1초 넘게 멈추므로, 결과가 같은 갈래 없는 식으로 바꾼다
//   base(): 바닥의 높이[m](기본 0). 산 위처럼 바닥이 높은 곳에서 준다. 안개가 이 높이에 깔리고, 비와 눈을 가리는 깊이 맵도 이 높이를 둘러싼다
// 나중에 짓는 것은 보이기 전에 await weather.join([물체, ...])를 부르면 지금의 날씨에 맞추어 준비한다. 부르지 않아도 1.5초 안에 스스로 찾아 바꾼다
// 느리면 비와 눈의 양을 스스로 줄이고, 빨라지면 되돌린다
// 맑음이면 재질, 합성, 장면이 이 모듈이 없을 때와 같다. 처음 고를 때 재질마다 날씨 셰이더를 따로 만들어 두고 한꺼번에 바꿔 끼운다. 맑음으로 돌아오면 본디 셰이더를 다시 쓰므로 새로 만들 것이 없다
const NAMES = { clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈', rainbow: '무지개', fog: '안개' };      // 안쪽 이름: 주소와 글을 찾는 이름(보이는 글은 locales/의 weather)
//   구름, 어두움, 비, 눈, 젖음, 쌓임, 안개, 무지개, 뿌연 정도[1/m]
const KEYS = ['cloud', 'dark', 'rain', 'snow', 'wet', 'cover', 'fog', 'bow', 'haze'], SKIES = { clear: [], cloudy: [1, .12, 0, 0, 0, 0, 0, 0, .00020], rain: [1, .55, 1, 0, 1, 0, 0, 0, .00065], snow: [1, .14, 0, 1, 0, 1, 0, 0, .00060], rainbow: [.22, 0, 0, 0, .85, 0, 0, 1, .00006], fog: [.96, 0, 0, 0, .22, 0, 1, 0, .0004] };
// 1이 되는 데와 0이 되는 데 걸리는 시간[초]
const UP = { cloud: 3.5, dark: 4, rain: 3, snow: 4, wet: 8, cover: 13, fog: 4, bow: 5, haze: 4 }, DOWN = { cloud: 4, dark: 3.5, rain: 2.5, snow: 3, wet: 14, cover: 10, fog: 4, bow: 3, haze: 4 };
const SOLO = 31, V = (...a) => new THREE.Vector3(...a), P = V(), D = V(), C1 = V(), C2 = V(), lum = v => v.x * .25 + v.y * .60 + v.z * .15, ss = THREE.MathUtils.smoothstep, tick = ms => new Promise(r => setTimeout(r, ms)), nextFrame = () => new Promise(requestAnimationFrame);
const TOP = .00080, RAD = Math.PI / 180, MAIN = /void main\s*\(\s*\)\s*\{/, before = (f, code) => f.replace(MAIN, m => code + '\n' + m), atEnd = (f, code) => { const i = f.lastIndexOf('}'); return f.slice(0, i) + code + '\n' + f.slice(i); };
export const RAINY = p => `(uWxB.x>.01?wxRings(${p})*uWxB.x:vec2(0.))`;

// 치운 찻길의 눈. 차로가 어디인지 모르는 길과 뒷길에 쓴다
export const PLOWED = '.8*smoothstep(.71,.84,wxN(vW.xz*uWxC.w))';
// 거리(street.js의 Streets)의 재질에 줄 성질. 차도는 바퀴가 지나간 자리는 비고 차로 사이와 길가에만 남으며 젖어 있다. 교차로는 PLOWED와 같다. 보도는 사람이 다녀 옅다. 페이지에서 S.road.material과 S.walkway.material에 이름을 붙여 두고 surface에서 이것을 돌려준다
export const STREET = { puddle: .5, snow: 'vSr.w<.5?wxStreet((vSs.w>.5?abs(vSr.x):vSr.x)-vSs.x,vSs.y,vSs.z,wxN(vW.xz*uWxC.w)):' + PLOWED, slush: '.75', flip: false }, WALKWAY = { puddle: .35, snow: 'vSr.w>1.5?1.:.42+.35*smoothstep(.35,.0,vSr.x)', slush: '.35', flip: false };

// 장면을 그린 바로 뒤의 일. 먼저 화면과 깊이를 반으로 줄여 다음 장에서 젖은 바닥이 비칠 모습을 찾게 하고, 깊이를 보아 먼 곳을 하늘빛에 묻은 다음, 비와 눈을 그린다
// 먼 곳을 재질마다 묻으면 겹쳐 그린 화소까지 모두 셈하게 되어 느리다. 여러 겹(samples)인 판에 덧그리면 판을 다시 읽고 푸느라 2~3ms가 더 들므로, 한 겹인 다른 판(flat_)으로 옮기면서 그린다. 뒤의 단계도 한 겹에 그리게 되어 그만큼 빨라진다
// 먼 산과 하늘의 경계: 여러 겹을 하나로 푼 화소는 깊이가 하늘이어도 빛깔에 산이 섞여, 그대로 두면 검은 줄로 남는다. 둘레의 가까운 깊이로 묻는다
const EDGE = 'if(z>.9999999){ vec2 e=1./vec2(textureSize(tDepth,0)); z=min(min(texture2D(tDepth,vU+vec2(e.x,0.)).r,texture2D(tDepth,vU-vec2(e.x,0.)).r),min(texture2D(tDepth,vU+vec2(0.,e.y)).r,texture2D(tDepth,vU-vec2(0.,e.y)).r)); } ';
// 간접광을 구울 때처럼 하늘만 있는 장면에서 그릴 하늘
const alone = ([e, o]) => { const m = new THREE.Mesh(o.geometry, o.material), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); return [e, m, s]; };
class Keep extends Pass {
  constructor(camera, W, U, drops, depth, wide) {
    super(); this.camera = camera; this.W = W; this.over = new THREE.Scene(); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapNearestFilter });
    this.m = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, tDepth: depth, uPI: { value: camera.projectionMatrixInverse } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'uniform sampler2D tSrc; uniform highp sampler2D tDepth; uniform mat4 uPI; varying vec2 vU; void main(){ float z=texture2D(tDepth,vU).r; vec4 p=uPI*vec4(vU*2.-1.,z*2.-1.,1.); vec3 c=texture2D(tSrc,vU).rgb; if(!(c.r>=0.&&c.g>=0.&&c.b>=0.)) c=vec3(0.); gl_FragColor=vec4(min(c,vec3(12.)),z>=.9999999?60000.:min(-p.z/p.w,60000.)); }' });
    const tri = this.shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2)); this.tri = new THREE.Mesh(tri, this.m); this.tri.frustumCulled = false;
    this.veil = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms: { ...U, ...W, tSrc: this.m.uniforms.tSrc, tDepth: this.m.uniforms.tDepth, uPI: this.m.uniforms.uPI, uVI: { value: camera.matrixWorld } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: shared('') + AIR(wide) + 'uniform sampler2D tSrc; uniform highp sampler2D tDepth; uniform mat4 uPI,uVI; varying vec2 vU; void main(){ vec4 c=texture2D(tSrc,vU); ' + CLEAN + ' gl_FragColor=c; float z=texture2D(tDepth,vU).r; ' + (wide ? EDGE : '') + 'if(z<.9999999&&uWxC.y+uWxC.z>0.){ vec4 p=uPI*vec4(vU*2.-1.,z*2.-1.,1.), k=wxVeil((uVI*vec4(p.xyz/p.w,1.)).xyz); gl_FragColor.rgb=mix(gl_FragColor.rgb,k.rgb,k.a); } }' })); this.veil.frustumCulled = false; this.veil.renderOrder = -1; this.veil.userData.wx = true; this.veil.layers.enableAll(); this.veil.layers.disable(SOLO); this.over.add(this.veil, drops);
  }
  setSize(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  // 줄인 판을 그리는 셰이더도 미리 만들어 한 번 그려 본다
  async warm(R) {
    const put = f => { const to = R.getRenderTarget(), c = R.autoClear; R.autoClear = false; R.setRenderTarget(this.rt); try { f(); } finally { R.setRenderTarget(to); R.autoClear = c; } }; put(() => R.compile(this.tri, this.flat)); const ok = () => [...(R.properties.get(this.m).programs?.values() ?? [])].every(p => p.isReady()); while (!ok()) await nextFrame(); put(() => R.render(this.tri, this.flat));
  }
  render(renderer, write, read) { if (!read.depthTexture) return; const u = this.m.uniforms; u.tSrc.value = read.texture; u.tDepth.value = read.depthTexture; const wet = this.W.uWxA.value.z > 0 || this.W.uWxA.value.w > 0, clear = renderer.autoClear; renderer.autoClear = false; if (wet) { renderer.setRenderTarget(this.rt); renderer.render(this.tri, this.flat); this.W.uWxP.value = this.rt.texture; }
    renderer.setRenderTarget(write); renderer.render(this.over, this.camera); renderer.autoClear = clear;
    this.W.uWxPM.value.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); }
}

export class Weather {
  constructor({ scene, camera, renderer, comp, ctl, U, sky, unit = 1, layer, buttons = true, glow, lamps, lampColor = [1, .74, .42], water, trees, leaf = '여름', season, day, surface, city = [0, 0], look, bow, picked, tune, own = {}, wide = false, skies = [], mist, base, crowns, mirror, start = q.get('wx') }) {
    Object.assign(this, { scene, camera, renderer, comp, ctl, U, sky, unit, layer, glow, lamps, water, trees, leaf, season, day, bed: surface, look, bow, picked, tune, own, wide, skies, mist, base, crowns, mirror }); this.known = new Set(); this.leafed = new WeakMap(); this.town = city; this.v = Object.fromEntries(KEYS.map(k => [k, 0])); this.name = 'clear'; this.live = this.early = false; this.air = this.through = 1; this.t = 0; this.tint = V(...lampColor); this.wind = V(.9, 0, .35); this.first = true;
    this.raw = renderer.renderBufferDirect; this.seen = new Map(); this.born = []; this.baked = -1; this.rate = 1; this.pace = { avg: 0, slow: 0, fast: 0, wait: 10, since: 99 }; this.name = this.find(start) ?? 'clear'; if (buttons) this.buttons();
    const draw = comp.render; comp.render = (...a) => { if (this.live) this.deep(); return draw.apply(comp, a); };      // 해상도가 바뀌거나 사진을 찍으면 한 장에 두 번 그린다. 단계의 수에 따라 판이 뒤바뀐 채 남으므로 그릴 때마다 제자리에 놓는다(안 그러면 그 장이 까맣다)
  }
  find(n) { return n in SKIES || n in this.own ? n : Object.keys(NAMES).find(k => NAMES[k] === n); }
  // 그 날씨의 목표값   calm: 이 모듈이 할 일이 없는 날씨인지(맑음, 페이지가 스스로 그리는 날씨)
  goal(n) { const o = this.own[n]; return o ? KEYS.map(k => o[k] ?? 0) : SKIES[n]; }
  get calm() { return !this.goal(this.name).some(Boolean); }
  set(n) {
    const to = this.find(n) ?? 'clear', was = this.name; if (to === was) return; this.name = to; this.show();
    if (this.season) { if (to === 'snow') { this.back = this.season.get(); this.season.set('겨울'); } else if (was === 'snow' && this.back) { this.season.set(this.back); this.back = null; } }
    this.stay(to === 'rainbow'); this.aim = null; if (to === 'rainbow' && !this.stand(cutTo)) { this.toBow(); this.aim = { u: -1 }; } if (!this.calm && !this.live) this.open();
  }
  // 페이지의 다른 단추(계절)가 이 날씨와 맞지 않을 때 맑음으로 돌린다. 계절은 되돌리지 않는다. 페이지를 여는 동안에는 주소의 날씨가 앞선다
  leave(n) { if (!this.first && this.name === n) { this.back = null; this.set('clear'); } }
  // 명장면처럼 맑은 날에 맞춘 화면으로 들어갈 때 맑음으로 걷고, 되돌리는 함수를 준다. 그 안에서 서서히 바뀌는 값을 끝까지 바꾸려면 jump()
  aside() { const n = this.name; this.held = false; this.set('clear'); return () => { if (this.name === 'clear') this.set(n); this.aim = null; }; }
  // 페이지가 정한 자리(bow)로 옮긴다. 옮겼으면 true. 거리와 올려다보는 각도의 제한이 앞 시점의 것으로 남아 있으면 새 자리가 밀리므로 그만큼 넓힌다
  stand(cut) {
    if (!this.bow || !this.look?.()) return false; const go = this.bow(); if (!go) return false; const { eye, to, hour } = go, { ctl, camera } = this;
    cut(() => { const h = hour ?? this.bowHour(eye, to); if (h !== null) this.hourTo(h); camera.position.set(...eye); ctl.target.set(...to); const d = camera.position.distanceTo(ctl.target); ctl.minDistance = Math.min(ctl.minDistance, d); ctl.maxDistance = Math.max(ctl.maxDistance, d); if (ctl.maxPolarAngle !== undefined) ctl.maxPolarAngle = Math.max(ctl.maxPolarAngle, Math.acos((eye[1] - to[1]) / d) + .01); ctl.update?.(); }); return true;
  }
  // 해의 반대쪽이 바라보는 쪽과 가장 가까운 때. 해가 8~34도로 떠 있을 때만 찾고, 20도에서 멀수록 덜 고른다
  bowHour(eye, to) {
    const d = this.day, sun = this.U.uSun.value; if (!d) return null; const h = d.get(), A = Math.atan2(to[0] - eye[0], to[2] - eye[2]); let best = null; for (let t = 0; t < 24; t += .1) { const e = d.elevation(t); if (e < 8 || e > 34) continue; const a = Math.atan2(-sun.x, -sun.z) - A, m = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / RAD + Math.abs(e - 20) * .5; if (!best || m < best[0]) best = [m, t]; } d.elevation(h); return best && best[1];
  }
  // 자리를 옮기지 못할 때(동물이 되어 있을 때, 방 안, 주소에 시점이 있을 때)는 시각만 옮긴다. 지금 바라보는 쪽에 무지개가 서는 때를 고르므로 등 뒤에 뜨지 않는다
  toBow() { const c = this.camera, e = c.position.toArray(), d = c.getWorldDirection(new THREE.Vector3()).toArray(), h = this.bowHour(e, e.map((v, i) => v + d[i])); if (h !== null) this.hourTo(h); }
  // 무지개는 해가 낮을 때만 서므로, 시간이 흐르면 몇 초 만에 사라진다. 고르면 시간을 멈추고(페이지의 #play), 다른 날씨로 바꾸면 다시 흐르게 한다. 그 사이에 사람이 시간 막대나 재생 단추를 만졌으면 그대로 둔다
  stay(on) {
    const b = document.getElementById('play'), runs = b?.getAttribute('aria-pressed') === 'true'; if (!b) return;
    if (on) { if (!runs) return; b.click(); this.held = true; const off = () => { this.held = false; }; b.addEventListener('click', off, { once: true }); document.getElementById('hour')?.addEventListener('input', off, { once: true }); }
    else if (this.held) { this.held = false; if (!runs) b.click(); }
  }
  // 시각을 옮긴다. update 안에서 옮기면 페이지는 그 화면의 나머지를 새 시각과 옛 하늘로 셈한다. 해의 자리는 곧바로 맞추고(그림자), 하늘빛은 다음 화면에서 다시 굽는다
  hourTo(h) { this.day?.set(h); this.day?.elevation(h); this.rebake = true; }

  // ── 재질. 날씨 셰이더는 본디 셰이더를 고친 것이고, on을 켜고 끄는 것으로 둘을 오간다
  edit(s, m, { how }) {
    let f = s.fragmentShader;
    if (how.sky) f = before(f, shared(f) + AIR(this.wide) + SKY(this.wide)).replace(MAIN, 'void wxOwn(){') + '\nvoid main(){ gl_FragColor=vec4(0.,0.,0.,1.); if(uWxA.x<.999||uWxB.w>.001) wxOwn(); gl_FragColor.rgb=wxSky(gl_FragColor.rgb,normalize(vD)); }';      // 다 덮인 하늘은 뒤의 별과 구름을 셈하지 않는다
    else if (how.water) f = atEnd(before(this.water(f), shared(f) + HASH + AIR(this.wide) + RINGS), '{ vec4 k=wxVeil(vW); gl_FragColor.rgb=mix(gl_FragColor.rgb,k.rgb,k.a); }');      // 물에 비친 먼 곳은 한 번 더 묻힌다
    else if (how.pool) f = before(f, shared(f) + HASH + RINGS).replace('#include <emissivemap_fragment>', () => POOL + '#include <emissivemap_fragment>');
    else { const still = !how.move; f = before(f, shared(f) + HASH + OPEN + (still ? (how.reflect ? RINGS : '') + parsOf(how) : '')); f = f.replace('#include <emissivemap_fragment>', () => surface(how) + '\n#include <emissivemap_fragment>'); if (still) f = f.replace('#include <lights_physical_fragment>', () => GLOWFIX + '#include <lights_physical_fragment>').replace('vec3 totalDiffuse =', () => REFLECT(how) + 'vec3 totalDiffuse ='); }
    s.fragmentShader = this.tune?.(f) ?? f;
  }
  // three는 재질마다 마지막으로 만든 셰이더의 값 묶음 하나만 쓴다. 본디 셰이더를 나중에 만들어도(spare) 날씨 셰이더의 값이 남게 둘 다에 넣는다
  give(s, { k }) { Object.assign(s.uniforms, this.W, { uWxK: k }); for (const k of ['uN', 'uSun', 'uHor', 'uZen', 'uGlow']) s.uniforms[k] ??= this.U[k]; }
  // 새로 보이는 재질을 찾아 바꿔 끼울 준비를 한다. 돌려주는 것: 셰이더를 만들어야 할 [재질, 물체]의 목록
  scan(roots = [this.scene, ...this.skies]) {
    const L = [], see = o => {
      if (!(o.isMesh || o.isPoints) || o.userData.wx) return; for (const m of [o.material].flat()) {
        const kinds = [!!o.isInstancedMesh, !!o.instanceColor, !!o.isBatchedMesh, !!o.isSkinnedMesh, !!o.receiveShadow, Object.keys(o.geometry.attributes)].join(); let e = this.seen.get(m); if (e === null) continue;
        if (!e) { const bed = this.bed ? this.bed(m) : {}, how = !bed ? null : m.isMeshStandardMaterial ? bed.water ? { pool: true } : bed.move ?? (o.isSkinnedMesh || o.isInstancedMesh && o.instanceMatrix.usage === THREE.DynamicDrawUsage || o.geometry.attributes.position?.usage === THREE.DynamicDrawUsage) ? { move: true, winter: bed.winter, ever: bed.ever, snow: bed.snow } : { reflect: bed.reflect ?? true, snow: bed.snow, slush: bed.slush, flip: bed.flip ?? !!bed.slush, winter: bed.winter, ...this.wide && { wide: true } } : m.isShaderMaterial && /varying vec3 vD;/.test(m.fragmentShader) && m.side === THREE.BackSide ? { sky: true } : this.water && m.isShaderMaterial && /varying vec3 vW;/.test(m.fragmentShader) && this.water(m.fragmentShader) !== m.fragmentShader ? { water: true } : null; if (!how) { this.seen.set(m, null); continue; }
          e = { m, how, k: { value: bed.puddle ?? .5 }, on: false, kinds: new Set() }; this.seen.set(m, e); const old = m.onBeforeCompile, own = m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey && m.customProgramCacheKey, key = own ? () => own.call(m) : () => old.toString(), tag = 'wx' + JSON.stringify(how);
          m.onBeforeCompile = (s, r) => { old.call(m, s, r); if (e.on) this.edit(s, m, e); if (this.W) this.give(s, e); }; m.customProgramCacheKey = () => (e.on ? tag : '') + key(); }
        if (!e.kinds.has(kinds)) { e.kinds.add(kinds); L.push([e, o]); if (this.first) this.born.push([e, o]); } } }; for (const r of roots) r?.traverse(see); return L;
  }
  // most: 한 번에 바꿀 재질의 수. 남은 것이 있으면 true
  flip(on, most = Infinity) { for (const e of this.seen.values()) if (e && e.on !== on && (!on || e.ready)) { if (!most--) return true; e.on = on; e.m.needsUpdate = true; } return false; }
  // apart: 간접광을 구울 때처럼 빛이 없는 다른 장면에서 그릴 것이면 그 장면   thin: 한 겹인 판에 그릴 것인지
  // 물체 하나를 작은 판에 세모 하나만 그려 본다. 처음 그릴 때 드는 준비를 미리 치른다(stage.js의 warm과 같은 방법)
  // to_: 화면이 아닌 판(물에 비친 모습)에도 그려 볼 것이면 그 판
  solo(o, apart, thin = o.userData.wx || !!apart, to_) {
    const R = this.renderer, to = R.getRenderTarget(), sm = R.shadowMap, need = sm.needsUpdate, cam = this.camera.clone(false), scene = apart ?? (o.userData.wx ? this.keep.over : this.scene), on = [o], g = o.geometry, { start, count } = g.drawRange; this.scene.traverseVisible(l => { if (l.isLight) on.push(l); }); const tiny = (this.tiny ??= {})[to_ ? 'mirror' : thin ? apart ? 'env' : 'thin' : ''] ??= to_ ? (t => { t.setSize(4, 4); return t; })(to_.clone()) : (t => { t.depthTexture = null; t.setSize(4, 4); if (thin) { t.samples = 0; t.depthBuffer = !!apart; } return t; })(this.comp.renderTarget2.clone());
    const own = ['onBeforeRender', 'onAfterRender'].map(k => [k, Object.hasOwn(o, k) ? o[k] : null]), was = [o.frustumCulled, o.visible, o.count]; sm.needsUpdate = false; R.setRenderTarget(tiny); cam.layers.set(SOLO); for (const l of on) l.layers.enable(SOLO); o.frustumCulled = false; o.visible = true; if (o.isInstancedMesh) o.count = 1; g.setDrawRange(0, 3);
    if (!o.userData.wx) for (const [k, f] of own) if (f) o[k] = () => {}; if (o.isBatchedMesh) o.onAfterRender = () => { const gl = R.getContext(); gl.drawElements(gl.TRIANGLES, 3, g.index.array.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); };      // 묶음(batch.js)은 three가 그리는 것이 없으므로 바로 그린다
    try { R.render(scene, cam); } finally { for (const l of on) l.layers.disable(SOLO); for (const [k, f] of own) if (f) o[k] = f; else delete o[k]; g.setDrawRange(start, count); [o.frustumCulled, o.visible] = was; if (o.isInstancedMesh) o.count = was[2]; R.setRenderTarget(to); sm.needsUpdate = need; }
  }
  // 맡긴 그림을 GPU가 다 그릴 때까지 기다린다. 처음 그리는 준비가 잇달아 겹치면 한 장이 그만큼 길어진다
  async idle() { const gl = this.renderer.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 30; i++) { await nextFrame(); const s = gl.clientWaitSync(f, 0, 0); if (s !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(f); }
  // 나중에 지은 것을 보이기 전에 준비한다
  async join(roots) { if (!this.live) return; const L = this.scan(roots); await this.ready(L); for (const [e] of L) e.ready = true; if (this.live) this.flip(true); }
  // 셰이더를 하나씩 맡기고, 되는 대로 그려 본다. 같은 셰이더를 쓰는 재질이 여럿이면 하나만 해 본다. 그동안에는 본디 셰이더로 그리므로 화면이 멈추지 않는다
  // most: 한꺼번에 맡길 셰이더의 수   to: 날씨의 셰이더(true)를 만들지, 본디 셰이더(false)를 만들지
  async ready(L, most = 4, to = true) {
    const R = this.renderer, issue = ([e, o, scene = this.scene]) => { const kids = o.children, at = R.getRenderTarget(), was = e?.on; o.children = []; if (e) { e.on = to; e.m.needsUpdate = true; } R.setRenderTarget(this.comp.readBuffer); try { R.compile(o, this.camera, scene); } finally { o.children = kids; R.setRenderTarget(at); if (e) { e.on = was; e.m.needsUpdate = true; } } }, m = j => j[0]?.m ?? j[1].material, ok = j => [...(R.properties.get(m(j)).programs?.values() ?? [])].every(p => p.isReady()); const wait = [];
    // 셰이더의 글이 같아도 정점의 꼴이나 섞는 법이 다르면 처음 그릴 때 따로 준비하느라 멈춘다. 이것까지 같은 것만 한 번으로 친다
    const sig = ([e, o, a]) => { if (!e) return true; const on = e.on; e.on = to; const s = [e.m.customProgramCacheKey(), e.m.side, e.m.transparent, e.m.vertexColors, e.m.flatShading, e.m.alphaTest > 0, e.m.alphaToCoverage, e.m.blending, !!e.m.map, o.castShadow, [!!o.isInstancedMesh, !!o.instanceColor, !!o.isBatchedMesh, !!o.receiveShadow, Object.entries(o.geometry.attributes).map(([k, v]) => k + v.itemSize + v.normalized + v.array?.constructor.name)], !!a].join(); e.on = on; return !this.known.has(s) && !!this.known.add(s); }; L = L.filter(sig);
    while (L.length || wait.length) { while (L.length && wait.length < most) { const j = L.shift(); issue(j); wait.push(j); await nextFrame(); } const i = wait.findIndex(ok); if (i < 0) { await tick(15); continue; } const [j] = wait.splice(i, 1), [e, o, apart] = j; await nextFrame(); const paint = (...a) => { const was = e?.on; if (e) { e.on = to; e.m.needsUpdate = true; } try { this.solo(o, ...a); } finally { if (e) { e.on = was; e.m.needsUpdate = true; } } }, back = e && !apart && this.mirror?.();
      paint(apart); await this.idle(); if (back && o.layers.mask & 1 && !back.hidden.includes(o) && back.mesh !== o) { paint(null, false, back.rt); await this.idle(); } }
  }

  // ── 켜기와 끄기
  make() {
    const v = x => ({ value: x }); this.W = { uWxA: v(new THREE.Vector4()), uWxB: v(new THREE.Vector4()), uWxC: v(new THREE.Vector4(0, 0, 0, this.unit)), uWxD: v(new THREE.Vector4(1, 0, 0, 38)), uWxE: v(V()), uWxN: v(new THREE.Vector2(0, 14)), uWxT: v(new THREE.Vector4(this.town[0], this.town[1], 0, 0)), uWxS: v(null), uWxSM: v(new THREE.Matrix4()), uWxP: v(null), uWxPM: v(new THREE.Matrix4()) };
    // 위에서 내려다본 깊이 맵: 비가 떨어지는 쪽에서 비추는 그림자 지도다. 빛은 장면에 넣지 않으므로 셰이더의 빛의 수는 그대로다
    const l = this.lid = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.up.set(0, 0, -1); this.W.uWxSM.value = l.shadow.matrix; this.lidAt = V(1e9, 0, 0); this.lidR = 0;
    this.drops = new Drops({ U: this.U, W: this.W, glow: this.glow, lamps: this.lamps, layer: this.layer, unit: this.unit, depth: this.depth = v(null) }); this.drops.only(this.camera); this.keep = new Keep(this.camera, this.W, this.U, this.drops.root, this.depth, this.wide); this.size = new THREE.Vector2();
  }
  // 하늘부터 바꿔 끼워 곧바로 흐려지게 하고(early), 그동안 나머지를 준비한다. 다 되면 비와 눈, 젖은 바닥을 켠다
  async open() {
    if (this.opening) return; this.opening = true; if (!this.W) this.make(); const L = this.scan(), done = L => { for (const [e] of L) if (e) e.ready = true; };
    if (this.first) { done(L); this.spare(); }
    else { this.opener?.classList.add('busy'); try { const sky = L.filter(([e]) => e.how.sky); await this.ready([...sky, ...sky.map(alone)], 1); done(sky); for (const e of this.seen.values()) if (e?.how.sky && e.ready && !e.on) { e.on = true; e.m.needsUpdate = true; } this.early = true; await this.keep.warm(this.renderer); await this.idle();
      const rest = L.filter(([e]) => !e.how.sky); await this.ready([...this.drops.done ? [] : [this.keep.veil, this.drops.rain, this.drops.snow, this.drops.halo].map(m => [null, m]), ...rest]); done(rest); this.drops.done = true; } finally { this.opener?.classList.remove('busy'); } }
    if (!this.first) while (!this.calm && this.flip(true, 8)) await nextFrame();      // 아직 비도 눈도 0이라 화면은 그대로다. 몇 개씩 나눠 바꾼다
    this.opening = this.early = false; if (this.calm && KEYS.every(k => this.v[k] === 0)) { this.flip(false); this.sky?.reset(); this.baked = -1; return; } this.live = true; this.flip(true); this.hook();
  }
  // 날씨를 켠 채로 열면(주소, start) 본디 셰이더가 아직 없다. 맑음을 고를 때 한꺼번에 만드느라 멈추지 않게, 화면이 뜬 뒤에 뒤에서 하나씩 만들어 둔다. 그 전에 맑음을 고르면 다 될 때까지 값만 0으로 두고 기다린다(close를 미룬다)
  async spare() {
    this.owing = true; const msg = document.getElementById('msg'); while (msg && !msg.classList.contains('done')) await tick(300); await tick(this.calm ? 100 : 1500);
    try { const L = this.born; await this.ready([...L, ...L.filter(([e]) => e.how.sky).map(alone)], 4, false); } finally { this.owing = false; this.born = []; }
  }
  // 앞 장을 남기는 단계와 깊이 맵을 굽는 일을 잇는다
  hook() {
    const c = this.comp, i = c.passes.findIndex(p => p.scene && p.camera); c.insertPass(this.keep, i + 1); this.lidR = 0; this.rest = c.passes.filter(p => p.clean && p.enabled); for (const p of this.rest) p.enabled = false;      // 거르는 단계가 따로 있으면 keep이 대신한다. 두면 그 뒤의 빛 번짐까지 여러 점을 재는 판에서 돌아 장마다 3.5ms가 더 든다
    const f = c.renderTarget1; this.flat_ = [f.samples, f.depthBuffer]; f.dispose(); f.samples = 0; f.depthBuffer = false; this.deep();
    const sm = this.renderer.shadowMap, own = sm.render, me = this; sm.render = function (L, s, cam) { own.call(sm, L, s, cam); if (!me.stale || me.renderer.renderBufferDirect !== me.raw || s !== me.scene || cam !== me.camera) return; me.stale = false; const need = sm.needsUpdate; sm.needsUpdate = true; const bare = me.v.snow + me.v.cover > .1 ? (me.crowns?.() ?? []).filter(o => o.castShadow) : []; for (const o of bare) o.castShadow = false; own.call(sm, [me.lid], s, cam); for (const o of bare) o.castShadow = true; sm.needsUpdate = need; me.W.uWxS.value = me.lid.shadow.map.depthTexture; }; this.unhook = () => { sm.render = own; };
  }
  // 장면은 늘 둘째 판에 그리고 깊이 그림을 붙인다. 화풍도 같은 것을 쓰므로 먼저 붙인 쪽의 것을 함께 읽고, 떼어지면 다시 붙인다
  deep() { const c = this.comp, t = c.readBuffer = c.renderTarget2; c.writeBuffer = c.renderTarget1; if (!t.resolveDepthBuffer) { t.resolveDepthBuffer = true; this.thrift = true; } if (!t.depthTexture) { t.dispose(); t.depthTexture = Object.assign(new THREE.DepthTexture(t.width, t.height), { wx: true }); } }
  close() {
    this.live = false; this.flip(false); this.unhook(); this.comp.removePass(this.keep); for (const p of this.rest) p.enabled = true; const { renderTarget1: f, renderTarget2: t } = this.comp; this.comp.readBuffer = t; this.comp.writeBuffer = f; if (this.thrift) { t.resolveDepthBuffer = this.thrift = false; } f.dispose(); [f.samples, f.depthBuffer] = this.flat_; if (t.depthTexture?.wx) { t.dispose(); t.depthTexture.dispose(); t.depthTexture = null; }      // 화풍이 켜져 있으면 다음 화면에서 스스로 다시 붙인다
    this.air = this.through = 1; this.sky?.reset(); this.baked = -1; this.leaves(0); if (this.trees) for (const t of this.trees()) t.snow = 0;
  }
  // 나무를 여름에서 겨울로 조금씩 바꾸고 눈을 얹는다
  leaves(k) { const n = Math.round(k * 8) / 8; for (const t of this.trees?.() ?? []) if ((this.leafed.get(t) ?? 0) !== n) { this.leafed.set(t, n); const w = [0, 0, 0, 0]; w[['봄', '여름', '가을', '겨울'].indexOf(this.leaf)] += 1 - n; w[3] += n; t.setSeason(n ? w : this.leaf); } }

  // ── 화면마다. S(시각의 하늘빛)를 날씨에 맞게 고친다
  update(dt, S) {
    if (this.rebake) { this.rebake = false; this.sky?.reset(); }
    if (this.first) { this.first = false; if (!this.calm) { this.first = true; if (!this.W) this.make(); this.open(); if (this.name === 'snow' && this.season) { this.back = this.season.get(); this.season.set('겨울'); } this.jump(); this.first = false; if (this.name === 'rainbow') { this.stay(true); const free = !q.has('v') && !q.has('ch'); if (!free || !this.stand(f => f())) { this.toBow(); if (!q.has('ch')) this.aim = { u: -1, now: true }; } if (free && this.bow) this.seat = this.camera.position.clone(); } } }      // 주소로 연 무지개는 처음부터 그쪽을 본다
    else if (this.seat) { if (this.name === 'rainbow' && this.camera.position.distanceTo(this.seat) * this.unit > .5 && this.stand(f => f())) { this.aim = null; this.seat.copy(this.camera.position); } if (document.getElementById('msg')?.classList.contains('done') ?? true) this.seat = null; }      // 페이지가 그 뒤에 제 첫 시점으로 옮겼으면 다시 간다. 여는 동안에만 본다
    else if (this.aim?.now) this.turn(dt, S);
    if (!this.live && !this.early) return; const v = this.v, to = this.goal(this.name); this.t += dt;
    KEYS.forEach((k, i) => { let w = to[i] ?? 0; if (!this.live && k !== 'cloud' && k !== 'dark' || (k === 'rain' || k === 'snow') && v.cloud < .6) w = 0; if (k === 'cloud' && v.rain + v.snow > .15) w = Math.max(w, v.cloud); const top = k === 'haze' ? TOP : 1, d = dt * top / (w > v[k] ? UP : DOWN)[k]; v[k] = v[k] < w ? Math.min(w, v[k] + d) : Math.max(w, v[k] - d); });      // 구름이 덮인 뒤에 내리고, 그친 뒤에 걷힌다
    if (this.live) {
      if (this.calm && !this.owing && KEYS.every(k => v[k] === 0)) return this.close();
      if ((this.scanAt = (this.scanAt ?? 0) + dt) > 1.5 && !this.late) { this.scanAt = 0; const L = this.scan(); if (L.length) { this.late = true; this.ready(L).then(() => { this.late = false; for (const [e] of L) e.ready = true; if (this.live) this.flip(true); }); } }      // 나중에 생긴 것(고양이 등)
      this.deep(); this.ease(dt); if (this.aim && !this.aim.now && v.bow > .05) this.turn(dt, S);
    }
    this.light(S); this.pour(S);
  }
  jump() { const to = this.goal(this.name); KEYS.forEach((k, i) => { this.v[k] = to[i] ?? 0; }); }
  // 느리면 비와 눈, 비침을 찾는 걸음을 줄이고, 여유가 이어지면 되돌린다. 되돌린 뒤 곧 다시 느려지면 다음에는 두 배 더 기다린다
  ease(dt) {
    const p = this.pace; p.since += dt; if (dt >= .05) return; p.avg += (dt - p.avg) * .05; p.slow = p.avg > .0205 ? p.slow + dt : 0; p.fast = p.avg < .0178 ? p.fast + dt : 0;
    if (p.slow > 1.2 && this.rate > .36) { p.slow = 0; this.rate = Math.max(.35, this.rate * .8); if (p.since < 20) p.wait = Math.min(80, p.wait * 2); } else if (p.fast > p.wait && this.rate < 1) { p.fast = p.since = 0; this.rate = Math.min(1, this.rate / .8); }
  }
  // 무지개 쪽으로 4초 동안 돌린다. 카메라는 제자리에 두고 바라보는 곳만 옮긴다. 해의 반대쪽에서 조금 비켜, 땅에 닿는 한쪽 끝까지 들어오게 한다
  turn(dt, S) {
    const a = this.aim, cam = this.camera, at = this.ctl.target; cam.updateMatrixWorld(); const stop = () => { this.aim = null; this.ctl.removeEventListener?.('start', stop); };
    if (a.u < 0) { const e = S.elev * RAD, A = Math.atan2(-S.sun.x, -S.sun.z), sun = D.copy(S.sun).negate(), X = V(Math.cos(A), 0, -Math.sin(A)), Y = V().crossVectors(sun, X).normalize(); if (Y.y < 0) Y.negate(); X.crossVectors(Y, sun); let all = 0, in_ = 0;
      for (let i = 0; i <= 36; i++) { const t = i * 5 * RAD; P.copy(sun).multiplyScalar(Math.cos(42 * RAD)).addScaledVector(X, Math.sin(42 * RAD) * Math.cos(t)).addScaledVector(Y, Math.sin(42 * RAD) * Math.sin(t)); if (P.y < .05) continue; all++; P.multiplyScalar(1000).add(cam.position).project(cam); if (P.z < 1 && Math.abs(P.x) < .96 && Math.abs(P.y) < .96) in_++; }
      if (!all || in_ > all * .3) return stop(); const near = y0 => { let d = A - y0; d = Math.atan2(Math.sin(d), Math.cos(d)); return d - Math.sign(d) * Math.min(Math.abs(d), 17 * RAD); };
      if (!this.look?.()) { const y = Math.atan2(cam.getWorldDirection(P).x, P.z); dispatchEvent(new CustomEvent('gaze', { detail: y + near(y) })); return stop(); }      // 동물이 되어 있으면 character/가 받아 카메라만 잠깐 돌린다
      P.copy(at).sub(cam.position); a.len = P.length(); a.y0 = Math.atan2(P.x, P.z); a.p0 = Math.asin(P.y / a.len); a.dy = near(a.y0); a.dp = Math.max(3, (42 - S.elev) * .42) * RAD - a.p0; a.u = 0; this.ctl.addEventListener?.('start', stop); }
    a.u = a.now ? 1 : Math.min(1, a.u + dt / 4); const k = ss(a.u, 0, 1), y = a.y0 + a.dy * k, p = a.p0 + a.dp * k; at.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(a.len).add(cam.position); if (a.u === 1) stop();
  }
  light(S) {
    const { cloud: c, dark: k, fog: f, bow: b, cover: w } = this.v, W = this.W, o = c * (1 - b), e = S.elev ?? 45, low = ss(e, -4, 16), dim = 1 - o * (1 - S.night) * .38 * (1 - low), L = lum(S.hor) * dim, Z = lum(S.zen) * dim, day = 1 - S.night, city = S.city * o * (.45 + .55 * (this.town[2] ?? 1)) * (.026 + .022 * w + .020 * f);      // 밤에는 구름과 눈이 시가지의 불빛을 되비춘다
    W.uWxE.value.copy(S.glow).multiplyScalar(o * (.62 - .34 * k) * ss(e, -10, -2) * (1 - ss(e, 4, 15))); W.uWxT.value.z = S.city * o * (this.town[2] ?? 1) * (1 + .5 * w + .4 * f);
    C1.set(.965, .99, 1.03).multiplyScalar(L * (1.04 - .50 * k + .10 * f)).lerp(S.hor, .16 * day); C1.x += city * .66; C1.y += city * .76; C1.z += city * 1.0; C2.set(.94, .985, 1.05).multiplyScalar((L * .66 + Z * .35) * (1 - .52 * k)).lerp(S.zen, .06); C2.x += city * .44; C2.y += city * .53; C2.z += city * .76;
    const n = c * (1 - .8 * b); S.hor.lerp(C1, n); S.zen.lerp(C2, n); C1.multiplyScalar(1.25); S.glow.lerp(C1, n * .88).multiplyScalar(1 + .3 * b); D.setScalar(lum(S.col)); S.col.lerp(D, o * .6); const far = this.wide ? b : 0; S.col.y *= 1 - .02 * b - .07 * far; S.col.z *= 1 - .10 * b - .16 * far;      // 넓은 시가지는 햇빛을 덜 받아야 비구름 아래에서 떠 보이지 않는다
    S.power *= (1 - Math.min(1, o * o * 1.02)) * (1 + .28 * b - .52 * far); this.through = 1 - Math.min(1, o * 1.01); this.air = (1 + o * (.95 - .35 * k - .55 * w) * day + o * S.night * 1.0) * (1 - .10 * b - .14 * far); W.uWxD.value.x = .8 / this.air; W.uWxD.value.z = S.lamp; W.uWxN.value.y = Math.round(5 + 9 * this.rate);      // 구름이 다 덮으면 해와 달의 세기가 0이 되어, 그 빛과 그림자의 셈을 건너뛴다
    const at = c * 3 + k * 5 + b * 7 + f * 2 + w; if (Math.abs(at - this.baked) > .22) { this.baked = at; this.sky?.reset(); }
  }
  pour(S) {
    const low = this.base?.() ?? 0; this.low = this.low === undefined ? low : this.low + (low - this.low) * .06; this.W.uWxT.value.w = this.low; const v = this.v, W = this.W, cam = this.camera, far = cam.position.distanceTo(this.ctl.target) * this.unit, long = this.wide ? Math.max(far, Math.min(2400, (cam.position.y * this.unit - this.low) * 2.2)) : far; W.uWxA.value.set(v.cloud, v.dark, v.wet, v.cover); W.uWxB.value.set(v.rain, v.snow, v.fog, v.bow);
    const see = Math.max(this.wide ? 420 : 75, long * .85); this.reach = this.reach ? this.reach + (see - this.reach) * .06 : see; const mist = this.mist?.() ?? 1; W.uWxC.value.set(this.t, v.fog * mist * (this.wide ? this.bank(cam.position.y * this.unit - this.low) : .92 / this.reach), Math.min(v.haze, .28 / Math.max(long, 1)), this.unit); if (!this.live) return;      // long: 높이 떠서 가까운 것(새)을 볼 때도 아래의 땅까지는 멀다. 멀리서 볼 때는 안개를 그만큼 옅게 해서 바라보는 곳의 윤곽을 남긴다
    this.renderer.getDrawingBufferSize(this.size); this.drops.rate = this.rate; this.drops.update(cam, this.size, this.wind, S.lamp, this.tint, v);
    if (this.trees) { this.leaves(ss(v.cover, .02, .55)); for (const t of this.trees()) t.snow = v.cover * .9; }
    this.cover(far);
  }
  // 높은 데서 넓게 볼 때(wide): 안개를 멀수록 두껍게 깔고, 바라보는 곳까지 시선이 안개를 지나는 길이로 짙기를 정한다. 산과 높은 건물은 안개 위로 솟는다
  bank(y) { const H = this.W.uWxD.value.w = Math.min(130, Math.max(38, this.reach * .022)), m = y < 1 ? 1 : H * (1 - Math.exp(-y / H)) / y; return Math.min(.0042, 1.15 / (this.reach * m)); }
  // 깊이 맵의 범위: 카메라와 바라보는 곳 사이를 덮는다. 넷에 하나쯤 벗어나면 다시 굽는다
  cover(far) {
    const v = this.v; if (v.wet + v.cover + v.rain + v.snow < .002) return; const R = Math.min(this.wide ? 2200 : 330, Math.max(62, far * (this.wide && far > 350 ? .6 : .95))), top = this.wide ? 1000 : 420, cam = this.camera, k = this.unit; cam.getWorldDirection(D); P.copy(cam.position).addScaledVector(D, (this.wide && far * .6 > R ? far : Math.min(far, R * .55)) / k); P.y = this.low / k; const bare = v.snow + v.cover > .1; if (bare !== this.bare) { this.bare = bare; this.lidR = 0; } const off = Math.hypot(P.x - this.lidAt.x, P.z - this.lidAt.z) * k; if (this.lidR && off < this.lidR * .28 && Math.abs(R - this.lidR) < this.lidR * .3 && Math.abs(P.y - this.lidAt.y) * k < 90) return;
    const l = this.lid, s = l.shadow, c = s.camera, r = R * 1.2 / k, px = 2 * r / 2048; this.lidAt.copy(P); this.lidR = R; this.W.uWxD.value.y = R; P.x = Math.round(P.x / px) * px; P.z = Math.round(P.z / px) * px; l.target.position.copy(P); l.position.copy(P).add(D.set(-this.wind.x * .055, 1, -this.wind.z * .055).multiplyScalar(top / k)); l.updateMatrixWorld(); l.target.updateMatrixWorld(); c.left = c.bottom = -r; c.right = c.top = r; c.near = 1 / k; c.far = (top + (this.base ? 500 : 100)) / k; c.updateProjectionMatrix(); this.stale = true;
  }

  // ── 단추. '화풍' 옆에 붙어 누르면 목록을 편다. 조작판의 높이가 그대로여서 구도도 그대로다
  buttons() {
    const row = document.getElementById('styles') ?? document.querySelector('#panel .styles') ?? document.querySelector('#panel .row') ?? document.getElementById('panel'), box = document.createElement('div'), css = document.createElement('style'); box.id = 'weather'; box.innerHTML = '<button id="wx-open" aria-haspopup="true" aria-controls="wx-list" aria-expanded="false"></button><div id="wx-list" role="group" ></div>'; row.prepend(box); say(box.lastChild, 'ui.weather', null, 'aria-label');
    css.textContent = `@layer page{#weather{flex:none}#wx-open{width:80px;padding:0}#wx-open::after{content:'';display:inline-block;margin:0 0 3px 7px;border:4px solid transparent;border-bottom-color:currentColor;border-top:0}#wx-open.busy{animation:wx-busy .8s infinite alternate}@keyframes wx-busy{to{opacity:.45}}#wx-list{display:none;position:absolute;bottom:calc(100% + 10px);gap:6px;padding:10px;grid-template-columns:repeat(3,76px);background:#12151c;border:1px solid var(--line);border-radius:12px;z-index:5}.open>#wx-list{display:grid}#wx-list button{padding:0}@media(max-width:640px){#wx-open{width:46px}#wx-open::after{display:none}:root:not([lang=ko]) #wx-open{width:auto;min-width:46px;padding:0 6px}${Object.keys(this.own).length ? '#wx-open{width:auto;min-width:46px;padding:0 6px}' : ''}#track .marks{white-space:nowrap}#track .marks span:nth-child(even){display:none}}@media(min-width:641px) and (max-height:440px){:root:not([lang=ko]) #wx-list:has(>:nth-child(7)){grid-template-columns:repeat(4,76px)}}}`; document.head.append(css);      // 영어는 조작판의 줄이 늘어 낮은 화면에서 목록의 위가 잘리므로 네 칸으로 낮춘다
    const [opener, list] = box.children, put = () => { const p = list.offsetParent, r = p.getBoundingClientRect(); list.style.left = `${Math.max(8, Math.min(innerWidth - 8, opener.getBoundingClientRect().right + 6) - list.offsetWidth) - r.left - p.clientLeft}px`; },
      open = on => { box.classList.toggle('open', on); opener.setAttribute('aria-expanded', on); if (on) { const st = document.getElementById('styles'); st?.classList.remove('open'); st?.querySelector('#style-open')?.setAttribute('aria-expanded', false); put(); } }; this.opener = opener; addEventListener('lang', () => { if (box.classList.contains('open')) put(); });
    for (const k of [...Object.keys(NAMES), ...Object.keys(this.own)]) btn('#wx-list', named('weather', NAMES[k] ?? k), () => { this.picked?.(k); this.set(k); }).dataset.wx = k; opener.onclick = () => open(!box.classList.contains('open')); addEventListener('pointerdown', e => { if (!box.contains(e.target)) open(false); }); box.addEventListener('keydown', e => { 
      const L = [...list.children], i = L.indexOf(document.activeElement), cols = getComputedStyle(list).gridTemplateColumns.split(' ').length || 3, to = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (e.key === 'Escape') { open(false); opener.focus(); } else if (to) { e.preventDefault(); e.stopPropagation(); open(true); L[Math.min(L.length - 1, Math.max(0, i + to))].focus(); } });      // 화풍의 화살표 이동, 페이지의 카메라 이동과 겹치지 않게 멈춘다
    this.show();
  }
  show() { mark('#wx-list button', b => b.dataset.wx === this.name); if (this.opener) { const on = this.name !== 'clear'; say(this.opener, on ? named('weather', NAMES[this.name] ?? this.name) : 'ui.weather'); this.opener.setAttribute('aria-pressed', on); } }
}
