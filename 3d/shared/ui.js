import './page.css';
import { named, say, tip } from './locale.js';
// 화면 아래 조작판과 시계. 글(label, title, text)은 locales/의 이름('묶음.이름')이나 그대로 보일 글이다. vars는 글 속의 {자리}에 넣을 값
export const $ = s => document.querySelector(s), q = new URLSearchParams(location.search);
export const btn = (box, label, fn, cls, title, vars) => { const b = document.createElement('button'); say(b, label, vars); if (cls) b.className = cls; if (title) tip(b, title, vars); b.onclick = () => fn(b); $(box).append(b); return b; };
// 고르는 단추들 가운데 test(단추)가 참인 것만 눌린 모습으로
export const mark = (sel, test) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', test(b)));
export const markView = n => mark('#views button[data-v]', b => b.dataset.v === n);
// 켜고 끄는 단추. flip()은 바꾼 뒤의 상태를 돌려준다
export const toggle = (box, label, on, flip) => { const b = btn(box, label, () => b.setAttribute('aria-pressed', flip())); b.setAttribute('aria-pressed', on); return b; };
// 조명 색: 첫 단추(auto)는 pick(null), 나머지는 pick(이름). 눌린 모습은 markColor로 맞춘다
export function colorChips(COL, pick, { auto = 'ui.auto', autoTitle, rgb = c => c, title = n => named('color', n) } = {}) {
  btn('#colors', auto, () => pick(null), '', autoTitle); for (const n in COL) { const b = btn('#colors', '', () => pick(n), 'chip', title(n)); b.dataset.c = n; b.style.setProperty('--c', `rgb(${rgb(COL[n]).map(v => 255 * Math.pow(v, .45)).join(',')})`); }
}
export const markColor = color => mark('#colors button', b => (b.dataset.c || null) === color);

// 정지·재생 단추(#play)의 글. 시각 막대가 없는 페이지가 스스로 만든 단추에도 쓴다
export const showPlay = v => { say($('#play'), v ? 'ui.stop' : 'ui.play'); $('#play').setAttribute('aria-pressed', v); };
// 설명 카드(#card)를 접고 펴는 단추(#fold). folded: 접은 채로 시작할지(휴대폰)
export function foldCard(folded) {
  const b = $('#fold'), show = f => { $('#card').classList.toggle('fold', f); say(b, f ? 'ui.unfold' : 'ui.fold'); b.setAttribute('aria-expanded', !f); };
  b.onclick = () => show(!$('#card').classList.contains('fold')); show(!!folded);
}
// 시각 막대와 정지·재생(단추, 스페이스). 막대를 움직이면 멈춘다. setPlay를 돌려준다
export function timeBar({ playing, onPlay, onHour }) {
  const range = $('#hour'), play = $('#play'), setPlay = v => { playing = v; onPlay(v); showPlay(v); };
  setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { onHour(+range.value % 24); setPlay(false); };
  addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } }); return setPlay;
}
// 시계는 step분 단위로 보인다
export function showTime(hour, text, step = 10, vars) { $('#hour').value = hour; const m = Math.floor(hour * 60 + 1e-6); $('#clock b').textContent = String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60 / step) * step).padStart(2, '0'); say($('#clock span'), text, vars); }
// 화면을 잠깐 어둡게 하고 f로 장면을 바꾼다
export const cutTo = f => { const c = $('#cut').style; c.transition = 'none'; c.opacity = 1; f(); requestAnimationFrame(() => requestAnimationFrame(() => { c.transition = ''; c.opacity = 0; })); };
export const ready = () => $('#msg').classList.add('done');
