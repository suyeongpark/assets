import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U, std, MOON, WAVE } from './look.js';
import { sky, envMat, dome, starPx, turn } from './sky.js';
import { Sea } from './sea.js';
import { D, build, height, rows, tallest } from './land.js';
import { spray } from './spray.js';
import { lava, STEPS } from './lava.js';
import { Life } from './life.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, cleanPass, warm } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { follow } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Gull } from '../../../../shared/hero/index.js';
import { makeWeather } from './weather.js';
import { LIMIT, chunks, ground, swell, water, breaks, unfit, rounds, perches, bind } from './solid.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .3, 70000); sky.renderOrder = 2; dome.traverse(o => o.renderOrder = 2.5); scene.add(sky, dome); const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0007; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x9fb8ff, 0); moon.position.set(-.35, .62, .70); scene.add(moon);
const land = await build(scene), drops = spray(scene), old = lava(scene), hidden = [...land.hide, land.path, drops, old.st, dome], sea = new Sea(scene, hidden), life = new Life(scene, sea, land); hidden.push(life.men.root, life.gulls);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .6, .92);
// 셰이더의 나눗셈이 어쩌다 만든 '숫자가 아닌 값' 하나가 번짐 효과를 타고 화면 전체를 검게 만들지 않도록 지운다
const clean = cleanPass(); comp.insertPass(clean, 1); const out = comp.passes[3];
comp.renderTarget1.samples = 0; comp.renderTarget1.resolveDepthBuffer = comp.renderTarget2.resolveDepthBuffer = false;       // 장면은 renderTarget2에 그린다. 뒤의 효과만 쓰는 쪽은 여러 점을 재지 않아도 된다
const style = new Style({ comp, camera }); let hero, H = 800, ratio = 1;
const ctl = orbit(camera, renderer, { minDistance: 4, maxDistance: 900, rotateSpeed: .5 });
// 배율이 바뀌면 물에 비친 그림도 지워지므로 comp.render 대신 draw로 비침부터 다시 그린다. 안 그러면 바다가 한 프레임 까맣게 깜빡인다
const { px, size } = fitWindow({ renderer, comp: { setPixelRatio: r => comp.setPixelRatio(r), setSize: (w, h) => comp.setSize(w, h), render: () => { turnN = 0; draw(); } }, camera, fov: tall => hero?.on ? hero.fov : tall ? 60 : 42, lift: .4, after: (w, h, r) => { sea.size(w * r, h * r); starPx.value = r; H = h; ratio = r; grain(); } });
function grain() { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (H * ratio); }      // 한 화소가 차지하는 각. 화각이 바뀌면 다시 구한다
// 시점: 카메라 [x, y(북), 높이], 바라볼 곳, 흔들림, 그림자 반경
const VIEWS = {
  '전망 데크': { p: [-15.8, -73.2, 22.3], t: [-51, -58, 12.5], sway: .10, r: 95 }, '육각 무늬': { p: [-9, -116, 33], t: [-10.5, -98.5, 3], sway: .16, r: 60, hex: true }, '기둥 벽': { p: [-27, -64, 6.6], t: [-43.5, -53, 6.8], sway: .10, r: 50 }, '파도 앞': { p: [-49, -98, 6.2], t: [-32, -50, 7.5], sway: .10, r: 80 },
  '동쪽 바위 대': { p: [19, -82, 21.5], t: [44, -118, 3], sway: .10, r: 95 }, '하늘에서': { p: [-205, -330, 74], t: [-14, -40, 34], sway: .35, r: 230 }, '노을': { p: [37, -118, 9.4], t: [-60, -92, 9], sway: .06, r: 110, hour: 18.72 }, '산책로': { p: [-10.5, 11, 24.6], t: [3.5, -48, 18.5], sway: .10, r: 110 }
};
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]), press = (box, k, v) => mark(`${box} button`, b => b.dataset[k] === String(v)); let fly = null, view = '전망 데크', auto = true, T = 0, shadowR = 95, shH = -99, turnN = 0, drag = false, hour = q.has('t') ? +q.get('t') : 16.2;
function go(n, instant) {
  if (hero?.on) { hero.leave(); shH = -99; grain(); } const V = VIEWS[n]; view = n; keys.stop(); shadowR = V.r; markView(n); if (V.hour && !q.has('t') && !instant) { hour = V.hour; } const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1 && n !== '전망 데크' && n !== '동쪽 바위 대') p1.sub(t1).multiplyScalar(n === '기둥 벽' || n === '파도 앞' ? 1 : 1.25).add(t1);
  const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; if (instant) return f(); if (camera.position.distanceTo(p1) > 160 || blocked(camera.position, p1)) return cutTo(f); fly = flight(camera, ctl.target, p1, t1);
}
const blocked = (a, b) => { for (let i = 1; i < 24; i++) { const k = i / 24, s = k * k * (3 - 2 * k), x = a.x + (b.x - a.x) * s, z = a.z + (b.z - a.z) * s; if (a.y + (b.y - a.y) * s < height(x, -z) + 1) return true; } return false; };
for (const n in VIEWS) btn('#views', n, () => { q.delete('t'); go(n); }).dataset.v = n; const spin = toggle('#views', '자동 회전', true, () => auto = !auto);
// 파도 높이
const SEA = { 잔잔한: 0, 보통: .42, 높은: 1 }; let calm = SEA[q.get('w')] !== undefined ? q.get('w') : '높은'; for (const s in SEA) btn('#waves', s === '잔잔한' ? '잔잔한 날' : s === '높은' ? '파도 높은 날' : s, () => { calm = s; press('#waves', 's', s); }).dataset.s = s; press('#waves', 's', calm); U.uWave.value = SEA[calm];
// 각 수: 기둥 윗면을 몇 각형인지에 따라 칠한다
let hex = q.get('hex') === '1'; { const n = {}, c = rows4(); for (const k of c) n[k] = (n[k] || 0) + 1; const all = c.length, pc = (a, b) => Math.round(100 * Object.entries(n).filter(([k]) => +k >= a && +k <= b).reduce((s, [, v]) => s + v, 0) / all); $('#legend').innerHTML = [['#5b8ff0', '사각', 3, 4], ['#3fc7a0', '오각', 5, 5], ['#efb43c', '육각', 6, 6], ['#e0607f', '칠각 이상', 7, 12]].map(([k, t, a, b]) => `<i style="background:${k}"></i>${t} ${pc(a, b)}%`).join(' '); }
function rows4() { const a = land.col.geometry.attributes._dat, r = []; const P = land.col.geometry.attributes.position; let last = -1; for (let i = 0; i < a.count; i++) { const k = a.getX(i) * 1e6 + a.getZ(i); if (k !== last) { r.push(Math.round(a.getZ(i) * 8)); last = k; } } return r; }
const hexB = toggle('#shows', '각 세기', hex, () => { hex = !hex; if (hex && !VIEWS[view].hex && !hero.on) go('육각 무늬'); return hex; });
// 용암의 시간: 26초 동안 흘러듦, 갈라짐, 기둥, 깎임을 차례로 보여 준다
let veiled = null; const clear = () => { veiled ??= weather.aside(); };      // 용암의 시간 동안은 날씨를 걷었다가 끝나면 되돌린다
let form = q.has('form') ? +q.get('form') : -1, back = null; const SPOT = { p: [-112, -146, 41], t: [-24, -78, 5] };
const lavaB = btn('#shows', '용암의 시간', () => form < 0 ? startLava() : endLava()); lavaB.setAttribute('aria-pressed', form >= 0);
function startLava() { hero.leave(); clear(); back = { hour, playing, view }; keys.stop(); setPlay(false); lavaB.setAttribute('aria-pressed', true); cutTo(() => { form = 0; hour = 19.35; camera.position.copy(v3(SPOT.p)); if (camera.aspect < 1) camera.position.sub(v3(SPOT.t)).multiplyScalar(1.3).add(v3(SPOT.t)); ctl.target.copy(v3(SPOT.t)); fly = null; shadowR = 110; shH = -99; mark('#views button[data-v]', () => false); }); }
function endLava() { form = -1; veiled?.(); veiled = null; lavaB.setAttribute('aria-pressed', false); if (back) { hour = back.hour; const b = back; back = null; setPlay(b.playing); shH = -99; } }
let playing; const setPlay = timeBar({ playing: !still, onPlay: v => { if (v && form >= 0 && playing !== undefined) { back = null; endLava(); } playing = v; }, onHour: h => { if (form >= 0) { back = null; endLava(); } hour = h; } }); renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);

