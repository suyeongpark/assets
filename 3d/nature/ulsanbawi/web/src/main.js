import * as THREE from 'three';
import { S, DATES, setHour, phase, elevation, sunrise } from './day.js';
import { U, std, NIGHTL, smooth } from './look.js';
import { sky, envMat, dome, starPx, turn } from './sky.js';
import { D, height, ground, rows } from './data.js';
import { build } from './land.js';
import { forest } from './forest.js';
import { Vapor } from './clouds.js';
import { Life } from './life.js';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, warm } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { Weather } from '../../../../shared/weather.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Kestrel } from '../../../../shared/hero/index.js';
// 짜임은 백록담의 main.js에서 가져왔다
const still = q.get('play') === '0', renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 120000); scene.add(sky, dome); renderer.setClearColor(0, 1);
const envLight = skyLight(renderer, scene, sky, envMat);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.castShadow = true; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x9fb8ff, 0); moon.position.set(.55, .60, -.42); scene.add(moon);
const parts = build(scene), plant = forest(scene), life = new Life(scene, sun);
// 장면은 늘 2번 판(MSAA)에 그리고, 뒤의 처리는 1번 판에서 한다
const { comp, bloom } = makeComposer(renderer, scene, camera, .3, .6, .95), vapor = new Vapor(camera); comp.renderTarget1.samples = 0; comp.renderTarget2.samples = 2; comp.renderTarget2.depthTexture = new THREE.DepthTexture(4, 4); const draw = () => { comp.readBuffer = comp.renderTarget2; comp.writeBuffer = comp.renderTarget1; comp.render(); }; comp.insertPass(vapor, 1); { const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w >> 1, h >> 1); }
const style = new Style({ comp, camera }); let hero;
const ctl = orbit(camera, renderer, { minDistance: 4, maxDistance: 26000, rotateSpeed: .5 });
const { px, size } = fitWindow({ renderer, comp, camera, draw, fov: tall => hero?.on ? hero.fov : tall ? 58 : 36, lift: .4, after: (w, h, r) => { starPx.value = r; grain(); } }); function grain() { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * starPx.value); }      // 한 화소가 차지하는 각. 화각이 바뀌면 다시 구한다

// ── 시점: 카메라 [x, y(북), 높이], 바라볼 곳, 그림자 반경, 흔들림
const on = (x, y, h) => [x, y, height(x, y) + h], [tx, ty, tz] = D.top, st = D.stone, CL = rows('climb', 3), WD = rows('woods', 3).map(p => [p[0], p[1], height(p[0], p[1])]), BU = D.buddha;
const VIEWS = {
  '미시령 쪽에서': { p: [1330, 640, 640], t: [-90, 60, 712], r: 1000, sway: .25 }, '하늘에서': { p: [-170, -1740, 1330], t: [0, 60, 660], r: 1100, sway: .4 }, '정상에서': { p: [tx + 2.6, ty - 1.9, tz + 1.9], t: [40, -30, 792], r: 420, sway: .10 }, '남쪽 벽 아래': { p: on(330, -640, 15), t: [335, -270, 672], r: 420, sway: .12 },
  '흔들바위': { p: [st[0] + 6.4, st[1] - 9.4, st[2] + 2.7], t: [st[0] - .4, st[1] + .6, st[2] + 1.9], r: 70, sway: .10 }, '신흥사': { p: [BU[0] + 34, BU[1] - 58, BU[2] + 15], t: [BU[0] - 60, BU[1] + 60, BU[2] + 16], r: 260, sway: .08 }, '속초와 동해': { p: [-1900, -1100, 1650], t: [900, 250, 960], r: 1200, sway: .15 }, '설악산 전체': { p: [-2700, -5000, 2600], t: [700, 1000, 640], r: 2600, sway: .3 }
};
const v3 = a => new THREE.Vector3(a[0], a[2], -a[1]); let fly = null, view = '미시령 쪽에서', auto = true, T = 0, shadowR = 900, shH = -99, drag = false, climb = null, rock = { a: 0, v: 0, push: 0, t: 0 };
let beside = false; function go(n, instant, over) {
  if (hero?.on) { hero.leave(); grain(); } const V = over ?? VIEWS[n]; view = n; beside = over === PUSH_AT; climb = null; markScene(); keys.stop(); shadowR = V.r; shH = -99; markView(over ? '' : n); const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1 && V.r > 800) p1.sub(t1).multiplyScalar(1.25).add(t1); const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; if (instant) return f(); if (camera.position.distanceTo(p1) > 500) return cutTo(f); fly = flight(camera, ctl.target, p1, t1);
}
const press = (box, v) => mark(`${box} button[data-s]`, b => b.dataset.s === String(v)); let hour = q.has('t') ? +q.get('t') : 9, playing;
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
const markScene = () => { climbBtn?.setAttribute('aria-pressed', climb?.w === CL); woodBtn?.setAttribute('aria-pressed', climb?.w === WD); }; let climbBtn, woodBtn;

