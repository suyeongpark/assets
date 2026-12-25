# 동대문디자인플라자(DDP) 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="DDP 낮"> <img src="preview_night.jpg" width="49%" alt="DDP 밤, 외벽 영상"></p>

실제 크기(1 단위 = 1m)로 만든 모델입니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 `ddp.py`로 만들었습니다.

| 파일 | 용도 |
|---|---|
| `ddp.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `ddp.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `ddp.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `ddp.blend` | Blender 4.5 이상에서 편집 (둘레의 도로, 건물, 나무, 조명, 카메라 포함) (Releases) |
| `shape.py` | 외피의 모양과 패널 나눔 계산 |
| `data.json` | 둘레의 건물과 도로 자료 (OpenStreetMap에서 `make_data.py`로 뽑음) |
| `preview_*.jpg` | 낮, 밤, 캔틸레버, 장미정원 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `ddp.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 DDP와 동대문역사문화공원만 들어 있습니다. 둘레의 도로와 건물은 `.blend`와 `ddp.html`에 있습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생.
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 떠 있는 건물 밑, 다리 아래, 잔디언덕 위로도 지나갈 수 있습니다.
- 시각 막대, 시점 8개, 외벽 영상 7가지(은은하게, 물결, 빛의 비, 오로라, 피는 꽃, 흐르는 선, 조각보)와 색 6가지는 화면 아래에서 고릅니다. 낮에 외벽 영상을 고르면 저녁 8시 반으로 넘어갑니다.
- '은은하게'는 영상 없이 외벽을 비추는 등과 타공 패널에서 새어 나오는 빛만 켭니다.
- LED 장미 25,550송이는 저녁에 켜지고 둘레 잔디와 성벽에 빛이 번집니다. 가까운 꽃만 꽃잎과 잎까지 그립니다.
- 주소 끝에 `?t=20.5&play=0&v=장미정원`처럼 붙이면 그 시각과 시점으로 열립니다. `p`(영상 0~6), `c`(색 이름)도 쓸 수 있습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `ddp.html`이 갱신됩니다. 이때 `ddp.glb`가 없으면 Releases에서 자동으로 받습니다.
- 둘레 건물의 윤곽, 도로, 청계천은 OpenStreetMap 자료입니다. 자료에 높이가 없는 건물의 높이와 창문, 전광판, 간판, 먼 시가지와 산은 분위기를 위해 만든 것이고 실제 상호나 광고는 넣지 않았습니다.

## 치수의 근거

공개 수치

- 외장 패널 45,133장(약 1만 4천 장은 평평하고 약 3만 1천 장은 굽은 패널), 외피 넓이 33,228m²
- 길이 280m, 너비 188m, 높이 29m. 높이를 34m로 적은 자료도 있어 시공사가 밝힌 29m를 따랐습니다.
- 대지 62,692m², 건축면적 25,104m², 연면적 86,574m²
- 떠 있는 부분의 뼈대는 메가트러스이고 지상 14m 높이에서 약 35m를 내밉니다. 어울림광장은 지하 2층 높이입니다.
- 한양도성 성곽 265m가 발굴되어 142m를 되살렸고, 이간수문(홍예 2칸)과 치성 한 곳, 야구장 조명탑 2기와 성화대를 보존했습니다.
- 디자인둘레길 533m, 개관 2014년 3월 21일

공개된 평면·단면·입면도와 사진에서 잰 값

- 지붕 윤곽, 땅에 닿는 세 덩이(뮤지엄, 아트홀, 디자인랩)의 자리, 지붕 녹지와 잔디언덕의 모양
- 지붕과 밑면의 높이, 광장 깊이 8m, 미래로 다리의 자리, 조명탑의 자리와 높이 44m

추정

- 외벽의 기울기와 모서리가 둥근 정도, 굴곡의 세부
- 패널 한 칸의 크기(1.42 × 1.18m)와 나눔, 타공 패널의 자리. 실제 패널 도면을 옮긴 것이 아니라 같은 느낌으로 계산한 것입니다.
- 노출콘크리트 난간벽의 높이, 성벽과 이간수문의 세부 치수, 유구전시장의 돌, 공원 건물의 높이
- 땅은 평평하다고 보았습니다. 실제 터는 조금씩 기울어 있습니다.
- 나무, 가로등, 사람과 차의 수, 장미를 심은 자리

## 지금과 다른 점

- LED 장미정원은 광복 70년을 뜻하는 25,550송이(70년 × 365일)로 알려졌던 모습입니다. 2019년 4월 30일로 운영을 마친다는 안내가 있었고, 2022년 말에는 2,023송이를 다시 켠 행사가 있었습니다. 그 뒤로 늘 있는 시설인지는 확인하지 못했습니다. 지금 가면 없을 수 있습니다.
- 외벽 영상은 '서울라이트 DDP' 같은 행사 기간에만 볼 수 있습니다. 이 페이지의 무늬는 모두 새로 만든 것이고 실제 작품을 옮기지 않았습니다.

## 다시 만들기

    python ddp.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11에서 2분쯤 걸립니다. `python ddp.py --fast`는 성긴 외피로 `ddp.glb`만 만듭니다. `web/src/site.json`(땅 높이, 나무와 등의 자리)도 함께 만들어지므로 그 뒤에 `web/`을 다시 빌드합니다. 둘레 자료를 새로 받으려면 먼저 `python make_data.py`를 실행합니다.

## 자료와 라이선스

- 건물, 도로, 공원 자료: © OpenStreetMap 기여자, ODbL 1.0 (https://www.openstreetmap.org/copyright). `data.json`도 같은 조건을 따릅니다.
- https://ko.wikipedia.org/wiki/동대문디자인플라자
- 평면·단면·입면도와 사진: https://www.archdaily.com/489604
- 구조와 크기: https://www.worldconstructionnetwork.com (Dongdaemun Design Plaza), https://news.samsungcnt.com/en/?p=50202
- 성곽과 이간수문: https://news.seoul.go.kr/culture/archives/38568 , https://news.seoul.go.kr/citybuild/archives/200861
- 장미정원과 서울라이트: https://mediahub.seoul.go.kr/archives/2006525 , https://mediahub.seoul.go.kr/archives/2015462 , https://www.creatrip.com/en/blog/4853
- 비율과 분위기를 견주는 데 쓴 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "20240601 144028 Dongdaemun Design Plaza, Seoul 08", "Dongdaemun Design Plaza grass", "Dongdaemun Design Plaza at night, Seoul, Korea", "Electronic Flowers at Dongdaemun Design Plaza", "DDP - Garden of withe roses", "Igansumun Gate"
