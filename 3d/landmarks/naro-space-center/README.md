# 나로우주센터와 누리호 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="한낮에 떠오르는 누리호"> <img src="preview_night.jpg" width="49%" alt="새벽에 떠오르는 누리호"></p>

전남 고흥 외나로도의 나로우주센터와 누리호(KSLV-II)를 실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 파이썬 스크립트로 만들었습니다. 상호작용 화면에서는 로켓이 조립동을 나와 위성을 내보낼 때까지를 실제 비행 순서대로 봅니다.

<p><img src="preview_transport.jpg" width="49%" alt="바닷가 길로 옮기는 누리호"> <img src="preview_erect.jpg" width="49%" alt="발사대에서 세우는 누리호"></p>
<p><img src="preview_cutaway.jpg" width="49%" alt="연료와 산화제가 보이는 단면"> <img src="preview_control.jpg" width="49%" alt="발사 직전의 통제실"></p>
<p><img src="preview_fairing.jpg" width="49%" alt="우주에서 떨어져 나가는 페어링"> <img src="preview_orbit.jpg" width="49%" alt="밤의 지구 위에서 위성 분리"></p>
<p><img src="preview_hall.jpg" width="49%" alt="조립동 안에 눕혀 둔 누리호의 단들"> <img src="preview_museum.jpg" width="49%" alt="나로호 모형이 선 공원과 우주과학관"></p>

