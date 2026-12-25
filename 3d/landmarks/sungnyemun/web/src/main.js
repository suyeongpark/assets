import * as THREE from 'three';
import { S, setHour, phase } from './day.js';
import glb from '../../sungnyemun.glb?gz';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, polarAbove, loadGlb } from '../../../../shared/stage.js';
import { q, btn, markView, toggle, colorChips, markColor, timeBar, showTime, ready } from '../../../../shared/ui.js';
import { follow, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { U, HEAD, RINGS, RINGF, patch, std, V3 } from './look.js';
import { ground, markings, GY, PLAZA, inPoly } from './ground.js';
import { buildings, blocks, tower, trees, lamps, market } from './city.js';
import { Traffic, stops } from './traffic.js';
import { Guards, Walkers } from './people.js';

// x는 앞에서 보아 오른쪽(남동), z는 앞(남서). 석축 한가운데가 원점이고 광장 바닥이 0m
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .25, 30000), parts = [];
const skyMat = skyMaterial(U, HEAD, { clouds: ['.50', '.80'], moon: '.45,.40,.80' }), sky = skyMesh(skyMat, 1000); scene.add(sky); const envLight = skyLight(renderer, scene, sky);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .05; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.45, .5, .6); scene.add(moon); let shadowH = -9, shadowR = 0, shadowT = 0; const shadowC = V3(1e9, 0, 0);

ground(scene); markings(scene, stops.map(s => [s.id, s.s])); buildings(scene); tower(scene); trees(scene, parts); lamps(scene); market(scene, parts); const traffic = new Traffic(scene), walkers = new Walkers(scene);

// ── 문: Blender에서 만든 모델. 같은 조각은 묶어 한 번에 그리고, 밤에는 등줄로 비춘다
const GOLDEN = 'vec3 lt=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15)))*1.15+.02,.30);', NN = 'vec3 nn=normalize(vN0)*(gl_FrontFacing?1.:-1.); float ul=upl(vW,nn);', DAY = 'totalEmissiveRadiance+=diffuseColor.rgb*uHor*(1.-uNight)*', LIT = NN + GOLDEN + 'totalEmissiveRadiance+=lt*uTw*(ul*2.7+.06)*uLamp;';
// 홍예 안과 용 그림은 천장 밑 등이 비춘다
const INSIDE = 'float ih=step(abs(vW.x),3.1)*step(abs(vW.z),6.4)*step(vW.y,6.2);', STONE = NN + GOLDEN + INSIDE + 'totalEmissiveRadiance+=lt*uTw*(ul*2.2+.05+ih*(.22+.30*exp(-pow(vW.z*.5,2.))))*uLamp;' + DAY + '.16*ih;', FLOOR = NN + 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*(ul*1.7+.10)+vec3(.05,.07,.12)*.8)*uLamp;';
const EMIT = { Tile: NN + 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*ul*1.7+vec3(.16,.20,.32)*.5)*uLamp;', Lamp: 'totalEmissiveRadiance+=mix(vec3(1.,.8,.52),uTw,.35)*uLamp*5.;', Deco: LIT + DAY + '.10;', Ceiling: 'totalEmissiveRadiance+=diffuseColor.rgb*mix(uTw,vec3(1.,.85,.62),.5)*uLamp*1.35;' + DAY + '.85;', Blocks: STONE, Brick: STONE, Granite: STONE, Sand: FLOOR, Paver: FLOOR, Grass: FLOOR };
const TINT = { Grass: 'float gn=texture2D(uN,vW.xz*.043).r, gm=texture2D(uN,vW.zx*.171+.3).g, gk=texture2D(uN,mat2(.8,.6,-.6,.8)*vW.xz*.37).b*.5+texture2D(uN,mat2(.6,-.8,.8,.6)*vW.xz*.59).r*.5, gd=smoothstep(60.,12.,distance(vW,cameraPosition)); diffuseColor.rgb=mix(vec3(.050,.074,.020),vec3(.130,.140,.048),gn*.55+gm*.45)*mix(1.,.45+1.1*gk,gd);', Sand: 'diffuseColor.rgb*=.74+.34*texture2D(uN,vW.xz*.05).g+.18*mix(.5,texture2D(uN,vW.xz*1.3).r,smoothstep(50.,12.,distance(vW,cameraPosition)));',
  Paver: 'vec2 sv=vW.xz/vec2(1.2,.6); sv.x+=.5*mod(floor(sv.y),2.); vec2 sf=fract(sv); float sn=smoothstep(110.,40.,distance(vW,cameraPosition)); diffuseColor.rgb=vec3(.30,.285,.262)*(.86+.24*mix(.5,h21(floor(sv)),sn)+.12*texture2D(uN,vW.xz*.03).g)*mix(1.,step(.015,sf.x)*step(.03,sf.y)*.4+.6,sn);', Tile: 'diffuseColor.rgb*=.74+.52*texture2D(uN,vW.xz*.23).r;', Plaster: 'diffuseColor.rgb*=.78+.4*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.31).r;',
  // 여러 돌에 걸친 얼룩: 넓은 때, 여장 밑에서 흘러내린 빗물 자국, 땅에서 올라온 습기. 되살린 성벽은 새 돌이라 옅다
  Blocks: `{ float bu=abs(vN0.x)>.75?vW.z:abs(vN0.z)>.75?vW.x:(vW.x+vW.z)*.72, old=mix(.42,1.,step(abs(vW.x),14.3)), gd=smoothstep(34.,7.,distance(vW,cameraPosition)); vec2 bp=vec2(bu,vW.y); float side=1.-smoothstep(.6,.9,abs(vN0.y));
    float s0=texture2D(uN,bp*.021+.17).g, s1=texture2D(uN,bp*.075).b, s2=texture2D(uN,bp*vec2(.31,.27)+.4).r, run=smoothstep(.44,.66,texture2D(uN,vec2(bu*.21,vW.y*.017)+.63).r*.65+texture2D(uN,vec2(bu*.83,vW.y*.05)).g*.35)*(.35+.65*smoothstep(1.,7.4,vW.y))*side, damp=smoothstep(1.7,0.,vW.y+(s1-.5)*2.2)*side;
    float grime=smoothstep(.36,.68,s0*.45+s1*.35+s2*.20); diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.10,1.09,1.07),vec3(.66,.63,.58),grime),old); diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.525,.50),run*.85*old); diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.68,.61),damp*.7*old);
    diffuseColor.rgb*=1.+gd*(texture2D(uN,bp*1.9).g*.6+texture2D(uN,bp*6.3).r*.4-.5)*.34; }` };
