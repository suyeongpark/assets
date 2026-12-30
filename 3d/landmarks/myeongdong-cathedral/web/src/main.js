import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U, HEAD, light, fur } from './look.js';
import { W, floorAt, wallHit, mass, inside, hill, nav, ss } from './geo.js';
import { loadModel } from './model.js';
import { buildGround } from './ground.js';
import { City } from './city.js';
import { Life } from './life.js';
import { Extra } from './extra.js';
import { BeamPass } from './beam.js';
import { makeWeather } from './weather.js';
import { sound, strike, on as soundOn } from './sound.js';
import { makeRenderer, orbit, makeComposer, cleanPass, fitWindow, skyLight, flight, glide, warm, skipDark } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Calico } from '../../../../shared/hero/index.js';
import { AREA, CELL, walls, roofs, chunks, ban, off, climb, paths, rounds } from './solid.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .12, 9000);
const sky = skyMesh(skyMaterial(U, HEAD, { moon: '-.62,.52,.42' }), 3); scene.add(sky);
// 간접광용 하늘은 파란 기운을 덜고, 지평선 아래는 땅과 건물에서 되비친 빛으로 채운다
const envMat = sky.material.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'float gy=dot(c,vec3(.3,.55,.15)); c=mix(vec3(gy),c,.45); if(d.y<.12) c=mix(c,vec3(gy)*vec3(.80,.75,.68),smoothstep(.12,-.2,d.y)); gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 화면이 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0xb4bfd6, 0); moon.position.set(-.62, .52, .42); scene.add(moon);
const model = await loadModel(scene), G = model.groups, land = buildGround(scene); const city = new City(scene, sun), life = new Life(scene, city), extra = new Extra(scene, model.D); life.indoor(G.In, model.D.seats);

