import * as THREE from 'three';
import { $, q, btn, mark, markView, toggle, cutTo, ready, foldCard } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide } from '../../../../shared/stage.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { U } from './gold.js';
import { makeCrown } from './crown.js';
import { makeRoom, LIGHTS, HIGH } from './room.js';
import { PLATES, BAND, LAP, frame } from './shape.js';
import { TELL, DEBATE, STEPS, compareSvg } from './info.js';
import { say, t as txt } from '../../../../shared/locale.js';
import { sound } from './sound.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), compact = () => innerWidth <= 640, RAD = Math.PI / 180, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .006, 80), ctl = orbit(camera, renderer, { minDistance: .05, maxDistance: 3, rotateSpeed: .7 }), T = ctl.target;
const { comp } = makeComposer(renderer, scene, camera, .07, .5, 1.1); comp.insertPass(cleanPass(), 1); const syncCompact = () => document.body.classList.toggle('compact', compact()); syncCompact(); addEventListener('resize', syncCompact);
const style = new Style({ comp, camera });
const room = makeRoom(scene, renderer), crown = makeCrown(), { root, st } = crown; st.stand = room.cone; scene.add(root);

// ── 지금의 상태
let view = '', fly = null, auto = q.get('spin') !== '0' && !still, az = 0, phase0 = 0, held = false, time = 0, walking = false, walkT = 0, walkA = 0, grab = false, dragging = null, explode = 0, explodeTo = q.has('open') ? 1 : 0, foldTo = 0, tags = q.has('tags'), making = 0, mk = 9, lightDrag = false, wind = clamp(+(q.get('wind') ?? 25), 0, 100), keptLight = null;
const pos = V3(0, 0, 0), vel = V3(0, 0, 0), want = V3(0, 0, 0), acc = V3(0, 0, 0), off = V3(0, 0, 0), UP = V3(0, 1, 0);

