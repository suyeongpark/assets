import * as THREE from 'three';
import { S, setHour, phase } from './day.js';
import { U } from './look.js';
import { INFO, SLOTS, part, mesh } from './model.js';
import { TILT, PIVOT, LIT, STEP, SAN, slotAt, volley, scatter, at, speed, range, top, ss, clamp } from './flight.js';
import { Smoke, Flames } from './fire.js';
import { Field, ground, RACK } from './field.js';
import { Lab, LAB, NAMES, SPEC } from './lab.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, cleanPass, warm, skipDark } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { follow } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';

const V = (...a) => new THREE.Vector3(...a), RD = Math.PI / 180, compact = () => innerWidth <= 640, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .05, 2600);
skipDark(); const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0xa8bcff, 0); moon.position.set(.5, .7, .55); scene.add(moon);
const field = new Field(scene, sun), smoke = new Smoke(scene), flames = new Flames(scene), lab = new Lab(scene), envLight = skyLight(renderer, scene, field.sky, field.envMat);
const lamp = new THREE.PointLight(0xffc890, 0, 9, 1.4); lamp.position.set(LAB[0] - .7, 2.1, LAB[2] + 1.9); scene.add(lamp);      // 상 앞을 비추는 등불
const { comp, bloom } = makeComposer(renderer, scene, camera, .2, .5, 1); comp.insertPass(cleanPass(), 1); { const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); }
const style = new Style({ comp, camera });

// ── 화차, 재워 둔 화살, 전시대, 산화신기전과 가위다리
const cart = new THREE.Group(); cart.position.copy(PIVOT); scene.add(cart); mesh(part(['Axle', 'Body', 'Launcher'], 'Cart'), cart); const prop = mesh(part(['Prop']), cart), cords = [0, 1, 2, 3, 4, 5, 6].map(r => mesh(part(['Cord' + r], 'Cart'), cart)); prop.position.set(INFO.rear[0], INFO.rear[2], -INFO.rear[1]);
mesh(part(['WheelL', 'WheelR'], 'Singijeon'), scene); const rack = mesh(part(['Rack', 'Rocket_so', 'Rocket_mid', 'Rocket_dae', 'Rocket_san'].flatMap(n => n === 'Rack' ? [n] : ['shaft', 'head', 'tube', 'fuse', 'bind', 'fin', 'bomb'].filter(p => p !== 'head' || /so|mid/.test(n)).filter(p => p !== 'bomb' || /dae/.test(n)).map(p => n.slice(7) + '_' + p)), 'Display'), scene); rack.position.set(...RACK);
const whole = k => part(['shaft', 'head', 'tube', 'fuse', 'bind', 'fin'].filter(p => p !== 'head' || k === 'mid').map(p => `${k}_${p}`), 'Rocket_' + k), arrows = mesh(whole('mid'), scene, SLOTS.length), big = mesh(whole('san'), scene), trestle = mesh(part(['Trestle']), scene), seeds = new THREE.Group(); trestle.rotation.y = 0;

// ── 상태
let what = q.get('w') === '산화' ? '산화신기전' : '화차', tilt = clamp(+(q.get('a') ?? 32), ...TILT), aim = tilt, T = 0, playing = false, slow = q.get('slow') === '1', hour = clamp(+(q.get('t') ?? 16.2), 0, 23.999), hourTo = null, run, view = '', fly = null, auto = q.get('spin') !== '0', clockT = 0, drag = false, tall = false, tags = q.get('tags') !== '0', shT = 9, dirty = true, held = 0;
const O = new THREE.Object3D(), X = V(1, 0, 0), p = V(), d = V(), tmp = V(), tmp2 = V(), focus = V(), off = V(0, 0, 0);
const aimRun = () => { run = what === '화차' ? volley(tilt) : scatter(tilt); smoke.lay(run); $('#say').dataset.k = ''; dirty = true; };
function pose() {      // 수레를 기울이고 받침대의 발을 땅에 댄다
  cart.rotation.z = tilt * RD; const c = Math.cos(tilt * RD), s = Math.sin(tilt * RD), h = PIVOT.y + INFO.rear[0] * s + INFO.rear[2] * c, L = INFO.top + INFO.axh + .03; prop.rotation.z = -Math.acos(clamp(h / L, 0, 1)) - tilt * RD; const e = Math.max(24, tilt) * RD, l = 1.775 / Math.sin(e); trestle.position.set(SAN.x + l * Math.cos(e), 0, SAN.z); cart.updateMatrixWorld(true); dirty = true;
}
function bodies() {      // 시각 T의 화살 자리
  const L = run.kind === '화차' ? run.L : null; for (let i = 0; i < SLOTS.length; i++) { const b = L?.[i]; if (b && at(b, T, p, d) >= 0) { O.position.copy(p); O.quaternion.setFromUnitVectors(X, d); } else { slotAt(i, tilt, O.position); O.rotation.set(0, 0, tilt * RD); } O.updateMatrix(); arrows.setMatrixAt(i, O.matrix); } arrows.instanceMatrix.needsUpdate = true;
  cords.forEach((m, r) => { m.visible = !L || T < LIT + (6 - r) * STEP + .12; }); const e = Math.max(24, tilt) * RD; if (!L && at(run.L[0], T, p, d) >= 0) { big.position.copy(p); big.quaternion.setFromUnitVectors(X, d); } else { big.position.set(SAN.x - INFO.rocket.san.xb * Math.cos(e), .02 - INFO.rocket.san.xb * Math.sin(e), SAN.z); big.rotation.set(0, 0, e); }
}

