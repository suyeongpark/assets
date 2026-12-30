import * as THREE from 'three';
import raw from './pattern.bin.gz?b64';
import { $, q, btn, mark, markView, toggle, timeBar, cutTo, ready, foldCard } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { say, t as txt } from '../../../../shared/locale.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide, readPack } from '../../../../shared/stage.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { profile, profileTexture, lathe, rows, TAU } from './lathe.js';
import { makeInlay, makeCracks, makeBake, inlayGLSL } from './inlay.js';
import { CELADON, steps, areas, glazeMaterial } from './glaze.js';
import { makeRoom, makeLights, LIGHTS, R } from './room.js';
import { makeCut, makeSlab, K } from './cut.js';
import { makeMaking, STAGES, stageAt, DONE } from './making.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), compact = () => innerWidth <= 640, D2R = Math.PI / 180;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .006, 12), ctl = orbit(camera, renderer, { minDistance: .03, maxDistance: 2.4, rotateSpeed: .55 }), T = ctl.target; scene.background = new THREE.Color(0x050506);
const { comp, bloom } = makeComposer(renderer, scene, camera, .10, .5, 1.0); comp.insertPass(cleanPass(), 1); const syncCompact = () => document.body.classList.toggle('compact', compact()); syncCompact(); addEventListener('resize', syncCompact);
const style = new Style({ comp, camera });

// ── 병. 무늬와 잔금은 셰이더가 그린다
const pack = await readPack(raw), P = profile(pack.A('loop'), pack.D.nInner, pack.D.nOuter, pack.D.S), st = steps(), ar = areas(), field = inlayGLSL(P);
const inlay = makeInlay(pack, P), flat = makeInlay(pack, P, 12.25), crack = makeCracks(pack, P), common = { ...CELADON, ...st, ...ar, ...crack, uProf: { value: profileTexture(P) }, uCam: { value: camera.matrixWorld }, uDim: { value: 1 }, uOpen: { value: 1 }, uCut: { value: new THREE.Vector2(0, 0) } };
const U = { ...common, ...inlay }, Uf = { ...common, ...flat, uPick: inlay.uPick }, texW = Math.min(compact() ? 2048 : 4096, renderer.capabilities.maxTextureSize), bake = makeBake(renderer, P, U, texW), bakeFlat = makeBake(renderer, P, Uf, Math.min(texW, 4096), false);
const room = makeRoom(scene), light = makeLights(renderer, scene, ar, room), pot = new THREE.Group(), FAR = lathe(P, 96, rows(P, .11, 2.6)), NEAR = lathe(P), body = new THREE.Mesh(NEAR, glazeMaterial(U, field, { side: THREE.FrontSide })), making = makeMaking(P, st), clay = new THREE.Mesh(making.geo, body.material);
clay.frustumCulled = false; for (const o of [body, clay]) o.castShadow = o.receiveShadow = true; clay.visible = false; pot.add(body, clay); scene.add(pot);
// 잘라 낸 자리와 떼어 낸 조각
const CUT0 = .10, CUT1 = 1.55, cut = makeCut(U, P, CUT0, CUT1); cut.visible = false; pot.add(cut);
const M = pack.A('motif'), ringId = (() => { let n = 0; for (let i = 0; i < M.length; i += 4) if (M[i + 1] === 1 && ++n === 11) return i; })(), slab = makeSlab(U, P, M[ringId] + 1.45 / P.r(M[ringId + 3]), M[ringId + 3] + .05, 3.7, 1.9, .17); slab.position.set(.215, .0004, .13); slab.rotation.y = -.16; slab.visible = false; scene.add(slab);
// 펼친 무늬: 벽에 건 두루마리
const SW = TAU * 12.25 * .01, SH = P.S * .01, sheet = new THREE.Group(); { const g = new THREE.PlaneGeometry(SW, SH), t = new Float32Array(12); [[0, 0], [TAU, 0], [0, P.S], [TAU, P.S]].forEach((p, i) => t.set([...p, 1], i * 3)); g.setAttribute('aTS', new THREE.BufferAttribute(t, 3)); const m = new THREE.Mesh(g, glazeMaterial(Uf, field, { sheet: true })); m.receiveShadow = true;
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2115, roughness: .5 }), rod = x => { const r = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, SH + .05, 20), wood); r.position.set(x, 0, .004); r.castShadow = true; return r; }; sheet.add(m, rod(-SW / 2 - .008)); sheet.userData.rod = rod(SW / 2 + .008); sheet.add(sheet.userData.rod); sheet.position.set(1.32, .52, -1.0); sheet.rotation.y = -.35; sheet.visible = false; scene.add(sheet); }

