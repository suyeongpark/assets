import * as THREE from 'three';
import { S, DATES, setHour, phase, elevation } from './day.js';
import { U, fur } from './look.js';
import { makeSky, makeStars } from './sky.js';
import { Lights, COL } from './light.js';
import { GY, buildLand } from './land.js';
import { makeModel } from './model.js';
import { buildPlants } from './plants.js';
import { paint, paintBar } from './season.js';
import { VIEWS, STAR, Views } from './views.js';
import { AREA, RIM, CELL, chunks, roofs, ban, climb, paths, rounds, blocked } from './solid.js';
import { makeWeather } from './weather.js';
import LAY from './layout.json';
import { makeRenderer, orbit, makeComposer, fitWindow, warm } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, ready } from '../../../../shared/ui.js';
import { follow } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Cat } from '../../../../shared/hero/index.js';

const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 30000);
const envLight = makeSky(renderer, scene), lights = new Lights(scene, renderer), stars = makeStars(scene), land = buildLand(scene), model = makeModel(scene, lights.spots); let plants, hero;

// ── 화면 합성과 조작
// 번짐은 절반 크기로 구한다. 장면은 늘 2번 판에 그리므로 1번 판은 여러 번 표본화하지 않는다
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .5, .9); comp.renderTarget1.samples = 0; comp.passes.at(-1).needsSwap = false;
{ const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); }
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { minDistance: 3, maxDistance: 160, autoRotate: true, autoRotateSpeed: -.6, rotateSpeed: .6 });
const views = new Views({ camera, ctl, dom: renderer.domElement, walking: () => hero?.on });
const { px, size } = fitWindow({ renderer, comp, camera, fov: () => hero?.on ? hero.fov : views.angle(), after: (w, h, r) => { if (views.view === STAR) views.lens(); stars.px.value = r * Math.min(1.25, Math.max(.9, h / 850)); } });
let color = COL[q.get('l')] ? q.get('l') : null, cons = q.get('c') === '1', season = DATES[q.get('s')] ? q.get('s') : '가을', seen = false, consB = null;      // cons: 별자리를 켰는지   seen: 별자리를 한 번이라도 보았는지
function go(n, instant) {
  hero?.leave(); keys.stop(); views.go(n, instant);
  if (n === STAR && !instant) { if (S.night < .6) { hour = 21; setPlay(false); } bare(); }
  if (n === STAR && !seen && !q.has('c')) { seen = true; cons = true; press(); }
  markView(n);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const spin = toggle('#views', 'ui.spin', true, () => ctl.autoRotate = !ctl.autoRotate);
const press = () => { markColor(color); mark('#seasons button', b => b.dataset.s === season); consB?.setAttribute('aria-pressed', cons); };
colorChips(COL, n => { color = n; press(); if (n && S.lamp < .5) hour = 20.5; });
consB = btn('#views', 'star.lines', () => { cons = !cons; seen = true; press(); if (cons) { if (S.night < .5) hour = 21; bare(); } });
function setSeason(n) { season = n; paint(n); plants.season(n); envLight.reset(); lights.redraw(); paintBar(n); press(); }
for (const n in DATES) btn('#seasons', 'season.' + n, () => { if (n !== '겨울') weather.leave('snow'); setSeason(n); }, '', 'star.day', { day: new Date(Date.UTC(DATES[n][0], DATES[n][1] - 1, DATES[n][2])) }).dataset.s = n;
let hour = q.has('t') ? +q.get('t') % 24 : 16.6, playing; const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; }, onHour: h => { hour = h; } });

// 날씨. 눈을 고르면 겨울이 된다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, U, sky: envLight, crowns: () => model.crowns, season: { get: () => season, set: s => setSeason(s) },
  day: { get: () => hour, set: h => { hour = h; apply(0); }, elevation: h => elevation(h, season) },      // 켜기 전에 해 쪽의 빛으로 바꿔 두어야 날씨의 셰이더를 그쪽부터 만든다
  // 무지개는 늦은 오후에 선다. 해의 반대쪽에서 33도 왼쪽을 보는 자리에 서면 왼쪽 다리가 첨성대 옆에 걸린다. 철마다 해의 자리가 달라 그때그때 셈한다
  bow: () => {
    go('전체', true); views.fly = null; ctl.maxPolarAngle = Math.PI; views.fov = VIEWS[views.view][2]; views.lens(); let h = 12; while (elevation(h, season) > 17) h += .1;
    const s = U.uSun.value, a = Math.atan2(-s.x, -s.z) + .58; return { eye: [-16 * Math.sin(a), 1.7, -16 * Math.cos(a)], to: [0, 6.2, 0], hour: h };
  },
  look: () => { if (hero.on || views.fly) return false; ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); ctl.minDistance = .1; ctl.target.sub(camera.position).setLength(3).add(camera.position); return true; } });
