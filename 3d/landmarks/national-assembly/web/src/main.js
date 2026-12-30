import * as THREE from 'three';
import { smooth } from '../../../../shared/noise.js';
import { S, setHour, phase, elevation } from './day.js';
import { U, HEAD, LAMPS } from './look.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { loadHall } from './building.js';
import * as H from './hall.js';
import { YW, blocked, inWater, roofAt } from './geo.js';
import { buildGround, grounds, lightPools } from './ground.js';
import { buildCity, parcOne } from './city.js';
import { buildCampus } from './campus.js';
import { plantTrees } from './garden.js';
import { River } from './water.js';
import { Traffic } from './traffic.js';
import { Life, fur, outY } from './life.js';
import { makeWeather } from './weather.js';
import { G, pts, walk } from './geo.js';
import { glow, setGlow } from '../../../../shared/glow.js';
import { Character } from '../../../../shared/character/index.js';
import { Mackerel } from '../../../../shared/hero/index.js';
import { AREA, RIM, CELL, LAND, chunks, climb, ban, off, paths, rounds } from './solid.js';

const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 42000);
// ── 하늘: 노을, 해, 달, 별, 흐르는 구름
const sky = skyMesh(skyMaterial(U, HEAD, { moon: '-.62,.42,-.40' })); scene.add(sky); const envLight = skyLight(renderer, scene, sky);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 10초 넘게 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 230, bottom: -230, near: 100, far: 1500 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .25; sun.target.position.set(0, 10, 95); scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.62, .6, .5); scene.add(moon); let shadowH = -9;

const { inside, yard } = await loadHall(scene), rooms = new H.Rooms(scene, inside), far = [];
// ── 둘레: 땅과 강, 도심, 경내 건물, 나무, 차, 사람
const lamps = buildGround(scene); grounds(scene); buildCampus(scene); const own = [...scene.children]; buildCity(scene, far); parcOne(scene); const trees = plantTrees(scene, sun, '봄'), traffic = new Traffic(scene, sun), life = new Life(scene, rooms);
let heads = [];
{ // 큰길과 강변의 가로등 불빛
  const L = lamps.map(p => [...p]); for (const m of G.main) { const w = m.k * 1.6 + 2.4; for (const s of walk(pts(m.p), 34)) { const x = s[0] + s[3] * w, y = s[1] - s[2] * w; if (!inWater(x, y) && Math.hypot(x, y) < 5200) L.push([x, 8.6, -y]); } }
  lightPools(heads = L); const g = glow(L.length, { uniforms: U, head: HEAD, size: 'aR', min: '1.7' }); L.forEach((p, i) => setGlow(g, i, ...p, 1.35, .86, .42, 0, .8)); scene.add(g); far.push(g);
}
const river = new River(scene, [rooms.hall, rooms.chamber, ...far.slice(0, -1), life.out.root, ...yard, traffic.root]);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .9);
const style = new Style({ comp, camera }); let hero;
const ctl = orbit(camera, renderer, { maxDistance: 1500, autoRotate: true, autoRotateSpeed: -.7, rotateSpeed: .6 });
// 시점: 카메라, 바라볼 곳, 최소 거리, 자동 회전 때 좌우로 오가는 각도(라디안, 없으면 한 바퀴), 화각. in: 실내
// '정면'에서 한 바퀴를 돌면 양옆 건물(±30도부터)과 가로수 속을 지나므로 건물의 한가운데에서 ±11도만 오간다
const VIEWS = { '정면': [[-46, 14, 300], [0, 23, 30], 120, .2], '하늘에서': [[-205, 178, 292], [0, 14, 28], 130], '기둥 아래': [[-37.4, 6.9, 58.6], [-6, 21.5, 46], 26, .09, 60], '돔 가까이': [[70, 88, 112], [0, 54, 0], 62], '강변에서': [[120, 34, -960], [6, 40, 0], 170, .3, 25], '해태': [[-8.2, 3.4, 317], [-15.2, 5.2, 301], 8, .45],
  '로텐더홀': [[12.4, 11.8, 12.6], [-9, 17.2, -8.4], 0, .30, 68, 'in'], '본회의장': [[-31.1, 16.6, 4.9], [-52, 13.6, -.9], 0, .22, 70, 'in'] };