// 날씨. 용암의 시간을 보다가 날씨를 고르면 지금의 모습으로 돌아온다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, skies: [new THREE.Mesh(sky.geometry, envMat)], mirror: () => sea, day: { get: () => hour, set: h => { hour = h; shH = -99; }, elevation: h => elevation(h, '봄') }, picked: () => { if (form >= 0) endLava(); },
  bow: () => { go('노을', true); return { eye: [37, 9.4, 118], to: [-60, 28, 92] }; },      // 동쪽 바위에서 기둥 벽 위로
  look: () => { if (hero.on || fly || form >= 0) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; } }); if (form >= 0) clear();
function apply(dt) {
  if (form >= 2 && form < 4) hour = (19.35 + Math.min(1, (form - 2) / 1.15) * 13) % 24;       // 기둥이 되고 깎이는 동안 밤이 지나 아침이 온다
  setHour(hour, '봄'); if (form >= 0) weather.jump(); weather.update(dt, S); turn(weather.v.cloud < .6); follow(U, S, sun, .35); const n = S.night, on = form >= 0, k = Math.min(1, dt * .9); U.uLow.value = S.low * weather.through; U.uWave.value += ((on ? (form > 3 ? .8 : .12) : SEA[calm]) - U.uWave.value) * k; U.uHex.value += (+hex - U.uHex.value) * Math.min(1, dt * 4); U.uForm.value = on ? form : 9; old.set(on && form < 4); land.deck.visible = !on;
  U.uSunC.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power; moon.intensity = 1.55 * n * weather.through; renderer.toneMappingExposure = 1.10 + .85 * n - .08 * S.low; const br = .24 * S.lamp + .10 * U.uLow.value * (S.sun.y > -.02 ? 1 : .3) + (on && form < 3 ? .22 : 0); bloom.strength = br + .05 * Math.min(1, Math.max(0, br * 10, (68 - camera.position.y) / 12)); bloom.enabled = out.needsSwap = bloom.strength > .001; clean.enabled = bloom.enabled && !weather.live;       // 높은 곳의 낮에는 번질 만큼 밝은 것이 없어 번짐을 건너뛴다. 번짐이 없으면 잘못된 값도 퍼지지 않는다. 장면은 늘 renderTarget2에 그린다
  envLight(hour, (.85 + .85 * n) * weather.air, S.low > .02 ? .09 : .3); land.lod(camera.position, hero.on);
  const air = hero.on && hero.aim(top, SPAN), c = air ? air.at : ctl.target, far = c.distanceTo(sun.target.position), r = air ? air.r : shadowR; if (shH === -99 || S.power > 0 && (Math.abs(hour - shH) > .05 || far > r * .4 || sun.shadow.camera.right !== r || on && form < 4 && turnN % 3 === 1)) {       // 해가 없으면 그림자도 다시 그리지 않는다
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 1500 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0022; sun.target.position.copy(c); sun.position.copy(S.sun); sun.position.y = Math.max(.012, sun.position.y); sun.position.multiplyScalar(700).add(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  $('#legend').classList.toggle('on', U.uHex.value > .4); showTime(hour, on ? STEPS[Math.min(4, Math.floor(form))] : phase(hour), 1);
}
// 걸을 때는 가장 높은 바위 위로, 데크 위에서는 바닥 위로 다닌다. 기둥 벽에 옆으로 부딪히면 막힌다
const deckTop = (x, y) => { const d = Math.hypot(x + 3, y + 72); return d < 11 ? D.deckz : -9; }, floor = (x, z) => Math.max(1.6 + U.uWave.value * 2.2, tallest(x, -z, .8) + .9, deckTop(x, -z) + 1.5);
const keys = moveKeys({ camera, ctl, ground: floor, box: [-700, 800, -900, 700, 420], look: [-900, 1000, -1200, 900], walk: 5, max: 70, reach: 60, can: () => !fly && form < 0, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); }, solid: p => p.y < tallest(p.x, -p.z, .8) + .35 });
// 괭이갈매기 모드. 바위와 땅, 데크, 건물은 그리는 도형으로, 나무와 사람, 배는 둥근 모양으로 부딪힘을 본다. 파도가 곧 덮칠 바위에는 내려앉지 않고(ban), 앉아 있다가 파도가 오면 날아오른다(flee)
const SPAN = [110, 260, 480], top = (x, z) => Math.max(0, height(x, -z)), seats = perches(land.solid, life), around = rounds(life); sea.renderer = renderer; bind(sea);
hero = new Character({ Hero: Gull, label: '갈매기 모드', box: '#shows', scene, camera, renderer, ctl, sun, std, comp, emit: MOON, clip: .8, solid: { chunks: function* () { around.ready(); yield; seats.ready(); yield; yield* chunks(land.solid); }, ground, water, gap: 2, round: around }, bird: { perch: seats, flee: (x, y, z) => breaks(x, y, z, 0, 1.1) }, ban: unfit,
  start: () => ({ at: [-70, 26, 185], yaw: 1.27 }), limit: LIMIT, before: () => { if (form >= 0) { back = null; endLava(); } return false; }, onStart: () => { fly = null; keys.stop(); shH = -99; U.uFly.value = 1; }, onStop: () => { shH = -99; U.uLev.value = U.uVeil.value = U.uFly.value = 0; grain(); } });
