import * as THREE from 'three';
import { S, DATES, setHour, phase, elevation } from './day.js';
import { makeWeather } from './weather.js';
import { U, HEAD, std } from './look.js';
import { D, ROWS, height, P, way } from './data.js';
import { terrain } from './land.js';
import { hedges, leaves, rowNear } from './tea.js';
import { forest } from './wood.js';
import { build, kits, model, inside, floor } from './site.js';
import { folk, tight, flakes, birds, lamps, festival, shafts } from './life.js';
import { Mist } from './mist.js';
import { Brew, STEPS, TOTAL } from './brew.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, warm, skipDark } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { follow, milkyWay, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Kestrel } from '../../../../shared/hero/index.js';
import { LIMIT, chunks, water, rounds, perches } from './solid.js';

skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .3, 70000);
const sky = skyMesh(skyMaterial(U, HEAD, { moon: '-.42,.50,.62', clouds: ['.56', '.86'], more: milkyWay('.6*smoothstep(3.13,2.3,abs(l))') }), 2000); scene.add(sky); const envLight = skyLight(renderer, scene, sky);
const sun = new THREE.DirectionalLight(0xffffff, 1), sc = sun.shadow.camera; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); scene.add(sun, sun.target); const fill = new THREE.HemisphereLight(0xffffff, 0x8a9a50, 0); scene.add(fill); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.42, .60, .62); scene.add(moon);
terrain(scene); build(scene); const rows = hedges(scene), leaf = leaves(scene, model), wood = forest(renderer, scene, kits), people = folk(scene, kits), fall = flakes(scene), fly2 = birds(scene), lamp = lamps(scene), glow = festival(scene), beam = shafts(scene), brew = new Brew(scene);

// ── 화면 합성: 장면을 그린 다음 깊이를 읽어 물안개를 얹는다
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .55, .92), mist = new Mist(camera, comp); for (const t of [comp.renderTarget1, comp.renderTarget2]) t.depthTexture = new THREE.DepthTexture(4, 4); comp.insertPass(mist, 1);
// 낮에는 번짐이 거의 없으므로 끈다. 이때 물안개는 다중 표본이 아닌 그림에 그려 바로 화면으로 보낸다
const last_ = comp.passes[comp.passes.length - 1], draw_ = last_.render; last_.render = (r, w, read, ...a) => draw_.call(last_, r, w, mist.enabled && mist.direct ? mist.plain : read, ...a);
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { autoRotate: true, rotateSpeed: .5 }), note = $('#note'), tall = () => innerWidth < innerHeight; let ratio = 1, high = 800, hero;
const { px, size } = fitWindow({ renderer, comp, camera, fov: t => hero?.on ? hero.fov : t ? 58 : 40, after: (w, h, r) => { ratio = r; high = h; bloom.setSize(w * r / 2, h * r / 2); grain(); } });
function grain() { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (high * ratio); }      // 한 화소가 차지하는 각. 화각이 바뀌면 다시 구한다

