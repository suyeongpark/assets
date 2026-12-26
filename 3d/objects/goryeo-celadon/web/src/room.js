import * as THREE from 'three';
import { noiseGLSL, NOISE, AREAS } from './glaze.js';
// 병이 놓인 자리와 네 가지 조명
const V = (x, y, z) => new THREE.Vector3(x, y, z), D2R = Math.PI / 180;
export const R = { uFire: { value: V(0, .22, 0) }, uOn: { value: 1 }, uDark: { value: 0 } };
const std = (code, opt, key, after = '') => { const m = new THREE.MeshStandardMaterial(opt); m.customProgramCacheKey = () => 'room' + key; m.onBeforeCompile = s => { Object.assign(s.uniforms, NOISE, R); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <project_vertex>', '#include <project_vertex>\nvP=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; uniform float uOn, uDark; uniform vec3 uFire; ${noiseGLSL}`).replace('#include <color_fragment>', code).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <opaque_fragment>', after + '\n#include <opaque_fragment>'); }; return m; };

export function makeRoom(scene) {
  const g = new THREE.Group(); scene.add(g);
  // 나무 탁자. 굽 밑은 빛이 들지 않아 어둡다
  const table = new THREE.Mesh(new THREE.BoxGeometry(2.3, .05, .92).translate(0, -.025, -.05), std(`vec3 q=vP*vec3(1.6,9.,22.); float plank=floor((vP.z+3.)/.23); q.x+=plank*7.3; float warp=vn(q*.5)*1.6, ring=fract((vP.z*9.+warp+vn(vP*vec3(2.,1.,7.)+plank)*1.4)); float line=smoothstep(.0,.5,ring)*smoothstep(1.,.75,ring), fib=vn(vec3(vP.x*28.,vP.y*200.,vP.z*620.)); vec3 c=mix(vec3(.082,.040,.021),vec3(.185,.098,.052),line*.65+fib*.35); c*=.82+.3*vn(vec3(plank*3.,vP.x*1.2,1.)); float seam=abs(fract((vP.z+3.)/.23)-.5); c*=1.-.75*smoothstep(.4935,.4985,seam)*step(.5,1.);
    c=mix(c,vec3(.034,.033,.036)*(.80+.25*vn(vP*vec3(900.,1.,900.))+.18*vn(vP*vec3(90.,1.,90.))),smoothstep(.5,1.,uDark)); float d=length(vP.xz)*100.; float ao=mix(.10,1.,smoothstep(7.6,9.6,d))*mix(.72,1.,smoothstep(8.,17.,d)); diffuseColor.rgb=c*mix(1.,ao,uOn); float rough=mix(.40+.25*fib,.95,smoothstep(.5,1.,uDark));`, {}, 'table')); table.receiveShadow = true; g.add(table);
  // 뒷벽: 회벽
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).translate(0, .4, -1.35), std(`float a=fb(vP*vec3(3.,3.,3.)), b=vn(vP*vec3(60.,40.,1.)); vec3 c=vec3(.52,.475,.405)*(.86+.20*a+.05*b); diffuseColor.rgb=mix(c,c*.16,uDark); float rough=.95;`, {}, 'wall')); wall.receiveShadow = true; g.add(wall);
  // 손물레
  const wood = std(`float a=atan(vP.z,vP.x), r=length(vP.xz); float gr=vn(vec3(vP.x*30.,vP.y*60.,vP.z*240.)); vec3 c=mix(vec3(.055,.034,.021),vec3(.115,.072,.044),gr); c=mix(c,vec3(.17,.16,.14),smoothstep(.42,.70,fb(vec3(r*60.,a*1.5,3.)))*.6); diffuseColor.rgb=c*mix(.35,1.,smoothstep(.084,.10,r)); float rough=.85;`, {}, 'wheel');
  const wheel = new THREE.Mesh(new THREE.LatheGeometry([[0, .0], [.15, 0], [.185, .002], [.188, .006], [.188, .018], [.185, .022], [0, .022]].map(p => new THREE.Vector2(...p)), 96), wood); wheel.castShadow = wheel.receiveShadow = true; wheel.visible = false; g.add(wheel);
  // 등잔: 나무 등잔대 위의 작은 종지와 불꽃
  // 불꽃 바로 밑이라 장면의 빛 대신 불꽃까지의 거리로 밝기를 정한다
  const lit = 'vec3 l=uFire+vec3(0.,.006,0.)-vP; float d2=dot(l,l); vec3 nw=inverseTransformDirection(normal,viewMatrix); outgoingLight=outgoingLight*.12+diffuseColor.rgb*vec3(1.,.50,.17)*(max(0.,dot(nw,l)/sqrt(d2))*.8+.10)*min(.0012/d2,1.6)+diffuseColor.rgb*.012;';
  const lamp = new THREE.Group(), dark = std(`float gr=vn(vec3(vP.x*90.,vP.y*14.,vP.z*90.)); diffuseColor.rgb=mix(vec3(.045,.022,.012),vec3(.10,.052,.028),gr); float rough=.42;`, {}, 'lamp', lit), dish = std(`diffuseColor.rgb=mix(vec3(.50,.47,.40),vec3(.62,.59,.51),vn(vP*70.)); float rough=.35;`, {}, 'dish', lit);
  const turn = (pts, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 40), m); o.castShadow = true; lamp.add(o); return o; };
  const post = turn([[0, 0], [.055, 0], [.058, .006], [.056, .014], [.030, .020], [.014, .026], [.009, .045], [.0125, .055], [.0085, .066], [.0075, .115], [.012, .124], [.0085, .132], [.0075, .165], [.014, .176], [.030, .181], [.031, .185], [0, .186]], dark), cup = turn([[0, .187], [.013, .187], [.021, .193], [.0245, .202], [.0255, .203], [.0235, .2015], [.018, .196], [0, .195]], dish); post.castShadow = cup.castShadow = false;
  const uT = { value: 0 }, flame = new THREE.Mesh(new THREE.PlaneGeometry(.03, .05), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 r=normalize(cross(up,-normalize(p.xyz))); p.xyz+=r*position.x+up*position.y; gl_Position=projectionMatrix*p; }', fragmentShader: `varying vec2 vU; uniform float uT; void main(){ vec2 p=(vU-vec2(.5,.10))*vec2(2.,1.); p.x+=sin(uT*7.+p.y*6.)*.05*p.y+sin(uT*2.3)*.05*p.y; float h=p.y/.82, w=.30*sqrt(max(h,0.))*pow(max(1.-h,0.),.75)*1.6; float m=smoothstep(w,w*.35,abs(p.x))*step(0.,h)*step(h,1.); float core=smoothstep(.45,.05,length(vec2(p.x*2.6,(h-.32)*1.3))); vec3 c=mix(vec3(1.,.42,.08),vec3(1.,.86,.52),core)*m*3.2*mix(.35,1.,smoothstep(.0,.25,h)); c+=vec3(.05,.1,.35)*m*smoothstep(.18,.0,h); float g=exp(-dot(p-vec2(0.,.3),p-vec2(0.,.3))*9.)*smoothstep(.5,.3,abs(vU.x-.5))*smoothstep(1.,.8,vU.y)*smoothstep(0.,.1,vU.y); gl_FragColor=vec4(c+vec3(1.,.5,.16)*g*.12,1.); }` })); flame.position.set(0, .222, 0); lamp.add(flame); lamp.visible = false; g.add(lamp);
  return { g, table, wall, wheel, lamp, flame, uT };
}

