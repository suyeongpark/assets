import * as THREE from 'three';
import { S, setHour, phase, elevation, hourAt } from './day.js';
import { U, P, std, textures, mats } from './look.js';
import { M, chunks, buildSite, Pieces, lod, floorAt, soil, solid, roomAt, nearRoom } from './site.js';
import { skyMat, envMat, sky, dome, starPx, turn, buildLand, buildWater, buildTrees, shadeLand, buildFlowers, buildLotus, buildLamps } from './land.js';
import { life, WALK } from './life.js';
import { Under } from './under.js';
import { router } from './route.js';
import { makeRenderer, orbit, makeComposer, cleanPass, fitWindow, skyLight, flight, warm, skipDark, polarAbove } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { say } from '../../../../shared/locale.js';
import { follow } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { smooth } from '../../../../shared/noise.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Calico } from '../../../../shared/hero/index.js';
import { AREA, RIM, CELL, shapes, pieces as parts, ban, climber, holy, rounds } from './solid.js';
import { makeWeather } from './weather.js';

// 시점: [카메라, 바라볼 곳, 거리 범위, 좌우로 도는 폭(도), 화각, 집 안(0 대조사전, 1 설법보전)]
const VIEWS = {
  '전체': [[232, 384, 112], [62, 24, 43], [150, 620], 7, 37], '하늘에서': [[210, -40, 250], [40, -10, 56], [120, 520], 0, 38], '어귀': [[122, 600, -44], [84, 505, -40], [20, 130], 8, 46], '일주문': [[145.6, 382.6, -16.2], [163, 352.5, -11.8], [9, 60], 9, 50], '사천왕문': [[187, 268, 9], [168, 229, 17], [12, 70], 5, 46],
  '계곡물': [[146.5, 343, -13.5], [168, 303, -6.5], [8, 60], 8, 52], '오르막길': [[131, 157, 28.5], [92, 131, 36], [10, 70], 8, 52], '대법당': [[106, 92, 49], [48, 64, 56], [24, 100], 12, 44], '설법보전': [[56.5, 52, 64.6], [30, 66, 65.2], [9, 34], 14, 52], '설법보전 안': [[29.4, 64.6, 64.5], [19.4, 65, 65.3], [3, 11], 8, 62, 1],
  '장독대 마당': [[52, -24, 63.5], [24, 6, 63], [10, 46], 12, 52], '지붕 숲': [[-3, -139, 119], [30, -14, 64], [40, 260], 7, 44], '대조사전': [[-56, -211, 119.6], [-106, -231, 125.4], [16, 80], 10, 44], '대조사전 안': [[-101.6, -229, 119.9], [-109.6, -232.4, 121.9], [3.4, 9.4], 7, 62, 0], '내려다보기': [[-60, -214, 131], [40, -20, 60], [60, 300], 4, 40]
};
const BACK = ['하늘에서', '대법당', '사천왕문'];      // 세로 화면에서도 물러서지 않는 시점
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .5, 26000), D2 = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, tall = () => innerWidth < innerHeight;
await textures; buildSite(scene); const pieces = new Pieces(scene); const land = buildLand(scene); buildWater(scene);
sky.renderOrder = 9; scene.add(sky, dome); const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0005; sun.shadow.normalBias = .12; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.3, .8, -.35); scene.add(moon);
// 시점마다 자동으로 도는 폭까지 눈앞을 막는 나무를 뺀다
const clear = Object.values(VIEWS).filter(v => v[2][1] <= 300).flatMap(([p, t, , w]) => [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map(k => { const a = k * (w + 1) * D2, x = p[0] - t[0], y = p[1] - t[1]; return [[t[0] + x * Math.cos(a) - y * Math.sin(a), t[1] + x * Math.sin(a) + y * Math.cos(a), p[2]], t]; }));
const TD = +(q.get('td') ?? .3), wood = buildTrees(scene, sun, clear, { detail: TD, shade: 1400, caps: [40, 220, 800, 14000, 80000], receive: q.get('rc') !== '0' }), flowers = (shadeLand(land, wood.list), buildFlowers(scene)), lotus = buildLotus(scene), folk = life(scene, sun), glows = buildLamps(scene), under = new Under(scene);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .92); comp.insertPass(cleanPass(), 1);
const style = new Style({ comp, camera }); let hero;
const ctl = orbit(camera, renderer, { autoRotate: true, rotateSpeed: .55 });
let near = -1, route; let view = '전체', hour = q.has('t') ? +q.get('t') : 9.6, playing, season = q.get('s') || '여름', fest = q.get('l') === '1', ride = null, fly = null, base = 0, dir = 1, inside = -1, bright = 0, shadowAt = null, mist = 0, msg = null;
const fovOf = () => { if (hero?.on) return hero.fov; const f = ride ? 56 : keys?.free ? 52 : VIEWS[view][4]; return tall() ? Math.min(74, f * 1.32) : f; }; let keys;
let ph = 800; const pxUp = () => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / ph; };
const { px, size } = fitWindow({ renderer, comp, camera, fov: () => fovOf(), after: (w, h, k) => { starPx.value = k; ph = h * k; pxUp(); }, draw: () => draw() });
const caption = key => { const e = $('#view-name'); say(e, key); e.style.opacity = 1; clearTimeout(msg); msg = setTimeout(() => { e.style.opacity = 0; }, 2600); };
const stopRide = () => { if (ride) { ride = null; markRide(); } };
function go(n, instant) {
  const [p, t, [a, b], , , rm] = VIEWS[n]; hero?.leave(); stopRide(); view = n; keys?.stop(); const p1 = P(...p), t1 = P(...t); if (tall() && rm === undefined) for (const k of [1.22, 1.12, 1]) { p1.copy(P(...p)).sub(t1).multiplyScalar(k).add(t1); if (k === 1 || !BACK.includes(n) && !blocked(p1)) break; } ctl.minDistance = .5; ctl.maxDistance = 4000;
  const far = p1.distanceTo(camera.position), now = roomAt(camera.position), jump = instant || rm !== undefined || now >= 0 || far > 420; base = Math.atan2(p1.x - t1.x, p1.z - t1.z); dir = 1; const land_ = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.minDistance = a; ctl.maxDistance = b; ctl.update(); snap(); };
  const way = jump ? null : (route ??= router(wood.list, w => solid(w.x, -w.z, w.y)))(camera.position.clone(), p1); if (instant) land_(); else if (!way) cutTo(land_); else fly = { ...flight(camera, ctl.target, p1, t1), a, b, ...way }; markView(n);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const spin = toggle('#tour', 'ui.spin', true, () => ctl.autoRotate = !ctl.autoRotate);
