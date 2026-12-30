// 화면의 글. 문서의 맨 앞에서 돌며 언어를 정하고, 글을 넣은 자리를 기억해 두었다가 언어가 바뀌면 그 자리에서 다시 쓴다
// 모델 페이지와 갤러리가 함께 쓴다. locale-build.mjs가 끝의 자리에 언어별 글을 채워 <head>에 넣으므로, 첫 글(준비 중)부터 그 언어로 나온다
// 페이지의 코드는 locale.js로 부른다. HTML에는 이렇게 적는다. 빌드할 때 한국어 글이 채워진다
//   data-say="묶음.이름"         보이는 글          data-say-html    태그가 든 글
//   data-say-title, data-say-label   title, aria-label      a[data-go="../"]   ?lang=을 물려줄 링크
//   data-say를 단 요소에 적어 둔 글은 빌드할 때 버린다. #msg에는 짓지 않은 index.html을 바로 연 사람에게 할 말을 적는다
//   <script>LOCALE.guard()</script>   #msg 바로 뒤에. 페이지를 만들다가 난 오류를 #msg에 알린다
(TEXTS => {
  const LANGS = Object.keys(TEXTS), root = document.documentElement, KEY = 'lang';
  const known = v => {
    const a = String(v).toLowerCase();
    return LANGS.find(l => a === l.toLowerCase() || a.startsWith(l.toLowerCase() + '-'));
  };
  const inUrl = () => new URLSearchParams(location.search).get(KEY);
  // 파일로 열었거나 사생활 보호 창이면 저장소를 읽다가 오류가 날 수 있다
  const saved = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {}
  };
  // 주소 → 전에 고른 것 → 브라우저의 설정을 앞에서부터 → 영어. 한국어 글만 있는 페이지는 늘 한국어다
  const pick = () => known(inUrl()) ?? known(saved()) ?? [navigator.languages ?? navigator.language].flat().map(known).find(Boolean) ?? known('en') ?? LANGS[0];
  let lang = pick();

  // ── 글 찾기. 이름은 '묶음.이름'이고 이름에는 한국어와 빈칸이 들어가도 된다('view.별 보기')
  const find = k => {
    const i = typeof k === 'string' ? k.indexOf('.') : -1, group = i > 0 && TEXTS[lang][k.slice(0, i)], name = i > 0 && k.slice(i + 1);
    return group && Object.hasOwn(group, name) ? group[name] : undefined;
  };
  const told = new Set(), warn = k => {
    if (LANGS.length > 1 && !told.has(k)) console.warn('번역이 없는 글: ' + k);
    told.add(k);
  };
  const plain = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // key: 이름. 이름이 아닌 글은 그대로 돌려준다. 목록이면 줄바꿈으로, 목록 안의 목록은 가운뎃점으로 잇는다
  // vars: 글 속의 {자리}에 넣을 값. 값이 또 이름이면 그 글을, 날짜(Date)면 그 언어로 적은 월일을 넣는다
  const t = (key, vars, html) => {
    if (Array.isArray(key)) return key.filter(Boolean).map(k => Array.isArray(k) ? k.filter(Boolean).map(v => t(v, vars, html)).join(' · ') : t(k, vars, html)).join('\n');
    const s = find(key);
    if (s === undefined) {
      if (typeof key === 'string' && TEXTS[lang][key.split('.')[0]] && key.includes('.')) warn(key);
      return String(key);
    }
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, (all, k) => {
      const v = vars[k];
      if (v === undefined) return all;
      const x = v instanceof Date ? v.toLocaleDateString(lang, { month: 'long', day: 'numeric', timeZone: 'UTC' }) : t(v);
      return html ? plain(x) : x;
    });
  };
  // 코드가 쓰는 한국어 이름(id)을 보일 글의 이름으로 바꾼다. 번역이 없으면 id를 그대로 보인다
  const named = (group, id) => {
    const k = group + '.' + id;
    if (find(k) !== undefined) return k;
    warn(k);
    return id;
  };

  // ── 글 넣기. at: text, html, 또는 속성의 이름(title, aria-label). 같은 자리에 다시 부르면 새 글로 바뀐다
  // 요소를 붙잡아 두지 않으므로(WeakRef) 화면에서 뺀 요소는 저절로 잊는다
  const bound = new WeakMap(), refs = new Set();
  const put = (el, at, [key, vars]) => {
    const s = t(key, vars, at === 'html');
    if (at === 'html') {
      el.innerHTML = s;
      go();
    } else if (at !== 'text') el.setAttribute(at, s);
    else if (el.textContent !== s) el.textContent = s;
  };
  const say = (el, key, vars, at = 'text') => {
    put(el, at, [key, vars]);
    if (LANGS.length < 2) return;
    let b = bound.get(el);
    if (!b) {
      bound.set(el, (b = {}));
      refs.add(new WeakRef(el));
    }
    if (at === 'html') delete b.text;
    if (at === 'text') delete b.html;
    b[at] = [key, vars];
  };
  const go = () => document.querySelectorAll('a[data-go]').forEach(a => {
    a.href = a.dataset.go + (known(inUrl()) ? `?${KEY}=${lang}` : '');
  });
  // HTML에 적어 둔 자리를 채운다. 채운 자리의 표시는 지우므로 여러 번 불러도 되고, 코드가 바꾼 글을 덮어쓰지 않는다
  const fill = () => {
    for (const [name, at] of [['say', 'text'], ['say-html', 'html'], ['say-title', 'title'], ['say-label', 'aria-label']])
      document.querySelectorAll(`[data-${name}]`).forEach(el => {
        say(el, el.getAttribute('data-' + name), undefined, at);
        el.removeAttribute('data-' + name);
      });
    go();
  };
  const show = l => {
    if (l === lang) return;
    root.lang = lang = l;
    for (const r of refs) {
      const el = r.deref(), b = el && bound.get(el);
      if (b) for (const at in b) put(el, at, b[at]);
      else refs.delete(r);
    }
    go();
    dispatchEvent(new Event('lang'));      // 글의 길이로 자리를 정한 것이 다시 맞춘다
  };
  // 화면에서 골랐을 때. 기억해 두고, 주소에 언어가 적혀 있으면 그것도 고친다(다시 열어도 고른 언어로)
  const set = l => {
    if (!(l = known(l))) return;
    try {
      localStorage.setItem(KEY, l);
    } catch {}
    if (inUrl()) {
      const u = new URL(location.href);
      u.searchParams.set(KEY, l);
      try {
        history.replaceState(history.state, '', u);
      } catch {}
    }
    show(l);
  };
  // 오류를 #msg에 알린다. failed는 갤러리의 준비 막대가 보고 비켜 준다
  const guard = () => {
    const fail = why => {
      const m = document.getElementById('msg'), gl = document.createElement('canvas').getContext('webgl2');
      m.className = 'failed';
      say(m, gl ? 'error.build' : 'error.webgl', { why: String(why) }, 'html');
    };
    addEventListener('error', e => e.message && fail(e.message));
    addEventListener('unhandledrejection', e => fail(e.reason?.message ?? e.reason));
  };
  // 다른 탭에서 골랐거나 뒤로 가기로 돌아왔을 때
  addEventListener('storage', e => e.key === KEY && show(pick()));
  addEventListener('pageshow', e => e.persisted && show(pick()));

  root.lang = lang;
  window.LOCALE = {
    get lang() {
      return lang;
    },
    langs: LANGS.map(id => ({ id, ...TEXTS[id].lang })),
    t, named, say, fill, set, guard,
    // 갤러리가 모델 페이지에 덧붙이는 것(준비 막대)의 글
    add(more) {
      for (const l of LANGS) for (const g in more[l]) TEXTS[l][g] = { ...TEXTS[l][g], ...more[l][g] };
    },
  };
  fill();      // 앞서 적힌 <title>
})(/*TEXTS*/);
