import * as THREE from 'three';
import { skyLight } from '../../../../shared/stage.js';
import { U } from './look.js';
// 조명. 주된 빛 하나가 그림자를 만들고, 나머지는 둘레에서 되비치는 빛(환경)으로 넣는다
//   az, el: 빛이 오는 방향(도). az 0이 앞, +가 불상의 왼쪽   far: 빛까지의 거리(m)   amb: 위와 아래에서 되비치는 빛   box: 비치는 빛의 크기(cos)와 세기   rim: 뒤에서 가장자리를 비추는 빛
export const LIGHTS = {
  전시실: { az: -32, el: 50, far: 2.6, col: [1, .885, .74], pow: 7.4, amb: [[.105, .098, .092], [.040, .034, .028]], box: [.72, .95, 3.0], strip: .55, fill: 1, rim: 1.3, expo: 1.0, sub: '위에서 비추는 조명' },
  '옆에서 비추는 빛': { az: 84, el: 12, far: 2.8, col: [1, .93, .84], pow: 7.6, amb: [[.018, .018, .020], [.008, .007, .006]], box: [.88, .97, 3.6], strip: .03, fill: .10, rim: 0, expo: 1.0, sub: '한쪽에서만 비추는 빛' },
  촛불: { az: -30, el: -4, far: .74, col: [1, .585, .27], pow: 3.2, amb: [[.012, .007, .004], [.006, .003, .0015]], box: [.955, .995, 5.0], strip: 0, fill: .12, rim: 0, expo: 1.05, sub: '아래에서 흔들리는 촛불', candle: true },
  햇빛: { az: -52, el: 30, far: 3.4, col: [1, .94, .84], pow: 9.0, amb: [[.27, .31, .37], [.085, .072, .058]], box: [.86, .97, 4.2], strip: .30, fill: .5, rim: .5, expo: .92, sub: '창으로 드는 햇빛' } };
const dir = (az, el, v) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return v.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };
export function makeLight(renderer, scene, candle) {
  const key = new THREE.SpotLight(0xffffff, 1, 0, .3, .55, 0), rim = new THREE.DirectionalLight(0xfff0dc, 0), C = new THREE.Vector3(0, .47, .02), k = U.uKey.value; key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 9; key.shadow.bias = -.00002; scene.add(key, key.target, rim, rim.target); key.target.position.copy(C);
  const E = { uDir: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() }, uBox: { value: new THREE.Vector3() }, uUp: { value: new THREE.Color() }, uDown: { value: new THREE.Color() }, uStrip: { value: 0 }, uFill: { value: 0 } };
  const env = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: E, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uDir,uCol,uBox,uUp,uDown; uniform float uStrip,uFill; void main(){ vec3 d=normalize(vD); vec3 c=mix(uDown,uUp,smoothstep(-.35,.5,d.y)); c*=.75+.5*smoothstep(-.6,.9,dot(d,uDir)); c+=uCol*uBox.z*smoothstep(uBox.x,uBox.y,dot(d,uDir));
      vec2 h=normalize(uDir.xz+1e-4); c+=uCol*uFill*(.10*smoothstep(-.2,.9,dot(d,normalize(vec3(-h.y*.2-h.x*.75,.25,h.x*.2-h.y*.75)+vec3(0.,0.,.35))))+.55*smoothstep(.80,.97,dot(d,normalize(vec3(-h.x*.8,.35,.62))))); float a=atan(d.x,d.z); for(int i=0;i<2;i++){ float s=i==0?1.:-1., t=abs(a-s*2.05); c+=mix(uUp*4.,uCol*.5,.5)*uStrip*smoothstep(.20,.10,t)*smoothstep(-.25,.0,d.y)*smoothstep(.85,.55,d.y); } c+=uUp*uStrip*2.2*smoothstep(.86,.95,d.y); gl_FragColor=vec4(c,1.); }` });
  const bake = skyLight(renderer, scene, new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), env), env, { size: 256 }), st = { name: '', az: 0, el: 0, key, stale: 0, dirty: true }; let L = null;
  st.set = (n, az, el) => { L = LIGHTS[n]; st.name = n; st.aim(az ?? L.az, el ?? L.el); renderer.toneMappingExposure = L.expo; candle.visible = !!L.candle; };
  st.aim = (az, el) => {
    st.az = ((az + 180) % 360 + 360) % 360 - 180; st.el = Math.max(L.candle ? -28 : -35, Math.min(L.candle ? 48 : 86, el)); dir(st.az, st.el, k); key.position.copy(C).addScaledVector(k, L.far); if (L.candle) key.position.y = Math.max(.02, key.position.y);
    const d = key.position.distanceTo(C), c = key.shadow.camera; key.angle = Math.atan(.66 / d) * (L.candle ? 1.12 : 1); key.penumbra = L.candle ? .9 : .5; key.shadow.normalBias = L.candle ? .0022 : .0018; c.near = Math.max(.03, d - .75); c.far = d + 1.6; key.decay = L.candle ? 2 : 0; key.color.setRGB(...L.col); rim.color.setRGB(...L.col).lerp(new THREE.Color(1, 1, 1), .4); rim.intensity = L.rim; dir(st.az + 165, 38, rim.position); if (L.candle) candle.place(key.position);
    E.uDir.value.copy(k); E.uCol.value.setRGB(...L.col); E.uBox.value.set(...L.box); E.uUp.value.setRGB(...L.amb[0]); E.uDown.value.setRGB(...L.amb[1]); E.uStrip.value = L.strip; E.uFill.value = L.fill; st.dirty = true; };
  st.tick = (t, wait) => { if (st.dirty && ++st.stale >= wait) { bake.reset(); bake(0, 1); st.stale = 0; st.dirty = false; renderer.shadowMap.needsUpdate = true; } const f = L.candle ? 1 + .05 * Math.sin(t * 11) + .035 * Math.sin(t * 17.3 + 1) + .03 * Math.sin(t * 5.1) : 1; key.intensity = L.pow * f; scene.environmentIntensity = L.candle ? f : 1; };
  return st;
}
