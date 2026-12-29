# 웹페이지 공용 코드

랜드마크와 자연 모델의 웹페이지(`<모델>/web/`)가 함께 쓰는 코드입니다. 여기를 고치면 페이지마다 `npm run build`를 다시 실행해야 HTML에 반영됩니다. 모듈마다의 사용법과 예제는 [`docs/shared/`](../../docs/shared/README.md)에 있습니다.

| 파일 | 내용 |
|---|---|
| [`day.js`](day.js) | 시각에 따른 해의 자리와 하늘빛, '낮'이나 '노을' 같은 때의 이름, 해가 뜨고 지는 시각 |
| [`shader.js`](shader.js) | 재질에 셰이더 코드를 끼워 넣는 함수, 하늘, 구름, 안개, 은하수, 바위의 요철, 멀리서 가늘어지는 부재의 깜박임 막기, 고양이의 눈높이에서 보는 풀잎 |
| [`sky.js`](sky.js), [`stars.json`](stars.json) | 바다와 산의 하늘, 실제 자리의 별 |
| [`mirror.js`](mirror.js) | 물에 비친 모습 |
| [`glow.js`](glow.js) | 등불과 먼 불빛 |
| [`volume.js`](volume.js) | 부피가 있는 구름과 안개 |
| [`street.js`](street.js) | 거리. 길 목록에서 도로와 차선, 교차로, 횡단보도, 보도, 신호등, 가로등을 만들고 자동차에 신호를 이어 준다. 가로등 빛을 받는 재질 |
| [`buildings.js`](buildings.js) | 건물과 시가지. 주택, 상가, 사무실, 유리 고층, 아파트, 큰 상업 시설, 공장을 상자나 지도의 바닥 모양으로 세운다. 창 안쪽의 방, 1층 가게와 간판, 옥상 시설, 밤의 불빛. 길을 따라 건물을 늘어놓는 `town` |
| [`animals.js`](animals.js) | 새(비둘기, 까치, 참새, 갈매기, 오리, 백로, 왜가리, 두루미)와 개, 고양이. 거닐기, 쪼기, 앉기, 헤엄, 날기. 사람이 다가오면 날아오른다. 사람과 줄로 이어 산책하는 개 |
| [`props.js`](props.js) | 거리의 물건 19가지. 벤치, 버스 정류장, 볼라드, 쓰레기통, 화단, 표지판, 안내판, 자전거와 거치대, 파라솔 탁자, 울타리, 소화전, 우체통. 보도에 늘어놓는 `furnish` |
| [`cars.js`](cars.js) | 자동차. 승용차, 경차, SUV, 승합차, 택시, 트럭, 버스, 오토바이의 모양과 길 따라 달리기, 앞차와 신호에 맞춰 서기, 그림자, 전조등과 브레이크등 |
| [`people.js`](people.js) | 사람. 어른, 아이, 한복, 배낭, 여행 가방, 수문장, 스님의 모양과 걷기, 앉기, 사진 찍기, 절하기 같은 동작 |
| [`trees.js`](trees.js) | 나무. 소나무, 참나무, 느티나무, 은행나무, 단풍나무, 벚나무, 버드나무, 전나무, 관목, 철쭉의 모양과 네 철의 빛깔, 눈, 바람, 숲의 자리 뽑기 |
| [`flock.js`](flock.js) | 나는 새와 단순한 걷는 사람 |
| [`batch.js`](batch.js) | 재질이 같은 물체들을 명령 하나로 묶어 그리기. 물체가 수백 개인 페이지에서 CPU의 일을 줄인다. 같은 꼭짓점을 합쳐 GPU의 일을 줄이는 `weld`도 있다 |
| [`stage.js`](stage.js) | 렌더러, 화면 합성, 해상도 조절, 간접광, 시점 이동, 모델과 묶음 자료 읽기, 처음 열 때 셰이더 준비(`warm`), 빛이 0인 해와 달 건너뛰기(`skipDark`) |
| [`ui.js`](ui.js), [`page.css`](page.css) | 조작판, 시계, 단추와 그 모양 |
| [`move-keys.js`](move-keys.js) | 키보드로 카메라 옮기기 |
| [`mold.js`](mold.js) | 도형을 이어 붙여 모양을 만드는 도구, 페이지의 재질에 셰이더 코드를 더하는 함수 |
| [`noise.js`](noise.js) | 난수, 노이즈, 물결 텍스처 |
| [`vite.js`](vite.js) | 빌드 설정 |
| [`get-model.js`](get-model.js) | 폴더에 모델이 없으면 Releases에서 내려받기 |

