import * as THREE from 'three';
import { S, setHour, phase } from './day.js';
import { U, HEAD } from './look.js';
import { landY, roofY, underY, G } from './site.js';
import { loadBuilding } from './building.js';
import { buildCity, buildGround, buildGate, buildProps } from './city.js';
import { Traffic } from './traffic.js';
import { People, Roses } from './life.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';

const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 1, 16000);
const skyMat = skyMaterial(U, HEAD, { moon: '-.42,.52,.48', stars: '3.' }), sky = skyMesh(skyMat, 9); scene.add(sky);
// 외피에 비치는 하늘: 지평선 가까이에 건물의 어두운 띠를, 아래쪽에 땅빛을 넣어 금속의 반사를 살린다
const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', `c=min(c,vec3(3.2)); float az=atan(d.z,d.x), hs=.075+.16*texture2D(uN,vec2(floor(az*9.)*.137,.3)).r+.05*texture2D(uN,vec2(floor(az*31.)*.093,.7)).g; vec3 bc=(uHor*.30+uCloudCol*.10)*(.55+.6*texture2D(uN,vec2(az*3.,d.y*4.)).b)+vec3(1.,.72,.42)*uCity*.022; c=mix(c,bc,smoothstep(hs+.02,hs-.02,d.y)*.8); vec3 gc=(uHor*.34+uCloudCol*.24)*.75+vec3(1.,.74,.45)*uCity*.022; c=mix(c,gc,smoothstep(.02,-.06,d.y)); gl_FragColor=vec4(c,1.);`);
const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.42, .52, .48); scene.add(moon);

buildGround(scene); buildCity(scene); buildGate(scene); buildProps(scene); await loadBuilding(scene);
const traffic = new Traffic(scene), people = new People(scene), roses = new Roses(scene);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .5, .95);
const ctl = orbit(camera, renderer, { minDistance: 6, maxDistance: 900, rotateSpeed: .5 });
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => tall ? 60 : 38, lift: .4, after: (w, h, r) => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); } });
// 시점: 카메라 [x 동쪽, 높이, y 북쪽], 바라볼 곳, 자동 회전의 폭, 그림자 반경
const VIEWS = {
  '전체': { p: [-172, 150, -180], t: [16, 0, 22], sway: 0, r: 260 }, '하늘에서': { p: [-60, 330, -215], t: [22, 0, 30], sway: .5, r: 330 }, '어울림광장': { p: [-14, -6.2, 40], t: [-66, 3, -40], sway: .10, r: 130 }, '캔틸레버 아래': { p: [-108, 6, -42], t: [-50, 12.5, -60], sway: .12, r: 110 },
  '잔디 지붕': { p: [77, 11.2, -39], t: [-22, 17, -44], sway: .10, r: 150 }, '이간수문': { p: [94, 1.2, 176], t: [76, -2.6, 172], sway: .35, r: 90 }, '장미정원': { p: [103.5, -.75, 128.5], t: [91, -2.7, 143], sway: .14, r: 100 }, '거리': { p: [-20, 1.75, 150], t: [20, 10, 60], sway: .10, r: 190 }
};
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]); let fly = null, view = '전체', auto = true, T = 0, shadowR = 260, shH = -9; const shC = new THREE.Vector3(1e9, 0, 0);
function go(n, instant) {
  const V = VIEWS[n]; view = n; keys.stop(); shadowR = V.r; markView(n); const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1 && V.r > 200) p1.sub(t1).multiplyScalar(1.22).add(t1);
  if (instant) { camera.position.copy(p1); ctl.target.copy(t1); fly = null; } else fly = flight(camera, ctl.target, p1, t1);
}
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n; const spin = toggle('#views', '자동 회전', true, () => auto = !auto);
// 외벽 영상: 무늬와 색. '자동'이면 시각에 따라 바뀐다
const PAT = ['은은하게', '물결', '빛의 비', '오로라', '피는 꽃', '흐르는 선', '조각보'], COL = { 보라: [[.42, .10, 1], [1, .20, .75], [.10, .55, 1]], 바다: [[.02, .22, .95], [.05, .85, .95], [.45, .60, 1]], 노을: [[1, .20, .05], [1, .62, .12], [.75, .08, .42]], 숲: [[.04, .75, .22], [.65, .95, .15], [.03, .55, .60]], 하양: [[1, .90, .74], [.72, .84, 1], [.95, .95, 1]], 무지개: [[1, .10, .16], [.08, .85, .40], [.16, .28, 1]] }, names = Object.keys(COL);
let pat = q.has('p') ? +q.get('p') : null, color = COL[q.get('c')] ? q.get('c') : null, curP = -1, curK = 0; const press = () => { markColor(color); mark('#shows button[data-p]', b => (b.dataset.p === '' ? null : +b.dataset.p) === pat); }, toNight = () => { if (S.lamp < .5) hour = 20.5; };
btn('#shows', '자동', () => { pat = null; press(); }).dataset.p = ''; PAT.forEach((n, i) => { btn('#shows', n, () => { pat = i; press(); toNight(); }).dataset.p = i; }); colorChips(COL, n => { color = n; press(); if (n) toNight(); }, { rgb: c => c[0] }); press();
let hour = q.has('t') ? +q.get('t') : 17.0, playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
let drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);

