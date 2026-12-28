import * as THREE from 'three';
import glb from '../../geobukseon.glb?gz';
import { S, setHour, phase } from './day.js';
import { U, HEAD, waveAt } from './look.js';
import { SHIP, DRAFT, deck, half, roof, LIFT } from './geo.js';
import { Ship } from './ship.js';
import { Crew } from './crew.js';
import { Sea } from './sea.js';
import { Fire } from './fire.js';
import { Isles } from './isles.js';
import { VIEWS } from './shots.js';
import { seaSky, starDome } from '../../../../shared/sky.js';
import { Animals } from '../../../../shared/animals.js';
import { std } from './look.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, cleanPass, loadGlb, warm } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, cutTo, ready, timeBar, showTime } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { follow } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';

const V = (...a) => new THREE.Vector3(...a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TEST = import.meta.env.VITE_TEST, still = q.get('play') === '0', on = (k, d) => q.has(k) ? q.get(k) !== '0' : d;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 2e4);
const { skyMat, envMat, sky } = seaSky(U, HEAD, { air: 'c=mix(c,airCol(d),exp(-y*30.)*(1.-.45*uLow)*.8); if(uMist>.001) c=mix(c,mistCol(d),uMist*exp(-max(d.y,0.)*5.5)*.92);', ground: 'c=mix(c,airCol(d),smoothstep(.006,-.004,d.y)); if(uMist>.001) c=mix(c,mistCol(d),uMist*.92*smoothstep(.006,-.004,d.y));' }); const { dome, starPx, turn } = starDome(U, S); scene.add(sky, dome);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -.0005; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0xa8bcff, 0); moon.position.set(-.45, .7, .5); scene.add(moon);
const gltf = await loadGlb(glb, true), ship = new Ship(gltf, scene), isles = new Isles(scene), crew = new Crew(ship, ship.g), pcrew = new Crew(ship, ship.pk, true), target = ship.target;
const sea = new Sea(scene, [dome]), fire = new Fire(scene, ship, sea, target); sea.lite = [ship.inn, ...ship.spk, crew.P.root, pcrew.P.root, ...ship.guns.sets, ship.steps];
const envLight = skyLight(renderer, scene, sky, envMat);
const gulls = new Animals(scene, std, Array.from({ length: 11 }, (_, i) => ({ kind: 'gull', act: 'fly', at: [-20 + 4 * i, 7 + i % 5, -103 + (i % 3) * 9], r: 9 + 5 * (i % 4) })), {});

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .22, .55, .95); comp.insertPass(cleanPass(), 1); { const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); } comp.renderTarget1.samples = 0;
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { rotateSpeed: .5 }); let tall = false, Hpx = 800, ratio = 1;
let live = false; const { px, size } = fitWindow({ renderer, comp, camera, fov: t => (tall = t) ? 58 : 40, lift: .42, after: (w, h, r) => { starPx.value = r; Hpx = h; ratio = r; sea.size(w * r, h * r); if (live) sea.render(renderer, camera); } });
const FIRST = '전체', want = { row: on('row', true) ? 1 : 0, sail: on('sail', false) ? 1 : 0, mast: on('mast', false) ? 1 : 0, open: on('open', false) ? 1 : 0, anchor: 0, smoke: on('smoke', true), turn: 0, pan: on('pan', false), cut: +q.get('cut') || 0 };
let view = FIRST, fly = null, auto = true, drag = false, hour = q.has('t') ? +q.get('t') : 9.2, T = 40, playing = !still, side = 1, shH = -99, shT = 0;
const D0 = new THREE.Matrix4(), F0 = new THREE.Matrix4(), L = V(), tmp = V(), eye = V(), box = [-900, 900, -900, 900, 420];
// 배를 따라 도는 좌표. ride면 흔들림까지, turn이면 배의 방향까지, 아니면 자리만
const frame = (W, out) => W.ride ? out.copy(ship.g.matrixWorld).multiply(D0.makeTranslation(0, DRAFT, 0)) : W.turn ? out.copy(ship.flat) : out.makeTranslation(ship.pos.x, 0, ship.pos.z);
const ends = n => { const W = VIEWS[n], M = W.ride ? ship.g.matrixWorld.clone().multiply(D0.makeTranslation(0, DRAFT, 0)) : ship.flat, a = V(...W.p), b = V(...W.t); if (tall && !W.inside) a.sub(b).multiplyScalar({ 전체: 1.75, 하늘: 1.3, 판옥선: 1.75, 따라가기: 1.5, '물 위': 1.35 }[n] ?? 1.15).add(b); return [a.applyMatrix4(M), b.applyMatrix4(M)]; };
function go(n, instant) {
  const was = VIEWS[view], W = VIEWS[n]; view = n; keys.stop(); markView(n); if (W.pan && !want.pan) { want.pan = true; bPan.setAttribute('aria-pressed', true); } if (n === '위층' && ship.lv !== 3) level(3); const set = () => { const [a, b] = ends(n); camera.position.copy(a); ctl.target.copy(b); fly = null; };
  if (W.inside && want.cut) setCut(0); if (instant) return set(); if (W.inside || was.inside) return cutTo(set); const [a, b] = ends(n); frame(W, F0); fly = Object.assign(flight(camera, ctl.target, a, b), { n });
}
for (const n in VIEWS) { const b = btn('#views', n, () => go(n)); b.dataset.v = n; if (n === '위층') b.title = '3층설에서 포를 쏘는 윗갑판'; }
// 배와 층설
// 덮개를 열면 안이 내려다보이게 카메라를 올린다
function rise_() { const o = camera.position.clone().sub(ctl.target), r = clamp(o.length(), 24, 60), a = Math.atan2(o.x, o.z), e = Math.max(.72, Math.asin(o.y / o.length())); fly = flight(camera, ctl.target, V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(r * (tall ? 1.4 : 1)).add(V(ship.pos.x, 1.6, ship.pos.z)), V(ship.pos.x, 1.6, ship.pos.z)); }
const NOTE = { A: '<b>전라좌수영 귀선</b> 용머리 아래 귀신 얼굴, 덮개에 그린 거북 무늬. 포 구멍 좌우 열, 노 좌우 여덟', B: '<b>통제영 귀선</b> 내민 거북 머리와 龜 자 깃발. 포 구멍 좌우 스물둘, 문 열둘, 노 좌우 열', 2: '<b>2층설</b> 갑판 한 층에서 노를 젓고 포도 쏜다. 이 모델이 따른 설', 3: '<b>3층설</b> 노 젓는 갑판 위에 포 쏘는 갑판을 한 층 더 둔다. 어느 쪽이 맞는지 아직 정해지지 않았다' };
const note = () => { $('#note').innerHTML = `<p>${NOTE[ship.kind]}</p><p>${NOTE[ship.lv]}</p>`; mark('#kinds button', b => b.dataset.k === ship.kind); mark('#levels button', b => +b.dataset.k === ship.lv); shH = -99; };
const kind = k => { ship.kind = k; ship.layout(); note(); }, level = n => { ship.lv = n; ship.layout(); note(); if (n === 2 && view === '위층') go('배 안'); };
for (const [k, n] of [['A', '전라좌수영'], ['B', '통제영']]) btn('#kinds', n, () => kind(k)).dataset.k = k; for (const [k, n] of [[2, '2층설'], [3, '3층설']]) btn('#levels', n, () => level(k)).dataset.k = k;
const flip = (k, f) => () => { want[k] = want[k] ? 0 : 1; f?.(want[k]); return !!want[k]; };
const bOpen = toggle('#opts', '덮개 열기', !!want.open, flip('open', v => { if (v && !VIEWS[view].inside && !keys.free) rise_(); })); const cuts = [[1, '세로 단면'], [2, '가로 단면']].map(([m, n]) => { const b = toggle('#opts', n, false, () => { setCut(want.cut === m ? 0 : m); return want.cut === m; }); b.dataset.m = m; return b; }), bPan = toggle('#opts', '판옥선 견주기', want.pan, () => { want.pan = !want.pan; if (!want.pan && view === '판옥선') go('전체'); return want.pan; }), spin = toggle('#opts', '자동 회전', true, () => auto = !auto);
toggle('#moves', '노 젓기', !!want.row, flip('row')); const bSail = toggle('#moves', '돛 올리기', !!want.sail, flip('sail', v => { if (v && want.mast) { want.mast = 0; bMast.setAttribute('aria-pressed', false); } })), bMast = toggle('#moves', '돛대 눕히기', !!want.mast, flip('mast', v => { if (v && want.sail) { want.sail = 0; bSail.setAttribute('aria-pressed', false); } })); toggle('#moves', '닻 내리기', false, flip('anchor')); toggle('#moves', '용머리 연기', want.smoke, () => want.smoke = !want.smoke);
for (const [v, n] of [[-1, '왼쪽'], [0, '저절로'], [1, '오른쪽']]) btn('#turns', n, () => { want.turn = v; mark('#turns button', b => +b.dataset.k === v); }).dataset.k = v; mark('#turns button', b => +b.dataset.k === 0);
for (const [v, n] of [[1, '오른쪽 포'], [-1, '왼쪽 포'], [0, '용머리 포']]) btn('#fires', n, () => { fire.volley(v); if (VIEWS[view].inside || keys.free) return; });
function setCut(m) { want.cut = m; if (m) { L.copy(camera.position).applyMatrix4(U.uInv.value); side = m === 1 ? (L.z >= 0 ? 1 : -1) : (L.x >= 0 ? 1 : -1); if (VIEWS[view].inside) go('전체'); } ship.setCut(m > 0); const at = m === 1 ? side * .32 : side > 0 ? 2.2 : -2.0; U.uCut.value.set(m, at, side); sea.setPit(m, at, side); hide = m ? (x, z) => (m === 1 ? z - at : x - at) * side > -.12 : null; cuts.forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === m)); shH = -99; }
let hide = null;
const setPlay = timeBar({ playing, onPlay: v => playing = v, onHour: h => { hour = h; } });
renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);

