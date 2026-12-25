import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, fbm, noiseTex } from './noise.js';
import { S, DATES, setHour, phase, elevation, eqDir } from './day.js';
import SKY from './stars.json';
import LAY from './layout.json';
import glb from '../../cheomseongdae.glb?gz';
import props from './props.glb?gz';
import { moveKeys } from '../../../../shared/move-keys.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), PI2 = Math.PI * 2, clamp = THREE.MathUtils.clamp;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 30000), R = rng(8), o = new THREE.Object3D();

// ── 모든 재질이 함께 쓰는 값. 시각과 계절이 바뀌면 이것만 고친다.
const lamps = LAY.lamps.map(([x, y]) => new THREE.Vector2(x, -y)), segs = LAY.paths.map(([a, b]) => new THREE.Vector4(a[0], -a[1], b[0], -b[1])), [FX, FY, FW, FH] = LAY.field;
const U = { uN: { value: noiseTex }, uSun: { value: S.sun }, uHor: { value: S.hor }, uZen: { value: S.zen }, uGlow: { value: S.glow }, uEq: { value: S.eq }, uCloudCol: { value: new THREE.Vector3() }, uNight: { value: 0 }, uLamp: { value: 0 }, uCity: { value: 0 }, uTw: { value: new THREE.Vector3(1, .6, .24) }, uDim: { value: 1 }, uT: { value: 0 },
  uLawn: { value: new THREE.Vector3() }, uDry: { value: new THREE.Vector3() }, uLeafA: { value: new THREE.Vector3() }, uLeafB: { value: new THREE.Vector3() }, uLeafN: { value: 1 }, uBloom: { value: new THREE.Vector3() }, uLp: { value: lamps }, uPath: { value: segs }, uField: { value: new THREE.Vector4(FX, -FY, FW, FH) } };
