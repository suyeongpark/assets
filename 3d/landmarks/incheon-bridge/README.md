# 인천대교 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="인천대교 낮"> <img src="preview_night.jpg" width="49%" alt="인천대교 밤"></p>

<p><img src="preview_fog.jpg" width="49%" alt="해무 위로 솟은 주탑과 케이블"> <img src="preview_rain.jpg" width="49%" alt="비 오는 밤의 주탑"></p>

실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델을 쓰지 않고 `bridge.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| [`incheon_bridge.html`](https://suyeongpark.github.io/assets/incheon-bridge/page.html) | 상호작용 화면. 저장소에는 없고 `web/`에서 짓습니다. 링크를 다른 이름으로 저장해 더블클릭하면 인터넷 없이 열립니다 |
| `incheon_bridge.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `incheon_bridge.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `incheon_bridge.blend` | Blender 4.5 이상에서 편집 (바다와 땅 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 주탑, 갯벌, 해무(`preview_fog.jpg`), 비 오는 밤(`preview_rain.jpg`) 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `bridge.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 다리만 들어 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생. 주행, 배, 비행기 시점에서는 드래그로 둘러봅니다.
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 시점 버튼을 누르면 원래대로 돌아갑니다. 주행, 배, 비행기 시점에서는 이동 키가 듣지 않습니다.
- 시점 8개: 전체, 주탑, 주행(송도에서 영종도로), 다리 밑, 배에서, 비행기에서, 갯벌에서, 송도에서.
- 물때: 자동이면 5시와 17시에 물이 가득 차고 11시와 23시에 빠져 갯벌이 드러납니다. 썰물, 중간, 밀물로 고정할 수도 있습니다.
- 날씨: `맑음`, `흐림`, `비`, `눈`, `무지개`, `안개`와 이곳에만 있는 `해무`(바다에 낮게 깔린 안개 위로 주탑과 케이블이 솟음)를 고를 수 있습니다. 눈이 와도 찻길은 치워 군데군데만 남고, 물이 드나드는 갯벌에는 물이 잘 닿지 않는 높은 곳에만 쌓입니다. `무지개`를 고르면 무지개가 함께 보이는 자리와 시각으로 옮깁니다.
- 도로의 차: 왕복 6차로를 우측통행으로 달리고, 밤에는 전조등과 미등을 켭니다. 주행 시점은 차들 사이에 섞여 앞차에 맞춰 달립니다. 차는 여러 페이지가 함께 쓰는 [`cars.js`](../../shared/cars.js)입니다.
- 밤 조명: 주탑의 색이 차례로 바뀝니다. 색 5개 가운데 하나로 고정할 수 있습니다.
- 갈매기 모드: 버튼을 누르면 괭이갈매기가 되어 지금 보는 화면에서 날기 시작합니다. 주행 시점에서는 차 위가 아니라 다리 옆에서 시작합니다. `나가기`나 `Esc`를 누르면 원래 화면으로 돌아갑니다.
  - `W` 날갯짓, `A` `D` 방향, `S` 제자리 날기, `Space` 오르기, `Q` 내려가기, `Shift`를 함께 누르면 빠르게. 높이 떠 있을수록 더 빨라집니다. `V`는 갈매기의 눈으로 보기, 드래그는 둘러보기입니다.
  - 케이블 사이, 주탑의 두 다리 사이, 상판 밑과 교각 사이를 지날 수 있습니다. 케이블에 가까워지면 저절로 비켜 갑니다. 모델의 끝이나 480m 높이에 가까워지면 부드럽게 돌아섭니다. 영종도 쪽에서는 내리는 비행기의 길보다 낮은 데까지만 올라갑니다.
  - `Q`를 누르고 있으면 바다, 갯벌, 난간, 가로등, 충돌 방지 돌핀, 주탑의 가로보와 꼭대기에 내려앉습니다. 앉아서 `W`를 누르면 땅에서는 걷고 물에서는 헤엄칩니다. `Space`를 누르면 다시 날아오릅니다. 떠 있을 때 배가 다가오면 스스로 날아오릅니다.
  - 찻길과 배에는 내려앉지 않습니다. 찻길 위에서는 자동차보다 높은 데까지만 내려갑니다.
  - 켜져 있는 동안 조작판은 시각과 화풍만 남기고 접힙니다. `더 보기`를 누르면 다 펴집니다. 조작 안내는 움직이기 시작해 몇 초 뒤에 사라지고, `H`나 `?`로 다시 볼 수 있습니다.
  - 휴대폰에서는 조이스틱과 둥근 단추가 나옵니다.
- 화풍: `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=21&play=0&v=주탑`처럼 붙이면 그 시각과 시점으로 열립니다. `tide`(썰물, 중간, 밀물), `wx=비`(날씨), `fog=1`(해무), `c`(색 이름)도 쓸 수 있습니다. `st=유화`처럼 화풍도 정할 수 있습니다. `ch=1`을 붙이면 갈매기가 된 채로, `ch=2`면 갈매기의 눈으로 열립니다. `lang=en`은 영어로 엽니다. 다른 이름은 영어로 볼 때도 한국어로 적습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `incheon_bridge.html`이 갱신됩니다. 이때 `incheon_bridge.glb`가 없으면 Releases에서 자동으로 받습니다.
- 갈매기의 움직임과 모양은 [`3d/shared/character/`와 `hero/`](../../../docs/implementations/character.md)에 있습니다. 부딪힐 모양과 앉을 자리는 `web/src/solid.js`에 있습니다.
- 노선, 해안선, 갯벌의 경계, 활주로, 송도와 영종도의 건물 자리는 OpenStreetMap, 산과 섬의 높이는 Copernicus 표고 자료입니다. 자료가 없는 인천 시가지의 건물, 도시의 길, 항만의 크레인과 컨테이너, 배와 비행기는 분위기를 위해 만든 것입니다.

