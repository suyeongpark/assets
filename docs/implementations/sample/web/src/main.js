import * as THREE from 'three';
import { S, setHour, phase } from './day.js';
import { U, HEAD, std } from './look.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, markView, toggle, timeBar, showTime, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Streets, lightField, lit } from '../../../../shared/street.js';
import { Buildings, town } from '../../../../shared/buildings.js';
import { Trees } from '../../../../shared/trees.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { People, crowd } from '../../../../shared/people.js';
import { Animals, around } from '../../../../shared/animals.js';
import { Props, furnish } from '../../../../shared/props.js';

skipDark();      // 재질을 만들기 전에
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .3, 20000);
const sky = skyMesh(skyMaterial(U, HEAD, { moon: '-.42,.50,.62' }), 2000); scene.add(sky);
const envLight = skyLight(renderer, scene, sky), sun = new THREE.DirectionalLight(0xffffff, 1), sc = sun.shadow.camera;
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sc, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 700 }); scene.add(sun, sun.target);

// ── 둘레: 거리 -> 건물 -> 물건 -> 나무 -> 자동차 -> 사람 순서로 만든다
const light = lightField(), L = lit(std, light);
const land = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), L({ color: 0x59683c, roughness: .95 })); land.receiveShadow = true; scene.add(land);
const road = { path: [[-300, 0, 40], [300, 0, 40]], lanes: 2, two: true, speed: 13 }, cross = { path: [[60, 0, -200], [60, 0, 260]], lanes: 1, two: true, speed: 9 };
const streets = new Streets(scene, L, [road, cross], { light });
const houses = new Buildings(scene, L, town({ roads: streets.roads, area: [-200, 40, 200, 220] }), { roads: streets.roads });
const props = new Props(scene, L, furnish(streets));
const wood = new Trees(scene, L, streets.spots({ step: 12 }).filter(p => !props.hit(p.at[0], 1, p.at[2], 2)).map(p => ({ kind: 'ginkgo', at: p.at, h: 9 })), { sun, season: '가을' });
const cars = new Cars(scene, L, traffic(streets.roads, { gap: 30 }), { sun });
const walks = streets.walks(), folk = new People(scene, L, crowd(40).map((p, i) => ({ ...p, path: walks[i % walks.length], speed: 1.1, off: .5 })), { cast: false });
const animals = new Animals(scene, L, around('pigeon', 16, [0, 0, 10], 5));
const tower = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 24, 48).translate(0, 12, 0), L({ color: 0xb9b2a4, roughness: .8 })); tower.castShadow = tower.receiveShadow = true; scene.add(tower);

// ── 화면 합성, 카메라, 창 크기
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .55, .92), ctl = orbit(camera, renderer, { autoRotate: true, autoRotateSpeed: .4, minDistance: 4, maxDistance: 400 });
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => tall ? 58 : 40 });

// ── 시점: [카메라, 바라볼 곳]
const VIEWS = { '전체': [[60, 34, -70], [0, 10, 0]], '거리': [[-40, 1.7, 48], [40, 4, 44]] };
let view = '전체', fly = null;
function go(n, instant) {
  const [p, t] = VIEWS[n].map(v => new THREE.Vector3(...v)); view = n; keys.stop(); markView(n);
  fly = flight(camera, ctl.target, p, t, instant); if (instant) { camera.position.copy(p); ctl.target.copy(t); fly = null; }
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const spin = toggle('#views', 'ui.spin', true, () => ctl.autoRotate = !ctl.autoRotate);
const keys = moveKeys({ camera, ctl, ground: () => 1.6, box: [-300, 300, -300, 300, 200], walk: 1.6, max: 40, reach: 40, can: () => !fly, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }, solid: p => houses.hit(p.x, p.y, p.z, .5) || props.hit(p.x, p.y, p.z) || wood.hit(p) });

// ── 시각에 따른 빛
let hour = q.has('t') ? +q.get('t') : 14, playing = q.get('play') !== '0', shadowHour = -9; timeBar({ playing, onPlay: v => playing = v, onHour: h => hour = h });
function apply() {
  setHour(hour); follow(U, S, sun); sun.intensity = S.power; envLight(hour, 1); bloom.enabled = S.lamp > .01; showTime(hour, 'phase.' + phase(hour));
  streets.lamp = houses.lamp = props.lamp = cars.lamp = S.lamp; cars.share = flow(hour); folk.share = 1 - .7 * S.night;
  if (Math.abs(hour - shadowHour) > .05) { sun.position.copy(S.sun).multiplyScalar(300); renderer.shadowMap.needsUpdate = true; shadowHour = hour; }
}
function live(dt) {
  U.uT.value += dt; streets.update(dt, camera); houses.update(camera); props.update(camera); cars.update(dt, camera); folk.update(dt, camera.position); animals.update(dt, camera.position, folk.list);
  if (wood.update(dt, camera)) renderer.shadowMap.needsUpdate = true;
  if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shadowHour = -9; }      // 그리기 바로 앞, 맨 끝에
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; if (playing) hour = (hour + dt * .4) % 24; apply();
  if (fly) { if (glide(fly, dt, 1.6, camera, ctl.target) >= 1) fly = null; } else keys.move(dt);
  ctl.enabled = !fly; ctl.maxPolarAngle = keys.free ? 2.4 : polarAbove(camera, ctl.target, 1.4); ctl.update(dt);
  live(dt); comp.render(); px.tick(dt); requestAnimationFrame(frame);
}
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); size(); apply(); live(0);
await warm(renderer, scene, camera, comp); comp.render();
if (import.meta.env.VITE_TEST) window.__scene = { renderer, scene, camera };      // 시험 빌드에서만
ready(); requestAnimationFrame(frame);