const BUMP = { Blocks: .55, Granite: .4, Sand: .5 };
let guards; const cloth = [];
async function loadGate() {
  const g = await loadGlb(glb, true), groups = new Map(), seen = new Set(), flip = new THREE.Matrix4().makeScale(-1, 1, 1), man = { body: [[], []], leg: [[], []] }, flipped = new Map(); g.scene.updateMatrixWorld(true);
  const dress = t => {
    const n = t.name.split('.')[0]; if (seen.has(t)) return n; seen.add(t); t.emissive.set(0); t.side = THREE.DoubleSide; t.envMapIntensity = .9; if (t.map) t.map.anisotropy = 8;
    // 처마 밑과 홍예 안은 하늘빛이 덜 닿는다. 돌벽과 마당의 낮 그늘은 마당에서 되비친 빛으로 푸른빛을 누른다
    const occ = `{ vec3 an=normalize(vN0)*(gl_FrontFacing?1.:-1.); float a=mix(.50,1.,smoothstep(-1.,.55,an.y)); for(int i=0;i<2;i++){ vec4 A=uRA[i]; vec2 d=A.zw+2.4-abs(vW.xz-A.xy); if(vW.y>uRB[i].x-.6&&vW.y<uRB[i].y&&min(d.x,d.y)>0.&&an.y<.5${/Tile|Plaster|Granite|Blocks/.test(n) ? '&&false' : ''}) { a*=.74; break; } } if(abs(vW.x)<3.1&&abs(vW.z)<6.4&&vW.y<6.2) a*=mix(.28,1.,smoothstep(2.5,6.4,abs(vW.z))); reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a;${/Blocks|Granite|Brick|Plaster|Sand|Paver/.test(n) ? ' { float l=dot(reflectedLight.indirectDiffuse,vec3(.3,.55,.15)); reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,l*vec3(1.05,1.,.92)*mix(vec3(1.),diffuseColor.rgb/max(dot(diffuseColor.rgb,vec3(.3,.55,.15)),.01),.8),' + (/Sand|Paver/.test(n) ? '.34' : '.62') + '*(1.-uNight)); }' : ''} }`;
    patch(t, { snow: { Cloth: .0, Flag: 0, Lamp: 0, Deco: .7 }[n] ?? 1, pars: RINGF, albedo: TINT[n] ?? '', emit: EMIT[n] ?? LIT, occ, ...(BUMP[n] ? { bump: `{ float bs=smoothstep(26.,5.,distance(vW,cameraPosition))*${BUMP[n].toFixed(2)}; vec3 bp=vW*2.1; vec2 bu=abs(vN0.y)>.6?bp.xz:abs(vN0.x)>.6?bp.zy:bp.xy; float e=.012, h0=texture2D(uN,bu).r+texture2D(uN,bu*3.1).g*.6, hx=texture2D(uN,bu+vec2(e,0.)).r+texture2D(uN,(bu+vec2(e,0.))*3.1).g*.6, hy=texture2D(uN,bu+vec2(0.,e)).r+texture2D(uN,(bu+vec2(0.,e))*3.1).g*.6; vec2 gb=vec2(hx-h0,hy-h0)*bs*1.6; vec3 bw=abs(vN0.y)>.6?vec3(gb.x,0.,gb.y):abs(vN0.x)>.6?vec3(0.,gb.y,gb.x):vec3(gb,0.); normal=normalize(normal-(viewMatrix*vec4(bw,0.)).xyz); }` } : {}),
      ...(n === 'Flag' ? { vpars: 'uniform float uT;', pre: '{ float k=smoothstep(.0,.42,position.x), p=float(gl_InstanceID)*1.7+instanceMatrix[3].x; transformed.z+=k*(sin(position.x*7.-uT*3.2+p+position.y)*.075+sin(uT*.9+p)*.10+.05); transformed.x-=k*.05*(1.+sin(uT*1.3+p)); }' } : {}) });
    if (n === 'Flag') t.side = THREE.DoubleSide; return n;
  };
  g.scene.traverse(m => {
    if (!m.isMesh) return; const id = /^(guard|flag)_/.test(m.name) ? m.name : m.parent.name, w = m.matrixWorld; dress(m.material);
    const gd = id.match(/^guard_(body|leg)([LR]?)_(\d)$/); if (gd) { const k = +(gd[3] === '2'); if ((gd[3] === '0' || gd[3] === '2') && gd[2] !== 'R') man[gd[1]][k].push([m.geometry, m.material]); return; }
    const neg = w.determinant() < 0, k = m.geometry.uuid + m.material.uuid + neg; if (!groups.has(k)) groups.set(k, { m, neg, id, list: [] }); groups.get(k).list.push(neg ? w.clone().multiply(flip) : w.clone());
  });
  for (const { m, neg, list, id } of groups.values()) {
    const t = m.material, n = t.name.split('.')[0]; let geo = m.geometry;
    if (neg && flipped.has(m.geometry)) geo = flipped.get(m.geometry); else if (neg) { geo = geo.clone(); flipped.set(m.geometry, geo); for (const a of ['position', 'normal']) { const p = geo.attributes[a]; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); } const x = geo.index.array; for (let i = 0; i < x.length; i += 3) { const s = x[i]; x[i] = x[i + 1]; x[i + 1] = s; } }
    const im = new THREE.InstancedMesh(geo, t, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = !/^(Sand|Grass|Paver|Lamp)$/.test(n) && id !== 'Fences'; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); geo.computeBoundingSphere(); const e0 = list[0].elements; parts.push({ im, c: im.boundingSphere.center, R: im.boundingSphere.radius, r: Math.max(.35, geo.boundingSphere.radius * Math.hypot(e0[0], e0[1], e0[2])) });
  }
  guards = new Guards(scene, man.body, man.leg);
}