## 치수의 근거

공개 수치

- 사장교 80 + 260 + 800 + 260 + 80 = 1,480m, 주경간 800m, 주탑 높이 238.5m
- 상판(강상자형) 폭 33.4m, 높이 3m, 케이블 두 면 208개. 폭을 31.4m로 적은 자료도 있습니다.
- 주탑 기초의 말뚝 지름 3m 24개, 기초 27.5 × 66m(지도에서 잼)
- 접속교 양쪽 889m씩, 경간 145m, 폭 15.7m 두 줄, 높이가 변하는 콘크리트 상자형
- 고가교 8,400m, 경간 50m, 5경간 연속
- 항로 폭 625m, 다리 밑 여유 높이 74m. 항로표지등의 높이(69~83m)로 노면의 솟음을 맞췄습니다.
- 충돌 방지 돌핀 44개, 지름 최대 25m. 38개, 최대 30m로 적은 자료도 있습니다.
- 난간 높이 1.5m, 왕복 6차로
- 괭이갈매기: 몸길이 약 46cm, 날개를 편 너비 126~128cm. 모델은 몸길이 약 47cm, 날개 너비 약 1.2m입니다. 인천대교가 닿는 송도 둘레에서 실제로 가장 많이 보이는 물새입니다. 2022년에 39차례 센 20,760마리 가운데 3,851마리(18.6%)로 가장 많았고, 한 해 내내 머무는 새로 적혀 있습니다.

추정

- 주탑 다리의 단면과 꺾이는 높이(69m), 두 다리가 합쳐지는 높이(167~192m)
- 케이블 간격(주경간 15m)과 주탑의 정착 높이(185.5~226m)
- 접속교의 경간 나누기(82 + 5 × 145 + 82m)와 거더 높이(8m에서 3m로), 고가교의 노면 높이(해발 19m)와 교각 치수
- 돌핀 하나하나의 자리, 가로등 간격(50m), 표지판 틀(글자는 넣지 않음), 점검 작업차
- 갯벌의 높이와 갯골, 물 높이(평균해수면 ±4m, 12시간 주기로 단순하게)
- 조명의 위치와 색이 바뀌는 순서, 주탑 꼭대기의 빛기둥
- 양 끝의 육지 도로와 나들목은 만들지 않았습니다.
- 갈매기가 되었을 때의 빠르기와 날갯짓, 걷고 헤엄치는 모습. 높은 곳에서 `Shift`를 누를 때의 초속 50m는 넓은 곳을 둘러보게 하려고 실제 갈매기보다 빠르게 했습니다. 다리의 난간과 가로등, 주탑 꼭대기에 실제로 앉는지는 확인하지 못했습니다.

## 다시 만들기

    python bridge.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다. `web/src/geo.json`도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다.

`data.json`은 지도와 표고 원본을 줄인 파일입니다. 원본을 새로 받았을 때만 `python make_data.py <원본 폴더>`로 다시 만듭니다(Pillow 필요). 받을 자료는 스크립트 첫머리에 적었습니다.

## 자료와 라이선스

- Sung-Min Cho, Foundation Design of the Incheon Bridge, Geotechnical Engineering Journal of the SEAGS & AGSSEA 41(4), 2010: https://ph01.tci-thaijo.org/index.php/SEAGS_AGSSEA_Journal/article/download/259596/173590
- 지식채널 EBS - 바다를 달리는 첨단공학 인천대교, The Monthly Technology and Standards, 2009: https://koreascience.kr/article/JAKO200970952047978.view
- https://www.bridgeweb.com/Business-booster/1023
- 국토교통부 인천대교 소개: https://www.molit.go.kr/USR/policyTarget/dtl.jsp?idx=148
- https://ko.wikipedia.org/wiki/인천대교
- 조명: https://www.koreatimes.co.kr/photos/photonews/20110818/incheon-bridge
- 노선, 해안선, 갯벌, 건물, 활주로, 항로표지: © OpenStreetMap 기여자, ODbL 1.0, 2026-12-25 자료 (https://www.openstreetmap.org/copyright). `data.json`의 해당 부분도 ODbL 1.0을 따릅니다.
- 표고: Copernicus DEM GLO-30, 타일 N37_00_E126_00, 해상도 약 30m, 관측 2010~2015년(TanDEM-X), 2026년 12월에 받음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
  - 라이선스: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- 송도의 괭이갈매기: 심설웅 외, 서해북부 대표 개발지역에 도래하는 조류 실태 및 서식지 관리방안 수립 - 송도일원을 대상으로 -, 환경영향평가 32(6), 389~406쪽, 2023: https://doi.org/10.14249/eia.2023.32.6.389
- 괭이갈매기의 몸길이와 날개 너비: https://en.wikipedia.org/wiki/Black-tailed_gull
- 모양을 확인하는 데 본 사진은 Wikimedia Commons의 인천대교 사진이며, 모델과 화면에는 들어 있지 않습니다.
