import * as THREE from 'three';
import { S, DATES, setHour, phase, elevation, sunsetHour } from './day.js';
import { makeWeather } from './weather.js';
import { U, std } from './look.js';
import { sky, envMat, dome, starPx, turn } from './sky.js';
import { Water } from './water.js';
import { D, height, reedAt, makeLand, makeCanopy } from './ground.js';
import { Plants } from './plants.js';
import { Life, WALK, MUD, FIELD, SPOT } from './life.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { say } from '../../../../shared/locale.js';
import { Style } from '../../../../shared/style.js';
import { follow } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Gull, Crane } from '../../../../shared/hero/index.js';
import { LIMIT, chunks, ground, water as wetTop, thicket, unfit, offField, wade, crop, rounds, perches } from './solid.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 1, 70000); scene.add(sky, dome);
const envLight = skyLight(renderer, scene, sky, envMat), sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x9fb8ff, 0); moon.position.set(-.35, .62, .70); scene.add(moon);
const land = makeLand(scene), canopy = makeCanopy(scene), plants = new Plants(scene), life = new Life(scene), water = new Water(scene, [canopy, dome, plants.reeds[0], plants.reeds[1], ...plants.tufts, plants.trees[0], life.gb, life.cb, life.glow]);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .6, .92); comp.addPass(new FXAAPass()); comp.renderTarget1.samples = comp.renderTarget2.samples = 2; const bloomSize = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bloomSize(w >> 2, h >> 2);      // 뒤처리를 가볍게: 번짐은 작게
const style = new Style({ comp, camera }); let hero, ratio = 1;
const ctl = orbit(camera, renderer, { minDistance: 2, maxDistance: 4200, rotateSpeed: .5 });
let ride = null; const { px, size } = fitWindow({ renderer, comp, camera, draw: () => draw(true), fov: tall => hero?.on ? hero.fov : (tall ? 62 : 42) + (ride === 'boat' ? 14 : 0), lift: .4, after: (w, h, r) => { water.size(w * r, h * r); starPx.value = r; ratio = h * r; grain(); } });
function grain() { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / ratio; }      // 한 화소가 차지하는 각. 화각이 바뀌면 다시 구한다
// 시점: 카메라 [x, y(북), 높이], 바라볼 곳, 흔들림, 그림자 반경   ride: 배나 사람을 따라간다
const O = D.obs, up0 = (x, y, h) => [x, y, height(x, y) + h];
const VIEWS = {
  '용산전망대': { p: [O[0] - .55, O[1] - .26, O[2] + 1.72], t: [O[0] - 700, O[1] - 175, -4], r: 60, sway: .035, eye: 1 }, '노을 S자': { p: [640, -190, 128], t: [-560, -470, 0], r: 420, sway: .05, set: 1 }, '하늘에서': { p: [560, -1330, 640], t: [-90, -60, 0], r: 900, sway: .4 },
  '무진교': { p: [-49, 879, 15.5], t: [-34, 1012, 2.8], r: 125, sway: .10 }, '탐방로 걷기': { ride: 'walk', r: 60 }, '탐조선 타기': { ride: 'boat', r: 90 }, '갯벌 생물': { p: up0(MUD[0], MUD[1], .36), t: up0(MUD[0] + 1.7, MUD[1] + .42, .10), r: 9, sway: .10, mud: 1 }, '흑두루미': { p: up0(SPOT.x, SPOT.y, 1.25), t: [SPOT.x + SPOT.d[0] * 30, SPOT.y + SPOT.d[1] * 30, height(SPOT.x, SPOT.y) + 3.6], r: 130, sway: .12, crane: 1 }
};
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]); let fly = null, view = '용산전망대', auto = true, T = 0, shadowR = 60, shH = -99, shN = 0, drag = false, walkS = 40, rideA = 0; const shC = new THREE.Vector3(1e9, 0, 0), from = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
// 탈것의 자리: 눈의 위치와 방향
const seat = o => { if (ride === 'boat') { const b = life.boats[0], c = Math.cos(b.a), s = Math.sin(b.a); return o.set(b.p.x + c * 3.95, U.uTide.value + 2.22, -b.p.y - s * 3.95), b.a; } const w = WALK.at(walkS), w2 = WALK.at(walkS + 5); return o.set(w.x, w.z + 1.62, -w.y), Math.atan2(w2.y - w.y, w2.x - w.x); };
function go(n, instant, keep) {
  if (hero?.on) hero.leave(); const V = VIEWS[n]; view = n; keys.stop(); shadowR = V.r; shH = -99; markView(n); ride = null; ctl.rotateSpeed = .5; size(); ctl.minDistance = 2;
  if (!keep) { if (V.set) { if (tide > .3) setTide(-.45); if (season === '여름') setSeason('가을'); hour = sunsetHour(season, 3.4); } if (V.crane) { if (season !== '겨울') setSeason('겨울'); if (hour < 12 || hour > 15.4) hour = 15; } if (V.mud) { if (tide > .55) setTide(-.3); if (season === '겨울') { weather.leave('snow'); setSeason('여름'); } if (hour < 8 || hour > 15.6) hour = 11; } }
  if (V.ride) return cutTo(() => { fly = null; ride = V.ride; size(); ctl.enabled = true; ctl.rotateSpeed = -.35; if (ride === 'walk') walkS = 34; rideA = seat(camera.position); ctl.minDistance = ctl.maxDistance = .6; ctl.target.copy(camera.position).add(new THREE.Vector3(Math.cos(rideA) * .6, ride === 'boat' ? -.10 : -.05, -Math.sin(rideA) * .6)); });
  ctl.maxDistance = 4200; const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1 && V.eye) t1.z += 190; if (camera.aspect < 1 && n === '하늘에서') p1.sub(t1).multiplyScalar(1.3).add(t1); const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; if (instant) return f(); if (V.mud || V.eye || camera.position.distanceTo(p1) > 1500 || Math.min(p1.y, camera.position.y) < 30) return cutTo(f);
  fly = flight(camera, ctl.target, p1, t1);
}
const press = (box, k, v) => mark(`${box} button`, b => b.dataset[k] === String(v));
let hour = 16; for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
// 계절마다의 색: 갈대 잎, 이삭, 칠면초, 논(벼), 논(그루터기), 풀, 숲   이삭의 양, 벼의 키(2: 온 들에 벼), 단풍
const C = {
  여름: [[.040, .066, .022], [.078, .082, .040], [.110, .034, .022], [.098, .122, .030], [.080, .104, .026], [.070, .080, .034], [.016, .032, .013], .16, 2, 0],
  가을: [[.165, .104, .028], [.265, .172, .080], [.200, .036, .026], [.330, .225, .030], [.195, .140, .060], [.115, .115, .032], [.030, .046, .016], 1, 1, 1],
  겨울: [[.180, .118, .050], [.260, .180, .100], [.090, .045, .036], [.195, .140, .070], [.155, .112, .060], [.145, .112, .054], [.030, .036, .018], .9, 0, -1]
}, SK = ['uRd', 'uRt', 'uSua', 'uPa', 'uPb', 'uGrs', 'uWood'], SN = ['uPlume', 'uRice', 'uFall']; let season = DATES[q.get('s')] ? q.get('s') : '가을', fadeS = 1;
const seasonStep = k => { SK.forEach((n, i) => { const c = C[season][i]; U[n].value.lerp({ x: c[0], y: c[1], z: c[2] }, k); }); SN.forEach((n, i) => { U[n].value += (C[season][7 + i] - U[n].value) * k; }); };
function setSeason(s, now) { season = s; press('#seasons', 's', s); life.setSeason(s); envLight.reset(); shH = -99; if (now) seasonStep(1); else fadeS = 0; }
for (const s in DATES) btn('#seasons', 'season.' + s, () => { if (s !== '겨울') weather.leave('snow'); setSeason(s); if (VIEWS[view].crane && s !== '겨울' && !keys.free) go('용산전망대'); }).dataset.s = s;
// 물때: 막대로 물 높이를 정하거나, 흐르게 두면 12시간 25분마다 밀물과 썰물이 되풀이된다
let tide = q.has('tide') ? Math.max(-1.6, Math.min(1.7, +q.get('tide') || 0)) : -.5, flow = q.get('flow') === '1', tp = 0; const bar = $('#tide'), LV = v => v < -1 ? '간조' : v < -.1 ? '썰물' : v < .9 ? '중간 물' : '만조', setTide = v => { tide = v; tp = Math.acos(Math.max(-1, Math.min(1, -(v - .05) / 1.65))); }; setTide(tide); U.uTide.value = tide; bar.oninput = () => { setTide(+bar.value); if (flow) flowB.click(); }; const flowB = toggle('#flow', 'level.flow', flow, () => { flow = !flow; if (flow) setTide(tide); return flow; });
let playing; const setPlay = timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } }); renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);

