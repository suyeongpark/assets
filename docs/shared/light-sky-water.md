# 빛, 하늘, 물

[공용 모듈 목록](README.md) · [전체 예제](../web-page.md)

## `day.js`: 해와 하늘빛

`makeDay`가 `{ S, setHour, phase, elevation, hourAt }`를 만듭니다. `setHour(시각)`을 부르면 `S`의 값이 바뀌고, 페이지는 그것을 읽습니다.

| `S`의 값 | 뜻 |
|---|---|
| `sun` | 해의 방향 |
| `hor`, `zen`, `glow`, `col` | 지평선, 천정, 해 둘레, 햇빛의 색 |
| `power` | 햇빛의 세기. 밤에는 0 |
| `night`, `lamp`, `city` | 별, 가로등, 도시의 불빛이 켜진 정도(0~1) |
| `elev`, `eq` | 해의 고도[도], 별하늘을 돌리는 행렬 |

지금 해의 고도는 `SKY.elev`에도 적힙니다. [화풍](style.md)이 낮과 밤의 색을 고를 때 봅니다.

해의 길은 둘 가운데 고릅니다.

```js
// 6시에 뜨고 18시에 지는 단순한 하루. 도시와 유물에
makeDay({ sun: equinox(37.5) });
// 실제 날짜의 해와 별. 계절이 있는 페이지에. setHour(시각, '봄')
makeDay({ sun: almanac({ lat: 37.03, lon: 128.48, dates: { 봄: [2027, 4, 28], 겨울: [2027, 1, 18] }, refract: true }), more: lowSun });
```

- 정면을 축에 맞추려고 모델을 돌렸으면 `equinox(위도, (동, 북) => [x, z])`로 방향을 맞춥니다.
- 하늘빛은 `keys`로 바꿉니다. 한 줄은 `[해 고도, 지평선, 천정, 해 둘레, 햇빛 색, 세기]`입니다. 노을이 중요한 페이지는 `DAWN`을 씁니다.
- `more: lowSun`은 해가 낮은 정도 `S.low`를 더합니다. `sky.js`에 필요합니다.
- `hourAt(날짜, 0, 1)`은 해가 뜨는 시각, `-1`은 지는 시각입니다.

## `shader.js`: 재질과 도시의 하늘

모든 재질이 유니폼 `U`를 함께 쓰므로, 시각이 바뀌면 `follow(U, S, sun)` 한 번으로 모두 바뀝니다.

`makePatch`가 만든 `patch(재질, 옵션)`은 기본 재질의 정해진 자리에 GLSL을 끼웁니다.

| 옵션 | 자리와 바꾸는 값 |
|---|---|
| `pars`, `vpars` | 화소, 정점 셰이더의 선언 |
| `pre`, `vert` | 정점을 옮기기 전(`transformed`), 옮긴 뒤 |
| `albedo` | 색 `diffuseColor` |
| `rough` | 거칠기 `roughnessFactor` |
| `bump` | 법선 `normal`. `relief`로 높이에서 만든다 |
| `emit` | 스스로 내는 빛 `totalEmissiveRadiance` |
| `occ` | 간접광 등 `reflectedLight` |

어디서나 `vW`(월드 자리), `vN0`(월드 법선), `uN`(노이즈 그림)을 쓸 수 있습니다.

```js
const brick = std({ color: 0xa5563c, roughness: .9 }, {
  albedo: 'float n=texture2D(uN,vW.xz*.1).r; diffuseColor.rgb*=.8+.4*n;',
  emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.4)*uLamp*.05;'
});
```

- `head`에는 안개 함수 `vec3 hazed(vec3 c, vec3 w)`가 꼭 있어야 합니다. `haze('9000.', '1.25')`가 만들어 주고, 직접 써도 됩니다.
- `wrap`으로 페이지만의 옵션을 만들 수 있습니다. 예: [국회의사당의 look.js](../../3d/landmarks/national-assembly/web/src/look.js)
- `TURF`는 고양이의 눈높이에서 보는 풀잎입니다. `pars`에 넣고 `turf(vW.xz, 카메라와의 거리)`를 빛깔에 곱합니다. `U`에 `uCat`이 있어야 합니다.
- `thicken(반지름, 화소)`은 난간, 케이블처럼 가는 것이 멀리서 깜박이지 않게 합니다. `vary`와 `vhead`에 선언이 필요하며 위 예가 그대로 보여 줍니다.
- `skyMaterial(U, HEAD, 옵션)`은 노을, 달, 별, 구름이 있는 도시의 하늘입니다. `skyMesh(재질, 2000)`으로 맨 나중에 그립니다.

