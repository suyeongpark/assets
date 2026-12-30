import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U, HEAD } from './look.js';
import { landY, roofY, underY, G } from './site.js';
import { loadBuilding } from './building.js';
import { buildCity, buildGround, buildGate, buildGlows } from './city.js';
import { Town, near } from './town.js';
import { Roses } from './life.js';
import { makeWeather } from './weather.js';
import { Inside, EYE, light, floorAt, indoors, doorway, past, fur } from './inside.js';
import { AREA, RIM, CELL, chunks, ban, paths, rounds } from './solid.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Mackerel } from '../../../../shared/hero/index.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 1, 16000);
const skyMat = skyMaterial(U, HEAD, { moon: '-.42,.52,.48', stars: '3.' }), sky = skyMesh(skyMat, 9); scene.add(sky);
// 외피에 비치는 하늘: 지평선 가까이에 건물의 어두운 띠를, 아래쪽에 땅빛을 넣어 금속의 반사를 살린다
const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', `c=min(c,vec3(3.2)); float az=atan(d.z,d.x), hs=.075+.16*texture2D(uN,vec2(floor(az*9.)*.137,.3)).r+.05*texture2D(uN,vec2(floor(az*31.)*.093,.7)).g; vec3 bc=(uHor*.30+uCloudCol*.10)*(.55+.6*texture2D(uN,vec2(az*3.,d.y*4.)).b)+vec3(1.,.72,.42)*uCity*.022; c=mix(c,bc,smoothstep(hs+.02,hs-.02,d.y)*.8); vec3 gc=(uHor*.34+uCloudCol*.24)*.75+vec3(1.,.74,.45)*uCity*.022; c=mix(c,gc,smoothstep(.02,-.06,d.y)); gl_FragColor=vec4(c,1.);`);
const envLight = skyLight(renderer, scene, sky, envMat);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.42, .52, .48); scene.add(moon);

