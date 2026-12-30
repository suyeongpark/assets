import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U, HEAD, std } from './look.js';
import { height, floor, inPoly, PODIUM, SITE } from './geo.js';
import { buildLand, buildRoads, lightPools, surface } from './land.js';
import { buildNear, buildFar, roofAt } from './city.js';
import { buildForest } from './forest.js';
import { loadTower } from './tower.js';
import { buildRoom, roomFloor, roomSolid, Z as DECK } from './room.js';
import { Life } from './life.js';
import { Drive, LOOP } from './drive.js';
import { Folk } from './folk.js';
import { makeWeather } from './weather.js';
import { makeRenderer, orbit, makeComposer, cleanPass, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { glow, setGlow } from '../../../../shared/glow.js';
import { Mirror } from '../../../../shared/mirror.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character, giveWay } from '../../../../shared/character/index.js';
import { Kestrel } from '../../../../shared/hero/index.js';
import { LIMIT, ground as soil, chunks, rounds, wires, perches } from './solid.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 42000); document.body.classList.add('compact');
const skyMat = skyMaterial(U, HEAD, { moon: '-.52,.50,.42', below: 'c=mix(c,uHor*.80,smoothstep(0.,-.03,d.y));' }), sky = skyMesh(skyMat); scene.add(sky);
// 반사와 간접광용 하늘: 지평선 아래는 숲과 도시의 빛깔
const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'if(d.y<0.) c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.40,.42,.36),smoothstep(0.,-.2,d.y)); gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.52, .5, .42); scene.add(moon);

// ── 장면
const SEA = { 봄: [1, 0, 0], 여름: [0, 0, 0], 가을: [0, 1, 0] }; let season = SEA[q.get('s')] ? q.get('s') : '여름'; const sea = new THREE.Vector3(...SEA[season]); U.uSea.value.copy(sea);
const city = new THREE.Group(), summit = new THREE.Group(); scene.add(city, summit); buildLand(scene); buildRoads(city); buildNear(city); buildFar(city);
const { g: model, deck, hide, cabins, lamps, locks } = await loadTower(summit), life = new Life(summit, cabins), forest = buildForest(scene, sun, lamps.filter(p => Math.hypot(p[0], p[2]) < 170).map(p => [p[0], -p[2], 2.6]), import.meta.env.VITE_TEST && q.has('detail') ? { detail: +q.get('detail') } : {}), room = buildRoom(scene, deck, hide), folk = new Folk(scene), drive = new Drive(city, summit, sun), posts = []; let pole;
{ // 가로등: 광장과 데크의 등은 모델에서, 순환로는 28m마다 하나씩
  const L = lamps.map(([x, y, z]) => [x, y, z, .34, 1]), P = []; for (let s = 14; s < LOOP.L - 8; s += 28) { const [x, y, , a] = LOOP.at(s), X = x - Math.sin(a) * 4.2, Y = y + Math.cos(a) * 4.2, z = height(X, Y); P.push([X, Y, z, a]); L.push([X + Math.sin(a) * 1.1, z + 5.35, -(Y - Math.cos(a) * 1.1), .42, 1.5]); }
  const o = new THREE.Object3D(); pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .09, 5.6, 6).translate(0, 2.7, 0), std({ color: 0x2c3230, roughness: .6 }, { thin: .06 }), P.length * 2); P.forEach(([x, y, z, a], i) => { o.position.set(x, z, -y); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); pole.setMatrixAt(i * 2, o.matrix); o.position.set(x, z + 5.45, -y); o.rotation.set(0, a - Math.PI / 2, 0); o.rotateZ(-Math.PI / 2); o.scale.set(.8, .24, .8); o.updateMatrix(); pole.setMatrixAt(i * 2 + 1, o.matrix); posts.push([x, z + 5.53, -y]); }); summit.add(pole);
  const g = glow(L.length, { uniforms: U, head: 'uniform float uPx,uLamp;' }); L.forEach(([x, y, z, r, k], i) => setGlow(g, i, x, y, z, 1.15 * k, .82 * k, .50 * k, 0, r)); scene.add(g); lightPools(L.map(([x, y, z, , k]) => [x, -z, k > 1 ? 15 : 11, k > 1 ? .55 : .42]));
}

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .9), ctl = orbit(camera, renderer, { minDistance: 48, maxDistance: 1500, rotateSpeed: .6, autoRotateSpeed: -.9 }); comp.insertPass(cleanPass(), 1);
const style = new Style({ comp, camera });
const mirror = new Mirror(scene, [city]); U.uM.value = mirror.uniforms.uM.value; U.uTM.value = mirror.uniforms.uTM.value;
const floorM = deck.children.find(m => m.material?.name === 'Floor'), outer = [...cabins, ...model.getObjectByName('Summit').children, ...model.getObjectByName('Tower').children, drive.park.root];
let baseFov = 36, init = true, hero; const wide = tall => tall ? 50 : 36, { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : wide(tall), after: (w, h, r) => { baseFov = wide(w < h); mirror.size(w * r * .8, h * r * .8); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); }, draw: () => draw() });
// 시점: 카메라 [x, 높이, z(남쪽 +)], 바라볼 곳, 화각 f, 그림자 반경 r. deck은 전망층 안, ride는 케이블카 안
const VIEWS = {
  '전체': { p: [-235, 52, 385], t: [0, 108, 0], r: 330 }, '전망대 앞': { p: [-62, 128, 74], t: [0, 114, 0], r: 200 }, '올려다보기': { p: [-27.4, 6.3, 25.6], t: [-1, 62, 0], r: 120, f: 62, near: 5 }, '하늘에서': { p: [-190, 330, 250], t: [0, 84, 0], r: 330 },
  '전망대에서': { deck: 1, r: 60, f: 62 }, '자물쇠 데크': { p: [-1.9, 6.25, 21.3], t: [-15.5, 6.0, 25.3], r: 60, f: 58, near: 2 }, '팔각정': { p: [-33.2, 1.75, -43], t: [-49.9, 4.0, -51.8], r: 60, f: 58, near: 6 }, '케이블카 타기': { ride: 1, r: 260, f: 66 }
};
let fly = null, view = '전체', auto = true, yaw = 0, pitch = 0, mode = '', T = 0, shadowR = 330, shH = -9, around = -2.2; const shC = new THREE.Vector3(1e9, 0, 0), v3 = a => new THREE.Vector3(...a);
function go(n, instant) {
  if (hero?.on) { hero.leave(); low(); } const V = VIEWS[n]; view = n; keys.stop(); shadowR = V.r; markView(n); const next = V.deck ? 'deck' : V.ride ? 'ride' : '', cut = next || mode;
  const f = () => { mode = next; fly = null; ctl.enabled = !mode; if (mode === 'deck') { yaw = 0; pitch = -.06; around = q.has('a') && instant ? +q.get('a') : -2.2; } else if (mode === 'ride') { yaw = 0; pitch = 0; } else { camera.position.copy(p1); ctl.target.copy(t1); } room.show(mode === 'deck'); shH = -9; };
  const p1 = V.p && v3(V.p), t1 = V.t && v3(V.t); if (p1 && camera.aspect < 1 && !V.near) p1.sub(t1).multiplyScalar(1.12).add(t1);
  if (instant) return f(); if (cut) return cutTo(f); fly = flight(camera, ctl.target, p1, t1);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
const COL = { 파랑: [.03, .22, 1], 초록: [.02, 1, .36], 노랑: [1, .62, .06], 빨강: [1, .05, .03], 보라: [.62, .10, 1], 하양: [1, .84, .66] }, names = Object.keys(COL); let color = COL[q.get('c')] ? q.get('c') : null; const tw = U.uTw.value, want = new THREE.Vector3(...COL.파랑);
colorChips(COL, n => { color = n; markColor(n); if (n && S.lamp < .5) hour = 20.5; }); markColor(color);
// 날씨. 겨울 단추가 없으므로 눈이 오면 날씨 모듈이 숲을 지금 철(leaf)에서 겨울로 옮긴다. base: 안개는 산 아래에 깔리고, 정상의 광장에 서 있을 때만 그 자리에도 깔린다. 전망층이나 케이블카에서 무지개를 고르면 밖으로 나온다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, dome: [sky.geometry, envMat], lamps: () => [...lamps.map(p => [...p, .7]), ...posts.map(p => [...p, 1])], trees: () => forest.all, leaf: season, day: { get: () => hour, set: h => { hour = h; }, elevation }, base: () => !mode && camera.position.y < 40 && Math.hypot(camera.position.x, camera.position.z) < 260 ? -12 : -235,
  picked: k => { if (k === 'rainbow' && mode && !hero.on) go('전체', true); }, look: () => { if (hero.on || fly || mode) return false; stopSpin(); keys.stop(); return true; },
  bow: () => { go('전체', true); return { eye: [210, 55, 363.7], to: [0, 125, 0], hour: 8.8 }; } });      // 무지개는 아침에 탑 뒤의 서쪽 하늘에 선다
