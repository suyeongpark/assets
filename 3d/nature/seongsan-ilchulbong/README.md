# 성산일출봉 3D 모델

<p><img src="preview_sunrise.jpg" width="49%" alt="성산일출봉 해돋이"> <img src="preview_day.jpg" width="49%" alt="성산일출봉 낮"></p>

<p><img src="preview_snow.jpg" width="49%" alt="눈 덮인 성산일출봉"> <img src="preview_rainbow.jpg" width="49%" alt="비 갠 일출봉 위의 무지개"></p>

실제 크기(1 단위 = 1m, 높이 과장 없음, 0 = 평균 해수면)로 만든 모델입니다. 외부 3D 모델을 쓰지 않고 공개 표고 자료와 `seongsan.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| [`seongsan_ilchulbong.html`](https://suyeongpark.github.io/assets/seongsan-ilchulbong/page.html) | 상호작용 화면. 저장소에는 없고 `web/`에서 짓습니다. 링크를 다른 이름으로 저장해 더블클릭하면 인터넷 없이 열립니다 |
| `seongsan_ilchulbong.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `seongsan_ilchulbong.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `seongsan_ilchulbong.blend` | Blender 4.5 이상에서 편집 (바다, 마을, 우도, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 상호작용 화면에서 찍은 낮, 해돋이, 밤, 분화구, 바다 쪽 절벽, 눈 오는 날(`preview_snow.jpg`), 비 갠 뒤의 무지개(`preview_rainbow.jpg`) 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases/tag/v1.1)에서 내려받거나 `seongsan.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 일출봉과 바로 옆 물가, 해수면을 나타내는 납작한 판 한 장만 들어 있습니다. 움직이는 바다, 마을, 먼 땅은 `.blend`와 화면에만 있습니다. 파일 크기를 줄이려고 두 파일의 바위, 나무, 덤불은 `.blend`보다 면 수를 줄였습니다.
`.blend`의 나무와 덤불은 지오메트리 노드로 심었고, 원본은 숨긴 `Sources` 묶음에 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다.
- 고른 계절의 해 뜨기 직전에 열립니다. 해와 별은 이곳의 위도·경도와 날짜(4월 5일, 7월 15일, 10월 25일, 1월 12일)로 계산한 실제 방향에 있습니다.
- 시각 막대, 시점 8개, 계절 4개, 물때(썰물·밀물), 오징어 배는 화면 아래에서 고릅니다. '해돋이' 시점은 계절마다 해가 봉우리 곁에서 뜨도록 자리를 바꿉니다.
- 날씨: `맑음`, `흐림`, `비`, `눈`, `무지개`, `안개`를 고를 수 있습니다. 눈을 고르면 계절도 겨울로 바뀌어 유채꽃이 지고, 날씨를 바꾸면 돌아옵니다. 눈은 분화구와 풀밭에 쌓이고 물결이 닿는 바위와 모래에는 쌓이지 않습니다. `무지개`를 고르면 무지개가 함께 보이는 자리와 시각으로 옮깁니다. `명장면`은 늘 맑은 새벽이며, 나오면 쓰던 날씨도 되살아납니다.
- 갈매기 모드: 버튼을 누르면 괭이갈매기가 되어 지금 보는 화면에서 날기 시작합니다. `나가기`나 `Esc`를 누르면 원래 화면으로 돌아갑니다.
  - `W` 날갯짓, `A` `D` 방향, `S` 제자리 날기, `Space` 오르기, `Q` 내려가기, `Shift`를 함께 누르면 빠르게. `V`는 갈매기의 눈으로 보기, 드래그는 둘러보기입니다.
  - `Q`를 누르고 있으면 가까운 땅이나 바위, 지붕, 물에 내려앉습니다. 앉아서 `W`를 누르면 땅에서는 걷고 물에서는 헤엄칩니다. `Space`를 누르면 다시 날아오릅니다. 떠 있을 때 배가 다가오면 스스로 날아오릅니다.
  - 켜져 있는 동안 조작판은 시각과 화풍만 남기고 접힙니다. `더 보기`를 누르면 다 펴집니다. 조작 안내는 움직이기 시작해 몇 초 뒤에 사라지고, `H`나 `?`로 다시 볼 수 있습니다.
  - 휴대폰에서는 조이스틱과 둥근 단추가 나옵니다.
