import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, fbm, ridged, smooth, noiseTex } from './noise.js';
import { S, setHour, phase } from './day.js';
import glb from '../../namsan_tower.glb?inline';
import { moveKeys } from '../../../../shared/move-keys.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), PI2 = Math.PI * 2;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 42000);

// ── 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const U = { uN: { value: noiseTex }, uSun: { value: S.sun }, uHor: { value: S.hor }, uZen: { value: S.zen }, uGlow: { value: S.glow }, uCloudCol: { value: new THREE.Vector3() }, uNight: { value: 0 }, uLamp: { value: 0 }, uCity: { value: 0 }, uTw: { value: new THREE.Vector3(.03, .22, 1) }, uBeacon: { value: 0 }, uT: { value: 0 } };
const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw; uniform float uNight,uLamp,uCity,uBeacon,uT;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/8200.,1.25)); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.85,f); }
`;
// 기본 재질에 색(albedo)과 발광(emit) 코드를 끼워 넣고 안개를 바꾼다. vW: 월드 위치, vN0: 월드 법선
function patch(m, { pars = '', vpars = '', vert = '', albedo = '', emit = '' }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;\n' + vpars).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
      #endif
      vW=(modelMatrix*w).xyz; vN0=normalize(mat3(modelMatrix)*n); ${vert} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;\n' + HEAD + pars).replace('#include <color_fragment>', '#include <color_fragment>\n' + albedo)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emit).replace('#include <fog_fragment>', 'gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);');
  }; m.customProgramCacheKey = () => pars + vert + albedo + emit; return m;
}
const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

// ── 하늘: 노을, 해, 달, 별, 흐르는 구름
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD;\n${HEAD}
  float den(vec2 p){ float a=texture2D(uN,p*.055).r,b=texture2D(uN,p*.19+.3).g,c=texture2D(uN,p*.6+.7).b,d=texture2D(uN,p*1.9).r; return smoothstep(.47,.76,a*.55+b*.27+c*.13+d*.07); }
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,sqrt(y));
    c=mix(c,uGlow,(pow(s,4.)*.5+pow(s,40.)*.4)*(.3+.7*exp(-5.*y)));
    vec2 p=d.xz/(y+.13)+vec2(uT*.010,uT*.004); float k=den(p), lit=clamp(k-den(p+normalize(uSun.xz+1e-4)*.13)*.75,0.,1.), a=k*smoothstep(0.,.2,d.y)*.85;
    vec3 g=floor(d*210.), f=fract(d*210.)-.5; float r=h21(g.xy+g.z*17.3); float st=step(.985,r)*smoothstep(.34,.0,length(f))*(.7+.3*sin(uT*2.+r*900.))*pow(h21(g.yz+g.x*3.1),3.); c+=vec3(.9,.95,1.)*st*uNight*smoothstep(.04,.35,y)*5.*(1.-a);
    c=mix(c,mix(mix(uZen,uHor,.55),uCloudCol,clamp(lit*1.5+.12,0.,1.)),a);
    c+=(uGlow+vec3(.3))*9.*smoothstep(.99972,.99988,s)*smoothstep(-.012,.004,d.y)*(1.-a);
    vec3 mo=normalize(vec3(-.52,.50,.42)); float m=dot(d,mo), q=texture2D(uN,(d.xz+d.y)*7.).r; c+=(vec3(.95,.93,.85)*(.55+q*.6)*smoothstep(.99985,.99990,m)*1.6+vec3(.10,.12,.18)*pow(max(m,0.),900.))*uNight*(1.-a);
    c=mix(c,uHor*.85,smoothstep(0.,-.03,d.y)); gl_FragColor=vec4(c,1.); }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, skyMat)); envScene.children[0].frustumCulled = false; const pmrem = new THREE.PMREMGenerator(renderer); let env = null, envH = -99;
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 190, bottom: -190, near: 100, far: 1500 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .5; sun.target.position.set(0, 90, 0); scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.52, .5, .42); scene.add(moon); renderer.shadowMap.autoUpdate = false; let shadowH = -9;

// ── 땅: 남산(타워 바닥이 0m), 215m 아래 시가지, 멀리 산줄기
const GY = (x, z) => {
  const r = Math.hypot(x, z), a = Math.atan2(-z, x); if (r < 36) return -.8;
  const hill = -215 * Math.pow(smooth(20, 760 + 120 * Math.cos(2 * a + .6), r), .85) + 22 * (fbm(x * .006 + 5, z * .006, 4) - .5) * smooth(45, 200, r) * smooth(900, 500, r);
  return hill + (r > 6200 ? Math.max(0, smooth(6200, 11000, r) * (ridged(x * .00024 + 3, z * .00024 + 8, 5) * 1500 - 180 + 500 * smooth(.2, 1, Math.sin(a)))) : 0);
};
const riverZ = x => 3300 - 420 * Math.sin(x * .00055 + .8), R = rng(8), o = new THREE.Object3D();
{
  const A = 220, rs = []; for (let i = 0; i <= 5; i++) rs.push(i * 8); for (let r = 48; r < 900; r += 11) rs.push(r); for (let r = 900; r < 17000; r *= 1.034) rs.push(r);
  const p = [], idx = [], n = rs.length; for (let i = 0; i <= A; i++) for (const r of rs) { const a = (i % A) / A * PI2, x = r * Math.cos(a), z = r * Math.sin(a); p.push(x, GY(x, z), z); }
  for (let i = 0; i < A; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, std({ roughness: .95, side: THREE.DoubleSide }, {
    pars: `float edge(vec2 p){ vec2 n=floor(p), f=fract(p); vec2 mg,mr; float md=8.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j), o=vec2(h21(n+g),h21(n+g+57.)); vec2 r=g+o-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
      md=8.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j), o=vec2(h21(n+g),h21(n+g+57.)); vec2 r=g+o-f; if(dot(mr-r,mr-r)>1e-5) md=min(md,dot(.5*(mr+r),normalize(r-mr))); } return md; }`,
    albedo: `float R0=length(vW.xz), city=smoothstep(-175.,-200.,vW.y)*(1.-smoothstep(5600.,7200.,R0)); float n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.03).g;
      diffuseColor.rgb=mix(mix(vec3(.018,.030,.010),vec3(.045,.060,.020),n1),mix(vec3(.09),vec3(.17,.17,.155),n0),city); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.048,.032),smoothstep(5600.,7500.,R0));`,
    emit: `float cd=distance(vW,cameraPosition), e0=edge(vW.xz/105.), e1=edge(vW.xz/520.+9.), wd=.007+cd*3e-6; float st=smoothstep(wd*2.6,wd*.6,e0)*.35+smoothstep(wd,wd*.2,e1)*1.3; st=mix(st,.07,smoothstep(2500.,5000.,cd));
      totalEmissiveRadiance+=vec3(1.,.50,.17)*st*city*uCity*(.35+n1*.8)*.85;` })); m.receiveShadow = true; scene.add(m);
  // 한강
  const rp = [], ri = []; for (let i = 0; i <= 120; i++) { const x = -9500 + i * 158, w = 330 + 60 * Math.sin(x * .001); rp.push(x, -213, riverZ(x) - w, x, -213, riverZ(x) + w); if (i < 120) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals(); scene.add(new THREE.Mesh(rg, std({ color: 0x0c1a22, roughness: .16, metalness: .1, side: THREE.DoubleSide }, { emit: 'totalEmissiveRadiance+=vec3(1.,.55,.22)*uCity*.05*(.4+texture2D(uN,vec2(vW.x*.012,vW.z*.0011)).r);' })));
}
// ── 시가지: 상자마다 창문 격자를 셰이더로 그린다
{
  const list = []; for (let i = 0; i < 60000; i++) {
    const r = 600 + Math.pow(R(), .95) * 6300, a = R() * PI2, x = r * Math.cos(a), z = r * Math.sin(a), y = GY(x, z); if (y > -178 || Math.abs(z - riverZ(x)) < 430 || fbm(x * .0011 + 7, z * .0011, 3) < .20) continue;
    const d = noise(x * .0016 + 31, z * .0016 + 4); let h = 9 - Math.log(R() * R() + 1e-5) * 7 * (.4 + 1.8 * d * d) + (R() < .06 && d > .45 ? R() * 110 : 0); if (r < 1000) h = Math.min(h, 24); const w = 11 + R() * 20 + (h > 70 ? 12 : 0);
    list.push([x, y, z, w, h, 10 + R() * 15, Math.round(noise(x * .0012, z * .0012 + 50) * 5) * .32, R()]);
  }
  const g = new THREE.BoxGeometry(1, 1, 1), at = new Float32Array(list.length * 4), m = new THREE.InstancedMesh(g, std({ roughness: .7 }, {
    vpars: 'attribute vec4 aS; varying vec3 vB; varying float vR;', vert: 'vB=vec3(abs(normal.x)>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x,(position.y+.5)*aS.y,abs(normal.y)); vR=aS.w;', pars: 'varying vec3 vB; varying float vR;',
    albedo: `vec2 gu=vB.xy/vec2(3.6,3.4), gf=fract(gu); float wall=1.-step(.5,vB.z), cd=distance(vW,cameraPosition), fd=smoothstep(1300.,3200.,cd); float win=step(.2,gf.x)*step(gf.x,.86)*step(.26,gf.y)*step(gf.y,.82)*wall;
      diffuseColor.rgb=mix(mix(vec3(.20,.19,.18),vec3(.58,.56,.52),fract(vR*13.7)),vec3(.05,.065,.08),mix(win*.75,wall*.26,fd));`,
    emit: `float amt=uCity*(.10+.45*pow(fract(vR*7.3),1.6)); float on=step(h21(floor(gu)+floor(vR*977.)),amt); totalEmissiveRadiance+=mix(vec3(1.,.60,.28),vec3(.78,.88,1.),step(.62,fract(vR*31.7)))*mix(win*on*1.7,wall*amt*.30*(.3+1.4*h21(floor(gu/3.)+vR*91.)),fd); totalEmissiveRadiance+=vec3(1.,.5,.2)*uCity*.22*exp(-max(vB.y,0.)*.16)*wall;` }), list.length);
  list.forEach(([x, y, z, w, h, d, r, k], i) => { o.position.set(x, y + h / 2 - 3, z); o.rotation.set(0, r, 0); o.scale.set(w, h + 6, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([w, h + 6, d, k], i * 4); }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); m.frustumCulled = false; scene.add(m);
}
// ── 숲
{
  const mat = std({ roughness: .9, envMapIntensity: .5 }, { vpars: 'varying float vH;', vert: 'vH=position.y;', pars: 'varying float vH;',
    albedo: `float l0=texture2D(uN,vW.xz*.0052).r, l1=texture2D(uN,vec2(vW.x+vW.y*.7,vW.z-vW.y*.5)*.11).g, l2=texture2D(uN,vec2(vW.x-vW.y*.6,vW.z+vW.y*.8)*.42).b; float lf=l1*.5+l2*.5;
      diffuseColor.rgb=mix(mix(vec3(.026,.052,.014),vec3(.115,.118,.026),smoothstep(.35,.7,l0*.7+l1*.35)),vec3(.012,.022,.007),smoothstep(.62,.30,lf)*.8)*(.35+.65*smoothstep(1.5,7.,vH));`,
    emit: 'float rr=length(vW.xz); totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.62,.28)*2.2*smoothstep(85.,34.,rr)+uTw*.35*smoothstep(150.,40.,rr))*uLamp*smoothstep(1.,7.,vH);' });
  const tree = (n, det, seed) => { const r = rng(seed), gs = []; for (let k = 0; k < n; k++) { const g = new THREE.IcosahedronGeometry(n > 1 ? 1.7 + r() * .9 : 3.4, det), p = g.attributes.position, c = n > 1 ? [(r() - .5) * 5, 4.4 + r() * 3.4, (r() - .5) * 5] : [0, 5, 0]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = .72 + .56 * noise(x * 1.1 + z * .7 + k * 9 + 20, y * 1.1 - z * .6 + 20); p.setXYZ(i, x * s + c[0], y * s + c[1], z * s + c[2]); } g.computeVertexNormals(); gs.push(g); } return mergeGeometries(gs); };
  // 정점 법선을 덩어리 중심에서 바깥으로 돌려 각진 면이 보이지 않게 한다
  const soft = g => { const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), (p.getY(i) - 4) * 1.2, p.getZ(i)).normalize().multiplyScalar(1.4); n.setXYZ(i, ...v.add(new THREE.Vector3().fromBufferAttribute(n, i)).normalize()); } return g; };
  const near = [1, 2, 3].map(s => soft(tree(7, 1, s))), far = [soft(tree(3, 1, 9)), soft(tree(1, 1, 4))], bins = [[], [], [], [], []];
  for (let i = 0; i < 17000; i++) { const r = 38 + Math.pow(R(), .7) * 690, a = R() * PI2, x = r * Math.cos(a), z = r * Math.sin(a), y = GY(x, z); if (y < -196) continue; bins[r < 120 ? i % 3 : r < 260 ? 3 : 4].push([x, y - .8, z, (r < 60 ? .8 : 1) + R() * .7]); }
  bins.forEach((b, k) => { const m = new THREE.InstancedMesh(k < 3 ? near[k] : far[k - 3], mat, b.length); b.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(0, R() * PI2, 0); o.scale.set(s, s * (.9 + R() * .3), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = k < 3; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });
}
// ── 타워: Blender 에서 만든 모델에 밤 조명을 입힌다
const led = (r, y, w, code) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 160).rotateX(Math.PI / 2), std({ color: 0x555555 }, { emit: `totalEmissiveRadiance+=${code}*uLamp;` })); m.position.y = y; scene.add(m); };
led(13.32, 126.1, .13, 'vec3(1.,.10,.05)*5.'); led(6.35, 97.2, .16, 'uTw*6.'); led(15.95, 100.4, .13, 'uTw*2.5');
const EMIT = {
  Concrete: `float y=vW.y, up=smoothstep(36.5,38.,y)*(.30+exp((37.-y)/24.)), lo=step(y,23.)*(.12+.8*exp((9.7-y)/7.)); float groove=smoothstep(.10,.0,abs(fract(y/1.5)-.03)); totalEmissiveRadiance+=mix(vec3(1.,.80,.52),uTw,step(30.,y))*(up+lo)*(.62+groove*1.1)*uLamp*.62;`,
  Dark: 'totalEmissiveRadiance+=uTw*(.02+.30*exp((5.5-length(vW.xz))*.2))*uLamp;',
  Glass: 'vec2 c=floor(vec2(atan(vW.z,vW.x)*36./3.14159,vW.y/3.2)); float k=h21(c+40.); totalEmissiveRadiance+=mix(vec3(1.,.60,.26),vec3(1.,.82,.55),k)*step(k,uLamp*.88)*(.35+.75*h21(c+7.));',
  Lamp: 'totalEmissiveRadiance+=vec3(1.,.8,.52)*uLamp*9.;', Beacon: 'totalEmissiveRadiance+=vec3(1.,.05,.02)*uBeacon;',
  Red: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.7)*uLamp*.42;', MastWhite: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.7)*uLamp*.20;', Cladding: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.8,.6)*.10+uTw*.5*exp((101.-vW.y)*.35))*uLamp;', White: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.58)*uLamp*.22;', Steel: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.82,.58)*.1+uTw*.25)*uLamp;', Paving: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.40)*uLamp*(.25+.9*smoothstep(8.,0.,abs(length(vW.xz)-27.)));', Frame: ''
};
async function loadTower() {
  const b = atob(glb.slice(glb.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const g = await new GLTFLoader().parseAsync(u.buffer, ''), seen = new Set();
  g.scene.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; const t = m.material; if (!seen.has(t)) { seen.add(t); t.emissive.set(0); t.side = THREE.DoubleSide; const n = t.name.split('.')[0]; if (n === 'Glass') { t.roughness = .06; t.metalness = .6; t.color.set(0x24343c); } patch(t, { emit: EMIT[n] ?? '' }); } }); scene.add(g.scene);
}

// ── 화면 합성과 조작
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .55, .9); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass());
const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, enablePan: false, minDistance: 48, maxDistance: 1500, autoRotate: true, autoRotateSpeed: -.9, zoomSpeed: .7, rotateSpeed: .6 });
let ratio = Math.min(devicePixelRatio, 1.5); function size() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 50 : 36; const lift = $('#panel').offsetHeight * .42; camera.setViewOffset(w, h, 0, lift, w, h); camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); } addEventListener('resize', size);
// 시점: [카메라, 바라볼 곳, 자동 회전]. '전망대'는 창밖을 내다본다.
const VIEWS = { '전체': [[-235, 52, 385], [0, 108, 0]], '전망대 앞': [[-62, 128, 74], [0, 114, 0]], '올려다보기': [[-19, 2.6, 24.4], [0, 74, 0]], '하늘에서': [[-190, 330, 250], [0, 84, 0]], '전망대에서': [[-12, 121, 13], [-13.4, 120.8, 14.6]] };
let fly = null, view = '전체';
function go(n, instant) { const [p, t] = VIEWS[n]; view = n; keys.stop(); const inside = n === '전망대에서'; ctl.enableZoom = !inside; ctl.minDistance = inside ? .1 : 48; ctl.rotateSpeed = inside ? -.35 : .6; fly = { p0: camera.position.clone(), t0: ctl.target.clone(), p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), u: instant ? 1 : 0 }; document.querySelectorAll('#views button[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n)); }
const btn = (box, label, fn, cls, title) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = () => fn(b); $(box).append(b); return b; };
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = btn('#views', '자동 회전', b => { ctl.autoRotate = !ctl.autoRotate; b.setAttribute('aria-pressed', ctl.autoRotate); }); spin.setAttribute('aria-pressed', true);
const COL = { 파랑: [.03, .22, 1], 초록: [.02, 1, .36], 노랑: [1, .62, .06], 빨강: [1, .05, .03], 보라: [.62, .10, 1], 하양: [1, .84, .66] }, names = Object.keys(COL); let color = null; const tw = U.uTw.value, want = new THREE.Vector3(...COL.파랑);
const press = () => document.querySelectorAll('#colors button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.c || null) === color));
btn('#colors', '자동', () => { color = null; press(); }); for (const n in COL) { const b = btn('#colors', '', () => { color = n; press(); if (S.lamp < .5) { hour = 20.5; } }, 'chip', n); b.dataset.c = n; b.style.setProperty('--c', `rgb(${COL[n].map(v => 255 * Math.pow(v, .45)).join(',')})`); } press();
let hour = q.has('t') ? +q.get('t') : 16.4, playing = q.get('play') !== '0'; const range = $('#hour'), play = $('#play');
const setPlay = v => { playing = v; play.textContent = v ? '정지' : '재생'; play.setAttribute('aria-pressed', v); }; setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { hour = +range.value % 24; setPlay(false); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });

function apply(dt) {
  setHour(hour); const n = U.uNight.value = S.night; U.uLamp.value = S.lamp; U.uCity.value = S.city; U.uBeacon.value = S.lamp * (1.5 + 14 * Math.pow(Math.max(0, Math.sin(U.uT.value * 4.2)), 6));
  U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, .4).addScaledVector(S.hor, .35).addScalar(.01);
  sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); sun.intensity = S.power * .95; sun.castShadow = S.power > .02; sun.position.copy(S.sun).multiplyScalar(700).add(sun.target.position); moon.intensity = .16 * n; if (Math.abs(hour - shadowH) > .02) { renderer.shadowMap.needsUpdate = true; shadowH = hour; }
  renderer.toneMappingExposure = 1.0 + .10 * n; bloom.strength = .06 + .22 * S.lamp;
  if (Math.abs(hour - envH) > .25) { const e = pmrem.fromScene(envScene, .02, .1, 10); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = 1; envH = hour; }   // 반사와 간접광
  want.set(...COL[color ?? names[Math.floor(((hour + 6) % 24) / 2.4) % 5]]); tw.lerp(want, 1 - Math.exp(-dt * 3));
  range.value = hour; const mm = Math.floor(hour * 60); $('#clock b').textContent = String(Math.floor(mm / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(mm % 60 / 10) * 10).padStart(2, '0'); $('#clock span').textContent = phase(hour);
}
size(); let last = 0, slow = 0, fast = 0, frames = 0;
const keys = moveKeys({ camera, ctl, ground: (x, z) => GY(x, z) + (Math.hypot(x, z) < 36 ? 2.6 : 11), box: [-900, 900, -900, 900, 600], walk: 4, max: 120, reach: 150, can: () => !fly && view !== '전망대에서', onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }, solid: p => Math.hypot(p.x, p.z) < (p.y < 20 ? 17 : p.y < 40 ? 13 : p.y < 88 ? 8.5 : p.y < 130 ? 18.5 : p.y < 140 ? 12 : p.y < 200 ? 6.5 : p.y < 236 ? 4 : 0) });
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt * (playing ? 3 : 1); if (playing) hour = (hour + dt * .55) % 24; apply(dt);
  if (fly) { fly.u = Math.min(1, fly.u + dt / 2.2); const k = fly.u * fly.u * (3 - 2 * fly.u); camera.position.lerpVectors(fly.p0, fly.p1, k); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (view !== '전망대에서') { const h = Math.hypot(camera.position.x, camera.position.z); if (h < 26 && k < 1) { camera.position.x *= 26 / h; camera.position.z *= 26 / h; } } if (fly.u >= 1) fly = null; }
  // 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
  if (view !== '전망대에서') { const p = camera.position, r = p.distanceTo(ctl.target), h = Math.hypot(p.x, p.z), g = GY(p.x, p.z) + (h < 36 ? 2.4 : 13); ctl.maxPolarAngle = Math.acos(Math.max(-.98, Math.min(.98, (g - ctl.target.y) / r))); } else ctl.maxPolarAngle = Math.PI;
  const ar = ctl.autoRotate; if (fly) { ctl.autoRotate = false; } if (view === '전망대에서' && !fly) ctl.autoRotate = false; ctl.enabled = !fly; keys.move(dt); ctl.update(); ctl.autoRotate = ar;
  if (view === '전망대에서' && !fly) { if (ar && !drag) { const c = Math.cos(dt * .05), s = Math.sin(dt * .05); for (const v of [camera.position, ctl.target]) v.set(v.x * c - v.z * s, v.y, v.x * s + v.z * c); } const d = ctl.target.clone().sub(camera.position).setY(0).normalize(), t = ctl.target.clone().sub(camera.position); camera.position.set(d.x * 17.4, 121, d.z * 17.4); ctl.target.copy(camera.position).add(t); }
  comp.render(); frames++;
  if (frames > 40 && !document.hidden) { slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = fast = 0; size(); } fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && ratio < Math.min(devicePixelRatio, 1.5)) { ratio += .25; fast = -30; size(); } }   // 느리면 해상도를 낮추고, 여유가 이어지면 되돌린다
  requestAnimationFrame(frame);
}
let drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
await loadTower(); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); camera.position.set(...VIEWS[view][0]); ctl.target.set(...VIEWS[view][1]); apply(.016); comp.render(); renderer.getContext().finish();
$('#msg').classList.add('done'); requestAnimationFrame(frame); window.__tower = { get ratio() { return ratio; }, get frames() { return frames; }, get hour() { return hour; }, camera };
