import * as THREE from 'three';
import { $, q, btn, mark, markView, toggle, timeBar, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide } from '../../../../shared/stage.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { U } from './look.js';
import { makeJar, makeBall } from './jar.js';
import { makeRoom, makeNight, makeGallery, FLOOR, ROOM } from './room.js';
import { SKY, loadMoon } from './sky.js';
import { makeLight } from './light.js';
import { makeWork, STEPS } from './making.js';
import { outside, radius, BALL } from './shape.js';
import { TELL, LIT, PHASE } from './text.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RD = Math.PI / 180, small = () => innerWidth <= 640, ease = (v, to, d) => Math.abs(to - v) <= d ? to : v + Math.sign(to - v) * d;
const renderer = makeRenderer(); renderer.toneMapping = THREE.NeutralToneMapping; const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .01, 60), ctl = orbit(camera, renderer, { minDistance: .1, maxDistance: 3, rotateSpeed: .55 }), T = ctl.target; scene.background = new THREE.Color(0x030304);
const { comp, bloom } = makeComposer(renderer, scene, camera, .05, .5, 1.1); comp.insertPass(cleanPass(), 1); const compact = () => document.body.classList.toggle('compact', small()); compact(); addEventListener('resize', compact);
const style = new Style({ comp, camera });
const [jar] = await Promise.all([makeJar(scene, renderer), loadMoon()]), ball = makeBall(jar), R = makeRoom(scene), night = makeNight(scene, R.mat), gallery = makeGallery(scene, R.mat), work = makeWork(scene, R.mat, jar.u.uCrack.value), hide0 = jar.hide; jar.mats.push(...work.mats); jar.hide = v => { gallery.box.visible = v; for (const m of work.mats) m.visible = !v; return hide0(v); };
const L = makeLight(renderer, scene, jar, R);

// ── 지금의 상태
const LIGHTS = { '아침 햇살': { stage: 'room', h: 7.35 }, 창호지: { stage: 'room', h: 10.5 }, 달밤: { stage: 'room', h: 19.1 }, 등잔: { stage: 'room', h: 22 }, 전시실: { stage: 'gallery', h: 9.4 }, '달의 위상': { stage: 'night', h: 8.2 } };
let stage = 'room', lit = '', hour = 7.35, playing = false, mode = '', open = 1, openTo = null, lamp = 0, view = '', fly = null, auto = q.get('spin') !== '0', held = false, time = 0, phase0 = 0, az = 0, spin = 0, lift = 0, liftTo = 0, cmpK = 0, dirty = true, drag = false, mk = 0, mkPlay = false, cutB = 0, moved = false, envAt = 0, turnV = 0, aimed = false;
const autoOpen = h => h > 5.7 && h < 9.4 || h > 18.3 && h < 20.9 ? 1 : 0, autoLamp = h => h >= 20.95 || h < 5.3 ? 1 : 0, wantOpen = () => openTo ?? autoOpen(hour);