// ── 시점. at: 바라보는 점, from: 카메라, near: 다가갈 수 있는 거리, turn: 병이 도는 빠르기
const TALL = { at: [0, .205, 0], from: [.0, .315, 1.24] }, thR = M[ringId], ringAt = (dx, h, out) => { const r = P.wide(h) * .01; return [Math.sin(dx) * (r + out), h * .01, Math.cos(dx) * (r + out)]; };
const VIEWS = {
  전체: { ...TALL, turn: 1 },
  학과구름: { at: [0, .298, .115], from: [.02, .335, .52], turn: .35 },
  어깨: { at: [0, .392, .012], from: [.0, .72, .335], turn: .6 },
  입: { at: [0, .412, 0], from: [.05, .535, .175], turn: .6 },
  연꽃잎: { at: [0, .050, .06], from: [.0, .135, .44], turn: .35 },
  유약: { at: ringAt(0, 27.6, 0), from: ringAt(.10, 28.3, .058), turn: 0 },
  굽: { at: [0, .30, 0], from: [0, .36, .72], turn: .5, foot: 1, fixed: 1 },
  단면: { at: [.085, .178, 0], from: [.12, .385, 1.24], turn: 0, cut: 1 },
  조각: { at: [.218, .004, .135], from: [.237, .046, .262], turn: 0, cut: 1 },
  펼친무늬: { at: [1.36, .49, -1.0], from: [.80, .56, .42], turn: 0, sheet: 1 },
};
let keys = null, view = '전체', fly = null, spinOn = q.get('spin') !== '0', step = DONE, playing = false, heat = 0, angle = 0, wobble = 0, tilt = 0, open = 1, dragLight = false, labels = false, state = null, pick = -1, cutOn = false;
const facing = { 유약: () => -thR + .02, 학과구름: () => -thR, 단면: () => -(CUT0 + CUT1) / 2, 조각: () => -(CUT0 + CUT1) / 2 };
const fovOf = tall => tall ? 40 : 28, { px, size } = fitWindow({ renderer, comp, camera, fov: fovOf, lift: .44, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') });
function go(n, instant) {
  const v = VIEWS[n], was = view; view = n; keys?.stop(); if (step < DONE && (v.foot || v.cut || v.sheet)) setStep(DONE); cutOn = !!v.cut; U.uCut.value.set(CUT0, cutOn ? CUT1 - CUT0 : 0); cut.visible = cutOn; slab.visible = cutOn; sheet.visible = !!v.sheet; if (v.sheet && !instant) open = 0; else open = 1;
  if (facing[n]) { const a = facing[n](); angle = a; } R.uOn.value = v.foot ? 0 : 1; const at = V3(...v.at), from = V3(...v.from), wide = clamp(1.25 / (innerWidth / innerHeight), 1, 1.6); if (compact()) { if (n === '전체' || n === '단면' || n === '펼친무늬' || n === '굽') from.sub(at).multiplyScalar(n === '펼친무늬' ? 2.05 : n === '전체' ? wide * .74 : wide * .95).add(at); if (v.sheet) for (const p of [at, from]) p.sub(V3(.05, 0, .02)); } else if (v.sheet || n === '단면') { from.sub(at).multiplyScalar(clamp(1.62 / (innerWidth / innerHeight), 1, 1.6) * (v.sheet ? 1.15 : 1)).add(at); if (v.sheet) for (const p of [at, from]) p.add(V3(.05, 0, .02)); }
  fly = flight(camera, T, from, at, instant); if (instant) { camera.position.copy(from); T.copy(at); ctl.update(); } markView(n); renderer.shadowMap.needsUpdate = true; if (was !== n || instant) card();
}
// ── 만드는 과정
function setStep(v) {
  const was = step < DONE;   step = clamp(v, 0, DONE); state = making.apply(step); clay.visible = state.throwing; body.visible = !state.throwing; pot.scale.setScalar(state.size); room.wheel.visible = state.wheel; pot.position.y = state.wheel ? .022 : 0; heat = state.heat; $('#hour').value = step;
  if (step < DONE && (VIEWS[view].foot || VIEWS[view].cut || VIEWS[view].sheet)) go('전체'); R.uOn.value = state.wheel || VIEWS[view].foot ? 0 : 1; renderer.shadowMap.needsUpdate = true; title();
  if (keys && was !== step < DONE && view === '전체') { TALL.at[1] = VIEWS.전체.at[1] = step < DONE ? .236 : .205; const k = step < DONE ? 1.17 : 1; VIEWS.전체.from = [0, .315 * k, 1.24 * k]; go('전체'); }
}
let titled; const title = () => { const s = step < DONE && stageAt(step)[2], k = s || 'done'; if (titled === k) return; titled = k; say($('#clock b'), s ? 'stage.' + s : 'page.title'); say($('#clock span'), s ? 'stageSub.' + s : 'page.sub'); card(); };
STAGES.forEach(s => { const e = document.createElement('span'); say(e, 'mark.' + s[2]); e.style.left = s[0] + '%'; e.onclick = () => { setPlay(false); setStep(s[0] + (s[1] - s[0]) * .55); }; $('.marks').append(e); });
const setPlay = timeBar({ playing: false, onPlay: v => { playing = v; if (v && step >= DONE && state) { if (VIEWS[view] !== VIEWS.전체) go('전체'); setStep(0); } }, onHour: v => { setStep(v || (+$('#hour').value >= 24 ? +$('#hour').value : 0)); } }); $('#hour').oninput = e => { setPlay(false); setStep(+e.target.value); };

// ── 설명 카드
const PICKS = [['all', -1], ['up', 1], ['down', 2], ['cloud', 3], ['band', 0]];
function setPick(k) { pick = k; inlay.uPick.value = k; bake(); bakeFlat(); mark('#body .pick button', b => +b.dataset.k === k); }
function card() {
  const s = step < DONE && stageAt(step); say($('#card h2 span'), s ? 'stage.' + s[2] : 'info.' + view, { k: K }); $('#body').innerHTML = s ? `<p>${txt('stageText.' + s[2])}</p>` : txt('infoText.' + view, { k: K });
  if (!s && view === '단면') { const g = document.createElement('div'), b = document.createElement('button'); g.className = 'set'; g.dataset.go = '조각'; say(b, 'cut.piece'); b.onclick = () => go('조각'); g.append(b); $('#body').append(g); }
  if (!s && ['학과구름', '펼친무늬', '전체'].includes(view)) { const d = document.createElement('div'); d.className = 'set pick'; for (const [l, k] of PICKS) { const b = document.createElement('button'); say(b, 'pick.' + l); b.dataset.k = k; b.setAttribute('aria-pressed', k === pick); b.onclick = () => setPick(k); d.append(b); } $('#body').append(d); } else if (pick >= 0) setPick(-1);
}
addEventListener('lang', card);
foldCard(compact()); new ResizeObserver(() => $('#panel').style.setProperty('--card', $('#card').offsetHeight + 'px')).observe($('#card'));      // 휴대폰의 언어 단추가 카드에 가리지 않게

// ── 조작판
for (const n in VIEWS) if (n !== '조각') btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const setLight = n => { light.set(n); mark('#lights button', b => b.dataset.l === n); pad(); };
for (const n in LIGHTS) btn('#lights', 'light.' + n, () => cutTo(() => setLight(n))).dataset.l = n;
toggle('#show', 'show.turn', spinOn, () => spinOn = !spinOn); toggle('#show', 'light.drag', false, () => { dragLight = !dragLight; ctl.enabled = !dragLight; return dragLight; }); toggle('#show', 'word.이름표', false, () => labels = !labels);
// 빛의 방향: 둥근 판이나 화면을 끌어 옮긴다. 판의 가운데가 바로 위, 아래쪽이 보는 쪽이다
const svg = $('#pad svg'), viewAz = () => Math.atan2(camera.position.x - T.x, camera.position.z - T.z) / D2R;
function pad() { const r = (90 - clamp(light.el, 0, 90)) / 90 * 40, a = light.az * D2R, x = Math.sin(a) * r, y = Math.cos(a) * r; $('#dot').setAttribute('cx', x); $('#dot').setAttribute('cy', y); const L = $('#ray'); L.setAttribute('x2', x); L.setAttribute('y2', y); svg.setAttribute('aria-valuenow', Math.round(light.az)); }
const aim = (az, el) => { light.aim(az, el); pad(); };
{ let on = false; const move = e => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.x) / b.width * 100 - 50, y = (e.clientY - b.y) / b.height * 100 - 50; aim(Math.atan2(x, y) / D2R, 90 - Math.min(1, Math.hypot(x, y) / 40) * 90); }; svg.addEventListener('pointerdown', e => { on = true; svg.setPointerCapture(e.pointerId); move(e); }); svg.addEventListener('pointermove', e => on && move(e)); svg.addEventListener('pointerup', () => on = false); svg.addEventListener('pointercancel', () => on = false);
  svg.addEventListener('keydown', e => { const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); aim(light.az + d[0], light.el + d[1]); } });
  const c = renderer.domElement; let q0 = null; c.addEventListener('pointerdown', e => { if (dragLight) { q0 = [e.clientX, e.clientY, light.az, light.el]; c.setPointerCapture(e.pointerId); } }); c.addEventListener('pointermove', e => { if (q0 && dragLight) aim(q0[2] + (e.clientX - q0[0]) * .32, q0[3] - (e.clientY - q0[1]) * .22); }); c.addEventListener('pointerup', () => q0 = null); }