// ── 시점. at(): [카메라, 바라보는 곳]   r: 그림자가 미치는 넓이   near, far: 다가가고 물러날 수 있는 거리   sway: 저절로 도는 빠르기
const loc = (x, y, z) => { const c = Math.cos(tilt * RD), s = Math.sin(tilt * RD); return V(x * c - y * s, PIVOT.y + x * s + y * c, z); }, san = () => run.kind !== '화차', wide = k => tall ? k : 1;
const back = (a, b, k) => { a.sub(b).multiplyScalar(wide(k)).add(b); return [a, b]; };
const VIEWS = {
  전체: { r: 11, near: 1.5, far: 40, sway: .5, at: () => san() ? back(V(5.6, 2.3, 16.2), V(.4, 1.35, 8.6), 1.35) : back(V(5.0, 2.15, 6.3), V(tall ? -.3 : -1.0, .95, -.7), 1.45) },
  화차: { r: 3.2, near: .9, far: 9, sway: .55, at: () => back(V(2.75, 1.62, 3.05), V(tall ? -.1 : .12, .84, 0), 1.7) },
  신기전기: { r: 1.9, near: .35, far: 4, sway: .5, at: () => { const c = loc(.42, .93, 0), f = loc(1.42, .93, 0).sub(c); return back(c.clone().addScaledVector(f, 1.12).add(V(0, .30, .92)), c.add(V(tall ? 0 : .02, -.06, tall ? 0 : -.05)), 1.35); } },
  바퀴: { r: 1.9, near: .4, far: 4, sway: .4, at: () => back(V(.95, .80, 1.72), V(tall ? 0 : .16, .46, .24), 1.35) },
  뒤에서: { r: 11, near: 1.2, far: 30, sway: .10, at: () => san() ? back(V(-9.2, 2.2, 11.6), V(6, 4.2, 8), 1.1) : back(V(-7.2, 2.5, 3.0), V(4, 2.05, -.8), 1.1) },
  따라가기: { r: 6, near: .8, far: 30, sway: .25, follow: true },
  과녁: { r: 24, near: 4, far: 90, sway: .22, at: () => { if (san()) { const b = run.L[0]; at(b, run.split, p); return [V(p.x + 26, 2.6, tall ? 120 : 88), V(p.x + 36, Math.max(8, p.y * .5), 0)]; } const x = clamp(range(run)[1], 60, 250); return back(V(x + 27, 3.4, 31), V(x + 2, 3.6, 0), 1.25); } },
  '네 신기전': { r: 5, near: .5, far: 14, sway: .3, at: () => back(V(RACK[0] + (tall ? .5 : .6), 1.55, RACK[2] + 6.6), V(RACK[0] + (tall ? .3 : .6), tall ? 1.0 : 1.04, RACK[2]), 1.85) },
  뜯어보기: { r: 2.6, near: .16, far: 6, sway: .28, lab: true, at: () => { const I = INFO.rocket[lab.kind], L = I.h * 2, b = lab.big, e = lab.to, c = V(LAB[0] + (b ? L * (.10 + .16 * e) : L * ((lab.kind === 'mid' ? .10 : 0) + .40 * e)), LAB[1] + (b ? .92 : .895) + L * (b ? .17 : .28) * e - I.d * .5, LAB[2]), w = (b ? 1.95 : L * 2.7) * (1 + (lab.big ? .28 : .46) * e) * (tall ? 1.55 : 1); return [c.clone().add(V(-w * .05, w * .50, w * .92)), c]; } },
};
const size_ = fitWindow({ renderer, comp, camera, fov: t => (tall = t) ? 50 : 36, lift: .42, after: (w, h, r) => { field.starPx.value = r; U.uPx.value = 2 * Math.tan(camera.fov * RD / 2) / (h * r); document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px'); } }), { px, size } = size_, ctl = orbit(camera, renderer, { rotateSpeed: .55 });
const lead = () => run.L[run.lead], leadAt = (o, dir) => { const b = lead(), k = at(b, T, o, dir); if (k < 0) { if (san()) o.copy(big.position); else slotAt(b.i, tilt, o); dir?.set(Math.cos(tilt * RD), Math.sin(tilt * RD), 0); } return k; };
const chase = () => san() ? off.set(-8.5, 1.2, 5.2) : off.set(-2.15, .50, 1.75);
function go(n, instant) {
  const W = VIEWS[n], was = VIEWS[view]; if (!W) return; view = n; keys.stop(); held = 0; markView(n); fly = null; card();
  if (W.follow) { const f = () => { const b = lead(); if (T <= 0 || T > b.t2 - 1) { T = Math.max(0, b.t0 - .9); play(true); } leadAt(focus); ctl.target.copy(focus); camera.position.copy(focus).add(chase()); }; setSlow(true); return instant ? f() : cutTo(f); }
  if (was?.follow && slow) setSlow(false); const [a, b] = W.at(); if (instant || was?.follow || camera.position.distanceTo(a) > 45) { const f = () => { camera.position.copy(a); ctl.target.copy(b); }; return instant ? f() : cutTo(f); } fly = flight(camera, ctl.target, a, b);
}
const boxes = [[-.55, .95, .8, 2.0, .62], [-1.5, -.55, .6, 1.4, .5]], floorAt = (x, z) => ground(x, z) + .16;
const solid = P => { if (Math.abs(P.x - LAB[0]) < (lab.big ? 1.6 : .85) && Math.abs(P.z - LAB[2]) < .48 && P.y < .82) return true; tmp.copy(P).sub(PIVOT).applyAxisAngle(V(0, 0, 1), -tilt * RD); if (tmp.x > -1.5 && tmp.x < .95 && Math.abs(tmp.z) < .42 && Math.abs(tmp.y - .69) < .09 || tmp.x > -.95 && tmp.x < .66 && Math.abs(tmp.z) < .62 && tmp.y > .60 && tmp.y < 1.36) return true; if (Math.hypot(P.x, P.y - PIVOT.y) < .52 && Math.abs(P.z) < .48) return true; return field.solid(P); };
const keys = moveKeys({ camera, ctl, ground: floorAt, solid, box: [-120, 640, -190, 190, 130], walk: .8, max: 60, reach: 40, can: () => !fly, onStart: () => { setAuto(false); if (VIEWS[view]?.follow) setSlow(false); view = ''; card(); } });

// ── 조작
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const play = v => { playing = v; $('#play').textContent = v ? '정지' : '재생'; $('#play').setAttribute('aria-pressed', v); }, shoot = () => { if (VIEWS[view]?.lab || view === '네 신기전' || view === '바퀴') go('전체'); T = 0; tilt !== aim && (tilt = aim, pose(), aimRun()); play(true); };
$('#play').onclick = () => { if (!playing && T >= run.end - .05) T = 0; play(!playing); }; $('#shoot').onclick = shoot; $('#prog').oninput = e => { T = e.target.value / 1000 * run.end; play(false); }; addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('#play').onclick(); } });
const slowB = toggle('#speed', '느리게', slow, () => (slow = !slow)), setSlow = v => { slow = v; slowB.setAttribute('aria-pressed', v); };
$('#ang').oninput = e => { aim = +e.target.value; if (T > 0) { T = 0; play(false); } $('#angv').textContent = aim + '도'; };
for (const n of ['화차', '산화신기전']) btn('#what', n === '화차' ? '중신기전 100발' : '산화신기전 1발', () => cutTo(() => pick(n)), '', n === '화차' ? '화차에서 쏜다' : '가위다리에 걸쳐 쏜다').dataset.w = n;
function pick(n) { what = n; T = 0; mark('#what button', b => b.dataset.w === n); $('#ang').min = n === '화차' ? 0 : 24; if (n !== '화차' && aim < 24) aim = tilt = 24; $('#ang').value = aim; $('#angv').textContent = aim + '도'; pose(); aimRun(); shoot(); const v = VIEWS[view]; go(!v || v.lab || view === '네 신기전' || view === '화차' || view === '신기전기' || view === '바퀴' ? '전체' : view, true); }
for (const [n, h] of [['낮', 15.2], ['노을', 18.62], ['밤', 20.6]]) btn('#sky', n, () => { hourTo = h; }).dataset.h = h; $('#hour').oninput = e => { hour = +e.target.value % 24; hourTo = null; dirty = true; };
for (const k in NAMES) btn('#kinds', NAMES[k], () => { const was = lab.kind; if (was !== k) lab.pick(k); go('뜯어보기'); markKind(); }).dataset.k = k; const markKind = () => mark('#kinds button', b => VIEWS[view]?.lab && b.dataset.k === lab.kind);
lab.to = q.has('open') ? 1 : 0; lab.e = lab.to; if (q.get('cut') === '0') lab.cut = false; const toLab = () => { if (!VIEWS[view]?.lab) go('뜯어보기'); };
toggle('#opts', '분해', !!lab.to, () => { lab.to = lab.to ? 0 : 1; go('뜯어보기'); return !!lab.to; }); toggle('#opts', '단면', lab.cut, () => { lab.cut = !lab.cut; lab.pose(); dirty = true; toLab(); return lab.cut; }); toggle('#opts', '이름표', tags, () => { tags = !tags; if (tags && !VIEWS[view]?.lab && !NAMED[view]) go('뜯어보기'); return tags; }); const spinB = toggle('#opts', '자동 회전', auto, () => (auto = !auto)), setAuto = v => { auto = v; spinB.setAttribute('aria-pressed', v); };
$('#fold').onclick = () => { const c = $('#card').classList.toggle('fold'); $('#fold').textContent = c ? '펴기' : '접기'; $('#fold').setAttribute('aria-expanded', !c); }; if (compact()) $('#fold').click();
renderer.domElement.addEventListener('pointerdown', () => { drag = true; held = 1; }); addEventListener('pointerup', () => { drag = false; }); renderer.domElement.addEventListener('wheel', () => { held = 1; }, { passive: true });

