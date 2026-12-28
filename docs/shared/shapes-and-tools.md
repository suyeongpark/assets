# 모양과 도구

[공용 모듈 목록](README.md) · [전체 예제](../web-page.md)

## `noise.js`

| 이름 | 쓰임 |
|---|---|
| `rng(seed)` | 씨앗이 정해진 난수 함수. `Math.random()` 대신 늘 이것을 쓴다 |
| `noise(x, y)`, `fbm(x, y, 겹)`, `ridged(x, y, 겹)` | 부드러운 노이즈, 겹친 노이즈, 산등성이 |
| `smooth(a, b, x)`, `mix(a, b, t)` | 부드러운 계단, 섞기 |
| `noiseTex`, `waterNormals` | 이음매 없는 노이즈 그림과 물결의 법선. 셰이더의 `uN`이 `noiseTex`다 |
| `noiseNow()`, `noiseSoon(쉬기)` | 같은 그림을 필요할 때 만든다. `noiseSoon`은 여러 화면에 나누어 만든다. `noiseTex`를 가져오면 페이지를 열 때 만들어 0.4초까지 늦어질 수 있으므로, 나중에 쓰는 모듈은 이것을 쓴다 |

셰이더에서는 새 텍스처를 만들기 전에 `uN`을 크기를 바꿔 가며 겹쳐 읽어 봅니다. 한 가지 크기만 쓰면 되풀이가 눈에 띕니다.

## `mold.js`

작은 물건을 코드로 만드는 도구입니다. 조각을 붙이고 `done()`을 부르면 법선까지 갖춘 도형이 나옵니다.

```js
const IRON = [.05, .05, .055, 8], LIT = [1, .8, .5, 6];      // 빛깔(선형 RGB)과 부위 번호
const m = new Mold();
m.post(0, 0, 0, 3.2, .06, .04, 10, IRON);                    // 기둥: x, z, 아래, 위, 반지름 둘, 각의 수
m.box(-.15, .15, 3.2, 3.6, -.15, .15, LIT);                  // 상자: x, y, z의 처음과 끝
const U = { uLit: { value: 0 } };
const lamp = new THREE.InstancedMesh(m.done(), stuff(std, U), 20);
U.uLit.value = S.lamp;                                       // 화면마다
```

| 부위 번호 | 뜻 |
|---|---|
| 0 | 인스턴스의 빛깔(`setColorAt`)로 칠하는 곳 |
| 1, 2, 5, 8 | 유리, 무광, 칠, 금속 |
| 6 | 밤에 켜지는 곳(`uLit`) |
| 7 | 늘 켜진 곳 |

- 도형을 만드는 함수는 `tri` `quad` `box` `post` `rod` `disc` `ball` `loft`입니다. `put(x, y, z, face, m => …)`은 그 안에서 만든 것을 옮기고 돌립니다.
- `hook(재질, 이름, 유니폼, [[0 정점 / 1 화소, 자리, 코드]])`는 이미 `patch`한 재질에 코드를 더 잇습니다. 어느 페이지의 재질에나 붙여야 하는 공용 모듈을 만들 때 씁니다. 페이지 안에서는 `patch`로 충분합니다.

## `batch.js`

재질이 같은 물체 수백 개를 그리기 명령 하나로 묶습니다. 물체가 많아 자바스크립트가 바쁜 페이지에만 씁니다.

```js
const batch = new Batch(scene, meshes, { cell: 60 });      // 자리와 재질을 다 정한 뒤, warm 전에
batch.update(camera);                                      // 화면마다, visible을 정한 뒤 그리기 전에
```

- 묶은 물체는 움직이지 않습니다. 자리, 색, 정점이 묶을 때의 것으로 굳습니다. `visible`, `castShadow`와 재질의 값은 바꿔도 됩니다.
- 물, 반투명, 뼈대가 있는 것은 알아서 빼고 `batch.left`에 담습니다.
- 묶지 않는 `InstancedMesh`에는 `weld(geometry)`를 불러 같은 꼭짓점을 합칩니다.

줄어드는 것과 줄지 않는 것, 겹친 면을 다루는 법은 [공용 코드 README의 '그리기 명령 묶기'](../../3d/shared/README.md#그리기-명령-묶기-batchjs)에 있습니다. 실제로 쓰는 예: [경복궁](../../3d/landmarks/gyeongbokgung/web/src/main.js), [한강](../../3d/nature/hangang/web/src/main.js)
