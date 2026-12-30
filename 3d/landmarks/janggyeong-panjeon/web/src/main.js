import * as THREE from 'three';
import { S, setHour, phase, elevation, SEASON } from './day.js';
import { U, HEAD, patch, std, P, YH, HY, ZF, BAY } from './look.js';
import { terrain, forest } from './land.js';
import { BeamPass } from './beam.js';
import { floor, blocked, inside } from './solid.js';
import { flakes, birds, wind } from './life.js';
import modelGlb from '../../janggyeong_panjeon.glb?gz';
import printUrl from './data/print.png';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, loadGlb, warm, skipDark } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, milkyWay, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Calico } from '../../../../shared/hero/index.js';
import { AREA, FILL, shapes, ban, climb, trunks } from './cat.js';
import { makeWeather } from './weather.js';

skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .08, 16000);
const skyMat = skyMaterial(U, HEAD, { moon: '-.50,.46,.60', more: milkyWay('.55') }), sky = skyMesh(skyMat, 2000); scene.add(sky); const envLight = skyLight(renderer, scene, sky);
const sun = new THREE.DirectionalLight(0xffffff, 1), sc = sun.shadow.camera; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.50, .62, .60); scene.add(moon);

// ── 재질
const STONE = '{ vec3 an=abs(vN0); vec2 su=an.y>.6?vW.xz:(an.x>an.z?vW.zy:vW.xy); float a=texture2D(uN,su*.05).r, b=texture2D(uN,su*.33+.4).g, c=texture2D(uN,vec2(su.x*.8,su.y*.07)).b; diffuseColor.rgb*=(.80+.36*b)*mix(vec3(1.),vec3(.58,.57,.52),smoothstep(.50,.80,a*.6+c*.5)*(an.y>.6?.35:.7))*mix(vec3(1.),vec3(1.08,.98,.80),smoothstep(.45,.75,b)*.6); }';
const SHADE = {
  Stone: { albedo: STONE }, Paint: { albedo: 'diffuseColor.rgb*=.84+.30*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.5).r;' }, Dan: { albedo: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.062,.034)+diffuseColor.rgb*.30,indoor(vW));' }, Sign: {}, Lime: {}, Gold: { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(uLamp*.35+.02);' },
  // 바깥 나무는 비바람에 바래 잿빛이 돌고, 안쪽은 묵은 갈색이다
  Wood: { albedo: '{ float a=texture2D(uN,vec2(vW.x+vW.z,vW.y*.3)*.23).r, i=indoor(vW-normalize(vN0)*(gl_FrontFacing?1.:-1.)*-.10); vec3 g=vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15))); diffuseColor.rgb=mix(mix(diffuseColor.rgb,g*vec3(1.10,1.0,.88),.42)*(.78+.42*a),diffuseColor.rgb*(.80+.3*a),i); }' },
  Block: { albedo: 'diffuseColor.rgb*=.75+.5*texture2D(uN,vW.xz*.4+vW.y).r;' },
  Wall: { albedo: '{ float a=texture2D(uN,vec2(vW.x+vW.z,vW.y)*.11).r, b=texture2D(uN,vec2(vW.x+vW.z,vW.y*.35)*.6).g; diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.74,.58),smoothstep(.35,.75,a)*.6)*(.88+.20*b); }' },
  TileWall: { albedo: 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.4,.45,.15))),diffuseColor.rgb,.42)*.82; diffuseColor.rgb*=mix(vec3(.80,.80,.80),vec3(1.10,1.04,.96),texture2D(uN,vec2(vW.x+vW.z,vW.y)*.09).r);' },
  Tile: { albedo: '{ float a=texture2D(uN,vW.xz*.045).r, b=texture2D(uN,vW.xz*.6).g; diffuseColor.rgb*=mix(vec3(.80,.81,.82),vec3(1.12,1.08,.98),a)*(.72+.52*b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.135,.085),smoothstep(.66,.86,b*.7+a*.35)*.35); }' },
  Lamp: { emit: 'totalEmissiveRadiance+=vec3(1.,.62,.28)*uLamp*4.;' },
  Ground: { albedo: '{ float a=texture2D(uN,vW.xz*.05).r, b=texture2D(uN,vW.xz*.17).g, c=texture2D(uN,mat2(.8,.6,-.6,.8)*vW.xz*.47).b, gr=step(diffuseColor.r,diffuseColor.g); vec3 soil=diffuseColor.rgb*(.72+.30*a)*(.78+.4*b)*(.92+.16*c)*(1.+(grit(warp(vW.xz)*.53)*.75+grit(warp(vW.zx)*1.9)*1.0)*smoothstep(20.,3.,distance(vW,cameraPosition))), grass=mix(vec3(.060,.100,.022),vec3(.16,.125,.05),uSea.z*.5+uSea.w)*(.45+.9*b)*(.6+.8*c); grass=mix(grass,vec3(.30,.10,.22),step(.70,c)*step(.55,a)*uSea.x*.5); diffuseColor.rgb=mix(soil,grass,gr); }' },
  Carve: { albedo: '{ float h=dot(texture2D(map,vMapUv).rgb,vec3(.33)); diffuseColor.rgb*=mix(.55,1.9,smoothstep(.055,.14,h)); }', bump: '{ float s=.0013; vec2 e=vec2(1./2048.,1./800.); float h=dot(texture2D(map,vMapUv).rgb,vec3(.33)), a=dot(texture2D(map,vMapUv+vec2(e.x,0.)).rgb,vec3(.33)), b=dot(texture2D(map,vMapUv+vec2(0.,e.y)).rgb,vec3(.33)); vec3 t=normalize(dFdx(-vViewPosition)*dFdy(vMapUv).y-dFdy(-vViewPosition)*dFdx(vMapUv).y), u=normalize(cross(normal,t)); normal=normalize(normal+(t*(h-a)+u*(h-b))*2.2); }' }
};
const mats = {}, INNER = [], PARTS = [];
function material(src) {
  const n = src.name.split('.')[0]; if (mats[n]) return mats[n]; const m = src.clone(); m.side = THREE.DoubleSide; m.emissive.set(0); m.emissiveMap = null; m.transparent = false; m.depthWrite = true; if (m.map) m.map.anisotropy = 8; m.envMapIntensity = n === 'Tile' ? .8 : 1; return mats[n] = patch(m, SHADE[n] ?? {});
}
let block;
{
  const g = await loadGlb(modelGlb, true), bins = new Map(), c = new THREE.Vector3(); g.scene.updateMatrixWorld(true); block = g.scene.getObjectByName('Woodblock');
  g.scene.traverse(m => {
    if (!m.isMesh) return; let name = m.name; for (let o = m; o && o.parent; o = o.parent) if (o.name && !/^Haeinsa|^Scene/.test(o.name)) name = o.name; if (/^Woodblock/.test(name)) return;
    c.setFromMatrixPosition(m.matrixWorld); const inner = /^(Row|Rack|Partition|Altar)/.test(name), k = m.geometry.uuid + '|' + (inner ? Math.round(c.x / 6.05) + (c.z > 0 ? 'S' : 'B') : Math.round(c.x / 22) + ',' + Math.round(c.z / 22)); if (!bins.has(k)) bins.set(k, { g: m.geometry, m: material(m.material), l: [], inner, c: c.clone(), name, mat: m.material.name.split('.')[0] }); bins.get(k).l.push(m.matrixWorld.clone());
  });
  for (const { g, m, l, inner, c, name, mat } of bins.values()) { const o = new THREE.InstancedMesh(g, m, l.length); o.userData = { name, mat }; l.forEach((x, i) => o.setMatrixAt(i, x)); o.computeBoundingSphere(); o.castShadow = Math.hypot(c.x, c.z - 30) < 115; o.receiveShadow = true; PARTS.push(o); if (inner) { INNER.push([o, c.z > 0 ? 0 : 1]); o.castShadow = !/^Altar/.test(name); } scene.add(o); }
}
const land = terrain(scene), wood = await forest(scene), pave = new THREE.Mesh(FILL, land.material), fall = flakes(scene), fly2 = birds(scene), flow = wind(scene); pave.receiveShadow = true; pave.visible = false; scene.add(pave);

