import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U, HEAD, fur, light } from './look.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, ready, cutTo } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Calico } from '../../../../shared/hero/index.js';
import { sq, uv, land, hill, floorY, solid, KING, P } from './geo.js';
import { loadModel } from './model.js';
import { buildGround } from './ground.js';
import { City } from './city.js';
import { Life } from './life.js';
import { Water } from './water.js';
import { Garden } from './garden.js';
import { makeWeather } from './weather.js';
import { AREA, RIM, CELL, chunks, roofs, hall, ban, off, climb, paths, rounds } from './solid.js';

skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 24000);
const sky = skyMesh(skyMaterial(U, HEAD, { moon: '.42,.46,.62' }), 3); scene.add(sky); const envLight = skyLight(renderer, scene, sky);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.42, .6, .62); scene.add(moon);
const glowSky = new THREE.HemisphereLight(0x8f98b4, 0x75644e, 0); scene.add(glowSky);      // 밤에 도시의 불빛이 고루 번져 나무와 사람의 모양이 보이게 한다
const model = await loadModel(scene); buildGround(scene); const city = new City(scene, sun), life = new Life(scene, sun, city), water = new Water(scene), garden = new Garden(scene, model, [city.root, life.trees.root, life.props.root, scene.getObjectByName('Ground'), scene.getObjectByName('Hills')].filter(Boolean));

const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .5, .92);
const style = new Style({ comp, camera }); let hero;
const ctl = orbit(camera, renderer, { maxDistance: 900, autoRotate: true, autoRotateSpeed: -.6, rotateSpeed: .6 });
// 시점: 카메라와 바라볼 곳을 광장 좌표 (u, v, 높이)로 적는다. 최소 거리, 자동 회전 때 좌우로 오가는 각도(없으면 한 바퀴), 화각
const at = (u, v, h) => sq(u, v, h), VIEWS = {
  '전체': [at(-9, -104, 40), at(-4, 140, 12), 60, .16, 46], '이순신 장군상': [at(7.2, -18.4, 2.6), at(-.7, -.6, 8.6), 9, .16, 53], '세종대왕상': [at(-8.4, KING[1] - 18, 3.1), at(0, KING[1] - .4, 5.4), 9, .42, 39], '분수': [at(-14.5, -47, 3.4), at(-1.2, -16, 3.2), 8, .30, 46], '해치마당': [at(-6.5, 116.5, 5.2), at(-3.6, 62, -1.6), 10, .16, 50],
  '감사의 정원': [at(-19.4, 221.4, 4.3), at(-36.2, 241.6, 2.7), 3, .16, 56], '프리덤 홀': [at(-41.2, 254.6, -3.42), at(-34.4, 237.5, -3.62), 2, .13, 62, 18.5],
  '광화문 쪽': [at(-19, 350, 3.0), [0, 14, 0], 20, .10, 25], '세종문화회관': [at(-13, 124, 4.6), at(-68, 180, 13), 24, .22, 48], '사거리': [at(6.5, -81, 5.4), at(6, -30, 4.6), 30, .085, 46], '하늘에서': [at(4, -285, 200), at(-9, 175, 0), 120, 0, 40] };
