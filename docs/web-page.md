# 웹페이지

아래 여섯 파일이면 하늘, 밤낮, 시점, 키보드 이동, 거리와 사람까지 있는 페이지가 됩니다. `3d/landmarks/sample/web/`에 두고 이름만 바꿔 시작합니다. 그대로 빌드되는 코드입니다.

## 설정

`package.json`

```json
{
  "name": "sample-web", "private": true, "type": "module",
  "scripts": { "dev": "vite --open", "build": "vite build && cp dist/index.html ../sample.html" },
  "dependencies": { "three": "^0.188.0" },
  "devDependencies": { "vite": "^8.4.6", "vite-plugin-singlefile": "^2.3.4" }
}
```

`vite.config.js`

```js
import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
export default page(viteSingleFile);
```

페이지가 `.glb`를 불러오면 `scripts`에 [`get-model.js`](shared/stage-and-controls.md#빌드-설정)를 더합니다.

## `index.html`

`id`는 공용 모듈이 찾는 이름이므로 바꾸지 않습니다.

```html
<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>모델 이름</title></head><body>
<div id="clock" aria-live="off"><b>14:00</b><span>낮</span></div>
<div id="panel">
  <div class="row"><button id="play" aria-pressed="true">정지</button><div id="track"><input id="hour" type="range" min="0" max="24" step="0.01" aria-label="시각"><div class="marks"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div></div></div>
  <div class="row"><div class="group" id="views"><span>시점</span></div></div>
</div>
<div id="msg">화면을 준비하는 중입니다</div>
<script>
const say=t=>{const m=document.getElementById('msg');m.classList.remove('done');m.innerHTML=t};
addEventListener('error',e=>e.message&&say('화면을 만들다가 오류가 났습니다.<br>'+String(e.message).replace(/</g,'&lt;')));
addEventListener('unhandledrejection',e=>say('화면을 만들다가 오류가 났습니다.<br>'+String(e.reason).replace(/</g,'&lt;')));
if(location.protocol==='file:'&&/\/web\/index\.html$/.test(location.pathname))say('이 파일은 개발용입니다.<br><a href="../sample.html">sample.html</a>을 열어주세요.');
</script>
<script type="module" src="/src/main.js"></script>
</body></html>
```

| `id` | 쓰임 | 필요할 때 |
|---|---|---|
| `clock` | 시각과 때의 이름 | 늘 |
| `panel` | 아래 조작판. `fitWindow`가 높이를 재어 화면을 그만큼 올린다 | 늘 |
| `play`, `hour` | 정지·재생과 시각 막대 | `timeBar`를 쓸 때 |
| `views` | 시점 단추. 단추마다 `data-v`에 시점 이름 | 늘 |
| `msg` | 준비 중 글과 오류. `ready()`가 걷는다 | 늘. 갤러리도 이것을 보고 다 열렸는지 안다 |
| `colors` | 밤 조명의 색 | `colorChips`를 쓸 때 |
| `cut` | 화면을 잠깐 어둡게 하는 막 | `cutTo`를 쓸 때 |
| `credit` | 지도와 지형 자료의 출처 | 자료를 썼을 때 |

모양은 [`page.css`](../3d/shared/page.css)에 있습니다. 바꿀 것은 페이지의 `<style>`에 적으면 이깁니다. 단추가 많으면 `<body class="compact">`를 씁니다. 키보드 안내 글은 `moveKeys`가 넣습니다.

## `src/day.js`

```js
import { makeDay, equinox } from '../../../../shared/day.js';
export const { S, setHour, phase } = makeDay({ sun: equinox(37.5) });      // 위도
```

## `src/look.js`

```js
import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다
export const U = { ...baseUniforms(S) };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol; uniform float uNight,uLamp,uCity,uT;
${H21}${haze('9000.', '1.25')}`;
export const patch = makePatch({ uniforms: U, head: HEAD });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
```

## `src/main.js`

```js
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
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = toggle('#views', '자동 회전', true, () => ctl.autoRotate = !ctl.autoRotate);
const keys = moveKeys({ camera, ctl, ground: () => 1.6, box: [-300, 300, -300, 300, 200], walk: 1.6, max: 40, reach: 40, can: () => !fly, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }, solid: p => houses.hit(p.x, p.y, p.z, .5) || props.hit(p.x, p.y, p.z) || wood.hit(p) });

// ── 시각에 따른 빛
let hour = q.has('t') ? +q.get('t') : 14, playing = q.get('play') !== '0', shadowHour = -9; timeBar({ playing, onPlay: v => playing = v, onHour: h => hour = h });
function apply() {
  setHour(hour); follow(U, S, sun); sun.intensity = S.power; envLight(hour, 1); bloom.enabled = S.lamp > .01; showTime(hour, phase(hour));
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
```

## 순서가 중요한 곳

| 자리 | 지킬 것 | 어기면 |
|---|---|---|
| `skipDark()` | 재질을 만들기 전 | 밤에도 해의 그림자를 셈한다 |
| 거리 → 자동차 | `Streets`가 길에 신호를 채운 뒤 `traffic`을 부른다 | 차가 신호를 지키지 않는다 |
| 물건 → 가로수 | `props.hit`로 거른 뒤 심는다 | 나무가 정류장을 뚫는다 |
| 첫 화면 | `go` → `size` → `apply` → `live(0)` → `warm` → 그리기 | 처음 열 때 여러 번 멈춘다 |
| 밤의 그림자 끄기 | 그림자를 켜는 모든 코드의 뒤, 그리기 바로 앞 | 밤에 느려지거나, 해가 떠도 그림자가 없다 |
| `ready()` | 첫 화면을 그린 뒤 | 빈 화면이 보인다 |

`renderer.shadowMap.autoUpdate`는 꺼져 있습니다. 해나 그림자를 드리우는 물체가 움직였을 때만 `renderer.shadowMap.needsUpdate = true`로 다시 굽습니다.

## 주소 옵션

| 옵션 | 뜻 |
|---|---|
| `t=20.5` | 시각 |
| `play=0` | 시간 멈춤 |
| `v=거리` | 시점 |

세 가지는 모든 페이지에 둡니다. 계절(`s`)이나 그 페이지만의 옵션은 더해도 되고, 모델의 README에 적습니다. 미리보기를 찍고 전후를 견줄 때 이 옵션을 씁니다.

## 조작의 기준

- 시점은 이름만 보고 어디인지 알 수 있게 짓습니다. 첫 시점은 대상 전체가 보이는 곳입니다.
- 드래그, 휠, 키보드, 스페이스는 모든 페이지에서 똑같이 움직입니다.
- 켜고 끄는 단추는 `aria-pressed`로 상태를 보입니다. `btn`, `toggle`, `mark`를 쓰면 됩니다.
- 시각이 뜻이 없는 유물은 시각 막대 대신 조명 단추나 그 물건에 맞는 조작을 둡니다. 예: [달항아리](../3d/objects/moon-jar/), [금관](../3d/objects/silla-crown/)

## 실내

- 시점 단추로 들어가고, 키보드로도 문을 지나 들어갈 수 있게 합니다.
- 밖에서는 안을 그리지 않고, 안에서는 바깥을 줄여 그립니다.
- 안은 바깥보다 어둡고 문과 창으로 든 빛이 보여야 합니다. 하늘의 간접광은 벽을 뚫으므로 안쪽 재질에서 따로 줄입니다.
- 첫 화면이 실내를 기다리지 않게 `warm`의 `later`로 넘깁니다. → [성능](performance.md#빨리-열기)