// ── 이름표
const TAGS = [], tag = (t, p, dx, dy, on) => { const d = document.createElement('div'), i = document.createElement('i'); say(d, 'tag.' + t); $('#tags').append(i, d); TAGS.push({ d, i, p: V3(...p), dx, dy, on }); };
{ const w = () => labels && view === '전체' && step >= DONE, side = (h, sx) => [sx * P.wide(h) * .01, h * .01, 0]; tag('mouth', [.030, .4205, 0], 70, -22, w); tag('yeoui', [.055, .402, .02], 120, -6, w); tag('up', side(32.7, -1), -70, -14, w); tag('down', side(26, -1), -74, 14, w); tag('lotus', side(4.5, 1), 74, -6, w); tag('foot', side(.6, 1), 60, 14, w);
  const y = .17 * K * .01, o = slab.position, z = .001, at = (x, d) => { const p = V3(x * .01, y - d * K * .01, z).applyAxisAngle(V3(0, 1, 0), slab.rotation.y).add(o); return [p.x, p.y, p.z]; }, s = () => view === '조각' && !fly; tag('glaze', at(-1.55, .018), -58, -46, s); tag('white', at(1.43, .065), 40, 90, s); tag('black', at(1.2, .06), -60, 110, s); tag('body', at(-1.0, .13), -92, 44, s); }