// ── 설명 카드
const TELL = {
  전체: ['신기전과 화차', '1448년(세종 30) 고려 때부터 쓰던 로켓 화살 주화(走火)를 고쳐 신기전(神機箭)이라 했다. 1451년(문종 1)에는 중신기전 100발을 꽂아 잇달아 쏘는 화차를 만들었다. 문종이 짜임을 직접 일러 주었다고 실록에 적혀 있다.', [['화차', '두 사람이 끈다'], ['중신기전', '100발을 7층으로'], ['여섯 층', '15발씩'], ['맨 아래층', '10발']]],
  화차: ['문종 화차(1451)', '몸체를 바퀴 축 위로 기둥을 세워 올려놓았다. 손잡이 쪽을 내리면 앞이 들려 쏘는 각도가 커진다. 평소에는 틀을 떼고 짐수레로 쓰게 했다. 아래 막대로 각도를 바꿔 보자.', [['바퀴 지름', '87cm'], ['몸체', '길이 2.3m, 너비 74cm'], ['가장 큰 각도', '약 40도']]],
  신기전기: ['신기전기(神機箭機)', '구멍 뚫린 네모난 나무통 100개를 상자 속에 7층으로 쌓았다. 화살은 꼬리부터 밀어 넣는다. 층마다 심지를 한데 모아 불을 붙이면 위층부터 차례로 나간다.', [['나무통 하나', '길이 7촌 5분, 너비 1촌 8분'], ['구멍 지름', '1촌 5분(4.6cm)'], ['틀 전체', '길이 3척 7촌 5분(1.15m)']]],
  바퀴: ['바퀴와 축', '바퀴 사이가 몸체보다 좁아 좁은 길도 지난다. 바퀴통, 살 열넷, 일곱 토막을 이은 테로 되어 있다. 살의 수는 1474년 병기도설의 그림을 따랐고, 쇠 테와 못은 추정이다.', [['지름', '87cm'], ['살', '14개']]],
  뒤에서: ['불을 붙이면', '심지가 타들어 가 약통에 불이 붙는다. 가스가 뒤로 뿜어 나오는 힘으로 화살이 스스로 날아간다. 활이나 포처럼 밀어내는 장치가 없으므로 화차는 방향과 각도만 잡아 준다.', null],
  따라가기: ['화살 한 발을 따라서', '약통이 타는 동안 빨라지고, 다 탄 뒤에는 던진 돌처럼 떨어진다. 긴 화살대와 깃이 머리가 앞을 보게 잡아 준다.', null],
  과녁: ['빈 들의 과녁', '깃대는 100m부터 50m마다 섰다. 중신기전이 날아간 거리는 자료마다 150m에서 250m까지 다르다. 이 화면은 복원해 쏘아 본 값(200~250m)에 맞췄다.', null],
  '네 신기전': ['네 가지를 나란히', '위에서부터 소신기전, 중신기전, 산화신기전, 대신기전이다. 대신기전은 사람 키의 세 배가 넘는다. 옆에 선 사람의 키는 170cm다.', [['소신기전', '1.01m'], ['중신기전', '1.38m'], ['산화신기전', '5.21m'], ['대신기전', '5.21m + 발화통']]] };
