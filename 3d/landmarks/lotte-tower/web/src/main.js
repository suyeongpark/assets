import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U } from './look.js';
import { sky, skyMat } from './sky.js';
import { Lake } from './lake.js';
import { G, YW, pts, blocked, inWater, onIsle, block } from './geo.js';
import { buildGround, lightPools } from './ground.js';
import { buildCity, buildTrees } from './city.js';
import { glow, setGlow } from './glow.js';
import { Traffic } from './traffic.js';
import { Life } from './life.js';
import { Fireworks, Letters } from './fireworks.js';
import { loadTower } from './tower.js';
import { Rides } from './rides.js';
import { inTower } from './shape.js';
import { makeWeather } from './weather.js';
import { floorUV, blockedUV, wallR, toUV, toW } from './deck.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Batch, weld } from '../../../../shared/batch.js';
import { std } from './look.js';
import { Character, giveWay } from '../../../../shared/character/index.js';
import { Kestrel } from '../../../../shared/hero/index.js';
import { LIMIT, ground as soil, water, ban, keep, chunks, rounds, wires, perches } from './solid.js';

skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 30000); scene.add(sky);
// 반사와 간접광용 하늘: 지평선 아래는 도시의 빛깔
const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.62); if(d.y<0.) c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.62,.60,.56),smoothstep(0.,-.25,d.y)); gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.45, .42, -.62); scene.add(moon); const flash = new THREE.HemisphereLight(0xffffff, 0x332211, 0); scene.add(flash);

