# 올리기

[안내서로 돌아가기](../README.md) · 공개된 사이트가 갖출 것은 [배포 요구사항](../requirements/deploy/README.md)

## 커밋

- 모델 하나에 커밋 하나를 만듭니다. 그 모델의 폴더만 `git add`합니다.
- 제목은 영어 명령문으로 씁니다. 예: `Add the Guinsa model`, `Use the shared cars in the Han River page`
- 페이지의 `.html`은 커밋하지 않습니다. 공개할 때 GitHub가 소스에서 짓습니다.

## 갤러리와 목록

새 모델은 네 곳에 넣습니다.

1. **[`site/pages.json`](../../site/pages.json)**: 알맞은 묶음에 한 줄을 더합니다.

   ```json
   { "dir": "3d/landmarks/sample", "slug": "sample", "day": "day", "night": "night" }
   ```

   `day`와 `night`는 `preview_<이름>.jpg`의 이름 부분입니다. 그림의 중심을 옮기려면 `"pos": "50% 30%"`를 더합니다.
2. **[`site/locales/`](../../site/locales/)**: 언어마다의 파일에 이름(`name`)과 무엇을 할 수 있는지 한 문장으로 적은 소개(`text`)를 더합니다. 묶음과 같은 순서로, `slug`를 이름으로 씁니다. 1이나 2가 빠지면 갤러리 빌드가 멈추고 알려 줍니다.
3. **최상위 README**: [한국어](../../README.md)와 [영어](../../README.en.md) 둘 다, 갤러리와 같은 묶음, 같은 순서의 표에 한 줄을 더합니다. 영어 쪽의 이름은 `site/locales/en.json`의 이름과 같게 합니다.
4. **라이선스 문단**: OpenStreetMap이나 Copernicus DEM을 썼으면 두 최상위 README의 문단과 [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md)에 더합니다.

`main`에 푸시하면 [GitHub Actions](../../.github/workflows/site.yml)가 모든 페이지를 짓고 갤러리를 만들어 공개합니다. `3d/`나 `site/`가 바뀌었을 때만 돌고, 재료가 바뀌지 않은 페이지는 지난번에 지은 것을 씁니다. 올리기 전에 보려면:

```sh
node site/pages.mjs                     # 바뀐 페이지만 짓는다. 이름을 주면 그것만: node site/pages.mjs bulguksa
node site/build.mjs && npx serve site/dist
```

공개된 뒤에는 갤러리에서 그 모델을 직접 열어 봅니다.

## 큰 파일은 Releases에

`.glb`, `.usdz`, `.blend`는 저장소에 넣지 않고 [Releases](https://github.com/suyeongpark/assets/releases)에 올립니다. 공개된 페이지에는 모델이 들어 있으므로 웹페이지를 보는 데는 필요 없습니다. 페이지를 **짓는** 데는 필요합니다.

- 새 릴리스에는 새로 만들거나 바뀐 파일만 올립니다. 이전 파일은 이전 릴리스에 그대로 있습니다.
- README에서는 태그 없이 `https://github.com/suyeongpark/assets/releases`로 링크합니다.
- 페이지가 `.glb`를 불러와 빌드한다면 `package.json`의 `get-model.js` 태그를 **그 파일이 실제로 들어 있는 릴리스**로 맞춥니다. 아직 올리지 않은 태그를 적으면 GitHub가 페이지를 짓지 못해 사이트가 공개되지 않습니다. 모델을 바꾸었으면 릴리스에 올리는 것이 `main`에 올리는 것보다 먼저입니다.
- 바뀐 모델을 올린 뒤에는 `.glb`를 지우고 `npm run build`를 해 보면 내려받기까지 확인할 수 있습니다.

## 공용 모듈을 고쳤을 때

`main`에 올리면 그 모듈을 쓰는 페이지가 모두 새로 지어져 공개됩니다. 그러니 올리기 전에 어느 페이지가 쓰는지 찾아 확인합니다.

```sh
grep -rl "shared/people.js" 3d --include='*.js' --exclude-dir=node_modules --exclude-dir=dist
```

다시 지은 페이지는 고치기 전후의 화면을 나란히 보고, 바꾸려던 것만 바뀌었는지 확인합니다.

## 라이선스

- 코드는 [MIT](../../LICENSE), 모델과 이미지는 [CC BY 4.0](../../LICENSE-MODELS)입니다. 새 모델도 이를 따릅니다.
- 다른 라이선스가 걸린 자료는 섞지 않거나, 어느 파일에 들어 있는지 THIRD-PARTY-NOTICES.md에 밝힙니다.
