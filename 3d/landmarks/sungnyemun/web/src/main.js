import * as THREE from 'three';
import { S, setHour, phase } from './day.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character, giveWay } from '../../../../shared/character.js';
import { Cat } from '../../../../shared/hero.js';
import { U, HEAD, V3, night, RINGF } from './look.js';
import { loadGate } from './gate.js';
import { inUpper, inLower, ROOM, RIN, ROCC } from './room.js';
import { SILL, walls, tiles, chunks, rounds, shut, ban, climb, AREA } from './solid.js';
import { deck, gateSolid, walker } from './walk.js';
import { ground, markings, GY, PLAZA, inPoly, onRoad, roads } from './ground.js';
import { buildings, blocks, tower } from './city.js';
import { VIEWS, INSIDE } from './views.js';
import { trees, lamps, props, BENCH } from './town.js';
import { Market } from './market.js';
import { Traffic, stops, signal } from './traffic.js';
import { Guards, Walkers } from './people.js';

skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 10초 가까이 멈춘다
// x는 앞에서 보아 오른쪽(남동), z는 앞(남서). 석축 한가운데가 원점이고 광장 바닥이 0m
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .25, 30000), parts = [];
const skyMat = skyMaterial(U, HEAD, { clouds: ['.50', '.80'], moon: '.45,.40,.80' }), sky = skyMesh(skyMat, 1000); scene.add(sky); const envLight = skyLight(renderer, scene, sky);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .05; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.45, .5, .6); scene.add(moon); let shadowH = -9, shadowR = 0, shadowT = 0; const shadowC = V3(1e9, 0, 0);

ground(scene); markings(scene, stops.map(s => [s.id, s.s])); tower(scene); const town = buildings(scene), lights = lamps(scene), forest = trees(scene, sun), things = props(scene), market = new Market(scene), traffic = new Traffic(scene, sun, night), walkers = new Walkers(scene, market.people, BENCH);