// ── 길: 어귀에서 대조사전까지 걸어 오르기, 골짜기 위를 날기
const curve = (L, up, st = 3) => { const c = new THREE.CatmullRomCurve3(L.map(p => P(p[0], p[1], p[2] + up)), false, 'centripetal'), n = Math.round(c.getLength() / st); return { len: c.getLength(), pts: c.getSpacedPoints(n) }; };
const sampleOf = ({ len, pts }, s, v) => { const x = Math.min(.99999, Math.max(0, s / len)) * (pts.length - 1), i = Math.floor(x); return v.lerpVectors(pts[i], pts[i + 1], x - i); };
const walkway = curve(WALK, 0, 1.5), air = curve([[150, 700, 6], [122, 600, -4], [104, 500, 2], [110, 420, 14], [150, 366, 22], [196, 300, 36], [176, 214, 54], [128, 140, 66], [92, 76, 84], [66, 16, 92], [44, -50, 100], [16, -120, 124], [-30, -190, 146], [-62, -218, 156], [-76, -262, 162], [-116, -278, 167], [-142, -240, 171], [-108, -196, 163], [-62, -196, 142]], 0, 3), airLook = curve([[110, 540, -46], [90, 470, -46], [110, 400, -30], [160, 340, -10], [186, 280, 6], [160, 200, 22], [110, 130, 36], [70, 60, 56], [40, 0, 62], [20, -60, 70], [-20, -120, 96], [-60, -180, 116], [-104, -230, 122], [-107, -231, 122], [-107, -231, 124], [-107, -231, 125], [-107, -231, 124], [-60, -150, 100], [40, 0, 60]], 0, 3);
const RIDES = { '걸어 오르기': [walkway, 4.6], '골짜기 날기': [air, 17] }, markRide = () => mark('#tour button[data-r]', b => ride?.n === b.dataset.r);
for (const n in RIDES) btn('#tour', 'ride.' + n, () => { if (ride?.n === n) { stopRide(); go(view); return; } hero.leave(); keys.stop(); fly = null; cutTo(() => { ride = { n, s: 0, y: null, hold: 0 }; ctl.minDistance = .1; ctl.maxDistance = 9999; markRide(); mark('#views button[data-v]', () => false); drive(0); snap(); }); }).dataset.r = n;
const a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
function drive(dt) {
  const [c, sp] = RIDES[ride.n], end = c.len - (ride.n === '걸어 오르기' ? .5 : 1); ride.s += sp * dt * Math.min(1, .25 + ride.s / 14) * Math.min(1, Math.max(.12, (end - ride.s) / 12)); if (ride.s >= end) { ride.s = end; ride.hold += dt; if (ride.hold > 6) { const n = ride.n; ride = null; markRide(); cutTo(() => go(n === '걸어 오르기' ? '대조사전 안' : '대조사전', true)); return; } }
  sampleOf(c, ride.s, a3);
  if (ride.n === '걸어 오르기') { const h = floorAt(a3.x, -a3.z, a3.y + .8) + 1.75; ride.y = ride.y === null ? h : mix(ride.y, h, 1 - Math.exp(-dt * 5)); a3.y = ride.y; sampleOf(c, Math.min(c.len, ride.s + 13), b3); b3.y = mix(b3.y + 1.9, a3.y, .25) + .5; if (c.len - ride.s < 13) b3.addScaledVector(b3.clone().sub(a3).setY(0).normalize(), 6); }
  else { const u = ride.s / c.len; sampleOf(airLook, u * airLook.len, b3); a3.y = Math.max(a3.y, soil(a3.x, -a3.z) + 9); }
  camera.position.copy(a3); if (dt) ctl.target.lerp(b3, 1 - Math.exp(-dt * 1.7)); else ctl.target.copy(b3);
}
// ── 계절과 때
const SNOW = { 봄: 0, 여름: 0, 가을: 0, 겨울: 1 }, SI = ['봄', '여름', '가을', '겨울'];
function setSeason(s) { season = s; mark('#season button', b => b.dataset.s === s); wood.setSeason(s); weather.leaf = s; weather.leafed.delete(wood); U.uSea.value.set(...SI.map(n => +(n === s))); U.uSnow.value = SNOW[s]; wood.snow = SNOW[s] * .42; flowers.visible = s !== '겨울'; shadowAt = null; envLight.reset(); }
for (const s of SI) btn('#season', 'season.' + s, () => { if (s !== '겨울') weather.leave('snow'); cutTo(() => setSeason(s)); }).dataset.s = s;
const setTo = h => { setPlay(false); cutTo(() => { hour = h; shadowAt = null; envLight.reset(); }); };
const pressFest = () => fb.setAttribute('aria-pressed', fest); btn('#colors', 'when.mist', () => setTo(hourAt(season, 5, 1))); btn('#colors', 'when.service', () => setTo(hourAt(season, -3.2, -1))); btn('#colors', 'when.night', () => setTo(21.5)); const fb = btn('#colors', 'when.lotus', () => { fest = !fest; pressFest(); shadowAt = null; if (fest && S.lamp < .5) setTo(20.6); });
const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
// 날씨. 눈을 고르면 겨울이 되고, 겨울의 눈은 날씨의 눈으로 바뀐다. 무지개를 볼 때는 가까운 곳을 바라보게 해서 고개만 돌린다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, trees: () => [wood], leaf: season, base: () => soil(ctl.target.x, -ctl.target.z), season: { get: () => season, set: s => cutTo(() => setSeason(s)) }, day: { get: () => hour, set: h => { hour = h; }, elevation: h => elevation(h, season) },
  // 대법당 뒤의 산 위로 아침 무지개가 선다. 철마다 해가 뜨는 쪽이 달라 서는 자리도 다르다
  bow: () => { go('대법당', true); ctl.maxPolarAngle = 2.1; const k = SI.indexOf(season), cold = k > 1; return { eye: cold ? [118, 85, -21] : [128, 66, k ? -86 : -72], to: cold ? [48, 91, k > 2 ? -84 : -62] : [48, 81, -77], hour: [7.4, 6.9, 8.7, 9.9][k] }; },
  look: () => { if (hero.on || ride || fly || inside >= 0) return false; ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); ctl.minDistance = .1; ctl.target.sub(camera.position).setLength(3).add(camera.position); return true; } });