let fly = null, view = '정면', az0 = 0, dir = -1;
// 실내는 첫 화면이 나온 뒤에 준비한다. 그 전에(open이 거짓) 실내나 실내가 문으로 들여다보이는 '기둥 아래'로 가려고 하면 서둘러 마치고 간다(goal)
let open = false, goal = null, w = null; const early = () => { open = true; if (goal) go(goal); };
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : (VIEWS[view]?.[4] ?? 36) + (tall ? 18 : 0), after: (w, h, k) => { rooms.mirror.size(w * k, h * k); river.size(w * k, h * k); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * k); }, draw: () => { turn = 2; look(); comp.render(); } });
const inView = () => VIEWS[view][5] && !keys.free;
function go(n, instant) {
  hero?.leave(); goal = null; if ((VIEWS[n][5] || n === '기둥 아래') && !open && !instant) { goal = n; markView(n); w?.rush(); return; }
  const [p, t, md, lim, , room] = VIEWS[n], was = zone(), cut = !instant && (room || was !== 'out'); const start = () => {
    view = n; keys.stop(); size(); fly = flight(camera, ctl.target, new THREE.Vector3(...p), new THREE.Vector3(...t), instant || cut); if (innerWidth < innerHeight && (!lim || n === '정면')) { fly.p1.sub(fly.t1).multiplyScalar(1.45).add(fly.t1); if (lim) fly.p1.y = 30; }      // 세로 화면의 '정면'은 큰길 건너까지 물러나므로 가로수 위로 올린다
    if (room) { fly.t1.sub(fly.p1).normalize().multiplyScalar(.4).add(fly.p1); } az0 = n === '정면' ? 0 : Math.atan2(fly.p1.x - fly.t1.x, fly.p1.z - fly.t1.z); if (instant || cut) { camera.position.copy(fly.p1); ctl.target.copy(fly.t1); fly = null; } }; cut ? cutTo(start) : start(); markView(n);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const spin = toggle('#views', 'ui.spin', true, () => ctl.autoRotate = !ctl.autoRotate);
// 본회의장: 회의가 없을 때, 회의가 열릴 때, 표결할 때
const SHOW = ['빈 때', '회의', '표결']; let show = Math.max(0, SHOW.indexOf(q.get('m') ?? '회의')), vote = q.has('m') ? 1 : 0; const pickShow = (i, move) => { show = i; vote = 0; mark('#show button', b => b.dataset.m === SHOW[i]); if (move && zone() !== 'chamber') go('본회의장'); }; SHOW.forEach((n, i) => btn('#show', 'show.' + n, () => pickShow(i, true)).dataset.m = n); mark('#show button', b => b.dataset.m === SHOW[show]);
const SEAS = { 벚꽃: [1, 0, 0], 여름: [0, 1, 0], 가을: [0, 0, 1] }; let season = SEAS[q.get('s')] ? q.get('s') : '벚꽃';
// 날씨. 겨울 단추가 없으므로 눈이 오면 날씨 모듈이 나무를 지금 계절(leaf)에서 겨울로 옮긴다. 본관 안에서 무지개를 고르면 앞마당으로 나온다
const LEAF = { 벚꽃: '봄', 여름: '여름', 가을: '가을' }, weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, lamps: () => [...heads.map(([x, y, z]) => [x, y, z, 1]), ...LAMPS.map(([x, z]) => [x, 4, z, .8])], trees: () => [trees], leaf: LEAF[season], day: { get: () => hour, set: h => { hour = h; }, elevation }, mirror: () => river, mist: () => zone() === 'out' ? 1 : 0,
  picked: k => { if (k === 'rainbow' && !hero.on && zone() !== 'out') go('정면', true); }, look: () => { if (hero.on || fly || zone() !== 'out') return false; ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; },
  bow: () => { go('정면', true); return { eye: [118.3, 14, 283.8], to: [0, 44, 30], hour: 8.5 }; } });      // 무지개는 아침에 돔을 감싸고 선다
