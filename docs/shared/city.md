# 거리와 시가지

[공용 모듈 목록](README.md) · [전체 예제](../web-page.md)

네 모듈은 **길 목록 하나**를 함께 씁니다. 길을 한 번 적으면 차선, 신호, 보도, 가게, 자동차가 서로 맞습니다.

```js
const roads = [
  { path: [[-300, 0, 40], [300, 0, 40]], lanes: 2, two: true, speed: 13 },      // 왕복 4차로
  { path: [[60, 0, -200], [60, 0, 260]], lanes: 1, two: true, speed: 9 }
];
const light = lightField(), L = lit(std, light);
const streets = new Streets(scene, L, roads, { light, ground });
const houses = new Buildings(scene, L, town({ roads, area: [-200, 40, 200, 220] }), { roads, ground });
const props = new Props(scene, L, furnish(streets), { ground });
const cars = new Cars(scene, L, traffic(roads, { gap: 30 }), { sun, ground });
```

| 길의 값 | 뜻 |
|---|---|
| `path` | 도로 **가운데 선**의 점들 |
| `lanes`, `two`, `lw` | 한 방향의 차로 수, 양쪽으로 다니는지, 차로의 폭(기본 3.2m) |
| `off` | 첫 차로의 왼쪽 끝이 선에서 떨어진 거리 |
| `speed`, `loop` | 자동차의 빠르기[m/s], 고리 길 |
| `walk` | 보도의 폭. `[왼쪽, 오른쪽]`으로 따로, 0이면 없음 |
| `median`, `bus` | 가운데 화단의 폭, 바깥 차로가 버스 차로인지 |
| `cross`, `signal` | 길 가운데 횡단보도의 자리들, `false`면 신호등 없음 |

자동차는 오른쪽으로 다닙니다. 일방통행은 `two`를 빼고 `path`의 순서대로 달립니다.

## 밤의 가로등 빛

재질 함수를 `L = lit(std, light)`로 감싸 넘기면 가로등 밑에서 밝아집니다. 땅, 사람, 나무에도 `std` 대신 `L`을 넘깁니다. 실제 광원을 늘리지 않으므로 가로등이 수백 개여도 느려지지 않습니다. `Streets`나 `Lamps`를 만들 때 같은 `light`를 넘겨야 켜집니다.

## `street.js`

| 이름 | 쓰임 |
|---|---|
| `streets.spots({ step, from, side })` | 보도 위에 고르게 뽑은 자리 `{ at, face }`. 가로수, 물건, 서 있는 사람 |
| `streets.walks({ from })` | 보도를 따라 걷는 길. `People`의 `path` |
| `streets.zebra` | 횡단보도 `{ a, b, go() }`. `go()`가 참이면 보행 신호가 초록 |
| `streets.nodes` | 교차로 |
| `streets.lamp` | 가로등과 신호등의 밝기(0~1) |

- 길이 만나는 곳은 스스로 찾아 신호등과 횡단보도를 놓습니다. 높이가 3m 넘게 다르면 고가로 봅니다.
- 길이 없는 광장이나 공원에는 `new Lamps(scene, L, [{ kind: 'park', at, face }], { ground, light })`를 씁니다. 종류는 `road` `twin` `park` `hanok` `bollard`입니다.

## `buildings.js`

건물은 두 가지로 적습니다.

```js
{ kind: 'shop', at: [x, y, z], w: 12, d: 10, h: 14, face: 0 }      // 상자
{ poly: [[x, z], ...], h: 24 }                                     // 지도의 윤곽. kind는 높이와 넓이로 고른다
```

- 종류는 `house` `shop` `office` `glass` `apt` `mall` `plant`입니다.
- `roads`를 넘기면 길을 보는 벽의 1층이 가게가 되고 간판이 달립니다.
- 지도 자료가 없는 곳은 `town({ roads, area, keep, tall, apt })`로 채웁니다. `tall(x, z)`가 클수록 높은 건물이 섭니다.
- 주인공이 설 자리는 `keep(x, z)`에서 거짓을 돌려줘 비웁니다.
- 화면마다 `houses.update(camera)`, 밤에는 `houses.lamp = S.lamp`입니다.

## `cars.js`

| 이름 | 쓰임 |
|---|---|
| `traffic(길, { gap, mix })` | 달리는 차의 목록. `gap`은 붐빌 때 차 사이의 거리[m] |
| `{ kind: 'taxi', at, face }` | 세워 둔 차. 같은 목록에 섞는다 |
| `cars.share = flow(시각)` | 출퇴근 때 붐비게 |
| `cars.lamp` | 전조등과 후미등 |

- 종류는 `sedan` `hatch` `suv` `van` `taxi` `minitruck` `truck` `bus` `coach` `bike`입니다. 길마다 `mix: { sedan: 5, taxi: 3, bus: 1 }`로 비율을 바꿉니다. 자동차 전용 도로에서는 `bike`를 뺍니다.
- **`Streets`를 먼저 만듭니다.** `Streets`가 길에 정지선과 신호(`stops`)를 채워야 차가 신호를 지킵니다. 거리 모듈 없이 쓸 때는 `stops: [{ s, back, red: way => 빨간불인가 }]`를 직접 적습니다.
- 그림자는 해의 방향으로 스스로 셈합니다. `sun`을 넘기고, 그림자 지도에는 넣지 않습니다.
- 배나 비행기처럼 직접 만드는 탈것에는 `paint`, `box`, `PAINTED`를 쓸 수 있습니다.

## `props.js`

`furnish(streets)`가 벤치, 쓰레기통, 정류장, 표지판, 자전거를 보도에 늘어놓습니다. 직접 놓을 때는 목록에 더합니다.

```js
new Props(scene, L, [...furnish(streets, { bench: 40, bus: 260 }), { kind: 'guide', at: [4, 0, 9], face: 1.57 }], { ground });
```

종류는 `bench` `seat` `shelter` `stop` `bollard` `bin` `planter` `pot` `speed` `cross` `parking` `noentry` `guide` `bike` `rack` `parasol` `fence` `hydrant` `mailbox`입니다.

가로수를 심을 때는 물건과 겹치는 자리를 거릅니다.

```js
streets.spots({ step: 12 }).filter(p => !props.hit(p.at[0], 1, p.at[2], 2)).map(p => ({ kind: 'ginkgo', at: p.at, h: 9 }));
```
