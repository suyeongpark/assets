# 동물이 되어 보기

[공용 모듈 목록](README.md) · [전체 예제](../web-page.md)

`character.js`는 단추를 눌렀을 때만 동물의 몸으로 장면을 돌아다니게 합니다. 움직임, 부딪힘, 따라가는 카메라, 키보드와 조이스틱을 맡고, 동물의 모양과 몸짓은 `hero.js`에 있습니다. 끄면 페이지의 카메라와 조작이 그대로 돌아옵니다.

| 동물 | 클래스 | 움직임 | 쓰는 페이지 |
|---|---|---|---|
| 새(황조롱이) | `Kestrel` | 날갯짓, 활공, 돌 때 기울기, 제자리 날기, 내려앉기와 날아오르기 | [울산바위](../../3d/nature/ulsanbawi/) |
| 고양이(치즈 무늬) | `Cat` | 걷기, 달리기, 뛰어오르기, 앉기, 벽 타기, 지붕 오르기, 꼬리와 귀, 눈 깜박임 | [불국사](../../3d/landmarks/bulguksa/) |
| 고양이(고등어 무늬) | `Mackerel` | 위와 같음 | [경복궁](../../3d/landmarks/gyeongbokgung/) |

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

`climb`을 준 페이지에서는 고양이가 벽을 탑니다. 벽이나 기둥 앞에서 계속 밀거나 벽으로 뛰면 붙잡고 오릅니다. 바깥에서 기둥으로 다가갈 때는 40cm쯤 비껴 있어도 잡습니다. 낮고 얇은 울타리는 뛰어넘습니다.

| 벽에서 | |
|---|---|
| `W` `S` | 오르기, 내려가기. `Shift`를 함께 누르면 빠르게 오른다. 옆이나 뒤 키로 밀어서 잡았으면 그 키를 뗄 때까지 그것이 오르기이다 |
| `A` `D` | 옆으로 가기 |
| `Space`, `C` | 벽을 차고 뛰어내리기 |

벽 끝에 닿으면 저절로 올라섭니다. 지붕 끝에서는 멈춰 서고, 0.6초쯤 계속 밀면 뛰어내립니다. 아무리 높아도 네 발로 내려앉습니다. 오를 수 없는 벽을 계속 밀면 앞발로 벽을 짚고 서고, '여기는 오를 수 없어요'가 잠깐 나옵니다.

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

- `solid.meshes`에는 몸이 닿을 것만 넣습니다. 벽, 계단, 담장, 마루면 됩니다. 불상처럼 닿지 않는 것은 빼고, 울퉁불퉁한 돌벽은 상자 하나로 바꿉니다. 벽을 타지 않는 페이지는 지붕과 공포도 뺍니다.
- 작은 조각이 많으면 `cell`을 주어 칸으로 합칩니다. 찾아보기 나무(BVH)는 가까이 갔을 때 한 칸씩 만듭니다. 목록에 높이를 함께 주면(`[도형, 행렬, 높이]`) 그 위의 삼각형은 버립니다.
- 가지 않을 곳(물, 담 바깥)은 `ban(x, z, y)`가 `true`를 돌려주게 합니다. 고양이는 그 가장자리를 따라갑니다.
- 땅의 높이를 함수로 알면 `solid.ground`를, 나무나 사람은 `solid.round`를 씁니다.
- 고양이는 34cm까지의 턱을 그냥 오르고, 72cm까지는 막히면 스스로 뛰어오릅니다. 좁은 틈에 걸리면 옆의 빈자리로 비켜나고, 그래도 안 되면 조금 전의 안전한 자리로 돌아갑니다.
- 그리는 모양에 속이 빈 벽이나 몸보다 좁은 틈이 있으면 상자로 메웁니다.

## 벽 타기와 지붕

`climb`과 `solid.roofs`를 주면 벽을 타고 지붕에 오릅니다. `cell`도 있어야 합니다.

```js
climb: (x, y, z, n) => !holy.some(b => b.containsPoint(new THREE.Vector3(x, y, z).addScaledVector(n, .3))),   // 이 자리의 벽을 타도 되는지. n은 벽에서 바깥쪽
solid: { meshes: () => walls, roofs: () => tiles, cell: 8, ... }                     // tiles: 기와의 [도형, 행렬] 목록
```

