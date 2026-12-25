# 숭례문(남대문) 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="숭례문 낮"> <img src="preview_night.jpg" width="49%" alt="숭례문 밤"></p>

2013년에 복원된 뒤의 숭례문을 실제 크기(1 단위 = 1m)로 만든 모델입니다. 석축과 홍예문, 중층 문루, 동쪽과 서쪽에 되살린 성곽, 광장까지 들어 있습니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 `gate.py`로 만들었습니다. 단청, 기와, 돌, 홍예 천장의 용 그림도 스크립트가 그립니다.

| 파일 | 용도 |
|---|---|
| `sungnyemun.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `sungnyemun.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `sungnyemun.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `sungnyemun.blend` | Blender 4.5 이상에서 편집 (조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 처마 밑, 파수 교대 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `gate.py`를 실행해 만듭니다.

모델에는 문, 성곽, 광장, 깃발, 파수꾼이 들어 있습니다. 도로, 차, 건물, 나무, 남산은 화면에만 있습니다.
원점은 석축 한가운데, x는 앞에서 보아 오른쪽(남동), y는 성 안쪽(북동), 광장 바닥이 z=0입니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. 석축, 지붕, 성벽, 건물은 막혀 있고 홍예는 걸어서 지나갈 수 있습니다.
- 시각 막대, 시점 8개(전체, 앞뜰, 처마 아래, 현판, 용 그림, 파수꾼, 차도, 남산 쪽), 밤 조명 색 6개는 화면 아래에서 고릅니다. 조명 '자동'은 해 질 녘 노을빛, 밤 금빛, 자정 뒤 달빛으로 바뀝니다.
- 파수 교대: 뒤뜰에서 기다리던 교대조가 홍예를 지나 나와 인사하고 자리를 바꿉니다. 한동안 두면 저절로 시작합니다.
- 눈: 눈발이 날리고 지붕, 잔디, 나무에 눈이 쌓입니다. 처마 밑과 홍예 안에는 쌓이지 않습니다.
- 차는 신호를 지키며 다니고, 사람들은 신호에 맞춰 횡단보도를 건넙니다. 낮과 출퇴근 때 많고 밤에는 줄어듭니다.
- 주소 끝에 `?t=20&play=0&v=현판&snow=1`처럼 붙이면 그 시각, 시점, 날씨로 열립니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `sungnyemun.html`이 갱신됩니다. 이때 `sungnyemun.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

공개 수치

- 문루: 정면 5칸·측면 2칸, 중층 우진각지붕, 다포식. 공포는 아래층 안팎 2출목, 위층 안 2·밖 3출목이고 쇠서는 끝이 처진 수서형
- 기둥 간격: 어간 7,023mm, 협간과 측간 3,864mm, 위층 협간 3,128mm (2006년 정밀실측조사보고서의 값을 옮긴 논문). 아래층 22.48 × 7.73m, 위층 21.01 × 6.26m가 됩니다.
- 홍예 너비: 성 밖 5,044mm, 성 안 5,577mm. 높이는 묻힌 바닥까지 5,969mm와 6,655mm
- 석축 앞면 너비 약 28m, 앞뒤 12.6m
- 용마루 길이 16.6m, 잡상 아래층 7개·위층 9개, 복원된 성곽 동쪽 53m·서쪽 16m, 동쪽 계단 너비 5m
- 광장의 외곽, 잔디, 성벽의 선, 도로, 건물 외곽선: OpenStreetMap
- N서울타워 높이 236m

사진에서 잰 값

- 석축 윗면 높이 7.45m, 여장 윗면 8.70m, 처마 높이(아래층 11.35m, 위층 15.62m)와 추녀가 들린 정도(1.35m, 1.50m), 용마루 높이 약 19.7m, 처마의 너비
- 현판 크기(약 1.2 × 2.3m)와 걸린 자리, 머름의 태극 무늬 배치, 석루조의 자리
- 성벽 뒤 흙 비탈과 계단의 모양, 옛 돌과 새 돌이 섞인 정도

추정

