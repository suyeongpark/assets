# 경복궁 3D 모델

<p><img src="preview_day.jpg" width="49%" alt="광화문 낮"> <img src="preview_night.jpg" width="49%" alt="경회루 밤"></p>

경복궁 전체를 실제 크기(1 단위 = 1m)로 만든 모델입니다. 광화문에서 근정전까지의 중심축과 경회루는 자세히, 나머지 전각은 자리와 크기를 맞춘 단순한 모양으로 만들었습니다. 외부 3D 모델, 텍스처, 사진, 글꼴을 쓰지 않고 `palace.py`로 만들었습니다. 단청, 창살, 기와, 돌 무늬도 스크립트가 그립니다.

| 파일 | 용도 |
|---|---|
| `gyeongbokgung.html` | 더블클릭하면 브라우저에서 열리는 상호작용 화면 (인터넷 불필요) |
| `gyeongbokgung.usdz` | 맥에서 더블클릭하거나 스페이스바로 바로 보기 (Releases) |
| `gyeongbokgung.glb` | three.js, Unity, Godot 등에서 사용 (Releases) |
| `gyeongbokgung.blend` | Blender 4.5 이상에서 편집 (주변 산, 나무, 조명, 카메라 포함) (Releases) |
| `preview_*.jpg` | 광화문 낮, 경회루 밤, 근정전, 광화문 처마 미리보기 |