buildGround(scene, near); buildCity(scene); buildGate(scene); buildGlows(scene); const { inner, shut } = await loadBuilding(scene);
const town = new Town(scene, sun), bed = scene.add(new THREE.Group()).children.at(-1), roses = new Roses(bed), far = scene.children.filter(o => !o.isLight && o !== sky && o !== sun.target), rooms = new Inside(scene, inner);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .5, .95);
const style = new Style({ comp, camera }); let hero;
const ctl = orbit(camera, renderer, { minDistance: 6, maxDistance: 900, rotateSpeed: .5 });
// 시점: 카메라 [x 동쪽, 높이, y 북쪽], 바라볼 곳, 자동 회전의 폭, 그림자 반경. room: 실내
const along = (a, b, d, e) => { const [p, t] = [rooms.at(a, d), rooms.at(b, e)]; return { p: [p[0], p[1] + EYE + .05, -p[2]], t: [t[0], t[1] + 1.5, -t[2]] }; };
const VIEWS = {
  '전체': { p: [-172, 150, -180], t: [16, 0, 22], sway: 0, r: 260 }, '하늘에서': { p: [-60, 330, -215], t: [22, 0, 30], sway: .5, r: 330 }, '어울림광장': { p: [-14, -6.2, 40], t: [-66, 3, -40], sway: .10, r: 130 }, '캔틸레버 아래': { p: [-108, 6, -42], t: [-50, 12.5, -60], sway: .12, r: 110 },
  '잔디 지붕': { p: [77, 11.2, -39], t: [-22, 17, -44], sway: .10, r: 150 }, '이간수문': { p: [94, 1.2, 176], t: [76, -2.6, 172], sway: .35, r: 90 }, '장미정원': { p: [103.5, -.75, 128.5], t: [91, -2.7, 143], sway: .14, r: 100 }, '거리': { p: [-1, 1.75, 150], t: [-32, 8, 72], sway: .10, r: 190 },
  '로비': { p: [-14.8, -6.35, -10.8], t: [-24, -5.35, -14.9], sway: .25, r: 130, room: true, fov: 66 }, '조형 계단': { p: [-23.6, -6.3, -12.7], t: [-17.4, -4.75, -18.0], tall: [-16.6, -4.6, -16.0], sway: .22, r: 130, room: true, fov: 72 }, '둘레길': { ...along(1.152, 1.292, 2.6, 2.2), sway: .2, r: 130, room: true, fov: 66 }
};
let view = '전체'; const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : (VIEWS[view]?.fov ?? 38) + (tall ? VIEWS[view]?.room ? 14 : 22 : 0), lift: .4, after: (w, h, r) => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); } });
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]); let fly = null, auto = true, T = 0, shadowR = 260, shH = -9; const shC = new THREE.Vector3(1e9, 0, 0);
// 실내는 첫 화면이 나온 뒤에 준비한다. 그 전에(open이 거짓) 들어가려고 하면 서둘러 마치고 간다(goal)
let open = false, goal = null, w = null; const early = () => { open = true; if (goal) go(goal); };
const inView = () => VIEWS[view].room && !keys.free;
function go(n, instant) {
  hero?.leave(); goal = null; if (VIEWS[n].room && !open && !instant) { goal = n; markView(n); w?.rush(); return; }
  const V = VIEWS[n], cut = !instant && (V.room || indoors(camera.position)), start = () => {
    view = n; keys.stop(); size(); shadowR = V.r; const p1 = v3(V.p), t1 = v3(camera.aspect < 1 && V.tall || V.t); if (camera.aspect < 1 && V.r > 200) p1.sub(t1).multiplyScalar(1.22).add(t1); if (V.room) t1.sub(p1).normalize().multiplyScalar(.4).add(p1);
    if (instant || cut) { camera.position.copy(p1); ctl.target.copy(t1); fly = null; } else fly = flight(camera, ctl.target, p1, t1); }; cut ? cutTo(start) : start(); markView(n);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
// 외벽 영상: 무늬와 색. '자동'이면 시각에 따라 바뀐다
const PAT = ['은은하게', '물결', '빛의 비', '오로라', '피는 꽃', '흐르는 선', '조각보'], COL = { 보라: [[.42, .10, 1], [1, .20, .75], [.10, .55, 1]], 바다: [[.02, .22, .95], [.05, .85, .95], [.45, .60, 1]], 노을: [[1, .20, .05], [1, .62, .12], [.75, .08, .42]], 숲: [[.04, .75, .22], [.65, .95, .15], [.03, .55, .60]], 하양: [[1, .90, .74], [.72, .84, 1], [.95, .95, 1]], 무지개: [[1, .10, .16], [.08, .85, .40], [.16, .28, 1]] }, names = Object.keys(COL);
let pat = q.has('p') ? +q.get('p') : null, color = COL[q.get('c')] ? q.get('c') : null, curP = -1, curK = 0; const press = () => { markColor(color); mark('#shows button[data-p]', b => (b.dataset.p === '' ? null : +b.dataset.p) === pat); }, toNight = () => { if (S.lamp < .5) hour = 20.5; };
btn('#shows', 'ui.auto', () => { pat = null; press(); }).dataset.p = ''; PAT.forEach((n, i) => { btn('#shows', 'pattern.' + n, () => { pat = i; press(); toNight(); }).dataset.p = i; }); colorChips(COL, n => { color = n; press(); if (n) toNight(); }, { rgb: c => c[0] }); press();
let hour = q.has('t') ? +q.get('t') : 17.0, playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
// 날씨. 계절 단추가 없으므로 눈이 오면 날씨 모듈이 나무를 겨울로 옮긴다. 배움터 안에서 무지개를 고르면 밖으로 나온다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, dome: [sky.geometry, envMat], town, day: { get: () => hour, set: h => { hour = h; }, elevation }, mist: () => room ? 0 : 1,
  picked: k => { if (k === 'rainbow' && room && !hero.on) go('전체', true); }, look: () => { if (hero.on || fly || room) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; },
  bow: () => { go('전체', true); return { eye: [223.8, 40, 98], to: [16, 34, -22], hour: 8.6 }; } });      // 무지개는 아침에 잔디 지붕 너머의 서쪽 하늘에 선다
// 잔디 지붕은 맑을 때 그림자를 드리우지 않는다. 날씨가 있을 때만 드리워 그 아래의 로비에 비와 눈이 들지 않게 한다. 바깥이 보이지 않는 방에서는 비와 눈을 그리지 않는다
const turf = []; scene.traverse(o => { if (o.isMesh && o.material.name?.startsWith('Grass')) turf.push(o); });
function shelter(out) { const on = weather.v.rain + weather.v.snow + weather.v.cover > 0; if (turf[0].castShadow !== on) { for (const m of turf) m.castShadow = on; weather.lidR = 0; shH = -9; } const rain = weather.drops?.root; if (rain && rain.visible !== out) { rain.visible = out; weather.lidR = 0; } }
let drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);

