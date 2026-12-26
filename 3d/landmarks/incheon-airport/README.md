# 인천국제공항 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="인천국제공항 제2여객터미널 낮"> <img src="preview_night.jpg" width="49%" alt="인천국제공항 제2여객터미널 밤"></p>

인천국제공항을 실제 크기(1 단위 = 1m)로 만든 모델입니다. 제2여객터미널(T2)을 가장 자세히 만들었고, 제1여객터미널(T1), 탑승동, 관제탑, 교통센터, 활주로 4개는 자리와 겉모습을 옮겼습니다. 외부 3D 모델을 쓰지 않고 `airport.py`로 만들었습니다. 출국장과 탑승구 앞을 걸어 다니고, 비행기가 탑승구에서 밀려 나와 유도로를 지나 떠오르는 모습을 따라갈 수 있습니다.

<p><img src="preview_hall.jpg" width="49%" alt="T2 출국장 안"> <img src="preview_gate.jpg" width="49%" alt="탑승구 창밖의 비행기"></p>
<p><img src="preview_takeoff.jpg" width="49%" alt="활주로 옆에서 본 이륙"> <img src="preview_runway.jpg" width="49%" alt="밤 활주로에 내리는 비행기"></p>
<p><img src="preview_all.jpg" width="49%" alt="하늘에서 본 제2여객터미널과 비행장"></p>