// ── 가까이 보는 경판 한 장과 찍어 낸 종이
const desk = new THREE.Group(), paper = new THREE.Group(); scene.add(desk); desk.visible = false; const BX = -BAY * 1.0, BY = -YH - 1.62, BZ = ZF + 1.52, SC = .9;
{
  block.traverse(o => { if (o.isMesh) { o.material = material(o.material); o.castShadow = o.receiveShadow = false; } }); block.position.set(0, -.119, 0); block.rotation.set(0, 0, 0); block.scale.setScalar(1); desk.add(block); desk.position.copy(P(BX, BY, BZ)); desk.scale.setScalar(SC); desk.rotation.set(0, -Math.PI / 2, 0);
  const t = await new THREE.TextureLoader().loadAsync(printUrl); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const W = .62, H = .238, geo = new THREE.PlaneGeometry(W, H, 40, 1); geo.translate(-W / 2, 0, 0); for (let i = 0, u = geo.attributes.uv; i < u.count; i++) u.setX(i, 1 - u.getX(i)); const mt = std({ map: t, side: THREE.DoubleSide, roughness: .9 }, { snow: false, vpars: 'uniform float uCurl;' }); mt.name = 'Paper'; const old = mt.onBeforeCompile; U.uCurl = { value: 0 }; mt.onBeforeCompile = s => { old(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z+=sin(position.x/-.62*3.1416)*.10*uCurl;'); };
  const m = new THREE.Mesh(geo, mt); paper.add(m); paper.position.set(W / 2 + .001, 0, .0165); desk.add(paper); paper.visible = false;
}
const lampB = new THREE.PointLight(0xffd9a8, 0, 2.2, 1.6); scene.add(lampB); lampB.position.copy(P(BX - .8, BY - .30, BZ + .55));

// ── 화면과 시점
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .55, .9), beam = new BeamPass(camera, sun, comp), ctl = orbit(camera, renderer, { autoRotate: true, rotateSpeed: .5 }), note = $('#note'); comp.insertPass(beam, 1);
const style = new Style({ comp, camera }); let hero;
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : tall ? 60 : 40, draw: () => draw() });
// [카메라, 바라볼 곳, 거리 범위, 좌우로 도는 폭(도, 0이면 한 바퀴), 설명]
const A1 = -YH - 1.62, VIEWS = {
  '판전 전경': [[-41, -45, 14], [2, -9, 1.2], [14, 90], 16, '팔만대장경판을 두는 네 채의 창고. 앞이 수다라장, 뒤가 법보전, 양 끝에 동·서사간전이 있다.'],
  '보안문': [[-10.5, -37, -2.4], [.5, -20.5, .4], [6, 30], 14, '돌계단 위의 문. 현판은 팔만대장경(八萬大藏經), 안쪽은 보안당(普眼堂)이다.'],
  '안마당': [[-22, -1.2, 1.75], [6, 4.4, 2.5], [4, 40], 8, '왼쪽이 법보전의 앞벽, 오른쪽이 수다라장의 뒷벽. 앞벽은 아래 창이, 뒷벽은 위 창이 크다.'],
  '판가 사이': [[-10.6, A1, ZF + 1.55], [-7.6, A1 - .12, ZF + 1.42], [.6, 5], 5, '오후 해가 앞벽 살창으로 들어 흙바닥에 살 무늬를 놓는다. 시각과 계절을 바꾸면 자리가 옮겨 간다.'],
  '경판 한 장': [[BX - .82, BY, BZ + .03], [BX, BY, BZ], [.35, 1.3], 14, '글자는 좌우를 뒤집어 새긴다. 새긴 글은 반야심경이고, 글씨와 줄 나눔은 실제 경판을 옮긴 것이 아니라 새로 짠 것이다.'],
  '바람길': [[27, -4.5, 8.0], [-4, .2, 1.9], [10, 60], 9, '판전을 잘라 본 모습. 바람이 앞벽의 큰 아래 창으로 들어와 판가를 돌아 뒷벽의 큰 위 창으로 나간다. 흐름은 설명을 위한 그림이다.'],
  '앞마당': [[-9.5, -95, -7.0], [4.5, -56, -3.2], [10, 50], 10, '대적광전과 정중삼층석탑. 장경판전은 대적광전 뒤 높은 단에 있다.'],
  '하늘에서': [[34, -200, 46], [-12, -24, 33], [60, 420], 50, '가야산 자락의 해인사. 봉우리는 북쪽의 상왕봉과 칠불봉이다.']
};
let fly = null, view = '판전 전경', base = 0, dir = -1, walk = null, windOn = false, printOn = false, curl = 0, snapH = -9; const v = new THREE.Vector3(), keep = v.clone(), mode0 = v.clone();
const narrow = () => innerWidth < innerHeight;
function go(n, instant) {
  const [p, t, [a, b], , txt] = narrow() && n === '바람길' ? [[9.5, -10.6, 5.2], [-4, -12.2, 2.3], [6, 60], 9, VIEWS[n][4]] : VIEWS[n], was = inside(camera.position.x, -camera.position.z, camera.position.y), p1 = P(...p), t1 = P(...t), into = inside(p[0], p[1], p[2]); hero?.leave(); endWalk(); keys.stop(); view = n; note.textContent = txt; setWind(n === '바람길'); if (n !== '경판 한 장') setPrint(false);
  if (narrow() && into < 0 && n !== '바람길') p1.sub(t1).multiplyScalar(n === '안마당' || n === '보안문' ? 1.05 : 1.45).add(t1); if (narrow() && n === '경판 한 장') p1.sub(t1).multiplyScalar(1.45).add(t1);
  ctl.minDistance = .1; ctl.maxDistance = 900; const jump = !instant && (was >= 0 || into >= 0) && camera.position.distanceTo(p1) > 4; const set = () => { fly = { ...flight(camera, ctl.target, p1, t1, instant || jump), a, b }; if (instant || jump) { camera.position.copy(p1); ctl.target.copy(t1); reach = 1; adapt(1); } }; jump ? cutTo(set) : set(); base = Math.atan2(p1.x - t1.x, p1.z - t1.z); markView(n);
}
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = toggle('#views', '자동 회전', true, () => ctl.autoRotate = !ctl.autoRotate);
// ── 계절
const SEA = { 봄: [1, 0, 0, 0], 여름: [0, 1, 0, 0], 가을: [0, 0, 1, 0], 겨울: [0, 0, 0, 1] }; let season = SEASON[q.get('s')] ?? '가을', snow = 0; const seaV = new THREE.Vector4();
const setSeason = (n, now) => { season = n; mark('#seasons button', b => b.dataset.s === n); snapH = -9; envLight.reset(); if (now) { U.uSea.value.set(...SEA[n]); snow = n === '겨울' ? 1 : 0; } }; for (const n in SEASON) btn('#seasons', n, () => { if (n !== '겨울') weather.leave('snow'); cutTo(() => setSeason(n, true)); }).dataset.s = n;
// ── 보기: 안내 걷기, 찍어 보기
const EYE = 1.6, ROUTE = [[0, -40, 0], [0, -33, 0], [0, -22.5, 0], [0, -18.6, 0], [0, -14.2, 0], [.9, A1, 0], [4.5, A1, 0], [13, A1, 1], [15.5, A1, 2], [9, A1, 0], [.9, A1, 0], [0, -11.6, 0], [0, -7.6, 0], [-3.5, -2.2, 3], [-1, 1.5, 0], [0, 6.6, 0], [0, 9.2, 0], [-.9, YH - 1.62, 0], [-4.5, YH - 1.62, 0], [-13, YH - 1.62, 4], [-16, YH - 1.62, 0]].map(([x, y, k]) => [P(x, y, 0), k]);
const LOOK = { 1: [.8, -1.1], 2: [-1, -.55], 3: [-.4, .8], 4: [-.8, -1.1] }, curve = new THREE.CatmullRomCurve3(ROUTE.map(r => r[0]), false, 'centripetal'), LEN = curve.getLength(), aim = v.clone(), want = v.clone(); let eyeZ = 0;
const wb = toggle('#shows', '걷기', false, () => { if (walk) { endWalk(); go('판가 사이'); return false; } cutTo(() => { hero.leave(); keys.stop(); setWind(false); setPrint(false); fly = null; walk = { d: 0 }; eyeZ = -9; aim.set(0, 0, 0); mark('#views button[data-v]', () => false); note.textContent = '돌계단에서 보안문, 수다라장, 안마당, 법보전으로 걷는다.'; }); return true; });
const endWalk = () => { if (walk) { walk = null; wb.setAttribute('aria-pressed', false); } };
const pb = toggle('#shows', '찍어 보기', false, () => { const on = !printOn; if (on && view !== '경판 한 장') go('경판 한 장'); setPrint(on); return on; });
function setPrint(on) { printOn = on; pb.setAttribute('aria-pressed', on); if (on) { paper.visible = true; if (curl < .02) curl = 0; const w = narrow() ? 2.1 : 1.32, y = BY - .32; fly = { ...flight(camera, ctl.target, P(BX - w, y, BZ + .04), P(BX, y, BZ)), a: .35, b: 2.2 }; note.textContent = '먹을 묻힌 판에 종이를 대고 문지른 뒤 넘기면 바르게 읽힌다. 새긴 글은 반야심경이고, 실제 경판의 글씨를 옮긴 것이 아니다.'; } }
function setWind(on) { windOn = on; }
let hour = q.has('t') ? +q.get('t') : 15.6, playing; const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: x => { playing = x; }, onHour: h => { hour = h; } });
// 날씨. 눈을 고르면 겨울이 되고, 겨울의 눈은 날씨의 눈으로 바뀐다. 무지개를 볼 때는 가까운 곳을 바라보게 해서 고개만 돌린다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, crowns: () => wood.bare, season: { get: () => season, set: n => cutTo(() => setSeason(n, true)) }, day: { get: () => hour, set: h => { hour = h; }, elevation: h => elevation(h, season) },
  // 법보전과 안마당 위로 아침 무지개가 선다. 철마다 해가 뜨는 쪽이 달라 서는 자리도 다르다. 해가 20도쯤일 때라야 띠가 서쪽 산 위로 솟고 화면에도 들어온다
  bow: () => { const k = ['봄', '여름', '가을', '겨울'].indexOf(season); let h = 12; while (elevation(h, season) > [21, 21, 23, 20][k]) h -= .05; return { eye: [[36, 14, -28], [24, 14, -34], [48, 10.5, -14], [48, 10.5, -14]][k], to: [[2, 17, 9], [0, 17, 8], [2, 15.2, 5], [-.5, 15.6, -3]][k], hour: h }; },
  look: () => { if (hero.on || walk || inn > .5 || fly || windOn) return false; ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); ctl.minDistance = .1; ctl.target.sub(camera.position).setLength(3).add(camera.position); return true; } });