const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .5, .92), beam = new BeamPass(camera, sun, comp); comp.insertPass(cleanPass(), 1); comp.insertPass(beam, 2); beam.enabled = false; const ctl = orbit(camera, renderer, { minDistance: .4, maxDistance: 900, rotateSpeed: .45, autoRotate: false });
const style = new Style({ comp, camera }); let hero;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : (VIEWS[view]?.f ?? 50) + (tall ? 14 : 0), lift: .34, after: (w, h, r) => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); } });
// 시점: 카메라와 바라볼 곳은 모델 좌표 (정문에서 제단 쪽, 왼쪽, 높이). sway: 자동 회전 때 좌우로 오가는 정도, r: 그림자를 만드는 반경, f: 화각, in: 성당 안
const V = (x, y, h) => new THREE.Vector3(...W(x, y, h)), VIEWS = {
  '전체': { p: V(-50, -52, 24), t: V(17, 0, 15), sway: .05, r: 120, f: 47 }, '앞마당': { p: V(-25.5, -7.5, 2.7), t: V(3, .4, 15.5), sway: .05, r: 80, f: 64 }, '들머리 계단': { p: V(-88, -3.4, -5.6), t: V(-20, -5.4, 5.2), sway: .012, r: 110, f: 56 },
  '성당 안': { p: V(12.6, 0, 2.9), t: V(40, 0, 7.2), sway: .012, r: 46, f: 68, in: 1 }, '색유리 빛': { p: V(30, -9, 2.6), t: V(36, 4, 3.6), sway: .03, r: 46, f: 68, in: 1 }, '제단': { p: V(42.5, 0, 2.6), t: V(57, 0, 6.6), sway: .03, r: 46, f: 62, in: 1 }, '파이프오르간': { p: V(33, 0, 2.6), t: V(12, 0, 9.4), sway: .02, r: 46, f: 58, in: 1 },
  '종탑': { p: V(3.35, -1.15, 25.3), t: V(5.6, .1, 27.9), sway: .03, r: 60, f: 74 }, '하늘에서': { p: V(-120, -110, 105), t: V(28, 0, 2), sway: .09, r: 210, f: 44 }
}, CUT = { p: V(26, -52, 21), t: V(29.5, 0, 20.4), sway: .03, r: 80, f: 58 }, RISE = { p: V(-26, -52, 40), t: V(30, 0, 9), sway: .05, r: 80, f: 48 };
let view = '전체', fly = null, auto = true, T = 0, inReady = false, warmed = null; const indoor = p => inside(p.x, -p.z, p.y);
let hour = q.has('t') ? +q.get('t') : 16.2, tmin = hour * 60, fast = q.get('fast') === '1';
const setClock = h => { hour = h; tmin = h * 60; }, evening = () => { if (S.lamp < .5) setClock(19.6); };
function put(v, name, instant) {
  const cut = instant || indoor(camera.position) || v.in || camera.position.distanceTo(v.p) > 420, start = () => { view = name; size.v = v; keys.stop(); size(); const p1 = v.p.clone(), t1 = v.t.clone(); if (innerWidth < innerHeight && !v.in) p1.sub(t1).multiplyScalar(name === '전체' ? 1.34 : 1.12).add(t1); fly = flight(camera, ctl.target, p1, t1, false); if (cut || camera.position.distanceTo(p1) < 1.5) { camera.position.copy(p1); ctl.target.copy(t1); fly = null; } T = 0; }; instant ? start() : cut ? cutTo(start) : start(); markView(name);
}
async function go(n, instant) { hero?.leave(); if (VIEWS[n].in && !inReady && warmed) { warmed.rush(); await warmed.rest; } if (n !== view || cutOn || rise >= 0) { section(false); build(false); } put(VIEWS[n], n, instant); }
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n; const spin = toggle('#views', '자동 회전', true, () => auto = !auto);
const SEAS = { 봄: [0, 0, 0], 여름: [0, 0, 0], 가을: [.35, 1, 0], 겨울: [.9, 0, 1] }, dry = new THREE.Vector3(); let season = q.get('s') in SEAS ? q.get('s') : '가을'; const dress = n => { season = n; dry.set(...SEAS[n]); mark('#season button', b => b.textContent === n); renderer.shadowMap.needsUpdate = true; };
// 날씨. 눈을 고르면 겨울이 되고 겨울의 눈은 날씨의 눈으로 바뀐다. 나무는 날씨 모듈이 지금 계절(leaf)에서 겨울로 조금씩 옮긴다. 성당 안에서 무지개를 고르면 앞마당으로 나온다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, dome: [sky.geometry, envMat], lamps: () => light.heads.map(h => [h.x, h.y, h.z, 1]), trees: () => [city.trees], season: { get: () => season, set: n => { if (n !== season) dress(n); } }, day: { get: () => hour, set: setClock, elevation }, mist: () => indoor(camera.position) ? 0 : 1,
  picked: k => { if (k === 'rainbow' && !hero.on && (indoor(camera.position) || cutOn || rise >= 0)) go('앞마당', true); }, look: () => { if (hero.on || fly || cutOn || rise >= 0 || indoor(camera.position)) return false; auto = false; press(spin, false); keys.stop(); return true; },
  bow: () => { go('전체', true); return { eye: [-73.6, 10, 42.3], to: [17, 26, 0], hour: 18 }; } });      // 무지개는 해 질 무렵 종탑 뒤의 동쪽 하늘에 선다
const pickS = n => { dress(n); weather.leaf = n; if (weather.name === 'snow') weather.back = n; if (!weather.leafed.get(city.trees)) city.trees.setSeason(n); }; for (const n in SEAS) btn('#season', n, () => { if (n !== '겨울') weather.leave('snow'); pickS(n); if (n !== '겨울') christmas(false); }); pickS(season);