const pickS = n => { season = n; weather.leaf = LEAF[n]; if (weather.leafed.get(trees)) { treeS.set(...SEAS[n]); weather.leafed.delete(trees); } mark('#season button', b => b.dataset.s === n); }; for (const n in SEAS) btn('#season', 'season.' + n, () => pickS(n)).dataset.s = n; pickS(season); U.uSeason.value.set(...SEAS[season]);
const REAL = [.80, 1, .90], COL = { 청록: [.05, .95, .62], 파랑: [.05, .28, 1], 보라: [.55, .14, 1], 분홍: [1, .22, .46], 노랑: [1, .62, .10] }; let color = COL[q.get('c')] ? q.get('c') : null; const tw = U.uTw.value, want = new THREE.Vector3(...REAL); tw.set(...(COL[color] ?? REAL));
colorChips(COL, n => { color = n; markColor(n); if (n && S.lamp < .5) hour = 20.5; }, { auto: 'light.real', autoTitle: 'light.realTip' }); markColor(color);
let hour = q.has('t') ? +q.get('t') : 10.2, playing; timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; }, onHour: h => { hour = h; } });

// 해의 그림자를 그리는 둘레. 고양이로 다닐 때는 고양이를 따라다니며 좁게 그린다
const HALL = sun.target.position.clone(); let shR = 260; function aim(at, r) { const c = sun.shadow.camera; if (r === shR && (r > 200 || at.distanceTo(sun.target.position) < 14)) return; shR = r; sun.target.position.copy(at); sun.target.updateMatrixWorld(); Object.assign(c, { left: -r, right: r, top: r * 230 / 260, bottom: -r * 230 / 260 }); c.updateProjectionMatrix(); sun.shadow.normalBias = r < 200 ? .06 : .25; shadowH = -9; }
const treeS = new THREE.Vector3(1, 0, 0); let meet = show ? 1 : 0;
function apply(dt) {
  setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night, i = U.uIn.value; U.uLate.value = smooth(21.5, 24, hour) + (hour < 6 ? 1 : 0);
  sun.intensity = S.power * .95; aim(hero?.on ? hero.pos : HALL, hero?.on ? 60 : 260); sun.position.copy(S.sun).multiplyScalar(700).add(sun.target.position); moon.intensity = .16 * n * weather.through; if (S.power <= .02) shadowH = -9; else if (Math.abs(hour - shadowH) > .02) { renderer.shadowMap.needsUpdate = true; shadowH = hour; }
  U.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(S.power * .95); U.uSkyC.value.copy(S.zen).multiplyScalar(.55).addScaledVector(S.hor, .45).addScaledVector(U.uSunC.value, .06 * Math.max(0, S.sun.y));
  renderer.toneMappingExposure = (.84 + .26 * n) * (1 - i) + 1.2 * i; bloom.strength = (.05 + .20 * S.lamp) * (1 - i) + .13 * i;
  envLight(hour, .82 * weather.air);   // 반사와 간접광
  const k = 1 - Math.exp(-dt * 3); want.set(...(COL[color] ?? REAL)); tw.lerp(want, k); U.uSeason.value.lerp(want.set(...SEAS[season]), k); const [s0, s1] = [U.uSeason.value, treeS]; if (!weather.leafed.get(trees) && (Math.abs(s0.x - s1.x) + Math.abs(s0.z - s1.z) > .06 || s0.distanceTo(want) < .01 && !s1.equals(want))) { s0.distanceTo(want) < .01 ? s1.copy(want) : s1.copy(s0); trees.setSeason([s1.x, s1.y, s1.z, 0]); }
  meet += ((show ? 1 : 0) - meet) * (dt > 1 ? 1 : 1 - Math.exp(-dt * 1.6)); U.uMeet.value = meet; U.uHouse.value = .30 + .70 * meet; if (show === 2) vote = Math.min(1, vote + dt / 14); rooms.show(show, vote);
  showTime(hour, 'phase.' + phase(hour));
}
// ── 어디에 있는지: 바깥, 현관부터 로텐더홀까지, 본회의장
const inHall = p => p.y < 14.4 && Math.abs(p.x) < 7.6 && Math.abs(p.z) < H.DOOR || Math.max(Math.abs(p.x), Math.abs(p.z)) < 20.2 && p.y > 9 && p.y < 40 || Math.hypot(p.x, p.z) < 28 && p.y > 39 && p.y < 64 || p.y > 9 && p.y < 13.4 && p.x > -31.2 && p.x < -19 && Math.abs(p.z) < 2.6, inChamber = p => p.y > 8 && p.y < 23 && (p.x <= -30.7 || p.y > 13.6) && H.inShell(p.x, p.z);
const zone = (p = camera.position) => inChamber(p) ? 'chamber' : inHall(p) ? 'hall' : 'out';
let last = 0;
// ── 고양이 모드. 멀리서 보고 있었으면 분수 앞에서 본관을 보며 시작하고, 로텐더홀이면 그 자리에서, 본회의장이면 가운데 통로에서 의장석을 보며 시작한다
const HOME = { at: [16, .1, 209], yaw: 1.73, op: -.25 }, SEAT = { at: [-33.5, 10, 0], yaw: Math.PI, op: -.15 };
// 바닥의 높이와 막힌 곳. 실내는 방과 계단, 걸을 수 있는 통로를 따로 본다
const EYE = 1.62, up = p => p.x > H.OX && H.fanR(p.x, p.z) > H.RB - .75 && p.y > 13.9, tier = (x, z) => H.tierY(H.fanR(x, z));
function walkY(x, z) {
  const p = camera.position, w = zone(p); if (w === 'chamber') return EYE + (up({ x, y: p.y, z }) ? tier(x, z) : H.chamberY(H.fanR(x, z)));
  if (w === 'hall' || Math.abs(x) < 7.4 && Math.abs(z) < H.DOOR + .6 && Math.abs(z) > 20 && p.y < 14) return EYE + (Math.abs(z) > 20 ? H.stairY(z) : H.F3);
  return inWater(x, -z) ? YW + 1.2 : EYE + outY(x, z);
}
const rail = (x, z) => Math.abs(z) > 19.9 && Math.abs(z) < 31.4 && [1.667, 5.35].some(r => Math.abs(Math.abs(x) - r) < .22);
function wall(p) {
  const { x, y, z } = p, X = Math.abs(x), Z = Math.abs(z); if (!open && zone(p) !== 'out') { w?.rush(); return true; }
  if (z > 33 && z < 42 && y < 13.2 && X < 7.2) return z > H.DOOR - .15 && z < H.DOOR + .15 ? X > .95 || y > 7.4 : z >= H.DOOR + .15 && z < H.DOOR + 1.3 && Math.abs(X - 1.16) < .18 && y < 7.6;       // 정문: 가운데 문만 열려 있다
  if (z > 0 ? z < H.DOOR && Z > 20 : Z < H.DOOR && Z > 20) if (X < 7.6 && y < 14.4) return X > 7.05 || y > 13.7 || y < H.stairY(z) + .4 || rail(x, z) && y < H.stairY(z) + 2 || z < -H.DOOR + .3;
  if (X < 20.2 && Z < 20.2 && y > 9 && y < 40) { if (z > 19.3 || z < -19.3) if (X < 7 && y < 13.7) return false; if (x < -19.3 && Z < 1.9 && y < 13) return false; if (y < 13.85) return X > 19.45 || Z > 19.45; return X > 13.6 || Z > 13.6 || X + Z > 25.2; }
  if (Math.hypot(x, z) < 27.4 && y >= 40 && y < 66) { const t = Math.sqrt(Math.max(0, 1 - Math.pow((y - 50) / 16, 2))); return y < 41.9 ? X > 13.6 || Z > 13.6 : y > 50 && Math.hypot(x, z) > 26.5 * t; }
  if (x <= -20 && x > -31.2 && Z < 2.6 && y < 13.4) return Z > 1.8 || y > 12.9 || y < 10.3;
  if (H.inShell(x, z)) { if (!H.inShell(x, z, .7)) return !(x > -31.6 && Z < 1.8 && y < 13); const r = H.fanR(x, z), front = x > H.OX; if (y > 21) return true; if (front && r > H.RB - .85 && y > 13.55) return y < tier(x, z) + 1.15 && !(y < 13.6); if (front && r > H.RB - .85 && y > 13.0) return true; if (front && Math.abs(r - H.RB) < .5 && Z > 1.8) return true; if (x < -57.6) return true; if (y < H.chamberY(r) + 1.95 && (rooms.hit(x, z) || x < -52.3 && x > -57 && Z < 6.4 || Math.abs(Math.hypot(x + 52.6, z) - 3.15) < .7 && x > -52.6)) return true; return false; }
  const h = Math.hypot(x, z); return X < 65 && Z < 42 && y < 53 || X < 71 && Z < 58 && y > 33 && y < 53 || h < (y < 63 ? 30.5 : 23) && y < 80 || blocked(x, -z, y - .6) || trees.hit(p) || traffic.cars.hit(p);
}
const keys = moveKeys({ camera, ctl, ground: walkY, solid: wall, box: [-700, 700, -1050, 400, 500], walk: 3.2, max: 120, reach: 140, can: () => !fly, onStart: () => { goal = null; w?.rush(); ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); } });
// 걷다가 바닥이 낮아지면 따라 내려간다. 위로 떠올랐을 때(E)는 그대로 둔다
let foot = false; function walkDown(dt) { const y = camera.position.y; keys.move(dt); if (!keys.free) { foot = false; return; } const p = camera.position, gap = p.y - walkY(p.x, p.z); if (p.y > y + .001 && gap > .02) foot = false; else if (gap < .05) foot = true; if (!foot || gap < .002) return; if (gap > 1.6) { foot = false; return; } const d = Math.min(gap, dt * Math.max(1.2, gap * 9)); p.y -= d; if (wall(p)) p.y += d; else ctl.target.y -= d; }
hero = new Character({ Hero: Mackerel, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: fur, comp, solid: { chunks: () => chunks(scene, own, rooms), cell: CELL, area: RIM, ground: () => LAND, round: rounds(trees, traffic.cars, [life.out, life.hall, life.seated]) }, limit: AREA, ban, cat: { off, paths, climb, fall: -3, low: .7 }, sunless: () => zone() !== 'out',
  start: () => HOME, home: was => zone(was.position) === 'chamber' ? SEAT : was.position.y > 9 && zone(was.position) === 'out' ? HOME : null, onStart: () => { fly = goal = null; keys.stop(); } });
