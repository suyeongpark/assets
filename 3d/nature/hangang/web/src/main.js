import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { U, kit, std } from './look.js';
import { sky, skyMat } from './sky.js';
import { Water, dry } from './water.js';
import { landMat, coverTex, buildTrees, buildRoads, bridgeRibbons, buildCity, height, ofLand } from './land.js';
import { lamps, Trains, Boats, fountain } from './life.js';
import { Traffic } from './traffic.js';
import { Stroll } from './stroll.js';
import { Path } from './path.js';
import { PATH, SHAPES, buildDecks, deckLOD, inDeck } from './bridge.js';
import { Labels } from './labels.js';
import { Tufts } from './tuft.js';
import { Parks } from './parks.js';
import { makeWeather } from './weather.js';
import { LIMIT, keep, crowd, late, chunks, water as level, rounds, perch } from './solid.js';
import { rng } from '../../../../shared/noise.js';
import G from './geo.json';
import glb from '../../hangang.glb?gz';
import cityBin from './city.bin?gz';
import coverPng from './cover.png?inline';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, bytes, gunzip, loadGlb, warm, skipDark } from '../../../../shared/stage.js';
import { $, q, btn, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { say } from '../../../../shared/locale.js';
import { Style } from '../../../../shared/style.js';
import { follow } from '../../../../shared/shader.js';
import { Character } from '../../../../shared/character/index.js';
import { Gull } from '../../../../shared/hero/index.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Batch, weld } from '../../../../shared/batch.js';

const still = q.get('play') === '0', clamp = THREE.MathUtils.clamp;
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const renderer = makeRenderer();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 1600); scene.add(sky);
const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.6); if(d.y<0.) c*=.6; gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0005; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.62, .40, .52); scene.add(moon);

