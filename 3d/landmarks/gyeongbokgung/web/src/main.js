import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { HEAD, U, fur, std } from './look.js';
import { Lights, COL } from './light.js';
import { GY, base, buildLand, inPoly } from './land.js';
import { buildTown, buildBlueHouse, buildLamps } from './town.js';
import { buildCity } from './city.js';
import { makePalace } from './model.js';
import { buildPlants } from './plants.js';
import { buildPeople } from './people.js';
import { buildGarden } from './garden.js';
import { roomOf } from './room.js';
import { HYANG, floorAt, blocked, addSolids, wet } from './walk.js';
import { AREA, LIMIT, startAt, homeAt, climb, ban, floor, rounds } from './solid.js';
import { VIEWS, Views } from './views.js';
import { makeWeather } from './weather.js';
import { SCENES } from './scenes.js';
import cityRaw from './data/city.bin.gz?b64';
import { makeRenderer, orbit, makeComposer, warm, skipDark, fitWindow, skyLight, readPack } from '../../../../shared/stage.js';
import { q, btn, markView, toggle, colorChips, markColor, timeBar, showTime, ready, cutTo } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { rng, smooth } from '../../../../shared/noise.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Style } from '../../../../shared/style.js';
import { Scenes } from '../../../../shared/style/scene.js';
import { Character } from '../../../../shared/character/index.js';
import { Mackerel } from '../../../../shared/hero/index.js';
import { Batch } from '../../../../shared/batch.js';

const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .5, 30000); camera.layers.enable(1); camera.layers.enable(2);      // 층의 뜻은 water.js에 있다
// ── 하늘(노을, 해, 달, 별, 흐르는 구름)과 해, 달
const sky = skyMesh(skyMaterial(U, HEAD, { clouds: ['.50', '.80'], moon: '.55,.42,-.62' }), 1000); scene.add(sky);      // 가려지지 않은 곳에만 그린다
const envLight = skyLight(renderer, scene, sky); sky.layers.enable(3);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const lights = new Lights(scene, renderer);
// ── 땅과 시가지와 궁궐. parts: 화면에서 작으면 그리지 않을 조각   R: 먼 시가지와 나무가 이어 쓰는 난수
const parts = [], R = rng(8); buildLand(scene); buildTown(scene, R);
const pack = await readPack(cityRaw), green = U.uGreen.value = new THREE.DataTexture(pack.A('gm'), 436, 464, THREE.RedFormat); green.unpackAlignment = 1; green.minFilter = green.magFilter = THREE.LinearFilter; green.needsUpdate = true;
const city = buildCity({ pack, std, GY, scene, parts, sun: lights.sun }), palace = makePalace(scene, parts); let woods = [], garden, batch;
buildBlueHouse(scene); buildLamps(scene, city.lamps);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .9);
const ctl = orbit(camera, renderer, { rotateSpeed: .5 }), style = new Style({ comp, camera }), views = new Views({ camera, ctl, dom: renderer.domElement }); let hero, still;
let room = null, dark = 0, wide = 36, lens = false;      // room: 카메라가 있는 방   dark: 그 안에 익은 눈   wide: 가로 화면의 시야각   lens: 명장면의 화각에서 돌아오는 중인지
const weather = makeWeather({ scene, camera, renderer, comp, ctl, U, sky: envLight, lanterns: palace.lanterns, street: city.lamps, trees: () => woods, day: { get: () => clock, set: h => { clock = h; }, elevation }, picked: () => still.leave('weather'),
  look: () => { if (hero.on || still.on || views.fly || room) return false; turn(false); keys.stop(); views.free(); return true; },
  bow: () => { go('경회루', true); return { eye: [-181, 3.4, -357.8], to: [-101, 15.5, -416] }; },      // 못가에서 경회루 뒤로. 못에도 비친다
});
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : still?.on ? still.fov : tall ? 68 : wide, draw: () => draw() });
function go(n, instant) {
  hero?.leave(); const pose = still.view(n); if (pose) still.enter(n, instant); else still.leave('view');
  if (!instant && (!pose && VIEWS[n][6] || room)) return cutTo(() => { go(n, true); views.jump(); });      // 방 안으로는 벽을 뚫고 날지 않고 장면을 바꾼다
  keys.stop(); views.go(n, pose, instant); markView(n);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const spin = toggle('#views', 'ui.spin', true, () => { still.leave('spin'); return views.auto = !views.auto; }), turn = on => { views.auto = on; spin.setAttribute('aria-pressed', on); };
// 명장면: 화면을 움직이면 앞의 화풍, 시각, 재생, 회전으로 돌아간다. 못과 나무도 그림처럼 멈춘다
still = new Scenes({ style, camera, ctl, scenes: SCENES, go: n => go(n), draw: () => draw(), tick: () => { dark = 0; lights.redraw(); lights.set('노을빛'); U.uT.value = 3; weather.jump(); apply(0); },
  hold: () => {
    const was = [playing, views.auto], back = weather.aside(); setPlay(false); turn(false);
    return why => { if (why !== 'weather') back(); if (why === 'camera') views.fly = null; if (why !== 'play') setPlay(was[0]); if (why !== 'spin') turn(was[1]); };
  } });
let color = null; colorChips(COL, n => { still.leave('light'); color = n; markColor(n); if (n && S.lamp < .5) clock = 20.5; }); markColor(color);
let clock = q.has('t') ? +q.get('t') : 16.2, playing;
const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; still.leave('play'); }, onHour: h => { clock = h; still.leave('hour'); } });