let turn = 0;      // 강물에 비친 모습은 세 장에 한 번만 다시 그린다. 강이 다시 보이기 시작하는 장에서는 꼭 그린다
function look() {
  const z = zone(), p = camera.position, d = ctl.target; U.uIn.value = z === 'out' ? 0 : 1; const fz = d.z - p.z;
  rooms.hall.visible = z === 'hall' || z === 'chamber' && Math.abs(p.z) < 9 || z === 'out' && p.z > 30 && Math.hypot(p.x, p.z - 35) < 170 && open; rooms.chamber.visible = z === 'chamber' || z === 'hall' && p.y < 15; const out = z === 'out' || z === 'hall' && fz > -.45 * p.distanceTo(d); for (const o of outside) o.visible = out;
  const rain = weather.drops?.root; if (rain && rain.visible !== out) { rain.visible = out; weather.lidR = 0; }      // 본관의 지붕을 그리지 않는 동안에는 비와 눈도 그리지 않고, 다시 그리면 가리개를 새로 굽는다
  const m = z === 'hall' && p.y > H.F3; rooms.uM.value = m ? 1 : 0; if (m) { const was = outside.map(o => o.visible), c = rooms.chamber.visible; outside.forEach(o => o.visible = false); rooms.chamber.visible = false; rooms.mirror.aim(camera, H.F3, .02); rooms.mirror.draw(renderer, { hide: rooms.stone.map(s => s[0]), shadow: 'keep' }); outside.forEach((o, i) => o.visible = was[i]); rooms.chamber.visible = c; }
  const back = z === 'out' && p.z < -330 && p.y < 60; for (const m of yard) m.visible = !back; life.out.root.visible = out && !back;
  // 강물에 비친 모습은 강이 보일 만한 곳에서만 다시 그린다
  let wet = false; if (z === 'out') { const l = p.distanceTo(d), dz = (d.z - p.z) / l, dy = (d.y - p.y) / l; wet = (p.z < -330 ? true : (p.z < -140 || p.y > 24) && dz < .8) && dy < .45; }
  if (!wet) turn = 2; else if (!(turn = (turn + 1) % 3)) river.render(renderer, camera);
}
const outside = scene.children.filter(o => o !== rooms.hall && o !== rooms.chamber && !o.isLight && !o.isObject3D === false && o !== sun.target);
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt * (playing ? 1.6 : 1); if (playing) hour = (hour + dt * .4) % 24; apply(dt);
  if (fly) { const k = glide(fly, dt, 2.4, camera, ctl.target), p = camera.position; if (fly.u < 1) { let g = roofAt(p.x, -p.z) + 6; const X = Math.abs(p.x), Z = Math.abs(p.z); if (X < 84 && Z < 64) g = Math.max(g, X < 34 && Z < 34 ? 76 : 48); p.y = Math.max(p.y, g * Math.min(1, 2.6 * Math.sin(Math.PI * k))); } if (fly.u >= 1) fly = null; }
  const lim = VIEWS[view][3]; if (lim) { const a = ctl.getAzimuthalAngle() - az0, d = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(d) > lim) dir = Math.sign(d); } else dir = -1; ctl.autoRotateSpeed = dir * (lim ? .3 : .7);
  const ar = ctl.autoRotate; if (fly || inView()) ctl.autoRotate = ar && !!inView(); if (hero.on) { ctl.autoRotate = ar; hero.update(dt); } else { ctl.enabled = !fly; ctl.minDistance = inView() ? .1 : fly ? .1 : VIEWS[view][2]; ctl.maxDistance = inView() ? .4 : 1500; walkDown(zone() === 'out' ? dt : dt * .62); ctl.update(); ctl.autoRotate = ar; }
  const near = hero.on || zone() !== 'out' ? .12 : .8; if (Math.abs(near - camera.near) > camera.near * .1) { camera.near = near; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); if (trees.update(dt, camera) && S.power > .02) renderer.shadowMap.needsUpdate = true; const z = zone(); if (z !== 'chamber') traffic.update(dt * (playing ? 1.6 : 1), hour, camera); life.update(dt, hour, camera.position, z, show > 0, hero.on ? hero.pos : null); look(); comp.render(); px.tick(dt); requestAnimationFrame(frame);
}
go(VIEWS[q.get('v')] ? q.get('v') : '정면', true); apply(9); if (fly) { camera.position.copy(fly.p1); ctl.target.copy(fly.t1); } open = !!inView() || camera.position.z > 30 && Math.hypot(camera.position.x, camera.position.z - 35) < 170;
// 로텐더홀 바닥에 비친 모습도 첫 화면 뒤에 준비한다
const floor = () => { const was = outside.map(o => o.visible), h = rooms.hall.visible; for (const o of outside) o.visible = false; rooms.hall.visible = true; rooms.mirror.aim(camera, H.F3, .02); rooms.mirror.draw(renderer, { hide: rooms.stone.map(s => s[0]), shadow: 'keep' }); outside.forEach((o, i) => o.visible = was[i]); rooms.hall.visible = h; };
w = await warm(renderer, scene, camera, comp, { draw: () => { turn = 0; look(); river.render(renderer, camera); comp.render(); }, later: open ? [] : [rooms.hall, rooms.chamber], more: [floor] }); w.rest.then(() => { early(); hero.prepare(); });
turn = 2; look(); comp.render(); renderer.getContext().finish();
ready(); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__na = { hero, style, weather, S, keys, U, go, camera, ctl, set hour(h) { hour = h; }, scene, renderer, trees, traffic, life, rooms, river, comp, bloom, px, VIEWS };
