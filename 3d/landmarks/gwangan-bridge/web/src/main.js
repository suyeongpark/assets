import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { S, setHour, phase } from './day.js';
import { G, at, LEN } from './geo.js';
import { U, patch } from './look.js';
import { sky, skyMat } from './sky.js';
import { Sea } from './sea.js';
import { buildLand, buildCity, buildProps, height } from './city.js';
import { glow, setGlow } from './glow.js';
import { Traffic, Boats, uSunK } from './traffic.js';
import { Fireworks } from './fireworks.js';
import glb from '../../gwangan_bridge.glb?inline';
import { moveKeys } from '../../../../shared/move-keys.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), still = q.get('play') === '0';
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 40000); scene.add(sky);
const envScene = new THREE.Scene(); { const e = skyMat.clone(); e.uniforms = U; e.fragmentShader = e.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.55); if(d.y<0.) c*=.62; gl_FragColor=vec4(c,1.);'); const m = new THREE.Mesh(sky.geometry, e); m.frustumCulled = false; envScene.add(m); } const pmrem = new THREE.PMREMGenerator(renderer); let env = null, envH = -99;
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.52, .44, .62); scene.add(moon); const flash = new THREE.HemisphereLight(0xffffff, 0x223344, 0); flash.position.set(0, 1, 0); scene.add(flash);

// ── 땅과 도시
buildLand(scene); buildCity(scene); const lamps = [], props = buildProps(scene, lamps), sea = new Sea(scene, props);

