// 갤러리 사이트를 dist/에 만든다: node site/build.mjs [출력 폴더]
// 첫 화면(목록)과, 모델마다 여는 화면(index.html), 모델 페이지(page.html), 낮밤 미리보기를 담는다
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), OUT = path.resolve(process.argv[2] || path.join(HERE, 'dist')), URL_ = (process.env.SITE_URL || 'https://suyeongpark.github.io/assets').replace(/\/$/, ''), REPO = 'https://github.com/suyeongpark/assets';
const groups = JSON.parse(fs.readFileSync(path.join(HERE, 'pages.json'), 'utf8')), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), mb = n => n < 9.95e6 ? (n / 1e6).toFixed(1) : Math.round(n / 1e6);
const NAME = '3D로 둘러보는 한국', INTRO = '궁궐과 다리, 산과 바다를 코드로 만들었습니다. 하나를 고르면 브라우저에서 바로 열리고, 걸어 다니거나 날면서 볼 수 있습니다.';
const icon = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#12151c"/><path d="M4 14q12-1 12-7 0 6 12 7l-3 3H7z" fill="#ffd27a"/><path d="M9 17h14v8H9z" fill="#f3efe6"/></svg>')}">`;
// 방문 수 세기(GoatCounter, 쿠키 없음). 이 주소로 공개할 때만 넣는다. 모델의 html에는 넣지 않으므로 내려받아 여는 파일은 밖으로 아무것도 보내지 않는다
// 세는 때는 스크립트를 받은 때다. 여는 화면은 곧 모델 페이지로 바뀌며 이벤트가 지워져, 원래처럼 탭이 보일 때를 기다리면 뒤에서 연 탭을 놓친다
const COUNT = /^https:\/\/suyeongpark\.github\.io\//.test(URL_ + '/') ? `<script>window.goatcounter={endpoint:'https://suyeongpark.goatcounter.com/count',no_onload:true,path:()=>location.pathname.replace(/index\\.html$/,'')}</script><script data-goatcounter="https://suyeongpark.goatcounter.com/count" async src="https://gc.zgo.at/count.js" onload="goatcounter.count()"></script>` : '';
const head = (title, text, url, img, up) => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(text)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta name="twitter:card" content="summary_large_image">
${icon}<link rel="stylesheet" href="${up}style.css">${COUNT}</head>`;

// 저장소에 있는 모델 페이지가 목록에서 빠지지 않았는지 본다
const listed = new Set(groups.flatMap(g => g.pages.map(p => p.dir))), dirs = execSync('git ls-files "3d/**/web/package.json"', { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean).map(f => f.slice(0, -'/web/package.json'.length));
const built = dirs.flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.html')).map(f => `${d}/${f}`));
const missing = dirs.filter(d => !listed.has(d)); if (missing.length) { console.error('site/pages.json에 없는 페이지:\n' + missing.join('\n')); process.exit(1); }

fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); fs.copyFileSync(path.join(HERE, 'style.css'), path.join(OUT, 'style.css')); fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
// 모델 페이지에서 목록으로 돌아가는 단추
const HOME = `<a href="../" aria-label="다른 모델 보기" style="position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:5;padding:5px 12px;border-radius:8px;background:#12151c99;color:#f3efe6;font-size:13px;line-height:1.4;text-decoration:none;white-space:nowrap">목록</a>`;
// 다 받은 뒤 화면을 준비하는 동안 이어 보이는 막대. 준비하는 동안에는 스크립트가 멈춰 있어, 지난번에 걸린 시간(처음이면 9초)에 맞춰 CSS로 움직인다.
// 페이지의 본 스크립트는 이 막대가 한 번 그려진 뒤에 시작한다
const WAIT = p => `<style>#wait{position:fixed;inset:0;z-index:9;display:grid;place-items:center;padding:24px;background:#12151c;color:#f3efe6;font-size:16px;line-height:1.6;transition:opacity .6s;word-break:keep-all}#wait.go{opacity:0;pointer-events:none}#wait main{width:min(560px,100%)}#wait img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;object-position:${p.pos || '50% 50%'};border-radius:12px}#wait h1{margin:22px 0 0;font-size:34px;font-weight:300;line-height:1.15;letter-spacing:-.03em}#wait p{margin:6px 0 0;color:#a9a89f}#wait i{display:block;height:6px;margin:22px 0 10px;border-radius:3px;overflow:hidden;background:#ffffff24}#wait i:before{content:"";display:block;height:100%;background:#ffd27a;transform-origin:0 0;transform:scaleX(.5);animation:wait var(--s,9s) cubic-bezier(.2,.6,.4,1) forwards}#wait .t{font-size:14px}@keyframes wait{to{transform:scaleX(.97)}}</style>
<div id="wait"><main><img src="day.jpg" alt=""><h1>${esc(p.name)}</h1><p>${esc(p.text)}</p><i></i><p class="t"></p></main></div>
<script>(()=>{const w=document.getElementById('wait'),m=document.getElementById('msg'),K='ready:${p.slug}',t0=performance.now();let last=0;try{last=+localStorage[K]||0}catch{}
const s=Math.max(1,Math.round((last||9e3)/1e3));w.style.setProperty('--s',s*1.15+'s');w.querySelector('.t').textContent=last?'화면을 준비하는 중입니다. '+s+'초쯤 걸립니다':'화면을 준비하는 중입니다. 처음 여는 곳은 10초쯤 걸리고, 다음부터는 더 빨리 열립니다';
const hit=(path,title)=>{try{goatcounter.count({path,title,event:true})}catch{}},used=new Set(),once=(p,t)=>{if(!used.has(p)){used.add(p);hit(p,t)}};
document.addEventListener('click',e=>{const n=e.target.closest?.('#style-list button')?.dataset.st;if(n&&n!=='원래대로')once('화풍: '+n,'화풍을 고름')});new MutationObserver((_,o)=>{if(document.body.classList.contains('hero')){o.disconnect();once('동물: ${p.name}','동물이 되어 봄')}}).observe(document.body,{attributes:true,attributeFilter:['class']});
const end=ok=>{if(ok)once('열림: ${p.name}','모델이 끝까지 열림');if(ok)try{localStorage[K]=Math.round(performance.now()-t0)}catch{}w.classList.add('go');setTimeout(()=>w.remove(),700)},see=()=>m.classList.contains('done')?end(1):/오류/.test(m.textContent)?end(0):0;new MutationObserver((_,o)=>{if(see()!==0)o.disconnect()}).observe(m,{attributes:true,childList:true,subtree:true,characterData:true});
const run=()=>{for(const a of document.querySelectorAll('script[type="text/later"]')){const b=document.createElement('script');b.type='module';b.textContent=a.textContent;a.replaceWith(b)}};document.hidden?run():requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(run,30)))})()</script>`;
let total = 0, order = 0;
for (const g of groups) for (const p of g.pages) {
  const src = path.join(ROOT, p.dir), file = built.find(f => path.dirname(f) === p.dir); if (!file) throw Error(p.dir + '에 html이 없습니다. node site/pages.mjs로 먼저 짓습니다');
  let html = fs.readFileSync(path.join(ROOT, file), 'utf8'); const k = html.lastIndexOf('</body>'); if (k < 0) throw Error(file + '에 </body>가 없습니다'); html = html.slice(0, k) + HOME + WAIT(p) + html.slice(k); const m0 = html.length; html = html.replace(/<script type="module"[^>]*>/, () => '<script type="text/later">'); if (html.length === m0) throw Error(file + '에서 본 스크립트를 찾지 못했습니다');
  const dir = path.join(OUT, p.slug), url = `${URL_}/${p.slug}/`; fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'page.html'), html); for (const t of ['day', 'night']) fs.copyFileSync(path.join(src, `preview_${p[t]}.jpg`), path.join(dir, t + '.jpg'));
  p.raw = Buffer.byteLength(html); p.zip = zlib.gzipSync(html).length; p.order = order++; total += p.raw;
  fs.writeFileSync(path.join(dir, 'index.html'), head(p.name, p.text, url, url + 'day.jpg', '../') + `