// 고양이 모드. 부딪힐 것과 다닐 곳은 cat.js에 있다. 판전 안을 보고 있었으면 그 통로에서 시작하고, 끝내면 보던 자리로 돌아온다
let kept = null; const toDoor = () => {
  const p = camera.position; kept = { p: p.clone(), t: ctl.target.clone(), wind: windOn, print: printOn, note: note.textContent };
}, home = () => { const k = kept; kept = null; if (!k) return; camera.position.copy(k.p); ctl.target.copy(k.t); setWind(k.wind); if (k.print) setPrint(true); note.textContent = k.note; reach = 1; };
let hard; const forms = () => hard ??= shapes(PARTS, land);
// 멀리서 켜면 대적광전 뒤의 마당에서 수다라장과 보안문을 올려다보며 시작한다
const YARD = { at: [-22, -5.5, 41], yaw: 0.87, op: -.28 };
hero = new Character({ Hero: Calico, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: (a, b) => std(a, { ...b, snow: false }), emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*vec3(.30,.26,.235);', comp, solid: { meshes: () => forms().walls, roofs: () => forms().tiles, cell: 8, area: AREA.map((v, i) => v + (i % 2 ? 10 : -10)), round: trunks(wood.trees) }, limit: [AREA[0] + 1, AREA[1] - 1, AREA[2] + 1, AREA[3] - 1], ban, cat: { low: .7, climb, fall: -30 },
  home: was => was.position.y > 11 ? YARD : null, start: () => YARD, before: toDoor, onStart: () => { if (fly) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } endWalk(); keys.stop(); setWind(false); setPrint(false); note.textContent = ''; pave.visible = true; }, onStop: home });
