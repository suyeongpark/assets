// 캡처: 지금 보는 화면을 PNG 파일로 내려받는다. 조작판과 시계, 이름표는 들어가지 않고 화풍은 보이는 그대로 들어간다
//   captureButton(comp, box)      box에 사진기 단추를 붙이고 P 키를 잇는다. style.js가 '화풍' 단추 옆에 붙이므로 페이지에서 따로 부를 것은 없다
//   capture(comp)                 단추 없이 바로 찍는다. 파일을 내려받기 시작하면 끝나는 약속을 돌려준다
// 지도 자료를 쓴 페이지는 출처(#credit)를 그림의 오른쪽 아래에 작게 적는다. 지도에서 만든 그림을 나눌 때 출처를 밝혀야 하기 때문이다
import { say } from './locale.js';
const pad = n => String(n).padStart(2, '0'), name = (d = new Date()) => `${document.title.replace(/[\\/:*?"<>|]+/g, ' ').trim()} ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`;

// 그림 버퍼는 화면에 나간 뒤 비워지므로, 페이지가 한 화면을 그린 바로 뒤에 옮긴다. 바뀐 것이 없어 그리지 않은 화면이면 한 번 그린다
const frame = comp => new Promise(done => {
  const own = Object.hasOwn(comp, 'render'), old = comp.render; let drawn = false; comp.render = function (...a) { drawn = true; return old.apply(this, a); };
  requestAnimationFrame(() => { if (own) comp.render = old; else delete comp.render; if (!drawn) comp.render(); const from = comp.renderer.domElement, c = document.createElement('canvas'); c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0); done(c); });
});

// 출처를 여러 줄로 나누어 적는다
function sign(c) {
  const text = document.getElementById('credit')?.textContent.replace(/\s+/g, ' ').trim(); if (!text) return; const g = c.getContext('2d'), k = c.width / innerWidth, size = Math.max(9, Math.min(11, innerWidth / 60)) * k, L = ['']; g.font = `500 ${size}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",system-ui,sans-serif`; g.textAlign = 'right'; g.textBaseline = 'bottom';
  for (const w of text.split(' ')) { const s = L.at(-1) ? `${L.at(-1)} ${w}` : w; if (L.at(-1) && g.measureText(s).width > c.width * .6) L.push(w); else L[L.length - 1] = s; }
  g.shadowColor = '#000c'; g.shadowBlur = 4 * k; g.fillStyle = '#fffd'; L.reverse().forEach((s, i) => g.fillText(s, c.width - 12 * k, c.height - 10 * k - i * size * 1.35));
}

export async function capture(comp) {
  const c = await frame(comp); sign(c); const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (!blob) return; const a = document.createElement('a'), url = a.href = URL.createObjectURL(blob); a.download = name(); a.click(); setTimeout(() => URL.revokeObjectURL(url), 6e4);
}

export function captureButton(comp, box) {
  const b = document.createElement('button'); b.id = 'snap'; say(b, 'ui.snapKey', null, 'title'); say(b, 'ui.snap', null, 'aria-label'); b.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.5h3.2l1.5-2.3h5.6l1.5 2.3h3.2v9.3h-15z"/><circle cx="10" cy="11" r="3"/></svg>'; box.append(b);
  let busy = false; const snap = async () => { if (busy) return; busy = true; b.classList.add('on'); try { await capture(comp); } finally { busy = false; setTimeout(() => b.classList.remove('on'), 500); } }; b.onclick = snap;
  addEventListener('keydown', e => { if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) snap(); }); return b;
}
