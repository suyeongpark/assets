import * as THREE from 'three';
import { D, site, F3, wallY, roofZ, mass, inYard, onDeck, hillH, onLand } from './geo.js';
import { S, setHour, phase, elevation } from './day.js';
import { U, std } from './look.js';
import { sky, skyMat } from './sky.js';
import { buildGround, fieldLights } from './ground.js';
import { load, skin, BR } from './tower.js';
import { makeOps, ST, PERIOD } from './ops.js';
import { Planes, NAMES } from './planes.js';
import { Hall, blocked } from './hall.js';
import { Life } from './life.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { $, q, btn, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Gull } from '../../../../shared/hero/index.js';
import { LIMIT, enter, shore, ground as soil, water, chunks, rounds, wires, perches } from './solid.js';
import { Traffic } from './traffic.js';
import { makeWeather } from './weather.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 1, 30000); scene.add(sky);
// 반사와 간접광용 하늘: 지평선 아래는 풀과 포장의 빛깔
const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.62); if(d.y<0.) c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.60,.58,.50),smoothstep(0.,-.25,d.y)); gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.45, .42, -.62); scene.add(moon);

// ── 장면
const { by, root, bridges: jet } = await load(scene), hidden = [], ops = makeOps(site, D); hidden.push(buildGround(scene), fieldLights(scene).g);
const hall = new Hall(scene, by, hidden), planes = new Planes(scene, by, ops, renderer), life = new Life(scene, by, ops, sun); hidden.push(life.root, life.spot, life.cars.root, life.trees.root, life.bld.root, ...Object.values(life.gse).map(g => g.m), ...Object.values(planes.sets).flat(), planes.sh, planes.g);
for (const n in by) if (/^(T2|Towers|T1|Concourse|Bridges)/.test(n)) skin(by[n]); else if (/^(Plane|Gs|Air|Island|Kiosk|Seat|Suit|Cart|TreeIn|Shrub|Bridge(Turn|Slide))/.test(n)) by[n].removeFromParent(); scene.add(root);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .5, .9), ctl = orbit(camera, renderer, { minDistance: 40, maxDistance: 6000, rotateSpeed: .5 });
const style = new Style({ comp, camera });
let baseFov = 40, fovNow = 0, init = true, hero; const wide = tall => tall ? 58 : 40;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : wide(tall), lift: .4, after: (w, h, r) => { baseFov = wide(w < h); if (fovNow && !hero?.on) { camera.fov = fovNow; camera.updateProjectionMatrix(); } hall.mirror.size(w * r, h * r); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); }, draw: () => { turn = 0; draw(); } });
// 시점: 카메라 [x, 높이, y(북서쪽 +)], 바라볼 곳, 흔들림 폭, 그림자 반경. in은 터미널 안, chase는 비행기를 따라간다, near는 들어갈 때 맞출 활주로의 일
const VIEWS = {
  '전체': { p: [-760, 420, 930], t: [40, -10, -230], sway: .28, r: 900 }, 'T2 정면': { p: [-70, 55, 105], t: [-16, 16, -42], sway: .1, r: 330, f: 60, fm: 70 },
  '출국장 안': { in: 1, p: [50.5, F3 + 3.1, -27.5], t: [33, F3 + 2.2, -62], r: 260, f: 62, fm: 74 }, '탑승구에서': { in: 1, gate: 1, p: [25.5, F3 + 3.0, -176.6], t: [-5, 8.0, -226], r: 260, f: 60, fm: 72 },
  '계류장': { gate: 1, p: [-56, 6, -276], t: [2, 6.5, -240], sway: .10, r: 260, f: 50, fm: 64 }, '활주로 옆': { p: [962, 4.2, -985], t: [1034, 12, -720], sway: 0, r: 300, f: 46, fm: 58, ev: 'take', ahead: 5 },
  '관제탑 높이에서': { p: [-12, 100, -978], t: [0, 22, -240], sway: .12, r: 700, f: 52, fm: 64 }, '비행기 따라가기': { chase: 1, r: 260, f: 46, fm: 60 },
  '하늘에서': { p: [1700, 1180, 1880], t: [40, 0, -480], sway: .3, r: 1500, f: 44 }, '밤 활주로': { p: [1431, 17, 1475], t: [1446, 2, 700], sway: 0, r: 500, f: 46, fm: 60, ev: 'land', ahead: 5.5, hour: 20.4 }
};
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]), wrap = t => (t % PERIOD + PERIOD) % PERIOD; let fly = null, view = '전체', auto = true, yaw = 0, pitch = 0, inside = false, T = 0, shadowR = 900, shH = -9, minD = 40, clock = q.has('ops') ? +q.get('ops') : 598, chase = null, nose = false; const shC = new THREE.Vector3(1e9, 0, 0);
// ── 다음에 일어날 일: 뜨기, 내리기, 밀려 나오기. 돌려주는 값은 [비행기 번호, 남은 시간]
const EV = { take: p => p.t1 + p.tRoll, land: p => p.t0, push: p => p.t1 }, next = (k, ok = () => true) => ops.P.map((p, i) => [i, wrap(EV[k](p) - clock), p]).filter(e => ok(e[2])).sort((a, b) => a[1] - b[1])[0];
// 활주로 시점: 다음 비행기가 카메라 앞을 지나기 ahead초 전으로 시계를 맞추고, 지나가는 동안 고개를 돌려 따라 본다. 멀어지면 다음 비행기로 넘어간다
let pass = null; const pq = {}, due = V => { const [i, left] = next(V.ev, p => p.E), t0 = clock + left; let best = 1e9, t = t0; for (let s = -30; s < 90; s += .25) { if (!ops.at(i, wrap(t0 + s), pq)) continue; const d = Math.hypot(pq.x - V.p[0], pq.y - V.p[2]); if (d < best) { best = d; t = t0 + s; } } clock = wrap(t - V.ahead); pass = { i, w: 0, t: 0 }; };
function watch(V, dt) {
  if (drag || keys.free) return pass = null; pass.t += dt; const on = ops.at(pass.i, clock, pq), p = camera.position, z = (pq.z ?? 0) + 5, d = on ? Math.hypot(pq.x - p.x, pq.y + p.z, z - p.y) : 1e9;
  if (d > (V.ev === 'take' ? 850 : 1900) && pass.t > V.ahead + 4 || pass.t > (V.ev === 'take' ? 34 : 17)) return cutTo(() => { due(V); place(V); }); const ahead = V.ev === 'take' || pq.y < V.p[2] - 40, k = on && ahead && d < 950 ? V.ev === 'take' ? 1 : .55 : pass.w > 0 && ahead && on ? pass.w : 0; pass.w += (k - pass.w) * (1 - Math.exp(-dt * 2.6));
  const a = v3(V.t).sub(p), b = w1.set(pq.x - p.x, z - p.y, -pq.y - p.z), l = a.length(); if (on) a.normalize().lerp(b.normalize(), pass.w); ctl.target.copy(p).addScaledVector(a.normalize(), l);
}
const TYPE = { wide: '쌍발 광동체', quad: '4발 광동체', narrow: '협동체', cargo: '화물기' }, DO = { [ST.AIR]: '내려오는 중', [ST.IN]: '주기장으로 가는 중', [ST.PARK]: '승객 타고 내리는 중', [ST.PUSH]: '밀려 나오는 중', [ST.START]: '엔진 켜는 중', [ST.OUT]: '활주로로 가는 중', [ST.ROLL]: '이륙 활주', [ST.UP]: '올라가는 중' };
const off = new THREE.Vector3(), at = new THREE.Vector3(); let lastH = 0;
function track(i, from) {      // i번째 비행기를 따라간다. from: 비행기에서 본 카메라 자리 [앞, 위, 왼쪽](동체 길이의 배수)
  if (hero?.on) { hero.leave(); low(); }
  const o = {}; ops.at(i, clock, o); const p = site.spec[ops.P[i].k], c = Math.cos(o.h), s = Math.sin(o.h), L = p.L, [u, h, w] = from ?? (o.st === ST.UP || o.st === ST.AIR ? [-1.15, .26, .62] : o.st === ST.ROLL || o.st === ST.IN && o.v > 20 ? [.82, .16, .62] : [.95, .30, .78]); chase = i; lastH = o.h; fly = null; inside = false; ctl.enabled = true;
  at.set(o.x, o.z + p.zc, -o.y); off.set((c * u - s * w) * L, h * L, -(s * u + c * w) * L); if (camera.aspect < 1) off.multiplyScalar(1.3); ctl.target.copy(at); camera.position.copy(at).add(off); minD = L * .5;
}
function act(k, lead) {      // 시간표를 돌려 바로 보여 준다
  const V = VIEWS[view], side = V.ev === k; if (side) return cutTo(() => { due(V); keys.stop(); place(V); }); const [i, left] = next(k);
  cutTo(() => { clock = wrap(clock + left - lead); view = '비행기 따라가기'; keys.stop(); markView(view); shadowR = VIEWS[view].r; track(i, k === 'take' ? [.95, .10, .52] : k === 'land' ? [-1.05, .20, .72] : [-.52, .36, 1.0]); });
}
// 비행기가 붙어 있는 탑승구(251~254) 앞으로 옮긴 시점. 모두 비어 있으면 시간표를 돌려 한 대가 서 있는 때로 간다
const GATES = ['S1', 'S2', 'S3', 'S4'].map(n => ops.P.findIndex(p => p.s.n === n)); function atGate(V) {
  const o = {}, st = () => GATES.map(i => (ops.at(i, clock, o), [i, o.st === ST.PARK && o.since > ops.P[i].tPark + 30 ? o.push : 0])).sort((a, b) => b[1] - a[1])[0]; let [i, left] = st(); if (left < 45) { i = GATES[2]; clock = wrap(ops.P[i].t0 + ops.P[i].tPark + 60); } const x = ops.P[i].s.px, w = q => [q[0] + x, q[1], q[2]]; return { ...V, p: w(V.p), t: w(V.t) };
}
const place = V => { const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1) p1.sub(t1).multiplyScalar(V.f ? 1 : 1.25).add(t1); camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; };
function go(n, instant) {
  if (hero?.on) { hero.leave(); low(); }
  const V = VIEWS[n].gate ? atGate(VIEWS[n]) : VIEWS[n], cut = f => instant ? f() : cutTo(f), far = VIEWS[view].ev || V.ev; view = n; pass = null; keys.stop(); shadowR = V.r; markView(n); minD = V.r < 400 ? 12 : 40; if (V.hour && S.lamp < .5 && !(instant && q.has('t'))) hour = V.hour;
  if (V.chase) return cut(() => { const L = ops.P.map((p, i) => { const o = {}; ops.at(i, clock, o); return [i, o]; }), b = L.find(([, o]) => o.st === ST.ROLL || o.st === ST.UP && o.z < 400 || o.st === ST.AIR && o.z < 300) ?? L.find(([, o]) => o.st === ST.PUSH || o.st === ST.OUT || o.st === ST.IN) ?? L[0]; track(b[0]); }); chase = null;
  if (V.in) return cut(() => { const a = v3(V.t).sub(v3(V.p)); ctl.enabled = false; fly = null; yaw = Math.atan2(-a.z, a.x); pitch = Math.atan2(a.y, Math.hypot(a.x, a.z)); camera.position.copy(v3(V.p)); inside = true; });
  if (V.ev && !(instant && q.has('ops'))) return cut(() => { inside = false; due(V); place(V); });
  if (instant || inside || far) return cut(() => { inside = false; place(V); }); const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1) p1.sub(t1).multiplyScalar(V.f ? 1 : 1.25).add(t1); ctl.enabled = false; fly = flight(camera, ctl.target, p1, t1);
}
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n; const spin = toggle('#views', '자동 회전', true, () => auto = !auto);
btn('#acts', '지금 이륙', () => act('take', 3)); btn('#acts', '지금 착륙', () => act('land', 15)); btn('#acts', '밀려 나오기', () => act('push', 4)); btn('#acts', '다음 비행기', () => cutTo(() => { const L = ops.P.map((_, i) => i).filter(i => { const o = {}; return ops.at(i, clock, o) && o.z < 900; }), k = L[(L.indexOf(chase) + 1) % L.length]; view = '비행기 따라가기'; keys.stop(); markView(view); shadowR = VIEWS[view].r; track(k); }));
const nb = toggle('#acts', '기수에서 보기', false, () => { nose = !nose; if (nose && chase === null) go('비행기 따라가기'); else if (!nose && chase !== null) track(chase); return nose; });
let hour = q.has('t') ? +q.get('t') : 15.4, playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
let drag = null; renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointermove', e => { if (!drag || !inside || keys.free) return; yaw += (e.clientX - drag[0]) * .0032; pitch = Math.max(-1.05, Math.min(.9, pitch + (e.clientY - drag[1]) * .0022)); drag = [e.clientX, e.clientY]; });