// ── 눈송이: 카메라 둘레의 상자 안에서 내린다
const flakes = (() => { const n = 5200, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: 'uniform float uT,uSnow,uPx; varying float vA; void main(){ vec3 b=vec3(46.,26.,46.), q=position*b; q.y-=uT*(1.1+.8*position.x); q.xz+=vec2(sin(uT*.8+position.y*40.),cos(uT*.7+position.x*40.))*.5+vec2(uT*.35,uT*.1); vec3 c=cameraPosition-b*.5; q=mod(q-c,b)+c; vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; vA=uSnow*smoothstep(.6,2.,d)*smoothstep(24.,12.,d)*step(.02,uSnow); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*(.018+.022*position.z)/max(d,.1),1.2,9.); }', fragmentShader: 'uniform vec3 uHor; uniform float uLamp; varying float vA; void main(){ float a=smoothstep(.5,.15,length(gl_PointCoord-.5))*vA*.85; if(a<.01) discard; gl_FragColor=vec4(uHor*1.1+vec3(.16)+vec3(.35,.25,.14)*uLamp,a); }' })); m.frustumCulled = false; m.renderOrder = 1100; scene.add(m); return m; })();

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .9), ctl = orbit(camera, renderer, { rotateSpeed: .5 });
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => tall ? 62 : 38, after: (w, h, r) => { flakes.material.uniforms.uPx.value = h * r * 1.4; } });
// 시점: [카메라, 바라볼 곳, 가장 가까이, 가장 멀리, 좌우로 돌 수 있는 각(라디안, 0이면 제한 없음), 그 가운데 방향]
const VIEWS = { '전체': [[-31, 17, 66], [2.5, 8, 0], 40, 110, .62], '앞뜰': [[-5, 1.7, 39], [0, 7.6, 0], 22, 70, .42, 0], '처마 아래': [[-9.6, 1.7, 20.5], [-.8, 13.2, 3], 12, 30, .55], '현판': [[3.6, 10.4, 25], [0, 14.6, 7], 9, 30, .5, 0], '용 그림': [[.5, 1.45, -4.6], [-.1, 5.7, 1.0], 3, 7.2, .25], '파수꾼': [[-8.2, 1.9, 21], [.2, 2.2, 7], 8, 30, .5], '차도': [[-70, 2.6, -57], [-1, 7.6, -2], 60, 100, .16], '남산 쪽': [[-150, 43, -110], [12, 33, -58], 90, 230, .13] };
let fly = null, view = '전체', base = 0, dir = -1;
function go(n, instant) {
  const [p, t, a, b, lim, mid] = VIEWS[n]; view = n; keys.stop(); fly = flight(camera, ctl.target, V3(...p), V3(...t), instant); ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; ctl.minDistance = 1; ctl.maxDistance = 4000;
  fly.end = () => { base = mid ?? Math.atan2(p[0] - t[0], p[2] - t[2]); ctl.minDistance = a; ctl.maxDistance = b; if (lim) { ctl.minAzimuthAngle = base - lim; ctl.maxAzimuthAngle = base + lim; } }; markView(n);
}
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
let auto = true; const spin = toggle('#views', '자동 회전', true, () => auto = !auto);
const swap = btn('#opts', '파수 교대', () => { go('파수꾼'); guards.start(); swap.setAttribute('aria-pressed', true); }, '', '교대조가 홍예를 지나 나와 자리를 바꿉니다'); swap.setAttribute('aria-pressed', false);
let snow = q.get('snow') === '1'; toggle('#opts', '눈', snow, () => snow = !snow);
// 밤 조명. 자동은 초저녁 노을빛, 밤 금빛, 자정 뒤 달빛으로 바뀐다
const COL = { 금빛: [1, .60, .24], 노을빛: [1, .42, .16], 한지빛: [1, .80, .55], 달빛: [.46, .62, 1], 청사초롱: [1, .20, .16], 비취빛: [.24, .95, .58] }; let color = null; const tw = U.uTw.value, want = V3(...COL.금빛);
colorChips(COL, n => { color = n; markColor(n); if (n && S.lamp < .5) hour = 20.5; }); markColor(color);
let hour = q.has('t') ? +q.get('t') : 14.6, playing; timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; }, onHour: h => { hour = h; } });