// ── 볼거리: 종 울리기, 짓는 과정, 단면, 성탄 밤, 소리
let ring = -1, last3 = -1; const swing = () => { if (ring < 0) { ring = 0; for (const b of model.bells) { b.v = 0; b.hit = 0; } } };
const bellBtn = btn('#show', '종 울리기', () => { if (!soundOn) flipSound(true); swing(); }, '', '종 셋이 흔들리며 울린다');
const riseBtn = btn('#show', '짓는 과정', async () => { await indoors(); hero.leave(); build(rise < 0); }), cutBtn = btn('#show', '단면 보기', async () => { await indoors(); hero.leave(); section(!cutOn); }), xBtn = btn('#show', '성탄 밤', () => { christmas(!extra.xmas.visible); if (extra.xmas.visible) { pickS('겨울'); evening(); if (!hero.on && (cutOn || rise >= 0 || indoor(camera.position))) go('앞마당'); } }), sBtn = btn('#show', '소리', () => flipSound(!soundOn)); void bellBtn;
const indoors = async () => { warmed?.rush(); await cuts; }, press = (b, v) => b.setAttribute('aria-pressed', v); for (const b of [riseBtn, cutBtn, xBtn, sBtn]) press(b, false);
function flipSound(v) { press(sBtn, sound(v)); }
function christmas(v) { extra.xmas.visible = v; if (G.Xmas) G.Xmas.visible = v; U.uXmas.value = +v; press(xBtn, v); renderer.shadowMap.needsUpdate = true; } christmas(q.get('x') === '1');
let cutOn = false, rise = -1, sunMap = false; const say = (a, b) => { const e = $('#stage'); e.classList.toggle('on', !!a); if (a) e.innerHTML = a + (b ? `<small>${b}</small>` : ''); };
function section(v) { if (v === cutOn) return; if (v) { build(false); put(CUT, '단면'); say('가운데를 세로로 자른 모습', '왼쪽이 종탑, 오른쪽이 제단. 빗금은 벽돌벽의 속'); U.uCut.value = -15; } else { say(''); U.uCut.value = 99; } cutOn = v; press(cutBtn, v); shape(); }
const STAGE = [[0, '터를 닦고 돌을 놓는다', '1892년 첫 삽'], [.6, '벽돌로 벽과 기둥을 쌓는다', '붉은 벽돌과 회색 벽돌 스무 가지쯤'], [3.2, '갈비뼈처럼 휜 뼈대를 건다', '기둥에서 갈라진 갈비가 가운데서 만난다'], [4.3, '갈비 사이를 볼트로 메운다', '천장의 무게가 기둥으로 모인다'], [5.1, '지붕을 씌우고 종탑을 올린다', '첨탑 끝까지 약 46.7m'], [8, '색유리와 문을 단다', ''], [8.9, '제단과 의자를 들인다', '1898년 5월 29일 축성']];
function build(v) { if (v === rise >= 0) return; if (v) { section(false); put(RISE, '짓기'); if (S.power < 1) setClock(10); rise = 0; U.uBuild.value = 0; } else { rise = -1; U.uBuild.value = 99; say(''); } press(riseBtn, v); extra.scaf.visible = v; life.up.root.visible = !v; shape(); }
function shape() { model.slice(cutOn || rise >= 0); renderer.shadowMap.needsUpdate = sunMap = true; weather.lidR = 0; }
function shows(dt) {
  if (cutOn && U.uCut.value < 0) { U.uCut.value = Math.min(0, U.uCut.value + dt * 9); renderer.shadowMap.needsUpdate = sunMap = true; } if (rise >= 0) { rise += dt * .42; U.uBuild.value = Math.min(10, rise); let k = 0; while (k < STAGE.length - 1 && rise > STAGE[k + 1][0]) k++; say(STAGE[k][1], STAGE[k][2]); const w = Math.max(0, Math.min(1, (rise - .5) / 6.5)); extra.raise(w * 46.8, rise > 7.4 ? Math.max(0, 33 - (rise - 7.4) * 26) : w * 46.8); extra.scaf.visible = rise < 8.7; renderer.shadowMap.needsUpdate = sunMap = true; if (rise > 12) build(false); }
  // 삼종: 6시, 12시, 18시에 울린다
  const h3 = Math.floor(hour / 6); if (last3 >= 0 && h3 !== last3 && h3 > 0 && hour % 6 < .2) swing(); last3 = h3;
  if (ring >= 0) ring += dt; const p = camera.position, d = Math.hypot(p.x - 5.45, p.y - 28, p.z), vol = 1 / (1 + d * .035), dull = indoor(p); let live = false;
  model.bells.forEach((b, i) => { const push = ring > i * 1.7 && ring < 16 + i * .8, w = 9.8 / (1.55 * b.k + .55); if (push && Math.abs(b.a) < .12) b.v += (b.v >= 0 ? 1 : -1) * dt * 5.2; b.v += -w * Math.sin(b.a) * dt - b.v * dt * (push ? .10 : .42); const a0 = b.a; b.a += b.v * dt; if (Math.abs(b.a) > .30 && Math.sign(b.a) !== b.hit && Math.abs(b.a) < Math.abs(a0)) { b.hit = Math.sign(b.a); strike(i, vol * Math.min(1, Math.abs(b.a) * 1.5), dull); } b.g.rotation.x = b.a; if (Math.abs(b.a) > .01 || Math.abs(b.v) > .01) live = true; }); if (ring > 22 && !live) ring = -1;
}
let playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => setClock(h) }); toggle('#fast', '하루 빨리', fast, () => { fast = !fast; if (!fast) tmin = hour * 60; return fast; }).title = '하루가 1분 반 만에 지나간다';

