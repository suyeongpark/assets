import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { makeWeather } from './weather.js';
import { FACS, X0, Y0, ML, height, wallAt, inGap, VIEWS } from './data.js';
import { U, sky, std, envMat } from './look.js';
import { parts, roofs, buildLamps, buildFar, buildCity, buildTrees } from './land.js';
import { buildModel, solids, showPond, drawPond, mirror } from './model.js';
import { Life } from './life.js';
import { shapes, rounds, floorAt, ban, LIMIT } from './solid.js';
import { walkAt, flyAt, ahead, nearest, buildMap } from './tour.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow } from '../../../../shared/shader.js';
import { smooth } from '../../../../shared/noise.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Batch, weld } from '../../../../shared/batch.js';
import { Style } from '../../../../shared/style.js';
import { Character } from '../../../../shared/character/index.js';
import { Calico } from '../../../../shared/hero/index.js';

// x 동쪽, -z 북쪽, 높이는 해발[m]
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 40000); camera.layers.enable(1); scene.add(sky);   // 1번 층은 용연에 비치지 않는 것들
const envLight = skyLight(renderer, scene, sky, envMat), sun = new THREE.DirectionalLight(0xffffff, 1), moon = new THREE.DirectionalLight(0x8fb0ff, 0); sun.shadow.mapSize.set(4096, 4096); sun.shadow.camera.layers.enable(1); sun.castShadow = true; scene.add(sun, sun.target, moon); moon.position.set(.45, .46, -.62);
buildFar(scene); buildCity(scene); buildTrees(scene); buildLamps(scene); const life = new Life(scene, sun);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .5, .9), ctl = orbit(camera, renderer, { minDistance: 14, maxDistance: 3600, rotateSpeed: .5 }), style = new Style({ comp, camera }); let hero;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : tall ? 60 : 38, after: (w, h, r) => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); }, draw: () => draw() });
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]), w1 = new THREE.Vector3(), w2 = new THREE.Vector3(); let fly = null, view = '전체', V = VIEWS[view], tour = null, auto = true, base = 0, dir = -1, u = 0, yaw = 0, pitch = 0, drag = null, T = 0;
const start = () => { ctl.minDistance = 14; hero?.leave(); keys.stop(); yaw = pitch = 0; tour = null; };
function to(X, instant) { V = X; const p = v3(X.p), t = v3(X.t); if (camera.aspect < 1) p.sub(t).multiplyScalar(X.p[1] > 400 ? 1.05 : 1.2).add(t); const f = () => { camera.position.copy(p); ctl.target.copy(t); fly = null; ctl.enabled = true; ctl.update(); }; base = Math.atan2(p.x - t.x, p.z - t.z); if (instant) f(); else fly = flight(camera, ctl.target, p, t); }
function go(n, instant) {
  const X = VIEWS[n]; start(); view = n; markView(n); if (!X.tour) return to(X, instant);
  const f = () => { V = X; fly = null; tour = X.tour; ctl.enabled = false; u = q.has('s') && instant ? nearest(...FACS.find(f => f.n === q.get('s')).p) : X.tour === 'walk' ? nearest(-304, -787) : nearest(-150, 238); move(0); }; instant ? f() : cutTo(f);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto), noAuto = () => { auto = false; spin.setAttribute('aria-pressed', false); };
