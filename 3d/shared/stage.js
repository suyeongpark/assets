import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
// 그리기 준비와 카메라: 렌더러, 합성, 화면 크기, 간접광, 시점 이동, 모델 읽기

// 그림자는 해나 시점이 움직였을 때만 다시 그린다 (renderer.shadowMap.needsUpdate)
export function makeRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(r.domElement);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.ACESFilmicToneMapping; return r;
}
// 조작기를 camera.orbit에 남긴다. 화풍(style.js)이 바라보는 곳(target)을 읽는다. userData에 두면 카메라를 복사할 때 오류가 난다
export const orbit = (camera, renderer, opt) => camera.orbit = Object.assign(new OrbitControls(camera, renderer.domElement), { enableDamping: true, dampingFactor: .06, enablePan: false, zoomSpeed: .7 }, opt);
export function makeComposer(renderer, scene, camera, strength, radius, threshold) {
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), strength, radius, threshold);
  comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass()); return { comp, bloom };
}

// 처음 여는 사람의 컴퓨터는 셰이더를 모두 새로 만들어야 한다. 첫 그림을 그리기 전에 await warm(renderer, scene, camera, comp)를 부르면 셰이더를 한꺼번에 맡기고, 되는 것부터 작은 그림(4x4)에 그려 본다. 처음 그릴 때 드는 준비도 셰이더를 만드는 동안 끝난다
// 빛, 안개, 환경광(skyLight)을 모두 붙이고 첫 화면의 모습으로 맞춘 뒤에 부른다. 화면 밖에 있거나 숨겨 둔 물체, 꺼 둔 합성 단계(밤의 빛 번짐 등)는 첫 화면이 나온 뒤에 조금씩 알아서 준비한다
// 옵션   comp: 다 그린 장면이 들어가는 버퍼를 readBuffer로 가진 것   draw: 한 화면을 그리는 함수(물에 비친 모습도 그리는 페이지)   later: 첫 화면에 나오지 않는 묶음들(실내 등)
//   more: 첫 화면에서는 하지 않는 그리기 함수들(다른 시점에서만 쓰는 거울 등)   states: 빛의 수가 달라지는 때로 바꾸고, 되돌리는 함수를 돌려주는 함수들
// 돌려주는 것: rest는 이 모두가 준비되면 끝나는 약속, rush()는 남은 것을 서두르게 한다
const SOLO = 31, tick = ms => new Promise(r => setTimeout(r, ms)), nextFrame = () => new Promise(requestAnimationFrame), begun = new WeakSet(); let REAL = null;
export async function warm(renderer, scene, camera, comp, { draw = () => comp.render(), later = [], more = [], states = [] } = {}) {
  const t0 = performance.now(), main = comp.readBuffer, all = () => renderer.info.programs.every(p => p.isReady());
  // 두 번째부터는 지금 상태의 셰이더를 맡기고 기다리기만 한다
  if (begun.has(renderer)) { const to = renderer.getRenderTarget(); renderer.setRenderTarget(main); renderer.compile(scene, camera); renderer.setRenderTarget(to); while (performance.now() - t0 < 6e4 && !all()) await tick(30); return { rest: Promise.resolve(), rush() {} }; }
  begun.add(renderer); const real = renderer.render, sm = renderer.shadowMap, small = new Map(), done = new Set(), F = new THREE.Frustum(), M = new THREE.Matrix4(), idle = new THREE.Group(), late = () => performance.now() - t0 > 6e4; let shaded = false, gap = 60, L = [];
  const kind = rt => rt ? `${rt.samples},${rt.texture.type},${rt.texture.format},${rt.depthBuffer}` : 'screen', key = (o, rt, st = 0) => [[o.material].flat().map(m => m.uuid), Object.keys(o.geometry.attributes), !!o.instanceColor, !!o.isInstancedMesh, !!o.isBatchedMesh, !!o.isSkinnedMesh, !!o.receiveShadow, kind(rt), st].join(), drawn = o => (o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.material && o.geometry;
  const ok = ({ m }) => [m].flat().every(m => [...(renderer.properties.get(m).programs?.values() ?? [])].every(p => p.isReady()));
  const lights = s => { const L = []; s.traverseVisible(o => { if (o.isLight) L.push(o); }); return L; };
  const own = o => Object.hasOwn(o, 'onAfterRender');      // 뒤따르는 일에서 스스로 그리는 물체(batch.js)
  // 고른 물체만 작은 그림에 그린다. 빛은 그대로 두어야 같은 셰이더를 쓴다. 합성 단계의 네모(quad)는 그때의 재질로 그린다
  const solo = ({ s, c, rt }, list, on = [...lights(s), ...list]) => {
    const to = renderer.getRenderTarget(), need = sm.needsUpdate, k = kind(rt); if (rt && !small.has(k)) { const t = rt.clone(); t.setSize(4, 4); small.set(k, t); } sm.needsUpdate = false; renderer.setRenderTarget(rt ? small.get(k) : null);
    const cam = c.clone(false), see = c.layers.mask, hook = []; cam.layers.set(SOLO); for (const o of on) o.layers.enable(SOLO);
    for (const o of list) if (Object.hasOwn(o, 'onBeforeRender')) { const f = o.onBeforeRender; hook.push([o, f]); o.onBeforeRender = own(o) ? function (R, S, C, ...a) { C.layers.mask = see; f.call(this, R, S, C, ...a); C.layers.set(SOLO); } : () => {}; }      // 스스로 그리는 물체는 카메라의 층을 보고 무엇을 그릴지 정한다. 거울(Reflector 등)이 비친 모습을 그리는 일은 하지 않는다
    try { real.call(renderer, s, cam); } finally { for (const o of on) o.layers.disable(SOLO); for (const [o, f] of hook) o.onBeforeRender = f; renderer.setRenderTarget(to); sm.needsUpdate = need; }
  };
  const quad = ({ s, c, rt, m }) => { const to = renderer.getRenderTarget(), was = s.material, k = kind(rt), cut = renderer.getScissorTest(), box = renderer.getScissor(new THREE.Vector4()); if (rt && !small.has(k)) { const t = rt.clone(); t.setSize(4, 4); small.set(k, t); } s.material = m; renderer.setRenderTarget(rt ? small.get(k) : null); if (!rt) { renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); } try { real.call(renderer, s, c); } finally { s.material = was; if (!rt) { renderer.setScissor(box); renderer.setScissorTest(cut); } renderer.setRenderTarget(to); } };
  // 물체들을 잠깐 보이게 하고 일한다. 숨긴 묶음 안의 빛은 켜지 않는다
  const reveal = (list, f) => {
    const was = new Map(), on = new Set(lights(scene)), keep = list.map(o => [o, o.frustumCulled, o.boundingSphere, o.count]); scene.traverse(o => { if (o.isLight && !on.has(o)) { was.set(o, o.visible); o.visible = false; } });
    for (const o of list) { for (let p = o; p; p = p.parent) if (!p.visible && !was.has(p)) { was.set(p, false); p.visible = true; } o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1; }
    try { f(); } finally { for (const [o, v] of was) o.visible = v; for (const [o, c, b, n] of keep) { o.frustumCulled = c; if (b !== undefined) o.boundingSphere = b; if (o.isInstancedMesh) o.count = n; } }
  };
  const wide = new THREE.OrthographicCamera(-1e6, 1e6, 1e6, -1e6, -1e6, 1e6), paint = j => j.o ? reveal([j.o], () => solo(own(j.o) ? { ...j, c: wide } : j, [j.o])) : quad(j);
  // 그림자를 그릴 때 쓰는 셰이더도 그리지 않고 맡기기만 한다. any: 그림자 지도 밖에 있거나 숨은 것까지
  const cast = new Set(), shade = (st, any) => {
    if (!sm.enabled) return; const S = lights(scene).filter(l => l.castShadow).map(l => [l, l.shadow.needsUpdate]), { renderBufferDirect, clear } = renderer, need = sm.needsUpdate, list = []; if (any) scene.traverse(o => { if (o.isMesh && o.castShadow && drawn(o)) list.push(o); }); sm.needsUpdate = true; renderer.clear = () => {};
    const hooks = []; scene.traverse(o => { for (const k of ['onBeforeShadow', 'onAfterShadow']) if (Object.hasOwn(o, k)) { hooks.push([o, k, o[k]]); o[k] = () => {}; } });      // 여기서 스스로 그리는 물체(batch.js)가 있다
    renderer.renderBufferDirect = (_, __, g, m, o) => { const k = [st, m.uuid, m.side, !!m.map, !!m.alphaMap, m.alphaTest > 0, !!o.isInstancedMesh, !!o.instanceColor, !!o.isBatchedMesh, !!o.isSkinnedMesh, Object.keys(g.attributes)].join(); if (cast.has(k)) return; cast.add(k); const { material } = o; o.material = m; try { one({ o, c: camera, s: scene }); } finally { o.material = material; } };
    try { reveal(list, () => sm.render(S.map(l => l[0]), scene, camera)); } finally { for (const [o, k, f] of hooks) o[k] = f; renderer.renderBufferDirect = renderBufferDirect; renderer.clear = clear; sm.needsUpdate = need; for (const [l, n] of S) l.shadow.needsUpdate = n; }
  };
  const one = ({ o, c, s }) => { const { children } = o; o.children = []; try { renderer.compile(o, c, s); } finally { o.children = children; } };
  // 그리는 대신 셰이더만 맡기고, 무엇이 어디에 그려질지 적어 둔다. any: 화면 밖에 있는 것도 적는다. 화면 안에 있는지 보기 전에 물체의 자리를 계산한다. 그러지 않으면 화면 밖의 것을 그린 줄 알고 지나친다
  const record = (f, any) => {
    const jobs = [], need = sm.needsUpdate; REAL = real; renderer.render = (s, c) => {
      const rt = renderer.getRenderTarget(); if (!s.isScene) { if (!drawn(s)) return; const k = key(s, rt); if (done.has(k)) return; done.add(k); renderer.compile(s, c); jobs.push({ s, c, rt, m: s.material }); return; }
      if (!any) renderer.compile(s, c); if (s === scene && !shaded) { shaded = true; shade(0); } s.updateMatrixWorld(); if (c.parent === null) c.updateMatrixWorld(); F.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const cam = c.clone(false);
      s.traverseVisible(o => { if (!drawn(o) || !o.layers.test(c.layers)) return; const k = key(o, rt); if (done.has(k) || !any && o.frustumCulled && !(o.isSprite ? F.intersectsSprite(o) : F.intersectsObject(o))) return; done.add(k); jobs.push({ s, c: cam, rt, o, m: o.material }); });
    }; try { f(); } finally { renderer.render = real; REAL = null; sm.needsUpdate = need; } return jobs;      // 거울(mirror.js)은 그림자 지도를 구운 줄 알고 needsUpdate를 끈다. 되돌리지 않으면 멈춘 채 연 첫 화면에 그림자가 없다
  };
  await nextFrame(); await tick(30);     // 글자와 단추부터 그리게 한다
  const kids = new Map(later.map(o => [o.parent, o.parent.children])); for (const [p, c] of kids) p.children = c.filter(o => !later.includes(o)); let jobs; try { jobs = record(draw); } finally { for (const [p, c] of kids) p.children = c; }
  while (!late() && (jobs.length || !all())) {
    const now = new Map(), Q = []; jobs = jobs.filter(j => { if (!ok(j)) return true; if (!j.o) { Q.push(j); return; } const k = [j.s.uuid, kind(j.rt)].join(); if (!now.has(k)) now.set(k, [j, []]); now.get(k)[1].push(j.o); });
    const seen = later.map(o => [o, o.visible]); for (const o of later) o.visible = false; for (const [j, list] of now.values()) solo(j, list); Q.forEach(quad); for (const [o, v] of seen) o.visible = v; await tick(now.size ? 5 : 20);
  }
  // 첫 화면 뒤: 아직 그린 적 없는 것을 하나씩 만들고 그려 본다. 한꺼번에 맡기면 그사이 새로 보이는 것이 그 뒤에 줄을 서서 화면이 멈춘다
  const inState = (st, f) => { const undo = st ? states[st - 1]() : null; try { f(); } finally { undo?.(); } if (st) renderer.compile(idle, camera, scene); }, first = () => L.sort((a, b) => b.deep - a.deep), rest = (async () => {
    for (let i = 0; i < 6; i++) await nextFrame(); await tick(60); const inside = new Set(), wait = []; for (const g of later) g.traverse(o => inside.add(o)); let end; const main_ = new Promise(r => { end = r; });
    const add = (st, deep) => scene.traverse(o => { if (!drawn(o) || inside.has(o) !== deep) return; const k = key(o, main, st || undefined); if (!done.has(k)) { done.add(k); L.push({ s: scene, c: camera, rt: main, o, m: o.material, st, deep: +(deep || st > 0) }); } }), also = f => { for (const j of record(f, true)) L.push({ ...j, st: 0, deep: 1 }); };
    // 꺼 둔 합성 단계(밤의 빛 번짐, 안개 등)를 잠깐 켜고 적는다
    const off = comp.passes?.filter(p => !p.enabled) ?? []; add(0, false); if (off.length) { for (const p of off) p.enabled = true; try { also(() => comp.render()); } finally { for (const p of off) p.enabled = false; } }
    for (const f of more) also(f); add(0, true); L.push({ st: 0, deep: 1 }); states.forEach((_, i) => { add(i + 1, false); add(i + 1, true); L.push({ st: i + 1, deep: 1 }); }); if (!gap) first();
    const issue = j => { const to = renderer.getRenderTarget(); renderer.setRenderTarget(j.rt ?? null); inState(j.st, () => { if (!j.m) shade(j.st, true); else if (j.o) one(j); }); renderer.setRenderTarget(to); };
    (async () => {
      while (L.length || wait.length) {
        if (![...L, ...wait].some(j => j.deep) && all()) end();
        while (L.length && wait.length < (gap ? 2 : 6)) { const j = L.shift(); issue(j); if (j.m) wait.push(j); }
        await tick(gap || 1); const i = wait.findIndex(ok); if (i < 0) continue; const [j] = wait.splice(i, 1); await nextFrame(); inState(j.st, () => paint(j));
      }
      while (!all()) await tick(30); end(); for (const t of small.values()) t.dispose();
    })(); return main_;
  })();
  return { rest, rush() { if (gap) { gap = 0; first(); } } };
}

