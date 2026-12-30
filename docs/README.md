# 모델 만들기 안내서

이 저장소에 새 3D 모델을 더하거나 있는 모델을 고칠 때 보는 문서입니다. 모델은 모두 코드로 만들고, 저마다 더블클릭으로 열리는 웹페이지 하나를 가집니다.

처음이라면 [새 모델 만들기](guides/new-model.md)를 먼저 읽고, 나머지는 그 단계에 이르렀을 때 찾아보면 됩니다.

## 일하는 순서

무엇을 어떤 차례로 하는지는 [`guides/`](guides/)에 있습니다.

| 문서 | 내용 |
|---|---|
| [새 모델 만들기](guides/new-model.md) | 전체 순서, 폴더의 짜임, README에 적을 것 |
| [자료 조사와 저작권](guides/research-and-rights.md) | 치수의 근거, 쓰면 안 되는 자료, 현대 작품을 다루는 규칙 |
| [검수 목록](guides/checklist.md) | 올리기 전에 확인할 것 |
| [뒤집힌 면 찾기](guides/flipped-faces.md) | 겉과 안이 바뀌어 뚫려 보이는 면을 계산으로 찾는 도구 |
| [올리기](guides/publishing.md) | 커밋, 갤러리, 릴리스, 라이선스 표시 |
| [번역하기](guides/translate.md) | 페이지를 다른 언어로 옮기고, 언어를 더하는 법 |

## 요구사항

무엇이 있어야 하고 어떻게 움직여야 하는지는 [`requirements/`](requirements/README.md)에 있습니다.

| 문서 | 내용 |
|---|---|
| [월드](requirements/world/README.md) | [자연](requirements/world/nature.md), [도시와 건물](requirements/world/city.md), [날씨](requirements/world/weather.md), 우주 |
| [캐릭터](requirements/character/README.md) | [PC](requirements/character/pc.md)(고양이, 새), [NPC](requirements/character/npc.md)(사람, 배경의 동물) |
| [오브젝트](requirements/object/README.md) | [유물](requirements/object/relic.md), [탈것](requirements/object/vehicle.md), [소품](requirements/object/prop.md) |
| [화면과 조작](requirements/screen/README.md) | 시점, 조작, 속도, [화풍](requirements/screen/style.md)(카메라 필터) |
| [배포](requirements/deploy/README.md) | github.io에서 웹으로 보기, 갤러리, 공개하는 때 |

## 구현

실제로 어떻게 만들어져 있는지, 어떤 데이터와 함수를 쓰는지는 [`implementations/`](implementations/README.md)에 있습니다.

| 문서 | 내용 |
|---|---|
| [캐릭터](implementations/character.md) | 고양이와 새, 사람, 배경의 동물 |
| [월드](implementations/world.md) | 땅, 물, 하늘, 숲, 거리와 건물 |
| [애니메이션](implementations/animation.md) | 카메라, 걸음과 날갯짓, 자동차, 바람과 물결 |
| [화풍](implementations/style.md) | 화면을 그림처럼 바꾸는 필터와 명장면 |
| [언어](implementations/language.md) | 화면의 글을 언어별 파일에서 골라 넣는 방법 |
| [모델 스크립트](implementations/model-script.md) | 자료에서 모델 파일과 화면용 자료가 나오기까지 |
| [웹페이지](implementations/web-page.md) | 페이지의 짜임과 흐름 |
| [공용 모듈](implementations/shared-modules.md) | 무엇이 필요할 때 어느 모듈을 쓰는지 |
| [성능](implementations/performance.md) | 속도와 용량의 기준, 빨리 여는 법, 재는 법 |
| [코드 작성 규칙](implementations/code-style.md) | 좌표와 단위, 언어마다의 규칙 |

그대로 복사해 시작하는 코드는 [견본](implementations/sample/)에 있습니다.

## 지금 하는 일

남은 일은 [남은 작업](tasks.md)에, 끝난 일은 [끝난 작업](tasks-done.md)에 표로 적어 둡니다.

## 문서를 고칠 때

문서에는 **방향, 요구사항, 데이터, 흐름**을 적습니다. 코드를 열지 않아도 왜 이렇게 하는지, 무엇이 어디로 흘러가는지 알 수 있으면 충분합니다.

| 적을 것 | 적는 곳 |
|---|---|
| 일하는 순서와 방향, 그 까닭 | `docs/guides/` |
| 무엇이 있어야 하고 어떻게 움직여야 하는지, 허용하는 범위 | `docs/requirements/` |
| 쓰는 데이터와 주요 함수, 만들어지는 차례 | `docs/implementations/` |
| 옵션 하나하나의 뜻, 값을 그렇게 정한 까닭 | 그 코드의 주석. 모듈의 옵션은 맨 위에 모은다 |
| 지금 하는 일과 남은 일 | `docs/tasks.md`, 끝나면 `docs/tasks-done.md` |
| 모델 하나에만 해당하는 이야기, 치수의 근거 | 그 모델의 README |
| 시험하며 잰 수치 | 적지 않는다. 기준이 되는 값만 남긴다 |

구현 문서와 코드가 다르면 코드가 맞습니다. 요구사항과 코드가 다르면 [남은 작업](tasks.md)에 적고 코드를 고칩니다. 방향이나 요구사항, 흐름이 바뀌면 같은 커밋에서 문서도 고칩니다.
