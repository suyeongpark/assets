import * as THREE from 'three';
import raw from './book.bin.gz?b64';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide, readPack, polarAbove } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, cutTo, ready } from '../../../../shared/ui.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { makeBook } from './book.js';
import { makeRoom, makeEnv } from './room.js';
import { makeLab, SHAPES, ADD } from './lab.js';
import { makeInk } from './ink.js';
import { NL } from './curve.js';
import { draw } from './jamo.js';

const P = await readPack(raw), { D } = P, renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .004, 14); scene.background = new THREE.Color(0x060505);
const book = makeBook(P); P.U = book.U; const room = makeRoom(P), lab = makeLab(P), env = makeEnv(renderer), ink = makeInk(P); scene.add(book.group, room.group, lab.group); room.eon.visible = false;
const { comp, bloom } = makeComposer(renderer, scene, camera, .22, .55, .92); comp.insertPass(cleanPass(), 1);
const ctl = orbit(camera, renderer, { minDistance: .035, maxDistance: 1.55 }), T = ctl.target, compact = () => innerWidth <= 640; const syncCompact = () => document.body.classList.toggle('compact', compact()); syncCompact(); addEventListener('resize', syncCompact);
const { px, size } = fitWindow({ renderer, comp, camera, fov: p => p ? 44 : 35, lift: .42, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') });
const shade = () => { renderer.shadowMap.needsUpdate = true; };

// ── 책장 넘기기. goal: 넘긴 장 수(0 덮음 ~ 34 끝). 표지도 한 장으로 센다
let goal = 0, dirty = true, hold = null, mode = 'book', sel = -1, hover = -1; const u = book.u, state = () => goal, secOf = i => { let k = 0; D.secs.forEach((s, j) => { if (s[1] <= i) k = j; }); return k; };
const pageOf = (() => { const c = P.A('cells'), a = []; for (let p = 0; p < 66; p++) for (let i = 0; i < 104; i++) { const o = (p * 104 + i) * 4; if (c[o]) a[c[o + 2]] = { p, id: c[o], col: i % 8, row: i >> 3 }; } return a; })();
const showAt = pg => (pg >> 1) + 1 + (pg & 1), segAt = ch => D.segs.findIndex(s => ch >= s[0] && ch < s[1]);
function stepLeaves(dt) {
  if (hold) { if (Math.abs(u[hold.i] - hold.u) > 1e-4) { u[hold.i] += (hold.u - u[hold.i]) * (1 - Math.exp(-dt * 22)); dirty = true; } return; }
  let left = 0; for (let i = 0; i < NL - 1; i++) left += Math.abs((i < goal ? 1 : 0) - u[i]) > 0 ? 1 : 0; if (!left) return; const many = left > 3, dur = many ? .62 : 1.05, gap = left > 14 ? .06 : many ? .10 : .30;
  for (let i = 0; i < NL - 1; i++) if (i < goal && u[i] < 1 && (i === 0 || u[i - 1] - u[i] >= gap || u[i - 1] >= 1)) u[i] = Math.min(1, u[i] + dt / dur); for (let i = NL - 2; i >= 0; i--) if (i >= goal && u[i] > 0 && (i === NL - 2 || u[i] - u[i + 1] >= gap || u[i + 1] <= 0)) u[i] = Math.max(0, u[i] - dt / dur); dirty = true;
}
const label = () => goal === 0 ? ['훈민정음', '덮은 책'] : goal === 34 ? ['33장 뒤', '마지막 장과 뒤표지 안쪽'] : [goal === 1 ? '1장 앞' : `${goal - 1}장 뒤 · ${goal}장 앞`, D.secs[secAt(goal)][0]];
function go(n, keep) { n = Math.max(0, Math.min(34, n)); const ch = n !== goal && !keep; goal = n; if (ch) select(-1); $('#hour').value = n; $('#hour').setAttribute('aria-valuetext', label()[0]); const l = mode === 'make' || mode === 'why' ? null : label(); if (l) { $('#clock b').textContent = l[0]; $('#clock span').textContent = l[1]; } $('#prev').disabled = n === 0; $('#next').disabled = n === 34; $('#toc').value = n ? String(n === 34 ? D.secs.length - 1 : secAt(n)) : 'c'; }
const secAt = n => secOf(segAt(pageOf.findIndex(c => c && c.p >= (n - 1) * 2 - (n > 1 ? 1 : 0))));

// ── 구절 고르기와 뜻풀이
function select(i, show) {
  sel = i; const s = D.segs[i], H = book.U.uHi.value; H.x = s ? s[0] : 0; H.y = s ? s[1] : 0; if (s && show) { const a = showAt(pageOf[s[0]].p); if (Math.abs(goal - a) > 0 && !(goal === a)) go(a, true); } if (mode === 'book') card();
}
// 글 속의 옛한글(첫가끝 낱자)은 글꼴이 없어도 보이게 그려 넣는다
const rich = (e, x) => { for (const [i, t] of x.split(/([ᄀ-ᇿ]+[〮〯]?)/).entries()) { if (!(i & 1)) { e.append(t); continue; } const a = e.className ? 13.5 : 16; for (const c of t.match(/[ᄀ-ᅟ]?[ᅠ-ᆧ]*[ᆨ-ᇿ]*[〮〯]?/g)) if (c) e.append(draw(c, a, e.className === 'q' ? '#ffc9a0' : '#f3efe6')); } };
const box = $('#card'), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) rich(e, x); box.append(e); return e; }; let folded = innerWidth <= 640;
const title = t => { box.replaceChildren(); const h = el('h2'), s = document.createElement('span'); s.textContent = t; const b = document.createElement('button'); b.id = 'fold'; b.textContent = folded ? '펴기' : '접기'; b.onclick = () => { folded = !folded; b.textContent = folded ? '펴기' : '접기'; box.classList.toggle('fold', folded); }; h.append(s, b); box.classList.toggle('fold', folded); };
const cw = () => box.clientWidth - 34;
function card() {
  if (mode === 'why') return cardWhy(); if (mode === 'make') return cardMake(); if (mode === 'eon') return cardEon(); const s = D.segs[sel];
  if (!s) { title(goal ? '읽기' : '훈민정음 해례본'); el('p', '', goal ? '글줄을 누르면 그 구절의 뜻이 여기에 나옵니다. 책장은 끌거나 단추, ← → 키로 넘깁니다.' : '세종 28년(1446)에 새 글자의 원리와 쓰는 법을 풀어 펴낸 책입니다. 이 모델은 간송미술관에 있는 책을 자료로 보고 새로 짠 것입니다.'); if (goal === 1 || goal === 2 || goal === 3) el('p', 'n', '앞의 두 장은 1940년에 책이 나왔을 때 떨어져 없었습니다. 지금의 두 장은 뒤에 붓으로 써서 채운 것입니다.'); const n = el('div', 'nav'); const b = document.createElement('button'); b.textContent = goal ? '이 장의 첫 구절' : '책 펴기'; b.onclick = () => { if (!goal) { go(1); view('읽기'); card(); return; } const pg = Math.max(0, (goal - 1) * 2 - (goal > 1 ? 1 : 0)), c = pageOf.findIndex(c => c.p >= pg); select(segAt(Math.max(0, c))); }; n.append(b); return; }
  if (s) { title(D.secs[secOf(sel)][0]); const ids = []; for (let c = s[0]; c < s[1]; c++) ids.push(pageOf[c].id); box.append(ink(ids, { size: ids.length > 40 ? 19 : 25, width: cw() })); el('p', '', s[2]); if (s[3]) el('p', s[4] ? 'q' : 'n', (s[4] ? '확실하지 않은 곳: ' : '') + s[3]);
    const n = el('div', 'nav'), a = document.createElement('button'), b = document.createElement('button'), c = document.createElement('span'), pg = pageOf[s[0]].p; a.textContent = '앞 구절'; b.textContent = '다음 구절'; a.disabled = sel === 0; b.disabled = sel === D.segs.length - 1; a.onclick = () => select(sel - 1, true); b.onclick = () => select(sel + 1, true); c.textContent = `${(pg >> 1) + 1}장 ${pg & 1 ? '뒤' : '앞'}`; n.append(a, b, c); }
}
// ── 언해본과 견주기
let row = -1; const HAE = [[1, 0], [1, 1]];
function cardEon() {
  title('해례본과 언해본'); el('p', 'n', '언해본은 한문 서문과 예의를 우리말로 풀어 『월인석보』(1459) 첫머리에 실은 다른 책입니다. 왼쪽 낱장이 그 첫 면입니다. 구절을 누르면 책과 낱장에서 함께 밝아집니다.');
  D.eon.rows.forEach((r, i) => { const d = el('div', 'cmp'), t = (s, c, o) => { const m = document.createElement('small'); m.textContent = s; d.append(m, ink(c, o)); }; d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('aria-pressed', row === i); t('해례본(1446) 한문', r[0], { size: 21, width: cw() }); t('언해본(1459) 한문과 토', r[1], { size: 21, width: cw(), old: true }); t('언해본 우리말', r[2], { size: 21, width: cw(), old: true, color: '#f0d9a4' }); const p = document.createElement('p'); rich(p, r[3]); d.append(p); const n = document.createElement('p'); n.className = 'n'; rich(n, r[4]); d.append(n); const pick = () => { row = i; box.querySelectorAll('.cmp').forEach((e, j) => e.setAttribute('aria-pressed', j === i)); eonHi(); }; d.onclick = pick; d.onkeydown = e => { if (e.key === 'Enter') pick(); }; });
}
const EONCOL = [[3, 4], [5, 6]], EONCH = (() => { let c = 4; return D.eon.rows.map(r => { const n = [...r[0]].length, a = [c, c + n]; c += n; return a; }); })();
function eonHi() { const c = EONCOL[row], h = book.U.uHi.value; room.eonHi(...(c || [-9, -9])); const r = EONCH[row]; h.x = r ? r[0] : 0; h.y = r ? r[1] : 0; if (row >= 0 && goal !== 1) go(1, true); }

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
const VIEWS = {
  전체: { sway: .5, at: () => { const p = compact(); return p ? [V3(.42, .78, 1.02), V3(0, 0, 0)] : [V3(.46, .56, 1.0), V3(.19, .02, 0)]; } },
  읽기: { open: 1, sway: .10, at: () => over(0, .004, .43, .325, .20) },
  '왼쪽 면': { open: 1, sway: .12, at: () => over(-.108, .004, .20, .30, .16) },
  '오른쪽 면': { open: 1, sway: .12, at: () => over(.108, .004, .20, .30, .16) },
  '먹과 종이': { open: 1, sway: .5, at: () => { const pg = (goal - 1) * 2, t = goal > 33 ? V3(.1, .012, 0) : book.posOf(goal, false, 8.6, 9.6); return [t.clone().add(V3(.010, .050, .036)), t]; } },
  '접힌 종이': { open: 1, sway: .35, at: () => { const y = goal > 17 ? .003 : .006; return [V3(-.268, .046, .222), V3(-.180, y + .004, .112)]; } },
  '꿰맨 등': { shut: 1, sway: .6, at: () => compact() ? [V3(.13, .20, .27), V3(-.02, .005, .05)] : [V3(.105, .125, .235), V3(-.012, .004, .055)] },
  '덮은 책': { shut: 1, sway: .5, at: () => { const d = fit(.27 * (1 + wide()), .33), t = V3(-.10 + .13 * wide(), .005, 0); return [t.clone().add(V3(.10, .84, .50).normalize().multiplyScalar(d * 1.06)), t]; } },
};
const LABV = () => { const w = wide() ? .36 : 0, d = fit(compact() ? mode === 'why' ? .80 : .62 : .88 * (1 + w), .58), t = V3(compact() ? 0 : .44 * w, .25, 0); return [t.clone().add(V3(.10, .05, 1).normalize().multiplyScalar(d)), t]; }, EONV = () => { const w = wide() ? .36 : 0, d = fit(compact() ? .76 : .66 * (1 + w), .34), t = V3((compact() ? -.125 : -.108) + .33 * w, .0, .004); return [t.clone().add(V3(0, .97, .24).multiplyScalar(d)), t]; };
let fly = null, name = '읽기', sway = 0, az0 = 0, auto = q.get('spin') !== '0', dir = 1, idle = 0;
function flyTo([p, t], s, now) { keys?.stop(); sway = s; fly = flight(camera, T, p, t, now); if (now) { camera.position.copy(p); T.copy(t); } az0 = Math.atan2(p.x - t.x, p.z - t.z); }
function view(n, now) { const v = VIEWS[n]; if (mode !== 'book') setMode('book', true); name = n; if (v.open && goal === 0) go(1); if (v.shut) go(0); markView(n); flyTo(v.at(), v.sway, now); }
let last = null; function setMode(m, quiet) {
  if (m === mode) return; const was = mode; mode = m; ctl.maxDistance = m === 'why' || m === 'make' ? 2.6 : 1.55; const isLab = m === 'why' || m === 'make'; clearTimeout(timer); select(-1); row = -1; room.eonHi(-9, -9); mark('#modes button', b => b.dataset.m === m); room.eon.visible = m === 'eon'; $('#turn').style.display = $('#keys').style.display = isLab ? 'none' : ''; $('#views').style.display = $('#lights').style.display = isLab ? 'none' : '';
  const apply = () => { lab.group.visible = isLab; room.group.children.forEach(c => { if (!c.isLight && c !== room.eon) c.visible = !isLab; }); book.group.visible = !isLab; light(lm); size(); };
  if (isLab !== (was === 'why' || was === 'make')) cutTo(apply); else apply(); card(); if (m === 'why') { $('#clock b').textContent = '글자의 원리'; $('#clock span').textContent = '제자해'; runWhy(); } if (m === 'make') { $('#clock b').textContent = '글자 만들기'; $('#clock span').textContent = '합자해'; build(); }
  if (!isLab) go(m === 'eon' ? 1 : goal, true); if (quiet) return; if (isLab) { flyTo(LABV(), .35, true); setPlay(false); } else if (m === 'eon') { markView(''); flyTo(EONV(), .08, was === 'why' || was === 'make'); setPlay(false); } else view(name === '전체' || VIEWS[name].shut ? '읽기' : name, was === 'why' || was === 'make');
}
// ── 조명
let lm = '촛불'; function light(m) {
  lm = m; const o = room.light(m); if (mode === 'why' || mode === 'make') { const s = room.spot; s.position.set(-.50, .95, 1.55); s.target.position.set(0, .22, 0); s.color.setRGB(1, .95, .86); s.angle = .42; s.penumbra = .7; s.intensity = 7.5; s.map = room.MODES.전시.map; s.shadow.camera.near = .5; s.shadow.camera.far = 3; s.shadow.radius = 3; room.fill.intensity = 0; s.updateMatrixWorld(); s.target.updateMatrixWorld(); room.show.visible = room.room.visible = room.desk.visible = false; scene.environment = env.전시; scene.environmentIntensity = .75; renderer.toneMappingExposure = 1; }
  else { scene.environment = env[m]; scene.environmentIntensity = o.env; renderer.toneMappingExposure = o.exp; } bloom.strength = m === '촛불' ? .24 : .08; mark('#lights button[data-l]', b => b.dataset.l === m); shade();
}

