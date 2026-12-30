import * as THREE from 'three';
import { AU, RAD, MOONS, toDay, toMs, tt, placeOf, frame, spinOf, orbitOf } from './astro.js';
import { BODIES, byName, sizeOf, spread, moonDist } from './bodies.js';
import { Skins } from './skin.js';
import { makeBall, loadEarth } from './ball.js';
import { Orbits } from './lines.js';
import { buildSky, buildDots, buildBelts, buildComet } from './space.js';
import { station, voyager, craft } from './probe.js';
import { Rig, EYE, basisUp, dot, sub, len, unit, cross } from './rig.js';
import { orbit, makeComposer, cleanPass, fitWindow, warm } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, cutTo, ready, showPlay } from '../../../../shared/ui.js';
import { say, t as text } from '../../../../shared/locale.js';
import { Style } from '../../../../shared/style.js';
document.body.classList.add('compact');

// 깊이는 로그로 적는다: 몇 m 앞의 탐사선과 수십억 km 밖의 행성이 한 화면에 있다
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', logarithmicDepthBuffer: true }); document.body.prepend(renderer.domElement); renderer.toneMapping = THREE.NeutralToneMapping; renderer.sortObjects = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 1e-3, 1e12), U = { uPx: { value: .001 }, uT: { value: 0 }, uRatio: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) } }, V3 = THREE.Vector3;
const V = v => [v[0], v[2], -v[1]];   // 황도 좌표 -> 화면의 축(y가 황도의 북쪽)

// ── 천체
const skins = new Skins(renderer); await Promise.all([skins.load(), loadEarth(U)]);
const HD = matchMedia('(max-width:640px)').matches ? .5 : 1; for (const b of BODIES) { b.res = Math.max(256, b.res * HD); b.small = 128; b.mesh = makeBall(b, U); b.mesh.renderOrder = 1; scene.add(b.mesh); b.u = b.mesh.material.uniforms; if (b.kind !== 'sun') b.skin = skins.bake(b, b.parent || b.r < 1000 ? 128 : 256); b.lag = 0; b.pos = [0, 0, 0]; b.dir = Math.sign(spinOf(b.n)) || 1; }
const dress = b => { b.u.uCol.value = b.skin.color; b.u.uNor.value = b.skin.normal ?? null; }; BODIES.forEach(b => b.skin && dress(b));
const skyTex = skins.bake({ kind: 'sky' }, 1024 * HD).color, sky = buildSky(scene, skyTex, U), dots = buildDots(scene, BODIES.length + 1, U), belts = buildBelts(scene, U, 0), comet = buildComet(scene, U), sun = byName.sun, earth = byName.earth, saturn = byName.saturn;
{ const o = orbitOf('jupiter', 0), L = 34.4, a = belts.dust.geometry.attributes, E = a.aE.array, F = a.aF.array; for (let i = 0; i < E.length; i += 4) if (E[i] === Math.fround(5.2)) F[i] += L; void o; }
const DWARF = ['ceres', 'vesta', 'haumea', 'makemake', 'eris'], orbits = new Orbits(scene, U, BODIES.filter(b => b.n !== 'sun')), iss = craft(station()), voy = craft(voyager()); scene.add(iss, voy); iss.matrixAutoUpdate = voy.matrixAutoUpdate = false;