// ── 시점: [카메라, 바라볼 곳, 거리 범위, 좌우로 도는 폭(도), 설명]. 높이는 땅에서 잰다
const on = (x, y, h) => [x, y, floor(x, y) + h], deck = (n, u, v, h) => { const [x, y, z, a] = D.spot[n]; return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), z + h]; }, near = brew.shoot, ns = brew.side;
const cw = way('cedar'), at = (u, h) => { const p = cw.getPointAt(u); return on(p.x, -p.z, h); }, cedar = [at(.50, 2.7), at(.66, 1.2)];
const ahead = (p, t, d) => { const l = Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]); return p.map((v, i) => v + (t[i] - v) * d / l); }, look = (p, t, d) => [p, ahead(p, t, d)];      // 눈높이 시점은 가까운 곳을 바라보게 해, 돌아도 자리를 벗어나지 않는다
const VIEWS = {
  '차밭 전경': [[70, -202, 80], [-138, 6, 31], [60, 700], 14, '활성산 자락의 비탈을 따라 굽은 차밭. 이랑의 자리와 간격은 땅의 생김새에 맞춰 그린 추정이다.'],
  '굽이치는 이랑': [[-106, -114, 27], [-156, -50, 6], [25, 160], 12, '이랑은 등고선을 따라 휜다. 얕은 골을 만나면 되돌아 굽는다. 높이는 허리께, 간격은 2m쯤으로 보았다.'],
  '중앙전망대': [...look([-111, 2, 32], [-50, 40, 20], 40), [20, 140], 12, '중앙계단을 올라 처음 만나는 전망대에서 동쪽을 본 모습. 이랑이 얕은 골을 따라 굽이치고, 밭 가운데에 나무가 남아 있다.'],
  '차밭전망대': [...look(on(-184, 128.5, 4.6), [-128, 6, 24], 26), [6, 120], 9, '차밭 위에서 내려다본 모습. 아래로 삼나무 숲과 광장이 보인다.'],
  '바다전망대': [...look(deck('DeckSea', 0, -2.2, 2.6), [30, -900, 10], 14), [3, 120], 12, '맑은 날에는 골짜기 너머로 득량만이 보인다.'],
  '삼나무 길': [...look(...cedar, 16), [3, 60], 3, '매표소에서 광장까지 이어지는 삼나무 길. 바람을 막으려고 심은 나무가 크게 자랐다.'],
  '새순 가까이': [[near.x + ns.x * .62 + brew.dir.x * .3, -(near.z + ns.z * .62 + brew.dir.z * .3), near.y + .30], [near.x, -near.z, near.y - .02], [.3, 3], 16, '봄에는 묵은 잎 위로 연둣빛 새순이 돋고, 늦가을에는 흰 차꽃이 핀다.'],
  '찻집 뜰': [on(-73, -117, 2.0), [-57, -101, floor(-57, -101) + 1.6], [6, 60], 12, '광장 옆의 찻집. 건물과 마루의 모양은 추정이다.']
};
let fly = null, view = '차밭 전경', base = 0, dir = 1, walk = null, tea = null, snapH = -9, reach = 1; const v = new THREE.Vector3(), keep = v.clone();
const blocked = p => inside(p) || wood.hit(p);
function go(n, instant) {
  land(); const [p, t, [a, b], , txt] = VIEWS[n], t1 = P(...t), p1 = P(...p); stopShow(); keys.stop(); view = n; note.textContent = txt; if (tall()) p1.sub(t1).multiplyScalar({ '차밭 전경': 1.25, '새순 가까이': 1.3, '찻집 뜰': 1.15 }[n] ?? 1).add(t1);
  const d = camera.position.distanceTo(p1), jump = instant || d > 130 || d > 4 && camera.position.y - floor(camera.position.x, -camera.position.z) < 3 && d > 25, set = () => { ctl.minDistance = .05; ctl.maxDistance = 9e3; if (jump) { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.minDistance = a; ctl.maxDistance = b; reach = 1; } else fly = { ...flight(camera, ctl.target, p1, t1), a, b }; }; jump && !instant ? cutTo(set) : set(); base = Math.atan2(p1.x - t1.x, p1.z - t1.z); markView(n);
}
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = toggle('#views', '자동 회전', true, () => ctl.autoRotate = !ctl.autoRotate);

// ── 계절
const SEA = { 봄: [1, 0, 0, 0], 여름: [0, 1, 0, 0], 가을: [0, 0, 1, 0], 겨울: [0, 0, 0, 1] }, FRESH = { 봄: 1, 여름: .30, 가을: 0, 겨울: 0 }; let season = DATES[q.get('s')] ? q.get('s') : '봄';
const setSeason = n => { season = n; if (n !== '겨울' && !weather.first) weather.leave('snow'); mark('#seasons button', b => b.dataset.s === n); snapH = -9; envLight.reset(); U.uSea.value.set(...SEA[n]); U.uSnow.value = n === '겨울' ? 1 : 0; U.uBare.value = U.uSnow.value; U.uFresh.value = FRESH[n]; if (n !== '겨울') festOn = false; }; for (const n in DATES) btn('#seasons', n, () => cutTo(() => { if (tea) go('새순 가까이', true); setSeason(n); })).dataset.s = n;