// ── 모형 읽기: 다리와 랜드마크는 꼭짓점에 적힌 밤 조명 색(_light)으로 빛난다
const THIN = { Cable: .0010, Red: .0045, Orange: .0045, Green: .004, Amber: .004, Sky: .0045, White: .006, Dark: .0011, Grey: .0045 }, FADE = { Cable: 1, Dark: 1 }, hidden = [];
const LIT = 'totalEmissiveRadiance+=lightOf(vL)*(.55*diffuseColor.rgb+.26)*uLamp*1.25+diffuseColor.rgb*(vec3(.5,.55,.8)*.14)*uNight;';
// 반투명한 가는 부재(케이블, 검은 철물)는 재질마다 한 덩이로 그린다. 자리는 정점에 새겨 넣고, 화면 밖의 것을 빼고 먼 것부터 그리는 일은 three의 BatchedMesh가 한다
const lit0 = g => { if (!g.attributes._light) g.setAttribute('_light', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; };
function thinMesh(L, mat) { const G = L.map(m => lit0(m.geometry.clone().applyMatrix4(m.matrixWorld))), n = f => G.reduce((a, g) => a + f(g), 0), b = new THREE.BatchedMesh(G.length, n(g => g.attributes.position.count), n(g => g.index.count), mat); for (const g of G) b.addInstance(b.addGeometry(g)); for (const m of L) m.removeFromParent(); b.castShadow = b.receiveShadow = true; scene.add(b); }
let water, batch, tufts, parks, lights; camera.layers.enable(1);      // 1번 층은 물에 비치지 않는 것
async function build() {
  const [gltf, cb, tex] = await Promise.all([loadGlb(glb, true), gunzip(bytes(cityBin)), coverTex(coverPng)]), g = gltf.scene, seen = new Map(), L = []; g.updateMatrixWorld(true); g.traverse(m => m.isMesh && L.push(m)); water = new Water(scene, hidden); parks = new Parks(scene);
  const land = landMat(tex), solid = [], thin = {};
  for (const m of L) {
    const t = m.material.name.split('.')[0]; if (t === 'Building' || t === 'Road') continue; if (t === 'Land' || t === 'Bank') parks.dig(m, 6); if (t === 'Land') ofLand(m); if (t === 'Glass' && m.name.startsWith('Piers')) parks.dig(m, 30); m.receiveShadow = true; m.castShadow = !/Asphalt|Land|Bank/.test(t); scene.attach(m); if (t !== 'Water' && t !== 'Bank') keep(m.geometry, { Land: 8, Stream: 5 }[t] ?? (m.name.startsWith('Landmarks') ? 1 : 1.5), { bar: +(t === 'Stream') }); if (t !== 'Water' && t !== 'Stream') (FADE[t] ? thin[t] ??= [] : solid).push(m);
    if (t === 'Land') { m.material = land; m.castShadow = true; continue; } if (t === 'Water' || t === 'Stream') { water.add(m); continue; }
    if (!seen.has(t)) {
      const al = t === 'Bank' ? 'diffuseColor.rgb*=.7+.5*texture2D(uN,vec2((vW.x+vW.z)*.9,vW.y*3.)).r;' : t === 'Glass' ? 'float gy=fract(vW.y/.05), gx=fract((vW.x+vW.z)/.035); diffuseColor.rgb*=mix(1.,.72+.5*step(.25,gy)*step(.2,gx),smoothstep(26.,9.,distance(vW,cameraPosition)));' : '';
      const em = t === 'Glass' ? LIT.replace('*1.25', '*.42*(.55+.45*step(.3,fract(vW.y/.12)))') + 'if(abs(vN0.y)<.5){ float o=step(h21(floor(vec2((vW.x+vW.z)/.035,vW.y/.05))),.42); totalEmissiveRadiance+=vec3(1.,.82,.55)*uCity*mix(.24,o*.75,smoothstep(26.,9.,distance(vW,cameraPosition))); }' : LIT;
      seen.set(t, kit(FADE[t] ? 'fine' : 'model', { name: (t === 'Bank' ? 'Land ' : 'Building ') + t, color: m.material.color, roughness: m.material.roughness, metalness: m.material.metalness, side: THREE.DoubleSide, transparent: !!FADE[t] }, { vpars: 'attribute vec3 _light; varying vec3 vL;', vert: 'vL=_light;', pars: 'varying vec3 vL;', albedo: al, emit: em, thin: THIN[t] || 0, fade: FADE[t] || 0 })); }
    if (t === 'Bank' || /^(Bridge|Weirs)/.test(m.name)) dry(m); if (t === 'Bank') keep(m.geometry, 4); m.material = seen.get(t); lit0(m.geometry);
  }
  parks.settle(); for (const t in thin) thinMesh(thin[t], seen.get(t));
  buildRoads(scene); bridgeRibbons(scene); const decks = buildDecks(scene, hidden), city = buildCity(scene, cb), trees = parks.take(buildTrees(scene, tex, rng(4))); solid.push(...decks, ...city, ...trees); for (const g of SHAPES) keep(g, 2); for (const m of city) crowd(m, 2); for (const m of trees) crowd(m, 1.5); tufts = new Tufts(trees, trees[0].geometry.attributes.position); late(parks.L); scene.add(lights = lamps()); batch = new Batch(scene, solid);
}
await build(); const traffic = new Traffic(scene, hidden, sun), trains = new Trains(scene), boats = new Boats(scene), fount = fountain(scene); scene.traverse(o => o.isInstancedMesh && weld(o.geometry));

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .5, .9);
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { enablePan: true, screenSpacePanning: false, minDistance: 1.2, maxDistance: 480, zoomSpeed: .8, rotateSpeed: .5, panSpeed: .8 });
const stroll = new Stroll(scene, renderer, comp); let hero, H = 800;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : tall ? 54 : 36, lift: .38, draw, after: (w, h, r) => { H = h * r; water.size(w * r, h * r); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * r); } });
// 시점: 카메라 [x, y, 높이], 바라볼 곳, 그림자 반경. fly는 물길을 따라 동쪽에서 서쪽으로 난다
const VIEWS = {
  '전체': { p: [6, -232, 178], t: [3, -4, 0], sway: .10, r: 200 }, '여의도': { p: [-20, -43, 11], t: [-46, -14.5, .8], sway: .22, r: 46, mist: .7 }, '반포대교': { p: [3.5, -25.6, 1.75], t: [10.5, -27.7, .15], sway: .2, r: 26, mist: .7 },      // mist: 낮 안개의 짙기
  '잠실': { p: [86.5, -4, 8.2], t: [100, -24, 1.5], sway: .25, r: 44 }, '방화 노을': { p: [-112.6, 36.2, 1.55], t: [-141, 56.5, .75], sway: .05, r: 50, hour: 19.64 }, '강 따라 비행': { fly: 1, r: 55 }
};
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]); let fly = null, view = '전체', V = VIEWS[view], auto = true, ride = 0, yaw = 0, pitch = 0, T = 0, shadowR = 200, shH = -9, info = null; const shC = new THREE.Vector3(1e9, 0, 0);
// 비행 경로: 지도에 그려진 한강 중심선을 부드럽게 다듬었다
const route = (() => { let p = G.axis.map(a => [...a]); if (p[0][0] < p.at(-1)[0]) p.reverse(); p = p.filter(a => a[0] < 186 && a[0] > -176); const f = new Path(p.map(a => [...a, 0]), 1.5), o = {}, k = Array.from({ length: f.n }, (_, i) => { f.at(i * f.st, o); return [o.x, o.y, 0]; }); for (let r = 0; r < 26; r++) for (let i = 1; i < k.length - 1; i++) for (let c = 0; c < 2; c++) k[i][c] = (k[i - 1][c] + k[i][c] * 2 + k[i + 1][c]) / 4; return new Path(k, .5); })();
const BR = G.bridges.filter(b => b.n !== '잠수교').map(b => { const p = PATH[b.n], o = p.at((b.a + b.b) / 2 - b.s0, {}); return { ...b, path: p, x: o.x, y: o.y, z: o.z, dx: o.dx, dy: o.dy }; });
const goTo = (nv, instant) => {
  const was = V.fly; if (hero.on) { hero.leave(); rest_(); } V = nv; keys.stop(); gaze = 0; shadowR = V.r; yaw = pitch = 0; if (V.hour !== undefined && !(instant && q.has('t'))) hour = V.hour;
  if (V.fly) { ctl.enabled = false; fly = null; const f = () => { ride = q.has('s') && instant ? +q.get('s') : 6; }; instant ? f() : cutTo(f); return; }
  const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1) p1.sub(t1).multiplyScalar(V.r > 100 ? 1.25 : 1.2).add(t1); const far = p1.distanceTo(camera.position) > 150 && V.r < 100;
  if (instant || was || far) { const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; instant ? f() : cutTo(f); return; }
  fly = flight(camera, ctl.target, p1, t1);
};
const caption = b => { info = b; say($('#clock em'), b ? 'bridge.' + b.n : ''); say($('#clock small'), b ? 'jump.len' : '', b && { kind: 'kind.' + b.k, len: b.len.toLocaleString(LOCALE.lang) }); };
function go(n, instant) { view = n; caption(null); $('#jump').value = ''; markView(n); goTo(VIEWS[n], instant); }
// 다리 하나로 가기: 하류 쪽 비스듬한 위에서 물 위 구간이 다 들어오게 잡는다
function jump(name, instant) { const b = BR.find(b => b.n === name); if (!b) return; const w = b.b - b.a, r = Math.max(9, w * .92), k = b.x > -20 && b.x < 30 ? 1 : -1; markView(null); $('#jump').value = name; caption(b); goTo({ p: [b.x + (b.dy * .86 * -k + b.dx * .42) * r, b.y + (-b.dx * .86 * -k + b.dy * .42) * r, 1.0 + r * .24], t: [b.x, b.y, .25], sway: .25, r: 26 }, instant); }
let hour = q.has('t') ? +q.get('t') : 19.1, playing; for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
const spin = toggle('#opts', 'ui.spin', true, () => auto = !auto);
const labels = new Labels($('#labels'), BR, n => jump(n)); labels.on = q.get('label') !== '0'; toggle('#opts', 'word.이름표', labels.on, () => labels.on = !labels.on);
let fo = q.get('fo') === '1'; say(toggle('#opts', 'fountain.button', fo, () => { fo = !fo; if (fo && view !== '반포대교') go('반포대교'); return fo; }), 'fountain.tip', null, 'title');
{ const add = (n, key) => { const o = document.createElement('option'); o.value = n; say(o, key); $('#jump').append(o); return o; }, first = add('', 'jump.pick'); first.disabled = first.selected = true; for (const b of BR) add(b.n, 'bridge.' + b.n); } $('#jump').onchange = e => { jump(e.target.value); e.target.blur(); };
const COL = { 하양: [1, .93, .82], 파랑: [.16, .42, 1], 보라: [.62, .22, 1], 금빛: [1, .58, .16] }; let color = COL[q.get('c')] ? q.get('c') : null; colorChips(COL, n => { color = n; markColor(n); if (S.lamp < .6) hour = 21; }, { auto: 'light.own' }); markColor(color);
timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
let drag = null; renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointercancel', () => drag = null); addEventListener('pointermove', e => { if (!drag || !V.fly) return; yaw += (e.clientX - drag[0]) * .003; pitch = clamp(pitch + (e.clientY - drag[1]) * .002, -.5, .6); drag = [e.clientX, e.clientY]; });