// ── 눈송이: 카메라 둘레의 상자 안에서 내린다
const flakes = (() => { const n = 5200, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: 'uniform float uT,uSnow,uPx; varying float vA; void main(){ vec3 b=vec3(46.,26.,46.), q=position*b; q.y-=uT*(1.1+.8*position.x); q.xz+=vec2(sin(uT*.8+position.y*40.),cos(uT*.7+position.x*40.))*.5+vec2(uT*.35,uT*.1); vec3 c=cameraPosition-b*.5; q=mod(q-c,b)+c; vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; vA=uSnow*smoothstep(.6,2.,d)*smoothstep(24.,12.,d)*step(.02,uSnow); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*(.018+.022*position.z)/max(d,.1),1.2,9.); }', fragmentShader: 'uniform vec3 uHor; uniform float uLamp; varying float vA; void main(){ float a=smoothstep(.5,.15,length(gl_PointCoord-.5))*vA*.85; if(a<.01) discard; gl_FragColor=vec4(uHor*1.1+vec3(.16)+vec3(.35,.25,.14)*uLamp,a); }' })); m.frustumCulled = false; m.renderOrder = 1100; scene.add(m); return m; })();

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .9), ctl = orbit(camera, renderer, { rotateSpeed: .5 });
const style = new Style({ comp, camera }); let hero;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : tall ? 62 : INSIDE[view] ?? 38, after: (w, h, r) => { flakes.material.uniforms.uPx.value = h * r * 1.4; }, draw: () => draw() });
let fly = null, view = '전체', base = 0, dir = -1;
function go(n, instant) {
  hero?.leave(); const [p, t] = VIEWS[n], cut = !instant && (INSIDE[n] || INSIDE[view] || (n === '시장 입구') !== (view === '시장 입구') || inUpper(camera.position) || inLower(camera.position)); view = n; keys.stop(); if (byView) setDoor(!!INSIDE[n]); if (cut) return cutTo(() => { size(); place(p, t); leaf = leafTo; fly.end(); fly = null; }); place(p, t, instant);
}
function place(p, t, instant = true) {
  const [, , a, b, lim, mid] = VIEWS[view]; fly = flight(camera, ctl.target, V3(...p), V3(...t), instant); if (instant) { camera.position.set(...p); ctl.target.set(...t); } ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; ctl.minDistance = .5; ctl.maxDistance = 4000;
  fly.end = () => { base = mid ?? Math.atan2(p[0] - t[0], p[2] - t[2]); ctl.minDistance = a; ctl.maxDistance = b; if (lim) { ctl.minAzimuthAngle = base - lim; ctl.maxAzimuthAngle = base + lim; } }; markView(view);
}
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
let auto = true; const spin = toggle('#views', '자동 회전', true, () => auto = !auto);
const swap = btn('#opts', '파수 교대', () => { go('파수꾼'); guards.start(); swap.setAttribute('aria-pressed', true); }, '', '교대조가 홍예를 지나 나와 자리를 바꿉니다'); swap.setAttribute('aria-pressed', false);
// 위층 판문. 안쪽 시점에 들어가면 저절로 열리고 나오면 닫힌다. 단추를 누르면 그대로 둔다
let leaf = 0, leafTo = 0, leafWas = -1, byView = true; const setDoor = v => { leafTo = +v; doorBtn.setAttribute('aria-pressed', v); }, doorBtn = btn('#opts', '판문', () => { byView = false; setDoor(!leafTo); }, '', '문루 위층의 널문을 여닫습니다'); doorBtn.setAttribute('aria-pressed', false);
let snow = q.get('snow') === '1'; const winter = () => forest.setSeason(snow ? '겨울' : '여름'); toggle('#opts', '눈', snow, () => { snow = !snow; winter(); return snow; }); if (snow) winter();
// 밤 조명. 자동은 초저녁 노을빛, 밤 금빛, 자정 뒤 달빛으로 바뀐다
const COL = { 금빛: [1, .60, .24], 노을빛: [1, .42, .16], 한지빛: [1, .80, .55], 달빛: [.46, .62, 1], 청사초롱: [1, .20, .16], 비취빛: [.24, .95, .58] }; let color = null; const tw = U.uTw.value, want = V3(...COL.금빛);
colorChips(COL, n => { color = n; markColor(n); if (n && S.lamp < .5) hour = 20.5; }); markColor(color);
let hour = q.has('t') ? +q.get('t') : 14.6, playing; timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; }, onHour: h => { hour = h; } });

// 화면에서 두 픽셀이 안 되는 조각은 그리지 않는다
function sortParts() { const e = camera.position, d = e.distanceTo(GATE), up = leaf > .01 || inUpper(e); if (byView && !leafTo && inUpper(e)) setDoor(true);
  if (Math.abs(leafTo - leaf) > .001) { leaf += Math.max(-dtNow * .9, Math.min(dtNow * .9, leafTo - leaf)); } if (leaf !== leafWas) { const k = leaf * leaf * (3 - 2 * leaf); gate.door(k); shut(hero.solid, leaf); U.uDoor.value = k; leafWas = leaf; renderer.shadowMap.needsUpdate = true; }
  const ppu = innerHeight * px.ratio / 2 / Math.tan(camera.fov * Math.PI / 360); for (const { im, c, R, r } of parts) { const d = Math.max(1, camera.position.distanceTo(c) - R); im.renderOrder = Math.min(690, Math.round(d)); im.visible = r * ppu / d > 1.4; }
  for (const p of gate.inner[2]) p.im.visible &&= up; for (const p of gate.inner[1]) p.im.visible &&= p.id === 'In1Bracket' && inUpper(e) ? false : e.y > 5.5 && d < 110 || e.y > 14; const nr = inUpper(e) || inLower(e) ? .1 : .25; if (!hero.on && camera.near !== nr) { camera.near = nr; camera.updateProjectionMatrix(); } }
