import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U, HEAD, light, folk } from './look.js';
import { nav, W, floorAt, wallHit, massHit, inYard, inHall, inOld, above, below, hill, DROP } from './geo.js';
import { loadModel } from './model.js';
import { Trains, Boards } from './trains.js';
import { buildGround } from './ground.js';
import { City } from './city.js';
import { Life } from './life.js';
import { makeWeather } from './weather.js';
import { makeRenderer, orbit, makeComposer, cleanPass, fitWindow, skyLight, flight, glide, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { say } from '../../../../shared/locale.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Calico } from '../../../../shared/hero/index.js';
import { AREA, RIM, CELL, chunks, ground as earth, climb, ban, off, paths, rounds } from './solid.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .12, 9000);
const sky = skyMesh(skyMaterial(U, HEAD, { moon: '-.42,.50,.55' }), 3); scene.add(sky);
// 간접광용 하늘은 파란 기운을 덜고, 지평선 아래는 건물과 길에서 되비친 빛으로 채운다
const envMat = sky.material.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'float gy=dot(c,vec3(.3,.55,.15)); c=mix(vec3(gy),c,.45); if(d.y<.12) c=mix(c,vec3(gy)*vec3(.80,.75,.68),smoothstep(.12,-.2,d.y)); gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 15초씩 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0xb4bfd6, 0); moon.position.set(-.42, .5, .55); scene.add(moon);
const model = await loadModel(scene), trains = new Trains(scene, model.cars), boards = new Boards(scene); buildGround(scene); const city = new City(scene, sun), life = new Life(scene, city);

const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .5, .92); comp.insertPass(cleanPass(), 1); const ctl = orbit(camera, renderer, { minDistance: .4, maxDistance: 1100, rotateSpeed: .45, autoRotate: false });
const style = new Style({ comp, camera }); let hero;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : (VIEWS[view]?.f ?? 50) + (tall ? 14 : 0), lift: .34, after: (w, h, r) => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); } });
// 시점: 카메라와 바라볼 곳은 모델 좌표 (동쪽, 북쪽, 높이). sway: 자동 회전 때 좌우로 오가는 정도, r: 그림자를 만드는 반경, f: 화각
const V = (x, y, h) => new THREE.Vector3(...W(x, y, h)), VIEWS = {
  '전체': { p: V(182, -62, 62), t: V(62, 106, 2), sway: .022, r: 300, f: 52 }, '옛 역사 앞': { p: V(118.5, 108.5, 1.9), t: V(90, 131.4, 8.4), sway: .05, r: 75, f: 62 }, '중앙홀': { p: V(86.2, 126.4, 1.7), t: V(79.4, 133.6, 5.4), sway: .010, r: 60, f: 74, in: 1 },
  '맞이방': { p: V(18, -84, 7.8), t: V(-9, -56, 9.6), sway: .035, r: 120, f: 60, in: 1 }, '승강장': { p: V(9.4, -211, -2.35), t: V(4.6, -140, -1.9), sway: .004, r: 120, f: 54, in: 1 }, '서울로7017': { p: V(158, 212.6, 10.4), t: V(100, 212, 9.0), sway: .004, r: 90, f: 58 },
  '버스환승센터': { p: V(196, -14, 5.2), t: V(172, 74, 3.2), sway: .03, r: 110, f: 54 }, '서울스퀘어': { p: V(108, 64, 3), t: V(228, 90, 40), sway: .05, r: 170, f: 62 }, '하늘에서': { p: V(300, -400, 330), t: V(20, 40, 0), sway: .08, r: 420, f: 46 }
};
let view = '전체', fly = null, auto = true, T = 0; const indoor = p => inHall(p.x, -p.z, p.y) ? 1 : inOld(p.x, -p.z, p.y) && !above(p.x, -p.z, p.y) ? 4 : below(p.x, -p.z, p.y) ? 2 : 0;
let hour = q.has('t') ? +q.get('t') : 15.2, tmin = hour * 60, fast = q.get('fast') === '1';
function go(n, instant) {
  hero?.leave();
  const v = VIEWS[n], cut = instant || indoor(camera.position) || v.in || camera.position.distanceTo(v.p) > 520; const start = () => { view = n; keys.stop(); size(); const p1 = v.p.clone(), t1 = v.t.clone(); if (innerWidth < innerHeight && v.r > 200) p1.sub(t1).multiplyScalar(1.14).add(t1); fly = flight(camera, ctl.target, p1, t1, false); if (cut) { camera.position.copy(p1); ctl.target.copy(t1); fly = null; } T = 0; };
  instant ? start() : cut ? cutTo(start) : start(); markView(n);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
const evening = () => { if (S.lamp < .5) setClock(20.3); }, setClock = h => { hour = h; tmin = h * 60; };
// 서울스퀘어 벽의 영상, 계절, 서울로의 조명 색
const SHOW = ['끄기', '물결', '기차', '꽃', '도시']; let show = Math.max(0, SHOW.indexOf(q.get('m') ?? '기차')); const pickShow = (i, user) => { if (i !== show) { U.uShowA.value = show; U.uShow.value = i; U.uMixS.value = 0; } show = i; mark('#media button', b => b.dataset.m === SHOW[i]); if (user && i) evening(); }; SHOW.forEach((n, i) => btn('#media', i ? 'pattern.' + n : 'word.끄기', () => pickShow(i, true)).dataset.m = n); U.uShow.value = U.uShowA.value = show; pickShow(show);
const SEAS = { 봄: [0, 0, 0], 여름: [0, 0, 0], 가을: [.3, 1, 0], 겨울: [.9, 0, 1] }, dry = new THREE.Vector3(); let season = q.get('s') in SEAS ? q.get('s') : '봄'; const dress = n => { season = n; dry.set(...SEAS[n]); mark('#season button', b => b.dataset.s === n); renderer.shadowMap.needsUpdate = true; };
// 날씨. 눈을 고르면 단추와 풀은 겨울이 되고, 나무는 날씨 모듈이 지금 계절(leaf)에서 겨울로 조금씩 옮긴다. 역 안에서 무지개를 고르면 밖으로 나온다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, dome: [sky.geometry, envMat], lamps: () => light.heads.map(h => [h.x, h.y, h.z, 1]), trees: () => [city.trees], season: { get: () => season, set: n => { if (n !== season) dress(n); } }, day: { get: () => hour, set: setClock, elevation }, mist: () => indoor(camera.position) % 2 || indoor(camera.position) === 4 ? 0 : 1,
  picked: k => { if (k === 'rainbow' && !hero.on && indoor(camera.position)) go('전체', true); }, look: () => { if (hero.on || fly || indoor(camera.position)) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; },
  bow: () => { go('옛 역사 앞', true); return { eye: [162.3, 21.5, -105.1], to: [90, 22, -131.4], hour: 7.2 }; } });      // 무지개는 아침에 옛 역사 뒤의 서쪽 하늘에 선다
