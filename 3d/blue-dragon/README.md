# 청룡 3D 모델

<p><img src="preview_full.jpg" width="49%" alt="청룡 전체"> <img src="preview_back.jpg" width="49%" alt="청룡 뒷모습"></p>

Blue Dragons 로고의 용머리를 바탕으로 만든 동양 용입니다. 외부 3D 모델 없이 `dragon.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| [`blue_dragon.html`](https://suyeongpark.github.io/assets/blue-dragon/page.html) | 상호작용 화면. 저장소에는 없고 `web/`에서 짓습니다. 링크를 다른 이름으로 저장해 더블클릭하면 인터넷 없이 열립니다 |
| `blue_dragon.usdz` | 맥, 아이폰에서 바로 보기 (Releases) |
| `blue_dragon.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `blue_dragon.blend` | Blender 4.5 이상에서 편집 (조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 전체, 얼굴, 옆모습, 뒷모습 |
| `detail_scale.png`, `detail_hair.png` | 비늘 결과 털 결 그림(노멀맵, 자동 생성) |
| `palette.png`, `palette_glow.png` | 모델 색과 빛이 담긴 그림 (다시 만들 때 자동 생성) |

`(Releases)`로 표시한 모델 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `dragon.py`를 실행해 만듭니다.

몸은 로고의 남색(#063970) 계열, 뿔, 등 가시, 발톱은 흰 상아색(`antler`, 뿔 끝은 하늘빛), 털과 수염은 푸른색(`hair`)이며 `dragon.py`의 `RAMP`에서, 스스로 내는 빛은 `GLOW`에서 바꿉니다. 몸을 감는 빛의 띠(`Aura`)와 빛가루(`Motes`)는 따로 된 물체라 숨길 수 있습니다. 주변으로 번지는 빛은 보는 프로그램의 블룸(bloom) 효과를 켜야 보입니다. glb, usdz, blend에는 뼈대(리깅)가 없어서 자세가 고정되어 있고, 움직임은 `blue_dragon.html`에만 있습니다.

다시 만들기: `python dragon.py` (Python 3.11에 `bpy==4.5.18 numpy scipy scikit-image` 필요)

## 움직이는 버전 (`blue_dragon.html`)

드래그로 회전, 휠로 확대합니다. `비행`을 켜면 하늘을 계속 돌고, 끄면 그 바퀴를 마저 돈 뒤 처음 자세로 돌아옵니다.

`화풍`에서 `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다. 주소 끝에 `?st=유화`를 붙이면 그 화풍으로 열립니다.

한국어와 영어로 볼 수 있습니다. 브라우저의 언어로 열리고, 조작판의 `EN`이나 `한` 버튼으로 바꿉니다. 주소 끝에 `?lang=en`을 붙이면 영어로 열립니다.

| 파일 | 역할 |
|---|---|
| `web_export.py` | `dragon.py`를 가벼운 모델로 다시 만들어 움직임 정보와 함께 `web/src/dragon.bin.gz`로 저장 |
| `web/src/spine.js` | 척추 곡선, 비행 경로(`SKY`), 물결 |
| `web/src/main.js` | 변형 셰이더, 관절, 빛, 카메라, 버튼 |

`dragon.py`의 색이나 모양을 바꾼 뒤에는 `python web_export.py`를 실행하고, `web` 폴더에서 `npm install`(처음 한 번)과 `npm run build`를 실행합니다.
