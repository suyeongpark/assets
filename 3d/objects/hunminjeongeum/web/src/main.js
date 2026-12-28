import * as THREE from 'three';
import raw from './book.bin.gz?b64';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide, readPack, polarAbove } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { makeBook, HAE_S, EON_S } from './book.js';
import { makeRoom, makeEnv } from './room.js';
import { makeLab, SHAPES, ADD } from './lab.js';
import { makeInk } from './ink.js';
import { HAE, EON } from './curve.js';
import { paperUniforms } from './paper.js';
import { draw } from './jamo.js';

const P = await readPack(raw), { D } = P, renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .004, 14); scene.background = new THREE.Color(0x060505);
const base = paperUniforms(P), B = { hae: makeBook(P, base, HAE, HAE_S), eon: makeBook(P, base, EON, EON_S) }; P.U = B.hae.U; const room = makeRoom(), lab = makeLab(P), env = makeEnv(renderer), ink = makeInk(P); scene.add(B.hae.group, B.eon.group, room.group, lab.group);
// 두 책은 같은 방식으로 다룬다. goal: 넘긴 장 수(0 덮음 ~ end 끝, 표지도 한 장으로 센다). segs [처음, 끝, 풀이, 덧붙임, 불확실, 갈래], secs [이름, 첫 구절, 면]
Object.assign(B.hae, { key: 'hae', segs: D.segs, secs: D.secs, goal: 0, dirty: true, end: HAE.NL - 1, cover: '훈민정음' }); Object.assign(B.eon, { key: 'eon', segs: D.eon.segs, secs: D.eon.secs, goal: 0, dirty: true, end: EON.NL - 1, cover: '훈민정음 언해' }); let cur = B.hae;
const { comp, bloom } = makeComposer(renderer, scene, camera, .22, .55, .92); comp.insertPass(cleanPass(), 1);
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { minDistance: .035, maxDistance: 1.55 }), T = ctl.target, compact = () => innerWidth <= 640; const syncCompact = () => document.body.classList.toggle('compact', compact()); syncCompact(); addEventListener('resize', syncCompact);
const { px, size } = fitWindow({ renderer, comp, camera, fov: p => p ? 44 : 35, lift: .42, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') });
const shade = () => { renderer.shadowMap.needsUpdate = true; };

// ── 책장 넘기기. mode: book 한 권 읽기(cur), eon 두 책 비교, why 글자의 원리, make 글자 만들기
let hold = null, mode = 'book', sel = -1, hover = -1; const secOf = (i, b = cur) => { let k = 0; b.secs.forEach((s, j) => { if (s[1] <= i) k = j; }); return k; };
const showAt = pg => (pg >> 1) + 1 + (pg & 1), segAt = (ch, b = cur) => b.segs.findIndex(s => ch >= s[0] && ch < s[1]), jang = pg => `${(pg >> 1) + 1}장 ${pg & 1 ? '뒤' : '앞'}`;
function stepLeaves(b, dt) {
  const u = b.u, goal = b.goal, NL = b.C.NL; if (hold?.b === b) { if (Math.abs(u[hold.i] - hold.u) > 1e-4) { u[hold.i] += (hold.u - u[hold.i]) * (1 - Math.exp(-dt * 22)); b.dirty = true; } return; }
  let left = 0; for (let i = 0; i < NL - 1; i++) left += Math.abs((i < goal ? 1 : 0) - u[i]) > 0 ? 1 : 0; if (!left) return; const many = left > 3, dur = many ? .62 : 1.05, gap = left > 14 ? .06 : many ? .10 : .30;
  for (let i = 0; i < NL - 1; i++) if (i < goal && u[i] < 1 && (i === 0 || u[i - 1] - u[i] >= gap || u[i - 1] >= 1)) u[i] = Math.min(1, u[i] + dt / dur); for (let i = NL - 2; i >= 0; i--) if (i >= goal && u[i] > 0 && (i === NL - 2 || u[i] - u[i + 1] >= gap || u[i + 1] <= 0)) u[i] = Math.max(0, u[i] - dt / dur); b.dirty = true;
}
const moving = b => b.u.some((v, i) => i < b.end && v !== (i < b.goal ? 1 : 0)), instant = () => { for (const b of [B.hae, B.eon]) { for (let i = 0; i <= b.end; i++) b.u[i] = i < b.goal ? 1 : 0; b.dirty = true; } };
const firstCh = (n, b) => b.at.findIndex(c => c && c.p >= (n - 1) * 2 - (n > 1 ? 1 : 0)), secAt = (n, b = cur) => { const c = firstCh(n, b), i = segAt(c, b); return secOf(b === B.eon && b.segs[i][0] < c && b.segs[i + 1] ? i + 1 : i, b); }, where = b => b.goal === 0 ? '덮은 책' : b.goal === b.end ? `${b.C.N}장 뒤` : b.goal === 1 ? '1장 앞' : `${b.goal - 1}장 뒤 · ${b.goal}장 앞`;
const clock = (a, b) => { $('#clock b').textContent = a; $('#clock span').textContent = b; }, bar = (max, v, txt) => { const h = $('#hour'); h.max = max; h.value = v; h.setAttribute('aria-valuetext', txt); $('#prev').disabled = v === 0; $('#next').disabled = v === max; };
function go(n, keep) { const b = cur; n = Math.max(0, Math.min(b.end, n)); const ch = n !== b.goal && !keep; b.goal = n; if (ch) select(-1); if (mode !== 'book') return; const l = n === 0 ? [b.cover, '덮은 책'] : n === b.end ? [where(b), '마지막 장과 뒤표지 안쪽'] : [where(b), b.secs[secAt(n)][0]]; bar(b.end, n, l[0]); clock(...l); $('#toc').value = n ? String(n === b.end ? b.secs.length - 1 : secAt(n)) : 'c'; }

// ── 구절 고르기와 뜻풀이
const lit = (b, s) => { const H = b.U.uHi.value; H.x = s ? s[0] : 0; H.y = s ? s[1] : 0; }, glow = (b, s) => { const H = b.U.uHi.value; H.z = s ? s[0] : 0; H.w = s ? s[1] : 0; };
function select(i, show) { sel = i; const s = cur.segs[i]; lit(cur, s); if (s && show) { const a = showAt(cur.at[s[0]].p); if (cur.goal !== a) go(a, true); } if (mode === 'book') card(); }
// 글 속의 옛한글(첫가끝 낱자)은 글꼴이 없어도 보이게 그려 넣는다
const rich = (e, x) => { for (const [i, t] of x.split(/((?:[ᄀ-ᇿ]+[〮〯]?|[가-힣][ᆨ-ᇿ]*[〮〯])+)/).entries()) { if (!(i & 1)) { e.append(t); continue; } const a = e.className ? 13.5 : 16; for (const c of t.match(/[가-힣][ᆨ-ᇿ]*[〮〯]?|[ᄀ-ᅟ]?[ᅠ-ᆧ]*[ᆨ-ᇿ]*[〮〯]?/g)) if (c) e.append(draw(c, a, e.className === 'q' ? '#ffc9a0' : '#f3efe6')); } };
const box = $('#card'), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) rich(e, x); box.append(e); return e; }; let folded = innerWidth <= 640;
const title = t => { box.replaceChildren(); const h = el('h2'), s = document.createElement('span'); s.textContent = t; const b = document.createElement('button'); b.id = 'fold'; b.textContent = folded ? '펴기' : '접기'; b.onclick = () => { folded = !folded; b.textContent = folded ? '펴기' : '접기'; box.classList.toggle('fold', folded); }; h.append(s, b); box.classList.toggle('fold', folded); };
const cw = () => box.clientWidth - 34;
const inkOf = (b, c0, c1, o, big) => { const ids = [], sm = []; for (let c = c0; c < c1; c++) { const z = b === B.eon && D.eon.small[c] === '1'; if (z && big) continue; ids.push(b.at[c].id); sm.push(z); } return ink(ids, { ...o, small: sm }); };
const KD = ['한문에 토를 단 구절', '낱말 풀이', '우리말로 옮긴 구절'], bt = (t, f, dis) => { const b = document.createElement('button'); b.textContent = t; b.disabled = !!dis; b.onclick = f; return b; };
function card() {
  if (mode === 'why') return cardWhy(); if (mode === 'make') return cardMake(); if (mode === 'eon') return cardEon(); const b = cur, E = b === B.eon, s = b.segs[sel], goal = b.goal;
  if (!s) { title(goal ? '읽기' : E ? '훈민정음 언해본' : '훈민정음 해례본'); el('p', '', goal ? '글줄을 누르면 그 구절의 뜻이 여기에 나옵니다. 책장은 끌거나 단추, ← → 키로 넘깁니다.' : E ? '해례본 앞부분의 한문을 우리말로 옮긴 글입니다. 세조 5년(1459)에 펴낸 『월인석보』 권1 첫머리에 열다섯 장으로 실렸습니다. 이 모델은 그 열다섯 장을 따로 묶은 모습입니다.' : '세종 28년(1446)에 새 글자의 원리와 쓰는 법을 풀어 펴낸 책입니다. 이 모델은 간송미술관에 있는 책을 자료로 보고 새로 짠 것입니다.');
    if (E && goal) el('p', 'n', '큰 글자는 한문과 우리말 번역, 한자 옆의 작은 글자는 그 한자의 소리, 두 줄로 적은 글은 낱말 풀이입니다. 글자 왼쪽의 점은 소리의 높낮이입니다.'); if (E && !goal) el('p', 'n', '겉표지는 추정입니다. 따로 묶은 옛 책이 있다는 기록을 따라 해례본과 같은 방식으로 꾸몄습니다.');
    if (!E && (goal === 1 || goal === 2 || goal === 3)) el('p', 'n', '앞의 두 장은 1940년에 책이 나왔을 때 떨어져 없었습니다. 지금의 두 장은 뒤에 붓으로 써서 채운 것입니다.'); el('div', 'nav').append(bt(goal ? '이 장의 첫 구절' : '책 펴기', () => { if (!goal) { go(1); view('읽기'); card(); return; } select(segAt(Math.max(0, firstCh(goal, b)))); })); return; }
  title(b.secs[secOf(sel)][0]); if (E) el('p', 'k', KD[s[5]]); const n = s[1] - s[0]; box.append(inkOf(b, s[0], s[1], { size: n > 40 ? 19 : 25, width: cw() })); el('p', '', s[2]); if (s[3]) el('p', s[4] ? 'q' : 'n', (s[4] ? '확실하지 않은 곳: ' : '') + s[3]);
  const v = el('div', 'nav'), c = document.createElement('span'); c.textContent = jang(b.at[s[0]].p); v.append(bt('앞 구절', () => select(sel - 1, true), sel === 0), bt('다음 구절', () => select(sel + 1, true), sel === b.segs.length - 1), c);
}
// ── 두 책 비교. pairs: [언해본 처음, 끝, 해례본 처음, 끝], 짝이 없는 쪽은 -1
const PR = D.eon.pairs; let step = 0, diff = true, near = '나란히'; const lay = () => camera.aspect < 1 ? 'stack' : 'side', side = (p, b) => { const k = b === B.eon ? 0 : 2; return p[k] < 0 ? null : [p[k], p[k + 1]]; }, OT = { hae: B.eon, eon: B.hae };
const stepSec = k => { const p = PR[k]; return k === PR.length - 1 ? '맺는 제목' : p[0] < 0 ? D.secs[secOf(segAt(p[2], B.hae), B.hae)][0] : D.eon.secs[secOf(segAt(p[0], B.eon), B.eon)][0]; }, STOC = PR.reduce((a, p, k) => { const n = stepSec(k); if (!a.length || a[a.length - 1][0] !== n) a.push([n, k, p[0] < 0 ? '해례본에만' : p[2] < 0 ? '언해본에만' : '']); return a; }, []);
const hitStep = (b, ch) => PR.findIndex(p => { const s = side(p, b); return s && ch >= s[0] && ch < s[1]; });
function goStep(k, from) {
  step = Math.max(0, Math.min(PR.length - 1, k)); const p = PR[step]; for (const b of [B.eon, B.hae]) { const s = side(p, b); lit(b, s); if (s && b !== from) b.goal = showAt(b.at[s[0]].p); b.goal = Math.max(1, b.goal); }
  let t = 0; STOC.forEach((o, i) => { if (o[1] <= step) t = i; }); $('#toc').value = String(t); clock(stepSec(step), lay() === 'stack' ? `언해본 ${where(B.eon)} / 해례본 ${where(B.hae)}` : `언해본 ${where(B.eon)}  |  해례본 ${where(B.hae)}`); bar(PR.length - 1, step, stepSec(step)); card(); if (near !== '나란히') cmpView(near);
}
// 한 책을 끌어 넘기면 그 면의 첫 구절로 다른 책이 따라온다
function follow(b) { const c0 = Math.max(0, firstCh(b.goal, b)); let k = PR.findIndex(p => { const s = side(p, b); return s && s[0] >= c0 && showAt(b.at[s[0]].p) === b.goal; }); if (k < 0) k = hitStep(b, c0); diff = false; goStep(k < 0 ? step : k, b); }
function cardEon() {
  if (diff) { title('해례본과 언해본'); const d = el('div', 'dif'); for (const r of [['', '해례본', '언해본'], ['펴낸 때', '1446년', '1459년 『월인석보』 권1에 실림'], ['글', '한문', '한문에 토를 달고 우리말로 옮김'], ['장 수', '33장', '15장'], ['담긴 글', '서문, 예의, 해례, 정인지 서문', '서문, 예의, 중국말의 잇소리'], ['해례', '있음', '없음']]) r.forEach((x, i) => { const e = document.createElement(i ? 'span' : 'b'); e.textContent = x; d.append(e); });
    el('p', '', '언해본은 해례본을 줄인 책이 아닙니다. 해례본의 앞부분인 서문과 예의만 우리말로 옮기고, 낱말 풀이와 중국말의 잇소리 글자를 더했습니다. 글자를 만든 원리를 밝힌 해례는 해례본에만 있습니다.'); el('div', 'nav').append(bt('구절 견주기', () => { diff = false; goStep(step || 1); })); return; }
  const p = PR[step], h = side(p, B.hae), e = side(p, B.eon), t = (s, c) => { el('small', '', s); box.append(c); }; title(stepSec(step));
  if (h && e) t('해례본의 한문', inkOf(B.hae, h[0], h[1], { size: 22, width: cw() })); else el('p', 'q', e ? '언해본에만 있는 부분입니다. 해례본에는 짝이 되는 글이 없습니다.' : '해례본에만 있는 부분입니다. 언해본에는 옮겨지지 않아 짝이 되는 글이 없습니다.');
  if (e) { const S = B.eon.segs.filter(s => s[0] >= e[0] && s[1] <= e[1]), a = S.find(s => s[5] === 0), u = S.find(s => s[5] === 2) || a; t('언해본의 한문과 토', inkOf(B.eon, a[0], a[1], { size: 22, width: cw() }, true)); if (u !== a) t('언해본의 우리말', inkOf(B.eon, u[0], u[1], { size: 22, width: cw(), color: '#f0d9a4' }, true)); el('p', '', u[2]); for (const s of u === a ? [a] : [a, u]) if (s[3]) el('p', 'n', s[3]); }
  else { const i = segAt(h[0], B.hae), S = B.hae.segs[i], k = B.hae.secs.find(s => s[1] >= i && s[0] === stepSec(step)); el('p', '', SECT[stepSec(step)] || S[2]); el('p', 'n', `해례본 ${jang(k[2])}부터입니다. 구절마다의 뜻은 보기를 '해례본'으로 바꾸면 볼 수 있습니다.`); }
  const v = el('div', 'nav'); v.append(bt('앞 구절', () => goStep(step - 1), step === 0), bt('다음 구절', () => goStep(step + 1), step === PR.length - 1), bt('두 책의 차이', () => { diff = true; card(); }));
}
const SECT = { 제자해: '글자를 만든 원리를 밝힌 글입니다. 첫소리는 소리 내는 기관의 모양을, 가운뎃소리는 하늘과 땅과 사람을 본떴다고 적었습니다.', 초성해: '첫소리가 무엇인지 풀었습니다.', 중성해: '가운뎃소리와, 그것을 합쳐 쓰는 법을 풀었습니다.', 종성해: '끝소리와 받침 여덟 자를 풀었습니다.', 합자해: '첫소리, 가운뎃소리, 끝소리를 모아 글자를 이루는 법을 풀었습니다.', 용자례: '새 글자로 적은 우리말 낱말을 보기로 들었습니다.', '정인지 서문': '정인지가 책을 펴낸 뜻과 함께 만든 신하들의 이름을 적은 끝 글입니다.' };