// ── 보기: 걷기, 물안개, 빛축제, 한 잔이 되기까지
let hour = q.has('t') ? +q.get('t') : 9.2, playing, festOn = false, slow = 0; const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: x => { playing = x; }, onHour: h => { hour = h; slow = 0; } });
const cutWay = (n, a = 0, b = 1, back) => { const c = way(n), L = c.getLength(), p = []; for (let s = L * a; s <= L * b; s += 4) p.push(c.getPointAt(Math.min(1, s / L))); return back ? p.reverse() : p; }, dc = D.spot.DeckCenter, dkc = P(dc[0] + 4.6 * Math.sin(dc[3]), dc[1] - 4.6 * Math.cos(dc[3]), 0);
// 걷는 길: 중앙계단을 올라 가운데 길로 전망대에 들르고, 아랫길로 조금 내려가 두 이랑 사이 고랑으로 든다
const ROUTE = (() => { const m = cutWay('mid'), up = cutWay('stair'), low = cutWay('low').slice(0, 6), to = q => m.reduce((b, p, i) => p.distanceTo(q) < m[b].distanceTo(q) ? i : b, 0), i0 = to(dkc), r = rowNear(-185, -26, 60), out = [], w = {}, run = []; for (let k = 1.5; k < 46; k += 3) { r.at(k, w); run.push(P(w.x - w.dy * .98, w.y + w.dx * .98, 0)); }
  out.push(...cutWay('cedar', .42, .985), ...cutWay('plaza', .08), ...up, ...m.slice(to(up[up.length - 1]) + 1, i0), dkc, ...m.slice(i0 + 1, to(low[0])), ...low, ...run); return out.filter((p, i) => !i || p.distanceTo(out[i - 1]) > 1.6); })();
const curve = new THREE.CatmullRomCurve3(ROUTE, false, 'centripetal'); curve.arcLengthDivisions = 1200; const LEN = curve.getLength(), aim = v.clone(), want = v.clone(); let eye = -999;
// 걷는 눈높이의 바닥: 앞뒤 3.5m의 높이를 고르게 해, 광장과 계단 사이의 파인 데서 눈이 땅에 막히지 않게 한다
const tread = d => { let h = 0; for (let i = -3; i < 4; i++) { curve.getPointAt(Math.min(1, Math.max(0, (d + i * 1.17) / LEN)), keep); const f = floor(keep.x, -keep.z); h += f / 7; if (!i) tread.f = f; } return Math.max(h, tread.f - .25); };
const shows = {}; let dry = null; const stopShow = () => { dry?.(); dry = null; walk = tea = null; brew.rest(); mark('#shows button', b => b.dataset.w === '빛축제' && festOn); };
const show = (n, f, off) => { shows[n] = btn('#shows', n, () => { const was = n === '걷기' ? walk : n === '한 잔' ? tea : null; if (was) return go(off, false); cutTo(f); }); shows[n].dataset.w = n; shows[n].setAttribute('aria-pressed', false); };
const begin = n => { land(); stopShow(); keys.stop(); fly = null; mark('#views button[data-v]', () => false); shows[n].setAttribute('aria-pressed', true); };
show('걷기', () => { begin('걷기'); walk = { d: 0 }; eye = -999; aim.set(0, 0, 0); note.textContent = '삼나무 길에서 광장, 중앙계단, 중앙전망대를 지나 이랑 사이로 걷는다.'; }, '굽이치는 이랑');
show('물안개', () => { festOn = false; hero.on || go('차밭 전경', true); hour = q.has('mt') ? +q.get('mt') : 5.2; setPlay(true); slow = 1; note.textContent = '새벽에 골짜기를 채운 물안개가 해가 오르면 비탈을 타고 걷힌다.'; });
show('빛축제', () => { if (festOn) { festOn = false; mark('#shows button', () => false); return; } setSeason('겨울'); hero.on || go('차밭 전경', true); festOn = true; hour = 20; setPlay(false); shows['빛축제'].setAttribute('aria-pressed', true); note.textContent = '보성의 겨울 빛축제를 본뜬 밤 풍경. 이 밭의 이랑에 전구를 단 것은 꾸민 것이다.'; });
show('한 잔', () => { festOn = false; begin('한 잔'); setSeason('봄'); if (hour < 8 || hour > 16.5) hour = 10.5; setPlay(false); tea = { t: 0 }; dry = weather.aside(); weather.jump(); }, '새순 가까이');

