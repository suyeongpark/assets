# 첨성대 3D 모델

<p><img src="preview_day.jpg" width="40%" alt="첨성대 낮"> <img src="preview_night.jpg" width="40%" alt="첨성대 밤"></p>

경주 첨성대를 실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델, 사진, 텍스처를 쓰지 않고 `cheomseongdae.py`로 만들었습니다. 원통부의 돌 365개를 하나씩 따로 만들었고, 단마다의 돌 개수가 실측표와 같습니다.

| 파일 | 용도 |
|---|---|
| `cheomseongdae.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `cheomseongdae.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `cheomseongdae.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `cheomseongdae.blend` | Blender 4.5 이상에서 편집 (고분, 나무, 산, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 창, 꼭대기 정자석 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases/tag/v1.1)에서 내려받거나 `cheomseongdae.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 첨성대와 바로 둘레의 마당(반지름 8m)만 들어 있습니다. 울타리, 고분, 나무, 산은 `.blend`와 화면에만 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. '별 보기'는 제자리에서 둘러보는 시점이라 이동 키가 듣지 않습니다.
- 시각 막대, 시점 7개, 별자리 선, 계절 4개, 밤 조명 색 6개는 화면 아래에서 고릅니다.
- '별 보기'는 제자리에서 고개만 돌리는 시점입니다. 드래그로 둘러보고 휠로 당겨 봅니다.
- 별 3,249개(5.6등급까지)는 실제 목록의 위치, 밝기, 색입니다. 경주(북위 35.83도, 동경 129.22도)의 항성시에 맞춰 돕니다. 계절을 바꾸면 해의 길과 별자리도 바뀝니다(4월 12일, 6월 3일, 10월 18일, 1월 12일 기준). 달과 행성은 넣지 않았습니다. 별자리는 오늘날 쓰는 서양 별자리이고 신라 때의 별자리가 아닙니다.
- 화풍: `유화`, `수묵화`, `옛 사진`, `애니`, `수채화`, `청록산수`, `미니어처`, `연필 스케치`, `목판화`, `인상파`, `픽셀`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=21&play=0&v=별 보기&s=겨울&l=호박&c=1`처럼 붙이면 시각(t), 시점(v), 계절(s), 조명(l), 별자리 선(c)을 정해 열립니다. `st=유화`처럼 화풍도 정할 수 있습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `cheomseongdae.html`이 갱신됩니다. 이때 `cheomseongdae.glb`가 없으면 Releases에서 자동으로 받습니다.
- 고분, 계림, 월성, 산줄기, 한옥은 방향과 대략의 크기만 실제를 따른 것이고 정확한 지형이 아닙니다.

## 치수의 근거

공개 수치
- 전체 높이 9.17m(땅 위). 모델은 북쪽으로 기울어 가장 높은 모서리가 9.2m입니다.
- 원통부 27단, 높이 8.05~8.08m, 지름은 1단 5.17m, 13~15단 약 3.88 / 3.75 / 3.64m, 27단 약 2.9m
- 단마다의 돌 개수(1962년 홍사준 실측): 아래부터 16 15 15 16 16 15 18 15 15 14 14 13 11 10 11 11 11 11 9 10 13 12 14 14 14 17 15, 합계 365
- 창은 13~15단, 약 0.98 x 0.93m, 정남에서 동쪽으로 16도. 12단까지 흙과 잡석이 차 있고 그 위는 비어 있습니다.
- 기단석 12매(한 변 5.18m, 높이 39.5cm), 지대석 8매(한 변 5.36m, 거의 묻힘), 정남에서 동쪽으로 19도
- 정자석: 19·20단과 25·26단의 장대석, 꼭대기 두 단(길이 3.06m, 단면 32cm, 기단보다 6도 틀어짐), 27단 동쪽 절반을 막은 판석, 26단의 보조석 3개
- 기울기: 북쪽으로 22.58cm(높이 8.77m 기준). 25단 평균 높이 23.5cm

사진에서 잰 값
- 나머지 단의 높이와 지름, 남쪽 약 200~220도 범위의 세로 이음 위치, 밖으로 나온 장대석 머리의 위치, 기단석이 나뉜 자리, 깨진 모서리. 사진 세 장의 카메라를 맞춘 뒤 원통에 펴서 읽었습니다. 각도는 몇 도, 높이는 1~2cm쯤 틀릴 수 있습니다.

추정
- 북쪽 면의 세로 이음 위치(개수만 실측표와 같음), 돌의 두께와 안쪽 모양, 속에 숨은 장대석의 길이, 장대석이 놓인 방향(자료마다 설명이 달라 사진에 보이는 쪽을 따랐습니다)
- 돌의 색과 이끼 얼룩은 사진의 분위기를 따른 무늬이고 돌 하나하나의 실제 얼룩이 아닙니다.
- 기울기는 기단까지 통째로 기운 것으로 단순하게 처리했고, 북쪽의 배부름은 넣지 않았습니다.
- 울타리 반지름(19m), 투광기의 수와 자리는 사진을 보고 어림했습니다.
- 꽃밭의 낮은 정원등(8m 간격)은 밤에 꽃이 보이도록 넣은 것으로, 실제 배치를 확인한 것이 아닙니다. 겨울의 마른 뮬리 그루도 짐작입니다.

## 다시 만들기

    python cheomseongdae.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다. `PREVIEW=day,window python cheomseongdae.py /tmp/out`처럼 실행하면 그 그림만 작게 뽑습니다. 화면에 쓰는 `web/src/props.glb`와 `layout.json`도 이 스크립트가 만듭니다. 별 자료는 `python web/stars.py bsc5.dat.gz`로 다시 만들 수 있습니다.

## 참고 자료

- 김광태, 「첨성대 수치와 역할에 대한 연구」, 2013 (단별 돌 개수, 창 크기, 방향): https://koreascience.kr/article/JAKO201330251813692.pdf
- 한국민족문화대백과사전 「경주 첨성대」 (기단, 정자석, 판석): https://encykorea.aks.ac.kr/Article/E0002925
- "Destruction and Improper Restoration of Cheomseongdae" 논문 초록 (25단 높이, 보조석): https://koreascience.kr/article/JAKO201265251815864.page
- 주간경향, 2022 (기울기 22.58cm): https://weekly.khan.co.kr/article/202210141451451
- https://en.wikipedia.org/wiki/Cheomseongdae
- 별: Yale Bright Star Catalogue, 5th ed.: http://tdc-www.harvard.edu/catalogs/bsc5.html
- 측정과 비교에 쓴 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Cheomseongdae Observatory 01", "Cheomseongdae 첨성대", "Cheomseongdae-1", "Cheomseongdae Night Blue", "Cheomseongdae-Observatorium", "Cheomseongdae Observatory under blue sky in Gyeongju South Korea", "Korea-Gyeongju-Cheomseongdae-03". 위 2013년 논문의 그림도 비교에 썼습니다.