// 날씨. 전망대와 물길의 시점은 서쪽을 바라보므로, 무지개는 해가 동쪽에 있는 아침에만 보여 준다(오후의 고도를 낮게 알려 아침으로 옮기게 한다)
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, lamps: life.lamps, mirror: () => water, season: { get: () => season, set: s => setSeason(s) }, day: { get: () => hour, set: h => { hour = h; }, elevation: h => { const e = elevation(h, season); return h > 12 ? -9 : e; } },
  // S자 물길과 갈대밭 위로 아침 무지개가 선다. 철마다 해가 뜨는 쪽이 달라 서는 자리도 다르다
  bow: () => (ctl.maxPolarAngle = 1.75, { 여름: { eye: [820, 310, 330], to: [70, 320, 360] }, 가을: { eye: [800, 310, 800], to: [207, 318, 340] }, 겨울: { eye: [700, 310, 850], to: [190, 320, 302] } })[season],
  look: () => { if (hero.on || ride || fly || VIEWS[view].mud) return false; auto = false; spin.setAttribute('aria-pressed', false); ctl.target.sub(camera.position).setLength(3).add(camera.position); return true; } });
function apply(dt) {
  setHour(hour, season); weather.update(dt, S); turn(weather.v.cloud < .6); follow(U, S, sun, .35); const n = S.night; U.uLow.value = S.low; U.uTide.value += (tide - U.uTide.value) * Math.min(1, dt * 1.6); if (fadeS < 1) { fadeS = Math.min(1, fadeS + dt * .7); seasonStep(fadeS >= 1 ? 1 : Math.min(1, dt * 4)); }
  U.uSunC.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power; moon.intensity = 1.5 * n * weather.through; renderer.toneMappingExposure = 1.10 + 1.0 * n * (1 - .4 * weather.v.cloud) - .10 * S.low; bloom.strength = .04 + .20 * S.lamp + .10 * S.low * (S.sun.y > -.02 ? 1 : .3); bloom.enabled = bloom.strength > .06; envLight(hour, (.82 + .9 * n) * weather.air, S.low > .02 ? .09 : .3);
  // 그림자는 볼거리 둘레만. 가까운 시점에서는 사람과 배를 따라 늘 새로 그린다
  const air = hero.on && hero.aim(top, SPAN), r = air ? air.r : keys.free ? 110 : shadowR, c = shC.copy(air ? air.at : ride || keys.free || VIEWS[view].eye || r < 20 ? camera.position : ctl.target), far = c.distanceTo(sun.target.position); shN = (shN + 1) % 3; if (r <= 130 && !shN || Math.abs(hour - shH) > .02 || far > r * .3 || sun.shadow.camera.right !== r) { const D0 = Math.min(800, 40 + r * 4); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 2 * D0 }); sun.shadow.bias = -(.015 + r * .0012) / D0; sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0016; const st = r / 512; c.set(Math.round(c.x / st) * st, Math.round(c.y / st) * st, Math.round(c.z / st) * st); sun.target.position.copy(c); sun.position.copy(S.sun); sun.position.y = Math.max(.05, sun.position.y); sun.position.multiplyScalar(D0).add(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  showTime(hour, 'clock.season', 1, { season: 'season.' + season, phase: 'phase.' + phase(hour) }); if (document.activeElement !== bar || flow) bar.value = tide; say($('#level'), 'level.' + LV(tide), { h: (tide < 0 ? '−' : '+') + Math.abs(tide).toFixed(1) });
}
const roof = (x, y) => { const d = Math.hypot(x + 338, y - 1195); return d < 11 ? 99 : 0; }, onDeck = (x, y) => Math.hypot(x - O[0] - 3.2, y - O[1] - 1.5) < 9 ? O[2] + 1.6 : 0;
const keys = moveKeys({ camera, ctl, ground: (x, z) => Math.max(U.uTide.value + 1, onDeck(x, -z), height(x, -z) + (reedAt(x, -z) > -1 ? 3.0 : 1.7)), solid: p => roof(p.x, -p.z) > 0 && p.y < 25, box: [-2850, 1650, -1450, 3000, 1500], walk: 6, max: 170, reach: 300, can: () => !fly && !ride, onStart: () => { auto = false; ctl.maxDistance = 4200; spin.setAttribute('aria-pressed', false); } });
// 괭이갈매기 모드. 탐방로와 다리, 건물은 그리는 도형으로, 나무와 사람, 배, 흑두루미는 둥근 모양으로 부딪힘을 본다. 갈대밭은 윗면 위로만 난다
const SPAN = [110, 260, 480], WINTER = 'crane.winter'; let note = '', met = false; const top = (x, z) => height(x, -z), seats = perches(life);
const gull = hero = new Character({ Hero: Gull, label: '갈매기 모드', box: '#seasons', scene, camera, renderer, ctl, sun, std, comp, clip: .8, solid: { chunks: function* () { seats.ready(); yield; yield* chunks(life); }, ground, water: wetTop, bar: thicket, round: rounds(life) }, bird: { perch: seats, shun: crop }, ban: unfit,
  start: () => ({ at: [-250, 45, 700], yaw: -2.2 }), limit: LIMIT, onStart() { hero = this; wade.d = this.K.wade ?? 0; fly = ride = null; keys.stop(); view = '하늘에서'; auto = false; spin.setAttribute('aria-pressed', false); ctl.minDistance = 2; ctl.maxDistance = 4200; ctl.rotateSpeed = .5; shH = -99; U.uFly.value = 1; if (this === crane && season !== '겨울') { setSeason('겨울'); note = WINTER; } }, onStop: () => { shH = -99; U.uFly.value = U.uVeil.value = 0; grain(); } });