// ── 장면
const lamps = [], hidden = [], land = buildGround(scene); const city = buildCity(scene); const trees = buildTrees(scene, sun);
const traffic = new Traffic(scene, sun), walkOn = ax => traffic.walk(ax, T), life = new Life(scene, lamps), fire = new Fireworks(scene), text = new Letters(); hidden.push(...traffic.hidden, ...life.hidden);
lightPools(lamps); { const g = glow(lamps.length); lamps.forEach((l, i) => setGlow(g, i, ...l)); scene.add(g); }
// 몰의 두 건물도 막힌 곳이다
block([[-113, 32], [-107, -2], [-75, -52], [-36, -27], [-43, 17], [-34, 56], [-1, 81], [-11, 117], [-68, 92], [-100, 68]], 62); block([[18, 129], [57, 97], [110, 57], [194, 100], [255, 131], [228, 200], [207, 208], [163, 182]], 79);
// 섬의 건물과 놀이기구의 기둥
G.isleb.forEach((b, i) => { if (![6, 8, 14, 17, 18].includes(i)) block(pts(b), { 4: 45, 9: 24, 0: 12, 19: 13 }[i] || 8); }); for (const [x, y, r, h] of [[-187.5, -423.5, 2.8, 73], [-219.5, -371.5, 1.7, 39], [-280.5, -456, 9.6, 12], [-196, -330.6, 5, 15]]) block(Array.from({ length: 8 }, (_, i) => [x + r * Math.cos(i * .785), y + r * Math.sin(i * .785)]), h);
const lake = new Lake(scene, hidden);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .5, .9), ctl = orbit(camera, renderer, { minDistance: 40, maxDistance: 2600, rotateSpeed: .5 });
const style = new Style({ comp, camera });
let baseFov = 38, fovNow = 0, init = true, hero; const wide = tall => tall ? 56 : 38;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : wide(tall), lift: .4, after: (w, h, r) => { baseFov = wide(w < h); if (fovNow && !hero?.on) { camera.fov = fovNow; camera.updateProjectionMatrix(); } lake.size(w * r, h * r); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); }, draw: () => { turn = 0; draw(); } });
// 시점: 카메라 [x, 높이, y(북쪽 +)], 바라볼 곳, 흔들림 폭, 그림자 반경. deck은 전망대에서 창밖을 본다
const VIEWS = {
  '전체': { p: [-640, 175, -1010], t: [28, 236, -40], sway: .35, r: 900 }, '석촌호수': { p: [-239, 30, -658], t: [0, 198, 0], sway: .10, r: 720, f: 60, fm: 67 }, '올려다보기': { p: [-28, 2.4, -88], t: [2, 147, 0], sway: .08, r: 260, f: 61, fm: 66 }, '꼭대기 랜턴': { p: [-136, 545, -112], t: [2, 516, 2], sway: .7, r: 200 },
  '전망대에서': { deck: 1, r: 1100, f: 66, a: 3.06, h: -.07, w: 9.3 }, '유리 바닥': { deck: 1, r: 1100, f: 66, a: 3.10, h: -.98, w: 5.0 }, '하늘에서': { p: [760, 900, -1180], t: [-40, 90, 30], sway: .5, r: 1300 }, '거리': { p: [-187, 3.1, 66.5], t: [-90, 24, 30], sway: .05, r: 230, f: 62, fm: 70 }, '놀이섬': { p: [-218, 34, -560], t: [-226, 19, -418], sway: .4, r: 190, f: 46, fm: 66 }
};
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]); let fly = null, view = '전체', auto = true, yaw = 0, pitch = 0, inside = false, T = 0, shadowR = 900, shH = -9; const shC = new THREE.Vector3(1e9, 0, 0);
function go(n, instant) {
  if (hero?.on) { hero.leave(); low(); } const V = VIEWS[n], was = VIEWS[view]; view = n; keys.stop(); shadowR = V.r; markView(n);
  if (V.deck) { const f = () => { ctl.enabled = false; fly = null; yaw = q.has('a') && instant ? +q.get('a') : V.a; pitch = V.h; inside = true; }; instant ? f() : cutTo(f); return; }
  const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1) p1.sub(t1).multiplyScalar(V.f ? 1 : V.r > 500 ? 1.25 : 1.12).add(t1).setY(Math.max(2.4, p1.y)); if (instant || inside) { const f = () => { inside = false; camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; instant ? f() : cutTo(f); return; }
  fly = flight(camera, ctl.target, p1, t1);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
// 밤 조명: 연출과 색. '자동'이면 시각에 따라 바뀐다
const PAT = ['은은하게', '물결', '무지개', '나선', '반짝임', '음악 막대'], COL = { 파랑: [[.05, .22, 1], [.08, .75, 1]], 보라: [[.52, .14, 1], [1, .35, .85]], 초록: [[.05, .95, .38], [.35, 1, .85]], 노랑: [[1, .60, .10], [1, .88, .50]], 빨강: [[1, .06, .05], [1, .36, .28]], 하양: [[1, .88, .72], [.80, .90, 1]] }, names = Object.keys(COL);
let pat = q.has('p') ? +q.get('p') : null, color = COL[q.get('c')] ? q.get('c') : null, curP = -1, count = null; const toNight = () => { if (S.lamp < .5) hour = 20.5; }, press = () => { markColor(color); mark('#shows button[data-p]', b => (b.dataset.p === '' ? null : +b.dataset.p) === pat); fb.setAttribute('aria-pressed', fire.on); cb.setAttribute('aria-pressed', count !== null); };
btn('#shows', 'ui.auto', () => { pat = null; press(); }).dataset.p = ''; PAT.forEach((n, i) => { btn('#shows', 'pattern.' + n, () => { pat = i; press(); toNight(); }).dataset.p = i; });
const fb = btn('#shows', 'pattern.불꽃놀이', () => { count = null; fire.start(!fire.on); press(); if (fire.on) toNight(); }), cb = btn('#shows', 'newYear.button', () => { if (count !== null) { count = null; fire.start(false); } else { count = -10.6; fire.start(false); setPlay(false); hour = 23.99; } press(); });
colorChips(COL, n => { color = n; press(); if (n) toNight(); }, { rgb: c => c[0] });
let hour = q.has('t') ? +q.get('t') : 16.6, playing; const setPlay = timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; count = null; press(); } }); if (q.get('fw') === '1') { fire.start(true); if (!q.has('t')) hour = 20.5; } if (q.has('cd')) { count = -(+q.get('cd') || 10.6); hour = 23.99; setPlay(false); } press();
let drag = null; renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointermove', e => { if (!drag || !inside || keys.free) return; yaw -= (e.clientX - drag[0]) * .0032; pitch = Math.max(-1.05, Math.min(.5, pitch + (e.clientY - drag[1]) * .0022)); drag = [e.clientX, e.clientY]; });

