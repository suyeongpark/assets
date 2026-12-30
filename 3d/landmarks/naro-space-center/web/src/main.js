import * as THREE from 'three';
import glb from '../../naro_space_center.glb?gz';
import { S, setHour, phase, elevation } from './day.js';
import { U, std, v3 } from './look.js';
import { ASL, SEA, RE, top, onPlat, inPoly, D } from './data.js';
import { sky, envMat, dome, starPx, stars, axes } from './globe.js';
import { Land } from './land.js';
import { Mission, MISSIONS, PAD, swing, ss, clamp } from './mission.js';
import { Rocket, dress, cutPlane } from './rocket.js';
import { Pad } from './pad.js';
import { Flame } from './fire.js';
import { Smoke } from './smoke.js';
import { VIEWS, director } from './shots.js';
import { Life } from './life.js';
import { Rooms } from './rooms.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, cleanPass, loadGlb, warm } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, showPlay, cutTo, ready } from '../../../../shared/ui.js';
import { say, t } from '../../../../shared/locale.js';
import { follow } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';

const still = q.get('play') === '0', V = (...a) => new THREE.Vector3(...a), RUNS = Object.fromEntries(Object.keys(MISSIONS).map(k => [k, new Mission(k)])), TEST = import.meta.env.VITE_TEST;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .5, 6e4); renderer.localClippingEnabled = true; scene.add(sky, dome);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0xa8bcff, 0); moon.position.set(-.45, .7, .5); scene.add(moon);
const fireL = new THREE.PointLight(0xff9a4a, 0, 0, 2); scene.add(fireL);
const { scene: root } = await loadGlb(glb, true); root.updateMatrixWorld(true); dress(root); const ground = new THREE.Group(); scene.add(ground); ground.add(root);
const rocket = new Rocket(root), pad = new Pad(root, rocket); scene.attach(rocket.g); const land = new Land(ground, sun), smoke = new Smoke(scene);
const flames = [new Flame(rocket.G.S1, -9, .52, true), new Flame(rocket.G.S2, 18.75 - 27, .95, false), new Flame(rocket.G.S3, 33.05 - 37, .44, false)];
const rooms = new Rooms(root, renderer, scene), life = new Life(ground, root, sun, pad, land);
// 멀리 간 로켓: 땅에서 올려다볼 때는 빛점으로 보인다
const dot = new THREE.Sprite(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: V() } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy*2.; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 v; uniform vec3 uC; void main(){ float r=length(v), a=max(0.,1.-r); gl_FragColor=vec4(uC*(a*a*a*.5+smoothstep(.3,.05,r)*2.),1.); }' })); dot.frustumCulled = false; dot.renderOrder = 10; dot.visible = false; scene.add(dot);
const envLight = skyLight(renderer, scene, sky, envMat);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .6, .95); comp.insertPass(cleanPass(), 1); { const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); } comp.renderTarget1.samples = 0;
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { minDistance: 5, maxDistance: 2600, rotateSpeed: .5 }); let tall = false, Hpx = 800, ratio = 1;
const { px, size } = fitWindow({ renderer, comp, camera, fov: t => (tall = t) ? 56 : 40, lift: .4, after: (w, h, r) => { starPx.value = r; Hpx = h; ratio = r; }, draw: () => draw() });
const FIRST = '중계'; let fly = null, view = FIRST, auto = true, clockT = 0, shift = 0, drag = false, yaw = 0, pitch = 0, inSky = false, run = MISSIONS[q.get('m')] ? q.get('m') : '4차', M = RUNS[run], p = 0, T = 0, playing = !still, f = M.fly(0), hour = 0, cutOn = q.get('cut') === '1', shotKey = '', far = 0;
const spot = V(), aim = V(), axis = V(0, 1, 0), fwd = V(0, 0, 1), side = V(1, 0, 0), qa = new THREE.Quaternion(), m3 = new THREE.Matrix3(), tmp = V(), box = [-1950, 2600, -3100, 2400, 900], roomOf = n => root.getObjectByName(n);
const place = (r, a) => V(a[0], a[2], -a[1]).applyMatrix4(roomOf(r).matrixWorld);
function go(n, instant) {
  const W = VIEWS[n], was = VIEWS[view]; view = n; keys.stop(); markView(n); yaw = pitch = 0; fly = null; if (W.still) { shotKey = ''; return instant ? null : cutTo(() => {}); }
  const set = () => { if (W.follow) { locate(); camera.position.copy(aim).addScaledVector(fwd, W.rel[0]).addScaledVector(side, W.rel[1]); camera.position.y += W.rel[2]; ctl.target.copy(aim); const g = inSky ? -1e9 : top(camera.position.x, camera.position.z) + 2; if (camera.position.y < g) camera.position.y = g; } else { const [a, b] = ends(W, n); camera.position.copy(a); ctl.target.copy(b); } ctl.enabled = true; };
  if (instant || W.follow || W.room || was.still || was.follow || was.room) return instant ? set() : cutTo(set); const [a, b] = ends(W, n); if (camera.position.distanceTo(a) > 900) return cutTo(set); fly = flight(camera, ctl.target, a, b);
}
const ends = (W, n) => { const a = W.room ? place(W.room, W.p) : v3(W.p), b = W.room ? place(W.room, W.t) : v3(W.t); if (tall && n === '전체') a.sub(b).multiplyScalar(1.5).add(b); return [a, b]; };
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const spin = toggle('#opts', 'ui.spin', true, () => auto = !auto), slice = toggle('#opts', 'view.단면', cutOn, () => { cutOn = !cutOn; if (cutOn && VIEWS[view].still) go('발사대'); return cutOn; });
// 회차와 단계
const KEYS = M.segs.filter(s => s.key).map(s => s.key); for (const k of KEYS) btn('#steps', 'key.' + k, () => { p = M.step(k); setPlay(true); }).dataset.s = k;
function pick(n) { const k = M.segs.indexOf(M.seg(p)), s = M.seg(p), u = (p - s.p0) / (s.p1 - s.p0); run = n; M = RUNS[n]; const e = M.segs[k]; p = e.p0 + u * (e.p1 - e.p0); shift = 0; mark('#runs button', b => b.dataset.r === n); marks(); land.season(M.season); }
for (const n in RUNS) { const b = btn('#runs', 'run.' + n, () => pick(n), '', 'date.' + n); b.dataset.r = n; }
const marks = () => $('#track .marks').replaceChildren(...M.segs.filter(s => s.key).map(s => { const e = document.createElement('span'); e.style.left = `${(s.p0 / M.long * 100).toFixed(2)}%`; say(e, 'mark.' + s.key); return e; }));
const setPlay = v => { playing = v; showPlay(v); }; $('#play').onclick = () => { if (!playing && p >= M.long - .01) p = 0; setPlay(!playing); }; $('#prog').oninput = e => { p = e.target.value / 1000 * M.long; }; $('#hour').oninput = e => { shift = e.target.value - M.hour(T); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('#play').onclick(); } });
renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false); renderer.domElement.addEventListener('pointermove', e => { if (drag && VIEWS[view].still) { yaw = clamp(yaw - e.movementX * .003, -1.2, 1.2); pitch = clamp(pitch - e.movementY * .0025, -.6, .6); } });

