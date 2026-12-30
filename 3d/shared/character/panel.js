// 화면의 단추, 조이스틱, 조작 안내. 켜 있는 동안 페이지의 조작판을 접는다
import { toggleEyes } from './camera.js';

// 좁은 화면에서는 단추를 조작판 위에 띄워 조작판의 높이를 바꾸지 않는다
export const CSS = `@layer page{#hero-pad{position:fixed;inset:0;pointer-events:none;display:none;z-index:2;user-select:none;-webkit-user-select:none}body.hero #hero-pad{display:block}body.hero :is(#keys,.hero-btn[aria-pressed=true]){display:none}body.hero:not(.hero-open) .hero-btn{display:none}
#hero-tip{position:absolute;padding:8px 12px;border-radius:10px;background:#12151cc7;color:var(--ink);font-size:12px;line-height:1.65;max-width:calc(100vw - 28px);transition:opacity .8s}#hero-tip.off{opacity:0}
#hero-bar{display:none;gap:6px;flex:none}body.hero #hero-bar{display:flex}#hero-help{width:32px;padding:0}body.hero #panel{z-index:3}body.hero:not(.hero-open) #panel{width:min(640px,calc(100vw - 24px));padding:7px 12px}body.hero:not(.hero-open) #panel>:not(:first-child),body.hero:not(.hero-open) #track .marks{display:none}body.hero:not(.hero-open) :is(#play,#style-open){width:auto;min-width:44px;padding:0 9px}@media(min-width:641px){body.hero:not(.hero-open) #panel{width:min(640px,calc(100vw - 308px))}}@media(max-width:700px){body.hero:not(.hero-open) #play{display:none}body.hero #panel .row{gap:6px}#hero-bar{gap:4px}}@media(max-width:640px){body.hero-open #panel .row{flex-wrap:wrap}body.hero-open #track{min-width:150px}body.hero-open #hero-bar{margin-left:auto}}@media(max-height:500px){body.hero-open #hero-tip{opacity:0}}
#hero-pad button{position:absolute;pointer-events:auto;touch-action:none;background:#12151c99;border:1px solid #ffffff55;border-radius:50%;width:60px;height:60px;padding:0;font-size:13px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}#hero-pad button.dn{background:var(--ink);color:#12151c}
#hero-stick{position:absolute;pointer-events:auto;touch-action:none;width:118px;height:118px;border-radius:50%;background:#12151c66;border:1px solid #ffffff55}#hero-stick i{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:#f3efe6cc;box-shadow:0 2px 10px #0006}
#hero-say{position:absolute;left:50%;top:20%;transform:translateX(-50%);padding:7px 14px;border-radius:16px;background:#12151ccc;color:var(--ink);font-size:13px;white-space:nowrap;opacity:0;transition:opacity .25s}#hero-say.on{opacity:1}
#hero-stick,#hero-pad button{display:none}@media(pointer:coarse),(max-width:640px){body:not(.hero-open) :is(#hero-stick,#hero-pad button){display:block}#hero-say{top:36%}}
.hero-btn.up{position:absolute;right:0;top:-40px;background:var(--panel)}@media(max-width:1000px){.hero-btn{position:absolute;right:0;top:-40px;background:var(--panel)}.hero-btn+.hero-btn{top:-80px}}}`;
const el = (t, id, up) => {
  const e = document.createElement(t);
  if (id) e.id = id;
  up.append(e);
  return e;
};

