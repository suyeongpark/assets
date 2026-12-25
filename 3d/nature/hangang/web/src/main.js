import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { S, setHour, phase } from './day.js';
import { U, patch } from './look.js';
import { sky, skyMat } from './sky.js';
import { Water } from './water.js';
import { landMat, coverTex, buildTrees, buildRoads, bridgeRibbons, buildCity, height } from './land.js';
import { lamps, Trains, Boats, fountain } from './life.js';
import { Traffic } from './traffic.js';
import { Path } from './path.js';
import { PATH, buildDecks, deckLOD, inDeck } from './bridge.js';
import { Labels } from './labels.js';
import { rng } from './noise.js';
import G from './geo.json';
import glb from '../../hangang.glb?gz';
import cityBin from './city.bin?gz';
import coverPng from './cover.png?inline';
import { moveKeys } from '../../../../shared/move-keys.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), still = q.get('play') === '0', clamp = THREE.MathUtils.clamp;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 1600); scene.add(sky);
const envScene = new THREE.Scene(); { const e = skyMat.clone(); e.uniforms = U; e.fragmentShader = e.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.6); if(d.y<0.) c*=.6; gl_FragColor=vec4(c,1.);'); const m = new THREE.Mesh(sky.geometry, e); m.frustumCulled = false; envScene.add(m); } const pmrem = new THREE.PMREMGenerator(renderer); let env = null, envH = -99;
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0005; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.62, .40, .52); scene.add(moon);
const unzip = async s => { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };

// ── 모형 읽기: 다리와 랜드마크는 꼭짓점에 적힌 밤 조명 색(_light)으로 빛난다
const THIN = { Cable: .0010, Red: .0045, Orange: .0045, Green: .004, Amber: .004, Sky: .0045, White: .006, Dark: .0011, Grey: .0045 }, FADE = { Cable: 1, Dark: 1 }, hidden = [];
const LIT = 'totalEmissiveRadiance+=lightOf(vL)*(.55*diffuseColor.rgb+.26)*uLamp*1.25+diffuseColor.rgb*(vec3(.5,.55,.8)*.14)*uNight;';
let water;
async function build() {
  const [buf, cb, tex] = await Promise.all([unzip(glb), unzip(cityBin), coverTex(coverPng)]), g = (await new GLTFLoader().parseAsync(buf, '')).scene, seen = new Map(), L = []; g.updateMatrixWorld(true); g.traverse(m => m.isMesh && L.push(m)); water = new Water(scene, hidden);
  const land = landMat(tex);
  for (const m of L) {
    const t = m.material.name.split('.')[0]; if (t === 'Building' || t === 'Road') continue; m.receiveShadow = true; m.castShadow = !/Asphalt|Land|Bank/.test(t); scene.attach(m);
    if (t === 'Land') { m.material = land; m.castShadow = true; continue; } if (t === 'Water' || t === 'Stream') { water.add(m); continue; }
    if (!seen.has(t)) { const a = new THREE.MeshStandardMaterial({ color: m.material.color, roughness: m.material.roughness, metalness: m.material.metalness, side: THREE.DoubleSide, transparent: !!FADE[t] }); seen.set(t, a);
      const al = t === 'Bank' ? 'diffuseColor.rgb*=.7+.5*texture2D(uN,vec2((vW.x+vW.z)*.9,vW.y*3.)).r;' : t === 'Glass' ? 'float gy=fract(vW.y/.05), gx=fract((vW.x+vW.z)/.035); diffuseColor.rgb*=mix(1.,.72+.5*step(.25,gy)*step(.2,gx),smoothstep(26.,9.,distance(vW,cameraPosition)));' : '';
      const em = t === 'Glass' ? LIT.replace('*1.25', '*.42*(.55+.45*step(.3,fract(vW.y/.12)))') + 'if(abs(vN0.y)<.5){ float o=step(h21(floor(vec2((vW.x+vW.z)/.035,vW.y/.05))),.42); totalEmissiveRadiance+=vec3(1.,.82,.55)*uCity*mix(.24,o*.75,smoothstep(26.,9.,distance(vW,cameraPosition))); }' : LIT;
      patch(a, { vpars: 'attribute vec3 _light; varying vec3 vL;', vert: 'vL=_light;', pars: 'varying vec3 vL;', albedo: al, emit: em, thin: THIN[t] || 0, fade: FADE[t] || 0 }); }
    m.material = seen.get(t);
  }
  buildRoads(scene); bridgeRibbons(scene); buildDecks(scene, hidden); const city = buildCity(scene, cb); hidden.push(...city.low, buildTrees(scene, tex, rng(4))); scene.add(lamps()); return city;
}
const city = await build(), traffic = new Traffic(scene, hidden), trains = new Trains(scene), boats = new Boats(scene), fount = fountain(scene);