// 방 안팎에 맞춰 가까운 경계와 시야각을 바꾼다. 경회루 2층에서는 마루와 천장이 함께 들어오게 넓힌다
function look(dt) {
  room = roomOf(camera.position.x, camera.position.y, camera.position.z); dark += ((room === 'hall' ? 1 : 0) - dark) * (1 - Math.exp(-dt * 3)); if (hero.on) return;
  const near = room ? .12 : .5, wf = room === 'loft' ? 54 : 36, tall = innerWidth < innerHeight; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  if (still.on || lens) {
    wide = wf; const f = still.on ? still.fov : tall ? 68 : wide; lens = still.on || Math.abs(f - camera.fov) > .02;
    camera.fov = lens ? camera.fov + (f - camera.fov) * (1 - Math.exp(-dt * 6)) : f; camera.updateProjectionMatrix();
  } else if (Math.abs(wf - wide) > .02) { wide += (wf - wide) * (1 - Math.exp(-dt * 6)); if (!tall) { camera.fov = wide; camera.updateProjectionMatrix(); } }
}
function apply(dt) {
  const hour = still.time(clock, dt); look(dt); setHour(hour); weather.update(dt, S); follow(U, S, lights.sun); const n = S.night;
  lights.aim(camera, ctl.target); lights.daylight(hour, weather.through);
  renderer.toneMappingExposure = .92 + n * (.16 + .55 * smooth(70, 300, camera.position.y)); renderer.toneMappingExposure *= 1 + dark * (1.25 - .55 * S.lamp); bloom.strength = .05 + .20 * S.lamp + .05 * dark;
  envLight(hour, .92 * weather.air); lights.tint(color, hour, dt); palace.ponds.show(camera, room); garden(camera.position);      // 반사와 간접광, 밤 조명의 색, 못
  // 보이는 조각과 나무를 지금의 카메라에 맞춘다. 남은 조각은 batch가 재질마다 모아 가까운 것부터 그린다
  palace.sort(camera, room, px.ratio, renderer); batch.update(camera); for (const w of woods) if (w.update(dt, camera)) renderer.shadowMap.needsUpdate = true;
  city.drive(dt, camera, S, hour); walk(dt, camera.position, n, hero.on); showTime(hour, 'phase.' + phase(hour));
}
size();
const walk = buildPeople({ std, scene, floor: (x, y) => floorAt(x, y, 0, base(x, -y)) }); city.park(base);
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다
let round; hero = new Character({ Hero: Mackerel, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun: lights.sun, std: fur, comp, cat: { dim: () => room === 'hall', climb, fall: -8 }, ban, limit: LIMIT,
  solid: { meshes: () => palace.walls, roofs: () => palace.tiles, cell: 8, area: AREA, ground: floor, round: (x, z, r) => round(x, z, r) },
  start: () => startAt(views.view), home: was => was.position.y > 30 ? homeAt(walk.near) : null, onStart: () => { lens ||= still.on; still.leave('hero'); views.fly = null; keys.stop(); } });
