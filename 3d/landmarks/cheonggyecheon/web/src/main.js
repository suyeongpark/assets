import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U, HEAD, fur } from './look.js';
import { D, P, ST, L, at, HN, HS, FN, FS, EN, ES, TN, TS, PATH, WATER, lowY, stairY, streetY, inCanyon, inPlaza, onDeck, gap, BR, FAR, DECKS } from './geo.js';
import { loadStream } from './stream.js';
import { Water } from './water.js';
import { Falls } from './falls.js';
import { Grass } from './grass.js';
import { buildCity, light } from './city.js';
import { Life } from './life.js';
import { makeWeather } from './weather.js';
import { makeRenderer, orbit, makeComposer, cleanPass, fitWindow, skyLight, flight, glide, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { glow, setGlow } from '../../../../shared/glow.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Cat } from '../../../../shared/hero/index.js';
import { climb, AREA, RIM, CELL, steps, chunks, ban, paths, rounds } from './solid.js';

skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 9000);
const sky = skyMesh(skyMaterial(U, HEAD, { moon: '.55,.50,-.42' }), 3); scene.add(sky); 
// 간접광용 하늘은 파란 기운을 덜고, 지평선 아래는 건물과 길에서 되비친 빛으로 채운다
const envMat = sky.material.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'float gy=dot(c,vec3(.3,.55,.15)); c=mix(vec3(gy),c,.42); if(d.y<.12) c=mix(c,vec3(gy)*vec3(.78,.74,.68),smoothstep(.12,-.2,d.y)); gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.55, .5, -.42); scene.add(moon);