const w1 = new THREE.Vector3(); let init = true, room = false;
function apply(dt) {
  setHour(hour); weather.update(dt, S); follow(U, S, sun); light(hero.on && room ? 1 : 0, dt); town.lamp = [S.lamp, S.city ?? S.lamp]; const n = S.night; sun.intensity = S.power * 1.0; moon.intensity = .14 * n * weather.through; renderer.toneMappingExposure = room ? 1.0 : 1.0 + .10 * n; bloom.strength = room ? .10 : .03 + .20 * S.lamp; envLight(hour, (.80 + .2 * S.lamp) * weather.air);
  const c = hero.on ? hero.pos : ctl.target, r = hero.on ? 60 : Math.max(shadowR, Math.min(420, camera.position.distanceTo(c) * .8)); if (Math.abs(hour - shH) > .02 || c.distanceTo(shC) > r * .25 || Math.abs(sun.shadow.camera.right - r) > r * .2) { shC.copy(c); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 2200 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0011; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(1000).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  const k = (hour + 6) % 24, ci = COL[color ?? names[Math.floor(k / 1.1) % 6]], pi = pat ?? [1, 3, 4, 2, 5, 6, 0][Math.floor(k / .85) % 7], e = init ? 1 : 1 - Math.exp(-dt * 2); U.uC1.value.lerp(w1.set(...ci[0]), e); U.uC2.value.lerp(w1.set(...ci[1]), e); U.uC3.value.lerp(w1.set(...ci[2]), e);
  if (pi !== curP && U.uPatMix.value >= 1 || init) { U.uPatA.value = init ? pi : curP; U.uPatB.value = curP = pi; U.uPatMix.value = init ? 1 : 0; } U.uPatMix.value = Math.min(1, U.uPatMix.value + dt / 1.6); const sh = curP ? 1 : 0; U.uShow.value += (sh - U.uShow.value) * (init ? 1 : 1 - Math.exp(-dt * 1.6)); if (U.uShow.value < .002) U.uShow.value = 0; init = false; showTime(hour, 'phase.' + phase(hour));
}
// 걸을 수 있는 가장 낮은 높이. 다리 위와 아래, 떠 있는 외피 위와 아래를 카메라가 지금 있는 쪽으로 고른다. 배움터 안과 두 문턱에서는 실내의 바닥을 쓴다
const floor = (x, z, y) => room || doorway(x, -z, y) >= 0 ? floorAt(x, -z, y - EYE, .9) : null;
const ground = (x, z) => { const y = -z, c = camera.position.y, f = floor(x, z, c); if (f !== null) return f + EYE; if (room) return c; const g = Math.max(landY(x, y), -99), top = roofY(x, y); return top > g + .5 && c > top - 1 ? top + 1.6 : g + 1.6; };
const solid = p => { const x = p.x, y = -p.z, f = floor(x, p.z, p.y); if (!open && !room && f !== null) { w?.rush(); return true; } if (f !== null) return p.y > f + 2.95; if (room) return true; const t = roofY(x, y), l = underY(x, y); return t > -8.5 && p.y < t + 1 && p.y > l - 1.2 || town.hit(p); };
const keys = moveKeys({ camera, ctl, ground, solid, box: [-420, 420, -460, 420, 420], walk: 6, max: 110, reach: 200, can: () => !fly, onStart: () => { goal = null; auto = false; spin.setAttribute('aria-pressed', false); } });
// 걷다가 바닥이 낮아지면 따라 내려간다. 위로 떠올랐을 때(E)는 그대로 둔다
let foot = false; function walk(dt) { const y = camera.position.y; keys.move(dt); if (!keys.free) { foot = false; return; } const p = camera.position, gap = p.y - ground(p.x, p.z); if (p.y > y + .001 && gap > .02) foot = false; else if (gap < .05) foot = true; if (!foot || gap < .002) return; if (gap > 1.6) { foot = false; return; } const d = Math.min(gap, dt * Math.max(1.2, gap * 9)); p.y -= d; if (solid(p)) p.y += d; else ctl.target.y -= d; }
function move(dt) {
  if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(70, d * .22)); if (fly.u >= 1) fly = null; }
  const V = VIEWS[view], p = camera.position, inn = inView(); if (!inn) { const g = ground(p.x, p.z); ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, Math.min(g, p.y + .02)); } else ctl.maxPolarAngle = Math.PI - .5; ctl.minDistance = inn ? .1 : V.r < 200 ? 4 : 40; ctl.maxDistance = inn ? .4 : 900; ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * (V.r > 200 ? 1 : Math.cos(T * .16)); ctl.enabled = !fly; walk(room ? dt * .7 : dt); ctl.update(dt); after();
}
function after() {
  const p = camera.position; room = indoors(p); camera.near = room || doorway(p.x, -p.z, p.y) >= 0 ? .12 : Math.max(.25, Math.min(6, (p.y - landY(p.x, -p.z)) * .06)); if (roofY(p.x, -p.z) > p.y - 12) camera.near = Math.min(camera.near, .4); if (hero.on) camera.near = .12; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); if (!room) roses.update(camera);
}
// 안에서는 문이 보일 때만 바깥을, 밖에서는 문 앞에 왔을 때만 안을 그린다
const dir = new THREE.Vector3(), to = new THREE.Vector3(), DOORS = [G.doors[7], G.doors[5]];
function look() {
  const p = camera.position; camera.getWorldDirection(dir); const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)), sees = DOORS.map((d, k) => { to.set(d[0], d[4] + d[6] / 2, -d[1]).sub(p); const l = to.length(); return { l, on: to.angleTo(dir) < half + Math.atan(5 / Math.max(l, .1)) || l < 4 }; });
  const out = !room || p.x < -9 && p.z > 4 && (sees[0].on && sees[0].l < 30 && p.y < 5 || sees[1].on && sees[1].l < 24 && p.y > -4 && p.y < 9), inn = room || open && sees.some((d, k) => d.on && d.l < (k ? 34 : 60) && past(p.x, -p.z, k) > -.4 && Math.abs(p.y - DOORS[k][4] - 2) < 7);
  for (const o of far) o.visible = out; const wide = !room || out && sees[1].on && p.y > -1; for (const k of ['streets', 'cars', 'lampsPark']) if (town[k].root) town[k].root.visible = wide; rooms.root.visible = inn; shut.visible = out && !inn; return { out, inn };
}
// 해가 진 뒤에는 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shH = -9; } comp.render(); }
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다. 휘어진 외피는 타지 않는다
// 건물을 내려다보다가 켜면 남쪽 보도에서 햇빛을 받는 외피를 보고 시작한다. 앞으로 가면 어울림광장으로 이어진다
const HOME = { at: [-6, .5, -140], yaw: -1.9, op: -.25 };
hero = new Character({ Hero: Mackerel, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: fur, comp, solid: { chunks: () => chunks(scene, rooms, town, bed), cell: CELL, area: RIM, round: rounds(town.trees, [town.people, rooms.people]) }, limit: AREA, ban, cat: { paths, climb: () => false, tops: false, fall: -14, low: .7 }, sunless: () => room,
  start: () => HOME, home: was => was.position.y > 60 ? HOME : null, onStart: () => { fly = goal = null; keys.stop(); } });
