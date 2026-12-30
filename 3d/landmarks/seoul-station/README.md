# 서울역 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="서울역 낮"> <img src="preview_night.jpg" width="49%" alt="서울역 밤"></p>

실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 `station.py`로 만들었습니다. 1925년에 지은 옛 역사(문화역서울284)와 지금의 역, 승강장, 서울로7017을 걸어 볼 수 있고, 열차가 전광판의 시각에 맞춰 들어오고 떠납니다.

<p><img src="preview_old.jpg" width="49%" alt="옛 역사 앞"> <img src="preview_hall.jpg" width="49%" alt="옛 역사의 중앙홀"></p>
<p><img src="preview_concourse.jpg" width="49%" alt="맞이방"> <img src="preview_platform.jpg" width="49%" alt="승강장"></p>
<p><img src="preview_seoullo.jpg" width="49%" alt="밤의 서울로7017"> <img src="preview_square.jpg" width="49%" alt="밤의 서울스퀘어"></p>
<p><img src="preview_snow.jpg" width="49%" alt="눈 내리는 밤의 서울로7017"> <img src="preview_rain.jpg" width="49%" alt="비 내리는 밤의 옛 역사 앞"></p>

| 파일 | 용도 |
|---|---|
| [`seoul_station.html`](https://suyeongpark.github.io/assets/seoul-station/page.html) | 상호작용 화면. 저장소에는 없고 `web/`에서 짓습니다. 링크를 다른 이름으로 저장해 더블클릭하면 인터넷 없이 열립니다 |
| `seoul_station.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `seoul_station.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `seoul_station.blend` | Blender 4.5 이상에서 편집 (Releases) |
| `station.py` | 모델을 만드는 스크립트 |
| `old.py` | 옛 역사와 중앙홀 |
| `new.py` | 지금의 역: 지붕, 맞이방, 계단과 에스컬레이터 |
| `yard.py`, `trains.py` | 철길, 승강장, 전차선, 표지판, 그리고 열차 다섯 가지 |
| `sky7017.py`, `plaza.py` | 서울로7017, 그리고 광장, 버스환승센터, 서울스퀘어 |
| `kit.py` | 재질의 무늬와 부재를 만드는 도구 |
| `prepare_data.py` | 지도 자료를 `web/src/plan.json`과 `web/src/city.json`으로 줄이는 스크립트 |
| `preview_*.jpg` | 미리보기 (상호작용 화면에서 찍음) |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `station.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 두 역사와 중앙홀, 맞이방, 승강장, 서 있는 열차, 서울로7017, 광장, 버스환승센터, 서울스퀘어가 들어 있습니다. 사람과 자동차, 나무, 큰길과 다른 건물, 남산은 화면에만 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다.
- 시점 9개: 전체, 옛 역사 앞, 중앙홀, 맞이방, 승강장, 서울로7017, 버스환승센터, 서울스퀘어, 하늘에서
- 걸어 보기: 광장에서 가운데 문으로 옛 역사의 중앙홀에 들어갈 수 있습니다. 새 역사는 앞 계단을 올라 맞이방으로 들어가고, 거기서 계단으로 승강장까지 내려갑니다. 서울로7017은 광장의 나선 계단으로 오르내립니다. 철길에는 내려갈 수 없습니다.
- 고양이 모드: 버튼을 누르면 삼색 고양이가 되어 지금 보는 화면의 가운데쯤에 있는 바닥에 섭니다. 멀리서 보고 있었으면 광장에서 옛 역사의 앞면을 비스듬히 바라보며 시작하고, 앞으로 가면 중앙홀로 들어가는 가운데 문이 나옵니다. 문 앞의 돌턱은 계속 밀면 넘어갑니다. 광장, 새 역사의 계단과 맞이방, 승강장, 서울로7017을 다닐 수 있고, 맞이방이나 승강장을 보고 있었으면 거기서 시작합니다. 옛 역사는 바깥벽 앞에서 계속 밀면 유리 차양과 처마를 넘어 지붕까지 오릅니다. 중앙홀 안의 벽과 새 역사의 유리벽은 타지 않습니다. 찻길과 선로에는 내려가지 않고, 계단 밑의 낮은 틈과 열차가 스치는 승강장 끝에도 들어가지 않습니다. 정면 가운데의 튀어나온 칸은 양옆의 안쪽 모서리를 타지 못하고, 그 칸의 옆벽으로 오르면 난간까지만 갈 수 있습니다. `나가기`나 `Esc`를 누르면 원래 시점으로 돌아갑니다.
  - `W` `A` `S` `D` 걷기, `Shift` 달리기, `Space` 뛰어오르기, `C` 앉기, `V` 고양이의 눈으로 보기, 드래그로 둘러보기. 휴대폰에서는 조이스틱과 버튼이 나옵니다.
- 열차: 시계의 1분이 화면의 2초입니다. 열차는 전광판에 적힌 시각에 떠나고, 떠나기 몇 분 전에 들어옵니다. 시각 막대를 움직이면 열차도 그 시각의 자리로 갑니다. 새벽 1시부터 5시까지는 쉽니다.
- `하루 빨리`를 켜면 하늘과 조명만 빨리 흐르고, 열차는 제 빠르기로 다닙니다.
- 벽 영상 4개(물결, 기차, 꽃, 도시): 밤에 서울스퀘어 벽의 작은 등에 비칩니다.
- 계절 4개와 서울로7017의 조명 색을 고를 수 있습니다.
- 날씨: `맑음`, `흐림`, `비`, `눈`, `무지개`, `안개`를 고를 수 있습니다. 비가 오면 역 광장과 찻길에 불빛이 비치고, 눈을 고르면 계절도 겨울로 바뀌며 옛 역사의 돔과 서울로7017의 화분, 선로에 쌓입니다. 맞이방과 중앙홀, 승강장 지붕 밑에는 내리지 않습니다.
- 화풍: `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=20.5&play=0&v=서울로7017&s=가을&c=보라&m=꽃`처럼 붙이면 그 시각, 시점, 계절, 조명 색, 벽 영상으로 열립니다. `st=유화`처럼 화풍도 정할 수 있습니다. `wx=비`를 붙이면 그 날씨로 열립니다. `ch=1`을 붙이면 고양이가 된 채로, `ch=2`면 고양이의 눈으로 열립니다. `lang=en`은 영어로 엽니다. 다른 이름은 영어로 볼 때도 한국어로 적습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 길, 건물, 사람, 나무, 자동차, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고양이의 움직임은 `character/`, 겉모습은 `hero/`에 있고, 이 페이지에서 다닐 곳과 부딪힐 것은 `web/src/solid.js`에서 정합니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `seoul_station.html`이 갱신됩니다. 이때 `seoul_station.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

### 공개 수치
- 옛 역사: 1925년에 경성역으로 지었고, 2009년부터 2011년까지 옛 모습으로 되살렸습니다. 앞면의 시계는 지름 1.6m입니다.
- 지금의 역: 2003년 11월에 새 역사가 문을 열었고, 2004년 4월 1일에 KTX가 다니기 시작했습니다.
- 서울로7017: 2017년 5월 20일에 열었습니다. 길이 1,024m, 폭 10.3m, 둥근 화분 645개(그 가운데 551개에 둥근 등), 식물 228종 2만 4천여 그루, 가로등 기둥 111개와 등 555개
- 서울스퀘어: 1977년, 23층 91m
- 둘레의 건물 높이: 게이트웨이타워 99m, LG서울역빌딩 97m, 서울시티타워 91m, KDB생명타워 133m, 연세세브란스빌딩 105m, 메트로타워 71m, 대우재단빌딩 72m

### 지도에서 가져온 값
- 역사와 건물의 바닥 모양, 철길과 승강장의 자리, 서울로7017의 길, 큰길과 버스 차로: OpenStreetMap
- 남산과 둘레의 땅 높이: Copernicus DEM

### 추정
- 옛 역사의 벽돌과 돌 띠의 나눔, 창과 지붕창, 돔과 탑의 크기는 공개된 사진을 보고 비율로 맞췄습니다. 중앙홀의 기둥 굵기와 천장 높이도 같습니다.
- 새 역사의 지붕 곡선(약 16~23m), 맞이방 바닥의 높이 5.4m, 위층 11m, 승강장까지의 깊이 9.5m
- 서울로7017의 높이(역 위에서 8.4m, 동쪽 끝에서 땅에 닿음)와 화분의 자리와 크기
- 열차의 길이와 높이는 실제 차량에 가깝게 두었고, 얼굴의 곡면은 눈대중입니다. 객차 수는 승강장 길이에 맞춰 줄인 것이 있습니다.
- 정류장, 택시 승차장, 의자, 매점, 표지판의 자리와 수

### 실제와 다른 곳
- 아래 세 가지는 저작권이 있는 작품이라 옮기지 않고, 자리와 크기만 맞춰 새로 디자인한 것을 두었습니다.
  - 역 광장의 강우규 의사 동상(만든 이는 확인하지 못했습니다): 실제 동상은 폭탄을 쥐고 선 모습입니다. 여기에는 갓을 쓴 어른이 바위에 앉아 지팡이를 짚은 모습을 새로 만들었습니다.
  - 옛 역사 중앙홀의 스테인드글라스(조광호 작가의 작품으로 소개한 자료가 있습니다): 실제 도안은 태극과 강강술래입니다. 여기에는 역에서 뻗는 철길과 네 철의 꽃잎을 새로 짰습니다.
  - 서울스퀘어 벽의 영상(줄리안 오피, 양만기 등의 작품): 여기에는 물결, 기차, 꽃, 도시를 새로 그렸습니다.
- 그 밖의 조형물, 벽화, 안내 캐릭터는 넣지 않았습니다.
- 전광판의 열차 번호, 가는 곳, 시각은 지어낸 것이며 실제 시간표가 아닙니다. 두 시간마다 같은 차례가 되풀이됩니다.
- 회사 이름과 로고, 상표, 광고는 넣지 않았습니다. 열차의 색은 알아볼 수 있을 만큼만 비슷하게 했습니다.
- 옛 역사는 중앙홀만 들어갈 수 있습니다. 귀빈실과 위층 식당은 없습니다. 지하철역과 공항철도 승강장, 역 옆 가게의 안쪽도 없습니다.
- 경의선 승강장과 몇몇 선로는 단순하게 두었습니다. 퇴계로는 서울로7017의 끝이 내려앉도록 가운데 폭을 고르게 했습니다.
- 사람과 자동차의 수와 자리는 지어낸 것입니다.
- 고양이는 돌아다니며 보기 위해 넣은 것으로, 어깨 높이 약 25cm의 흔한 삼색 고양이입니다.

## 다시 만들기

    python station.py
    ONLY=old,plaza EXPORT=0 OUT=폴더 SHOT="131,107,3,90,131,9,35" python station.py   # 그림만 빠르게 확인
    python prepare_data.py osm폴더 표고.tif                                             # 지도 자료를 새로 받았을 때만

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다. `station.py`는 걸어 다닐 바닥과 벽의 자리를 `web/src/nav.json`에 함께 적습니다. `station.py`는 표지판의 글자를 Noto Sans CJK와 Inter 글꼴(SIL Open Font License 1.1)의 윤곽으로 만듭니다.

## 참고 자료

- https://ko.wikipedia.org/wiki/서울역 , https://m.go.seoul.co.kr/news/2011/07/15/20110715014017 (옛 역사와 복원)
- https://mediahub.seoul.go.kr/archives/2015647 , https://mediahub.seoul.go.kr/archives/2018992 , https://mediahub.seoul.go.kr/archives/2004892 (옛 역사, 시계, 광장)
- https://mediahub.seoul.go.kr/archives/1078264 , https://mediahub.seoul.go.kr/archives/1092730 , https://news.seoul.go.kr/citybuild/archives/234555 , https://news.seoul.go.kr/citybuild/archives/234594 (서울로7017의 길이, 화분, 식물, 조명)
- https://mediahub.seoul.go.kr/archives/2010472 , https://weekly.khan.co.kr/article/200911251907151 , https://m.tripinfo.co.kr/info.html?content_type_id=12&content_id=250364 (동상의 모습, 서울스퀘어의 영상 작가, 스테인드글라스의 작가)
- 위키미디어 공용의 서울역, 서울로7017, KTX와 무궁화호 사진: 모양과 비율을 보는 데만 썼고, 사진은 넣지 않았습니다.
- 지도 자료 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 길, 건물, 철길, 공원의 윤곽을 단순하게 줄여 `web/src/plan.json`, `web/src/city.json`, `web/src/roads.json`과 `seoul_station.html`에 담았습니다. 이 자료는 같은 라이선스를 따릅니다.
- 땅 높이: Copernicus DEM GLO-30 (https://doi.org/10.5270/ESA-c5d3d65). produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30, and no endorsement by them is implied.
- 옛 역사와 지금의 역사, 서울로7017, 서울스퀘어, 열차의 디자인에 대한 권리는 각 권리자에게 있습니다. 이 모델은 공개된 자료를 보고 새로 만든 것입니다.
