import * as THREE from 'three';
import { S, setHour, phase, elevation } from './day.js';
import { G, SW, SE, at, height, nearRoad } from './geo.js';
import { U, patch, std } from './look.js';
import { sky, skyMat } from './sky.js';
import { Sea } from './sea.js';
import { buildLand, buildCity, buildPort, buildAirport, lighthouse } from './land.js';
import { glow, setGlow } from './glow.js';
import { Traffic } from './traffic.js';
import { Ships } from './ships.js';
import { Planes } from './planes.js';
import glb from '../../incheon_bridge.glb?gz';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, loadGlb, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, colorChips, markColor, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { follow, thicken } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Character } from '../../../../shared/character/index.js';
import { Gull } from '../../../../shared/hero/index.js';
import { makeWeather } from './weather.js';
import { LIMIT, roof, bridge, chunks, ground, water, wires, rounds, perch } from './solid.js';

const TEST = import.meta.env.VITE_TEST;
const still = q.get('play') === '0';
const renderer = makeRenderer();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 42000); scene.add(sky);
const envMat = skyMat.clone(); envMat.uniforms = U; envMat.fragmentShader = envMat.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.6); if(d.y<0.) c*=.60; gl_FragColor=vec4(c,1.);'); const envLight = skyLight(renderer, scene, sky, envMat);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; scene.add(sun, sun.target); const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.42, .46, .60); scene.add(moon);

// ── 땅, 도시, 항만, 공항
const lights = [], hidden = []; buildLand(scene); const { posco, inside } = buildCity(scene); buildPort(scene, lights); buildAirport(scene, lights); const lh = lighthouse(scene);

