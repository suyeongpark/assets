# 갤러리 사이트

모델 페이지들을 한곳에서 고르고 여는 사이트입니다. `main`에 올리면 [GitHub Actions](../.github/workflows/site.yml)가 만들어 GitHub Pages에 올립니다.

| 파일 | 역할 |
|---|---|
| `pages.json` | 목록. 묶음, 폴더, 이름, 소개 글, 낮과 밤 미리보기의 이름(`preview_이름.jpg`), 그림의 중심(`pos`) |
| `build.mjs` | `dist/`에 첫 화면과 모델마다의 여는 화면을 만듭니다. Node만 있으면 됩니다 |
| `style.css` | 첫 화면과 여는 화면의 모양 |

직접 보기: `node site/build.mjs && npx serve site/dist`

- 새 모델을 더하면 `pages.json`에도 적습니다. 빠진 페이지가 있으면 만들기가 멈추고 알려 줍니다.
- 모델 페이지(`3d/.../*.html`)는 고치지 않고, 만들 때 '목록' 단추와 준비 막대를 덧붙입니다.
- 여는 화면의 막대: 앞 절반은 내려받은 양, 뒤 절반은 화면을 준비하는 예상 시간(지난번에 걸린 시간, 처음이면 9초)입니다.