size(); let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .30) % 24; if (hero.on) { hero.update(dt); after(); } else move(dt); town.people.keep = hero.on ? .92 : 2.6; rooms.people.keep = hero.on ? .92 : 1.9; const v = look(); shelter(v.out); const cat = hero.on ? hero.pos : null; if (v.out && town.update(dt, hour, camera, cat)) renderer.shadowMap.needsUpdate = true; if (v.inn) rooms.update(dt, hour, camera.position, cat); apply(dt); draw(); px.tick(dt); requestAnimationFrame(frame);
}
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); T = U.uT.value = 6; if (import.meta.env.VITE_TEST) { window.__scene = { hero, style, weather, VIEWS, px, S, comp, keys, U, go, set hour(h) { hour = h; }, scene, renderer, camera, ctl, town, rooms, life: town }; if (q.has('cam')) { const a = q.get('cam').split(',').map(Number); camera.position.copy(v3(a)); ctl.target.copy(v3(a.slice(3))); } }
move(.016); town.update(.016, hour, camera); rooms.update(.016, hour, camera.position); apply(.016); open = room; look();
w = await warm(renderer, scene, camera, comp, { later: open ? [] : [rooms.root] }); w.rest.then(() => { early(); hero.prepare(); }); look(); draw(); renderer.getContext().finish();
ready(); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
