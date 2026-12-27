# 사람, 동물, 나무

[공용 모듈 목록](README.md) · [전체 예제](../web-page.md)

## `people.js`: 사람

```js
const folk = new People(scene, std, [
  { kind: 'man', at: [3, 0, 5], face: 0, act: 'photo' },                                // 서 있는 사람
  { kind: 'woman', path: [[0, 0, 0], [0, 0, 40]], speed: 1.1, off: .6 },                 // 걷는 사람
  ...crowd(40, { man: 4, woman: 4, child: 1 }).map((p, i) => ({ ...p, path: 길[i % 길.length] }))
], { ground, cast: false });
folk.update(dt, camera.position);      // 화면마다. 카메라가 아니라 자리를 넘긴다
```

| 값 | 고를 수 있는 것 |
|---|---|
| `kind` | `man` `woman` `dress` `child` `hiker`(배낭) `traveler`(여행 가방) `hanbokM` `hanbokF` `guard`(수문장) `monk` |
| `act` | `stand` `sit` `photo` `look`(올려다보기) `talk` `lean`(난간에 기대기) `greet`(합장) `bow`(절) `guard` `kneel` |
| 그 밖 | `h` 키, `top` `bottom` `extra` 옷 빛깔(선형 RGB), `seat` 앉는 높이, `spear: true` 창 |
| 걷기 | `speed`, `off`(길 가운데에서 비켜 걷는 거리), `loop`, `once: true`와 `done`(끝까지 걷고 멈추기) |

- **`cast: false`를 기본으로 생각하세요.** 그림자 지도는 가끔만 굽기 때문에, 켜 두면 걸어간 사람의 그림자가 바닥에 남습니다. 끄면 발밑의 어둠만 그립니다. 움직이지 않는 사람만 있거나 그림자를 늘 굽는 장면에서만 켭니다.
- 장면은 `folk.list[i]`의 `at`, `face`, `act`, `path`를 바꿔 만듭니다. 자세는 부드럽게 이어집니다.
- 직접 옮길 때는 `at`을 바꾸고 `pace`에 빠르기[m/s]를 줘야 다리가 움직입니다.
- `folk.share = .3`은 셋 가운데 하나만 보입니다. 밤에 줄일 때 씁니다. 통째로 숨기려면 `folk.root.visible`입니다.
- 앉은 사람의 `at`은 엉덩이 자리의 바닥입니다. `props.js`의 벤치에는 `{ act: 'sit', seat: .43 }`에 벤치의 `at`과 `face`를 줍니다.
- 나중에 사람을 더할 때는 `max`에 종류마다의 자리 수를 넉넉히 줍니다.

## `animals.js`: 새, 개, 고양이

```js
const A = new Animals(scene, std, [
  ...around('pigeon', 24, [0, 0, 10], 6),                              // 한 무리. 가운데와 반지름
  { kind: 'gull', act: 'fly', at: [0, 20, 0], r: 30 },                 // 맴도는 새
  { kind: 'dog', with: folk.list[3] },                                 // 주인과 줄로 이은 개
  { kind: 'cat', act: 'sit', at: [4, 0, 2], shy: 0 }                   // 달아나지 않는 고양이
], { ground });
A.update(dt, camera.position, folk.list);      // 화면마다. 사람이 다가오면 새가 날아오른다
```

| 종류 | `act` |
|---|---|
| `pigeon` `magpie` `sparrow` `gull` `duck` `egret` `heron` `crane` | `roam`(기본) `stand` `swim` `fly` |
| `dog` `cat` | `stand` `sit` `lie` `roam`, 또는 `path`를 따라 걷기 |

- `swim`은 `at`의 y가 물의 높이입니다.
- `keep(x, z)`가 거짓인 곳에는 가지 않습니다. 물이나 건물 위를 막습니다.
- 그 자리에 실제로 사는 것만 조금 놓습니다. 광장의 비둘기, 궁궐의 까치, 바다의 갈매기입니다. 붐비는 곳도 수십 마리면 됩니다.

## `trees.js`: 나무와 숲

```js
const T = new Trees(scene, std, [
  { kind: 'zelkova', at: [12, 0, 4], h: 14 },
  ...wood({ area: [-200, -200, 200, 200], step: 7, mix: { pine: 3, oak: 5, maple: 1 }, keep: (x, z) => 길이나건물(x, z) ? 0 : 1 })
], { ground, sun, season: '여름' });
if (T.update(dt, camera)) renderer.shadowMap.needsUpdate = true;      // 화면마다
```

| 값 | 뜻 |
|---|---|
| `kind` | `pine` `oak` `zelkova` `ginkgo` `maple` `cherry` `willow` `fir` `shrub` `azalea` |
| `h`, `turn`, `tint` | 키[m], 도는 각, 빛깔에 곱할 값. 빼면 알맞게 정한다 |
| `T.setSeason('가을')` | 계절. `[봄, 여름, 가을, 겨울]`의 비율로도 준다 |
| `T.snow`, `T.wind` | 쌓인 눈, 바람(0~1) |
| `T.hit(위치)` | 줄기에 부딪히는지 |

- 그 자리에 실제로 있는 나무를 고릅니다. 궁궐의 소나무와 느티나무, 광화문의 은행나무, 여의도의 벚나무입니다.
- `keep`은 심을 확률입니다. 길과 건물에서 0을 돌려주지 않으면 나무가 길을 막습니다.
- `sun`을 주면 가까운 1,500그루만 그림자를 드리웁니다(`shade`).
- 무거우면 `T.detail`을 `.6`쯤으로 낮추거나 `far`로 먼 나무를 자릅니다. 숲이 3만 그루를 넘으면 심는 간격부터 넓힙니다.

## `flock.js`: 단순한 새와 사람

나무나 사람 모듈보다 먼저 만든 가벼운 방식입니다. 멀리 나는 새 떼처럼 아주 작게 보이는 것에만 씁니다. 새로 만드는 페이지의 사람과 가까운 새는 위의 모듈을 씁니다.
