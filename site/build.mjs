// 갤러리 사이트를 dist/에 만든다: node site/build.mjs [출력 폴더]
// 첫 화면(목록)과, 모델마다 여는 화면(index.html), 모델 페이지(page.html), 낮밤 미리보기를 담는다
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
import { BASE, SHARED, dress, fill, inject, json, texts } from '../3d/shared/locale-build.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), OUT = path.resolve(process.argv[2] || path.join(HERE, 'dist')), URL_ = (process.env.SITE_URL || 'https://suyeongpark.github.io/assets').replace(/\/$/, ''), REPO = 'https://github.com/suyeongpark/assets';
const groups = JSON.parse(fs.readFileSync(path.join(HERE, 'pages.json'), 'utf8')), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), mb = n => n < 9.95e6 ? (n / 1e6).toFixed(1) : Math.round(n / 1e6);
// 글은 모두 locales/에 있다. 검색과 링크 미리보기가 읽는 소개(meta, og:)와 방문 수의 이름은 늘 한국어다
const T = texts([SHARED, path.join(HERE, 'locales')]), LANGS = Object.keys(T), KO = T[BASE]; for (const l of LANGS) for (const k in T[l].site) T[l].site[k] = T[l].site[k].replaceAll('{repo}', REPO);
const pick = (langs, f) => Object.fromEntries(langs.map(l => [l, f(T[l])]));
{ const slugs = groups.flatMap(g => g.pages.map(p => p.slug)), bad = []; for (const [k, L] of [['name', slugs], ['text', slugs], ['group', groups.map(g => g.group)]]) { for (const n of L) if (!KO[k][n]) bad.push(`없음 ${k}.${n}`); for (const n in KO[k]) if (!L.includes(n)) bad.push(`pages.json에 없음 ${k}.${n}`); } if (bad.length) { console.error('site/locales가 pages.json과 맞지 않습니다:\n' + bad.join('\n')); process.exit(1); } }
const icon = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#12151c"/><path d="M4 14q12-1 12-7 0 6 12 7l-3 3H7z" fill="#ffd27a"/><path d="M9 17h14v8H9z" fill="#f3efe6"/></svg>')}">`;
// 방문 수 세기(GoatCounter, 쿠키 없음). 이 주소로 공개할 때만 넣는다. 모델의 html에는 넣지 않으므로 내려받아 여는 파일은 밖으로 아무것도 보내지 않는다
// 세는 때는 스크립트를 받은 때다. 여는 화면은 곧 모델 페이지로 바뀌며 이벤트가 지워져, 원래처럼 탭이 보일 때를 기다리면 뒤에서 연 탭을 놓친다
const COUNT = /^https:\/\/suyeongpark\.github\.io\//.test(URL_ + '/') ? `<script>window.goatcounter={endpoint:'https://suyeongpark.goatcounter.com/count',no_onload:true,path:()=>location.pathname.replace(/index\\.html$/,'')}</script><script data-goatcounter="https://suyeongpark.goatcounter.com/count" async src="https://gc.zgo.at/count.js" onload="goatcounter.count()"></script>` : '';
// title: 글의 이름. 언어를 고르는 코드와 글은 dress가 <title> 뒤에 넣는다
const head = (title, name, text, url, img, up) => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title data-say="${name}"></title><meta name="description" content="${esc(text)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta name="twitter:card" content="summary_large_image">
${icon}<link rel="stylesheet" href="${up}style.css">${COUNT}</head>`;

// 저장소에 있는 모델 페이지가 목록에서 빠지지 않았는지 본다
const listed = new Set(groups.flatMap(g => g.pages.map(p => p.dir))), dirs = execSync('git ls-files "3d/**/web/package.json"', { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean).map(f => f.slice(0, -'/web/package.json'.length));
const built = dirs.flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.html')).map(f => `${d}/${f}`));
const missing = dirs.filter(d => !listed.has(d)); if (missing.length) { console.error('site/pages.json에 없는 페이지:\n' + missing.join('\n')); process.exit(1); }

fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); fs.copyFileSync(path.join(HERE, 'style.css'), path.join(OUT, 'style.css')); fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
// 모델 페이지에서 목록으로 돌아가는 단추. 내려받아 파일로 열면 WAIT가 지운다
const HOME = `<a id="to-list" href="../" data-go="../" data-say="load.home" data-say-label="load.homeTip" style="position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:5;padding:5px 12px;border-radius:8px;background:#12151c99;color:#f3efe6;font-size:13px;line-height:1.4;text-decoration:none;white-space:nowrap"></a>`;
// 위 단추와 겹치는 글을 비켜 놓는다. 글의 길이는 언어와 화면의 폭에 따라 달라 페이지마다 자리를 정해 두기 어렵다.
// 오른쪽 위의 출처(#credit)는 폭을 줄이고, 제목과 이름, 설명 상자는 단추 아래로 내린다. 글의 크기나 언어가 바뀌면 다시 본다
const CLEAR = `<script>(()=>{const home=document.getElementById('to-list'),IDS=['credit','clock','note','view-name'],GAP=8;
const boxes=e=>{if(e.id==='note')return[e.getBoundingClientRect()];const o=[],w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),r=document.createRange();for(let n;n=w.nextNode();)if(n.data.trim()){r.selectNodeContents(n);o.push(...r.getClientRects())}return o};
const clear=()=>{if(!home.isConnected)return;const h=home.getBoundingClientRect(),hit=e=>boxes(e).some(c=>c.width&&c.left<h.right+GAP&&c.right>h.left-GAP&&c.top<h.bottom&&c.bottom>h.top);
for(const id of IDS){const e=document.getElementById(id);if(!e)continue;const k=id==='credit'?'maxWidth':'marginTop';e.style[k]='';if(!hit(e))continue;
if(id==='credit')e.style.textAlign='right',e.style.maxWidth=Math.floor(e.getBoundingClientRect().right-h.right-GAP)+'px';else e.style.marginTop=Math.ceil(h.bottom+4-Math.min(...boxes(e).filter(c=>c.width).map(c=>c.top)))+'px'}};
const look=new ResizeObserver(clear);addEventListener('resize',clear);addEventListener('lang',()=>requestAnimationFrame(clear));
const m=document.getElementById('msg');new MutationObserver((_,o)=>{if(!m.classList.contains('done'))return;o.disconnect();for(const id of IDS){const e=document.getElementById(id);e&&look.observe(e)}clear()}).observe(m,{attributes:true})})()</script>`;
// 다 받은 뒤 화면을 준비하는 동안 이어 보이는 막대. 준비하는 동안에는 스크립트가 멈춰 있어, 지난번에 걸린 시간(처음이면 9초)에 맞춰 CSS로 움직인다.
// 페이지의 본 스크립트는 이 막대가 한 번 그려진 뒤에 시작한다. 글은 페이지의 LOCALE에 더해 쓴다(more). 화면의 글로 오류를 알아보는 것은 전에 지은 페이지 때문이다
// 내려받은 파일 곁에는 목록도 그림도 없으므로, 웹에서 열었을 때만 그림을 부른다. 없는 파일을 찾지 않게 src를 HTML에 적지 않는다
const WAIT = (p, more) => `<style>#wait{position:fixed;inset:0;z-index:9;display:grid;place-items:center;padding:24px;background:#12151c;color:#f3efe6;font-size:16px;line-height:1.6;transition:opacity .6s;word-break:keep-all}#wait.go{opacity:0;pointer-events:none}#wait main{width:min(560px,100%)}#wait img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;object-position:${p.pos || '50% 50%'};border-radius:12px}#wait h1{margin:22px 0 0;font-size:34px;font-weight:300;line-height:1.15;letter-spacing:-.03em}#wait p{margin:6px 0 0;color:#a9a89f}#wait i{display:block;height:6px;margin:22px 0 10px;border-radius:3px;overflow:hidden;background:#ffffff24}#wait i:before{content:"";display:block;height:100%;background:#ffd27a;transform-origin:0 0;transform:scaleX(.5);animation:wait var(--s,9s) cubic-bezier(.2,.6,.4,1) forwards}#wait .t{font-size:14px}@keyframes wait{to{transform:scaleX(.97)}}</style>
<div id="wait"><main><img alt=""><h1 data-say="name.${p.slug}"></h1><p data-say="text.${p.slug}"></p><i></i><p class="t"></p></main></div>
<script>LOCALE.add(${json(more)});LOCALE.fill();(()=>{const w=document.getElementById('wait'),m=document.getElementById('msg'),K='ready:${p.slug}',t0=performance.now();let last=0;try{last=+localStorage[K]||0}catch{}
const pic=w.querySelector('img');if(/^http/.test(location.protocol))pic.src='day.jpg';else{pic.remove();document.getElementById('to-list').remove()}
const s=Math.max(1,Math.round((last||9e3)/1e3));w.style.setProperty('--s',s*1.15+'s');LOCALE.say(w.querySelector('.t'),last?'load.again':'load.first',{secs:s});
const hit=(path,title)=>{try{goatcounter.count({path,title,event:true})}catch{}},used=new Set(),once=(p,t)=>{if(!used.has(p)){used.add(p);hit(p,t)}};
document.addEventListener('click',e=>{const n=e.target.closest?.('#style-list button')?.dataset.st;if(n&&n!=='원래대로')once('화풍: '+n,'화풍을 고름')});new MutationObserver((_,o)=>{if(document.body.classList.contains('hero')){o.disconnect();once('동물: ${p.name}','동물이 되어 봄')}}).observe(document.body,{attributes:true,attributeFilter:['class']});
const end=ok=>{if(ok)once('열림: ${p.name}','모델이 끝까지 열림');if(ok)try{localStorage[K]=Math.round(performance.now()-t0)}catch{}w.classList.add('go');setTimeout(()=>w.remove(),700)},see=()=>m.classList.contains('done')?end(1):m.classList.contains('failed')||/오류/.test(m.textContent)?end(0):0;new MutationObserver((_,o)=>{if(see()!==0)o.disconnect()}).observe(m,{attributes:true,childList:true,subtree:true,characterData:true});
const run=()=>{for(const a of document.querySelectorAll('script[type="text/later"]')){const b=document.createElement('script');b.type='module';b.textContent=a.textContent;a.replaceWith(b)}};document.hidden?run():requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(run,30)))})()</script>`;
let total = 0, order = 0;
for (const g of groups) for (const p of g.pages) {
  p.name = KO.name[p.slug]; p.text = KO.text[p.slug];
  const src = path.join(ROOT, p.dir), file = built.find(f => path.dirname(f) === p.dir); if (!file) throw Error(p.dir + '에 html이 없습니다. node site/pages.mjs로 먼저 짓습니다');
  let html = fs.readFileSync(path.join(ROOT, file), 'utf8'); const k = html.lastIndexOf('</body>'); if (k < 0) throw Error(file + '에 </body>가 없습니다');
  // 여는 화면의 언어는 그 페이지가 가진 것만 쓴다. 번역하지 않은 페이지는 여는 화면부터 한국어라, 영어로 기다리다 한국어 화면이 나오지 않는다
  const langs = html.match(/<script data-langs="([^"]*)"/)?.[1].split(' ') ?? [BASE], more = langs.filter(l => !T[l]); if (more.length) throw Error(`site/locales에 ${more}.json이 없습니다(${file}에는 있습니다)`);
  const own = pick(langs, t => ({ lang: t.lang, load: t.load, name: { [p.slug]: t.name[p.slug] }, text: { [p.slug]: t.text[p.slug] } }));
  html = html.slice(0, k) + fill(HOME + CLEAR + WAIT(p, own), own) + html.slice(k); if (!html.includes('<script data-langs=')) html = inject(html, own); const m0 = html.length; html = html.replace(/<script type="module"[^>]*>/, () => '<script type="text/later">'); if (html.length === m0) throw Error(file + '에서 본 스크립트를 찾지 못했습니다');
  const dir = path.join(OUT, p.slug), url = `${URL_}/${p.slug}/`; fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'page.html'), html); for (const t of ['day', 'night']) fs.copyFileSync(path.join(src, `preview_${p[t]}.jpg`), path.join(dir, t + '.jpg'));
  p.file = path.basename(file); p.raw = Buffer.byteLength(html); p.zip = zlib.gzipSync(html).length; p.order = order++; total += p.raw;
  fs.writeFileSync(path.join(dir, 'index.html'), dress(head(p.name, 'name.' + p.slug, p.text, url, url + 'day.jpg', '../') + `