// ── 다리: Blender에서 만든 모델. 같은 메시는 한 번에 그리고, 밤에는 재질마다 조명을 입힌다
const pool = `float s0=abs(vW.x), pl=s0<740.?exp(-pow(abs(fract((s0-25.)/50.+.5)-.5)*50.,2.)*.0055)*1.05+.22:.72;`;
const EMIT = {
  Cable: 'float hu=max(0.,vW.y-zroad(vW.x)); totalEmissiveRadiance+=uC2*uLamp*fan(vW)*(.13+.92*exp(-hu/38.)+.20*smoothstep(110.,150.,hu));',
  Pylon: `float y=vW.y, T=77.; float a=y>T?.20+1.15*exp((T-y)/30.)+.55*exp(-pow((y-172.)/20.,2.))+.75*smoothstep(214.,236.,y):.16+1.05*exp((13.-y)/15.)+.30*exp((y-70.)/6.); a*=.60+.26*abs(vN0.x)+.35*(texture2D(uN,vW.yz*.02).r-.5); totalEmissiveRadiance+=diffuseColor.rgb*1.7*mix(uC1,vec3(1.),smoothstep(222.,238.,y)*.8)*a*uLamp;`,
  Pier: 'float pk=step(abs(vW.x),760.); totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(1.,.80,.52)*.10,mix(vec3(1.,.86,.64),uC1,.35)*(.10+.75*exp((5.-max(vW.y,5.))/12.)),pk)*uLamp;',
  Steel: 'float ed=smoothstep(16.2,16.6,abs(vW.z))*step(abs(vW.x),741.); totalEmissiveRadiance+=(uC2*.30*ed+diffuseColor.rgb*vec3(.8,.9,1.)*.20)*uLamp;', Girder: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*uLamp*.05;',
  Asphalt: pool + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*pl*uLamp*2.7;', Marking: pool + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*pl*uLamp*.62;', Yellow: pool + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*pl*uLamp*.7;', Barrier: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.46)*uLamp*.30;', Rail: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.50)*uLamp*.22;', Pole: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.46)*uLamp*.20;', White: 'totalEmissiveRadiance+=diffuseColor.rgb*uC2*uLamp*.55;',
  Lamp: 'totalEmissiveRadiance+=vec3(1.,.76,.45)*uLamp*7.;', Beacon: 'totalEmissiveRadiance+=vec3(1.,.05,.02)*uBeacon;', Sign: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*1.4;', Dolphin: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.6)*uLamp*.10*step(.5,vN0.y);'
};
const STAIN = `float st=texture2D(uN,vec2((vW.x+vW.z)*.09,vW.y*.011)).r, sp=texture2D(uN,vW.xz*.05+vW.y*.03).g; diffuseColor.rgb*=.80+.24*st+.12*sp; if(uFly>0.){ float nd=distance(vW,cameraPosition); if(nd<60.){ vec2 q=abs(vN0.y)>.5?vW.xz:vec2(vW.x+vW.z,vW.y), jl=abs(fract(q/vec2(3.6,2.7))-.5)*vec2(3.6,2.7); diffuseColor.rgb*=1.+grain(q,nd)*.8-.16*smoothstep(.52,.80,texture2D(uN,q.yx*.61).b)*exp(-nd*.10)-.35*step(.5,vN0.y)*smoothstep(.022,.008,min(1.8-jl.x,1.35-jl.y))*exp(-nd*.06); } }`, TIDE = `float tm=vW.y+(st-.5)*1.6; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.075,.055),smoothstep(4.6,3.2,tm)*.80); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.225,.20),smoothstep(.55,.72,texture2D(uN,vec2((vW.x+vW.z)*.9,vW.y*.9)).g)*smoothstep(2.6,1.2,tm)*smoothstep(-3.5,-1.,tm)*.6); diffuseColor.rgb*=mix(1.,.6,smoothstep(1.2,.0,vW.y-uTide));`;
const ALBEDO = {
  Pylon: STAIN + `float jt=abs(fract(vW.y/4.05)-.5), fw=fwidth(vW.y/4.05); diffuseColor.rgb*=1.-.16*smoothstep(.485-fw,.5,jt)*smoothstep(.5,.1,fw); diffuseColor.rgb*=.95+.10*h21(vec2(floor(vW.y/4.05),sign(vW.z)));`, Pier: STAIN + TIDE, Dolphin: STAIN + TIDE, Fender: STAIN + TIDE, Sheet: `float st=texture2D(uN,vec2((vW.x+vW.z)*.3,vW.y*.05)).r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.085,.035),smoothstep(.45,.75,st)*.7);` + TIDE, Girder: STAIN + 'float jg=abs(fract((vW.x+vW.z)*.02)-.5); diffuseColor.rgb*=.97;', Barrier: STAIN,
  Asphalt: 'float a0=texture2D(uN,vec2(vW.x*.012,vW.z*.05)).r, a1=texture2D(uN,vW.xz*.7).g; diffuseColor.rgb*=.76+.30*a0+.28*a1;', Steel: 'diffuseColor.rgb*=.88+.20*texture2D(uN,vec2(vW.x*.05,vW.z*.2)).r; if(abs(vW.x)<741.){ vec2 pn=vec2(vW.x/5.,vW.z/2.4), fw=fwidth(pn), e=smoothstep(.5-fw-.012,vec2(.5),abs(fract(pn)-.5))*smoothstep(.5,.1,fw); diffuseColor.rgb*=1.-.28*max(e.x,e.y*step(.5,abs(vN0.y))); }'
};
const THIN = { Cable: .09, Rail: .05, Pole: .08, White: .06 };
const CLEAR = 'diffuseColor.a=smoothstep(.10,.55,vThin);', ALPHA = { Cable: 'diffuseColor.a=clamp(pow(vThin,.62)*(1.+.5*uLamp),0.,1.);', Rail: CLEAR, Pole: CLEAR };
// 다리의 재질 열여덟을 셰이더 셋(주탑, 비치는 것, 나머지)에 나눠 담고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 화면을 채우는 주탑은 느려지지 않게 따로 둔다. uThin은 부재의 반지름
const KITS = [['Pylon'], Object.keys(ALPHA)], KIT = {}, THICK = thicken(9, .62).replaceAll('9.0000', 'uThin').replace('vThin=1.;', 'vThin=1.; if(uThin>0.)');
const kit = n => { const L = KITS.find(k => k.includes(n)) ?? [...new Set([...Object.keys(EMIT), ...Object.keys(ALBEDO)])].filter(n => !KITS.flat().includes(n)), pick = f => { const C = new Map(); L.forEach((n, i) => { const c = f(n); if (c) C.set(c, [...(C.get(c) ?? []), i]); }); return [...C].map(([c, I]) => `if(${I.map(i => 'uPart==' + i).join('||')}){ ${c} }`).join('\n else '); };
  return KIT[L[0]] ??= { L, code: { pars: 'uniform int uPart;\n', vpars: 'uniform float uThin;\n', pre: THICK, emit: pick(n => EMIT[n]), albedo: pick(n => (ALBEDO[n] ?? '') + (ALPHA[n] ?? '')) } }; };