// ── 시점. at(): [카메라, 바라보는 곳]. near, far: 다가가고 물러날 수 있는 거리, sway: 좌우로 천천히 흔드는 각도
const wide = () => !compact(), R = (a, r, y) => V3(Math.sin(a * RAD) * r, y, Math.cos(a * RAD) * r);
const VIEWS = {
  전체: { near: .32, far: 2.6, sway: .62, at: () => wide() ? [V3(.36, .26, 1.34), V3(.052, .062, 0)] : [V3(.34, .30, 1.72), V3(0, -.02, 0)] },
  세움장식: { near: .10, far: 1.2, sway: .34, at: () => [V3(.15, .24, wide() ? .62 : .86), V3(wide() ? .022 : 0, .178, .09)] },
  점무늬: { near: .035, far: .6, sway: .30, at: () => [V3(-.045, .325, wide() ? .285 : .33), V3(.006, .302, .118)] },
  달개: { near: .03, far: .6, sway: .34, at: () => { const p = R(71, .118, .165), d = R(38, .165, .045); return [d.add(p), p]; } },
  곱은옥: { near: .03, far: .6, sway: .36, at: () => { const p = R(-33, .108, .024); return [R(-24, .30, .052), wide() ? p.add(V3(.012, 0, .004)) : p]; } },
  관테: { near: .035, far: .7, sway: .40, at: () => [R(12, wide() ? .36 : .46, .10), R(9, .098, .026)] },
  사슴뿔: { near: .08, far: 1.1, sway: .34, at: () => [R(137, wide() ? .66 : .92, .255), wide() ? R(100, .060, .165) : R(130, .06, .16)] },
  드리개: { near: .05, far: .9, sway: .40, at: () => { const p = R(70, .105, -.105); return [R(52, wide() ? .64 : .84, -.03), p.add(V3(wide() ? .02 : 0, 0, 0))]; } },
  뒤에서: { near: .07, far: 1.2, sway: .30, at: () => [V3(-.03, .30, wide() ? -.40 : -.56), V3(0, .135, .05)] },
  출토: { near: .22, far: 1.4, sway: .30, tomb: true, at: () => wide() ? [V3(.20, .74, .34), V3(.05, .03, -.07)] : [V3(.22, 1.12, .50), V3(0, .03, -.06)] },
};
const f = fitWindow({ renderer, comp, camera, fov: p => p ? 36 : 30, lift: .42, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') }), { px, size } = f;
// 카메라가 들어가지 못하는 곳: 관테와 세움장식의 두께, 받침대, 상판
const planes = PLATES.map((p, i) => { const a = p.a * RAD, l = p.lean * RAD, s = Math.sin(a), c = Math.cos(a); return { S: crown.layoutC[i + 1].S, o: V3(s * 99, BAND.H - LAP + 14, c * 99), n: V3(s * Math.cos(l), -Math.sin(l), c * Math.cos(l)), v: V3(s * Math.sin(l), Math.cos(l), c * Math.sin(l)), u: V3(c, 0, -s) }; });
const solid = p => { if (room.tombOn) return Math.abs(p.x) < .125 && p.y < .075 && p.z > -.33 && p.z < .02; const x = p.x * 1e3, y = p.y * 1e3, z = p.z * 1e3, r = Math.hypot(x, z); if (y < 4 && y > -HIGH * 1e3 && r < room.cone(y) + 12) return true; if (explode > .02 || mk < 6) return false; if (y > -8 && y < BAND.H + 10 && Math.abs(r - 100) < 20) return true; for (const k of planes) { off.set(x, y, z).sub(k.o); if (Math.abs(off.dot(k.n)) < 17 && k.S(off.dot(k.u), off.dot(k.v) + 14) > -8) return true; } return false; };
const ground = (x, z) => room.tombOn ? .02 : Math.hypot(x, z) < .37 ? -HIGH + .015 : -.95;
const keys = moveKeys({ camera, ctl, ground, solid, box: [-1.9, 1.9, -1.9, 1.9, 1.5], walk: .07, max: .7, reach: .5, can: () => $('#cmp').hidden, onStart: () => { setAuto(false); fly = null; view = ''; held = true; } });
function go(n, instant) { const v = VIEWS[n]; if (!v) return; if (making && n) stopMake(); view = n; keys.stop(); held = false; markView(n); const run = () => { const [p, t] = v.at(); if (explodeTo && !v.tomb && n === '전체') { p.sub(t).multiplyScalar(1.32).add(t); } fly = flight(camera, T, p, t, instant || !!v.tomb !== room.tombOn); if (fly.u) land(); }; if (!!v.tomb !== room.tombOn) { if (instant) { setTomb(!!v.tomb); run(); } else cutTo(() => { run(); setTomb(!!v.tomb); }); } else run(); tell(); }
function land() { camera.position.copy(fly.p1); T.copy(fly.t1); fly = null; phase0 = time; az = 0; }
const setAuto = v => { auto = v; spinB?.setAttribute('aria-pressed', v); if (v) { phase0 = time; az = 0; } };
// 무덤에서 나온 모습: 관을 눕히고 세움장식을 한데 모은다. 앞뒤로 조금 눌린 꼴이다
function setTomb(on) { if (on && explodeTo) openB.click(); room.tombSet(on); foldTo = on ? 1 : 0; st.fold = 0; root.rotation.x = on ? -Math.PI / 2 : 0; root.scale.z = on ? .62 : 1; root.position.set(0, on ? .0665 : 0, on ? .10 : 0); st.g.set(0, on ? 0 : -1, on ? -1 : 0); st.floor = on ? 99 : undefined; st.stand = on ? null : room.cone; room.target.set(0, on ? .05 : .10, on ? -.05 : 0); room.set(room.mode);
  for (const c of crown.chain) for (const L of [c.long, c.short]) { const p = c.top.clone(); L.forEach((e, i) => { if (i) { const n = L.len[i - 1]; if (on) p.add(i < 3 ? V3(c.side * n * .2, -n * .45, -n * .88) : V3(c.side * n * (.12 + .3 * Math.sin(i * .5)), -n, 0)); else p.y -= n; } e.copy(L === c.short && !i ? c.long[1] : p); if (L === c.short && !i) p.copy(e); L.old[i].copy(e); }); } crown.update(.02, true); showPad(); }

// ── 글
let step = 0;
function tell() {
  const h = $('#card h2 span'), b = $('#say'); let H;
  if (making) { say(h, 'make.title', { n: step, name: 'make.' + step }); H = `<p>${txt('makeText.' + step)}</p>`; }
  else { const s = TELL.includes(view) ? view : '전체'; say(h, 'tell.' + s); H = `<p>${txt('tellText.' + s)}</p>` + (view === '출토' ? DEBATE.map(d => `<p><b>${txt('debate.' + d)}</b>${txt('debateText.' + d)}</p>`).join('') : ''); if (!view || view === '전체') H += `<p class="n">${txt('lightText.' + room.mode)}</p>`; }
  if (b._h !== H) { b.innerHTML = b._h = H; $('#card').scrollTop = 0; }
}
addEventListener('lang', tell);

// ── 만드는 과정. mk는 0~6, 단계마다 1씩 나아간다
const stepB = STEPS.map((s, i) => { const b = btn('#steps', 'make.button', () => setStep(i + 1), '', '', { n: i + 1, name: 'make.' + s }); return b; }), SPEED = [.24, .10, .22, .13, .24, .30], DOTS = crown.layoutC[1].dots;
const stepView = () => { const k = wide() ? 1 : 1.45; return { 1: [V3(.24, .32, .20 + .92 * k), V3(.05, .165, .13)], 2: [V3(-.30 * k, .30, -.30 * k), V3(-.015, .17, .14)], 3: [V3(-.22, .33, .16 + .66 * k), V3(.035, .185, .14)], 4: [V3(.30, .30, .17 + .84 * k), V3(.045, .172, .13)], 5: [V3(.50, .36, .02 + .98 * k), V3(.05, .135, .05)], 6: VIEWS.전체.at() }[step]; };
function setStep(n) { if (!making) { making = 1; keptLight = [room.mode, ...room.dir]; if (room.tombOn) setTomb(false); if (explodeTo) openB.click(); $('#steps').hidden = false; makeB.setAttribute('aria-pressed', true); markView(''); view = ''; } step = n; mk = n - 1 + .001; stepB.forEach((b, i) => b.setAttribute('aria-pressed', i === n - 1)); $('#steps').scrollLeft = stepB[n - 1].offsetLeft - 60; room.set('전시실'); if (n === 2) room.aim(-152, 34); lightB(); keys.stop(); held = false; fly = flight(camera, T, ...stepView(), false); crown.waste.visible = false; tell(); }
function stopMake() { making = 0; mk = 9; $('#steps').hidden = true; makeB.setAttribute('aria-pressed', false); room.punch.visible = false; if (keptLight) { room.set(keptLight[0]); room.aim(keptLight[1], keptLight[2]); lightB(); } }
const pq = new THREE.Quaternion(), Z = V3(0, 0, 1); function tool() { const on = making && mk > 1.03 && mk < 1.97; room.punch.visible = !!on; if (!on) return; const k = clamp((mk - 1.04) / .92, 0, 1) * DOTS.length, i = Math.min(DOTS.length - 1, Math.floor(k)), d = DOTS[i], e = frame(crown.layoutC[1], d[0], d[1]), b = crown.bones[1], n = e.N.clone().transformDirection(b).negate(), p = e.P.applyMatrix4(b).multiplyScalar(.001), t = (time * 5) % 1, hit = Math.pow(Math.abs(Math.cos(t * Math.PI)), 6); room.punch.position.copy(p).addScaledVector(n, .0003); room.punch.quaternion.copy(pq.setFromUnitVectors(Z, n)); room.hammer.position.set(0, 0, .107 + (1 - hit) * .030); room.hammer.rotation.x = (1 - hit) * .38;
  if (!fly && !held && !keys.free) { off.set(p.x - T.x + (wide() ? -.02 : 0), p.y + .005 - T.y, 0).multiplyScalar(.03); camera.position.add(off); T.add(off); } }

// ── 조작
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const lightB = () => { mark('#lights button[data-l]', b => b.dataset.l === room.mode); showPad(); }; for (const n in LIGHTS) btn('#lights', 'light.' + n, () => { room.set(n); lightB(); tell(); }).dataset.l = n; say(toggle('#lights', 'light.drag', false, () => (lightDrag = !lightDrag)), 'light.dragTip', undefined, 'title');
const openB = toggle('#show', 'word.분해', !!explodeTo, () => { explodeTo = explodeTo ? 0 : 1; if (making) stopMake(); if (view !== '전체') go('전체'); else go('전체'); return !!explodeTo; }), tagB = toggle('#show', 'word.이름표', tags, () => (tags = !tags)), makeB = toggle('#show', 'word.만드는 과정', false, () => { if (making) { stopMake(); go('전체'); return false; } setStep(1); return true; });
const compare = () => { $('#cmp').innerHTML = `<div><h2><span>${txt('cmp.title')}</span><button id="cx">${txt('ui.close')}</button></h2><div class="fig">${compareSvg()}</div><p>${txt('cmp.note')}</p></div>`; $('#cx').onclick = () => cmpB.click(); }; addEventListener('lang', () => $('#cmp').firstChild && compare());
const cmpB = toggle('#show', 'cmp.button', false, () => { const c = $('#cmp'); c.hidden = !c.hidden; if (!c.hidden && !c.firstChild) compare(); return !c.hidden; });
toggle('#show', 'word.소리', false, () => sound.toggle()); const spinB = toggle('#show', 'ui.spin', auto, () => { setAuto(!auto); return auto; });
foldCard(compact()); new ResizeObserver(() => $('#panel').style.setProperty('--card', $('#card').offsetHeight + 'px')).observe($('#card'));      // 휴대폰의 언어 단추가 카드에 가리지 않게
const setWind = v => { wind = clamp(v, 0, 100); $('#hour').value = wind; say($('#wv'), 'wind.' + (wind < 1 ? 'none' : wind < 34 ? 'calm' : wind < 67 ? 'breeze' : 'strong')); st.wind = wind / 100; st.still = 0; }; $('#hour').oninput = e => setWind(+e.target.value); setWind(wind);
const setWalk = v => { walking = v; say($('#play'), v ? 'shake.stop' : 'word.걷기'); $('#play').setAttribute('aria-pressed', v); st.still = 0; }; $('#play').onclick = () => setWalk(!walking); setWalk(q.has('walk'));
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); setWalk(!walking); } if (e.code === 'Escape' && !$('#cmp').hidden) cmpB.click(); });
$('#tap').onclick = () => { const a = Math.random() * 6.3; crown.tap(V3(Math.sin(a) * 40, 210, 110 + Math.cos(a) * 10), 1.15); kick(V3(Math.sin(a), .3, Math.cos(a)), .5); }; $('#grab').onclick = () => { grab = !grab; $('#grab').setAttribute('aria-pressed', grab); document.body.classList.toggle('grab', grab); };
const kick = (d, v) => { vel.addScaledVector(d, v * .12); st.still = 0; };