const keys = moveKeys({ camera, ctl, ground: (x, z) => floor(x, -z) + 1.35, box: [-1500, 1500, -1100, 1700, 520], look: [-9e9, 9e9, -9e9, 9e9], walk: 1.8, max: 60, reach: 60, can: () => !fly, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); if (walk || tea) stopShow(); }, solid: blocked });
// 황조롱이 모드. 땅은 셈한 높이로, 이랑과 건물과 전망대는 그리는 도형으로, 나무와 사람은 둥근 모양으로 부딪힘을 본다
const GLOW = '{ vec2 w=vec2(vW.x,-vW.z); float e=festAt(w); vec3 c=vec3(.05,.065,.10)*uNight; if(e>.001) c+=fest(w)*e*.40; totalEmissiveRadiance+=diffuseColor.rgb*c; }';      // 밤하늘과 빛축제의 전구가 몸에 비친다
const SPAN = [58, 120, 265], top = (x, z) => height(x, -z), land = () => { if (hero?.on) { hero.leave(); snapH = -9; grain(); } }, seats = perches(wood);
hero = new Character({ Hero: Kestrel, label: '황조롱이 모드', box: '#shows', scene, camera, renderer, ctl, sun, std, comp, emit: GLOW, clip: 1, bird: { top: 420, perch: seats }, solid: { chunks: () => chunks(rows, seats), ground: top, water, gap: .3, round: rounds(wood, people) }, ban: tight,
  start: () => ({ at: [30, 52, 120], yaw: 2.5 }), limit: LIMIT, onStart: () => { fly = null; keys.stop(); if (walk || tea) stopShow(); snapH = -9; U.uFly.value = 1; }, onStop: () => { snapH = -9; U.uVeil.value = U.uFly.value = 0; grain(); } });

