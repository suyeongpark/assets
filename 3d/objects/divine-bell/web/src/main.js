import * as THREE from 'three';
import { $, q, btn, mark, markView, toggle, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { say, t as txt } from '../../../../shared/locale.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, skyLight, flight, glide } from '../../../../shared/stage.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { follow } from '../../../../shared/shader.js';
import { makeBell, U, LIP, CROWN, PANEL, TEXT, radius, at, V3, clamp, ss } from './bell.js';
import { W, S, day, makeSky, stuff } from './look.js';
import { makeHouse, G0 } from './house.js';
import { makeBeater } from './strike.js';
import { makeCasting } from './make.js';
import { sound, PAIRS, SOLO, share, beat } from './sound.js';
import { ring, chart, LOW, HIGH } from './graph.js';
import { NOTED, PHRASE, STEPS, TAGS } from './story.js';

const compact = () => innerWidth <= 640, wide = () => innerWidth > 640, RAD = Math.PI / 180;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .02, 900), ctl = orbit(camera, renderer, { minDistance: .2, maxDistance: 24, rotateSpeed: .55, maxPolarAngle: 2.9 }), T = ctl.target;
const { comp, bloom } = makeComposer(renderer, scene, camera, .10, .5, 1.0); comp.insertPass(cleanPass(), 1); const syncCompact = () => document.body.classList.toggle('compact', compact()); syncCompact(); addEventListener('resize', syncCompact);
const style = new Style({ comp, camera });

// ── 장면
const sun = new THREE.DirectionalLight(0xffffff, 0); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); { const c = sun.shadow.camera; c.left = c.bottom = -8.5; c.right = c.top = 8.5; c.near = 5; c.far = 60; } sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; scene.add(sun, sun.target); sun.target.position.set(0, 2.6, 0);
const side = new THREE.SpotLight(0xffe2bd, 0, 0, .52, .8, 2); side.castShadow = true; side.shadow.mapSize.set(4096, 4096); side.shadow.camera.near = 1.5; side.shadow.camera.far = 9; side.shadow.bias = -.0004; side.shadow.normalBias = .006; side.shadow.radius = 3; scene.add(side, side.target); const lamp = new THREE.PointLight(0xffd9a8, 0, 7, 1.5); lamp.position.set(-.35, .05, .3); scene.add(lamp);
const bell = await makeBell(), house = makeHouse(scene, sun), sky = makeSky(), beater = makeBeater(stuff()), cast = makeCasting(scene, G0); scene.add(bell.root, sky.sky, beater.rig);
const inE = {}, envSky = skyLight(renderer, scene, sky.sky, sky.env, { size: 256 }), envIn = skyLight(renderer, inE, sky.sky, sky.envIn, { size: 256 });

// ── 빛
const LIGHTS = { 아침: { h: 7.8, ex: 1.0, fill: 46, col: 0xfff0dc }, 낮: { h: 11.3, ex: 1.05, fill: 58, col: 0xf4f6ff }, 저녁: { h: 16.75, ex: 1.0, fill: 40, col: 0xffe0bd }, 옆빛: { h: 18.35, ex: 1.0, side: 1, fill: 135, col: 0xffe6c6 } };      // fill: 바닥과 마당에서 되비친 빛을 갈음하는 옆빛
let light = LIGHTS[q.get('light')] ? q.get('light') : '아침', dirty = true, sideAz = -1.15, sideY = 2.2, lampOn = 0, lampTo = 0;
function aimSide() { const a = sideAz, d = 4.4; side.position.set(Math.sin(a) * d, sideY + .55, Math.cos(a) * d); side.target.position.set(Math.sin(a + 1.0) * .55, sideY - .15, Math.cos(a + 1.0) * .55); side.target.updateMatrixWorld(); dirty = true; }
function setLight(n) {
  light = n; const L = LIGHTS[n]; day.setHour(L.h, 0); follow(W, S, sun, .4); W.uLow.value = S.low; W.uSunC.value.copy(S.col); const pow = L.side ? 0 : S.power * .95; sun.intensity = pow; sun.position.copy(S.sun).multiplyScalar(30).add(sun.target.position); W.uSun.value.copy(S.sun);
  W.uGnd.value.copy(S.col).multiplyScalar(pow * Math.max(0, S.sun.y) * .085).addScaledVector(S.zen, .30).addScaledVector(S.hor, .20); envSky.reset(); envIn.reset(); envSky(L.h, L.side ? 1.5 : 1); envIn(L.h, 1); for (const m of Object.values(bell.mats)) { m.envMap = inE.environment; m.envMapIntensity = L.side ? 3.2 : n === '낮' ? 1.35 : 1.15; m.needsUpdate = false; }
  side.intensity = L.fill; side.color.set(L.col); renderer.toneMappingExposure = L.ex; bloom.strength = .08; U.uDim.value = L.side ? .30 : .52; house.trees.stale = true; mark('#lights button', b => b.dataset.l === n); aimSide();
}