// 흑두루미 모드. 겨울 철새라 다른 계절에 켜면 겨울로 바꾼다. 나는 무리의 빈자리에 낄 수 있고, 난간이나 나무에는 앉지 않는다
const crane = new Character({ mate: gull, Hero: Crane, label: '흑두루미 모드', bird: { perch: undefined, join(p, yaw) { const r = life.tail(p, yaw); if (!met && r?.d < 3) { met = true; crane.say('crane.flock', true); } return r; } }, ban: offField });
function look(up) { const p = camera.position; U.uEye.value.copy(p); const e = camera.matrixWorld.elements; U.uFwd.value.set(-e[8], -e[10]); const lod = Math.max(0, Math.min(5, Math.floor(Math.log2(Math.max(1, up) / 42)))); land.update(p, lod); canopy.update(p, lod); plants.update(up, p.y, Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.max(camera.aspect, .8)) + (Math.abs(e[9]) > .3 ? .35 : 0)); }
function move(dt) {
  if (hero.on) { hero.update(dt); if (note) { hero.say(note, true); note = ''; } U.uVeil.value = hero.veil; grain(); const p = camera.position; return look(p.y - Math.max(U.uTide.value, height(p.x, -p.z))); }
  const V = VIEWS[view], p = camera.position; if (fly) { glide(fly, dt, 2.8, camera, ctl.target, d => Math.min(160, d * .12)); if (fly.u >= 1) fly = null; }
  if (ride) { // 타고 있을 때는 탈것과 함께 옮기고 돌린다. 드래그하면 둘러본다
    if (ride === 'walk' && !still) { walkS += dt * 1.25; if (walkS > WALK.L - 14) cutTo(() => { walkS = 34; }); } from.copy(p); const a = seat(p), d = Math.atan2(Math.sin(a - rideA), Math.cos(a - rideA)) * (ride === 'walk' ? Math.min(1, dt * 1.5) : 1); rideA += d; ctl.target.sub(from).applyAxisAngle(UPV, d).add(p); ctl.maxPolarAngle = 2.4; from.copy(p); ctl.autoRotate = false; ctl.enabled = true; ctl.update(dt); ctl.target.sub(p).add(from); p.copy(from);
  } else { const g = Math.max(U.uTide.value + .8, onDeck(p.x, -p.z), height(p.x, -p.z) + (V.mud && !keys.free ? .16 : 1.6)); ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, Math.min(g, 400)); if (V.eye && !keys.free) ctl.maxPolarAngle = 1.75; ctl.minDistance = V.mud ? .5 : 2; ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = (V.sway || 0) * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); }
  const up = p.y - Math.max(U.uTide.value, height(p.x, -p.z)); camera.near = V.mud && !keys.free ? .04 : Math.max(.22, Math.min(18, (up - 3) * .03)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  look(up);
}
size(); let last = 0; const draw = all => { water.now = all || keys.free || hero.on; water.render(renderer, camera); comp.render(); };
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) { const v = .035 + .16 * Math.min(1, Math.max(0, Math.abs(S.elev - 1) - 4) / 12) + .20 * S.night; hour = (hour + dt * v) % 24; if (flow) { tp += dt * (v + .12) / 12.42 * 6.2832; tide = .05 - 1.65 * Math.cos(tp); } }       // 해가 뜨고 질 때는 천천히
  life.update(dt, T, hour, camera.position, water.wakes, ride === 'walk', keys.free, hero.on ? hero.pos : null, hero === crane); move(dt); apply(dt); draw(); px.tick(dt); requestAnimationFrame(frame);
}
setSeason(season, true); hour = q.has('t') ? +q.get('t') : 14.6; life.update(.01, 3, hour, camera.position, water.wakes); go(VIEWS[q.get('v')] ? q.get('v') : '용산전망대', true, q.has('t')); T = U.uT.value = 3; life.update(.01, 3, hour, camera.position, water.wakes); move(.016); apply(.016); const { rest } = await warm(renderer, scene, camera, comp, { draw: () => draw(true) }); renderer.shadowMap.needsUpdate = true; draw(true); renderer.getContext().finish(); ready(); rest.then(() => gull.prepare()); if (gull.want) gull.want === '3' ? crane.start() : gull.start(gull.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST && q.has('cam')) { const c = q.get('cam').split(',').map(Number); ride = null; ctl.minDistance = .1; ctl.maxDistance = 9000; auto = false; camera.position.copy(v3(c)); ctl.target.copy(v3(c.slice(3))); if (q.has('boat')) { const b = life.boats[0]; camera.position.add(b.m.position); ctl.target.add(b.m.position); } }
if (import.meta.env.VITE_TEST) window.__scene = window.__dbg = { weather, get hero() { return hero; }, gull, crane, setSeason, setTide, keys, style, height, D, renderer, scene, camera, ctl, px, draw, comp, water, plants, canopy, land, life, sun, U, go };