const stream = await loadStream(scene), falls = new Falls(scene), grass = new Grass(scene), city = buildCity(scene, sun), life = new Life(scene, city, sun);
// 산책로의 낮은 등과 다리 난간의 등
const lows = [];
{ const G = glow(D.lamps.length, { uniforms: U, head: HEAD, min: '1.5', max: '46.' }); D.lamps.forEach(([s, o], i) => { const [x, z] = P(s, o * ((o > 0 ? at(FN, s) : at(FS, s)) - .12)); lows.push([x, at(PATH, s) + .60, z, .5]); setGlow(G, i, x, at(PATH, s) + .60, z, 1, .74, .42, 0, .34); }); scene.add(G); }
const water = new Water(scene, [city.S.root, city.O.root, life.up.root, life.cars.root, life.A.root, stream.groups.Far, stream.groups.Plaza, ...stream.bed, ...falls.mist].filter(Boolean));

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .5, .9); comp.insertPass(cleanPass(), 1); const ctl = orbit(camera, renderer, { minDistance: .4, maxDistance: 900, rotateSpeed: .45, autoRotate: false });
const style = new Style({ comp, camera }); let hero;
let baseFov = 50, turn = 0; const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : (VIEWS[view]?.f ?? 50) + (tall ? 14 : 0), lift: .34, after: (w, h, r) => { water.size(w * r * .75, h * r * .75); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); turn = 2; }, draw: () => draw(0) });
// 시점: 카메라와 바라볼 곳을 [s, t, 높이]나 {x, y, h}로 적는다. sway: 자동 회전 때 좌우로 오가는 각도, r: 그림자를 만드는 반경
const V = (s, t, h) => { const [x, z] = P(s, t); return new THREE.Vector3(x, h, z); }, W = (x, y, h) => new THREE.Vector3(x, h, -y), low = (s, h) => at(PATH, s) + h;
const VIEWS = {
  '청계광장': { p: V(10.5, -5.2, 4.6), t: W(26, 5.0, .6), sway: .08, r: 95, f: 58 }, '폭포': { p: V(27, .6, low(27, 1.55)), t: V(2, .9, -2.0), sway: .05, r: 60, f: 52 }, '산책로': { p: V(168, -10.2, low(166, 1.65)), t: V(120, -4.0, low(130, 1.0)), sway: .04, r: 75, f: 56 },
  '징검다리': { p: V(106.5, 4.6, low(104, 1.25)), t: V(96, -1.6, low(98, -.55)), sway: .08, r: 45, f: 54 }, '광통교': { p: V(243.5, 1.2, low(243, 1.7)), t: V(212, 2.2, -2.1), sway: .05, r: 60, f: 52 }, '반차도 벽화': { p: V(570, 8.9, low(570, 1.62)), t: V(580, 11.35, low(578, 1.45)), sway: .03, r: 60, f: 58 },
  '등불': { p: V(141, 6.6, low(141, 1.8)), t: V(100, -1.2, low(100, .9)), sway: .05, r: 60, f: 56, fes: 1 }, '거리 위': { p: V(343.0, -5.6, 2.1), t: V(300, .5, -1.7), sway: .06, r: 90, f: 60 }, '하늘에서': { p: W(-150, -26, 158), t: W(210, -14, 0), sway: .10, r: 420, f: 48 }
};
let view = '청계광장', fly = null, auto = true, T = 0, shH = -9; const shC = new THREE.Vector3(1e9, 0, 0);
const under = p => p.y < -.4 && inCanyon(...ST(p.x, p.z)); let hour = q.has('t') ? +q.get('t') : 15.4, fes = q.get('m') === '1', nightWish = 0;
function go(n, instant) {
  hero?.leave(); const v = VIEWS[n]; const start = () => { view = n; keys.stop(); size(); const p1 = v.p.clone(), t1 = v.t.clone(); if (innerWidth < innerHeight && v.r > 80) p1.sub(t1).multiplyScalar(1.12).add(t1); fly = flight(camera, ctl.target, p1, t1, false); if (cut) { camera.position.copy(p1); ctl.target.copy(t1); fly = null; } };
  // 물길 안과 밖을 오갈 때는 벽을 뚫지 않게 화면을 바꾼다
  const cut = instant || under(camera.position) || v.p.y < -.4 || camera.position.distanceTo(v.p) > 700; if (v.fes && !instant) { setFes(true); if (S.lamp < .5) hour = 20.4; } instant ? start() : cut ? cutTo(start) : start(); markView(n);
}
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n; const spin = toggle('#views', '자동 회전', true, () => auto = !auto);
// 볼거리: 등불 축제, 물빛 조명. 철은 나무와 풀의 빛깔을 바꾼다
const fb = btn('#shows', '등불 축제', () => { setFes(!fes); if (fes && S.lamp < .5) hour = 20.4; }); function setFes(v) { fes = v; stream.fes.visible = v; fb.setAttribute('aria-pressed', v); renderer.shadowMap.needsUpdate = true; } setFes(fes);
const wb = btn('#shows', '폭포와 분수', () => { falls.root.visible = !falls.root.visible; wb.setAttribute('aria-pressed', falls.root.visible); }); wb.setAttribute('aria-pressed', true);
const SEAS = { 봄: 0, 여름: 0, 가을: 1 }; let season = q.get('s') in SEAS ? q.get('s') : '여름', seaT = SEAS[season]; 
// 날씨. 겨울 단추가 없으므로 눈이 오면 날씨 모듈이 나무를 지금 계절(leaf)에서 겨울로 옮긴다. 물길 안에서는 하늘이 좁아 무지개가 보이지 않으므로 광장으로 올라온다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, dome: [sky.geometry, envMat], lamps: () => [...light.heads.map(h => [h.x, h.y, h.z, 1]), ...lows], trees: () => [city.trees], leaf: season, day: { get: () => hour, set: h => { hour = h; }, elevation }, mirror: () => water,
  picked: k => { if (k === 'rainbow' && !hero.on && under(camera.position)) go('청계광장', true); }, look: () => { if (hero.on || fly || under(camera.position)) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; },
  bow: () => { go('거리 위', true); return { eye: [434.6, 7, 38.5], to: [376.6, 12, 22.9], hour: 7.1 }; } });      // 무지개는 아침에 물길을 거슬러 보는 서쪽 하늘에 선다