// ── 상태
let cut = 0, cutAim = 0, vib = false, tags = q.has('tags'), making = -1, view = '', tab = '소리', fold = false, auto = q.get('spin') !== '0', time = 0, hitAt = -99, hitPower = .6, silent = false, phrase = -1, pairNow = 0;
const clock = () => time;

// ── 시점. at(): [카메라, 바라보는 곳]   sway: 자동 회전에서 좌우로 도는 폭
const ph = (a = 1.45) => wide() ? 1 : a, polar = (deg, r, y) => V3(Math.sin(deg * RAD) * r, y, Math.cos(deg * RAD) * r);
// 보고 싶은 곳을 카드에 가리지 않게 화면 왼쪽으로 옮긴다. k는 거리에 대한 비율
const shift = (p, t, k) => { if (!wide()) return [p, t]; const d = p.distanceTo(t), v = t.clone().sub(p).setY(0).normalize(), r = V3(-v.z, 0, v.x).multiplyScalar(d * k * Math.min(1, innerWidth / innerHeight / 1.6)); return [p.add(r), t.add(r)]; };
const VIEWS = {
  전체: { sway: .30, near: 1.5, far: 12, side: -1.2, at: () => shift(V3(.6, 1.7, wide() ? 8.9 : 12.6), V3(0, wide() ? 2.22 : 2.15, 0), .15) },
  '용뉴와 음통': { sway: .55, near: .5, far: 5, side: 1.65, y: 3.75, at: () => shift(polar(38, 2.45 * ph(1.25), 4.10), V3(.06, 3.78, 0), .12) },
  공양자상: { sway: .32, near: .25, far: 5, side: -1.9, at: () => shift(polar(-40, 1.1 + 1.45 * ph(1.2), 1.72), at(-47, 1230), .13) },
  명문: { sway: .26, near: .16, far: 5, side: -1.05, at: () => shift(polar(4, 1.1 + 1.45 * ph(1.05), 1.74), at(0, 1290), .14) },
  유곽: { sway: .32, near: .25, far: 5, side: -.35, y: 2.8, at: () => shift(polar(40, 1.0 + 1.70 * ph(1.15), 2.35), at(45, 2270), .13) },
  '당좌와 종구': { sway: .34, near: .25, far: 5, side: -2.5, y: 1.0, at: () => shift(polar(-80, 1.1 + 1.95 * ph(1.2), .92), at(-86, 480), .13) },
  '종 안쪽': { sway: .7, near: .1, far: 3, lamp: 1, at: () => [V3(.50, -.16, .60), V3(-.12, 1.32, -.15)] },
  뒤쪽: { sway: .34, near: .4, far: 6, side: 2.05, at: () => shift(polar(176, 1.1 + 2.55 * ph(1.3), 1.85), at(180, 1400), .14) },
  종각: { sway: .55, near: 4, far: 24, side: -1.2, at: () => [V3(7.6 * ph(1.2), 1.6, 14.2 * ph(1.45)), V3(wide() ? 1.2 : 0, 3.1, 0)] } };