// ── 글자의 원리
let why = 'organ', organ = 'ㄱ', addRow = 0, addStep = 0, vow = 0; const VW = [['ㆍ', '하늘을 본떴습니다. 둥근 점 하나입니다. 혀를 오그려 깊게 내는 소리입니다.'], ['ㅡ', '땅을 본떴습니다. 평평한 획입니다.'], ['ㅣ', '사람을 본떴습니다. 선 획입니다.'], ['ㅗ', 'ㆍ와 ㅡ가 만났습니다. 하늘이 땅 위에 있습니다.'], ['ㅏ', 'ㅣ와 ㆍ가 만났습니다. 하늘이 사람의 바깥쪽에 있습니다.'], ['ㅜ', 'ㅡ와 ㆍ가 만났습니다. 하늘이 땅 아래에 있습니다.'], ['ㅓ', 'ㆍ와 ㅣ가 만났습니다. 하늘이 사람의 안쪽에 있습니다.'], ['ㅛ', 'ㅗ에 점을 하나 더했습니다. ㅣ에서 시작해 ㅗ로 가는 소리입니다.'], ['ㅑ', 'ㅏ에 점을 하나 더했습니다.'], ['ㅠ', 'ㅜ에 점을 하나 더했습니다.'], ['ㅕ', 'ㅓ에 점을 하나 더했습니다.']];
const ADDT = ['ㄱ에 획을 더하면 더 센 소리 ㅋ이 됩니다. ㆁ은 어금닛소리이지만 목구멍소리에 가까워 ㅇ에서 모양을 땄습니다.', 'ㄴ에 획을 더해 ㄷ, 다시 더해 ㅌ이 됩니다. ㄹ도 혀의 모양이지만 획을 더한 뜻은 없다고 적혀 있습니다.', 'ㅁ에서 ㅂ, ㅍ으로 갑니다. 여기서는 획이 붙는 자리가 조금씩 바뀝니다.', 'ㅅ에 획을 더해 ㅈ, 다시 더해 ㅊ이 됩니다. ㅿ도 이의 모양이지만 획을 더한 뜻은 없습니다.', 'ㅇ에 획을 더해 ㆆ, 다시 더해 ㅎ이 됩니다.'];
const set = (label, list, cur, fn) => { if (label) el('h3', '', label); const d = el('div', 'set'); for (const x of list) { const [k, t] = Array.isArray(x) ? x : [x, x], b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', k === cur); b.onclick = () => fn(k); d.append(b); } return d; };
let timer = 0; function playAdd() { clearTimeout(timer); lab.add(addRow, addStep); shade(); if (addStep < ADD[addRow].length - 1) timer = setTimeout(() => { if (mode === 'why' && why === 'add') { addStep++; playAdd(); } }, addStep ? 2300 : 1100); }
function runWhy() { clearTimeout(timer); if (why === 'organ') lab.organ(organ); else if (why === 'add') { addStep = 0; playAdd(); } else lab.vowel(VW[vow][0]); shade(); }
function cardWhy() {
  title('글자의 원리'); set('', [['organ', '소리 내는 모양'], ['add', '획 더하기'], ['vowel', '하늘, 땅, 사람']], why, k => { why = k; runWhy(); cardWhy(); });
  if (why === 'organ') { const S = SHAPES[organ]; set('첫소리의 다섯 바탕', Object.keys(SHAPES), organ, k => { organ = k; runWhy(); cardWhy(); }); el('p', '', S.name); el('p', '', S.text); box.append(ink(S.orig.replace(/、/g, ''), { size: 21, width: cw() })); el('p', 'n', '입을 옆에서 자른 모습이고 얼굴은 왼쪽을 봅니다. 붉은 획이 본뜬 자리입니다. 해례본에는 그림이 없고 글로만 적혀 있어, 혀와 목의 모습은 오늘날의 음성학 그림을 바탕으로 추정해 만들었습니다.'); }
  if (why === 'add') { set('획을 더하는 줄기', ADD.map((r, i) => [i, r.join(' → ')]), addRow, k => { addRow = k; runWhy(); cardWhy(); }); el('p', '', ADDT[addRow]); el('p', 'n', '제자해는 "소리가 조금 세므로 획을 더했다"고 적었습니다. 붉은 획이 새로 더한 획입니다.'); }
  if (why === 'vowel') { set('가운뎃소리 열한 자', VW.map((v, i) => [i, v[0]]), vow, k => { vow = k; runWhy(); cardWhy(); }); el('p', '', VW[vow][1]); el('p', 'n', '제자해는 ㅗ ㅏ ㅛ ㅑ를 양, ㅜ ㅓ ㅠ ㅕ를 음이라고 했습니다. 밝은 홀소리끼리, 어두운 홀소리끼리 어울리는 모음조화가 글자 모양에 담겨 있습니다.'); }
}
// ── 글자 만들기
let M = { cho: 'ㅎ', jung: 'ㅜ', jong: 'ㄴ', tone: 1 }; const CH = ['ㄱ', 'ㅋ', 'ㆁ', 'ㄷ', 'ㅌ', 'ㄴ', 'ㅂ', 'ㅍ', 'ㅁ', 'ㅈ', 'ㅊ', 'ㅅ', 'ㆆ', 'ㅎ', 'ㅇ', 'ㄹ', 'ㅿ'], CH2 = [['ㄱㄱ', 'ㄲ'], ['ㄷㄷ', 'ㄸ'], ['ㅂㅂ', 'ㅃ'], ['ㅈㅈ', 'ㅉ'], ['ㅅㅅ', 'ㅆ'], ['ㅎㅎ', 'ㆅ'], 'ㅸ', ['ㅅㄷ', 'ㅼ'], ['ㅂㅈ', 'ㅶ'], ['ㅂㅅㄱ', 'ㅴ']], JU = [...'ㆍㅡㅣㅗㅏㅜㅓㅛㅑㅠㅕ'], JU2 = [...'ㅘㅝㆎㅢㅚㅐㅟㅔㅙㅞ'], JO = [['', '없음'], 'ㄱ', 'ㆁ', 'ㄷ', 'ㄴ', 'ㅂ', 'ㅁ', 'ㅅ', 'ㄹ'], JO2 = ['ㅿ', ['ㄹㄱ', 'ㄺ'], ['ㄱㅅ', 'ㄳ']];
const KIND = { ㄱ: '어금닛소리', ㅋ: '어금닛소리', ㆁ: '어금닛소리', ㄷ: '혓소리', ㅌ: '혓소리', ㄴ: '혓소리', ㅂ: '입술소리', ㅍ: '입술소리', ㅁ: '입술소리', ㅈ: '잇소리', ㅊ: '잇소리', ㅅ: '잇소리', ㆆ: '목구멍소리', ㅎ: '목구멍소리', ㅇ: '목구멍소리', ㄹ: '반혓소리', ㅿ: '반잇소리', ㅸ: '입술가벼운소리' }, TONE = ['점 없음: 평성(낮은 소리)', '점 하나: 거성(높은 소리)', '점 둘: 상성(낮다가 높아지는 소리)'];
const EX = [['ᄀᆞᆯ〮', '갈대', 'ㄱ', 'ㆍ', 'ㄹ', 1], ['코ᇰ', '콩', 'ㅋ', 'ㅗ', 'ㆁ', 0], ['벌〯', '벌', 'ㅂ', 'ㅓ', 'ㄹ', 2], ['범〯', '호랑이', 'ㅂ', 'ㅓ', 'ㅁ', 2], ['ᄃᆞᆯ〮', '달', 'ㄷ', 'ㆍ', 'ㄹ', 1], ['별〯', '별', 'ㅂ', 'ㅕ', 'ㄹ', 2], ['붇', '붓', 'ㅂ', 'ㅜ', 'ㄷ', 0], ['ᄯᅡ〮', '땅', 'ㅅㄷ', 'ㅏ', '', 1], ['ᄢᅳᆷ〮', '틈', 'ㅂㅅㄱ', 'ㅡ', 'ㅁ', 1], ['ᄒᆞᆰ', '흙', 'ㅎ', 'ㆍ', 'ㄹㄱ', 0]];
const build = () => { lab.build(M); shade(); };
function cardMake() {
  title('글자 만들기'); const pick = k => v => { M[k] = v; const t = box.scrollTop; build(); cardMake(); box.scrollTop = t; };
  const w = EX.find(e => e[2] === M.cho && e[3] === M.jung && e[4] === M.jong && e[5] === M.tone); el('p', '', w ? `용자례나 합자해에 나오는 말입니다. 뜻: ${w[1]}` : '첫소리, 가운뎃소리, 끝소리를 골라 보세요.'); el('p', 'n', `첫소리 ${M.cho.length > 1 ? '합쳐 쓴 글자' : KIND[M.cho]}. ${'ㆍㅡㅗㅛㅜㅠㅘㅝㅚㅟㅢㆎㅙㅞ'.includes(M.jung) ? '둥글거나 누운 가운뎃소리는 첫소리 아래에 붙습니다.' : '선 가운뎃소리는 첫소리 오른쪽에 붙습니다.'} ${TONE[M.tone]}.`);
  set('책에 나오는 낱말', EX.map((e, i) => [i, e[1]]), EX.indexOf(w), i => { const e = EX[i]; M = { cho: e[2], jung: e[3], jong: e[4], tone: e[5] }; build(); cardMake(); });
  set('첫소리', CH, M.cho, pick('cho')); set('나란히 쓰기, 이어 쓰기', CH2, M.cho, pick('cho')); set('가운뎃소리', JU, M.jung, pick('jung')); set('합쳐 쓴 가운뎃소리', JU2, M.jung, pick('jung')); set('끝소리(여덟 자로 넉넉하다고 했습니다)', JO, M.jong, pick('jong')); set('그 밖의 끝소리', JO2, M.jong, pick('jong')); set('소리의 높낮이(방점)', [[0, '평성'], [1, '거성'], [2, '상성']], M.tone, pick('tone'));
}

// ── 시점. 가로와 세로 화면에서 담을 너비 w와 높이 h(m)로 거리를 정한다
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), fit = (w, h) => { const t = Math.tan(camera.fov * Math.PI / 360); return Math.max(h / 2 / t / (1 - Math.min(.34, $('#panel').offsetHeight / innerHeight * .9)), w / 2 / t / camera.aspect); }, wide = () => innerWidth > 640 && !folded ? .34 : 0;
const over = (x, z, w, h, tilt, az = 0, y = .012) => { const d = fit(w * (1 + wide()), h), t = V3(x + w * wide() * .5, y, z); return [t.clone().add(V3(Math.sin(az) * Math.sin(tilt), Math.cos(tilt), Math.cos(az) * Math.sin(tilt)).multiplyScalar(d)), t]; };
// 언해본은 책이 조금 커서 해례본의 시점을 그 비율만큼 넓힌다
const kx = () => cur.C.PW / .201, kz = () => cur.C.PH / .293, ov = (x, z, w, h, t) => over(x * kx(), z * kz(), w * kx(), h * kz(), t), kv = (x, y, z) => V3(x * kx(), y, z * kz());
const VIEWS = {
  전체: { sway: .5, at: () => { const p = compact(); return p ? [V3(.42, .78, 1.02), V3(0, 0, 0)] : [V3(.46, .56, 1.0), V3(.19, .02, 0)]; } },
  읽기: { open: 1, sway: .10, at: () => ov(0, .004, .43, .325, .20) },
  '왼쪽 면': { open: 1, sway: .12, at: () => ov(-.108, .004, .20, .30, .16) },
  '오른쪽 면': { open: 1, sway: .12, at: () => ov(.108, .004, .20, .30, .16) },
  '먹과 종이': { open: 1, sway: .5, at: () => { const g = cur.goal, t = g > cur.C.N ? V3(.1, .012, 0) : cur === B.eon ? cur.posOf(g, false, 10.6, 13.4) : cur.posOf(g, false, 8.6, 9.6); return [t.clone().add(V3(.010, .050, .036)), t]; } },
  '접힌 종이': { open: 1, sway: .35, at: () => { const y = cur === B.eon ? .002 : cur.goal > 17 ? .003 : .006; return [kv(-.268, .046, .222), kv(-.180, y + .004, .112)]; } },
  '꿰맨 등': { shut: 1, sway: .6, at: () => compact() ? [kv(.13, .20, .27), kv(-.02, .005, .05)] : [kv(.105, .125, .235), kv(-.012, .004, .055)] },
  '덮은 책': { shut: 1, sway: .5, at: () => { const d = fit(.27 * kx() * (1 + wide()), .33 * kz()), t = V3((-.10 + .13 * wide()) * kx(), .005, 0); return [t.clone().add(V3(.10, .84, .50).normalize().multiplyScalar(d * 1.06)), t]; } },
};
const LABV = () => { const w = wide() ? .36 : 0, d = fit(compact() ? mode === 'why' ? .80 : .62 : .88 * (1 + w), .58), t = V3(compact() ? 0 : .44 * w, .25, 0); return [t.clone().add(V3(.10, .05, 1).normalize().multiplyScalar(d)), t]; };
// 두 책을 놓은 자리와, 나란히 보거나 밝힌 구절만 가까이 보는 시점
const SPOT = { side: { hae: [.238, 0], eon: [-.224, 0] }, stack: { hae: [0, .176], eon: [0, -.168] } };
const CMP = { 나란히: () => lay() === 'stack' ? over(0, .022, .47, .82, .08) : over(.004, .004, 1.0, .40, .16), '언해본 가까이': () => closeTo(B.eon), '해례본 가까이': () => closeTo(B.hae) };
function closeTo(b) {
  const s = side(PR[step], b); if (!s) return CMP.나란히(); let x0 = 9, x1 = -9, z0 = 9, z1 = -9; const v = new THREE.Vector3(); for (let c = s[0]; c < s[1]; c++) { const p = b.at[c].p; if (showAt(p) !== b.goal) continue; const back = p & 1, q = back ? b.S.hb + b.at[c].x : b.S.fw - .33 - b.at[c].x, x = (back ? 1 : -1) * (b.C.PW - q / 100); v.set(b.group.position.x + x, 0, b.group.position.z + (b.S.ft + .34 + b.at[c].y) / 100 - b.C.PH / 2); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
  return over((x0 + x1) / 2, (z0 + z1) / 2, Math.max(.15, x1 - x0 + .05), Math.max(.20, z1 - z0 + .05), .16);
}
let fly = null, name = '읽기', sway = 0, az0 = 0, auto = q.get('spin') !== '0', dir = 1, idle = 0;
function flyTo([p, t], s, now) { keys?.stop(); sway = s; fly = flight(camera, T, p, t, now); if (now) { camera.position.copy(p); T.copy(t); } az0 = Math.atan2(p.x - t.x, p.z - t.z); }
function cmpView(n, now) { near = n; mark('#views button[data-c]', b => b.dataset.c === n); flyTo(CMP[n](), .07, now); }
function view(n, now) { const v = VIEWS[n]; if (mode !== 'book') setMode('book', cur, true); name = n; if (v.open && cur.goal === 0) go(1); if (v.shut) go(0); markView(n); flyTo(v.at(), v.sway, now); }
const LABM = m => m === 'why' || m === 'make', modeKey = () => mode === 'book' ? cur.key : mode === 'eon' ? 'both' : mode, pressed = () => { mark('#modes button', b => b.dataset.m === modeKey()); const lab = LABM(mode), c = mode === 'eon'; document.querySelectorAll('#views button').forEach(b => { b.style.display = b.dataset.v ? c ? 'none' : '' : b.dataset.c ? c ? '' : 'none' : ''; }); $('#turn').style.display = $('#keys').style.display = lab ? 'none' : ''; $('#views').style.display = $('#lights').style.display = lab ? 'none' : ''; $('#prev').textContent = c ? '앞 구절' : '앞 장'; $('#next').textContent = c ? '다음 구절' : '다음 장'; $('#hour').setAttribute('aria-label', c ? '구절 고르기' : '장 고르기'); };
const toc = () => { const t = $('#toc'), o = (v, x) => { const e = document.createElement('option'); e.value = v; e.textContent = x; t.append(e); }; t.replaceChildren(); if (mode === 'eon') STOC.forEach((s, i) => o(String(i), s[2] ? `${s[0]} · ${s[2]}` : s[0])); else { o('c', '겉표지'); cur.secs.forEach((s, i) => o(String(i), `${s[0]} · ${(s[2] >> 1) + 1}장`)); } };
// 책과 상을 놓는다. 비교할 때는 화면이 넓으면 나란히, 좁으면 위아래로
function place() { const c = mode === 'eon', lab = LABM(mode), l = c ? lay() : cur === B.eon ? 'eon' : 'one'; for (const b of [B.hae, B.eon]) { b.group.visible = !lab && (c || b === cur); const p = c ? SPOT[l][b.key] : [0, 0]; b.group.position.set(p[0], 0, p[1]); b.group.updateMatrixWorld(true); } lab_(lab); room.layout(l); light(lm); size(); }
const lab_ = on => { lab.group.visible = on; room.group.children.forEach(c => { if (!c.isLight) c.visible = !on; }); };
function setMode(m, b = cur, quiet) {
  if (m === mode && b === cur) return; const was = mode, old = cur, isLab = LABM(m); mode = m; cur = b; ctl.maxDistance = isLab ? 2.6 : m === 'eon' ? 2.4 : 1.55; clearTimeout(timer); select(-1); for (const x of [B.hae, B.eon]) { lit(x); glow(x); } hold = null; pressed(); toc();
  const cut = isLab !== LABM(was) || (m === 'eon') !== (was === 'eon') || m === 'book' && old !== cur; if (cut) cutTo(() => { if (m === 'eon') { diff = true; near = '나란히'; } if (m === 'book' && cur.goal === 0 && !VIEWS[name].shut) cur.goal = 1; place(); }); else place();
  if (m === 'why') { clock('글자의 원리', '제자해'); runWhy(); } else if (m === 'make') { clock('글자 만들기', '합자해'); build(); } else if (m === 'eon') { goStep(step); instant(); } else { go(cur.goal, true); instant(); } card(); if (quiet) return; if (m !== 'book' || LABM(was)) setPlay(false);
  if (isLab) flyTo(LABV(), .35, true); else if (m === 'eon') cmpView('나란히', cut); else view(cur.goal === 0 ? '덮은 책' : name === '전체' || VIEWS[name].shut ? '읽기' : name, cut);
}
// ── 조명
let lm = '촛불'; function light(m) {
  lm = m; const o = room.light(m); if (mode === 'why' || mode === 'make') { const s = room.spot; s.position.set(-.50, .95, 1.55); s.target.position.set(0, .22, 0); s.color.setRGB(1, .95, .86); s.angle = .42; s.penumbra = .7; s.intensity = 7.5; s.map = room.MODES.전시.map; s.shadow.camera.near = .5; s.shadow.camera.far = 3; s.shadow.radius = 3; room.fill.intensity = 0; s.updateMatrixWorld(); s.target.updateMatrixWorld(); room.show.visible = room.room.visible = room.desk.visible = false; scene.environment = env.전시; scene.environmentIntensity = .75; renderer.toneMappingExposure = 1; }
  else { scene.environment = env[m]; scene.environmentIntensity = o.env; renderer.toneMappingExposure = o.exp; } bloom.strength = m === '촛불' ? .24 : .08; mark('#lights button[data-l]', b => b.dataset.l === m); shade();
}

// ── 끌어서 넘기기와 누르기. 책 위에서 끌면 책장이, 그 밖에서는 시점이 움직인다
const rc = new THREE.Raycaster(), nd = new THREE.Vector2(), cv = renderer.domElement, ray = e => { nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); rc.setFromCamera(nd, camera); if (mode !== 'eon') { const h = cur.pick(rc.ray); if (h) h.b = cur; return h; } for (const b of [B.eon, B.hae]) { const h = b.pick(rc.ray); if (h) { h.b = b; return h; } } return null; }; let down = null;
const live = () => mode === 'book' || mode === 'eon';
cv.addEventListener('pointerdown', e => { idle = 0; down = null; if (!live() || e.button || !e.isPrimary) { if (hold) release(); return; } const h = ray(e); down = { x: e.clientX, y: e.clientY, h, id: e.pointerId, t: performance.now() }; if (h && !keys.free && h.q < h.b.C.PW * 100 - 2.6) { ctl.enabled = false; try { cv.setPointerCapture(e.pointerId); } catch {} } }, true);
cv.addEventListener('pointermove', e => {
  if (!down) { if (e.pointerType === 'mouse' && live() && !hold) { const h = ray(e), c = mode === 'eon', i = h?.ch === undefined ? -1 : c ? hitStep(h.b, h.ch) : segAt(h.ch); if (i !== hover) { hover = i; if (c) for (const b of [B.eon, B.hae]) glow(b, PR[i] && side(PR[i], b)); else glow(cur, cur.segs[i]); } cv.style.cursor = h ? h.ch !== undefined ? 'pointer' : 'grab' : ''; } return; }
  const dx = e.clientX - down.x; if (ctl.enabled || !down.h) return;
  if (!hold && Math.abs(dx) > 7) { setPlay(false); const b = down.h.b, goal = b.goal, u = b.u, fwd = dx > 0, i = fwd ? goal : goal - 1; if (i < (mode === 'eon' ? 1 : 0) || i > b.end - 1 || (down.h.back === fwd)) { down.dead = true; } else hold = { b, i, u: fwd ? 0 : 1, fwd, span: Math.max(150, Math.min(innerWidth * .55, 620)) }; if (hold) { for (let j = 0; j <= b.end; j++) if (j !== i) u[j] = j < goal ? 1 : 0; if (mode === 'book') select(-1); } }
  if (hold) hold.u = Math.min(1, Math.max(0, (hold.fwd ? 0 : 1) + dx / hold.span));
}, true);
function release(e) { if (hold) { const q = performance.now() - down?.t < 260 && Math.abs((e?.clientX ?? 0) - (down?.x ?? 0)) > 25, n = hold.fwd ? hold.u > .38 || q : hold.u > .62 && !q, b = hold.b, g = n ? hold.i + 1 : hold.i, same = g === b.goal; hold = null; if (mode === 'eon') { if (!same) { b.goal = g; follow(b); } } else { go(g); card(); } } }
const up = e => { if (down && !hold && !down.dead && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && live()) { const h = down.h; if (h?.ch !== undefined) { if (mode === 'eon') { const k = hitStep(h.b, h.ch); if (k >= 0) { diff = false; goStep(k, h.b); } } else select(segAt(h.ch)); if (folded && compact()) { $('#fold').click(); } } else if (h && mode === 'book' && cur.goal === 0) { go(1); if (VIEWS[name].shut) view('읽기'); else card(); } } release(e); down = null; ctl.enabled = !fly; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', () => { idle = 0; }, { passive: true });

// ── 조작판
let playing = false, wait = 0; const setPlay = v => { playing = v; wait = 0; $('#play').textContent = v ? '정지' : '재생'; $('#play').setAttribute('aria-pressed', v); }; $('#play').title = '저절로 넘기기'; $('#play').onclick = () => { if (!playing) { if (mode === 'eon') { diff = false; if (step >= PR.length - 1) goStep(0); else goStep(step); } else if (cur.goal >= cur.end) go(0); } setPlay(!playing); };
const turn = d => { setPlay(false); if (mode === 'eon') { diff = false; goStep(step + d); return; } const a = cur.goal; go(a + d); if (d > 0 && a === 0 && VIEWS[name].shut && mode === 'book') view('읽기'); card(); }; $('#prev').onclick = () => turn(-1); $('#next').onclick = () => turn(1); $('#hour').oninput = e => { setPlay(false); const n = +e.target.value; if (mode === 'eon') { diff = false; goStep(n); } else { go(n); card(); } };
$('#toc').onchange = () => { const v = $('#toc').value; setPlay(false); if (mode === 'eon') { diff = false; goStep(STOC[+v][1]); return; } if (v === 'c') { go(0); card(); return; } const s = cur.secs[+v]; go(showAt(s[2])); if (VIEWS[name].shut) view('읽기'); select(s[1]); };
for (const [k, l, m, b] of [['hae', '해례본', 'book', B.hae], ['eon', '언해본', 'book', B.eon], ['both', '비교', 'eon'], ['why', '글자의 원리', 'why'], ['make', '글자 만들기', 'make']]) btn('#modes', l, () => setMode(m, b)).dataset.m = k;
for (const n in VIEWS) btn('#views', n, () => view(n)).dataset.v = n; for (const n in CMP) btn('#views', n, () => { diff = false; if (n !== '나란히') goStep(step); cmpView(n); }).dataset.c = n; toggle('#views', '자동 회전', auto, () => { auto = !auto; return auto; }); for (const m in room.MODES) btn('#lights', m, () => light(m)).dataset.l = m;
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.code, inp = /INPUT|SELECT/.test(e.target.tagName) || !!e.target.closest?.('#styles'); if (k === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName) && live()) { e.preventDefault(); $('#play').click(); return; } if ((k === 'ArrowLeft' || k === 'ArrowRight' || k === 'PageUp' || k === 'PageDown') && !inp && live()) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) turn(k === 'ArrowLeft' || k === 'PageDown' ? 1 : -1); } if (k === 'Home' && !inp && live()) turn(-99); if (k === 'End' && !inp && live()) turn(99); }, true);
let keys = null; keys = moveKeys({ camera, ctl, ground: (x, z) => LABM(mode) ? -.2 : Math.abs(x) < room.half()[0] && Math.abs(z) < room.half()[1] ? .026 : -.24, box: [-1.55, 1.55, -1.0, 1.55, 1.5], walk: .10, max: .7, reach: .35, can: () => !fly, onStart: () => { sway = 0; }, solid: p => (mode === 'why' || mode === 'make') && p.z < .06 && Math.abs(p.x) < .45 && p.y < .55 }); $('#keys').textContent = '← → 책장 · W A S D 이동 · Q E 높이';