// ── 시점: [방위, 높이(도), 거리, 바라보는 곳, 좌우로 흔드는 각도, 항아리를 돌릴지]
const VIEWS = { 전체: [-14, 9, 2.45, [.18, .13, -.04], 9, 1], 항아리: [0, 5, 1.52, [0, .205, 0], 14, 1], 창가: [-97, -4, 1.42, [.08, .285, .225], 3, 1], '허리 이음매': [-4, 3, .60, [.025, .205, .15], 14, 0], '유약의 결': [37, 4, .25, [.118, .138, .140], 12, 0], '입과 속': [8, 47, .74, [0, .385, 0], 24, 0], 굽: [-20, 5, .52, [-.012, .055, .03], 20, 0], '굽 바닥': [6, 4, .98, [0, .235, .02], 14, 0] };
const WIDE = { room: VIEWS.전체, gallery: [-10, 5, 2.9, [0, .08, 0], 24, 1], night: [0, -.4, 2.7, [0, .40, 0], 4, 1], work: [8, 15, 3.0, [-.10, .27, 0], 10, 0], kiln: [1, 9, 1.75, [0, .245, 0], 5, 0] };
const wide = () => WIDE[mode === 'make' ? work.kiln ? 'kiln' : 'work' : stage], cur = () => view === '전체' ? wide() : VIEWS[view];
function spot(n) { let [a, e, d, t] = n === '전체' ? wide() : VIEWS[n]; const p = camera.aspect < 1, k = p ? n === '창가' ? 1 : (d > 1 ? n === '전체' && stage === 'room' && mode !== 'make' ? 1.16 : 1.42 : 1.22) : 1, r = d * k, c = V3(...t); if (n === '전체' && stage === 'night' && mode !== 'make' && p) c.y += .06; if (!p && innerWidth > 900 && d > .5) c.addScaledVector(V3(Math.cos(a * RD), 0, -Math.sin(a * RD)), r * .055); return [V3(Math.sin(a * RD) * Math.cos(e * RD), Math.sin(e * RD), Math.cos(a * RD) * Math.cos(e * RD)).multiplyScalar(r).add(c), c]; }
const { px, size } = fitWindow({ renderer, comp, camera, fov: p => p ? 38 : 30, lift: .46, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') });

new ResizeObserver(() => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px')).observe($('#panel'));

// ── 부딪힘. 항아리, 반닫이, 사방탁자, 받침대
const lp = V3(0, 0, 0), local = p => jar.g.worldToLocal(lp.copy(p)), inBox = (p, x0, x1, y0, y1, z0, z1, m = .03) => p.x > x0 - m && p.x < x1 + m && p.y > y0 - m && p.y < y1 + m && p.z > z0 - m && p.z < z1 + m;
const hitJar = p => { const o = mode === 'make' ? null : local(p); if (!o) return Math.hypot(p.x, p.z) < .30 * (work.scale || 1) && p.y < .53 && p.y > -.2; if (mode === 'cut') return inBox(p, -.24, .24, -.02, .45, -.24, .012, 0); return outside(o.x * 100, o.y * 100, o.z * 100) < 1.6; };
const solid = p => hitJar(p) || (mode === 'make' ? inBox(p, -1.2, -.42, -.3, 0, -.2, .2) : stage === 'room' ? inBox(p, -.53, .49, -.8, 0, -.4, .16) || inBox(p, -1.36, -.88, -.8, .69, -.4, .0) : stage === 'gallery' ? inBox(p, -.35, .35, -1.1, 0, -.35, .35) : false);
const lowest = () => mode === 'make' ? work.kiln ? .03 : -.15 : stage === 'room' ? FLOOR + .06 : stage === 'gallery' ? -.96 : .02, box = () => mode === 'make' ? work.kiln ? [-.66, .66, -.6, 3, .72] : [-2.6, 2.6, -1.1, 3, 1.8] : stage === 'room' ? [ROOM[0][0] + .09, ROOM[1][0] - .07, ROOM[0][2] + .06, ROOM[1][2] - .08, 1.42] : [-3, 3, -3, 3, 2.4];
const lim = [...box()], keys = moveKeys({ camera, ctl, ground: lowest, solid, box: lim, look: [-9, 9, -9, 9], walk: .12, max: 1.1, reach: 1.2, onStart: () => { setAuto(false); fly = null; view = ''; held = true; } });

// ── 글
const text = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; }, two = v => String(v).padStart(2, '0');
function tell() {
  const m = Math.floor(hour * 60 + 1e-6), room = stage === 'room' && mode !== 'make', nt = stage === 'night' && mode !== 'make'; let b = '', s = '', ttl = '', say = '', note = '';
  if (mode === 'make') { const i = Math.min(5, Math.floor(mk)); b = STEPS[i][0]; s = `만드는 과정 ${i + 1}/6`; ttl = STEPS[i][0]; say = STEPS[i][1]; note = '흙의 두께와 줄어드는 비율, 처지는 정도는 추정이다.'; }
  else if (nt) { const p = PHASE(hour / 24); b = p.name; s = `음력 ${p.day}일의 달`; ttl = '달과 항아리'; say = '하룻밤에 한 달을 담았다. 달에 닿는 햇빛과 같은 쪽의 빛을 항아리에도 비추어, 달이 차고 기우는 만큼 항아리도 차고 기운다.'; note = '실제로는 달빛이 이렇게 비추지 않는다. 둘의 둥긂을 견주려고 맞춘 빛이다.'; }
  else if (room) { b = `${two(Math.floor(m / 60) % 24)}:${two(Math.floor(m % 60 / 5) * 5)}`; const k = LIT(hour, open, L.info); s = k[0]; ttl = view === '전체' || view === '항아리' || view === '창가' || !view ? k[0] : view; say = view === '전체' || view === '항아리' || view === '창가' || !view ? k[1] : TELL[view]; }
  else { b = '백자 달항아리'; const d = Math.round(L.az); s = `조명 ${Math.abs(d) < 2 ? '앞' : d > 0 ? `오른쪽 ${d}도` : `왼쪽 ${-d}도`} · 높이 ${Math.round(L.el)}도`; ttl = ['전체', '항아리', '창가', ''].includes(view) ? '전시실' : view; say = ttl === '전시실' ? TELL.전체 : TELL[view]; }
  if (mode === 'cut') { ttl = '단면'; say = '두 사발의 벽은 두께가 자리마다 다르다. 입 쪽은 얇고 굽으로 갈수록 두껍다. 겉의 이음매는 다듬어 옅지만 속에는 덧붙여 누른 흙이 턱으로 남았다.'; note = '벽 두께를 잰 자료는 찾지 못했다. 큰 백자 항아리의 일반적인 두께에 맞춘 추정이다. 막대로 자르는 방향을 돌린다.'; }
  if (mode === 'cmp') { ttl = '완전한 구와 견주기'; say = '몸지름과 같은 44cm의 구를 어긋남이 가장 작은 자리에 겹쳤다. 위 사발은 오른쪽으로, 아래 사발은 왼쪽으로 밀려 있다.'; note = '좌우의 윤곽은 국가유산포털의 정면 사진에서 비율을 재었다. 앞뒤 쪽의 일그러짐은 추정이다.'; }
  text('#clock b', b); text('#clock span', s); text('#ttl', ttl); text('#say', say); text('#note', note); $('#pad').classList.toggle('off', !(mode === '' && (stage === 'gallery' || room && lamp > .5))); $('#cmp').classList.toggle('off', mode !== 'cmp');
  if (stage === 'gallery' || lamp > .5) { const p = $('#pad i').style; p.left = 50 + L.az / 360 * 100 + '%'; p.top = clamp((90 - L.el) / 100 * 100, 6, 92) + '%'; $('#pad').setAttribute('aria-valuenow', Math.round(L.az)); }
}
// 지금 보는 쪽의 윤곽. 왼쪽을 뒤집어 오른쪽에 겹쳐 좌우가 다른 만큼을 보인다
let outAt = 0; function outline() {
  const c = Math.atan2(camera.position.z - jar.g.position.z, camera.position.x - jar.g.position.x), ar = c - Math.PI / 2 + jar.g.rotation.y, ext = a => { const o = []; for (let h = 2.6; h <= 42.3; h += .9) { let m = 0; for (let i = -5; i <= 5; i++) { const b = a + i * .10; m = Math.max(m, radius(h, b) * Math.cos(i * .10)); } o.push([m, h]); } return o; }, r = ext(ar), l = ext(ar + Math.PI), k = 3.8, X = v => (129 + v * k).toFixed(1), Y = h => (180 - h * k).toFixed(1), path = (P, s) => P.map((p, i) => (i ? 'L' : 'M') + X(p[0] * s) + ' ' + Y(p[1])).join(''), cx = BALL.c[0] * Math.cos(ar) + BALL.c[2] * Math.sin(ar), foot = `M${X(-8.2)} ${Y(2.6)}L${X(-8)} ${Y(0)}L${X(8)} ${Y(0)}L${X(8.2)} ${Y(2.6)}`, lip = `M${X(-l.at(-1)[0])} ${Y(42.3)}L${X(-10.6)} ${Y(43.6)}L${X(10.6)} ${Y(43.6)}L${X(r.at(-1)[0])} ${Y(42.3)}`;
  $('#cmp svg').innerHTML = `<circle cx="${X(cx)}" cy="${Y(BALL.c[1])}" r="${22 * k}" fill="#9cc4ea22" stroke="#9cc4ea" stroke-width="1"/><path d="${path(l, 1)}" fill="none" stroke="#f3efe6" stroke-width="1.2" stroke-dasharray="3 3" opacity=".75"/><path d="${foot}${lip}${path(r, 1)}${path(l, -1)}" fill="none" stroke="#fff" stroke-width="1.8"/>`;
  let d = 0, at = 0, w = 0; r.forEach((p, i) => { const e = p[0] - l[i][0]; if (Math.abs(e) > Math.abs(d)) { d = e; at = p[1]; } w = Math.max(w, p[0] + l[i][0]); }); const html = `<tr><td>이쪽에서 본 너비</td><td>${w.toFixed(1)}cm</td></tr><tr><td>좌우가 가장 다른 곳</td><td>높이 ${at.toFixed(0)}cm, ${Math.abs(d).toFixed(1)}cm</td></tr><tr><td>점선</td><td>왼쪽 윤곽을 뒤집은 것</td></tr>`, t = $('#cmp table'); if (t._s !== html) t.innerHTML = t._s = html;
}

// ── 바꾸기
const setAuto = v => { auto = v; spinB?.setAttribute('aria-pressed', v); if (v) { phase0 = time; az = 0; } };
function go(n, instant) { if (!VIEWS[n]) return; view = n; keys.stop(); held = false; if (stage === 'gallery' && !aimed && mode === '') { [L.az, L.el] = n === '유약의 결' ? [84, 32] : [-39, 46]; hour = (L.az + 180) / 15; $('#hour').value = hour; dirty = true; } else if (stage === 'room' && !aimed && mode === '') { [L.az, L.el] = n === '유약의 결' ? [88, 30] : [-58, 24]; dirty = true; }          // 전시실과 등잔에서는 시점에 맞춰 조명을 비스듬히 놓는다. 손으로 옮긴 뒤에는 그대로 둔다
  markView(n); liftTo = n === '굽 바닥' && mode !== 'make' ? 1 : 0; if (instant) lift = liftTo; const [p, t] = spot(n); fly = flight(camera, T, p, t, instant); if (instant) land(); tell(); }
function land() { camera.position.copy(fly.p1); T.copy(fly.t1); fly = null; phase0 = time; az = 0; }
const MARKS = { room: ['0시', '6시', '12시', '18시', '24시'], gallery: ['뒤', '왼쪽', '앞', '오른쪽', '뒤'], night: ['그믐', '상현', '보름', '하현', '그믐'] };
function show() { const w = mode === 'make'; document.body.classList.toggle('make', w); $(w ? '#ex' : '#top').prepend($('#play')); R.room.visible = !w && stage === 'room'; gallery.visible = !w && stage === 'gallery'; night.visible = !w && stage === 'night'; work.root.visible = w; jar.g.visible = !w; Object.assign(lim, box()); $('#hour').className = stage === 'room' ? '' : stage === 'night' ? 'moon' : 'plain'; $('#track .marks').innerHTML = MARKS[stage].map(x => `<span>${x}</span>`).join(''); winB.style.display = stage === 'room' && !w ? '' : 'none'; }
function setLight(n, h) { const s = LIGHTS[n], ch = s.stage !== stage || mode === 'make'; const f = () => { if (mode === 'make') setMode(''); stage = s.stage; lit = n; hour = h ?? s.h; $('#hour').value = hour; openTo = null; aimed = false; if (stage === 'gallery') { L.az = hour * 15 - 180; L.el = 46; } if (stage === 'room') { L.az = -58; L.el = 24; if (ch) { open = wantOpen(); lamp = autoLamp(hour) * (1 - open); } } dirty = true; show(); if (ch) go(view && view !== '창가' || stage === 'room' && view ? view : '전체', true); mark('#lights button', b => b.dataset.l === lit); markWin(); tell(); }; ch && ready.done ? cutTo(f) : f(); }
const markWin = () => winB.setAttribute('aria-pressed', !!wantOpen());
function setHour(h) { hour = h; dirty = true; if (stage === 'gallery') aimed = true, L.az = h * 15 - 180; if (stage === 'room') { const n = h > 5.7 && h < 9.4 ? '아침 햇살' : h >= 9.4 && h <= 18.3 ? '창호지' : h > 18.3 && h < 20.95 ? '달밤' : '등잔'; if (n !== lit) { lit = n; mark('#lights button', b => b.dataset.l === lit); openTo = null; markWin(); } } $('#hour').value = h; tell(); }
function setMode(m) {
  const was = mode; mode = mode === m ? '' : m; mark('#modes button', b => b.dataset.m === mode); $('#ex').classList.toggle('off', mode !== 'make' && mode !== 'cut'); $('#steps').replaceChildren(); $('#exat').className = ''; mkPlay = false; if (was === 'cut') { jar.section(null); jar.caster(false); }
  if (mode === 'make') { setPlay(false); STEPS.forEach((s, i) => { btn('#steps', s[0], () => step(i)).dataset.s = i; }); const e = $('#exat'); e.max = 6; e.step = .005; e.value = mk; } if (mode === 'cut') { const s = document.createElement('span'); s.textContent = '자르는 방향'; $('#steps').append(s); const e = $('#exat'); e.max = 180; e.step = 1; e.value = cutB; jar.section(cutB * RD); jar.caster(true); }
  show(); dirty = true; if (mode === 'make' || was === 'make') { work.set(mk); go('전체', true); if (mode === 'make') step(Math.min(5, Math.floor(mk))); } else if (mode === 'cut') go('항아리'); else if (mode === 'cmp') { if (stage !== 'gallery') { stage = 'gallery'; lit = '전시실'; hour = 10.8; L.az = -18; L.el = 38; mark('#lights button', b => b.dataset.l === lit); show(); } go('항아리'); } else tell(); requestAnimationFrame(size);
}
function step(i) { const was = work.kiln; mk = i + .001; work.set(mk); mkPlay = true; if (was !== work.kiln) go('전체', true); mark('#steps button', b => +b.dataset.s === i); dirty = true; tell(); }

// ── 조작
for (const n in VIEWS) btn('#views', n, () => { if (mode === 'make' && !['전체', '항아리'].includes(n) || mode === 'cut' && !['전체', '항아리', '허리 이음매'].includes(n)) setMode(''); if (n === '창가' && stage !== 'room') { setLight('달밤'); view = n; go(n, true); return; } go(n); }).dataset.v = n;
for (const n in LIGHTS) btn('#lights', n, () => setLight(n)).dataset.l = n;
for (const [m, n] of [['cut', '단면'], ['cmp', '완전한 구와 견주기'], ['make', '만드는 과정']]) btn('#modes', n, () => { const f = () => setMode(m); m === 'make' || mode === 'make' ? cutTo(f) : f(); }).dataset.m = m; mark('#modes button', () => false);
const winB = toggle('#opts', '창 열기', true, () => { openTo = wantOpen() ? 0 : 1; dirty = true; return !!openTo; }); btn('#opts', '빛 끌기', b => { drag = !drag; ctl.enabled = !drag; b.setAttribute('aria-pressed', drag); renderer.domElement.style.cursor = drag ? 'move' : ''; }, '', '화면을 끌어 시각이나 빛의 방향을 옮긴다').setAttribute('aria-pressed', false); const spinB = toggle('#opts', '자동 회전', auto, () => { setAuto(!auto); if (auto && keys.free) go('항아리'); held = false; return auto; });
$('#exat').oninput = e => { if (mode === 'cut') { cutB = +e.target.value; jar.section(cutB * RD); dirty = true; } else { const was = work.kiln; mk = +e.target.value; mkPlay = false; work.set(mk); if (was !== work.kiln) go('전체', true); mark('#steps button', b => +b.dataset.s === Math.min(5, Math.floor(mk))); dirty = true; tell(); } };
$('#fold').onclick = () => { const f = $('#card').classList.toggle('fold'); $('#fold').textContent = f ? '펴기' : '접기'; $('#fold').setAttribute('aria-expanded', !f); }; if (small()) $('#fold').click();
const setPlay = timeBar({ playing: false, onPlay: v => { playing = v; if (v && mode === 'make') { mkPlay = true; } }, onHour: h => { if (mode === 'make') return; setHour(h); } });
const aim = (a, e) => { aimed = true; L.az = clamp(((a + 180) % 360 + 360) % 360 - 180, -179.9, 179.9); L.el = clamp(e, stage === 'gallery' ? -8 : 2, 86); if (stage === 'gallery') { hour = (L.az + 180) / 15; $('#hour').value = hour; } setPlay(false); dirty = true; tell(); };
{ const pad = $('#pad'), at = e => { const r = pad.getBoundingClientRect(); aim(clamp((e.clientX - r.left) / r.width, 0, 1) * 360 - 180, 90 - clamp((e.clientY - r.top) / r.height, 0, 1) * 100); }; pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); at(e); }; pad.onpointermove = e => { if (pad.hasPointerCapture(e.pointerId)) at(e); }; pad.onkeydown = e => { const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); aim(L.az + d[0], L.el + d[1]); } };
  const c = renderer.domElement; let o = null; c.addEventListener('pointerdown', e => { held = true; if (!drag) return; o = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', e => { if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; o = [e.clientX, e.clientY]; if (mode === 'make') return; if (stage === 'gallery' || stage === 'room' && lamp > .5) aim(L.az + dx * .35, L.el - dy * .25); else { setPlay(false); setHour(((hour + dx * (stage === 'night' ? .02 : .008)) % 24 + 24) % 24); } }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { o = null; }); }

// ── 이름표(단면의 두께)
let nTags = 0; const pv = V3(0, 0, 0), pu = V3(0, 0, 0); function tags() {
  const on = mode === 'cut' && !fly && cmpK < .01; if (!on) { if (nTags) $('#tags').replaceChildren(); nTags = 0; return; } const b = cutB * RD, M = jar.marks(b), bx = $('#tags'); if (nTags !== M.length) { bx.replaceChildren(...M.flatMap(() => [document.createElement('i'), document.createElement('div')])); nTags = M.length; }
  M.forEach((m, n) => { pv.set((m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2, (m.a[2] + m.b[2]) / 2); jar.g.localToWorld(pv).project(camera); const i = bx.children[n * 2], e = bx.children[n * 2 + 1], s = `${m.n} ${m.t.toFixed(0)}mm`; if (e.textContent !== s) e.textContent = s; const x = (pv.x + 1) / 2 * innerWidth, y = (1 - pv.y) / 2 * innerHeight, k = small() ? .4 : 1, last = m.n === '바닥', w = e.offsetWidth, X = clamp(x + (last ? 0 : 96 * k), w / 2 + 4, innerWidth - w / 2 - 4), Y = y + (last ? -70 * k : m.n === '어깨' ? -26 : m.n === '굽 위' ? 26 : 0), dx = X - (last ? 0 : w / 2) - x, dy = Y - y; e.style.transform = `translate(${X - w / 2}px,${Y - 12}px)`; i.style.width = Math.hypot(dx, dy) + 'px'; i.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(dy, dx)}rad)`; });
}

// ── 한 장면씩
const UP = V3(0, 1, 0), off = V3(0, 0, 0); let last = performance.now() / 1000, sayAt = 0, nFrame = 0;
function apply() {
  if (mode === 'make') return L.work(work.kiln ? work.heat : null); jar.u.uIn.value = mode === 'cut' ? 1 : 0; if (stage === 'room') { R.open(open); L.room(hour, open, lamp, ROOM); } else if (stage === 'gallery') { L.gallery(L.az, L.el); if (mode === 'cmp') jar.u.uFill.value.set(.24, .24, .24); } else { const p = hour / 24, a = (p - .5) * (camera.aspect < 1 ? 7 : 30) * (camera.aspect < 1 ? 1 : 1), e = (camera.aspect < 1 ? 9.6 : 6.9) - Math.pow((p - .5) * 2, 2) * 2.2; SKY.uMoon.value.set(Math.sin(a * RD) * Math.cos(e * RD), Math.sin(e * RD), -Math.cos(a * RD) * Math.cos(e * RD)); SKY.uMR.value = camera.aspect < 1 ? .060 : .062; camera.updateMatrixWorld(); L.night(p, camera); }
}
function frame(now) {
  requestAnimationFrame(frame); const t = now / 1000, dt = Math.min(.1, t - last); last = t; time += dt; U.uT.value = time; px.tick(dt);
  if (playing && mode !== 'make') setHour((hour + dt * (stage === 'room' ? hour > 9.4 && hour < 18 ? 1.5 : .38 : stage === 'night' ? .75 : .9)) % 24);
  if (stage === 'room' && mode !== 'make') { const wo = wantOpen(), lo = autoLamp(hour) * (open < .5 ? 1 : 0); if (open !== wo) { open = ease(open, wo, dt * .8); dirty = true; } if (lamp !== lo) { lamp = ease(lamp, lo, dt * 1.1); dirty = true; if (lamp === lo || lamp > .5) tell(); } }
  if (mode === 'make') { if (mkPlay || playing) { const w0 = work.kiln, i0 = Math.floor(mk); mk += dt / [11, 7, 7, 6, 6, 13][Math.min(5, Math.floor(mk))]; if (Math.floor(mk) !== i0 && !playing || mk >= 6) { mk = Math.min(6, i0 + .9999); mkPlay = false; if (playing && mk > 5.99) setPlay(false); } work.set(mk); if (w0 !== work.kiln) go('전체', true); $('#exat').value = mk; mark('#steps button', b => +b.dataset.s === Math.min(5, Math.floor(mk))); dirty = true; if (t - sayAt > .2) { sayAt = t; tell(); } } work.tick(dt); if (work.turn) renderer.shadowMap.needsUpdate = true; }
  // 항아리의 자세: 돌기, 들어 올려 기울이기
  const c = cur(), turn = auto && !held && !drag && mode !== 'cut' && c?.[5] && !keys.free; turnV = ease(turnV, turn ? .16 : 0, dt * .3); spin += turnV * dt; if (c?.[5] === 0 && !keys.free && Math.abs(spin % (Math.PI * 2)) > 1e-4) spin += (Math.round(spin / Math.PI / 2) * Math.PI * 2 - spin) * (1 - Math.exp(-dt * 2.6)); if (mode === 'cut') spin = cutB * RD; if (lift !== liftTo) { lift = ease(lift, liftTo, dt * .8); } const k = lift * lift * (3 - 2 * lift), g = jar.g, r0 = g.rotation.y, x0 = g.rotation.x; g.rotation.set(-1.36 * k, spin, 0); g.position.set(0, .215 * k, -.20 * k * 0 + .19 * k); if (x0 !== g.rotation.x || r0 !== spin && (nFrame++ & 1)) renderer.shadowMap.needsUpdate = true; jar.u.uTable.value = 1 - k; U.uJar.value.set(0, .22 * Math.cos(1.36 * k) + g.position.y, g.position.z - .22 * Math.sin(1.36 * k), mode === 'make' ? .001 : .2);
  cmpK = ease(cmpK, mode === 'cmp' ? 1 : 0, dt * 1.6); jar.u.uCmp.value = cmpK * .92;
  if (fly) { if (glide(fly, dt, 1.6, camera, T, d => Math.min(.12, d * .06)) >= 1) land(); }
  else if (auto && !held && !keys.free && !drag && c) { const w = c[4] * RD * Math.sin((time - phase0) * .17), a = w - az; az = w; camera.position.sub(T).applyAxisAngle(UP, a).add(T); }
  keys.move(dt); const v = c?.[2] ?? 1; ctl.minDistance = v < .3 ? .10 : v < .8 ? .24 : .55; ctl.maxDistance = mode === 'make' ? 3 : stage === 'room' ? 2.7 : 3.6; { const lo = lowest() + .02; ctl.maxPolarAngle = fly ? Math.PI : Math.acos(clamp((lo - T.y) / camera.position.distanceTo(T), -.98, .98)); } if (!drag || fly) ctl.update(dt);
  if (!fly && !keys.free) keep(); if (dirty) { apply(); dirty = false; } if (stage === 'night' && mode !== 'make') { apply(); }
  L.flicker(time); if (L.stale && t - envAt > (playing || mkPlay || mode !== 'make' && stage === 'room' && (open !== wantOpen() || lamp !== autoLamp(hour) * (open < .5 ? 1 : 0)) ? .22 : .05)) { envAt = t; renderer.shadowMap.needsUpdate = true; if (mode === 'make' || stage !== 'night' || !L.env || Math.abs(hour - (L.nightAt ?? -9)) > .15) { L.capture(); L.nightAt = hour; } L.stale = false; }
  ball.update(camera, cmpK); if (mode === 'cmp' && t - outAt > .12) { outAt = t; outline(); } tags(); bloom.enabled = mode === 'make' ? work.kiln : stage === 'night' || stage === 'room' && hour > 18 && open > .02; comp.render(dt);
}
// 카메라가 항아리나 벽 속에 들지 않게 한다
function keep() { const p = camera.position, b = box(); p.x = clamp(p.x, b[0], b[1]); p.z = clamp(p.z, b[2], b[3]); p.y = clamp(p.y, lowest(), b[4]); if (solid(p)) { off.subVectors(p, T); const l = off.length() || 1; off.divideScalar(l); for (let i = 0; i < 160 && solid(p); i++) p.addScaledVector(off, .006); } camera.lookAt(T); }
jar.caster = half => { jar.cast.visible = !half; if (half && jar.cap) jar.cap.castShadow = false; };

// ── 처음
size(); lit = LIGHTS[q.get('l')] ? q.get('l') : '아침 햇살'; setLight(lit, q.has('t') ? clamp(+q.get('t'), 0, 23.99) : undefined); if (q.has('t')) setHour(hour); open = q.has('open') ? (openTo = +q.get('open')) : wantOpen(); lamp = autoLamp(hour) * (open < .5 ? 1 : 0); $('#hour').value = hour; if (q.has('az')) { L.az = +q.get('az'); } if (q.has('el')) L.el = +q.get('el'); show(); markWin();
if (['cut', 'cmp', 'make'].includes(q.get('m'))) { if (q.has('step')) mk = clamp(+q.get('step'), 0, 6); if (q.has('cut')) cutB = +q.get('cut'); setMode(q.get('m')); if (mode === 'make' && q.has('step')) { mk = clamp(+q.get('step'), 0, 6); work.set(mk); mkPlay = false; $('#exat').value = mk; } }
go(VIEWS[q.get('v')] ? q.get('v') : mode === 'cut' || mode === 'cmp' ? '항아리' : '전체', true); if (q.has('rot')) spin = +q.get('rot') * RD; if (q.has('sway')) { camera.position.sub(T).applyAxisAngle(UP, +q.get('sway') * cur()[4] * RD).add(T); held = true; } if (q.has('play')) setPlay(q.get('play') !== '0'); work.set(mk);
jar.g.updateMatrixWorld(true); apply(); dirty = false; renderer.shadowMap.needsUpdate = true;
// 자른 면은 숨긴 물체로 하나 두어 첫 화면 뒤에 준비되게 한다
{ if (mode !== 'cut') jar.section(0); const m = new THREE.Mesh(jar.cap.geometry.clone(), jar.cap.material); m.visible = false; m.receiveShadow = true; scene.add(m); if (mode !== 'cut') jar.section(null); L.capture(); (await warm(renderer, scene, camera, comp)).rest.then(() => scene.remove(m)); } L.capture(); comp.render(); tell(); ready(); ready.done = true;
if (import.meta.env.VITE_TEST) window.__t = { camera, ctl, T, L, U, jar, work, scene, renderer, comp, go, setMode, setLight, setHour, step, solid, get fly() { return fly; }, get view() { return view; }, get mode() { return mode; } };
last = performance.now() / 1000; requestAnimationFrame(frame);
