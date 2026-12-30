import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { G, at, LEN, EDGE, WALK, height } from './geo.js';
import { U, patch, std } from './look.js';
import { Character } from '../../../../shared/character/index.js';
import { Gull } from '../../../../shared/hero/index.js';
import { makeWeather } from './weather.js';
import { LIMIT, bridge, chunks, ground, water, wires, rounds, perch } from './solid.js';
import { sky, skyMat } from './sky.js';
import { Sea } from './sea.js';
import { buildLand, buildCity, buildWoods } from './city.js';
import { buildShore, even } from './shore.js';
import { Town, ROADS, half } from './town.js';
import { Folk } from './folk.js';
import { glow, setGlow } from './glow.js';
import { Boats } from './boats.js';
import { Fireworks } from './fireworks.js';
import glb from '../../gwangan_bridge.glb?inline';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, loadGlb, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, thicken } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { lightField, lit } from '../../../../shared/street.js';

const still = q.get('play') === '0';
const renderer = makeRenderer();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 40000); scene.add(sky);
const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.55); if(d.y<0.) c*=.62; gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 10초 넘게 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.52, .44, .62); scene.add(moon); const flash = new THREE.HemisphereLight(0xffffff, 0x223344, 0); flash.position.set(0, 1, 0); scene.add(flash);

// ── 땅과 도시
buildLand(scene); buildCity(scene); const light = lightField(), L = lit(std, light), shore = buildShore(scene, L), town = new Town(scene, std, L, light, sun, shore), folk = new Folk(scene, L, town), woods = buildWoods(scene, std, sun), boats = new Boats(scene);
// 물에 비쳐도 잘 보이지 않는 작은 것들은 비친 모습에서 뺀다
const sea = new Sea(scene, [folk.root, town.props.root, town.streets.root, town.alleys.root, town.lamps.root, town.cars.root, town.trees.root, woods.root, ...shore.userData.rails]), distant = []; for (const o of [shore, town.root, folk.root]) o.traverse(m => { if (m.userData.far) { m.boundingSphere ?? m.computeBoundingSphere?.(); distant.push([m, m.userData.far, m.boundingSphere.center, m.boundingSphere.radius]); } });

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
// 콘크리트의 얼룩과 물때, 도장면의 옅은 때
const STAIN = 'float st=texture2D(uN,vec2((vW.x+vW.z)*.09,vW.y*.012)).r, sp=texture2D(uN,vW.xz*.05+vW.y*.03).g; diffuseColor.rgb*=.78+.26*st+.14*sp; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.11,.08),smoothstep(2.6,.6,vW.y+st*1.6)*.75); if(uFly>0.){ float nd=distance(vW,cameraPosition); if(nd<60.){ vec2 q=abs(vN0.y)>.5?vW.xz:vec2(vW.x+vW.z,vW.y), jl=abs(fract(q/vec2(3.6,2.7))-.5)*vec2(3.6,2.7); diffuseColor.rgb*=1.+grain(q,nd)*.8-.16*smoothstep(.52,.80,texture2D(uN,q.yx*.61).b)*exp(-nd*.10)-.35*step(.5,vN0.y)*smoothstep(.022,.008,min(1.8-jl.x,1.35-jl.y))*exp(-nd*.06); } }', CLEAR = 'diffuseColor.a=smoothstep(.10,.55,vThin);';
const ALB = { Concrete: STAIN, Pier: STAIN, Anchor: STAIN, Asphalt: 'float a0=texture2D(uN,vec2(vW.x*.012,vW.z*.35)).r, a1=texture2D(uN,vW.xz*.7).g; diffuseColor.rgb*=.72+.34*a0+.30*a1; if(uFly>0.) diffuseColor.rgb*=1.+grain(vW.xz,distance(vW,cameraPosition))*1.3;', Tower: 'diffuseColor.rgb*=.93+.12*texture2D(uN,vec2((vW.x+vW.z)*.11,vW.y*.016)).r; if(uFly>0.) diffuseColor.rgb*=1.+grain(abs(vN0.y)>.5?vW.xz:vec2(vW.x+vW.z,vW.y),distance(vW,cameraPosition))*.35;', Frame: SHADE, DeckSteel: SHADE, Truss: SHADE, TrussLED: SHADE,
  Facade: 'if(abs(vN0.z)<.5){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.36,.40),step(.62,h21(floor(vec2(vW.y/2.42,vW.z/2.2))))*.5); }', Hanger: 'diffuseColor.a=clamp(pow(vThin,.5)*(1.+.5*uLamp),0.,1.);', Rail: CLEAR, Pole: CLEAR };
