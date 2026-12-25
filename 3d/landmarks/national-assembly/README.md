# 국회의사당 본관 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="국회의사당 낮"> <img src="preview_night.jpg" width="49%" alt="국회의사당 밤"></p>

실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 `assembly.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| `national_assembly.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `national_assembly.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `national_assembly.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `national_assembly.blend` | Blender 4.5 이상에서 편집 (주변 나무, 강, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 낮, 밤, 돔, 기둥 아래 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases/tag/v1.1)에서 내려받거나 `assembly.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 본관, 기단, 앞마당(잔디, 분수, 해태, 깃대, 가로등)만 들어 있습니다. 나무와 주변 건물, 한강은 `.blend`와 화면에만 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다.
- 시각 막대, 시점 6개, 계절 3개(벚꽃, 여름, 가을), 밤 조명 색 6개는 화면 아래에서 고릅니다. '실제'는 야경 사진과 비슷한 흰 조명이고, 나머지 색은 상상으로 넣은 것입니다.
- 주소 끝에 `?t=21&play=0&v=돔 가까이&s=가을&c=파랑`처럼 붙이면 그 시각, 시점, 계절, 조명으로 열립니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `national_assembly.html`이 갱신됩니다. 이때 `national_assembly.glb`가 없으면 Releases에서 자동으로 받습니다.
- 해는 건물의 실제 방향(정면이 남동쪽)에 맞춰 움직입니다. 경내 건물, 벚꽃길, 한강, 여의도 고층 건물은 실제 방향에 맞춰 두었지만 모양은 단순한 덩어리이고, 한강의 윤곽과 다리는 어림한 것이며, 나머지 시가지와 산줄기는 분위기를 위해 만든 것입니다.

## 치수의 근거

### 공개 수치
- 본체 길이 122m, 폭 81m
- 돔 밑지름 64m
- 팔각 기둥 24개, 높이 32.5m, 앞과 뒤 8개씩, 양옆 4개씩. 모서리 기둥은 앞뒤 줄에 넣어 셉니다.

### 사진, 위성 사진, 지도에서 잰 값
- 지붕 154 x 114m, 기둥 간격 19.7m, 기단 164 x 123m. 122 x 81m는 기둥 안쪽 외벽의 크기로 보아야 사진의 비율, 기둥 높이 32.5m와 맞습니다.
- 돔: 창이 있는 흰 받침의 지름을 64m로 보면 구리 돔은 약 58m, 높이는 약 17m입니다. 사진 세 장(정면 두 장, 북동쪽 한 장)은 이 비율과 맞지만, 비스듬히 찍힌 위성 사진에서는 구리 돔 자체가 63~65m로 재어져 서로 어긋납니다. 사진 쪽을 따랐습니다.
- 돔의 굵은 이음 12줄(30도 간격), 처마의 층 구성과 돌판 3줄, 기단 위 창 6줄, 정면 좌우 창 20칸씩, 금빛 격자와 유리문의 높이
- 옥상의 채광정 2곳과 옥탑 4곳의 위치, 앞 계단 폭, 분수와 해태의 위치, 경내 건물의 위치
- 앞줄과 뒷줄 기둥: 사진에서 차이를 확인하지 못해 24개를 같은 모양으로 만들었습니다.

### 추정
- 기단 높이 5m, 전체 높이(돔 꼭대기 약 69m, 피뢰침 약 72m), 처마 두께 6.4m, 기둥 굵기(폭 2.9~3.8m), 깃대 높이 30m
- 돔 받침의 창 48개(보이는 간격으로 계산), 뒷면과 옆면의 창 칸 수(46칸, 30칸), 계단의 단 수, 돌 이음의 크기
- 뒤쪽 출입구 지붕, 옆 계단, 옥상 설비는 위성 사진에서 자리만 확인하고 모양은 짐작했습니다.
- 해태상, 분수의 '평화와 번영의 상', 계단 옆 '애국애족의 군상'은 사진을 보고 단순하게 빚었습니다. 표정과 옷주름은 실물과 다릅니다.
- 국회기는 무늬 없이 파란 깃발로만 두었습니다.

## 다시 만들기

    python assembly.py
    PREVIEW=day,dome python assembly.py out   # 그림만 빠르게 확인

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11이면 다른 환경에서도 됩니다.

## 참고 자료

- https://ko.wikipedia.org/wiki/대한민국_국회의사당 (본체, 돔 밑지름, 기둥 수, 조각)
- https://theme.archives.go.kr/next/koreaOfRecord/parliamentBldg.do (국가기록원)
- https://www.jjan.kr/articleAmp/20110428394461 , https://encykorea.aks.ac.kr/Article/E0006572 (기둥 높이와 배치, 검색 결과의 발췌로 확인)
- OpenStreetMap(기단 윤곽, 경내 건물과 해태 위치, ODbL)과 Esri World Imagery(지붕과 앞마당 비율). 재는 데만 썼고 데이터와 그림은 들어 있지 않습니다.
- 비율 측정에 쓴 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Korea National Assembly 01", "National Assembly Building of the Republic of Korea", "Korea-Seoul-Yeouido-National Assembly Building-02, 06, 10, 12", "National Assembly Building of South Korea night view", "Seoul-National.Assembly-02", "Fountain in National Assembly Building of South Korea", "Han River and Yeouido"
