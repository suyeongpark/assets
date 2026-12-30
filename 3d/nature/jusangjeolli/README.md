# 주상절리대 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="중문대포해안 주상절리대 낮"> <img src="preview_night.jpg" width="49%" alt="중문대포해안 주상절리대 밤"></p>

<p><img src="preview_snow.jpg" width="49%" alt="눈 쌓인 기둥"> <img src="preview_rainbow.jpg" width="49%" alt="기둥 벽 옆에 걸린 무지개"></p>

제주 서귀포의 중문대포해안 주상절리대입니다. 실제 크기(1 단위 = 1m, 높이 과장 없음, 0 = 평균 해수면)로 만들었습니다. 외부 3D 모델과 사진을 쓰지 않고 공개 지도·표고 자료와 `jusangjeolli.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| [`jusangjeolli.html`](https://suyeongpark.github.io/assets/jusangjeolli/page.html) | 상호작용 화면. 저장소에는 없고 `web/`에서 짓습니다. 링크를 다른 이름으로 저장해 더블클릭하면 인터넷 없이 열립니다 |
| `jusangjeolli.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `jusangjeolli.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `jusangjeolli.blend` | Blender 4.5 이상에서 편집 (바다, 먼 땅, 건물, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 부서지는 파도, 가까이서 본 기둥, 눈 오는 날(`preview_snow.jpg`), 비 갠 뒤의 무지개(`preview_rainbow.jpg`) 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `jusangjeolli.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 주상절리대와 가까운 땅, 산책로, 전망 데크, 가까운 나무, 해수면을 나타내는 납작한 판이 들어 있습니다. 움직이는 바다와 먼 땅은 `.blend`와 화면에만 있습니다. `.blend`의 덩어리 용암은 용량을 줄이려고 `.glb`보다 면을 적게 썼습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다.
- 시각 막대와 시점 8개, 바다(잔잔한 날, 보통, 파도 높은 날)는 화면 아래에서 고릅니다. 해와 별은 4월 20일 이곳의 하늘입니다.
- 날씨: `맑음`, `흐림`, `비`, `눈`, `무지개`, `안개`를 고를 수 있습니다. 눈은 기둥의 윗면과 풀밭, 산책로에 쌓이고 너울이 적시는 바위에는 쌓이지 않습니다. `무지개`를 고르면 무지개가 함께 보이는 자리와 시각으로 옮깁니다. '용암의 시간'을 보는 동안에는 맑고, 끝나면 쓰던 날씨로 돌아옵니다.
- 너울은 약 8.6초마다 들어옵니다. 물마루가 닿으면 물보라가 솟고, 물러가면 흰 물줄기가 기둥 옆면을 타고 흘러내립니다.
- '각 세기'를 누르면 기둥 윗면을 사각, 오각, 육각, 칠각 이상으로 나누어 칠합니다.
- '용암의 시간'을 누르면 용암이 바다로 흘러들어 식고, 다각형으로 갈라지고, 파도에 깎여 지금의 모습이 되기까지를 짧게 보여 줍니다.
- 갈매기 모드: 버튼을 누르면 괭이갈매기가 되어 지금 보는 화면에서 날기 시작합니다. '용암의 시간'을 보던 중이면 지금의 모습으로 돌아온 뒤 시작합니다. `나가기`나 `Esc`를 누르면 원래 화면으로 돌아갑니다.
  - `W` 날갯짓, `A` `D` 방향, `S` 제자리 날기, `Space` 오르기, `Q` 내려가기, `Shift`를 함께 누르면 빠르게. `V`는 갈매기의 눈으로 보기, 드래그는 둘러보기입니다.
  - `Q`를 누르고 있으면 기둥 윗면, 용암 바위, 풀밭, 산책로, 전망 데크의 난간, 바다에 내려앉습니다. 앉아서 `W`를 누르면 땅에서는 걷고 물에서는 헤엄칩니다. `Space`를 누르면 다시 날아오릅니다.
  - 곧 파도가 덮칠 바위에는 내려앉지 않습니다. 앉아 있는 바위로 파도나 물보라가 들이치기 바로 전에, 그리고 떠 있을 때 배가 다가오면 스스로 날아오릅니다.
  - 나무에는 앉지 않습니다. 모델의 끝이나 420m 높이에 가까워지면 부드럽게 돌아섭니다.
  - 켜져 있는 동안 조작판은 시각과 화풍만 남기고 접힙니다. `더 보기`를 누르면 다 펴집니다. 조작 안내는 움직이기 시작해 몇 초 뒤에 사라지고, `H`나 `?`로 다시 볼 수 있습니다.
  - 휴대폰에서는 조이스틱과 둥근 단추가 나옵니다.
- 화풍: `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=18.7&play=0&v=노을`처럼 붙이면 그 시각과 시점으로 열립니다. `w`(잔잔한, 보통, 높은), `hex=1`(각 세기), `wx=눈`(날씨)도 쓸 수 있습니다. `st=유화`처럼 화풍도 정할 수 있습니다. `ch=1`을 붙이면 갈매기가 된 채로, `ch=2`면 갈매기의 눈으로 열립니다. `lang=en`은 영어로 엽니다. 다른 이름은 영어로 볼 때도 한국어로 적습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `jusangjeolli.html`이 갱신됩니다. 이때 `jusangjeolli.glb`가 없으면 Releases에서 자동으로 받습니다.
- 갈매기의 움직임과 모양은 [`3d/shared/character/`와 `hero/`](../../../docs/implementations/character.md)에 있습니다. 부딪힐 모양, 물결의 높이, 앉을 자리는 `web/src/solid.js`에 있습니다.