async function loadBridge() {
  const g = await loadGlb(glb, true), seen = new Set(), bins = new Map(); g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; const k = m.geometry.uuid + m.material.uuid; if (!bins.has(k)) bins.set(k, { g: m.geometry, t: m.material, l: [] }); bins.get(k).l.push(m.matrixWorld.clone()); });
  for (const { g, t, l } of bins.values()) {
    const n = t.name.split('.')[0]; if (!seen.has(t)) {
      seen.add(t); t.emissive.set(0); t.side = THREE.DoubleSide; if (n === 'Marking' || n === 'Yellow') { t.polygonOffset = true; t.polygonOffsetFactor = -1; t.polygonOffsetUnits = -8; } if (ALPHA[n]) t.transparent = true;
      const { L, code } = kit(n); t.userData.kit = L === KIT.Cable?.L ? 'thin' : 'deck'; patch(t, code); const was = t.onBeforeCompile; t.onBeforeCompile = s => { was(s); Object.assign(s.uniforms, { uPart: { value: L.indexOf(n) }, uThin: { value: THIN[n] ?? 0 } }); };
    }
    const m = new THREE.InstancedMesh(g, t, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = !/Marking|Yellow|Asphalt|Lamp|Beacon/.test(n); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); bridge(g, n, l);
  }
}
// ── 빛점: 가로등, 케이블을 비추는 등, 돌핀과 부두와 활주로의 등, 항로표지등
{
  const L = lights.map(([x, h, y, ...r]) => [x, h, -y, ...r]); for (const [x, y, z] of G.lamps) L.push([x, z, -y, 1.25, .80, .42, 0, .95]); for (const [x, z] of G.cables) for (const k of [-1, 1]) L.push([x, z + .7, k * 16.1, .55, .72, .95, 0, .45]);
  for (const [x, y] of G.dolphins) L.push([x, 9, -y, 1.1, .85, .3, 0, .7]); for (const [x, z, c] of [[0, 79.8, [1.4, 1.4, 1.3]], [205, 78.4, [1.5, .08, .05]], [-205, 78.4, [.06, 1.4, .4]], [540, 71, [1.4, 1.4, 1.3]], [600, 69, [1.5, .08, .05]], [483, 73, [.06, 1.4, .4]], [-540, 71, [1.4, 1.4, 1.3]], [-480, 73, [1.5, .08, .05]], [-600, 69, [.06, 1.4, .4]]]) L.push([x, z - .6, 16.4, ...c, 0, 1.1]);
  L.push([posco[0], posco[2] + 9, -posco[1], 2.4, .12, .06, 0, 2.2]); const g = glow(L.length); L.forEach((l, i) => setGlow(g, i, ...l)); scene.add(g);
}
// 주탑 꼭대기에서 하늘로 쏘는 빛기둥
const beams = [-1, 1].map(s => { const g = new THREE.CylinderGeometry(26, 1.6, 620, 24, 1, true).translate(0, 310, 0), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vh; varying vec3 vn,vv; void main(){ vh=position.y/620.; vec4 p=modelViewMatrix*vec4(position,1.); vn=normalMatrix*normal; vv=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float vh; varying vec3 vn,vv; uniform float uLamp,uNight,uFog; uniform vec3 uC2; void main(){ float f=pow(abs(dot(normalize(vn),normalize(vv))),2.2); gl_FragColor=vec4(uC2*f*pow(max(0.,1.-vh),2.2)*(.055+.09*uFog)*uNight,1.); }' })); m.position.set(s * 400, 240, 0); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return m; });
const traffic = new Traffic(scene, sun), ships = new Ships(scene, hidden), planes = new Planes(scene), lhG = glow(1, true); scene.add(lhG); const sea = new Sea(scene, [...hidden, traffic.sh, traffic.beam, ...beams]);

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .5, .9);
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { minDistance: 30, maxDistance: 5200, rotateSpeed: .5 });
let hero, H = 800; const zoomPx = () => { U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / H; };
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : tall ? 58 : 36, lift: .4, draw, after: (w, h, r) => { sea.size(w * r, h * r); H = h * r; zoomPx(); } });
// 시점: 카메라 [x, 높이, y(인천항 쪽 +)], 바라볼 곳, 흔들림 폭, 그림자 반경. ride는 차, 배, 비행기를 타고 간다
const mudAt = (s, l, h) => { const p = at(s); return [p.x - Math.sin(p.a) * l, h, p.y + Math.cos(p.a) * l]; };
const VIEWS = {
  '전체': { p: [760, 180, -640], t: [113, 96, 0], sway: .35, r: 900, tall: 1.6 }, '주탑': { p: [598, 158, -150], t: [398, 141, 0], sway: .8, r: 300 }, '주행': { ride: 'car', r: 300 }, '다리 밑': { p: [262, 8, 118], t: [420, 74, -8], sway: .30, r: 300 },
  '배에서': { ride: 'ship', r: 420 }, '비행기에서': { ride: 'plane', r: 900 }, '갯벌에서': { p: mudAt(-5650, -64, 6.2), t: mudAt(-5050, -6, 15), sway: .10, r: 420 }, '송도에서': { p: [3560, 46, 1560], t: [1100, 96, 330], sway: .10, r: 900 }
};
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]); let fly = null, view = '전체', auto = true, yaw = 0, pitch = 0, T = 0, shadowR = 900, shH = -9; const shC = new THREE.Vector3(1e9, 0, 0);
function go(n, instant) {
  if (hero.on) { hero.leave(); low(); } const V = VIEWS[n], was = VIEWS[view]; view = n; keys.stop(); shadowR = V.r; yaw = pitch = 0; markView(n);
  if (V.ride) { ctl.enabled = false; fly = null; const f = () => { if (V.ride === 'car') traffic.seat(q.has('s') && instant ? +q.get('s') : 1560, q.has('s') && instant); if (V.ride === 'ship') ships.lane[0].u = q.has('s') && instant ? +q.get('s') : ships.near(-1450); if (V.ride === 'plane') planes.star.t = q.has('s') && instant ? +q.get('s') : .485; }; instant ? f() : cutTo(f); return; }
  const p1 = v3(V.p), t1 = v3(V.t); if (camera.aspect < 1 && V.r > 500) p1.sub(t1).multiplyScalar(V.tall ?? 1.15).add(t1); const f = () => { camera.position.copy(p1); ctl.target.copy(t1); fly = null; ctl.enabled = true; }; if (instant) return f(); if (was.ride || camera.position.distanceTo(p1) > 2600) return cutTo(f);
  fly = flight(camera, ctl.target, p1, t1);
}
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; const spin = toggle('#views', 'ui.spin', true, () => auto = !auto);
// 물때: 자동이면 약 12시간마다 한 번씩 밀물과 썰물이 든다(5시와 17시에 만조). 인천의 큰 조차에 맞춰 평균해수면 ±4m
const TI = { 자동: null, 썰물: -4, 중간: 0, 밀물: 4 }; let tide = q.get('tide') in TI ? q.get('tide') : '자동'; const tideAt = h => TI[tide] ?? 4 * Math.cos((h - 5) / 12 * Math.PI * 2), pressT = () => mark('#tides button', b => b.dataset.k === tide); for (const n in TI) btn('#tides', n === '자동' ? 'ui.auto' : 'word.' + n, () => { tide = n; pressT(); }).dataset.k = n; pressT();
const COL = { 초록: [.10, .95, .48], 파랑: [.12, .42, 1], 보라: [.58, .22, 1], 노랑: [1, .66, .16], 하양: [.95, .92, .86] }, names = Object.keys(COL); let color = COL[q.get('c')] ? q.get('c') : null; colorChips(COL, n => { color = n; markColor(color); if (n && S.lamp < .5) hour = 20.5; }, { autoTitle: 'light.auto' }); markColor(color);
let hour = q.has('t') ? +q.get('t') : 15, playing; timeBar({ playing: !still, onPlay: v => { playing = v; }, onHour: h => { hour = h; } });
let drag = null; renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => drag = null); addEventListener('pointermove', e => { if (!drag || !VIEWS[view].ride) return; yaw += (e.clientX - drag[0]) * .003; pitch = Math.max(-.6, Math.min(.9, pitch + (e.clientY - drag[1]) * .002)); drag = [e.clientX, e.clientY]; });

