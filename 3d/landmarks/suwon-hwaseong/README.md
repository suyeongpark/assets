# 수원화성 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="수원화성 낮"> <img src="preview_night.jpg" width="49%" alt="수원화성 밤"></p>

<p><img src="preview_snow.jpg" width="49%" alt="눈 내리는 방화수류정"> <img src="preview_rain.jpg" width="49%" alt="비 내리는 밤의 장안문"></p>

수원화성 성곽 전체를 실제 크기(1 단위 = 1m)로 만든 모델입니다. 성벽은 지도에 있는 노선과 땅의 높낮이를 따라 이어지고, 팔달문 양옆처럼 지금 끊긴 구간은 비워 두었습니다. 네 문, 화홍문, 방화수류정, 두 공심돈, 봉돈, 서장대, 연무대는 자세히, 나머지 치와 포루는 자리와 크기를 맞춘 단순한 모양으로 만들었습니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 `hwaseong.py`로 만들었습니다. 단청, 기와, 벽돌, 성돌 무늬도 스크립트가 그립니다.

| 파일 | 용도 |
|---|---|
| [`suwon_hwaseong.html`](https://suyeongpark.github.io/assets/suwon-hwaseong/page.html) | 상호작용 화면. 저장소에는 없고 `web/`에서 짓습니다. 링크를 다른 이름으로 저장해 더블클릭하면 인터넷 없이 열립니다 |
| `suwon_hwaseong.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `suwon_hwaseong.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `suwon_hwaseong.blend` | Blender 4.5 이상에서 편집 (나무, 시가지, 깃발, 열기구, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 전체 낮과 밤, 장안문, 방화수류정, 눈과 비 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `hwaseong.py`를 실행해 만듭니다.

| 들어 있는 것 | `.glb` `.usdz` | `.blend` | `.html` 화면 |
|---|---|---|---|
| 성곽과 시설, 화성행궁, 수원천과 다리, 용연, 땅 | 있음 | 있음 | 있음 |
| 나무, 시가지, 깃발, 열기구 | 없음 | 있음 (멈춰 있음) | 있음 |
| 연, 차, 사람, 시각에 따라 바뀌는 하늘과 조명 | 없음 | 없음 | 있음 |

원점은 북위 37.2850도, 동경 127.0140도이고 x는 동쪽, y는 북쪽, z는 해발 높이입니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 시점 8개: 전체, 팔달문, 장안문, 방화수류정과 용연, 화홍문, 서장대, 성벽 따라 걷기, 성벽 따라 비행
- **성벽 따라 걷기**는 성벽 윗길을 눈높이로, **성벽 따라 비행**은 성벽 바깥 위를 드론 높이로 한 바퀴 돕니다. 드래그하면 고개를 돌려 볼 수 있습니다. 걷는 동안 앞의 사람들은 여장 쪽으로 한 줄로 비켜섭니다.
- 오른쪽 위 지도의 점을 누르면 그 시설로 갑니다. 지금 지나는 시설의 이름은 시계 아래에 나옵니다.
- 고양이 모드: 버튼을 누르면 고양이가 되어 지금 보는 화면의 가운데쯤에 있는 바닥이나 지붕에 섭니다. `전체`처럼 높은 데서 보고 있으면 성 안쪽에서 장안문을 바라보며 시작합니다. 그곳이 다닐 수 없는 데면 화면 안의 가까운 자리를 찾습니다. `나가기`나 `Esc`를 누르면 원래 시점으로 돌아갑니다.
  - 켜져 있는 동안 조작판은 시각과 화풍만 남기고 접힙니다. `더 보기`를 누르면 다 펴지고, 화면을 누르면 다시 접힙니다. 왼쪽 위의 조작 안내는 움직이기 시작해 몇 초 뒤에 사라지고, `H`나 `?`로 다시 볼 수 있습니다.
  - `W` `A` `S` `D` 걷기, `Shift` 달리기, `Space` 뛰어오르기, `C` 앉기, `V` 고양이의 눈으로 보기, 드래그로 둘러보기. 휴대폰에서는 조이스틱과 버튼이 나옵니다.
  - 벽 앞에서 계속 밀면 벽을 타고 올라갑니다. 성벽과 여장, 네 문의 문루, 방화수류정, 공심돈, 화성행궁, 둘레 집들의 지붕까지 오를 수 있습니다. 성벽 끝에서 계속 밀면 밖으로 뛰어내립니다.
  - 성벽에서 안팎으로 약 36m와 시설 둘레를 다닙니다. 찻길과 물, 열기구가 내리는 곳에는 들어가지 않습니다. 길을 막고 서 있으면 사람들이 멈춰서 기다립니다.
- 날씨: `맑음`, `흐림`, `비`, `눈`, `무지개`, `안개`를 고를 수 있습니다. 비가 오면 길과 광장이 젖어 성벽의 불빛이 비치고 연못에 동그라미가 일며, 눈이 오면 성벽 위와 누각의 지붕, 팔달산의 숲에 쌓입니다. 찻길은 치워서 젖어 있고, 연못은 얼지 않습니다. 안개가 끼면 성벽과 팔달산이 안개 위로 솟습니다. 무지개는 방화수류정과 용연 위로 걸리는 오후로 시각을 옮겨 보여 줍니다.
- 화풍: `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 밤에는 성벽을 따라 조명이 켜집니다. '성곽 조명'에서 은은하게, 물결, 미디어아트를 고릅니다.
- 플라잉수원 열기구가 창룡문 밖에서 오르내립니다. '열기구 타기'를 누르면 바구니에서 내려다보고, '멈추기'를 누르면 그 높이에 머뭅니다.
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. 성벽 위에 올라설 수 있고 건물은 막힙니다.
- 주소 끝에 `?t=20&play=0&v=화홍문`처럼 붙이면 그 시각과 시점으로 열립니다. `&show=미디어아트`로 조명 연출을, 성벽을 따라가는 시점에서는 `&s=봉돈`으로 출발할 곳을 고릅니다. `&st=수채화`는 화풍, `&wx=비`는 날씨, `&ch=1`은 고양이가 된 채로, `&ch=2`는 고양이의 눈으로 엽니다. `lang=en`은 영어로 엽니다. 다른 이름은 영어로 볼 때도 한국어로 적습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 성곽과 시설, 시가지, 나무는 재질이 같은 것끼리 `batch.js`로 묶어 그리고, 차는 `cars.js`, 걷는 사람은 `people.js`를 씁니다. 고양이의 움직임은 `character/`, 겉모습은 `hero/`에 있고, 이 페이지에서 다닐 곳과 부딪힐 것은 `web/src/solid.js`에서 정합니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `suwon_hwaseong.html`이 갱신됩니다. 이때 `suwon_hwaseong.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

공개 수치
- 성곽: 둘레 약 5.74km, 성벽 높이 4~6m
- 팔달문, 장안문: 정면 5칸·측면 2칸, 중층 우진각지붕, 다포. 안쪽 홍예 높이 19척, 너비 18척(장안문 18척 2촌), 바깥 홍예 너비 16척(장안문 16척 2촌). 옹성은 벽돌이고 높이 약 5m, 오성지 5개
- 적대: 길이 47척, 성 밖으로 29척
- 창룡문, 화서문: 정면 3칸·측면 2칸, 단층 팔작지붕, 이익공. 창룡문 홍예는 안 16×14척, 밖 15×12척. 화서문 옹성은 안쪽 높이 2.62m, 바깥쪽 3.65m, 두께 3.25m
- 화홍문: 수문 7개, 너비 8척·높이 7척 8촌, 문루 정면 3칸·측면 2칸, 팔작지붕
- 남수문: 수문 9개, 길이 29.4m·너비 5.9m·높이 9.3m
- 서북공심돈: 치 높이 15척, 벽돌벽 18척, 아래 너비 23척에서 위 21척으로 좁아짐, 전체 약 13m
- 동북공심돈: 높이 17척 5촌, 둘레 122척
- 봉돈: 화두 5개, 성 밖으로 18척
- 방화수류정: 기단 1.23m, 돌기둥 1.55m, 마루 높이 2.60m
- 서장대: 아래층 정면·측면 3칸, 위층 1칸, 모임지붕. 연무대(동장대): 정면 5칸, 팔작지붕
- 팔달산 높이 128m

지도와 표고 자료
- 성벽의 노선, 시설과 건물의 자리, 길, 물길, 공원: OpenStreetMap
- 땅의 높낮이: Copernicus GLO-30 표고(격자 30m). 건물과 나무 꼭대기가 섞여 있어 평지는 주변의 낮은 곳을 따르게 하고 팔달산은 나무 키만큼 낮췄습니다.

사진에서 잰 값
- 장안문: 돌로 쌓은 부분의 윗너비 약 33m·높이 약 7.4m, 처마 너비 29.3m(위층 27.2m), 용마루 높이 18.6m·길이 14.4m. 팔달문은 같은 모형에 홍예만 바꿨습니다.

추정
- 1척 = 0.31m
- 여장과 총안의 크기, 성벽 윗길의 너비, 문 옆 날개벽, 계단의 자리, 홍살과 문짝의 무늬
- 치, 포루(砲樓), 포루(舖樓), 각루의 크기와 높이. 종류별로 한 모형을 쓰고 자리와 방향만 맞췄습니다.
- 화성행궁은 지도 외곽선에 맞춘 단순한 한옥입니다. 지붕 종류와 창호, 높이는 추정이고 신풍루만 조금 자세합니다.
- 용연의 물 높이와 섬, 버들과 소나무가 놓인 자리, 팔달산 숲의 경계(높이로 정함)
- 시가지 건물의 높이 일부와 겉모습. 지도에 건물이 없는 자리는 약 4,000채를 채워 넣었습니다.
- 깃발의 간격과 색(동 파랑, 서 하양, 남 빨강, 북 검정), 성곽 조명의 위치와 연출, 차와 사람의 수
- 플라잉수원의 자리, 크기, 오르내리는 빠르기와 겉그림
- 고양이는 돌아다니며 보기 위해 넣은 것으로, 어깨 높이 약 25cm의 흔한 삼색 고양이입니다.

단순하게 만든 것
- 잡상, 취두, 문짝의 짐승 얼굴은 형태만 살렸습니다. 단청 문양은 실제 문양의 배치를 따라 새로 그린 것입니다.
- 현판 글씨는 글꼴로 새긴 것이며 실제 필적이 아닙니다.
- 땅 자료가 30m 격자라서 성벽 안쪽 비탈과 계단 언저리는 실제보다 둥글거나 뾰족합니다.

## 다시 만들기

    SIGN_FONT=NotoSerifCJKkr-Bold.otf python hwaseong.py

`bpy==4.5.18`, `numpy`, `pillow`가 있는 Python 3.11이면 됩니다. 모델 파일과 미리 그려 보는 그림, 웹페이지가 쓰는 `web/src/data/`를 함께 만듭니다. `ONLY=glb`를 붙이면 `.glb`와 웹 자료만 만듭니다.
땅과 노선은 `land.py`, 원본 표고와 지도를 `data/hwaseong.npz`로 줄이는 일은 `prepare_data.py`가 합니다.

## 자료와 라이선스

- 성곽, 시설, 건물, 길, 물: © OpenStreetMap 기여자, ODbL 1.0, 2026-12-25 자료 (https://www.openstreetmap.org/copyright). `data/hwaseong.npz`와 `web/src/data/`의 해당 부분도 ODbL 1.0을 따릅니다.
- 표고: Copernicus DEM GLO-30, 타일 N37_00_E126_00과 N37_00_E127_00, 해상도 약 30m, 관측 2010~2015년(TanDEM-X), 2026년 12월에 받음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
  - 라이선스: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- 현판 글씨: Noto Serif CJK KR Bold (SIL Open Font License 1.1). 글꼴 파일은 저장소에 없고 그림으로만 들어 있습니다.

## 참고 자료

- https://encykorea.aks.ac.kr 의 E0070929, E0048647, E0059710, E0064657, E0021826, E0064941 항목
- https://ko.wikipedia.org/wiki/수원_화성 , https://ko.wikipedia.org/wiki/방화수류정
- 수원시 화성 안내 (suwon.go.kr, sw-visitsuwon-01-01-01.jsp), 경기일보 기사 20240212580065, 20230821580120
- 비율과 겉모습을 견준 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "수원 화성 동북각루 Dongbukgaknu", "수원 화성 동북각루 Dongbukgaknu 2", "수원 화성 동북각루 Dongbukgaknu 3", "수원 화성 동북각루 Dongbukgaknu 4", "Jangangmun 20240929 001", "Jangangmun 20240929 005", "Janganmun seen from Bukseojeokdae - 2008-11-23", "수원 화성 장안문 배면 (Suwon Janganmun)", "수원화성 팔달문", "수원 화성 화홍문", "Hwaseomun and Seobuk Gongsimdon - 2008-11-23", "수원 화성 화서문 Hwaseong Fortress Hwaseomun", "화서문 (5)", "Changnyongmun - Suwon Hwaseong Fortress (2016) - img 01", "Changryongmun West Side - 2008-11-23", "Dongbukgongsimdon", "Dongbukgongsimdon2", "Bongdon from the Wall - 2008-11-23", "Bongdon North Side - 2008-11-23", "Bongdon from Dongichi - 2008-11-23", "Seojangdae 20081002", "Seojangdae", "수원 화성 동장대 연무대", "수원 화성 동장대 Suwon Hwaseong Dongjangdae", "수원 화성 팔달산 Hwaseong Fortress Paldalsan", "수원 화성 동북포루 Hwaseong Fortress Sunset", "수원 화성 동북포루 Dongbukporu Night", "수원화성 동편 일대 야경", "BukdongJeokdae", "화성행궁 팔달산에서 (2)", "Hwaseong Fortress, Suwon, Gyeonggi-do, Republic of Korea (2)", "봄이 온 수원 화성"
