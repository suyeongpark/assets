# 갤러리 사이트

모델 페이지들을 한곳에서 고르고 여는 사이트입니다. `main`에 올리면 [GitHub Actions](../.github/workflows/site.yml)가 만들어 GitHub Pages에 올립니다.

| 파일 | 역할 |
|---|---|
| `pages.json` | 목록. 묶음, 폴더, 낮과 밤 미리보기의 이름(`preview_이름.jpg`), 그림의 중심(`pos`) |
| `locales/` | 언어마다의 글. 화면의 글과 묶음의 이름, 모델의 이름과 소개 → [번역하기](../docs/guides/translate.md) |
| `pages.mjs` | 모델 페이지를 모두 지어 모델 폴더에 둡니다. 지은 것을 `.cache/`에 남겨, 바뀌지 않은 페이지는 다시 짓지 않습니다 |
| `build.mjs` | `dist/`에 첫 화면과 모델마다의 여는 화면을 만듭니다. Node만 있으면 됩니다 |
| `style.css` | 첫 화면과 여는 화면의 모양 |

직접 보기: `node site/pages.mjs && node site/build.mjs && npx serve site/dist`

- 새 모델을 더하면 `pages.json`과 `locales/`에도 적습니다. 빠진 것이 있으면 만들기가 멈추고 알려 줍니다.
- 모델 페이지(`3d/.../*.html`)는 고치지 않고, 만들 때 '목록' 단추와 준비 막대를 덧붙입니다.
- 카드의 크기 옆 화살표는 그 모델의 `page.html`을 내려받습니다. 받은 파일을 열면 '목록' 단추와 미리보기 그림이 빠지고, 밖으로 아무것도 요청하지 않습니다. 크기 옆의 수는 웹에서 볼 때 압축해 받는 양이고, 화살표의 말풍선에는 풀린 파일의 크기가 나옵니다.
- 여는 화면의 막대: 앞 절반은 내려받은 양, 뒤 절반은 화면을 준비하는 예상 시간(지난번에 걸린 시간, 처음이면 9초)입니다.

## 방문 수

방문 수는 [GoatCounter](https://www.goatcounter.com)로 셉니다. 쿠키를 쓰지 않습니다. 결과는 https://suyeongpark.goatcounter.com 에서 봅니다.

| 목록에 보이는 이름 | 뜻 |
|---|---|
| `/assets/`, `/assets/bulguksa/` | 첫 화면과 모델마다의 방문 |
| `열림: 불국사` | 다 내려받아 화면까지 나온 방문. 위의 방문 수와 견주면 기다리다 나간 비율을 압니다 |
| `화풍: 유화` | 화풍 단추로 고른 방문(모든 모델의 합) |
| `동물: 불국사` | 고양이나 새가 되어 본 방문 |

- 세는 코드는 `build.mjs`의 `COUNT`와 준비 막대의 스크립트(`hit`)에만 있습니다. 모델의 html에는 없어서, 내려받아 여는 파일은 밖으로 아무것도 보내지 않습니다.
- 주소가 `suyeongpark.github.io`일 때만 넣습니다. 저장소를 복제해 다른 주소에 올리면 빠집니다. 직접 보기(localhost)도 세지 않습니다.
- 내 방문을 빼려면 브라우저마다 https://suyeongpark.github.io/assets/#toggle-goatcounter 를 한 번 엽니다. 다시 열면 도로 셉니다.
- 세는 것을 바꾸면 첫 화면 맨 아래의 안내 글도 맞게 고칩니다.