// ── 끌어서 넘기기와 누르기. 책 위에서 끌면 책장이, 그 밖에서는 시점이 움직인다
const rc = new THREE.Raycaster(), nd = new THREE.Vector2(), cv = renderer.domElement, ray = e => { nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); rc.setFromCamera(nd, camera); return book.pick(rc.ray); }; let down = null;
const live = () => mode === 'book' || mode === 'eon';
cv.addEventListener('pointerdown', e => { idle = 0; down = null; if (!live() || e.button || !e.isPrimary) { if (hold) release(); return; } const h = ray(e); down = { x: e.clientX, y: e.clientY, h, id: e.pointerId, t: performance.now() }; if (h && !keys.free && h.q < 17.5) { ctl.enabled = false; } }, true);
cv.addEventListener('pointermove', e => {
  if (!down) { if (e.pointerType === 'mouse' && live() && mode === 'book' && !hold) { const h = ray(e), i = h?.ch !== undefined ? segAt(h.ch) : -1; if (i !== hover) { hover = i; const s = D.segs[i], H = book.U.uHi.value; H.z = s ? s[0] : 0; H.w = s ? s[1] : 0; } cv.style.cursor = h ? h.ch !== undefined ? 'pointer' : 'grab' : ''; } return; }
  const dx = e.clientX - down.x; if (ctl.enabled || !down.h) return;
  if (!hold && Math.abs(dx) > 7) { setPlay(false); const fwd = dx > 0, i = fwd ? goal : goal - 1; if (i < 0 || i > 33 || (down.h.back === fwd)) { down.dead = true; } else hold = { i, u: fwd ? 0 : 1, fwd, span: Math.max(150, Math.min(innerWidth * .55, 620)) }; if (hold) { for (let j = 0; j < NL; j++) if (j !== i) u[j] = j < goal ? 1 : 0; select(-1); } }
  if (hold) hold.u = Math.min(1, Math.max(0, (hold.fwd ? 0 : 1) + dx / hold.span));
}, true);
function release(e) { if (hold) { const q = performance.now() - down?.t < 260 && Math.abs((e?.clientX ?? 0) - (down?.x ?? 0)) > 25, n = hold.fwd ? hold.u > .38 || q : hold.u > .62 && !q; go(n ? hold.i + 1 : hold.i); hold = null; card(); } }
const up = e => { if (down && !hold && !down.dead && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && live()) { const h = down.h; if (h?.ch !== undefined && mode === 'book') { select(segAt(h.ch)); if (folded && compact()) { $('#fold').click(); } } else if (h && goal === 0) { go(1); if (VIEWS[name].shut) view('읽기'); else card(); } } release(e); down = null; ctl.enabled = !fly; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', () => { idle = 0; }, { passive: true });

// ── 조작판
let playing = false, wait = 0; const setPlay = v => { playing = v; wait = 0; $('#play').textContent = v ? '정지' : '재생'; $('#play').setAttribute('aria-pressed', v); }; $('#play').title = '저절로 넘기기'; $('#play').onclick = () => { if (!playing && goal >= 34) go(0); setPlay(!playing); };
const turn = d => { setPlay(false); const a = goal; go(goal + d); if (d > 0 && a === 0 && VIEWS[name].shut && mode === 'book') view('읽기'); card(); }; $('#prev').onclick = () => turn(-1); $('#next').onclick = () => turn(1); $('#hour').oninput = e => { setPlay(false); const n = +e.target.value; go(n); card(); };
{ const t = $('#toc'), o = (v, x) => { const e = document.createElement('option'); e.value = v; e.textContent = x; t.append(e); }; o('c', '겉표지'); D.secs.forEach((s, i) => o(String(i), `${s[0]} · ${(s[2] >> 1) + 1}장`)); t.onchange = () => { setPlay(false); if (t.value === 'c') { go(0); card(); return; } const s = D.secs[+t.value]; go(showAt(s[2])); if (VIEWS[name].shut && mode === 'book') view('읽기'); if (mode === 'book') select(s[1]); }; }
for (const [m, l] of [['book', '책'], ['why', '글자의 원리'], ['make', '글자 만들기'], ['eon', '언해본 비교']]) btn('#modes', l, () => { setMode(m); }).dataset.m = m;
for (const n in VIEWS) btn('#views', n, () => view(n)).dataset.v = n; toggle('#views', '자동 회전', auto, () => { auto = !auto; return auto; }); for (const m in room.MODES) btn('#lights', m, () => light(m)).dataset.l = m; mark('#modes button', b => b.dataset.m === 'book');
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.code, inp = /INPUT|SELECT/.test(e.target.tagName); if (k === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName) && live()) { e.preventDefault(); $('#play').click(); return; } if ((k === 'ArrowLeft' || k === 'ArrowRight' || k === 'PageUp' || k === 'PageDown') && !inp && live()) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) turn(k === 'ArrowLeft' || k === 'PageDown' ? 1 : -1); } if (k === 'Home' && !inp && live()) turn(-99); if (k === 'End' && !inp && live()) turn(99); }, true);
let keys = null; keys = moveKeys({ camera, ctl, ground: (x, z) => mode === 'why' || mode === 'make' ? -.2 : Math.abs(x) < .46 && Math.abs(z) < .21 ? .026 : -.24, box: [-1.55, 1.55, -1.0, 1.55, 1.5], walk: .10, max: .7, reach: .35, can: () => !fly, onStart: () => { sway = 0; }, solid: p => (mode === 'why' || mode === 'make') && p.z < .06 && Math.abs(p.x) < .45 && p.y < .55 }); $('#keys').textContent = '← → 책장 · W A S D 이동 · Q E 높이';

