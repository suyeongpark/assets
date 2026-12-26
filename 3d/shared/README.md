# 웹페이지 공용 코드

랜드마크와 자연 모델의 웹페이지(`<모델>/web/`)가 함께 쓰는 코드입니다. 여기를 고치면 페이지마다 `npm run build`를 다시 실행해야 HTML에 반영됩니다.

| 파일 | 내용 |
|---|---|
| [`day.js`](day.js) | 시각에 따른 해의 자리와 하늘빛, '낮'이나 '노을' 같은 때의 이름, 해가 뜨고 지는 시각 |
| [`shader.js`](shader.js) | 재질에 셰이더 코드를 끼워 넣는 함수, 하늘, 구름, 안개, 은하수, 바위의 요철, 멀리서 가늘어지는 부재의 깜박임 막기 |
| [`sky.js`](sky.js), [`stars.json`](stars.json) | 바다와 산의 하늘, 실제 자리의 별 |
| [`mirror.js`](mirror.js) | 물에 비친 모습 |
| [`glow.js`](glow.js) | 등불과 먼 불빛 |
| [`volume.js`](volume.js) | 부피가 있는 구름과 안개 |
| [`cars.js`](cars.js) | 자동차의 모양, 그림자, 전조등 |
| [`people.js`](people.js) | 사람. 어른, 아이, 한복, 배낭, 여행 가방, 수문장, 스님의 모양과 걷기, 앉기, 사진 찍기, 절하기 같은 동작 |
| [`flock.js`](flock.js) | 나는 새와 단순한 걷는 사람 |
| [`stage.js`](stage.js) | 렌더러, 화면 합성, 해상도 조절, 간접광, 시점 이동, 모델과 묶음 자료 읽기 |
| [`ui.js`](ui.js), [`page.css`](page.css) | 조작판, 시계, 단추와 그 모양 |
| [`move-keys.js`](move-keys.js) | 키보드로 카메라 옮기기 |
| [`noise.js`](noise.js) | 난수, 노이즈, 물결 텍스처 |
| [`vite.js`](vite.js) | 빌드 설정 |
| [`get-model.js`](get-model.js) | 폴더에 모델이 없으면 Releases에서 내려받기 |

페이지마다 다른 값(위도, 색, 안개의 거리, 화각 등)은 각 페이지에서 옵션으로 넘깁니다.
