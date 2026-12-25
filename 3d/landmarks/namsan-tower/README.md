# N서울타워(남산타워) 3D 모델

<p><img src="preview_day.jpg" width="32%" alt="남산타워 낮"> <img src="preview_night.jpg" width="32%" alt="남산타워 밤"></p>

실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델을 쓰지 않고 `tower.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| `namsan_tower.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `namsan_tower.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `namsan_tower.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `namsan_tower.blend` | Blender 4.5 이상에서 편집 (주변 산, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 전망대, 저층부 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases/tag/v1.1)에서 내려받거나 `tower.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 타워와 광장만 들어 있습니다. 산과 나무는 `.blend`에만 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. '전망대에서'는 제자리에서 둘러보는 시점이라 이동 키가 듣지 않습니다.
- 시각 막대, 시점 5개, 밤 조명 색 6개는 화면 아래에서 고릅니다.
- 주소 끝에 `?t=21&play=0&v=전망대 앞`처럼 붙이면 그 시각과 시점으로 열립니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `namsan_tower.html`이 갱신됩니다. 이때 `namsan_tower.glb`가 없으면 Releases에서 자동으로 받습니다.
- 도심, 한강, 산줄기는 분위기를 위해 만든 것으로 실제 서울 지형과 다릅니다.

## 치수의 근거

- 공개 수치: 전체 236.7m, 탑신 135.7m, 안테나 101m
- 사진에서 잰 값: 전망대 지름(약 31m), 탑신 지름, 층 높이, 안테나 색 구간, 원형 작업대 위치
- 추정: 맨 아래 플라자 건물은 참고 사진이 적어 단순하게 만들었습니다.

## 다시 만들기

    python tower.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다.

## 참고 자료

- https://structurae.net/en/structures/n-seoul-tower
- https://www.skyscrapercenter.com/building/id/9617
- https://www.great-towers.com/tower/n-seoul-tower
- 비율 측정에 쓴 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "N Seoul Tower from far", "Seoul Tower (4394893276)", "Namsan Tower, Seoul - Namsan2299", "N Seoul Tower (13952097192)", "Seoul tower - panoramio - yamarhythm"