`(Releases)`로 표시한 파일은 용량이 커서 저장소에 없습니다. [Releases](https://github.com/suyeongpark/assets/releases/tag/v1.1)에서 내려받거나 `palace.py`를 실행해 만듭니다.

`.usdz`와 `.glb`에는 궁궐 담 안쪽과 동십자각, 월대 앞마당까지만 들어 있습니다. 산, 나무, 도로, 시가지는 `.blend`와 화면에만 있습니다.
원점은 광화문 중심, x는 동쪽, y는 궁궐 축의 북쪽, 궁궐 안마당이 z=0입니다.

## 상호작용 화면

- 드래그: 돌려보기, 휠: 확대·축소, 스페이스: 시간 정지·재생
- 시각 막대, 시점 6개(전체, 광화문, 처마 아래, 근정전, 경회루, 하늘에서), 밤 조명 색 6개는 화면 아래에서 고릅니다. 조명 '자동'은 해 질 녘 노을빛, 밤 금빛, 자정 뒤 달빛으로 바뀝니다.
- 땅에 선 시점은 담과 행각에 부딪히지 않게 좌우 각도를 제한했습니다.
- 주소 끝에 `?t=21&play=0&v=경회루`처럼 붙이면 그 시각과 시점으로 열립니다.
- 소스는 `web/`에 있습니다. 고친 뒤 `cd web && npm install && npm run build`를 실행하면 `gyeongbokgung.html`이 갱신됩니다. 이때 `gyeongbokgung.glb`가 없으면 Releases에서 자동으로 받습니다.
- 북악산, 인왕산, 남산은 봉우리의 위치와 높이만 실제에 맞췄고 산세는 만든 것입니다. 시가지는 분위기를 위한 것입니다.

## 치수의 근거

공개 수치
- 광화문: 정면 3칸·측면 2칸, 우진각지붕, 밖 2출목. 앞면 기둥 간격 25·27·25척, 옆면 10척씩. 가운데 홍예 너비 18척·높이 17척 5촌, 양옆 14척 5촌·16척. 월대 길이 48.7m·너비 29.7m, 가운데 길 약 7m
- 근정전: 정면·측면 5칸, 팔작지붕, 밖 3출목. 앞면 17·21·22·21·17척, 옆면 17·11·11·11·17척. 잡상 7개. 월대 계단은 앞뒤 하나씩, 양옆 둘씩
- 경회루: 정면 7칸 34.4m, 측면 5칸 28.5m, 높이 21.5m, 돌기둥 48개(바깥 네모 24, 안쪽 둥근 24), 이익공, 팔작지붕, 돌다리 셋. 연못 동서 128m·남북 113m
- 흥례문, 근정문: 정면 3칸·측면 2칸, 중층 우진각지붕
- 근정전 높이 22.5m(기단 제외)와 월대 2.72m는 위키 성격의 자료(thewiki.kr)에만 있는 값입니다.
- 건물, 행각, 담장, 연못의 위치와 바깥 크기: OpenStreetMap 외곽선 (© OpenStreetMap contributors, ODbL). 약 2m 어긋난 축은 곧게 폈습니다.

사진과 옛 도면에서 잰 값
- 광화문 석축 너비(약 31m)와 높이, 각 층 처마·지붕 높이, 추녀가 들린 정도, 용마루 길이, 여장 무늬 13칸
- 광화문 문루 너비는 사진에 맞춰 24.6m로 했습니다. 칸의 비율은 공개 수치 그대로이고, 근정전에서 얻은 1척 0.3077m로 환산한 23.7m보다 4% 넓습니다.
- 근정전 처마와 지붕 높이, 월대 평면(조선고적도보 평면도의 비율), 품계석 한쪽 12개
- 경회루 돌기둥과 2층 높이, 합각 크기

추정
- 1척 = 0.3077m (근정전 정면 98척을 약 30m로 봄)
- 흥례문·근정문의 칸 크기와 높이. 두 문은 같은 모형을 쓰고 현판만 다릅니다.
- 광화문 현판 크기(4.1 × 1.18m), 해태상 크기와 놓인 자리, 돌난간 치수, 행각과 담장 높이, 경회루 기단 윗면의 잔디, 밤 조명과 어도 옆 등불의 위치와 세기
- 땅의 높낮이: 궁궐 안은 평평하게, 광화문 앞만 0.9m 낮게 했습니다.

단순하게 만든 것
- 사정전, 만춘전, 천추전, 강녕전, 연생전, 경성전, 교태전, 수정전은 공포와 단청을 줄인 모형입니다.
- 아래 전각은 지도 외곽선으로 자리, 크기, 방향만 맞추고 벽과 지붕만 있는 가벼운 모양으로 만들었습니다. 높이, 지붕 종류, 창호 배치는 추정입니다.
  - 동궁(자선당, 비현각, 계조당), 자경전, 흠경각, 함원전, 응지당, 연길당, 함홍각, 흥복전, 함화당, 집경당
  - 건청궁(장안당, 곤녕합, 복수당), 집옥재, 협길당, 팔우정, 태원전 일곽, 재수합, 오촌댁
  - 향원정과 취향교. 향원지의 윤곽은 지도의 석축과 길에서 어림했습니다.
  - 건춘문, 영추문, 신무문, 동십자각, 용성문, 협생문, 수문장청과 관리·편의 시설
- 국립고궁박물관은 외곽선에 높이만 준 덩어리입니다. 국립민속박물관은 지도에 있는 기단과 계단 위에 다섯 층 탑을 얹은 어림 모형이고, 탑의 크기와 높이는 추정입니다.
- ㄱ자, ㄷ자 건물은 네모난 채를 이어 붙였고, 작은 문과 담 일부는 뺐습니다. 마당과 길의 경계는 지도를 보고 단순하게 그렸습니다.
- 융문루와 융무루, 유화문, 일화문과 월화문은 행각에 표시하지 않았습니다. 장고지는 담만 있습니다.
- 해태, 서수, 잡상, 취두는 형태만 살린 조각이며 십이지와 사신은 구분하지 않았습니다. 단청 문양은 실제 문양의 배치를 따라 새로 그린 것입니다.

현판 글씨(光化門, 興禮門, 勤政門, 勤政殿, 慶會樓)는 글꼴이 아니라 획마다 점과 굵기를 직접 찍어 만든 것입니다. 실제 현판의 필적을 그대로 옮긴 것은 아닙니다.

## 다시 만들기

    python palace.py

`bpy==4.5.18`, `numpy`, `pillow`가 있는 Python 3.11이면 됩니다. `NOEXPORT=1 PREVIEW=day PDIR=/tmp python palace.py`처럼 쓰면 모델 파일은 그대로 두고 그 장면만 `/tmp`에 작게 그립니다.

## 참고 자료

- https://encykorea.aks.ac.kr/Article/E0002439 (광화문), https://encykorea.aks.ac.kr/Article/E0002442 (근정전), https://encykorea.aks.ac.kr/Article/E0002438 (경회루), https://encykorea.aks.ac.kr/Article/E0002441 (근정문 및 행각)
- https://ko.wikipedia.org/wiki/광화문 , https://ko.wikipedia.org/wiki/근정전 , https://ko.wikipedia.org/wiki/경회루 , https://ko.wikipedia.org/wiki/근정문 , https://ko.wikipedia.org/wiki/흥례문
- https://mediahub.seoul.go.kr/archives/2007330 (광화문 월대), https://thewiki.kr/w/근정전 , https://thewiki.kr/w/경회루
- https://www.openstreetmap.org/copyright
- 비율 측정에 쓴 사진과 도면 (Wikimedia Commons, 모델에는 들어 있지 않음): "Gwanghwamun December 2023", "Gwanghwamun 20240413", "Gwanghwamun (광화문)", "Gwanghwamun Close Up of Roof and Title", "Gwanghwamun Gate(back side)", "Gwanghwamun Haechi1", "Front view of the Imperial Throne Hall Geunjeongjeon at Gyeongbokgung Palace with blue sky in Seoul", "경복궁 근정전 근정전 야경(궁능유적본부)-min", "경복궁 근정전 근정전 측면 야경(궁능유적본부)-min", "B004580 경복궁근정전평면도", "B004543 경복궁근정전일곽평면도", "Gyeongbokgung Gyeonghoeru Front", "Eastern Side of the Gyeonghoeru Pavilion in Gyeongbokgung Palace", "경복궁 경회루 야경(궁능유적본부)-min"