// ── 로켓의 자리와 방향. 카메라가 25km보다 높이 따라가면 화면의 원점을 로켓으로 옮긴다: 큰 수를 셈하다가 떨리는 일이 없다
let geo = M.geo(0);
function locate() {
  f = M.fly(T); geo = M.geo(f.dist); const follow_ = VIEWS[view].follow || VIEWS[view].still, sky_ = !!follow_ && !(VIEWS[view].still && !VIEWS[view].board && !shot?.rel) && f.alt > 25000; if (sky_ !== inSky) { inSky = sky_; ground.visible = !sky_; envLight.reset(); shH = -99; }
  const az = inSky ? geo.az : PAD.az; fwd.set(Math.sin(az), 0, -Math.cos(az)); side.set(-fwd.z, 0, fwd.x); axis.copy(fwd).multiplyScalar(Math.cos(f.pitch)); axis.y = Math.sin(f.pitch);
  if (T > 0) { const g = rocket.g; g.quaternion.setFromUnitVectors(tmp.set(0, 1, 0), axis); g.scale.setScalar(1); if (inSky) g.position.set(0, 0, 0); else g.position.copy(fwd).multiplyScalar(f.dist).setY(f.alt + rocket.base); }
  rocket.g.updateMatrixWorld(true); aim.set(0, rocket.focus(M, T), 0).applyMatrix4(rocket.g.matrixWorld);
}
let shot = null; const S_ = { lead: (x, y, k) => [aim.x * k, -aim.z * k, Math.max(y, aim.y * k)] };
const solid = P => { if (inSky) return P.distanceTo(aim) < 4; const r = VIEWS[view].room; if (r) { tmp.copy(P).applyMatrix4(m4.copy(roomOf(r).matrixWorld).invert()); return r === 'Mab' ? Math.abs(tmp.x) > 64.5 || Math.abs(tmp.z) > 14.2 || tmp.y > 13 || Math.abs(tmp.z + 8.6) < 4 && tmp.x < 2 && tmp.x > -54.5 && tmp.y < 5.2 || Math.abs(tmp.x - 17) < 7.4 && Math.abs(tmp.z + 8.4) < 3 && tmp.y < 4 : Math.abs(tmp.x) > 12.2 || Math.abs(tmp.z) > 9 || tmp.y > 6.6; } if (Math.abs(P.x - 15.5) < 7 && Math.abs(P.z - 9) < 7 && P.y < 50 && P.y > 3) return true; if (T <= 0 && pad.k > .5 && Math.hypot(P.x, P.z) < 3.2 && P.y < 50) return true; return P.y < 80 && (land.hit(P) || life.hit(P)); }, m4 = new THREE.Matrix4();
const floor = (x, z) => { if (inSky) return -1e9; const r = VIEWS[view].room; if (r) return roomOf(r).getWorldPosition(tmp2).y + 1.3; if (Math.abs(x - .135 * z) < 4 && z > 5 && z < 36) return -7; return Math.max(SEA + 2, onPlat(x, z) ? 0 : top(x, z)) + 1.5; }, tmp2 = V();
const keys = moveKeys({ camera, ctl, ground: floor, box, walk: 7, max: 160, reach: 260, solid, can: () => !fly && !VIEWS[view].still, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
const inBox = r => r ? [-1e9, 1e9, -1e9, 1e9, 1e9] : [-1950, 2600, -3100, 2400, 900];
let wide = 40;
function move(dt) {
  const W = VIEWS[view], c = camera.position; let near = W.near ? .12 : .4, fov = W.fov ?? 40; Object.assign(box, inSky ? [-900, 900, -900, 900, 900] : inBox(W.room));
  if (W.still) {
    ctl.enabled = false; let P, A; if (W.board) { P = V(-1.9, 33.6, 1.5).applyMatrix4(rocket.g.matrixWorld); A = V(-1.1, 0, .4).applyMatrix4(rocket.g.matrixWorld); camera.up.set(-1, 0, .25).transformDirection(rocket.g.matrixWorld); near = .1; }
    else { const s = shot; fov = s.fov; const X = a => s.room ? place(s.room, a) : v3(a), foc = s.t === 'truck' ? pad.mid : s.t === 'rocket' ? aim : null; A = foc ? foc.clone() : v3(s.t); if (s.rel) { P = aim.clone().addScaledVector(fwd, s.rel[0]).addScaledVector(side, s.rel[1]); P.y += s.rel[2]; } else if (s.track) { const e = pad.truck.matrixWorld.elements; P = pad.mid.clone().add(V(e[0], 0, e[2]).multiplyScalar(s.track[0])).add(V(e[8], 0, e[10]).multiplyScalar(s.track[1])); P.y = Math.max(P.y + s.track[2], top(P.x, P.z) + 16); } else P = X(s.p); if (!inSky && !s.room) P.y = Math.max(P.y, floor(P.x, P.z) + .4); if (s.cap) A.lerp(place('Mab', s.cap), .5); camera.up.set(0, 1, 0); }
    c.copy(P); tmp.copy(A).sub(P); const L = tmp.length(); tmp.applyAxisAngle(camera.up, yaw); tmp2.crossVectors(tmp, camera.up).normalize(); tmp.applyAxisAngle(tmp2, pitch); ctl.target.copy(P).add(tmp); camera.lookAt(ctl.target); camera.up.set(0, 1, 0); if (!drag) { yaw *= Math.exp(-dt * .8); pitch *= Math.exp(-dt * .8); } if (!W.board && !inSky) near = clamp(L * .01, .3, 12);
  } else {
    if (W.follow && !keys.free) { tmp.copy(c).sub(ctl.target); ctl.target.copy(aim); c.copy(aim).add(tmp); }
    if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(110, d * .14)); if (fly.u >= 1) fly = null; }
    const g = floor(c.x, c.z) - .2, D0 = c.distanceTo(ctl.target); ctl.maxPolarAngle = fly ? Math.PI : inSky ? Math.PI - .05 : polarAbove(camera, ctl.target, g); ctl.minDistance = W.near ?? 14; ctl.maxDistance = W.room ? { Mab: 52, Mdc: 17 }[W.room] : W.follow ? (inSky ? 700 : 1500) : 2600;
    ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = W.sway * Math.cos(clockT * .13); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); if (!fly && !keys.free && c.y < g) c.y = g;
    if (!inSky && !W.room && (keys.free ? c.y - g > 6 : D0 > 30)) near = keys.free ? .5 : clamp(D0 * .012, .3, 12);
  }
  if (W.rise && !fly && !keys.free) { const k = ss(1.5, 8, T) * (1 - ss(15, 23, T)); fov += W.rise[0] * k; camera.rotateX(W.rise[1] * k); }
  if (tall) fov = Math.min(84, fov * 1.42); camera.near = near; camera.far = inSky ? 3e4 : 6e4; if (Math.abs(camera.fov - fov) > .01) camera.fov = fov; U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (Hpx * ratio); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
