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
export const orbit = (camera, renderer, opt) => Object.assign(new OrbitControls(camera, renderer.domElement), { enableDamping: true, dampingFactor: .06, enablePan: false, zoomSpeed: .7 }, opt);
export function makeComposer(renderer, scene, camera, strength, radius, threshold) {
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), strength, radius, threshold);
  comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass()); return { comp, bloom };
}

// 처음 여는 사람의 컴퓨터는 셰이더를 모두 새로 만들어야 한다. 첫 그림을 그리기 전에 await warm(...)을 부르면 하나씩 기다리지 않고 한꺼번에 맡겨 절반쯤으로 줄어든다
// 빛, 안개, 환경광(skyLight)을 모두 붙인 뒤에 부른다. 숨겨 둔 물체의 셰이더도 만들므로 나중에 처음 보일 때 끊기지 않는다
export async function warm(renderer, scene, camera, comp) {
  const to = renderer.getRenderTarget(), t0 = performance.now(); renderer.setRenderTarget(comp.readBuffer); renderer.compile(scene, camera); renderer.setRenderTarget(to);
  while (performance.now() - t0 < 6e4 && renderer.info.programs.some(p => !p.isReady())) await new Promise(r => setTimeout(r, 30));
}

// 숫자가 아닌 값(NaN, 무한대)이 빛 번짐을 타고 화면 전체를 검게 만들지 않게 거르는 단계. comp.insertPass(cleanPass(), 1)로 장면 바로 뒤에 넣는다
export const cleanPass = () => new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vU; void main(){ vec4 c=texture2D(tDiffuse,vU); uvec3 b=floatBitsToUint(c.rgb)&0x7f800000u; if(b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u) c=vec4(0.,0.,0.,1.); gl_FragColor=vec4(clamp(c.rgb,0.,60.),1.); }' });

// 해상도 배율. 느리면 낮추고, 여유가 이어지면 되돌린다. 바뀌면 onChange를 부른다
export function autoRatio(onChange) {
  const max = () => Math.min(devicePixelRatio, 1.5); let slow = 0, fast = 0, frames = 0;
  const px = { ratio: max(), tick(dt) {
    if (++frames <= 40 || document.hidden) return; slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && px.ratio > .75) { px.ratio = Math.max(.75, px.ratio - .25); slow = fast = 0; onChange(); }
    fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && px.ratio < max()) { px.ratio += .25; fast = -30; onChange(); }
  } }; return px;
}
// 창 크기에 맞춘다. fov(세로 화면인지): 화각   lift: 아래 조작판에 가리지 않게 화면을 올리는 정도   after(w, h, 배율): 덧붙일 일
export function fitWindow({ renderer, comp, camera, fov, lift = .42, after, draw = () => comp.render() }) {
  const px = autoRatio(() => { size(); draw(); }); // 크기를 바꾸면 그린 화면이 지워지므로 바로 다시 그린다(안 그리면 한 프레임이 까맣게 깜빡인다). 물 반사처럼 먼저 그릴 것이 있으면 draw로 그것까지 그린다
  function size() {
    const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = fov(w < h); camera.setViewOffset(w, h, 0, document.getElementById('panel').offsetHeight * lift, w, h); camera.updateProjectionMatrix();
    renderer.setPixelRatio(px.ratio); renderer.setSize(w, h, false); comp.setPixelRatio(px.ratio); comp.setSize(w, h); after?.(w, h, px.ratio);
  }
  addEventListener('resize', size); return { px, size };
}

// 하늘에서 오는 반사와 간접광. light(시각, 세기)는 시각이 step보다 바뀌었을 때만 다시 굽는다. reset()은 다음 번에 꼭 굽게 한다
export function skyLight(renderer, scene, sky, mat = sky.material, opt) {
  const S = new THREE.Scene(), m = new THREE.Mesh(sky.geometry, mat), gen = new THREE.PMREMGenerator(renderer); m.frustumCulled = false; S.add(m); let env = null, at = -99;
  const light = (hour, intensity, step = .25) => { if (Math.abs(hour - at) <= step) return; const e = gen.fromScene(S, .02, .1, 10, opt); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = intensity; at = hour; };
  light.reset = () => { at = -99; }; return light;
}

// ── 시점 이동
export const flight = (camera, target, p1, t1, instant) => ({ p0: camera.position.clone(), t0: target.clone(), p1, t1, u: instant ? 1 : 0 });
// secs초 동안 부드럽게 옮긴다. hop(거리): 가운데에서 떠오르는 높이. 지금까지 간 정도(0~1)를 돌려준다
export function glide(f, dt, secs, camera, target, hop) {
  f.u = Math.min(1, f.u + dt / secs); const k = f.u * f.u * (3 - 2 * f.u); camera.position.lerpVectors(f.p0, f.p1, k); if (hop) camera.position.y += Math.sin(k * Math.PI) * hop(f.p0.distanceTo(f.p1)); target.lerpVectors(f.t0, f.t1, k); return k;
}
// 카메라가 높이 g 밑으로 내려가지 않는 가장 큰 내려다보기 각도
export const polarAbove = (camera, target, g) => Math.acos(Math.max(-.98, Math.min(.98, (g - target.y) / camera.position.distanceTo(target))));

// ── HTML에 base64로 넣은 자료
export const bytes = s => Uint8Array.from(atob(s.slice(s.indexOf(',') + 1)), c => c.charCodeAt(0));
export const gunzip = u => new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
export const loadGlb = async (s, zipped) => new GLTFLoader().parseAsync(zipped ? await gunzip(bytes(s)) : bytes(s).buffer, '');
// 파이썬이 묶은 자료(scene.bin.gz)를 읽는다. 앞의 4바이트는 목록(JSON)의 길이, 목록의 [형, 자리, 개수]가 뒤에 이어진 배열을 가리킨다
//   D: 목록과 그 밖의 값, A(이름): 배열, rows(이름, k): k개씩 끊은 배열
const TYPES = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array };
export async function readPack(raw) {
  const buf = await gunzip(bytes(raw)), n0 = new Uint32Array(buf, 0, 1)[0], D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), A = n => { const [t, o, c] = D[n]; return new TYPES[t](buf, 4 + n0 + o, c); };
  return { D, A, rows: (n, k) => { const a = A(n), r = []; for (let i = 0; i < a.length; i += k) r.push(a.subarray(i, i + k)); return r; } };
}