let view = '전체', fly = null, az0 = 0;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : (VIEWS[view]?.[4] ?? 40) + (tall ? 20 : 0), after: (w, h, k) => { const f = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * k); U.uPx.value = f; if (water.scale) water.scale.value = 1 / f; }, draw: () => draw() });
const deep = p => p.y < -1 && uv(p.x, p.z)[1] > 222;      // 지하에 있는지. 땅을 뚫고 날지 않게 화면을 끊어 옮긴다
function go(n, instant) { hero?.leave(); const [p, t, , lim] = VIEWS[n]; if (!instant && (n === '프리덤 홀' || deep(camera.position))) return cutTo(() => { go(n, true); shadow(true); }); view = n; garden.show(n === '감사의 정원' ? -1 : n === '프리덤 홀' ? -2 : null); garden.shut = null; if (n === '사거리') city.cross(camera); keys.stop(); size(); fly = flight(camera, ctl.target, V(p), V(t), instant); if (innerWidth < innerHeight) fly.p1.sub(fly.t1).multiplyScalar(lim > .25 ? 1.12 : 1.05).add(fly.t1); az0 = Math.atan2(fly.p1.x - fly.t1.x, fly.p1.z - fly.t1.z); ctl.autoRotateSpeed = -Math.abs(ctl.autoRotateSpeed); if (instant) { camera.position.copy(fly.p1); ctl.target.copy(fly.t1); fly = null; } markView(n); }
const V = a => new THREE.Vector3(...a);
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => ctl.autoRotate = !ctl.autoRotate);
garden.visit = i => { const go2 = () => { hero?.leave(); view = '감사의 정원'; keys.stop(); size(); const [p, t] = garden.spot(i); fly = flight(camera, ctl.target, V(p), V(t)); ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); markView(view); }; go2(); garden.show(i); };
{ let x0, y0; const el = renderer.domElement; el.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; }); el.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 5 || hero.on) return; const i = garden.pick(camera, e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); if (i >= 0) { garden.show(i); garden.shut = null; } }); }
let hour = q.has('t') ? +q.get('t') : 10.6, playing; timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
const evening = () => { if (S.lamp < .5) hour = 20.4; };
// 날씨. 지하의 프리덤 홀에는 안개가 들지 않는다. 거기서 무지개를 고르면 광장으로 올라온다. 눈을 고르면 단추와 잔디는 겨울이 되고, 나무는 날씨 모듈이 지금 계절(leaf)에서 겨울로 조금씩 옮긴다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, lamps: () => light.heads.map(h => [h.x, h.y, h.z, 1]), trees: () => [life.trees], season: { get: () => season, set: n => dress(n) }, day: { get: () => hour, set: h => { hour = h; }, elevation: h => h > 12 ? 90 : elevation(h) }, mist: () => garden.inside ? 0 : 1,
  picked: k => { if (k === 'rainbow' && garden.inside) go('전체', true); }, look: () => { if (hero.on || fly || garden.inside) return false; ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; },
  bow: () => { go('전체', true); return { eye: sq(24, -30, 9), to: sq(-14, 22, 17), hour: 7.6 }; } });      // 무지개는 아침에 이순신 장군상 뒤의 서쪽 하늘에 선다
const beam = toggle('#beam', 'word.켜기', q.get('b') !== '0', () => { garden.on = !garden.on; if (garden.on && !garden.lit(hour, season === '겨울')) hour = 20.4; return garden.on; }); garden.on = q.get('b') !== '0';
// 밤 영상: 세종문화회관 벽, KT 건물, 역사박물관 화면, 해치마당 벽에 함께 비친다
const SHOW = ['끄기', '물결', '단청', '별자리', '한글']; let show = Math.max(0, SHOW.indexOf(q.get('m') ?? '물결')); const pickShow = (i, user) => { if (i !== show) { U.uShowA.value = show; U.uShow.value = i; U.uMixS.value = 0; } show = i; mark('#media button', b => b.dataset.m === SHOW[i]); if (user && i) evening(); }; SHOW.forEach((n, i) => btn('#media', i ? 'pattern.' + n : 'word.끄기', () => pickShow(i, true)).dataset.m = n); U.uShow.value = U.uShowA.value = show; pickShow(show);
const dry = new THREE.Vector3(); const SEAS = ['봄', '여름', '가을', '겨울']; let season = SEAS.includes(q.get('s')) ? q.get('s') : '여름'; const dress = n => { season = n; mark('#season button', b => b.dataset.s === n); dry.set(...{ 봄: [.15, 0, 0], 여름: [0, 0, 0], 가을: [.3, 1, 0], 겨울: [.9, 0, 1] }[n]); }, pickS = n => { dress(n); weather.leaf = n; if (!weather.leafed.get(life.trees)) life.season = n; }; for (const n of SEAS) btn('#season', 'season.' + n, () => { if (n !== '겨울') weather.leave('snow'); pickS(n); }).dataset.s = n; pickS(season);
const REAL = [[.25, .62, 1], [.90, .40, 1]], COL = { 파랑: [[.06, .30, 1], [.10, .85, 1]], 분홍: [[1, .18, .52], [.62, .22, 1]], 노랑: [[1, .62, .12], [1, .30, .08]], 초록: [[.08, 1, .42], [.35, .85, 1]] }, tw = [U.uTw.value, U.uTw2.value], want = new THREE.Vector3(); let color = COL[q.get('c')] ? q.get('c') : null; (COL[color] ?? REAL).forEach((c, i) => tw[i].set(...c));
colorChips(Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, v[0]])), n => { color = n; markColor(n); if (n) evening(); }, { auto: 'light.real', autoTitle: 'light.realTip' }); markColor(color);