// 숲의 철
for (const n in SEA) btn('#season', 'season.' + n, () => { season = weather.leaf = n; for (const t of forest.all) weather.leafed.delete(t); sea.set(...SEA[n]); mark('#season button', b => b.dataset.s === n); }).dataset.s = n; mark('#season button', b => b.dataset.s === season);
let hour = q.has('t') ? +q.get('t') : 16.4, playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
let drag = null; renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointermove', e => { if (!drag || !mode || keys.free) return; const k = camera.fov * Math.PI / 180 / innerHeight; yaw += (e.clientX - drag[0]) * k; pitch = Math.max(-1.1, Math.min(.7, pitch + (e.clientY - drag[1]) * k)); drag = [e.clientX, e.clientY]; });

function apply(dt) {
  setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night; U.uBeacon.value = S.lamp * (1.5 + 14 * Math.pow(Math.max(0, Math.sin(T * 4.2)), 6));
  sun.intensity = S.power * .95; moon.intensity = .16 * n * weather.through; renderer.toneMappingExposure = (1 + .10 * n) * (mode === 'deck' ? 1.12 : 1); bloom.strength = (.05 + .23 * S.lamp) * (mode === 'deck' ? .6 : 1); envLight(hour, weather.air);
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const air = hero?.on && hero.aim(soil, SPAN), r = air ? air.r : shadowR, c = air ? air.at : mode === 'deck' ? shT.set(0, DECK, 0) : mode === 'ride' ? camera.position : ctl.target, step = playing ? .05 : .02; if (S.power > .02 && (Math.abs(hour - shH) > step || c.distanceTo(shC) > r * .3 || sun.shadow.camera.right !== r)) { shC.copy(c); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 2600 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = Math.min(.5, r * .0011); sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(1300).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  want.set(...COL[color ?? names[Math.floor(((hour + 6) % 24) / 2.4) % 5]]); tw.lerp(want, init ? 1 : 1 - Math.exp(-dt * 3)); U.uSea.value.lerp(sea, init ? 1 : 1 - Math.exp(-dt * 1.6)); showTime(hour, 'phase.' + phase(hour));
}
const shT = new THREE.Vector3(), SPAN = [60, 140, 330];
// ── 걸을 수 있는 곳과 막힌 곳
const pv = [-49.9, 51.8];
const towerR = y => y < 9.8 ? 18.6 : y < 27 ? 7.6 : y < 43 ? 11.4 : y < 96 ? 7.2 : y < 116 ? 17 : y < 128 ? 14.4 : y < 137 ? 11 : y < 165 ? 5.6 : y < 214 ? 4 : y < 238 ? 2.4 : 0, H1 = SITE[1214950318], UP = SITE[304260844], RT = SITE[468254355];
function outSolid(p) {
  const x = p.x, y = -p.z, h = p.y, r = Math.hypot(x, y); if (r < towerR(h)) return true; if (r < 260) { if (h < 5.6 && inPoly(PODIUM, x, y)) return true; if (h < 4.8 && inPoly(H1, x, y) || h < 7.5 && inPoly(UP, x, y) || h < 7 && inPoly(RT, x, y)) return true; const d = Math.hypot(x - pv[0], y - pv[1]); if (d < 5.4 && h > 3.4 && h < 9.4) return true; if (d < 5 && h < 4.4) for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; if (Math.hypot(x - pv[0] - 3.95 * Math.cos(a), y - pv[1] - 3.95 * Math.sin(a)) < .55) return true; } if (Math.hypot(x + 69.5, y + 4.5) < Math.max(1.6, 8 - h * .07) && h < 124) return true; return false; }
  return h < roofAt(x, y) + 2;
}
const inside = () => mode === 'deck', ground = (x, z) => inside() ? roomFloor(x, -z) : floor(x, -z) + 1.6, solid = p => inside() ? roomSolid(p.x, -p.z, p.y) : outSolid(p) || forest.hit(p) || drive.hit(p), stopSpin = () => { auto = false; spin.setAttribute('aria-pressed', false); };
const set = o => moveKeys({ camera, ctl, ground, solid, box: [-1500, 1500, -1500, 1500, 600], ...o }), outKeys = set({ walk: 3, max: 120, reach: 150, can: () => !fly && !mode, onStart: stopSpin }), inKeys = set({ walk: 2, max: 3, reach: 6, can: inside, onStart: () => { stopSpin(); ctl.enabled = true; } }); document.querySelectorAll('#keys')[1].remove();
const keys = { stop() { outKeys.stop(); inKeys.stop(); }, move(dt) { outKeys.move(dt); inKeys.move(dt); }, get free() { return outKeys.free || inKeys.free; } }; if (import.meta.env.VITE_TEST) window.__surface = surface, window.__perf = { scene, city, summit, forest, drive, draw, renderer, px }, window.__drive = drive, window.__keys = { camera, ctl, ground, solid, get free() { return keys.free; }, get mode() { return mode; } };
const lens = dt => { const w = Math.max(baseFov, VIEWS[view].f || 0); if (Math.abs(camera.fov - w) > .01) { camera.fov += (w - camera.fov) * (dt > 1 || mode ? 1 : 1 - Math.exp(-dt * 2.2)); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * px.ratio); } };
let CAM = import.meta.env.VITE_TEST && q.has('cam') ? q.get('cam').split(',').map(Number) : null; const dir = new THREE.Vector3(), off = new THREE.Vector3();
// ── 황조롱이 모드. 부딪힐 모양과 앉을 자리는 solid.js에 있다
const twig = (() => { const g = new THREE.CylinderGeometry(.012, .030, 1, 7, 6), p = g.attributes.position; g.translate(0, -.5, 0); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + .02 * Math.sin(y * 9)); p.setZ(i, p.getZ(i) + .016 * Math.sin(y * 7)); } g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, std({ color: 0x6b5a48, roughness: .95 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.13,.17,.30)*uNight*.75+uTw*.9*exp(-length(vW.xz)/75.)*uLamp*.5);' }), 1); m.frustumCulled = m.visible = false; m.receiveShadow = true; scene.add(m); return m; })();
// 밤에는 탑의 조명과 가로등, 도시의 불빛이 몸에 비친다. 탑 쪽을 보는 면이 더 밝다
const GLOW = 'float hr=length(vW.xz); totalEmissiveRadiance+=diffuseColor.rgb*(uLamp*(vec3(1.,.74,.46)*lamps(vW)*exp(-max(vW.y-6.,0.)*.12)*1.2+uTw*1.1*exp(-hr/42.)*step(-20.,vW.y)*(.55+.45*max(0.,dot(normalize(vN0),normalize(vec3(-vW.x,0.,-vW.z)+1e-4)))))+vec3(.24,.225,.25)*uNight);';
// 전망층 안이나 케이블카 안에서 켜면 밖으로 옮겨, 보던 쪽을 보며 시작한다
const outside = () => { if (!mode) return; const p = camera.position, d = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize(), a = Math.atan2(-d.z, d.x); if (mode === 'deck') p.set(Math.cos(a) * 22, DECK + 1, -Math.sin(a) * 22); else p.addScaledVector(d, 6).setY(p.y + 7); ctl.target.copy(p).addScaledVector(d, 60).setY(p.y - 12); mode = ''; room.show(false); view = '전망대 앞'; markView(view); camera.lookAt(ctl.target); camera.updateMatrixWorld(); return true; };
const seats = perches({ model, forest, posts, twig }), low = () => { shH = -9; U.uVeil.value = U.uFly.value = 0; };
hero = new Character({ Hero: Kestrel, label: '황조롱이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std, comp, emit: GLOW, clip: 1, bird: { top: 420, perch: seats }, solid: { chunks: chunks({ model, city, pole, seats }), ground: soil, gap: .06, round: rounds({ forest, folk, cabins }), wires }, limit: LIMIT,
  start: () => ({ at: [-60, 96, 120], yaw: 1.05 }), before: outside, onStart: () => { fly = null; keys.stop(); shH = -9; U.uFly.value = 1; }, onStop: low });