// ── 조명. az: 병을 가운데로 본 방향(도, 0이 보는 쪽, 양수가 오른쪽), el: 높이(도)
function cookie(kind) {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, n, n);
  if (kind === 'lattice') { x.filter = 'blur(1px)'; x.fillStyle = '#fff'; for (const ox of [-2, 172, 346]) { x.fillRect(ox, 36, 166, 440); x.fillStyle = '#000'; for (let i = 1; i < 5; i++) x.fillRect(ox + i * 33.2 - 1.4, 36, 2.8, 440); for (const y of [62, 78, 94, 392, 408, 424, 440]) x.fillRect(ox, y, 166, 2.8); x.fillStyle = '#fff'; } }
  else { const g = x.createRadialGradient(n / 2, n / 2, n * (kind === 'spot' ? .20 : .1), n / 2, n / 2, n * .5); g.addColorStop(0, '#fff'); g.addColorStop(kind === 'spot' ? .45 : .8, kind === 'spot' ? '#8a8a8a' : '#eee'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const E = (r, g, b) => V(r, g, b);
// box: 방의 여섯 면 빛깔 [오른쪽, 왼쪽, 위, 아래, 앞, 뒤]. lights: 방 안의 밝은 면 [자리, 너비, 높이, 빛깔]
export const LIGHTS = {
  전시실: { az: -30, el: 44, dist: 1.5, color: [1, .925, .82], power: 6.2, angle: .34, map: 'spot', soft: 1.6, env: 1.5, dark: 1, box: [[.02, .02, .021], [.025, .026, .028], [.03, .029, .027], [.03, .024, .02], [.035, .034, .033], [.018, .018, .02]],
    lights: [[V(0, 2.8, .4), 2.4, .7, [1.3, 1.2, 1.05]]],
    areas: [{ at: V(-1.25, .95, 1.0), u: .20, v: .52, e: E(17, 17.6, 18), g: [0, 0, 0, .05] }, { at: V(1.35, .75, .85), u: .13, v: .46, e: E(8, 8.2, 8.4), g: [0, 0, 0, .06] }] },
  햇빛: { az: -62, el: 31, dist: 2.1, color: [1, .86, .66], power: 40, angle: .40, map: 'lattice', soft: 1.4, env: .85, dark: 0, box: [[.16, .13, .10], [.30, .27, .22], [.22, .19, .15], [.09, .06, .04], [.17, .145, .115], [.24, .20, .155]],
    lights: [],
    areas: [{ follow: 1, at: V(0, 0, 0), u: .42, v: .56, e: E(15, 14, 12), g: [10, 6, .05, .01] }] },
  등잔: { az: -52, el: 0, dist: .31, color: [1, .56, .21], power: .40, angle: 1.25, map: 'soft', soft: 1.5, env: 1.6, dark: .35, box: [[.010, .006, .004], [.008, .006, .006], [.008, .006, .005], [.018, .009, .004], [.008, .006, .006], [.02, .012, .006]],
    lights: [],
    areas: [{ follow: 1, at: V(0, 0, 0), u: .0045, v: .010, e: E(190, 100, 34), g: [0, 0, 0, .35], wash: 0 }, { at: V(-1.5, .9, .5), u: .28, v: .42, e: E(.22, .30, .46), g: [4, 5, .06, .02], wash: .9 }] },
  '흐린 날': { az: -42, el: 48, dist: 2.2, color: [.93, .97, 1.0], power: 9, angle: .42, map: 'soft', soft: 6, env: 1.05, dark: .12, box: [[.18, .185, .19], [.36, .375, .39], [.32, .33, .345], [.09, .08, .072], [.27, .28, .29], [.175, .18, .185]],
    lights: [[V(1.6, 2.6, 1.2), 2.2, 1.2, [1.25, 1.3, 1.36]]],
    areas: [{ follow: 1, at: V(0, 0, 0), u: .62, v: .62, e: E(8.5, 8.8, 9), g: [2, 2, .02, .07] }] },
};
export function makeLights(renderer, scene, U, room) {
  const key = new THREE.SpotLight(0xffffff, 1, 0, .4, .35, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .0012; key.target.position.set(0, .2, 0); const maps = Object.fromEntries(['spot', 'lattice', 'soft'].map(k => [k, cookie(k)])); key.map = maps.spot; scene.add(key, key.target);
  const fire = new THREE.PointLight(0xff6a1c, 0, 0, 2); fire.position.set(0, .3, .5); scene.add(fire);
  const gen = new THREE.PMREMGenerator(renderer); let name = '전시실', dim = 1, baked = null, bAz = 0, bEl = 0, bName = '';
  // 주위에서 오는 빛과 반사. 빛을 옮기면 그 자리에 맞춰 다시 굽는다
  function env() {
    const L = LIGHTS[name], S = new THREE.Scene(), flat = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.BackSide }); S.add(new THREE.Mesh(new THREE.BoxGeometry(6, 5, 6).translate(0, 1.6, 0), L.box.map(flat)));
    for (const [p, w, h, c] of L.lights) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.copy(p); m.lookAt(0, .2, 0); S.add(m); }
    for (let i = 0; i < AREAS; i++) { const A = L.areas[i]; if (!A) continue; const p = V(0, 0, 0).copy(U.uAC.value[i]).sub(C), k = 2.2 / p.length(), m = new THREE.Mesh(new THREE.PlaneGeometry(A.u * 2 * k, A.v * 2 * k), new THREE.MeshBasicMaterial({ color: new THREE.Color(A.e.x, A.e.y, A.e.z).multiplyScalar(A.wash ?? .3), side: THREE.DoubleSide })); m.position.copy(p).multiplyScalar(k).add(C); m.lookAt(C); S.add(m); }
    const e = gen.fromScene(S, .03, .05, 12, { size: 256, position: C }); S.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(q => q?.dispose()); }); baked?.dispose(); baked = e; scene.environment = e.texture; bAz = K.az; bEl = K.el; bName = name;
  }
  const C = V(0, .2, 0), dir = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), K = { key, fire, get name() { return name; }, get L() { return LIGHTS[name]; }, az: 0, el: 0,
    set(n) { name = n; const L = LIGHTS[n]; K.az = L.az; K.el = L.el; key.map = maps[L.map]; key.color.setRGB(...L.color); key.angle = L.angle; key.shadow.radius = L.soft; R.uDark.value = L.dark; room.lamp.visible = n === '등잔'; K.aim(K.az, K.el); },
    // 빛의 방향을 바꾼다
    aim(az, el) {
      const L = LIGHTS[name], oil = name === '등잔'; K.az = ((az + 180) % 360 + 360) % 360 - 180; K.el = Math.max(oil ? -20 : 4, Math.min(oil ? 55 : 86, el)); const a = K.az * D2R, e = K.el * D2R;
      if (oil) { const y = .222 + Math.max(0, K.el) / 55 * .22; room.lamp.position.set(Math.sin(a) * L.dist, y - .222, Math.cos(a) * L.dist); key.position.set(room.lamp.position.x, y + .004, room.lamp.position.z); R.uFire.value.set(room.lamp.position.x, y - .002, room.lamp.position.z); }
      else { dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); key.position.copy(C).addScaledVector(dir, L.dist); }
      dir.copy(key.position).sub(C).normalize(); side.set(dir.z, 0, -dir.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up.crossVectors(dir, side).normalize();
      for (let i = 0; i < AREAS; i++) { const A = L.areas[i]; if (!A) { U.uAE.value[i].set(0, 0, 0); continue; } if (A.follow) { U.uAC.value[i].copy(key.position); U.uAU.value[i].copy(side).multiplyScalar(A.u); U.uAV.value[i].copy(up).multiplyScalar(A.v); } else { const d = V(0, 0, 0).copy(A.at), th = (K.az - L.az) * D2R; d.applyAxisAngle(V(0, 1, 0), th); d.y += (K.el - L.el) * .012; const n = d.clone().sub(C).normalize(), s = V(n.z, 0, -n.x).normalize(); U.uAC.value[i].copy(d); U.uAU.value[i].copy(s).multiplyScalar(A.u); U.uAV.value[i].crossVectors(n, s).multiplyScalar(A.v); } U.uAG.value[i].fromArray(A.g); }
      renderer.shadowMap.needsUpdate = true; if (bName !== name || Math.abs(K.az - bAz) + Math.abs(K.el - bEl) > 5) env(); K.level(dim);
    },
    // 밝기. 가마 속에서는 바깥 빛을 줄인다
    level(v, flick = 1) { dim = v; const L = LIGHTS[name]; key.intensity = L.power * v * flick; scene.environmentIntensity = L.env * v; for (let i = 0; i < AREAS; i++) { const A = L.areas[i]; if (A) U.uAE.value[i].copy(A.e).multiplyScalar(v * (A.follow ? flick : 1)); } } };
  return K;
}
