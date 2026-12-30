import * as THREE from 'three';
import { S, DATES, setHour, phase, elevation } from './day.js';
import { U, std, NIGHTL } from './look.js';
import { sky, envMat, dome, starPx, turn } from './sky.js';
import { D, height } from './data.js';
import { build } from './land.js';
import { bigNoise } from './big.js';
import { Lake } from './water.js';
import { Vapor } from './clouds.js';
import { Life } from './life.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { Weather, RAINY } from '../../../../shared/weather.js';
import { follow } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Kestrel } from '../../../../shared/hero/index.js';
import { LIMIT, meshes, chunks, water as pool, ground, gap, rounds, perches } from './solid.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 1, 150000); scene.add(sky, dome); renderer.setClearColor(0, 1);
const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x9fb8ff, 0); moon.position.set(-.35, .62, .70); scene.add(moon); U.uBig.value = bigNoise(renderer);
const { hide, lod, solid } = build(scene), life = new Life(scene), lake = new Lake(scene, [...hide, ...life.men.map(m => m.root), life.cm, life.g, dome, U.seaMesh]);

// ── 화면 합성: 장면을 그린 다음 깊이를 읽어 구름을 얹는다
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .6, .95), vapor = new Vapor(camera); for (const t of [comp.renderTarget1, comp.renderTarget2]) { t.samples = 2; t.depthTexture = new THREE.DepthTexture(4, 4); } comp.insertPass(vapor, 1);
{ const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w >> 1, h >> 1); }      // 빛 번짐은 흐린 그림이라 절반 크기로도 같아 보인다
const style = new Style({ comp, camera }); let hero, H = 800, ratio = 1;
const ctl = orbit(camera, renderer, { minDistance: 6, maxDistance: 46000, rotateSpeed: .5 }), FOV = tall => tall ? 58 : 38;
const { px, size } = fitWindow({ renderer, comp, camera, draw: () => draw(true), fov: tall => hero?.on ? hero.fov : FOV(tall), lift: .4, after: (w, h, r) => { lake.size(w * r, h * r); starPx.value = r; H = h; ratio = r; grain(); } });
function grain() { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (H * ratio); }      // 한 화소가 차지하는 각. 화각이 바뀌면 다시 구한다

// ── 시점: 카메라 [x, y(북), 높이], 바라볼 곳, 그림자 반경, 흔들림
const [dx, dy, dz, da] = D.deck, at = (a, b, h) => [dx + Math.cos(da) * a - Math.sin(da) * b, dy + Math.sin(da) * a + Math.cos(da) * b, dz + h], on = (x, y, h) => [x, y, height(x, y) + h], st = D.stoneAt;
const VIEWS = {
  '하늘에서': { p: [640, -800, 2235], t: [-75, -95, 1835], r: 640, sway: .5 }, '동릉 정상에서': { p: at(.2, 1.2, 2.75), t: [-150, 5, 1846], r: 420, sway: .10 }, '표지석 앞': { p: at(-1.9, 7.1, 1.55), t: [st[0], st[1], st[2] + 1.05], r: 60, sway: .12 }, '호숫가': { p: on(104, -6, 2.1), t: [-190, 4, 1872], r: 360, sway: .08 },
  '남벽과 철쭉': { p: on(D.az[0], D.az[1], 2.7), t: [-250, -150, 1835], r: 420, sway: .06 }, '구상나무 숲': { p: on(D.f0[0], D.f0[1], 2.5), t: [D.f0[0] - 70, D.f0[1] + 14, height(D.f0[0] - 70, D.f0[1] + 14) + 6], r: 130, sway: .10 }, '구름 위에서': { p: [1750, -6300, 2110], t: [-60, 0, 1720], r: 1300, sway: .25 }, '제주 전체': { p: [9000, -30500, 13500], t: [0, -1200, 0], r: 2600, sway: .25 }
};
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]); let fly = null, view = '하늘에서', auto = true, T = 0, shadowR = 640, shH = -99, drag = false;
function go(n, instant, over) {
  if (hero?.on) { hero.leave(); shH = -99; grain(); } const V = over ?? VIEWS[n]; view = n; keys.stop(); shadowR = V.r; markView(over ? '' : n); const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1 && (n === '하늘에서' || n === '제주 전체')) p1.sub(t1).multiplyScalar(1.3).add(t1); const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; if (instant) return f(); const d = camera.position.distanceTo(p1); if (d > 700) return cutTo(f); fly = flight(camera, ctl.target, p1, t1);
}
const press = (box, v) => mark(`${box} button`, b => b.dataset.s === String(v)); let hour = q.has('t') ? +q.get('t') : 8.2, playing;
for (const n in VIEWS) btn('#views', 'view.' + n, () => { if (SKYFOR[n] && weather.calm) weather.set(SKYFOR[n]); go(n); }).dataset.v = n;
 const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);

