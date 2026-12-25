import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { S, DATES, setHour, phase, sunriseHour, azimuth } from './day.js';
import { U } from './look.js';
import { sky, skyMat, dome, starPx, turn } from './sky.js';
import { Sea } from './sea.js';
import { D, build, height } from './land.js';
import { Life } from './life.js';
import { moveKeys } from '../../../../shared/move-keys.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), still = q.get('play') === '0';
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 2, 70000); scene.add(sky, dome);
const envScene = new THREE.Scene(); { const e = skyMat.clone(); e.uniforms = { ...skyMat.uniforms, uEnv: { value: 1 } }; const m = new THREE.Mesh(sky.geometry, e); m.frustumCulled = false; envScene.add(m); } const pmrem = new THREE.PMREMGenerator(renderer); let env = null, envH = -99;
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x9fb8ff, 0); moon.position.set(-.35, .62, .70); scene.add(moon);
const { hide, can, sil, lod } = build(scene), life = new Life(scene), sea = new Sea(scene, [...hide, life.im, dome]);

// ── 화면 합성과 조작
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .6, .92); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass());
const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, enablePan: false, minDistance: 30, maxDistance: 3600, zoomSpeed: .7, rotateSpeed: .5 });
let ratio = Math.min(devicePixelRatio, 1.5);
function size() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 56 : 36; const lift = $('#panel').offsetHeight * .40; camera.setViewOffset(w, h, 0, lift, w, h); camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); sea.size(w * ratio, h * ratio); starPx.value = ratio; U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * ratio); } addEventListener('resize', size);
// 시점: 카메라 [x, y(북), 높이], 바라볼 곳, 흔들림, 그림자 반경. '해돋이'는 계절마다 해가 봉우리 오른쪽 어깨 곁에서 떠오르도록 자리를 고른다
let season = DATES[q.get('s')] ? q.get('s') : '봄';
const up = D['way.up'], VIEWS = {
  '해돋이': { sunrise: true, r: 900, sway: .05 }, '광치기 해변': { p: [-1572, -838, 3.6], t: [-10, 10, 52], r: 620, sway: .08 }, '하늘에서': { p: [1330, 690, 560], t: [-120, -90, 150], r: 640, sway: .5 }, '정상에서': { p: [-156.5, 118.5, 158.4], t: [96, -36, 84], r: 420, sway: .10 },
  '절벽 앞바다': { p: [905, -610, 7], t: [215, -110, 60], r: 460, sway: .22, bob: 1 }, '오르는 길': { p: [-392, 424, 33.6], t: [-128, 160, 100], r: 330, sway: .10 }, '우뭇개': { p: [-318, 500, 32], t: [-60, 240, 66], r: 330, sway: .14 }, '유채꽃밭': { p: [-1622, -512, 8.6], t: [-60, 20, 70], r: 420, sway: .06 }
};
function spot(n) { const V = VIEWS[n]; if (!V.sunrise) return V; const az = azimuth(sunriseHour(season, 1.5), season) * Math.PI / 180, ux = Math.sin(az), uy = Math.cos(az), cone = [70, -20]; let p; if (az < 1.2) p = [-1330, -1010, 5]; else p = [-1440, -560, 3.6]; const ca = Math.atan2(cone[0] - p[0], cone[1] - p[1]), m = Math.min(ca + .36, ca * .42 + az * .58); return { ...V, p, t: [p[0] + Math.sin(m) * 1600, p[1] + Math.cos(m) * 1600, 118] }; }
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]); let fly = null, view = '해돋이', auto = true, T = 0, shadowR = 620, shH = -99, drag = false; const shC = new THREE.Vector3(1e9, 0, 0), cut = $('#cut');
const cutTo = f => { cut.style.transition = 'none'; cut.style.opacity = 1; f(); requestAnimationFrame(() => requestAnimationFrame(() => { cut.style.transition = ''; cut.style.opacity = 0; })); };
function go(n, instant) {
  const V = spot(n); view = n; keys.stop(); shadowR = V.r; document.querySelectorAll('#views button[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n)); if (V.sunrise && !q.has('t')) hour = sunriseHour(season, -1.6);
  const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1 && n === '하늘에서') p1.sub(t1).multiplyScalar(1.25).add(t1); const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; if (instant) return f(); if (camera.position.distanceTo(p1) > 1500 || Math.min(p1.y, camera.position.y) < 60 && camera.position.distanceTo(p1) > 420) return cutTo(f);
  fly = { p0: camera.position.clone(), t0: ctl.target.clone(), p1, t1, u: 0 };
}
const btn = (box, label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => fn(b); $(box).append(b); return b; }, press = (box, k, v) => document.querySelectorAll(`${box} button`).forEach(b => b.setAttribute('aria-pressed', b.dataset[k] === String(v)));
let hour = 6; for (const n in VIEWS) btn('#views', n, () => { q.delete('t'); go(n); }).dataset.v = n; const spin = btn('#views', '자동 회전', b => { auto = !auto; b.setAttribute('aria-pressed', auto); }); spin.setAttribute('aria-pressed', true);
const C = { // 풀 어두운 쪽, 밝은 쪽, 잔디밭, 덤불, 해송, 유채꽃, 억새, 눈
  봄: [[.070, .105, .025], [.185, .195, .060], [.135, .175, .045], [.042, .070, .018], [.026, .048, .016], 1, 0, 0], 여름: [[.050, .098, .018], [.115, .165, .036], [.100, .155, .034], [.027, .056, .013], [.021, .044, .014], 0, .38, 0], 가을: [[.150, .110, .036], [.330, .235, .090], [.290, .215, .082], [.066, .064, .020], [.026, .042, .015], 0, 1, 0], 겨울: [[.140, .106, .050], [.262, .204, .106], [.270, .210, .110], [.044, .050, .021], [.024, .038, .016], 0, .72, .16]
}, SK = ['uGrA', 'uGrB', 'uFld', 'uShA', 'uWood'], SN = ['uFlower', 'uSilver', 'uSnow']; let fadeS = 1; const seasonStep = k => { SK.forEach((n, i) => { const c = C[season][i]; U[n].value.lerp({ x: c[0], y: c[1], z: c[2] }, k); }); SN.forEach((n, i) => { U[n].value += (C[season][5 + i] - U[n].value) * k; }); sil.visible = U.uSilver.value > .02; };
const setSeason = (s, now) => { season = s; press('#seasons', 's', s); envH = shH = -99; if (now) seasonStep(1); else { fadeS = 0; if (view === '해돋이' && !keys.free) go(view, true); } }; for (const s in DATES) btn('#seasons', s, () => setSeason(s)).dataset.s = s;
let tide = q.get('tide') === '밀물' ? '밀물' : '썰물'; const TI = { 썰물: -.75, 밀물: .85 }; for (const s in TI) btn('#tides', s, () => { tide = s; press('#tides', 's', s); }).dataset.s = s; press('#tides', 's', tide); U.uTide.value = TI[tide];
let squid = q.get('squid') !== '0'; const sq = btn('#lights', '오징어 배', b => { squid = !squid; b.setAttribute('aria-pressed', squid); if (squid && S.lamp < .5) { hour = 21; setPlay(false); } }); sq.setAttribute('aria-pressed', squid); U.uSquid.value = +squid;
hour = q.has('t') ? +q.get('t') : sunriseHour(season, -1.6); let playing = !still; const range = $('#hour'), play = $('#play');
const setPlay = v => { playing = v; play.textContent = v ? '정지' : '재생'; play.setAttribute('aria-pressed', v); }; setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { hour = +range.value % 24; setPlay(false); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } }); renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);