// ── 카메라가 땅과 건물 속으로 들어가지 않게 한다
const lowest = (x, z) => floorAt(x, -z, camera.position.y - .5) + 1.1;
const blocked = v => solid(v.x, -v.z, v.y) || v.y < soil(v.x, -v.z) + .5;
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다
let hard; const forms = () => hard ??= shapes(land);
// 멀리서 켜면 사천왕문을 바라보는 오르막길에서 시작한다
const ROAD = { at: [185.9, -2.3, -301.2], yaw: -1.68, op: -.35 };
hero = new Character({ Hero: Calico, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: (a, b) => std(a, { ...b, snow: false }), comp, cat: { dim: () => inside >= 0, low: .7, climb: climber(pieces), off: (x, y, z) => holy(x, z), fall: -90, paths: () => [WALK.filter(([x, y, h]) => roomAt(a3.set(x, h + 1, -y)) < 0).map(([x, y, h]) => [x, h, -y])] },
  solid: { meshes: () => forms().walls, roofs: () => forms().tiles, chunks: () => parts(pieces), cell: CELL, area: RIM, round: rounds(wood, folk) }, limit: [AREA[0] + 2, AREA[1] - 2, AREA[2] + 2, AREA[3] - 2], ban,
  home: was => was.position.y > 240 || was.position.y > 90 && was.position.z < -300 ? ROAD : null, start: () => ROAD, onStart: () => { stopRide(); if (fly) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } keys.stop(); } });