weather.dawn = () => lights.dawn(weather);
const bare = () => { if (weather.goal(weather.name)[0] > .5) weather.set('clear'); }, smooth = v => THREE.MathUtils.smoothstep(v, .15, .6);      // bare: 구름이 덮은 하늘에서는 별이 보이지 않으므로, 별을 보러 갈 때 걷는다
function apply(dt) {
  setHour(hour, season); weather.update(dt, S); follow(U, S, lights.sun);
  const n = S.night, clear = 1 - smooth(weather.v.cloud), ease = 1 - Math.exp(-dt * 3); U.uDim.value += ((views.view === STAR && !hero.on ? .16 : 1) - U.uDim.value) * ease;      // 별을 볼 때는 조명을 낮춘다
  lights.side(dt, weather); lights.daylight(hour, hero, weather.through);
  renderer.toneMappingExposure = 1.0 + .15 * n; bloom.strength = .05 + .17 * S.lamp;
  envLight(hour, weather.air);
  lights.flood(color, hour, ease); stars.show(clear, cons, ease, camera); plants.thin(camera);
  showTime(hour, 'clock.season', 10, { season: 'season.' + season, phase: 'phase.' + phase(hour) });
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => GY(x, z) + .9, box: [-70, 70, -70, 70, 50], walk: 1.2, max: 14, reach: 14, can: () => !views.fly && views.view !== STAR, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }, solid: blocked });
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다. '전체'에서 켜면 남쪽 산책로에서 창이 난 쪽을 보고 시작한다
const HOME = { at: [0, .3, 32], yaw: Math.PI / 2, op: -.17 }, whole = () => views.view === '전체' && !keys.free;
hero = new Character({ Hero: Cat, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun: lights.sun, std: fur, comp,
  solid: { chunks: () => chunks(land, model.hard), roofs: () => roofs(model.tile), cell: CELL, area: RIM, round: rounds() }, limit: AREA, ban, cat: { paths: () => paths(camera.position), climb, low: .7, fall: -3, rise: .17 },
  start: () => HOME, home: () => whole() ? HOME : null, before: () => whole() ? undefined : views.outside(), onStart: () => { views.fly = null; keys.stop(); }, onStop: () => views.back() });
const swap = () => lights.swap(); let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  U.uT.value += dt * (playing ? 2 : 1); if (playing) hour = (hour + dt * .4) % 24; apply(dt); if (lights.both) weather.pair(swap);
  if (hero.on) hero.update(dt); else views.move(dt, keys); U.uCat.value.set(hero.pos.x, hero.pos.z, hero.on ? 1 : 0, 0);
  comp.render(); px.tick(dt); requestAnimationFrame(frame);
}

// ── 모델을 읽고 첫 화면을 연다. 낮과 밤의 셰이더를 미리 만들어 해 질 때 끊기지 않게 한다
await model.load(); plants = buildPlants(scene, model.hard);
setSeason(season); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); views.land(); size(); if (views.view === STAR) U.uDim.value = .16; if (cons) stars.open();
setHour(hour, season); lights.open(color, hour); apply(.016); renderer.shadowMap.needsUpdate = true;
const w = lights.warm = await warm(renderer, scene, camera, comp, { states: [swap] }); w.rest.then(() => { lights.both = true; if (weather.live) weather.twin = true; hero.prepare(); });
apply(.016); renderer.shadowMap.needsUpdate = true; comp.render(); renderer.getContext().finish();
ready(); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = { hero, weather, px, style, go, set hour(h) { hour = h; }, U, scene, renderer, camera, ctl, hard: model.hard, land, LAY, kit: model.kit, VIEWS, sun: lights.sun, setSeason };