// ── 때와 배치
const DAY0 = toDay(Date.UTC(1950, 0, 1)), DAY1 = toDay(Date.UTC(2051, 0, 1)) - 1e-3, RATES = [[1, '실제 속도'], [10, '1초에 10초'], [60, '1초에 1분'], [600, '1초에 10분'], [3600, '1초에 1시간'], [21600, '1초에 6시간'], [86400, '1초에 하루'], [864000, '1초에 열흘'], [2592000, '1초에 한 달']];
let day = q.has('d') ? toDay(Date.parse(q.get('d') + (q.get('d').length < 11 ? 'T12:00+09:00' : ''))) : toDay(Date.now()); day = Math.min(DAY1, Math.max(DAY0, day || 0)); let rate = 6, playing = q.get('play') !== '0', lay = q.get('s') === 'real' ? 1 : 0, layTo = lay, view = '', row = false, showTags = true, showOrbits = true, auto = true, tagsK = 1;
const whole = { n: 'whole', pos: [0, 0, 0], r: 1 }, belt = { n: 'belt', pos: [0, 0, 0], r: 1 }, halley = { n: 'halley', ko: '핼리 혜성', pos: [0, 0, 0], r: 1 }, port = { n: 'iss', ko: '우주정거장', pos: [0, 0, 0], r: .055, min: .035, max: 1.5 };
const rot = (F, a) => { if (!a) return F; const c = Math.cos(a), s = Math.sin(a), [x, y, z] = F; return [x.map((v, k) => v * c + y[k] * s), y.map((v, k) => v * c - x[k] * s), z]; };
// 정한 때의 자리와 자세. real: 실제 자리[km], pos: 화면의 배치
function place(dt) {
  for (const b of BODIES) {
    const p = b.n === 'sun' ? [0, 0, 0] : V(placeOf(b.n, day)); b.rel = p; b.real = b.parent ? p.map((v, k) => v + b.parent.real[k]) : p; b.size = sizeOf(b.r, lay); const r = len(p); if (r) { const f = (b.parent ? moonDist(b, r, lay) : spread(r, lay)) / r; b.orbR = r * f; b.pos = p.map((v, k) => v * f + (b.parent ? b.parent.pos[k] : 0)); }
    // 시간이 너무 빠르면 자전이 거꾸로 도는 것처럼 보이므로 화면에서는 늦춘다. 느려지면 제 각으로 돌아온다
    if (!MOONS[b.n]) { const w = playing ? spinOf(b.n) * RAD * RATES[rate][0] / 86400 * dt : 0, cap = .035; if (Math.abs(w) > cap) b.lag -= w - Math.sign(w) * cap; else { b.lag -= Math.round(b.lag / 6.283185307) * 6.283185307; b.lag *= Math.exp(-dt * 2.5); if (Math.abs(b.lag) < 1e-5) b.lag = 0; } }
    b.F = rot(frame(b.n, tt(day)).map(V), b.lag);
  }
  if (row) lineup(); const h = V(placeOf('halley', day)), rh = len(h); halley.real = h; halley.size = Math.exp(Math.log(700) * (1 - lay) + Math.log(12) * lay); halley.pos = h.map(v => v * spread(rh, lay) / rh); halley.r = halley.size; halley.min = halley.r * 6;
  whole.r = spread(30.07 * AU, lay); belt.r = Math.exp(Math.log(900) * (1 - lay) + Math.log(4e6) * lay); const a = 4.4 + day * .9856 / 4.5 * RAD, R = spread(2.70 * AU, lay); belt.pos = [Math.cos(a) * R, R * .006, -Math.sin(a) * R];
  flyStation(dt);
}
// 크기 비교: 태양의 가장자리 옆에 행성을 실제 크기로 한 줄로 세운다. 자전축은 화면에 보이게 기울인다
const ROW = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'], TILT = { mercury: .03, venus: 177.4, earth: 23.4, mars: 25.2, jupiter: 3.1, saturn: 26.7, uranus: 97.8, neptune: 28.3 };
const rowBase = { n: 'row', pos: [2e8, 0, 0], r: 1e5, min: 9e4, max: 3e6 };
function lineup() {
  let x = -306000; const gap = 15000; for (const b of BODIES) { const i = ROW.indexOf(b.n); b.size = b.r; b.hide = i < 0 && b.n !== 'sun' && b.n !== 'moon'; if (b.n === 'sun') { b.pos = [rowBase.pos[0] - 334000 - b.r, 0, -60000]; continue; } if (i < 0) continue; x += b.r * (b.ring && b.n === 'saturn' ? 2.0 : 1) + gap * .5; b.pos = [rowBase.pos[0] + x, 0, 0]; x += b.r * (b.n === 'saturn' ? 2.0 : 1) + gap * .5; const t = TILT[b.n] * RAD, w = U.uT.value * .12 * b.dir * (b.n === 'venus' ? .3 : 1), z = unit([Math.sin(t), Math.cos(t), .30 * Math.abs(Math.cos(t)) + .05]), x0 = unit(cross([0, 0, 1], z)), y0 = cross(z, x0), F = [x0, y0, z]; b.F = rot(F, w); }
  const m = byName.moon; m.pos = [earth.pos[0] + 5500, 11500, 0]; m.F = rot([[0, 0, 1], [1, 0, 0], [0, 1, 0]], -.2);
}
const LIT = unit([-.62, .42, .80]);   // 크기 비교에서의 빛

// 우주정거장: 높이 420km, 기울기 51.6도의 원 궤도. 실제 궤도 자료는 쓰지 않는다
let issAt = 0; function flyStation() {
  const s = (day - 9490) * 86400, a = s / 5570 * Math.PI * 2 + issAt, N = -s / 86400 * 5 * RAD, c = Math.cos, n = Math.sin, i = 51.6 * RAD, F = frame('earth', 0).map(V), at = t => { const x = c(N) * c(t) - n(N) * c(i) * n(t), y = n(N) * c(t) + c(N) * c(i) * n(t), z = n(i) * n(t); return [0, 1, 2].map(k => F[0][k] * x + F[1][k] * y + F[2][k] * z); }, up = at(a), fw = at(a + 1e-4).map((v, k) => (v - up[k]) / 1e-4), R = earth.size * (1 + 420 / 6378); port.up = up; port.fw = unit(fw); port.pos = earth.pos.map((v, k) => v + up[k] * R); port.basis = basisUp(up, fw.map(v => -v));
}

// ── 화면 합성과 카메라
const { comp, bloom } = makeComposer(renderer, scene, camera, .30, .5, 1.12), ctl = orbit(camera, renderer, { rotateSpeed: .6, autoRotateSpeed: -.35, zoomSpeed: .8 }); comp.insertPass(cleanPass(), 1);
const style = new Style({ comp, camera, unit: 1e-5 });
let baseFov = 40; const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => tall ? 58 : 40, lift: .5, after: (w, h, r) => { if (w < h) { camera.setViewOffset(w, h, 0, $('#panel').offsetHeight * .14, w, h); camera.updateProjectionMatrix(); } baseFov = camera.fov; U.uRes.value.set(w * r, h * r); U.uRatio.value = r; sky.px.value = r; lens(); } });
function lens() { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * px.ratio); }
const solids = () => SOLID; let SOLID = []; const reachR = b => b.size * Math.max(...b.ax) * 1.03;
const rig = new Rig({ camera, ctl, solids, can: () => !ride, nearest: w => { let best = whole, m = 26; for (const b of BODIES) { if (b.hide) continue; const k = (len(sub(w, b.pos)) - b.size) / b.size / (b.n === 'sun' ? .3 : 1); if (k < m) { m = k; best = b; } } return row ? rowBase : best; }, onFree: () => { markView(null); stopSpin(); } });
rig.look = (dx, dy) => { if (ride) { yaw += dx; pitch = Math.max(-1.3, Math.min(1.3, pitch + dy)); } };
let ride = false, yaw = 0, pitch = 0, rideT = 0, back = null;