// ── 시각에 따른 빛, 그림자, 안개
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, SH = { r: 0, c: new THREE.Vector3(1e9, 0, 0) };
function shadows() {                                             // 가까이 볼수록 좁고 촘촘하게
  const p = camera.position, h = p.y - floor(p.x, -p.z), air = hero?.on && hero.aim(top, SPAN), close = tea || view === '새순 가까이' && !keys.free && !walk && !fly && !air, r = air ? air.r : close ? 7 : h < 3.2 ? 58 : h < 14 ? 120 : 265; if (air) v.copy(air.at); else if (close) v.copy(ctl.target); else if (r === 265) v.set(-105, 15, 20); else { v.subVectors(ctl.target, p).setY(0).normalize().multiplyScalar(r * .72).add(p); v.y = floor(v.x, -v.z); }
  if (!air && r === 265 && (Math.abs(p.x + 105) > 420 || Math.abs(p.z - 20) > 420)) { v.copy(p); v.y = floor(p.x, -p.z); }
  if (r !== SH.r || v.distanceTo(SH.c) > r * .16) { SH.r = r; SH.c.copy(v); Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 900 }); sc.updateProjectionMatrix(); sun.shadow.bias = r < 10 ? -.00001 : -.00025; sun.shadow.normalBias = r < 10 ? .003 : r < 70 ? .03 : r < 130 ? .06 : .12; snapH = -9; }
  if (Math.abs(hour - snapH) > (SH.r > 100 ? .085 : .035)) { sun.target.position.copy(SH.c); sun.position.copy(S.sun); sun.position.y = Math.max(.03, sun.position.y); sun.position.normalize().multiplyScalar(450).add(SH.c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; snapH = hour; }
}
// 날씨. 겨울의 눈은 페이지가 그린다(uSnow). '한 잔'은 맑은 날에 맞춘 그림이라 그동안 걷는다. 전경은 북서쪽을 바라보므로 무지개는 아침에만 보여 준다(오후의 고도를 낮게 알려 아침으로 옮기게 한다)
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, picked: () => { dry = null; if (tea) go('새순 가까이'); }, season: { get: () => season, set: n => cutTo(() => setSeason(n)) }, day: { get: () => hour, set: h => { hour = h; slow = 0; }, elevation: h => { const e = elevation(h, season); return h > 12 ? -9 : e; } },
  // 차밭의 비탈 위로 아침 무지개가 선다. 철마다 해가 뜨는 쪽이 달라 서는 자리도 다르다
  bow: () => ({ 봄: { eye: [30, 54, -9], to: [-138, 59, -6] }, 여름: { eye: [30, 54, -9], to: [-135, 59, 28] }, 가을: { eye: [50, 72, 130], to: [-138, 80, -6] }, 겨울: { eye: [65, 80, 185], to: [-138, 92, -30] } })[season],
  look: () => { if (hero.on || walk || tea || fly || view === '새순 가까이') return false; ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); ctl.minDistance = .05; ctl.target.sub(camera.position).setLength(3).add(camera.position); return true; } });
