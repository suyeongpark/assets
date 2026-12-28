# 순천만 습지 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="용산전망대에서 본 순천만 습지의 낮"> <img src="preview_night.jpg" width="49%" alt="용산전망대에서 본 순천만 습지의 밤"></p>

실제 크기(1 단위 = 1m, 높이 과장 없음, 0 = 평균 해수면)로 만든 모델입니다. 외부 3D 모델을 쓰지 않고 공개 표고 자료, 위성 사진, 지도와 `suncheonman.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| `suncheonman.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `suncheonman.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `suncheonman.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `suncheonman.blend` | Blender 4.5 이상에서 편집 (먼 산과 섬, 바다, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 노을, 탐방로 미리보기 (상호작용 화면에서 찍음) |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `suncheonman.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 가로세로 4.6km의 땅이 들어 있습니다. 파일 크기를 줄이려고 갈대밭은 두께가 있는 덩어리로, 갈대 포기는 탐방로 곁에만 넣었습니다. 바람에 흔들리는 갈대, 물결, 먼 산, 걷는 사람과 새의 움직임은 상호작용 화면에서 그립니다.

## 상호작용 화면

<p><img src="preview_sunset.jpg" width="49%" alt="노을에 물든 S자 물길"> <img src="preview_walk.jpg" width="49%" alt="갈대밭 사이의 나무 탐방로"></p>

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다.
- 시점 8개: 용산전망대, 노을 S자, 하늘에서, 무진교, 탐방로 걷기, 탐조선 타기, 갯벌 생물, 흑두루미. '탐방로 걷기'와 '탐조선 타기'는 저절로 움직이고, 드래그하면 둘러봅니다.
- 물때 막대: 물 높이를 바꾸면 갯벌과 물골이 드러나거나 잠깁니다. '흐르게'를 누르면 12시간 25분마다 밀물과 썰물이 되풀이됩니다.
- 계절: 여름은 초록 갈대, 가을은 금빛 갈대와 붉은 칠면초, 겨울은 마른 갈대와 흑두루미. '흑두루미' 시점은 겨울 낮으로, '갯벌 생물' 시점은 물이 빠진 낮으로, '노을 S자' 시점은 해 질 무렵으로 바꿉니다.
- 해와 별은 이곳의 위도·경도와 날짜(8월 10일, 10월 28일, 1월 16일)로 계산한 실제 방향에 있습니다.
- 화풍: `유화`, `수묵화`, `옛 사진`, `애니`, `수채화`, `청록산수`, `미니어처`, `연필 스케치`, `목판화`, `인상파`, `픽셀`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=17.2&play=0&v=노을 S자`처럼 붙이면 그 시각과 시점으로 열립니다. `s`(계절), `tide`(물 높이 -1.6~1.7), `flow=1`(물때 흐르게)도 쓸 수 있습니다. `st=유화`처럼 화풍도 정할 수 있습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동, 사람, 백로와 오리처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `suncheonman.html`이 갱신됩니다. 이때 `suncheonman.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

공개 수치

- 용산전망대: 해발 77m, 나무로 지은 2층, 2025년 7월에 새로 엶 (헤럴드경제, 경향신문). 건축면적은 기사에 따라 124.88㎡와 120㎡입니다. 모델의 전망대 자리도 표고 자료에서 약 77m입니다.
- 갈대밭 약 5.4km², 갯벌 약 22.6km² (여러 기사의 검색 요약에서 본 값이며 원문은 하나씩 확인하지 못함). 모델에서 자세히 만든 4.6km 네모 안의 갈대밭은 1.14km²입니다.

자료에서 잰 값

- 땅의 큰 모양, 먼 산과 여자만의 섬: Copernicus GLO-30 표고(격자 30m)
- 강, 해안선, 길, 탐방로, 다리의 자리와 비닐집, 건물 일부: OpenStreetMap
- 갈대밭의 자리와 갯벌이 드러나는 차례: Sentinel-2 위성 사진 45장(격자 10m)
- 갯벌의 물골: 아리랑 2호 사진. 지도와 맞춘 오차는 약 5m입니다.

추정

- 갯벌의 높이. 측량값이 아니라 위성 사진 45장에서 물에 잠긴 횟수로 어림했습니다. 물때 범위(-1.6~+1.7m)도 여기에 맞춘 값이라 실제 조석표와 다릅니다.
- 둥근 갈대 군락 19곳의 가운데와 반지름. 위성 사진을 눈으로 읽었고, 서로 떨어져 보이도록 둘레를 다듬었습니다.
- 칠면초의 자리. 2024년 8월 31일 위성 사진에서 붉게 보인 갯벌이며, 가장자리는 흩어 그렸습니다.
- 갈대 키 약 2.3m, 탐방로 높이 2.75m, 둑 높이 4.1m, 난간의 모양
- 무진교의 폭, 높이, 기둥 간격. 공개된 치수를 찾지 못했습니다.
- 전망대의 평면과 기둥, 방문자센터와 선착장의 모양과 높이. 사진을 보고 어림했습니다.
- 논배미의 나눔, 논의 익은 정도, 집 725채, 나무의 자리와 종류. 전망대 앞은 강이 보이도록 나무를 비웠습니다.
- 탐조선의 모양과 뱃길, 사람, 새, 짱뚱어, 게, 밤의 불빛은 분위기를 위해 만든 것입니다. 흑두루미의 수와 내려앉는 자리도 실제 조사값이 아닙니다.

## 다시 만들기

    python suncheonman.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다(인터넷 불필요). `web/src/scene.bin.gz`도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다.

`data/suncheonman.npz`는 내려받은 원자료를 줄인 것입니다. 원자료부터 다시 만들려면 `numpy`, `scipy`, `Pillow`를 설치하고 `python make_data.py <원자료 폴더>`를 실행합니다.

## 자료와 라이선스

- 표고: Copernicus DEM GLO-30, 타일 N34 E127과 N35 E127, 해상도 약 30m, 2026년 12월에 받음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
  - 라이선스: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- 위성 사진: Contains modified Copernicus Sentinel data 2023-2026 (Sentinel-2 L2A, https://sentinel-cogs.s3.us-west-2.amazonaws.com)
- 물골: 아리랑 2호 "순천만 습지", 한국항공우주연구원, 공공누리 제1유형 (Wikimedia Commons, "순천만 습지(아리랑 2호) (595)"). 사진은 들어 있지 않고, 사진에서 뽑은 물골과 갈대의 자리만 썼습니다.
- 해안선, 길, 건물, 땅 이용: © OpenStreetMap 기여자, ODbL 1.0, 2026년 12월 자료 (https://www.openstreetmap.org/copyright). `data/suncheonman.npz`의 해당 부분도 ODbL 1.0을 따릅니다.
- 별: Yale Bright Star Catalogue

## 참고 자료

- 헤럴드경제, 용산전망대: https://biz.heraldcorp.com/article/10528701
- 경향신문, 용산전망대: https://www.khan.co.kr/article/202507101329001
- 모양을 견준 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "20150808순천만DSC01733", "20181231 Suncheon Bay 001"~"004", "Suncheon Ecological Bay- 순천만습지", "순천만 갈대와 일몰", "Suncheon Bay Ecological Park", "Suncheon3", "Suncheon6", "Suncheon Bay Natural Reserve - SuncheonBNG2975"
