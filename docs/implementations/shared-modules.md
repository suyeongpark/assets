# 공용 모듈

[구현 문서 목록](README.md)

[`3d/shared/`](../../3d/shared/)에 있는 코드입니다. 주인공인 건물이나 유물은 모델마다 만들고, 둘레와 배경, 조작은 여기 것을 씁니다. 이 문서는 무엇을 고르고 어떤 약속으로 이어 쓰는지만 적습니다. **옵션과 예는 각 파일의 맨 위 주석**에 있습니다.

## 무엇이 필요할 때 무엇을 쓰나

| 필요한 것 | 모듈 |
|---|---|
| 렌더러, 화면 합성, 창 크기와 해상도, 시점 이동, 모델 읽기, 셰이더 준비 | [`stage.js`](../../3d/shared/stage.js) |
| 단추, 시계, 시각 막대 | [`ui.js`](../../3d/shared/ui.js), [`page.css`](../../3d/shared/page.css) |
| 화면의 글과 언어 | `locale.js` → [언어](language.md) |
| 키보드로 카메라 옮기기 | [`move-keys.js`](../../3d/shared/move-keys.js) |
| 해의 자리와 하늘빛 | [`day.js`](../../3d/shared/day.js) |
| 재질에 셰이더 더하기, 안개, 도시의 하늘 | [`shader.js`](../../3d/shared/shader.js) |
| 바다와 산의 하늘, 실제 별 | [`sky.js`](../../3d/shared/sky.js) |
| 먼 등불과 전조등 | [`glow.js`](../../3d/shared/glow.js) |
| 흐림, 비, 눈, 무지개, 안개 | `weather.js` → [날씨](world.md#날씨) |
| 물이나 바닥에 비친 모습 | [`mirror.js`](../../3d/shared/mirror.js) |
| 부피가 있는 안개와 구름 | [`volume.js`](../../3d/shared/volume.js) |
| 도로, 신호등, 가로등 | [`street.js`](../../3d/shared/street.js) |
| 둘레의 건물 | [`buildings.js`](../../3d/shared/buildings.js) |
| 자동차 | [`cars.js`](../../3d/shared/cars.js) |
| 벤치, 정류장, 표지판 | [`props.js`](../../3d/shared/props.js) |
| 나무와 숲, 계절 | [`trees.js`](../../3d/shared/trees.js) |
| 사람 | [`people.js`](../../3d/shared/people.js) |
| 배경의 새, 개, 고양이 | [`animals.js`](../../3d/shared/animals.js) |
| 아주 멀리 나는 새 떼 | [`flock.js`](../../3d/shared/flock.js) |
| 작은 모양을 코드로 만들기 | [`mold.js`](../../3d/shared/mold.js) |
| 난수, 노이즈 | [`noise.js`](../../3d/shared/noise.js) |
| 물체 수백 개를 빨리 그리기 | [`batch.js`](../../3d/shared/batch.js) |
| 화면을 그림처럼 바꾸기 | `style.js` → [화풍](style.md) |
| 지금 화면을 그림 파일로 저장 | `capture.js`. `style.js`를 쓰면 저절로 붙는다 |
| 고양이나 새가 되어 돌아다니기 | `character/`, `hero/` → [캐릭터](character.md#파일) |
| HTML 하나로 묶기, 모델 내려받기 | [`vite.js`](../../3d/shared/vite.js), [`get-model.js`](../../3d/shared/get-model.js) |

모두 함께 쓰는 예는 [견본 페이지](sample/web/src/main.js)에 있습니다.

## 공통 약속

장면에 물건을 놓는 모듈은 쓰는 법이 같습니다.

```js
const X = new Something(scene, std, list, { ground });      // 한 번
X.update(...);                                              // 화면마다
X.lamp = S.lamp;                                            // 밤이면 1
```

- **`std`**: 페이지의 재질 함수입니다. 이것을 넘기므로 모듈이 만든 것에도 페이지의 안개와 빛이 똑같이 듭니다.
- **`list`**: `{ kind, at: [x, y, z], face }` 꼴의 목록입니다. `face`는 라디안이며 0이 +x, 양수가 -z 쪽입니다.
- **`ground(x, z)`**: 땅의 높이입니다. 평평하면 뺍니다.
- **`hit(...)`**: 부딪히는지 알려 줍니다. 키보드 이동의 `solid`에 모읍니다.

## 데이터의 흐름

**시각**: 시각 막대 → `day.js`의 `S`(해의 방향, 하늘빛, 밤의 정도) → 모든 재질이 함께 쓰는 유니폼과 해, 모듈의 `lamp`. 시각이 바뀌면 값만 바꾸고 재질은 새로 만들지 않습니다.

**거리**: 길 목록 하나를 `Streets`, `Buildings`, `Cars`가 함께 씁니다. 그래서 차선, 신호, 가게, 자동차가 서로 맞습니다.

**만드는 차례**: `Streets` → `Buildings` → `Props` → `Trees` → `Cars` → `People` → `Animals`. 앞의 것이 뒤의 것에 자리를 줍니다. 거리는 신호와 보도를, 물건은 가로수가 피할 자리를, 사람은 새가 달아날 까닭을 줍니다.

## 고를 때의 기준

- 나무와 동물은 그 자리에 실제로 있는 종류를 고릅니다. 동물은 붐비는 곳도 수십 마리면 됩니다.
- 걷는 사람은 그림자 지도에 넣지 않습니다(`cast: false`). 떠난 자리에 그림자가 남습니다.
- 가로등은 실제 광원을 늘리지 않고 `lightField`와 `lit`으로 비춥니다.
- 물에 비친 모습은 장면을 한 번 더 그리는 일입니다. 작은 것과 먼 것은 빼고, 물이 보일 때만 그립니다.
- 안개는 재질의 안개(`haze`)로 되는지 먼저 보고, 모자랄 때만 `volume.js`를 씁니다.
- `batch.js`는 물체가 수백 개라 자바스크립트가 바쁜 페이지에만 씁니다. 묶은 물체는 움직이지 않습니다.

1:100처럼 줄여 만든 장면에서는 `Cars`에 `unit`을 주고 `People`은 크기를 바꿉니다. `Trees`는 줄이기를 지원하지 않습니다.

## 모듈을 고칠 때

- 옵션을 더할 때는 기본값이 지금과 똑같이 움직이게 합니다. 거의 모든 페이지가 함께 씁니다.
- 두 페이지 넘게 쓸 것만 공용으로 옮깁니다. 한 페이지의 값(색, 위도, 거리)은 옵션으로 받습니다.
- 옵션의 뜻은 그 파일의 맨 위 주석에 적습니다. 약속이나 흐름이 바뀔 때만 이 문서를 고칩니다.
- 고치면 쓰는 페이지를 다시 빌드하고 전후를 견줍니다. → [올리기](../guides/publishing.md#공용-모듈을-고쳤을-때)