// ── 계절과 날씨
const SEA = { 봄: [1, 0, 0, 0, 0], 여름: [0, 1, 0, 0, 0], 가을: [0, 0, 1, 0, 0], 겨울: [0, 0, 0, 1, 1] }, cur = [0, 0, 1, 0, 0]; let season = DATES[q.get('s')] ? q.get('s') : '가을', fadeS = 1;
const seasonStep = k => { SEA[season].forEach((v, i) => cur[i] += (v - cur[i]) * k); U.uSea.value.set(cur[0], cur[1], cur[2], cur[3]); };
const setSeason = (s, now) => { season = s; if (s !== '겨울') weather.leave('snow'); press('#seasons', s); envLight.reset(); shH = -99; if (now) seasonStep(1); else fadeS = 0; }; for (const s in DATES) btn('#seasons', 'season.' + s, () => { bare = false; setSeason(s); }).dataset.s = s;
// 눈은 겨울에 쓰던 것(uSnow)이 숲과 바위의 결까지 살리므로, 날씨 모듈의 눈은 쌓지 않고 그 양(weather.v.cover)을 따른다. bare: 눈을 골라서 온 겨울이라 아직 맨땅인지
let bare = false;
const weather = new Weather({ scene, camera, renderer, comp, ctl, U, sky: envLight, skies: [new THREE.Mesh(sky.geometry, envMat)], wide: true, city: [1, 0, .3], own: { 운해: {} }, start: q.get('wx') ?? q.get('x'), mist: () => 2.2, base: () => Math.min(height(camera.position.x, -camera.position.z), height(ctl.target.x, -ctl.target.z)),
  surface: ({ name }) => name === 'Water' ? { water: true } : { reflect: false, puddle: 0, snow: '0.' }, water: f => f.replace('vec3 col=mix(vec3(.005,.042,.088)*(uZen', 'vec3 col=mix(mix(vec3(.005,.042,.088),vec3(.022,.034,.042),uWxA.x*.7)*(uZen'),
  season: { get: () => season, set: s => { if (s === '겨울') bare = season !== s; setSeason(s); } }, day: { get: () => hour, set: h => { hour = h; shH = -99; }, elevation: h => elevation(h, season) },
  bow: () => { go('미시령 쪽에서', true); return { eye: [1250, 760, 900], to: [-60, 880, -40] }; },      // 동남쪽에서 바위벽 위로
  look: () => { if (hero.on || fly || climb) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; } });