- 땅 위로 보이는 홍예의 높이(밖 4.80m, 안 5.48m), 서쪽 계단의 너비(3.3m), 동쪽 성벽이 남쪽으로 높아지는 정도(약 2m), 부재 하나하나의 단면
- 파수꾼의 옷과 인원, 교대 순서, 깃발의 색과 자리, 밤 조명의 위치와 세기
- 광장 관리동의 높이와 창
- 높이 자료가 없는 건물(5,490동 가운데 4,556동)의 높이는 넓이와 자리로 정했습니다. 창문, 벽 색, 간판, 남대문시장의 차양과 좌판은 분위기를 위한 것이고 실제 상호나 상표는 넣지 않았습니다.
- 차로 수는 지도에 없는 곳을 사진으로 보고 정했고, 신호의 순서와 시간은 만든 것입니다. 가로수와 가로등은 일정한 간격으로 놓았습니다.

단순하게 만든 것

- 문루 안은 기둥, 보, 마루만 있습니다. 화면에서 안쪽은 어둡게 보입니다.
- 단청과 용 그림은 실제 무늬의 배치와 색을 따라 새로 그린 것이고 도안을 그대로 옮긴 것이 아닙니다. 잡상과 취두는 형태만 살렸습니다.
- 현판 글씨는 Noto Serif CJK KR Bold 글꼴이며 실제 필적과 다릅니다.
- 남산은 약 30m 간격의 표고 자료를 100m 간격으로 줄인 것이라 산세가 둥글게 보입니다.

## 다시 만들기

    SIGN_FONT=/경로/NotoSerifCJKkr-Bold.otf python gate.py

`bpy==4.5.18`, `numpy`, `pillow`가 있는 Python 3.11이면 됩니다(인터넷 불필요). 글꼴은 https://github.com/notofonts/noto-cjk 의 `Serif/OTF/Korean/NotoSerifCJKkr-Bold.otf`를 받아 씁니다. `PREVIEW=front,sign PDIR=/tmp`를 앞에 붙이면 모델 파일은 그대로 두고 그 장면만 `/tmp`에 작게 그립니다.

`web/src/data.json`은 지도와 표고 자료를 줄인 것입니다. 원자료부터 다시 만들려면 `python prepare_data.py <E126 타일.tif>,<E127 타일.tif>`를 실행합니다. 지도 자료는 이때 인터넷에서 받습니다.

## 자료와 라이선스

- 건물, 도로, 잔디, 나무, 광장과 성벽의 선: © OpenStreetMap 기여자(ODbL), 2026-12-25 자료 (https://www.openstreetmap.org/copyright). `web/src/data.json`의 해당 부분도 ODbL 1.0을 따릅니다.
- 표고: Copernicus DEM GLO-30, 타일 N37_00_E126_00과 N37_00_E127_00. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
- 현판 글씨: Noto Serif CJK KR Bold (© Adobe, SIL Open Font License 1.1). 글꼴 파일은 저장소에 없습니다.

## 참고 자료

- 류성룡, 숭례문 홍예 너비와 도로 폭 및 문루 어간거리의 상관성 연구: https://koreascience.kr/article/JAKO201020733088157.page
- 조상순·이상해, 숭례문 지반 높이 변천과 홍예 비례, 2012: https://koreascience.kr/article/JAKO201228449924865.page
- 김영민, 한국 전통 목조건축 숭례문의 구조성능 및 동적특성 평가, 2015: https://koreascience.kr/article/JAKO201502152088569.page
- 조선왕조실록사전의 숭례문 항목: https://dh.aks.ac.kr/sillokwiki/
- https://ko.wikipedia.org/wiki/숭례문
- 모양을 재고 견준 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Namdaemun Gate-1"~"Namdaemun Gate-7", "Namdaemun Gate-ceiling painting", "Sungnyemun Gate, Seoul, 1394 (7)", "Sungnyemun Gate, Seoul, 1394 (13)", "Sungnyemun Gate, front, 2013", "서울 숭례문 측면 전경 (2015년)", "숭례문-Namdaemun-1"~"숭례문-Namdaemun-3", "숭례문 1 (한국관광공사)"~"숭례문 8 (한국관광공사)", "해 질 녘의 숭례문1"~"해 질 녘의 숭례문4"