// 빛의 방향판. 가운데가 머리 위, 가장자리가 눈높이다. 위쪽이 관의 뒤, 아래쪽이 앞
const pad = $('#pad'); function showPad() { const [a, e] = room.dir, r = clamp((90 - e) / 90, 0, 1) * 46, d = pad.querySelector('i'); d.style.left = 50 + Math.sin(a * RAD) * r + '%'; d.style.top = 50 + Math.cos(a * RAD) * r + '%'; say(pad, 'light.at', { a: Math.round(a), e: Math.round(e) }, 'aria-valuetext'); }
const padTo = e => { const b = pad.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1, r = Math.min(1, Math.hypot(x, y) / .92); room.aim(Math.atan2(x, y) / RAD, 90 - r * 90); showPad(); }; pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); padTo(e); pad.onpointermove = padTo; }; pad.onpointerup = pad.onpointercancel = () => { pad.onpointermove = null; };
pad.onkeydown = e => { const k = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.code]; if (k) { e.preventDefault(); e.stopPropagation(); room.aim(room.dir[0] + k[0], room.dir[1] + k[1]); showPad(); } };
// 화면을 누르고 끌기: 짧게 누르면 톡 건드리고, 켜 둔 단추에 따라 관이나 빛이 따라온다
const ray = new THREE.Raycaster(), hitAt = e => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); let best = null, m = 1e9; for (const o of crown.P) { off.copy(o.H).multiplyScalar(.001); if (!o.isJ) off.y -= .005; root.localToWorld(off); const d = ray.ray.distanceToPoint(off), l = off.distanceTo(camera.position), s = d * 26 + l * .25; if (d < .012 + l * .012 && s < m) { m = s; best = o; } } return best; };
let down = null; const cv = renderer.domElement; cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), px: e.clientX, py: e.clientY }; if (e.button) return; if (lightDrag || grab) { dragging = lightDrag ? 'light' : 'crown'; ctl.enabled = false; } }, true);
addEventListener('pointermove', e => { if (!down || !dragging) return; const dx = e.clientX - down.px, dy = e.clientY - down.py; down.px = e.clientX; down.py = e.clientY; if (dragging === 'light') { const c = Math.atan2(camera.position.x - T.x, camera.position.z - T.z) / RAD, b = Math.abs(((room.dir[0] - c + 540) % 360) - 180) < 90 ? 1 : -1; room.aim(room.dir[0] + dx * .32 * b, room.dir[1] - dy * .28); showPad(); } else { const s = camera.position.distanceTo(T) * .0009, m = camera.matrixWorld.elements; want.x = clamp(want.x + m[0] * dx * s, -.05, .05); want.z = clamp(want.z + m[2] * dx * s, -.05, .05); want.y = clamp(want.y - dy * s, -.004, .06); st.still = 0; } });
const up = e => { if (!down) return; const quick = performance.now() - down.t < 400 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6; down = null; dragging = null; want.set(0, 0, 0); if (quick && e.target === cv) { const h = hitAt(e); if (h) crown.tap(h.H, 1); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
ctl.addEventListener('start', () => { held = true; });

// ── 이름표
const box = $('#tags'), pv = V3(0, 0, 0), P1 = (b, x, y, z) => V3(x, y, z).applyMatrix4(crown.bones[b]), item = (L, f) => crown.items[L].find(f).H.clone(), TAGS = () => { const far = 1 + explode * .8, A = [['tree', P1(1, 13, 300, 125), [70, -34]], ['antler', P1(5, -88, 262, -92), [-90, -40]], ['bud', P1(2, 128, 296, 60), [90, 0]], ['spangle', item('S', s => s.b === 3 && s.v > 120 && s.v < 140), [-190, 44]], ['jade', item('J', j => j.b === 1 && j.u < -20 && j.v > 100).add(V3(-4, -10, 4)), [-170, -30]], ['band', P1(0, 70, 30, 72), [150, 26]], ['wave', P1(0, -14, 7, 101), [-215, 34]], ['long', V3().setFromMatrixPosition(crown.bones[26 + 8]), [100, 0]], ['leaf', V3().setFromMatrixPosition(crown.bones[26 + 15]).add(V3(0, -26, 0)), [100, 20]], ['short', V3().setFromMatrixPosition(crown.bones[6 + 18]).add(V3(0, -16, 0)), [-110, 48]]]; if (explode > .5) A.push(['nail', crown.items.R[0].P.clone().applyMatrix4(crown.bones[1]).add(V3(0, 0, 24)), [-170, 34]]); return A; };
let shown = 0; function drawTags() { const on = (tags || explode > .6) && !making && !room.tombOn && !fly && explode === explodeTo && $('#cmp').hidden; if (!on) { if (shown) box.replaceChildren(); shown = 0; return; } const L = TAGS(); if (shown !== L.length) { box.replaceChildren(...L.flatMap(l => { const i = document.createElement('i'), e = document.createElement('div'); say(e, 'tag.' + l[0]); return [i, e]; })); shown = L.length; } const k = compact() ? .45 : 1, bottom = innerHeight - $('#panel').offsetHeight - 30; L.forEach(([, p, [dx, dy]], n) => { pv.copy(p).multiplyScalar(.001); root.localToWorld(pv).project(camera); const i = box.children[n * 2], e = box.children[n * 2 + 1], x = (pv.x + 1) / 2 * innerWidth, y = (1 - pv.y) / 2 * innerHeight, w = e.offsetWidth, X = clamp(x + dx * k, w / 2 + 6, innerWidth - w / 2 - 6), Y = clamp(y + dy * (k < 1 ? .8 : 1), k < 1 ? 80 : 60, bottom - 10), vis = pv.z < 1 && x > 0 && x < innerWidth && y > 0 && y < bottom; i.style.display = e.style.display = vis ? '' : 'none'; e.style.transform = `translate(${X - w / 2}px,${Y - 12}px)`; i.style.width = Math.hypot(X - x, Y - y) + 'px'; i.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(Y - y, X - x)}rad)`; }); }

// ── 관의 움직임: 잡아끌기와 걷기. 가속도를 달개에 전한다
let lastA = 0, spinV = 0; function shake(dt) {
  walkA += ((walking ? 1 : 0) - walkA) * Math.min(1, dt * 3); if (walkA > .002) walkT += dt; else walkA = 0; const w = 2 * Math.PI * 1.75, a = walkA, s = Math.sin(w * walkT), heel = Math.pow(Math.max(0, Math.cos(w * walkT)), 24);
  acc.copy(want).sub(pos).multiplyScalar(dragging === 'crown' ? 900 : 420).addScaledVector(vel, dragging === 'crown' ? -42 : -11); vel.addScaledVector(acc, dt); pos.addScaledVector(vel, dt); if (!dragging && pos.lengthSq() < 1e-9 && vel.lengthSq() < 1e-7) { pos.set(0, 0, 0); vel.set(0, 0, 0); acc.set(0, 0, 0); }
  const ca = Math.atan2(camera.position.x - T.x, camera.position.z - T.z); let dv = ca - lastA; if (dv > Math.PI) dv -= 2 * Math.PI; if (dv < -Math.PI) dv += 2 * Math.PI; lastA = ca; const sv = fly || room.tombOn ? 0 : dv / dt, sa = clamp((sv - spinV) / dt, -60, 60); spinV = sv; st.spin = held || fly ? sa * .6 : 0;
  st.acc.copy(acc).multiplyScalar(-.55).clampLength(0, 26); st.acc.x += a * (Math.sin(w * .5 * walkT) * 1.5 + heel * 2.2); st.acc.y += a * (s * 2.0 - heel * 7); st.acc.z += a * (Math.cos(w * walkT + .5) * 1.2 + heel * 3.4);
  // 관테가 받침대에 걸리지 않게, 옆으로 밀리면 조금 들린다
  if (!room.tombOn) root.position.set(pos.x + a * .0035 * Math.sin(w * .5 * walkT), pos.y + a * .0028 * (1 + s) + .017 * THREE.MathUtils.smoothstep(Math.hypot(pos.x, pos.z), .004, .010), pos.z + a * .0015 * Math.cos(w * walkT)); }

// ── 한 장면씩
let t0 = performance.now(), tick = 0; const oldP = V3(0, 0, 0);
function frameAt(now) {
  requestAnimationFrame(frameAt); const real = (now - t0) / 1000, dt = clamp(real, .001, .05); t0 = now; time += dt; px.tick(real); U.uT.value = time;
  if (explode !== explodeTo) { explode = clamp(explode + Math.sign(explodeTo - explode) * dt * .9, 0, 1); st.explode = explode * explode * (3 - 2 * explode); st.still = 0; } if (st.fold !== foldTo) { st.fold = clamp(st.fold + Math.sign(foldTo - st.fold) * dt * .45, 0, 1); st.still = 0; }
  if (making) { mk = Math.min(step - .001, mk + dt * SPEED[step - 1]); } if (st.make !== mk) { st.make = mk; st.still = 0; } tool();
  const v = VIEWS[view]; if (fly) { const k = glide(fly, dt, 1.5, camera, T, d => Math.min(.12, d * .14)); if (!room.tombOn) { const p = camera.position, r = Math.hypot(p.x, p.z); if (r < .16 && p.y < .36) { const m = .16 / Math.max(r, .02); p.x *= m; p.z *= m; } } if (k >= 1) land(); }
  else if (!keys.free && auto && !held) { const s = making ? .22 : v?.sway ?? .3, w = s * Math.sin((time - phase0) * .17), a = w - az; az = w; camera.position.sub(T).applyAxisAngle(UP, a).add(T); }
  ctl.minDistance = v?.near ?? .05; ctl.maxDistance = v?.far ?? 2.6; ctl.maxPolarAngle = room.tombOn ? 1.45 : 1.95; ctl.enabled = !fly && !dragging; oldP.copy(camera.position); keys.move(dt); if (!fly) ctl.update();
  if (!fly && !keys.free) { const p = camera.position; p.y = Math.max(p.y, ground(p.x, p.z)); for (let i = 0; i < 60 && solid(p); i++) { off.subVectors(p, T).normalize(); p.addScaledVector(off, .003); } camera.lookAt(T); }
  shake(dt); root.updateMatrixWorld(true); U.uInv.value.copy(root.matrixWorld).invert(); const moved = crown.update(dt), lit = room.update(time); crown.near = camera.position.distanceTo(T) < (crown.near ? .52 : .46); const swap = crown.lod(crown.near); crown.order(camera.position); if (swap || ((moved || lit || making) && ++tick % 2)) renderer.shadowMap.needsUpdate = true; if (st.clink) { sound.clink(st.clink); st.clink = 0; } drawTags(); comp.render(dt);
}

const light0 = LIGHTS[q.get('light')] ? q.get('light') : '전시실'; room.set(light0); if (q.has('la')) room.aim(+q.get('la'), +(q.get('le') ?? 30)); size(); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); lightB(); if (room.tombOn) { st.fold = 1; } if (explodeTo) { explode = 1; st.explode = 1; }
crown.settle(q.has('walk') ? 60 : 200); if (q.has('az')) { camera.position.sub(T).applyAxisAngle(UP, +q.get('az') * (VIEWS[view]?.sway || 0)).add(T); held = true; } if (q.has('dist')) { camera.position.sub(T).multiplyScalar(+q.get('dist')).add(T); held = true; } camera.lookAt(T); if (q.has('step')) { setStep(clamp(+q.get('step'), 1, 6)); fly.u = .999; mk = step - 1 + clamp(+(q.get('mk') ?? .5), 0, .99); if (q.has('mk')) SPEED.fill(0); }
root.updateMatrixWorld(true); U.uInv.value.copy(root.matrixWorld).invert(); await warm(renderer, scene, camera, comp); comp.render();
if (import.meta.env.VITE_TEST) window.__crown = { crown, room, camera, ctl, renderer, scene, U, THREE, go, get time() { return time; } };
requestAnimationFrame(t => { t0 = t; frameAt(t); ready(); });