const CEIL = V(.22, 1, .16).normalize(), shR = V(), FLOODS = V(-.62, .46, .64).normalize(); let wasKey = false, shH = -99, envKey = '', shT = 0; const shC = V(1e9, 0, 0);
function light(dt) {
  const W = VIEWS[view], h = Math.max(1.6, camera.position.y + ASL + (inSky ? f.alt + 1.25 : 0)); setHour(hour, run); if (inSky) { swing(m3, geo.la, geo.lo); S.sun.applyMatrix3(m3); S.eq.premultiply(m3); } U.uH.value = h; U.uFar.value = +inSky; const la = inSky ? geo.la : PAD.la - camera.position.z / RE, lo = inSky ? geo.lo : PAD.lo + camera.position.x / RE / Math.cos(PAD.la); axes(U.uGeo.value, la, lo); U.uKm.value.set((lo - PAD.lo) * RE * Math.cos(PAD.la) * .001, (PAD.la - la) * RE * .001);
  const space = ss(3e4, 9e4, h); U.uStar.value = space; stars(Math.max(S.night, space * .5)); U.uVeil.value = Math.exp(-(((h - 2600) / 150) ** 2)) * .55; follow(U, S, sun, .35); U.uLow.value = S.low; const lit = Math.max(S.lamp, inSky ? space * .0 : 0); U.uFlood.value = S.lamp * (1 - ss(25, 45, T)) * +!inSky + (inSky ? S.night * .30 : 0);
  // 공기가 옅은 곳에서는 햇빛이 물들지 않고 더 세다
  if (space > 0) { S.col.lerp(tmp.set(1, .97, .93), space); S.power += (3.3 * ss(-.35, -.2, S.sun.y + .0) - S.power) * space * +(S.sun.y > -.4); sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); } U.uSunC.value.copy(S.col).multiplyScalar(S.power); const key_ = !inSky && !W.room && S.power < .04 && S.lamp > .2; U.uKey.value = +key_; sun.intensity = key_ ? 2.1 * U.uFlood.value : S.power; if (key_) sun.color.setRGB(1, .95, .86, THREE.LinearSRGBColorSpace); if (W.room) { sun.intensity = W.room === 'Mab' ? 1.5 : .55; sun.color.setRGB(1, .97, .92, THREE.LinearSRGBColorSpace); moon.intensity = 0; } if (key_ !== wasKey) { wasKey = key_; shH = -99; } moon.intensity = W.room ? 0 : .16 * S.night + (inSky ? 2.3 * S.night : 0);
  const burn = M.burn(T), b = Math.max(...burn), y = burn[0] > .01 ? -9 : burn[1] > .01 ? 15 : 31; tmp.set(0, y, 0).applyMatrix4(rocket.g.matrixWorld); const flick = 1 + .07 * Math.sin(clockT * 41) + .05 * Math.sin(clockT * 67.3), pw = b * flick * (burn[0] > .01 ? 1 : .12); if (!inSky && T < 4) { const k = 1 - ss(.5, 4, T); tmp.x += 2.4 * k; tmp.z += 17 * k; tmp.y = Math.max(tmp.y, 2.4); } U.uFire.value.set(tmp.x, tmp.y, tmp.z, pw * (inSky ? .5 : 2.6)); fireL.position.copy(tmp); fireL.intensity = pw * (inSky ? 900 : 9500 - 6000 * (1 - ss(.5, 5, T))) * (.22 + .78 * U.uNight.value); fireL.visible = true;
  const thin = 1 - Math.exp(-Math.max(0, f.alt - 1500) / 26000); burn.forEach((v, i) => { rocket.g.updateMatrixWorld(true); flames[i].set(v * flick, i ? Math.max(.94, thin) : thin, inSky ? 1e4 : (rocket.g.position.y + (f.alt < 60 ? 6.6 : 0)) / Math.max(.25, axis.y), camera); });
  const n = U.uNight.value; renderer.toneMappingExposure = 1.0 + .75 * n * (1 - space * .5) - .08 * S.low - .14 * space * (1 - n); bloom.strength = .06 + .22 * S.lamp * (1 - .45 * b) + .10 * space; const inside = +!!(W.room || shot?.room && 0); U.uIn.value = +!!W.room; { const d = tmp.distanceTo(camera.position), k = b * (inSky ? 0 : 1 - ss(20, 130, d)); renderer.toneMappingExposure *= 1 - (.22 + .40 * n) * k; bloom.strength *= 1 - .55 * k; } if (W.room) { bloom.strength = .10; renderer.toneMappingExposure = 1.0; }
  const key = run + inSky + (space > .5) + U.uIn.value + Math.round(Math.log2(h) * (inSky ? 1 : 0)); if (key !== envKey) { envKey = key; envLight.reset(); } envLight(hour + shift * 0, (W.room ? .25 : .82) + .7 * n * +!W.room, S.low > .02 ? .10 : .35);
  dot.visible = false; if (!inSky && T > 0) { const d = tmp.setFromMatrixPosition(rocket.g.matrixWorld).distanceTo(camera.position); far = d; if (d > 9000 && b > .02) { const dir = tmp.clone().sub(camera.position).normalize(), R = 9000; dot.visible = dir.y > -.01; dot.position.copy(camera.position).addScaledVector(dir, R); const w = Math.max(R * U.uPx.value * 7 * ratio, 160 * R / d); dot.scale.set(w, w, 1); dot.material.uniforms.uC.value.set(1.6, 1.25, .85).multiplyScalar(b * (1 - ss(3e5, 9e5, d)) * Math.min(3, 3e4 / d + .5)); } } rocket.g.visible = inSky || far < 4e4 || T <= 0;
  // 그림자. 로켓이나 장비가 움직이는 동안에는 화면마다 다시 그린다
  const rm = W.room ? { Mab: 13, Mdc: 6.4 }[W.room] : 0, c = rm ? roomOf(W.room).getWorldPosition(shR) : inSky ? aim : W.still ? (shot?.t === 'truck' ? pad.mid : aim.y < 160 ? shC0 : ctl.target) : ctl.target, R = inSky ? 44 : W.still ? (shot && !shot.rel && !shot.track && camera.position.distanceTo(ctl.target) > 170 ? 260 : 95) : keys.free ? Math.max(W.r, 160) : W.r, act = playing && (inSky ? T < M.end : (T < M.armsIn[1] || T > M.armsOut[0]) && T < 14); const mv = c.distanceTo(sun.target.position); shT += dt;
  if (Math.abs(hour - shH) > (shT > .1 ? .04 : 1.5) || mv > R * .3 || sun.shadow.camera.right !== R || act && shT > (T < -900 ? .075 : .03) && sun.intensity > .05) { shT = 0; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: rm ? 0 : 10, far: rm ? 60 : 2600 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = R * .0014; sun.target.position.copy(c); sun.position.copy(rm ? CEIL : key_ ? FLOODS : S.sun); if (!inSky) sun.position.y = Math.max(.02, sun.position.y); sun.position.multiplyScalar(rm || 1300).add(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; } else { sun.position.copy(rm ? CEIL : key_ ? FLOODS : S.sun).multiplyScalar(rm || 1300).add(sun.target.position); }
  // 단면: 카메라 쪽 절반을 잘라 낸다
  if (cutOn) { tmp.setFromMatrixPosition(rocket.g.matrixWorld); const d = camera.position.clone().sub(aim); d.addScaledVector(axisNow(), -d.dot(axisNow())).normalize(); cutPlane.setFromNormalAndCoplanarPoint(d.negate(), tmp); } else cutPlane.constant = 1e9; rocket.cut = cutOn; rocket.level();
}
const shC0 = V(0, 18, 0), axN = V(), axisNow = () => axN.set(0, 1, 0).transformDirection(rocket.g.matrixWorld);
const pad2 = n => String(n).padStart(2, '0'), sign = T => { const s = Math.abs(Math.trunc(T)); const d = Math.floor(s / 86400), sign = T < 0 ? '-' : '+', time = `${pad2(Math.floor(s / 3600) % 24)}:${pad2(Math.floor(s / 60) % 60)}:${pad2(s % 60)}`; return d ? t('data.일', { sign, d, time }) : `T${sign}${time}`; };
let uiT = 0; function show() {
  const s = M.seg(p), sec = Math.floor(((hour % 24 + 24) % 24) * 3600 + 1e-3), r = (s.b - s.a) / (s.p1 - s.p0); $('#clock b').textContent = `${pad2(Math.floor(sec / 3600))}:${pad2(Math.floor(sec / 60) % 60)}:${pad2(sec % 60)}`; say($('#clock span'), 'seg.' + s.name, { sat: 'sat.' + run }); const L = [['발사 시각', sign(T)]]; if (T > 0) L.push(['고도', f.alt < 10000 ? Math.round(f.alt).toLocaleString(LOCALE.lang) + ' m' : (f.alt / 1000).toFixed(1) + ' km'], ['빠르기', f.v < 1000 ? Math.round(f.v) + ' m/s' : (f.v / 1000).toFixed(2) + ' km/s']); L.push(['흐름', r < 1.4 ? t('data.실제 빠르기') : t('data.배', { n: r < 20 ? r.toFixed(0) : Math.round(r / 10) * 10 })]); $('#data').innerHTML = L.map(([a, b]) => `<i>${t('data.' + a)}</i><em>${b}</em>`).join('');
  const e = $('#prog'); if (document.activeElement !== e || playing) e.value = p / M.long * 1000; e.style.setProperty('--at', p / M.long * 100 + '%'); $('#hour').value = ((hour % 24) + 24) % 24; let k = null; for (const x of M.segs) if (x.key && p >= x.p0 - 1.3) k = x.key; if (T < -0 && k === '이륙') k = '점화'; mark('#steps button', b => b.dataset.s === k);
}
addEventListener('lang', show);
function step(dt) {
  if (playing) { p = Math.min(M.long, p + dt); if (p >= M.long) setPlay(false); } T = M.T(p); hour = M.hour(T) + shift; f = M.fly(T); shot = VIEWS[view].still && !VIEWS[view].board ? director(M, T, p, S_) : null;
  pad.update(M, T); rocket.pose(M, T, M.burn(T)); locate(); if (shot) shot = director(M, T, p, S_); U.uFrost.value = M.frost(T);
  const vents = VENT.map(([x, y, z, dx, dz]) => { const v = tmp.set(x, y, z).applyMatrix4(rocket.g.matrixWorld); return { x: v.x, y: v.y, z: v.z, dx, dz }; }); move(dt); const off = inSky ? tmp.copy(fwd0).multiplyScalar(f.dist).setY(f.alt + 1.25).clone() : tmp.set(0, 0, 0).clone(); smoke.update(M, T, camera, off, inSky, clockT, vents, rocket.g);
  if (!inSky) { life.update(dt, clockT, hour, camera, T, M, view, run); if (land.update(dt, camera)) shH = -99; } rooms.update(dt, { M, T, f, view, S, camera, p }); light(dt);
}
const fwd0 = V(Math.sin(PAD.az), 0, -Math.cos(PAD.az)), VENT = [[-1.7, 16.9, .5, -1, .2], [-1.2, 30.6, .5, -1, .3], [1.1, 38.3, .8, .5, .8], [-1.6, 9.4, -.6, -1, -.4]];
size(); let last = 0; const draw = () => { rooms.render(renderer); comp.render(); };
function frame(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; clockT += dt; U.uT.value += dt; step(dt); draw(); if ((uiT -= dt) < 0) { uiT = .08; show(); } px.tick(dt); requestAnimationFrame(frame); }
marks(); mark('#runs button', b => b.dataset.r === run); land.season(M.season); setPlay(playing); clockT = U.uT.value = 3;
p = q.has('p') ? +q.get('p') : q.has('T') ? M.at(+q.get('T')) : M.at(-9); T = M.T(p); if (q.has('t')) shift = +q.get('t') - M.hour(T);
pad.update(M, T); shot = director(M, T, p, S_); locate(); shot = director(M, T, p, S_); go(VIEWS[q.get('v')] ? q.get('v') : FIRST, true); if (TEST && q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(v3(c)); ctl.target.copy(v3(c.slice(3))); }
step(.016); show(); await warm(renderer, scene, camera, comp, { draw, more: [() => rooms.render(renderer, true)] }); draw(); renderer.getContext().finish(); ready(); requestAnimationFrame(frame);
if (TEST) window.__pg = { scene, camera, ctl, renderer, U, S, life, land, rocket, pad, smoke, M: () => M, at: (t, v) => { p = M.at(t); if (v) go(v, true); step(.016); step(.016); }, go, spinAt: a => { const o = camera.position.clone().sub(ctl.target).applyAxisAngle(V(0, 1, 0), a); camera.position.copy(ctl.target).add(o); step(1e-4); }, info: () => ({ T, p, inSky, h: U.uH.value, alt: f.alt, cam: camera.position.toArray(), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }), set: (o) => { if ('p' in o) p = o.p; if ('shift' in o) shift = o.shift; if ('auto' in o) auto = o.auto; if ('play' in o) setPlay(o.play); if ('run' in o) pick(o.run); if ('hour' in o) shift = o.hour - M.hour(T); step(1e-4); step(1e-4); } };