keys = moveKeys({ camera, ctl, ground: lowest, box: [-700, 760, -900, 760, 420], look: [-300, 380, -700, 420], walk: 1.6, max: 46, reach: 30, can: () => !fly && !ride, onStart: () => { stopRide(); ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }, solid: blocked });
let zoom = 1; const snap = () => { inside = roomAt(camera.position); camera.fov = fovOf(); camera.updateProjectionMatrix(); pxUp(); zoom = Math.tan(18 * D2) / Math.tan(camera.fov * D2 / 2); cull(true); };
function cull(force) {
  const n = roomAt(camera.position); if (n !== inside || force) { inside = n; for (const k in chunks) { const c = chunks[k]; if (!c.inn) c.group.visible = n < 0 || c.at.distanceTo(camera.position) < 150; } wood.root.visible = true; force = true; U.uIn.value = n >= 0 ? 1 : 0; }
  const cn = n >= 0 ? .1 : ride || keys.free ? .25 : Math.min(3, Math.max(.3, camera.position.distanceTo(ctl.target) * .02)); if (!hero.on && Math.abs(camera.near / cn - 1) > .2) { camera.near = cn; camera.updateProjectionMatrix(); }
  const m = n >= 0 ? n : nearRoom(camera.position); if (m !== near) { near = m; force = true; }
  if (lod(camera.position, zoom, near) || force) shadowAt = null; pieces.update(camera, zoom, inside, near, force);
}
// 그림자는 보는 곳을 따라다닌다. 많이 옮겼거나 해가 움직였을 때만 다시 그린다
const cen = new THREE.Vector3(), sm = { h: -9, r: 0, c: new THREE.Vector3(1e9, 0, 0) };
function shade() {
  if (inside >= 0) return; const d = ride ? 60 : Math.min(420, Math.max(34, camera.position.distanceTo(ctl.target))), r = Math.pow(1.35, Math.round(Math.log(d * .95) / Math.log(1.35))); cen.copy(ctl.target); if (ride || keys.free) cen.lerpVectors(camera.position, ctl.target, Math.min(1, r * .7 / camera.position.distanceTo(ctl.target)));
  if (shadowAt && Math.abs(hour - sm.h) < (r > 200 ? .08 : .04) && sm.r === r && sm.c.distanceTo(cen) < r * .16) return; shadowAt = 1; sm.h = hour; sm.r = r; sm.c.copy(cen);
  const k = r * 2 / 4096; sun.target.position.set(Math.round(cen.x / k) * k, cen.y, Math.round(cen.z / k) * k); sun.position.copy(S.sun).multiplyScalar(r + 420).add(sun.target.position); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 20, far: r * 2 + 620 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = .05 + r * .0028; renderer.shadowMap.needsUpdate = S.power > .02;
}
function apply(dt) {
  setHour(hour, season); weather.update(dt, S); follow(U, S, sun); const wx = weather.v; turn(S.night > .01 && wx.cloud < .6);
  if (weather.live) { const old = weather.name === 'snow' && weather.back !== '겨울' ? 0 : SNOW[season] * (1 - Math.max(wx.wet, wx.cover)); U.uSnow.value = old; wood.snow = Math.max(old * .42, wx.cover * .9); } else U.uSnow.value = SNOW[season], wood.snow = SNOW[season] * .42;      // 겨울에 이미 쌓인 눈과 날씨의 눈이 겹치지 않게 바꾼다
  U.uLow.value = S.low; U.uSunCol.value.copy(S.col).multiplyScalar(S.power); const n = S.night, e = S.elev, am = hour < 12, dim = Math.max(n, smooth(7, -5, e));      // dim: 해가 지면 눈이 어둠에 익는 만큼 밝힌다
  const want = (am ? smooth(-12, -2, e) * smooth(17, 4, e) : smooth(-16, -4, e) * smooth(4, -2, e) * .13) * (season === '겨울' ? .55 : 1) * (1 - .7 * wx.fog); mist = dt ? mix(mist, want, 1 - Math.exp(-dt * 3)) : want; U.uMist.value = mist;
  sun.intensity = S.power * .92; moon.intensity = 1.15 * dim * weather.through; U.uFest.value = fest ? 1 : 0; lotus.visible = fest && inside < 0; glows.visible = S.lamp > .01 && inside < 0; U.uDayIn.value.copy(S.hor).lerp(S.zen, .4).multiplyScalar(1.1).addScaledVector(S.col, S.power * .09);
  bright = dt ? mix(bright, inside >= 0 ? 1 : 0, 1 - Math.exp(-dt * 5)) : inside >= 0 ? 1 : 0; renderer.toneMappingExposure = mix(1.0 + .75 * dim + .4 * dim * (1 - n), .92, bright); bloom.strength = mix(.05 + .26 * S.lamp, .14, bright); envLight(hour, mix(.95, 1.5, dim) * weather.air, .3);
  showTime(hour, 'phase.' + phase(hour));
}
let last = 0, reach = 1; const keep = new THREE.Vector3(), v = new THREE.Vector3();
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shadowAt = null; } comp.render(); }      // 해가 진 뒤에는 나무가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt; if (playing) hour = (hour + dt * .30) % 24; apply(dt);
  if (hero.on) { hero.update(dt); pxUp(); zoom = Math.tan(18 * D2) / Math.tan(camera.fov * D2 / 2); cull(); shade(); wood.detail = TD; if (wood.update(dt, camera)) renderer.shadowMap.needsUpdate = S.power > .02; folk.update(dt, camera, inside, near, hour, hero.pos); under.update(camera, inside); draw(); px.tick(dt); requestAnimationFrame(frame); return; }
  if (ride) drive(dt); if (fly) { fly.u = Math.min(1, fly.u + dt / fly.secs); const k = fly.u * fly.u * (3 - 2 * fly.u); fly.at(k, camera.position); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (fly.u >= 1) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } }
  const f = fovOf(); if (Math.abs(camera.fov - f) > .05) { camera.fov += (f - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); pxUp(); zoom = Math.tan(18 * D2) / Math.tan(camera.fov * D2 / 2); }
  const arc = VIEWS[view][3]; if (arc) { let d = ctl.getAzimuthalAngle() - base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > arc * D2) dir = 1; if (d < -arc * D2) dir = -1; } else dir = -1;
  ctl.autoRotateSpeed = dir * (arc ? .30 : .55); ctl.enabled = !fly && !ride; const ar = ctl.autoRotate; if (fly || ride) ctl.autoRotate = false; keys.move(dt); if (!ride) { ctl.maxPolarAngle = keys.free ? 2.4 : inside >= 0 ? 1.75 : Math.min(2.1, polarAbove(camera, ctl.target, soil(camera.position.x, -camera.position.z) + 1.4)); ctl.update(); } else camera.lookAt(ctl.target); ctl.autoRotate = ar;
  // 바라볼 곳에서 카메라까지 가다가 건물에 막히면 그 앞에 멈춘다
  keep.copy(camera.position); if (!fly && !ride && !keys.free && !q.has('cam') && VIEWS[view][5] === undefined) { let ok = 1; const D = keep.distanceTo(ctl.target); if (blocked(keep)) for (let i = 40; i > 6; i--) { v.lerpVectors(ctl.target, keep, i / 40); if (!blocked(v)) { ok = i / 40; break; } } reach += (ok - reach) * (ok < reach ? .5 : .06); if (reach < .999 && D) camera.position.lerpVectors(ctl.target, keep, reach); }
  cull(); shade(); wood.detail = TD * (!ride && !keys.free && camera.position.distanceTo(ctl.target) > 220 ? .95 : 1); if (wood.update(dt, camera)) renderer.shadowMap.needsUpdate = S.power > .02; folk.update(dt, camera, inside, near, hour); under.update(camera, inside); draw(); camera.position.copy(keep); px.tick(dt); requestAnimationFrame(frame);
}
if (!SI.includes(season)) season = '여름'; setSeason(season); pressFest(); size(); apply(0); const first = VIEWS[q.get('v')] ? q.get('v') : '전체'; if (VIEWS[first][5] !== undefined) go('전체', true); go(first, true);
if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(P(c[0], c[1], c[2])); ctl.target.copy(P(c[3], c[4], c[5])); ctl.autoRotate = false; ctl.minDistance = .2; ctl.maxDistance = 9999; if (c[6]) VIEWS[view][4] = c[6]; snap(); }
if (q.has('r')) { const [n, s] = q.get('r').split(','); ride = { n: Object.keys(RIDES)[+n], s: +s || 0, y: null, hold: 0 }; markRide(); drive(0); snap(); }
apply(0); shade(); wood.update(0, camera); folk.update(.001, camera, inside, near, hour); under.update(camera, inside); const { rest } = await warm(renderer, scene, camera, comp, { draw }); draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { hero, weather, px, WALK, floorAt, soil, go, keys, style, shapes: forms, get inside() { return inside; }, THREE, renderer, comp, scene, camera, wood, folk, pieces, chunks, U, sun, lotus, flowers, land, ctl };
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); caption('page.title'); requestAnimationFrame(frame);