const w1 = new THREE.Vector3(); const HELLO = ['새해', '복', '많이', '받으', '세요'];
function apply(dt) {
  if (count !== null) { const was = count; count += dt; if (count < 0) { hour = 23.99; text.set(String(Math.max(1, Math.ceil(-count)))); } else { if (was < 0 || !fire.on) { hour = .02; fire.start(true); press(); } text.set(HELLO[Math.floor(count / 1.5) % HELLO.length]); if (count > 45) { count = null; press(); } } }
  { const on = count === null ? 0 : count < 0 ? 1 : Math.min(1, .55 + .45 * Math.abs(Math.cos(count * 2.1))); U.uTxtOn.value += (on - U.uTxtOn.value) * Math.min(1, dt * 7); }
  setHour(hour); weather.update(dt, S); if (deck.roof(inside && weather.v.rain + weather.v.snow + weather.v.cover > 0)) weather.lidR = 0; follow(U, S, sun); const n = S.night; U.uBeacon.value = S.lamp * (1.2 + 9 * Math.pow(Math.max(0, Math.sin(T * 2.1)), 6));
  sun.intensity = S.power * 1.0; lake.u.uSunC.value.copy(S.col).multiplyScalar(S.power); moon.intensity = .16 * n * weather.through; const F = U.uFlash.value; flash.intensity = Math.min(1.1, (F.x + F.y + F.z) * .10) * n; flash.color.setRGB(F.x + .01, F.y + .01, F.z + .01).multiplyScalar(1 / Math.max(.01, F.x, F.y, F.z));
  renderer.toneMappingExposure = 1.0 + .10 * n; bloom.strength = .04 + .24 * S.lamp; envLight(hour, (.78 + .22 * S.lamp) * weather.air);
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const air = hero?.on && hero.aim(soil, SPAN), c = air ? air.at : inside ? w1.set(0, 0, 0) : ctl.target, r = air ? air.r : shadowR, far = air ? c.distanceTo(shC) : Math.hypot(c.x - shC.x, c.z - shC.z); if (S.power > .02 && (Math.abs(hour - shH) > .035 || far > r * .3 || sun.shadow.camera.right !== r)) { shC.set(c.x, air ? c.y : 0, c.z); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 4600 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0009; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(2300).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  const k = (hour + 6) % 24, ci = COL[color ?? names[Math.floor(k / 1.3) % 6]], pi = pat ?? [0, 3, 1, 0, 2, 5, 4][Math.floor(k / .9) % 7], e = init ? 1 : 1 - Math.exp(-dt * 2.5); U.uC1.value.lerp(w1.set(...ci[0]), e); U.uC2.value.lerp(w1.set(...ci[1]), e);
  if (pi !== curP) { U.uPatA.value = curP < 0 ? pi : curP; U.uPatB.value = curP = pi; U.uPatMix.value = init ? 1 : 0; } U.uPatMix.value = Math.min(1, U.uPatMix.value + dt / 1.5); init = false;
  showTime(hour, count === null ? 'phase.' + phase(hour) : count < 0 ? 'newYear.left' : 'newYear.now', count === null ? 10 : 1, { n: Math.max(1, Math.ceil(-count)) });
}
// 시점마다 다른 화각. 세로 화면은 이미 넓다
const lens = dt => { const w = Math.max(baseFov, (camera.aspect < 1 && VIEWS[view].fm) || VIEWS[view].f || 0); if (Math.abs(camera.fov - w) > .01) { camera.fov += (w - camera.fov) * (dt > 1 ? 1 : 1 - Math.exp(-dt * 2.2)); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * px.ratio); }  fovNow = camera.fov; };
const floorAt = (x, z) => inside ? floorUV(...toUV(x, z), camera.position.y) : onIsle(x, -z) ? 2.3 : inWater(x, -z) ? YW + 1.4 : 1.7, solid = p => inside ? blockedUV(...toUV(p.x, p.z), p.y) : inTower(p.x, p.y, p.z) || blocked(p.x, -p.z, p.y) || trees.hit(p) || traffic.C.hit(p);
const stopSpin = () => { auto = false; spin.setAttribute('aria-pressed', false); }, walkKeys = o => moveKeys({ camera, ctl, ground: floorAt, solid, box: [-3000, 3000, -3000, 3000, 1500], ...o });
// 바깥과 전망대 안은 걷는 빠르기가 달라 따로 둔다
const outKeys = walkKeys({ walk: 9, max: 190, reach: 320, can: () => !fly && !inside, onStart: stopSpin }), inKeys = walkKeys({ walk: 2.6, max: 4, reach: 6, can: () => inside, onStart: () => { stopSpin(); ctl.enabled = true; } }); document.querySelectorAll('#keys')[1].remove();
const keys = { stop() { outKeys.stop(); inKeys.stop(); }, move(dt) { outKeys.move(dt); inKeys.move(dt); }, get free() { return outKeys.free || inKeys.free; } }; if (import.meta.env.VITE_TEST) window.__keys = { traffic, scene, renderer, trees, lake, get draw() { return draw; }, comp, camera, ctl, ground: floorAt, solid, get free() { return keys.free; }, get inside() { return inside; } };
let turn = 0;
const IN = import.meta.env.VITE_TEST && q.has('in') ? q.get('in').split(',').map(Number) : null;
function move(dt) {
  if (hero?.on) { hero.update(dt); U.uVeil.value = hero.veil; U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * px.ratio); return; }
  const V = VIEWS[view];
  if (inside && keys.free) { keys.move(dt); const e = camera.position, y = (floorAt(e.x, e.z) - e.y) * Math.min(1, dt * 7); e.y += y; ctl.target.y += y; ctl.update(dt); }
  else if (inside) {   // 창에서 V.w만큼 떨어져 서서 밖을 본다. 자동 회전이면 자리에서 천천히 둘러본다
    if (auto && !drag && !still) yaw = V.a + (yaw - V.a) * (1 - dt * .15) + Math.sin(T * .12) * dt * .045; const R = wallR(Math.cos(V.a), Math.sin(V.a)) - V.w, [x, z] = toW(Math.cos(V.a) * R, Math.sin(V.a) * R), a = yaw - 22 * Math.PI / 180, y = 479.66, c = Math.cos(pitch); camera.position.set(x, y, z); if (IN) { const [X, Z] = toW(IN[0], IN[1]); camera.position.set(X, IN[2], Z); } ctl.target.set(camera.position.x + Math.cos(a) * c * 6, camera.position.y + Math.sin(pitch) * 6, camera.position.z - Math.sin(a) * c * 6); camera.lookAt(ctl.target);
  } else {
    if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(160, d * .10)); const p = camera.position; for (let i = 0; i < 40 && inTower(p.x, p.y, p.z, 14); i++) { const l = Math.hypot(p.x, p.z) || 1; p.x += p.x / l * 3; p.z += p.z / l * 3; } if (fly.u >= 1) fly = null; }
    const p = camera.position, g = floorAt(p.x, p.z); ctl.maxPolarAngle = polarAbove(camera, ctl.target, fly ? -1e3 : g); ctl.minDistance = V.r < 300 ? 30 : 60;
    ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); camera.near = p.y < 40 ? .8 : Math.min(8, 1 + (p.y - 40) * .03); if (inTower(p.x, p.y, p.z, 60)) camera.near = 1;
  }
  if (inside) camera.near = .3; if (IN && inside && !keys.free) { yaw = IN[3]; pitch = IN[4] || 0; } deck.show(inside); deck.people.keep = keys.free ? 1.2 : 4.8;      // 정한 시점에서는 바로 앞을 지나는 사람을 감춘다
   deck.update(dt, T, camera.position);
  lens(init ? 9 : dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
// 물에 비친 모습은 한 프레임씩 걸러 다시 그린다. 물은 그 그림을 그릴 때의 카메라로 읽으므로 어긋나지 않는다
size(); // 해가 진 뒤에는 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
let last = 0; const draw = () => { batch.update(camera); if (trees.update(.016, camera)) renderer.shadowMap.needsUpdate = true; if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shH = -9; } if (turn++ % 2 === 0) { trees.mirror(true); lake.render(renderer, camera); trees.mirror(false); } comp.render(); };
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .30) % 24; traffic.update(dt, hour, T, S.lamp, camera); giveWay(life.people.list, hero.on ? hero.pos : null); life.update(dt, T, hour, S, U.uPx.value, camera, walkOn); rides.update(dt, T, camera.position); fire.update(dt, S.lamp); move(dt); apply(dt); draw(); px.tick(dt); requestAnimationFrame(frame);
}
const { deck, node, fixed } = await loadTower(scene), rides = new Rides(node, scene); hidden.push(deck.node, ...node(/^(LanternInside|Gondola|Street|Shops|RideHorse)/), ...rides.hidden);
// 움직이지 않는 조각과 먼 건물을 재질마다 명령 하나로 묶는다. 물에 비치지 않을 것은 1번 층에 두어 화면의 카메라만 보게 한다
for (const o of [...city, ...node(/^(LanternInside|Street|Shops)/)]) o.traverse(m => m.layers.set(1)); camera.layers.enable(1); const SHAPE = keep([...fixed, city.near, ...city]), batch = new Batch(scene, [...fixed, city.near, ...city], { rings: [], cell: 60 }); scene.traverse(o => o.isMesh && weld(o.geometry));
// 날씨. 계절은 늦가을 하나이므로 눈이 오면 날씨 모듈이 나무를 겨울로 옮긴다. 전망대에서 무지개를 고르면 밖으로 나온다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, dome: [sky.geometry, envMat], lamps: () => lamps.map(l => [l[0], l[1], l[2], l[7]]), trees: () => trees.both, mirror: () => lake, day: { get: () => hour, set: h => { hour = h; count = null; press(); }, elevation },
  picked: k => { if (k === 'rainbow' && inside && !hero.on) go('전체', true); }, look: () => { if (hero.on || fly || inside) return false; stopSpin(); keys.stop(); return true; },
  bow: () => { go('전체', true); return { eye: [-600, 120, 960], to: [20, 250, 0], hour: 15.3 }; } });      // 무지개는 오후에 호수 너머 타워의 오른쪽에 선다
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); if (import.meta.env.VITE_TEST && q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(v3(c)); ctl.target.copy(v3(c.slice(3))); if (c[6]) VIEWS[view].f = c[6]; }
// ── 황조롱이 모드. 부딪힐 모양과 앉을 자리는 solid.js에 있다
const twig = (() => { const g = new THREE.CylinderGeometry(.012, .030, 1, 7, 6), p = g.attributes.position; g.translate(0, -.5, 0); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + .02 * Math.sin(y * 9)); p.setZ(i, p.getZ(i) + .016 * Math.sin(y * 7)); } g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, std({ color: 0x6b5a48, roughness: .95 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.10,.13,.22)*uNight+vec3(1.,.66,.34)*uLamp*.35);' }), 1); m.frustumCulled = m.visible = false; m.receiveShadow = true; scene.add(m); return m; })();
// 밤에는 거리의 불빛과 탑의 조명이 몸에 비친다. 탑에 가까울수록, 탑 쪽을 보는 면일수록 조명의 빛깔이 짙다
const GLOW = 'float hr=max(0.,length(vW.xz)-mix(44.,14.,clamp(vW.y/555.,0.,1.))); totalEmissiveRadiance+=diffuseColor.rgb*uLamp*(vec3(.30,.26,.235)+vec3(1.,.70,.40)*exp(-max(vW.y-5.,0.)*.12)*.45+min(led(vW),vec3(1.2))*exp(-hr/30.)*step(vW.y,565.)*.9*(.5+.5*max(0.,dot(normalize(vN0),normalize(vec3(-vW.x,0.,-vW.z)+1e-4)))));';
// 전망대 안에서 켜면 탑 밖으로 옮겨, 보던 쪽을 보며 시작한다
let kept = null; const outside = () => { kept = inside ? { view, yaw, pitch } : null; if (!inside) return; const p = camera.position, d = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize(); p.set(d.x * 40, 484, d.z * 40); ctl.target.copy(p).addScaledVector(d, 60).setY(472); inside = false; ctl.enabled = true; view = '꼭대기 랜턴'; shadowR = VIEWS[view].r; markView(view); deck.show(false); camera.lookAt(ctl.target); camera.updateMatrixWorld(); return true; };
const SPAN = [60, 160, 420], seats = perches({ S: SHAPE, trees, poles: life.poles, twig }); function low() { shH = -9; U.uVeil.value = U.uFly.value = 0; fire.shy = null; }      // 끄거나 다른 시점으로 갈 때 날기에만 쓰는 것을 거둔다
const home = () => { low(); if (!kept) return; const { view: n, ...k } = kept; kept = null; go(n, true); ({ yaw, pitch } = k); };      // 전망대에서 켰으면 나갈 때 전망대로 돌아간다
hero = new Character({ Hero: Kestrel, label: '황조롱이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std, comp, emit: GLOW, clip: 1, bird: { swift: 50, top: 700, perch: seats }, solid: { chunks: chunks(SHAPE, { land, pole: life.pole, roads: traffic.P }, seats), ground: soil, water, gap: .06, round: rounds({ trees, life, rides, fire }), wires: wires(rides) }, limit: LIMIT, ban,
  start: () => ({ at: [-300, 210, 420], yaw: .85 }), before: outside, onStart: () => { fly = null; keys.stop(); shH = -9; U.uFly.value = 1; fire.shy = () => hero.pos; }, onStop: home });
T = U.uT.value = 3; setHour(hour); for (let i = 0; i < 260; i++) traffic.update(.1, hour, T - 26 + i * .1); for (let i = 0; i < 110 && fire.on; i++) fire.update(.05, S.lamp); traffic.update(.01, hour, T, S.lamp, camera); life.update(.01, T, hour, S, U.uPx.value, camera, walkOn); rides.update(.01, T, camera.position); move(.016); apply(.016); const { rest } = await warm(renderer, scene, camera, comp, { draw }); turn = 0; draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { THREE, renderer, scene, camera, comp, ctl, sun, U, px, frame, lake, trees, traffic, life, rides, deck, batch, hero, fire, style, weather, S, VIEWS, go, soil, water, ban, city, SHAPE, set hour(h) { hour = h; }, get inside() { return inside; } };
ready(); rest.then(() => hero.prepare()).then(() => hidden.push(hero.shade.root, hero.mark)); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);      // 발밑 그림자와 내려앉을 자리의 고리는 물에 비치지 않는다
