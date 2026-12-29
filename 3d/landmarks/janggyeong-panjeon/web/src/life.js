import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { U, HEAD, P, YH, HY, ZF, BAY, std } from './look.js';
// 살아 움직이는 것: 새, 낙엽·꽃잎·눈. 그리고 바람길
const V = (...a) => new THREE.Vector3(...a), PI2 = Math.PI * 2;
// 카메라 둘레의 상자 안을 끝없이 떨어진다. 판전 안과 처마 밑에는 내리지 않는다
export function flakes(scene, N = 1500) {
  const r = rng(12), g = new THREE.InstancedBufferGeometry(), a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uKind: { value: 2 }, uLit: { value: new THREE.Vector3() }, uC: { value: V() } }, side: THREE.DoubleSide, vertexShader: `attribute vec4 aR; uniform float uT,uKind; uniform vec3 uC; varying vec2 vU; varying float vR; varying vec3 vW;
    void main(){ vU=position.xy; vR=aR.w; float fall=uKind>2.5?1.0:.55; vec3 B=vec3(44.,22.,44.); vec3 p=aR.xyz*B; p.y-=uT*fall*(.6+aR.w*.7); p.x+=uT*.35+sin(uT*.8+aR.w*40.)*.7; p.z+=uT*.12+cos(uT*.7+aR.w*70.)*.6; p=uC+mod(p-uC,B)-B*.5; vW=p; float s=uKind>2.5?.020+.018*aR.x:uKind>1.5?.026+.022*aR.x:.016+.010*aR.x;
      float a=uT*(1.+aR.x*2.)+aR.w*60., b=uT*(1.3+aR.y)+aR.z*50.; vec3 u=vec3(cos(a),sin(b)*.6,sin(a)), v=normalize(cross(u,vec3(sin(b),cos(b),.3))); if(uKind>2.5){ u=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); v=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); }
      float d=distance(p,cameraPosition); s*=smoothstep(2.,5.,d); gl_Position=projectionMatrix*viewMatrix*vec4(p+(u*position.x+v*position.y)*s,1.); }`,
    fragmentShader: HEAD + `uniform float uKind; uniform vec3 uLit; varying vec2 vU; varying float vR; varying vec3 vW; void main(){ float k=uKind>2.5?1.-dot(vU,vU):1.-abs(vU.x)*1.7-vU.y*vU.y; if(k<0.) discard; if(eaves(vW)>.02&&vW.y<9.) discard; vec3 c=uKind>2.5?vec3(.85,.88,.92):uKind>1.5?(vR<.4?vec3(.60,.12,.03):vR<.75?vec3(.66,.36,.05):vec3(.34,.20,.06)):vec3(.85,.62,.66); gl_FragColor=vec4(hazed(c*(uLit+lamps(vW,vec3(0.,1.,0.))),vW),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); return { o, m };
}
export function birds(scene, n = 9) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .34, -.05, .02, -.1, .05, .02, -.1, 0, .03, .12, -.75, .04, -.06, 0, .02, -.12, 0, .03, .12, 0, .02, -.12, .75, .04, -.06, 0, 0, -.05, -.09, 0, -.38, .09, 0, -.38], 3)); g.computeVertexNormals();
  const m = std({ color: 0x15161a, side: THREE.DoubleSide, roughness: .8 }, { snow: false, vpars: 'uniform float uT;' }); m.name = 'Bird'; const old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float fl=sin(uT*9.+instanceMatrix[3].y*3.)*step(-.3,sin(uT*.7+instanceMatrix[3].y)); transformed.y+=abs(position.x)*fl*.75;'); };
  const o = new THREE.InstancedMesh(g, m, n), q = new THREE.Object3D(), r = rng(3), B = Array.from({ length: n }, () => [r() * 1.6, 28 + r() * 26, 20 + r() * 12, r() * 6]); o.frustumCulled = false; scene.add(o);
  return (t, show) => { o.visible = show; if (!show) return; B.forEach(([p, R, h, s], i) => { const a = t * .16 + p, f = u => V(Math.cos(u) * R * 1.7 - 8, h + Math.sin(u * 2.3 + s) * 4, Math.sin(u) * R + 20); q.position.copy(f(a)); q.lookAt(f(a + .05)); q.scale.setScalar(.8); q.updateMatrix(); o.setMatrixAt(i, q.matrix); }); o.instanceMatrix.needsUpdate = true; };
}
// ── 바람길: 앞벽의 큰 아래 창으로 들어와 판가 사이를 돌아 뒷벽의 큰 위 창으로 나간다. 흐름은 설명을 위한 그림이다
export function wind(scene) {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp); const r = rng(8), H = HY;
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec2 aS; varying vec2 vS; varying vec3 vW; varying float vX; void main(){ vS=aS; vX=uv.y; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: HEAD + 'varying vec2 vS; varying vec3 vW; varying float vX; void main(){ if(vW.x>uCut) discard; float k=fract(vS.x*.16-uT*.11*(.8+.4*vS.y)+vS.y*7.3); float a=smoothstep(.0,.75,k)*smoothstep(1.,.93,k); vec3 c=mix(vec3(.20,.62,1.),vec3(1.,.70,.30),smoothstep(.15,.9,vX)); gl_FragColor=vec4(c*(1.25+uLamp*.2),.16+a*.80); }' });
  const path = (kind, k, x) => {                                 // v: 앞(-)에서 뒤(+), z: 바닥에서 높이
    const f = kind ? [.72, 1.65] : [.72, 1.70], b = kind ? [2.6, 3.45] : [2.7, 3.45], a = f[0] + (f[1] - f[0]) * k, e = b[0] + (b[1] - b[0]) * (1 - k * .8), j = () => (r() - .5) * .18; if (k > 1) { const s = k > 1.5 ? 1 : 0; return s ? [[-H - 1.6, 3.0], [-H, 3.1], [-H + 1.2, 3.3], [-1.6, 3.62], [0, 3.72], [1.6, 3.62], [H, 3.2], [H + 1.7, 3.1]] : [[-H - 1.6, 1.0], [-H, 1.1], [-H + 1.3, .85], [-1.55, .55], [0, .30], [1.6, .45], [H - .9, .9], [H, 1.2], [H + 1.6, 1.3]]; }
    return [[-H - 3.0, a * .9], [-H - 1.2, a], [-H, a], [-H + 1.2, a - .1], [-H + 2.4, a + .1 + j()], [-1.55, a + .55 + k * .5], [-.9, a + .95 + j()], [0, a + 1.15], [.9, a + 1.3 + j()], [1.7, (a + 1.3 + e) / 2], [H - 1.0, e - .1], [H, e], [H + 1.3, e - .05 - .1 * k], [H + 3.0, e - .15]];
  };
  const pos = [], uv = [], aS = [], idx = [];
  for (const [kind, y0] of [[0, -YH], [1, YH]]) for (let q = 0; q < 26; q++) {
    const k = q < 20 ? (q % 5 + .5) / 5 : q < 23 ? 1.2 : 1.8, bay = -(1 + q % 4), x = bay * BAY + [-.5, -.1, .15][q % 3] + (r() - .5) * .2, sw = (r() - .5) * .8, pts = path(kind, k, x).map(([v, z], i, l) => P(x + sw * Math.sin(i / l.length * 5), y0 + v, ZF + z)), c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = c.getLength(), n = 70, id = r();
    // 네모난 단면의 가는 관
    for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), s = V(1, 0, 0), u = V().crossVectors(t, s).normalize(), w = .030 * Math.sin(Math.PI * Math.min(1, i / n * 8 + .1) / 2); for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const e = p.clone().addScaledVector(s, a * w).addScaledVector(u, b * w); pos.push(e.x, e.y, e.z); uv.push(0, i / n); aS.push(i / n * L, id); } }
    const o = pos.length / 3 - (n + 1) * 4; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = o + i * 4 + j, b = o + i * 4 + (j + 1) % 4; idx.push(a, b, b + 4, a, b + 4, a + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.renderOrder = 5; grp.add(m); const ghost = new THREE.Mesh(g, mat.clone()); ghost.material.uniforms = U; ghost.material.depthTest = false; ghost.material.fragmentShader = mat.fragmentShader.replace('.16+a*.80', '(.05+a*.34)'); grp.add(ghost); return grp;
}