vapor.sea = +(weather.name === '운해'); vapor.deep = () => weather.live ? weather.depth.value : null;
const setPlay = timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } }), look = { yaw: 0, pitch: 0 }; let mx = 0, my = 0;
renderer.domElement.addEventListener('pointerdown', e => { drag = true; mx = e.clientX; my = e.clientY; }); addEventListener('pointerup', () => drag = false); addEventListener('pointermove', e => { if (!drag || !climb) return; look.yaw += (e.clientX - mx) * .004; look.pitch = Math.max(-.9, Math.min(.9, look.pitch + (e.clientY - my) * .003)); mx = e.clientX; my = e.clientY; });
// ── 장면: 붉은 바위벽, 숲길 걷기, 계단 오르기, 흔들바위 밀기
const redWall = now => { hour = sunrise(DATES_KEY(), 3.2); setPlay(false); weather.set('clear'); go('붉은 바위벽', now, { p: [1500, 180, 700], t: [40, 40, 700], r: 1000, sway: .08 }); }, DATES_KEY = () => season;
const startWalk = (w, s, now) => { const f = () => { go('걷기', true, { p: w[s], t: w[s + 6], r: 240, sway: 0 }); climb = { w, s, yaw: null }; life.clear(w === CL ? 'climb' : 'woods', s); look.yaw = look.pitch = 0; ctl.enabled = false; markScene(); if (hour < 7 || hour > 17.5) hour = 10; }; now ? f() : cutTo(f); };
// 미는 사람은 바위의 북쪽에 있다. '흔들바위' 시점에서는 바위에 가려지므로 옆에서 본다
const PUSH_AT = { p: [st[0] - 9, st[1] + 4, st[2] + 2.7], t: [st[0] - .3, st[1] + .6, st[2] + 1.5], r: 70, sway: .10 }; const pushStone = () => { if (view !== '흔들바위' || !beside) { go('흔들바위', false, PUSH_AT); markView('흔들바위'); } rock.t = fly ? 6.5 : 5.2; };
btn('#scenes', 'scene.red', () => redWall(), '', 'scene.redTip'); woodBtn = btn('#scenes', 'scene.woods', () => climb?.w === WD ? go('흔들바위') : startWalk(WD, WD.length - 420), '', 'scene.woodsTip'); climbBtn = btn('#scenes', 'scene.stairs', () => climb?.w === CL ? go('정상에서') : startWalk(CL, D.krock - 14)); btn('#scenes', 'scene.push', pushStone);