const KTELL = { so: '가장 작은 신기전이다. 앞쪽 발화통 없이 쇠촉만 달았다.', mid: '화차에 꽂아 쏘던 신기전이다. 약통 앞 끝 속에 작은 발화통이 들어 있어, 다 날아가면 터진다.', dae: '세종 때 90발을 만들어 의주성에서 썼다는 기록이 있다. 약통 앞에 따로 만든 발화통을 매달았다.', san: '이름은 불을 흩는 신기전이라는 뜻이다. 발화통 대신 약통 윗부분을 비우고 지화와 발화 묶음을 넣었다. 낱개의 수는 추정이다.' };
const rows = L => L ? L.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('') : '';
function card() { const W = VIEWS[view]; let t; if (W?.lab) { const k = lab.kind, s = SPEC[k]; t = [NAMES[k], KTELL[k], [['화살대', `${s.len}(${s.m.toFixed(2)}m)`], ['약통', s.tube], ['발화통', s.bomb], ['날아가는 거리', s.far]]]; } else t = TELL[view] || TELL.전체; if (san() && !W?.lab && /전체|뒤에서|따라가기|과녁/.test(view)) t = ['산화신기전 한 발', '화차에 싣기에는 너무 커서 가위다리에 걸쳐 쏘는 것으로 꾸몄다. 내려오기 시작하면 약통 앞에 든 지화가 튀어나와 불을 흩는다. 2009년 시험에서는 500~600m를 날았다.', null]; const [lo, m, hi] = range(run); const extra = /뒤에서|과녁|전체|따라가기/.test(view) ? [['쏘는 각도', `${Math.round(run.e ?? tilt)}도`], ['떨어지는 곳', san() ? `약 ${Math.round(m / 10) * 10}m` : `${Math.round(lo / 5) * 5}~${Math.round(hi / 5) * 5}m`], ['가장 높이', `${Math.round(top(run))}m`]] : []; $('#ttl').textContent = t[0]; $('#say').textContent = t[1]; $('#tab').innerHTML = rows([...(t[2] && view !== '전체' || !extra.length ? t[2] || [] : view === '전체' && !san() ? t[2] : []), ...extra]); }