## 치수의 근거

공개 수치

- 천연기념물 제443호, 2005년 1월 6일 지정. 약 14만~25만 년 전 녹하지악에서 흘러나온 조면현무암이고, 해안을 따라 약 3.5km 이어집니다 (한국민족문화대백과).
- 높이는 자료마다 다릅니다. 관광 안내는 30~40m(폭 약 1km), 영어 위키백과는 절벽 약 20m, 신문 기사는 25m로 적고 있습니다. 모델은 표고 자료와 사진에 맞춰 절벽 가장자리를 약 20m로 했습니다.
- 괭이갈매기: 몸길이 약 46cm, 날개를 편 너비 126~128cm. 모델은 몸길이 약 47cm, 날개 너비 약 1.2m입니다. 이곳이 들어 있는 '서귀포-안덕 해안'에서 2016년 1월에 919마리, 2015년 1월에 320마리를 세었습니다(국립생물자원관). 주상절리대에서 따로 센 자료는 찾지 못했습니다.

자료에서 가져온 값

- 해안선, 절벽 선, 산책로, 전망 데크의 자리, 도로, 건물 자리, 숲: OpenStreetMap
- 뒤쪽 땅, 산방산 쪽 해안, 한라산: Copernicus GLO-30 표고(격자 30m)

사진을 보고 어림한 값

- 절벽 가장자리 약 20m, 기둥이 끝나는 높이 약 16~17m, 바다로 뻗은 바위 대의 끝 약 3m, 전망 데크 바닥 19.75m
- 기둥의 평균 굵기 1.4m, 가로 금의 간격 0.6~1.9m, 기둥이 휜 정도
- 건물의 층수

추정

- 기둥 하나하나의 자리와 모양. 측량 도면을 찾지 못해, 흔들어 놓은 육각 격자를 보로노이로 나누어 4,761개를 만들었습니다. 사각 34, 오각 814, 육각 3,771, 칠각 140, 팔각 2개이며 실제로 센 값이 아닙니다.
- 덩어리 용암과 붉은 클링커층의 모양, 떨어진 돌, 바닷속 지형
- 너울의 주기와 높이, 물보라의 높이와 자리
- '용암의 시간'의 용암 두께와 흐르는 방향, 단계마다 걸리는 시간. 원리를 보여 주려고 만든 것입니다.
- 안쪽 땅의 밭과 밭담, 귤밭, 바람막이 나무, 길가 나무. 제주에서 흔한 모습을 따라 빈 땅에 채운 것이며 실제 밭의 경계가 아닙니다.
- 밤에 데크에서 바위를 비추는 등 네 개. 실제로 이런 조명이 있는지 확인하지 않았습니다. 기둥 모양이 보이도록 넣었고, 달빛도 실제보다 밝게 했습니다.
- 나무와 풀의 자리와 모양, 건물의 창과 색, 사람, 배, 갈매기, 다른 등불은 분위기를 위해 만든 것입니다. 실제 관람 시간은 확인하지 않았습니다.
- 갈매기가 되었을 때의 빠르기와 날갯짓, 걷고 헤엄치는 모습, 파도를 피해 날아오르는 때

## 다시 만들기

    python jusangjeolli.py

`bpy==4.5.18`과 `numpy`, `Pillow`가 있는 Python 3.11이면 됩니다(인터넷 불필요). `land.py`는 땅의 높이, `columns.py`는 기둥, `mesher.py`는 덩어리 용암의 표면을 맡습니다. `web/src/scene.bin.gz`도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다.

`data/jusangjeolli.npz`는 내려받은 원자료를 줄인 것입니다. 원자료부터 다시 만들려면 `python make_data.py <원자료 폴더>`를 실행합니다.

## 자료와 라이선스

- 표고: Copernicus DEM GLO-30, 타일 N33_00_E126_00, 해상도 약 30m, 관측 2010~2015년(TanDEM-X), 2026년 12월에 받음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
  - 라이선스: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- 해안선, 길, 건물, 땅 이용: © OpenStreetMap 기여자(ODbL), ODbL 1.0, 2026년 12월 자료 (https://www.openstreetmap.org/copyright). `data/jusangjeolli.npz`의 해당 부분도 ODbL 1.0을 따릅니다.
- 별: Yale Bright Star Catalogue

## 참고 자료

- 한국민족문화대백과, 제주 중문·대포 해안 주상절리대: https://encykorea.aks.ac.kr/Article/E0074980
- https://en.wikipedia.org/wiki/Daepo_Jusangjeolli_Cliff
- 관광 안내: https://www.ktriptips.com/kor/tourspot/127053
- 기사: https://v.daum.net/v/20220826092102628
- 서귀포-안덕 해안의 괭이갈매기: 국립생물자원관, 2015-2016년도 겨울철 조류 동시 센서스, 2016, 200쪽: https://www.nibr.go.kr/aiibook/catImage/12/2015-2016.pdf, 같은 조사의 2014-2015년도: https://www.nibr.go.kr/aiibook/catImage/19/2014-2015.pdf
- 괭이갈매기의 몸길이와 날개 너비: https://en.wikipedia.org/wiki/Black-tailed_gull
- 모양을 견준 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Jungmun Daepo Columnar Joints", "Jungmun Daepo Columnar Joints with waves crashing", "Jusangjeollidae jeju korea 2", "중문대포 주상절리대 2", "ColumnarJoint JejuIsland", "Daepo Jusangjeolli Cliff 04", "JejuJeju", "Korea-Jeju Island-Cliff-01", "대포 주상절리 (2)", "Columnar joint in jeju island 1"
