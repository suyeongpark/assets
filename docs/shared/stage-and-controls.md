# 화면과 조작

[공용 모듈 목록](README.md) · [전체 예제](../web-page.md)

## `stage.js`

| 함수 | 하는 일 |
|---|---|
| `makeRenderer()` | 렌더러를 만들어 문서에 붙인다. 그림자는 `needsUpdate`를 켤 때만 굽는다 |
| `orbit(camera, renderer, 옵션)` | 드래그와 휠. `OrbitControls`를 돌려주고 `camera.orbit`에도 남긴다. [화풍](style.md#바라보는-곳)이 바라보는 곳을 여기에서 읽는다 |
| `makeComposer(renderer, scene, camera, 세기, 반지름, 문턱)` | `{ comp, bloom }`. 장면, 빛 번짐, 색 보정 순서 |
| `fitWindow({ renderer, comp, camera, fov, lift, after, draw, top })` | `{ px, size }`. 창 크기와 해상도를 맞춘다 |
| `skyLight(renderer, scene, sky, 재질)` | 하늘에서 오는 간접광. `light(시각, 세기)`를 화면마다 부르면 필요할 때만 다시 굽는다 |
| `flight`, `glide` | 시점 사이를 부드럽게 옮긴다 |
| `polarAbove(camera, target, 높이)` | 카메라가 땅 밑으로 내려가지 않는 각도 |
| `loadGlb(자료, 압축했는지)`, `readPack(자료)` | HTML에 넣은 모델과 배열 읽기 → [모델 스크립트](../model-script.md#화면으로-넘기는-두-가지-방법) |
| `warm(renderer, scene, camera, comp, 옵션)` | 셰이더를 미리 만든다 → [성능](../performance.md#빨리-열기) |
| `skipDark()` | 빛이 0인 해와 달을 건너뛴다. 재질을 만들기 전에 한 번 |
| `cleanPass()` | 잘못된 값이 화면 전체로 퍼지는 것을 막는 단계 |

**`fitWindow`의 옵션**

- `fov(세로 화면인지)`: 화각. 휴대폰 세로 화면에서는 넓게 줍니다.
- `lift`: 조작판에 가리지 않게 화면을 올리는 정도. 기본 `.42`
- `after(w, h, 배율)`: 크기가 바뀔 때 함께 할 일. 거울이나 `uPx`를 맞춥니다.
- `draw`: 한 화면을 그리는 함수. 물에 비친 모습처럼 `comp.render()`만으로 끝나지 않으면 넘깁니다.
- `top`: 가장 높은 화소 배율. 기본 `1.5`이고 기기의 배율을 넘지는 않습니다. 털과 비늘이 가는 [청룡](../../3d/blue-dragon/)은 `1.75`를 씁니다.
- 화면마다 `px.tick(dt)`를 부르면 느릴 때 해상도를 낮추고, 여유가 생기면 되돌립니다. 규칙은 [성능](../performance.md#해상도-조절)에 있습니다. `flight`를 쓰지 않고 시점을 크게 바꾸거나 무거운 효과를 켜고 끄는 단추에서는 `newLoad()`를 부릅니다.

**시점 옮기기**

```js
let fly = flight(camera, ctl.target, 새자리, 바라볼곳, 바로옮길지);
// 화면마다
if (fly && glide(fly, dt, 1.6, camera, ctl.target) >= 1) fly = null;
```

마지막 인자로 `d => d * .1`처럼 거리에서 높이를 구하는 함수를 주면, 먼 시점으로 갈 때 가운데에서 떠오릅니다.

## `ui.js`와 `page.css`

| 함수 | 하는 일 |
|---|---|
| `$('#id')`, `q` | 요소 찾기, 주소 옵션(`q.get('t')`) |
| `btn(어디, 글, 할 일)` | 단추를 만들어 돌려준다 |
| `toggle(어디, 글, 처음 상태, 뒤집는 함수)` | 켜고 끄는 단추. 함수는 바뀐 상태를 돌려준다 |
| `mark(선택자, 판정)`, `markView(이름)` | 눌린 모습 맞추기 |
| `timeBar({ playing, onPlay, onHour })` | 시각 막대, 정지·재생, 스페이스. `setPlay`를 돌려준다 |
| `showTime(시각, 글)` | 시계. 10분 단위로 보인다 |
| `colorChips(색, 고를 때)`, `markColor(이름)` | 밤 조명의 색 단추 |
| `cutTo(f)` | 화면을 잠깐 어둡게 하고 장면을 바꾼다. `#cut`이 필요하다 |
| `ready()` | 준비 중 화면을 걷는다 |

`ui.js`를 부르면 `page.css`도 함께 들어갑니다. 필요한 `id`는 [웹페이지](../web-page.md#indexhtml)에 있습니다.

## `move-keys.js`

`W` `A` `S` `D`와 방향키, `Q` `E`, `Shift`로 카메라를 옮깁니다. 키를 누르면 '자유 이동'이 되어 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동이 됩니다.

```js
const keys = moveKeys({ camera, ctl, ground, box, walk, max, reach, can, onStart, solid });
keys.move(dt);      // 화면마다, ctl.update 앞에
keys.free;          // 자유 이동 중인지
keys.stop();        // 시점 단추를 누르면 원래 조작으로
```

| 옵션 | 뜻 |
|---|---|
| `ground(x, z)` | 카메라가 내려갈 수 있는 가장 낮은 높이. **땅의 높이에 눈높이를 더해** 돌려준다 |
| `box` | `[x0, x1, z0, z1, 천장]`. 나갈 수 있는 범위 |
| `look` | `[x0, x1, z0, z1]`. 내려다보며 나아갈 때 화면 가운데가 머무는 범위. 빼면 `box`와 같다 |
| `walk`, `max` | 땅 가까이와 높은 곳에서의 빠르기[m/s]. 높을수록 빨라진다 |
| `reach` | 자유 이동 때 바라보는 점까지의 거리 |
| `can()` | 지금 움직여도 되는지. 시점이 날아가는 동안 막는다 |
| `onStart()` | 자유 이동을 시작할 때. 자동 회전이나 걷기 연출을 끈다 |
| `solid(p)` | 막힌 곳이면 참. 여러 모듈의 `hit`를 모은다 |

## 빌드 설정

**`vite.js`** 는 페이지를 HTML 하나로 묶습니다. 불러올 때 이름 뒤에 붙이는 것에 따라 담는 방법이 다릅니다.

| 불러오기 | 결과 |
|---|---|
| `import a from './x.glb?gz'` | 압축해서 넣은 문자열. `loadGlb(a, true)` |
| `import a from './x.bin.gz?b64'` | 그대로 넣은 문자열. `readPack(a)`나 `bytes(a)` |

`page(viteSingleFile, { slim: glb => … })`로 화면에 쓰지 않는 부분을 모델에서 덜어 낼 수 있습니다.

**`get-model.js`** 는 폴더에 모델이 없을 때만 Releases에서 내려받습니다. 빌드에 `.glb`가 필요한 페이지는 `package.json`을 이렇게 둡니다.

```json
"scripts": {
  "model": "node ../../../shared/get-model.js v1.4 ../sample.glb",
  "predev": "npm run model", "prebuild": "npm run model",
  "dev": "vite --open", "build": "vite build && cp dist/index.html ../sample.html"
}
```

태그는 그 파일이 실제로 들어 있는 릴리스여야 합니다. → [올리기](../publishing.md#큰-파일은-releases에)