const w1 = new THREE.Vector3();
// 비나 눈이 오는 동안에는 유리 천장도 그림자를 드리워, 하늘을 가리는 깊이 맵에 들게 한다. 그러지 않으면 터미널 안에 비가 든다. 그때는 해가 구름에 가려 있다
const skylight = []; for (const n in by) by[n].traverse(m => { if (m.isMesh && m.material.name === 'RoofGlass') skylight.push(m); });
function roof(on) { if (skylight[0].castShadow === on) return; for (const m of skylight) m.castShadow = on; weather.lidR = 0; shH = -9; }
function apply(dt) {
  setHour(hour); weather.update(dt, S); roof(weather.v.rain + weather.v.snow + weather.v.cover > 0); follow(U, S, sun); const n = S.night; U.uBeacon.value = S.lamp * (1.2 + 9 * Math.pow(Math.max(0, Math.sin(T * 2.1)), 6)); sun.intensity = S.power; U.uSunC.value.copy(S.col).multiplyScalar(S.power); moon.intensity = .14 * n * weather.through;
  renderer.toneMappingExposure = 1.07 + .08 * n; bloom.strength = .04 + .22 * S.lamp; envLight(hour, (.80 + .20 * S.lamp) * weather.air);
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const air = hero?.on && hero.aim(soil, SPAN), c = air ? air.at : inside ? camera.position : ctl.target, r = air ? air.r : shadowR; if (S.power > .02 && (Math.abs(hour - shH) > .035 || (air ? c.distanceTo(shC) : Math.hypot(c.x - shC.x, c.z - shC.z)) > r * .3 || sun.shadow.camera.right !== r)) { shC.set(c.x, air ? c.y : 0, c.z); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 4600 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0009; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(2300).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  init = false; showTime(hour, phase(hour), 10);
}
// 시점마다 다른 화각. 세로 화면은 이미 넓다
const lens = dt => { const V = VIEWS[view], w = nose && chase !== null ? Math.max(baseFov, 62) : camera.aspect < 1 ? V.fm ?? baseFov : V.f ?? baseFov; if (Math.abs(camera.fov - w) > .01) { camera.fov += (w - camera.fov) * (dt > 1 || inside || chase !== null ? 1 : 1 - Math.exp(-dt * 2.2)); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * px.ratio); } fovNow = camera.fov; };
// 걷고 날 때의 바닥과 막힌 곳. 앞 유리벽의 문 여섯 곳으로는 안팎을 드나든다
const DOOR = [-125, -75, -16, 16, 75, 125], door = (x, y) => DOOR.some(d => Math.abs(x - d) < 2.4) && Math.abs(y - wallY(x)) < 1.6;
const floorAt = (x, z) => { if (inside) return F3 + 1.65; const k = onDeck(x, -z); return k !== null && camera.position.y > k + .6 ? k + 1.7 : inYard(x, -z) && camera.position.y > 7 ? 9.3 : onLand(x, -z) ? hillH(x, -z) + 1.7 : 0; };
const solid = p => { const x = p.x, y = -p.z; if (inside) return !door(x, y) && blocked(x, y) || p.y > roofZ(x, y) - 3 || p.y > F3 + 1.65 + 8 && y < -90; if (door(x, y) && p.y < F3 + 4) return false; if (Math.abs(x) < 197 && y > -196 && y < 46 && p.y < roofZ(x, y) + 2.5 && (y < wallY(x) + .6 && p.y > F3 - .8 || p.y > roofZ(x, y) - 3 || y < 24 && p.y < 10.9)) return true; const k = onDeck(x, y); if (k !== null && k > 3 && p.y > k - 2 && p.y < k + .9) return true; return mass(x, y, p.y) || planes.hit(x, y, p.y) || life.trees.hit(p) || life.cars.hit(p) || life.bld.hit(x, p.y, -y, 1); };
const stopSpin = () => { auto = false; spin.setAttribute('aria-pressed', false); chase = null; if (nose) { nose = false; nb.setAttribute('aria-pressed', false); } }, walkKeys = o => moveKeys({ camera, ctl, ground: floorAt, solid, box: [-6000, 6000, -5000, 7000, 2400], ...o });
const outKeys = walkKeys({ walk: 7, max: 260, reach: 320, can: () => !fly && !inside && !nose, onStart: stopSpin }), inKeys = walkKeys({ walk: 2.8, max: 4.5, reach: 6, can: () => inside, onStart: () => { stopSpin(); ctl.enabled = true; } }); document.querySelectorAll('#keys')[1].remove();
const keys = { stop() { outKeys.stop(); inKeys.stop(); }, move(dt) { outKeys.move(dt); inKeys.move(dt); }, get free() { return outKeys.free || inKeys.free; } }; if (import.meta.env.VITE_TEST) window.__keys = { comp, step: d => step(d), get draw() { return draw; }, scene, renderer, hall, planes, life, ops, camera, ctl, THREE, ground: floorAt, solid, go, act, track, get free() { return keys.free; }, get inside() { return inside; }, get clock() { return clock; }, set clock(v) { clock = v; }, set hour(v) { hour = v; } };
const po = {};
function move(dt) {
  if (hero?.on) { hero.update(dt); U.uVeil.value = hero.veil; U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * px.ratio); const s = hero.pos.z > -1700 ? '바닷가로 옮기기' : '터미널로 옮기기'; if (jump.textContent !== s) jump.textContent = s; return; }
  const V = VIEWS[view], p = camera.position;
  if (keys.free) {      // 문을 지나면 안팎이 바뀐다
    const x = p.x, y = -p.z, now = Math.abs(x) < 194 && y < wallY(x) && y > -193 && p.y > F3 - .5 && p.y < roofZ(x, y); if (now !== inside) { inside = now; keys.stop(); minD = .5; ctl.target.copy(p).add(camera.getWorldDirection(w1).multiplyScalar(6)); if (inside) { yaw = Math.atan2(-w1.z, w1.x); pitch = Math.asin(w1.y / 6); } ctl.enabled = !inside; shadowR = 260; view = inside ? '출국장 안' : '계류장'; }
  }
  if (inside && keys.free) { keys.move(dt); const y = (F3 + 1.65 - p.y) * Math.min(1, dt * 5); p.y += y; ctl.target.y += y; ctl.update(dt); }
  else if (inside) {      // 자리에 서서 둘러본다
    const s = auto && !drag && !still ? Math.sin(T * .13) * .10 : 0, a = yaw + s, c = Math.cos(pitch); ctl.target.set(p.x + Math.cos(a) * c * 6, p.y + Math.sin(pitch) * 6, p.z - Math.sin(a) * c * 6); camera.lookAt(ctl.target);
  } else if (chase !== null && !ops.at(chase, clock, po)) { const [i] = next('land'); clock = wrap(ops.P[i].t0 - 60); cutTo(() => track(i, [-1.05, .20, .72])); }
  else if (chase !== null && nose) {
    const s = site.spec[ops.P[chase].k], c = Math.cos(po.h), n = Math.sin(po.h), u = s.xm - 2, z = po.z + s.zc + 1.2 + Math.sin(po.pitch) * u; p.set(po.x + c * u, z, -(po.y + n * u)); const e = po.pitch * .8 - .05; camera.up.set(0, 1, 0).applyAxisAngle(w1.set(c, 0, -n), po.bank ? -po.bank : 0); ctl.target.set(p.x + c * 60, p.y + Math.sin(e) * 60, p.z - n * 60); camera.lookAt(ctl.target); camera.up.set(0, 1, 0);
  } else if (chase !== null) {      // 비행기가 움직이고 도는 만큼 카메라도 옮긴다
    const s = site.spec[ops.P[chase].k], dh = Math.atan2(Math.sin(po.h - lastH), Math.cos(po.h - lastH)); lastH = po.h; at.set(po.x, po.z + s.zc, -po.y); off.subVectors(p, ctl.target).applyAxisAngle(w1.set(0, 1, 0), dh); if (auto && !drag && !still) off.applyAxisAngle(w1, dt * .02); ctl.target.copy(at); p.copy(at).add(off); if (p.y < 3) p.y = 3; for (let i = 0; i < 12 && mass(p.x, -p.z, p.y); i++) p.y += 2; ctl.minDistance = minD; ctl.maxPolarAngle = polarAbove(camera, ctl.target, 3); ctl.autoRotate = false; ctl.update(dt);
  } else {
    if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(220, d * .10)); for (let i = 0; i < 60 && (mass(p.x, -p.z, p.y) || Math.abs(p.x) < 200 && -p.z > -196 && -p.z < 46 && p.y < 46); i++) p.y += 2; if (fly.u >= 1) fly = null; }
    const g = floorAt(p.x, p.z); ctl.maxPolarAngle = polarAbove(camera, ctl.target, fly ? -1e3 : g); ctl.minDistance = minD; ctl.autoRotate = auto && !fly && !drag && !still && !!V.sway; ctl.autoRotateSpeed = (V.sway ?? 0) * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); if (pass && V.ev) watch(V, dt); ctl.update(dt);
  }
  camera.near = inside ? .2 : nose && chase !== null ? .6 : Math.min(8, Math.max(.8, 1 + (p.y - 40) * .02)); lens(init ? 9 : dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
// 탑승교: 비행기가 서면 뻗어 붙고, 밀려 나오기 전에 물러나 선다
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bo = {}, bridgeOf = site.bridge.map(b => ops.P.findIndex(p => p.s.n === b.s)), bridges = () => bridgeOf.forEach((i, k) => { let g = 0; if (ops.at(i, clock, bo) && bo.st === ST.PARK) g = ease(8, 30, bo.since - ops.P[i].tPark) * ease(28, 52, bo.push); BR.uBr.value[k].z = -.38 * (1 - g) * SIDE[k]; BR.uBr.value[k].w = -5.5 * (1 - g); });
const SIDE = site.bridge.map((b, k) => { const s = ops.P[bridgeOf[k]].s, a = s.a * Math.PI / 180, w = -(b.r[0] - s.px) * Math.sin(a) + (b.r[1] - s.py) * Math.cos(a), t = Math.cos(b.a) * -Math.sin(a) + Math.sin(b.a) * Math.cos(a); return w * t < 0 ? (w > 0 ? 1 : -1) * (Math.cos(b.a) * Math.cos(a) + Math.sin(b.a) * Math.sin(a) < 0 ? 1 : -1) : 1; });
const now = $('#now'); let said = '', wait = 0; const tell = dt => { if ((wait -= dt) > 0) return; wait = .25; let s = ''; if (chase !== null) { const P = ops.P[chase], n = planes.live[chase]; s = `${NAMES[n.liv].split('  ')[0]} · ${TYPE[P.k]} · ${DO[po.st] ?? ''} · 시속 ${Math.round(Math.abs(po.v ?? 0) * 3.6 / 5) * 5}km${po.z > 5 ? ` · 높이 ${Math.round(po.z / 10) * 10}m` : ''}`; } else { const [, a] = next('take'), [, b] = next('land'); s = `다음 이륙 ${Math.ceil(a / 5) * 5}초 뒤 · 다음 착륙 ${Math.ceil(b / 5) * 5}초 뒤`; } if (s !== said) now.textContent = said = s; };

const HB = new THREE.Box3(new THREE.Vector3(-195, F3, -20), new THREE.Vector3(195, 40, 193)); let turn = 0;
function step(dt) {
  clock = wrap(clock + dt); if (playing) hour = (hour + dt * .06) % 24; move(dt); apply(dt); bridges(); if (chase !== null) planes.live[chase].hide = nose; for (const l of planes.live) if (l.hide && !(nose && l.i === chase)) l.hide = false;
  planes.update(dt, clock, camera, S, sun); if (life.update(dt, clock, hour, S, camera)) renderer.shadowMap.needsUpdate = true; hall.update(dt, hour, camera, HB.distanceToPoint(camera.position), inside); tell(dt);
}
// 해가 진 뒤에는 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다. 바닥에 비친 모습은 두 장에 한 번 그린다
const draw = () => { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shH = -9; } if (inside && turn++ % 2 === 0) hall.reflect(renderer, camera); comp.render(); };
let last = 0; function frame(t) { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; T += dt; U.uT.value += dt; step(dt); draw(); px.tick(dt); requestAnimationFrame(frame); }
// ── 괭이갈매기 모드. 나는 곳과 부딪힐 모양, 앉을 자리는 solid.js에, 비행기를 비키는 일은 traffic.js에 있다
const twig = (() => { const g = new THREE.CylinderGeometry(.012, .030, 1, 7, 6), p = g.attributes.position; g.translate(0, -.5, 0); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + .02 * Math.sin(y * 9)); p.setZ(i, p.getZ(i) + .016 * Math.sin(y * 7)); } g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, std({ color: 0x6b5a48, roughness: .95 }, {}), 1); m.frustumCulled = m.visible = false; m.receiveShadow = true; scene.add(m); return m; })();
// 보던 화면에서 시작한다. 터미널 안이나 움직이는 비행기의 곁, 높이 한도 위를 보고 있었으면 카메라를 옮겨 두고 시작한다
const beach = shore(scene), SPAN = [60, 160, 420], seats = perches({ by, trees: life.trees, post: life.post, twig }), traffic = new Traffic(planes, ops, jet, SIDE, () => clock); let kept = null; const gate = () => { const was = { p: camera.position.clone(), t: ctl.target.clone(), view, yaw, pitch, inside, chase, nose, pass, shadowR, minD }, e = enter(camera.position, ctl.target, inside, p => traffic.clear(p)); kept = e || chase !== null ? was : null; chase = pass = null; nose = false; nb.setAttribute('aria-pressed', false); if (inside) { inside = false; ctl.enabled = true; } if (!e) return; camera.up.set(0, 1, 0); camera.position.copy(e.at); ctl.target.copy(e.at).addScaledVector(e.look, 60); ctl.target.y -= 12; camera.lookAt(ctl.target); camera.updateMatrixWorld(); view = '전체'; shadowR = VIEWS[view].r; minD = 40; markView(null); return true; };
// 나갈 때는 켜기 전의 화면으로 돌아간다. 따라가던 비행기는 그사이 움직였으므로 지금 자리에서 다시 따라가고, 활주로 시점은 다음 비행기부터 다시 본다
function home() { low(); const k = kept; kept = null; if (!k) return; view = k.view; shadowR = k.shadowR; minD = k.minD; markView(view); camera.position.copy(k.p); ctl.target.copy(k.t); if (k.pass) { due(VIEWS[view]); place(VIEWS[view]); } if (k.inside) { inside = true; ctl.enabled = false; yaw = k.yaw; pitch = k.pitch; } if (k.chase !== null) { track(k.chase); nose = k.nose; nb.setAttribute('aria-pressed', nose); } }
function low() { shH = -9; U.uVeil.value = U.uFly.value = 0; beach.visible = false; }      // 끄거나 다른 시점으로 갈 때 날기에만 쓰는 것을 거둔다
hero = new Character({ Hero: Gull, label: '갈매기 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std, comp, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*vec3(.30,.26,.235);', clip: 1, bird: { swift: 40, top: 190, perch: seats, zone: (x, z) => traffic.zone(x, hero.pos.y, z), flee: (x, y, z) => !!traffic.near(x, y, z, 14), evade: traffic }, solid: { chunks: chunks({ by, bld: life.bld, shore: beach, roads: life.roads, gse: life.gse, traffic }, seats), ground: soil, water, gap: .3, round: rounds(life), wires: wires(life) }, limit: LIMIT, ban: (x, z, y) => !!traffic.near(x, y ?? 0, z, 20),
  start: () => ({ at: [-150, 70, -330], yaw: -.9 }), home: was => (kept?.p ?? was.position).y > 300 ? { at: [100, 80, -470], yaw: -1.8, op: .08 } : null, before: gate, onStart: () => { fly = null; keys.stop(); shH = -9; U.uFly.value = 1; beach.visible = true; }, onStop: home });