// 날씨. 등의 자리는 멀리서 보이는 빛점(lamps, 공원의 dots)에서 읽고, 공원이 새로 지어지면 다시 모은다
let spots = [], built = -1, gaze = 0, haze = 1; const lampsNow = () => { const D = parks.L.filter(p => p.dots && p.state); if (D.length !== built) { built = D.length; spots = [lights, ...D.map(p => p.dots)].flatMap(({ geometry: { attributes: { position: p } } }) => Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i), 1])); } return spots; };
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, skies: [new THREE.Mesh(sky.geometry, envMat)], lamps: lampsNow, trees: () => parks.L.flatMap(p => p.grove?.sets ?? []), day: { get: () => hour, set: h => { hour = h; }, elevation },
  mirror: () => water, mist: () => haze += ((hero.on ? 1 : THREE.MathUtils.lerp(V.mist ?? 1, 1, S.night)) - haze) * .06, crowns: () => { const L = []; scene.traverse(o => { if (o.material?.name === 'Tree Far') L.push(o); }); return L; },
  // 무지개 쪽으로 올려다본다. 하늘이 보이지 않는 높은 시점에서는 여의도로 옮긴다
  look: () => { if (hero.on || V.fly) return false; if (V.r > 100) { go('여의도', true); } auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); gaze = 1; return true; },
  bow: () => { go('여의도', true); return { eye: [-23.6, 2.6, 5.9], to: [-46, 2.4, 14.5], hour: 7.75 }; } });      // 강 건너 낮은 하늘에서 여의도의 빌딩과 다리 뒤로. 강물에도 비친다