// 날씨. 해무는 전부터 있던 주소 fog=1로도 열린다. 무지개는 탈것의 시점에서는 돌아볼 수 없어 전체로 옮긴다
const weather = makeWeather({ scene, camera, renderer, comp, ctl, sky: envLight, skies: [new THREE.Mesh(sky.geometry, envMat)], part: n => kit('Asphalt').L.indexOf(n), mirror: () => sea, start: q.get('wx') ?? (q.get('fog') === '1' ? '해무' : null), day: { get: () => hour, set: h => { hour = h; }, elevation },
  picked: n => { if (n === 'rainbow' && VIEWS[view].ride && !hero.on) go('전체', true); },
  bow: () => { go('전체', true); return { eye: [-382, 130, 1032], to: [0, 112, 0], hour: 15.4 }; },      // 남서쪽 바다 위에서 두 주탑과 케이블 뒤로
  look: () => { if (hero.on || fly || VIEWS[view].ride) return false; auto = false; spin.setAttribute('aria-pressed', false); keys.stop(); return true; } });
const haar = () => weather.name === '해무'; U.uFog.value = +haar();
const w1 = new THREE.Vector3(), w2 = new THREE.Vector3(); let init = true;
function apply(dt) {
  setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night, e = init ? 1 : 1 - Math.exp(-dt * 1.4); U.uBeacon.value = S.lamp * (1.5 + 12 * Math.pow(Math.max(0, Math.sin(U.uT.value * 2.2)), 6));
  U.uTide.value += (tideAt(hour) - U.uTide.value) * (init ? 1 : 1 - Math.exp(-dt * 1.1)); U.uFog.value += (+haar() - U.uFog.value) * (init ? 1 : 1 - Math.exp(-dt * .9)); const F = U.uFog.value;
  const up = THREE.MathUtils.smoothstep, ck = up(S.sun.y, .22, .42) * up(camera.position.y, 95, 180) * (1 - F) * (1 - weather.v.cloud); U.uClear.value += (ck - U.uClear.value) * (init ? 1 : 1 - Math.exp(-dt * 2.5));
  U.uSunC.value.copy(S.col).multiplyScalar(S.power * (1 - .45 * F)); sun.intensity = S.power * (1 - .35 * F) * (1 + .16 * U.uClear.value); moon.intensity = .24 * n * weather.through;
  renderer.toneMappingExposure = 1.02 + .12 * n; bloom.strength = .04 + .24 * S.lamp; { const k = U.uClear.value, i = (.74 + .30 * S.lamp) * weather.air; U.uClear.value = 0; envLight(hour, i); U.uClear.value = k; scene.environmentIntensity = i * (1 - .34 * k); }
  // 그림자는 보고 있는 곳 둘레에만 만들고, 해나 시점이 움직였을 때만 다시 그린다
  const air = hero.on && hero.aim(top, SPAN), c = air ? air.at : VIEWS[view].ride || keys.free ? camera.position : ctl.target, r = air ? air.r : shadowR; if (Math.abs(hour - shH) > .02 || c.distanceTo(shC) > r * .3 || sun.shadow.camera.right !== r) { shC.copy(c); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 50, far: 4200 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0009; sun.target.position.copy(shC); sun.position.copy(S.sun); sun.position.y = Math.max(.02, sun.position.y); sun.position.multiplyScalar(2100).add(shC); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shH = hour; }
  U.uC1.value.lerp(w1.set(...COL[color ?? names[Math.floor((hour + 6) % 24 / 1.2) % 5]]), e); U.uC2.value.lerp(w2.set(.80, .92, 1).lerp(w1, .22), e); { const k = Math.pow(Math.max(0, Math.cos(U.uT.value * Math.PI / 5)), 60); setGlow(lhG, 0, lh[0], lh[1], -lh[2], 1 + 9 * k, .9 + 8 * k, .7 + 6 * k, 0, 3 + 5 * k); for (const a in lhG.geometry.attributes) lhG.geometry.attributes[a].needsUpdate = true; } init = false;
  const t = U.uTide.value; showTime(hour, 'clock.tide', 10, { phase: 'phase.' + phase(hour), tide: 'tide.' + (t > 2 ? '밀물' : t < -2 ? '썰물' : tide === '자동' ? (tideAt(hour + .1) > tideAt(hour) ? '들물' : '날물') : '중간 물') });
}
// 키보드 이동 때 막힌 곳: 다리 상판, 주탑, 교각, 돌핀, 건물
function solid(p) {
  const x = p.x, y = -p.z, h = p.y; if (h < 90) { const r = nearRoad(x, y); if (r.d < 60 && r.s > SW && r.s < SE && Math.abs(r.lat) < 18.5 && h > r.z - 6 && h < r.z + 1.2) return true; }
  if (h < 246 && Math.abs(Math.abs(x) - 400) < 7) { const a = Math.abs(y), c = h < 69 ? 17.4 + 5.4 * Math.max(0, h - 13) / 56 : h < 167 ? 22.8 - 19.3 * (h - 69) / 98 : 0; if (Math.abs(a - c) < (h > 167 ? 7 : 6)) return true; if (h > 65 && h < 74 && a < 23) return true; }
  if (h < 15 && Math.abs(Math.abs(x) - 400) < 15 && Math.abs(y) < 35) return true; if (h < 9 && G.dolphins.some(d => (d[0] - x) ** 2 + (d[1] - y) ** 2 < 200)) return true; return h < 320 && inside(p);
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => Math.max(U.uTide.value, height(x, -z)) + 1.9, solid, box: [-9500, 9000, -7000, 7600, 1600], walk: 12, max: 320, reach: 400, can: () => !fly && !VIEWS[view].ride, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
// 괭이갈매기 모드. 부딪힐 것과 앉을 자리는 solid.js에 있다. SPAN: 날 때 그림자 지도를 만들 반경[m]
const SPAN = [220, 400, 700, 1200], top = (x, z) => Math.max(U.uTide.value, height(x, -z));
// 차에 타고 있었다면 새는 찻길 밖, 다리 옆 하늘에서 가던 쪽을 보며 시작한다
const outside = () => { if (VIEWS[view].ride !== 'car') return; const p = traffic.spot(0, 0, new THREE.Vector3()), t = traffic.spot(70, 0, new THREE.Vector3()), n = new THREE.Vector3(p.z - t.z, 0, t.x - p.x).setLength(36); n.y = 24; camera.position.copy(p).add(n); n.multiplyScalar(.6); ctl.target.copy(t).add(n); camera.lookAt(ctl.target); camera.updateMatrixWorld(); return true; };
hero = new Character({ Hero: Gull, label: '갈매기 모드', box: '#scenes', scene, camera, renderer, ctl, sun, std, comp, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*vec3(.30,.26,.235);', clip: .8, bird: { swift: 50, top: 260, perch, roof }, solid: { chunks, ground, water, round: rounds(ships), wires }, limit: LIMIT,
  start: () => ({ at: [640, 118, 190], yaw: 2.5 }), before: outside, onStart: () => { fly = null; keys.stop(); shH = -9; U.uFly.value = 1; }, onStop: () => { low(); ctl.enabled = !VIEWS[view].ride; } });
function low() { shH = -9; U.uFly.value = 0; zoomPx(); }      // 끄거나 다른 시점으로 갈 때 날기에만 쓰는 것을 거둔다
function lookAhead(back) { w2.copy(w1).sub(camera.position); w2.applyAxisAngle(camera.up, yaw); w2.y += pitch * w2.length(); if (!drag) { yaw *= Math.exp(-dtNow * .5); pitch *= Math.exp(-dtNow * .5); } camera.lookAt(w1.copy(camera.position).add(w2)); ctl.target.copy(w1); camera.near = back; }
let dtNow = .016;
function move(dt) {
  const V = VIEWS[view]; dtNow = dt; if (hero.on) { hero.update(dt); zoomPx(); return; }
  if (V.ride === 'car') {
    // 송도에서 영종도 쪽으로: 가운데 차로에서 앞차와 거리를 두고 시속 100km 안팎으로 달린다
    const s = traffic.ride; if (s < SW + 80) cutTo(() => traffic.seat(3400)); traffic.spot(0, 2.5, camera.position); traffic.spot(70, Math.abs(s) < 1500 ? 9 : 3.4, w1); lookAhead(.3);
  } else if (V.ride === 'ship') {
    // 컨테이너선 조타실 앞. 다리를 지나 항구 앞까지 가면 처음으로 돌아간다
    const s = ships.lane[0], c = Math.cos(s.a), n = -Math.sin(s.a), y = U.uTide.value; if (s.u > ships.near(1500)) cutTo(() => { s.u = ships.near(-1450); }); camera.position.set(s.x - c * 70 - n * 9, y + 47, s.z - n * 70 + c * 9); w1.set(s.x + c * 420, y + 62, s.z + n * 420); lookAhead(.6);
  } else if (V.ride === 'plane') {
    // 막 떠오른 비행기의 뒤를 따라 다리 위로 돈다
    const o = planes.star.o; if (planes.star.t > .80) cutTo(() => { planes.star.t = .485; }); w2.set(-o.d.z, 0, o.d.x).normalize(); camera.position.copy(o.p).addScaledVector(o.d, -128).addScaledVector(w2, 34); camera.position.y += 38; w1.copy(o.p).addScaledVector(o.d, 210); w1.y -= 78; lookAhead(3);
  } else {
    if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(140, d * .10)); if (fly.u >= 1) fly = null; }
    // 물과 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
    const p = camera.position, g = Math.max(U.uTide.value, height(p.x, -p.z)) + 1.9; ctl.maxPolarAngle = fly ? Math.PI : polarAbove(camera, ctl.target, Math.min(g, 400)); ctl.minDistance = 30;
    ctl.autoRotate = auto && !fly && !drag && !still; ctl.autoRotateSpeed = V.sway * Math.cos(T * .16); ctl.enabled = !fly; keys.move(dt); ctl.update(dt); if (!keys.free && !fly && p.y < g) p.y = g; const far = Math.max(0, Math.min(p.distanceTo(w1.set(Math.max(-1700, Math.min(1700, p.x)), Math.min(p.y, 90), Math.max(-18, Math.min(18, p.z)))), 500)); camera.near = Math.max(.4, Math.min(12, far * .02 + (p.y - g) * .01)); if (keys.free) camera.near = Math.min(camera.near, 1.5);
  }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