let boot = false, fly = null, az = 0, phase = 0, held = false, sway = .5; const { px, size } = fitWindow({ renderer, comp, camera, fov: p => view === '종 안쪽' ? p ? 74 : 62 : p ? 42 : 36, lift: .46, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') });
// 카메라가 들어가지 못하는 곳. 종 안은 들어갈 수 있고, 자른 쪽은 비어 있다
const thick = y => .115 + .075 * clamp(1 - y / 1500, 0, 1), inBell = p => { const y = (p.y - LIP) * 1000, r = Math.hypot(p.x, p.z), g = .07; if (cut > .5 && p.z > .07) return false; if (y < -60) return false; if (y < 3030) { const o = radius(clamp(y, 0, 2930)) / 1000; if (r > o + g) return false; return r > o - thick(y) - g || y > 2800; } return y < 3100 ? r < .8 : y < 3700 && Math.abs(p.x) < .58 && Math.abs(p.z) < .30; };
const inLog = p => { const a = beater.place * RAD, x = p.x * Math.cos(a) - p.z * Math.sin(a), z = p.x * Math.sin(a) + p.z * Math.cos(a); return Math.abs(p.y - 1.36) < .26 && Math.abs(z) < .26 && x > 1.2 && x < 3.5 + beater.x; };
const solid = p => making >= 0 ? making > 0 && Math.hypot(p.x, p.z) < 1.65 && p.z < .1 && p.y < 5 : inBell(p) || inLog(p) || house.solid(p), ground = (x, z) => making >= 0 ? G0 + .25 : house.floor(x, z) + .06;
const keys = moveKeys({ camera, ctl, ground, solid, box: [-22, 22, -22, 24, 12], walk: .5, max: 5, reach: 4, onStart: () => { setAuto(false); fly = null; view = ''; held = true; } });
const setAuto = v => { auto = v; spinB?.setAttribute('aria-pressed', v); if (v) { phase = 0; az = 0; } };
function moveTo(p, t, instant, o = {}) { keys.stop(); held = false; sway = o.sway ?? .4; ctl.minDistance = o.near ?? .2; ctl.maxDistance = o.far ?? 10; fly = flight(camera, T, p, t, instant); if (instant) land(); }
function land() { camera.position.copy(fly.p1); T.copy(fly.t1); fly = null; phase = 0; az = 0; }
function go(n, instant) { const v = VIEWS[n]; if (!v) return; if (making >= 0) setMake(-1); const f = () => { view = n; markView(n); if (n !== '용뉴와 음통' && !house.hook.visible) { house.hook.visible = true; dirty = true; } lampTo = v.lamp || (cutAim ? .6 : 0); if (v.side !== undefined) { sideAz = v.side; sideY = v.y ?? 1.9; aimSide(); } if (boot) size(); moveTo(...v.at(), instant, v); }; const inside = n === '종 안쪽' || view === '종 안쪽'; if (inside && !instant) { const k = instant; instant = true; cutTo(f); instant = k; } else f(); if (cutAim && n !== '전체') setCut(0); if (n === '명문' || n === '뒤쪽') tab = '명문'; else if (!instant || q.has('v')) tab = n === '전체' ? tab === '명문' ? '소리' : tab : '유물'; card(); }

// ── 치기. 소리는 손으로 치거나 당목을 끌었을 때만 난다
function strike(power) { sound.open(); beater.go(power); }
function onHit(p) { hitAt = time; hitPower = p; silent = false; sound.strike(p); }
const age = () => time - hitAt;
let demo = 0; function vibrate(dt) {      // 눈으로 보는 떨림: 실제 박자의 맥놀이에 느린 물결을 얹는다
  const v = U.uVib.value.set(0, 0, 0, 0), solo = SOLO[sound.mode]; let t = age(), k = vib ? 1 : 0; if (vib && (t > 24 || hitAt < 0) && !beater.auto && !beater.held && beater.x < .01) { hitAt = time; hitPower = .7; silent = true; t = 0; } demo += ((k ? 1 : 0) - demo) * (1 - Math.exp(-dt * 4)); if (demo < .004) { demo = 0; return false; }
  const wave = [1.15, 1.9], amp = [58, 40]; PAIRS.forEach((p, i) => { const e = Math.exp(-t / (p.tau * 1.5)) * (.45 + .55 * hitPower) * demo * amp[i] * Math.min(1, t * 12), on = solo ? solo[0] === i ? solo[1] : '' : i === pairNow ? 'LH' : ''; const c = Math.PI * 2 * wave[i] * t, d = Math.PI * 2 * (p.H[0] - p.L[0]) * t, cs = k => Math.cos(p.n * (sound.place - p[k][1]) * RAD); v.setComponent(i * 2, on.includes('L') ? e * cs('L') * Math.cos(c) : 0); v.setComponent(i * 2 + 1, on.includes('H') ? e * cs('H') * Math.cos(c + d) : 0); }); return true; }
PAIRS.forEach((p, i) => { U.uPhi.value.setComponent(i * 2, p.L[1] * RAD); U.uPhi.value.setComponent(i * 2 + 1, p.H[1] * RAD); });
function nodes() { const solo = SOLO[sound.mode], i = solo ? solo[0] : pairNow, p = PAIRS[i], k = solo?.[1] === 'L' ? 'L' : 'H'; pairNow = i; U.uNode.value.set(p.n, p[k][1] * RAD, 0); }

// ── 단면과 만드는 과정
function setCut(v) { cutAim = v; cutB.setAttribute('aria-pressed', !!v); lampTo = v ? .6 : VIEWS[view]?.lamp || 0; if (v) { if (making >= 0) setMake(-1); view = ''; size(); markView(''); tab = '유물'; const [p, t] = shift(V3(-.7, 2.1, 7.1 * ph(1.45)), V3(0, 2.3, 0), .15); moveTo(p, t, false, { sway: .34, near: 1, far: 11 }); } card(); return !!v; }
function setMake(i, instant) { const on = i >= 0, was = making >= 0; making = i; cast.set(i, bell); house.body.visible = house.tiles.visible = house.hook.visible = beater.rig.visible = !on; U.uCut.value = W.uCutW.value = on ? 0 : cutAim ? 0 : 9; if (on) { if (vib) { vib = false; vibB.setAttribute('aria-pressed', false); $('#vib').classList.remove('on'); nodes(); } cutAim = cut = 0; cutB.setAttribute('aria-pressed', false); bell.setCut(true); if (!was) { view = ''; markView(''); const [p, t] = shift(V3(3.4 * ph(1.3), 2.9, 8.6 * ph(1.6)), V3(-.3, 2.0, 0), .16); moveTo(p, t, true, { sway: .30, near: 2, far: 14 }); } tab = '과정'; } else { bell.setCut(cut > .001); cast.glow.intensity = 0; if (tab === '과정') tab = '소리'; } makeB.setAttribute('aria-pressed', on); dirty = true; card(); }

// ── 카드
const wrapL = (pan, a, b) => { const k = p => p[0] * 40 + p[1]; U.uPick.value.set(pan === 'seo' ? 0 : 1, k(a) - .5, k(b) + .5); };
let drawRing = null, drawChart = null;
const about = (k, note) => `<h3>${txt('about.' + k)}</h3><p>${txt('aboutText.' + k)}</p>` + (note ? `<p class="n">${txt('aboutNote.' + k)}</p>` : ''); addEventListener('lang', () => card());
function card() {
  const c = $('#card'), tabs = making >= 0 ? ['과정'] : ['소리', '유물', '명문']; if (!tabs.includes(tab)) tab = tabs[0]; let h = `<h2><span>${tabs.map(t => `<button data-t="${t}" aria-pressed="${t === tab}">${txt('tab.' + t)}</button>`).join('')}</span><button id="fold">${txt(fold ? 'ui.unfold' : 'ui.fold')}</button></h2>`; drawRing = drawChart = null;
  if (tab === '소리') h += `<h3>${txt('why.title')}</h3><p>${txt('why.text')}</p><small>${txt('listen.pick')}</small><div class="set">${Object.keys(SOLO).map(k => `<button data-m="${k}" aria-pressed="${k === sound.mode}">${txt('solo.' + k)}</button>`).join('')}</div><div id="ring"><div id="map"></div><div><p class="n">${txt('listen.key', { low: LOW, high: HIGH })}</p></div></div><div id="chart"></div><p class="n" id="where"></p>
    <small>${txt('listen.place')}</small><div class="set"><button data-p="0">${txt('tag.strike')}</button><button data-p="36">${txt('listen.side')}</button></div><p class="n" id="note"></p><small>${txt('listen.small')}</small><div class="set"><button data-h aria-pressed="${sound.high}">${txt('listen.high')}</button></div><p class="n">${txt('listen.highText')}</p><p class="n">${txt('why.note')}</p>`;
  else if (tab === '유물') { const bare = view === '용뉴와 음통' ? `<div class="set"><button data-hook aria-pressed="${!house.hook.visible}">${txt('about.hook')}</button></div>` : '', cutting = cutAim, a = view in VIEWS && view !== '명문' ? view : '전체'; h += cutting ? about('단면', true) : about(a, NOTED.includes(a)) + bare; if (view === '전체' || !view && !cutting) h += `<h3 class="s">${txt('legend.title')}</h3><p>${txt('legend.text')}</p>`; }
  else if (tab === '명문') { const pan = view === '뒤쪽' ? 'myeong' : 'seo', t = TEXT[pan], alt = new Map(t.alt.map(([l, k, s]) => [l * 100 + k, s])); h += `<h3>${txt('read.' + pan)}</h3><small>${txt('read.some')}</small>${PHRASE.map((p, i) => p[0] === pan ? `<button class="ph" data-x="${i}" aria-pressed="${phrase === i}" lang="zh-Hant">${p[3]}</button>${phrase === i ? `<p>${txt('phrase.' + (i + 1))}</p>` : ''}` : '').join('')}<small>${txt('read.full')}</small><div class="read" lang="zh-Hant">${t.text.map((s, l) => `<div>${[...s].map((x, k) => alt.has(l * 100 + k) ? `<u title="${txt('read.alt', { s: alt.get(l * 100 + k).replace('판독 못 함', txt('read.none')) })}">${x}</u>` : x).join('')}</div>`).join('')}</div><p class="n" id="alt">${txt('read.altText')}</p><p class="n">${txt('read.note')}</p>`; }
  else { h += `<h3>${making + 1}. ${txt('step.' + (making + 1))}</h3><p>${txt('stepText.' + (making + 1))}</p><div class="set">${Array.from({ length: STEPS }, (_, i) => `<button data-s="${i}" aria-pressed="${i === making}">${i + 1}</button>`).join('')}<button data-s="${making < STEPS - 1 ? making + 1 : -1}">${txt(making < STEPS - 1 ? 'ui.next' : 'about.end')}</button></div><p class="n">${txt('step.note')}</p>`; }
  const top = c.scrollTop, same = c.dataset.tab === tab + (phrase >= 0 ? '' : ''); c.innerHTML = h; c.dataset.tab = tab; c.scrollTop = same ? top : 0; c.classList.toggle('fold', fold); const each = (s, f) => c.querySelectorAll(s).forEach(b => { b.onclick = () => f(b); });
  $('#fold').onclick = () => { fold = !fold; card(); }; each('[data-t]', b => { tab = b.dataset.t; fold = false; if (tab === '명문' && view !== '뒤쪽' && view !== '명문') return go('명문'); card(); }); each('[data-s]', b => setMake(+b.dataset.s) || (+b.dataset.s < 0 && go('전체')));
  each('[data-x]', b => { const i = +b.dataset.x; phrase = phrase === i ? -1 : i; if (phrase >= 0) { const p = PHRASE[i], P = PANEL[p[0]], l = (p[1][0] + p[2][0]) / 2, two = p[2][0] > p[1][0], k = two ? P[5] / 2 : (p[1][1] + p[2][1]) / 2; wrapL(p[0], p[1], p[2]); const deg = P[0] / RAD + ((.5 - (l + .5) / P[4]) * P[1]) / 1098 / RAD, y = P[3] - (k + .5) / P[5] * P[2], d = two ? 1.25 : .95; moveTo(...shift(polar(deg, 1.1 + d * ph(1.0), LIP + y / 1000 + .02), at(deg, y), .13), false, { sway: .16, near: .12, far: 5 }); } card(); });
  each('[data-hook]', b => { house.hook.visible = !house.hook.visible; dirty = true; b.setAttribute('aria-pressed', !house.hook.visible); }); each('u', b => { $('#alt').textContent = `${b.textContent}: ${b.title}`; }); if (tab !== '소리') return;
  each('[data-m]', b => { sound.mode = b.dataset.m; nodes(); sound.tune(); sync(); }); each('[data-p]', b => { sound.place = +b.dataset.p; beater.setPlace(sound.place); dirty = true; sound.tune(); sync(); }); each('[data-h]', b => { sound.high = !sound.high; b.setAttribute('aria-pressed', sound.high); sound.hush(.4); });
  drawRing = ring($('#map'), () => pairNow, () => { sound.tune(); sync(); }); drawChart = chart($('#chart')); sync();
}
function sync() { mark('#card [data-m]', b => b.dataset.m === sound.mode); mark('#card [data-p]', b => +b.dataset.p === sound.place); drawRing?.(); drawChart?.(age() < 90 && hitAt >= 0 ? age() : null); const w = $('#where'), n = $('#note'); if (!w) return; const p = PAIRS[0], a = Math.abs(share(p, 'L', sound.place, sound.listen)), b = Math.abs(share(p, 'H', sound.place, sound.listen)), m = Math.min(a, b) / Math.max(a, b, 1e-6);
  w.textContent = txt(m > .6 ? 'where.clear' : m > .3 ? 'where.medium' : 'where.weak', { deg: sound.listen }); n.textContent = txt(sound.place ? 'listen.atSide' : 'listen.atLotus'); }

// ── 이름표
const TAGE = {}; for (const k in TAGS) TAGE[k] = TAGS[k].map(([t, deg, y, o, sp]) => { const e = document.createElement('div'), p = { pipe: () => V3(-.139, CROWN + .50, .12), dragon: () => V3(.40, CROWN + .22, .12), bore: () => V3(-.139, CROWN + .3, -.03), wallR: () => V3((radius(2350) - 60) / 1000, LIP + 2.35, 0), wallL: () => V3(-(radius(120) - 95) / 1000, LIP + .12, 0), pit: () => V3(.30, -.16, -.45) }[sp]?.() || at(deg, y, 12); e.className = 'tag' + (p.x < 0 ? ' l' : ''); e.innerHTML = '<i></i><span></span>'; say(e.lastChild, 'tag.' + t); $('#tags').append(e); return { e, p, n: sp ? null : V3(p.x, 0, p.z).normalize() }; });
addEventListener('lang', () => { for (const k in TAGE) for (const t of TAGE[k]) t.w = 0; });      // 글의 폭을 다시 잰다
const pv = V3(), pd = V3(); function showTags() { const m = making >= 0 ? '' : cut > .95 ? 'cut' : tags ? 'whole' : ''; for (const k in TAGE) for (const t of TAGE[k]) { let on = k === m; if (on) { pd.subVectors(camera.position, t.p).normalize(); if (t.n && t.n.dot(pd) < .12) on = false; pv.copy(t.p).project(camera); if (Math.abs(pv.x) > .96 || Math.abs(pv.y) > .94 || pv.z > 1) on = false; const X = (pv.x + 1) / 2 * innerWidth, w = (t.w ||= t.e.lastChild.offsetWidth) + 34, l = t.p.x < 0 ? X > w : X > innerWidth - w; if (l !== t.l) t.e.classList.toggle('l', t.l = l); t.e.style.transform = `translate(${X.toFixed(1)}px,${((1 - pv.y) / 2 * innerHeight).toFixed(1)}px)`; } t.e.style.opacity = +on; } }

// ── 조작
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; for (const n in LIGHTS) btn('#lights', 'light.' + n, () => cutTo(() => setLight(n))).dataset.l = n;
const cutB = toggle('#see', 'view.단면', false, () => setCut(cutAim ? 0 : 1)), vibB = toggle('#see', 'vib.button', false, () => { vib = !vib; nodes(); if (vib) { if (making >= 0) setMake(-1); tab = '소리'; hitAt = age() > 12 ? -99 : hitAt; if (!cutAim) { const [p, t] = shift(V3(1.2, .95, 6.6 * ph(1.5)), V3(0, 1.95, 0), .15); view = ''; markView(''); moveTo(p, t, false, { sway: .5, near: 1, far: 12 }); } } $('#vib').classList.toggle('on', vib); card(); return vib; }), tagB = toggle('#see', 'word.이름표', tags, () => tags = !tags), makeB = toggle('#see', 'word.만드는 과정', false, () => { if (making >= 0) { cutTo(() => go('전체', true)); return false; } cutTo(() => setMake(0)); return true; });
const spinB = toggle('#see', 'ui.spin', auto, () => { setAuto(!auto); return auto; }); void tagB;
$('#hit').onclick = () => { if (making >= 0) go('전체'); strike(+$('#power').value / 100); }; $('#power').value = clamp(+(q.get('power') ?? 60), 10, 100); $('#vol').value = 40; $('#vol').oninput = e => sound.level(+e.target.value / 100); addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName) && !e.repeat) { e.preventDefault(); $('#hit').click(); } });
ctl.addEventListener('start', () => { fly = null; held = true; }); ctl.addEventListener('end', () => { held = false; phase = 0; az = 0; });
// 당목 끌기
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), A = V3(), B = V3(), dom = renderer.domElement; let pull = null; const over = e => { if (making >= 0) return null; ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); const h = ray.intersectObject(beater.grab, false)[0]; if (!h) return null; const d = h.distance, t = Math.hypot(h.point.x, h.point.z); return camera.position.distanceTo(V3(0, 1.4, 0)) < d - 1 && t < 1.2 ? null : h; };
dom.addEventListener('pointerdown', e => { const h = over(e); if (!h) return; e.stopImmediatePropagation(); dom.setPointerCapture(e.pointerId); const a = beater.place * RAD; A.copy(h.point).project(camera); B.copy(h.point).add(V3(Math.cos(a) * .5, 0, -Math.sin(a) * .5)).project(camera); const x = (B.x - A.x) * innerWidth / 2, y = -(B.y - A.y) * innerHeight / 2, l = Math.max(30, Math.hypot(x, y)); pull = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: x / Math.max(1, Math.hypot(x, y)), dy: y / Math.max(1, Math.hypot(x, y)), k: .5 / l, x0: beater.x }; beater.held = true; beater.auto = 0; beater.want = beater.x; dom.style.cursor = 'grabbing'; sound.open(); }, true);
dom.addEventListener('pointermove', e => { if (!pull) { if (!e.buttons) dom.style.cursor = over(e) ? 'ew-resize' : ''; return; } e.stopImmediatePropagation(); beater.want = clamp(pull.x0 + ((e.clientX - pull.x) * pull.dx + (e.clientY - pull.y) * pull.dy) * pull.k, 0, beater.max); $('#power').value = Math.max(10, beater.want / beater.max * 100); }, true);
const drop = e => { if (!pull) return; e.stopImmediatePropagation(); sound.open(); pull = null; beater.held = false; dom.style.cursor = ''; }; dom.addEventListener('pointerup', drop, true); dom.addEventListener('pointercancel', drop, true);

