# 새 모델 만들기

[안내서로 돌아가기](../README.md)

## 순서

1. **무엇을 만들지 고릅니다.** [요구사항](../requirements/README.md)에서 그 모델에 필요한 것을 고릅니다.
2. **조사합니다.** 치수, 개수, 놓인 방향과 둘레를 공개 자료에서 찾고, 근거를 적어 둡니다. 권리가 걸리는 부분도 이때 가려냅니다. → [자료 조사와 저작권](research-and-rights.md)
3. **모델을 만듭니다.** 파이썬 스크립트 하나로 `.glb`, `.usdz`, `.blend`가 나오게 합니다. → [모델 스크립트](../implementations/model-script.md)
4. **웹페이지를 만듭니다.** [견본](../implementations/sample/web/)을 복사해 [웹페이지](../implementations/web-page.md)의 흐름대로 만들고, 둘레는 [공용 모듈](../implementations/shared-modules.md)로 채웁니다. 화면의 글은 [번역하기](translate.md)대로 `web/locales/`에 한국어와 영어로 적습니다. [화풍](../implementations/style.md)을 붙이고, 장소라면 [고양이와 새 가운데 맞는 동물](../requirements/character/pc.md)도 붙입니다.
5. **빠르게 만듭니다.** 처음 여는 시간과 초당 화면 수를 잽니다. → [성능](../implementations/performance.md)
6. **README와 미리보기를 만듭니다.** 미리보기는 완성된 웹페이지를 찍은 것입니다.
7. **[검수 목록](checklist.md)을 확인하고 [올립니다](publishing.md).**

## 어느 폴더에 넣나

| 폴더 | 넣는 것 |
|---|---|
| `3d/landmarks/` | 건물, 다리, 거리 |
| `3d/nature/` | 산, 강, 섬, 습지 |
| `3d/objects/` | 손에 잡히는 유물과 물건 |
| `3d/space/` | 천체 |

폴더 이름은 영어 소문자와 붙임표를 씁니다(`moon-jar`).

## 폴더의 짜임

```
3d/landmarks/sample/
├── README.md            이 모델의 설명 (한국어)
├── .gitignore
├── sample.py            모델을 만드는 스크립트. 길면 여러 파일로 나눈다
├── sample.html          완성된 웹페이지. 이 파일 하나로 열린다. web/에서 지으며 저장소에 넣지 않는다
├── sample.glb           ┐
├── sample.usdz          ├ 저장소에 넣지 않고 Releases에 올린다
├── sample.blend         ┘
├── preview_day.jpg      웹페이지를 찍은 미리보기 4장 이상
├── preview_night.jpg
└── web/
    ├── .gitignore
    ├── index.html
    ├── package.json, package-lock.json
    ├── vite.config.js
    ├── locales/         화면의 글. ko.json과 en.json
    └── src/             main.js, day.js, look.js와 자료
```

깊이를 지켜 주세요. 페이지는 공용 모듈을 `../../../../shared/`로 부르고, 이 경로는 폴더가 `3d/<묶음>/<모델>/web/src/`일 때 맞습니다.

`.gitignore` 두 개를 꼭 둡니다. `web/`의 것을 빠뜨리면 `node_modules`가 저장소에 들어갑니다. [견본](../implementations/sample/)에 들어 있습니다.

## 필요한 프로그램

- Python 3.11과 `bpy==4.5.18`, `numpy`, `pillow`. Blender를 따로 깔지 않아도 스크립트가 돌아갑니다.
- Node.js와 npm

```sh
python sample.py                        # .glb, .usdz, .blend와 화면용 자료
cd web && npm install
npm run dev                             # 고치면서 보기
npm run build                           # ../sample.html 갱신
```

`sample.html`은 `web/`에서 만들어지는 파일이니 직접 고치지 않습니다. 저장소에도 넣지 않습니다. 사이트에 공개할 때 GitHub가 소스에서 다시 짓습니다.

## 모델의 README에 적을 것

있는 README 하나(예: [구인사](../../3d/landmarks/guinsa/README.md), [달항아리](../../3d/objects/moon-jar/README.md))를 본떠 다음 순서로 적습니다.

1. 미리보기 그림과 한 문단 소개
2. 파일 표. 저장소에 없는 파일에는 `(Releases)`를 붙입니다.
3. 상호작용 화면의 조작, 시점, 주소 옵션
4. 치수의 근거. 공개 수치, 자료에서 잰 값, 추정을 나눠 적습니다.
5. 단순하게 줄인 것과 실제와 다른 것. 저작권 때문에 바꾼 것은 따로 적습니다.
6. 다시 만드는 명령
7. 참고한 자료의 주소

## 있는 모델을 고칠 때

- 시작하기 전에 모든 시점을 낮과 밤으로 찍어 둡니다. 끝난 뒤 같은 시점을 찍어 나란히 봅니다.
- 있던 시점, 단추, 주소 옵션은 그대로 둡니다. 다른 사람이 저장한 주소가 계속 열려야 합니다.
- 모델을 고쳤으면 `.glb`, `.usdz`, `.blend`를 모두 다시 만들고, README와 미리보기도 맞춥니다.