const K = new THREE.Vector3(), CP = way('cedar').getSpacedPoints(60), NIGHT = new THREE.Color(.42, .58, 1); let shade = -1;
// 이 페이지의 낮은 거의 햇빛만으로 밝히므로, 구름이 덮으면 하늘빛(envLight)을 그만큼 더한다
function apply(dt = 0) {
  setHour(hour, season); weather.update(dt, S); follow(U, S, sun, .35); const W = weather.v, n = S.night, sn = U.uSnow.value = season === '겨울' ? 1 - ss(.2, .8, W.wet) : 0, L = U.uSunC.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power * (1 - .15 * sn); moon.intensity = 1.9 * n * (1 - .65 * U.uFest.value) * (1 - .4 * sn) * weather.through;
  U.uFest.value = (festOn ? 1 : 0) * S.lamp; lamp(); glow(ratio);
  // 물안개: 새벽 3시부터 차오르고, 해가 오르면 떠오르며 옅어진다
  const m = ss(2.6, 5.0, hour) * ss(8.9, 6.9, hour) * (festOn || tea ? 0 : 1) * (season === '겨울' ? .8 : 1) * (1 - Math.max(W.rain, W.bow)); U.uMist.value = m; U.uMistTop.value = -26 + 49 * ss(2.6, 5.2, hour) + 20 * ss(6.6, 8.8, hour); mist.enabled = m > .01;
  const k = season === '겨울' ? 3 : season === '가을' ? 2 : 1, low = camera.position.y - floor(camera.position.x, -camera.position.z) < 12; fall.m.uniforms.uKind.value = k; fall.o.visible = season !== '여름' && !tea && !(k === 3 && Math.max(W.wet, W.snow) > .1) && (view !== '새순 가까이' || hero?.on) && (low || k === 3); fall.o.geometry.instanceCount = k === 3 ? 1100 : 70; K.copy(S.hor).multiplyScalar(.8).addScaledVector(L, .22).addScalar(.12 * n); fall.m.uniforms.uLit.value.copy(K); fall.m.uniforms.uC.value.copy(camera.position);
  const cp = camera.position, under = low && !tea && CP.some(p => Math.hypot(p.x - cp.x, p.z - cp.z) < 9) ? 1 : 0; shade = shade < 0 ? under : shade + (under - shade) * .03;      // 숲 그늘에서는 눈이 익는다
  beam(.015 * Math.max(0, shade) * ss(.10, .30, S.sun.y)); shadows(); renderer.toneMappingExposure = (1 + .45 * shade * (1 - n)) * (1.02 + .55 * n + .85 * S.low * (1 - n) + .35 * S.dusk) * (1 - .14 * sn * (1 - n)) * (1 - .12 * U.uFest.value); bloom.strength = .18 * S.lamp + .22 * U.uFest.value; bloom.enabled = bloom.strength > .003; mist.direct = !bloom.enabled; mist.needsSwap = bloom.enabled; envLight(hour, (.46 + .85 * n + (.7 * S.low + .62 * W.cloud * (1 - W.bow)) * (1 - n)) * weather.air, S.low > .02 ? .1 : .25); fill.intensity = .20 * S.power + .55 * S.dusk + .42 * n * (1 - .8 * U.uFest.value); fill.color.setRGB(1 - .4 * S.dusk, 1 - .35 * S.dusk, 1 - .08 * S.dusk); if (n > .3) fill.color.lerp(NIGHT, n); showTime(hour, phase(hour) + ' · ' + season);
}
size(); let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt; if (playing) hour = (hour + dt * (slow || hour > 4.6 && hour < 8.6 ? .14 : .20)) % 24; if (hour > 9.6) slow = 0; apply(dt); step(dt); px.tick(dt); requestAnimationFrame(frame);
}
// 해가 진 뒤에는 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function paint() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; snapH = -9; } comp.render(); }
function step(dt, draw = true) {
  const bird = hero?.on; if (bird) { hero.update(dt); U.uVeil.value = hero.veil; grain(); }
  if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(30, d * .25)); const g = floor(camera.position.x, -camera.position.z) + 1.3; if (fly.u < .9 && camera.position.y < g) camera.position.y = g; if (fly.u >= 1) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } }
  if (walk) {
    walk.d += dt * 1.5; if (walk.d >= LEN - .1) { walk.d = 0; eye = -999; aim.set(0, 0, 0); cutTo(() => {}); }
    const u = walk.d / LEN; curve.getPointAt(u, v); const f = tread(walk.d); eye = eye < -900 ? f : eye + (f - eye) * (1 - Math.exp(-dt * 6)); camera.position.set(v.x, eye + 1.62 + Math.sin(walk.d * 4.2) * .016, v.z); curve.getPointAt(Math.min(1, u + 7 / LEN), want); want.y = tread(Math.min(LEN, walk.d + 7)) + 1.5; want.sub(camera.position); const l = Math.hypot(want.x, want.z); want.y = Math.max(-.12 * l, Math.min(.30 * l, want.y)); want.normalize(); if (u > .985) want.copy(aim); aim.lengthSq() ? aim.lerp(want, 1 - Math.exp(-dt * 1.5)).normalize() : aim.copy(want); ctl.target.copy(camera.position).addScaledVector(aim, 8); camera.lookAt(ctl.target);
  } else if (tea) {
    tea.t = (tea.t + dt) % TOTAL; const r = brew.step(tea.t, tall()), [n, , txt] = STEPS[r.s]; const h = `${r.s + 1}. ${n}. ${txt}`; if (note.textContent !== h) { note.textContent = h; } camera.position.copy(r.cam); ctl.target.copy(r.aim); camera.lookAt(r.aim);
  } else if (!bird) {
    const arc = VIEWS[view][3]; let d = ctl.getAzimuthalAngle() - base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > arc * Math.PI / 180) dir = 1; if (d < -arc * Math.PI / 180) dir = -1; ctl.autoRotateSpeed = dir * .22; ctl.maxPolarAngle = 1.95; const ar = ctl.autoRotate; if (fly) ctl.autoRotate = false; ctl.enabled = !fly; keys.move(dt); ctl.update(); ctl.autoRotate = ar;
  }
  const cp = camera.position; keep.copy(cp); if (!bird && !fly && !walk && !tea && !keys.free && !q.has('cam')) {      // 건물이나 나무, 땅에 걸리면 바라볼 곳 쪽으로 다가선다
    const lift = view === '새순 가까이' ? .02 : 1.2, g = floor(cp.x, -cp.z) + lift; if (view !== '새순 가까이' && cp.y < g) cp.y = g; const far = ctl.target.distanceTo(cp); let ok = 1; for (let s = 0; s <= 5; s += .25) { ok = Math.max(.4, 1 - s / far); v.lerpVectors(ctl.target, cp, ok); if (!blocked(v)) break; if (s === 5) ok = 1; } reach += (ok - reach) * (ok < reach ? .5 : .06); if (Math.abs(reach - 1) > 1e-3) cp.lerpVectors(ctl.target, cp.clone(), reach);
  }
  if (!bird) { const g = cp.y - floor(cp.x, -cp.z), nr = tea || view === '새순 가까이' && !keys.free && !walk ? .03 : Math.min(3, Math.max(.22, g * .06)); if (Math.abs(nr / camera.near - 1) > .08) { camera.near = nr; camera.updateProjectionMatrix(); } } camera.updateMatrixWorld();
  people(dt, U.uT.value, (1 - S.night) * ss(5.5, 8, hour) * (season === '겨울' ? .5 : 1) + (festOn ? .8 * S.night : 0), S.night < .3 && hour > 7 && hour < 17.6 && season !== '겨울' && season !== '가을', season === '겨울', cp, bird ? .8 : walk ? 5 : view === '삼나무 길' ? 10 : view === '차밭전망대' ? 13 : 7, !!walk, bird ? hero.pos : null); fly2(U.uT.value, S.night < .4); rows.update(cp, false); leaf.update(camera, U.uFresh.value, U.uSea.value.z, false); wood.update(camera, false); if (draw) paint(); cp.copy(keep);
}
setSeason(season); go(VIEWS[q.get('v')] ? q.get('v') : '차밭 전경', true); if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(P(c[0], c[1], c[2])); ctl.target.copy(P(c[3], c[4], c[5])); ctl.autoRotate = false; ctl.minDistance = .1; ctl.maxDistance = 9e4; note.textContent = ''; } if (q.get('spin') === '0') { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }
if (q.get('w')) { const n = q.get('w'); if (shows[n]) { shows[n].onclick(); $('#cut').style.opacity = 0; if (q.has('d')) { walk && (walk.d = +q.get('d')); tea && (tea.t = +q.get('d')); } if (q.has('t')) hour = +q.get('t'); } }
U.uT.value = 3; apply(); rows.update(camera.position, true); leaf.update(camera, U.uFresh.value, U.uSea.value.z, true); wood.update(camera, true); step(.001, false); const { rest } = await warm(renderer, scene, camera, comp, { draw: paint, more: [() => { const o = [mist.enabled, mist.direct, mist.needsSwap, bloom.enabled]; mist.enabled = mist.direct = true; mist.needsSwap = bloom.enabled = false; comp.render(); [mist.enabled, mist.direct, mist.needsSwap, bloom.enabled] = o; }] }); step(.001); renderer.getContext().finish(); ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__page = { hero, weather, style, THREE, D, ROWS, height, floor, way, curve, people, U, S, renderer, scene, camera, ctl, get px() { return px.ratio; }, step, apply, VIEWS, LEN, ROUTE, wood, rows, leaf, mist, comp, set hour(h) { hour = h; } };