// 빛이 0인 해나 달(밤의 해, 낮의 달)을 셰이더에서 건너뛴다. 해의 castShadow를 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈추므로, 늘 켜 두고 이것을 부른다. 재질을 만들기 전에(페이지 맨 앞에서) 한 번 부른다
export function skipDark() {
  const C = THREE.ShaderChunk, k = 'lights_fragment_begin'; if (!C[k].includes('/*dark*/')) C[k] = C[k].replace(/(getDirectionalLightInfo\( directionalLight, directLight \);)([^]*?)(RE_Direct\([^;]*;)/, '$1\n/*dark*/ if( directLight.color != vec3( 0. ) ){$2$3 }');
}

// 숫자가 아닌 값(NaN, 무한대)이 빛 번짐을 타고 화면 전체를 검게 만들지 않게 거르는 단계. comp.insertPass(cleanPass(), 1)로 장면 바로 뒤에 넣는다. clean 표시가 있는 단계는 날씨가 켜진 동안 weather.js가 끄고, 같은 식(CLEAN)을 제 단계에서 한다
export const CLEAN = 'uvec3 b=floatBitsToUint(c.rgb)&0x7f800000u; if(b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u) c=vec4(0.,0.,0.,1.); c=vec4(clamp(c.rgb,0.,60.),1.);';
export const cleanPass = () => Object.assign(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vU; void main(){ vec4 c=texture2D(tDiffuse,vU); ' + CLEAN + ' gl_FragColor=c; }' }), { clean: true });

// 해상도 배율. 느리면 낮추고, 여유가 wait초 이어지면 되돌린다. 바뀌면 onChange를 부른다   top: 가장 높은 배율(기기의 배율을 넘지는 않는다)
//   되돌리고 1분 안에 다시 느려지면 이 배율은 버거운 것이므로, 다음에 되돌려 볼 때까지 기다리는 시간을 두 배로 늘린다(낮출 때마다 화면이 0.2초쯤 멈춘다). 화풍이나 시점이 바뀌면(newLoad) 처음부터 다시 본다
let load = 0; export const newLoad = () => { load++; };
export function autoRatio(onChange, top = 1.5) {
  const max = () => Math.min(devicePixelRatio, top); let slow = 0, fast = 0, frames = 0, wait = 8, since = 99, seen = load;
  const px = { ratio: max(), tick(dt) {
    if (++frames <= 40 || document.hidden) return; since += dt; if (seen !== load) { seen = load; wait = 8; since = 99; }
    slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && px.ratio > .75) { px.ratio = Math.max(.75, px.ratio - .25); slow = fast = 0; wait = since < 60 ? wait * 2 : 8; onChange(); }
    fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > wait && px.ratio < max()) { px.ratio += .25; fast = -30; since = 0; onChange(); }
  } }; return px;
}
// 창 크기에 맞춘다. fov(세로 화면인지): 화각   lift: 아래 조작판에 가리지 않게 화면을 올리는 정도   after(w, h, 배율): 덧붙일 일   top: 가장 높은 배율(기본 1.5)
export function fitWindow({ renderer, comp, camera, fov, lift = .42, after, draw = () => comp.render(), top }) {
  const panel = document.getElementById('panel'); let tall;
  const px = autoRatio(() => { size(); draw(); }, top); // 크기를 바꾸면 그린 화면이 지워지므로 바로 다시 그린다(안 그리면 한 프레임이 까맣게 깜빡인다). 물 반사처럼 먼저 그릴 것이 있으면 draw로 그것까지 그린다
  function size() {
    const w = innerWidth, h = innerHeight; tall = panel.offsetHeight; camera.aspect = w / h; camera.fov = fov(w < h); camera.setViewOffset(w, h, 0, tall * lift, w, h); camera.updateProjectionMatrix();
    renderer.setPixelRatio(px.ratio); renderer.setSize(w, h, false); comp.setPixelRatio(px.ratio); comp.setSize(w, h); after?.(w, h, px.ratio);
  }
  addEventListener('resize', size); addEventListener('lang', () => { if (panel.offsetHeight !== tall && !document.body.classList.contains('hero')) size(); });      // 글이 길어져 조작판의 높이가 바뀌면 구도를 다시 맞춘다
  return { px, size };
}