// 다리의 재질 스물을 셰이더 넷에 나눠 담고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 처음 열 때 만들 셰이더가 22개에서 6개로 준다. 하나로 다 합치면 화면을 채우는 주탑이 느려진다
const PART = 'uniform int uPart;\n', KITS = [['Tower'], ['Concrete', 'Pier', 'Anchor', 'Facade'], ['Hanger', 'Rail', 'Pole']], KIT = {};
const kit = n => { const L = KITS.find(k => k.includes(n)) ?? [...new Set([...Object.keys(EMIT), ...Object.keys(ALB)])].filter(n => !KITS.flat().includes(n)), pick = C => L.map((n, i) => C[n] ? `if(uPart==${i}){ ${C[n]} }` : '').filter(Boolean).join('\n else ');
  return KIT[L[0]] ??= { L, code: { pars: PART, vpars: PART, emit: pick(EMIT), albedo: pick(ALB), parts: pick(Object.fromEntries(Object.entries(THIN).map(([n, r]) => [n, thicken(r, n === 'Cable' ? .85 : n === 'Truss' || n === 'TrussLED' ? .5 : .62)]))) } }; };
async function loadBridge() {
  const g = await loadGlb(glb), seen = new Set(), bins = new Map(); g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; const k = m.geometry.uuid + m.material.uuid; if (!bins.has(k)) bins.set(k, { g: m.geometry, t: m.material, l: [] }); bins.get(k).l.push(m.matrixWorld.clone()); });
  for (const { g, t, l } of bins.values()) {
    const n = t.name.split('.')[0]; if (!seen.has(t)) { seen.add(t); t.emissive.set(0); t.side = THREE.DoubleSide; if (n === 'Marking') { t.polygonOffset = true; t.polygonOffsetFactor = -1; t.polygonOffsetUnits = -8; } const fade = n === 'Hanger' || n === 'Rail' || n === 'Pole'; if (fade) t.transparent = true;
      const { L, code } = kit(n); t.userData.kit = fade ? 'thin' : L === kit('Asphalt').L ? 'main' : ''; patch(t, code); const was = t.onBeforeCompile; t.onBeforeCompile = s => { was(s); s.uniforms.uPart = { value: L.indexOf(n) }; }; }
    const m = new THREE.InstancedMesh(g, t, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = !/Marking|Asphalt|Lamp|Beacon/.test(n); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); bridge(g, n, l);
  }
}
// ── 빛점: 가로등, 케이블밴드와 트러스 격점의 LED, 항공장애등은 깜박인다
{
  const L = []; for (const s of [1, -1]) { const end = s > 0 ? LEN.ne : LEN.sw; for (let i = 0, d = 14.2; d < end - 5; d += 28.4, i++) { const e = Math.abs(d - 250) < 7 ? d + 9 : d, p = at(s * e), k = (i + (s > 0 ? 1 : 0)) % 2 ? 1 : -1, w = k * 7.2; L.push([p.x - Math.sin(p.a) * w, p.z + G.road + 9.95, -(p.y + Math.cos(p.a) * w), 1.25, .74, .34, 0, .95]); } }
  for (const [x, zc, zt] of G.nodes) for (const k of [-1, 1]) L.push([x, zc + .3, k * 12.5, 0, 0, 0, 1.5, .62]);
  const node = (x, z) => { for (const k of [-1, 1]) { L.push([x, z - .2, k * 12.6, 0, 0, 0, 1.25, .75]); } }, P = G.panel, zt = x => at(x).z; for (let i = 1; i < 52; i += 2) node(-246 + i * P, zt(-246 + i * P)); for (const s of [-1, 1]) { for (let i = 1; i < 20; i += 2) node(s * (254 + i * P), zt(254 + i * P)); for (let i = 1; i < 36; i += 2) node(s * (486 + i * 10), zt(486 + i * 10)); }
  const g = glow(L.length); L.forEach((l, i) => setGlow(g, i, ...l)); scene.add(g);
}
const fire = new Fireworks(scene);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .5, .9);
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { minDistance: 30, maxDistance: 3200, rotateSpeed: .5 });
let hero, H = 800; const zoomPx = () => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / H; };
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : tall ? 58 : 36, lift: .4, after: (w, h, r) => { sea.size(w * r, h * r); H = h * r; zoomPx(); }, draw: () => draw() });
// 시점: 카메라 [x, 높이, y(해변 쪽 +)], 바라볼 곳, 흔들림 폭, 그림자 반경. ride는 차를 타고 달린다
const VIEWS = {
  '광안리 해변': { p: [-70, 7.4, 1216], t: [20, 40, 0], sway: .10, r: 620 }, '하늘에서': { p: [900, 235, -610], t: [40, 30, 40], sway: .5, r: 640 }, '해변 산책로': { walk: 1046, r: 110, sway: 0 }, '주탑': { p: [88, 74, -232], t: [246, 56, 0], sway: .8, r: 260 },
  '상층 주행': { ride: -1, s: 640, h: 2.7, r: 260 }, '하층 주행': { ride: 1, s: -640, h: 2.4, r: 260 }, '다리 밑': { p: [128, 5, 46], t: [250, 34, -6], sway: .30, r: 230 }, '이기대에서': { p: [-1290, 96, -690], t: [130, 58, -20], sway: .12, r: 660 }
};
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]); let fly = null, view = '광안리 해변', auto = true, yaw = 0, pitch = 0, T = 0, shadowR = 620, shH = -9; const shC = new THREE.Vector3(1e9, 0, 0);
function go(n, instant) {
  if (hero.on) { hero.leave(); low(); } const V = VIEWS[n], was = VIEWS[view]; view = n; keys.stop(); shadowR = V.r; yaw = pitch = 0; markView(n);
  if (V.ride) { ctl.enabled = false; fly = null; const f = () => town.seat(V.ride, q.has('s') && instant ? +q.get('s') : V.s); instant ? f() : cutTo(f); return; }
  if (V.walk) stroll(V, V.walk); const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1 && !V.walk) p1.sub(t1).multiplyScalar(V.r > 500 ? 1.0 : 1.25).add(t1); if (instant || was.ride) { const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; instant ? f() : cutTo(f); return; }
  fly = flight(camera, ctl.target, p1, t1);
}
// 해변 산책로: 사람 눈높이로 산책로를 걷는다. s: 서쪽 끝에서 걸어온 거리
const WAY = even(EDGE, 2), wayAt = s => { const f = Math.max(1, Math.min(WAY.length - 2.01, s / 2)), i = Math.floor(f), t = f - i, a = WAY[i], b = WAY[i + 1], c = WAY[Math.max(0, i - 9)], d = WAY[Math.min(WAY.length - 1, i + 11)], l = Math.hypot(d[0] - c[0], d[1] - c[1]), u = [(d[0] - c[0]) / l, (d[1] - c[1]) / l]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ...u]; };
let pace = 0; const END = WAY.length * 2, OFF = 4.2; function stroll(V, s) { pace = s; const [x, y, u, v] = wayAt(s); V.p = [x - v * OFF, y + u * OFF, WALK + 1.8].map((k, i, a) => a[[0, 2, 1][i]]); V.t = [x + u * 14.5 + v * 16, WALK + 2.9, y + v * 14.5 - u * 16]; }
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
// 밤 조명: 연출과 색. '자동'이면 시각에 따라 바뀐다
const PAT = ['은은하게', '물결', '무지개', '반짝임', '음악 막대'], COL = { 보라: [[.55, .16, 1], [.95, .45, 1]], 파랑: [[.06, .30, 1], [.10, .90, 1]], 초록: [[.05, .95, .40], [.35, 1, .85]], 노랑: [[1, .62, .10], [1, .85, .45]], 빨강: [[1, .07, .05], [1, .30, .45]], 하양: [[1, .86, .68], [.80, .90, 1]] }, names = Object.keys(COL);
let pat = q.has('p') ? +q.get('p') : null, color = COL[q.get('c')] ? q.get('c') : null, curP = -1; const press = () => { markColor(color); mark('#shows button[data-p]', b => (b.dataset.p === '' ? null : +b.dataset.p) === pat); fb.setAttribute('aria-pressed', fire.on); }, toNight = () => { if (S.lamp < .5) hour = 20.5; };
btn('#shows', 'ui.auto', () => { pat = null; press(); }).dataset.p = ''; PAT.forEach((n, i) => { btn('#shows', 'pattern.' + n, () => { pat = i; press(); toNight(); }).dataset.p = i; }); const fb = btn('#shows', 'pattern.불꽃놀이', () => { fire.on = !fire.on; press(); if (fire.on) toNight(); }); fire.on = q.get('fw') === '1';
colorChips(COL, n => { color = n; press(); if (n) toNight(); }, { rgb: c => c[0] }); press();
let hour = q.has('t') ? +q.get('t') : 17.2, playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
let drag = null; renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointermove', e => { if (!drag || !VIEWS[view].ride) return; yaw += (e.clientX - drag[0]) * .003; pitch = Math.max(-.5, Math.min(.9, pitch + (e.clientY - drag[1]) * .002)); drag = [e.clientX, e.clientY]; });