const keys = moveKeys({ camera, ctl, ground: (x, z) => floor(x, -z) + 1.35, box: [-150, 150, -90, 185, 110], walk: 1.5, max: 30, reach: 12, can: () => !fly, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); endWalk(); }, solid: p => blocked(p.x, -p.z, p.y) });

let inn = 0, exposure = 1; function adapt(k) { const p = camera.position, h = hero?.on ? hero.pos : p, i = inside(h.x, -h.z, h.y + .1) >= 0 ? 1 : 0; inn += (i - inn) * k; U.uIn.value = inn; }
const SHAD = { r: 0 };
function shadows() {                                             // 실내에서는 둘레만 촘촘하게, 바람길은 단면 둘레, 밖에서는 절 전체
  const p = camera.position, i = inn > .5, r = i ? 11 : view === '바람길' && !keys.free && !hero.on ? 34 : p.y > 45 ? 104 : 74; v.subVectors(ctl.target, p).normalize();
  const cx = i ? p.x + v.x * 6 : 0, cz = i ? p.z + v.z * 2 : r > 40 ? 26 : 0; if (r !== SHAD.r || i && Math.hypot(cx - SHAD.x, cz - SHAD.z) > 1.5) { Object.assign(SHAD, { r, x: cx, z: cz }); Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 40, far: 560 }); sc.updateProjectionMatrix(); sun.target.position.set(cx, i ? 1 : 0, cz); sun.shadow.bias = i ? -.00006 : -.0003; sun.shadow.normalBias = i ? .012 : .06; snapH = -9; }
  sun.position.copy(S.sun).multiplyScalar(300).add(sun.target.position); if (Math.abs(hour - snapH) > (i ? .02 : .06)) { renderer.shadowMap.needsUpdate = true; snapH = hour; sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sun.shadow.updateMatrices(sun); }
  U.uSM.value.copy(sun.shadow.matrix);
}
function apply(dt = 0) {
  setHour(hour, season); weather.update(dt, S); follow(U, S, sun, .4); const n = S.night, wx = weather.v, fair = weather.name === 'clear' && !weather.live; U.uSunCol.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power * .95; moon.intensity = .40 * n * (1 - inn) * weather.through;
  seaV.set(...SEA[season]); U.uSea.value.lerp(seaV, .2); snow += ((season === '겨울' ? 1 : 0) - snow) * .2; U.uSnow.value = snow * (1 - Math.max(wx.wet, wx.cover)) * (weather.name === 'snow' && weather.back !== '겨울' ? 0 : 1); U.uPowder.value = Math.max(U.uSnow.value, season === '겨울' ? wx.cover : 0); U.uBare.value = season === '겨울' ? 1 : 0;
  const k = season === '겨울' ? 3 : season === '가을' ? 2 : 1; fall.m.uniforms.uKind.value = k; fall.o.visible = season !== '여름' && (fair || k < 3); fall.o.geometry.instanceCount = k === 3 ? 1500 : k === 2 ? 170 : 220; fall.m.uniforms.uLit.value.copy(S.hor).multiplyScalar(.8).addScaledVector(U.uSunCol.value, .22).addScalar(.16 * n); fall.m.uniforms.uC.value.copy(camera.position);
  shadows(); exposure = (.98 + .42 * n) * (1 + inn * (.75 + 1.0 * (1 - S.lamp)) * (1 - n * .55)); renderer.toneMappingExposure = exposure; bloom.strength = .05 + .16 * S.lamp + .05 * inn; envLight(hour, .9 * (season === '겨울' ? 1.05 : 1) * weather.air); showTime(hour, phase(hour) + ' · ' + season);
}
size(); let last = 0, reach = 1;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt; if (playing) hour = (hour + dt * (inn > .5 ? .16 : .42)) % 24; adapt(1 - Math.exp(-dt * 5)); apply(dt); step(dt); px.tick(dt); requestAnimationFrame(frame);
}
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; snapH = -9; } comp.render(); }      // 해가 진 뒤에는 나무가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function step(dt, paint = draw) {
  if (hero.on) hero.update(dt); else pave.visible = false;
  if (fly) { glide(fly, dt, 2.4, camera, ctl.target, d => Math.min(24, d * .3)); if (fly.u >= 1) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } }
  U.uCut.value = windOn && !keys.free ? -BAY * .93 : 99; flow.visible = windOn && !keys.free;
  const ip = camera.position; for (const [o, k] of INNER) o.visible = windOn || Math.abs(ip.x) < 60 && Math.abs(ip.z - (k ? -YH : YH)) < 24;
  desk.visible = view === '경판 한 장' && !walk && !keys.free && !hero.on || desk.visible && ip.distanceTo(desk.position) < 3 && !walk; lampB.intensity = desk.visible ? 1.1 - .5 * S.night : 0;
  curl += ((printOn ? 1 : 0) - curl) * (1 - Math.exp(-dt * 1.5)); if (!printOn && curl < .01) paper.visible = false; paper.rotation.y = curl * (Math.PI - .28); U.uCurl.value = Math.sin(curl * Math.PI);
  if (hero.on) ; else if (walk) {
    walk.d += dt * (inn > .5 ? .85 : 1.35); if (walk.d >= LEN) { cutTo(() => { walk && (walk.d = 0); eyeZ = -9; aim.set(0, 0, 0); }); walk.d = 0; }
    const u = walk.d / LEN; curve.getPointAt(u, v); const f = floor(v.x, -v.z); eyeZ = eyeZ < -8 ? f : eyeZ + (f - eyeZ) * (1 - Math.exp(-dt * 6)); camera.position.set(v.x, eyeZ + EYE + Math.sin(walk.d * 4.4) * .018, v.z); curve.getPointAt(Math.min(1, u + 2.4 / LEN), want); want.sub(v).setY(0).normalize();
    let best = 9, kind = 0; for (const [p, k] of ROUTE) { const d = Math.hypot(p.x - v.x, p.z - v.z); if (k && d < best) { best = d; kind = k; } } const w = kind ? Math.max(0, 1 - best / 3.2) : 0; if (w > 0) { const [lx, ly] = LOOK[kind]; want.x += lx * w; want.z -= ly * w; } want.y = walk.d < 14 ? .16 : -.04 - w * .10; want.normalize(); aim.lengthSq() ? aim.lerp(want, 1 - Math.exp(-dt * 1.8)).normalize() : aim.copy(want); ctl.target.copy(camera.position).addScaledVector(aim, 3); camera.lookAt(ctl.target);
  } else {
    const arc = VIEWS[view][3]; if (arc) { let d = ctl.getAzimuthalAngle() - base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > arc * Math.PI / 180) dir = 1; if (d < -arc * Math.PI / 180) dir = -1; } else dir = -1;
    ctl.autoRotateSpeed = dir * (arc ? .28 : .7); ctl.maxPolarAngle = 1.86; const ar = ctl.autoRotate; if (fly) ctl.autoRotate = false; ctl.enabled = !fly; keys.move(dt); ctl.update(); ctl.autoRotate = ar;
  }
  keep.copy(camera.position); if (!fly && !walk && !keys.free && !hero.on && !q.has('cam')) {   // 바라볼 곳에서 카메라까지 가다가 막히면 그 앞에 멈춘다
    let ok = 1; for (let i = 60; i >= 14; i--) { v.lerpVectors(ctl.target, keep, i / 60); ok = i / 60; if (!blocked(v.x, -v.z, v.y) && v.y > floor(v.x, -v.z) + .25) break; } if (view === '바람길') ok = 1; reach += (ok - reach) * (ok < reach ? .5 : .06); if (Math.abs(reach - 1) > 1e-3) camera.position.lerpVectors(ctl.target, keep, reach);
  }
  for (const o of PARTS) { const s = o.boundingSphere; o.renderOrder = Math.max(0, Math.round((s.center.distanceTo(camera.position) - s.radius) * 2)) / 2; }   // 가까운 것부터 그려 가려질 곳을 셈하지 않는다
  wood.update(camera, false, inn > .5); beam.enabled = inn > .02 && S.power > .02; fly2(U.uT.value, S.night < .5 && inn < .5 && weather.v.rain + weather.v.snow < .1); paint(); camera.position.copy(keep);
}
go(VIEWS[q.get('v')] ? q.get('v') : '판전 전경', true); camera.position.copy(fly.p1); ctl.target.copy(fly.t1); ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(P(c[0], c[1], c[2])); ctl.target.copy(P(c[3], c[4], c[5])); fly = null; ctl.autoRotate = false; ctl.minDistance = .1; if (q.get('f')) note.textContent = ''; } if (q.get('print')) { setPrint(true); curl = +q.get('print'); } if (q.get('spin') === '0') { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }
if (q.get('walk')) { wb.click(); walk = { d: +q.get('walk') }; }
setSeason(season, true); adapt(1); apply(); wood.update(camera, true, inn > .5); step(.001, () => {}); const { rest } = await warm(renderer, scene, camera, comp, { draw }); step(.001); renderer.getContext().finish(); ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__page = { hero, weather, style, keys, wood, shapes: forms, S, get view() { return view; }, get windOn() { return windOn; }, set hour(h) { hour = h; }, U, PARTS, renderer, scene, camera, ctl, get px() { return px.ratio; }, comp, step, VIEWS, go, blocked, floor, inside };