// ── 카메라. 물 밑과 배의 판자 속으로 들어가지 않게 한다
const IN = { deck: (p, l) => { p.x = clamp(p.x, -7.7, 9.2); p.z = clamp(p.z, .4 - half(p.x), half(p.x) - .4); p.y = clamp(p.y, deck(p.x) + .55, l === 3 ? SHIP.up - .32 : roof(p.x, p.z) - .32); }, gun: p => { p.x = clamp(p.x, -7.2, 8.9); const w = half(p.x) - 1.5; p.z = clamp(p.z, -w, w); p.y = clamp(p.y, SHIP.up + .6, Math.max(SHIP.up + .62, roof(p.x, p.z, LIFT) - .30)); }, hold: p => { // 가운데 복도와, 문으로 드나드는 좌우의 방
    p.x = clamp(p.x, -8.6, 8.6); p.y = clamp(p.y, .95, 2.02); const a = Math.floor(p.x / 1.5) * 1.5, d = p.x - a, z = Math.abs(p.z), s = Math.sign(p.z); if (z <= .36) return; if (z < .64) { if (d < .16 || d > .48) p.z = s * .36; return; } p.x = a + clamp(d, .20, 1.30); p.z = s * Math.min(z, 1.70); } };
const inShell = (p, e) => p.x < 10.2 + e && p.x > -10.9 - e && Math.abs(p.z) < half(clamp(p.x, -10.4, 9.8)) + .25 + e && p.y < (Math.abs(p.x) < 10.6 ? roof(clamp(p.x, -10.4, 9.8), clamp(p.z, -3.5, 3.5), ship.rise) : 4.4) + .35 + e, inPan = p => want.pan && (L2.copy(p).applyMatrix4(U.uInvP.value), Math.abs(L2.x) < 11.4 && Math.abs(L2.z) < 5.1 && L2.y < (L2.x > -7.6 && L2.x < -2.2 && Math.abs(L2.z) < 2.8 ? 9.7 : 6.2));
const L2 = V(), solid = P => { const W = VIEWS[view]; L.copy(P).applyMatrix4(U.uInv.value); if (W.inside) { tmp.copy(L); IN[W.inside](tmp, ship.lv); return tmp.distanceToSquared(L) > 1e-5; } return !want.cut && !want.open && inShell(L, .1) || inPan(P); };
// 물결의 마루(.42 m)보다 조금 높은 곳까지 내려간다. 배 안에서는 solid가 막으므로 지금 높이를 그대로 돌려준다(빠르기가 걸음이 된다)
const floor = () => VIEWS[view].inside ? camera.position.y : 1.05;
const keys = moveKeys({ camera, ctl, ground: floor, box, walk: 1.6, max: 60, reach: 60, solid, can: () => !fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
function move(dt) {
  const W = VIEWS[view], c = camera.position; let fov = W.fov ?? 40;
  // 배가 간 만큼 카메라도 옮긴다
  frame(W, D1); if (F0.elements[15] && !first) { M2.copy(F0).invert().premultiply(D1); c.applyMatrix4(M2); ctl.target.applyMatrix4(M2); if (fly) for (const k of ['p0', 't0', 'p1', 't1']) fly[k].applyMatrix4(M2); } F0.copy(D1); first = false;
  if (fly) { glide(fly, dt, 2.4, camera, ctl.target, d => Math.min(14, d * .16)); if (!W.inside) { L.copy(c).applyMatrix4(U.uInv.value); if (inShell(L, .8)) { c.y += Math.max(0, roof(clamp(L.x, -10, 9.7), clamp(L.z, -3, 3), ship.rise) + 1.2 - L.y); } } if (fly.u >= 1) fly = null; }
  ctl.enabled = !fly; ctl.minDistance = near0 ?? W.d[0]; ctl.maxDistance = W.d[1] * (tall ? 1.6 : 1); ctl.maxPolarAngle = fly || W.inside ? Math.PI - .3 : polarAbove(camera, ctl.target, floor(c.x, c.z)); ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = W.sway * Math.cos(T * .11); keys.move(dt); ctl.update(dt);
  if (!fly && W.inside) { L.copy(c).applyMatrix4(U.uInv.value); tmp.copy(L); IN[W.inside](L, ship.lv); if (L.distanceToSquared(tmp) > 1e-8) c.copy(L).applyMatrix4(ship.g.matrixWorld); }
  else if (!fly && !keys.free) { const g = floor(c.x, c.z); if (c.y < g) c.y = g; L.copy(c).applyMatrix4(U.uInv.value); if (!want.cut && !want.open && inShell(L, .15)) { const y = roof(clamp(L.x, -10.4, 9.8), clamp(L.z, -3.5, 3.5), ship.rise) + .55; if (L.y < y) { L.y = y; c.copy(L).applyMatrix4(ship.g.matrixWorld); camera.lookAt(ctl.target); } } }
  const near = W.inside ? .05 : keys.free ? .12 : clamp(c.distanceTo(ctl.target) * .02, .12, .6); if (tall) fov = Math.min(84, fov * 1.42); camera.near = near; camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); U.uPx.value = 2 * Math.tan(fov * Math.PI / 360) / (Hpx * ratio);
}
let first = true, near0; const D1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
function light(dt) {
  const W = VIEWS[view]; setHour(hour, 'd'); follow(U, S, sun, .35); U.uLow.value = S.low; U.uSunC.value.copy(S.col).multiplyScalar(S.power); U.uIn.value = W.inside ? 1 : 0; turn(U.uMist.value < .5);
  // 새벽 물안개: 해가 뜨기 전에 가장 짙고 아침 여덟 시쯤 걷힌다
  const h = (hour % 24 + 24) % 24; U.uMist.value = clamp((h - 3.6) / 1.2, 0, 1) * clamp((8.2 - h) / 2.2, 0, 1);
  sun.intensity = S.power * (1 - .55 * U.uMist.value); moon.intensity = .20 * S.night; const n = U.uNight.value; renderer.toneMappingExposure = (1.02 + .85 * n - .06 * S.low) * (W.inside === 'hold' ? 2.3 : W.inside ? 1.5 * (1 - .38 * n) : 1); bloom.strength = .05 + .20 * S.lamp; envLight(hour, .85 + .55 * n, S.low > .02 ? .10 : .35);
  // 그림자는 배를 따라 움직인다
  shT++; const R = W.pan || want.pan ? 27 : 18.5; if (shT > 1 || dt === 0) { shT = 0; const cam = sun.shadow.camera; if (cam.right !== R) { Object.assign(cam, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 420 }); cam.updateProjectionMatrix(); sun.shadow.normalBias = R * .0011; } sun.target.position.set(ship.pos.x, 3, ship.pos.z); if (want.pan) { tmp.set(0, 0, -9).applyMatrix4(ship.flat); sun.target.position.set(tmp.x, 3, tmp.z); } sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = S.power > .01; } sun.position.copy(S.sun); sun.position.y = Math.max(.03, sun.position.y); sun.position.normalize().multiplyScalar(200).add(sun.target.position);
}
// 배는 표적을 오른쪽에 두고 큰 원을 그린다. 멀어지면 되돌아온다
function steer() { if (want.turn) return want.turn; const d = Math.hypot(ship.pos.x, ship.pos.z), out = Math.atan2(-ship.pos.z, ship.pos.x), R0 = 105; const e = clamp((d - R0) / 45, -1.2, 1.2), course = out - Math.PI / 2 - e; let a = Math.atan2(Math.sin(ship.yaw - course), Math.cos(ship.yaw - course)); return clamp(a * 2.2 + .22, -1, 1); }
function flock() { gulls.list.forEach((a, i) => { a.home[0] = ship.pos.x - 7 + (i % 3) * 5; a.home[2] = ship.pos.z + (i % 4) * 5 - 8; a.home[1] = 8.5 + (i % 5) * 1.3; }); }
const W_ = () => VIEWS[view]; let uiT = 0; const show = () => showTime(((hour % 24) + 24) % 24, phase(hour), 1);
function step(dt) {
  T += dt; U.uT.value = T; if (playing) hour = (hour + dt / 75) % 24;
  target.position.y = waveAt(target.position.x, target.position.z) * .9 - .02; target.rotation.set(Math.sin(T * .9) * .03, TY, Math.sin(T * 1.1 + 1) * .035); target.updateMatrixWorld();
  ship.pk.visible = want.pan; ship.update(dt, T, want, steer(), hide, want.pan); move(dt); light(dt);
  eye.copy(camera.position).applyMatrix4(U.uInv.value); const o = { phase: ship.ph, amt: ship.st.row, kind: ship.kind, lv: ship.lv, hide }; crew.update(T, eye, o); if (want.pan) { eye.copy(camera.position).applyMatrix4(U.uInvP.value); pcrew.update(T, eye, { ...o, phase: ship.ph + .7, hide: null }); }
  // 덮인 배를 멀리서 볼 때는 안쪽의 것을 그리지 않는다
  { const seen = W_().inside || want.cut || want.open || ship.st.open > .001 || (eye.copy(camera.position).applyMatrix4(U.uInv.value), Math.max(Math.abs(eye.x) - 11, 0) + Math.max(Math.abs(eye.z) - 4.4, 0) + Math.max(eye.y - 7, 0) < 7); ship.inn.visible = crew.P.root.visible = !!seen; ship.lamps.visible = true; }
  fire.update(dt, T, camera, { smoke: want.smoke, torch: S.lamp }); sea.place(ship, want.pan, T); flock(); gulls.update(dt, camera.position);
}
// 물에 비친 모습과 그림자는 한 프레임씩 번갈아 새로 그린다. 비친 모습은 그릴 때의 행렬로 읽으므로 자리가 어긋나지 않는다
const draw = all => { if (all || shT !== 0) sea.render(renderer, camera); comp.render(); };
let last = 0; function loop(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; step(dt); draw(); if ((uiT -= dt) < 0) { uiT = .1; show(); } px.tick(dt); requestAnimationFrame(loop); }
const TY = .35; size(); ship.pos.set(-20, 0, -103); ship.yaw = -.10; ship.v = want.row ? 1.35 : 0; ship.st.row = want.row; ship.st.sail = want.sail; ship.st.mast = want.mast; ship.st.open = want.open; ship.ph = 1.2;
if (q.get('ship') === 'B') ship.kind = 'B'; if (q.get('deck') === '3') ship.lv = 3; ship.layout(); note(); step(.016); step(.016); go(VIEWS[q.get('v')] ? q.get('v') : FIRST, true); step(1e-4); if (want.cut) setCut(want.cut); for (let i = 0; i < 40; i++) { ship.update(.05, T += .05, want, steer(), hide, want.pan); }
first = true; go(view, true); step(.016); show();
// 자른 배의 재질은 숨긴 물체에 입혀 두어 첫 화면 뒤에 준비되게 한다. 그러지 않으면 처음 자를 때 멈칫한다
{ const d = new THREE.Group(), had = new Set(), was = want.cut > 0; d.visible = false; ship.setCut(true); ship.g.traverse(o => { if (!o.userData.k) return; const k = [o.material.uuid, o.isInstancedMesh, !!o.instanceColor, Object.keys(o.geometry.attributes)].join(); if (had.has(k)) return; had.add(k); const m = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, o.material, 1) : new THREE.Mesh(o.geometry, o.material); if (o.instanceColor) m.instanceColor = o.instanceColor; m.customDepthMaterial = o.customDepthMaterial; m.castShadow = m.receiveShadow = true; d.add(m); }); ship.setCut(was); scene.add(d); (await warm(renderer, scene, camera, comp)).rest.then(() => scene.remove(d)); } live = true; draw(true); renderer.getContext().finish(); ready(); requestAnimationFrame(loop);
if (TEST) window.__pg = { comp, isles, sky, gulls, pcrew, sun, scene, camera, ctl, renderer, ship, crew, sea, fire, U, S, want, go, kind, level, setCut, step, draw, set: o => { if ('hour' in o) hour = o.hour; if ('auto' in o) auto = o.auto; if ('play' in o) setPlay(o.play); }, spinAt: a => { const o = camera.position.clone().sub(ctl.target).applyAxisAngle(V(0, 1, 0), a); camera.position.copy(ctl.target).add(o); step(1e-4); }, put: (p, t) => { camera.position.set(...p).applyMatrix4(ship.flat); ctl.target.set(...t).applyMatrix4(ship.flat); near0 = .05; auto = false; }, run: (n, dt = .033) => { for (let i = 0; i < n; i++) step(dt); draw(true); }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, v: ship.v, pos: ship.pos.toArray(), yaw: ship.yaw }) };
