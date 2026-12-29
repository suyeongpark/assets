import * as THREE from 'three';
import { S, setHour, phase, hourAt } from './day.js';
import { makeRenderer, orbit, makeComposer, cleanPass, fitWindow, skyLight, flight, warm, skipDark, polarAbove } from '../../../../shared/stage.js';
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
import { U, P, textures, folkStd } from './look.js';
import { M, chunks, buildSite, Pieces, lod, floorAt, soil, solid, roomAt, nearRoom, kindAt, front } from './site.js';
import { skyMat, envMat, sky, dome, starPx, turn, buildLand, buildStream, Pond, buildTrees, shadeLand, buildLamps, buildFall } from './land.js';
import { buildCity } from './city.js';
import { buildBansong } from './bansong.js';
import { life, TOUR } from './life.js';
import { Roofing } from './roofing.js';
import { buildFountain } from './fountain.js';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { smooth } from '../../../../shared/noise.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character.js';
import { Mackerel } from '../../../../shared/hero.js';
import { climb, AREA, RIM, CELL, shapes, pieces as parts, ban as keepOut, paths, rounds } from './solid.js';

// 시점: [카메라, 바라볼 곳, 거리 범위, 좌우로 도는 폭(도), 화각, 집 안(0 본관 홀, 1 영빈관 연회장)]
const VIEWS = {
  '본관': [[27, -154, 14.5], [3.4, -8, 27], [60, 420], 9, 40], '하늘에서': [[330, -470, 230], [105, -120, 8], [140, 900], 0, 36], '정문': [[63, -333, 6.6], [44, -258, 9.6], [10, 160], 5, 48], '대정원': [[60, -146, 21], [5, -52, 15], [30, 260], 12, 46], '본관 앞': [[-20, -72, 17.4], [6, -18, 25], [14, 120], 12, 54],
  '청기와': [[56, -66, 44], [8, -14, 37], [16, 140], 14, 40], '현관': [[10, -50, 16.2], [5.4, -22, 20.4], [6, 50], 12, 54], '중앙홀': [[1.2, 10.6, 1.9], [0, -4.6, 3.7], [4, 15], 7, 66, 0], '2층 홀': [[-11.6, -9.4, 8.5], [1.5, 3.4, 7.6], [4, 20], 8, 68, 0],
  '녹지원': [[196, -194, 10.4], [229, -160, 15.4], [16, 120], 12, 48], '상춘재': [[252, -134, 13.8], [262, -106, 18.2], [10, 80], 10, 48], '소정원': [[116.5, -138, 16.4], [97, -120, 11.2], [8, 70], 12, 52], '침류각': [[347, -60, 34], [340, -40, 34.4], [8, 50], 9, 54], '오운정': [[226, 171.5, 0], [236, 180, 0], [5, 40], 10, 52], '석불': [[178.95, 198.1, 0], [178, 202, 0], [2, 20], 8, 38],
  '영빈관': [[-104, -274, 9], [-79, -206, 12.5], [24, 200], 9, 46], '영빈관 연회장': [[-68, -199.6, 12.6], [-90, -194.6, 12.6], [4, 22], 8, 64, 1], '춘추관': [[366, -322, 11.4], [368, -284, 16], [20, 140], 8, 56], '분수대 광장': [[-153, -384, 2.6], [-136, -340, 3.4], [14, 160], 9, 50], '북악산': [[196, -760, 128], [60, 60, 66], [200, 1200], 4, 34]
};
for (const n of ['중앙홀', '2층 홀']) for (const i of [0, 1]) VIEWS[n][i] = front('in_main', ...VIEWS[n][i]);      // 홀의 두 시점은 건물의 제자리 좌표로 적었다
{ const z = id => M.chunks.find(c => c.id === id).at[2], o = z('ouj'), b = z('bud'); VIEWS['오운정'][0][2] = o + 2.0; VIEWS['오운정'][1][2] = o + 2.2; VIEWS['석불'][0][2] = b + 1.95; VIEWS['석불'][1][2] = b + 1.76; }
const BACK = ['하늘에서', '석불'];      // 세로 화면에서도 물러서지 않는 시점
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .5, 26000), D2 = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, tall = () => innerWidth < innerHeight;
await textures; buildSite(scene); const pieces = new Pieces(scene), land = buildLand(scene); buildStream(scene);
sky.renderOrder = 9; scene.add(sky, dome); const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0005; sun.shadow.normalBias = .12; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0xb4c2e6, 0); moon.position.set(-.3, .8, .35); scene.add(moon);
// 시점마다 자동으로 도는 폭까지 눈앞을 막는 나무를 뺀다
const clear = Object.values(VIEWS).filter(v => v[2][1] <= 420 && v[5] === undefined).flatMap(([p, t, , w]) => [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map(k => { const a = k * (w + 1) * D2, x = p[0] - t[0], y = p[1] - t[1]; return [[t[0] + x * Math.cos(a) - y * Math.sin(a), t[1] + x * Math.sin(a) + y * Math.cos(a), p[2]], t]; }));
const TD = +(q.get('td') ?? .3), wood = buildTrees(scene, sun, clear, { detail: TD, shade: 1400, caps: [40, 220, 800, 12000, 80000] }), ban = buildBansong(scene, M.ban), city = buildCity(scene); shadeLand(land, wood.list);
const grass = (x, z) => kindAt(x, -z) === 8, folk = life(scene, sun, city, grass), glows = buildLamps(scene), fall = buildFall(scene), jets = buildFountain(scene), roofing = new Roofing(), pond = new Pond(scene, [city.root, fall, glows, jets]);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .92); comp.insertPass(cleanPass(), 1);
const style = new Style({ comp, camera }); let hero;
const ctl = orbit(camera, renderer, { autoRotate: true, rotateSpeed: .55 });
let near = -1; let view = '본관', hour = q.has('t') ? +q.get('t') : 11.4, playing, season = q.get('s') || '가을', wet = q.get('w') === '1', wetK = 0, ride = null, fly = null, base = 0, dir = 1, inside = -1, bright = 0, shadowAt = null, mist = 0, msg = null;
const fovOf = () => { if (hero?.on) return hero.fov; const f = ride ? 58 : keys?.free ? 54 : VIEWS[view][4]; return tall() ? Math.min(78, f * 1.32) : f; }; let keys;
let ph = 800; const pxUp = () => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / ph; };
const { px, size } = fitWindow({ renderer, comp, camera, fov: () => fovOf(), after: (w, h, k) => { starPx.value = k; ph = h * k; pxUp(); pond.size(w * k * .5, h * k * .5); }, draw: () => draw() });
const say = (t, more, hold = 2600) => { const e = $('#view-name'); e.innerHTML = ''; if (more) { const b = document.createElement('b'), s = document.createElement('span'); b.textContent = t; s.textContent = more; e.append(b, s); } else e.textContent = t; e.style.opacity = 1; clearTimeout(msg); msg = setTimeout(() => { e.style.opacity = 0; }, hold); };
const markTour = () => { mark('#tour button[data-r]', b => b.dataset.r === (ride ? '한 바퀴' : roofing.on ? '기와' : '')); }, stopRide = () => { ride = null; if (roofing.on) { roofing.stop(); shadowAt = null; } markTour(); };
const blocked = v => solid(v.x, -v.z, v.y) || v.y < soil(v.x, -v.z) + .5;
function go(n, instant) {
  const [p, t, [a, b], , , rm] = VIEWS[n]; hero?.leave(); stopRide(); view = n; keys?.stop(); const p1 = P(...p), t1 = P(...t); if (tall() && rm === undefined) for (const k of [1.35, 1.2, 1.1, 1]) { p1.copy(P(...p)).sub(t1).multiplyScalar(k).add(t1); if (k === 1 || !BACK.includes(n) && !blocked(p1)) break; } ctl.minDistance = .5; ctl.maxDistance = 4000;
  const far = p1.distanceTo(camera.position), now = roomAt(camera.position), jump = instant || rm !== undefined || now >= 0 || far > 260 || far > 60 && !['본관', '하늘에서', '북악산', '대정원', '청기와'].includes(n); base = Math.atan2(p1.x - t1.x, p1.z - t1.z); dir = 1; const land_ = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.minDistance = a; ctl.maxDistance = b; ctl.update(); snap(); };
  if (instant) land_(); else if (jump) cutTo(land_); else { const p0 = camera.position.clone(), up = Math.min(26, far * .16) * +(p0.y < 60 || p1.y < 60), at = (k, v) => { v.lerpVectors(p0, p1, k); v.y += up * (1 - (2 * k - 1) ** 2); return v; }; fly = { ...flight(camera, ctl.target, p1, t1), a, b, at, secs: Math.min(2.6, 1.3 + far / 160) }; } markView(n); if (!instant) say(n);
}
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = toggle('#tour', '자동 회전', true, () => ctl.autoRotate = !ctl.autoRotate);
// ── 경내 한 바퀴: 정문에서 춘추관까지 걸으며 설명을 읽는다
const curve = L => { const c = new THREE.CatmullRomCurve3(L.map(p => P(p[0], p[1], p[2])), false, 'centripetal'), n = Math.max(4, Math.round(c.getLength() / 1.2)); return { len: c.getLength(), pts: c.getSpacedPoints(n) }; };
const sampleOf = ({ len, pts }, s, v) => { const x = Math.min(.99999, Math.max(0, s / len)) * (pts.length - 1), i = Math.floor(x); return v.lerpVectors(pts[i], pts[i + 1], x - i); };
const LEGS = TOUR.map(l => ({ ...l, c: curve(l.path) })), startLeg = (i, s = 0) => { ride = { i, s, y: null, hold: 0, said: -1 }; ctl.minDistance = .1; ctl.maxDistance = 9999; markTour(); mark('#views button[data-v]', () => false); drive(0); snap(); };
btn('#tour', '경내 한 바퀴', () => { if (ride) { stopRide(); go(view); return; } hero.leave(); stopRide(); keys.stop(); fly = null; cutTo(() => startLeg(0)); }).dataset.r = '한 바퀴';
btn('#tour', '청기와 얹기', () => { if (roofing.on) { stopRide(); go('청기와'); return; } hero.leave(); stopRide(); cutTo(() => { go('청기와', true); roofing.start(); shadowAt = null; markTour(); say('청기와 얹기', '처마에서 용마루까지 한 줄씩 올린다', 5000); }); }).dataset.r = '기와';
const a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
function drive(dt) {
  const l = LEGS[ride.i], c = l.c, end = c.len - .3; ride.s += 5.2 * (l.slow ?? 1) * dt * Math.min(1, .3 + ride.s / 8) * Math.min(1, Math.max(.15, (end - ride.s) / 7)); if (ride.s >= end) { ride.s = end; ride.hold += dt; if (ride.hold > 1.6 && !ride.next) { ride.next = 1; const n = ride.i + 1, me = ride; cutTo(() => { if (ride !== me) return; if (LEGS[n]) startLeg(n); else { stopRide(); go('하늘에서', true); } }); } }
  if (!ride || LEGS[ride.i] !== l) return;      // 장면이 바로 바뀌었으면 새 도막은 다음 화면부터
  l.notes.forEach(([u, t, m], k) => { if (k > ride.said && ride.s / c.len >= u) { ride.said = k; say(t, m, 6000); } });
  sampleOf(c, ride.s, a3); const h = floorAt(a3.x, -a3.z, a3.y + .8) + 1.65; ride.y = ride.y === null || Math.abs(h - ride.y) > 3 ? h : mix(ride.y, h, 1 - Math.exp(-dt * 6)); a3.y = ride.y; const look = Math.min(9, 3 + c.len * .12); sampleOf(c, Math.min(c.len, ride.s + look), b3); b3.y = mix(b3.y + 1.9, a3.y, .3) + .45; if (c.len - ride.s < look) { sampleOf(c, c.len - 1.5, v0); v0.subVectors(c.pts.at(-1), v0).setY(0).normalize(); b3.copy(c.pts.at(-1)).addScaledVector(v0, look - (c.len - ride.s)); b3.y = a3.y + .5; }
  camera.position.copy(a3); if (dt) ctl.target.lerp(b3, 1 - Math.exp(-dt * 2.2)); else ctl.target.copy(b3);
}
// ── 계절과 때
const SNOW = { 봄: 0, 여름: 0, 가을: 0, 겨울: 1 }, SI = ['봄', '여름', '가을', '겨울'], v0 = new THREE.Vector3();
function setSeason(s) { season = s; mark('#season button', b => b.dataset.s === s); wood.setSeason(s); U.uSea.value.set(...SI.map(n => +(n === s))); U.uSnow.value = SNOW[s]; wood.snow = SNOW[s] * .42; if (SNOW[s] && wet) flipWet(); shadowAt = null; envLight.reset(); }
for (const s of SI) btn('#season', s, () => cutTo(() => setSeason(s))).dataset.s = s;
const setTo = h => { setPlay(false); cutTo(() => { hour = h; shadowAt = null; envLight.reset(); }); };
btn('#colors', '아침', () => setTo(hourAt(season, 9, 1))); btn('#colors', '노을', () => setTo(hourAt(season, 3.2, -1))); btn('#colors', '밤', () => setTo(20.8)); const wb = btn('#colors', '비 온 뒤', () => cutTo(flipWet)); function flipWet() { wet = !wet; wb.setAttribute('aria-pressed', wet); if (wet && SNOW[season]) setSeason('봄'); }
const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; }, onHour: h => { hour = h; } });