// ── 화면 합성과 조작
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .5, .9); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass());
const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, enablePan: true, screenSpacePanning: false, minDistance: 1.2, maxDistance: 480, zoomSpeed: .8, rotateSpeed: .5, panSpeed: .8 });
let ratio = Math.min(devicePixelRatio, 1.5);
function size() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 54 : 36; camera.setViewOffset(w, h, 0, $('#panel').offsetHeight * .38, w, h); camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); water.size(w * ratio, h * ratio); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * ratio); } addEventListener('resize', size);
// 시점: 카메라 [x, y, 높이], 바라볼 곳, 그림자 반경. fly는 물길을 따라 동쪽에서 서쪽으로 난다
const VIEWS = {
  '전체': { p: [6, -232, 178], t: [3, -4, 0], sway: .10, r: 200 }, '여의도': { p: [-20, -43, 11], t: [-46, -14.5, .8], sway: .22, r: 46 }, '반포대교': { p: [3.5, -25.6, 1.75], t: [10.5, -27.7, .15], sway: .2, r: 26 },
  '잠실': { p: [86.5, -4, 8.2], t: [100, -24, 1.5], sway: .25, r: 44 }, '방화 노을': { p: [-112.6, 36.2, 1.55], t: [-141, 56.5, .75], sway: .05, r: 50, hour: 19.64 }, '강 따라 비행': { fly: 1, r: 55 }
};
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]); let fly = null, view = '전체', V = VIEWS[view], auto = true, ride = 0, yaw = 0, pitch = 0, T = 0, shadowR = 200, shH = -9, info = null; const shC = new THREE.Vector3(1e9, 0, 0), cut = $('#cut');
const cutTo = f => { cut.style.transition = 'none'; cut.style.opacity = 1; f(); requestAnimationFrame(() => requestAnimationFrame(() => { cut.style.transition = ''; cut.style.opacity = 0; })); };
// 비행 경로: 지도에 그려진 한강 중심선을 부드럽게 다듬었다
const route = (() => { let p = G.axis.map(a => [...a]); if (p[0][0] < p.at(-1)[0]) p.reverse(); p = p.filter(a => a[0] < 186 && a[0] > -176); const f = new Path(p.map(a => [...a, 0]), 1.5), o = {}, k = Array.from({ length: f.n }, (_, i) => { f.at(i * f.st, o); return [o.x, o.y, 0]; }); for (let r = 0; r < 26; r++) for (let i = 1; i < k.length - 1; i++) for (let c = 0; c < 2; c++) k[i][c] = (k[i - 1][c] + k[i][c] * 2 + k[i + 1][c]) / 4; return new Path(k, .5); })();
const BR = G.bridges.filter(b => b.n !== '잠수교').map(b => { const p = PATH[b.n], o = p.at((b.a + b.b) / 2 - b.s0, {}); return { ...b, path: p, x: o.x, y: o.y, z: o.z, dx: o.dx, dy: o.dy }; });
const goTo = (nv, instant) => {
  const was = V.fly; V = nv; keys.stop(); shadowR = V.r; yaw = pitch = 0; if (V.hour !== undefined && !(instant && q.has('t'))) hour = V.hour;
  if (V.fly) { ctl.enabled = false; fly = null; const f = () => { ride = q.has('s') && instant ? +q.get('s') : 6; }; instant ? f() : cutTo(f); return; }
  const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1) p1.sub(t1).multiplyScalar(V.r > 100 ? 1.25 : 1.2).add(t1); const far = p1.distanceTo(camera.position) > 150 && V.r < 100;
  if (instant || was || far) { const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; instant ? f() : cutTo(f); return; }
  fly = { p0: camera.position.clone(), t0: ctl.target.clone(), p1, t1, u: 0 };
};
const caption = b => { info = b; $('#clock em').textContent = b ? b.n : ''; $('#clock small').textContent = b ? b.k + (b.len ? ` · 길이 ${b.len.toLocaleString()}m` : '') : ''; };
function go(n, instant) { view = n; caption(null); $('#jump').value = ''; document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n)); goTo(VIEWS[n], instant); }
// 다리 하나로 가기: 하류 쪽 비스듬한 위에서 물 위 구간이 다 들어오게 잡는다
function jump(name, instant) { const b = BR.find(b => b.n === name); if (!b) return; const w = b.b - b.a, r = Math.max(9, w * .92), k = b.x > -20 && b.x < 30 ? 1 : -1; document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', false)); $('#jump').value = name; caption(b); goTo({ p: [b.x + (b.dy * .86 * -k + b.dx * .42) * r, b.y + (-b.dx * .86 * -k + b.dy * .42) * r, 1.0 + r * .24], t: [b.x, b.y, .25], sway: .25, r: 26 }, instant); }
const btn = (box, label, fn, cls, title) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = () => fn(b); $(box).append(b); return b; };
let hour = q.has('t') ? +q.get('t') : 19.1, playing = !still; for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = btn('#opts', '자동 회전', b => { auto = !auto; b.setAttribute('aria-pressed', auto); }); spin.setAttribute('aria-pressed', true);
const labels = new Labels($('#labels'), BR, n => jump(n)), lb = btn('#opts', '이름표', b => { labels.on = !labels.on; b.setAttribute('aria-pressed', labels.on); }); labels.on = q.get('label') !== '0'; lb.setAttribute('aria-pressed', labels.on);
let fo = q.get('fo') === '1'; const fb = btn('#opts', '무지개분수', b => { fo = !fo; b.setAttribute('aria-pressed', fo); if (fo && view !== '반포대교') go('반포대교'); }); fb.title = '저녁 공연 시간에는 저절로 켜집니다'; fb.setAttribute('aria-pressed', fo);
$('#jump').innerHTML = '<option value="" disabled selected>동쪽부터 고르기</option>' + BR.map(b => `<option>${b.n}</option>`).join(''); $('#jump').onchange = e => { jump(e.target.value); e.target.blur(); };
const COL = { 하양: [1, .93, .82], 파랑: [.16, .42, 1], 보라: [.62, .22, 1], 금빛: [1, .58, .16] }; let color = COL[q.get('c')] ? q.get('c') : null; const press = () => document.querySelectorAll('#colors button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.c || null) === color)), toNight = () => { if (S.lamp < .6) hour = 21; };
btn('#colors', '다리마다 제 빛깔', () => { color = null; press(); toNight(); }); for (const n in COL) { const b = btn('#colors', '', () => { color = n; press(); toNight(); }, 'chip', n + '으로 맞추기'); b.dataset.c = n; b.style.setProperty('--c', `rgb(${COL[n].map(v => 255 * Math.pow(v, .45)).join(',')})`); } press();
const range = $('#hour'), play = $('#play'), setPlay = v => { playing = v; play.textContent = v ? '정지' : '재생'; play.setAttribute('aria-pressed', v); }; setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { hour = +range.value % 24; setPlay(false); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });
let drag = null; renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointercancel', () => drag = null); addEventListener('pointermove', e => { if (!drag || !V.fly) return; yaw += (e.clientX - drag[0]) * .003; pitch = clamp(pitch + (e.clientY - drag[1]) * .002, -.5, .6); drag = [e.clientX, e.clientY]; });