// 그림자는 카메라가 보는 곳만 촘촘하게 그린다
const box = { x: 1e9, z: 0, r: 0, h: -9 }, C = new THREE.Vector3();
function shadow(force) {
  camera.getWorldDirection(C); const p = camera.position, d = p.distanceTo(ctl.target), k = Math.min(1, Math.max(0, p.y - 6) / 60), R = [62, 95, 150, 240, 360].find(r => r > (hero.on ? 60 : keys.free ? 60 + p.y * 1.5 : d * .72 + p.y * .8)) ?? 360, L = Math.hypot(C.x, C.z) || 1, f = R * (.72 - .25 * k), x = Math.round((keys.free || hero.on || d > R ? p.x + C.x / L * f : ctl.target.x + (p.x - ctl.target.x) * .22) / (R * .2)) * R * .2, z = Math.round((keys.free || hero.on || d > R ? p.z + C.z / L * f : ctl.target.z + (p.z - ctl.target.z) * .22) / (R * .2)) * R * .2;
  if (!force && x === box.x && z === box.z && R === box.r && Math.abs(hour - box.h) < .03) return; Object.assign(box, { x, z, r: R, h: hour }); sun.target.position.set(x, 0, z); sun.position.copy(S.sun).multiplyScalar(620).add(sun.target.position); const c = sun.shadow.camera; Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 60, far: 1250 }); c.updateProjectionMatrix(); sun.shadow.normalBias = R / 900; renderer.shadowMap.needsUpdate = true;
}
function apply(dt) {
  setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night; sun.intensity = S.power * .98; moon.intensity = .16 * n * weather.through; glowSky.intensity = .8 * S.lamp; shadow();
  U.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(S.power * .95); U.uAir.value.copy(S.zen).multiplyScalar(.6).addScaledVector(S.hor, .4); const inn = garden.inside; renderer.toneMappingExposure = inn ? 1.02 : .82 + .36 * n; bloom.strength = inn ? .16 : .24 * S.lamp; bloom.enabled = S.lamp > .02 || inn;      // 낮에는 번짐을 끄고 빠르게 그린다
  envLight(hour, .88 * weather.air);
  const k = 1 - Math.exp(-dt * 3); (COL[color] ?? REAL).forEach((c, i) => tw[i].lerp(want.set(...c), k)); U.uDry.value.lerp(dry, dt > 1 ? 1 : k * .5); U.uMixS.value = Math.min(1, U.uMixS.value + dt * .7); const on = hour > 8 && hour < 22.4 && season !== '겨울' && weather.name !== 'rain'; U.uJet.value += ((on ? 1 : 0) - U.uJet.value) * (dt > 1 ? 1 : 1 - Math.exp(-dt * 1.4)); water.root.visible = U.uJet.value > .02;
  city.lamp = [S.lamp, S.city]; life.lamp = S.lamp; showTime(hour, 'phase.' + phase(hour));
}
const EYE = 1.62, footing = (x, z) => { const y = -z; return EYE + (x > -900 && x < 900 && y > -1290 && y < 900 ? floorY(x, z, camera.position.y - .6) : Math.max(0, hill(x, z))); };
const keys = moveKeys({ camera, ctl, ground: footing, solid: p => solid(p) || city.hit(p) || life.hit(p), box: [-420, 460, -330, 880, 260], walk: 3.0, max: 110, reach: 60, can: () => !fly, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); } });
// 걷다가 바닥이 낮아지면(해치마당의 비탈과 계단) 따라 내려간다
let foot = false, began = false; function walk(dt) { const y = camera.position.y; keys.move(dt); if (!keys.free) { foot = began = false; return; } const p = camera.position, gap = p.y - footing(p.x, p.z); if (p.y > y + .001 && gap > .02) foot = false; else if (gap < (began ? .05 : .4)) foot = true; began = true; if (!foot || gap < .002) return; if (gap > 1.2) { foot = false; return; } const d = Math.min(gap, dt * Math.max(1.2, gap * 9)); p.y -= d; ctl.target.y -= d; }
const small = () => innerWidth < 700 || innerHeight < 500;      // 휴대폰에서는 걷는 동안 기둥의 설명을 띄우지 않는다. 조이스틱을 가린다
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다. 동상과 조형물은 타지 않는다
// 광장을 내려다보다가 켜면 바닥 분수 옆에서 이순신 장군상을 올려다보며 시작한다
const HOME = (() => { const [x, , z] = sq(-9.6, -46), [a, , b] = sq(-6, 0); return { at: [x, .3, z], yaw: Math.atan2(z - b, a - x), op: -.24 }; })();
hero = new Character({ Hero: Calico, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: fur, comp, solid: { chunks: () => chunks(model, city, life), roofs: () => roofs(model), cell: CELL, area: RIM, round: rounds(life.trees, life.people) }, limit: AREA, ban, cat: { off, climb, low: .7, paths, fall: -9, dim: () => { const p = hero.pos; return p.y < -4 && hall(...uv(p.x, p.z), p.y); } },
  start: () => HOME, home: was => was.position.y > 25 ? HOME : null, onStart: () => { fly = null; keys.stop(); if (small()) garden.show(null); } });
