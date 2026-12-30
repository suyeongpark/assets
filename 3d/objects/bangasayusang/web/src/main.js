import * as THREE from 'three';
import { $, q, btn, mark, markView, toggle, cutTo, ready, foldCard } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { say } from '../../../../shared/locale.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide } from '../../../../shared/stage.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { U } from './look.js';
import { near } from './pack.js';
import { makeRoom, makeCandle, FLOOR, TOP } from './room.js';
import { makeLight, LIGHTS } from './light.js';
import { makeStatue, STEPS } from './cast.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RD = Math.PI / 180, small = () => innerWidth <= 640;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .012, 14), ctl = orbit(camera, renderer, { minDistance: .1, maxDistance: 3.7, rotateSpeed: .6 }), T = ctl.target; scene.background = new THREE.Color(0x030303);
const { comp } = makeComposer(renderer, scene, camera, .05, .5, 1.15); comp.insertPass(cleanPass(), 1); comp.addPass(new FXAAPass()); /* 해상도를 낮춰 그릴 때도 윤곽이 매끄럽게 */ const compact = () => document.body.classList.toggle('compact', small()); compact(); addEventListener('resize', compact);
const style = new Style({ comp, camera });
makeRoom(scene); const candle = makeCandle(scene), S = makeStatue(scene), L = makeLight(renderer, scene, candle);

// ── 시점. [방위, 높이(도), 거리, 바라보는 곳, 좌우로 흔드는 각도, 빛의 방향]. 방위 0이 앞, +가 불상의 왼쪽
const VIEWS = {
  전체: [16, 1, 2.85, [0, .455, 0], 34], 얼굴: [-14, -4, .60, [0, .795, .06], 30], '올려다본 얼굴': [16, -36, .60, [.0, .79, .07], 26], '뺨에 댄 손': [26, -4, .46, [-.076, .705, .078], 26, [8, 42]],
  '발목 위의 손': [32, 16, .62, [.055, .375, .08], 26, [-20, 46]], 옆모습: [-80, 2, 2.75, [0, .455, .0], 26, [-28, 38]], 뒷모습: [184, 5, 2.75, [0, .45, 0], 30, [138, 42]], '치마 주름': [-10, 3, 1.02, [-.01, .205, .12], 28, [-62, 34]], '발과 족좌': [30, 20, .62, [.085, .045, .16], 28, [-38, 42]], 삼산관: [28, 14, .56, [0, .875, .02], 34, [-40, 46]] };