// ── 계절: 풀 어두운 쪽, 밝은 쪽, 덤불, 구상나무, 넓은잎나무, 꽃, 눈, 상고대, 그 철의 호수
const C = { 봄: [[.080, .120, .032], [.215, .225, .080], [.036, .062, .020], [.030, .058, .024], [.075, .140, .032], 1, 0, 0, '평소'], 여름: [[.050, .098, .024], [.128, .172, .052], [.026, .054, .015], [.026, .052, .021], [.036, .082, .020], 0, 0, 0, '비 온 뒤'], 가을: [[.175, .125, .045], [.370, .270, .105], [.060, .052, .020], [.027, .048, .020], [.240, .085, .024], 0, 0, 0, '가문 때'], 겨울: [[.150, .115, .060], [.280, .220, .120], [.040, .042, .022], [.022, .038, .020], [.085, .068, .052], 0, 1, 1, '평소'] }, SK = ['uGrA', 'uGrB', 'uShA', 'uFir', 'uDec'], SN = ['uFlower', 'uSnow', 'uRime'];
const cold = [0, 0, 0]; let season = DATES[q.get('s')] ? q.get('s') : '여름', fadeS = 1; const seasonStep = k => { SK.forEach((n, i) => { const c = C[season][i]; U[n].value.lerp({ x: c[0], y: c[1], z: c[2] }, k); }); SN.forEach((n, i) => { cold[i] += (C[season][5 + i] - cold[i]) * k; }); U.uFlower.value = cold[0]; };
const LV = { '가문 때': D.level.low, 평소: D.level.mid, '비 온 뒤': D.level.high }; let water = LV[q.get('w')] ? q.get('w') : C[season][8]; const setWater = w => { water = w; press('#waters', w); }; for (const w in LV) btn('#waters', 'water.' + w, () => setWater(w), '', 'water.level', { h: LV[w].toFixed(1) }).dataset.s = w;
const setSeason = (s, now) => { season = s; if (s !== '겨울') weather.leave('snow'); press('#seasons', s); envLight.reset(); shH = -99; if (now) seasonStep(1); else { fadeS = 0; setWater(C[s][8]); } }; for (const s in DATES) btn('#seasons', 'season.' + s, () => { bare = false; setSeason(s); }).dataset.s = s;
// ── 날씨. 구름 위 시점은 구름이, 섬 전체는 맑은 날이 어울린다
const WX = { 맑음: [0, 0], 구름바다: [1, 0], '넘는 안개': [0, 1] }; const SKYFOR = { '구름 위에서': '구름바다', '제주 전체': '맑음' }; // 눈은 겨울에 쓰던 것(uSnow, uRime)이 풀과 나무, 얼음의 결까지 살리므로, 날씨 모듈의 눈은 쌓지 않고 그 양(weather.v.cover)을 따른다. bare: 눈을 골라서 온 겨울이라 아직 맨땅인지
let bare = false; const own = () => WX[weather.name] ?? WX.맑음;
const weather = new Weather({ scene, camera, renderer, comp, ctl, U, sky: envLight, skies: [new THREE.Mesh(sky.geometry, envMat)], wide: true, city: [0, 0, .12], own: { 구름바다: {}, '넘는 안개': {} }, start: q.get('wx') ?? (WX[q.get('x')] ? q.get('x') : SKYFOR[q.get('v')] ?? '구름바다'), mirror: () => lake,
  // 산 아래에서 정상을 멀리 바라볼 때는 안개를 산허리까지 올려 봉우리만 솟게 한다
  base: () => { const a = height(camera.position.x, -camera.position.z), b = height(ctl.target.x, -ctl.target.z), d = camera.position.distanceTo(ctl.target); return d > 2000 && d < 12000 ? Math.max(a, b) - 90 : Math.min(a, b); }, surface: () => ({ reflect: false, puddle: 0, snow: '0.' }),
  water: f => f.includes('uBed,b') ? f.replace('vec3 n=normalize(vec3(s.x*.20', `vec2 wr=${RAINY('vW.xz*.5')}*smoothstep(75.,10.,d); s+=wr*.8; vec3 n=normalize(vec3(s.x*.20`) : f.replace('vec3 col=mix(mix(deep,', 'deep=mix(deep,vec3(dot(deep,vec3(.3,.5,.2))),uWxA.x*.6); vec3 col=mix(mix(deep,'),
  season: { get: () => season, set: s => { if (s === '겨울') bare = season !== s; setSeason(s); } }, day: { get: () => hour, set: h => { hour = h; shH = -99; }, elevation: h => elevation(h, season) },
  bow: () => { go('하늘에서', true); return { eye: [837, 2060, 181], to: [-75, 2085, 20] }; },      // 동쪽 하늘에서 분화구 위로
  look: () => { if (hero.on || fly) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; } });