const w1 = new THREE.Vector3(); let init = true;
function apply(dt) {
  setHour(hour); follow(U, S, sun); const n = S.night; sun.intensity = S.power * 1.0; sun.castShadow = S.power > .02; moon.intensity = .14 * n; renderer.toneMappingExposure = 1.0 + .10 * n; bloom.strength = .03 + .20 * S.lamp; envLight(hour, .80 + .2 * S.lamp);
  const c = ctl.target, r = Math.max(shadowR, Math.min(420, camera.position.distanceTo(c) * .8)); if (Math.abs(hour - shH) > .02 || c.distanceTo(shC) > r * .25 || Math.abs(sun.shadow.camera.right - r) > r * .2) { shC.copy(c); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 2200 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0011; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(1000).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  const k = (hour + 6) % 24, ci = COL[color ?? names[Math.floor(k / 1.1) % 6]], pi = pat ?? [1, 3, 4, 2, 5, 6, 0][Math.floor(k / .85) % 7], e = init ? 1 : 1 - Math.exp(-dt * 2); U.uC1.value.lerp(w1.set(...ci[0]), e); U.uC2.value.lerp(w1.set(...ci[1]), e); U.uC3.value.lerp(w1.set(...ci[2]), e);
  if (pi !== curP && U.uPatMix.value >= 1 || init) { U.uPatA.value = init ? pi : curP; U.uPatB.value = curP = pi; U.uPatMix.value = init ? 1 : 0; } U.uPatMix.value = Math.min(1, U.uPatMix.value + dt / 1.6); const sh = curP ? 1 : 0; U.uShow.value += (sh - U.uShow.value) * (init ? 1 : 1 - Math.exp(-dt * 1.6)); if (U.uShow.value < .002) U.uShow.value = 0; init = false; showTime(hour, phase(hour));
}
// 걸을 수 있는 가장 낮은 높이. 다리 위와 아래, 떠 있는 외피 위와 아래를 카메라가 지금 있는 쪽으로 고른다
const ground = (x, z) => { const y = -z, g = landY(x, y), top = roofY(x, y); return top > g + .5 && camera.position.y > top - 1 ? top + 1.6 : g + 1.6; };
const solid = p => { const x = p.x, y = -p.z, t = roofY(x, y), l = underY(x, y); return t > -8.5 && p.y < t + 1 && p.y > l - 1.2; };
const keys = moveKeys({ camera, ctl, ground, solid, box: [-420, 420, -460, 420, 420], walk: 6, max: 110, reach: 200, can: () => !fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
function move(dt) {
  if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(70, d * .22)); if (fly.u >= 1) fly = null; }
  const V = VIEWS[view], p = camera.position, g = ground(p.x, p.z); ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, Math.min(g, p.y + .02)); ctl.minDistance = V.r < 200 ? 4 : 40; ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * (V.r > 200 ? 1 : Math.cos(T * .16)); ctl.enabled = !fly; keys.move(dt); ctl.update(dt);
  camera.near = Math.max(.25, Math.min(6, (p.y - landY(p.x, -p.z)) * .06)); if (roofY(p.x, -p.z) > p.y - 12) camera.near = Math.min(camera.near, .4); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); roses.update(camera);
}
size(); let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .30) % 24; traffic.update(dt, hour); people.update(dt, hour, camera.position); move(dt); apply(dt); comp.render(); px.tick(dt); requestAnimationFrame(frame);
}
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); T = U.uT.value = 6; if (import.meta.env.VITE_TEST) { window.__scene = scene; window.__r = renderer; if (q.has('cam')) { const a = q.get('cam').split(',').map(Number); camera.position.copy(v3(a)); ctl.target.copy(v3(a.slice(3))); } }
traffic.update(.01, hour); people.update(.01, hour, camera.position); move(.016); apply(.016); comp.render(); renderer.getContext().finish();
ready(); requestAnimationFrame(frame);