// ── 매 순간
let graphAt = 0; function tick(dt) {
  time += dt; W.uT.value = U.uT.value = time; if (cut !== cutAim) { cut = cut < cutAim ? Math.min(1, cut + dt * .8) : Math.max(0, cut - dt * .9); const k = ss(0, 1, cut); bell.setCut(cut > .001); U.uCut.value = W.uCutW.value = cut > 0 ? 1.18 * (1 - k) + .0 : 9; dirty = true; }
  if (beater.tick(dt, onHit)) dirty = true; if (cast.tick(dt)) dirty = true; if (Math.abs(lampOn - lampTo) > .001) lampOn += (lampTo - lampOn) * (1 - Math.exp(-dt * 3)); lamp.intensity = making >= 0 ? 0 : lampOn * 5.5; const shaking = vibrate(dt); if (shaking) dirty = true; U.uNodeK.value = demo; const want = phrase >= 0 && tab === '명문' ? 1 : 0; U.uPickK.value += (want - U.uPickK.value) * (1 - Math.exp(-dt * 5)); if (!want && U.uPickK.value < .002) U.uPickK.value = 0;
  if (fly) { glide(fly, dt, 1.9, camera, T, d => 0); const p = camera.position; if (making < 0) { const r = Math.hypot(p.x, p.z), y = (p.y - LIP) * 1000; if (cut < .5 && y > -80 && y < 3700 && r < 1.5 && view !== '종 안쪽') { const k = 1.5 / Math.max(.05, r); p.x *= k; p.z *= k; } } if (fly.u >= 1) land(); }
  else if (!keys.free) { if (auto && !held) { phase += dt; const w = sway * Math.sin(phase * .13 / Math.max(.25, sway)), d = w - az; az = w; const p = camera.position, x = p.x - T.x, z = p.z - T.z, c = Math.cos(d), s = Math.sin(d), own = view === '종 안쪽' || view === '용뉴와 음통' || view === '종각', ax = own ? T.x : 0, azz = own ? T.z : 0; for (const v of [p, T]) { const a = v.x - ax, b = v.z - azz; v.x = ax + a * c + b * s; v.z = azz + b * c - a * s; } void x; void z; } ctl.update(dt); } else ctl.update(dt); keys.move(dt);
  if (!keys.free && !fly) { const p = camera.position; for (let i = 0; i < 40 && solid(p); i++) { const r = Math.hypot(p.x, p.z) + 1e-5, inn = r < .95 && p.y < 3.3 && p.y > .4; p.x += p.x / r * (inn ? -.01 : .02); p.z += p.z / r * (inn ? -.01 : .02); } const g = ground(p.x, p.z); if (p.y < g) p.y = g; } camera.lookAt(T); camera.updateMatrixWorld();
  showTags(); if (bell.cull(camera, dom.height, shaking || making >= 0)) dirty = true; if (house.trees.update(dt, camera)) dirty = true; if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; }
  graphAt += dt; if (graphAt > .05) { graphAt = 0; if (tab === '소리' && !fold && drawChart && age() < 21) drawChart(age()); if (vib) say($('#vib').firstChild, silent ? 'vib.silent' : 'vib.title'); }
}
new ResizeObserver(() => $('#panel').style.setProperty('--card', $('#card').offsetHeight + 'px')).observe($('#card'));      // 휴대폰의 언어 단추가 카드에 가리지 않게
fold = compact(); setLight(light); size(); boot = true; nodes(); card(); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true);
if (q.has('cut')) { setCut(1); land(); cut = .999; } if (q.has('vib')) { vibB.click(); if (fly) land(); } if (q.has('step')) setMake(clamp(+q.get('step') - 1, 0, 6)); if (q.has('tab')) { tab = q.get('tab'); card(); }
// 자른 재질은 숨긴 물체에 입혀 두어 첫 화면 뒤에 준비되게 한다
{ const box = new THREE.Group(), g = bell.items.find(i => i.name === 'pipe').ms.at(-1).geometry; for (const k in bell.mats) box.add(new THREE.Mesh(g, bell.mats[k])); box.visible = false; scene.add(box); (await warm(renderer, scene, camera, comp)).rest.then(() => scene.remove(box)); }
if (import.meta.env.VITE_TEST) window.__b = { LIGHTS, camera, ctl, T, bell, house, renderer, U, W, S, go, tick, comp, solid, beater, sound, scene, setLight, setMake, setCut, strike, cast, sun, side, lamp, VIEWS, set: (p, t) => { fly = null; held = true; auto = false; camera.position.set(...p); T.set(...t); }, hit: (t = 0) => { hitAt = time - t; }, get age() { return age(); }, get az() { return az; } };
let last = 0; const hold = q.has('still'); function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (!hold) px.tick(dt); tick(hold && frame.on ? 0 : dt); comp.render(dt); if (!frame.on) { frame.on = 1; ready(); } } requestAnimationFrame(frame);