// 지도에서 고른 시설로: 앞을 가리는 것이 가장 적은 쪽에서 본다
const roofAt = (x, y) => roofs[Math.max(0, Math.min(1023, Math.floor((y - Y0) / 2.5))) * 1024 + Math.max(0, Math.min(1023, Math.floor((x - X0) / 2.5)))];
const map = buildMap(f => {
  start(); view = f.n; markView(''); const [x, y, z] = f.p, top = z + f.z[1] * .55, D = Math.max(...f.h) * 2.6 + 16; const og = f.n.endsWith('문') && FACS[FACS.indexOf(f) + 1]?.n === '옹성' ? FACS[FACS.indexOf(f) + 1].p : null; let best = null, s0 = 1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, X = x + Math.cos(a) * D, Y = y + Math.sin(a) * D, H = Math.max(height(X, Y) + 2.6, z + 2 + D * .14); let s = Math.abs(H - top) * .15 + 3 * Math.sin(a) - (og ? 9 * (Math.cos(a) * (og[0] - x) + Math.sin(a) * (og[1] - y)) / 14 : 0); for (const e of [-7, 0, 7]) for (const t of [.75, 1, 1.12]) s += Math.max(0, roofAt(x + (X - x) * t - Math.sin(a) * e, y + (Y - y) * t + Math.cos(a) * e) + 1 - H) * 2; for (let t = .35; t <= 1.02; t += .08) { const e = top + (H - top) * t; s += Math.max(0, Math.max(roofAt(x + (X - x) * t, y + (Y - y) * t), height(x + (X - x) * t, y + (Y - y) * t)) + 1.5 - e) * 3; const w = wallAt(x + (X - x) * t, y + (Y - y) * t); if (w && w.z + 1.5 > e) s += 6; } if (s < s0) { s0 = s; best = [X, H, Y]; } }
  if (f.n === '화성행궁') best = [x + 118, z + 46, y - 22];
  to({ p: best, t: [x, top, y], turn: .3, lim: .3 });
});
// 밤 조명 연출과 플라잉수원
const SHOW = { 은은하게: [0, 0], 물결: [1, 0], 미디어아트: [0, 1] }, want = new THREE.Vector2(); let show = SHOW[q.get('show')] ? q.get('show') : '은은하게', hold = false;
const press = () => { mark('#shows button', b => b.dataset.s === show); want.set(...SHOW[show]); }; for (const n in SHOW) btn('#shows', 'pattern.' + n, () => { show = n; press(); if (S.lamp < .5) hour = 20; }).dataset.s = n; press(); U.uShow.value.copy(want);
btn('#lift', 'lift.ride', () => { start(); markView(''); view = '열기구'; cutTo(() => { V = {}; fly = null; tour = 'balloon'; ctl.enabled = false; if (life.balloon.h < 60) life.balloon.t = .17; }); }); toggle('#lift', 'lift.hold', false, () => hold = !hold);
let hour = q.has('t') ? +q.get('t') : 9.6, playing; timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
// 날씨. 무지개를 볼 때는 가까운 곳을 바라보게 해서 고개만 돌린다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, mirror: () => mirror, day: { get: () => hour, set: h => { hour = h; }, elevation },
  bow: () => ({ eye: [304, 77, -261], to: [370, 75, -297] }),      // 방화수류정과 용연 위로 저녁 무지개가 선다
  look: () => { if (hero.on || tour || fly) return false; noAuto(); ctl.minDistance = .1; ctl.target.sub(camera.position).setLength(3).add(camera.position); return true; } });
renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointermove', e => { if (!drag) return; if (tour) { yaw += (e.clientX - drag[0]) * .003; pitch = Math.max(-.8, Math.min(.8, pitch + (e.clientY - drag[1]) * .002)); } drag = [e.clientX, e.clientY]; });