- **나누는 법**: 기와 재질의 도형은 모두 `roofs`에, 벽과 기둥, 서까래, 처마의 판은 `meshes`에 넣습니다. 공포는 상자로 바꿔 넣습니다. 빼면 고양이가 처마로 뛰면서 공포를 뚫고 지나갑니다.
- **지붕의 판**: `roofs`는 기와 그대로 부딪히지 않습니다. 위에서 본 높이를 25cm 간격으로 읽어 매끈한 판을 만듭니다. 중층처럼 겹친 지붕은 높이마다 따로 만듭니다. 판은 가까이 간 칸만 만들고, 진짜 기와와의 높이 차이는 90%가 -6~+11cm입니다.
- **오를 길**: 벽을 잡기 전에 길을 먼저 찾습니다. 처마가 없으면 벽 끝을 바로 넘습니다. 있으면 처마 밑에서 바깥으로 뛰어 처마 끝을 앞발로 잡습니다. 처마가 벽에서 3.2m보다 많이 나왔거나, 뛰는 길에 걸리는 것이 있거나, 하늘이 보이지 않는 방 안이면 이 길로는 오르지 않습니다.
- **지붕 밑의 벽**: 회랑 안쪽처럼 위가 지붕으로 막힌 벽에서는 9m 안의 하늘이 보이는 쪽을 찾습니다. 그쪽의 바깥 기둥이나 벽에 오를 길이 있으면, 60cm쯤 오른 뒤 벽을 차고 나가 그 바깥쪽에 붙어 오릅니다. 멀면 내려와 달려가서 뛰어오릅니다.
- **오를 수 없는 벽**: 길이 없거나 `climb`이 `false`인 벽은 앞발로 짚고 섭니다. 설 자리가 좁으면 그냥 서서 올려다봅니다.
- **타지 않을 것**: 불단, 석탑, 석등, 실내는 `climb`에서 `false`를 돌려줍니다. 얇은 벽은 안쪽과 바깥쪽의 자리가 거의 같으므로, `n` 쪽으로 30cm쯤 나간 자리가 방 안인지로 가립니다.
- **뒤집은 도형**: 거울처럼 뒤집어 만든 도형을 `meshes`나 `roofs`에 넣을 때는 `geo.computeBoundingBox()`를 다시 부릅니다. 옛 상자가 남아 있으면 그 도형을 엉뚱한 칸에 넣어 부딪히지 않습니다.
- **두 지붕이 파고드는 곳**: 드물게 판 사이에 끼는데, 1.6초 안에 조금 전의 자리로 돌아갑니다. 좁은 곳에서 네 쪽을 다 밀어 보아도 막혀 있으면 이때도 돌아갑니다.

벽에서는 몸이 벽을 바닥처럼 딛습니다. 이때 `hero.js`의 `pose`는 벽을 편 좌표(`frame`)로 발을 놓고, 처마를 넘을 때는 앞발을 처마 끝의 자리(`hold`)에 붙입니다. 길을 찾는 것은 `character.js`의 `route`(바로 위로)와 `aside`(돌아서), 벽 위의 동작은 `grab`과 `climb`, 짚고 서기는 `nope`와 `paw`에 있습니다.

## 붙일 때 볼 것

- **시간**: 준비는 첫 화면 뒤에 조금씩 합니다. 그 전에 단추를 누르면 '준비 중'이 잠깐 보입니다.
- **재질**: 털과 깃은 페이지의 `std`를 거칩니다. 셰이더에서 쓰는 이름은 `pre` `vert` `pars` `vpars` `albedo` `rough` `emit`이므로, `std`가 이것을 덮어쓰지 않고 이어 붙여야 합니다.
- **조작판**: 넓은 화면에서 단추 때문에 줄이 늘어나면 `float: true`로 조작판 위에 띄웁니다.
- **화각**: 화각에 따라 정하는 값이 페이지에 있으면 켜져 있는 동안 화면마다 다시 셉니다.

## 시험하는 법

`hero.step(dt, { x, y, run, tap })`은 그리지 않고 한 걸음만 움직입니다. 이것으로 벽과 계단, 지붕에 수만 걸음을 걸어 보게 하고 뚫림과 끼임을 셉니다. `hero`를 `window.__scene`에 내놓는 시험 빌드에서 합니다.

```sh
cd web && VITE_TEST=1 npx vite build --outDir /tmp/sample-test
```

연 뒤 콘솔에 붙여 넣습니다. 지금 선 자리에서 1분을 아무렇게나 걸은 결과가 나옵니다.