// 날씨. 무지개는 차에서는 돌아볼 수 없어 하늘에서 본다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, skies: [new THREE.Mesh(sky.geometry, envMat)], part: n => kit('Asphalt').L.indexOf(n), heads: () => light.heads, trees: () => [town.trees, woods], mirror: () => sea, day: { get: () => hour, set: h => { hour = h; }, elevation },
  picked: n => { if (n === 'rainbow' && VIEWS[view].ride && !hero.on) go('하늘에서', true); },
  bow: () => { go('하늘에서', true); return { eye: [300, 30, 634], to: [15, 76, 0], hour: 8.7 }; },      // 바다 쪽에서 다리와 해변의 건물 뒤로
  look: () => { if (hero.on || fly || VIEWS[view].ride) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; } });
const o3 = [0, 0, 0], w1 = new THREE.Vector3(), w2 = new THREE.Vector3(); let init = true;
function apply(dt) {
  setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night; U.uBeacon.value = S.lamp * (1.5 + 12 * Math.pow(Math.max(0, Math.sin(U.uT.value * 2.2)), 6));
  sun.intensity = S.power * 1.0; sea.u.uSunC.value.copy(S.col).multiplyScalar(S.power); moon.intensity = .22 * n * weather.through; const F = U.uFlash.value; flash.intensity = Math.min(1.2, (F.x + F.y + F.z) * .10) * n; flash.color.setRGB(F.x + .01, F.y + .01, F.z + .01).multiplyScalar(1 / Math.max(.01, F.x, F.y, F.z));
  renderer.toneMappingExposure = 1.0 + .12 * n; bloom.strength = .04 + .26 * S.lamp;
  envLight(hour, (.72 + .28 * S.lamp) * weather.air);
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const air = hero.on && hero.aim(top, SPAN), c = air ? air.at : VIEWS[view].ride || keys.free ? camera.position : ctl.target, far = c.distanceTo(shC); if (keys.free && !air) shadowR = [110, 260, 620].find(r => camera.position.y < r * .42) ?? 640; if (S.power > .02 && (Math.abs(hour - shH) > .02 || far > (air ? air.r : shadowR) * .3 || sun.shadow.camera.right !== (air ? air.r : shadowR))) { shC.copy(c); const r = air ? air.r : shadowR; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 3200 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0009; sun.target.position.copy(shC); sun.position.copy(S.sun).multiplyScalar(1600).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  const k = (hour + 6) % 24, ci = COL[color ?? names[Math.floor(k / 1.3) % 6]], pi = pat ?? [0, 1, 4, 0, 2, 3][Math.floor(k / .9) % 6], e = init ? 1 : 1 - Math.exp(-dt * 2.5); U.uC1.value.lerp(w1.set(...ci[0]), e); U.uC2.value.lerp(w1.set(...ci[1]), e);
  if (pi !== curP) { U.uPatA.value = curP < 0 ? pi : curP; U.uPatB.value = curP = pi; U.uPatMix.value = init ? 1 : 0; } U.uPatMix.value = Math.min(1, U.uPatMix.value + dt / 1.5); init = false;
  showTime(hour, 'phase.' + phase(hour));
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => Math.max(1.6, height(x, -z) + 1.8), box: [-2000, 2000, -1700, 1300, 700], walk: 3.2, max: 160, reach: 300, solid: p => town.solid(p), can: () => !fly && !VIEWS[view].ride, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
if (import.meta.env.VITE_TEST) { window.__keys = { camera, ctl, get free() { return keys.free; }, ground: (x, z) => Math.max(1.6, height(x, -z) + 1.8), solid: p => town.solid(p) }; window.__shadow = () => { shH = -9; }; window.__stroll = s => { const V = VIEWS['해변 산책로']; stroll(V, s); camera.position.copy(v3(V.p)); ctl.target.copy(v3(V.t)); }; window.__perf = { scene, town, folk, shore, woods, sea, renderer, px }; }
// 괭이갈매기 모드. 부딪힐 것과 앉을 자리는 solid.js에 있다. SPAN: 날 때 그림자 지도를 만들 반경[m]
const SPAN = [220, 400, 700, 1200], top = (x, z) => height(x, -z);
// 차에 타고 있었다면 새는 찻길 밖, 다리 옆 하늘에서 가던 쪽을 보며 시작한다
const outside = () => { const k = VIEWS[view].ride; if (!k) return; const p = [], t = []; town.spot(k, 0, 0, p); town.spot(k, 60, 0, t); const o = k < 0 ? 26 : 10; camera.position.set(p[0], p[1] + o, 34); ctl.target.set(t[0], p[1] + o - 12, 22); camera.lookAt(ctl.target); camera.updateMatrixWorld(); return true; };
hero = new Character({ Hero: Gull, label: '갈매기 모드', box: '#views', scene, camera, renderer, ctl, sun, std: (o, p) => std(o, { ...p, parts: p?.pre }), comp, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*vec3(.30,.26,.235);', clip: .8, bird: { swift: 50, top: 260, perch }, solid: { chunks: chunks({ shore, town, folk, roads: ROADS.map(r => [r.path, half(r)]) }), ground, water, round: rounds({ town, woods, folk, boats, fire }), wires }, limit: LIMIT,
  start: () => ({ at: [-150, 66, -150], yaw: -.35 }), home: was => was.position.z < -900 ? { at: [-130, 48, -520], yaw: -1.3, op: .02 } : null, before: outside, onStart: () => { fly = null; keys.stop(); shH = -9; U.uFly.value = 1; folk.tight = true; fire.shy = folk.shy = () => hero.pos; }, onStop: () => { low(); ctl.enabled = !VIEWS[view].ride; } });
function low() { shH = -9; U.uFly.value = 0; folk.tight = false; fire.shy = folk.shy = null; zoomPx(); }      // 끄거나 다른 시점으로 갈 때 날기에만 쓰는 것을 거둔다
function move(dt) {
  const V = VIEWS[view]; if (hero.on) { hero.update(dt); zoomPx(); return; }
  if (V.ride) {
    if (Math.abs(town.far(V.ride)) > 1050 && town.far(V.ride) * V.ride > 0) cutTo(() => town.seat(V.ride, V.s));
    town.spot(V.ride, 0, V.h, o3); camera.position.fromArray(o3); town.spot(V.ride, 60, V.h + (V.ride < 0 ? 7 : 1.2), o3); w1.fromArray(o3); w2.copy(w1).sub(camera.position); w2.applyAxisAngle(camera.up, yaw); w2.y += pitch * 60; if (!drag) { yaw *= Math.exp(-dt * .5); pitch *= Math.exp(-dt * .5); } camera.lookAt(w1.copy(camera.position).add(w2)); ctl.target.copy(w1); camera.near = .3;
  } else {
    if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(140, d * .10)); if (fly.u >= 1) fly = null; }
    // 물과 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
    const p = camera.position, g = Math.max(1.6, height(p.x, -p.z) + 1.8), lim = fly ? -1e3 : Math.min(g, 400); ctl.maxPolarAngle = polarAbove(camera, ctl.target, lim); ctl.minDistance = V.walk ? 3 : V.r < 300 ? 30 : 60;
    if (V.walk && auto && !fly && !drag && !still && !keys.free) { const a = wayAt(pace); pace += dt * 1.05; if (pace > END - 20) cutTo(() => { stroll(V, 280); camera.position.copy(v3(V.p)); ctl.target.copy(v3(V.t)); }); else { const b = wayAt(pace), k = [b[0] - b[3] * OFF - a[0] + a[3] * OFF, b[1] + b[2] * OFF - a[1] - a[2] * OFF]; p.x += k[0]; p.z -= k[1]; ctl.target.x += k[0]; ctl.target.z -= k[1]; } }
    ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); camera.near = Math.max(.5, Math.min(10, (Math.min(Math.abs(p.z) + Math.max(0, Math.abs(p.x) - 1100), 400)) * .02 + .3)); if (keys.free) camera.near = Math.min(camera.near, 2); if (view === '광안리 해변' || p.y < 12) camera.near = Math.min(camera.near, p.y < 9 ? .3 : 1.2);
  }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0;