const w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), o1 = {}, o2 = {}; let foK = 0;
function apply(dt) {
  setHour(hour); weather.update(dt, S); if (weather.name === 'snow') parks.plow(); follow(U, S, sun); const n = S.night; U.uSunC.value.copy(S.col).multiplyScalar(S.power);
  sun.intensity = S.power; moon.intensity = .22 * n * weather.through; renderer.toneMappingExposure = 1.08 + .22 * n; bloom.strength = .03 + .27 * S.lamp;
  U.uHz.value = 250 + clamp(camera.position.y - 6, 0, 200) * 6.5; { const c = COL[color], t = U.uTint.value; if (c) { t.x = c[0]; t.y = c[1]; t.z = c[2]; } t.w += ((c ? .92 : 0) - t.w) * (dt ? 1 - Math.exp(-dt * 3) : 1); }
  envLight(hour, (.80 - .22 * S.night) * weather.air);
  // 분수는 실제 저녁 공연 시간(19:30~21:50 무렵)에 저절로 켜진다
  const show = fo || (hour > 19.5 && hour < 21.84) || (hour > 12 && hour < 12.34); foK += ((show ? 1 : 0) - foK) * (dt ? 1 - Math.exp(-dt * 1.2) : 1); U.uFo.value = foK; fount.visible = foK > .01;
  // 섬을 가까이 볼 때는 해를 바싹 당겨 나무와 낮은 건물의 그림자도 나오게 한다(low). 깊이의 범위가 넓으면 낮은 것의 그림자가 묻힌다. 다른 곳은 전과 같다
  const air = hero.on && hero.aim(top, SPAN), c = air ? shAt.copy(air.at).divideScalar(100) : V.fly ? w1.copy(camera.position).setY(0).addScaledVector(w2.set(-camera.matrixWorld.elements[8], 0, -camera.matrixWorld.elements[10]).normalize(), 30) : ctl.target, far = Math.hypot(c.x - shC.x, c.z - shC.z), R = air ? air.r / 100 : V.fly ? V.r : clamp(camera.position.distanceTo(ctl.target) * 1.15, 8, 205), rr = Math.abs(R / shadowR - 1) > .25 ? R : shadowR;
  if (S.power > .01 && (Math.abs(hour - shH) > .05 || far > rr * .25 || sun.shadow.camera.right !== rr)) { shadowR = rr; shC.copy(c); if (!air) shC.y = 0; const cam = sun.shadow.camera, low = !air && parks.close(shC, rr); Object.assign(cam, { left: -rr, right: rr, top: rr, bottom: -rr, near: air || low ? 1 : 10, far: air ? 120 : low ? 240 : 1000 }); cam.updateProjectionMatrix(); sun.shadow.bias = air ? -.00002 : low ? -.00005 : -.0005; sun.shadow.normalBias = rr * .0010; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(air ? 60 : low ? 120 : 500).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  showTime(hour, 'phase.' + phase(hour));
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => { const h = height(x, -z); return Math.max(.075, h + .06 + .39 * clamp((h - .10) / .3, 0, 1)); }, solid: inDeck, box: [-185, 190, -130, 240, 240], look: [-185, 190, -130, 100], walk: .45, max: 45, reach: 30, can: () => !fly && !V.fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
// 괭이갈매기 모드. 갈매기는 미터로 셈하고(unit), 부딪힐 것은 solid.js에 있다
const SPAN = [400, 700, 1200, 2200], shAt = new THREE.Vector3(), top = (x, z) => Math.max(0, height(x / 100, -z / 100) * 100);
// 6화면마다 조금 앞을 기준으로 가장 가까운 다리(700m 안)의 이름을 적는다
const cap = () => { if (frames % 6) return; let best = null, m = 49; const x = hero.pos.x / 100 + Math.cos(hero.yaw) * 2, y = -hero.pos.z / 100 + Math.sin(hero.yaw) * 2; for (const b of BR) { const { q, n } = b.path; for (let i = 0; i < n; i += 4) { const d = (q[i * 3] - x) ** 2 + (q[i * 3 + 1] - y) ** 2; if (d < m) { m = d; best = b; } } } if (best !== info) { caption(best); hero.place(); } };
// 도시 전체를 내려다보다가 켜면 노들섬 위에서 시작한다
const NODEUL = { at: [-1900, 70, 2500], yaw: 3.05, op: .25 };
let before = null; hero = new Character({ Hero: Gull, label: '갈매기 모드', box: '#opts', scene, camera, renderer, ctl, sun, std, comp, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*vec3(.30,.26,.235);', unit: 100, clip: .8, bird: { swift: 50, top: 260, perch }, solid: { chunks, water: level(U.uT), round: rounds(boats) }, limit: LIMIT,
  start: () => NODEUL, home: was => was.position.y > 3000 ? NODEUL : null, onStart: () => { fly = null; keys.stop(); shH = -9; before = info; U.uFly.value = 1; }, onStop: () => { rest_(); caption(before); ctl.enabled = !V.fly; U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / H; } });
// 끄거나 다른 시점으로 갈 때 날기에만 쓰는 것을 거둔다
function rest_() { shH = -9; U.uFly.value = 0; tufts.hide(); }
function move(dt) {
  if (hero.on) { hero.update(dt); tufts.update(camera.position); cap(); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / H; return; }
  if (V.fly) {
    ride += dt * 3.1; if (ride > route.L - 14) cutTo(() => { ride = 6; }); route.at(ride, o1); camera.position.set(o1.x, 2.25 + .35 * Math.sin(ride * .035), -o1.y); route.at(Math.min(route.L, ride + 13), o2); w1.set(o2.x, .75, -o2.y);
    w2.copy(w1).sub(camera.position).applyAxisAngle(camera.up, yaw); w2.y += pitch * 14; if (!drag) { yaw *= Math.exp(-dt * .5); pitch *= Math.exp(-dt * .5); } camera.lookAt(w1.copy(camera.position).add(w2)); ctl.target.copy(w1); camera.near = .12;
    let best = null, bd = 16; for (const b of BR) { const ex = b.x - o1.x, ey = b.y - o1.y, d = Math.hypot(ex, ey); if (ex * o1.dx + ey * o1.dy > -.6 && d < bd) { bd = d; best = b; } } if (best !== info) caption(best);
  } else {
    if (fly) { glide(fly, dt, 2.8, camera, ctl.target, d => Math.min(40, d * .16)); if (fly.u >= 1) fly = null; }
    // 땅속으로 들어가지 않게 내려다보는 각도를 제한하고, 바라보는 곳은 모형 안에 둔다
    const t = ctl.target, p = camera.position; if (!keys.free) { t.x = clamp(t.x, -185, 190); t.z = clamp(t.z, -130, 100); t.y = clamp(t.y, 0, gaze ? 90 : 12); } const r = p.distanceTo(t), g = Math.max(.35, height(p.x, -p.z) + .45); ctl.maxPolarAngle = fly ? Math.PI : Math.min(gaze ? Math.PI : 1.54, polarAbove(camera, t, g)); if (gaze && !weather.aim && t.y < 12 && p.y > t.y + r * .035) gaze = 0;
    ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); camera.near = clamp(Math.min(p.y, r) * .05, keys.free && p.y < 1.2 ? .03 : .06, 4);
  }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0, frames = 0;
// 첫 화면 뒤에 날기를 준비한다: 부딪힐 것과 몸, 가까운 나무의 잎
async function wings() { if (!tufts.m) { const m = tufts.build(scene), to = renderer.getRenderTarget(); renderer.setRenderTarget(comp.readBuffer); renderer.compileAsync(m, camera, scene); renderer.setRenderTarget(to); } await hero.prepare(); for (const o of [hero.shade.root, hero.mark]) o.traverse(q => q.layers.set(1)); }
function draw() { deckLOD(camera); batch.update(camera); water.render(renderer, camera, v => parks.mirror(v)); comp.render(); }
function life(dt) { traffic.update(dt, hour, camera); trains.update(dt); boats.update(dt); stroll.update(dt, hour, camera, U.uLamp.value); parks.update(dt, hour, camera, S.sun, U.uLamp.value); }
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .16) % 24; move(dt); life(dt); apply(dt); draw(); if (frames++ % 6 === 0) labels.layout(camera, V, $('#panel').getBoundingClientRect().top, hero.on); labels.place(camera);
  px.tick(dt);
  requestAnimationFrame(frame);
}
T = U.uT.value = 3; go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); if (!VIEWS[q.get('v')] && BR.some(b => b.n === q.get('v'))) jump(q.get('v'), true); setHour(hour); move(.016); parks.ctx = { renderer, camera, comp, shown: () => { shH = -9; }, cars: P => traffic.park(P), join: L => weather.join(L) }; await parks.open(hero.want); life(.01); apply(0); const { rest } = await warm(renderer, scene, camera, comp, { draw }); draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { THREE, renderer, scene, camera, comp, ctl, sun, U, px, batch, water, traffic, trains, boats, fount, stroll, parks, hero, keys, style, labels, S, weather, setHour: h => { hour = h; }, go, jump };
ready(); rest.then(() => parks.finish()).then(wings); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