// ── 시작
light(q.get('light') || '촛불'); go(+(q.get('p') ?? 1)); for (let i = 0; i < NL - 1; i++) u[i] = i < goal ? 1 : 0; book.update(); size(); card(); view(q.get('v') || '읽기', true); if (VIEWS[name].shut) { u.fill(0); book.update(); } if (q.get('mode')) setMode(q.get('mode')); if (q.get('seg')) select(+q.get('seg'), true);
await warm(renderer, scene, camera, comp); shade(); let t0 = performance.now(), time = 0; const lim = new THREE.Spherical(), off = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - t0) / 1000); t0 = now; time += dt; px.tick(dt); idle += dt;
  if (playing && live() && !hold) { wait += dt; const moving = u.some((v, i) => i < NL - 1 && v !== (i < goal ? 1 : 0)); if (!moving && wait > 2.6) { wait = 0; if (goal >= 34) setPlay(false); else { go(goal + 1); card(); } } }
  stepLeaves(dt); if (dirty) { book.update(); shade(); dirty = false; } if (lab.group.visible && lab.tick(dt)) shade(); room.tick(time, lab.group.visible);
  if (fly) { ctl.enabled = false; glide(fly, dt, 1.5, camera, T, d => Math.min(.12, d * .10)); if (fly.u >= 1) { fly = null; ctl.enabled = true; } camera.lookAt(T); }
  else { keys.move(dt); if (!keys.free) { if (auto && sway > 0 && !down && idle > 1.2) { off.subVectors(camera.position, T); lim.setFromVector3(off); let d = lim.theta - az0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (d > sway) dir = -1; if (d < -sway) dir = 1; const k = Math.min(1, Math.max(.12, (sway - Math.abs(d)) / sway * 2.2)); lim.theta += dir * dt * .06 * Math.min(1, sway * 3) * k; camera.position.copy(T).add(off.setFromSpherical(lim)); } ctl.maxPolarAngle = Math.min(1.53, polarAbove(camera, T, lab.group.visible ? -.02 : Math.abs(camera.position.x) < .48 && Math.abs(camera.position.z) < .23 ? .022 : -.2)); } else ctl.maxPolarAngle = Math.PI; ctl.update(dt); }
  comp.render(dt);
}
frame(performance.now()); ready();
if (import.meta.env.VITE_TEST) window.__t = { camera, T, book, room, lab, scene, renderer, comp, view, go, select, setMode, light, D, u, get goal() { return goal; }, get sway() { return [az0, sway]; }, get fly() { return fly; }, setAuto(v) { auto = v; }, instant() { for (let i = 0; i < NL - 1; i++) u[i] = i < goal ? 1 : 0; dirty = true; }, ray };
