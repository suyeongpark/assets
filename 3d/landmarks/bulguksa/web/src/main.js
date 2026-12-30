import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { P, U, HEAD, std } from './look.js';
import { buildHills } from './land.js';
import { buildLotus } from './lotus.js';
import { makeTemple } from './model.js';
import { roomAt } from './room.js';
import { ground, blocked, shapes, rounds, climber, onHoly, AREA, LIMIT, YARD } from './solid.js';
import { VIEWS, Views } from './views.js';
import { buildLife } from './life.js';
import { makeWeather, LEAF } from './weather.js';
import { SCENES } from './scenes.js';
import TREES from './trees.json';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, timeBar, showTime, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { Scenes } from '../../../../shared/style/scene.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Trees } from '../../../../shared/trees.js';
import { Character } from '../../../../shared/character/index.js';
import { Cat } from '../../../../shared/hero/index.js';

const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .3, 16000);
// ── 하늘과 해, 달
const sky = skyMesh(skyMaterial(U, HEAD, { moon: '.46,.42,-.62' }), 5); scene.add(sky); const envLight = skyLight(renderer, scene, sky);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 62, bottom: -62, near: 60, far: 640 }); sun.target.position.copy(P(-17, 14, 6)); scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.35, .62, .55); scene.add(moon);
buildHills(scene); const temple = makeTemple(scene), lotus = buildLotus(scene);

// ── 화면 합성과 조작
let hero, still, within = -1, shadowH = -9;      // within: 카메라가 있는 방(-1이면 바깥)   shadowH: 그림자를 구운 시각
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .9);
const ctl = orbit(camera, renderer, { autoRotate: true, rotateSpeed: .55 });
const style = new Style({ comp, camera });
const views = new Views({ camera, ctl }), wide = () => hero?.on ? hero.fov : still?.on ? still.fov : views.fov(keys.free, within);
const { px, size } = fitWindow({ renderer, comp, camera, fov: () => wide(), draw: () => draw() });
const over = n => mode === '연등' && (n === '다보탑' || n === '석가탑');      // 연등에 탑이 가리지 않게 등 위에서 본다
function go(n, instant) {
  hero?.leave(); const pose = still.view(n); if (pose) still.enter(n, instant); else still.leave('view');
  keys.stop(); views.go(n, { instant, pose, over: over(n) }); markView(n);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
// 날씨. 명장면은 맑은 날에 맞춘 그림이라 그동안 걷는다. 무지개는 땅에서 보면 나무에 가리므로 마당과 석단이 함께 보이는 높은 자리로 옮긴다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, wood: () => wood, picked: () => still.leave('weather'), day: { get: () => clock, set: h => { clock = h; }, elevation },
  bow: () => { go('하늘에서', true); views.fly = null; return { eye: [62, 32, 20], to: [-6, 32, -8] }; },
  look: () => { if (hero.on || still.on || within >= 0 || views.fly) return false; turn(false); ctl.minDistance = .1; ctl.target.sub(camera.position).setLength(3).add(camera.position); return true; } });
// 명장면: 화면을 움직이면 앞의 화풍, 시각, 재생, 회전으로 돌아간다
still = new Scenes({ style, camera, ctl, scenes: SCENES, place: P, go, draw: () => draw(), movers: () => people.folk.filter(o => !o.hide && o.at[2] > 8).map(o => [...o.at, 1.75]),
  tick: dt => { if (weather.live) { weather.jump(); apply(0); } life(dt, true); },
  hold: () => {
    const was = [playing, ctl.autoRotate], back = weather.aside(); setPlay(false); turn(false);
    return why => { if (why !== 'weather') back(); if (why === 'camera') views.fly = null; if (why !== 'play') setPlay(was[0]); if (why !== 'spin') turn(was[1]); };
  } });
const spin = toggle('#views', 'ui.spin', true, () => { still.leave('spin'); return ctl.autoRotate = !ctl.autoRotate; }), turn = on => { ctl.autoRotate = on; spin.setAttribute('aria-pressed', on); };
// 등불: 경관 조명 / 연등 / 달빛만. up: 경관 조명의 밝기   lo: 연등의 밝기
const MODES = { '경관 조명': [1, 0], '연등': [.85, 1], '달빛': [0, 0] }; let mode = MODES[q.get('l')] ? q.get('l') : '경관 조명', up = 1, lo = 0;
const press = () => mark('#colors button', b => b.dataset.c === mode);
for (const n in MODES) btn('#colors', 'light.' + n, () => { still.leave('light'); const o = over(views.view); mode = n; press(); if (o !== over(views.view)) go(views.view); shadowH = -9; if (S.lamp < .5) clock = 20; }).dataset.c = n; press();
let clock = q.has('t') ? +q.get('t') : 15.2, playing;
const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; still.leave('play'); }, onHour: h => { clock = h; still.leave('hour'); } });