// 하늘에서 오는 반사와 간접광. light(시각, 세기)는 시각이 step보다 바뀌었을 때만 다시 굽는다. reset()은 다음 번에 꼭 굽게 한다
export function skyLight(renderer, scene, sky, mat = sky.material, opt) {
  const S = new THREE.Scene(), m = new THREE.Mesh(sky.geometry, mat), gen = new THREE.PMREMGenerator(renderer); m.frustumCulled = false; S.add(m); let env = null, at = -99;
  const light = (hour, intensity, step = .25) => { if (Math.abs(hour - at) <= step) return; const r = renderer.render; if (REAL) renderer.render = REAL; const e = gen.fromScene(S, .02, .1, 10, opt); renderer.render = r; env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = intensity; at = hour; };
  light.reset = () => { at = -99; }; return light;
}

// ── 시점 이동
export const flight = (camera, target, p1, t1, instant) => { newLoad(); return { p0: camera.position.clone(), t0: target.clone(), p1, t1, u: instant ? 1 : 0 }; };
// secs초 동안 부드럽게 옮긴다. hop(거리): 가운데에서 떠오르는 높이. 지금까지 간 정도(0~1)를 돌려준다
export function glide(f, dt, secs, camera, target, hop) {
  f.u = Math.min(1, f.u + dt / secs); const k = f.u * f.u * (3 - 2 * f.u); camera.position.lerpVectors(f.p0, f.p1, k); if (hop) camera.position.y += Math.sin(k * Math.PI) * hop(f.p0.distanceTo(f.p1)); target.lerpVectors(f.t0, f.t1, k); return k;
}
// 카메라가 높이 g 밑으로 내려가지 않는 가장 큰 내려다보기 각도
export const polarAbove = (camera, target, g) => Math.acos(Math.max(-.98, Math.min(.98, (g - target.y) / camera.position.distanceTo(target))));

// ── HTML에 base64로 넣은 자료
export const bytes = s => { s = s.slice(s.indexOf(',') + 1); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < u.length; i++) u[i] = t.charCodeAt(i); return u; };
export const gunzip = u => new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
export const loadGlb = async (s, zipped) => new GLTFLoader().parseAsync(zipped ? await gunzip(bytes(s)) : bytes(s).buffer, '');
// 파이썬이 묶은 자료(scene.bin.gz)를 읽는다. 앞의 4바이트는 목록(JSON)의 길이, 목록의 [형, 자리, 개수]가 뒤에 이어진 배열을 가리킨다
//   D: 목록과 그 밖의 값, A(이름): 배열, rows(이름, k): k개씩 끊은 배열
const TYPES = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array };
export async function readPack(raw) {
  const buf = await gunzip(bytes(raw)), n0 = new Uint32Array(buf, 0, 1)[0], D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), A = n => { const [t, o, c] = D[n]; return new TYPES[t](buf, 4 + n0 + o, c); };
  return { D, A, rows: (n, k) => { const a = A(n), r = []; for (let i = 0; i < a.length; i += k) r.push(a.subarray(i, i + k)); return r; } };
}