function move(dt) {
  if (hero.on) { hero.update(dt); const p = hero.pos; U.uVeil.value = hero.veil; U.uLev.value += ((hero.S.swim ? water(p.x, p.z) : 0) - U.uLev.value) * Math.min(1, dt * 5); return grain(); }
  const V = VIEWS[view]; if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(20, d * .10)); if (fly.u >= 1) fly = null; }
  const p = camera.position, g = floor(p.x, p.z); ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, Math.min(g, 300)); ctl.autoRotate = auto && !fly && !drag && !still && !keys.free; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16) * (form >= 0 ? 2 : 1); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); if (!fly && !keys.free && p.y < g) p.y = g; camera.near = p.y < 60 ? .3 : Math.min(8, p.y * .02); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0; const wetAt = new THREE.Vector3(), draw = () => { sea.lod(camera.position.y, hero.on && hero.pos); const p = camera.position, far = p.distanceTo(wetAt) > 2 || drag || fly; if (turnN++ % (p.y > 50 || form >= 0 ? far ? 3 : 6 : 2) === 0) { wetAt.copy(p); sea.render(renderer, camera); } comp.render(); };       // 물에 비친 모습은 가끔만 그린다: 가까이서는 두 번에 한 번, 높은 곳에서 거의 서 있으면 여섯 번에 한 번
