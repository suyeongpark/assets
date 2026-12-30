import * as THREE from 'three';
import { S, DATES, setHour, phase, elevation, sunriseHour, azimuth } from './day.js';
import { U, std } from './look.js';
import { sky, envMat, dome, starPx, turn } from './sky.js';
import { Sea } from './sea.js';
import { D, build, height } from './land.js';
import { Life } from './life.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, cleanPass, warm } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Style } from '../../../../shared/style.js';
import { Scenes } from '../../../../shared/style/scene.js';
import { SCENES } from './scenes.js';
import { Character } from '../../../../shared/character/index.js';
import { Gull } from '../../../../shared/hero/index.js';
import { makeWeather } from './weather.js';
import { LIMIT, meshes, water, rounds, lush } from './solid.js';

const frozen = q.get('play') === '0';
const renderer = makeRenderer();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 2, 70000); scene.add(sky, dome);
const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x9fb8ff, 0); moon.position.set(-.35, .62, .70); scene.add(moon);
const { hide, can, sil, lod, solid } = build(scene), life = new Life(scene), sea = new Sea(scene, [...hide, life.men.root, dome]);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .6, .92); comp.insertPass(cleanPass(), 1); const style = new Style({ comp, camera }); let hero, still, H = 800, ratio = 1;
const ctl = orbit(camera, renderer, { minDistance: 30, maxDistance: 3600, rotateSpeed: .5 });
// 해상도가 바뀌면 물에 비친 모습도 비워지므로 함께 다시 그린다(안 그리면 한 장면 동안 바다가 까맣다)
const { px, size } = fitWindow({ renderer, comp: { setPixelRatio: r => comp.setPixelRatio(r), setSize: (w, h) => comp.setSize(w, h), render: () => draw() }, camera, fov: tall => hero?.on ? hero.fov : still?.on ? still.fov : tall ? 56 : 36, lift: .4, after: (w, h, r) => { sea.size(w * r, h * r); starPx.value = r; H = h; ratio = r; grain(); } });
function grain() { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (H * ratio); }      // 한 화소가 차지하는 각. 화각이 바뀌면 다시 구한다
// 시점: 카메라 [x, y(북), 높이], 바라볼 곳, 흔들림, 그림자 반경. '해돋이'는 계절마다 해가 봉우리 오른쪽 어깨 곁에서 떠오르도록 자리를 고른다
let season = DATES[q.get('s')] ? q.get('s') : '봄';
const up = D['way.up'], VIEWS = {
  '해돋이': { sunrise: true, r: 900, sway: .05 }, '광치기 해변': { p: [-1572, -838, 3.6], t: [-10, 10, 52], r: 620, sway: .08 }, '하늘에서': { p: [1330, 690, 560], t: [-120, -90, 150], r: 640, sway: .5 }, '정상에서': { p: [-156.5, 118.5, 158.4], t: [96, -36, 84], r: 420, sway: .10 },
  '절벽 앞바다': { p: [905, -610, 7], t: [215, -110, 60], r: 460, sway: .22, bob: 1 }, '오르는 길': { p: [-392, 424, 33.6], t: [-128, 160, 100], r: 330, sway: .10 }, '우뭇개': { p: [-318, 500, 32], t: [-60, 240, 66], r: 330, sway: .14 }, '유채꽃밭': { p: [-1622, -512, 8.6], t: [-60, 20, 70], r: 420, sway: .06 }
};
function spot(n) { const V = VIEWS[n]; if (!V.sunrise) return V; const az = azimuth(sunriseHour(season, 1.5), season) * Math.PI / 180, ux = Math.sin(az), uy = Math.cos(az), cone = [70, -20]; let p; if (az < 1.2) p = [-1330, -1010, 5]; else p = [-1440, -560, 3.6]; const ca = Math.atan2(cone[0] - p[0], cone[1] - p[1]), m = Math.min(ca + .36, ca * .42 + az * .58); return { ...V, p, t: [p[0] + Math.sin(m) * 1600, p[1] + Math.cos(m) * 1600, 118] }; }
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]); let fly = null, view = '해돋이', auto = true, T = 0, shadowR = 620, shH = -99, drag = false; const shC = new THREE.Vector3(1e9, 0, 0);
function go(n, instant) {
  if (hero?.on) { hero.leave(); shH = -99; grain(); } const pose = still.view(n); if (pose) still.enter(n, instant); else still.leave('view'); const V = pose ? { r: 900 } : spot(n); view = pose ? '해돋이' : n; keys.stop(); shadowR = V.r; markView(n); if (V.sunrise && !q.has('t')) clock = sunriseHour(season, -1.6);
  const p1 = pose ? new THREE.Vector3(...pose[0]) : v3(V.p), t1 = pose ? new THREE.Vector3(...pose[1]) : v3(V.t); if (camera.aspect < 1 && n === '하늘에서') p1.sub(t1).multiplyScalar(1.25).add(t1); const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; if (instant) return f(); if (camera.position.distanceTo(p1) > 1500 || Math.min(p1.y, camera.position.y) < 60 && camera.position.distanceTo(p1) > 420) return cutTo(() => { if (pose) still.enter(n, true); f(); });
  fly = flight(camera, ctl.target, p1, t1);
}
const press = (box, k, v) => mark(`${box} button`, b => b.dataset[k] === String(v));
let clock = 6, hour = 6; for (const n in VIEWS) btn('#views', 'view.' + n, () => { q.delete('t'); go(n); }).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => { still.leave('spin'); return auto = !auto; }), spinning = on => { auto = on; spin.setAttribute('aria-pressed', on); };
const C = { // 풀 어두운 쪽, 밝은 쪽, 잔디밭, 덤불, 해송, 유채꽃, 억새, 눈
  봄: [[.070, .105, .025], [.185, .195, .060], [.135, .175, .045], [.042, .070, .018], [.026, .048, .016], 1, 0, 0], 여름: [[.050, .098, .018], [.115, .165, .036], [.100, .155, .034], [.027, .056, .013], [.021, .044, .014], 0, .38, 0], 가을: [[.150, .110, .036], [.330, .235, .090], [.290, .215, .082], [.066, .064, .020], [.026, .042, .015], 0, 1, 0], 겨울: [[.140, .106, .050], [.262, .204, .106], [.270, .210, .110], [.044, .050, .021], [.024, .038, .016], 0, .72, .16]
}, SK = ['uGrA', 'uGrB', 'uFld', 'uShA', 'uWood'], SN = ['uFlower', 'uSilver', 'uSnow']; const cold = [0, 0, 0]; let fadeS = 1; const seasonStep = k => { SK.forEach((n, i) => { const c = C[season][i]; U[n].value.lerp({ x: c[0], y: c[1], z: c[2] }, k); }); SN.forEach((n, i) => { cold[i] += (C[season][5 + i] - cold[i]) * k; }); U.uFlower.value = cold[0]; U.uSilver.value = cold[1]; sil.visible = U.uSilver.value > .02; };
const setSeason = (s, now, stay) => { season = s; if (s !== '겨울') weather.leave('snow'); press('#seasons', 's', s); envLight.reset(); shH = -99; if (now) seasonStep(1); else { fadeS = 0; if (view === '해돋이' && !keys.free && !stay) go(view, true); } }; for (const s in DATES) btn('#seasons', 'season.' + s, () => { still.leave('season'); bare = false; setSeason(s); }).dataset.s = s;
// 날씨. 겨울에 옅게 깔려 있던 눈(uSnow)은 눈 날씨의 눈이 쌓이는 만큼 걷어 두 번 덮이지 않게 한다. bare: 눈을 골라서 온 겨울이라 아직 맨땅인지
let bare = false; const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, skies: [new THREE.Mesh(sky.geometry, envMat)], mirror: () => sea, picked: () => still.leave('weather'), season: { get: () => season, set: s => { if (s === '겨울') bare = season !== s; setSeason(s, false, true); } },
  day: { get: () => hour, set: h => { clock = h; shH = -99; }, elevation: h => elevation(h, season) },
  bow: () => { go('광치기 해변', true); return { eye: [-1572, 4, 838], to: [-10, 215, -10] }; },      // 해변에서 일출봉 위로. 때는 계절마다 다르다
  look: () => { if (hero.on || still.on || fly) return false; spinning(false); keys.stop(); return true; } });
