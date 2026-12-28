# 공용 모듈

[`3d/shared/`](../../3d/shared/)에 있는 코드입니다. 여기서는 언제 무엇을 어떻게 쓰는지 적습니다. 모든 모듈을 한꺼번에 쓰는 예는 [웹페이지](../web-page.md)의 `main.js`에 있습니다.

## 무엇이 필요할 때 무엇을 쓰나

| 필요한 것 | 모듈 | 설명 |
|---|---|---|
| 렌더러, 화면 합성, 시점 이동, 모델 읽기 | `stage.js` | [화면과 조작](stage-and-controls.md) |
| 단추, 시계, 시각 막대 | `ui.js`, `page.css` | [화면과 조작](stage-and-controls.md) |
| 키보드로 걷기 | `move-keys.js` | [화면과 조작](stage-and-controls.md) |
| 해의 자리와 하늘빛 | `day.js` | [빛, 하늘, 물](light-sky-water.md) |
| 재질에 셰이더 더하기, 안개, 도시의 하늘 | `shader.js` | [빛, 하늘, 물](light-sky-water.md) |
| 바다와 산의 하늘, 실제 별 | `sky.js` | [빛, 하늘, 물](light-sky-water.md) |
| 먼 등불과 전조등 | `glow.js` | [빛, 하늘, 물](light-sky-water.md) |
| 물이나 바닥에 비친 모습 | `mirror.js` | [빛, 하늘, 물](light-sky-water.md) |
| 부피가 있는 안개와 구름 | `volume.js` | [빛, 하늘, 물](light-sky-water.md) |
| 사람 | `people.js` | [사람, 동물, 나무](people-animals-trees.md) |
| 새, 개, 고양이 | `animals.js` | [사람, 동물, 나무](people-animals-trees.md) |
| 나무와 숲, 계절 | `trees.js` | [사람, 동물, 나무](people-animals-trees.md) |
| 도로, 신호등, 가로등 | `street.js` | [거리와 시가지](city.md) |
| 둘레의 건물 | `buildings.js` | [거리와 시가지](city.md) |
| 자동차 | `cars.js` | [거리와 시가지](city.md) |
| 벤치, 정류장, 표지판 | `props.js` | [거리와 시가지](city.md) |
| 작은 모양을 코드로 만들기 | `mold.js` | [모양과 도구](shapes-and-tools.md) |
| 난수, 노이즈 | `noise.js` | [모양과 도구](shapes-and-tools.md) |
| 물체 수백 개를 빨리 그리기 | `batch.js` | [모양과 도구](shapes-and-tools.md) |
| 화면을 유화, 수채화, 연필 스케치 같은 열다섯 가지 그림으로 바꾸기 | `style.js` | [화풍](style.md) |
| 한 시점을 손으로 다듬은 유화로 보여 주는 단추 | `style/scene.js` | [명장면](style.md#명장면) |
| 새나 고양이가 되어 돌아다니기 | `character.js`, `hero.js` | [동물이 되어 보기](character.md) |

주인공인 건물이나 유물은 모듈로 만들지 않습니다. 모듈은 둘레와 배경을 맡습니다.

## 공통 약속

장면에 물건을 놓는 모듈(`Streets` `Buildings` `Cars` `Props` `Trees` `People` `Animals`)은 쓰는 법이 같습니다.

```js
const X = new Something(scene, std, list, { ground });      // 한 번
X.update(...);                                              // 화면마다
X.lamp = S.lamp;                                            // 밤이면 1
```

- **`std`** 는 페이지의 재질 함수 `(옵션, patch 옵션) => 재질`입니다. 이것을 넘기므로 모듈이 만든 것에도 페이지의 안개와 빛이 똑같이 듭니다. 보통 `look.js`에서 만듭니다.
- **`list`** 의 항목은 `{ kind, at: [x, y, z], face }` 꼴입니다. `face`는 라디안이며 0이 +x, 양수가 -z 쪽입니다.
- **`ground(x, z)`** 를 넘기면 땅의 높이를 여기서 읽습니다. 땅이 평평하면 빼도 됩니다.
- **`hit(...)`** 는 부딪히는지 알려 줍니다. 키보드 이동의 `solid`에 모읍니다.

`update`에 넘기는 값은 모듈마다 다릅니다.

| 모듈 | 화면마다 | 부딪힘 |
|---|---|---|
| `Streets` | `update(dt, camera)` | 없음 |
| `Buildings` | `update(camera)` | `hit(x, y, z, r)` |
| `Props` | `update(camera)` | `hit(x, y, z, r)` |
| `Cars` | `update(dt, camera)` | `hit(위치)` |
| `Trees` | `update(dt, camera)`. 참이면 그림자를 다시 굽는다 | `hit(위치)` |
| `People` | `update(dt, camera.position)` | 없음 |
| `Animals` | `update(dt, camera.position, people.list)` | 없음 |

## 만드는 순서

`Streets` → `Buildings` → `Props` → `Trees` → `Cars` → `People` → `Animals`

앞의 것이 뒤의 것에 자리를 줍니다. 거리는 신호와 보도의 자리를, 물건은 가로수를 피할 자리를, 사람은 개의 주인과 새가 달아날 까닭을 줍니다.

## 줄여 만든 모델

모듈은 1 = 1m를 기준으로 거리에 따른 단순화를 정합니다. 1:100처럼 줄인 장면에서는 이렇게 맞춥니다.

| 모듈 | 방법 |
|---|---|
| `Cars`, `traffic` | `unit: .01`. `path`는 장면의 단위, 나머지는 m |
| `People` | `P.root.scale`을 바꾸고 `near`, `far`, `keep`도 같은 비율로 |
| `Trees` | 줄이기를 지원하지 않는다 |

## 모듈을 고칠 때

- 옵션을 더할 때는 기본값이 지금과 똑같이 움직이게 합니다. 거의 모든 페이지가 함께 씁니다.
- 고치면 쓰는 페이지를 다시 빌드하고 전후를 견줍니다. → [올리기](../publishing.md#공용-모듈을-고쳤을-때)
- 두 페이지 넘게 쓸 것만 공용으로 옮깁니다. 한 페이지의 값(색, 위도, 거리)은 옵션으로 받습니다.
- 모듈 맨 위의 주석과 이 문서를 함께 고칩니다.