let T0 = 0, pitch0 = 0; const facing = a => { const pt = pitch + pitch0, c = Math.cos(pt); ctl.target.set(camera.position.x + Math.cos(a) * c * 6, camera.position.y + Math.sin(pt) * 6, camera.position.z - Math.sin(a) * c * 6); camera.lookAt(ctl.target); };
function move(dt) {
  if (hero.on) { hero.update(dt); U.uVeil.value = hero.veil; U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * px.ratio); return; }
  const V = VIEWS[view];
  if (mode === 'deck' && !keys.free) { if (auto && !drag && !still) around -= dt * .035; const r = 11.7; camera.position.set(r * Math.cos(around), DECK + 1.62, -r * Math.sin(around)); facing(around + yaw); camera.near = .12; }
  else if (mode === 'deck') { keys.move(dt); ctl.update(dt); camera.near = .12; }
  else if (mode === 'ride') { const [x, y, z, a, , up] = life.car(0); off.set(Math.cos(a) * 1.35, 0, -Math.sin(a) * 1.35); camera.position.set(x + off.x, z + .12 - 5.15 + 1.72, -y + off.z); T0 += ((up ? .07 : -.12) - T0) * (init ? 1 : Math.min(1, dt)); pitch0 = T0; facing(a + yaw); pitch0 = 0; camera.near = .12; }
  else {
    if (fly) { const k = glide(fly, dt, 2.4, camera, ctl.target), p = camera.position, h = Math.hypot(p.x, p.z), R = towerR(p.y) + 6; if (h < R && k < 1 && h > .01) { p.x *= R / h; p.z *= R / h; } if (fly.u >= 1) fly = null; }
    const p = camera.position; ctl.maxPolarAngle = polarAbove(camera, ctl.target, fly ? -1e3 : ground(p.x, p.z)); ctl.minDistance = V.near ?? 30; ctl.autoRotate = auto && !fly && !still && !(V.near && drag); ctl.autoRotateSpeed = V.near ? -.10 * Math.cos(T * .1) : -.9; ctl.enabled = !fly; keys.move(dt); ctl.update(); const g = p.y - floor(p.x, -p.z); camera.near = g < 30 ? .25 : Math.min(6, .25 + (g - 30) * .06);
    if (Math.hypot(p.x, p.z) < 60) camera.near = Math.min(camera.near, 1);
  }
  if (import.meta.env.VITE_TEST && window.__cam) CAM = window.__cam; if (CAM && !keys.free) { camera.position.set(CAM[0], CAM[1], -CAM[2]); ctl.target.set(CAM[3], CAM[4], -CAM[5]); camera.lookAt(ctl.target); if (CAM[6]) V.f = CAM[6]; }
  lens(init ? 9 : dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
let DT = .016;
// 전망층 바닥에 비친 모습
function reflect() { mirror.aim(camera, DECK, .02); forest.show(false); mirror.draw(renderer, { hide: [city, floorM, ...outer], shadow: 'keep' }); forest.show(true); }
function draw() {
  if (forest.update(DT, camera, weather.v.cover > .02)) renderer.shadowMap.needsUpdate = true; const near = Math.hypot(camera.position.x, camera.position.z) < 150 && camera.position.y < 60; locks.forEach(m => { m.visible = near; });
  if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shH = -9; }      // 해가 진 뒤에는 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
  if (mode === 'deck') reflect(); comp.render();
}
size(); let last = 0;
function frame(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; DT = dt; T += dt; U.uT.value += dt * (playing ? 1.6 : 1); if (playing) hour = (hour + dt * .55) % 24; life.update(dt, T, hour, S); move(dt); giveWay(folk.out.list, hero.on ? hero.pos : null); folk.update(dt, camera.position, mode, S.night, life); apply(dt); drive.update(dt * (playing ? 1.6 : 1), camera, hour, S.lamp); draw(); px.tick(dt); requestAnimationFrame(frame); }
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); T = U.uT.value = 3; if (q.has('ride')) life.t = +q.get('ride'); setHour(hour); life.update(.016, T, hour, S); move(.016); folk.update(.016, camera.position, mode, S.night, life); apply(.016); drive.update(.016, camera, hour, S.lamp); const { rest } = await warm(renderer, scene, camera, comp, { draw, more: [() => { const p = folk.inn.root, was = p.visible; room.show(true); p.visible = true; reflect(); p.visible = was; room.show(mode === 'deck'); }] }); draw(); init = false; renderer.getContext().finish();
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = { hero, style, weather, THREE, U, S, renderer, scene, camera, ctl, comp, sun, px, model, city, summit, forest, folk, life, drive, cabins, soil, height, VIEWS, go, set hour(h) { hour = h; } };