setWater(water); U.uLevel.value = LV[water]; [vapor.sea, vapor.fog] = own(); vapor.depth = () => weather.live ? weather.depth.value : null;
const setPlay = timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } }); renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
// 별 보기: 해가 진 능선에서 은하수가 선 쪽을 올려다본다
const stars = now => { const h = { 봄: 1.5, 여름: 22.6, 가을: 20.2, 겨울: 21 }[season], A = { 봄: 172, 여름: 188, 가을: 232, 겨울: 160 }[season] * Math.PI / 180, p = at(5.6, -11.5, 1.0); hour = h; setPlay(false); weather.set('clear'); go('별 보기', now, { p, t: [p[0] + Math.sin(A) * 60, p[1] + Math.cos(A) * 60, p[2] + 15], r: 420, sway: .05 }); }; btn('#scenes', 'scene.stars', () => stars());

function apply(dt) {
  setHour(hour, season); weather.update(dt, S); turn(weather.v.cloud < .6); follow(U, S, sun, .35); const n = S.night, p = camera.position, cover = weather.v.cover, sn = U.uSnow.value = Math.max(bare ? 0 : cold[1], cover), WXK = own(); U.uRime.value = Math.max(bare ? 0 : cold[2], cover); U.uLow.value = S.low * weather.through; const e = Math.min(1, dt * .8); U.uLevel.value += (LV[water] - U.uLevel.value) * e; vapor.sea += (WXK[0] - vapor.sea) * e; vapor.fog += (WXK[1] - vapor.fog) * e; vapor.enabled = vapor.sea + vapor.fog > .012; if (fadeS < 1) { fadeS = Math.min(1, fadeS + dt * .6); seasonStep(fadeS >= 1 ? 1 : Math.min(1, dt * 4)); if (fadeS >= 1) envLight.reset(); }
  U.uSunC.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power * (1 - .18 * sn); moon.intensity = .95 * n * (1 - .45 * sn) * weather.through;
  renderer.toneMappingExposure = (1.0 + .85 * n - .10 * S.low) * (1 - .16 * sn); bloom.strength = .22 * S.lamp + .12 * U.uLow.value * (S.sun.y > -.02 ? 1 : .3); bloom.enabled = bloom.strength > .004; envLight(hour, (.80 + .85 * n) * weather.air * (1 + cover * weather.v.cloud * (.28 - .70 * n)), S.low > .02 ? .14 : .3);
  if (lod(camera, hero.on) && !hero.on) shH = -99;
  const air = hero.on && hero.aim(top, SPAN), c = air ? air.at : ctl.target, far = c.distanceTo(sun.target.position), r = air ? air.r : shadowR; if (S.power > .003 && (Math.abs(hour - shH) > (playing ? .07 : .02) || far > r * .35 || sun.shadow.camera.right !== r)) { Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 5200 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0016; sun.target.position.copy(c); sun.position.copy(S.sun); sun.position.y = Math.max(.012, sun.position.y); sun.position.multiplyScalar(2600).add(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  showTime(hour, 'clock.season', 1, { season: 'season.' + season, phase: 'phase.' + phase(hour) });
}
// 초소와 표지석, 데크의 난간 바깥으로 돌아가게 한다
const hut = D.hutAt, solidAt = p => Math.hypot(p.x - hut[0], p.z + hut[1]) < 3.6 && p.y < hut[2] + 4.4 || Math.hypot(p.x - st[0], p.z + st[1]) < 1.1 && p.y < st[2] + 2.2, floor = (x, z) => { const a = (x - dx) * Math.cos(da) + (-z - dy) * Math.sin(da), b = -(x - dx) * Math.sin(da) + (-z - dy) * Math.cos(da), k = a > -6.3 && a < 3.4 && Math.abs(b) < 8.6; return Math.max(Math.hypot(x + 10, z - 15) < 130 ? U.uLevel.value : 0, height(x, -z), k ? dz + .4 : 0); };
// look: 모듈은 땅이 해발 0m쯤에 있다고 보고 바라보는 곳을 셈한다. 여기는 산꼭대기라 그 제한을 끄고, box로만 막는다
const keys = moveKeys({ camera, ctl, ground: (x, z) => floor(x, z) + 1.7, solid: solidAt, box: [-2600, 2600, -2600, 2600, 6000], look: [-9e9, 9e9, -9e9, 9e9], walk: 7, max: 190, reach: 500, can: () => !fly && view !== '제주 전체', onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
// 황조롱이 모드. 땅과 바위, 데크는 그리는 도형으로, 나무와 덤불, 사람, 노루는 둥근 모양으로 부딪힘을 본다
const SPAN = [380, 620, 900], top = (x, z) => height(x, -z), seats = perches(solid, life);
hero = new Character({ Hero: Kestrel, label: '황조롱이 모드', box: '#scenes', scene, camera, renderer, ctl, sun, std, comp, emit: NIGHTL, clip: .8, bird: { top: 2300, perch: seats }, solid: { meshes: () => meshes(solid), chunks: () => chunks(solid, seats), ground, water: pool, gap, round: rounds(solid, life) },
  start: () => ({ at: [330, 2010, 330], yaw: 2.62 }), limit: LIMIT, onStart: () => { fly = null; keys.stop(); shH = -99; U.uFly.value = 1; }, onStop: () => { shH = -99; grain(); } });
function move(dt) {
  if (hero.on) { hero.update(dt); U.uVeil.value = hero.veil; return grain(); } U.uVeil.value = U.uFly.value = 0;
  const V = VIEWS[view]; if (fly) { glide(fly, dt, 2.3, camera, ctl.target, d => Math.min(120, d * .16)); const g = floor(camera.position.x, camera.position.z) + 1.4; if (camera.position.y < g) camera.position.y = g; if (fly.u >= 1) fly = null; }
  const p = camera.position, g = floor(p.x, p.z) + 1.3, tall = innerWidth < innerHeight; ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, g); ctl.minDistance = V?.r === 60 ? 2.5 : 6; ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = (V?.sway ?? .05) * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); if (!keys.free && !fly) { const h = floor(p.x, p.z) + 1.2; if (p.y < h) p.y = h; }
  camera.near = Math.min(120, Math.max(.3, (p.y - g) * .12)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0; const draw = all => { if (all) lake.n = 0; lake.render(renderer, camera); const b = hero.on && vapor.enabled && !style.on && !weather.live && hero.body.root; vapor.hero = b && b.visible ? hero : null; if (vapor.hero) b.visible = false; comp.render(); if (vapor.hero) b.visible = true; };
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * (.05 + .25 * Math.min(1, Math.max(0, Math.abs(S.elev - 1) - 3) / 10))) % 24;       // 해가 뜨고 질 때는 천천히
  life.update(dt, T, hour, camera.position, hero.on ? hero.pos : null); move(dt); apply(dt); draw(); px.tick(dt); requestAnimationFrame(frame);
}
setSeason(season, true); if (q.get('v') === '별 보기') stars(true); else go(VIEWS[q.get('v')] ? q.get('v') : '하늘에서', true); T = U.uT.value = 3; life.update(.01, 3, hour, camera.position); move(.016); apply(.016); const { rest } = await warm(renderer, scene, camera, comp, { draw: () => draw(true) }); renderer.shadowMap.needsUpdate = true; draw(true); renderer.getContext().finish(); ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__dbg = { hero, weather, go, setSeason, get hour() { return hour; }, set hour(h) { hour = h; }, keys, style, height, renderer, scene, camera, ctl, px, draw, comp, water: lake, life, sun, U, D };