// ── 카메라가 땅과 건물 속으로 들어가지 않게 한다
const lowest = (x, z) => floorAt(x, -z, camera.position.y - .5) + 1.1;
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다. 관람 건물의 벽과 지붕은 타고, 담과 문은 타지 않는다
let hard; const forms = () => hard ??= shapes(land);
// 본관을 멀리서 보다가 켜면 대정원의 잔디에서 본관과 북악산을 바라보며 시작한다
const LAWN = { at: [8, 10.15, 140], yaw: 1.61, op: -.2 };
hero = new Character({ Hero: Mackerel, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: folkStd, comp, dim: () => inside >= 0,
  solid: { meshes: () => forms().walls, roofs: () => forms().tiles, chunks: () => parts(pieces), cell: CELL, area: RIM, round: rounds(wood, folk) }, limit: [AREA[0] + 2, AREA[1] - 2, AREA[2] + 2, AREA[3] - 2], ban: keepOut, low: .7, climb, fall: -30,
  home: was => was.position.y > 150 || Math.abs(was.position.x - 8) < 60 && was.position.z > 125 && was.position.z < 320 ? LAWN : null, start: () => LAWN, paths, onStart: () => { stopRide(); if (fly) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } keys.stop(); } });
keys = moveKeys({ camera, ctl, ground: lowest, box: [-1100, 1300, -720, 1700, 460], look: [-700, 900, -520, 1300], walk: 1.6, max: 46, reach: 30, can: () => !fly && !ride, onStart: () => { stopRide(); ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }, solid: v => blocked(v) || inside < 0 && ban.hit(v) });
let zoom = 1; const snap = () => { inside = roomAt(camera.position); camera.fov = fovOf(); camera.updateProjectionMatrix(); pxUp(); zoom = Math.tan(18 * D2) / Math.tan(camera.fov * D2 / 2); cull(true); };
function cull(force) {
  const n = roomAt(camera.position); if (n !== inside || force) { inside = n; const box = n === 1; for (const k in chunks) if (!chunks[k].inn) chunks[k].group.visible = !box || k === 'ybg'; wood.root.visible = ban.root.visible = city.root.visible = !box; force = true; U.uIn.value = n + 1; }
  const cn = n >= 0 ? .1 : ride || keys.free ? .25 : Math.min(3, Math.max(.3, camera.position.distanceTo(ctl.target) * .02)); if (!hero.on && Math.abs(camera.near / cn - 1) > .2) { camera.near = cn; camera.updateProjectionMatrix(); }
  const m = n >= 0 ? n : nearRoom(camera.position); if (m !== near) { near = m; force = true; }
  if (lod(camera.position, zoom, near, roofing.on ? 'main' : '') || force) shadowAt = null; pieces.update(camera, zoom, near, force);
}
// 그림자는 보는 곳을 따라다닌다. 많이 옮겼거나 해가 움직였을 때만 다시 그린다
const cen = new THREE.Vector3(), sm = { h: -9, r: 0, c: new THREE.Vector3(1e9, 0, 0) };
function shade() {
  if (inside === 1) return; const d = ride ? 60 : inside === 0 ? 90 : Math.min(420, Math.max(34, camera.position.distanceTo(ctl.target))), r = Math.pow(1.35, Math.round(Math.log(d * .95) / Math.log(1.35))); cen.copy(ctl.target); if (ride || keys.free) cen.lerpVectors(camera.position, ctl.target, Math.min(1, r * .7 / camera.position.distanceTo(ctl.target)));
  if (shadowAt && Math.abs(hour - sm.h) < (r > 200 ? .08 : .04) && sm.r === r && sm.c.distanceTo(cen) < r * .16) return; shadowAt = 1; sm.h = hour; sm.r = r; sm.c.copy(cen);
  const k = r * 2 / 4096; sun.target.position.set(Math.round(cen.x / k) * k, cen.y, Math.round(cen.z / k) * k); sun.position.copy(S.sun).multiplyScalar(r + 420).add(sun.target.position); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 20, far: r * 2 + 620 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = .05 + r * .0028; renderer.shadowMap.needsUpdate = S.power > .02;
}
function apply(dt) {
  setHour(hour, season); follow(U, S, sun); turn(S.night > .01); U.uLow.value = S.low; U.uSunCol.value.copy(S.col).multiplyScalar(S.power); const n = S.night, e = S.elev, am = hour < 12, dim = Math.max(n, smooth(7, -5, e));      // dim: 해가 지면 눈이 어둠에 익는 만큼 밝힌다
  wetK = dt ? mix(wetK, wet ? 1 : 0, 1 - Math.exp(-dt * 3)) : wet ? 1 : 0; U.uWet.value = wetK; const want = Math.max((am ? smooth(-12, -2, e) * smooth(16, 4, e) : 0) * (season === '겨울' ? .35 : .6), wetK * .62 * (1 - .4 * n)); mist = dt ? mix(mist, want, 1 - Math.exp(-dt * 3)) : want; U.uMist.value = mist;
  sun.intensity = S.power * .92; moon.intensity = .80 * dim; glows.visible = S.lamp > .01 && inside !== 1; U.uDayIn.value.copy(S.hor).lerp(S.zen, .4).multiplyScalar(1.0).addScaledVector(S.col, S.power * .09); fall.visible = season !== '여름' && inside < 0; jets.visible = season !== '겨울' && inside < 0;
  bright = dt ? mix(bright, inside >= 0 ? 1 : 0, 1 - Math.exp(-dt * 5)) : inside >= 0 ? 1 : 0; renderer.toneMappingExposure = mix(1.0 + .70 * dim + .4 * dim * (1 - n), .92, bright); bloom.strength = mix(.05 + .24 * S.lamp, .12, bright); envLight(hour, mix(.95, 1.12, dim), .3);
  showTime(hour, phase(hour));
}
let last = 0, reach = 1; const keep = new THREE.Vector3(), v = new THREE.Vector3();
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shadowAt = null; } if (inside !== 1) pond.paint(renderer, camera); comp.render(); }      // 해가 진 뒤에는 나무가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function frame(now) {
  const raw = Math.min(.25, (now - last) / 1000 || .016), dt = Math.min(.05, raw); last = now; U.uT.value += dt; if (playing) hour = (hour + dt * .30) % 24; apply(dt); U.uCat.value = +hero.on;
  if (hero.on) { hero.update(dt); pxUp(); zoom = Math.tan(18 * D2) / Math.tan(camera.fov * D2 / 2); cull(); shade(); wood.detail = TD; if (wood.update(dt, camera)) renderer.shadowMap.needsUpdate = S.power > .02; folk.update(dt, camera, inside, near, hour, hero.pos); if (inside !== 1) city.update(dt, camera); draw(); px.tick(dt); requestAnimationFrame(frame); return; }
  if (ride) drive(dt); if (fly) { fly.u = Math.min(1, fly.u + raw / fly.secs); const k = fly.u * fly.u * (3 - 2 * fly.u); fly.at(k, camera.position); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (fly.u >= 1) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } }
  const k = roofing.update(dt); if (k >= 0) { if (k < 1 && Math.floor(roofing.t * 3) !== Math.floor((roofing.t - dt) * 3)) { say('청기와 얹기', `${Math.round(k ** 1.02 * roofing.n).toLocaleString('ko')}장`, 2500); if (Math.floor(roofing.t) !== Math.floor(roofing.t - dt)) shadowAt = null; } if (roofing.done) { roofing.stop(); shadowAt = null; markTour(); say('청기와 얹기', '지붕이 다 되었다'); } }
  const f = fovOf(); if (Math.abs(camera.fov - f) > .05) { camera.fov += (f - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); pxUp(); zoom = Math.tan(18 * D2) / Math.tan(camera.fov * D2 / 2); }
  const arc = VIEWS[view][3]; if (arc) { let d = ctl.getAzimuthalAngle() - base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > arc * D2) dir = 1; if (d < -arc * D2) dir = -1; } else dir = -1;
  ctl.autoRotateSpeed = dir * (arc ? .30 : .55); ctl.enabled = !fly && !ride; const ar = ctl.autoRotate; if (fly || ride) ctl.autoRotate = false; keys.move(dt); if (!ride) { ctl.maxPolarAngle = keys.free ? 2.4 : inside >= 0 ? 1.75 : Math.min(2.1, polarAbove(camera, ctl.target, soil(camera.position.x, -camera.position.z) + 1.4)); ctl.update(); } else camera.lookAt(ctl.target); ctl.autoRotate = ar;
  // 바라볼 곳에서 카메라까지 가다가 건물에 막히면 그 앞에 멈춘다
  keep.copy(camera.position); if (!fly && !ride && !keys.free && !q.has('cam') && VIEWS[view][5] === undefined) { let ok = 1; const D = keep.distanceTo(ctl.target); if (blocked(keep)) for (let i = 40; i > 6; i--) { v.lerpVectors(ctl.target, keep, i / 40); if (!blocked(v)) { ok = i / 40; break; } } reach += (ok - reach) * (ok < reach ? .5 : .06); if (reach < .999 && D) camera.position.lerpVectors(ctl.target, keep, reach); }
  cull(); shade(); wood.detail = TD * (!ride && !keys.free && camera.position.distanceTo(ctl.target) > 220 ? .95 : 1); if (wood.update(dt, camera)) renderer.shadowMap.needsUpdate = S.power > .02; folk.update(dt, camera, inside, near, hour); if (inside !== 1) city.update(dt, camera); draw(); camera.position.copy(keep); px.tick(dt); requestAnimationFrame(frame);
}
setSeason(SI.includes(season) ? season : '가을'); wb.setAttribute('aria-pressed', wet); size(); apply(0); const first = VIEWS[q.get('v')] ? q.get('v') : '본관'; if (VIEWS[first][5] !== undefined) go('본관', true); go(first, true);
if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(P(c[0], c[1], c[2])); ctl.target.copy(P(c[3], c[4], c[5])); ctl.autoRotate = false; ctl.minDistance = .2; ctl.maxDistance = 9999; if (c[6]) VIEWS[view][4] = c[6]; snap(); }
if (q.has('r')) { const [n, s] = q.get('r').split(','); startLeg(+n, +s || 0); } if (q.has('roof')) { roofing.start(); roofing.t = +q.get('roof'); }
apply(0); shade(); wood.update(0, camera); folk.update(.001, camera, inside, near, hour); city.update(.001, camera); const { rest } = await warm(renderer, scene, camera, comp, { draw }); draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { hero, style, keys, go, floorAt, soil, shapes: forms, get inside() { return inside; }, set hour(h) { hour = h; }, THREE, renderer, comp, scene, camera, wood, folk, pieces, chunks, U, sun, land, ctl, city, pond, roofing };
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); say('청와대, 북악산 아래의 푸른 기와집'); requestAnimationFrame(frame);