페이지마다 다른 값(위도, 색, 안개의 거리, 화각 등)은 각 페이지에서 옵션으로 넘깁니다.

## 그리기 명령 묶기 (`batch.js`)

물체마다 그리기 명령을 하나씩 내면 자바스크립트가 바쁩니다. `Batch`는 재질이 같은 물체의 정점을 한 버퍼에 모으고, 자리와 색은 텍스처에 담아 명령 하나로 그립니다(`WEBGL_multi_draw`). 화면 밖의 물체를 빼는 일은 물체마다 합니다.

묶기가 줄이는 것은 주로 CPU의 시간입니다. GPU가 그리는 삼각형은 그대로이고, 정점마다 텍스처에서 자리를 읽느라 오히려 조금 더 일합니다. 그래서 GPU의 일도 함께 줄입니다.

- 색인이 없는 도형은 같은 꼭짓점을 합쳐 정점 수를 줄입니다. 나무 하나가 5,904개에서 2,742개로 줄었습니다. 묶지 않는 인스턴스(자동차, 사람)에는 `weld(geometry)`를 따로 부릅니다.
- 카메라에 가까운 것부터 그려, 가려진 화소를 건너뜁니다.
- `cell`을 주면 넓게 퍼진 `InstancedMesh`를 그만한 칸으로 나눠, 화면 밖인 칸의 정점을 셈하지 않습니다.

```js
const batch = new Batch(scene, meshes, { cell: 60 });      // 자리와 재질을 다 정한 뒤, 첫 화면(warm) 전에 한 번
// 화면마다
for (const m of meshes) m.visible = ...;     // 거리나 시점에 따라 켜고 끄기. layers, castShadow도 된다
batch.update(camera);                        // 그다음 comp.render()
```

- 물, 거울, 반투명한 것, 셰이더를 통째로 쓴 것, 물체마다 다른 속성(`InstancedBufferAttribute`)이 있는 것은 알아서 빼고 `batch.left`에 담습니다.
- 움직이는 것은 넘기지 않습니다. 묶은 물체는 장면에서 빠지므로 옮겨도 화면이 바뀌지 않고, 눌러 고르기(raycast)도 되지 않습니다.
- 높이가 거의 같은 면은 나중에 그린 쪽이 위에 보입니다. 넓은 땅처럼 밑에 깔리는 것은 `renderOrder`를 낮춰 먼저 그리게 합니다.
- 재질을 묶은 물체와 묶지 않은 물체가 함께 쓰면 그릴 때마다 셰이더를 바꾸므로, 그런 재질은 복사해서 나눠 씁니다.

## 처음 열 때 셰이더 준비 (`warm`)

처음 여는 사람의 컴퓨터는 셰이더를 모두 새로 만들어야 합니다. 첫 화면을 그리기 전에 `warm`을 부르면 첫 화면에 필요한 셰이더만 한꺼번에 만들고, 나머지는 첫 화면이 나온 뒤에 하나씩 만듭니다.

```js
// 물체, 빛, 안개, 환경광을 모두 붙이고, 시각과 시점을 첫 화면의 모습으로 맞춘 뒤에
await warm(renderer, scene, camera, comp);
comp.render();
```

첫 화면 뒤에 알아서 준비하는 것은 화면 밖의 물체, 숨겨 둔 물체(`visible = false`), 꺼 둔 합성 단계(밤에만 켜는 빛 번짐), 그림자용 셰이더입니다. 이런 것을 잠깐 켰다가 끄는 코드는 페이지에 필요 없습니다.