- 화풍: `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 명장면: 조작판 왼쪽 위의 `명장면`을 누르면 해가 막 떠오른 일출봉 앞바다로 옮겨 가, 그 한 장면에 맞추어 손으로 다듬은 유화가 됩니다. 어떤 계절과 물때에서 눌러도 봄 새벽의 썰물이고, 그림이 된 동안에는 물결과 배, 시간과 회전이 멈춥니다. 단추를 다시 누르거나 화면을 끌거나 휠을 돌리거나 `Esc`나 이동 키를 누르면, 또 다른 시점, 화풍, 시각, 계절, 물때, 오징어 배, 갈매기를 고르면 보통 화면으로 돌아오고 앞에 쓰던 화풍과 시각, 계절, 물때도 되살아납니다. 값은 `web/src/scenes.js`에 있고, 뜻은 [화풍 문서](../../../docs/implementations/style.md#명장면)에 있습니다.
- 주소 끝에 `?t=6.3&play=0&v=광치기 해변`처럼 붙이면 그 시각과 시점으로 열립니다. `s`(계절), `tide`(물때), `squid=0`(오징어 배 끄기), `wx=눈`(날씨), `st=수묵화`(화풍)도 쓸 수 있습니다. `?v=명장면`으로 열면 처음부터 그림입니다. `ch=1`을 붙이면 갈매기가 된 채로, `ch=2`면 갈매기의 눈으로 열립니다. `lang=en`은 영어로 엽니다. 다른 이름은 영어로 볼 때도 한국어로 적습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 탐방객은 공용 [`people.js`](../../shared/people.js)로 그리고, 화면 밖이거나 등을 돌렸거나 능선 너머에 가린 땅과 풀은 `web/src/cull.js`가 미리 빼서 그리는 양을 줄입니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `seongsan_ilchulbong.html`이 갱신됩니다.

## 치수의 근거

공개 수치

- 높이 해발 182m, 둘레 2,927m, 면적 453,030m², 분화구 최대 폭 450m(동서 450 × 남북 350m), 깊이 89m (한국민족문화대백과)
- 분화구 바닥 해발 약 90m, 바깥으로 최대 45° 기운 응회암층 (위키백과). 모델의 층은 약 30°로 기울였습니다.
- 능선 지름은 자료에 따라 약 450m와 약 600m로 갈립니다. 모델은 표고 자료와 사진을 따랐습니다.
- 괭이갈매기: 몸길이 약 46cm, 날개를 편 너비 126~128cm. 모델은 몸길이 약 47cm, 날개 너비 약 1.2m입니다. 일출봉 바로 남쪽의 섭지코지 바닷가에서 2024년 2월 16일에 많이 보았다는 기록이 있습니다(Birds Korea). 일출봉에서 직접 본 기록은 찾지 못했습니다.

자료와 사진에서 잰 값

- 땅의 큰 모양: Copernicus GLO-30 표고(격자 30m). 우도, 섭지코지, 오름, 한라산 쪽 먼 땅도 같은 자료입니다.
- 해안선, 산책로, 도로, 물, 방파제, 건물 자리: OpenStreetMap
- 능선의 높낮이와 절벽 윤곽: 30m 격자로는 능선이 뭉개지므로 사진 다섯 장의 하늘선에 맞춰 20개 지점을 다듬었습니다. 정상은 모델에서 약 181m입니다.
- 전망대에서 보이는 바위 봉우리 26개의 자리: 전망대 사진의 화소 위치

추정

- 나머지 바위 봉우리 39개의 자리와 모든 봉우리의 세부 모양. '아흔아홉 봉우리'는 전해 오는 말이고 확인된 목록이나 도면은 찾지 못해 모두 65개만 세웠습니다.
- 등경돌의 높이(9.5m)와 자리, 산책로 옆 바위 8개. 초관바위, 곰바위, 조개바위는 자리를 확인하지 못해 이름을 붙이지 않았습니다.
- 절벽의 골, 층의 무늬, 해식동굴, 물가 너덜의 크기와 자리. 북쪽과 동쪽 물가는 표고 자료와 맞추려고 OpenStreetMap 선보다 15~25m 바다 쪽으로 옮겼습니다.
- 계단의 단 수(공개 수치를 찾지 못해 한 단 약 17cm로 나눔), 난간, 전망대의 모양
- 광치기 해변 너럭바위의 갈라진 자리, 켜의 높이, 웅덩이(사진의 모양을 본떠 만든 것이고 실제 배치가 아님), 썰물·밀물의 높이(-0.75m, +0.85m)
- 유채꽃밭과 억새의 자리, 나무와 덤불, 분화구 안의 풀숲(약 2만 포기)과 붉은 마른 풀밭, 전망대 아래의 해송, 건물의 층수와 색, 건물 자료가 없는 곳을 채운 상자 건물 1,868동, 가로등의 자리와 기둥, 창의 불빛, 배, 오징어 배, 사람, 바다의 흰 물결은 분위기를 위해 만든 것입니다.
- 갈매기가 되었을 때의 빠르기와 날갯짓, 걷고 헤엄치는 모습(사진과 설명을 보고 어림한 것), 배를 보고 날아오르는 거리

## 다시 만들기

    python seongsan.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다(인터넷 불필요). `terrain.py`는 땅의 높이, `mesher.py`는 표면 만들기를 맡습니다. `web/src/scene.bin.gz`도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다.

`data/seongsan.npz`는 내려받은 원자료를 줄인 것입니다. 원자료부터 다시 만들려면 `python make_data.py <원자료 폴더>`를 실행합니다.

## 자료와 라이선스

- 표고: Copernicus DEM GLO-30, 타일 N33_00_E126_00, 해상도 약 30m, 관측 2010~2015년(TanDEM-X), 2026년 12월에 받음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
  - 라이선스: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- 해안선, 길, 건물, 땅 이용: © OpenStreetMap 기여자, ODbL 1.0, 2026-12-25 자료 (https://www.openstreetmap.org/copyright). `data/seongsan.npz`의 해당 부분도 ODbL 1.0을 따릅니다.
- 별: Yale Bright Star Catalogue

## 참고 자료

- 한국민족문화대백과, 제주 성산일출봉: https://encykorea.aks.ac.kr/Article/E0047331
- https://ko.wikipedia.org/wiki/성산일출봉
- https://en.wikipedia.org/wiki/Seongsan_Ilchulbong
- 섭지코지 바닷가의 괭이갈매기: Birds Korea Blog, 2024년 2월 20일, https://www.birdskoreablog.org/?p=28525
- 괭이갈매기의 몸길이와 날개 너비: https://en.wikipedia.org/wiki/Black-tailed_gull
- 모양을 재고 견준 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Seongsan Ilchulbong from the air", "Seongsan Ilchulbong cliff facing the sea", "Seongsan Ilchulbong from the ocean", "성산 일출봉 천연보호구역 (촬영 문화재청) (4)", "Jeju Island 20141127 25", "Jeju Island (53854291811)", "Seongsan Ilchulbong, Jeju Island", "The Volcanic crater of Seongsan Ilchulbong", "제주 성산일출봉 7", "Seongsan Ilchulbong 03", "Dülmen, Buldern, Rapsfeld -- 2026 -- 1042"(유채꽃 모양)