const sh = { x: 1e9, z: 0, r: 0, h: -9, y: 0 }, want = new THREE.Vector3(), sky3 = new THREE.Vector3(); let eyeK = 0;
const now = () => view === '단면' ? CUT : view === '짓기' ? RISE : VIEWS[view];
function apply(dt) {
  setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night, p = camera.position, room = indoor(p); sun.intensity = S.power; moon.intensity = .13 * n * weather.through; U.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(S.power);
  eyeK += ((room ? 1 : 0) - eyeK) * (dt > 1 ? 1 : 1 - Math.exp(-dt * 2.6)); U.uIn.value = room ? 1 : 0;
  // 창의 네 갈래: 그쪽 하늘의 밝기에 그쪽 창에 닿는 햇빛을 더하고 색유리의 빛깔을 입힌다
  sky3.copy(S.hor).multiplyScalar(.75).addScaledVector(S.zen, .5); const s = S.sun, k = cutOn ? 1.7 : rise >= 0 && rise < 5.5 ? 6 : 1, side = (t, d, g) => t.value.set(1, .84, .76).multiply(want.copy(sky3).addScaledVector(U.uSunC.value, Math.max(0, d) * .62)).multiplyScalar(g * k); side(U.uWa, -s.z, 5); side(U.uWb, s.z, 5); side(U.uWc, Math.abs(s.x) * .8, 4.2); U.uWd.value.set(1, .69, .40).multiplyScalar((.10 + .62 * S.lamp) * (room ? 1 : cutOn ? 1.5 : 2.4));
  renderer.toneMappingExposure = (.92 + .30 * n) * (1 - eyeK) + (2.7 - 1.0 * S.lamp) * eyeK; bloom.strength = (.03 + .20 * S.lamp) * (1 - eyeK) + (.16 + .06 * S.lamp) * eyeK; envLight(hour, (.92 + .8 * S.lamp) * weather.air); city.lamp = [S.lamp, S.city]; for (const P of life.all) P.keep = hero.on ? .92 : keys.free ? 1.0 : 2.4;
  // 그림자와 색유리 그림은 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  let r, x, z, y = 0; if (room || cutOn || rise >= 0) { r = 46; x = 33; z = 0; y = 8; } else { r = hero.on ? 60 : keys.free ? p.y > 60 ? 260 : p.y > 24 ? 140 : 75 : now().r; x = ctl.target.x; z = ctl.target.z; if (keys.free) { camera.getWorldDirection(want); const l = Math.hypot(want.x, want.z) || 1; x = p.x + want.x / l * r * .6; z = p.z + want.z / l * r * .6; } else if (!hero.on) { x += (p.x - x) * .3; z += (p.z - z) * .3; } }
  if (S.power > .02 && (Math.abs(hour - sh.h) > (room ? .016 : .055) || Math.hypot(x - sh.x, z - sh.z) > r * .22 || sh.r !== r)) { Object.assign(sh, { x, z, r, h: hour }); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 40, far: 1700 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = Math.max(.02, r * .0006); sun.shadow.radius = room ? 2.2 : 1; sun.target.position.set(x, y, z); sun.position.copy(S.sun).multiplyScalar(800).add(sun.target.position); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; sunMap = true; }
  U.uDry.value.lerp(dry, dt > 1 ? 1 : (1 - Math.exp(-dt * 2.2)) * .5); const wx = weather.v; U.uSnow.value = U.uDry.value.z * (1 - Math.max(wx.wet, wx.cover)) * (weather.name === 'snow' && weather.back !== '겨울' ? 0 : 1); city.trees.snow = Math.max(U.uSnow.value, wx.cover) * .9; beam.enabled = room && S.power > .05 && inReady; showTime(hour, phase(hour)); return room;
}
// ── 걸어 다니기. 앞마당에서 계단을 올라 문을 지나 성당 안까지 이어진다
const EYE = 1.62, feet = () => camera.position.y - EYE, foot = (x, z) => floorAt(x, -z, feet()), ground = (x, z) => foot(x, z) + EYE;
function solid(p) { const { x, z, y: h } = p, y = -z, f = h - EYE; if (h > 170) return false; if (wallHit(x, y, f + .25, h + .1) || mass(x, y, h) || x > .35 && x < 58 && Math.abs(y) < 2.5 && f < .3) return true; if (indoor(p)) return h > (Math.abs(y) < 4.2 || x > 41.6 ? 16 : 7.6); return city.hit(x, h, z, .3) || city.trees.hit(p) || city.cars.hit(p); }
const keys = moveKeys({ camera, ctl, ground, solid, box: [-900, 1100, -900, 900, 380], look: [-500, 600, -500, 500], walk: 2.6, max: 90, reach: 50, can: () => !fly, onStart: () => { auto = false; press(spin, false); } });
// 걷다가 바닥이 낮아지면(계단, 비탈) 따라 내려간다. 떠올랐을 때(E)는 그대로 둔다
let down = false; function walkDown(dt) { const y0 = camera.position.y; keys.move(dt); if (!keys.free) { down = false; return; } const p = camera.position, g = p.y - foot(p.x, p.z) - EYE; if (p.y > y0 + .001 && g > .02 && !(down && g < .02)) down = false; else if (g < .05) down = true; if (!down || g < .002 || g > 1.4) return; const d = Math.min(g, dt * Math.max(1.8, g * 18)); p.y -= d; ctl.target.y -= d; }
function move(dt) {
  if (fly) { glide(fly, dt, 1.8, camera, ctl.target, d => Math.min(40, d * .14)); if (fly.u >= 1) fly = null; } const v = now(), p = camera.position;
  ctl.autoRotate = auto && !fly && !still && !keys.free; ctl.autoRotateSpeed = v.sway * 12 * Math.cos(T * .16); ctl.enabled = !fly; ctl.minDistance = v.r > 150 ? 50 : v.in ? 2.5 : view === '종탑' ? 1.5 : view === '시험' ? .1 : 8; ctl.maxDistance = v.in ? 26 : 900; if (!keys.free) { const g = ground(p.x, p.z), t = ctl.target; ctl.maxPolarAngle = fly ? Math.PI : Math.acos(Math.max(-.8, Math.min(.98, (g - .8 - t.y) / p.distanceTo(t)))); }
  walkDown(dt); if (v.in && !keys.free && !fly) { was.copy(p); ctl.update(dt); if (!indoor(p) || solid(p)) { p.copy(was); camera.lookAt(ctl.target); } } else ctl.update(dt); const near = p.y < 40 ? .12 : .8; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
}
const was = new THREE.Vector3();
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다. 종탑 안을 보고 있었으면 마당에서 시작하고, 끝내면 종탑으로 돌아온다
let kept = null; const toYard = () => { const p = camera.position; if (p.y < 20 || Math.hypot(p.x - 5.45, p.z) > 4) return; kept = [p.clone(), ctl.target.clone()]; p.copy(VIEWS['앞마당'].p); ctl.target.set(-14, .4, 3); camera.lookAt(ctl.target); camera.updateMatrixWorld(); return true; };
// 멀리서 켜면 들머리 계단 가운데에서 종탑을 올려다보며 시작한다
const STEPS = { at: [-62, -5, 1], yaw: 0.01, op: -.6 };
hero = new Character({ Hero: Calico, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: fur, comp, cat: { dim: () => inside(hero.pos.x, -hero.pos.z, hero.pos.y + .3), climb, tall: 40, paths, off, fall: -14 }, solid: { meshes: () => walls(land), roofs: () => roofs(G), chunks: () => chunks(G, city), cell: CELL, area: AREA.map((v, i) => v + (i % 2 ? 24 : -24)), round: rounds(city.trees, life) }, limit: [AREA[0] + 1, AREA[1] - 1, AREA[2] + 1, AREA[3] - 1], ban,
  home: was => was.position.y > 15 && Math.hypot(was.position.x - 25, was.position.z) > 40 ? STEPS : null, start: () => STEPS, before: toYard, onStart: () => { section(false); build(false); fly = null; keys.stop(); }, onStop: () => { if (kept) { camera.position.copy(kept[0]); ctl.target.copy(kept[1]); kept = null; } } });