function apply(dt) {
  setHour(hour, season); turn(); const n = U.uNight.value = S.night; U.uLamp.value = S.lamp; U.uCity.value = S.city; U.uLow.value = S.low; U.uSquid.value += (+squid - U.uSquid.value) * Math.min(1, dt * 3); U.uTide.value += (TI[tide] - U.uTide.value) * Math.min(1, dt * .8); if (fadeS < 1) { fadeS = Math.min(1, fadeS + dt * .7); seasonStep(fadeS >= 1 ? 1 : Math.min(1, dt * 4)); }
  U.uSunC.value.copy(S.col).multiplyScalar(S.power); U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, .35).addScaledVector(S.hor, .35).addScalar(.01);
  sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); sun.intensity = S.power; moon.intensity = .95 * n;
  renderer.toneMappingExposure = 1.02 + .80 * n - .10 * S.low; bloom.strength = .05 + .24 * S.lamp + .10 * S.low * (S.sun.y > -.02 ? 1 : .3);
  if (Math.abs(hour - envH) > (S.low > .02 ? .09 : .3)) { const e = pmrem.fromScene(envScene, .02, .1, 10); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = .80 + .85 * n; envH = hour; }
  can.visible = U.uFlower.value > .02 && Math.hypot(camera.position.x + 1600, camera.position.z - 500) < 700; lod(camera.position);
  const c = view === '해돋이' || view === '광치기 해변' ? shC.set(-60, 0, 0) : ctl.target; const far = c.distanceTo(sun.target.position); if (Math.abs(hour - shH) > .02 || far > shadowR * .35 || sun.shadow.camera.right !== shadowR) { const r = shadowR; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 4200 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0018; sun.target.position.copy(c); sun.position.copy(S.sun); sun.position.y = Math.max(.012, sun.position.y); sun.position.multiplyScalar(2100).add(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  range.value = hour; const mm = Math.floor(hour * 60 + 1e-6); $('#clock b').textContent = String(Math.floor(mm / 60) % 24).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0'); $('#clock span').textContent = `${season}, ${phase(hour)}`;
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => Math.max(U.uTide.value + 2, height(x, -z) + 2.2), box: [-2350, 1500, -1150, 1150, 900], walk: 11, max: 160, reach: 400, can: () => !fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
function move(dt) {
  const V = VIEWS[view]; if (fly) { fly.u = Math.min(1, fly.u + dt / 2.8); const k = fly.u * fly.u * (3 - 2 * fly.u); camera.position.lerpVectors(fly.p0, fly.p1, k); camera.position.y += Math.sin(k * Math.PI) * Math.min(160, fly.p0.distanceTo(fly.p1) * .14); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (fly.u >= 1) fly = null; }
  // 물과 땅속으로 들어가지 않게 한다
  const p = camera.position, r = p.distanceTo(ctl.target), g = Math.max(U.uTide.value + 2, height(p.x, -p.z) + 1.9); ctl.maxPolarAngle = fly ? Math.PI : Math.acos(Math.max(-.98, Math.min(.98, (Math.min(g, 400) - ctl.target.y) / r))); ctl.minDistance = 40;
  ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); camera.near = p.y < 170 ? 1. : Math.min(20, p.y * .03); if (V.bob && !fly && !still && !keys.free) { p.y += Math.sin(T * .8) * .012; }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0, slow = 0, fast = 0, frames = 0; const draw = () => { sea.render(renderer, camera); comp.render(); };
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * (.05 + .30 * Math.min(1, Math.max(0, Math.abs(S.elev - 1) - 3) / 10))) % 24;       // 해가 뜨고 질 때는 천천히
  life.update(dt, T, hour); move(dt); apply(dt); draw(); frames++;
  if (frames > 40 && !document.hidden) { slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = fast = 0; size(); } fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && ratio < Math.min(devicePixelRatio, 1.5)) { ratio += .25; fast = -30; size(); } }   // 느리면 해상도를 낮추고, 여유가 이어지면 되돌린다
  requestAnimationFrame(frame);
}
setSeason(season, true); go(VIEWS[q.get('v')] ? q.get('v') : '해돋이', true); T = U.uT.value = 3; life.update(.01, 3, hour); move(.016); apply(.016); draw(); renderer.getContext().finish(); $('#msg').classList.add('done'); requestAnimationFrame(frame);