const keys = moveKeys({ camera, ctl, ground: (x, z) => views.ground(x, z), solid: p => blocked(p.x, -p.z, p.y) || city.solid(p.x, p.y, p.z) || woods.some(w => w.hit(p)), box: [-780, 890, -1100, 600, 600], walk: 3.5, max: 120, reach: 110, can: () => !views.fly, onStart: () => { still.leave('camera'); turn(false); } });
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; lights.redraw(); } comp.render(); }      // 해가 진 뒤에는 나무가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!still.frame(dt, !views.fly)) tick(dt); requestAnimationFrame(frame);
}
function tick(dt) {
  U.uT.value += dt * (playing ? 3 : 1); if (playing) clock = (clock + dt * .55) % 24; apply(dt);
  if (hero.on) hero.update(dt); else { views.move(dt, keys, room); if (import.meta.env.VITE_TEST) { renderer.info.autoReset = false; renderer.info.reset(); } }
  draw(); px.tick(dt);
}

// ── 모델을 읽어 나무와 물풀을 놓고 첫 화면을 연다
const plan = await palace.load(); batch = new Batch(scene, parts.map(p => p.im)); woods = buildPlants({ scene, sun: lights.sun, plan, trees: city.trees, R }); round = rounds(woods, walk.near);
garden = buildGarden({ std, scene, plan: { keep: plan.keep.slice(0, -1) }, water: HYANG, inside: inPoly }); addSolids(plan.solid);
go(VIEWS[q.get('v')] || still.view(q.get('v')) ? q.get('v') : '전체', true); views.land(); apply(10);
const { rest } = await warm(renderer, scene, camera, comp, { draw, more: palace.ponds.list.map(p => () => p.onBeforeRender(renderer, scene, camera)) }); if (still.on) await still.open(); else draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) {
  window.__scene = { hero, weather, still, go, S, walls: palace.walls, keys, wet, style, floorAt, base, THREE, renderer, scene, camera, comp, ctl, sun: lights.sun, U, px, frame, batch };
  window.__cam = ([x, y, z, a, b, c, h]) => {
    if (h !== undefined) clock = h; views.auto = false; views.fly = null; ctl.minDistance = .01; ctl.maxDistance = 1e5; views.free(); views.view = '전체'; camera.position.set(x, y, z); ctl.target.set(a, b, c); window.__free = true;
  };
  window.__top = () => {
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), m = {};
    let calls = 0;
    scene.traverse(q => {
      if (!q.isMesh || !q.visible || q.frustumCulled && !f.intersectsObject(q)) return;
      const g = q.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (q.isInstancedMesh ? q.count : 1), k = (q.name || '?').replace(/[\d_.]+/g, '#').split('|')[0] || q.name;
      const e = m[k] ??= [0, 0]; e[0] += n; e[1]++; calls++;
    });
    return [calls, Object.entries(m).sort((a, b) => b[1][0] - a[1][0]).slice(0, 22).map(([k, v]) => k + ':' + Math.round(v[0] / 1000) + 'k/' + v[1])];
  };
  window.__info = () => { const i = renderer.info.render; return { calls: i.calls, tris: i.triangles, px: px.ratio }; };
}
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
