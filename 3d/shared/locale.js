// 화면의 글과 언어. 글은 3d/shared/locales/와 페이지의 web/locales/에 언어마다 한 파일로 있고, 하는 일은 locale-head.js에 있다
//   say(요소, '묶음.이름', { 자리: 값 })            글을 넣는다. 언어가 바뀌면 저절로 다시 쓴다. 화면마다 불러도 된다
//   say(요소, '묶음.이름', 값들, 'title')            title이나 aria-label에 넣는다
//   tip(요소, '묶음.이름', 값들)                     title과 aria-label에 함께
//   named('season', '봄')                            코드가 쓰는 한국어 이름(id) → 보일 글의 이름. 번역이 없으면 id 그대로
//   t('묶음.이름', 값들)                             글만 얻는다. 언어가 바뀌어도 고쳐지지 않으므로 그림 파일의 이름처럼 그때만 쓰는 데에
//   langButton(상자)                                 다음 언어로 바꾸는 단추. style.js가 캡처 단추 옆에 붙인다. 언어가 하나뿐이면 붙이지 않는다
//   addEventListener('lang', …)                      언어가 바뀐 뒤 글의 길이에 맞추어 자리를 다시 잡을 때
// 이름이 아닌 글('전체')을 넘기면 그대로 보인다. 그래서 번역하지 않은 페이지도 공용 모듈을 그대로 쓴다
const L = window.LOCALE;
if (!L) throw Error('vite.config.js에 3d/shared/vite.js의 locale()을 넣어야 한다');
export const { say, t, named } = L;
export const tip = (el, key, vars) => {
  say(el, key, vars, 'title');
  say(el, key, vars, 'aria-label');
};

export function langButton(box) {
  const { langs } = L;
  if (langs.length < 2) return;
  const b = document.createElement('button'), next = () => langs[(langs.findIndex(l => l.id === L.lang) + 1) % langs.length];
  // 단추의 글은 바꿀 언어로 적는다. 지금 언어를 못 읽는 사람이 찾는 단추다
  const show = () => {
    const n = next();
    b.textContent = n.short;
    b.lang = n.id;
    b.title = n.switch;
    b.setAttribute('aria-label', n.switch);
  };
  b.id = 'lang';
  b.type = 'button';
  b.onclick = () => L.set(next().id);
  addEventListener('lang', show);
  show();
  box.append(b);
}
