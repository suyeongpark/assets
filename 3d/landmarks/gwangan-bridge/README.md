# 광안대교 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="광안대교 낮"> <img src="preview_night.jpg" width="49%" alt="광안대교 밤"></p>

실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델을 쓰지 않고 `bridge.py`로 만들었습니다. 상호작용 화면에서는 광안리 해변과 시가지를 걸어 다닐 수 있습니다.

<p><img src="preview_beach.jpg" width="49%" alt="광안리 해변의 물가와 파라솔"> <img src="preview_walk.jpg" width="49%" alt="밤의 해변 산책로"></p>
<p><img src="preview_tower.jpg" width="49%" alt="주탑과 앵커블록"> <img src="preview_deck.jpg" width="49%" alt="하층 도로 주행"></p>

| 파일 | 용도 |
|---|---|
| `gwangan_bridge.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `gwangan_bridge.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `gwangan_bridge.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `gwangan_bridge.blend` | Blender 4.5 이상에서 편집 (바다, 해안, 도시, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 해변, 산책로, 주탑, 트러스 상판 미리보기 |
| `bridge.py` | 다리를 만들고 전체를 파일로 내보내는 스크립트 |
| `shore.py` | 광안리 둘레의 지도 자료를 `web/src/shore.json` 하나로 줄이는 스크립트 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `bridge.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 다리만 들어 있습니다. 바다, 땅, 건물은 `.blend`와 상호작용 화면에 있습니다. 해변의 자세한 모습과 사람, 자동차는 상호작용 화면에만 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생. 주행 시점에서는 드래그로 둘러봅니다.
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. 주행 시점에서는 이동 키가 듣지 않습니다. 해변과 거리에서는 건물, 나무 줄기, 가로등 같은 물건에 막힙니다.
- 시각 막대, 시점 8개, 밤 조명 연출 5개와 색 6개, 불꽃놀이는 화면 아래에서 고릅니다.
- '해변 산책로'는 사람 눈높이로 산책로를 천천히 걷습니다. '자동 회전'을 끄면 그 자리에 섭니다.
- 화풍: `유화`, `수묵화`, `옛 사진`, `애니`, `수채화`, `청록산수`, `미니어처`, `연필 스케치`, `목판화`, `인상파`, `픽셀`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=21&play=0&v=주탑`처럼 붙이면 그 시각과 시점으로 열립니다. `p`(연출 0~4), `c`(색 이름), `fw=1`(불꽃놀이)도 쓸 수 있습니다. `st=유화`처럼 화풍도 정할 수 있습니다.
- 차는 실제처럼 상층은 해운대에서 남천동 쪽으로, 하층은 남천동에서 해운대 쪽으로 달립니다. 주행 시점은 이 흐름에 섞여 함께 달립니다. 광안해변로와 둘레의 큰길에도 차가 다닙니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동, 거리, 건물, 나무, 사람, 동물, 자동차처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `gwangan_bridge.html`이 갱신됩니다. 이때 `gwangan_bridge.glb`가 없으면 Releases에서 자동으로 받습니다.
- 해안선, 도로 선형, 봉우리 위치와 높이, 높은 건물 185동의 위치와 높이는 OpenStreetMap 자료입니다. 남천동, 광안동, 민락동의 물가 쪽은 백사장, 도로, 건물 2,237동의 평면, 공원, 주차장, 일부 나무의 자리까지 같은 자료를 따랐습니다. 나머지 건물, 산의 모양, 조명 무늬와 불꽃놀이는 분위기를 위해 만든 것입니다.

## 치수의 근거

공개 수치

- 현수교 200 + 500 + 200 = 900m, 양쪽 트러스교 120m 3경간씩 720m, 접속교 5,800m, 전체 7.42km
- 주탑 높이 105m, 기둥 간격 24m, 팔각 기둥 단면 4.0m × 5.0~6.5m, 주탑 받침 윗면 해발 7m
- 케이블 처짐비 1/8(62.5m), 주케이블 지름 60.7cm, 행어 로프 지름 61mm(한 곳에 네 가닥), 케이블 면 간격 24m
- 보강 트러스 높이 9.85m, 폭 25m, 수직재가 있는 워런 트러스. 층마다 4차로
- 접속교 강상자형 경간 60m

사진과 도면에서 잰 값

- 격간 9.46m(가운데 경간 52칸, 옆 경간 20칸씩), 주탑 가로보의 U자·아치 곡선 높이, 주탑 꼭대기 해발 116m
- 주탑 케이슨 46 × 71m, 앵커블록 케이슨 약 87 × 77m, 앵커블록의 비스듬한 날개 모양
- 트러스교 지점부의 두꺼워지는 형상, 가로등 간격 약 28m

추정

- 상판의 절대 높이와 솟음(상현재 해발 47~48m, 바다 위 여유 약 37m. 공개된 형하고는 35m), 접속교의 기울기와 끝 높이
- 부재 단면의 크기, 교각 치수, 난간, 점검 작업차, 표지판 틀(글자는 넣지 않음)
- 접속교는 일부 구간만 만들었고 양 끝까지 두 층을 겹쳐 두었습니다. 실제로는 상·하층 도로가 갈라집니다.
- LED의 위치와 연출. 등 수는 공개 자료(2013년 약 1만 6천 개, 2025년 개선으로 7,011개에서 13,465개)를 확인했지만 하나하나 옮기지는 않았습니다.
- 광안리의 건물 가운데 높이나 층수가 지도에 있는 것은 286동입니다. 나머지의 높이와 모든 건물의 겉모습, 간판 글자는 만든 것이고 실제 가게와 다릅니다. 민락동의 쌍둥이 건물만 사진을 보고 단순하게 만들었습니다.
- 백사장의 기울기와 물결의 크기, 산책로의 단과 벽돌 무늬, 안벽의 난간과 테트라포드의 수. 산책로의 폭과 도로의 차로 수는 지도와 사진을 함께 보고 정했습니다.
- '광안리' 글자, 안전 요원의 망루, 부표의 모양과 자리, 등대의 모양, 파라솔과 패들보드 대여소, 비치발리볼장이 있는 곳, 사람과 자전거가 다니는 자리, 가로수의 종류

## 다시 만들기

    python bridge.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다. `web/src/geo.json`도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다.

    python shore.py

광안리의 지도 자료를 새로 받아 `web/src/shore.json`을 만듭니다. 인터넷이 필요합니다.

## 참고 자료

- 광안대교 현수교의 설계와 시공, 전산구조공학 21(4), 2008: https://koreascience.kr/article/JAKO200814852872803.view
- 광안대로 건설공사 설계와 시공, 전산구조공학 10(2), 1997: https://koreascience.kr/article/JAKO199711920437224.view
- https://ko.wikipedia.org/wiki/광안대교
- https://structurae.net/en/structures/gwangan-bridge
- 조명: https://busan.breaknews.com/41901
- 해안선, 도로, 건물, 산 자료: © OpenStreetMap 기여자, ODbL 1.0 (https://www.openstreetmap.org/copyright)
- 비율 측정에 쓴 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "크루즈에서 본 광안대교", "Busan Gwangan Bridge pylon at night 01", "Korea-Busan-Gwangan.Bridge-02", "Gwangandaegyo in 2019 - 1", "Gwangan Bridge from Igidae Park", "광안대교위에서 - panoramio", "Marine City and Gwangan Bridge at Early Morning", "2012 Gwangalli Beach"
- 해변과 물가의 건물을 볼 때 쓴 사진 (Wikimedia Commons, 화면에는 들어 있지 않음): "2012 Gwangalli Beach", "Gwangalli Beach Busan", "Gwangan Beach in 2019", "Gwanganli Beach at Day", "Skyline of Gwanganli District", "Suyeong-gu Gwanganli"