const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw,uLawn,uDry,uLeafA,uLeafB,uBloom; uniform float uNight,uLamp,uCity,uT,uDim; uniform mat3 uEq; uniform vec2 uLp[${lamps.length}]; uniform vec4 uPath[${segs.length}]; uniform vec4 uField;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/10500.,1.2)); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.85,f); }
float pools(vec3 w){ float s=0.; if(uLamp<.001) return s; for(int i=0;i<${lamps.length};i++){ vec2 d=w.xz-uLp[i]; s+=1./(1.+dot(d,d)*.09+pow(w.y-3.9,2.)*.05); } return s; }
`, POOLV = 'uniform float uLamp; uniform vec2 uLp[' + lamps.length + ']; varying float vP;\n' + HEAD.slice(HEAD.indexOf('float pools'));
// 투광기 넷은 마당 안(반지름 30m)만 비춘다. 그 밖의 점과 돌의 등진 면에서는 그림자를 찾지 않고, 멀리 있는 재질(far)은 아예 계산을 뺀다.
const LB = THREE.ShaderChunk.lights_fragment_begin, SA = LB.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )'), SB = LB.indexOf('#if ( NUM_SUN_LIGHTS > 0 )'), SPOT = LB.slice(SA, SB), LOOP = '#pragma unroll_loop_start', LEND = '#pragma unroll_loop_end';
const LNEAR = LB.slice(0, SA) + SPOT.replace(LOOP, 'if(dot(vW.xz,vW.xz)<900.){\n' + LOOP).replace(LEND, LEND + '\n}').replace('directLight.visible && receiveShadow', 'directLight.visible && receiveShadow && dot(geometryNormal,directLight.direction)>0.') + LB.slice(SB), LFAR = LB.slice(0, SA) + LB.slice(SB);
// 꽃밭의 낮은 정원등: 8m 간격으로 엇갈려 놓는다. 셰이더(garden)와 기구 위치(gardenAt)가 같은 식을 쓴다.
const GS = 8, gardenAt = (i, j) => [FX + (i + .5 + .5 * (((j % 2) + 2) % 2) + .13 * Math.sin(i * 1.7 + j * 2.3)) * GS, -FY + (j + .5 + .13 * Math.cos(i * 2.9 + j * 1.3)) * GS];
const GARDEN = `float garden(vec3 w){ vec2 g=(w.xz-uField.xy)/8.; float j=floor(g.y), k=.5*mod(j,2.), i=floor(g.x-k); vec2 d=(g-vec2(i+.5+k+.13*sin(i*1.7+j*2.3),j+.5+.13*cos(i*2.9+j*1.3)))*8.; float q=dot(d,d); return smoothstep(9.6,0.,q)/(1.+q*.22); }
`;
// 기본 재질에 색(albedo), 발광(emit), 가려짐(occ) 코드를 끼워 넣고 안개를 바꾼다. vW: 월드 위치, vN0: 월드 법선
function patch(m, { pars = '', vpars = '', pre = '', vert = '', albedo = '', emit = '', occ = '', far = false }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0; uniform float uLeafN,uT;\n' + vpars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + pre).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
      #endif
      vW=(modelMatrix*w).xyz; vN0=normalize(mat3(modelMatrix)*n); ${vert} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;\n' + HEAD + pars).replace('#include <color_fragment>', '#include <color_fragment>\n' + albedo)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emit).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + occ).replace('#include <lights_fragment_begin>', far ? LFAR : LNEAR).replace('#include <fog_fragment>', 'gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);');
  }; m.customProgramCacheKey = () => pars + vpars + pre + vert + albedo + emit + occ + far; return m;
}
const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

// ── 하늘: 노을, 해, 구름, 은하수. 별은 아래에서 점으로 그린다.
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD;\n${HEAD}
  float den(vec2 p){ float a=texture2D(uN,p*.055).r,b=texture2D(uN,p*.19+.3).g,c=texture2D(uN,p*.6+.7).b,d=texture2D(uN,p*1.9).r; return smoothstep(.47,.76,a*.55+b*.27+c*.13+d*.07); }
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,sqrt(y));
    c=mix(c,uGlow,(pow(s,4.)*.5+pow(s,40.)*.4)*(.3+.7*exp(-5.*y)));
    if(uNight>.001&&d.y>0.){ vec3 e=d*uEq, gp=vec3(-.8676,-.1981,.4560), gc=vec3(-.0549,-.8734,-.4839), gx=cross(gp,gc); float b=dot(e,gp), l=atan(dot(e,gx),dot(e,gc)), cen=exp(-l*l*.55);          // 은하수: 은하 북극과 은하 중심 방향은 공개된 값
    vec2 gu=vec2(l,b)*1.05+.13; float m0=texture2D(uN,gu*.5).r, m1=texture2D(uN,gu*1.3+.2).g, m2=texture2D(uN,gu*3.7+.5).b, wid=.10+.09*cen; float band=exp(-pow(abs(b+(m0-.5)*.06)/wid,1.7)); float rift=smoothstep(.10,.0,abs(b-.015-(m1-.5)*.13))*smoothstep(.30,.62,m1*.6+m2*.4)*(.35+.65*smoothstep(1.7,.2,abs(l-.35)));
    c+=mix(vec3(.50,.60,.86),vec3(.86,.80,.78),cen)*band*(.25+1.3*m1*m2+.6*m2*m2*texture2D(uN,gu*9.).r)*(1.-.85*rift)*(.26+.16*cen)*.20*uNight*smoothstep(.0,.34,y); }
    float a=0.; if(uNight<.999&&d.y>0.){ vec2 p=d.xz/(y+.13)+vec2(uT*.010,uT*.004); float k=den(p), lit=clamp(k-den(p+normalize(uSun.xz+1e-4)*.13)*.75,0.,1.); a=k*smoothstep(0.,.2,d.y)*.85*(1.-uNight); c=mix(c,mix(mix(uZen,uHor,.55),uCloudCol,clamp(lit*1.5+.12,0.,1.)),a); }
    c+=(uGlow+vec3(.3))*9.*smoothstep(.99972,.99988,s)*smoothstep(-.012,.004,d.y)*(1.-a);
    c=mix(c,uHor*.85,smoothstep(0.,-.03,d.y)); c+=(h21(gl_FragCoord.xy)-.5)*.0022; gl_FragColor=vec4(max(c,0.),1.); }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = 4; scene.add(sky);       // 가까운 것부터 그려, 가려질 땅과 하늘은 계산하지 않는다
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, skyMat)); envScene.children[0].frustumCulled = false; const pmrem = new THREE.PMREMGenerator(renderer); let env = null, envH = -99;
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 40, bottom: -40, near: 20, far: 420 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.target.position.set(0, 3, 0); scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.52, .7, .42); scene.add(moon); renderer.shadowMap.autoUpdate = false; let shadowH = -9, spotDone = false;

// ── 별: 예일 밝은 별 목록의 실제 위치, 밝기, 색. 항성시에 맞춰 북극성 둘레를 돈다.
const dome = new THREE.Group(); dome.matrixAutoUpdate = false; scene.add(dome); const FAR = 9000, starN = SKY.stars.length / 4, starP = i => eqDir(SKY.stars[i * 4] / 100, SKY.stars[i * 4 + 1] / 100), consMat = new THREE.LineBasicMaterial({ color: 0x7fa6e8, transparent: true, opacity: 0, depthWrite: false }), labels = []; let lineK = 0;
{
  const p = [], a = []; for (let i = 0; i < starN; i++) { p.push(...starP(i).multiplyScalar(FAR)); a.push(SKY.stars[i * 4 + 2] / 100, SKY.stars[i * 4 + 3] / 100); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(a, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uPx: { value: 1 } }, vertexShader: `attribute vec2 aM; uniform float uPx,uNight,uT; varying vec3 vC; varying float vA;
    void main(){ vec3 w=normalize(mat3(modelMatrix)*position); vec4 c=projectionMatrix*mat4(mat3(viewMatrix))*vec4(w*${FAR}.,1.); gl_Position=c.xyww; float m=aM.x, b=clamp(aM.y,-.3,1.8);
      float ext=smoothstep(-.01,.30,w.y); float tw=1.+(.30*(1.-ext)+.07)*sin(uT*(5.+fract(position.x*.37)*5.)+position.y); float L=pow(10.,-.4*(m-1.6))*tw*(.25+.75*ext);
      gl_PointSize=uPx*clamp(2.2+2.3*pow(L,.40),2.4,10.); vA=clamp(3.0*pow(L,.58),.24,9.)*uNight*ext;
      vC=mix(vec3(.62,.75,1.),vec3(1.,.97,.92),smoothstep(-.3,.45,b)); vC=mix(vC,vec3(1.,.62,.34),smoothstep(.5,1.8,b)); }`,
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.15,r); gl_FragColor=vec4(vC*vA*k*k,1.); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; dome.add(pts); dome.userData.px = m.uniforms.uPx;
  const L = []; const tag = (text, dir, star) => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = `500 ${star ? 30 : 34}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`; x.font = f; const w = Math.ceil(x.measureText(text).width) + 16; c.width = w; c.height = 48; x.font = f; x.fillStyle = star ? '#ffe2b0' : '#a9c6ff'; x.textBaseline = 'middle'; x.fillText(text, 8, 24);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: false })); s.userData = { dir, w: w / 48, star }; if (star) s.center.set(-.06, .5); s.frustumCulled = false; scene.add(s); labels.push(s);
  };
  for (const [name, ...id] of SKY.lines) { const c = new THREE.Vector3(); for (let i = 0; i < id.length; i += 2) { const a = starP(id[i]), b = starP(id[i + 1]), d = b.clone().sub(a).normalize().multiplyScalar(Math.min(.012, a.distanceTo(b) * .2)); L.push(...a.clone().add(d).multiplyScalar(FAR), ...b.clone().sub(d).multiplyScalar(FAR)); c.add(a).add(b); } tag(name, c.normalize(), false); }
  for (const [i, name] of SKY.names) tag(name, starP(i), true);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const ln = new THREE.LineSegments(lg, consMat); ln.frustumCulled = false; dome.add(ln);
}

// ── 땅: 마사토 마당, 잔디, 산책로, 꽃밭, 월성 언덕, 둘러싼 산 (높이는 cheomseongdae.py가 만든다)
const { rs: TR, na: NA, h: TH } = LAY.terrain, MND = LAY.mounds;
const domeH = (r, Rm, H) => { const t = r / Rm; return t >= 1 ? 0 : H * Math.pow(1 - t * t, .75) * (1 - .1 * t); };
function GY(x, z) {
  const r = Math.hypot(x, z); let i = 0; while (i < TR.length - 2 && r > TR[i + 1]) i++; const a = ((Math.atan2(-z, x) / PI2 + 1) % 1) * NA, j = Math.floor(a), u = a - j, v = clamp((r - TR[i]) / (TR[i + 1] - TR[i]), 0, 1), H = (i, j) => TH[i * NA + j % NA] / 10;
  let h = (H(i, j) * (1 - u) + H(i, j + 1) * u) * (1 - v) + (H(i + 1, j) * (1 - u) + H(i + 1, j + 1) * u) * v; for (const [mx, my, Rm, Hm] of MND) { const d = Math.hypot(x - mx, -z - my); if (d < Rm) h = Math.max(h, domeH(d, Rm, Hm)); } return h;
}
const GRASS = `float g0=texture2D(uN,vW.xz*.021).r, g1=texture2D(uN,vW.xz*.13).g, g2=texture2D(uN,vW.xz*.9).b, g3=texture2D(uN,vW.zx*4.1).r; vec3 lawn=mix(uLawn,uDry,clamp(smoothstep(.35,.75,g0*.6+g1*.4)*.75+(g2-.5)*.6,0.,1.))*(.62+.5*g2+.35*g3);`;
{
  const p = [], idx = []; TR.forEach((r, i) => { for (let j = 0; j < NA; j++) { const a = j / NA * PI2; p.push(r * Math.cos(a), TH[i * NA + j] / 10, -r * Math.sin(a)); } });
  for (let i = 0; i < TR.length - 1; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); for (let j = 0; j < NA; j++) g.attributes.normal.setXYZ(j, 0, 1, 0);
  const m = new THREE.Mesh(g, std({ roughness: .97 }, {
    albedo: `${GRASS} float r0=length(vW.xz), sd=1e4; for(int i=0;i<${segs.length};i++){ vec4 s=uPath[i]; vec2 d=s.zw-s.xy, k=vW.xz-s.xy; sd=min(sd,length(k-d*clamp(dot(k,d)/dot(d,d),0.,1.))-1.7); }
      float wob=(g1-.5)*.5+(g2-.5)*.25; float sand=max(smoothstep(27.2,26.8,r0+wob),smoothstep(.2,-.2,sd+wob)); vec3 sandC=mix(vec3(.47,.37,.255),vec3(.60,.49,.355),clamp(g1*.55+g2*.35+g3*.25,0.,1.))*(.86+.24*g0); sandC*=1.-.18*smoothstep(.35,.0,abs(r0-19.))-.10*smoothstep(4.6,3.3,max(abs(vW.x),abs(vW.z)));
      float weeds=smoothstep(.66,.80,g1*.6+g2*.4)*smoothstep(27.,20.,r0)*.35; diffuseColor.rgb=mix(lawn,mix(sandC,lawn,weeds),sand);
      vec2 fq=abs(vW.xz-uField.xy)-uField.zw; float fd=max(fq.x,fq.y); float fl=smoothstep(.4,-.4,fd+wob*2.); vec3 soil=mix(vec3(.10,.085,.05),uLawn*.8,.55); diffuseColor.rgb=mix(diffuseColor.rgb,mix(soil,uBloom,smoothstep(10.,70.,distance(vW,cameraPosition))*.75*(.7+.6*g1)),fl);
      float hill=smoothstep(700.,1100.,r0), n0=texture2D(uN,vW.xz*.0011).r, n1=texture2D(uN,vW.xz*.009+vW.y*.004).g, n2=texture2D(uN,vW.xz*.05).b; vec3 wood=mix(vec3(.020,.036,.016),mix(uLeafA,uLeafB,n0)*vec3(.16),.55+.4*n1)*(.45+.8*n2*n1+.4*n1); diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(uLawn*.7,uDry*.8,step(.5,n1)),wood,smoothstep(6.,30.,vW.y+n1*8.)),hill);`,
    pars: GARDEN, emit: `totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.66,.34)*pools(vec3(vW.x,0.,vW.z))*1.1+vec3(1.,.80,.62)*(garden(vW)*1.1+.13)*fl)*uLamp*uDim; { float hz=smoothstep(60.,8.,vW.y)*smoothstep(260.,500.,r0)*smoothstep(3600.,1500.,r0); vec2 tc=floor(vW.xz/26.); float on=step(.93,h21(tc))*smoothstep(.0,.6,vW.z<0.?1.:.25); vec2 tf=fract(vW.xz/26.)-.5; totalEmissiveRadiance+=vec3(1.,.72,.42)*on*hz*uCity*smoothstep(.10,.0,length(tf))*2.; }` })); m.receiveShadow = true; m.renderOrder = 3; scene.add(m);
  // 고분
  const mm = std({ roughness: .97 }, { albedo: `${GRASS} diffuseColor.rgb=mix(lawn,uDry*(.95+.5*g1)*(.8+.4*g3),.72);`, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.38)*uLamp*uDim*(1.5*exp(-vW.y*.42)+.10)*.42*smoothstep(240.,60.,length(vW.xz-vec2(-60.,40.)));', far: true });
  const gs = MND.map(([x, y, Rm, H]) => { const n = 22, s = 72, p = [], id = []; for (let i = 0; i <= n; i++) for (let j = 0; j < s; j++) { const r = Rm * i / n * 1.02, a = j / s * PI2, w = 1 + .035 * (noise(Math.cos(a) * 1.6 + x, Math.sin(a) * 1.6 + y) - .5); p.push(x + r * w * Math.cos(a), i === n ? -.3 : domeH(r, Rm, H) + .12 * noise(r * .3 + x, a * 3) - .06, -y - r * w * Math.sin(a)); } for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) { const a = i * s + j, b = i * s + (j + 1) % s; id.push(a, a + s, b + s, a, b + s, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g; });
  const M = new THREE.Mesh(mergeGeometries(gs), mm); M.receiveShadow = true; M.renderOrder = 2; scene.add(M);
}

// ── 모델 읽기
async function load(b64) { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), a = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return (await new GLTFLoader().parseAsync(a, '')).scene; }
const inst = (g, m, list, set, cast) => { const I = new THREE.InstancedMesh(g, m, list.length); list.forEach((v, i) => { set(v); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.castShadow = !!cast; I.receiveShadow = true; I.frustumCulled = false; scene.add(I); return I; };
const sectors = (g, m, list, set, n = 14, cast = false) => { const b = Array.from({ length: n }, () => []); list.forEach(v => b[Math.floor((Math.atan2(v[1], v[0]) / PI2 + 1) % 1 * n)].push(v)); return b.filter(l => l.length).map(l => { const I = inst(g, m, l, set, cast); I.computeBoundingSphere(); I.frustumCulled = true; I.renderOrder = cast ? 0 : 1; return I; }); };
const spots = [], floodPos = LAY.floods.map(([x, y]) => new THREE.Vector3(x, .45, -y)), seasonal = [];

async function build() {
  const [tower, kit] = await Promise.all([load(glb), load(props)]), G = {}; kit.traverse(m => { if (m.isMesh) G[m.name] = m; });
  // 첨성대: 가까이서도 돌의 결이 보이게 지의류와 알갱이를 더하고, 속은 바깥빛이 들지 않게 어둡게 한다
  const seen = new Set(), RAD = [2.585, 2.575, 2.555, 2.53, 2.49, 2.435, 2.375, 2.3, 2.22, 2.15, 2.08, 2.01, 1.94, 1.875, 1.82, 1.75, 1.68, 1.61, 1.545, 1.505, 1.485, 1.475, 1.475, 1.475, 1.47, 1.46, 1.445, 1.445];
  const rad = `float rad(float y){ float R[28]=float[28](${RAD.map(v => v.toFixed(3)).join(',')}); float k=clamp((y-.435)/.299-.5,0.,26.99); int i=int(k); return mix(R[i],R[min(i+1,27)],k-float(i)); } float inw(){ return length(vW.xz+vec2(0.,(vW.y-.04)*.0257)); }`;
  tower.traverse(m => {
    if (!m.isMesh) return; m.renderOrder = -2; m.castShadow = m.receiveShadow = true; if (m.name === 'Yard') { m.visible = false; return; } const t = m.material; if (seen.has(t)) return; seen.add(t);
    if (t.map) for (const x of [t.map, t.normalMap]) x.anisotropy = 8; if (t.normalScale) t.normalScale.setScalar(.8); t.side = t.name === 'Core' ? THREE.DoubleSide : THREE.FrontSide; if (t.name === 'Rubble') t.roughness = 1;
    patch(t, { pars: rad, albedo: t.name === 'Granite' ? `{ vec2 a=vec2(atan(vW.z,vW.x)*2.2,vW.y); if(abs(vN0.y)>.7) a=vW.xz; a+=vec2(texture2D(uN,a.yx*.23).g,texture2D(uN,a*.27).b)*.9; vec2 a1=mat2(.8,.6,-.6,.8)*a, a2=mat2(.28,.96,-.96,.28)*a; float s0=texture2D(uN,a*.31).r, s1=texture2D(uN,a1*.83).g, s2=texture2D(uN,a2*2.1).b, low=smoothstep(6.6,4.2,vW.y);
        float li=smoothstep(.60,.70,s2*.65+s1*.35)*smoothstep(.45,.65,s0); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.44,.42,.33),vec3(.50,.27,.08),step(.55,texture2D(uN,a*.9).r)*low),li*.42); float dk=smoothstep(.58,.76,texture2D(uN,a1*1.47+.4).r); diffuseColor.rgb*=1.-.26*dk; diffuseColor.rgb*=.97+.16*s1; }` : '',
      emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*.030+vec3(.010,.011,.013))*uLamp*uDim;',
      occ: `{ float d=rad(vW.y)-inw(), in0=smoothstep(.05,.15,d)*step(vW.y,8.75); float o=mix(1.,.13+.5*smoothstep(6.8,8.5,vW.y)+.45*exp(-2.2*distance(vW,vec3(.45,5.2,1.55))),in0); reflectedLight.indirectDiffuse*=o*mix(.55,1.,smoothstep(-.1,1.3,vW.y+max(0.,abs(d)-.5))); reflectedLight.indirectSpecular*=o*.6; }` });
  }); scene.add(tower);

  // 나무
  const bark = std({ vertexColors: true, roughness: 1 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.62,.28)*pools(vW)*.8+vec3(1.,.55,.2)*1.1*smoothstep(75.,30.,length(vW.xz))*exp(-vW.y*.22))*uLamp*uDim;', far: true });
  const leafP = (tint, near) => ({ far: true, vpars: 'varying float vK;' + POOLV, pre: tint ? 'if(fract(sin(float(gl_VertexID/3)*12.9898)*43758.5453)>uLeafN) transformed=vec3(0.,1.,0.);' : '', vert: '\n#ifdef USE_INSTANCING\n vK=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);\n#endif\n vP=pools(vW);', pars: 'varying float vK,vP;',
    albedo: tint ? 'diffuseColor.rgb*=mix(uLeafA,uLeafB,smoothstep(.15,.85,vK*.75+.35*texture2D(uN,vW.xz*.05+vW.y*.03).r));' : 'diffuseColor.rgb*=1.25+.35*vK;',
    emit: `totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.66,.32)*vP*.55${near ? '+vec3(1.,.60,.24)*1.3*smoothstep(80.,32.,length(vW.xz))*exp(-max(vW.y-2.,0.)*.26)*(1.1-.8*vN0.y)' : ''})*uLamp*uDim;`,
    occ: 'reflectedLight.indirectDiffuse*=.55+.45*smoothstep(-.6,.8,vN0.y); totalEmissiveRadiance+=diffuseColor.rgb*uGlow*.10*pow(max(dot(normalize(vW-cameraPosition),uSun),0.),3.)*(1.-uNight);' }), LM = {}; const leaf = (t, n) => LM[t + '' + n] ??= std({ vertexColors: true, roughness: .8, side: THREE.DoubleSide, envMapIntensity: .8 }, leafP(t, n));
  const put = ([x, y, z, s, a]) => { o.position.set(x, z, -y); o.rotation.set(0, a, 0); o.scale.setScalar(s); };
  for (const [k, list] of Object.entries(LAY.trees)) { const near = !k.startsWith('Far'), dec = k.includes('Leaf'), f = near ? (...a) => sectors(...a, 6, true) : sectors; if (near) { f(G[k + '_bark'].geometry, bark, list, put); f(G[k + '_leaf'].geometry, leaf(dec, near), list, put); continue; }
    const D = t => Math.hypot(t[0], t[1]), mid = list.filter(t => D(t) < 130), mid2 = list.filter(t => D(t) >= 130 && D(t) < 270), far = list.filter(t => Math.hypot(t[0], t[1]) >= 270); f(G[k + '_bark'].geometry, bark, mid.concat(mid2), put); f(G[k + '_leaf'].geometry, leaf(dec, near), mid, put);
    // 130m 밖의 나무는 잎을 1/2로, 270m 밖은 1/4로 줄이고 그만큼 크게
    const thin = (g, e, w) => { const c = g.clone(), a = g.index.array, q = []; for (let i = 0; i < a.length; i += 3 * e) q.push(a[i], a[i + 1], a[i + 2]); c.setIndex(q); if (w) { const p = c.attributes.position = g.attributes.position.clone(); for (let i = 0; i < q.length; i += 3) { const [x, y, z] = [0, 1, 2].map(j => (p.getComponent(q[i], j) + p.getComponent(q[i + 1], j) + p.getComponent(q[i + 2], j)) / 3); for (let j = 0; j < 3; j++) { const n = q[i + j]; p.setXYZ(n, x + (p.getX(n) - x) * w, y + (p.getY(n) - y) * w, z + (p.getZ(n) - z) * w); } } } return c; };
    f(thin(G[k + '_leaf'].geometry, 2, 1.42), leaf(dec, near), mid2, put); f(thin(G[k + '_leaf'].geometry, 4, 2), leaf(dec, near), far, put); }

  // 울타리, 가로등, 투광기, 한옥, 동네
  const glow = (c, k) => std({ color: c, roughness: .5 }, { far: true, emit: `totalEmissiveRadiance+=${k}*uLamp;` }), spill = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*pools(vW)*uLamp*uDim*1.2;', face = ([x, y, a]) => { o.position.set(x, 0, -y); o.rotation.set(0, a, 0); o.scale.setScalar(1); }, mk = n => { const c = G[n].material.color; return std({ color: c, roughness: .85, side: THREE.DoubleSide }, { emit: spill, far: n !== 'Flood' }); };
  inst(G.Fence.geometry, mk('Fence'), LAY.fence, face, true); inst(G.LampPost.geometry, mk('LampPost'), LAY.lamps, ([x, y]) => face([x, y, 0]), true); inst(G.LampGlow.geometry, glow(0xe8dcc4, 'vec3(1.,.70,.38)*4.5'), LAY.lamps, ([x, y]) => face([x, y, 0]));
  inst(G.Flood.geometry, mk('Flood'), LAY.floods, face); inst(G.FloodGlow.geometry, glow(0x9aa4ac, 'uTw*7.*uDim'), LAY.floods, face);
  for (const n of ['plinth', 'wall', 'post', 'win', 'roof']) inst(G['Hanok_' + n].geometry, n === 'win' ? glow(0xcdb892, 'vec3(1.,.58,.24)*1.25') : mk('Hanok_' + n), LAY.hanok, face, n !== 'win');
  { const list = LAY.houses, body = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), roof = new THREE.ConeGeometry(.78, .34, 4).rotateY(Math.PI / 4).translate(0, 1.17, 0), set = ([x, y, w, d, h, a]) => { o.position.set(x, GY(x, -y) - .2, -y); o.rotation.set(0, a, 0); o.scale.set(w, h, d); };
    sectors(body, std({ color: 0xa3957f, roughness: .9 }, { far: true, emit: `vec2 c=vec2(vW.x+vW.z,vW.y)/vec2(3.1,2.7), f=fract(c); float wn=step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.75)*step(abs(vN0.y),.5), k=h21(floor(c)+floor(vW.xz/14.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.07,.08),wn*.8); totalEmissiveRadiance+=mix(vec3(1.,.62,.28),vec3(.9,.9,.85),step(.8,k))*wn*step(k,uCity*.42)*1.3;` }), list, set); sectors(roof, std({ color: 0x3a3c42, roughness: .8 }, { far: true }), list, set); }

  // 투광기 빛: 네 무리가 돌을 비스듬히 올려 비춘다
  floodPos.forEach(p => { const l = new THREE.SpotLight(0xffffff, 0, 60, .72, .75, 1.6); l.position.copy(p).multiplyScalar(.985); l.position.y = .5; l.target.position.set(0, 5.4, 0); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.distance = 24; l.shadow.camera.near = 2; l.shadow.camera.far = 40; l.shadow.bias = -.0012; l.shadow.normalBias = .02; scene.add(l, l.target); spots.push(l); });
  plants();
}

// ── 꽃과 풀
const wind = 'vec4 iw=instanceMatrix*vec4(0.,0.,0.,1.); transformed.xz+=vec2(sin(uT*1.3+iw.x*.35+iw.z*.2),cos(uT*1.1+iw.z*.4))*.045*transformed.y*transformed.y;';
const EYE = [104, -34];                          // 꽃밭 시점의 자리 (x, 북쪽 y)
function plants() {
  const quad = (pts, c0, c1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const n = pts.length / 3; g.setIndex(n === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(n).fill([0, 1, 0]).flat(), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(n === 4 ? [...c0, ...c0, ...c1, ...c1] : [...c0, ...c0, ...c1], 3)); return g; };
  const blade = (x, z, a, len, w, lean, c0, c1) => { const s = Math.sin(a), c = Math.cos(a); return quad([x - w * c, 0, z - w * s, x + w * c, 0, z + w * s, x + s * lean, len, z - c * lean], c0, c1); }, r = rng(5), petal = (c, y, a, w, len, up, c0, c1) => { const s = Math.sin(a), k = Math.cos(a); return quad([c[0], y, c[1], c[0] + k * len * .6 - s * w, y + up * .6, c[1] + s * len * .6 + k * w, c[0] + k * len, y + up, c[1] + s * len, c[0] + k * len * .6 + s * w, y + up * .6, c[1] + s * len * .6 - k * w], c0, c1); };
  const GR = [.07, .13, .03], G2 = [.16, .24, .06], W = [1, 1, 1], white = [.86, .86, .86];
  const KIND = {
    봄: () => { const g = []; for (let i = 0; i < 6; i++) g.push(blade(r() * .3 - .15, r() * .3 - .15, r() * 6.3, .5 + r() * .3, .016, .12, GR, G2)); for (let k = 0; k < 3; k++) { const x = r() * .3 - .15, z = r() * .3 - .15, y = .72 + r() * .2; g.push(blade(x, z, 0, y, .008, 0, GR, G2)); for (let i = 0; i < 9; i++) g.push(petal([x + r() * .09 - .045, z + r() * .09 - .045], y - r() * .13, r() * 6.3, .022, .05, .02, W, white)); } return g; },
    여름: () => { const g = []; for (let i = 0; i < 7; i++) g.push(blade(r() * .4 - .2, r() * .4 - .2, r() * 6.3, .35 + r() * .25, .014, .14, GR, G2)); const x = 0, z = 0, y = .66; g.push(blade(x, z, 0, y, .007, 0, GR, G2)); for (let i = 0; i < 6; i++) g.push(petal([x, z], y, i * 1.05, .042, .075, .045, white, W)); for (let i = 0; i < 4; i++) g.push(petal([x, z], y + .008, i * 1.57, .010, .018, .012, [.9, .85, .1], [.9, .8, .2])); return g; },
    가을: () => { const g = []; for (let i = 0; i < 9; i++) g.push(blade(r() * .24 - .12, r() * .24 - .12, r() * 6.3, .4 + r() * .3, .012, .25, GR, [.20, .20, .08])); for (let i = 0; i < 64; i++) { const a = r() * 6.3, l = .06 + Math.pow(r(), .7) * .46, y = .38 + r() * .56 - l * .25, s = Math.sin(a), c = Math.cos(a), w = .0017, d = .5 + r() * .5, k = [d, d, d]; g.push(quad([s * l * .3 - w * c, y * .5, -c * l * .3 - w * s, s * l * .3 + w * c, y * .5, -c * l * .3 + w * s, s * l + w * 1.6 * c, y + .16, -c * l + w * 1.6 * s, s * l - w * 1.6 * c, y + .16, -c * l - w * 1.6 * s], [.20, .25, .09], k)); } return g; }
  };
  KIND.겨울 = KIND.가을;                         // 겨울에는 빛바랜 뮬리 그루가 낮게 남는다
  // 별색: 꽃잎 부분(밝은 흰색으로 만든 곳)만 물들인다
  const COLS = { 봄: () => [.95, .70 + r() * .1, .04], 여름: () => { const k = r(); return k < .55 ? [.80, .035 + r() * .04, .02] : k < .72 ? [.88, .16, .03] : k < .90 ? [.86, .26, .36] : [.92, .84, .78]; }, 가을: () => { const k = r(); return [.86 + k * .12, .22 + k * .26, .42 + k * .24]; }, 겨울: () => { const k = r(); return [.46 + k * .16, .35 + k * .13, .20 + k * .09]; } };
  const spot = (n) => { const L = []; let guard = 0; while (L.length < n && guard++ < n * 6) { let x, y; if (L.length < n * .5) { const a = r() * PI2, d = 1.3 + Math.pow(r(), .75) * 21; x = EYE[0] + d * Math.cos(a); y = EYE[1] + d * Math.sin(a); } else { x = FX + (r() * 2 - 1) * FW; y = FY + (r() * 2 - 1) * FH; } if (Math.abs(x - FX) < FW - .3 && Math.abs(y - FY) < FH - .3 && Math.hypot(x - EYE[0], y - EYE[1]) > 1.9) L.push([x, y, .8 + r() * .5, r() * PI2]); } return L; };
  for (const [k, f] of Object.entries(KIND)) {
    const g = mergeGeometries(f()); if (k === '겨울') { const c = g.attributes.color; for (let i = 0; i < c.count; i++) if (c.getZ(i) < .3) c.setXYZ(i, .20, .150, .085); }
    // 먼 뮬리: 줄기가 한 화소보다 가늘어지므로 1/3만 남기고 그만큼 굵게 한다
    let lite = null; if (k === '가을' || k === '겨울') { lite = g.clone(); const p = lite.attributes.position, ix = [], n0 = 27; for (let i = 0; i < n0; i++) ix.push(i); for (let v = n0, q = 0; v < p.count; v += 4, q++) { if (q % 3) continue; ix.push(v, v + 1, v + 2, v, v + 2, v + 3); for (const [a, b] of [[v, v + 1], [v + 3, v + 2]]) for (const [get, set] of [['getX', 'setX'], ['getZ', 'setZ']]) { const A = p[get](a), B = p[get](b), c = (A + B) / 2; p[set](a, c + (A - c) * 3); p[set](b, c + (B - c) * 3); } } lite.setIndex(ix); }
    const m = std({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }, { far: true, pre: wind, vpars: POOLV + 'uniform vec4 uField; varying float vG;\n' + GARDEN, vert: 'vP=pools(vW); vG=garden(vW);', pars: 'varying float vP,vG;', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.66,.34)*vP*.9+vec3(1.,.82,.70)*(vG*1.25+.16))*uLamp*uDim;' });
    m.onBeforeCompile = (f0 => s => { f0(s); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n #ifdef USE_INSTANCING_COLOR\n vColor.rgb=mix(color.rgb,color.rgb*instanceColor.rgb,step(.3,color.b));\n #endif'); })(m.onBeforeCompile); m.customProgramCacheKey = () => 'flower';
    const cells = {}; spot(k === '가을' ? 13000 : k === '겨울' ? 9000 : 24000).forEach(v => (cells[Math.floor((v[0] - FX + FW) / 18) + ',' + Math.floor((v[1] - FY + FH) / 18)] ??= []).push(v)); const c = new THREE.Color();
    for (const list of Object.values(cells)) { const I = inst(g, m, list, ([x, y, s, a]) => { o.position.set(x, 0, -y); o.rotation.set(0, a, 0); o.scale.setScalar(s * (k === '가을' ? 1.15 : k === '겨울' ? .62 : 1)); }); list.forEach((_, i) => I.setColorAt(i, c.setRGB(...COLS[k](), THREE.LinearSRGBColorSpace))); I.computeBoundingSphere(); I.frustumCulled = true; I.renderOrder = -1; I.userData = { season: k, n: list.length, full: g, lite }; I.visible = false; seasonal.push(I); }
  }
  // 정원등: 무릎 아래 높이의 기둥과 빛나는 머리
  { const at = [], post = new THREE.CylinderGeometry(.035, .045, .42, 8).translate(0, .21, 0), cap = new THREE.CylinderGeometry(.075, .075, .025, 12).translate(0, .51, 0), head = new THREE.CylinderGeometry(.055, .055, .08, 12).translate(0, .46, 0), set = ([x, z]) => { o.position.set(x, 0, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); };
    for (let i = -6; i < 6; i++) for (let j = -8; j < 8; j++) { const [x, z] = gardenAt(i, j); if (Math.abs(x - FX) < FW - .8 && Math.abs(z + FY) < FH - .8 && Math.hypot(x - EYE[0], z + EYE[1]) > 4) at.push([x, z]); }
    inst(mergeGeometries([post, cap]), std({ color: 0x2b2a28, roughness: .7 }, { far: true }), at, set); inst(head, std({ color: 0xd8cdb8, roughness: .5 }, { far: true, emit: 'totalEmissiveRadiance+=vec3(1.,.78,.52)*2.6*uLamp*uDim;' }), at, set); }
  // 잔디 다발과 마당의 잡초
  const tuft = mergeGeometries(Array.from({ length: 6 }, () => blade(r() * .16 - .08, r() * .16 - .08, r() * 6.3, .07 + r() * .08, .007, .05, [.55, .55, .55], [1.25, 1.25, 1.25]))), L = [], onSand = (x, y) => LAY.paths.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < 2.1; });
  for (let i = 0; i < 26000; i++) { const a = r() * PI2, d = 27.3 + Math.pow(r(), 1.5) * 26, x = d * Math.cos(a), y = d * Math.sin(a); if (!onSand(x, y) && !(Math.abs(x - FX) < FW && Math.abs(y - FY) < FH)) L.push([x, y, .8 + r() * .8, r() * 6]); } for (let i = 0; i < 1500; i++) { const a = r() * PI2, d = 3.9 + r() * 14.8, x = d * Math.cos(a), y = d * Math.sin(a); if (fbm(x * .35 + 9, y * .35, 3) > .50) L.push([x, y, .6 + r() * .9, r() * 6]); }
  sectors(tuft, std({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }, { vpars: POOLV, vert: 'vP=pools(vW);', pars: 'varying float vP;', albedo: `${GRASS} diffuseColor.rgb*=mix(uLawn,uDry,.25+.5*g1)*1.35;`, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*vP*uLamp*uDim*1.1;' }), L, ([x, y, s, a]) => { o.position.set(x, 0, -y); o.rotation.set(0, a, 0); o.scale.setScalar(s); });
}

// ── 화면 합성과 조작
// 장면만 4배로 표본화해 한 번 합치고, 번짐은 절반 크기로 구해 마지막에 톤매핑과 함께 더한다.
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false, generateMipmaps: false }), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .5, .9), quad = new FullScreenQuad();
const outMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tA: { value: rt.texture }, tB: { value: bloom.renderTargetsHorizontal[0].texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D tA,tB; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(tA,vUv).rgb+texture2D(tB,vUv).rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); quad.render(renderer); };
function draw() {
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  bloom.highPassUniforms.tDiffuse.value = rt.texture; bloom.highPassUniforms.luminosityThreshold.value = bloom.threshold; pass(bloom.materialHighPassFilter, bloom.renderTargetBright); let src = bloom.renderTargetBright;
  bloom.separableBlurMaterials.forEach((m, i) => { const h = bloom.renderTargetsHorizontal[i], v = bloom.renderTargetsVertical[i]; m.uniforms.colorTexture.value = src.texture; m.uniforms.direction.value = UnrealBloomPass.BlurDirectionX; pass(m, h); m.uniforms.colorTexture.value = h.texture; m.uniforms.direction.value = UnrealBloomPass.BlurDirectionY; pass(m, v); src = v; });
  const u = bloom.compositeMaterial.uniforms; u.bloomStrength.value = bloom.strength; u.bloomRadius.value = bloom.radius; pass(bloom.compositeMaterial, bloom.renderTargetsHorizontal[0]); pass(outMat, null);
}
const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, enablePan: false, minDistance: 3, maxDistance: 160, autoRotate: true, autoRotateSpeed: -.6, zoomSpeed: .7, rotateSpeed: .6 });
// 시점: [카메라, 바라볼 곳, 화각]. '별 보기'는 제자리에서 고개만 돌린다.
const NEAR = { '창 앞': 3, '올려다보기': 4, '정자석': 3.4, '고분': 16, '꽃밭': 9, '전체': 5.5 }, VIEWS = { '전체': [[8.6, 1.75, 15.4], [0, 4.45, 0], 43], '창 앞': [[2.35, 3.9, 6.6], [.25, 5.05, 1.0], 36], '올려다보기': [[-2.6, .75, 5.7], [-.1, 6.9, .2], 54], '정자석': [[3.7, 13.1, 5.0], [0, 8.75, 0], 34], '고분': [[15.5, 2.4, -23], [-9.5, 4.7, 3.2], 42], '꽃밭': [[EYE[0], 2.1, -EYE[1]], [0, 6.6, 0], 21], '별 보기': [[4.9, 1.45, 14.2], [1.0, 9.6, 1.2], 68] };
const STAR = '별 보기'; let consB = null, fly = null, view = '전체', fovNow = 34, zoomF = 1, seen = false;
// 캔버스 크기는 그대로 두고 장면 버퍼만 ratio에 맞춘다. 캔버스까지 바꾸면 그 순간 화면이 0.1초쯤 멈춘다.
const PR = Math.min(devicePixelRatio, 1.5); let ratio = PR; function size() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; lens(); if (renderer.domElement.width !== Math.floor(w * PR) || renderer.domElement.height !== Math.floor(h * PR)) { renderer.setPixelRatio(PR); renderer.setSize(w, h, false); } rt.setSize(Math.round(w * ratio), Math.round(h * ratio)); bloom.setSize(w * ratio / 2, h * ratio / 2); dome.userData.px.value = ratio * Math.min(1.25, Math.max(.9, h / 850)); }
function lens() { const w = innerWidth, h = innerHeight, t = Math.tan(fovNow * zoomF * Math.PI / 360); camera.fov = 2 * Math.atan(w < h ? Math.min(t * 1.55, 1.1) : t) * 180 / Math.PI; camera.setViewOffset(w, h, 0, $('#panel').offsetHeight * (view === STAR ? .2 : .42), w, h); camera.updateProjectionMatrix(); } addEventListener('resize', size);
renderer.domElement.addEventListener('wheel', e => { if (view === STAR) { zoomF = clamp(zoomF * Math.exp(e.deltaY * .001), .35, 1.25); lens(); } }, { passive: true });
function go(n, instant) {
  const [p, t, f] = VIEWS[n]; view = n; keys.stop(); const st = n === STAR; ctl.enableZoom = !st; ctl.minDistance = st ? .1 : NEAR[n]; ctl.rotateSpeed = st ? -.35 : .6; zoomF = 1; fly = { p0: camera.position.clone(), t0: ctl.target.clone(), f0: fovNow, f1: f, p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), u: instant ? 1 : 0 };
  if (st && !instant && S.night < .6) { hour = 21; setPlay(false); } if (st && !seen && !q.has('c')) { seen = true; cons = true; press(); } document.querySelectorAll('#views button[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n));
}
const btn = (box, label, fn, cls, title) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = () => fn(b); $(box).append(b); return b; };
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = btn('#views', '자동 회전', b => { ctl.autoRotate = !ctl.autoRotate; b.setAttribute('aria-pressed', ctl.autoRotate); }); spin.setAttribute('aria-pressed', true);
const COL = { 호박: [1, .56, .17], 하양: [1, .86, .70], 하늘: [.04, .37, 1], 분홍: [1, .07, .34], 보라: [.58, .16, 1], 빨강: [1, .09, .05] }, names = Object.keys(COL); let color = COL[q.get('l')] ? q.get('l') : null, cons = q.get('c') === '1', season = DATES[q.get('s')] ? q.get('s') : '가을'; const tw = U.uTw.value, want = new THREE.Vector3(...COL.호박);
const press = () => { document.querySelectorAll('#colors button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.c || null) === color)); document.querySelectorAll('#seasons button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === season)); consB?.setAttribute('aria-pressed', cons); };
btn('#colors', '자동', () => { color = null; press(); }); for (const n in COL) { const b = btn('#colors', '', () => { color = n; press(); if (S.lamp < .5) hour = 20.5; }, 'chip', n); b.dataset.c = n; b.style.setProperty('--c', `rgb(${COL[n].map(v => 255 * Math.pow(v, .45)).join(',')})`); }
consB = btn('#views', '별자리', () => { cons = !cons; seen = true; press(); if (cons && S.night < .5) hour = 21; });
// 계절: 잔디, 마른풀, 활엽수 두 색, 잎의 양, 꽃밭 바탕색
const SEA = { 봄: [[.095, .150, .034], [.215, .215, .075], [.36, .50, .12], [.52, .60, .20], .85, [.62, .47, .04]], 여름: [[.060, .122, .024], [.120, .160, .040], [.19, .33, .07], [.30, .42, .10], 1, [.42, .06, .04]], 가을: [[.115, .130, .034], [.250, .205, .078], [.34, .36, .08], [.78, .30, .06], .9, [.52, .20, .27]], 겨울: [[.215, .170, .080], [.320, .250, .125], [.30, .23, .15], [.36, .28, .18], .16, [.26, .20, .11]] };
function setSeason(n) { season = n; const s = SEA[n]; ['uLawn', 'uDry', 'uLeafA', 'uLeafB', 'uLeafN', 'uBloom'].forEach((k, i) => typeof s[i] === 'number' ? U[k].value = s[i] : U[k].value.set(...s[i])); seasonal.forEach(m => m.visible = m.userData.season === n); envH = shadowH = -99;
  const G = []; for (let h = 0; h <= 24; h += .5) { const e = elevation(h, n), c = e < -14 ? '#0c1226' : e < -5 ? '#4a3560' : e < 0 ? '#b5546a' : e < 6 ? '#e2a070' : e < 18 ? '#d9c9a8' : '#8fbbe4'; G.push(`${c} ${(h / 24 * 100).toFixed(1)}%`); } $('#hour').style.background = `linear-gradient(90deg,${G.join(',')})`; press(); }
for (const n in DATES) btn('#seasons', n, () => setSeason(n), '', `${DATES[n][1]}월 ${DATES[n][2]}일의 해와 별`).dataset.s = n;
let hour = q.has('t') ? +q.get('t') % 24 : 16.6, playing = q.get('play') !== '0'; const range = $('#hour'), play = $('#play');
const setPlay = v => { playing = v; play.textContent = v ? '정지' : '재생'; play.setAttribute('aria-pressed', v); }; setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { hour = +range.value % 24; setPlay(false); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });

const tmp = new THREE.Vector3();
function apply(dt) {
  setHour(hour, season); const n = U.uNight.value = S.night; U.uLamp.value = S.lamp; U.uCity.value = S.city; const ease = 1 - Math.exp(-dt * 3); U.uDim.value += ((view === STAR ? .16 : 1) - U.uDim.value) * ease;
  U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, .4).addScaledVector(S.hor, .35).addScalar(.01);
  sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); sun.intensity = S.power * .95; sun.visible = S.elev >= 0; sun.position.copy(S.sun).multiplyScalar(200).add(sun.target.position); moon.intensity = .11 * n; if (sun.visible ? Math.abs(hour - shadowH) > .03 : !spotDone) { renderer.shadowMap.needsUpdate = true; if (sun.visible) shadowH = hour; else spotDone = true; }      // 투광기 그림자는 움직이지 않으니 한 번만 그린다
  renderer.toneMappingExposure = 1.0 + .15 * n; bloom.strength = .05 + .17 * S.lamp;
  if (Math.abs(hour - envH) > .25) { const e = pmrem.fromScene(envScene, .02, .1, 10, { size: 128 }); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = 1; envH = hour; }
  want.set(...COL[color ?? names[Math.floor(((hour + 6) % 24) / 2) % 6]]); tw.lerp(want, ease); for (const l of spots) { l.visible = S.elev < 0; l.color.setRGB(tw.x, tw.y, tw.z, THREE.LinearSRGBColorSpace); l.intensity = 88 * S.spot * U.uDim.value / (.32 + .68 * (tw.x * .2126 + tw.y * .7152 + tw.z * .0722)); }
  dome.matrix.setFromMatrix3(S.eq); dome.visible = n > .01; lineK += ((cons ? 1 : 0) - lineK) * ease; consMat.opacity = .42 * lineK * n; const fv = camera.fov / 66;
  for (const s of labels) { tmp.copy(s.userData.dir).applyMatrix3(S.eq); s.material.opacity = (s.userData.star ? .85 : .72) * lineK * n * clamp((tmp.y - .05) * 8, 0, 1); s.visible = s.material.opacity > .01; if (s.visible) { s.position.copy(tmp).multiplyScalar(FAR * .9).add(camera.position); const k = .030 * fv * (s.userData.star ? .88 : 1) * (innerHeight > innerWidth ? .72 : 1); s.scale.set(k * s.userData.w, k, 1); } }
  for (const m of seasonal) if (m.visible) { const d = camera.position.distanceTo(m.boundingSphere.center), u = m.userData; m.count = Math.ceil(u.n * clamp(1.5 - d / 52, .22, 1)); m.geometry = u.lite && d > 24 ? u.lite : u.full; }      // 먼 꽃은 성기게 그리고 바탕색에 맡긴다
  range.value = hour; const mm = Math.floor(hour * 60 + 1e-6); $('#clock b').textContent = String(Math.floor(mm / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(mm % 60 / 10) * 10).padStart(2, '0'); $('#clock span').textContent = `${season} ${phase(hour)}`;
}
let last = 0, slow = 0, fast = 0, frames = 0, drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
const keepOut = p => { const h = Math.hypot(p.x, p.z), m = p.y > 9.6 ? 0 : p.y > 8.2 ? 2.9 : 3.4; if (h < m) { const k = m / Math.max(h, .01); p.x *= k; p.z *= k; } };       // 돌 속으로 들어가지 않게
const keys = moveKeys({ camera, ctl, ground: (x, z) => GY(x, z) + .9, box: [-70, 70, -70, 70, 50], walk: 1.2, max: 14, reach: 14, can: () => !fly && view !== STAR, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }, solid: p => Math.hypot(p.x, p.z) < (p.y > 9.6 ? 0 : p.y > 8.2 ? 2.85 : 3.35) });
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt * (playing ? 2 : 1); if (playing) hour = (hour + dt * .4) % 24; apply(dt);
  if (fly) { fly.u = Math.min(1, fly.u + dt / 2.2); const k = fly.u * fly.u * (3 - 2 * fly.u); camera.position.lerpVectors(fly.p0, fly.p1, k); ctl.target.lerpVectors(fly.t0, fly.t1, k); fovNow = fly.f0 + (fly.f1 - fly.f0) * k; lens(); if (k < 1) keepOut(camera.position); if (fly.u >= 1) fly = null; }
  const st = view === STAR; if (st) { ctl.maxPolarAngle = Math.PI; } else { const p = camera.position, r = p.distanceTo(ctl.target), g = GY(p.x, p.z) + .55; ctl.maxPolarAngle = Math.acos(clamp((g - ctl.target.y) / r, -.98, .98)); }
  const ar = ctl.autoRotate; if (fly || st) ctl.autoRotate = false; ctl.enabled = !fly; keys.move(dt); ctl.update(); ctl.autoRotate = ar;
  if (st && !fly) { const t = ctl.target.clone().sub(camera.position); if (ar && !drag) t.applyAxisAngle(camera.up, -dt * .012); camera.position.set(...VIEWS[STAR][0]); ctl.target.copy(camera.position).add(t); camera.lookAt(ctl.target); } else if (!fly) keepOut(camera.position);
  draw(); frames++;
  if (frames > 40 && !document.hidden) { slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = fast = 0; size(); } fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && ratio < PR) { ratio += .25; fast = -30; size(); } }   // 느리면 해상도를 낮추고, 여유가 이어지면 되돌린다
  requestAnimationFrame(frame);
}
// 낮과 밤을 실제 화면과 같은 버퍼에 한 번씩 그려, 셰이더와 그림자 버퍼, 모든 계절의 꽃을 미리 준비한다. 해 질 때 끊기지 않게.
function warm() {
  const keep = []; scene.traverse(m => { if (m.isLight || m.name === 'Yard') return; keep.push([m, m.visible, m.frustumCulled]); m.visible = true; m.frustumCulled = false; }); const h0 = hour;
  const both = () => { for (const h of [0, 12.4, 0]) { setHour(h, season); sun.visible = S.elev >= 0; spots.forEach(l => l.visible = !sun.visible); renderer.shadowMap.needsUpdate = true; draw(); } }; both();
  for (const [m, v, f] of keep) { m.visible = v; m.frustumCulled = f; } both(); setHour(h0, season); shadowH = -9; spotDone = false;
}
await build(); setSeason(season); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); fovNow = VIEWS[view][2]; camera.position.set(...VIEWS[view][0]); ctl.target.set(...VIEWS[view][1]); size(); if (view === STAR) U.uDim.value = .16; if (cons) lineK = 1; setHour(hour, season); tw.set(...COL[color ?? names[Math.floor(((hour + 6) % 24) / 2) % 6]]); apply(.016); warm(); apply(.016); renderer.shadowMap.needsUpdate = true; draw(); renderer.getContext().finish();    // 낮과 밤의 셰이더를 미리 만들어 해 질 때 끊기지 않게
$('#msg').classList.add('done'); requestAnimationFrame(frame); 
if (import.meta.env.VITE_DEBUG) window.__cheom = { get ratio() { return ratio; }, get hour() { return hour; }, camera, scene, renderer, comp: { render: draw }, spots, sun, rt };