const GREY = V3(), GATE = V3(0, 12, 0); let dtNow = 0;
function apply(dt) {
  dtNow = dt; sortParts(); setHour(hour); if (forest.update(dt, camera)) renderer.shadowMap.needsUpdate = true; town.update(camera); things.update(camera); lights.update(camera); U.uSnow.value += ((snow ? 1 : 0) - U.uSnow.value) * (1 - Math.exp(-dt * .9)); const n = S.night, w = U.uSnow.value;
  if (w > .01) { const l = (S.hor.x + S.hor.y + S.hor.z) / 3; GREY.set(l * .97, l, l * 1.05); S.hor.lerp(GREY, w * .75); S.zen.lerp(GREY.multiplyScalar(.82), w * .72); S.glow.multiplyScalar(1 - w * .6); S.power *= 1 - w * .62; } flakes.visible = w > .02; follow(U, S, sun); forest.snow = w; lights.lamp = things.lamp = U.uLamp.value; town.lamp = U.uLamp.value * .55;      // 문이 돋보이게 건물의 불빛을 낮춘다
  market.update(camera, U.uLamp.value);
  // 그림자 범위를 보고 있는 곳에 맞춘다
  const dist = camera.position.distanceTo(ctl.target), Rr = Math.min(300, Math.max(34, dist * .92)); if (Math.abs(Rr - shadowR) > shadowR * .18 || shadowC.distanceTo(ctl.target) > Rr * .15) { shadowR = Rr; shadowC.copy(ctl.target); const c = sun.shadow.camera; c.left = c.bottom = -Rr; c.right = c.top = Rr; c.near = 20; c.far = 1500; c.updateProjectionMatrix(); sun.shadow.bias = -.00015 - Rr * 1.2e-6; renderer.shadowMap.needsUpdate = true; }
  sun.target.position.copy(shadowC); sun.intensity = S.power * .98; if (Math.abs(hour - shadowH) > .03) { renderer.shadowMap.needsUpdate = true; shadowH = hour; } if (renderer.shadowMap.needsUpdate) sun.position.copy(S.sun).multiplyScalar(700).add(shadowC);
  moon.intensity = .30 * n; U.uIn.value += ((inUpper(camera.position) ? 1 : inLower(camera.position) ? .45 : 0) - U.uIn.value) * (1 - Math.exp(-dt * 3)); renderer.toneMappingExposure = (.92 + n * .20) * (1 + U.uIn.value * (1.5 - n * .8) * (Math.abs(camera.position.x) > 9.6 ? .35 : 1)); bloom.strength = .05 + .17 * S.lamp; envLight(hour + Math.round(w * 4), .92);
  want.set(...COL[color ?? (hour > 12 && hour < 19 ? '노을빛' : hour < 5 && hour > .5 ? '달빛' : '금빛')]); tw.lerp(want, 1 - Math.exp(-dt * 2)); showTime(hour, phase(hour) + (snow ? ' · 눈' : ''));
}
size(); let last = 0, drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
// 카메라가 들어가지 못하는 곳: 석축(홍예는 지나갈 수 있다), 문루, 지붕, 성벽과 비탈, 건물
const EAST = [[13.95, 6.3], [17.3, 6.3], [50.6, 43.2]], wallD = (x, z, P) => { let b = 9e9; for (let i = 1; i < P.length; i++) { const [a, c] = P[i - 1], [d, e] = P[i], u = d - a, v = e - c, t = Math.max(0, Math.min(1, ((x - a) * u + (z - c) * v) / (u * u + v * v))); b = Math.min(b, Math.hypot(x - a - t * u, z - c - t * v)); } return b; }, WEST = [[-13.95, 6.3], [-17.3, 6.3], [-22.8, 15.2], [-25.3, 17.3]];
const MOUND = [[[50.6, -43.2], [55.9, -36.9], [55.5, -31.7], [50.5, -24.8], [27.8, 6], [25.3, 6.2], [14, 6.2], [14, -6.3], [17.3, -6.3]], [[-25.3, -17.3], [-29.6, -16.4], [-29.8, -9], [-29.2, 2.7], [-28, 6.2], [-14, 6.2], [-14, -6.3], [-17.3, -6.3], [-22.8, -15.2]]], OFFICE = [[42,-56.5],[37.8,-65.8],[34.8,-66.3],[24.1,-68.2],[21.1,-68.7],[23,-80],[33.7,-77.7],[34.2,-79.1],[47.1,-76.3],[48.2,-78.2],[49.7,-78.2],[52.3,-57.3]];
const solid = p => { const x = Math.abs(p.x), z = Math.abs(p.z), y = p.y, m = .35, g = gateSolid(p); if (g !== null) return g;
  for (const [X, Z, a, b] of [[15.6, 8.4, 11.0, 13.6], [15.1, 7.7, 15.2, 19.8]]) { const k = Math.min(X - x, Z - z); if (k > -m && y > a - .2 && y < a + 1.4 + Math.max(0, k) * .62 && y < b + .8) return true; }
  if (y < 10.6 && (wallD(p.x, p.z, EAST) < .5 + m || wallD(p.x, p.z, WEST) < .5 + m)) return true; if (y < 8.6 && MOUND.some(M => inPoly(M, p.x, -p.z))) return true; if (y < 4 && inPoly(OFFICE, p.x, -p.z)) return true;
  if (y < 4 && (things.hit(p.x, y, p.z, .3) || market.hit(p.x, y, p.z)) || y < 12 && forest.hit(p) || y < 5 && traffic.fleet.hit(p)) return true;
  if (Math.hypot(p.x, p.z) > 60) for (const b of blocks) if (y < b.g + b.h + 1.6 && Math.abs(b.c[0] - p.x) < 130 && Math.abs(b.c[1] + p.z) < 130 && inPoly(b.P, p.x, -p.z)) return true; return false; };
