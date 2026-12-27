# 동물이 되어 보기

[공용 모듈 목록](README.md) · [전체 예제](../web-page.md)

`character.js`는 단추를 눌렀을 때만 동물의 몸으로 장면을 돌아다니게 합니다. 움직임, 부딪힘, 따라가는 카메라, 키보드와 조이스틱을 맡고, 동물의 모양과 몸짓은 `hero.js`에 있습니다. 끄면 페이지의 카메라와 조작이 그대로 돌아옵니다.

| 동물 | 클래스 | 움직임 | 쓰는 페이지 |
|---|---|---|---|
| 새(황조롱이) | `Kestrel` | 날갯짓, 활공, 돌 때 기울기, 제자리 날기, 내려앉기와 날아오르기 | [울산바위](../../3d/nature/ulsanbawi/) |
| 고양이 | `Cat` | 걷기, 달리기, 뛰어오르기, 앉기, 꼬리와 귀, 눈 깜박임 | [불국사](../../3d/landmarks/bulguksa/) |

[`animals.js`](people-animals-trees.md)의 새와 고양이는 멀리 있는 배경용입니다. 가까이 따라가며 보는 것은 여기 것을 씁니다.

## 조작

| | 새 | 고양이 |
|---|---|---|
| `W` `A` `S` `D`, 방향키 | 날갯짓, 방향, 제자리 날기 | 카메라가 보는 쪽을 기준으로 걷기 |
| `Shift` | 빠르게 | 달리기 |
| `Space` (`E`) | 오르기, 앉아 있으면 날아오르기 | 뛰어오르기 |
| `Q` (`C`) | 내려가기 | 앉기 |
| `V` | 동물의 눈으로 보기 | 같음 |
| 드래그, 휠 | 둘러보기, 거리 | 같음 |
| `Esc`, 단추, 시점 단추 | 나가기 | 같음 |

휴대폰에서는 조이스틱과 둥근 단추 세 개가 나옵니다. 조이스틱을 앞으로 끝까지 밀면 빨라집니다. 주소에 `?ch=1`을 붙이면 켠 채로, `?ch=2`면 동물의 눈으로 열립니다.

## 붙이는 법

1. 페이지의 `web/`에서 `npm install --save-exact three-mesh-bvh@0.10.1`을 실행합니다.
2. `vite.config.js`에서 공용 모듈이 이것을 찾게 합니다.

```js
const conf = page(viteSingleFile);
conf.resolve.dedupe.push('three-mesh-bvh');
export default conf;
```

3. `main.js`에 붙입니다.

```js
import { Character } from '../../../../shared/character.js';
import { Cat } from '../../../../shared/hero.js';

let hero;                                                              // fitWindow보다 먼저
fitWindow({ ..., fov: () => hero?.on ? hero.fov : 38 });
function go(n) { hero?.leave(); ... }                                  // 시점 단추를 누르면 나간다

hero = new Character({                                                 // moveKeys보다 먼저
  Hero: Cat, label: '고양이가 되어 걷기', box: '#views',
  scene, camera, renderer, ctl, sun, std, comp,
  solid: { meshes: () => walls, cell: 8, round: (x, z, r) => [] },
  start: () => ({ at: [1.3, 7.3, -10.6], yaw: 1.72 }), limit: [-84, 54, -98, 56]
});

if (hero.on) hero.update(dt); else { /* 원래의 카메라 움직임 */ }        // 화면마다
const { rest } = await warm(...); ready(); rest.then(() => hero.prepare());   // 첫 화면 뒤에
if (hero.want) hero.start(hero.want === '2');
```

옵션은 모두 `character.js`의 맨 위 주석에 있습니다.

## 부딪힘

- `solid.meshes`에는 몸이 닿을 것만 넣습니다. 벽, 계단, 담장, 마루면 됩니다. 지붕, 공포, 불상처럼 닿지 않는 것은 빼고, 울퉁불퉁한 돌벽은 상자 하나로 바꿉니다.
- 작은 조각이 많으면 `cell`을 주어 칸으로 합칩니다. 찾아보기 나무(BVH)는 가까이 갔을 때 한 칸씩 만듭니다.
- 땅의 높이를 함수로 알면 `solid.ground`를, 나무나 사람은 `solid.round`를 씁니다.
- 고양이는 34cm까지의 턱을 그냥 오르고, 72cm까지는 막히면 스스로 뛰어오릅니다. 좁은 틈에 걸리면 옆의 빈자리로 비켜나고, 그래도 안 되면 조금 전의 안전한 자리로 돌아갑니다.
- 그리는 모양에 속이 빈 벽이나 몸보다 좁은 틈이 있으면 상자로 메웁니다.

## 붙일 때 볼 것

- **시간**: 준비는 첫 화면 뒤에 조금씩 합니다. 그 전에 단추를 누르면 '준비 중'이 잠깐 보입니다.
- **재질**: 털과 깃은 페이지의 `std`를 거칩니다. 셰이더에서 쓰는 이름은 `pre` `vert` `pars` `vpars` `albedo` `rough` `emit`이므로, `std`가 이것을 덮어쓰지 않고 이어 붙여야 합니다.
- **조작판**: 넓은 화면에서 단추 때문에 줄이 늘어나면 `float: true`로 조작판 위에 띄웁니다.
- **화각**: 화각에 따라 정하는 값이 페이지에 있으면 켜져 있는 동안 화면마다 다시 셉니다.
- **시험**: `hero.step(dt, { x, y, run, tap })`은 그리지 않고 한 걸음만 움직입니다. 이것으로 벽과 계단에 수만 번 걸어 보게 하고 뚫림과 끼임을 셉니다.

## 새 동물 더하기

`hero.js`에 `{ build, root, pose, eye, KIND }`를 갖춘 클래스를 만듭니다. `KIND.mode`가 `'fly'`면 새처럼, `'walk'`면 고양이처럼 움직입니다. 살은 `flesh`(굵기가 변하는 막대를 이어 붙인 모양), 부리와 눈은 `Parts`로 만듭니다. 걷는 동물의 몸 크기는 `character.js`의 `BODY`에 고양이 치수로 적혀 있으므로, 크기가 다르면 그 값을 `KIND`로 옮겨야 합니다.