// 화면에서 두 픽셀이 안 되는 조각은 그리지 않는다. 멀리 있는 나무는 가벼운 모양으로 바꾼다
function sortParts() { const ppu = innerHeight * px.ratio / 2 / Math.tan(camera.fov * Math.PI / 360); for (const { im, c, R, r, hi, lo } of parts) { const d = Math.max(1, camera.position.distanceTo(c) - R); im.renderOrder = Math.min(690, Math.round(d)); if (hi) im.geometry = d > 75 ? lo : hi; im.visible = r * ppu / d > 1.4; } }
const GREY = V3();
function apply(dt) {
  sortParts(); setHour(hour); U.uSnow.value += ((snow ? 1 : 0) - U.uSnow.value) * (1 - Math.exp(-dt * .9)); const n = S.night, w = U.uSnow.value;
  if (w > .01) { const l = (S.hor.x + S.hor.y + S.hor.z) / 3; GREY.set(l * .97, l, l * 1.05); S.hor.lerp(GREY, w * .75); S.zen.lerp(GREY.multiplyScalar(.82), w * .72); S.glow.multiplyScalar(1 - w * .6); S.power *= 1 - w * .62; } flakes.visible = w > .02; follow(U, S, sun);
  // 그림자 범위를 보고 있는 곳에 맞춘다
  const dist = camera.position.distanceTo(ctl.target), Rr = Math.min(300, Math.max(34, dist * .92)); if (Math.abs(Rr - shadowR) > shadowR * .18 || shadowC.distanceTo(ctl.target) > Rr * .15) { shadowR = Rr; shadowC.copy(ctl.target); const c = sun.shadow.camera; c.left = c.bottom = -Rr; c.right = c.top = Rr; c.near = 20; c.far = 1500; c.updateProjectionMatrix(); sun.shadow.bias = -.00015 - Rr * 1.2e-6; renderer.shadowMap.needsUpdate = true; }
  sun.target.position.copy(shadowC); sun.intensity = S.power * .98; sun.castShadow = S.power > .02; if (Math.abs(hour - shadowH) > .03) { renderer.shadowMap.needsUpdate = true; shadowH = hour; } if (renderer.shadowMap.needsUpdate) sun.position.copy(S.sun).multiplyScalar(700).add(shadowC);
  moon.intensity = .30 * n; renderer.toneMappingExposure = .92 + n * .20; bloom.strength = .05 + .17 * S.lamp; envLight(hour + Math.round(w * 4), .92);
  want.set(...COL[color ?? (hour > 12 && hour < 19 ? '노을빛' : hour < 5 && hour > .5 ? '달빛' : '금빛')]); tw.lerp(want, 1 - Math.exp(-dt * 2)); showTime(hour, phase(hour) + (snow ? ' · 눈' : ''));
}
size(); let last = 0, drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
// 카메라가 들어가지 못하는 곳: 석축(홍예는 지나갈 수 있다), 문루, 지붕, 성벽과 비탈, 건물
const EAST = [[13.95, 6.3], [17.3, 6.3], [50.6, 43.2]], wallD = (x, z, P) => { let b = 9e9; for (let i = 1; i < P.length; i++) { const [a, c] = P[i - 1], [d, e] = P[i], u = d - a, v = e - c, t = Math.max(0, Math.min(1, ((x - a) * u + (z - c) * v) / (u * u + v * v))); b = Math.min(b, Math.hypot(x - a - t * u, z - c - t * v)); } return b; }, WEST = [[-13.95, 6.3], [-17.3, 6.3], [-22.8, 15.2], [-25.3, 17.3]];
const MOUND = [[[50.6, -43.2], [55.9, -36.9], [55.5, -31.7], [50.5, -24.8], [27.8, 6], [25.3, 6.2], [14, 6.2], [14, -6.3], [17.3, -6.3]], [[-25.3, -17.3], [-29.6, -16.4], [-29.8, -9], [-29.2, 2.7], [-28, 6.2], [-14, 6.2], [-14, -6.3], [-17.3, -6.3], [-22.8, -15.2]]], OFFICE = [[42,-56.5],[37.8,-65.8],[34.8,-66.3],[24.1,-68.2],[21.1,-68.7],[23,-80],[33.7,-77.7],[34.2,-79.1],[47.1,-76.3],[48.2,-78.2],[49.7,-78.2],[52.3,-57.3]];
const solid = p => { const x = Math.abs(p.x), z = Math.abs(p.z), y = p.y, m = .35;
  if (x < 14.05 + m && z < 6.35 + m && y < 7.6) return !(x < 2.05 && y < 4.4 || x < 2.4 && z < 3 && y < 5.6); if (x < 14.1 + m && z < 6.35 + m && y < 8.9 && (x > 13.2 || z > 5.5)) return true;
  if (x < 11.6 + m && z < 4.2 + m && y < 16) return true; for (const [X, Z, a, b] of [[15.6, 8.4, 11.0, 13.6], [15.1, 7.7, 15.2, 19.8]]) { const k = Math.min(X - x, Z - z); if (k > -m && y > a - .2 && y < a + 1.4 + Math.max(0, k) * .62 && y < b + .8) return true; }
  if (y < 10.6 && (wallD(p.x, p.z, EAST) < .5 + m || wallD(p.x, p.z, WEST) < .5 + m)) return true; if (y < 8.6 && MOUND.some(M => inPoly(M, p.x, -p.z))) return true; if (y < 4 && inPoly(OFFICE, p.x, -p.z)) return true;
  if (Math.hypot(p.x, p.z) > 60) for (const b of blocks) if (y < b.g + b.h + 1.6 && Math.abs(b.c[0] - p.x) < 130 && Math.abs(b.c[1] + p.z) < 130 && inPoly(b.P, p.x, -p.z)) return true; return false; };