const RATE = [.19, .20, .17, .12];      // 용암 장면의 단계마다 빠르기
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing && form < 0) hour = (hour + dt * (.035 + .14 * Math.min(1, Math.max(0, Math.abs(S.elev - 1) - 6) / 14))) % 24;       // 해가 뜨고 질 때는 천천히
  if (form >= 0 && !(still && q.has('form'))) { form += dt * (RATE[Math.floor(form)] ?? .25); if (form > 5.2) endLava(); }
  life.update(dt, T, hour, U.uWave.value, form >= 0 && form < 4, camera.position, hero.on ? hero.pos : null); move(dt); apply(dt); draw(); px.tick(dt); requestAnimationFrame(frame);
}
if (form >= 0) { camera.position.copy(v3(SPOT.p)); ctl.target.copy(v3(SPOT.t)); hour = q.has('t') ? hour : 19.35; } else go(VIEWS[q.get('v')] ? q.get('v') : '전망 데크', true);
if (import.meta.env.VITE_TEST && q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(v3(c)); ctl.target.copy(v3(c.slice(3))); }
const OFF = import.meta.env.VITE_TEST ? (q.get('off') || '') : ''; if (OFF.includes('s')) drops.visible = false; if (OFF.includes('c')) land.col.visible = false; if (OFF.includes('w')) sea.mesh.material.visible = false; if (OFF.includes('k')) land.clk.visible = false; if (OFF.includes('r')) sea.render = () => {}; if (OFF.includes('l')) land.hide.forEach(o => o.visible = false);
if (import.meta.env.VITE_TEST) window.__b = { scene, renderer, camera, sea, land, comp, drops, draw, sun, go, THREE, U }; if (import.meta.env.VITE_TEST) window.__scene = { weather, go, px, renderer, S, get hour() { return hour; }, set hour(h) { hour = h; }, hero, keys, style, ctl, height, swell, water, breaks, move, scene, sea, draw, comp, life, land, camera, U, D, WAVE, rows };
T = U.uT.value = q.has('at') ? +q.get('at') : 3; life.update(.01, T, hour, U.uWave.value, form >= 0, camera.position); move(.016); apply(.016); U.uHex.value = +hex; const { rest } = await warm(renderer, scene, camera, comp, { draw: () => { turnN = 0; draw(); } }); turnN = 0; draw(); renderer.getContext().finish(); ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
