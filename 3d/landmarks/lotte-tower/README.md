# 롯데월드타워 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="롯데월드타워 낮"> <img src="preview_night.jpg" width="49%" alt="롯데월드타워 밤"></p>

서울 잠실의 롯데월드타워(555m, 123층)를 실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델을 쓰지 않고 `tower.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| `lotte_tower.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `lotte_tower.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `lotte_tower.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `lotte_tower.blend` | Blender 4.5 이상에서 편집 (호수, 길, 도시, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 꼭대기 랜턴, 저층부 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `tower.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 타워, 롯데월드몰, 석촌호수의 섬(매직아일랜드)만 들어 있습니다. 땅, 호수, 도시는 `.blend`에만 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생. '전망대에서' 시점에서는 드래그로 둘러봅니다.
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. '전망대에서' 시점에서는 이동 키가 듣지 않습니다.
- 시각 막대, 시점 8개, 외벽 조명 연출 6개와 색 6개, 불꽃놀이, 새해 카운트다운은 화면 아래에서 고릅니다.
- 새해 카운트다운을 누르면 외벽에 숫자가 뜨고, 0시에 타워 외벽 26개 높이에서 불꽃이 한꺼번에, 나선, 층층이, 두 줄 나선의 순서로 되풀이해 터집니다.
- 주소 끝에 `?t=21&play=0&v=석촌호수`처럼 붙이면 그 시각과 시점으로 열립니다. `p`(연출 0~5), `c`(색 이름), `fw=1`(불꽃놀이), `cd=10`(카운트다운을 몇 초 남기고 시작할지)도 쓸 수 있습니다.
- 차는 송파대로, 올림픽로 등 큰길을 오른쪽 통행으로 달리고 교차로 신호에 섭니다. 신호 주기는 만든 값입니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `lotte_tower.html`이 갱신됩니다. 이때 `lotte_tower.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

공개 수치

- 높이 555m, 지상 123층. 전망대는 117~123층, 117층 바닥 478m, 123층 약 500m
- 꼭대기의 마름모 철골(랜턴)은 107층부터 123층 위까지 약 120m
- 위에서 아래까지 이어지는 세로 틈 두 줄, 굵은 기둥 8개, 5~7층은 가장 낮은 띠 트러스에 매달린 구조. 기둥과 트러스는 유리 안에 있어 만들지 않았습니다.

자료와 사진에서 잰 값

- 평면은 모서리 둘이 갈라지고 둘이 둥근 네모입니다. 크기와 방향은 OpenStreetMap에 층별로 나뉘어 등록된 외곽선에서 쟀습니다. 틈이 있는 대각선은 아래에서 약 93m, 꼭대기에서 약 18m이고, 동쪽에서 남쪽으로 22도 돌아 있습니다.
- 높이에 따라 가늘어지는 정도는 사진의 윤곽에서 재서 맞췄습니다. 120m까지는 거의 그대로이고, 그 위부터 빠르게 좁아집니다.
- 마름모 철골의 칸 수와 주기, 검은 환기창 띠의 높이, 둥글게 튀어나온 전망대, 롯데월드몰 두 건물의 바닥 모양과 유리 지붕 통로의 자리
- 도로, 호수, 한강, 공원, 건물의 자리와 바닥 모양, 등록된 건물 높이, 산의 자리와 높이는 OpenStreetMap 자료입니다.

추정

- 틈의 폭과 깊이, 세로 핀의 폭·깊이와 개수(한쪽 껍질에 40칸), 43m 위의 층고(일정하게 나눔)
- 롯데월드몰의 높이와 외벽 무늬의 세부, 1층 기둥과 차양
- 석촌호수 섬의 건물 모양(자리는 자료, 모양은 사진을 보고 단순하게 함), 호수의 오리와 배
- 등록된 높이가 없는 건물의 높이. 등록된 건물이 드문 주택가에는 골목을 따라 집 약 14,500채를 채웠습니다.
- 외벽 조명의 무늬와 색, 불꽃이 터지는 순서와 모양, 카운트다운 글자. 실제 행사를 그대로 옮긴 것이 아닙니다.

## 다시 만들기

    python tower.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11에서 돌립니다. `PREVIEW=day SCALE=50 SAMPLES=16 EXPORT=0`처럼 환경 변수를 주면 그림 한 장만 빨리 볼 수 있습니다.

주변 도시 자료 `web/src/city.json`은 저장소에 들어 있습니다. OpenStreetMap 원자료를 새로 받았을 때만 `python prepare_data.py <원자료 폴더>`로 다시 만듭니다.

## 자료와 라이선스

- 도로, 건물, 물길, 공원, 산 자료: © OpenStreetMap 기여자, ODbL 1.0 (https://www.openstreetmap.org/copyright). 이를 줄인 `web/src/city.json`도 같은 라이선스를 따릅니다.
- https://en.wikipedia.org/wiki/Lotte_World_Tower
- 구조: https://www.structuremag.org/article/structural-innovations-of-lotte-world-tower/
- 비율 측정에 쓴 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Lotte World Tower 02 (32750054813)", "Lotte World Tower 08 (33523914846)", "Lotte World Tower 09 (33435692451)", "Lotte World Tower 10 (32750046783)", "Lotte World Tower (2)", "Lotte World Tower (3)", "Lotte World Tower 20170505 173622", "Lotte World Tower 20170505 174001", "Lotte World Tower at sunset", "Lotte World Tower Fireworks 01", "Lotte World Tower Fireworks 04", "Lotte World day view 5", "Lotte World day view 10", "Lotte World morning view 9", "Lotte World night view 2"