```js
const h = __scene.hero; await h.start(); const P = h.pos, a = P.clone(), b = P.clone(), d = P.clone(), draw = h.update; h.update = () => {};
let through = 0, climbs = 0, was = false; const lost = h.lost ?? 0;
for (let i = 0; i < 3600; i++) {
  if (i % 60 === 0) h.cam.yaw = Math.random() * 6.28;
  h.step(1 / 60, { x: 0, y: 1, run: i % 600 > 400, tap: i % 200 === 0 }); const on = !!h.S.climb; if (on && !was) climbs++;
  b.copy(P); b.y += .24; const l = d.subVectors(b, a).length(); if (i && !on && !was && l > 1e-4 && l < .5 && h.solid.ray(a, d.multiplyScalar(1 / l), l, false)) through++;      // 앞 자리와 지금 자리 사이에 벽이 있으면 뚫린 것이다
  a.copy(b); was = on;
}
h.update = draw; console.log({ 뚫림: through, 벽을_탄_수: climbs, 지붕에_오른_수: h.topped ?? 0, 되돌아간_수: (h.lost ?? 0) - lost });
```

뚫림은 0이어야 합니다. 되돌아간 수(`hero.lost`)는 끼이거나 떨어져서 안전한 자리로 옮긴 수이고, 까닭은 `hero.why`에 남습니다.

시작 자리는 시점마다 다르므로, 모든 시점에서 켜고 네 쪽으로 걸어 봅니다. 시작 높이가 틀리면 그 시점에서만 제자리로 되돌아가 움직이지 못합니다. 시점 단추(`#views`)를 차례로 눌러 보는 코드입니다. 네 수가 모두 0에 가깝거나 되돌아간 수가 0이 아니면 `start`를 고칩니다.

```js
const h = __scene.hero, P = h.pos, at = P.clone(), draw = h.update; h.update = () => {};
for (const b of document.querySelectorAll('#views button[data-v]')) {
  h.stop(); b.click(); await new Promise(r => setTimeout(r, 2600)); await h.start(); h.lost = 0; at.copy(P); const go = [];      // 카메라가 시점에 닿은 뒤에 켠다
  for (let k = 0; k < 4; k++) { P.copy(at); h.S = {}; h.cam.yaw = k * 1.571; for (let i = 0; i < 90; i++) h.step(1 / 60, { x: 0, y: 1 }); go.push(+P.distanceTo(at).toFixed(1)); }
  console.log(b.dataset.v, go, '되돌아감', h.lost);
}
h.stop(); h.update = draw;
```

두 페이지에서 잰 값은 이렇습니다. 걸음은 22~62fps로 바꿔 가며, 벽은 바깥마당의 아무 자리에서 아무 쪽으로나 계속 밀어 처음 닿은 벽을 셌습니다.

| | 경복궁 | 불국사 |
|---|---|---|
| 닿은 벽 | 891 | 535 |
| 지붕이나 담 위에 올라섬(그 가운데 돌아 나가서) | 880 (18) | 469 (55) |
| 짚고 섬: 타지 않게 한 곳 / 길이 없는 곳 | 1 / 10 | 48 / 18 |
| 땅에서 걸음 수, 뚫림, 되돌아감 | 208,800 / 0 / 5 | 162,000 / 0 / 0 |
| 지붕에서 걸음 수, 뚫림, 되돌아감 | 182,160 / 0 / 2 | 159,120 / 1 / 0 |

불국사 지붕의 1은 두 지붕이 만나는 곳에서 10cm 턱을 올라선 것을 센 값입니다. 불국사에서 타지 않게 한 곳은 석탑과 석등, 집 안입니다.

벽을 타는 동안 몸통이 벽이나 진짜 기와에 닿은 깊이는 대개 8cm를 넘지 않습니다. 처마를 넘으며 배가 기와를 스치거나, 기둥을 감고 돌 때입니다. 가장 깊은 때는 극락전 툇마루의 기둥을 돌 때의 13cm입니다.

## 새 동물 더하기

`hero.js`에 `{ build, root, pose, eye, KIND }`를 갖춘 클래스를 만듭니다. `KIND.mode`가 `'fly'`면 새처럼, `'walk'`면 고양이처럼 움직입니다. 살은 `flesh`(굵기가 변하는 막대를 이어 붙인 모양), 부리와 눈은 `Parts`로 만듭니다. 걷는 동물의 몸 크기는 `character.js`의 `BODY`에 고양이 치수로 적혀 있으므로, 크기가 다르면 그 값을 `KIND`로 옮겨야 합니다.