const v = V3(0, 0, 0); function placeTags() { for (const t of TAGS) { const on = t.on(); t.d.style.display = t.i.style.display = on ? '' : 'none'; if (!on) continue; v.copy(t.p).project(camera); const x = (v.x * .5 + .5) * innerWidth, y = (-v.y * .5 + .5) * innerHeight, k = compact() ? .55 : 1, tx = x + t.dx * k, ty = y + t.dy * k, w = t.d.offsetWidth; t.d.style.transform = `translate(${clamp(t.dx < 0 ? tx - w : tx, 4, innerWidth - w - 4)}px,${ty - 12}px)`; t.i.style.width = Math.hypot(tx - x, ty - y) + 'px'; t.i.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(ty - y, tx - x)}rad)`; } }

// ── 카메라가 병과 탁자 속으로 들어가지 않게
const GAP = .016, inPot = p => !VIEWS[view].foot && p.y > -.01 && p.y < .421 * pot.scale.y + pot.position.y + .012 && Math.hypot(p.x, p.z) < (P.wide(clamp((p.y - pot.position.y) * 100 / pot.scale.y, 0, 41.9)) * .01 * pot.scale.x + GAP);
keys = moveKeys({ camera, ctl, ground: (x, z) => Math.abs(x) < 1.18 && z > -.55 && z < .45 ? .02 : -.25, box: [-1.9, 1.9, -1.2, 1.8, 1.7], walk: .05, max: .7, reach: .5, onStart: () => { fly = null; }, solid: inPot });
function keepOut() { if (keys.free) return; const p = camera.position; if (p.y < .012) p.y = .012; if (inPot(p) && p.y < .43) { const r = Math.hypot(p.x, p.z) || 1e-3, want = P.wide(clamp((p.y - pot.position.y) * 100, 0, 41.9)) * .01 * pot.scale.x + GAP; p.x *= want / r; p.z *= want / r; camera.lookAt(T); } if (p.z < -1.25) p.z = -1.25; }

// ── 매 프레임
light.set(LIGHTS[q.get('light')] ? q.get('light') : '전시실'); mark('#lights button', b => b.dataset.l === light.name); pad(); size(); setStep(q.has('step') ? +q.get('step') : DONE); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); if (q.has('az')) aim(+q.get('az'), +(q.get('el') || light.el)); if (q.has('turn')) angle = +q.get('turn'); if (+q.get('play')) setPlay(true);
let t0 = performance.now(), time = 0, shown = 0; const Q = new THREE.Quaternion(), X = V3(1, 0, 0), Y = V3(0, 1, 0);
function frame(now) {
  const dt = Math.min(.05, (now - t0) / 1000); t0 = now; time += dt; px.tick(dt); const vw = VIEWS[view];
  if (playing) { setStep(step + dt * 2.1); if (step >= DONE) setPlay(false); }
  const spin = step < DONE ? state.spin : spinOn && !keys.free && !dragLight ? .16 * vw.turn : 0; if (spin) angle += spin * dt; tilt += ((vw.foot ? 1 : 0) - tilt) * (1 - Math.exp(-dt * 4)); if (Math.abs(tilt - (vw.foot ? 1 : 0)) > .002) renderer.shadowMap.needsUpdate = true;
  pot.quaternion.setFromAxisAngle(X, -tilt * 1.72).multiply(Q.setFromAxisAngle(Y, angle)); pot.position.y = (state.wheel ? .022 : 0) + tilt * .30; pot.position.z = tilt * .16; room.wheel.rotation.y = angle;
  if (open < 1) open = Math.min(1, open + dt * .55); Uf.uOpen.value = open; sheet.userData.rod.position.x = SW * (open - .5) + .008;
  const oil = light.name === '등잔', fl = oil ? 1 + .05 * Math.sin(time * 11) + .04 * Math.sin(time * 7.3 + 1) + .03 * Math.sin(time * 23) : 1; room.uT.value = time; common.uDim.value = { 전시실: .95, 햇빛: 1, 등잔: .5, '흐린 날': 1 }[light.name]; light.level(1 - .93 * clamp(heat * 1.1, 0, 1), fl); light.fire.intensity = heat * heat * .55; light.fire.visible = heat > 0; body.material.envMapIntensity = 1; scene.background.setRGB(.004 + heat * heat * .05, .004 + heat * heat * .012, .0045);
  if (fly) { glide(fly, dt, 1.5, camera, T, d => d * .08); if (fly.u >= 1) fly = null; } keys.move(dt); ctl.minDistance = keys.free ? .001 : .03; if (ctl.enabled || keys.free) ctl.update(); keepOut(); body.geometry = camera.position.distanceTo(pot.position) > .62 ? FAR : NEAR; camera.updateMatrixWorld(); // 멀리서는 성긴 몸을 쓴다. 삼각형이 화소보다 작으면 같은 화소를 여러 번 칠한다
  placeTags(); comp.render();
}
if (import.meta.env.VITE_TEST) window.__t = { U, comp, body, frame, light, scene, camera, ctl, renderer, go, setStep, set angle(v) { angle = v; }, get angle() { return angle; }, inlay, room, P, stop: () => { spinOn = false; } };
light.fire.visible = heat > 0; // 가마의 불빛은 구울 때만 켠다. 처음 켤 때 멈칫하지 않게 반대 경우도 첫 화면 뒤에 준비한다
await warm(renderer, scene, camera, comp, { states: [() => { const v = light.fire.visible; light.fire.visible = !v; return () => { light.fire.visible = v; }; }] }); renderer.shadowMap.needsUpdate = true; renderer.setAnimationLoop(frame); requestAnimationFrame(() => requestAnimationFrame(ready));