const floor = (x, z) => (inPoly(PLAZA, x, -z) ? 0 : GY(x, z)), steps = walker({ camera, ctl, out: floor }), keys = moveKeys({ camera, ctl, ground: steps.ground, solid, box: [-430, 430, -430, 430, 330], walk: 3, max: 90, reach: 90, can: () => !fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
// 고양이 모드. 부딪힐 것과 다닐 곳은 solid.js에 있다. 멀리서 켜면 어두운 홍예 안에서 시작하지 않는다(off). 밤에는 문을 비추는 등줄의 빛이, 문루 안에서는 창으로 드는 빛과 등이 몸에 비친다
const furry = (o, p) => night(o, { ...p, pars: RINGF + ROOM + (p.pars ?? ''), emit: (p.emit ?? '') + 'vec3 nn=normalize(vN0)*(gl_FrontFacing?1.:-1.); totalEmissiveRadiance+=diffuseColor.rgb*uTw*(upl(vW,nn)*1.6+.10)*uLamp;' + RIN, occ: (p.occ ?? '') + ROCC });
let sill; const FRONT = { at: [3, .1, 52], yaw: 1.63, op: -.45 };      // 멀리서 켜면 앞마당 뒤쪽에서 문과 문루를 올려다본다
hero = new Character({ Hero: Cat, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: furry, comp, dim: () => inUpper(hero.pos) && leaf < .5, solid: { meshes: () => walls, roofs: () => tiles, chunks: () => chunks({ props: things, lamps: lights, doors: gate.doors }), cell: 8, area: AREA, ground: floor, round: rounds({ forest, walkers, guards: () => guards }) }, climb, vault: 1,
  home: was => was.position.y > 15 && was.position.length() > 50 ? FRONT : null, start: () => FRONT, limit: [AREA[0] + 1, AREA[1] - 1, AREA[2] + 1, AREA[3] - 1], ban, off: (x, y, z) => y < 3 && Math.abs(x) < 3 && Math.abs(z) < 7 && camera.position.length() > 16, fall: -6, onStart: () => { if (fly) { fly.end(); fly = null; } keys.stop(); sill.visible = true; }, onStop: () => { sill.visible = false; } });
let idle = 0;
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shadowH = -9; } comp.render(); }      // 해가 진 뒤에는 나무와 판문이 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function frame(now) {
  const real = Math.min(.5, (now - last) / 1000 || .016), dt = Math.min(.05, real); last = now; U.uT.value += dt; if (playing) hour = (hour + dt * .22) % 24;
  U.uClear.value = +!(keys.free || hero.on); giveWay(walkers.P.list, hero.on ? hero.pos : null, 1.3, dt); guards.cat = hero.on ? hero.pos : null; traffic.update(dt, hour, camera); walkers.update(dt, hour, camera); const busy = guards.update(dt);
  if (busy && S.power > .1 && (shadowT = (shadowT + 1) % 3) === 0) renderer.shadowMap.needsUpdate = true; if (!busy && (idle += dt) > 110) { idle = 0; guards.start(); swap.setAttribute('aria-pressed', true); }      // 가끔 저절로 교대한다
  apply(dt); if (fly) { /* 느린 컴퓨터에서도 제시간에 끝나게 실제 시간으로 옮긴다 */ glide(fly, real, 2.6, camera, ctl.target, d => Math.min(26, d * .22)); if (fly.u >= 1) { fly.end(); fly = null; } }
  // 위층 깊숙이 있으면 거리의 사람은 보이지 않는다
  if (inUpper(camera.position) && Math.abs(camera.position.z) < 2 && Math.abs(camera.position.x) < 9.8) for (const o of [walkers.P, walkers.M, walkers.A]) o.root && (o.root.visible = false); else if (walkers.P.root) walkers.P.root.visible = true;
  if (hero.on) { hero.update(dt); draw(); px.tick(dt); requestAnimationFrame(frame); return; }
  // 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
  const p = camera.position, high = view === '남산 쪽' ? 24 : view === '전체' ? 13.5 : 0; ctl.maxPolarAngle = polarAbove(camera, ctl.target, (deck(p.x, p.z, p.y - .8) ?? floor(p.x, p.z)) + (high || .8));
  // 땅에 선 시점은 좌우로 오가고, 높은 시점은 한 바퀴 돈다
  const lim = VIEWS[view][4]; ctl.autoRotate = auto && !fly && !drag; if (lim) { let a = ctl.getAzimuthalAngle() - base; a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > lim * .7) dir = 1; if (a < -lim * .7) dir = -1; } else dir = -1; ctl.autoRotateSpeed = dir * (lim ? .32 : .5); ctl.enabled = !fly; if (!fly) { steps.move(dt, keys); ctl.update(); } else camera.lookAt(ctl.target);
  draw(); px.tick(dt); requestAnimationFrame(frame);
}
const gate = await loadGate(scene, parts), guards = new Guards(scene, gate.man); guards.done = () => { idle = 0; swap.setAttribute('aria-pressed', false); }; sill = new THREE.InstancedMesh(SILL, gate.stone, 1); sill.setMatrixAt(0, new THREE.Matrix4()); sill.receiveShadow = true; sill.visible = false; scene.add(sill); for (let i = 0; i < 1040; i++) traffic.update(.05, hour);
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); camera.position.set(...VIEWS[view][0]); ctl.target.set(...VIEWS[view][1]); fly.end(); fly = null; ctl.update(); camera.updateMatrixWorld(); traffic.update(.01, hour, camera); walkers.update(.01, hour, camera); size(); U.uSnow.value = +snow; apply(10); const { rest } = await warm(renderer, scene, camera, comp, { draw }); draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { giveWay, hero, style, THREE, renderer, scene, camera, comp, ctl, sun, U, px, S, walkers, guards, walls, gate, forest, things, go, keys, get leaf() { return leaf; }, set hour(h) { hour = h; } };
if (import.meta.env.VITE_TEST) window.__pg = { scene, onRoad, roads, inPoly, blocks, walkers, signal, town, forest, lights, things, market, parts, px, solid, flakes, sun, camera, ctl, guards, traffic, renderer, stopSpin: () => { auto = false; }, step: n => { for (let i = 0; i < n; i++) { traffic.update(.05, hour, camera); walkers.update(.05, hour, camera); guards.update(.05); } } };
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
