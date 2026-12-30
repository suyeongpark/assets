import * as THREE from 'three';
import { S, DAY, setHour, phase, elevation } from './day.js';
import { U, std, waveAt } from './look.js';
import { sky, envMat, dome, starPx, turn } from './sky.js';
import { Sea } from './sea.js';
import { D } from './data.js';
import { buildIsland } from './island.js';
import { Life } from './life.js';
import { Under } from './under.js';
import { makeWeather } from './weather.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, cleanPass, warm } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Style } from '../../../../shared/style.js';
import { Character } from '../../../../shared/character/index.js';
import { Gull } from '../../../../shared/hero/index.js';

const still = q.get('play') === '0', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 60000); scene.add(sky, dome);
const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x9fb8ff, 0); moon.position.set(-.35, .62, .70); scene.add(moon);
const REEF = [58, -34], isl = await buildIsland(scene), life = new Life(scene, isl), under = new Under(scene, REEF, isl.bed), sea = new Sea(scene, [...life.hidden, isl.grass.mesh, ...isl.thin, dome], isl);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .6, .92);
// 셰이더의 나눗셈이 어쩌다 만든 '숫자가 아닌 값' 하나가 번짐 효과를 타고 화면 전체를 검게 만들지 않도록 지운다
comp.insertPass(cleanPass(), 1);
{ const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); }       // 번짐은 흐린 빛이라 절반 크기로 셈한다
comp.renderTarget1.samples = 0;       // 장면은 renderTarget2에 그린다. 뒤의 효과만 쓰는 쪽은 여러 점을 재지 않아도 된다
const style = new Style({ comp, camera }); let hero;
const ctl = orbit(camera, renderer, { minDistance: 14, maxDistance: 2600, rotateSpeed: .5 }); let tall = false, H = 800, ratio = 1;
// 해상도가 바뀌면 물에 비친 모습도 비워지므로 함께 다시 그린다(안 그리면 한 장면 동안 바다가 까맣다)
const { px, size } = fitWindow({ renderer, comp: { setPixelRatio: r => comp.setPixelRatio(r), setSize: (w, h) => comp.setSize(w, h), render: () => draw() }, camera, fov: t => { tall = t; return hero?.on ? hero.fov : t ? 56 : 36; }, lift: .4, after: (w, h, r) => { sea.size(w * r, h * r); starPx.value = r; H = h; ratio = r; } });
// 시점: 카메라 [x 동, y 북, 높이], 바라볼 곳, 자동 회전, 그림자 반경, 화각
const VIEWS = {
  '섬 전체': { p: [560, -760, 230], t: [0, -30, 40], sway: .5, r: 640 }, '유람선에서': { ride: true, r: 420, fov: 50 }, '해돋이': { p: [-817, -484, 9], t: [130, -20, 62], sway: .05, r: 560, sunrise: true },
  '선착장': { p: [-6, -290, 10], t: [88, -219, 13], sway: .08, r: 260, fov: 46 }, '서도 앞': { p: [186, -226, 113], t: [-60, 62, 60], sway: .10, r: 330, fov: 42 }, '독립문바위': { p: [470, -372, 7], t: [424, -190, 19], sway: .16, r: 260 },
  '천장굴': { p: [250, -214, 118], t: [222, -160, 52], sway: .12, r: 200, fov: 56 }, '물속': { p: [66, 10, -4.9], t: [42, 72, -1.2], sway: .12, r: 90, fov: 58, under: true }
}, FIRST = '섬 전체';
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]); let fly = null, view = FIRST, auto = true, T = 0, shH = -99, drag = false, yaw = 0, pitch = 0, deep = false, hour = 9.6; const shC = new THREE.Vector3(1e9, 0, 0), box = [-1500, 1500, -1500, 1500, 900];
const riseHour = (() => { let h = 4; while (elevation(h, DAY) < 1.15) h += .01; return h; })();
function go(n, instant) {
  hero?.leave(); const V = VIEWS[n]; view = n; keys.stop(); markView(n); yaw = pitch = 0; const wet = !!V.under, cut = wet !== deep; if (V.sunrise && !q.has('t')) { hour = riseHour; } if (wet && S.elev < 12 && !q.has('t')) hour = 11;
  if (V.ride) return instant ? (deep = false, box[4] = 900, fly = null) : cutTo(() => { deep = false; box[4] = 900; fly = null; });
  const p1 = v3(V.p), t1 = v3(V.t); if (tall && n === FIRST) p1.sub(t1).multiplyScalar(1.45).add(t1); const f = () => { deep = wet; box[4] = wet ? -1.2 : 900; camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; if (instant || cut || camera.position.distanceTo(p1) > 1300 || Math.min(p1.y, camera.position.y) < 60 && camera.position.distanceTo(p1) > 260) return instant ? f() : cutTo(f);
  fly = flight(camera, ctl.target, p1, t1);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => { q.delete('t'); go(n); }).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
// 바다: 물결의 크기와 거친 정도
const SEAS = { 잔잔: [.28, 0], 보통: [.72, .10], '거친 날': [2.5, 1] }; let mood = SEAS[q.get('sea')] ? q.get('sea') : '보통'; const press = () => mark('#seas button', b => b.dataset.s === mood);
for (const s in SEAS) btn('#seas', 'sea.' + s, () => { mood = s; press(); if (s === '거친 날' && deep) go(FIRST); }).dataset.s = s; press();
let beam = q.get('beam') !== '0'; toggle('#lights', 'light.beam', beam, () => { beam = !beam; if (beam && S.lamp < .5) { hour = 20.6; setPlay(false); } return beam; });
if (q.has('t')) hour = +q.get('t'); let playing; const setPlay = timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } }); renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
renderer.domElement.addEventListener('pointermove', e => { if (drag && VIEWS[view].ride) { yaw += e.movementX * .004; pitch = clamp(pitch + e.movementY * .003, -.5, .6); } });