size(); let last = 0;
// 해가 진 뒤에는 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shH = -9; } sea.render(renderer, camera); comp.render(); }
function step(dt) { traffic.update(dt, hour, camera, VIEWS[view].ride === 'car' && !hero.on); ships.update(dt, T, U.uTide.value); planes.update(dt, T); move(dt); apply(dt); }
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; U.uT.value += dt; if (playing) hour = (hour + dt * .28) % 24; step(dt); draw(); px.tick(dt); requestAnimationFrame(frame);
}
await loadBridge(); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); T = U.uT.value = 3; U.uTide.value = tideAt(hour); step(.01); shH = -9; step(.001); const { rest } = await warm(renderer, scene, camera, comp, { draw }); renderer.shadowMap.needsUpdate = true; draw(); renderer.getContext().finish();
if (TEST && q.has('cam')) { const c = q.get('cam').split(',').map(Number); go('전체', true); camera.position.set(c[0], c[1], -c[2]); ctl.target.set(c[3], c[4], -c[5]); ctl.update(); step(.001); }
if (TEST) window.__scene = { weather, go, get hour() { return hour; }, set hour(h) { hour = h; }, THREE, renderer, scene, camera, comp, ctl, sun, U, px, traffic, ships, planes, sea, hero, keys, style, S, height };
ready(); rest.then(() => hero.prepare()).then(() => sea.hidden.push(hero.shade.root, hero.mark)); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);      // 발밑 그림자와 내려앉을 자리의 고리는 물에 비치지 않는다