// 새로 날 때 그림자를 그릴 곳: 새의 자리가 아니라 새가 내려다보는 앞쪽 땅. 높이 날수록 넓게 그려, 내리꽂아 다가가는 땅에 그림자가 미리 있게 한다
const aim = new THREE.Vector3(), SPAN = [520, 800, 1200]; function aimShade() {
  const p = hero.pos, up = Math.max(0, p.y - height(p.x, -p.z)), want = Math.max(SPAN[0], Math.min(SPAN[2], 400 + up * 1.3)), i = SPAN.indexOf(shadowR); if (i < 0) shadowR = SPAN[want > 1000 ? 2 : want > 660 ? 1 : 0]; else if (i < 2 && want > SPAN[i + 1]) shadowR = SPAN[i + 1]; else if (i && want < SPAN[i - 1] * 1.05) shadowR = SPAN[i - 1];
  const k = Math.min(up * .8, shadowR * .4); aim.set(p.x + Math.cos(hero.yaw) * k, 0, p.z - Math.sin(hero.yaw) * k); aim.y = height(aim.x, -aim.z);
}
function apply(dt) {
  setHour(hour, season); weather.update(dt, S); turn(weather.v.cloud < .6); follow(U, S, sun, .35); const n = S.night, sn = U.uSnow.value = Math.max(bare ? 0 : cur[4], weather.v.cover); U.uLow.value = S.low * weather.through; vapor.sea += ((weather.name === '운해') - vapor.sea) * Math.min(1, dt * .8);  if (fadeS < 1) { fadeS = Math.min(1, fadeS + dt * .6); seasonStep(fadeS >= 1 ? 1 : Math.min(1, dt * 4)); if (fadeS >= 1) envLight.reset(); }
  U.uSunC.value.copy(S.col).multiplyScalar(S.power); sun.intensity = S.power * (1 - .16 * sn); moon.intensity = .62 * n * (1 - .4 * sn) * weather.through;
  renderer.toneMappingExposure = (1.0 + .55 * n - .06 * S.low) * (1 - .14 * sn); bloom.strength = .24 * S.lamp + .10 * U.uLow.value * (S.sun.y > -.02 ? 1 : .3); bloom.enabled = bloom.strength > .004; vapor.enabled = bloom.enabled && !weather.live || vapor.sea > .012; envLight(hour, (.68 + .55 * n) * weather.air * (1 + .55 * weather.v.cover * weather.v.cloud * (1 - n)), S.low > .02 ? .09 : .3);
  if (plant(camera, !!climb || keys.free || hero.on, hero.on && S.night > .5 ? 640 : 900)) {      // 어두울 때 새로 날면 먼 나무를 줄여 빠르게 한다
    const r = shadowR; if (r < 500) shH = -99; }
  if (hero.on) aimShade(); const c = hero.on ? aim : ctl.target, r = shadowR; if (Math.abs(hour - shH) > (r > 800 ? .06 : .075) || c.distanceTo(sun.target.position) > r * .3 || sun.shadow.camera.right !== r) { Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: Math.max(20, 2300 - r * 3), far: 3700 + r * 3 }); sun.shadow.bias = -r * .0011 / (1400 + r * 6); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0010; sun.target.position.copy(c); sun.position.copy(S.sun); sun.position.y = Math.max(.03, sun.position.y); sun.position.multiplyScalar(3200).add(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  showTime(hour, 'clock.season', 1, { season: 'season.' + season, phase: 'phase.' + phase(hour) });
}
function shake(dt) {      // 흔들바위: 사람이 밀면 제자리에서 끄덕인다. 화면에서 보이도록 흔들림을 조금 키웠다
  rock.t = Math.max(0, rock.t - dt); const on = rock.t > .6 && view === '흔들바위'; rock.push += ((on ? .75 + .25 * Math.sin(T * 3.1) : 0) - rock.push) * Math.min(1, dt * 6); rock.v += (-9.6 * rock.a - .75 * rock.v + (on ? .16 * Math.sin(T * 3.1) : 0)) * dt; rock.a += rock.v * dt; const a = D.push[3]; parts.stone.rotation.set(Math.sin(a) * rock.a, 0, -Math.cos(a) * rock.a); if (Math.abs(rock.v) > .004) renderer.shadowMap.needsUpdate = true;
}
const solid = p => Math.hypot(p.x - st[0], p.z + st[1]) < 2.1 && p.y < st[2] + 3.2 || Math.hypot(p.x - BU[0], p.z + BU[1]) < 9.5 && p.y < BU[2] + 20;
const keys = moveKeys({ camera, ctl, ground: (x, z) => height(x, -z) + 1.7, solid, box: [-8000, 9000, -8000, 9000, 6000], look: [-9e9, 9e9, -9e9, 9e9], walk: 7, max: 220, reach: 500, can: () => !fly, onStart: () => { climb = null; markScene(); ctl.enabled = true; auto = false; spin.setAttribute('aria-pressed', false); shadowR = Math.max(shadowR, 420); } });
// 황조롱이 모드. 바위와 땅과 건물은 그리는 도형으로, 나무와 바위 덩이는 둥근 모양으로 부딪힘을 본다
let paused; hero = new Character({ Hero: Kestrel, label: '황조롱이 모드', box: '#scenes', scene, camera, renderer, ctl, sun, std, comp, emit: NIGHTL, solid: { meshes: () => { const L = []; scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index && (o.renderOrder === 2 || o.renderOrder === 3 || parts[o.name] === o && !/Lakes/.test(o.name))) L.push(o); }); return L; }, ground: (x, z) => ground(x, -z), gap: .8, round: plant.near }, bird: { perch: plant.perch },
  start: () => ({ at: [640, 742, -330], yaw: Math.atan2(-240, -640) }), limit: [-1500, 2200, -1450, 2450, 1250], onStart: () => { paused = { climb, r: shadowR }; climb = null; fly = null; keys.stop(); markScene(); shadowR = 0; shH = -99; }, onStop: () => { grain(); climb = paused.climb; shadowR = paused.r; shH = -99; if (climb) { life.clear(climb.w === CL ? 'climb' : 'woods', climb.s); ctl.enabled = false; markScene(); } } });
