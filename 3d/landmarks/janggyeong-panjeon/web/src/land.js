import * as THREE from 'three';
import landUrl from './data/land.bin?b64';
import head from './data/land.json';
import yardUrl from './data/yard.png';
import aroundGlb from './data/around.glb.gz?inline';
import { bytes, gunzip, loadGlb } from '../../../../shared/stage.js';
import { U, patch, std } from './look.js';
// 땅 세 겹(가까이 1.6 m, 산비탈 14 m, 먼 산 100 m)과 숲. 자료는 panjeon.py가 만든다.
const raw = await gunzip(bytes(landUrl)); let at = 0; const i16 = n => { const a = new Int16Array(raw, at, n); at += n * 2; return a; }, u8 = n => { const a = new Uint8Array(raw, at, n); at += n; return a; };
const lay = (k, q) => { const [n, s, cx, cy] = head[k]; return { n, s, x0: cx - (n - 1) * s / 2, y0: cy - (n - 1) * s / 2, h: Float32Array.from(i16(n * n), v => v / q) }; };
const NEAR = lay('near', 50), MID = lay('mid', 20), FAR = lay('far', 10), N = head.trees, txy = i16(N * 2), tz = i16(N), ts = u8(N), ta = u8(N), tk = u8(N);
const sample = ({ n, s, x0, y0, h }, x, y) => { const u = Math.min(n - 1.001, Math.max(0, (x - x0) / s)), v = Math.min(n - 1.001, Math.max(0, (y - y0) / s)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b; };
const within = ({ n, s, x0, y0 }, x, y) => x > x0 && x < x0 + (n - 1) * s && y > y0 && y < y0 + (n - 1) * s;
export const landHeight = (x, y) => within(NEAR, x, y) ? sample(NEAR, x, y) : within(MID, x, y) ? sample(MID, x, y) : sample(FAR, x, y);

const yard = await new THREE.TextureLoader().loadAsync(yardUrl); yard.flipY = false; yard.anisotropy = 8; U.uYard = { value: yard };
const FOREST = 'vec3 forest(float a,float b){ vec3 s=mix(vec3(.050,.085,.020),vec3(.13,.17,.050),b), m=mix(vec3(.022,.048,.012),vec3(.045,.085,.020),b), f=mix(mix(vec3(.17,.060,.018),vec3(.15,.090,.022),b),vec3(.045,.060,.020),smoothstep(.38,.62,a)), w=mix(vec3(.105,.085,.066),vec3(.030,.048,.022),smoothstep(.45,.65,a)); return s*uSea.x+m*uSea.y+f*uSea.z+w*uSea.w; }\n';
// 먼 숲: 나무 하나하나 대신, 크기와 자리가 고르지 않은 둥근 수관을 땅에 그린다. xy: 수관 가운데에서 벗어난 쪽, z: 나무마다 다른 값
const CROWN = 'vec3 crown(vec2 p){ vec2 g=floor(p), f=p-g; float m=9.; vec3 o=vec3(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 k=vec2(float(i),float(j)), r=vec2(h21(g+k),h21(g+k+57.3)), d=k+r-f; float q=dot(d,d)*(.75+.6*r.x); if(q<m){ m=q; o=vec3(d,fract(r.x*7.3+r.y*3.1)); } } return o; }\n';
const GROUND = `{ float r=length(vW.xz); vec2 wp=warp(vW.xz); float a=texture2D(uN,wp*.013).r, b=texture2D(uN,wp*.061).g, c=texture2D(uN,mat2(.8,.6,-.6,.8)*wp*.173).b, d=texture2D(uN,mat2(.5,-.866,.866,.5)*vW.xz*.41).r; vec2 uv=(vec2(vW.x,-vW.z+40.)+136.)/272.; vec3 m=all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))?texture2D(uYard,uv).rgb:vec3(0.);
  vec3 floor_=mix(vec3(.085,.068,.036),vec3(.050,.060,.022),smoothstep(.35,.65,b))*(.6+.8*c); floor_=mix(floor_,vec3(.17,.085,.028)*(.5+c),(uSea.z*.55+uSea.w*.3)*smoothstep(.4,.7,c)); float wood=smoothstep(170.,330.,r); vec3 far=vec3(0.); gTree=vec3(0.);
  if(wood>0.){ gTree=crown(mat2(.8,.6,-.6,.8)*(vW.xz+(texture2D(uN,vW.xz*.021).rg-.5)*7.)/6.2); float n0=texture2D(uN,mat2(.96,.28,-.28,.96)*vW.xz*.0011).r*.6+texture2D(uN,mat2(.6,-.8,.8,.6)*vW.xz*.0047).g*.4, k=smoothstep(3800.,1300.,r); far=forest(clamp(n0+(gTree.z-.5)*.55*k,0.,1.),mix(b,gTree.z,.6*k))*mix(.92,(1.22-.75*dot(gTree.xy,gTree.xy))*(.55+.9*texture2D(uN,vW.zx*.13).r),k); }
  floor_=mix(floor_,far,wood); vec3 lawn=mix(vec3(.065,.105,.022),vec3(.16,.13,.05),uSea.z*.55+uSea.w)*(.55+.9*c)*(.8+.4*d);
  vec3 sand=vec3(.47,.375,.245)*(.80+.24*a)*(.82+.30*b)*(.92+.16*d)*(1.+(grit(warp(vW.xz)*.53)*.75+grit(warp(vW.zx)*1.9)*1.0)*smoothstep(26.,3.,distance(vW,cameraPosition))); sand=mix(sand,vec3(.19,.17,.085),smoothstep(.56,.84,b*.65+c*.35)*.35);                                  // 마당 흙과 옅은 이끼
  diffuseColor.rgb=mix(mix(floor_,sand,smoothstep(.35,.65,m.r+(c-.5)*.3)),lawn,m.g);
  float s=uSnow*smoothstep(.45,.8,normalize(vN0).y+(b-.5)*.3)*(1.-eaves(vW)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.85+.2*c),s*mix(.93-.45*m.r,.42,smoothstep(170.,330.,r))); }`;
export function terrain(scene) {
  const mat = std({ roughness: 1 }, { pars: 'uniform sampler2D uYard; vec3 gTree;\n' + FOREST + CROWN, snow: false, cut: false, albedo: GROUND, bump: `{ float r=length(vW.xz); float f=smoothstep(170.,330.,r); vec2 e=vec2(.06,0.), d=gTree.xy*mat2(.8,.6,-.6,.8); float h0=texture2D(uN,vW.xz*.31).r, hx=texture2D(uN,(vW.xz+e.xy)*.31).r, hz=texture2D(uN,(vW.xz+e.yx)*.31).r; normal=normalize(normal+mat3(viewMatrix)*(vec3(h0-hx,0.,h0-hz)*.7*(1.-f)-vec3(d.x,0.,d.y)*.55*f*smoothstep(4200.,1300.,r))); }` });
  mat.name = 'Land'; const make = (G, hole, drop) => {
    const { n, s, x0, y0, h } = G, p = new Float32Array(n * n * 3), idx = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; p.set([x0 + i * s, h[k] - drop, -(y0 + j * s)], k * 3); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const x = x0 + (i + .5) * s, y = y0 + (j + .5) * s; if (hole && Math.abs(x - hole[0]) < hole[2] - s && Math.abs(y - hole[1]) < hole[2] - s) continue; const k = j * n + i; idx.push(k, k + 1, k + n + 1, k, k + n + 1, k + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1000; scene.add(m); return m;
  };
  const near = make(NEAR, null, 0); near.castShadow = true; make(MID, [0, -40, 136], 0); make(FAR, [0, 0, 960], 0); return near;
}

// ── 숲: 카메라 가까이는 잎이 많은 나무, 멀리는 몇 장짜리 나무로 바꿔 놓는다
const KIND = ['Pine', 'Fir', 'Oak', 'Bush'], LEAF = {
  Pine: 'diffuseColor.rgb*=mix(vec3(.85,.95,.85),vec3(1.30,1.12,.80),vI);', Fir: 'diffuseColor.rgb*=mix(vec3(.8,.92,.95),vec3(1.1,1.08,.9),vI);',
  Oak: 'diffuseColor.rgb*=season(vI)*mix(.75,1.25,texture2D(uN,vW.xz*.10+vW.y*.09).r);', Bush: 'diffuseColor.rgb*=mix(vec3(.12,.19,.045),vec3(.10,.15,.04),vI)*mix(1.,.75,uSea.w);'
};
const HUE = `vec3 season(float k){ vec3 s=k<.10?vec3(.72,.52,.52):mix(vec3(.20,.30,.060),vec3(.34,.38,.10),fract(k*7.)), m=mix(vec3(.085,.16,.032),vec3(.14,.21,.045),fract(k*7.)), f=k<.18?vec3(.52,.075,.025):k<.42?vec3(.60,.20,.035):k<.64?vec3(.58,.34,.050):k<.84?vec3(.27,.26,.055):vec3(.36,.15,.045); return s*uSea.x+m*uSea.y+f*uSea.z+vec3(.17,.135,.105)*uSea.w; }\n`;
export async function forest(scene) {
  const g = await loadGlb(aroundGlb, true), parts = {}, mats = {}, SNOWY = 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.76,.82),uPowder*.30*smoothstep(.35,.95,normalize(vN0).y));';
  const mat = (src, kind) => { const leaf = src.name.startsWith('Leaf'), k = leaf ? kind : 'Bark'; if (mats[k]) return mats[k]; const m = src.clone(); m.side = leaf ? THREE.DoubleSide : THREE.FrontSide; m.emissive.set(0); m.transparent = false; m.depthWrite = true;
    if (leaf) { m.alphaTest = .38; m.alphaToCoverage = true; m.envMapIntensity = .75; patch(m, { pars: HUE + 'uniform float uPowder;\n', vpars: 'uniform float uBare,uT;', vert: kind === 'Oak' ? 'if(uBare>.5) vMapUv.x+=vMapUv.x<.5?.5:.25;' : '', leaf: true, sway: true, albedo: LEAF[kind] + SNOWY, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*(.09+.22*pow(max(dot(normalize(vW-cameraPosition),uSun),0.),2.));' }); }
    else patch(m, { snow: false, leaf: false, albedo: 'diffuseColor.rgb*=.6+.8*texture2D(uN,vec2(vW.x+vW.z,vW.y*.35)*.9).g;' }); return mats[k] = m; };
  g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (!m.isMesh) return; let name = m.name; for (let o = m; o; o = o.parent) if (/^(Pine|Fir|Oak|Bush)/.test(o.name)) name = o.name; name = name.match(/^(Pine|Fir|Oak|Bush)[01MF]?/)[0]; (parts[name] ??= []).push([m.geometry, mat(m.material, name.match(/^[A-Z][a-z]+/)[0])]); });
  const CAP = { 0: 1400, 1: 1400, M: 6500, F: 16000, '': 300 }, set = {}; for (const n in parts) { const cap = CAP[n.replace(/^[A-Z][a-z]+/, '')], ma = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16); ma.setUsage(THREE.DynamicDrawUsage); const l = parts[n].map(([geo, m]) => { const o = new THREE.InstancedMesh(geo, m, cap); o.instanceMatrix = ma; o.frustumCulled = false; o.castShadow = !/F$/.test(n); o.receiveShadow = !/F$/.test(n); o.renderOrder = /F$/.test(n) ? 992 : /M$/.test(n) ? 991 : 990; scene.add(o); return o; }); set[n] = { l, a: ma, n: 0, cap }; }
  const M = new Float32Array(N * 16), R = new Float32Array(N), sph = new THREE.Sphere(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), cam2 = new THREE.PerspectiveCamera(), o = new THREE.Object3D(), last = new THREE.Vector3(1e9), lq = new THREE.Quaternion(9), near = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const s = ts[i] / 100, x = txy[i * 2] / 25, y = txy[i * 2 + 1] / 25; o.position.set(x, tz[i] / 25, -y); o.rotation.y = ta[i] / 40; o.scale.setScalar(s); o.updateMatrix(); o.matrix.toArray(M, i * 16); R[i] = 12 * s; near[i] = Math.hypot(x, y + 25) < 95 ? 1 : 0; }
  // 카메라가 움직였을 때만 고른다. 절 가까이의 나무는 그림자를 드리우므로 화면 밖이어도 남긴다
  function update(cam, force, indoors) {
    if (!force && last.distanceToSquared(cam.position) < .6 && Math.abs(lq.dot(cam.quaternion)) > .9996) return; last.copy(cam.position); lq.copy(cam.quaternion);
    cam2.copy(cam); cam2.clearViewOffset(); cam2.fov = cam.fov * 1.35; cam2.aspect = Math.max(cam.aspect, .8) * 1.12; cam2.updateProjectionMatrix(); cam2.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam2.projectionMatrix, cam2.matrixWorldInverse)); for (const n in set) set[n].n = 0; const p = cam.position;
    for (let i = 0; i < N; i++) {
      const k = i * 16, x = M[k + 12], y = M[k + 13], z = M[k + 14], d = Math.hypot(x - p.x, y + 7 - p.y, z - p.z); sph.center.set(x, y + R[i] * .7, z); sph.radius = R[i]; const seen = fr.intersectsSphere(sph); const cast = near[i] && (!indoors || d < 55); if (!seen && !cast) continue;
      const kind = KIND[tk[i]], lv = kind === 'Bush' ? '' : seen && d < 48 ? String(i & 1) : cast || d < (indoors ? 55 : 170) ? 'M' : 'F'; if (kind === 'Bush' && d > 260) continue; const t = set[kind + lv]; if (t.n < t.cap) t.a.array.set(M.subarray(k, k + 16), t.n++ * 16);
    }
    for (const n in set) { const t = set[n]; t.a.clearUpdateRanges(); t.a.addUpdateRange(0, t.n * 16); t.a.needsUpdate = true; for (const m of t.l) { m.count = t.n; m.visible = t.n > 0; } }
  }
  return { update, trees: Array.from({ length: N }, (_, i) => ({ x: txy[i * 2] / 25, y: tz[i] / 25, z: -txy[i * 2 + 1] / 25, s: ts[i] / 100, kind: KIND[tk[i]] })), parts, bare: Object.keys(set).filter(n => n.startsWith('Oak')).flatMap(n => set[n].l) };
}
U.uBare = { value: 0 };
