# 해인사 장경판전 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="장경판전 낮"> <img src="preview_night.jpg" width="49%" alt="장경판전 밤"></p>

팔만대장경판을 두는 합천 해인사 장경판전을 실제 크기(1 단위 = 1m)로 만든 모델입니다. 수다라장, 법보전, 동·서사간전 네 채를 안쪽의 판가와 경판까지 만들고, 담과 보안문, 대적광전과 석탑, 가야산 숲을 둘렀습니다. 외부 3D 모델, 텍스처, 사진을 쓰지 않고 `panjeon.py`로 만들었습니다. 기와, 나뭇결, 회벽, 돌, 단청 무늬도 스크립트가 그립니다.

<p><img src="preview_inside.jpg" width="49%" alt="오후 해가 드는 판가 사이"> <img src="preview_lattice.jpg" width="49%" alt="수다라장 앞벽의 살창"></p>

| 파일 | 용도 |
|---|---|
| `janggyeong_panjeon.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `janggyeong_panjeon.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `janggyeong_panjeon.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `janggyeong_panjeon.blend` | Blender 4.5 이상에서 편집 (땅, 숲, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 전경 낮과 밤, 판가 사이, 살창 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `panjeon.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 판전과 절의 전각, 담, 축대가 들어 있습니다. 땅과 나무는 `.blend`와 화면에만 있습니다. 원점은 두 판전 사이 마당의 가운데이고, x는 건물의 긴 쪽(남남동), y는 앞에서 뒤(동북동), 마당 바닥이 z=0입니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. 벽과 판가는 막혀 있고, 가운데 문으로 판전 안에 들어가 통로를 걸을 수 있습니다.
- 시점 8개: 판전 전경, 보안문, 안마당, 판가 사이, 경판 한 장, 바람길, 앞마당, 하늘에서
- **살창의 빛**: '판가 사이'에서 시각 막대를 움직이면 살 무늬가 흙바닥과 판가 위로 옮겨 갑니다. 해의 자리는 해인사의 위도와 건물의 방향, 계절별 날짜(4월 25일, 7월 20일, 10월 28일, 12월 22일)로 계산합니다.
- **바람길**: 판전을 잘라, 앞벽의 큰 아래 창으로 든 바람이 판가를 돌아 뒷벽의 큰 위 창으로 나가는 길을 보여 줍니다. 흐름은 설명을 위한 그림이고 계산한 값이 아닙니다.
- **경판 한 장**과 **찍어 보기**: 좌우가 뒤집힌 글자판에 종이를 대고 넘기면 바르게 읽힙니다. 새긴 글은 반야심경(현장 옮김, 260자)입니다. 글씨는 글꼴이고 줄 나눔도 새로 짠 것이라 **실제 경판의 모습이 아닙니다.** 판가에 꽂힌 경판에는 글자를 새기지 않았습니다.
- **걷기**: 돌계단에서 보안문, 수다라장, 안마당, 법보전까지 눈높이로 걷습니다.
- 계절 4개: 새잎, 짙은 숲, 단풍, 눈
- 화풍: `유화`, `인상파`, `수채화`, `연필 스케치`, `수묵화`, `청록산수`, `목판화`, `애니`, `카툰`, `그림책`, `픽셀`, `실사`, `옛 사진`, `미니어처`, `설계도`를 고르면 화면을 그 화풍으로 다시 칠합니다. `원래대로`를 누르면 돌아옵니다.
- 주소 끝에 `?t=15&play=0&v=판가 사이&s=겨울`처럼 붙이면 그 시각, 시점, 계절로 열립니다. `st=유화`처럼 화풍도 정할 수 있습니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `janggyeong_panjeon.html`이 갱신됩니다. 이때 `janggyeong_panjeon.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

공개 수치
- 수다라장과 법보전: 정면 15칸, 측면 2칸, 우진각지붕. 동·서사간전: 정면 2칸, 측면 1칸, 맞배지붕. 네 채의 기둥은 모두 108개
- 두 판전의 바닥은 60.44 × 8.73m로 했습니다. 신문 기사(1997)의 값은 수다라장 60.54 × 8.98m, 법보전 60.65 × 8.74m로 조금 다릅니다.
- 살창의 살: 너비 35mm, 깊이 65mm, 사이 68mm. 창틀 80 × 120mm
- 살창 크기(너비 × 높이, m). 논문 그림의 비율을 평균 면적(수다라장 1.485㎡, 법보전 1.723㎡)으로 환산했습니다.

  | | 앞벽 위 | 앞벽 아래 | 뒷벽 위 | 뒷벽 아래 |
  |---|---|---|---|---|
  | 수다라장 | 1.19 × 0.46 | 2.14 × 1.00 | 2.12 × 0.87 | 1.18 × 1.19 |
  | 법보전 | 1.14 × 0.42 | 2.27 × 0.96 | 2.19 × 1.07 | 2.01 × 0.94 |

- 판가 5단, 경판 약 70 × 24cm(두께 2.6~3.9cm), 양 끝의 마구리와 귀퉁이 금속판
- 건물의 자리, 크기, 방향, 길: OpenStreetMap 외곽선
- 땅의 큰 모양과 가야산 봉우리: Copernicus DEM (격자 30m)

도면과 사진에서 잰 값
- 도리와 대들보의 높이, 처마 끝의 높이와 깊이, 지붕의 높이, 판가 다섯 단의 높이(논문의 단면도)
- 종 모양의 수다라장 문, 현판과 주련의 자리, 토담과 축대, 돌계단의 단 수, 대적광전 앞 석탑·석등·당간의 모양

추정
- 기둥의 굵기와 배흘림, 문짝, 판가의 부재 굵기, 경판의 빛깔과 꽂힌 모습, 안쪽 칸막이
- 사간전의 높이와 살창 크기, 안쪽 판가
- 단의 높이: 판전 마당을 0으로 두고 대적광전 마당 -5.6m, 앞마당 -9.4m, 구광루 앞 -13.4m. 표고 자료는 나무 높이가 섞인 표면이라 숲에서 5m를 낮췄습니다.
- 밤 조명은 모두 꾸민 것입니다. 안쪽의 등과 법보전 촛불도 마찬가지입니다.
- 나무의 자리와 종류

단순하게 만든 것
- 대적광전과 구광루는 단청과 공포를 줄인 모형이고, 나머지 전각은 지도 외곽선에 맞춘 벽과 지붕입니다. 높이, 지붕 종류, 창호는 추정입니다.
- 법보전 불상은 자리만 보이는 간단한 모양입니다. 단청은 실제 문양이 아니라 새로 그린 것입니다.
- 뒤쪽 담과 수미정상탑은 사진을 보고 어림했습니다. 법보전 바로 뒤에 지도에만 있는 건물 하나(약 21 × 5m)는 사진에서 확인하지 못해 뺐습니다.
- 판전의 안쪽은 공개된 사진과 도면만 보고 만들었습니다. 칸마다 다른 판가의 배치는 옮기지 못하고 같은 모양을 되풀이했습니다.

현판과 주련의 글은 사진에서 읽은 그대로이지만 글씨는 글꼴이라 실제 필적과 다릅니다.

## 다시 만들기

    SIGN_FONT=NotoSerifCJKkr-Bold.otf python panjeon.py

`bpy==4.5.18`, `numpy`, `pillow`가 있는 Python 3.11이면 됩니다. 글꼴은 [Noto CJK](https://github.com/notofonts/noto-cjk)에서 받습니다. `PREVIEW=none`이면 `.glb`와 화면 자료만, `PREVIEW=day python panjeon.py /tmp`처럼 쓰면 그 장면만 작게 그립니다.

- `kit.py` 기와·공포·단청·나무를 만드는 도구([불국사](../bulguksa/) 스크립트에서 가져와 고침), `halls.py` 수다라장과 법보전, `panjeon.py` 사간전, 담, 앞쪽 전각, 땅과 숲
- `data/haeinsa.npz`는 표고와 지도에서 필요한 값만 줄인 파일입니다. 원본을 다시 받을 때만 `prepare_data.py`를 씁니다.

## 자료와 라이선스

- 지도: © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자, ODbL 1.0. `data/haeinsa.npz`의 건물과 길, `web/src/data/`의 `halls.json`과 `yard.png`가 여기서 나왔습니다.
- 표고: Copernicus DEM GLO-30, 타일 N35_00_E128_00. https://copernicus-dem-30m.s3.amazonaws.com
  - produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
  - The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- 현판과 경판의 글씨: Noto Serif CJK KR Bold, © Adobe, SIL Open Font License 1.1. 글꼴 파일은 넣지 않고 그림으로만 썼습니다.
- 치수
  - 이수민, "장경각의 일조환경 평가에 관한 연구" (2012), https://koreascience.kr/article/JAKO201215734998437.pdf : 단면도, 살창의 살, 건물의 방향
  - 허남건·이명성·양성진, "해인사 장경판전 환기창 형태에 따른 환기 성능에 대한 수치해석 연구" (2007), https://koreascience.kr/article/CFKO200721140049556.pdf : 살창의 비율과 면적
  - https://encykorea.aks.ac.kr/Article/E0062725 , https://ko.wikipedia.org/wiki/해인사_장경판전 , https://en.wikipedia.org/wiki/Haeinsa  , https://www.imaeil.com/page/view/1997010814422786246 (매일신문)
- 모양을 확인한 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "20170812.해인사 장경판전 Haeinsa Janggyeong Panjeon .01~05", "Haeinsa Temple 01~15", "Daejeokgwangjeon 01~06", "Haeinsa Courtyard", "합천 해인사 장경판전", "TripitakaKoreana1915"