<body class="open"><main style="--pos:${p.pos || '50% 50%'}"><img src="day.jpg" alt=""><h1 data-say="name.${p.slug}"></h1><p data-say="text.${p.slug}"></p><progress max="1" value="0" data-say-label="load.bar"></progress><p id="say" data-say="load.start"></p><noscript>${langs.map(l => `<p lang="${l}">${T[l].load.script}</p>`).join('')}</noscript></main>
<script type="module">
// 모델이 든 페이지를 받으면서 진행을 보여 주고, 다 받으면 이 문서를 그 페이지로 바꾼다
const RAW = ${p.raw}, bar = document.querySelector('progress'), line = document.getElementById('say'), say = (k, v, at) => LOCALE.say(line, k, v, at);
(async () => {
  if (!document.createElement('canvas').getContext('webgl2')) { say('load.webgl', null, 'html'); return; }
  try {
    const r = await fetch('page.html'); if (!r.ok) throw Error(r.status); const rd = r.body.getReader(), parts = []; let got = 0; const t0 = performance.now();
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; const f = Math.min(1, got / RAW); bar.value = f / 2; const s = (performance.now() - t0) / 1e3, left = Math.ceil(s / f * (1 - f)); say(s > 1.5 && left > 1 ? 'load.left' : 'load.part', { done: Math.round(f * 100), secs: left }); }
    say('load.ready'); const text = await new Blob(parts).text(); document.open(); document.write(text); document.close();
  } catch (e) { say('load.failed', null, 'html'); }
})();
</script></body></html>`, own));
}
// 인터넷 없이 여는 파일로 내려받기. 카드의 링크 안에 넣지 않고 크기 옆에 겹쳐 둔다. 이름과 크기가 든 말풍선은 아래 스크립트가 그 언어로 다시 쓴다
const get = p => { const s = esc(KO.site.get.replace('{name}', p.name).replace('{size}', mb(p.raw))); return `<a class="get" href="${p.slug}/page.html" download="${p.file}" data-get="${p.slug}" data-size="${mb(p.raw)}" title="${s}" aria-label="${s}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 7 8 10.5 11.5 7M3 13.5h10"/></svg></a>`; };
const card = p => `<li style="--i:${p.order % 9};--pos:${p.pos || '50% 50%'}"><a href="${p.slug}/" data-go="${p.slug}/"><div class="pic"><img src="${p.slug}/day.jpg" alt="" ${p.order > 5 ? 'loading="lazy" ' : ''}decoding="async"><img class="n" src="${p.slug}/night.jpg" alt="" loading="lazy" decoding="async"></div><h3><b data-say="name.${p.slug}"></b><small>${mb(p.zip)}MB</small></h3><p data-say="text.${p.slug}"></p></a>${get(p)}</li>`;
fs.writeFileSync(path.join(OUT, 'index.html'), dress(head(KO.site.title, 'site.title', KO.site.intro, URL_ + '/', `${URL_}/${groups[0].pages[0].slug}/day.jpg`, '') + `
<body><script>
const KST = new Date(Date.now() + 9 * 36e5), HM = [KST.getUTCHours(), KST.getUTCMinutes()]; document.body.classList.toggle('night', HM[0] < 6 || HM[0] >= 18);
</script>
<header class="wrap"><div><h1 data-say="site.title"></h1><p data-say="site.intro"></p></div>
<div class="sky"><span id="now"></span><div role="group" data-say-label="site.when"><button id="d" data-say="site.day"></button><button id="n" data-say="site.night"></button></div></div>
${LANGS.length > 1 ? `<div id="lang" role="group" data-say-label="site.language">${LANGS.map(l => `<button lang="${l}">${esc(T[l].lang.name)}</button>`).join('')}</div>` : ''}</header>
<nav data-say-label="site.groups"><div class="wrap">${groups.map((g, i) => `<a href="#g${i}" data-say="group.${g.group}"></a>`).join('')}</div></nav>
<main class="wrap">${groups.map((g, i) => `<section id="g${i}"><h2 data-say="group.${g.group}"></h2><ul>${g.pages.map(card).join('\n')}</ul></section>`).join('\n')}</main>
<footer><div class="wrap"><p data-say-html="site.report"></p>
<p data-say="site.size"></p>
${COUNT && '<p data-say-html="site.count"></p>'}
<p data-say-html="site.source"></p>
<p data-say="site.rights"></p></div></footer>
<script>
const $ = i => document.getElementById(i), set = v => { document.body.classList.toggle('night', v); $('d').setAttribute('aria-pressed', !v); $('n').setAttribute('aria-pressed', v); };
LOCALE.say($('now'), 'site.now', { time: HM.map(v => String(v).padStart(2, '0')).join(':') }); set(document.body.classList.contains('night')); $('d').onclick = () => set(false); $('n').onclick = () => set(true);
for (const a of document.querySelectorAll('[data-get]')) for (const at of ['title', 'aria-label']) LOCALE.say(a, 'site.get', { name: 'name.' + a.dataset.get, size: a.dataset.size }, at);
const langs = [...document.querySelectorAll('#lang button')], mark = () => langs.forEach(b => b.setAttribute('aria-pressed', b.lang === LOCALE.lang)); langs.forEach(b => { b.onclick = () => LOCALE.set(b.lang); }); addEventListener('lang', mark); mark();
</script></body></html>`, pick(LANGS, ({ lang, site, group, name, text }) => ({ lang, site, group, name, text }))));
console.log(`${order}개 페이지, ${(total / 1e6).toFixed(0)}MB -> ${OUT}`);