const floor = (x, z) => (inPoly(PLAZA, x, -z) ? 0 : GY(x, z)), keys = moveKeys({ camera, ctl, ground: (x, z) => floor(x, z) + 1.5, solid, box: [-430, 430, -430, 430, 330], walk: 3, max: 90, reach: 90, can: () => !fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
let idle = 0;
function frame(now) {
  const real = Math.min(.5, (now - last) / 1000 || .016), dt = Math.min(.05, real); last = now; U.uT.value += dt; if (playing) hour = (hour + dt * .22) % 24;
  traffic.update(dt, hour, camera.position, S.power > .3 ? Math.min(1, S.power / 2) : 0); walkers.update(dt, hour, camera.position); const busy = guards.update(dt);
  if (busy && S.power > .1 && (shadowT = (shadowT + 1) % 3) === 0) renderer.shadowMap.needsUpdate = true; if (!busy && (idle += dt) > 110) { idle = 0; guards.start(); swap.setAttribute('aria-pressed', true); }      // 가끔 저절로 교대한다
  apply(dt); if (fly) { /* 느린 컴퓨터에서도 제시간에 끝나게 실제 시간으로 옮긴다 */ glide(fly, real, 2.6, camera, ctl.target, d => Math.min(26, d * .22)); if (fly.u >= 1) { fly.end(); fly = null; } }
  // 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
  const p = camera.position, high = view === '남산 쪽' ? 24 : view === '전체' ? 13.5 : 0; ctl.maxPolarAngle = polarAbove(camera, ctl.target, floor(p.x, p.z) + (high || 1.0));
  // 땅에 선 시점은 좌우로 오가고, 높은 시점은 한 바퀴 돈다
  const lim = VIEWS[view][4]; ctl.autoRotate = auto && !fly && !drag; if (lim) { let a = ctl.getAzimuthalAngle() - base; a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > lim * .7) dir = 1; if (a < -lim * .7) dir = -1; } else dir = -1; ctl.autoRotateSpeed = dir * (lim ? .32 : .5); ctl.enabled = !fly; if (!fly) { keys.move(dt); ctl.update(); } else camera.lookAt(ctl.target);
  comp.render(); px.tick(dt); requestAnimationFrame(frame);
}
await loadGate(); guards.done = () => { idle = 0; swap.setAttribute('aria-pressed', false); }; for (let i = 0; i < 500; i++) traffic.step(.05, .8);
go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); camera.position.set(...VIEWS[view][0]); ctl.target.set(...VIEWS[view][1]); fly.end(); fly = null; ctl.update(); traffic.update(.01, hour, camera.position, 0); walkers.update(.01, hour, camera.position); U.uSnow.value = +snow; apply(10); comp.render(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__pg = { scene, solid, flakes, sun, camera, ctl, guards, traffic, renderer, stopSpin: () => { auto = false; }, step: n => { for (let i = 0; i < n; i++) { traffic.update(.05, hour, camera.position, 1); walkers.update(.05, hour, camera.position); guards.update(.05); } } };
ready(); requestAnimationFrame(frame);