const CUTS = { x: ['side', 90, 0], z: ['front', 6, 2], y: ['top', 14, 62] };
const ofView = n => { const [a, e, d, t] = VIEWS[n], k = small() ? 1.5 : 1, r = d * (d > 1.5 && small() ? 1.32 : k), c = V3(...t); if (!small() && d > 1.5) c.x += 0; return [V3(Math.sin(a * RD) * Math.cos(e * RD), Math.sin(e * RD), Math.cos(a * RD) * Math.cos(e * RD)).multiplyScalar(r).add(c), c]; };
let view = '', fly = null, auto = q.get('spin') !== '0', phase0 = 0, az = 0, held = false, time = 0, moved = false, drag = false, sweep = false, swAt = 0, sw0 = [0, 0], half = false, sway = 34;
const { px, size } = fitWindow({ renderer, comp, camera, fov: p => p ? 34 : 28, lift: .5, after: (w, h, r) => { document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px'); split(r); } });
const ground = (x, z) => Math.max(Math.abs(x), Math.abs(z - .02)) < TOP + .02 ? .015 : FLOOR + .05, solid = p => near(p) < .0145 || p.y < 0 && Math.max(Math.abs(p.x), Math.abs(p.z - .02)) < TOP + .02 && p.y > FLOOR;
const keys = moveKeys({ camera, ctl, ground, solid, box: [-3, 3, -3, 3, 2.3], walk: .10, max: 1.2, reach: 1.2, onStart: () => { setAuto(false); fly = null; view = ''; held = true; } });

// ── 글과 표시
say($('#line'), 'gilt.then', undefined, 'data-then'); say($('#line'), 'gilt.now', undefined, 'data-now');
function mood() {
  const a = Math.abs(L.az), e = L.el; return a > 118 ? 'mood.back' : e < 8 && a < 60 ? 'mood.below' : a > 58 ? 'mood.side' : e > 60 ? 'mood.above' : a < 16 ? 'mood.front' : 'mood.slant'; }
function tell() {
  const c = S.axis && !S.step; say($('#mood'), S.step || c || ['뒷모습', '치마 주름', '발과 족좌', '발목 위의 손'].includes(view) ? '' : mood()); say($('#say'), S.step ? 'stepText.' + S.step : c ? 'cut.text' : half ? 'gilt.halfText' : U.uGilt.value > .6 ? 'gilt.thenText' : 'tell.' + (VIEWS[view] ? view : '전체'));
  S.step ? say($('#clock span'), 'step.now', { name: 'step.' + S.step }) : c ? say($('#clock span'), 'cut.now', { name: 'cut.' + CUTS[S.axis][0] }) : say($('#clock span'), 'lightSub.' + L.name); const p = $('#pad i').style; p.left = 50 + L.az / 360 * 100 + '%'; p.top = (86 - L.el) / 121 * 100 + '%'; $('#pad').setAttribute('aria-valuenow', Math.round(L.az));
  say($('#lt span'), Math.abs(L.az) < 1 ? 'light.front' : L.az > 0 ? 'light.left' : 'light.right', { a: Math.abs(Math.round(L.az)), e: Math.round(L.el) });
}
const split = (r = renderer.getPixelRatio()) => { const x = half ? +$('#gilt').value : -1; U.uSplit.value = half ? x * innerWidth * r : -1; const l = $('#line').style; l.display = half ? 'block' : 'none'; l.left = x * 100 + '%'; };

// ── 조작
const setAuto = v => { auto = v; spin?.setAttribute('aria-pressed', v); if (v) { phase0 = time; az = 0; } };
function go(n, instant) { if (!VIEWS[n]) return; view = n; keys.stop(); held = false; markView(n); sway = VIEWS[n][4]; const [p, t] = ofView(n); fly = flight(camera, T, p, t, instant); const a = VIEWS[n][5]; if (!moved && !S.step) { const d = LIGHTS[L.name], k = a && !d.candle ? a : [d.az, d.el]; L.aim(...k); } if (instant) land(); tell(); }
function face(axis) { view = ''; markView(''); keys.stop(); held = false; sway = 16; const [, a, e] = CUTS[axis], c = V3(0, axis === 'y' ? S.at * .5 + .1 : .45, 0), r = (axis === 'y' ? 2.0 : 2.75) * (small() ? 1.32 : 1); fly = flight(camera, T, V3(Math.sin(a * RD) * Math.cos(e * RD), Math.sin(e * RD), Math.cos(a * RD) * Math.cos(e * RD)).multiplyScalar(r).add(c), c); if (!moved) L.aim(a - 34, axis === 'y' ? 60 : 34); }
function land() { camera.position.copy(fly.p1); T.copy(fly.t1); fly = null; phase0 = time; az = 0; }
function light(n) { moved = false; L.set(n); const a = VIEWS[view]?.[5]; if (a && !LIGHTS[n].candle && n === '전시실') L.aim(...a); mark('#lights button[data-l]', b => b.dataset.l === n); tell(); }
function cut(axis, k) { S.step = ''; S.axis = S.axis === axis && k === undefined ? '' : axis; $('#cb').classList.toggle('off', !S.axis); mark('#cuts button', b => b.dataset.c === S.axis); mark('#steps button', () => false); if (S.axis) { const [a, b] = S.box[S.axis], f = k ?? (S.axis === 'y' ? .66 : S.axis === 'x' ? .5 : .33); $('#cutat').value = f; S.at = a + (b - a) * f; } S.show(); L.dirty = true; if (S.axis) face(S.axis); else if (!view) go('전체'); tell(); }
function step(n, pour) { S.axis = ''; $('#cb').classList.add('off'); mark('#cuts button', () => false); const same = S.step === n; S.step = same ? '' : n; S.pour = pour ?? 0; mark('#steps button', b => b.dataset.s === S.step); if (S.step) { if (half) flipHalf(); U.uGilt.value = S.step === '도금' ? 1 : +$('#gilt').value; } else U.uGilt.value = +$('#gilt').value; S.show(); L.dirty = true; if (S.step && !['전체', '옆모습', '뒷모습'].includes(view)) go('전체'); tell(); }
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', auto, () => { setAuto(!auto); if (auto && keys.free) go('전체'); return auto; });
for (const n in LIGHTS) btn('#lights', 'light.' + n, () => light(n)).dataset.l = n;
btn('#lt', 'light.drag', b => { drag = !drag; ctl.enabled = !drag; b.setAttribute('aria-pressed', drag); renderer.domElement.style.cursor = drag ? 'move' : ''; }, '', 'light.dragTip').setAttribute('aria-pressed', false); const sweepB = toggle('#lt', 'light.sweep', false, () => { sweep = !sweep; swAt = time; sw0 = [L.az, L.el]; return sweep; }); $('#lt').append(document.createElement('span'));
const flipHalf = () => { half = !half; say($('#gb span'), half ? 'word.왼쪽' : 'gilt.now'); say($('#gb span:last-child'), half ? 'word.오른쪽' : 'gilt.then'); $('#gilt').value = half ? .5 : 0; say($('#gilt'), half ? 'gilt.split' : 'gilt.amount', undefined, 'aria-label'); U.uGilt.value = 0; halfB.setAttribute('aria-pressed', half); split(); tell(); return half; }, halfB = toggle('#half', 'gilt.half', false, () => { if (S.step) step(S.step); return flipHalf(); });
$('#gilt').oninput = e => { if (half) split(); else { if (S.step) step(S.step); U.uGilt.value = +e.target.value; } tell(); };
for (const a in CUTS) btn('#cuts', 'cut.' + CUTS[a][0], () => cut(a)).dataset.c = a; $('#cutat').oninput = e => { if (!S.axis) return; const [a, b] = S.box[S.axis]; S.at = a + (b - a) * +e.target.value; S.show(); renderer.shadowMap.needsUpdate = true; };
for (const n in STEPS) btn('#steps', 'step.' + n, () => step(n)).dataset.s = n; foldCard(small()); new ResizeObserver(() => $('#panel').style.setProperty('--card', $('#card').offsetHeight + 'px')).observe($('#card'));      // 휴대폰의 언어 단추가 카드에 가리지 않게
const aim = (a, e) => { moved = true; if (sweep) sweepB.click(); L.aim(a, e); tell(); };
{ const pad = $('#pad'), at = e => { const r = pad.getBoundingClientRect(); aim(clamp((e.clientX - r.left) / r.width, 0, 1) * 360 - 180, 86 - clamp((e.clientY - r.top) / r.height, 0, 1) * 121); }; pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); at(e); }; pad.onpointermove = e => { if (pad.hasPointerCapture(e.pointerId)) at(e); };
  pad.onkeydown = e => { const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); aim(L.az + d[0], L.el + d[1]); } }; pad.querySelector('s').style.top = 86 / 121 * 100 + '%';
  const c = renderer.domElement; let o = null; c.addEventListener('pointerdown', e => { held = true; if (!drag) { if (auto && !fly) setAuto(false); return; } o = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', e => { if (!o) return; const back = Math.cos(Math.atan2(camera.position.x - T.x, camera.position.z - T.z)) < 0 ? -1 : 1; aim(L.az + (e.clientX - o[0]) * .35, L.el - (e.clientY - o[1]) * .3); o = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { o = null; held = false; }); }

// ── 그리기
const p0 = V3(0, 0, 0), axisY = V3(0, 1, 0);
function outside() { const p = camera.position; if (!solid(p) && near(p) > .0145) return; p0.subVectors(p, T); const l = p0.length() || 1; p0.divideScalar(l); for (let i = 0; i < 160 && solid(p); i++) p.addScaledVector(p0, .006); }      // 카메라가 불상 속에 들면 보던 방향 그대로 밖으로 물린다
function frame(now) {
  requestAnimationFrame(frame); const t = now / 1000, dt = Math.min(.1, t - last); last = t; time += dt; U.uT.value = time; px.tick(dt);
  if (fly) { glide(fly, dt, 1.7, camera, T, d => d * .06); if (fly.u >= 1) land(); }
  else if (auto && !held && !keys.free) { const a = Math.sin((time - phase0) * .16) * sway * RD, d = a - az; az = a; p0.subVectors(camera.position, T).applyAxisAngle(axisY, d); camera.position.copy(T).add(p0); }
  if (sweep) { const k = (time - swAt) * .42, u = clamp((time - swAt) / 2, 0, 1), f = u * u * (3 - 2 * u), a = Math.sin(k) * 95, e = 26 + 24 * Math.sin(k * .63 + .8); L.aim(sw0[0] + (a - sw0[0]) * f, sw0[1] + (e - sw0[1]) * f); moved = true; tell(); }
  if (S.step === '쇳물' && S.pour < 1) { S.pour = Math.min(1, S.pour + dt / 9); S.show(); renderer.shadowMap.needsUpdate = true; }
  keys.move(dt); if (!fly) { const m = Math.acos(clamp((ground(camera.position.x, camera.position.z) + .01 - T.y) / camera.position.distanceTo(T), -.98, .98)); ctl.maxPolarAngle = m; } else ctl.maxPolarAngle = Math.PI; if (!drag || fly) ctl.update(dt); if (!keys.free) outside(); L.tick(time, sweep || moved ? 2 : 1); comp.render();
}
let last = performance.now() / 1000; size(); L.set(LIGHTS[q.get('l')] ? q.get('l') : '전시실'); if (q.has('gilt')) { $('#gilt').value = clamp(+q.get('gilt') || 0, 0, 1); U.uGilt.value = +$('#gilt').value; }
light(L.name); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); if (q.has('az') || q.has('el')) aim(+(q.get('az') ?? L.az), +(q.get('el') ?? L.el)); if (q.has('half')) flipHalf();
if (q.has('cut')) { const [a, k] = q.get('cut').split(':'); if (CUTS[a]) { cut(a, k === undefined ? undefined : clamp(+k, 0, 1)); if (q.has('v')) go(q.get('v')); else fly.u = 1; land(); } } if (STEPS[q.get('step')]) { step(q.get('step'), q.has('pour') ? clamp(+q.get('pour'), 0, 1) : 0); S.show(); if (fly) land(); }
L.tick(0, 0); tell(); if (import.meta.env.VITE_TEST) window.__t = { camera, ctl, L, S, U, renderer, scene, near, solid, go, step, cut, light, aim, set phase(v) { phase0 = time - v / .16; az = 0; }, get sway() { return sway; }, get fly() { return fly; } };
await warm(renderer, scene, camera, comp); comp.render(); ready(); last = performance.now() / 1000; requestAnimationFrame(frame);