let last = 0;
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; box.h = -9; } comp.render(); }      // 해가 진 뒤에는 나무와 차가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function move(dt) {
  if (fly) { const k = glide(fly, dt, 2.4, camera, ctl.target), p = camera.position; if (fly.u < 1) { const [u, v] = uv(p.x, p.z), hop = Math.min(1, 3 * Math.sin(Math.PI * k)); p.y = Math.max(p.y, hop * (v > 430 ? 28 : u < -48 && u > -180 && v > -180 ? 60 : u > 52 ? 60 : Math.hypot(u, v) < 9 || Math.hypot(u, v - KING[1]) < 11 ? 24 : 9)); } if (fly.u >= 1) fly = null; }
  const [, , min, lim] = VIEWS[view], ar = ctl.autoRotate; ctl.enabled = !fly; ctl.minDistance = keys.free ? .2 : fly ? .1 : min; ctl.maxDistance = VIEWS[view][5] ?? 900; if (fly) ctl.autoRotate = false;
  if (!fly && ar && lim && !keys.free) { const a = Math.atan2(camera.position.x - ctl.target.x, camera.position.z - ctl.target.z), d = Math.atan2(Math.sin(a - az0), Math.cos(a - az0)); if (Math.abs(d) > lim) ctl.autoRotateSpeed = Math.sign(d) * Math.abs(ctl.autoRotateSpeed); ctl.autoRotateSpeed = Math.sign(ctl.autoRotateSpeed) * .34; } else ctl.autoRotateSpeed = Math.sign(ctl.autoRotateSpeed) * .6;
  walk(dt); if (!keys.free && !fly) ctl.maxPolarAngle = Math.min(Math.PI * .64, polarAbove(camera, ctl.target, footing(camera.position.x, camera.position.z) - .7)); else ctl.maxPolarAngle = Math.PI; ctl.update(); ctl.autoRotate = ar; if (view === '프리덤 홀' && !keys.free) { const p = camera.position, [u, v] = uv(p.x, p.z), h = P.hall, c = sq(Math.max(h[0] + .5, Math.min(h[1] - .6, u)), Math.max(h[2] + .6, Math.min(h[3] - .5, v)), Math.max(-5, Math.min(-1.3, p.y))); p.set(...c); camera.lookAt(ctl.target); }
}
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt * (playing ? 1.15 : 1); if (playing) hour = (hour + dt * .30) % 24; apply(dt);
  if (hero.on) hero.update(dt); else move(dt);
  const h = camera.position.y, near = hero.on ? .12 : keys.free || h < 12 ? .25 : h < 60 ? .8 : 2; if (near !== camera.near) { camera.near = near; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); model.near(camera.position); garden.update(dt, hour, season === '겨울', camera, keys.free || hero.on && !small()); life.people.keep = hero.on ? .92 : 1.6; const k = dt * (playing ? 1.15 : 1); city.update(k, hour, camera); if (life.update(k, hour, camera, U.uJet.value > .3, hero.on ? hero.pos : null)) renderer.shadowMap.needsUpdate = true; draw(); px.tick(dt); requestAnimationFrame(frame);
}
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); apply(9); shadow(true); city.update(.01, hour, camera); life.update(.01, hour, camera, true); model.near(camera.position); garden.update(9, hour, season === '겨울', camera, false); const { rest } = await warm(renderer, scene, camera, comp, { draw }); draw(); renderer.getContext().finish();
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__na = { hero, style, weather, go, set hour(h) { hour = h; }, sq, uv, scene, renderer, camera, ctl, model, city, life, water, garden, comp, bloom, px, VIEWS, keys, U, solid, floorY, spec: ([a, b, c, d, e, f, v]) => { fly = null; keys.stop(); ctl.autoRotate = false; camera.position.set(...sq(a, b, c)); ctl.target.set(...sq(d, e, f)); camera.fov = v ?? 45; camera.updateProjectionMatrix(); ctl.minDistance = .1; VIEWS['전체'][2] = .1; view = '전체'; } };