// ── 시점. 해에서 az도 돌아가고 el도 올라간 쪽에서, 반지름의 dist배 떨어져 본다
const LOOK = { sun: { dist: 5.2, el: 8, rate: 4 }, mercury: { az: -48 }, venus: { az: 42 }, earth: { face: [128, 30], el: 16 }, moon: { face: [0, 8], el: 6 }, mars: { face: [38, 0], el: 10 }, jupiter: { face: [-55, -10], el: 4 }, saturn: { az: 44, el: 15, dist: 5.4 }, uranus: { az: 36, el: 8 }, neptune: { face: [20, -15] }, pluto: { face: [170, 12] }, charon: { face: [0, 40] }, mimas: { face: [-100, 5] }, tethys: { face: [-115, 20] }, iapetus: { face: [-10, 15] }, ceres: { face: [-121, 15] }, europa: {}, enceladus: { el: -28 }, triton: { el: -20 }, vesta: { el: -25 }, miranda: { el: -10 } };
// 볼거리가 있는 쪽(face, 경도와 위도)이 해를 받고 있으면 그쪽에서 본다
const faceAz = (f, s, L) => { if (!L.face) return L.az ?? 34; const [lo, la] = L.face.map(v => v * RAD), w = [0, 1, 2].map(k => f.F[0][k] * Math.cos(la) * Math.cos(lo) + f.F[1][k] * Math.cos(la) * Math.sin(lo) + f.F[2][k] * Math.sin(la)); let best = -9, az = 34; for (let a = -55; a <= 55; a += 5) { const v = dot(spinAround(s, [0, 1, 0], a * RAD), w) - Math.abs(Math.abs(a) - 32) * .004; if (v > best) { best = v; az = a; } } return az; };
const EVENTS = {
  '일식': { d: '2035-09-02T00:35Z', rate: 2, focus: earth },
  '고리 스치기': { d: '1980-11-12T20:00Z', rate: 2, ride: true },
  '크기 비교': { row: true, rate: 4 },
  '우주정거장': { focus: port, rate: 1 },
  '핼리 혜성': { d: '1986-02-20T00:00Z', rate: 6, focus: halley },
  '소행성대': { focus: belt, rate: 6 }
};
const spinAround = (v, up, a) => { const c = Math.cos(a), s = Math.sin(a), k = dot(v, up), x = cross(up, v); return v.map((t, i) => t * c + x[i] * s + up[i] * k * (1 - c)); };
// 그 천체에서 본 카메라의 자리(화면 좌표)
function stand(f, basis) {
  const tall = innerWidth < innerHeight ? 1.5 : 1, loc = v => new V3(dot(v, basis[0]), dot(v, basis[1]), dot(v, basis[2]));
  if (f === whole) { const A = Math.atan2(-saturn.pos[2], saturn.pos[0]), off = [-.95, .95].map(o => Math.atan2(Math.sin(A + o - 1.36), Math.cos(A + o - 1.36))).sort((p, q) => Math.abs(p) - Math.abs(q))[0], a = 1.36 + Math.max(-.2, Math.min(.2, off));   // 뒤로 은하수의 밝은 쪽이 비스듬히 걸리고, 될 수 있으면 토성이 앞쪽 옆에 온다
    return new V3(Math.cos(a), .46, -Math.sin(a)).normalize().multiplyScalar(f.r * 1.2 * (tall > 1 ? 1.45 : 1)); } if (f === rowBase) return new V3(.03, .08, 1).multiplyScalar(6.9e5 * (tall > 1 ? 2.1 : 1)); if (f === port) return new V3(-.062, .030, .072).multiplyScalar(tall); if (f === belt) { const s = unit(sub([0, 0, 0], f.pos)), v = spinAround(s, [0, 1, 0], .85); return loc(unit([v[0], .22, v[2]])).multiplyScalar(f.r * 2.4); } if (f === halley) { const ang = 2.3; const s = unit(sub([0, 0, 0], f.pos)), v = spinAround(s, [0, 1, 0], ang); return loc(unit([v[0], v[1] + .35, v[2]])).multiplyScalar(spread(len(f.real), lay) * (lay > .5 ? .5 : .62) * tall); }
  const L = LOOK[f.n] || {}; let s = f.n === 'sun' ? [.5, 0, .86] : unit(sub([0, 0, 0], f.real)); if (view === '일식') { const lo = 134 * RAD, la = 24 * RAD, F = f.F; return loc([0, 1, 2].map(k => (F[0][k] * Math.cos(lo) + F[1][k] * Math.sin(lo)) * Math.cos(la) + F[2][k] * Math.sin(la))).multiplyScalar(f.size * 3.1 * tall); }
  const D = f.size * (L.dist ?? 4.1) * tall, want = faceAz(f, s, L), aim = (daz, del) => { let v = spinAround(s, [0, 1, 0], (want + daz) * RAD), el = ((L.el ?? 8) + del) * RAD; if (f.n === 'saturn') { const up = f.F[2], lit = Math.sign(dot(s, up)); const t = v.map((x, k) => x - up[k] * dot(v, up)), h = unit(t); v = h.map((x, k) => x * Math.cos(el) + up[k] * Math.sin(el) * lit); } else v = unit([v[0] * Math.cos(el), v[1] * Math.cos(el) + Math.sin(el), v[2] * Math.cos(el)]); return v; };
  // 앞을 가리는 천체나 고리가 있으면 가장 조금 비켜선 자리를 고른다. 해를 받는 쪽은 벗어나지 않는다
  let best = Infinity, pick; for (const del of [0, 8, -8, 16, -16, 26, -26, 38]) for (let k = 0; k < 19; k++) { const daz = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 8; if (daz && f.n !== 'sun' && Math.abs(want + daz) > 78) continue; const v = aim(daz, del), c = blocked(f, v, D) * 40 + Math.abs(daz) * .012 + Math.abs(del) * .016; if (c < best) { best = c; pick = v; } } return loc(pick).multiplyScalar(D);
}
// 카메라(f에서 v쪽으로 D만큼)와 f 사이를 다른 천체가 얼마나 가리는가. 0이면 가리지 않는다
function blocked(f, v, D) {
  const eye = f.pos.map((x, k) => x + v[k] * D), rf = f.size * (f.n === 'saturn' ? 1.25 : 1.04) / D; let c = 0; for (const o of BODIES) { if (o === f || o.hide) continue; const w = sub(o.pos, eye), d = len(w); if (d > D * 1.6) continue; const ro = Math.atan(o.size * (o.ring && o.n === 'saturn' ? 2.35 : 1.03) / d), sep = Math.acos(Math.max(-1, Math.min(1, -dot(w, v) / d))); if (d < o.size * 1.5) c += 9; if (d < D) c += Math.max(0, Math.min(ro, rf) + Math.min(0, (ro + rf * 1.08 - sep) - Math.min(ro, rf))) / rf + (ro > rf * .45 && sep < .55 + ro ? .25 : 0); }
  const p = f.parent; if (p?.n === 'saturn') { const n = p.F[2], a = dot(sub(eye, p.pos), n), b = dot(sub(f.pos, p.pos), n); if (a * b < 0) { const t = a / (a - b), r = len(eye.map((x, k) => x + (f.pos[k] - x) * t - p.pos[k])) / p.size; if (r > 1.05 && r < 2.4) c += 1; } } return c;
}
const NAMES = { '전체': whole, ...Object.fromEntries(['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].map(n => [byName[n].ko, byName[n]])) };
let info = null, infoAt = 0;
function go(name, instant) {
  const ev = EVENTS[name], f = ev ? ev.focus ?? (ev.row ? rowBase : saturn) : NAMES[name] ?? BODIES.find(b => b.ko === name); view = name; const cut = !instant && !!(ev?.row || ev?.ride || row || ride);
  const run = () => {
    if (ev?.d) { back ??= day; day = toDay(Date.parse(ev.d)); } else if (back !== null) { day = back; back = null; } if (ev?.row !== row) { row = !!ev?.row; BODIES.forEach(b => b.hide = false); } ride = !!ev?.ride; yaw = pitch = rideT = 0; setRate(ev ? ev.rate : f === whole ? 6 : LOOK[f.n]?.rate ?? (f.parent ? 4 : 3)); place(0); if (f === port) sunny(); solve(); f.min = f.min && !f.size ? f.min : f === whole ? f.r * .05 : f === belt ? f.r * .5 : f.size * 1.22;
    const basis = f === port ? port.basis : ride ? basisUp(saturn.F[2], [0, 0, 1]) : f.n === 'pluto' || f.n === 'charon' ? basisUp(byName.pluto.F[2], [0, 0, 1]) : EYE; rig.go(f, basis, stand(f, basis), { instant: instant || cut || ride, secs: f === port ? 3.4 : 2.8 }); if (ride) { ctl.enabled = false; rig.trip = null; } moonChips(f); info = f; infoAt = 0; markView(name); if (innerWidth < 640) document.querySelector(`#views button[data-v="${name}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); mark('#moons button', b => b.dataset.v === name); auto = !q.has('still'); spin.setAttribute('aria-pressed', auto);
  };
  cut ? cutTo(run) : run();
}
// 우주정거장은 한낮이 되기 조금 전의 자리에서 시작한다
function sunny() { const sd = unit(earth.real.map(v => -v)); let best = -9, at = 0; for (let k = 0; k < 72; k++) { issAt += Math.PI / 36; flyStation(); const v = dot(port.up, sd); if (v > best) { best = v; at = issAt; } } issAt = at - .75; flyStation(); }
const solve = () => { SOLID = BODIES.filter(b => !b.hide).map(b => ({ pos: b.pos, r: reachR(b) })); };
function moonChips(f) { const g = $('#moons'), p = f.parent ?? f, list = p.moons?.length ? p.moons.filter(m => m.n !== 'moon') : [], extra = f === belt || ['pluto', 'charon', 'ceres', 'vesta', 'haumea', 'makemake', 'eris'].includes(f.n) ? ['charon', 'ceres', 'vesta', 'haumea', 'makemake', 'eris'].map(n => byName[n]) : list; if (f.n === 'ceres' || f.n === 'vesta' || extra.length) { const s = document.createElement('span'); say(s, extra === list ? 'row.위성' : 'row.왜행성'); g.replaceChildren(s); extra.forEach(m => { btn('#moons', 'body.' + m.ko, () => go(m.ko)).dataset.v = m.ko; }); } g.classList.toggle('off', !extra.length); }

for (const n in NAMES) btn('#views', (n === '전체' ? 'view.' : 'body.') + n, () => go(n)).dataset.v = n; for (const n in EVENTS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const layB = [['보기 좋게', 0], ['실제 비율', 1]].map(([t, v]) => { const b = btn('#show', 'show.' + t, () => { if (row) go('전체'); layTo = v; markLay(); }); b.dataset.s = v; return b; }), markLay = () => layB.forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === layTo)); markLay();
toggle('#show', 'word.이름표', true, () => showTags = !showTags); toggle('#show', 'show.궤도선', true, () => showOrbits = !showOrbits); const spin = toggle('#show', 'ui.spin', true, () => auto = !auto), stopSpin = () => { auto = false; spin.setAttribute('aria-pressed', false); };

// ── 날짜와 빠르기
const range = $('#hour'), dateIn = $('#date'), play = $('#play'), K9 = 9 / 24, setPlay = v => { playing = v; showPlay(v); }, yearOf = d => new Date(toMs(d + K9)).getUTCFullYear(), jan = y => toDay(Date.UTC(y, 0, 1)) - K9;
function setRate(i) { rate = Math.max(0, Math.min(RATES.length - 1, i)); say($('#rate'), 'rate.' + RATES[rate][1]); $('#slow').disabled = rate === 0; $('#quick').disabled = rate === RATES.length - 1; }
setPlay(playing); play.onclick = () => setPlay(!playing); $('#slow').onclick = () => setRate(rate - 1); $('#quick').onclick = () => setRate(rate + 1); const jump = d => { day = Math.min(DAY1, Math.max(DAY0, d)); back = null; infoAt = 0; };
range.oninput = () => { jump(jan(yearOf(day)) + +range.value); setPlay(false); }; dateIn.onchange = () => { const t = Date.parse(dateIn.value + 'T12:00+09:00'); if (t) jump(toDay(t)); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });
const two = n => String(n).padStart(2, '0'); let clockKey = '';
function clock() { const t = new Date(toMs(day + K9)), h = t.getUTCHours(), s = LOCALE.lang === 'ko' ? `${t.getUTCFullYear()}.${t.getUTCMonth() + 1}.${t.getUTCDate()}` : t.toLocaleDateString(LOCALE.lang, { dateStyle: 'medium', timeZone: 'UTC' }), m = `${two(h)}:${two(t.getUTCMinutes())}`; if (s + m === clockKey) return; clockKey = s + m; $('#clock b').textContent = s; say($('#clock>span'), 'clock.korea', { time: m }); range.value = day - jan(t.getUTCFullYear()); range.setAttribute('aria-valuetext', s); if (document.activeElement !== dateIn) dateIn.value = `${t.getUTCFullYear()}-${two(t.getUTCMonth() + 1)}-${two(t.getUTCDate())}`; }
// 천체의 정보
// 거리. 한국어는 억과 만, 영어는 billion과 million으로 다시 센다. 어림하는 자리는 두 언어가 같다
const digits = (v, d = 0) => v.toLocaleString(LOCALE.lang, { minimumFractionDigits: d, maximumFractionDigits: d });
const num = v => {
  const ko = LOCALE.lang === 'ko', big = ko ? 1e8 : 1e9, mid = ko ? 1e4 : 1e6;
  if (v >= big) return text('far.big', { n: digits(v / big, ko && v >= 1e9 ? 1 : 2) });
  if (v >= mid) return text('far.mid', { n: digits(v / mid, ko || v >= 1e8 ? 0 : 2) });
  return text('far.km', { n: digits(v >= 1e4 ? Math.round(v / 1e4) * 1e4 : v) });
};
function card() {
  const f = info, el = $('#card'), ev = EVENTS[view]; if (!f || f === whole && !rig.free) return el.replaceChildren(); const b = f.kind ? f : null, R = [], add = (k, v, vars) => R.push([text('info.' + k, vars), v]), id = b?.ko;
  if (b && !ev) { add('지름', text('far.km', { n: digits(b.r * 2) })); if (b.parent) add('에서', num(len(b.rel)), { name: 'body.' + b.parent.ko }); else if (b.n !== 'sun') add('태양에서', `${num(len(b.real))} (${(len(b.real) / AU).toFixed(2)} AU)`); add('하루', text('day.' + id)); if (b.n !== 'sun') add(b.parent ? '공전' : '한 해', text('year.' + id)); } if (f === halley) add('태양에서', `${num(len(halley.real))} (${(len(halley.real) / AU).toFixed(2)} AU)`);
  const h = document.createElement('h2'), d = document.createElement('dl'), p = document.createElement('p'); h.textContent = ev ? text('view.' + view) : id ? text('body.' + id) : ''; for (const [k, v] of R) { const a = document.createElement('dt'), c = document.createElement('dd'); a.textContent = k; c.textContent = v; d.append(a, c); } p.textContent = ev || id ? text('note.' + (ev ? view : id)) : ''; el.replaceChildren(h, d, p);
}

// ── 이름표
const tagW = b => LOCALE.lang === 'ko' ? b.ko.length * 12 + 12 : text(b.say).length * 7 + 14, TAGS = [...BODIES, halley].map(b => { const e = document.createElement('button'); say(e, b.say = (b === halley ? 'view.' : 'body.') + b.ko); e.tabIndex = -1; if (b.parent) e.className = 'sub'; e.onclick = () => go(b === halley ? '핼리 혜성' : b.ko); $('#tags').append(e); return { b, e, w: tagW(b), on: false }; }), rank = b => b === halley ? 30 : b.n === 'sun' ? 0 : b.kind && !b.parent && b.r > 2000 ? 1 : b.parent ? 20 + (b.r > 1000 ? 0 : 5) : 10; TAGS.sort((a, b) => rank(a.b) - rank(b.b));
const tmp = new V3(), clockEl = $('#clock'), creditEl = $('#credit'); function tags() {
  const W = innerWidth, H = innerHeight, used = [], hud = clockEl.getBoundingClientRect(), cr = creditEl.getBoundingClientRect(); for (const t of TAGS) {
    const b = t.b; let on = showTags && !b.hide && !ride && !(b === info && b.rpx > 50 && !rig.free) && view !== '우주정거장', x = 0, y = 0; if (row && b.n === 'sun') on = false; if (on) { tmp.copy(b.v).applyQuaternion(qi); if (tmp.z >= 0) on = false; else { tmp.applyMatrix4(camera.projectionMatrix); x = (tmp.x * .5 + .5) * W; y = (.5 - tmp.y * .5) * H; const r = b.rpx ?? 0; if (r > H * .32 || x < -20 || x > W || y < 0 || y > H) on = false; if (b.parent && on) { const p = b.parent, d = b.v.distanceTo(p.v) / b.d / U.uPx.value / px.ratio; if (d < 26 || d < p.rpx * 1.05 && b.d > p.d) on = false; } if (on && b.d > 0) for (const o of near) if (o !== b && o.d < b.d) { const k = o.v.dot(b.v) / (o.d * b.d); if (k > 0 && Math.acos(Math.min(1, k)) < o.size / o.d) { on = false; break; } } if (b === halley && !comet.on) on = false; y += row ? Math.min(r, 150) + 8 : -10; x += row ? -t.w / 2 : Math.max(5, r * .74 + 5); if (!row) y -= r * .6; if (x < hud.right + 4 && y < hud.bottom + 4 || y < cr.bottom + 4 && x + t.w > cr.left - 4) on = false; if (on) { for (const u of used) if (Math.abs(u[1] - y) < 17 && x < u[0] + u[2] && u[0] < x + t.w) { on = false; break; } if (on) used.push([x, y, t.w]); } } }
    if (on) t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (on !== t.on) { t.on = on; t.e.style.opacity = on ? 1 : 0; t.e.style.pointerEvents = on ? '' : 'none'; }
  }
}

addEventListener('lang', () => { for (const t of TAGS) t.w = tagW(t.b); clock(); card(); });

// ── 그리기
const qi = new THREE.Quaternion(), tv = new V3(), near = []; let cam = [0, 0, 0];
const EQ = [[1, 0, 0], [0, Math.cos(23.43928 * RAD), -Math.sin(23.43928 * RAD)], [0, Math.sin(23.43928 * RAD), Math.cos(23.43928 * RAD)]];   // 적도 좌표의 세 축을 황도 좌표로
const bodySun = (b, F) => { const s = row ? LIT : unit(b.real.map(v => -v)); return new V3(dot(s, F[0]), dot(s, F[1]), dot(s, F[2])); };
function dressBodies() {
  cam = rig.world(); qi.copy(camera.quaternion).invert(); near.length = 0; const B = rig.basis, seen = [], half = Math.hypot(1, camera.aspect) * Math.tan(camera.fov * Math.PI / 360);
  for (const b of [...BODIES, halley]) { b.v ??= new V3(); rig.turn(sub(b.pos, cam), b.v); b.d = b.v.length(); b.rpx = b.size / Math.max(Math.sqrt(Math.max(b.d * b.d - b.size * b.size * .999, 1e-9)), 1e-6) / U.uPx.value / px.ratio; }
  BODIES.forEach((b, i) => {
    const u = b.u, full = b.d < b.size * b.reach * 1.25, m = b.mesh; let vis = !b.hide && (b.rpx > .7 || full); if (vis && !full) { tv.copy(b.v).applyQuaternion(qi); const R = b.size * b.reach * 1.45; if (tv.z > R || Math.hypot(tv.x, tv.y) - R * Math.sqrt(1 + half * half) > -tv.z * half * 1.12) vis = false; } m.visible = vis; b.shape.visible = style.on;
    // 멀어서 점이 된 천체
    const w = Math.min(1, Math.max(0, (2.3 - b.rpx) / 1.4)), k = b.n === 'sun' ? (row ? 0 : Math.min(1, Math.max(0, (60 - b.rpx) / 40))) : w * Math.min(1, .16 + (b.rpx * 1.1) ** .7) * (b.parent ? .75 : 1); dots.set(i, b.v, b.c, b.n === 'sun' ? k * 1.5 : k * 1.3, b.hide || k <= .01 ? 0 : b.n === 'sun' ? 74 : 2.7 + (b.parent ? 0 : .7)); if (!vis) return; if (b.rpx > 3 || full) near.push(b);
    u.uCs.value.copy(b.v).divideScalar(b.size); const F = b.F, c = sub(b.pos, cam).map(v => v / b.size); u.uC.value.set(dot(c, F[0]), dot(c, F[1]), dot(c, F[2])); const X = F.map(a => [dot(a, B[0]), dot(a, B[1]), dot(a, B[2])]); u.uM.value.set(...X[0], ...X[1], ...X[2]); u.uR.value = b.size; u.uFull.value = full; const dd = b.d / b.size; u.uH.value = full ? 1 : dd * b.reach / Math.sqrt(Math.max(1e-4, dd * dd - b.reach * b.reach)); seen.push(b);
    if (b.n === 'sun') u.uH2.value = row ? 1.22 : 5; else { u.uSun.value.copy(bodySun(b, F)); u.uSa.value = sun.r / len(b.real); const O = row ? [] : b.parent ? [b.parent, ...b.parent.moons.filter(x => x !== b && x.r > 1500)] : b.moons.filter(x => x.r > 500); for (let k = 0; k < 4; k++) { const o = O[k], t = u.uOcc.value[k]; if (!o) { t.set(0, 0, 0, 0); continue; } const p = sub(o.real, b.real).map(v => v / b.r); t.set(dot(p, F[0]), dot(p, F[1]), dot(p, F[2]), o.r / b.r); } if (b.n === 'moon') u.uRed.value.set(.055, .013, .004); }
  });
  seen.sort((a, b) => b.d - a.d).forEach((b, i) => { b.mesh.renderOrder = 1 + i; });
  let r = near.filter(b => b.skin && b.skin.size < b.res && b.rpx > b.skin.size * .18).sort((a, b) => b.rpx - a.rpx)[0]; if (r) skins.want(r); const done = skins.step(1); if (done) { if (done.small && done.small !== done.skin) done.old = done.small; dress(done); const big = BODIES.filter(x => x.old && x !== done).sort((a, b) => a.used - b.used); while (big.length > 5) { const x = big.shift(); x.skin.free(); x.skin = x.old; x.old = null; dress(x); } }
}
const M4 = new THREE.Matrix4();
function put(m, pos, ax, k) { const X = ax.map(a => rig.turn(a)), p = rig.turn(sub(pos, cam)).add(camera.position); m.matrix.makeBasis(...X).scale(tv.set(k, k, k)).setPosition(p); m.matrixWorldNeedsUpdate = true; }
const VO = { pos: [0, 0, 0], ax: EYE };
function rest(dt) {
  const B = rig.basis, s = belts.u, L = v => rig.turn(v); s.uDay.value = day; s.uLay.value = lay; s.uCam.value.set(...cam); s.uBase.value.set(B[0][0], B[1][0], B[2][0], B[0][1], B[1][1], B[2][1], B[0][2], B[1][2], B[2][2]); belts.dust.visible = !row; s.uRock.value = Math.max(0, 1 - lay / .12); const rc = len(cam); belts.rocks.visible = !row && s.uRock.value > 0 && rc > spread(1.9 * AU, 0) && rc < spread(3.6 * AU, 0); if (belts.rocks.visible) s.uCell.value.set(...cam.map((v, k) => (v - belt.pos[k]) % 7000)); s.uDim.value = 1; s.uSunV.value.copy(L(unit(cam.map(v => -v))));
  // 별하늘: 적도 좌표의 축을 화면 좌표로
  { const c = EQ.map(a => L(V(a))); sky.S.eq.set(c[0].x, c[1].x, c[2].x, c[0].y, c[1].y, c[2].y, c[0].z, c[1].z, c[2].z); sky.turn(); }
  const f = rig.turn([0, 0, 0]); f.set(0, 0, -1).applyQuaternion(camera.quaternion); const fw = [f.x, f.y, f.z]; tagsK += ((showOrbits && !row && !ride && view !== '우주정거장' ? 1 : 0) - tagsK) * Math.min(1, dt * 6); const tw = [0, 1, 2].map(k => B[0][k] * fw[0] + B[1][k] * fw[1] + B[2][k] * fw[2]);
  orbits.update(day, lay, cam, tw, (v, o) => o.set(v[0] * B[0][0] + v[1] * B[0][1] + v[2] * B[0][2], v[0] * B[1][0] + v[1] * B[1][1] + v[2] * B[1][2], v[0] * B[2][0] + v[1] * B[2][1] + v[2] * B[2][2]), tagsK * (rig.focus === whole ? .62 : .34), U.uPx.value * px.ratio, b => !DWARF.includes(b.n) || info === b || info === belt && b.r < 500);
  // 혜성
  const rh = len(halley.real) / AU, act = row ? 0 : Math.min(1, Math.max(0, (4.2 - rh) / 3)) ** 1.5; comet.on = act > .01; comet.show(comet.on); if (comet.on) {
    const h = halley.real, su = unit(h), v1 = V(placeOf('halley', day + .5)), v0 = unit(sub(v1, h)), bk = unit(v0.map((v, k) => -v + su[k] * dot(v0, su))), T = .62 * AU * Math.min(1.25, 1.1 / Math.max(rh, .35)), map = p => { const r = len(p); return rig.turn(sub(p.map(v => v * spread(r, lay) / r), cam)); }, g = spread(rh * AU, lay) * .02;
    comet.set(act, halley.v, spread(rh * AU, lay) * .055, u => map(h.map((v, k) => v + su[k] * T * u + bk[k] * T * .035 * u)), u => map(h.map((v, k) => v + su[k] * T * .72 * u + bk[k] * T * .62 * u * u)), u => g * (.10 + 1.9 * u ** .9), u => g * (.12 + 5.2 * u ** .85));
  }
  // 탐사선
  iss.visible = view === '우주정거장' || rig.focus === port || len(sub(port.pos, cam)) < 60; if (iss.visible) { const a = port.basis; put(iss, port.pos, a, .001); const uu = iss.material.uniforms, sd = unit(earth.real.map(v => -v)), mu = dot(sd, port.up), lit = Math.min(1, Math.max(0, (mu + .345) / .05)); uu.uSunL.value.copy(L(sd)); uu.uUp.value.copy(L(port.up)); uu.uDay.value = lit; const e = .34 * Math.max(0, mu + .1); uu.uGlow.value.set(.42 * e + .004, .56 * e + .005, .80 * e + .008); }
  voy.visible = ride; if (ride) { put(voy, VO.pos, VO.ax, .001); const uu = voy.material.uniforms, sd = unit(saturn.real.map(v => -v)); uu.uSunL.value.copy(L(sd)); uu.uUp.value.copy(L(saturn.F[2])); uu.uDay.value = VO.lit; uu.uGlow.value.set(.10, .085, .06); }
}
// 고리 스치기: 고리 위를 비스듬히 날아 안쪽으로 들어갔다가 나온다. 보이저가 앞에서 함께 난다
const E1 = new THREE.Euler(0, 0, 0, 'YXZ'); function skim(dt) {
  rideT += dt * (playing ? 1 : 0); const t = q.has('ride') && import.meta.env.VITE_TEST ? +q.get('ride') : rideT, S = saturn.size, k = .5 - .5 * Math.cos(t / 46 * Math.PI * 2), rho = 2.72 - 1.05 * k, z = .030 + .115 * (.5 + .5 * Math.cos(t / 46 * Math.PI * 4)) ** 1.2, sd = saturn.real.map(v => -v), up = saturn.F[2], lit = Math.sign(dot(sd, up)), s = rig.turn(unit(sd)), a = Math.atan2(-s.z, s.x) + .95 + t / 46 * .5;
  const tall = Math.min(1, camera.aspect / 1.2), at = (r, h, g) => new V3(Math.cos(g) * r * S, h * S * lit, -Math.sin(g) * r * S), p = at(rho, z, a); camera.position.copy(p); const to = at(.55, .10, a + 1.0); camera.lookAt(to); E1.setFromQuaternion(camera.quaternion, 'YXZ'); E1.y += yaw + .16; E1.x += pitch; E1.z = 0; camera.quaternion.setFromEuler(E1); ctl.target.copy(p).add(tv.set(0, 0, -1).applyQuaternion(camera.quaternion));
  E1.setFromRotationMatrix(M4.lookAt(p, to, tv.set(0, 1, 0)), 'YXZ'); E1.y += .16; const f = new V3(0, 0, -1).applyEuler(E1), r = new V3(1, 0, 0).applyEuler(E1), w = p.clone().addScaledVector(f, .0165 * (1.6 - .6 * tall)).addScaledVector(r, .0030 * tall + .0006 * Math.sin(t * .13)).add(tv.set(0, -.0012 + .0004 * Math.sin(t * .17), 0)); VO.pos = rig.world(w); const G = (x, y, z) => { const e = new V3(x, y, z).normalize(); return e; }, zz = G(-f.x * .35 + s.x * .4 + r.x * -.5, .42, -f.z * .35 + s.z * .4 + r.z * -.5), xx = new V3(0, 1, 0).cross(zz).normalize().applyAxisAngle(zz, .5 + t * .01), yy = zz.clone().cross(xx), wd = v => [0, 1, 2].map(k => rig.basis[0][k] * v.x + rig.basis[1][k] * v.y + rig.basis[2][k] * v.z); VO.ax = [wd(xx), wd(yy), wd(zz)];
  const c = p.clone().divideScalar(S), u = c.dot(s); VO.lit = u < 0 && c.addScaledVector(s, -u).length() < 1 ? 0 : 1;
}
let T = 0; function frameAt(dt) {
  T += dt; U.uT.value = T; if (playing) { day += dt * RATES[rate][0] / 86400; if (day > DAY1) { day = DAY1; setPlay(false); } }
  if (lay !== layTo) { const f = rig.focus, r0 = f.size ?? f.r; const v = Math.max(-1, Math.min(1, layTo - lay)), n = Math.abs(v) < .002 ? layTo : lay + Math.sign(v) * Math.min(Math.abs(v), dt / 3.2); lay = n; place(dt); const r1 = f.size ?? f.r; if (f !== port) rig.rescale(r1 / r0); } else place(dt);
  if (rig.focus === port) rig.basis = port.basis; solve(); const w = Math.max(baseFov, ride ? 58 : view === '우주정거장' ? 50 : 0); if (Math.abs(camera.fov - w) > .01) { camera.fov += (w - camera.fov) * Math.min(1, dt * 3); lens(); }
  if (ride) skim(dt); else { ctl.autoRotate = auto && !rig.trip && !rig.free && !row; rig.update(dt); } camera.updateProjectionMatrix(); camera.updateMatrixWorld(); dressBodies(); rest(dt); dots.send(); tags(); clock(); if (T > infoAt) { infoAt = T + .5; card(); }
}
let last = 0; function loop(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; frameAt(dt); comp.render(); px.tick(dt); requestAnimationFrame(loop); }
size(); const first = q.get('v'); go(first && (NAMES[first] || EVENTS[first] || BODIES.some(b => b.ko === first)) ? first : '전체', true); if (q.has('d')) { day = toDay(Date.parse(q.get('d') + (q.get('d').length < 11 ? 'T12:00+09:00' : ''))) || day; back = null; } if (q.has('r')) setRate(+q.get('r')); if (q.has('d')) { place(0); const f = rig.focus; rig.go(f, rig.basis, stand(f, rig.basis), { instant: true }); if (ride) ctl.enabled = false; }
if (import.meta.env.VITE_TEST) { window.__T = { rig, BODIES, byName, skins, renderer, comp, scene, camera, U, px, draw: frameAt, get day() { return day; }, set day(v) { day = v; }, get lay() { return lay; }, go }; const W = v => new V3(...rig.world(v)); window.__keys = { camera: { get position() { return W(camera.position); } }, ctl: { get target() { return W(ctl.target); }, get rotateSpeed() { return ctl.rotateSpeed; } }, ground: () => rig.world()[1] - rig.clearance(), solid: () => rig.inside(rig.world()), get free() { return rig.free; } }; if (q.has('cam')) { const [az, el, k] = q.get('cam').split(',').map(Number), f = rig.focus, r = f.size ?? f.r; camera.position.set(Math.cos(el * RAD) * Math.sin(az * RAD), Math.sin(el * RAD), Math.cos(el * RAD) * Math.cos(az * RAD)).multiplyScalar(r * k); ctl.minDistance = 0; ctl.update(); } if (q.has('skins')) window.__skins = skins; }
frameAt(.016); await warm(renderer, scene, camera, comp); for (let i = 0; i < 400 && skins.jobs.length; i++) skins.step(6); BODIES.forEach(b => b.skin && dress(b)); frameAt(.016); comp.render(); renderer.getContext().finish(); ready(); requestAnimationFrame(loop);