const mix = (a, b, t) => a + (b - a) * t; let bright = 0;      // bright: 집 안의 어둠에 익은 눈
function cull() {
  within = roomAt(camera.position); temple.cull(camera.position, within, renderer); if (hero?.on) return;
  const f = wide(), near = within >= 0 ? .08 : .3; if (Math.abs(camera.fov - f) > .05 || camera.near !== near) { camera.fov += (f - camera.fov) * .09; camera.near = near; camera.updateProjectionMatrix(); }
}
function apply(dt = 0) {
  const hour = still.time(clock, dt); setHour(hour); weather.update(dt, S); follow(U, S, sun);
  const n = S.night, [a, b] = MODES[still.on ? '경관 조명' : mode]; up += (a - up) * .08; lo += (b - lo) * .08; U.uUp.value = up; U.uLotus.value = lo; lotus.visible = b > 0;
  U.uSunCol.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power * .95; sun.position.copy(S.sun).multiplyScalar(320).add(sun.target.position); moon.intensity = .42 * n * weather.through;
  if (Math.abs(hour - shadowH) > .035) { renderer.shadowMap.needsUpdate = true; shadowH = hour; }
  U.uSunOn.value = S.power > .02 ? 1 : 0; U.uDay.value.copy(S.hor).lerp(S.zen, .45).addScaledVector(S.col, S.power * .10).multiplyScalar(mix(.55, 1, bright)); U.uCan.value.set(1, .60, .29).multiplyScalar(mix(.55, 1.15, S.lamp));
  bright += ((within >= 0 ? 1 : 0) - bright) * .07; renderer.toneMappingExposure = (.98 + .30 * n) * mix(1, mix(1.9, 1.25, n), bright); bloom.strength = .05 + .20 * S.lamp;
  envLight(hour, .9 * weather.air); showTime(hour, 'phase.' + phase(hour));      // 반사와 간접광, 시계
}
const people = buildLife(scene);
// calm: 나무를 멈춰 둔다(명장면)
function life(dt, calm) {
  wood.root.visible = within < 0 || camera.matrixWorld.elements[10] < .72;      // 안에서 불단 쪽을 볼 때는 나무가 보이지 않는다
  if (wood.update(calm ? 0 : dt, camera)) renderer.shadowMap.needsUpdate = true; people.update(dt, camera, temple.inner, hero.on);
}
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다
hero = new Character({ Hero: Cat, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std, comp, cat: { dim: () => within >= 0, climb: climber(temple.holy), off: onHoly(temple.holy), low: .7, fall: -30 },
  solid: { meshes: () => shapes(temple.walls), roofs: () => temple.tiles, cell: 8, area: AREA, round: rounds(people.folk) }, limit: LIMIT,
  home: was => was.position.z > 34 || was.position.y > 40 ? YARD : null, start: () => YARD, onStart: () => { still.leave('hero'); views.fly = null; keys.stop(); } });
const keys = moveKeys({ camera, ctl, ground: (x, z) => ground(x, -z), box: [-120, 70, -120, 120, 90], walk: 1.3, max: 30, reach: 25, can: () => !views.fly, onStart: () => { still.leave('camera'); turn(false); }, solid: blocked });
size(); let last = 0;
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shadowH = -9; } comp.render(); }      // 해가 진 뒤에는 나무가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!still.frame(dt, !views.fly)) tick(dt); requestAnimationFrame(frame);
}
function tick(dt) {
  U.uT.value += dt * (playing ? 3 : 1); if (playing) clock = (clock + dt * .55) % 24; apply(dt);
  if (hero.on) { hero.update(dt); cull(); life(dt); draw(); } else { views.move(dt, keys, within); views.press(keys.free || q.has('cam')); cull(); life(dt); draw(); views.back(); }
  px.tick(dt);
}

// ── 나무와 모델을 놓고 첫 화면을 연다
const wood = new Trees(scene, (o, p) => std(o, { ...p, roof: true }), TREES.map(([kind, x, y, z, h]) => ({ kind, at: [x, z, -y], h })), { sun, season: LEAF, detail: .75 });
wood.root.traverse(o => { o.renderOrder = 4; });     // 건물, 산, 나무, 하늘 차례로 그려 가려진 잎의 계산을 줄인다
await temple.load(); go(VIEWS[q.get('v')] || still.view(q.get('v')) ? q.get('v') : '석단 앞', true); views.land();
if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(P(c[0], c[1], c[2])); ctl.target.copy(P(c[3], c[4], c[5])); ctl.autoRotate = false; ctl.minDistance = .5; }
[up, lo] = MODES[mode]; cull(); bright = within >= 0 ? 1 : 0; camera.fov = wide(); camera.updateProjectionMatrix(); life(0); apply();
const { rest } = await warm(renderer, scene, camera, comp, { draw }); if (still.on) await still.open(); else draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { hero, weather, px, still, go, walls: temple.walls, ctl, keys, roomAt, style, renderer, comp, scene, camera, wood, people: people.people, inner: temple.inner, fire: people.fire, U };
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