// 멀리 떨어진 바닷가와 터미널 사이를 단추로 빨리 오간다. 나가기를 누르면 처음 켜기 전의 화면으로 돌아간다
const jump = $('#jump'); jump.onclick = () => { jump.blur(); cutTo(() => { const { back, eyes } = hero, k = kept, [p, t] = hero.pos.z > -1700 ? [[40, 26, 3290], [-30, 14, 3390]] : [[-70, 48, 400], [-30, 34, 300]]; hero.leave(); camera.position.copy(v3(p)); ctl.target.copy(v3(t)); camera.lookAt(ctl.target); camera.updateMatrixWorld(); hero.start(eyes); hero.back = back; kept = k; }); };
// 가로등과 계류장의 높은 등. 비와 눈이 그 둘레에서 빛난다
const LAMPS = [...life.post.map(([x, y, z, a]) => [x - Math.sin(a) * 1.7, z + 9, -(y + Math.cos(a) * 1.7), 1]), ...life.mast.map(([x, y, h]) => [x, h, -y, 2.4])];
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, dome: [sky.geometry, envMat], grove: life.trees, lamps: () => LAMPS, mist: () => inside ? 0 : 1, mirror: () => hall.mirror, day: { get: () => hour, set: h => { hour = h; }, elevation },
  picked: k => { if (k === 'rainbow' && !hero.on && (inside || chase !== null || VIEWS[view].ev)) go('전체', true); }, look: () => { if (hero.on || fly || inside || chase !== null) return false; stopSpin(); keys.stop(); return true; },
  bow: () => { go('T2 정면', true); return { eye: [176.9, 52.4, 271.9], to: [-16, 50, 42], hour: 7.5 }; } });      // 무지개는 아침에 관제탑과 터미널 위에 선다