const w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), o1 = {}, o2 = {}; let foK = 0;
function apply(dt) {
  setHour(hour); const n = U.uNight.value = S.night; U.uLamp.value = S.lamp; U.uCity.value = S.city; U.uSunC.value.copy(S.col).multiplyScalar(S.power);
  U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, .4).addScaledVector(S.hor, .35).addScalar(.01);
  sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); sun.intensity = S.power; sun.castShadow = true; moon.intensity = .22 * n; renderer.toneMappingExposure = 1.08 + .22 * n; bloom.strength = .03 + .27 * S.lamp;
  U.uHz.value = 250 + clamp(camera.position.y - 6, 0, 200) * 6.5; { const c = COL[color], t = U.uTint.value; if (c) { t.x = c[0]; t.y = c[1]; t.z = c[2]; } t.w += ((c ? .92 : 0) - t.w) * (dt ? 1 - Math.exp(-dt * 3) : 1); }
  if (Math.abs(hour - envH) > .25) { const e = pmrem.fromScene(envScene, .02, .1, 10); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = .80 - .22 * S.night; envH = hour; }
  // 분수는 실제 저녁 공연 시간(19:30~21:50 무렵)에 저절로 켜진다
  const show = fo || (hour > 19.5 && hour < 21.84) || (hour > 12 && hour < 12.34); foK += ((show ? 1 : 0) - foK) * (dt ? 1 - Math.exp(-dt * 1.2) : 1); U.uFo.value = foK; fount.visible = foK > .01;
  const c = V.fly ? w1.copy(camera.position).setY(0).addScaledVector(w2.set(-camera.matrixWorld.elements[8], 0, -camera.matrixWorld.elements[10]).normalize(), 30) : ctl.target, far = Math.hypot(c.x - shC.x, c.z - shC.z), R = V.fly ? V.r : clamp(camera.position.distanceTo(ctl.target) * 1.15, 8, 205), rr = Math.abs(R / shadowR - 1) > .25 ? R : shadowR;
  if (S.power > .01 && (Math.abs(hour - shH) > .05 || far > rr * .25 || sun.shadow.camera.right !== rr)) { shadowR = rr; shC.copy(c).setY(0); const cam = sun.shadow.camera; Object.assign(cam, { left: -rr, right: rr, top: rr, bottom: -rr, near: 10, far: 1000 }); cam.updateProjectionMatrix(); sun.shadow.normalBias = rr * .0010; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(500).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  range.value = hour; const mm = Math.floor(hour * 60); $('#clock b').textContent = String(Math.floor(mm / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(mm % 60 / 10) * 10).padStart(2, '0'); $('#clock span').textContent = phase(hour);
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => { const h = height(x, -z); return Math.max(.075, h + .06 + .39 * clamp((h - .10) / .3, 0, 1)); }, solid: inDeck, box: [-185, 190, -130, 240, 240], look: [-185, 190, -130, 100], walk: .45, max: 45, reach: 30, can: () => !fly && !V.fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
function move(dt) {
  if (V.fly) {
    ride += dt * 3.1; if (ride > route.L - 14) cutTo(() => { ride = 6; }); route.at(ride, o1); camera.position.set(o1.x, 2.25 + .35 * Math.sin(ride * .035), -o1.y); route.at(Math.min(route.L, ride + 13), o2); w1.set(o2.x, .75, -o2.y);
    w2.copy(w1).sub(camera.position).applyAxisAngle(camera.up, yaw); w2.y += pitch * 14; if (!drag) { yaw *= Math.exp(-dt * .5); pitch *= Math.exp(-dt * .5); } camera.lookAt(w1.copy(camera.position).add(w2)); ctl.target.copy(w1); camera.near = .12;
    let best = null, bd = 16; for (const b of BR) { const ex = b.x - o1.x, ey = b.y - o1.y, d = Math.hypot(ex, ey); if (ex * o1.dx + ey * o1.dy > -.6 && d < bd) { bd = d; best = b; } } if (best !== info) caption(best);
  } else {
    if (fly) { fly.u = Math.min(1, fly.u + dt / 2.8); const k = fly.u * fly.u * (3 - 2 * fly.u); camera.position.lerpVectors(fly.p0, fly.p1, k); camera.position.y += Math.sin(k * Math.PI) * Math.min(40, fly.p0.distanceTo(fly.p1) * .16); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (fly.u >= 1) fly = null; }
    // 땅속으로 들어가지 않게 내려다보는 각도를 제한하고, 바라보는 곳은 모형 안에 둔다
    const t = ctl.target, p = camera.position; if (!keys.free) { t.x = clamp(t.x, -185, 190); t.z = clamp(t.z, -130, 100); t.y = clamp(t.y, 0, 12); } const r = p.distanceTo(t), g = Math.max(.35, height(p.x, -p.z) + .45); ctl.maxPolarAngle = fly ? Math.PI : Math.min(1.54, Math.acos(clamp((g - t.y) / r, -.98, .98)));
    ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); camera.near = clamp(Math.min(p.y, r) * .05, keys.free && p.y < 1.2 ? .03 : .06, 4);
  }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0, slow = 0, fast = 0, frames = 0;
function draw() { deckLOD(camera); water.render(renderer, camera); comp.render(); }
function life(dt) { traffic.update(dt, hour, camera.position, Math.min(1, S.power / 1.5)); trains.update(dt); boats.update(dt); }
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .16) % 24; life(dt); move(dt); apply(dt); draw(); if (frames++ % 6 === 0) labels.layout(camera, V, $('#panel').getBoundingClientRect().top); labels.place(camera);
  if (frames > 40 && !document.hidden) { slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = fast = 0; size(); } fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && ratio < Math.min(devicePixelRatio, 1.5)) { ratio += .25; fast = -30; size(); } }   // 느리면 해상도를 낮추고, 여유가 이어지면 되돌린다
  requestAnimationFrame(frame);
}
T = U.uT.value = 3; go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); if (!VIEWS[q.get('v')] && BR.some(b => b.n === q.get('v'))) jump(q.get('v'), true); setHour(hour); life(.01); move(.016); apply(0); fount.visible = true; renderer.compile(scene, camera); draw(); renderer.getContext().finish(); apply(0);
$('#msg').classList.add('done'); requestAnimationFrame(frame);