// ── 자유 이동: 성벽 위와 땅을 딛고, 건물과 누각에 막힌다
const HARD = FACS.filter(f => !/옹성|행궁|용연|치$|암문|노대|적대|남수문/.test(f.n)).map(f => ({ ...f, c: Math.cos(f.r), s: Math.sin(f.r) }));
const floor = (x, z) => { const w = wallAt(x, -z), h = height(x, -z) + 1.7; return w && w.out < .4 && w.out > -3.7 && !inGap(w.k, w.s) ? Math.max(h, w.z + 1.6) : h; };
let wasY = 0; const ground = (x, z) => { const r = roofAt(x, -z) + .5; return Math.max(floor(x, z), wasY > r - .05 ? r : 0); };      // 지붕 위에서 내려오면 지붕을 딛는다
const solid = p => { const x = p.x, y = -p.z; if (roofAt(x, y) > p.y - .3) return true; for (const f of HARD) { const dx = x - f.p[0], dy = y - f.p[1]; if (Math.abs(dx) + Math.abs(dy) < 40 && Math.abs(dx * f.c + dy * f.s) < f.h[0] && Math.abs(dy * f.c - dx * f.s) < f.h[1] && p.y < f.p[2] + f.z[1]) return true; } return false; };
const keys = moveKeys({ camera, ctl, ground, solid, box: [X0 + 60, X0 + ML - 60, -(Y0 + ML - 60), -(Y0 + 60), 1200], walk: 5, max: 170, reach: 260, can: () => !fly, onStart: () => { tour = null; ctl.enabled = true; noAuto(); } });
// 고양이 모드. 시점마다 가까운 곳에서 나선다 [x, 높이, z, 방향]. 밤에는 성곽등과 가로등, 올려비추는 등의 빛을 함께 받는다
const START = { '전체': [20, 58.7, -394, 1.72], '팔달문': [226, 53, 838, .4] }, furry = (o, p) => std(o, { ...p, emit: (p.emit ?? '') + 'vec2 lm=lamps(vW); totalEmissiveRadiance+=diffuseColor.rgb*uLamp*(wl(0.)*lm.r*1.2+vec3(1.,.74,.46)*lm.g*1.2+vec3(.10,.10,.13));' });
const work = shapes(); let shape = null; const some = () => { const r = work.next(); if (r.done) shape = r.value; }, hard = () => { while (!shape) some(); return shape; };
hero = new Character({ Hero: Calico, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: furry, comp,
  solid: { meshes: () => hard().walls, roofs: () => hard().tiles, cell: 10, ground: floorAt, round: rounds(life.people) }, limit: LIMIT, ban, cat: { low: .7, climb: () => true },
  start: () => { const [x, y, z, yaw] = START[view] ?? START['전체']; return { at: [x, y, z], yaw }; },
  home: was => { const [x, y, z, yaw] = START['전체']; return was.position.y > 200 ? { at: [x, y, z], yaw, op: -.25 } : null; },      // 멀리서 켜면 성 안쪽에서 장안문을 바라보며 시작한다
  onStart: () => { fly = null; tour = null; keys.stop(); markView(''); } }); life.people.floor = floorAt;
function move(dt) {
  if (hero.on) return hero.update(dt);
  if (tour) {
    let p, t; if (tour === 'balloon') { const b = life.balloon.o.position, a = T * .03 + 2.6; p = [b.x + Math.cos(a) * 2.6, -b.z + Math.sin(a) * 2.6, b.y + 3.3]; t = [p[0] + Math.cos(a) * 60, p[1] + Math.sin(a) * 60, p[2] - 17]; }
    else { const at = tour === 'walk' ? walkAt : flyAt; u = ahead(at, u, dt * (tour === 'walk' ? 7 : 32)); p = at(u); const a = at(ahead(at, u, tour === 'walk' ? 6 : 40) + (tour === 'walk' ? 6 : 24)); if (tour === 'fly') { const k = walkAt(ahead(at, u, 40) + 28); t = a.map((v, i) => v * .35 + k[i] * .65); } else { t = [0, 0, 0]; for (let j = 4; j <= 20; j += 4) at(u + j).forEach((v, i) => t[i] += v / 5); t[2] = p[2] + (t[2] - p[2]) * .6 - .4; } }
    camera.position.set(p[0], p[2], -p[1]); w1.set(t[0], t[2], -t[1]).sub(camera.position).applyAxisAngle(camera.up, yaw); w1.y += pitch * w1.length(); if (!drag) { yaw *= Math.exp(-dt * .5); pitch *= Math.exp(-dt * .5); }
    // 부드럽게 돌아본다
    w1.normalize(); w2.subVectors(ctl.target, camera.position).normalize(); if (dt > 0 && w2.dot(w1) > .3 && !drag) w1.lerpVectors(w2, w1, 1 - Math.exp(-dt * 3.5)).normalize(); ctl.target.copy(camera.position).addScaledVector(w1, 60); camera.lookAt(ctl.target);
  } else {
    if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(260, d * .22)); const p = camera.position; p.y = Math.max(p.y, floor(p.x, p.z)); camera.lookAt(ctl.target); if (fly.u >= 1) { fly = null; ctl.enabled = true; } else ctl.enabled = false; }
    const p = camera.position; if (!fly) { ctl.maxPolarAngle = polarAbove(camera, ctl.target, floor(p.x, p.z)); ctl.autoRotate = auto && !drag && !keys.free; if (V.lim) { let a = ctl.getAzimuthalAngle() - base; a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > V.lim * .7) dir = 1; if (a < -V.lim * .7) dir = -1; } else dir = -1; ctl.autoRotateSpeed = dir * (V.turn ?? .3); keys.move(dt); ctl.update(dt); }
  }
  const p = camera.position; wasY = p.y; const near = Math.max(.25, Math.min(8, (p.y - height(p.x, -p.z)) * .045)); camera.near = tour === 'balloon' ? .3 : near; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