const pickS = n => { season = weather.leaf = n; weather.leafed.delete(city.trees); if (weather.v.cover < .1) city.trees.setSeason(n); mark('#season button', b => b.textContent === n); renderer.shadowMap.needsUpdate = true; }; for (const n in SEAS) btn('#season', n, () => pickS(n)); pickS(season); grass.uSea.value = seaT;
const COL = { 파랑: [.05, .34, 1], 보라: [.52, .16, 1], 초록: [.06, .95, .45], 노랑: [1, .58, .12], 하양: [.95, .92, .85] }, AUTO = [COL.파랑, [.10, .65, .95], COL.보라, [.95, .25, .55]]; let color = COL[q.get('c')] ? q.get('c') : null; const want = new THREE.Vector3(); colorChips(COL, n => { color = n; markColor(n); if (n && S.lamp < .5) hour = 20.5; }, { auto: '자동', autoTitle: '빛깔이 천천히 바뀐다' }); markColor(color);
let playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } });

function apply(dt) {
  setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night; sun.intensity = S.power * 1.0; moon.intensity = .20 * n * weather.through; U.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(S.power); U.uSkyC.value.copy(S.zen).multiplyScalar(.6).addScaledVector(S.hor, .55).addScaledVector(U.uSunC.value, .05 * Math.max(0, S.sun.y));
  renderer.toneMappingExposure = 1.02 + .26 * n; bloom.strength = .04 + .20 * S.lamp; envLight(hour, (.92 + .85 * S.lamp) * weather.air); light.uLmK.value = S.lamp; life.low.keep = life.up.keep = hero.on ? .92 : keys.free ? 1.3 : 4.2; for (const m of [city.S, city.O, city.park, life.cars]) m.lamp = S.lamp; city.B.lamp = S.lamp * .72;
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const r = hero.on ? 45 : VIEWS[view].r, c = shC.w ??= new THREE.Vector3(); c.copy(ctl.target); if (keys.free || hero.on) c.copy(camera.position); else c.lerp(camera.position, .35); if (S.power > .02 && (Math.abs(hour - shH) > .055 || Math.hypot(c.x - shC.x, c.z - shC.z) > r * .25 || sun.shadow.camera.right !== r)) { shC.set(c.x, 0, c.z); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 1500 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = Math.max(.02, r * .0006); sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(700).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  const e = dt > 1 ? 1 : 1 - Math.exp(-dt * 2.2), k = (T / 9) % 4, i = Math.floor(k), a = AUTO[i], b = AUTO[(i + 1) % 4], f = Math.max(0, (k - i - .6) / .4); color ? want.set(...COL[color]) : want.set(...a.map((v, j) => v + (b[j] - v) * f)); U.uTw.value.lerp(want, e); U.uFes.value += ((fes ? 1 : 0) - U.uFes.value) * e; grass.uSea.value += (SEAS[season] - grass.uSea.value) * e;
  showTime(hour, phase(hour));
}
// ── 걸어 다니기. 바닥 높이는 지금 있는 높이로 거리와 산책로를 가른다
const EYE = 1.62; let lastLow = -4.2;
function floor(x, z) {      // 그 자리의 바닥. 물 위는 null
  const y = camera.position.y - EYE, [s, t] = ST(x, z); if (!inCanyon(s, t) || onDeck(s) && y > -1.6) return streetY(x, z); return lowY(s, t, y);
}
const ground = (x, z) => { const f = floor(x, z); return f === null ? camera.position.y < 1.2 ? at(WATER, ST(x, z)[0]) + EYE : at(WATER, ST(x, z)[0]) + 1.2 : f + EYE; };
const railed = (s, t, sd) => !gap(s, sd) && s > 0;
function solid(p) {
  const { x, y, z } = p, [s, t] = ST(x, z), h = y - EYE; if (y > 160) return false; if (!inCanyon(s, t)) { if (city.hit(x, y, z, .35)) return true; if (Math.hypot(x + 8, z + 9) < 4.3 && y < 2.4) return true; const [a, b, c, d] = D.plaza.pool; if (x > a - .5 && x < b && -z > c - .5 && -z < d + .5 && y < 2.2) return true; return city.trees.hit(p) || life.cars.hit(p); }
  const sd = t > 0 ? 1 : -1, H = sd > 0 ? at(HN, s) : at(HS, s), F = sd > 0 ? at(FN, s) : s > D.ramp[1] + .9 && s < D.ramp[1] + 3 ? at(FS, D.ramp[1] + 3) + .16 : at(FS, s), a = Math.abs(t);
  // 거리 높이에서는 난간이 막는다. 난간 위로 떠오르면 넘어갈 수 있다
  if (y > -.4 && y < 1.75) { if (onDeck(s)) return false; if (s < .3) return !(t > 8.3 && t < 11.95) && y < 1.75; const st = D.steps.find(q => q[0] === sd && a > F - 1.6 && stairY(q, s) !== null); if (st) return a < F - 1.5; if (sd < 0 && s > D.ramp[0] - 1.6 && s < D.ramp[1] && a > F - .05) return a < F + .2; if (s < 9 && t > 8.3) return false; return a > H - .5; }
  if (y >= 1.75) return false; if (onDeck(s) && y > -1.35) return true;
  const st = D.steps.some(q => q[0] === sd && a > F - 1.5 && stairY(q, s) !== null && h > (stairY(q, s) ?? 0) - 1.3); const rp = sd < 0 && s > D.ramp[0] - 1.6 && s < D.ramp[1] + 1; const up = s < 13 && t > 8.3; if (up) { if (t > 11.85) return true; if (s > 9.4) return false; return t < 8.55; } if (s < 5.2) return true;
  if (rp) { const on = a > F + .15; if (on) return a > H - .2 || h < lowY(s, -a, h) - .8; if (s < D.ramp[1] - 1.2 && a > F - .25) return true; } else if (a > F - .25 && !(st && a < F + 1.2)) return true;
  // 물에는 들어가지 않는다. 물 위로 조금 떠오르면(E) 건널 수 있다
  if (h < at(WATER, s) + .75 && lowY(s, t, h) === null && y < at(PATH, s) + EYE + .25) return true;
  if (s > BR.gwangtong[0] - .2 && s < BR.gwangtong[1] + .2) { if (t < .1 && t > -1.95 || t > 11.8) return true; for (const q of [3.9, 8.1]) if (Math.abs(t - q) < .5 && ((s - BR.gwangtong[0] - .55) % 1.9 < .5 || (s - BR.gwangtong[0] - .55) % 1.9 > 1.4)) return true; }
  for (const [k, tt, n] of [['gwanggyo', 7.6, 8], ['jangtong', 6.05, 5], ['samil', 6.9, 7]]) { const [b0, b1] = BR[k]; if (s > b0 && s < b1 && Math.abs(a - tt) < .7) { const e = { gwanggyo: 1.1, jangtong: .8, samil: 1.6 }[k], d = (b1 - b0 - 2 * e) / (n - 1), u = ((s - b0 - e) % d + d) % d; if (u < .7 || u > d - .7) return true; } }
  return false;
}
const keys = moveKeys({ camera, ctl, ground, solid, box: [-900, 2900, -900, 900, 420], look: [-300, 2900, -500, 600], walk: 2.6, max: 90, reach: 60, can: () => !fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
// 걷다가 바닥이 낮아지면(계단, 징검다리) 따라 내려간다. 떠올랐을 때(E)는 그대로 둔다
let foot = false; function walkDown(dt) { const y0 = camera.position.y; keys.move(dt); if (!keys.free) { foot = false; return; } const p = camera.position, f = floor(p.x, p.z); if (f === null) return; const g = p.y - f - EYE; if (p.y > y0 + .001 && g > .02 && !(foot && g < .02)) foot = false; else if (g < .05) foot = true; if (!foot || g < .002 || g > 1.4) return; const d = Math.min(g, dt * Math.max(1.6, g * 18)); p.y -= d; ctl.target.y -= d; }
// 시험용: st=s,t,산책로에서의 높이,바라볼 s,t,높이,화각
const CAM = import.meta.env.VITE_TEST && q.has('spec') ? (c => [...V(c[0], c[1], low(c[0], c[2])).toArray(), ...V(c[3], c[4], low(c[3], c[5])).toArray(), c[6]])(q.get('spec').split(',').map(Number)) : null;
function move(dt) {
  if (fly) { glide(fly, dt, 2.4, camera, ctl.target, d => Math.min(60, d * .08)); if (fly.u >= 1) fly = null; } const v = VIEWS[view];
  ctl.autoRotate = auto && !fly && !still && !keys.free; ctl.autoRotateSpeed = v.sway * 12 * Math.cos(T * .16); ctl.enabled = !fly; ctl.minDistance = v.r > 200 ? 60 : 1; if (!keys.free) { const g = ground(camera.position.x, camera.position.z), t = ctl.target; ctl.maxPolarAngle = fly ? Math.PI : Math.acos(Math.max(-.6, Math.min(.98, (Math.max(g - 1.2, at(WATER, 0) - 1) - t.y) / camera.position.distanceTo(t)))); }
  walkDown(dt); ctl.update(dt); const near = camera.position.y < 40 ? .12 : 1; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
}
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다. 석축과 난간은 타고, 다리와 조형물은 타지 않는다
// 거리 위에서 켜면 산책로에서 폭포를 바라보며 시작한다
const FALL = { at: [115.8, -4.1, -4.6], yaw: -3.06, op: -.1 };
hero = new Character({ Hero: Cat, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: fur, comp, solid: { meshes: () => steps, chunks: () => chunks(stream, city), cell: CELL, area: RIM, round: rounds(city.trees, life) }, limit: [AREA[0] + 1, AREA[1] - 1, AREA[2] + 1, AREA[3] - 1], ban, cat: { low: .7, climb, paths, fall: -9 },
  home: was => was.position.y > 3.5 ? FALL : null, start: () => FALL, onStart: () => { fly = null; keys.stop(); queueMicrotask(() => { const t = hero.tip; t.innerHTML = t.innerHTML.replace('벽 앞에서 계속 밀면 지붕까지', '석축 앞에서 계속 밀면 거리까지'); }); } });      // 안내 글은 켠 바로 뒤에 만들어진다
// ── 그리기. 물에 비친 모습은 세 장에 한 번만(turn이 2이면 이번에) 다시 그린다
const reach = stream.all.filter(o => o.parent.name !== 'x'), eyeS = () => ST(camera.position.x, camera.position.z);
function draw(dt) {
  if (city.trees.update(dt, camera)) renderer.shadowMap.needsUpdate = true; if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shH = -9; } grass.update(camera.position); const [s] = eyeS(), y = at(WATER, Math.max(0, Math.min(L, s + 6))), p = camera.position;
  if (p.y < 90 && !(turn = (turn + 1) % 3)) { const extra = []; for (const k in stream.groups) if (/^C\d$/.test(k) && Math.abs(+k[1] * 160 + 80 - s) > 250) extra.push(stream.groups[k]); const c = grass.sets.filter(b => b.m.visible && Math.hypot(b.x - p.x, b.z - p.z) > 34).map(b => b.m); city.S.fl && 0; water.render(renderer, camera, y, [...extra, ...c]); }
  comp.render();
}
let last = 0; function frame(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .28) % 24; city.S.update(dt, camera); city.O.update(camera); city.park.update(camera); city.B.update(camera); life.update(dt, hour, camera, hero.on ? hero.pos : null); stream.update(T, camera.position); if (hero.on) hero.update(dt); else move(dt); apply(dt); draw(dt); px.tick(dt); requestAnimationFrame(frame); }
go(VIEWS[q.get('v')] ? q.get('v') : '청계광장', true); if (VIEWS[view].fes && !q.has('m')) setFes(true); if (CAM) { camera.position.set(CAM[0], CAM[1], CAM[2]); ctl.target.set(CAM[3], CAM[4], CAM[5]); auto = false; if (CAM[6]) { VIEWS[view].f = CAM[6]; size(); } }
T = U.uT.value = 5; apply(9); for (let i = 0; i < 40; i++) { city.S.update(.2, camera); life.cars.update(.2, camera); } life.update(.016, hour, camera); city.B.update(camera); city.O.update(camera); stream.update(T, camera.position); const { rest } = await warm(renderer, scene, camera, comp, { draw: () => { turn = 2; draw(.016); } }); turn = 2; draw(.016); renderer.getContext().finish();
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) { Object.assign(window.__keys, { ST, P, floor, go, VIEWS }); window.__scene = window.__cg = { hero, style, weather, VIEWS, S, keys, U, go, set hour(h) { hour = h; }, scene, renderer, city, life, water, stream, falls, grass, comp, px, camera, ctl, setHour: h => hour = h }; }