나머지는 옵션으로 알려 줍니다.

| 옵션 | 쓰는 때 |
|---|---|
| `draw` | 한 화면이 `comp.render()` 하나로 끝나지 않을 때. 물에 비친 모습까지 그리는 함수를 넘긴다 |
| `later` | 첫 화면에 나오지 않는 큰 묶음(실내 등). 첫 화면이 이 묶음을 기다리지 않는다 |
| `more` | 다른 시점에서만 하는 그리기. 바닥의 거울 등 |
| `states` | 켜진 빛의 수나 그림자를 드리우는 빛의 수가 달라지는 때. 그때로 바꾸고, 되돌리는 함수를 돌려주는 함수들 |

```js
const w = await warm(renderer, scene, camera, comp, {
  draw: () => { sea.render(renderer, camera); comp.render(); },
  later: [rooms],
  more: [() => { mirror.aim(camera, 0); mirror.draw(renderer, { shadow: 'keep' }); }],      // 실내 바닥의 거울
});
w.rest.then(() => { open = true; });      // later, more, states, 꺼 둔 합성 단계가 모두 준비됐다
w.rush();                                 // 기다리는 사람이 있으면 남은 준비를 서두른다
```

- `later`의 묶음은 준비가 끝나기 전에 보이면 화면이 멈춥니다. `rest`가 끝날 때까지 숨기고, 그 전에 들어가려 하면 `rush()`를 부르고 기다리게 합니다.
- `draw`와 `more`는 실제로 그리지 않고 무엇을 그리는지 적기만 합니다. 몇 번에 한 번만 그리는 거울은 이때 꼭 그리도록 횟수를 맞춥니다.
- `Reflector`처럼 `onBeforeRender`에서 장면을 다시 그리는 거울이 첫 화면 밖에 있으면 `more: [() => pond.onBeforeRender(renderer, scene, camera)]`로 넘깁니다.
- 두 번째부터의 `warm`은 지금 상태의 셰이더를 한꺼번에 만들고 기다립니다. 그동안 화면이 끊길 수 있으므로 `states`를 씁니다.

상태를 바꿔 두 번 부르던 페이지는 이렇게 옮깁니다.

```js
// 앞: 가마의 불빛을 켜고 한 번, 끄고 한 번. 첫 화면이 둘 다 기다린다
light.fire.visible = true; await warm(renderer, scene, camera, comp);
light.fire.visible = false; await warm(renderer, scene, camera, comp);
// 뒤: 첫 화면의 것만 기다리고, 불빛을 켠 때의 것은 첫 화면 뒤에
await warm(renderer, scene, camera, comp, { states: [() => { light.fire.visible = true; return () => { light.fire.visible = false; }; }] });
```

### 해의 그림자는 늘 켜 두기

빛의 수나 그림자를 드리우는 빛의 수가 바뀌면 three.js는 빛을 받는 재질의 셰이더를 모두 다시 만듭니다. 해가 질 때 `sun.castShadow`를 끄면 화면이 몇 초씩 멈춥니다. 늘 켜 두고, 빛이 0일 때 셰이더에서 건너뜁니다.

```js
skipDark();                               // 페이지 맨 앞. 재질을 만들거나 ShaderChunk를 복사하기 전에
sun.castShadow = true;                    // 한 번만. visible도 바꾸지 않는다
// 화면마다
sun.intensity = S.power * 3;              // 밤에는 꼭 0
if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shadowHour = -9; }      // 밤에는 그림자 지도를 굽지 않고, 해가 뜨면 다시 굽는다
```

마지막 줄은 `needsUpdate`를 켜는 모든 코드(나무, 자동차, 사람)의 뒤, 그리기 바로 앞에 둡니다. `skipDark`는 방향이 있는 빛(`DirectionalLight`)에만 듣습니다. 등불처럼 켜고 끄는 다른 빛은 `visible` 대신 `intensity`를 0으로 하거나 `states`로 넘깁니다.