| 파일 | 용도 |
|---|---|
| `incheon_airport.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `incheon_airport.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `incheon_airport.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `incheon_airport.blend` | Blender 4.5 이상에서 편집 (Releases) |
| `preview_*.jpg` | 상호작용 화면을 찍은 미리보기 |
| `airport.py` | 전체를 만들고 파일로 내보내는 스크립트 |
| `terminal.py`, `hall.py` | 터미널, 탑승동, 관제탑, 탑승교 / T2 출국장과 탑승구 앞 |
| `aircraft.py` | 비행기 네 기종과 견인차, 급유차, 수하물 수레 같은 지상 장비 |
| `kit.py` | 위 스크립트가 함께 쓰는 도형과 글자 |
| `prepare_data.py`, `data.json` | 지도 원자료를 줄이는 스크립트와 그 결과 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases)에서 내려받거나 `airport.py`를 실행해 만듭니다.

`.glb`에는 T2(출국장 안 포함), T1, 탑승동, 관제탑, 교통센터, 탑승교, 비행기와 지상 장비, 활주로와 유도로, 둘레의 땅과 길, 건물이 들어 있습니다. `.usdz`는 용량을 줄이려고 둘레의 땅과 건물, T1과 탑승동 앞의 비행기와 탑승교를 뺐습니다. 사람, 차, 나무, 불빛, 산, 인천대교는 상호작용 화면에만 있습니다.

공항은 보안 시설입니다. 공개 지도에 있는 바깥 모습과 여객이 다니는 구역만 다뤘습니다. 보안 검색대와 출국 심사는 닫힌 유리문으로만 표시했고, 그 안쪽과 관제 시설의 내부, 직원만 다니는 통로는 만들지 않았습니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 키보드: `W` `A` `S` `D`나 방향키로 이동, `Q`/`E`로 내려가기·올라가기, `Shift`를 함께 누르면 빠르게. 이동을 시작하면 드래그는 제자리에서 둘러보기로 바뀌고, 시점 버튼을 누르면 원래대로 돌아갑니다. 터미널 안에서는 눈높이로 걸어 다니고, 앞 유리벽의 문 여섯 곳으로 안팎을 드나듭니다.
- 시각 막대와 시점 10개는 화면 아래에서 고릅니다. '탑승구에서'와 '계류장'은 비행기가 서 있는 자리를 찾아 보여 줍니다. '활주로 옆'과 '밤 활주로'는 몇 초 안에 비행기가 지나가도록 시계를 맞추고, 지나가는 비행기를 따라 고개를 돌립니다. 멀어지면 다음 비행기로 넘어가고, 드래그하면 멈춥니다.
- '지금 이륙', '지금 착륙', '밀려 나오기'는 가장 가까운 차례의 비행기로 시간을 옮겨 바로 보여 줍니다. '다음 비행기'는 따라가는 비행기를 바꾸고, '기수에서 보기'는 비행기 앞에서 내다봅니다. 비행기의 상태와 속도, 높이는 화면에 글로 나옵니다.
- 비행기들은 22분마다 되풀이되는 시간표를 따릅니다. 내려서 탑승구에 서고, 견인차에 밀려 나와 유도로를 지나 다시 떠오릅니다. 시간표는 비행기끼리 겹치지 않게 맞췄습니다.
- 주소 끝에 `?t=20.5&play=0&v=출국장 안`처럼 붙이면 그 시각과 시점으로 열립니다.
- 소스는 `web/`에 있습니다. 하늘과 빛, 사람, 나무, 자동차, 조작판, 키보드 이동처럼 다른 페이지와 같은 부분은 [`3d/shared/`](../../shared/)에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `incheon_airport.html`이 갱신됩니다. 이때 `incheon_airport.glb`가 없으면 Releases에서 자동으로 받습니다.

## 치수의 근거

공개 수치

- 활주로: 3,750m 세 개(15L/33R, 15R/33L, 16R/34L)와 4,000m 한 개(16L/34R), 폭은 모두 60m
- 관제탑 높이 약 100m (지상 22층), T1의 길이 1,066m
- T2 출국장의 천장 높이 24m, 지붕은 110m를 기둥 없이 건너는 트러스 구조
- 봉황을 본뜬 지붕과 그 위의 태양광 판, 제2교통센터, 탑승동(2008년)
- T2는 2018년 1월에 열었습니다. 4단계 확장은 2024년 11월 29일에 준공식을 하고 12월 3일부터 운영했습니다. 양쪽 날개를 늘이고 그 끝에 전통 정자가 있는 정원을 둔 확장 뒤의 모습으로 만들었습니다.

자료와 사진에서 잰 값

- 활주로, 유도로, 계류장, 터미널의 자리와 바닥 모양, 큰길과 주차장, 물가, 등록된 건물은 OpenStreetMap 자료입니다. T2의 바닥 모양은 좌우가 같게 다듬어 원래 외곽선과 10m 안쪽으로 다릅니다.
- 해안선, 산의 높이, 멀리 보이는 인천대교와 송도는 [인천대교 모델](../incheon-bridge/)의 자료를 옮겨 줄였습니다.
- 지붕의 굽이와 천창의 줄, 나무 모양 기둥, 앞 유리벽의 기울기, 체크인 섬의 띠 간판은 사진을 보고 맞췄습니다.
- 비행기는 같은 크기의 실제 기종과 비율을 맞췄습니다. 쌍발 광동체 길이 75m·날개폭 65m, 4발 75m·80m, 협동체 45m·36m, 화물기 78m·69m입니다.
- 활주로 북쪽 풀밭의 `INCHEON` 글자는 하늘에서 읽도록 적은 실제 공항 이름 표지입니다. 자리와 크기는 항공 사진에서 활주로의 귀퉁이를 맞춰 쟀고(오차 100m 안팎), 글꼴은 일반 고딕체입니다.
- T2 앞마당의 은빛 갈비뼈 지붕 세 덩이는 조형물이 아니라 제2교통센터 건물입니다. 자리와 바닥 모양은 OpenStreetMap, 겉모습은 단순하게 만든 것입니다.

추정

- T2 지붕의 정확한 높이와 두께, 유리창의 칸, 고가도로의 높이와 폭, 땅속으로 들어가는 길의 경사로
- 출국장의 체크인 섬과 기기, 의자, 정원, 안내판의 자리와 개수. 탑승구 앞은 한 구역만 만들었고 창가의 모습은 분위기만 옮겼습니다.
- 탑승구 번호와 주기장의 배치, 탑승교의 모양, 유도로등과 진입등의 개수와 간격. 실제 운항에 쓸 수 있는 자료가 아닙니다.
- 비행기가 뜨고 내리는 시간표와 다니는 길, 속도. 늘 남쪽 바람이 부는 날처럼 한 방향으로만 뜨고 내립니다.
- T1, 탑승동, 화물 터미널의 세부와 등록된 높이가 없는 건물의 높이, 나무의 자리와 종류, 가을 빛깔

실제와 다른 것

이 모델은 CC BY 4.0으로 공개하므로, 저작권이 있는 작품은 옮기지 않았습니다.

- 출국장 천장의 움직이는 조형물: 실제로는 인천국제공항공사가 설치한 「이터널 스카이」(The Eternal Sky, 만든 작가는 확인하지 못함)가 있습니다. 저작권이 있는 작품이라 옮기지 않고, 비슷한 자리와 크기에 방패연 46개가 소용돌이를 따라 떠오르는 장식을 새로 디자인해 두었습니다.
- 출국장 양 끝의 큰 화면: 실제 영상 작품을 옮기지 않고 새로 그린 무늬를 띄웁니다.
- 자비에 베이앙의 「그레이트 모빌」, 율리어스 포프의 글자가 떨어지는 물줄기, 강희라의 「헬로」, 김병주의 「앰비규어스 월」, 채병록과 존원의 작품 같은 다른 설치 작품은 만들지 않았습니다. 안내 로봇과 캐릭터도 없습니다.
- 항공사의 이름, 도장, 꼬리 무늬, 편명, 가게 이름은 모두 새로 지은 것입니다. 안내판의 도시 이름만 실제 도시입니다.

## 다시 만들기

    python airport.py

`bpy==4.5.18`과 `numpy`가 있는 Python 3.11에서 돌립니다. `EXPORT=glb`를 주면 `.glb`와 `web/src/site.json`만 씁니다. 이 스크립트는 `preview_*.jpg`를 건드리지 않습니다.

`data.json`은 저장소에 들어 있습니다. OpenStreetMap 원자료를 새로 받았을 때만 `python prepare_data.py <원자료 폴더>`로 다시 만듭니다.

## 자료와 라이선스

- 활주로, 유도로, 도로, 건물, 물가 자료: © OpenStreetMap 기여자, ODbL 1.0 (https://www.openstreetmap.org/copyright). 이를 줄인 `data.json`과 `web/src/site.json`도 같은 라이선스를 따릅니다.
- 산의 높이: Copernicus DEM GLO-30을 자르고 줄여 고친 값. produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
- 글자: Blender에 들어 있는 글꼴 Inter와 Noto Sans CJK (둘 다 SIL Open Font License 1.1)의 윤곽
- 활주로와 시설 현황, 4단계 확장: https://www.airport.kr/co_ko/771/subview.do , https://ko.wikipedia.org/wiki/인천국제공항 , https://www.asiae.co.kr/en/article/2024112919261194339
- 관제탑: https://encykorea.aks.ac.kr/Article/E0068377
- 천장 조형물의 이름: https://www.airport.kr/bbs/co_en/456/132663/artclView.do , 다른 설치 작품: https://heraldk.com/en/?p=69897 , https://artinculture.kr/webzine/article-2992/pdf , https://www.koreaherald.com/article/10012080
- T2의 구조와 설계: https://www.architectmagazine.com/?p=104709 , https://www.airport-technology.com
- 모양과 색을 볼 때 쓴 사진 (Wikimedia Commons, 모델에는 들어 있지 않음): "Incheon International Airport Terminal 2 279", "제2여객터미널 279번 출국장1", "Incheon International Airport Air Traffic Control tower and terminal 2", "202403 Aerial View of Incheon International Airport", "View of Incheon International Airport", "Incheon Airport (49373502166)", "20260909 인천공항 제2여객터미널", "20260909 인천공항 제2여객터미널2", "인천공항 출국장 20260910", "인천공항T2 풍경 야경 2024", "인천공항T2 풍경 오후 2024", "인천공항T2 출발안내판 2024", "인천공항T2 입구 2024", "인천공항T2 체크인E 2024 01", "인천공항T2 체크인F 2024", "인천공항T2 체크인F 한글조형물반사된 모습", "인천공항T2 버스타는곳 2024", "인천공항T2 주차장 진입전 2024", "인천공항T1 전경2 2024", "인천공항T1 로비 도착 전경 2 2024", "2025-10-14 17.17.48 Incheon International Airport"와 같은 날의 사진 5장, "Japan 2024-04-27 (53893042683)", "ICN AIRPORT FROM FLIGHT CDG-KIX 777 F-GSQB (16240368288)", "02-NOV-2023 - KC910 ICN-ALA (EI-KEB - B767-300) (03)"
