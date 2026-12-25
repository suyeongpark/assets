# 경주 불국사 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="불국사 낮"> <img src="preview_night.jpg" width="49%" alt="불국사 밤"></p>

실제 크기(1 단위 = 1m)로 만든 대웅전 영역과 극락전 영역입니다. 외부 3D 모델, 사진, 그림을 쓰지 않고 `bulguksa.py`로 만들었습니다. 단청, 문살, 현판, 기와, 돌결 그림도 이 스크립트가 그립니다.

| 파일 | 용도 |
|---|---|
| `bulguksa.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `bulguksa.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `bulguksa.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `bulguksa.blend` | Blender 4.5 이상에서 편집 (주변 산과 나무, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 다보탑, 마당 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases/tag/v1.1)에서 내려받거나 `bulguksa.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 절 건물, 석단, 탑과 앞마당 울타리만 들어 있습니다. 토함산 자락, 나무, 비로전과 관음전은 `.blend`와 화면에만 있습니다. 같은 형상(회랑 한 칸, 공포, 막돌 벽)은 메시 하나를 여러 번 놓은 것이라, 게임 엔진에서는 인스턴싱으로 묶으면 빠릅니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다.
- 시각 막대, 시점 7개, 등불 3가지(경관 조명, 연등, 달빛)는 화면 아래에서 고릅니다. 연등은 낮에도 걸려 있고, 이때 다보탑과 석가탑은 등에 가리지 않게 위에서 봅니다.
- 주소 끝에 `?t=20&play=0&v=두 탑&l=연등`처럼 붙이면 그 시각과 시점, 등불로 열립니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `bulguksa.html`이 갱신됩니다. 모델(`web/src/*.glb.gz`)은 `bulguksa.py`가 만듭니다.
- 최신 브라우저(압축 풀기 기능 `DecompressionStream` 지원)가 필요합니다.
- 산과 숲, 먼 산줄기, 밤 조명 위치는 분위기를 위해 만든 것으로 실제와 다릅니다.

## 치수의 근거

공개 자료

- 다보탑 높이 10.29m, 석가탑 높이 10.75m (한국어 위키백과, OpenStreetMap). 다른 자료에는 10.4m, 10.8m(지구물리탐사 논문)와 석가탑 8.2m(영어 위키백과)도 있습니다.
- 다보탑 폭 7.4m, 석가탑 기단 폭 4.4m (지구물리탐사 논문)
- 위쪽이 청운교 16단, 아래쪽이 백운교 18단. 아래쪽이 연화교 10단, 위쪽이 칠보교 8단 (한국민족문화대백과사전). 청운교와 백운교를 합쳐 33단으로 세는 자료도 있습니다. 경사 약 30도 (영어 위키백과)
- 대웅전 정면 5칸, 측면 5칸, 다포계 겹처마 팔작지붕. 정면 칸 폭 17.7척, 8.7척, 8.2척과 칸별 공포 수 (한국민족문화대백과사전). 1척을 0.303m로 보면 정면이 약 15.6m이며, 지붕 윤곽에서 처마를 뺀 값과 맞습니다.
- 무설전 정면 8칸, 측면 4칸
- 석가탑은 서쪽, 다보탑은 동쪽. 다보탑의 남은 돌사자는 하나이며, 위치(서쪽 계단 위)는 사진으로 확인했습니다.

지도와 사진에서 잰 값

- 건물의 위치와 지붕 크기, 두 탑의 간격(약 22.5m): OpenStreetMap 윤곽을 약 9.3도 돌려 자하문 중심축에 맞췄습니다.
- 다보탑과 석가탑의 층별 비율, 석단의 짜임, 회랑 칸 수(자하문 양옆 5칸, 안양문과 범영루 사이 5칸), 자하문과 극락전의 칸 수, 공포의 모양, 다보탑 계단 단수(9단)

추정

- 마당 높이(대웅전 7.0m, 극락전 4.2m)는 공개된 치수를 찾지 못해 계단 한 단을 약 20~23cm로 보고 정했습니다. 기둥, 처마, 용마루 높이도 사진 비율에서 어림한 값입니다.
- 범영루와 좌경루의 앞뒤 길이와 기둥 간격, 앞으로 내민 정도. 좌경루 돌기둥은 "팔각에 연꽃을 새겼다"는 설명만 보고 만들었습니다.
- 대웅전과 극락전의 뒷면과 옆면, 안양문과 무설전의 세부, 비로전과 관음전(단순화)
- 단청 무늬는 색과 짜임만 따른 것이고 실제 도안이 아닙니다. 현판 글씨는 Noto Serif CJK KR Bold 글꼴이며 실제 글씨와 다릅니다. 불상은 간단한 덩어리입니다.
- 탑 둘레의 현대식 철제 울타리와 안내판은 넣지 않았습니다.

## 다시 만들기

    SIGN_FONT=/경로/NotoSerifCJKkr-Bold.otf python bulguksa.py
    cd web && npm install && npm run build

`bpy==4.5.18`, `numpy`, `pillow`가 있는 Python 3.11이면 다른 환경에서도 됩니다. `PREVIEW=day`를 앞에 붙이면 그림 하나만 작게 그립니다.

현판 글씨에는 Noto Serif CJK KR Bold(© Adobe, SIL Open Font License 1.1)를 썼습니다. 글꼴 파일은 저장소에 없으니 https://github.com/notofonts/noto-cjk 의 `Serif/OTF/Korean/NotoSerifCJKkr-Bold.otf`를 받아 `SIGN_FONT`로 넘깁니다.

## 참고 자료

- https://encykorea.aks.ac.kr/Article/E0024933 (불국사), E0024939 (다보탑), E0024940 (대웅전), E0024943 (삼층석탑), E0024946 (연화교·칠보교), E0024948 (청운교·백운교), E0070950 (가구식 석축)
- https://dh.aks.ac.kr/~heritage/wiki/index.php/범영루(경주_불국사), https://dh.aks.ac.kr/~heritage/wiki/index.php/무설전(경주_불국사)
- https://koreascience.kr/article/JAKO200210102445763.page (석탑 지반 지구물리탐사: 탑의 높이와 폭)
- https://ko.wikipedia.org/wiki/불국사, https://en.wikipedia.org/wiki/Bulguksa
- https://www.openstreetmap.org/#map=19/35.7901/129.3321 (건물 윤곽, © OpenStreetMap contributors, ODbL)
- 비율 측정에 쓴 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "경주 불국사 청운교 및 백운교 (촬영년도 2015년)", "경주 불국사 전경 (촬영년도 2015년)", "경주 불국사 범영루 (촬영년도 2015년)", "보물 제1745호 경주 불국사 가구식 석축", "Bulguksa 02", "Bulguksa 03", "Bulguksa Temple, Gyeongju - Bulguska2645", "Daeungjeon, Seokgatap and Dabotap", "Dabotap at Bulguksa", "Dabotap 01", "Seokgatap Pagoda", "불국사 삼층석탑 정면", "불국사 삼층석탑 상륜부", "경주 불국사 다보탑 사자상 (촬영년도 2015년)", "경주 불국사 대웅전 석등 (촬영년도 2015년)", "Geungnakjeon, Bulguksa 01", "Anyangmun at Bulguksa-Gyeongju-Korea-01"