size(); setHour(hour); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); if (import.meta.env.VITE_TEST && q.has('cam')) { const c = q.get('cam').split(',').map(Number); chase = null; if (c[7]) { inside = true; ctl.enabled = false; const a = v3(c.slice(3, 6)).sub(v3(c)); yaw = Math.atan2(-a.z, a.x); pitch = Math.atan2(a.y, Math.hypot(a.x, a.z)); } else inside = false; camera.position.copy(v3(c)); ctl.target.copy(v3(c.slice(3))); minD = 1; if (c[6]) VIEWS[view] = { ...VIEWS[view], f: c[6], chase: 0 }; }
T = U.uT.value = 3; step(.016); // 출국장 바닥에 비친 모습도 첫 화면 뒤에 준비한다. 멀어서 숨겨 둔 물건과 사람까지 보이게 하고 적는다
const floor = () => { const L = [hall.root, hall.far, hall.people.root], was = L.map(o => o.visible); for (const o of L) o.visible = true; hall.reflect(renderer, camera); L.forEach((o, i) => o.visible = was[i]); };
const { rest } = await warm(renderer, scene, camera, comp, { draw, more: [floor] }); turn = 0; draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { weather, THREE, renderer, scene, camera, comp, ctl, sun, U, px, frame, by, planes, life, hall, ops, hero, beach, style, S, VIEWS, go, act, track, soil, water, traffic, set hour(h) { hour = h; }, get inside() { return inside; }, get clock() { return clock; }, set clock(v) { clock = v; } };
ready(); rest.then(() => renderer.compileAsync(beach, camera, scene)).then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