// 날씨. 물속에서는 날씨를 걷었다가 나오면 되돌리고, 물속에서 날씨를 고르면 섬 전체로 나온다
let dry = null; const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, skies: [new THREE.Mesh(sky.geometry, envMat)], sunk: [under.g, isl.bed], mirror: () => sea, day: { get: () => hour, set: h => { hour = h; }, elevation: h => elevation(h, DAY) },
  picked: n => { if (deep || VIEWS[view].under && !hero.on) { dry = null; go(FIRST); } else if (n === 'rainbow' && VIEWS[view].ride && !hero.on) go(FIRST, true); },
  bow: () => { go(FIRST, true); return { eye: [788, 90, 101], to: [0, 165, -10] }; },      // 동남쪽 바다에서 두 섬 옆으로
  look: () => { if (hero.on || fly || deep || VIEWS[view].ride) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; } });
let storm = SEAS[mood][1], wave = SEAS[mood][0]; const G = new THREE.Vector3(), grey = (v, k, m) => { const l = (v.x * .3 + v.y * .5 + v.z * .2) * m; v.lerp(G.set(l * .94, l, l * 1.06), k); };
function apply(dt) {
  storm += (SEAS[mood][1] - storm) * Math.min(1, dt * .9); wave += (SEAS[mood][0] - wave) * Math.min(1, dt * .7); U.uStorm.value = storm; U.uWave.value = wave; U.uUnder.value = +deep;
  if (deep && !dry && !weather.calm) { dry = weather.aside(); weather.jump(); } else if (!deep && dry) { dry(); dry = null; weather.jump(); }
  setHour(hour, DAY); grey(S.hor, storm * .85, .62); grey(S.zen, storm * .85, 1.15); grey(S.glow, storm * .85, .5); S.power *= 1 - .86 * storm; S.lamp = Math.max(S.lamp, storm > .5 ? (storm - .5) * 1.2 : 0); weather.update(dt, S); turn(weather.v.cloud < .6); follow(U, S, sun, .35); const n = S.night; U.uLow.value = S.low * weather.through;
  U.uSunC.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power * (deep ? .75 : 1); moon.intensity = .95 * n * weather.through; life.on.value += (+beam - life.on.value) * Math.min(1, dt * 4);
  renderer.toneMappingExposure = (deep ? 1.35 : 1.02) + .80 * n - .10 * S.low + .12 * storm; bloom.strength = deep ? .12 : .05 + .24 * S.lamp + .10 * U.uLow.value * (S.sun.y > -.02 ? 1 : .3);
  if (envKey !== mood + deep + (storm > .5)) { envKey = mood + deep + (storm > .5); envLight.reset(); } envLight(hour, (.80 + .85 * n) * weather.air, S.low > .02 ? .09 : .3);
  under.g.visible = isl.bed.visible = deep; const air = hero.on && hero.aim(top, SPAN), c = air ? air.at : view === '해돋이' ? shC.set(0, 0, 60) : VIEWS[view].ride && !keys.free ? shC.set(60, 0, 40) : ctl.target, R = air ? air.r : VIEWS[view].ride ? 640 : keys.free && !deep ? Math.max(VIEWS[view].r, 330) : VIEWS[view].r, far = c.distanceTo(sun.target.position);
  if (Math.abs(hour - shH) > .035 || far > R * .3 || sun.shadow.camera.right !== R) { Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 50, far: 3800 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = R * .0016; sun.target.position.copy(c); sun.position.copy(S.sun); sun.position.y = Math.max(.012, sun.position.y); sun.position.multiplyScalar(1900).add(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  showTime(hour, deep ? 'view.물속' : mood === '거친 날' ? 'clock.rough' : 'phase.' + phase(hour), 1, { phase: 'phase.' + phase(hour) });
}
let envKey = ''; const SPAN = [330, 520, 760], top = (x, z) => Math.max(0, D.top(x, z));
const swell = () => 1.7 + wave * 1.7, floor = (x, z) => deep ? Math.min(-1.3, -D.depth(x, z) + 1.1) : Math.max(swell(), D.top(x, z) + 2.2);
const keys = moveKeys({ camera, ctl, ground: floor, box, walk: 9, max: 130, reach: 300, solid: p => deep && (D.depth(p.x, p.z) < 2.6 || D.sd(p.x, p.z) < 3 || Math.hypot(p.x - REEF[0], p.z - REEF[1]) > 62), can: () => !fly && !VIEWS[view].ride, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
// 괭이갈매기 모드. 바위와 건물은 그리는 도형으로, 앉은 갈매기와 사람, 배는 둥근 모양으로 부딪힘을 본다
let kept; const levelOut = () => { const p = camera.position; kept = { p: p.clone(), t: ctl.target.clone() }; cutTo(() => { deep = false; box[4] = 900; }); const d = ctl.target.clone().sub(p).setY(0).normalize(); p.y = waveAt(p.x, p.z) + 3.5; camera.lookAt(p.x + d.x, p.y - .12, p.z + d.z); camera.updateMatrixWorld(); return true; };      // 물속에서 켜면 바로 위의 물 밖에서 시작한다
hero = new Character({ Hero: Gull, label: '갈매기 모드', box: '#lights', scene, camera, renderer, ctl, sun, std, comp, solid: { meshes: () => [...isl.solid, ...isl.built], water: waveAt, round: (x, z, r) => life.near(x, z, r) }, bird: { shun: (x, z) => isl.grass.lush(x, z) * 5 },
  start: () => ({ at: [330, 70, 400], yaw: 2.26 }), limit: [-1000, 1000, -1050, 900, 520], before: () => { kept = null; return deep && levelOut(); }, onStart: () => { fly = null; keys.stop(); shH = -99; }, onStop: () => { shH = -99; if (kept) cutTo(() => { deep = true; box[4] = -1.2; camera.position.copy(kept.p); ctl.target.copy(kept.t); }); } });
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Vector3();
function move(dt) {
  if (hero.on) { hero.update(dt); U.uHero.value.copy(hero.pos); sea.level += ((hero.S.swim ? waveAt(hero.pos.x, hero.pos.z) : 0) - sea.level) * Math.min(1, dt * 5); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (H * ratio); return; }
  if (U.uHero.value.y > -99) { U.uHero.value.set(0, -9999, 0); sea.level = 0; } const V = VIEWS[view], p = camera.position; let fov = tall ? Math.min(78, (V.fov || 36) * 1.45) : V.fov || 36;
  if (V.ride) { // 여객선 뒤쪽 갑판에서 섬을 바라본다. 끌면 둘러본다
    ctl.enabled = false; const m = life.boats[0].m; p.set(-13.6, 8.45, -1.3).applyMatrix4(m.matrixWorld); A.set(20, 58, 40).sub(p); const d = Math.hypot(A.x, A.z), a = Math.atan2(A.x, -A.z) + yaw, e = clamp(Math.atan2(A.y - 0, d) * .55 + .02 + pitch, -.6, 1.1); B.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); ctl.target.copy(p).addScaledVector(B, 200); Q.set(0, 1, 0).applyQuaternion(m.quaternion).lerp(A.set(0, 1, 0), .55).normalize(); camera.up.copy(Q); camera.lookAt(ctl.target); camera.up.set(0, 1, 0); camera.near = .25;
  } else {
    if (fly) { glide(fly, dt, 2.8, camera, ctl.target, d => Math.min(120, d * .14)); if (fly.u >= 1) fly = null; }
    const g = floor(p.x, p.z) - .3; ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, Math.min(g, 260)); ctl.minDistance = deep ? 4 : 14; ctl.maxDistance = deep ? 75 : 2600;
    ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt);
    if (deep) { if (p.y > -1.2) p.y = -1.2; camera.near = .15; } else { if (!fly && !keys.free && p.y < g) p.y = g; camera.near = p.y < 150 ? .6 : Math.min(20, p.y * .03); }
  }
  if (Math.abs(camera.fov - fov) > .01) camera.fov = fov; U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (H * ratio); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0; const draw = () => { sea.render(renderer, camera); comp.render(); };
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * (.05 + .30 * Math.min(1, Math.max(0, Math.abs(S.elev - 1) - 3) / 10))) % 24;       // 해가 뜨고 질 때는 천천히
  life.update(dt, T, hour, sea.boats, camera.position); move(dt); if (!deep) { isl.grass.update(camera.position); life.sit(camera.position); } else under.update(camera.position); apply(dt); draw(); px.tick(dt); requestAnimationFrame(frame);
}
go(VIEWS[q.get('v')] ? q.get('v') : FIRST, true); T = U.uT.value = 3; setHour(hour, DAY); if (import.meta.env.VITE_TEST && q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(v3(c)); ctl.target.copy(v3(c.slice(3))); }
life.update(.01, 3, hour, sea.boats, camera.position); move(.016); isl.grass.update(camera.position); life.sit(camera.position); under.update(camera.position); apply(.016); const { rest } = await warm(renderer, scene, camera, comp, { draw }); draw(); renderer.getContext().finish(); ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__dbg = { weather, go, px, get hour() { return hour; }, set hour(h) { hour = h; }, hero, keys, style, ctl, D, waveAt, move, scene, sea, draw, comp, renderer, life, under, isl, camera, U };
