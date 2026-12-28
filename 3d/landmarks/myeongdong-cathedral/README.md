# 명동성당 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="명동성당 낮"> <img src="preview_night.jpg" width="49%" alt="명동성당 밤"></p>

실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 `myeongdong_cathedral.py`로 만들었습니다. 1898년에 지은 벽돌 성당의 바깥과 안을 걸어 볼 수 있습니다. 낮에는 색유리를 지난 햇빛이 바닥과 기둥을 물들이며 시각을 따라 옮겨 가고, 밤에는 안의 등불로 색유리가 바깥에서 빛납니다.

겉과 속은 2025년 무렵의 모습입니다. 저작권 때문에 색유리와 성상, 그림, 문의 부조 등은 실제와 다르게 새로 디자인했습니다. 아래의 [실제와 다른 곳](#실제와-다른-곳)에 모두 적었습니다.

<p><img src="preview_inside.jpg" width="49%" alt="성당 안"> <img src="preview_glass.jpg" width="49%" alt="밤에 빛나는 색유리"></p>
<p><img src="preview_organ.jpg" width="49%" alt="파이프오르간과 성가대석"> <img src="preview_altar.jpg" width="49%" alt="제단"></p>
<p><img src="preview_cut.jpg" width="49%" alt="단면 보기"> <img src="preview_xmas.jpg" width="49%" alt="성탄 밤"></p>

| 파일 | 용도 |
|---|---|
| `myeongdong_cathedral.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `myeongdong_cathedral.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `myeongdong_cathedral.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `myeongdong_cathedral.blend` | Blender 4.5 이상에서 편집 (Releases) |
| `myeongdong_cathedral.py` | 모델을 만드는 스크립트 |
| `outside.py`, `inside.py` | 성당의 바깥과 안 |
| `yard.py` | 앞마당, 들머리 계단, 성모동산, 둘레의 벽돌 건물, 구유 |
| `gothic.py`, `kit.py` | 뾰족아치, 창살, 볼트, 버팀벽을 만드는 도구와 재질의 무늬 |
| `glass.py` | 색유리의 도안 |
| `light.py` | 성당 안의 간접광을 미리 셈하는 스크립트 |
| `pack.py` | 화면이 읽는 `web/src/scene.bin.gz`를 만드는 스크립트 |
| `prepare_data.py` | 지도 자료를 `web/src/`의 `city.json`, `site.json`, `site.png`로 줄이는 스크립트 |
| `preview_*.jpg` | 미리보기 (상호작용 화면에서 찍음) |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `myeongdong_cathedral.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 성당의 바깥과 안, 앞마당과 계단, 성모동산, 사도회관, 문화관이 들어 있습니다. 사람과 비둘기, 자동차, 나무, 그 밖의 건물, 남산은 화면에만 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다.
- 걸어 보기: 들머리 계단을 올라 앞마당을 지나, 열린 정문으로 성당 안까지 끊김 없이 걸어 들어갑니다.
- 시점 9개: 전체, 앞마당, 들머리 계단, 성당 안, 색유리 빛, 제단, 파이프오르간, 종탑, 하늘에서
- 색유리 빛: 시각 막대를 움직이면 바닥과 기둥에 어린 빛깔도 해를 따라 옮겨 갑니다. 오전에는 왼쪽 벽, 오후에는 오른쪽 벽의 창으로 듭니다.
- 종 울리기: 종탑의 종 셋이 흔들리며 울립니다. 삼종 시각인 6시, 12시, 18시에는 저절로 울립니다. 소리는 녹음이 아니라 화면에서 만들어 냅니다.
- 짓는 과정: 터 닦기부터 벽돌 벽, 갈비뼈 볼트, 지붕, 종탑, 색유리 순서로 성당이 올라옵니다. 몇 단계로 줄인 것이고 실제 공사 순서를 그대로 옮긴 것은 아닙니다.
- 단면 보기: 가운데를 세로로 잘라 볼트와 2층 띠, 종탑의 속을 봅니다.
- 성탄 밤: 눈 내린 마당에 등 장식과 구유를 놓습니다.
- 계절 4개를 고를 수 있습니다.
- 화풍: `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=16.2&play=0&v=성당 안&s=가을`처럼 붙이면 그 시각, 시점, 계절로 열립니다. `&x=1`을 붙이면 성탄 장식을 켭니다. `st=유화`처럼 화풍도 정할 수 있습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 길, 건물, 사람, 나무, 자동차, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `myeongdong_cathedral.html`이 갱신됩니다.

## 치수의 근거

### 공개 수치
- 길이 68.25m, 너비 29.02m, 건물 높이 23.43m, 종탑 높이 46.70m(십자가 제외)
- 1892년 8월 5일에 정초식, 1898년 5월 29일에 축성식을 했습니다. 사적으로 지정된 날은 1977년 11월 22일입니다.
- 설계는 코스트 신부가 했고, 1896년에 세상을 떠난 뒤 푸아넬 신부가 이어받아 마쳤습니다.
- 라틴 십자 평면에 신랑과 두 측랑, 다발 기둥, 갈비뼈 볼트, 2층 띠(트리포리움), 높은 창. 붉은 벽돌과 회색 벽돌을 스무 가지쯤의 모양으로 구워 썼습니다.
- 파이프오르간: 1985년에 놓은 독일제, 35스톱, 파이프 2,577개
- 종탑의 종: 지금의 종은 2001년부터 쓰고 있습니다. 삼종은 6시, 12시, 18시입니다.
- 사도회관은 1890년에 주교관으로 지었고, 2018년부터 역사관으로 씁니다.

### 지도에서 가져온 값
- 성당의 자리와 방향(정문이 북에서 서쪽으로 약 30도), 둘레의 건물과 길: OpenStreetMap
- 언덕과 남산의 높이: Copernicus DEM. 자료의 눈이 30m라 앞마당의 단과 계단은 따로 다듬었습니다.

### 추정
- 기둥 사이 5.25m, 신랑의 너비 8.5m, 신랑 천장의 높이 약 18.5m(바닥에서 17.6m), 측랑 천장 9.5m. 전체 치수에 맞춰 나눴습니다.
- 창과 문, 버팀벽, 몰딩의 크기, 벽돌 띠의 자리, 종탑의 층 나눔
- 벽돌 한 장은 세로 줄 높이 7.2cm쯤으로 두었습니다.
- 들머리 계단의 단 수와 높이, 성모동산과 벤치, 화단, 등의 자리
- 종 셋의 크기와 소리의 높이
- 의자의 수, 설교대와 고해소의 자리, 오르간 파이프의 수(앞에 보이는 것만 만들었습니다)

### 실제와 다른 곳
- 저작권 때문에 실제와 다르게 새로 디자인했습니다. 저작권이 남아 있거나 확실하지 않은 것은 옮기지 않고, 자리와 크기만 맞췄습니다.
  - 색유리창: 1898년의 것을 1980년대에 고쳐 끼운 것으로, 되살린 부분의 권리를 확인하지 못했습니다. 여기에는 되풀이하는 무늬와 둥근 메달, 단순한 인물을 새로 그렸습니다. 실제 창의 성서 장면이 아닙니다.
  - 정문의 청동문(최의순 작가): 포도 덩굴, 십자가, 밀 이삭을 넣은 새 문으로 바꿨습니다.
  - 제대 뒤의 열네 사도 그림(장발 작가): 색 옷을 입은 단순한 인물 열넷을 새로 그렸습니다. 특정한 사람을 가리키지 않습니다.
  - 십자가의 길 14처: 숫자 없는 단순한 십자가 돌판으로 바꿨습니다.
  - 성모상(성모동산과 제대), 십자고상: 베일을 쓴 단순한 모습의 상과 장식 없는 십자가로 새로 만들었습니다.
  - 오르간의 겉모양, 성탄 구유와 등 장식도 새로 디자인했습니다.
- 마당과 현관에 있는 인물상과 부조는 지은이의 권리를 확인하지 못해 넣지 않았습니다.
- 지하 성역은 순교자의 유해를 모신 곳이라 만들지 않았습니다.
- 사람은 모두 지어낸 것이고, 성직자나 실제 인물은 없습니다.
- 2026년에 오르간과 성가대석을 걷어 내기로 했다는 소식이 있었습니다. 이 모델은 그 전의 모습입니다.
- 둘레의 가게 이름과 상표, 광고는 넣지 않았습니다. 거리의 건물은 지도의 윤곽과 높이만 따르고 겉모습은 지어냈습니다. 문화관과 옆 건물의 창과 지붕도 단순하게 두었습니다.
- 제단 뒤의 낮은 방과 종탑의 계단은 안을 만들지 않았습니다.

## 다시 만들기

    python myeongdong_cathedral.py
    ONLY=outside EXPORT=0 OUT=폴더 SHOT="-40,-30,2,5,0,18,50" python myeongdong_cathedral.py   # 그림만 빠르게 확인
    BAKE=1 python myeongdong_cathedral.py                                                     # 성당 안을 고쳤을 때 간접광까지 다시 셈하기
    python prepare_data.py 지도폴더 표고.tif                                     # 지도 자료를 새로 받았을 때만

`bpy==4.5.18`과 `numpy`, `Pillow`가 있는 Python 3.11이면 다른 환경에서도 됩니다. `myeongdong_cathedral.py`는 화면이 읽는 `web/src/scene.bin.gz`, `glass.jpg`, `nav.json`(걸어 다닐 바닥과 벽)도 함께 적습니다. 표지석의 글자는 Noto Sans CJK 글꼴(SIL Open Font License 1.1)의 윤곽으로 만듭니다.

## 참고 자료

- https://encykorea.aks.ac.kr/Article/E0018240 , https://ko.wikipedia.org/wiki/명동성당 (연혁, 치수, 짜임새)
- https://www.catholictimes.org/201104120002678 , https://www.catholictimes.org/201803050251516 (벽돌, 색유리, 사도회관)
- https://mediahub.seoul.go.kr/archives/2017500 , https://mediahub.seoul.go.kr/archives/2016872 , https://mediahub.seoul.go.kr/archives/1504452 (둘레와 들머리)
- https://encykorea.aks.ac.kr/Article/E0043912 (색유리를 고친 일)
- 지도 자료 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 길, 건물, 공원의 윤곽을 단순하게 줄여 `web/src/city.json`, `web/src/site.json`과 `myeongdong_cathedral.html`에 담았습니다. 이 자료는 같은 라이선스를 따릅니다.
- 땅 높이: Copernicus DEM GLO-30 (https://doi.org/10.5270/ESA-c5d3d65). produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30, and no endorsement by them is implied.
- 성당과 작품에 대한 권리는 각 권리자에게 있습니다. 이 모델은 공개된 자료를 보고 새로 만든 것입니다.