// ── 이름표
const box_ = $('#tags'); let shown = ''; const NAMED = {
  '네 신기전': () => [['소신기전 1.01m', 1.45, 1.76], ['중신기전 1.38m', .9, 1.46], ['산화신기전 5.21m', -.9, 1.06], ['대신기전 5.21m', -.9, .66]].map(([t, x, y]) => [t, V(RACK[0] + x, y, RACK[2] + .14), [tall ? -20 : 0, tall ? -26 : -30]]),
  화차: () => [['신기전기: 중신기전 100발을 꽂는 틀', loc(.45, 1.12, .3), [60, -96]], ['채: 뒤로 뻗은 손잡이', loc(-1.2, .70, .34), [-60, -90]], ['몸을 받치는 기둥', loc(.03, .38, .13), [-160, 60]], ['받침대', V(INFO.rear[0] * Math.cos(tilt * RD) - INFO.rear[2] * Math.sin(tilt * RD), .32, -.46), [-70, 40]], ['가로대: 두 사람이 잡고 끈다', loc(-1.32, .74, .5), [-30, 60]]] };
function drawTags() {
  const W = VIEWS[view], L = tags && !fly && !keys.free ? W?.lab ? (Math.abs(lab.e - lab.to) < .02 ? lab.tags() : null) : NAMED[view] && T === 0 ? NAMED[view]() : null : null, key = L ? L.map(l => l[0]).join() : ''; if (key !== shown) { shown = key; box_.replaceChildren(...(L || []).flatMap(l => { const i = document.createElement('i'), e = document.createElement('div'); e.textContent = compact() ? l[0].split(':')[0] : l[0]; return [i, e]; })); } if (!L) return;
  const k = compact() ? .62 : 1, bot = innerHeight - $('#panel').offsetHeight - (compact() ? $('#card').offsetHeight + 34 : 34), right = compact() || $('#card').classList.contains('fold') ? innerWidth - 8 : innerWidth - $('#card').offsetWidth - 30, B = []; L.forEach(([, a, [dx, dy]], n) => { tmp.copy(a).project(camera); const i = box_.children[n * 2], e = box_.children[n * 2 + 1], x = (tmp.x + 1) / 2 * innerWidth, y = (1 - tmp.y) / 2 * innerHeight, w = e.offsetWidth, h = e.offsetHeight; let X_ = clamp(x + dx * k, w / 2 + 6, right - w / 2), Y = clamp(y + dy * k, compact() || X_ - w / 2 < 235 ? 132 : 60, bot - h); for (let t = 0; t < 14; t++) { const o = B.find(b => Math.abs(b[0] - X_) < (b[2] + w) / 2 + 5 && Math.abs(b[1] - Y) < (b[3] + h) / 2 + 4); if (!o) break; Y = dy > 0 ? o[1] + (o[3] + h) / 2 + 5 : o[1] - (o[3] + h) / 2 - 5; } B.push([X_, Y, w, h]); const vis = tmp.z < 1 && x > -40 && x < innerWidth + 40 && y > 0 && y < innerHeight && Y < bot + 4; i.style.display = e.style.display = vis ? '' : 'none'; e.style.transform = `translate(${X_ - w / 2}px,${Y - h / 2}px)`; i.style.width = Math.hypot(X_ - x, Y - y) + 'px'; i.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(Y - y, X_ - x)}rad)`; });
}
let uiT = 0; function show() {
  const m = Math.floor(hour * 60 + 1e-6); $('#clock b').textContent = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; $('#clock span').textContent = phase(hour); if (document.activeElement !== $('#hour') || hourTo !== null) $('#hour').value = hour; mark('#sky button', b => Math.abs(+b.dataset.h - hour) < .12); const e = $('#prog'); e.value = T / run.end * 1000; e.style.setProperty('--at', T / run.end * 100 + '%'); markKind();
  const L = []; if (T > 0) { const k = leadAt(p), b = lead(), n = run.L.filter(o => !o.seed && T >= o.t0).length; if (!san()) L.push(['날아간 화살', `${n} / 100`]); L.push([san() ? '높이' : '가운데 화살의 높이', k < 0 ? '아직 틀 안' : k ? '땅에 박힘' : `${Math.max(0, p.y).toFixed(0)} m`]); if (k >= 0) L.push(['날아간 거리', `${Math.max(0, p.x).toFixed(0)} m`]); if (k === 0) L.push(['빠르기', `${speed(b, T).toFixed(0)} m/s`]); if (slow) L.push(['흐름', '다섯 배 느리게']); } $('#data').innerHTML = L.map(([a, b]) => `<i>${a}</i><em>${b}</em>`).join('');
}

// ── 한 장면씩
const MUZ = V(), HW = .52; let shKey = '', wasT = -1;
function light() {
  setHour(hour); U.uSunC.value.copy(S.col).multiplyScalar(S.power); follow(U, S, sun, .4); U.uLow.value = S.low; field.turn(); const n = S.night, W = VIEWS[view]; sun.intensity = S.power > .01 ? S.power : 0; moon.intensity = .34 * n; lamp.intensity = S.lamp * (W?.lab ? 5 : san() ? 4 : 1.2); const f = Math.min(1, flames.burn / 14); renderer.toneMappingExposure = (.89 + .69 * n - .05 * S.low) * (1 - .16 * f * n); bloom.strength = .07 + .26 * S.lamp; envLight(hour, .92 + .75 * n, S.low > .02 ? .08 : .3);
  const r = keys.free ? clamp(camera.position.y * 3, 9, 60) : W?.r ?? 11, c = keys.free ? tmp.copy(camera.position).lerp(ctl.target, .5).setY(0) : ctl.target, key = `${r}|${Math.round(hour * 25)}|${Math.round(tilt * 4)}|${Math.round(lab.e * 40)}|${lab.kind}${lab.cut}`, act = T > 0 && T !== wasT && (T < LIT + 5.2 || W?.follow || view === '과녁') && T < run.end - 5; if (key !== shKey || c.distanceTo(sun.target.position) > r * .22 || dirty || act && shT > .05 || shT > .25) { shKey = key; shT = 0; dirty = false; sun.target.position.copy(c); const a = sun.shadow.camera; if (a.right !== r) { a.left = a.bottom = -r; a.right = a.top = r; a.near = 1; a.far = 160; a.updateProjectionMatrix(); sun.shadow.normalBias = r * .0011; sun.shadow.bias = -.00012; } renderer.shadowMap.needsUpdate = S.power > .01; } sun.position.copy(S.sun); sun.position.y = Math.max(.03, sun.position.y); sun.position.multiplyScalar(80).add(sun.target.position); sun.target.updateMatrixWorld(); wasT = T;
}
function fires() {      // 심지를 타고 가는 불과 틀 뒤의 불빛
  flames.update(run, T, clockT); if (run.kind === '화차') { if (T > 0) for (let r = 0; r < 7; r++) { const t1 = LIT + (6 - r) * STEP, u = (T - t1 + .75) / .8; const z = .77 + r * .0552; if (u > 0 && u < 1.15) { const y = HW - u * HW * 2; loc(.14, z, -y).toArray(tmp.a ??= []); flames.jet(...tmp.a, 1, 0, 0, -.035, .8); for (let i = 0; i < 9; i++) { const a = ((clockT * 3.1 + i * .37) % 1); flames.spark(tmp.a[0] - a * .10 + .05 * Math.sin(i * 5 + clockT * 40), tmp.a[1] + .10 * a * Math.sin(i * 3) - .12 * a * a, tmp.a[2] + .10 * a * Math.cos(i * 7), 3 * (1 - a), 1.5 * (1 - a), .4, .003); } } } if (T > 0 && T < LIT - .7) { const u = T / (LIT - .7), a = loc(.10, .80 + .33 * u, -(HW + .06) - .10 * (1 - u)); flames.jet(a.x, a.y, a.z, 1, 0, 0, -.04, .9); } }
  else if (T > 0 && T < LIT) { const K = INFO.rocket.san, u = T / LIT; p.set(-K.h - .30 * (1 - u), -K.d - .04 * (1 - u), 0).applyQuaternion(big.quaternion).add(big.position); flames.jet(p.x, p.y, p.z, 1, 0, 0, -.06, .9); }
  flames.o.geometry.instanceCount = flames.n; flames.o.visible = flames.n > 0; for (const [a, n] of [[flames.P, flames.n], [flames.D, flames.n], [flames.sx, flames.m], [flames.sp, flames.m]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } flames.s.setDrawRange(0, flames.m); flames.S.visible = flames.m > 0;
  let near = 0; for (const b of run.L) if (!b.seed && T > b.t0 && T < b.t0 + .9) near += Math.exp(-(T - b.t0) * 2.6) * (b.big ? 9 : 1); if (run.kind === '화차') MUZ.copy(loc(-.25, .95, 0)); else MUZ.copy(SAN).setY(1.1); const fl = (.9 + .1 * Math.sin(clockT * 47)) * (.18 + .82 * S.night); U.uFire.value[0].set(MUZ.x, MUZ.y, MUZ.z, Math.min(1.15, near * .22) * fl); U.uFire.value[1].set(flames.mid.x, flames.mid.y, flames.mid.z, Math.min(5, flames.burn * .10 + flames.flash * 1.6) * fl);
}
function step(dt) {
  clockT += dt; U.uT.value += dt; shT += dt; if (hourTo !== null) { let e = hourTo - hour; if (Math.abs(e) < .02) { hour = hourTo; hourTo = null; } else hour += e * Math.min(1, dt * 3.4) + Math.sign(e) * Math.min(Math.abs(e), dt * .25); }
  if (playing) { T += dt * (slow ? .2 : 1); if (T >= run.end) { play(false); T = 0; if (VIEWS[view]?.follow) go('전체'); else cutTo(() => {}); dirty = true; } }
  if (tilt !== aim) { const v = tilt + clamp(aim - tilt, -dt * 26, dt * 26); tilt = v; pose(); if (tilt === aim) { aimRun(); card(); if (/신기전기|과녁/.test(view) && !held) go(view); } }
  if (lab.e !== lab.to) { lab.e = clamp(lab.e + Math.sign(lab.to - lab.e) * dt * .85, 0, 1); lab.pose(); }
  bodies(); const W = VIEWS[view]; if (W?.follow && !keys.free) { tmp2.copy(focus); leadAt(focus); if (focus.distanceTo(tmp2) < 30) camera.position.add(focus).sub(tmp2); else camera.position.copy(focus).add(chase()); ctl.target.copy(focus); }
  if (fly && glide(fly, dt, 1.7, camera, ctl.target, d_ => Math.min(2.5, d_ * .10)) >= 1) fly = null;
  ctl.minDistance = W?.near ?? .4; ctl.maxDistance = W?.far ?? 60; const g = floorAt(camera.position.x, camera.position.z); ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, g - .02); ctl.enabled = !fly; ctl.autoRotate = auto && !fly && !drag && !held && !keys.free; ctl.autoRotateSpeed = (W?.sway ?? .3) * 2.2 * Math.cos(clockT * .16); keys.move(dt); if (!fly) ctl.update(dt); if (!fly && !keys.free) { if (camera.position.y < g) camera.position.y = g; for (let i = 0; i < 60 && solid(camera.position); i++) camera.position.y += .02; camera.lookAt(ctl.target); }
  const D = camera.position.distanceTo(ctl.target); camera.near = W?.lab ? .03 : clamp(D * .02, .04, .5); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); fires(); light(); if (field.update(dt, clockT, camera)) renderer.shadowMap.needsUpdate = true; if (!sun.intensity) { renderer.shadowMap.needsUpdate = false; shKey = ''; } smoke.chase = !!W?.follow; { const k = dt ? 1 - Math.exp(-dt * 5) : 0, to = view === '네 신기전' || W?.lab ? 1 : 0, c = /^(전체|화차|신기전기|바퀴)$/.test(view) ? 1 : 0; smoke.thin += (to - smoke.thin) * k; smoke.clear += (c - smoke.clear) * k; if (Math.abs(to - smoke.thin) < .03) smoke.thin = to; if (Math.abs(c - smoke.clear) < .03) smoke.clear = c; smoke.fwd.copy(ctl.target).sub(camera.position); smoke.far = smoke.fwd.length(); smoke.fwd.normalize(); } smoke.update(T, camera, tilt); drawTags();
}
let last = 0; function frame(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; step(dt); comp.render(); if ((uiT -= dt) < 0) { uiT = .08; show(); } px.tick(dt); requestAnimationFrame(frame); }
size(); mark('#what button', b => b.dataset.w === what); if (what !== '화차') { $('#ang').min = 24; aim = tilt = Math.max(24, tilt); } $('#ang').value = tilt; $('#angv').textContent = tilt + '도'; pose(); aimRun(); if (NAMES[q.get('k')]) lab.pick(q.get('k')); else for (const k in NAMES) if (NAMES[k] === q.get('k')) lab.pick(k); clockT = U.uT.value = 3; flames.update(run, 0, 0); if (q.has('T')) T = clamp(+q.get('T'), 0, run.end - .1);
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); play(q.get('play') === '0' || calm ? false : true); if (q.get('slow') === '0') setSlow(false); if (import.meta.env.VITE_TEST && q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.set(...c); ctl.target.set(...c.slice(3)); held = 1; auto = false; view = ''; }
step(.016); show(); await warm(renderer, scene, camera, comp); comp.render(); renderer.getContext().finish(); ready(); requestAnimationFrame(t => { last = t; frame(t); });
if (import.meta.env.VITE_TEST) window.__sg = { comp, sunV: THREE.Vector2, scene, camera, ctl, renderer, U, S, lab, field, flames, smoke, VIEWS, go, run: () => run, range: () => range(run), top: () => top(run), set: o => { if ('T' in o) T = o.T; if ('hour' in o) { hour = o.hour; hourTo = null; } if ('tilt' in o) { aim = tilt = o.tilt; pose(); aimRun(); } if ('play' in o) play(o.play); if ('auto' in o) setAuto(o.auto); if ('az' in o) { const e = camera.position.clone().sub(ctl.target).applyAxisAngle(V(0, 1, 0), o.az); camera.position.copy(ctl.target).add(e); held = 1; } step(1e-4); step(1e-4); }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, T, tilt }) };
