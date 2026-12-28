# 한라산 백록담 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="한라산 백록담 낮"> <img src="preview_night.jpg" width="49%" alt="한라산 백록담 밤"></p>

실제 크기(1 단위 = 1m, 높이 과장 없음, 0 = 평균 해수면)로 만든 모델입니다. 외부 3D 모델을 쓰지 않고 공개 표고 자료와 `baengnokdam.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| `baengnokdam.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `baengnokdam.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `baengnokdam.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `baengnokdam.blend` | Blender 4.5 이상에서 편집 (제주도, 바다, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 남벽과 철쭉, 동릉에서 본 분화구 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `baengnokdam.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 분화구와 둘레 산비탈(한 변 5.4km인 네모)만 들어 있습니다. 파일 크기를 줄이려고 면 수를 줄이고, 나무와 덤불과 돌은 네 개에 하나, 고사목은 세 개에 하나, 데크길과 밧줄은 정상 둘레 270m만 남겼습니다. 제주도 전체와 바다는 `.blend`와 화면에만 있습니다.
`.blend`의 나무, 덤불, 돌은 지오메트리 노드로 심었습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. '제주 전체' 시점에서는 움직이지 않습니다.
- 여름 아침, 구름바다가 깔린 때로 열립니다. 해와 별은 이곳의 위도·경도와 날짜(5월 30일, 7월 25일, 10월 20일, 1월 15일)로 계산한 실제 방향에 있습니다.
- 계절 4개: 봄 철쭉, 여름 풀밭, 가을 마른 풀, 겨울 눈과 상고대. 계절을 바꾸면 호수의 물도 그 철에 어울리게 바뀝니다.
- 호수 3단계: 가문 때, 평소, 비 온 뒤. 바닥 높이를 알고 있어 물가가 바닥 모양을 따라 옮겨 갑니다.
- 날씨 3개: 맑음, 구름바다, 넘는 안개(남서쪽에서 능선을 넘어 분화구로 가라앉음). '별 보기'는 계절마다 은하수가 선 쪽을 올려다봅니다.
- 화풍: `유화`, `수묵화`, `옛 사진`, `애니`, `수채화`, `청록산수`, `미니어처`, `연필 스케치`, `목판화`, `인상파`, `픽셀`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=6.3&play=0&v=호숫가`처럼 붙이면 그 시각과 시점으로 열립니다. `s`(계절), `w`(호수), `x`(날씨)도 쓸 수 있습니다. `st=유화`처럼 화풍도 정할 수 있습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동, 사람처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `baengnokdam.html`이 갱신됩니다.

## 치수의 근거

공개 수치 (자료마다 다르면 함께 적음)

| 항목 | 공개 수치 | 모델 |
|---|---|---|
| 정상 높이 | 해발 1,947m | 1,947m |
| 분화구 동서 | 약 585m (민족문화대백과), 약 600m (위키백과) | 607m |
| 분화구 남북 | 375m (민족문화대백과), 약 400m (위키백과) | 464m |
| 분화구 둘레 | 1,720m | 1,728m |
| 깊이 | 20~112m (민족문화대백과), 108m (위키백과), 111m로 적은 곳도 있음 | 서쪽 정상에서 평소 수면까지 108m |
| 호수 수면 | 해발 1,839m (민족문화대백과) | 가문 때 1,837.95m, 평소 1,839m, 비 온 뒤 1,841.25m |
| 호수 넓이 | 평소 10,926m² (민족문화대백과), 16,000m²로 적은 곳도 있음. 만수위 약 20,000m² | 약 2,500 / 8,300 / 20,500m² |
| 수심 | 평소 1~2m, 최대 만수위 4.05m (민족문화대백과) | 가장 깊은 곳 약 0.9 / 1.9 / 4.2m |

- 모델의 동서와 남북은 OpenStreetMap의 능선 길을 이은 테두리에서 잰 값입니다. 길이 능선 바깥쪽으로 도는 곳이 있어 공개 수치보다 큽니다.
- 서쪽 절반은 백록담조면암, 동쪽 절반은 백록담조면현무암입니다(아래 참고 자료의 논문). 그래서 서쪽은 세로로 갈라진 회백색 돔 절벽과 무너진 돌, 동쪽은 완만한 풀밭과 검은 돌로 나누었습니다. 생긴 때는 자료마다 달라 적지 않았습니다.

자료와 사진에서 잰 값

- 땅의 큰 모양과 제주도, 오름: Copernicus GLO-30 표고(격자 30m)
- 능선과 탐방로, 호수의 윤곽, 남서벽의 암벽 범위, 해안선, 큰길, 주거지: OpenStreetMap
- 서쪽 돔의 생김새, 능선의 바위, 안벽의 흙 자국: 사진과 견주어 다듬음

추정

- 30m 격자에 없는 모든 잔 모양: 절벽의 세로 골과 절리, 바깥 비탈의 골짜기, 너덜, 능선 바위의 자리와 크기. 능선의 높이는 정상이 1,947m가 되게 고쳤습니다.
- 호수 바닥의 모양과 가문 때·비 온 뒤의 물 높이. 수면과 수심의 공개 수치에 맞춰 만들었고 측량 자료가 아닙니다.
- 정상 데크, 난간, 표지목, 둥근 초소의 모양과 크기. 표지석의 자리와 크기, 글씨는 사진을 본떠 만들었고, 획은 글꼴이 아니라 선으로 새겼습니다. 표지목의 거리 표시도 정확한 값이 아닐 수 있습니다.
- 구상나무, 고사목, 철쭉, 덤불 하나하나의 자리. 구상나무 숲의 범위 일부만 지도에서 가져왔습니다.
- 구름과 안개의 모양, 눈과 상고대, 노루, 까마귀, 탐방객, 섬의 불빛과 고깃배는 분위기를 위해 만든 것입니다. 호숫가는 실제로는 들어갈 수 없는 곳입니다.

## 다시 만들기

    python baengnokdam.py

`bpy==4.5.18`과 `numpy`, `Pillow`가 있는 Python 3.11이면 다른 환경에서도 됩니다(인터넷 불필요). `terrain.py`는 땅의 높이, `mesher.py`는 표면 만들기를 맡습니다. `web/src/scene.bin.gz`도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다.

`data/baengnokdam.npz`는 내려받은 원자료를 줄인 것입니다. 원자료부터 다시 만들려면 `python make_data.py <원자료 폴더>`를 실행합니다.

## 자료와 라이선스

- 표고: Copernicus DEM GLO-30, 타일 N33_00_E126_00, 해상도 약 30m, 관측 2010~2015년(TanDEM-X), 2026년 12월에 받음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
  - 라이선스: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- 길, 능선, 호수, 암벽 범위, 숲, 해안선, 큰길, 주거지: © OpenStreetMap 기여자(ODbL), 2026년 12월 자료 (https://www.openstreetmap.org/copyright). `data/baengnokdam.npz`의 해당 부분도 ODbL 1.0을 따릅니다.
- 별: Yale Bright Star Catalogue

## 참고 자료

- 한국민족문화대백과, 백록담: https://encykorea.aks.ac.kr/Article/E0022093
- https://ko.wikipedia.org/wiki/백록담
- 백록담의 암석과 지질: https://koreascience.or.kr/article/JAKO200311921976065.page
- 모양을 견준 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Hallasan 2", "KOCIS Jeju Island (5982721099)", "Winter Baengnokdam", "Baengnokdam (2025-01) 3", "Hallasan Above", "KOCIS Halla Mountain in Jeju-do (6387785543)", "Winter Hallasan Summit", "Hallasan-2005 07 22 - 1"