const pickS = n => { dress(n); weather.leaf = n; if (weather.name === 'snow') weather.back = n; if (!weather.leafed.get(city.trees)) city.trees.setSeason(n); }; for (const n in SEAS) btn('#season', 'season.' + n, () => { if (n !== '겨울') weather.leave('snow'); pickS(n); }).dataset.s = n; pickS(season);
const REAL = [.06, .26, 1], COL = { 파랑: [.04, .22, 1], 보라: [.50, .16, 1], 초록: [.05, .90, .42], 노랑: [1, .56, .12], 분홍: [1, .16, .46] }; let color = COL[q.get('c')] ? q.get('c') : null; const want = new THREE.Vector3(); colorChips(COL, n => { color = n; markColor(n); if (n) evening(); }, { auto: 'light.real', autoTitle: 'light.realTip' }); markColor(color);
let playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => setClock(h) }); say(toggle('#fast', 'fast.button', fast, () => { fast = !fast; if (!fast) tmin = hour * 60; return fast; }), 'fast.tip', null, 'title');

const sh = { x: 1e9, z: 0, r: 0, h: -9, t: 0 };
// 승강장의 채광창과 정류장의 유리 지붕은 그림자를 드리우지 않는다. 비나 눈이 있을 때만 드리우게 해서 그 밑이 젖지 않게 한다
const panes = model.all.filter(o => o.userData.n === 'GlassRoof'); function shelter() { const v = weather.v, on = v.rain + v.snow + v.wet + v.cover > 0; if (panes[0].castShadow === on) return; for (const o of panes) o.castShadow = on; weather.lidR = 0; sh.h = -9; }
function apply(dt) {
  setHour(hour); weather.update(dt, S); shelter(); follow(U, S, sun); const n = S.night; sun.intensity = S.power; moon.intensity = .13 * n * weather.through; U.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(S.power); const room = indoor(camera.position);
  renderer.toneMappingExposure = .90 + .30 * n; bloom.strength = .03 + .22 * S.lamp; envLight(hour, (.92 + .8 * S.lamp) * weather.air); city.lamp = [S.lamp, S.city]; for (const P of life.all) P.keep = hero?.on ? .92 : keys.free ? 1.1 : 2.6;
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const p = camera.position, r = hero?.on ? 60 : keys.free ? p.y > 70 ? 360 : p.y > 26 ? 170 : 85 : VIEWS[view].r; let x = ctl.target.x, z = ctl.target.z; if (hero?.on) { x = hero.pos.x; z = hero.pos.z; } else if (keys.free) { camera.getWorldDirection(want); const l = Math.hypot(want.x, want.z) || 1; x = p.x + want.x / l * r * .6; z = p.z + want.z / l * r * .6; } else { x += (p.x - x) * .3; z += (p.z - z) * .3; }
  if (S.power > .02 && (Math.abs(hour - sh.h) > .055 || Math.hypot(x - sh.x, z - sh.z) > r * .22 || sh.r !== r)) { Object.assign(sh, { x, z, r, h: hour }); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 40, far: 1700 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = Math.max(.02, r * .0006); sun.target.position.set(x, 0, z); sun.position.copy(S.sun).multiplyScalar(800).add(sun.target.position); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
  const e = dt > 1 ? 1 : 1 - Math.exp(-dt * 2.2); U.uTw.value.lerp(want.set(...(COL[color] ?? REAL)), e); U.uDry.value.lerp(dry, dt > 1 ? 1 : e * .5); U.uMixS.value = Math.min(1, U.uMixS.value + dt * .8); showTime(hour, 'phase.' + phase(hour)); return room;
}
// ── 걸어 다니기. 발의 높이로 광장, 맞이방, 승강장, 서울로를 가른다
const EYE = 1.62, feet = () => camera.position.y - EYE, foot = (x, z) => floorAt(x, -z, feet()), ground = (x, z) => { const f = foot(x, z); return f === null ? camera.position.y > .15 && camera.position.y < 1.9 ? camera.position.y : camera.position.y >= 1.9 ? 1.4 : -4.75 + EYE : f + EYE; };
function solid(p) {
  const { x, z, y: h } = p, y = -z, f = h - EYE; if (h > 190) return false; const g = floorAt(x, y, f); if (g === null && h < 1.35) return true;      // 철길에는 내려가지 않는다
  if (wallHit(x, y, f + .25, h + .1) || massHit(x, y, h, f)) return true; if (trains.hit(p)) return true; if (inYard(x, y)) return false; return city.hit(x, h, z, .3) || city.trees.hit(p) || city.cars.hit(p) || city.bus.hit(p);
}
const keys = moveKeys({ camera, ctl, ground, solid, box: [-1100, 1500, -1100, 1100, 420], look: [-600, 900, -700, 800], walk: 2.8, max: 100, reach: 60, can: () => !fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
// 걷다가 바닥이 낮아지면(계단, 비탈) 따라 내려간다. 떠올랐을 때(E)는 그대로 둔다
let down = false; function walkDown(dt) { const y0 = camera.position.y; keys.move(dt); if (!keys.free) { down = false; return; } const p = camera.position, f = foot(p.x, p.z); if (f === null) return; const g = p.y - f - EYE; if (p.y > y0 + .001 && g > .02 && !(down && g < .02)) down = false; else if (g < .05) down = true; if (!down || g < .002 || g > 1.4) return; const d = Math.min(g, dt * Math.max(1.8, g * 18)); p.y -= d; ctl.target.y -= d; }
// ── 고양이 모드. 멀리서 보고 있었으면 광장에서 옛 역사를 보며 시작한다. 역 안이나 승강장, 서울로를 보고 있었으면 거기서 시작한다
const HOME = { at: [120, .1, -166], yaw: 4.05, op: -.28 };
hero = new Character({ Hero: Calico, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: folk, comp, solid: { chunks: () => chunks(model, city), cell: CELL, area: RIM, ground: earth, round: rounds(city.trees, life.all) }, limit: AREA, ban, cat: { off, paths, climb, fall: -5.5, low: .7 }, sunless: () => indoor(camera.position) === 4,
  start: () => HOME, home: was => indoor(was.position) || was.position.y < 14 && was.position.x < 160 && view !== '서울스퀘어' ? null : HOME, onStart: () => { fly = null; keys.stop(); } });
function move(dt) {
  if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(50, d * .14)); if (fly.u >= 1) fly = null; } const v = VIEWS[view], p = camera.position;
  ctl.autoRotate = auto && !fly && !still && !keys.free; ctl.autoRotateSpeed = v.sway * 12 * Math.cos(T * .16); ctl.enabled = !fly; ctl.minDistance = v.r > 200 ? 60 : v.in ? 3 : 8; if (!keys.free) { const g = ground(p.x, p.z), t = ctl.target; ctl.maxPolarAngle = fly ? Math.PI : Math.acos(Math.max(-.7, Math.min(.98, (g - .9 - t.y) / p.distanceTo(t)))); }
  walkDown(dt); ctl.update(dt); const near = p.y < 30 ? .12 : 1; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
}
// ── 보이지 않는 곳은 그리지 않는다
const G = model.groups, zone = [1, 1, 1, 1, 1], show_ = (n, v) => { if (G[n]) G[n].visible = v; };
function cull(room) {
  const p = camera.position, x = p.x, y = -p.z, h = p.y, dHall = Math.hypot(Math.max(0, Math.abs(x) - 66), Math.max(0, -95 - y, y + 36), Math.max(0, h - 24)), dOld = Math.hypot(x - 90, y - 131, h), dYard = Math.hypot(Math.max(0, Math.abs(x) - 62), Math.max(0, -300 - y, y - 180)), low = h < 3.9 && inYard(x, y);
  zone[0] = room !== 4 && !low && h < 190 && !(room === 1 && x < 30); zone[1] = dHall < 95 && !low && room !== 4; zone[2] = h < 60 && dYard < 60 && room !== 4 && (h < 9 && low || h > 3.9); zone[3] = room === 0 && !low && Math.hypot(x - 90, y - 215) < 330 && h < 130; zone[4] = dOld < 75 && (room === 4 || x > 80 && h < 14); if (room === 1) zone[2] = 0;
  life.all.forEach((P, i) => { P.root.visible = !!zone[i]; }); show_('OldIn', room === 4 || dOld < 90 && x > 70); show_('Hall', room !== 4 && dHall < 260); show_('Mart', room !== 4); show_('New', room !== 4); show_('Roof', room !== 4); show_('Seoullo', room !== 4); trains.root.visible = room !== 4; show_('Yard', room !== 4); show_('Shed', room !== 4); show_('Under', room !== 4); show_('Tower', room !== 4 || x > 88); boards.root.visible = room === 1 || low || dHall < 90;
  city.trees.root && (city.trees.root.visible = !(low && y > -96 && y < 160)); 
}
let last = 0, shT = 0; function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) { tmin = (tmin + dt / 2) % 1440; hour = fast ? (hour + dt * .28) % 24 : tmin / 60; } step(dt); draw(dt); px.tick(dt); requestAnimationFrame(frame);
}
function step(dt) { const mv = trains.update(tmin); boards.update(tmin); model.time(tmin / 60); city.update(dt, hour, camera); life.update(dt, hour, camera.position, zone, hero.on ? hero.pos : null); if (hero.on) hero.update(dt); else move(dt); cull(apply(dt)); shT += dt; if (mv && shT > .2 && S.power > .02 && sh.r < 200 && Math.abs(camera.position.x) < 160) { shT = 0; renderer.shadowMap.needsUpdate = true; } }
function draw(dt) { if (city.trees.update(dt, camera)) renderer.shadowMap.needsUpdate = true; if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; sh.h = -9; } comp.render(); }      // 해가 진 뒤에는 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true);
// 시험용: st=카메라 x,y,h,바라볼 x,y,h,화각 (모델 좌표)
const spec = c => { fly = null; auto = false; camera.position.copy(V(c[0], c[1], c[2])); ctl.target.copy(V(c[3], c[4], c[5])); if (c[6]) { VIEWS[view] = { ...VIEWS[view], f: c[6], r: c[7] ?? 90, in: 1 }; size(); } }; if (import.meta.env.VITE_TEST && q.has('spec')) spec(q.get('spec').split(',').map(Number));
U.uT.value = 5; for (let i = 0; i < 40; i++) { city.S.update(.2, camera); city.cars.update(.2, camera); city.bus.update(.2, camera); } trains.update(tmin); boards.update(tmin); step(.016); apply(9); const w = await warm(renderer, scene, camera, comp); w.rest.then(() => hero.prepare()); step(.016); draw(.016); renderer.getContext().finish(); T = 0;
ready(); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__ss = { hero, style, weather, S, scene, renderer, camera, ctl, model, trains, boards, city, life, comp, px, VIEWS, keys, U, solid, foot, spec, go, light, step, draw, clock: setClock, get T() { return T; }, set T(v) { T = v; }, hill, DROP, nav };
