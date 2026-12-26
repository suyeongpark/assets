# 보성 녹차밭 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="보성 녹차밭 낮"> <img src="preview_night.jpg" width="49%" alt="빛축제를 꾸민 보성 녹차밭의 겨울밤"></p>

전남 보성의 차밭 대한다원 일대를 실제 크기(1 단위 = 1m, 높이 과장 없음)로 만든 모델입니다. 공개 표고 자료와 지도로 땅과 밭과 길을 놓고, 등고선을 따라 굽은 차나무 이랑 약 2,400줄을 `boseong_tea.py`로 심었습니다. 외부 3D 모델, 텍스처, 사진은 쓰지 않았고 찻잎과 나무껍질 무늬도 스크립트가 그립니다.

<p><img src="preview_shoot.jpg" width="49%" alt="이랑 위에 돋은 새순"> <img src="preview_mist.jpg" width="49%" alt="골짜기를 채운 새벽 물안개"></p>

| 파일 | 용도 |
|---|---|
| `boseong_tea.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `boseong_tea.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `boseong_tea.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `boseong_tea.blend` | Blender 4.5 이상에서 편집 (둘레의 산, 바다, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 전경 낮과 밤, 새순, 새벽 물안개 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `boseong_tea.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 동서 900m, 남북 800m의 차밭과 시설, 가까운 나무가 들어 있습니다. `.usdz`의 이랑은 용량을 줄이려고 더 성기게 만들었습니다. `.blend`에는 약 640m 안쪽의 숲까지 있고, 그보다 먼 숲은 화면에서만 심습니다. 원점은 북위 34.7165도, 동경 127.0795도이고 x는 동쪽, y는 북쪽, z=0은 해발 250m입니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. 건물과 나무줄기는 막혀 있고, 전망대와 찻집 마루에는 올라설 수 있습니다.
- 시점 8개: 차밭 전경, 굽이치는 이랑, 중앙전망대, 차밭전망대, 바다전망대, 삼나무 길, 새순 가까이, 찻집 뜰
- 계절 4개: 봄 연둣빛 새순, 여름 짙은 초록, 가을 흰 차꽃과 단풍, 겨울 눈 덮인 이랑. 해의 자리는 이곳의 위도·경도와 날짜(4월 28일, 7월 20일, 10월 25일, 1월 10일)로 계산합니다.
- **물안개**: 새벽 3시쯤부터 골짜기에 안개가 차오르고, 해가 오르면 비탈을 타고 떠올라 9시 전에 걷힙니다.
- **한 잔**: 새순, 따기, 덖기, 비비기와 말리기, 우리기까지 50초쯤에 보여 줍니다. 실제 공정을 줄인 그림입니다.
- **걷기**: 삼나무 길에서 광장, 중앙계단, 중앙전망대를 지나 이랑 사이로 눈높이로 걷습니다.
- **빛축제**: 겨울밤 이랑을 따라 전구가 켜집니다. 보성의 겨울 빛축제를 본떴지만, 이 밭의 전구 배치와 빛깔은 **꾸민 것**입니다.
- 주소 끝에 `?t=7&play=0&v=바다전망대&s=가을`처럼 붙이면 그 시각, 시점, 계절로 열립니다. `w=걷기`처럼 보기도 고를 수 있습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동, 길을 걷는 사람처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 찻잎 따는 사람은 이 모델의 것을 씁니다. 모델 파일에는 길을 가로지르는 이랑이 서른 곳쯤 있는데, 화면에서는 길 폭만큼 끊어 그립니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `boseong_tea.html`이 갱신됩니다. 이때 `boseong_tea.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

공개 자료에서 가져온 것
- 땅의 큰 모양, 둘레의 산, 득량만 건너의 땅: Copernicus DEM (격자 30m)
- 차밭의 바깥선(가운데 밭 약 9.3만㎡), 길과 계단의 자리, 주차장, 큰 건물의 자리와 바깥선, 도로: OpenStreetMap
- 산 이름과 높이(지도): 오선봉 365m, 활성산 466.1m, 몽중산 407m
- 전망대 셋, 삼나무 길, 광장, 중앙계단, 연못, 통나무집, 팔각정, 대나무숲이 있다는 것과 서로의 순서: 현장 안내도 사진
- 다원의 내력(현장 안내판 사진): 1939년 개원, 170여만 평 가운데 약 50여만 평이 차밭, 차나무 약 580만 그루, 관상수와 방풍림 약 300만 그루. 모델은 그 가운데 관람로 둘레만 다룹니다.

사진과 견주어 정한 것 (잰 값이 아님)
- 이랑이 등고선을 따라 휘는 모습, 밭을 가로지르는 얕은 골 다섯, 밭 가운데의 나무와 무덤 자리
- 전망대의 엇갈린 난간, 계단의 나무 테두리, 초록 안내판의 모양

추정
- 이랑의 간격 1.95m(둘레의 다른 밭은 2.7m), 폭 약 1.5m, 높이 약 0.8m, 줄 하나하나의 자리
- 표고 자료는 나무 꼭대기까지 잰 값이라 숲에서 9m를 낮췄습니다. 30m 격자에 없는 잔 굴곡도 만든 것입니다.
- 나무 사이로 비치는 햇살의 자리, 물안개의 높이와 짙기
- 길의 너비, 전망대와 찻집·매표소·통나무집·정자·매장의 크기와 모양, 둘레 마을의 집 자리
- 나무 하나하나의 자리와 종류, 바위, 등불, 의자. 바다전망대 앞의 나무는 바다가 보이게 비웠습니다.
- 찻집 이름 '차 한 잔의 뜰', 마루의 가마솥과 멍석, 사람과 자동차, 새, 밤 조명은 꾸민 것입니다.

만들지 않은 것: 안내도에 있는 폭포, 벚꽃길의 정확한 구간, 녹차박물관 등 큰 건물의 실제 겉모습(지도 바깥선에 맞춘 벽과 창만 있음)

## 다시 만들기

    python boseong_tea.py

`bpy==4.5.18`, `numpy`, `pillow`가 있는 Python 3.11이면 됩니다(인터넷 불필요). `ONLY=glb`를 앞에 붙이면 `.glb`와 화면 자료만 만듭니다. `web/src/data/`도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다.

- `terrain.py` 땅, 길, 이랑의 자리, `kit.py` 찻잎 무늬와 나무와 사람, `boseong_tea.py` 시설과 나무 심기, 내보내기
- `data/boseong.npz`는 표고와 지도에서 필요한 값만 줄인 파일입니다. 원본을 다시 받을 때만 `make_data.py <원본 폴더>`를 씁니다.

## 자료와 라이선스

- 차밭, 길, 건물, 도로, 땅 이용: © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자, ODbL 1.0, 2026-12-25 자료. `data/boseong.npz`의 해당 부분과 `web/src/data/`의 `scene.bin.gz`, `near.png`, `lawn.png`, `mid.png`도 ODbL 1.0을 따릅니다.
- 표고: Copernicus DEM GLO-30, 타일 N34_00_E126_00과 N34_00_E127_00, 해상도 약 30m, 관측 2010~2015년(TanDEM-X), 2026년 12월에 받음. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
  - 원자료를 잘라 내고 다듬은 것이며, 코페르니쿠스 측이 이 모델을 보증하는 것은 아닙니다.
  - 라이선스: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- 모양을 견준 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "대한다원 차밭 (1)~(20)", "대한다원 차밭 전망대", "대한다원 바다전망대", "대한다원 녹차밭 오르는 길", "대한다원 지도", "대한다원 소개", "Boseong tea field", "Korea-Boseong-Green.tea-02~09"
