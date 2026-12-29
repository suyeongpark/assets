# 모델 만들기 안내서

이 저장소에 새 3D 모델을 더하거나 있는 모델을 고칠 때 보는 문서입니다. 모델은 모두 코드로 만들고, 저마다 더블클릭으로 열리는 웹페이지 하나를 가집니다.

처음이라면 [새 모델 만들기](new-model.md)를 먼저 읽고, 나머지는 그 단계에 이르렀을 때 찾아보면 됩니다.

## 만드는 순서대로

| 문서 | 내용 |
|---|---|
| [새 모델 만들기](new-model.md) | 전체 순서, 폴더와 파일 이름, 빌드 명령 |
| [자료 조사와 저작권](research-and-rights.md) | 치수의 근거를 적는 법, 쓰면 안 되는 자료, 현대 작품을 다루는 규칙 |
| [모델 스크립트](model-script.md) | 파이썬으로 모델을 만들고 내보내기, 용량 줄이기, 화면에 넘길 자료 묶기 |
| [웹페이지](web-page.md) | 페이지의 뼈대가 되는 전체 코드, 조작판, 주소 옵션, 그리는 순서 |
| [돌아다니는 캐릭터의 기준](world-character.md) | 고양이나 새가 되어 다닐 때 갈 수 있는 곳과 막는 곳, 단순하게 해도 되는 것, 시험 |
| [성능](performance.md) | 속도와 용량의 기준, 빨리 여는 법, 그림자, 자주 걸리는 함정 |
| [검수 목록](checklist.md) | 올리기 전에 확인할 것 |
| [올리기](publishing.md) | 커밋, 갤러리, 릴리스, 라이선스 표시 |

늘 지키는 규칙은 [코드 작성 규칙](code-style.md)에 있습니다.

## 공용 모듈

하늘, 나무, 사람, 자동차, 거리, 건물은 새로 만들지 않고 [`3d/shared/`](../3d/shared/)의 모듈을 씁니다.

| 문서 | 다루는 파일 |
|---|---|
| [고르는 법과 공통 약속](shared/README.md) | 무엇이 필요할 때 어느 모듈을 쓰는지, 모든 모듈에 통하는 규칙 |
| [화면과 조작](shared/stage-and-controls.md) | `stage.js` `ui.js` `page.css` `move-keys.js` `vite.js` `get-model.js` |
| [빛, 하늘, 물](shared/light-sky-water.md) | `day.js` `shader.js` `sky.js` `glow.js` `mirror.js` `volume.js` |
| [사람, 동물, 나무](shared/people-animals-trees.md) | `people.js` `animals.js` `trees.js` `flock.js` |
| [거리와 시가지](shared/city.md) | `street.js` `buildings.js` `cars.js` `props.js` |
| [모양과 도구](shared/shapes-and-tools.md) | `mold.js` `noise.js` `batch.js` |
| [화풍](shared/style.md) | `style.js` |
| [동물이 되어 보기](shared/character.md) | `character.js` `hero.js` |

## 지금 하는 일

남은 일은 [남은 작업](tasks.md)에, 끝난 일은 [끝난 작업](tasks-done.md)에 표로 적어 둡니다.

## 문서를 고칠 때

- 공용 모듈의 쓰는 법이 바뀌면 같은 커밋에서 그 문서도 고칩니다.
- 옵션을 빠짐없이 적은 곳은 각 모듈의 맨 위 주석입니다. 문서와 다르면 코드가 맞습니다.
- 모델 하나에만 해당하는 이야기는 여기가 아니라 그 모델의 README에 적습니다.