let tide = q.get('tide') === '밀물' ? '밀물' : '썰물'; const TI = { 썰물: -.75, 밀물: .85 }; for (const s in TI) btn('#tides', 'word.' + s, () => { still.leave('tide'); tide = s; press('#tides', 's', s); }).dataset.s = s; press('#tides', 's', tide); U.uTide.value = TI[tide];
let squid = q.get('squid') !== '0'; toggle('#lights', 'sea.squid', squid, () => { still.leave('light'); squid = !squid; if (squid && S.lamp < .5) { clock = 21; setPlay(false); } return squid; }); U.uSquid.value = +squid;
// 명장면: 화면을 움직이면 앞의 화풍, 시각, 재생, 회전과 계절, 물때, 배의 불로 돌아간다. 그림은 늘 봄 새벽의 썰물이고, 파도와 배도 멈춘다
still = new Scenes({ style, camera, ctl, scenes: SCENES, lift: .4, go: n => go(n), draw: () => draw(), tick: () => { fadeS = 1; seasonStep(1); U.uTide.value = TI[tide]; U.uSquid.value = +squid; U.uT.value = 3; shH = -99; weather.jump(); apply(0); },
  hold: () => { const sky = weather.aside(), was = [playing, auto, season, tide, squid], set = (s, t, l) => { if (season !== s) { fadeS = 0; envLight.reset(); shH = -99; } season = s; tide = t; squid = l; press('#seasons', 's', s); press('#tides', 's', t); }; setPlay(false); spinning(false); set('봄', '썰물', false); return why => { set(...was.slice(2)); sky(); if (why === 'camera') fly = null; if (why !== 'play') setPlay(was[0]); if (why !== 'spin') spinning(was[1]); }; } });