export function ui(C) {
  if (C.box_) {
    document.body.append(C.box_);
    C.row.append(C.bar);
    place(C);
    return;
  }
  const box = (C.box_ = el('div', 'hero-pad', document.body)), st = el('div', 'hero-stick', box), k = el('i', '', st),
    fly = C.mode === 'fly';
  let id = null;
  const move = e => {
    const r = st.getBoundingClientRect(), x = (e.clientX - r.left - 59) / 48, y = (e.clientY - r.top - 59) / 48,
      l = Math.max(1, Math.hypot(x, y));
    C.st.x = x / l;
    C.st.y = -y / l;
    k.style.transform = `translate(${(x / l) * 38}px,${(y / l) * 38}px)`;
  };
  st.addEventListener('pointerdown', e => {
    id = e.pointerId;
    st.setPointerCapture(id);
    move(e);
    e.preventDefault();
  });
  st.addEventListener('pointermove', e => {
    if (e.pointerId === id) move(e);
  });
  for (const n of ['pointerup', 'pointercancel'])
    st.addEventListener(n, e => {
      if (e.pointerId !== id) return;
      id = null;
      C.st.x = C.st.y = 0;
      k.style.transform = '';
    });
  const hold = (t, key) => {
    const b = el('button', '', box);
    b.textContent = t;
    b.type = 'button';
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      b.classList.add('dn');
      C.pad[key] = true;
      if (key === 'up') C.tap = true;
      b.setPointerCapture(e.pointerId);
    });
    for (const n of ['pointerup', 'pointercancel'])
      b.addEventListener(n, () => {
        b.classList.remove('dn');
        C.pad[key] = false;
      });
    return b;
  };
  C.pads = [hold(fly ? '오르기' : '뛰기', 'up'), hold(fly ? '내려가기' : '앉기', 'down')];
  const e = (C.eyeBtn = el('button', '', box));
  e.type = 'button';
  e.textContent = '눈';
  e.title = '동물의 눈으로 보기';
  e.onclick = () => toggleEyes(C);
  C.pads.push(e);
  const touch = matchMedia('(pointer:coarse)').matches, tip = (C.tip = el('div', 'hero-tip', box));
  tip.innerHTML = touch
    ? fly
      ? '왼쪽 원을 밀어 날기 · 끝까지 밀면 빠르게<br>' +
        (C.K.stoop ? '끝까지 민 채 내려가기를 누르면 내리꽂기<br>' : '') +
        '내려가기를 누르고 있으면 ' +
        (C.K.float ? '땅이나 물에 ' : C.K.wade ? '땅이나 얕은 물에 ' : '') +
        '내려앉기<br>' +
        (C.K.dance ? '앉아서 내려가기를 누르고 있으면 춤추기<br>' : '') +
        '화면을 끌면 둘러보기'
      : '왼쪽 원을 밀어 걷기 · 끝까지 밀면 달리기<br>' +
        (C.climb && C.tops !== false ? '벽 앞에서 계속 밀면 지붕까지 오르기<br>' : '') +
        '화면을 끌면 둘러보기'
    : fly
      ? 'W 날갯짓 · A D 방향 · S 제자리 날기<br>Space 오르기 · Shift 빠르게 · V 새의 눈<br>' +
        (C.K.stoop ? 'Shift+Q 내리꽂기 · ' : '') +
        'Q를 누르고 있으면 ' +
        (C.K.float ? '땅이나 물에 ' : C.K.wade ? '땅이나 얕은 물에 ' : '') +
        '내려앉기<br>앉아서 W ' +
        (C.K.walk ? '걷기' : '깡충 뛰기') +
        (C.K.float ? '나 헤엄치기' : '') +
        (C.K.dance ? ' · Q 춤추기' : '') +
        ' · Space 날아오르기<br>끌면 둘러보기 · H 이 안내 · Esc 나가기'
      : 'W A S D 걷기 · Shift 달리기 · Space 뛰어오르기<br>C 앉기 · V 고양이의 눈 · 끌면 둘러보기<br>' +
        (C.climb && C.tops !== false ? '벽 앞에서 계속 밀면 지붕까지 오르기<br>' : '') +
        'H 이 안내 · Esc 나가기';
  // 조작판은 첫 줄(시각과 화풍)만 남기고 접는다. 그 끝에 안내, 펴기, 나가기 단추를 둔다. 끄면 뺀다(줄에 든 것의 수에 따라 모양이 바뀌는 화면이 있다)
  const panel = document.getElementById('panel'), bar = (C.bar = el('div', 'hero-bar', (C.row = panel.querySelector('.row') ?? panel))),
    add = (t, id, title, f) => {
      const b = el('button', id, bar);
      b.type = 'button';
      b.textContent = t;
      b.title = title;
      b.onclick = () => {
        b.blur();
        f();
      };
      return b;
    };
  C.helpBtn = add('?', 'hero-help', '조작 안내(H)', () => hint(C, !C.tipOn, 10));
  C.helpBtn.setAttribute('aria-label', '조작 안내');
  C.moreBtn = add('더 보기', 'hero-more', '시점과 그 밖의 단추를 모두 편다', () => fold(C, document.body.classList.contains('hero-open')));
  C.moreBtn.setAttribute('aria-expanded', false);
  add('나가기', 'hero-exit', '켜기 전의 화면으로 돌아간다(Esc)', () => C.stop());
  addEventListener('resize', () => C.on && place(C));
  place(C);
}

// 넓은 화면에서는 접은 조작판의 양옆에, 좁은 화면에서는 그 위에 조이스틱과 단추를 놓는다
export function place(C) {
  const h = document.getElementById('panel').offsetHeight, y = innerWidth > 640 ? 14 : h + 22,
    s = document.getElementById('hero-stick').style;
  s.left = '14px';
  s.bottom = y + 'px';
  const P = [[14, 0], [82, 0], [14, 68]];
  C.pads.forEach((b, i) => {
    b.style.right = P[i][0] + 'px';
    b.style.bottom = y + P[i][1] + 'px';
  });
  const c = document.getElementById('clock').getBoundingClientRect();
  C.tip.style.left = Math.min(c.left, 28) + 'px';
  {
    const t = C.tip.style, e = document.getElementById('credit')?.getBoundingClientRect();
    t.top = c.bottom + 10 + 'px';
    if (e && C.tip.getBoundingClientRect().right > e.left && c.bottom < e.bottom) t.top = e.bottom + 8 + 'px';
  }
  C.sink = C.back.k * h + Math.max(0, h - innerHeight * .35) * .4;      // 펴서 낮은 화면을 많이 가리면 몸을 더 올린다
}

// 조작판을 접거나(true) 편다
export function fold(C, shut = true) {
  const b = document.body.classList;
  if (!C.on || shut !== b.contains('hero-open')) return;
  b.toggle('hero-open', !shut);
  C.moreBtn.textContent = shut ? '더 보기' : '접기';
  C.moreBtn.setAttribute('aria-expanded', !shut);
  place(C);
}

// 조작 안내를 보이거나 감춘다. 움직인 시간이 secs초를 넘으면 스스로 사라진다
export function hint(C, on, secs) {
  C.tipOn = on;
  C.told = secs;
  C.tip.classList.toggle('off', !on);
  C.tip.setAttribute('aria-hidden', !on);
  C.helpBtn.setAttribute('aria-pressed', on);
}

// 짧은 안내를 화면 위쪽에 잠깐 띄운다
export function say(C, t, keep) {
  if (!C.box_ || (!keep && C.t - (C.said ?? -9) < 5)) return;
  C.said = C.t;
  const e = (C.note ??= el('div', 'hero-say', C.box_));
  if (e.textContent !== t) e.textContent = t;
  if (e.classList.contains('on')) return;
  e.setAttribute('role', 'status');
  e.classList.add('on');
}