| 파일 | 용도 |
|---|---|
| [`naro_space_center.html`](https://suyeongpark.github.io/assets/naro-space-center/page.html) | 상호작용 화면. 저장소에는 없고 `web/`에서 짓습니다. 링크를 다른 이름으로 저장해 더블클릭하면 인터넷 없이 열립니다 |
| `naro_space_center.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `naro_space_center.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `naro_space_center.blend` | Blender 4.5 이상에서 편집 (Releases) |
| `preview_*.jpg` | 미리보기. 모두 상호작용 화면에서 찍었습니다 |
| `naro_space_center.py` | 전체를 만들어 파일로 내보내는 스크립트 |
| `rocket.py`, `pad.py`, `center.py`, `kit.py` | 누리호, 발사대, 센터의 건물과 땅, 도형 도구 |
| `prepare_data.py` | 표고와 지도 원자료를 `web/src/site.bin.gz` 하나로 줄이는 스크립트 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `naro_space_center.py`를 실행해 만듭니다.

모델 파일에는 누리호, 발사대, 이송 차량, 건물과 조립동 안의 장비, 우주과학관과 앞 공원, 발사장 둘레의 땅과 길이 들어 있습니다. 단과 페어링, 위성, 기립 장치, 엄빌리컬 팔이 따로 나뉘어 있어 움직일 수 있습니다. 숲, 사람, 자동차, 불꽃, 연기, 하늘과 지구는 상호작용 화면에만 있습니다.

## 상호작용 화면

- 단계 단추 10개(이송, 기립, 주입, 점화, 이륙, 1단 분리, 페어링, 2단 분리, 목표 궤도, 위성)와 진행 막대로 원하는 때로 갑니다. 막대를 뒤로 돌리면 연기와 불꽃도 되돌아갑니다. 스페이스로 멈추고 다시 봅니다.
- 이륙과 분리 장면은 실제 빠르기이고 그 사이는 빠르게 흐릅니다. 지금의 빠르기는 왼쪽 위에 나옵니다. 소리는 없습니다.
- 회차: 3차(2023년 5월 25일 저녁), 4차(2025년 11월 27일 새벽), 5차(2026년 10월 7일 한낮). 고르면 해의 자리, 계절, 분리 시각, 싣는 위성이 바뀝니다.
- 시점 11개: 중계, 전체, 발사대, 엔진 아래, 타워 위, 조립동 안, 통제실, 바다에서, 우주과학관 앞, 로켓 따라가기, 로켓에서 아래로. '중계'는 단계에 맞춰 카메라가 저절로 바뀝니다. '전체'는 이륙할 때 로켓을 따라 고개를 들었다가 돌아옵니다.
- '단면'을 켜면 로켓의 카메라 쪽 절반이 잘려 탱크와 엔진이 보입니다. 채우고 태우는 만큼 연료(노랑)와 산화제(파랑)의 높이가 바뀝니다.
- 드래그: 돌려보기, 휠: 확대·축소. `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 시점 단추를 누르면 원래대로 돌아갑니다. '중계'와 '로켓에서 아래로'에서는 드래그로 둘러보기만 됩니다.
- 시각 막대로 발사 시각과 상관없이 낮과 밤을 바꿀 수 있습니다.
- 화풍: `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?m=4차&T=-10&v=발사대&play=0`처럼 붙이면 그 회차와 시각, 시점으로 열립니다. `T`는 발사 시각에서 잰 초, `t`는 하루의 시각, `cut=1`은 단면입니다. `st=유화`처럼 화풍도 정할 수 있습니다. `lang=en`은 영어로 엽니다. 다른 이름은 영어로 볼 때도 한국어로 적습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동, 나무, 사람, 자동차, 새처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `naro_space_center.html`이 갱신됩니다. 이때 `naro_space_center.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수와 시각의 근거

발표된 값

- 누리호: 길이 47.2m, 1단 지름 3.5m, 2단과 3단 지름 2.6m, 무게 약 200t, 1단 75톤급 엔진 4기, 2단 75톤급 1기, 3단 7톤급 1기. 1단의 길이는 자료마다 21.6m와 23.1m로 다릅니다.
- 발사대: 엄빌리컬 타워 48m, 냉각수 초당 1.8t, 1단 추력이 300t에 이르면 고정 장치가 풀림
- 화염유도로: 폭 8.5m, 불꽃이 부딪히는 각 30도(개념 설계 논문의 값이라 완공된 것과 다를 수 있습니다)

| | 3차 | 4차 | 5차 |
|---|---|---|---|
| 발사 | 2023-05-25 18:24 | 2025-11-27 01:13 | 2026-10-07 12:25 |
| 1단 분리 | 125초 | 122.3초, 65.7km | 121초, 약 67km |
| 페어링 분리 | 234초 | 230.2초, 211.1km | 233초 |
| 2단 분리 | 272초 | 263.1초, 263km | 268초 |
| 목표 궤도 | 550km | 741.2초, 600.5km | 약 745초, 575.4km |
| 첫 위성 분리 | 783초 | 790.9초, 601.3km | 약 810초 |

- 4차의 이송(전전날 09:00 출발, 10:42 도착), 기립(13:36), 기립 장치 철수(00:11), 큐브위성 12기의 분리(813.6~914.4초)

지도와 표고에서 가져온 것

- 해안선, 길, 건물의 평면, 발사장의 테두리, 제1발사대와 제2발사대, 낙뢰 방지탑의 자리: OpenStreetMap
- 땅의 높낮이: Copernicus DEM(격자 30m). 나무 높이가 섞여 있어 다듬었습니다.

추정한 것

- 분리 시각 사이의 고도, 거리, 빠르기, 기울기. 발표된 점을 부드럽게 이은 값입니다. 3차와 5차의 고도 일부, 3차의 3단 정지 시각, 5차 위성의 분리 간격 일부도 추정입니다.
- 3차와 5차의 이송과 기립 시각(4차와 같은 차례로 두었습니다), 추진제를 넣기 시작하는 시각
- 이송하는 길. 실제는 1.8km로 알려졌고 화면에서는 지도의 길을 이은 약 1.4km입니다.
- 엔진 배관, 탱크 안쪽 모양, 단 사이의 구조, 겉의 작은 부품. 공개된 사진을 보고 단순하게 만들었습니다.

## 단순하게 만들거나 실제와 다른 것

나로우주센터는 보안 시설이라 공개된 자료로 알려진 것만 넣었습니다.

- 조립동, 통제동, 시험동의 높이와 겉모습, 문과 창, 실내의 배치는 만든 것입니다. 통제실 화면의 글과 그래프도 만든 것입니다.
- 추적 레이더와 안테나는 정확한 자리를 확인하지 못해 통제동 옆 빈터에 대표로 몇 기만 두었습니다. 실제 자리가 아닙니다.
- 발사대의 탱크와 배관, 감시 설비, 투광등의 수와 자리는 단순하게 만들었습니다.
- 위성은 모양을 단순하게 만들었고 5차의 위성은 모두 같은 모양입니다. 5차는 실은 위성 15기 가운데 12기만 보입니다. 3차와 5차에서 분리가 확인되지 않은 위성도 함께 나가는 것으로 두었습니다.
- 로켓에는 태극기와 '누리', '대한민국' 글자만 넣고 기관의 로고는 넣지 않았습니다.
- 조립동 안의 비계, 작업대, 공구함, 계측함, 바닥 표시와 단을 늘어놓은 순서는 만든 것입니다.
- 우주과학관은 공개된 사진에서 본 특징(휘어진 유리 본관, 가운데의 높은 유리 탑, 은빛 돔 영상관, 붉은 보행로와 잔디 공원)을 살려 단순하게 만들었습니다. 높이, 창의 수, 탑의 그림, 둥근 광장, 화단과 안내판의 자리는 어림했습니다. 과학로켓 모형 세 기와 접시 안테나 두 기는 종류를 보여 주려고 둔 것이고 자리는 실제와 다릅니다.
- 나로호 실물 모형은 높이 33.5m만 자료의 값이고 굵기와 이음매는 사진을 보고 맞췄습니다. 기관의 표지는 뺐습니다.
- 앞마당의 사람과 물건, 배와 자동차, 구름과 지구의 밤 불빛은 분위기를 위해 만든 것입니다. 발사 때 과학관 앞에 모인 구경꾼도 연출입니다.

## 다시 만들기

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11에서 20초쯤 걸립니다.

```bash
python naro_space_center.py            # glb, usdz, blend를 이 폴더에 만듭니다
cd web && npm install && npm run build
```

지도와 표고를 새로 받을 때만 `python prepare_data.py <원자료 폴더>`를 실행합니다. 받을 파일은 스크립트 맨 위에 적혀 있습니다.

## 자료와 라이선스

- 지도: © OpenStreetMap 기여자(ODbL) (https://www.openstreetmap.org/copyright), 2026년 12월에 Overpass API로 받음. `web/src/site.bin.gz`의 지도 자료도 ODbL 1.0으로 제공합니다.
- 표고: Copernicus DEM GLO-30, 타일 N34_00_E127_00, 해상도 약 30m, 관측 2010~2015년(TanDEM-X), 2026년 12월에 받아 자르고 다듬음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- 먼 땅의 해안선과 도시: Natural Earth (공유 저작물) https://www.naturalearthdata.com
- 글자: Blender에 들어 있는 Inter와 Noto Sans CJK 글꼴의 윤곽 (SIL Open Font License 1.1)
- 비행 시각과 고도, 준비 과정(사실만 참고): [뉴시스](https://www.newsis.com/view/NISX20251127_0003418622), [경향신문](https://www.khan.co.kr/article/202511251358001), [파이낸셜뉴스](https://www.fnnews.com/news/202511270004276466), [머니투데이](https://www.mt.co.kr/article/2026091515432410246), [YTN](https://www.ytn.co.kr/_ln/0105_202610080047538337), [위키백과 누리호](https://ko.wikipedia.org/wiki/누리호)
- 화염유도로: Conceptual Design of KSLV-II Launch Complex Flame Deflector, 한국추진공학회지 18권 6호, 2014 (https://koreascience.kr/article/JAKO201405557791465.page)
- 우주과학관과 나로호 모형의 모습(보기만 함): [정책브리핑](https://www.korea.kr/news/reporterView.do?newsId=148915636), 위키미디어 공용의 'Naro space science museum (2012)'과 'KSLV-1 Naro Replica'
- 사진은 모양을 확인하는 데만 보았고 모델이나 텍스처에 쓰지 않았습니다.