// ── 시작
// 처음에는 두 책 비교로 연다. 한 권을 가리키는 주소 옵션(book, p, v, seg)이 있으면 그 책을 편다
// 주소 옵션: book(hae, eon), p(넘긴 장), v, light, mode(why, make, eon=두 책 비교), pair(비교할 구절), seg, spin
if (q.get('book') === 'eon') cur = B.eon; light(q.get('light') || '촛불'); pressed(); toc(); place(); go(+(q.get('p') ?? 1)); instant(); for (const b of [B.hae, B.eon]) b.update(); size(); card(); view(q.get('v') || '읽기', true); if (VIEWS[name].shut) { cur.u.fill(0); cur.update(); }
{ const m = { both: 'eon', hae: 'book' }[q.get('mode')] || q.get('mode') || (['book', 'p', 'v', 'seg'].some(k => q.has(k)) ? '' : 'eon'); if (q.get('pair')) step = +q.get('pair'); if (m) setMode(m, cur); if (mode === 'eon' && q.get('pair')) { diff = false; goStep(step); instant(); } } if (q.get('seg') && mode === 'book') select(+q.get('seg'), true); let shape = lay(); addEventListener('resize', () => { if (mode === 'eon' && lay() !== shape) { shape = lay(); place(); cmpView(near, true); } shape = lay(); });
await warm(renderer, scene, camera, comp); shade(); let t0 = performance.now(), time = 0; const lim = new THREE.Spherical(), off = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - t0) / 1000); t0 = now; time += dt; px.tick(dt); idle += dt;
  if (playing && live() && !hold) { wait += dt; const c = mode === 'eon'; if (!(c ? moving(B.hae) || moving(B.eon) : moving(cur)) && wait > (c ? 4.2 : 2.6)) { wait = 0; if (c ? step >= PR.length - 1 : cur.goal >= cur.end) setPlay(false); else if (c) goStep(step + 1); else { go(cur.goal + 1); card(); } } }
  for (const b of [B.hae, B.eon]) if (b.group.visible) { stepLeaves(b, dt); if (b.dirty) { b.update(); shade(); b.dirty = false; } } if (lab.group.visible && lab.tick(dt)) shade(); room.tick(time, lab.group.visible);
  if (fly) { ctl.enabled = false; glide(fly, dt, 1.5, camera, T, d => Math.min(.12, d * .10)); if (fly.u >= 1) { fly = null; ctl.enabled = true; } camera.lookAt(T); }
  else { keys.move(dt); if (!keys.free) { if (auto && sway > 0 && !down && idle > 1.2) { off.subVectors(camera.position, T); lim.setFromVector3(off); let d = lim.theta - az0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (d > sway) dir = -1; if (d < -sway) dir = 1; const k = Math.min(1, Math.max(.12, (sway - Math.abs(d)) / sway * 2.2)); lim.theta += dir * dt * .06 * Math.min(1, sway * 3) * k; camera.position.copy(T).add(off.setFromSpherical(lim)); } ctl.maxPolarAngle = Math.min(1.53, polarAbove(camera, T, lab.group.visible ? -.02 : Math.abs(camera.position.x) < room.half()[0] + .02 && Math.abs(camera.position.z) < room.half()[1] + .02 ? .022 : -.2)); } else ctl.maxPolarAngle = Math.PI; ctl.update(dt); }
  comp.render(dt);
}
frame(performance.now()); ready();
if (import.meta.env.VITE_TEST) window.__t = { camera, T, B, room, lab, scene, renderer, comp, view, cmpView, go, goStep, select, setMode, light, D, PR, instant, ray, get book() { return cur; }, get mode() { return mode; }, get step() { return step; }, get u() { return cur.u; }, get goal() { return cur.goal; }, get sway() { return [az0, sway]; }, get fly() { return fly; }, setAuto(v) { auto = v; } };