const dir = new THREE.Vector3(), coarse = U.uN.value; let fine;
function stepClimb(dt) {
  const CL = climb.w, n = CL.length - 6; climb.s = Math.min(n, climb.s + dt * (still ? 0 : .95)); const at = s => { s = Math.max(0, Math.min(CL.length - 1.001, s)); const k = s | 0, f = s - k; return CL[k].map((v, i) => v + (CL[k + 1][i] - v) * f); }, m = at(climb.s), a = at(climb.s + 7), yaw = Math.atan2(a[1] - m[1], a[0] - m[0]); if (climb.yaw === null) climb.yaw = yaw; let d = yaw - climb.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); climb.yaw += d * Math.min(1, dt * .9);
  const w = still ? 0 : 1, y = climb.yaw - look.yaw, pi = Math.atan2(a[2] - m[2], 7) * .45 + look.pitch; camera.position.set(m[0], m[2] + 1.72 + w * .035 * Math.sin(T * 5.4), -m[1]); dir.set(Math.cos(y) * Math.cos(pi), Math.sin(pi), -Math.sin(y) * Math.cos(pi)); ctl.target.copy(camera.position).addScaledVector(dir, 12); camera.lookAt(ctl.target); if (climb.s >= n) go(CL === WD ? '흔들바위' : '정상에서');
}
function move(dt) {
  U.uN.value = hero.on && fine || coarse; U.uVeil.value = hero.on ? hero.veil : 0; if (hero.on) { hero.update(dt); return grain(); }
  const V = VIEWS[view]; if (climb) { stepClimb(dt); if (climb) { camera.near = .15; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); return; } } if (fly) { glide(fly, dt, 2.3, camera, ctl.target, d => Math.min(120, d * .16)); const g = height(camera.position.x, -camera.position.z) + 1.4; if (camera.position.y < g) camera.position.y = g; if (fly.u >= 1) fly = null; }
  const p = camera.position, g = height(p.x, -p.z) + 1.3; ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, g); ctl.minDistance = shadowR < 100 ? 3.4 : 6; ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = (V?.sway ?? .06) * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); if (!keys.free && !fly) { const h = height(p.x, -p.z) + 1.2; if (p.y < h) p.y = h; }
  camera.near = Math.min(60, Math.max(.3, (p.y - g) * .10)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * (.05 + .22 * Math.min(1, Math.max(0, Math.abs(S.elev - 2) - 5) / 12)) * (climb ? .25 : 1)) % 24;       // 해가 뜨고 질 때는 천천히
  shake(dt); move(dt); life.update(dt, T, hour, rock.push, camera, climb && { n: climb.w === CL ? 'climb' : 'woods', s: climb.s }); apply(dt); draw(); px.tick(dt); requestAnimationFrame(frame);
}
setSeason(season, true); const v0 = q.get('v'); if (v0 === '붉은 바위벽') redWall(true); else if (v0 === '계단 오르기') startWalk(CL, q.has('k') ? +q.get('k') : D.krock - 14, true); else if (v0 === '숲길 걷기') startWalk(WD, q.has('k') ? +q.get('k') : WD.length - 420, true); else go(VIEWS[v0] ? v0 : '미시령 쪽에서', true); if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); go('', true, { p: c.slice(0, 3), t: c.slice(3, 6), r: c[6] || 900, sway: .05 }); }
T = U.uT.value = 3; move(.016); life.update(.01, 3, hour, 0, camera); apply(.016); const { rest } = await warm(renderer, scene, camera, comp, { draw }); draw(); renderer.getContext().finish(); ready(); rest.then(() => hero.prepare()).then(() => fine = smooth(renderer));      // 가까이서 볼 결을 미리 올려 둔다
 if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
if (import.meta.env.VITE_TEST) window.__scene = window.__dbg = { hero, style, weather, go, setSeason, get hour() { return hour; }, set hour(h) { hour = h; }, renderer, scene, camera, ctl, px, draw, comp, life, sun, U, D, height, rock };