// ── 다리: Blender에서 만든 모델. 같은 메시는 한 번에 그리고, 밤에는 재질마다 조명을 입힌다
const lampPool = `float d0=abs(vW.x), up=step(-3.,vW.y-ztop(vW.x)); float pool=d0<1100.?exp(-pow(abs(fract((d0-14.2)/28.4+.5)-.5)*28.4,2.)*.012)*1.15+.22:.75; vec3 lc=mix(vec3(.95,.90,.80)*.55,vec3(1.,.60,.28)*pool,up); if(d0>1100.) lc=vec3(1.,.64,.34)*.62;`;
// 하층 도로 천장의 등: 2격간마다 하나. in1: 상현재와 하현재 사이인지
const IN = `float zt=ztop(vW.x), in1=step(vW.y,zt+1.4)*step(zt-9.6,vW.y); float lq=(abs(vW.x)-4.)/18.923, lp=.45+.75*exp(-pow((fract(lq+.25)-.5)*3.2,2.));`;
// 두 노면 사이와 바닥판 밑은 하늘빛이 덜 든다
const SHADE = `{ float zt=ztop(vW.x), hz=min(abs(vW.z),13.); float inn=smoothstep(zt+.9,zt+.1,vW.y)*smoothstep(12.6,9.5,hz); if(abs(vW.x)<1060.) diffuseColor.rgb*=mix(1.,mix(.62,.40,smoothstep(zt-9.,zt-10.2,vW.y)),inn); }`;
const EMIT = {
  Cable: `float bd=smoothstep(.30,.12,abs(fract(vW.x)-.5)), cd=distance(vW,cameraPosition); totalEmissiveRadiance+=led(vW)*uLamp*mix(.45+bd*2.6,1.15,smoothstep(70.,260.,cd))*step(48.,vW.y);`,
  Hanger: `float bd=smoothstep(.24,.10,abs(fract(vW.y)-.5)), cd=distance(vW,cameraPosition); totalEmissiveRadiance+=led(vW)*uLamp*mix(.10+bd*3.4,1.0,smoothstep(60.,240.,cd));`,
  TrussLED: `float t=clamp((vW.y-ztop(vW.x)+10.)/10.,0.,1.), sd=step(.3,abs(vN0.z))*.8+.35; totalEmissiveRadiance+=mix(led(vW),vec3(1.,.92,.80),.38)*uLamp*sd*(.30+1.0*pow(t,2.2)+.35*pow(1.-t,5.));`,
  Truss: `float o=smoothstep(10.9,11.6,abs(vW.z)); totalEmissiveRadiance+=diffuseColor.rgb*(led(vW)*.30*o+vec3(1.,.85,.62)*.07)*uLamp;`,
  Frame: IN + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.88,.68)*uLamp*(.05+.42*lp*in1);', DeckSteel: IN + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.88,.68)*uLamp*(.05+.34*lp*in1);',
  Tower: `float y=vW.y, T=47.6; float a=y>T?.16+1.35*exp((T+2.-y)/19.)+.42*exp(-pow((y-97.)/8.,2.)):.13+1.25*exp((9.-y)/11.)+.35*exp(-pow((y-34.)/4.,2.)); a*=.75+.35*abs(vN0.z)+.25*(texture2D(uN,vW.yz*.02).r-.5); totalEmissiveRadiance+=mix(vec3(1.,.93,.82),led(vec3(vW.x,60.,0.)),.78)*a*uLamp*.85;`,
  Facade: `float ed=step(.5,abs(vN0.z)); float row=floor((vW.y-7.7)/2.1), bar=ed*(.35+.65*smoothstep(-.4,.9,sin(vW.x*.12*sign(vW.x)-uT*1.1+row*.55)+.3*sin(row*1.3+uT*.7))); totalEmissiveRadiance+=(led(vec3(vW.x+row*22.,40.+row*4.,0.))*bar*.95+vec3(1.,.88,.66)*.15*(1.-ed)*(.5+exp((7.-vW.y)/14.)))*uLamp;`,
  Anchor: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.62)*uLamp*(.10+.62*exp((7.-vW.y)/13.));', Pier: 'float zt=ztop(vW.x)-12.; totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(1.,.82,.55),led(vec3(vW.x,40.,0.)),.35)*uLamp*(.05+.42*exp((vW.y-zt)/9.)*step(vW.y,zt+2.)*step(abs(vW.x),1100.));',
  Concrete: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.60)*uLamp*(.05+.22*step(.5,vN0.y)*exp(-abs(abs(vW.z)-12.)*.07));',
  Asphalt: lampPool + 'totalEmissiveRadiance+=diffuseColor.rgb*lc*uLamp*2.6; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,.84)*uCloudCol*(1.-up)*step(abs(vW.x),1060.)*.30*(1.-uNight);', Marking: lampPool + 'totalEmissiveRadiance+=diffuseColor.rgb*lc*uLamp*.62; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,.84)*uCloudCol*(1.-up)*step(abs(vW.x),1060.)*.30*(1.-uNight);', Rail: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.46)*uLamp*.24;', Pole: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.46)*uLamp*.16;',
  Lamp: 'totalEmissiveRadiance+=vec3(1.,.74,.42)*uLamp*7.;', Beacon: 'totalEmissiveRadiance+=vec3(1.,.05,.02)*uBeacon;', Sign: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*1.4;', Dark: ''
};
const THIN = { Cable: .30, Hanger: .031, Rail: .045, Pole: .085, TrussLED: .24, Truss: .26 };
async function loadBridge() {
  const b = atob(glb.slice(glb.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const g = await new GLTFLoader().parseAsync(u.buffer, ''), seen = new Set(), bins = new Map(); g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; const k = m.geometry.uuid + m.material.uuid; if (!bins.has(k)) bins.set(k, { g: m.geometry, t: m.material, l: [] }); bins.get(k).l.push(m.matrixWorld.clone()); });
  for (const { g, t, l } of bins.values()) {
    const n = t.name.split('.')[0]; if (!seen.has(t)) { seen.add(t); t.emissive.set(0); t.side = THREE.DoubleSide; if (n === 'Marking') { t.polygonOffset = true; t.polygonOffsetFactor = -1; t.polygonOffsetUnits = -8; } const fade = n === 'Hanger' || n === 'Rail' || n === 'Pole'; if (fade) t.transparent = true;
      // 콘크리트의 얼룩과 물때, 도장면의 옅은 때
      const al = /Concrete|Pier|Anchor/.test(n) ? `float st=texture2D(uN,vec2((vW.x+vW.z)*.09,vW.y*.012)).r, sp=texture2D(uN,vW.xz*.05+vW.y*.03).g; diffuseColor.rgb*=.78+.26*st+.14*sp; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.11,.08),smoothstep(2.6,.6,vW.y+st*1.6)*.75);` : n === 'Asphalt' ? 'float a0=texture2D(uN,vec2(vW.x*.012,vW.z*.35)).r, a1=texture2D(uN,vW.xz*.7).g; diffuseColor.rgb*=.72+.34*a0+.30*a1;' : n === 'Tower' ? 'diffuseColor.rgb*=.93+.12*texture2D(uN,vec2((vW.x+vW.z)*.11,vW.y*.016)).r;' : /Frame|DeckSteel|Truss/.test(n) ? SHADE : n === 'Facade' ? 'if(abs(vN0.z)<.5){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.36,.40),step(.62,h21(floor(vec2(vW.y/2.42,vW.z/2.2))))*.5); }' : '';
      patch(t, { emit: EMIT[n] ?? '', albedo: al + (fade ? (n === 'Hanger' ? 'diffuseColor.a=clamp(pow(vThin,.5)*(1.+.5*uLamp),0.,1.);' : 'diffuseColor.a=smoothstep(.10,.55,vThin);') : ''), thin: THIN[n] || 0, px: n === 'Cable' ? .85 : n === 'Truss' || n === 'TrussLED' ? .5 : .62 }); }
    const m = new THREE.InstancedMesh(g, t, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = !/Marking|Asphalt|Lamp|Beacon/.test(n); m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
}
// ── 빛점: 가로등, 케이블밴드와 트러스 격점의 LED, 항공장애등은 깜박인다
{
  const L = [...lamps]; for (const s of [1, -1]) { const end = s > 0 ? LEN.ne : LEN.sw; for (let i = 0, d = 14.2; d < end - 5; d += 28.4, i++) { const e = Math.abs(d - 250) < 7 ? d + 9 : d, p = at(s * e), k = (i + (s > 0 ? 1 : 0)) % 2 ? 1 : -1, w = k * 7.2; L.push([p.x - Math.sin(p.a) * w, p.z + G.road + 9.95, -(p.y + Math.cos(p.a) * w), 1.25, .74, .34, 0, .95]); } }
  for (const [x, zc, zt] of G.nodes) for (const k of [-1, 1]) L.push([x, zc + .3, k * 12.5, 0, 0, 0, 1.5, .62]);
  const node = (x, z) => { for (const k of [-1, 1]) { L.push([x, z - .2, k * 12.6, 0, 0, 0, 1.25, .75]); } }, P = G.panel, zt = x => at(x).z; for (let i = 1; i < 52; i += 2) node(-246 + i * P, zt(-246 + i * P)); for (const s of [-1, 1]) { for (let i = 1; i < 20; i += 2) node(s * (254 + i * P), zt(254 + i * P)); for (let i = 1; i < 36; i += 2) node(s * (486 + i * 10), zt(486 + i * 10)); }
  const g = glow(L.length); L.forEach((l, i) => setGlow(g, i, ...l)); scene.add(g);
}
const traffic = new Traffic(scene), boats = new Boats(scene), fire = new Fireworks(scene);

// ── 화면 합성과 조작
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .5, .9); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass());
const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, enablePan: false, minDistance: 30, maxDistance: 3200, autoRotate: false, zoomSpeed: .7, rotateSpeed: .5 });
let ratio = Math.min(devicePixelRatio, 1.5);
function size() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 58 : 36; const lift = $('#panel').offsetHeight * .40; camera.setViewOffset(w, h, 0, lift, w, h); camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); sea.size(w * ratio, h * ratio); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * ratio); } addEventListener('resize', size);
// 시점: 카메라 [x, 높이, y(해변 쪽 +)], 바라볼 곳, 흔들림 폭, 그림자 반경. ride는 차를 타고 달린다
const VIEWS = {
  '광안리 해변': { p: [-70, 7.4, 1216], t: [20, 40, 0], sway: .10, r: 620 }, '하늘에서': { p: [900, 235, -610], t: [40, 30, 40], sway: .5, r: 640 }, '주탑': { p: [88, 74, -232], t: [246, 56, 0], sway: .8, r: 260 },
  '상층 주행': { ride: -1, s: 640, h: 2.7, lane: 1.75, r: 260 }, '하층 주행': { ride: 1, s: -640, h: 2.4, lane: 1.75, r: 260 }, '다리 밑': { p: [128, 5, 46], t: [250, 34, -6], sway: .30, r: 230 }, '이기대에서': { p: [-1290, 96, -690], t: [130, 58, -20], sway: .12, r: 660 }
};
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]); let fly = null, view = '광안리 해변', auto = true, ride = 0, yaw = 0, pitch = 0, T = 0, shadowR = 620, shH = -9; const shC = new THREE.Vector3(1e9, 0, 0), cut = $('#cut');
const cutTo = f => { cut.style.transition = 'none'; cut.style.opacity = 1; f(); requestAnimationFrame(() => requestAnimationFrame(() => { cut.style.transition = ''; cut.style.opacity = 0; })); };
function go(n, instant) {
  const V = VIEWS[n], was = VIEWS[view]; view = n; keys.stop(); shadowR = V.r; yaw = pitch = 0; document.querySelectorAll('#views button[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n));
  if (V.ride) { ctl.enabled = false; fly = null; const f = () => { ride = q.has('s') && instant ? +q.get('s') : V.s; }; instant ? f() : cutTo(f); return; }
  const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1) p1.sub(t1).multiplyScalar(V.r > 500 ? 1.0 : 1.25).add(t1); if (instant || was.ride) { const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; instant ? f() : cutTo(f); return; }
  fly = { p0: camera.position.clone(), t0: ctl.target.clone(), p1, t1, u: 0 };
}
const btn = (box, label, fn, cls, title) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = () => fn(b); $(box).append(b); return b; };
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n; const spin = btn('#views', '자동 회전', b => { auto = !auto; b.setAttribute('aria-pressed', auto); }); spin.setAttribute('aria-pressed', true);
// 밤 조명: 연출과 색. '자동'이면 시각에 따라 바뀐다
const PAT = ['은은하게', '물결', '무지개', '반짝임', '음악 막대'], COL = { 보라: [[.55, .16, 1], [.95, .45, 1]], 파랑: [[.06, .30, 1], [.10, .90, 1]], 초록: [[.05, .95, .40], [.35, 1, .85]], 노랑: [[1, .62, .10], [1, .85, .45]], 빨강: [[1, .07, .05], [1, .30, .45]], 하양: [[1, .86, .68], [.80, .90, 1]] }, names = Object.keys(COL);
let pat = q.has('p') ? +q.get('p') : null, color = COL[q.get('c')] ? q.get('c') : null, curP = -1; const press = () => { document.querySelectorAll('#colors button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.c || null) === color)); document.querySelectorAll('#shows button[data-p]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.p === '' ? null : +b.dataset.p) === pat)); fb.setAttribute('aria-pressed', fire.on); }, toNight = () => { if (S.lamp < .5) hour = 20.5; };
btn('#shows', '자동', () => { pat = null; press(); }).dataset.p = ''; PAT.forEach((n, i) => { btn('#shows', n, () => { pat = i; press(); toNight(); }).dataset.p = i; }); const fb = btn('#shows', '불꽃놀이', () => { fire.on = !fire.on; press(); if (fire.on) toNight(); }); fire.on = q.get('fw') === '1';
btn('#colors', '자동', () => { color = null; press(); }); for (const n in COL) { const b = btn('#colors', '', () => { color = n; press(); toNight(); }, 'chip', n); b.dataset.c = n; b.style.setProperty('--c', `rgb(${COL[n][0].map(v => 255 * Math.pow(v, .45)).join(',')})`); } press();
let hour = q.has('t') ? +q.get('t') : 17.2, playing = !still; const range = $('#hour'), play = $('#play');
const setPlay = v => { playing = v; play.textContent = v ? '정지' : '재생'; play.setAttribute('aria-pressed', v); }; setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { hour = +range.value % 24; setPlay(false); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });
let drag = null; renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointermove', e => { if (!drag || !VIEWS[view].ride) return; yaw += (e.clientX - drag[0]) * .003; pitch = Math.max(-.5, Math.min(.9, pitch + (e.clientY - drag[1]) * .002)); drag = [e.clientX, e.clientY]; });

const w1 = new THREE.Vector3(), w2 = new THREE.Vector3(); let init = true;
function apply(dt) {
  setHour(hour); const n = U.uNight.value = S.night; U.uLamp.value = S.lamp; U.uCity.value = S.city; U.uBeacon.value = S.lamp * (1.5 + 12 * Math.pow(Math.max(0, Math.sin(U.uT.value * 2.2)), 6));
  U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, .4).addScaledVector(S.hor, .35).addScalar(.01);
  sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); sun.intensity = S.power * 1.0; sun.castShadow = S.power > .02; { const l = S.power * Math.max(0, S.sun.y) * S.col.y, a = Math.PI * scene.environmentIntensity * (.35 * S.hor.y + .65 * S.zen.y); uSunK.value = l / Math.max(.001, l + a); } sea.u.uSunC.value.copy(S.col).multiplyScalar(S.power); moon.intensity = .22 * n; const F = U.uFlash.value; flash.intensity = Math.min(1.2, (F.x + F.y + F.z) * .10) * n; flash.color.setRGB(F.x + .01, F.y + .01, F.z + .01).multiplyScalar(1 / Math.max(.01, F.x, F.y, F.z));
  renderer.toneMappingExposure = 1.0 + .12 * n; bloom.strength = .04 + .26 * S.lamp;
  if (Math.abs(hour - envH) > .25) { const e = pmrem.fromScene(envScene, .02, .1, 10); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = .72 + .28 * S.lamp; envH = hour; }
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const c = VIEWS[view].ride ? camera.position : ctl.target, far = c.distanceTo(shC); if (Math.abs(hour - shH) > .02 || far > shadowR * .3 || sun.shadow.camera.right !== shadowR) { shC.copy(c); const r = shadowR; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 3200 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0009; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(1600).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  const k = (hour + 6) % 24, ci = COL[color ?? names[Math.floor(k / 1.3) % 6]], pi = pat ?? [0, 1, 4, 0, 2, 3][Math.floor(k / .9) % 6], e = init ? 1 : 1 - Math.exp(-dt * 2.5); U.uC1.value.lerp(w1.set(...ci[0]), e); U.uC2.value.lerp(w1.set(...ci[1]), e);
  if (pi !== curP) { U.uPatA.value = curP < 0 ? pi : curP; U.uPatB.value = curP = pi; U.uPatMix.value = init ? 1 : 0; } U.uPatMix.value = Math.min(1, U.uPatMix.value + dt / 1.5); init = false;
  range.value = hour; const mm = Math.floor(hour * 60); $('#clock b').textContent = String(Math.floor(mm / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(mm % 60 / 10) * 10).padStart(2, '0'); $('#clock span').textContent = phase(hour);
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => Math.max(1.6, height(x, -z) + 1.8), box: [-2000, 2000, -1700, 1300, 700], walk: 11, max: 160, reach: 300, can: () => !fly && !VIEWS[view].ride, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
function move(dt) {
  const V = VIEWS[view];
  if (V.ride) {
    ride += V.ride * dt * 19; if (Math.abs(ride) > (ride * V.ride > 0 ? 1050 : 5000)) cutTo(() => { ride = V.s; }); const lv = V.ride < 0 ? G.road : G.low, put = (s, o, up) => { const p = at(s), l = V.lane * V.ride; return o.set(p.x - Math.sin(p.a) * l, p.z + lv + up, -(p.y + Math.cos(p.a) * l)); };
    put(ride, camera.position, V.h); put(ride + V.ride * 60, w1, V.h + (V.ride < 0 ? 7 : 1.2)); w2.copy(w1).sub(camera.position); w2.applyAxisAngle(camera.up, yaw); w2.y += pitch * 60; if (!drag) { yaw *= Math.exp(-dt * .5); pitch *= Math.exp(-dt * .5); } camera.lookAt(w1.copy(camera.position).add(w2)); ctl.target.copy(w1); camera.near = .3;
  } else {
    if (fly) { fly.u = Math.min(1, fly.u + dt / 2.6); const k = fly.u * fly.u * (3 - 2 * fly.u); camera.position.lerpVectors(fly.p0, fly.p1, k); camera.position.y += Math.sin(k * Math.PI) * Math.min(140, fly.p0.distanceTo(fly.p1) * .10); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (fly.u >= 1) fly = null; }
    // 물과 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
    const p = camera.position, r = p.distanceTo(ctl.target), g = Math.max(1.6, height(p.x, -p.z) + 1.8), lim = fly ? -1e3 : Math.min(g, 400); ctl.maxPolarAngle = Math.acos(Math.max(-.98, Math.min(.98, (lim - ctl.target.y) / r))); ctl.minDistance = V.r < 300 ? 30 : 60;
    ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); camera.near = Math.max(.5, Math.min(10, (Math.min(Math.abs(p.z) + Math.max(0, Math.abs(p.x) - 1100), 400)) * .02 + .3)); if (keys.free) camera.near = Math.min(camera.near, 2); if (view === '광안리 해변' || p.y < 12) camera.near = Math.min(camera.near, 1.2);
  }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0, slow = 0, fast = 0, frames = 0;
function draw() { sea.render(renderer, camera); comp.render(); }
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .35) % 24; traffic.update(dt, hour, T); boats.update(dt, T); fire.update(dt, S.lamp); move(dt); apply(dt); draw(); frames++;
  if (frames > 40 && !document.hidden) { slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = fast = 0; size(); } fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && ratio < Math.min(devicePixelRatio, 1.5)) { ratio += .25; fast = -30; size(); } }   // 느리면 해상도를 낮추고, 여유가 이어지면 되돌린다
  requestAnimationFrame(frame);
}
await loadBridge(); go(VIEWS[q.get('v')] ? q.get('v') : '광안리 해변', true); T = U.uT.value = 3; for (let i = 0; i < 90 && fire.on; i++) { setHour(hour); fire.update(.05, S.lamp); } traffic.update(.01, hour, 0); boats.update(.01, 0); move(.016); apply(.016); draw(); renderer.getContext().finish();
$('#msg').classList.add('done'); requestAnimationFrame(frame); window.__bridge = { get ratio() { return ratio; }, get frames() { return frames; }, get hour() { return hour; }, camera, ctl, renderer, scene };