// 바닷가와 시가지: 움직이는 것, 켜지는 등, 멀어서 보이지 않는 것 숨기기
function around(dt) {
  if (folk.weather(weather.v)) { shH = -9; weather.lidR = 0; }      // 파라솔을 거두거나 펴면 그림자와, 비와 눈을 가리는 깊이 맵을 다시 굽는다
  if (town.update(dt, camera, S.lamp, hour)) renderer.shadowMap.needsUpdate = true; if (woods.update(dt, camera)) renderer.shadowMap.needsUpdate = true; folk.update(dt, camera, hour, S.lamp, T); shore.userData.lit.uLit.value = S.lamp; for (const [m, far, c, r] of distant) m.visible = c.distanceTo(camera.position) - r < far;
}
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shH = -9; } sea.render(renderer, camera); comp.render(); }      // 해가 진 뒤에는 나무와 차가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .35) % 24; boats.update(dt, T); fire.update(dt, S.lamp); move(dt); apply(dt); around(dt); draw();
  px.tick(dt);
  requestAnimationFrame(frame);
}
await loadBridge(); go(VIEWS[q.get('v')] ? q.get('v') : '광안리 해변', true); T = U.uT.value = 3; for (let i = 0; i < 90 && fire.on; i++) { setHour(hour); fire.update(.05, S.lamp); } boats.update(.01, 0); setHour(hour); around(.001); move(.016); apply(.016); around(.016); const { rest } = await warm(renderer, scene, camera, comp, { draw }); draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { weather, go, get hour() { return hour; }, set hour(h) { hour = h; }, THREE, renderer, scene, camera, comp, ctl, sun, U, px, traffic: town.cars, town, folk, shore, woods, boats, fire, sea, hero, keys, style, S, height };
ready(); rest.then(() => hero.prepare()).then(() => sea.hidden.push(hero.shade.root, hero.mark)); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);      // 발밑 그림자와 내려앉을 자리의 고리는 물에 비치지 않는다