clock = q.has('t') ? +q.get('t') : sunriseHour(season, -1.6); let playing; const setPlay = timeBar({ playing: !frozen, onPlay: v => { playing = v; still.leave('play'); }, onHour: h => { clock = h; still.leave('hour'); } }); renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);

let lens = false;      // 명장면의 화각에서 돌아오는 중인지
function apply(dt) {
  hour = still.time(clock, dt); if (!hero.on && (still.on || lens)) { const f = still.on ? still.fov : innerWidth < innerHeight ? 56 : 36; lens = still.on || Math.abs(f - camera.fov) > .02; camera.fov = lens ? camera.fov + (f - camera.fov) * (1 - Math.exp(-dt * 6)) : f; camera.updateProjectionMatrix(); grain(); }
  setHour(hour, season); weather.update(dt, S); U.uSnow.value = bare ? 0 : cold[2] * (1 - weather.v.cover); turn(weather.v.cloud < .6); follow(U, S, sun, .35); const n = S.night; U.uLow.value = S.low * weather.through; U.uSquid.value += (+squid - U.uSquid.value) * Math.min(1, dt * 3); U.uTide.value += (TI[tide] - U.uTide.value) * Math.min(1, dt * .8); if (fadeS < 1) { fadeS = Math.min(1, fadeS + dt * .7); seasonStep(fadeS >= 1 ? 1 : Math.min(1, dt * 4)); }
  U.uSunC.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power; moon.intensity = .95 * n * weather.through;
  renderer.toneMappingExposure = 1.02 + .80 * n - .10 * S.low; bloom.strength = .05 + .24 * S.lamp + .10 * U.uLow.value * (S.sun.y > -.02 ? 1 : .3);
  envLight(hour, (.80 + .85 * n) * weather.air, S.low > .02 ? .09 : .3);
  can.visible = U.uFlower.value > .02 && Math.hypot(camera.position.x + 1600, camera.position.z - 500) < 700; lod(camera);
  const air = hero.on && hero.aim(top, SPAN), c = air ? air.at : view === '해돋이' || view === '광치기 해변' ? shC.set(-60, 0, 0) : ctl.target, r = air ? air.r : shadowR; const far = c.distanceTo(sun.target.position); if (Math.abs(hour - shH) > .02 || far > r * .35 || sun.shadow.camera.right !== r) { Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 4200 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0018; sun.target.position.copy(c); sun.position.copy(S.sun); sun.position.y = Math.max(.012, sun.position.y); sun.position.multiplyScalar(2100).add(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  showTime(hour, 'clock.season', 1, { season: 'season.' + season, phase: 'phase.' + phase(hour) });
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => Math.max(U.uTide.value + 2, height(x, -z) + 2.2), box: [-2350, 1500, -1150, 1150, 900], walk: 11, max: 160, reach: 400, can: () => !fly, onStart: () => { still.leave('camera'); spinning(false); } });
// 괭이갈매기 모드. 땅과 바위, 건물은 그리는 도형으로, 나무와 덤불, 사람, 배는 둥근 모양으로 부딪힘을 본다
const SPAN = [330, 520, 760], top = (x, z) => Math.max(0, height(x, -z)), thick = lush(solid);
hero = new Character({ Hero: Gull, label: '갈매기 모드', box: '#lights', scene, camera, renderer, ctl, sun, std, comp, solid: { meshes: () => meshes(solid), water, round: rounds(solid, life) }, bird: { shun: (x, z) => thick(x, z) * 5 },
  start: () => ({ at: [520, 150, 420], yaw: 2.4 }), limit: LIMIT, onStart: () => { lens ||= still.on; still.leave('hero'); fly = null; keys.stop(); shH = -99; U.uFly.value = 1; }, onStop: () => { shH = -99; grain(); } });
function move(dt) {
  if (hero.on) { hero.update(dt); U.uVeil.value = hero.veil; return grain(); } U.uVeil.value = U.uFly.value = 0;
  const V = VIEWS[view]; if (fly) { glide(fly, dt, 2.8, camera, ctl.target, d => Math.min(160, d * .14)); if (fly.u >= 1) fly = null; }
  // 물과 땅속으로 들어가지 않게 한다
  const p = camera.position, g = Math.max(U.uTide.value + 2, height(p.x, -p.z) + 1.9); ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, Math.min(g, 400)); ctl.minDistance = 40;
  ctl.autoRotate = auto && !fly && !drag && !frozen; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); camera.near = p.y < 170 ? 1. : Math.min(20, p.y * .03); if (V.bob && !fly && !frozen && !keys.free) { p.y += Math.sin(T * .8) * .012; }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0; const draw = () => { sea.render(renderer, camera); comp.render(); };
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (still.frame(dt, !fly)) return requestAnimationFrame(frame); T += dt; U.uT.value += dt; if (playing) clock = (clock + dt * (.05 + .30 * Math.min(1, Math.max(0, Math.abs(S.elev - 1) - 3) / 10))) % 24;       // 해가 뜨고 질 때는 천천히
  life.update(dt, T, hour, camera.position); move(dt); apply(dt); draw();
  px.tick(dt);
  requestAnimationFrame(frame);
}
setSeason(season, true); go(VIEWS[q.get('v')] || still.view(q.get('v')) ? q.get('v') : '해돋이', true); T = U.uT.value = 3; life.update(.01, 3, hour, camera.position); move(.016); apply(.016); const { rest } = await warm(renderer, scene, camera, comp, { draw }); renderer.shadowMap.needsUpdate = true; if (still.on) await still.open(); else draw(); renderer.getContext().finish(); ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = { weather, setSeason, px, get hour() { return hour; }, set hour(h) { clock = h; }, hero, still, go, S, get state() { return [season, tide, squid].join('/'); }, keys, style, ctl, camera, scene, renderer, comp, life, sea, U, draw, D, height };