// ── 보이지 않는 곳은 그리지 않는다. 문이 열려 있어 정문 앞에서는 안이 들여다보인다
const zone = [1, 1]; let shown = null;
function cull(room) {
  const p = camera.position, open = cutOn || rise >= 0, y = -p.z, door = p.y < 9 && (p.x < 1 && p.x > -60 && Math.abs(y) < 14 - p.x * .5 || p.x > -6 && p.x < 17 && Math.abs(y) < 32), see = inReady && (room || open || door); if (G.In.visible !== see) { G.In.visible = see; renderer.shadowMap.needsUpdate = true; } G.InOrgan.visible = see; zone[1] = see && (room || door); life.room.root.visible = zone[1] && !open;
  zone[0] = !(room && p.x > 16); city.B.root && (city.B.root.visible = !(room && p.x > 30)); G.Belfry.visible = G.Bell1.visible = G.Bell2.visible = G.Bell3.visible = !room; if (shown !== room) { shown = room; }
  for (const n of ['Hall', 'Bishop']) G[n].visible = !cutOn; extra.snow.visible = U.uSnow.value > .02 && !room; extra.snow.material.uniforms.uK.value = U.uSnow.value; extra.fl.mesh.visible = true;
}
let last = 0; function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; T += dt; U.uT.value += dt; U.uCat.value = +hero.on; if (playing) { tmin = (tmin + dt / 2) % 1440; hour = fast ? (hour + dt * .28) % 24 : tmin / 60; if (fast) tmin = hour * 60; } step(dt); draw(dt); px.tick(dt); requestAnimationFrame(frame);
}
function step(dt) { model.time(hour); shows(dt); city.update(dt, hour, camera); life.update(dt, hour, camera.position, zone, hero.on ? hero.pos : null); if (hero.on) hero.update(dt); else move(dt); cull(apply(dt)); extra.update(dt, camera, G.In.visible || camera.position.x > 60 && camera.position.y < 14); }
function draw(dt) { if (city.trees.update(dt, camera)) renderer.shadowMap.needsUpdate = true; if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; sh.h = -9; } else if (sunMap) { sunMap = false; model.stainMap(renderer, sun, cutOn || rise >= 0 && rise < 8.4); } comp.render(); }      // 해가 진 뒤에는 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
// 시험용: st=카메라 x,y,h,바라볼 x,y,h,화각 (모델 좌표)
const spec = c => { fly = null; auto = false; camera.position.copy(V(c[0], c[1], c[2])); ctl.target.copy(V(c[3], c[4], c[5])); VIEWS['시험'] = { ...VIEWS['전체'], f: c[6] ?? 60, r: c[7] ?? 80, in: 0 }; view = '시험'; size(); };
const v0 = VIEWS[q.get('v')] ? q.get('v') : '전체'; put(VIEWS[v0], v0, true); if (import.meta.env.VITE_TEST && q.has('spec')) spec(q.get('spec').split(',').map(Number));
U.uT.value = 5; for (let i = 0; i < 40; i++) { city.S.update(.2, camera); city.cars.update(.2, camera); } inReady = !!VIEWS[v0].in; step(.016); apply(9); if (S.power > .02) model.stainMap(renderer, sun);
const later = inReady ? [] : [G.In, G.InOrgan]; warmed = await warm(renderer, scene, camera, comp, { draw: () => draw(.016), later }); const cuts = warmed.rest.then(() => { inReady = true; hero.prepare(); model.slice(true); const w = warm(renderer, scene, camera, comp); model.slice(cutOn || rise >= 0); return w; });      // 자르는 재질은 안이 준비된 뒤에 뒤에서 만든다 step(.016); draw(.016); renderer.getContext().finish(); T = 0;
ready(); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__ss = { hero, style, weather, land, set hour(h) { setClock(h); }, get view() { return view; }, scene, renderer, camera, ctl, model, city, life, extra, comp, beam, px, VIEWS, keys, U, S, solid, foot, spec, go, light, step, draw, section, build, christmas, pickS, swing, sun, clock: setClock, get inReady() { return inReady; }, get T() { return T; }, set T(v) { T = v; }, set hold(v) { playing = !v; }, hill, nav, ss, inside, mass, wallHit, floorAt };
