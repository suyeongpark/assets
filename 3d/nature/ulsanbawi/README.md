# 설악산 울산바위 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="가을 낮의 울산바위"> <img src="preview_night.jpg" width="49%" alt="밤의 울산바위"></p>

실제 크기(1 단위 = 1m, 높이 과장 없음, 0 = 평균 해수면)로 만든 모델입니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 공개 표고 자료, 지도, `ulsanbawi.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| `ulsanbawi.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `ulsanbawi.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `ulsanbawi.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `ulsanbawi.blend` | Blender 4.5 이상에서 편집 (먼 산, 바다, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 남쪽 벽, 흔들바위 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `ulsanbawi.py`를 실행해 만듭니다.

`.glb`와 `.usdz`에는 울산바위와 신흥사까지의 땅, 계단, 흔들바위, 계조암, 절이 들어 있습니다. 용량을 줄이려고 두 파일의 바위와 나무는 면 수를 줄였고, `.usdz`에는 등산객이 없습니다. 바위의 잔금과 물 흐른 자국, 계절, 움직이는 것은 화면에만 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다.
- 시각 막대, 시점 8개, 계절 4개, 날씨(맑음, 운해)를 고를 수 있습니다. 해와 별은 이곳의 위도·경도와 계절별 날짜로 계산한 방향에 있습니다.
- 장면
  - 붉은 바위벽: 해가 막 떠올라 동쪽 바위벽이 붉게 물드는 때로 갑니다.
  - 숲길 걷기: 신흥사에서 흔들바위로 가는 숲길의 끝부분을 걷습니다.
  - 계단 오르기: 철계단을 따라 정상까지 오릅니다. 걷는 동안 드래그하면 고개를 돌립니다.
  - 흔들바위 밀기: 등산객이 바위를 밀면 끄덕입니다. 잘 보이도록 실제보다 크게 흔들립니다.
- 새가 되어 날기: 버튼을 누르면 황조롱이가 되어 바위벽 앞을 납니다. 다시 누르거나 `Esc`를 누르면 원래 시점으로 돌아갑니다. 바위와 나무는 피해 갑니다.
  - `W` 날갯짓, `A` `D` 방향, `S` 제자리 날기, `Space` 오르기, `Q` 내려가기, `Shift` 빠르게, `V` 새의 눈으로 보기, 드래그로 둘러보기. 휴대폰에서는 조이스틱과 버튼이 나옵니다.
  - 내려앉기: `Q`를 누르고 있으면 가까운 바위나 땅, 나무 꼭대기에 내려앉습니다. 앉을 자리에는 옅은 고리가 보입니다. 나무에 앉으면 가지가 흔들리고, `Q`를 다시 누르고 있으면 나무 밑의 땅으로 내려갑니다.
  - 땅에 앉으면 `W`로 깡충 뛰고 `A` `D`로 돌아섭니다. `Space`를 누르면 어디서든 날아오릅니다.
- 화풍: `유화`, `수묵화`, `옛 사진`, `애니`, `수채화`, `청록산수`, `미니어처`, `연필 스케치`, `목판화`, `인상파`, `픽셀`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=7&s=겨울&x=운해&v=하늘에서&st=수묵화&play=0`처럼 붙이면 그 시각(`t`), 계절(`s`), 날씨(`x`), 시점(`v`), 화풍(`st`)으로 열립니다. `ch=1`을 붙이면 새가 된 채로, `ch=2`면 새의 눈으로 열립니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동, 사람처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `ulsanbawi.html`이 갱신됩니다. 이때 `ulsanbawi.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

공개 수치 (자료마다 다른 것은 함께 적었습니다)

- 정상 높이: 해발 873m(신문 기사, 관광 안내), 874m(영문 위키백과), 950m(한국민족문화대백과 사진 설명). 지도(OpenStreetMap)에는 서쪽 봉우리 873m, 가운데 봉우리 837m, 동쪽 전망대 780m와 796m로 적혀 있습니다. 모델의 가장 높은 곳은 약 878m, 동쪽 전망대는 785m입니다.
- 둘레 약 4km(한국민족문화대백과). 지도의 바위 외곽선을 재면 5.2km, 길이는 약 1.9km입니다. 모델은 지도를 따랐습니다.
- 바위 높이: 약 200m(한국민족문화대백과), 절벽 200~300m(위키백과). 모델은 밑에서 꼭대기까지 가장 큰 곳이 약 208m입니다.
- 봉우리: 주봉 6개와 크고 작은 봉우리 30여 개(한국민족문화대백과)
- 암석: 조립질 흑운모 화강암(위키백과). 명승 제100호, 2013년 지정
- 철계단: 옛 808계단은 1985년에 놓였고, 우회 계단은 2012년 11월에 열렸습니다(신문 기사). 모델은 지금의 길입니다.
- 신흥사 통일대불: 불상 14.6m(한국민족문화대백과), 좌대 4.3m(영문 위키백과)
- 대청봉: 1,708m
- 황조롱이: 설악산 천연보호구역에서 보고된 새(한국학중앙연구원). 몸길이 30~33cm, 절벽의 바위 구멍에 알을 낳음(한국민족문화대백과), 날개폭 65~82cm(영문 위키백과). 모델은 수컷이고 날개폭 약 69cm, 부리 끝에서 꼬리 끝까지 약 39cm로, 한국민족문화대백과의 몸길이보다 깁니다.

자료와 사진에서 잰 값

- 땅의 큰 모양과 둘레 산세: Copernicus GLO-30 표고(격자 30m). 바위벽은 격자로는 뭉개지므로 따로 만들었습니다.
- 바위가 놓인 자리, 등산로와 계단의 길, 도로, 냇물, 절과 건물의 자리: OpenStreetMap
- 능선의 높낮이: 북동쪽에서 찍은 사진의 하늘선에 맞췄습니다. 남은 차이는 평균 약 17m이고, 대부분 북서쪽 끝에서 납니다. 가운데 능선은 잘 맞습니다.

추정

- 봉우리 하나하나의 모양, 절리와 틈, 물 흐른 자국, 이끼의 자리. 실제 바위를 그대로 옮긴 것이 아니라 사진의 생김새를 본떠 만든 것입니다. 정상의 항아리 모양 구멍은 만들지 않았습니다.
- 계단의 단 높이(19cm), 폭(1.16m), 난간, 쉼터, 전망대의 모양. 단 수도 실제와 다를 수 있습니다.
- 흔들바위의 크기(폭 약 3.3m, 높이 약 2.8m)와 둘레의 바위, 계조암의 모양
- 절집의 높이와 지붕, 통일대불이 바라보는 방향, 건물의 층수와 색(층수가 지도에 없는 곳), 창의 불빛
- 황조롱이가 울산바위에 산다고 적은 자료는 찾지 못했습니다. 설악산에 산다는 기록을 바탕으로 이 바위에 둔 것입니다.
- 새가 나무에 앉을 때 보이는 마른 가지는 앉을 자리로 만들어 넣은 것입니다.
- 너덜의 바위, 소나무와 숲의 나무 자리, 단풍의 색, 운해의 높이, 등산객, 새, 자동차는 분위기를 위해 만든 것입니다.

## 다시 만들기

    python ulsanbawi.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다(인터넷 불필요). `terrain.py`는 땅의 높이와 능선, `rock.py`는 바위, `mesher.py`는 표면 만들기를 맡습니다. `web/src/scene.bin.gz`도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다.

`data/ulsanbawi.npz`는 내려받은 원자료를 줄인 것입니다. 원자료부터 다시 만들려면 `python make_data.py <원자료 폴더>`를 실행합니다.

## 자료와 라이선스

- 표고: Copernicus DEM GLO-30, 타일 N38_00_E128_00, 해상도 약 30m, 관측 2010~2015년(TanDEM-X), 2026년 12월에 받음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
  - 라이선스: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- 바위 외곽, 길, 물, 건물: © OpenStreetMap 기여자, ODbL 1.0, 2026년 12월 자료 (https://www.openstreetmap.org/copyright). `data/ulsanbawi.npz`의 해당 부분도 ODbL 1.0을 따릅니다.
- 별: Yale Bright Star Catalogue

## 참고 자료

- 한국민족문화대백과, 울산바위와 신흥사: https://encykorea.aks.ac.kr
- https://ko.wikipedia.org/wiki/울산바위
- https://en.wikipedia.org/wiki/Ulsanbawi
- https://en.wikipedia.org/wiki/Sinheungsa
- 황조롱이: https://dh.aks.ac.kr/~heritage/wiki/index.php/설악산_천연보호구역, https://encykorea.aks.ac.kr/Article/E0065311, https://en.wikipedia.org/wiki/Common_kestrel
- 모양을 재고 견준 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Ulsanbawi3"(능선 윤곽), "Seoraksan National Park Korea 10", "Seoraksan National Park panorama 4", "설악산 울산바위", "설악산 울산바위 1", "설악산 울산바위 2"