## `sky.js`: 바다와 산의 하늘

| 함수 | 쓰는 곳 |
|---|---|
| `seaSky(uniforms, head, 옵션)` | 바닷가. 뭉게구름과 새털구름 |
| `mountainSky(uniforms, head)` | 높은 산. 새털구름과 잔별, 은하수 |
| `starDome(uniforms, S, 옵션)` | 밝은 별 목록의 실제 자리에 놓인 별 |

앞의 두 함수는 `{ skyMat, envMat, sky }`를 돌려줍니다. `sky`를 장면에 넣고, `envMat`(간접광을 구울 재질)을 `skyLight`의 네 번째 인자로 넘깁니다. `head`에 `air()`, `uLow`, `uEq`가 있어야 합니다. 예: [성산일출봉](../../3d/nature/seongsan-ilchulbong/web/src/main.js), [백록담](../../3d/nature/baengnokdam/web/src/main.js)

## `glow.js`: 등불

```js
const G = glow(등.length, { uniforms: U, head: HEAD, min: '1.5', max: '46.' });
등.forEach(([x, y, z], i) => setGlow(G, i, x, y, z, 1, .74, .42, 0, .34));      // 자리, 빛깔, w, 반지름
scene.add(G);
```

- 멀어도 최소 크기를 지키고 대신 어두워집니다. 먼 마을과 다리의 불빛에 씁니다.
- `uniforms`에 `uPx`(화소의 크기)와 `uLamp`가 있어야 합니다. `uPx`는 `fitWindow`의 `after`에서 맞춥니다.

  ```js
  after: (w, h, r) => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); }
  ```
- 자리를 바꾸면 `glowChanged(G)`를 부릅니다. 늘 움직이는 빛은 `dynamic: true`로 만듭니다.
- 신호등처럼 가까이서도 보는 등은 `Flares`를 씁니다. `add(자리, 반지름, 빛깔)`, `send()`, 화면마다 `view(camera)`입니다.

## `mirror.js`: 비친 모습

장면을 수면에 뒤집어 작은 그림에 그립니다. 물의 재질은 페이지가 만들고, 그 그림을 물결만큼 흔들어 읽습니다.

```js
const mirror = new Mirror(scene, [비친 모습에서 뺄 물체]);
const water = new THREE.Mesh(물의 모양, new THREE.ShaderMaterial({
  uniforms: { ...U, ...mirror.uniforms }, vertexShader: SURFACE, fragmentShader: /* uM을 vS.xy/vS.w에서 읽는다 */ }));
mirror.mesh = water; scene.add(water);

const draw = () => { if (물이 보이면) { mirror.aim(camera, 수면의 높이); mirror.draw(renderer, { shadow: 'keep' }); } comp.render(); };
const { px, size } = fitWindow({ renderer, comp, camera, fov, draw, after: (w, h, r) => mirror.size(w * r, h * r) });
await warm(renderer, scene, camera, comp, { draw });
```

- **`draw`를 `fitWindow`와 `warm`에도 넘깁니다.** 빠뜨리면 창 크기를 바꿀 때 비친 모습이 어긋나고, 처음 열 때 멈춥니다.
- `shadow: 'keep'`은 그림자 지도를 본 장면을 그릴 때 굽게 합니다. 비친 모습에서 물체를 숨긴다면 꼭 씁니다. 그러지 않으면 숨긴 물체의 그림자가 빠집니다.
- 장면을 한 번 더 그리는 일이므로, 작은 것과 먼 것은 빼는 목록에 넣습니다.

## `volume.js`: 부피가 있는 안개

`volume(칸 수, [겹마다의 점 수])`는 이음매 없는 3차원 구름 무늬입니다. `RAY`와 `SCREEN`은 다 그린 화면 뒤에서 깊이를 읽어 빛줄기를 따라가는 셰이더의 뼈대입니다. 화면 합성에 단계를 하나 더하는 일이라 손이 갑니다. [보성의 mist.js](../../3d/nature/boseong-tea/web/src/mist.js)를 본으로 삼으세요. 옅은 안개라면 `hazed`를 고치는 쪽이 싸고 쉽습니다.