// 화면에서 두 픽셀이 안 되는 조각은 그리지 않는다. 멀리 있는 나무는 가벼운 모양으로 바꾼다. 남은 것은 batch가 재질마다 모아 가까운 것부터 그린다
function sortParts() { for (const { im, c, R, r, lod } of parts) { const d = Math.max(1, camera.position.distanceTo(c) - R); if (lod) { const k = d < 45 ? 0 : d < 420 ? 1 : 2; lod.forEach((m, i) => { m.visible = i === k; }); continue; } im.visible = r / (d * U.uPx.value) > 1.6; } }
const shC = new THREE.Vector3(1e9, 0, 0); let shR = 0, shH = -9;
function apply(dt) {
  setHour(hour); weather.update(dt, S); S.day *= 1 - weather.v.cloud; follow(U, S, sun); U.uDay.value = S.day; sortParts(); showPond(camera); batch.update(camera); const n = S.night;
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const D = hero.on ? 46 : tour ? (tour === 'walk' ? 110 : tour === 'fly' ? 260 : 700) : Math.min(1500, Math.max(60, camera.position.distanceTo(ctl.target) * .95)); w1.copy(ctl.target); if (tour === 'fly') w1.lerp(camera.position, -1); if (keys.free && !hero.on) w1.y = height(w1.x, -w1.z);
  if (Math.abs(D - shR) > shR * .2 || shC.distanceTo(w1) > shR * .22 || Math.abs(hour - shH) > (shR > 400 ? .14 : .06)) { if (Math.abs(D - shR) > shR * .2) shR = D; shC.copy(w1); shH = hour; const c = sun.shadow.camera; c.left = c.bottom = -shR; c.right = c.top = shR; c.near = 100; c.far = 4600; c.updateProjectionMatrix(); sun.shadow.bias = -.0002 - shR * 4e-7; sun.shadow.normalBias = shR * .0009; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(2200).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
  sun.intensity = S.power * (.98 + .12 * S.day); moon.intensity = .30 * n * weather.through; renderer.toneMappingExposure = .95 + n * (.16 + .35 * smooth(120, 500, camera.position.y)); bloom.strength = .04 + .22 * S.lamp; envLight(hour, (.92 + .10 * S.day) * weather.air);
  U.uShow.value.lerp(want, 1 - Math.exp(-dt * 2.5)); camera.getWorldDirection(w2); map(camera.position.x, -camera.position.z, Math.atan2(w2.x, -w2.z), camera.position.y > 330); showTime(hour, 'phase.' + phase(hour));
}
if (import.meta.env.VITE_TEST) window.__scene = { hero, weather, ban, floorAt, shapes, style, keys, walkAt, wallAt, FACS, THREE, renderer, scene, camera, comp, ctl, sun, U, px, parts, life, solids, height, tick, get batch() { return batch; } }; if (import.meta.env.VITE_TEST) window.__hs = { THREE, parts, scene, camera, ctl, life, walkAt, flyAt, renderer, px, at: v => { u = v; ctl.target.copy(camera.position); }, get u() { return u; }, get tour() { return tour; } };
size(); let last = 0;
function tick(dt) { T += dt; U.uT.value += dt; life.fly(dt, T, 1 - S.night, hold); move(dt); apply(dt); U.uCat.value = hero.on ? 1 : 0; life.update(dt, hour, camera, S.lamp, tour === 'walk', hero.on ? hero.pos : null); }
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shH = -9; } comp.render(); }      // 해가 진 뒤에는 나무가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function step(dt) { tick(dt); draw(); }
function frame(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (playing) hour = (hour + dt * .4) % 24; step(dt); px.tick(dt); requestAnimationFrame(frame); }
await buildModel(scene); const batch = new Batch(scene, parts.flatMap(p => p.lod ?? p.im), { cell: 60 }); scene.traverse(o => o.isInstancedMesh && weld(o.geometry)); setHour(hour); life.fly(.01, 0, 1, true); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true);
tick(.016); const { rest } = await warm(renderer, scene, camera, comp, { draw, more: [() => drawPond(renderer, scene, camera)] }); draw(); renderer.getContext().finish(); ready(); rest.then(async () => { while (!shape) { some(); await new Promise(r => setTimeout(r, 12)); } hero.prepare(); }); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