<body class="open"><main style="--pos:${p.pos || '50% 50%'}"><img src="day.jpg" alt=""><h1>${esc(p.name)}</h1><p>${esc(p.text)}</p><progress max="1" value="0" aria-label="내려받기"></progress><p id="say">내려받는 중</p><noscript><p>이 화면은 자바스크립트가 켜져 있어야 열립니다.</p></noscript></main>
<script type="module">
// 모델이 든 페이지를 받으면서 진행을 보여 주고, 다 받으면 이 문서를 그 페이지로 바꾼다
const RAW = ${p.raw}, bar = document.querySelector('progress'), say = document.getElementById('say'), back = '<a href="../">목록으로 돌아가기</a>';
(async () => {
  if (!document.createElement('canvas').getContext('webgl2')) { say.innerHTML = '이 브라우저나 기기에서는 3D 화면(WebGL 2)을 열 수 없습니다. ' + back; return; }
  try {
    const r = await fetch('page.html'); if (!r.ok) throw Error(r.status); const rd = r.body.getReader(), parts = []; let got = 0; const t0 = performance.now();
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; const f = Math.min(1, got / RAW); bar.value = f / 2; const s = (performance.now() - t0) / 1e3, left = Math.ceil(s / f * (1 - f)); say.textContent = '내려받는 중 ' + Math.round(f * 100) + '%' + (s > 1.5 && left > 1 ? ', ' + left + '초쯤 남음' : ''); }
    say.textContent = '화면을 준비하는 중입니다'; const text = await new Blob(parts).text(); document.open(); document.write(text); document.close();
  } catch (e) { say.innerHTML = '페이지를 받지 못했습니다. 인터넷 연결을 확인한 뒤 <a href="">다시 열어 주세요</a>. ' + back; }
})();
</script></body></html>`);
}
const card = p => `<li style="--i:${p.order % 9};--pos:${p.pos || '50% 50%'}"><a href="${p.slug}/"><div class="pic"><img src="${p.slug}/day.jpg" alt="" ${p.order > 5 ? 'loading="lazy" ' : ''}decoding="async"><img class="n" src="${p.slug}/night.jpg" alt="" loading="lazy" decoding="async"></div><h3><b>${esc(p.name)}</b><small>${mb(p.zip)}MB</small></h3><p>${esc(p.text)}</p></a></li>`;
fs.writeFileSync(path.join(OUT, 'index.html'), head(NAME, INTRO, URL_ + '/', `${URL_}/${groups[0].pages[0].slug}/day.jpg`, '') + `
<body><script>
const KST = new Date(Date.now() + 9 * 36e5), HM = [KST.getUTCHours(), KST.getUTCMinutes()]; document.body.classList.toggle('night', HM[0] < 6 || HM[0] >= 18);
</script>
<header class="wrap"><div><h1>${NAME}</h1><p>${INTRO}</p></div>
<div class="sky"><span id="now"></span><div role="group" aria-label="미리보기의 때"><button id="d">낮</button><button id="n">밤</button></div></div></header>
<nav aria-label="묶음"><div class="wrap">${groups.map((g, i) => `<a href="#g${i}">${esc(g.group)}</a>`).join('')}</div></nav>
<main class="wrap">${groups.map((g, i) => `<section id="g${i}"><h2>${esc(g.group)}</h2><ul>${g.pages.map(card).join('\n')}</ul></section>`).join('\n')}</main>
<footer><div class="wrap"><p>제목 옆의 숫자는 여는 데 내려받는 크기입니다. 3D 화면은 보는 기기에서 그리므로 최근 컴퓨터에서 가장 매끄럽습니다.</p>
${COUNT && '<p>방문 수는 <a href="https://www.goatcounter.com">GoatCounter</a>로 셉니다. 쿠키는 쓰지 않고, 본 페이지와 쓴 기능, 들어온 곳, 브라우저와 화면 크기, 나라 같은 통계만 남깁니다.</p>'}
<p>모델과 소스는 <a href="${REPO}">GitHub</a>에 있습니다. 모델은 <a href="${REPO}/blob/main/LICENSE-MODELS">CC BY 4.0</a>, 코드는 <a href="${REPO}/blob/main/LICENSE">MIT</a>로 쓸 수 있습니다. 지도와 지형 자료의 출처는 <a href="${REPO}/blob/main/THIRD-PARTY-NOTICES.md">자료 안내</a>에 적었습니다.</p>
<p>실제 건축물의 디자인과 이름, 상표에 대한 권리는 각 권리자에게 있습니다. 저작권이 있는 조형물은 옮기지 않고 새로 디자인했습니다.</p></div></footer>
<script>
const $ = i => document.getElementById(i), set = v => { document.body.classList.toggle('night', v); $('d').setAttribute('aria-pressed', !v); $('n').setAttribute('aria-pressed', v); };
$('now').textContent = '지금 한국은 ' + HM.map(v => String(v).padStart(2, '0')).join(':'); set(document.body.classList.contains('night')); $('d').onclick = () => set(false); $('n').onclick = () => set(true);
</script></body></html>`);
console.log(`${order}개 페이지, ${(total / 1e6).toFixed(0)}MB -> ${OUT}`);
