import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Spine, NS } from './spine.js';
import { makeFilm, DUR, FLY_ON, FLY_OFF, ROAR } from './film.js';
import { warm } from '../../../shared/stage.js';
import bin from './dragon.bin.gz?inline';
import palette from './palette.png?inline'; import glowPng from './palette_glow.png?inline'; import scaleN from './detail_scale.png?inline'; import hairN from './detail_hair.png?inline';

const $ = s => document.querySelector(s), V = THREE.Vector3, Q = THREE.Quaternion, q = new URLSearchParams(location.search), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const FILM = q.has('film'); if (FILM) $('#panel').style.display = 'none';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement); renderer.domElement.setAttribute('aria-label', '움직이는 청룡 3D 화면');
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .5, 400), controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 7; controls.maxDistance = 90; controls.autoRotateSpeed = .8;
const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; scene.add(root);      // 블렌더 좌표(z가 위)를 그대로 쓴다

// ── 모델 풀기
const raw = await (async () => { const b = atob(bin.slice(bin.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })();
const jl = new Uint32Array(raw, 0, 1)[0], meta = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, jl))), at = 4 + jl, TY = { uint16: Uint16Array, uint32: Uint32Array, uint8: Uint8Array, int8: Int8Array }, view = ([o, n, t]) => new TY[t](raw, at + o, n);
const load = (url, srgb, rep) => new Promise((ok, no) => new THREE.TextureLoader().load(url, t => { if (srgb) { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else { t.channel = 1; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; } ok(t); }, undefined, no));
const [mapT, glowT, sN, hN] = await Promise.all([load(palette, 1), load(glowPng, 1), load(scaleN), load(hairN)]);

// ── 변형 셰이더: 관절 → 털 흔들림 → 척추
const spine = new Spine(meta), spineTex = new THREE.DataTexture(spine.data, NS, 3, THREE.RGBAFormat, THREE.FloatType); spineTex.needsUpdate = true;
const J = Array.from({ length: 16 }, () => new THREE.Matrix4()), lo = new V(...meta.lo), size = new V(...meta.hi).sub(lo);
const U = { spine: { value: spineTex }, J: { value: J }, lo: { value: lo }, size: { value: size }, time: { value: 0 }, wind: { value: 0 }, glow: { value: 1 }, wave: { value: -9 }, wavePow: { value: 0 }, hf: { value: new V(...meta.head.f) } };
const SPINE_GLSL = `
uniform highp sampler2D spine;
vec3 turn(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void spineAt(float u, out vec3 p1, out vec4 r, out vec3 p0){ float x = clamp(u,0.,1.)*${NS - 1}., i = min(floor(x), ${NS - 2}.), f = x-i; ivec2 a = ivec2(int(i),0), b = a+ivec2(1,0);
  p1 = mix(texelFetch(spine,a,0).xyz, texelFetch(spine,b,0).xyz, f); a.y=b.y=1; r = normalize(mix(texelFetch(spine,a,0), texelFetch(spine,b,0), f)); a.y=b.y=2; p0 = mix(texelFetch(spine,a,0).xyz, texelFetch(spine,b,0).xyz, f); }`;
const DEFORM = `${SPINE_GLSL}
attribute float aU; attribute float aSide; attribute vec4 aJoint; attribute vec4 aFlex;
uniform mat4 J[16]; uniform vec3 lo, size, hf; uniform float time, wind; varying float vU; varying vec4 vFlex;
vec3 deform(vec3 q, inout vec3 n){
  vec3 p = q*size + lo; float fl = aFlex.x*2.6, wx = aFlex.y*1.15, sd = aFlex.z*6.283, t = time; int b = int(aJoint.x*255.+.5); vU = aU; vFlex = aFlex;
  #ifdef SWAY
  float w = fl*fl*.075/(1.+fl*.5)*(1.+wind*1.4); p += w*vec3(sin(t*2.1+aU*22.+sd*.35+fl*1.6), sin(t*1.7+aU*17.+sd*.5+fl*1.3), sin(t*2.4+aU*25.+sd*.4+fl*1.8)*.8);
  float a = pow(wx, 1.4); p += a*(vec3(.16,.40,.42)*vec3(sin(wx*4.+t*1.1), sin(wx*6.5-t*1.7+aSide*1.2), sin(wx*7.5-t*2.1+aSide*.7)) - hf*wind*a*1.6);
  #endif
  if(b>0){ vec3 k = aJoint.yzw; p = mix(p,(J[b+2]*vec4(p,1.)).xyz,k.z); p = mix(p,(J[b+1]*vec4(p,1.)).xyz,k.y); p = mix(p,(J[b]*vec4(p,1.)).xyz,k.x);
    n = mix(n,mat3(J[b+2])*n,k.z); n = mix(n,mat3(J[b+1])*n,k.y); n = mix(n,mat3(J[b])*n,k.x); }
  vec3 p1,p0; vec4 r; spineAt(aU,p1,r,p0); n = turn(r, normalize(n+1e-5)); return p1 + turn(r, p-p0);
}
`;
const GLOW = `uniform float time, glow, wave, wavePow; varying float vU; varying vec4 vFlex;
float flow(){ float a = .5+.5*sin(vU*30.+time*1.5), b = .5+.5*sin(vU*13.+time*.8+1.); return glow*(.62+.75*a*a*a+.35*b + wavePow*exp(-pow((vU-wave)*11.,2.))); }`;
function hook(m, { sway, depth, extra } = {}) {
  if (sway) m.defines = { ...m.defines, SWAY: '' };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DEFORM);
    if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 dn = vec3(0.,0.,1.); vec3 transformed = deform(position, dn);');
    else { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 dpos = deform(position, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = dpos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLOW).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= flow();' + (extra || '')); } };
  m.customProgramCacheKey = () => [sway, depth, extra].join(); return m;
}
const std = (metalness, roughness, emit, nrm, k, o = {}) => hook(new THREE.MeshStandardMaterial({ map: mapT, emissiveMap: glowT, emissive: 0xffffff, emissiveIntensity: emit * .36, metalness, roughness, side: THREE.DoubleSide, ...(nrm && { normalMap: nrm, normalScale: new THREE.Vector2(k, k) }) }), o);
const eyeM = std(0, .8, 1.9);
const M = { scale: std(.35, .38, 4.4, sN, 1, { sway: true }), fin: std(.25, .4, 3, hN, .9, { sway: true }), spine: std(.12, .38, 2.9, hN, .4), hair: std(0, .5, 2.4, hN, 1, { sway: true }), tooth: std(0, .38, 2, hN, .4), skin: std(.2, .5, 2.4), belly: std(.1, .4, 2.4), mouth: std(0, .4, 2.2, null, 0, { sway: true }), antler: std(.12, .38, 2.9), eye: eyeM,
  pearl: hook(new THREE.MeshStandardMaterial({ color: 0x0b6f9c, emissive: 0x1cb4ec, emissiveIntensity: .8, roughness: .06, metalness: .1 }), { extra: ' { float f = pow(1.-abs(dot(normalize(vNormal), normalize(vViewPosition))),2.); totalEmissiveRadiance *= .55+1.5*f; }' }),
  aura: hook(new THREE.MeshBasicMaterial({ map: mapT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: .5 }), { sway: true }) };
const auraHook = M.aura.onBeforeCompile; M.aura.onBeforeCompile = s => { auraHook(s); s.vertexShader = s.vertexShader.replace('vec3 transformed = dpos;', 'vec3 an = vec3(0.,0.,1.); vec3 transformed = deform(position, an);'); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= .35+.65*pow(.5+.5*sin(vU*46.+time*2.2),2.); outgoingLight *= .5+.5*glow+wavePow*.6*exp(-pow((vU-wave)*9.,2.));\n#include <opaque_fragment>'); }; M.aura.customProgramCacheKey = () => 'aura';
const depthM = [0, 1].map(s => hook(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), { sway: !!s, depth: true }));
for (const [name, a] of Object.entries(meta.meshes)) {
  const g = new THREE.BufferGeometry(), ib = (x, s = 4) => new THREE.InterleavedBuffer(view(x), s), ia = (b, n, o) => new THREE.InterleavedBufferAttribute(b, n, o, true), p = ib(a.pos), n = ib(a.nor), t = ib(a.uv);
  g.setAttribute('position', ia(p, 3, 0)); g.setAttribute('aU', ia(p, 1, 3)); g.setAttribute('normal', ia(n, 3, 0)); g.setAttribute('aSide', ia(n, 1, 3)); g.setAttribute('uv', ia(t, 2, 0)); g.setAttribute('uv1', ia(t, 2, 2)); g.setAttribute('aJoint', new THREE.BufferAttribute(view(a.joint), 4, true)); g.setAttribute('aFlex', new THREE.BufferAttribute(view(a.flex), 4, true)); g.setIndex(new THREE.BufferAttribute(view(a.index), 1));
  const m = new THREE.Mesh(g, M[name]); m.frustumCulled = false; m.receiveShadow = !['aura', 'eye', 'pearl'].includes(name); m.castShadow = ['skin', 'belly', 'antler', 'hair', 'spine'].includes(name); m.customDepthMaterial = depthM[name === 'hair' ? 1 : 0]; if (name === 'aura') m.renderOrder = 2; root.add(m);
}

// ── 하늘과 빛
const NOISE = `float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*n3(p); p = p*2.03+vec3(7.1,3.7,1.3); a *= .5; } return s; }`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { time: U.time, view: { value: new V() }, lit: { value: 1 } },
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform float time, lit; uniform vec3 view; ${NOISE}
  void main(){ vec3 n = normalize(d); vec3 p = n*vec3(3.4,6.2,3.4); float w = fbm(p*.8+vec3(time*.02,0.,0.)), c = fbm(p+vec3(w*1.8-time*.03,w*1.2,time*.015)); float g = exp(-(1.-dot(n,view))*24.);
    vec3 col = mix(vec3(.0012,.0045,.011), vec3(.003,.018,.036), smoothstep(.25,.75,w)); col += vec3(.010,.125,.170)*smoothstep(.34,.72,c)*(.10+1.25*g)*lit; col += vec3(.02,.10,.13)*pow(c,3.)*g*lit*.8;
    gl_FragColor = vec4(col,1.); }` })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
{ const e = new THREE.Scene(), box = (c, k, p, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); e.add(m); }; e.background = new THREE.Color(0x04121f); box(0xbfe4ff, 9, [-6, 9, 5], [7, .2, 7]); box(0x35c4ff, 7, [9, 2, -7], [.2, 9, 8]); box(0x1b7fe0, 4, [-9, -1, -6], [.2, 7, 7]); box(0x9fdcff, 3, [0, 1, 12], [9, 5, .2]); box(0x0d3a5c, 2, [0, -9, 0], [16, .2, 16]);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; scene.environmentIntensity = .34; pm.dispose(); }
const key = new THREE.DirectionalLight(0xe6f2ff, 2.3); key.position.set(-14, 26, 22); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .05; key.shadow.radius = 2.5; const sc = key.shadow.camera; sc.near = 1; sc.far = 90; scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x35c8ff, 1.9); rim.position.set(16, 9, -20); const rim2 = new THREE.DirectionalLight(0x2f7dff, .8); rim2.position.set(-20, -4, -10); scene.add(rim, rim2);
const pearlL = new THREE.PointLight(0x35d0ff, 26, 9, 2), eyeL = new THREE.PointLight(0x35d8ff, 5, 4, 2); root.add(pearlL, eyeL);

// ── 빛 알갱이: 몸 둘레를 따라 흐르는 것, 하늘에 떠 있는 것, 포효할 때 뿜는 것
const PT = 'uniform float px; varying float a; void size_(vec4 mv, float s){ gl_PointSize = clamp(px*s/-mv.z, 1.2, 60.); }', PF = 'varying float a; uniform vec3 tint; void main(){ float r = length(gl_PointCoord-.5)*2.; float g = exp(-r*r*5.)-.0067; if(g<.01) discard; gl_FragColor = vec4(tint*g*a,1.); }', px = { value: 800 };
const points = (n, attr, vs, un, tint) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const s = new Float32Array(n * 4); for (let i = 0; i < n; i++) s.set(attr(i), i * 4); g.setAttribute('s', new THREE.BufferAttribute(s, 4)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, px, tint: { value: new THREE.Color(tint) }, ...un }, vertexShader: PT + 'attribute vec4 s; uniform float time, glow, wave, wavePow;' + vs, fragmentShader: PF })); m.frustumCulled = false; m.renderOrder = 3; root.add(m); return m; };
let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
points(520, () => [R(), R() * 6.283, .5 + 1.5 * R() ** 2, R()], SPINE_GLSL + `void main(){ float u = fract(s.x-time*.012*(.5+s.w)); vec3 p1,p0; vec4 r; spineAt(u,p1,r,p0); float w = s.y+time*.35*(s.w-.5), k = 1.+s.z; vec3 o = vec3(cos(w)*k, sin(w)*k*.8, sin(w*1.7+s.w*9.)*k); vec4 mv = modelViewMatrix*vec4(p1+o,1.); gl_Position = projectionMatrix*mv; a = (.35+.65*sin(time*1.6+s.w*40.))*smoothstep(0.,.05,u)*smoothstep(1.,.95,u); a = max(a,0.)*(.5+glow*.7+wavePow*exp(-pow((u-wave)*9.,2.))); size_(mv,.05+.11*pow(s.w,4.)); }`, {}, 0x7fdcff);
points(500, () => [R() - .5, R() - .5, R() - .5, R()], `void main(){ vec3 p = fract(s.xyz+.5+vec3(time*.004,0.,time*.006*(.5+s.w)))-.5; p = p*vec3(70.,56.,46.)+vec3(0.,0.,6.); p.x += sin(time*.3+s.w*30.); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; a = .55*(.5+.5*sin(time*.9+s.w*50.)); size_(mv,.05+.06*s.w); }`, {}, 0x4fb8e8);
const br = { mouth: { value: new V() }, dir: { value: new V(1, 0, 0) }, age: { value: 9 } };
points(2600, () => [R() * 6.283, Math.sqrt(R()), R(), R()], `uniform vec3 mouth, dir; uniform float age; void main(){ float t = age-s.z*1.3-.25, L = 3.; vec3 e = normalize(cross(dir,vec3(0.,0.,1.))), f = cross(e,dir); float d = 7.5*(1.-exp(-max(t,0.)*1.5))*(.6+.6*s.w); vec3 p = mouth+dir*d+(e*cos(s.x+t)+f*sin(s.x+t))*s.y*s.y*(.12+d*.26)+vec3(0.,0.,.25*t*t*.3); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; a = (t<0.||t>L)?0.:.30*(1.2-s.w)*smoothstep(0.,.15,t)*pow(1.-t/L,2.); size_(mv,(.05+.30*t)*(.25+pow(s.w,3.)*1.6)); if(a<=0.) gl_Position = vec4(2.,2.,2.,1.); }`, br, 0x58ccff);

// ── 관절
const H = meta.head, hv = k => new V(...H[k]), hf = hv('f'), hl = hv('l'), hu = hv('u'), neck = hv('neck'), jaw = hv('jaw'), mouth = hv('mouth'), pearl = new V(...meta.pearl), one = new V(1, 1, 1), t1 = new V(), t2 = new V(), qa = new Q(), qb = new Q(), mt = new THREE.Matrix4(), I = new Q();
const pivot = (m, p, r) => m.compose(p, r, one).multiply(mt.makeTranslation(-p.x, -p.y, -p.z)), ax = (o, a, g) => o.setFromAxisAngle(a, g);
const legs = meta.legs.map((L, k) => { const S = new V(...L.sh), E = new V(...L.E), W = new V(...L.W), i = Math.round(L.u * (NS - 1)), T = spine.rest[i + 1].clone().sub(spine.rest[i - 1]).normalize(), up = spine.up[i].clone(), l = up.clone().cross(T).normalize(), sd = Math.sign(S.clone().sub(spine.rest[i]).dot(l)) || 1;
  const goal = (b, d, s) => T.clone().multiplyScalar(-b).addScaledVector(up, -d).addScaledVector(l, sd * s).normalize(), a = E.clone().sub(S).normalize(), b = W.clone().sub(E).normalize(), qs = new Q().setFromUnitVectors(a, goal(.72, .45, .42)), qe = new Q().setFromUnitVectors(b.clone().applyQuaternion(qs), goal(.92, .30, .10)); qe.premultiply(qs.clone().invert()).multiply(qs);      // 팔꿈치는 어깨가 돌기 전 좌표에서 돈다
  return { S, E, W, l, qs, qe, u: L.u, k }; });
function pose(time, fly, roar, look) {
  const br_ = Math.sin(time * 1.15), r = roar; pivot(J[1], neck, qa.copy(I).multiply(ax(qb, hu, look.x + .03 * Math.sin(time * .7) + r * .06 * Math.sin(time * 23) * .25)).multiply(ax(qb, hl, look.y + .025 * br_ - r * .22))); pivot(J[2], jaw, ax(qb, hl, .02 + .035 * br_ + r * .50)); J[3].identity();
  for (const L of legs) { const b = 4 + 3 * L.k, f = fly * .85, w = Math.sin(time * (1.1 + fly * 1.5) + L.k * 1.9), hold = L.k === 0 ? .55 : 1; qa.copy(I).slerp(L.qs, f).premultiply(ax(qb, L.l, (.045 + fly * .13) * w * hold)); pivot(J[b], L.S, qa); qa.copy(I).slerp(L.qe, f * .8).premultiply(ax(qb, L.l, (.05 + fly * .10) * Math.sin(time * (1.1 + fly * 1.5) + L.k * 1.9 - .9) * hold)); pivot(J[b + 1], L.E, qa); pivot(J[b + 2], L.W, ax(qb, L.l, (.05 + .05 * fly) * Math.sin(time * 1.4 + L.k * 2.3) * hold)); }
}

// ── 후처리와 크기
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .26, .55, .8); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); const outP = new OutputPass(); comp.addPass(outP);
// 블렌더 렌더의 'AgX 고대비'에 맞춘 마지막 색 보정
outP.material.fragmentShader = outP.material.fragmentShader.replace(/\}\s*$/, ' vec3 g_ = gl_FragColor.rgb; g_ = pow(g_, vec3(1.32)); float l_ = dot(g_, vec3(.2126,.7152,.0722)); g_ = max(mix(vec3(l_), g_, 1.0), 0.); gl_FragColor.rgb = g_*(1.+.12*(1.-g_)); }');
const MAXR = Math.min(devicePixelRatio, 1.75); let ratio = MAXR, home = 1;
function size_() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const lift = $('#panel').offsetHeight * .45; camera.setViewOffset(w, h, 0, lift, w, h); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); px.value = h * ratio / (2 * Math.tan(camera.fov * Math.PI / 360)); }
const centre = new V(.4, 6.3, 0); { const fit = Math.max(1, 1.42 / (innerWidth / innerHeight)); controls.target.copy(centre); camera.position.set(centre.x + 1.5, centre.y + 1.2, 38 * fit); if (q.get('v')) { const [az, el, d] = q.get('v').split(',').map(Number), tg = (q.get('at') || '').split(',').map(Number); if (tg.length === 3) controls.target.set(tg[0], tg[2], -tg[1]); camera.position.setFromSphericalCoords(d, Math.PI / 2 - el, az).add(controls.target); } }
size_(); addEventListener('resize', size_);

// ── 조작
const S = { time: 0, travel: 0, vel: 0, flying: false, fly: 0, roar: 9, speed: 1, glow: 1, far: 1, frames: 0, look: new THREE.Vector2(), mouse: null, spine, ratio: () => ratio }; window.__dragon = S;
const press = (b, v) => b.setAttribute('aria-pressed', v); $('#fly').onclick = () => { S.flying = !S.flying; press($('#fly'), S.flying); }; $('#roar').onclick = () => { S.roar = 0; }; $('#spin').onclick = () => { controls.autoRotate = !controls.autoRotate; press($('#spin'), controls.autoRotate); };
$('#speed').oninput = e => S.speed = +e.target.value; $('#glow').oninput = e => S.glow = +e.target.value;
renderer.domElement.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') S.mouse = [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; }); document.addEventListener('pointerleave', () => S.mouse = null);
const VMAX = 11.5; if (!calm && !q.has('still') && !FILM) { S.travel = spine.total * .52; S.vel = VMAX; S.fly = 1; S.roar = -99; }      // 하늘을 돌아 들어와 자세를 잡는다
const follow = new V(), prevF = new V(), head = new V(), c1 = new V(), qi = new Q();
function step(dt) {
  S.time += dt; const T = spine.total;
  if (S.flying || S.travel > 0) { const rem = T - S.travel, v = S.flying ? VMAX : Math.min(VMAX, Math.sqrt(2 * 4.2 * rem) + .25); S.vel += clamp(v - S.vel, -30 * dt, 4.5 * dt); S.travel += S.vel * dt; if (S.travel >= T) { if (S.flying) S.travel -= T; else { S.travel = 0; S.vel = 0; if (S.roar < -50) S.roar = -.5; } } } else S.vel = 0;
  S.fly = THREE.MathUtils.damp(S.fly, S.vel / VMAX, 2.2, dt); S.roar += S.roar > -50 ? dt : 0;
}
function draw(dt) {
  const t = S.time, r = S.roar, open = r > 0 ? ss(r, .15, .5) * (1 - ss(r, 1.9, 2.7)) : 0, inn = S.travel, idle = 1 - .55 * S.fly; spine.update(inn, t, idle, S.fly); spineTex.needsUpdate = true;
  // 마우스 쪽을 살짝 본다
  head.copy(spine.carry(neck, 1, t1)); let lx = 0, ly = 0; if (S.mouse && !q.has('still')) { t2.set(S.mouse[0], S.mouse[1], .5).unproject(camera).sub(camera.position).normalize(); root.worldToLocal(c1.copy(camera.position)); const d = root.worldToLocal(t2.add(camera.position)).sub(c1).normalize(); c1.addScaledVector(d, Math.max(4, head.distanceTo(c1) - 9)).sub(head).normalize().applyQuaternion(qi.copy(spine.q[NS - 1]).invert()); lx = clamp(Math.atan2(c1.dot(hl), Math.max(.15, c1.dot(hf))) * .45, -.38, .38) * (1 - S.fly * .6); ly = clamp(-Math.asin(clamp(c1.dot(hu), -1, 1)) * .35, -.22, .22) * (1 - S.fly * .6); }
  S.look.x = THREE.MathUtils.damp(S.look.x, lx, 2.5, dt); S.look.y = THREE.MathUtils.damp(S.look.y, ly, 2.5, dt); pose(t, S.fly, open, S.look);
  U.time.value = t; U.wind.value = S.fly; U.glow.value = S.glow * (1 + .25 * open); U.wave.value = 1.08 - Math.max(0, r - .2) * .52; U.wavePow.value = r > 0 && r < 3.5 ? 3.6 * S.glow * ss(r, 0, .45) * (1 - ss(r, 2, 3.5)) : 0; eyeM.emissiveIntensity = 1.5 * (1 + .12 * Math.sin(t * 1.3) + 1.2 * open); br.age.value = r > 0 ? r : 9;
  t1.copy(mouth).applyMatrix4(J[1]); spine.carry(t1, 1, br.mouth.value); br.dir.value.copy(hf).applyQuaternion(qa.setFromRotationMatrix(J[1])).applyQuaternion(spine.q[NS - 1]);
  t1.copy(pearl).applyMatrix4(J[6]).applyMatrix4(J[5]).applyMatrix4(J[4]); spine.carry(t1, legs[0].u, pearlL.position); pearlL.position.y -= .9; pearlL.intensity = 9 * S.glow * (1 + .15 * Math.sin(t * 1.9)); t1.set(...H.eyes[0]).add(t2.set(...H.eyes[1])).multiplyScalar(.5).addScaledVector(hf, .75).addScaledVector(hu, .45).applyMatrix4(J[1]); spine.carry(t1, 1, eyeL.position); eyeL.intensity = 1.6 * S.glow * (1 + 2 * open);
  // 날 때는 몸의 가운데를 천천히 따라가고 조금 물러난다
  follow.set(0, 0, 0); for (let i = 0; i < NS; i += 8) follow.add(spine.pos[i]); follow.divideScalar(NS / 8); const f = S.fly * .85; t1.set(follow.x, follow.z, -follow.y).sub(centre).multiplyScalar(f); if (!q.has('v') && !FILM) { t2.copy(t1).sub(prevF).multiplyScalar(S.frames ? 1 - Math.exp(-2.5 * dt) : 1); prevF.add(t2); controls.target.add(t2); camera.position.add(t2); const far = 1 + .55 * S.fly; camera.position.sub(controls.target).multiplyScalar(far / S.far).add(controls.target); S.far = far; }
  t1.set(follow.x, follow.z, -follow.y); key.target.position.copy(t1); key.position.copy(t1).add(t2.set(-14, 26, 22)); const w = 13 + 9 * S.fly; if (Math.abs(sc.right - w) > .05) { sc.left = -w; sc.right = w; sc.top = w; sc.bottom = -w; sc.updateProjectionMatrix(); }
  if (FILM) { const [p, l, fov] = film.shot(S.film); camera.position.set(p.x, p.z, -p.y); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(l.x, l.z, -l.y); camera.updateMatrixWorld(); } else controls.update(dt);
  sky.position.copy(camera.position); camera.getWorldDirection(sky.material.uniforms.view.value); sky.material.uniforms.lit.value = .75 + .25 * S.glow + .5 * open; comp.render(dt); S.frames++;
}
// ── 느리면 해상도를 낮추고 여유가 있으면 되돌린다
let last = 0, slow = 0, cnt = 0, hold = 0; function loop(now) { const ms = now - last, dt = Math.min(.05, ms / 1000); last = now;
  if (ms < 400) { slow += ms; if (++cnt === 40) { const m = slow / 40; if (m > 24 && ratio > .8) { ratio = Math.max(.8, ratio * .85); hold = 8; size_(); } else if (m < 17.5 && ratio < MAXR && --hold < 0) { ratio = Math.min(MAXR, ratio * 1.1); hold = 20; size_(); } S.ms = m; slow = cnt = 0; } }
  step(dt * S.speed); draw(dt); requestAnimationFrame(loop); }
const film = FILM && makeFilm(spine);
// 첫 그림을 그리기 전에 셰이더를 한꺼번에 맡긴다. 빛 번짐도 첫 화면부터 쓰므로 함께 맡긴다
{ const P = new THREE.Scene(); for (const m of [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial]) P.add(new THREE.Mesh(bloom._fsQuad._mesh.geometry, m)); const to = renderer.getRenderTarget(); renderer.setRenderTarget(comp.readBuffer); renderer.compile(P, camera); renderer.setRenderTarget(to); await warm(renderer, scene, camera, comp); }
if (FILM) {      // 영상: 바깥(film.mjs)에서 한 프레임씩 부른다. 실제 시간과 상관없이 늘 같은 결과가 나온다
  ratio = +q.get('ratio') || 1; camera.near = .2; size_(); camera.clearViewOffset(); S.film = 0; let n = 0; const fps = +q.get('fps') || 60; S.dur = DUR;
  const advance = () => { const dt = 1 / fps, a = S.film; if (n++) { S.film = (n - 1) * dt; for (const x of ROAR) if (a < x && S.film >= x) S.roar = 0; S.flying = S.film >= FLY_ON && S.film < FLY_OFF; step(dt); } spine.update(S.travel, S.time, 1 - .55 * S.fly, S.fly); film.track(dt); };
  S.to = f => { while (n <= f) advance(); draw(1 / fps); return S.travel; };      // f번째 프레임까지 움직이고 그린다
  S.canvas = renderer.domElement; $('#msg').style.display = 'none'; S.to(0); S.ready = true;
} else if (q.has('still')) { S.time = +q.get('t') || 0; S.travel = (+q.get('s') || 0) * spine.total; S.fly = S.travel ? 1 : 0; S.roar = +q.get('r') || 9; for (let i = 0; i < 3; i++) draw(.016); $('#msg').classList.add('done'); }
else { step(0); draw(.016); $('#msg').classList.add('done'); last = performance.now(); requestAnimationFrame(loop); }
