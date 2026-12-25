import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setGlow } from './glow.js';
// 자동차의 모양, 재질, 그림자, 불빛. 길을 따라 움직이는 것은 페이지마다 정한다. 단위는 m, 앞은 +x
// type: 0 승용차, 1 승합차, 2 버스, 3 화물차
// ── 칠한 도형. attribute aP = 빛깔(rgb)과 부위 번호 k: 0 차체, 1 유리, 2 타이어·검정, 3 전조등, 4 후미등, 5 화물칸
export const paint = (g, c, k) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, k], i * 4); g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
// 옆모습 pts를 폭 w0(높이 y1 위는 w1)으로 민다
export const slab = (pts, w0, w1, y1 = 1) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }).translate(0, 0, -1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getY(i) > y1 ? w1 : w0)); g.computeVertexNormals(); return g; };
export const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const GL = [.03, .04, .05], BK = [.02, .02, .022], WH = [1, 1, 1], both = f => [-1, 1].forEach(f), tyre = (r, w, seg, x, z) => new THREE.CylinderGeometry(r, r, w, seg).rotateX(Math.PI / 2).translate(x, r, z);
const shell = (u, l) => slab([[-l, .32], [l, .32], [l + .05, .62 + u * .5], [l - .15, .80 + u], [1.0, .98 + u], [-1.7, 1.0 + u], [-l + .05, .95 + u], [-l - .03, .62]], .91, .91), glass = type => type ? [[1.0, 1.26], [.25, 1.72], [-1.75, 1.74], [-2.15, 1.27]] : [[1.0, .97], [.2, 1.43], [-1.0, 1.44], [-1.85, .99]];
const lights = (g, f, b, y, w) => both(s => { g.push(paint(box(f - .06, f + .03, y - .09, y + .09, s * w - .2, s * w + .2), WH, 3)); g.push(paint(box(b - .03, b + .06, y, y + .16, s * w - .2, s * w + .2), [.7, .03, .03], 4)); });
// 멀리서 보는 차. seg: 바퀴의 각수, roof: 버스 지붕의 냉방기
export function car(type, { seg = 14, roof } = {}) {
  const g = [], W = (xs, r, w) => xs.forEach(x => both(s => g.push(paint(tyre(r, .24, seg, x, s * w), BK, 2))));
  if (type < 2) { const u = type ? .28 : 0, l = type ? 2.3 : 2.35; g.push(paint(shell(u, l), WH, 0)); g.push(paint(slab(glass(type), .84, type ? .74 : .68), GL, 1)); g.push(paint(type ? box(-1.7, .2, 1.72, 1.78, -.7, .7) : box(-.95, .15, 1.42, 1.47, -.62, .62), WH, 0)); W([-1.42, 1.42], type ? .36 : .32, .82); lights(g, l + .02, -l, .70 + u * .6, .66); }
  else if (type === 2) { g.push(paint(box(-5.4, 5.4, .45, 3.1, -1.24, 1.24), WH, 0)); g.push(paint(box(-5.0, 5.2, 1.5, 2.6, -1.255, 1.255), GL, 1)); g.push(paint(box(5.35, 5.43, 1.1, 2.8, -1.15, 1.15), GL, 1)); if (roof) g.push(paint(box(-4, 2, 3.1, 3.35, -.9, .9), [.85, .85, .85], 0)); W([-3.4, 3.5], .48, 1.1); lights(g, 5.42, -5.4, .8, .95); }
  else { g.push(paint(box(-3.4, 1.7, .95, 3.2, -1.2, 1.2), [.75, .75, .74], 0)); g.push(paint(slab([[1.9, .5], [3.7, .5], [3.72, 1.3], [3.35, 2.4], [1.9, 2.5]], 1.05, 1.0), WH, 0)); g.push(paint(slab([[3.70, 1.45], [3.42, 2.25], [3.36, 2.25], [3.60, 1.45]], .95, .92), GL, 1)); g.push(paint(box(-3.3, 3.5, .5, .95, -.5, .5), [.03, .03, .03], 2)); W([-2.4, 2.8], .46, 1.0); lights(g, 3.73, -3.4, .75, .85); }
  return mergeGeometries(g);
}
// 가까이서도 보는 차. fine: 거울, 창틀, 둥근 바퀴와 휠까지 만든다. 아니면 바퀴를 상자로 줄인다
export function fineCar(type, fine) {
  const g = [], W = (xs, r, w) => xs.forEach(x => both(s => { g.push(paint(fine ? tyre(r, .24, 14, x, s * w) : box(x - r * .8, x + r * .8, 0, r * 1.5, s * w - .12, s * w + .12), BK, 2)); if (fine) g.push(paint(new THREE.CylinderGeometry(r * .55, r * .55, .26, 8).rotateX(Math.PI / 2).translate(x, r, s * w), [.40, .41, .42], 2)); }));
  if (type < 2) {
    const u = type ? .28 : 0, l = type ? 2.3 : 2.35; g.push(paint(shell(u, l), WH, 0));
    g.push(paint(slab(glass(type), .84, type ? .74 : .68, type ? 1.4 : 1.1), GL, 1)); g.push(paint(type ? box(-1.7, .2, 1.72, 1.78, -.72, .72) : box(-.98, .18, 1.42, 1.47, -.66, .66), WH, 0));
    if (fine) { both(s => { g.push(paint(box(.62, .80, .98 + u, 1.12 + u, s * .98 - .09, s * .98 + .09), WH, 0)); g.push(paint(slab(type ? [[-.62, 1.26], [-.50, 1.26], [-.50, 1.74], [-.62, 1.74]] : [[-.42, .98], [-.30, .98], [-.36, 1.44], [-.48, 1.44]], .85, type ? .75 : .69, type ? 1.4 : 1.1), WH, 0)); }); g.push(paint(box(l - .02, l + .06, .34, .52, -.55, .55), BK, 2)); g.push(paint(box(-l - .05, -l + .02, .55, .68, -.26, .26), [.8, .8, .76], 2)); }
    W([-1.42, 1.42], type ? .36 : .32, .82); lights(g, l + .02, -l, .70 + u * .6, .66);
  } else if (type === 2) { g.push(paint(box(-5.4, 5.4, .45, 3.1, -1.24, 1.24), WH, 0)); g.push(paint(box(-5.0, 5.2, 1.5, 2.6, -1.255, 1.255), GL, 1)); g.push(paint(box(5.35, 5.43, 1.1, 2.8, -1.15, 1.15), GL, 1)); g.push(paint(box(-5.43, -5.35, 1.7, 2.6, -1.0, 1.0), GL, 1)); g.push(paint(box(-3.6, -1.2, 3.1, 3.34, -.9, .9), [.8, .8, .8], 0)); if (fine) { for (let x = -3.4; x < 5; x += 1.7) g.push(paint(box(x - .05, x + .05, 1.45, 2.65, -1.262, 1.262), WH, 0)); } W([-3.4, 3.5], .48, 1.1); lights(g, 5.42, -5.4, .8, .95); }
  else { g.push(paint(box(-3.4, 1.7, .95, 3.2, -1.2, 1.2), [.78, .78, .77], 5)); g.push(paint(slab([[1.9, .5], [3.7, .5], [3.72, 1.3], [3.35, 2.4], [1.9, 2.5]], 1.05, 1.0), WH, 0)); g.push(paint(slab([[3.70, 1.45], [3.42, 2.25], [3.36, 2.25], [3.60, 1.45]], .95, .92), GL, 1)); if (fine) g.push(paint(box(2.2, 3.1, 1.45, 2.1, -1.06, 1.06), GL, 1)); g.push(paint(box(-3.3, 3.5, .5, .95, -.5, .5), BK, 2)); W([-2.4, 2.8], .46, 1.0); lights(g, 3.73, -3.4, .75, .85); }
  return mergeGeometries(g);
}

// ── 재질. patch(shader.js)에 넘길 옵션: PAINTED는 aP를 vP로 넘기고, CAR는 차체를 인스턴스의 빛깔로 칠하고 등을 켠다
export const PAINTED = { vpars: 'attribute vec4 aP; varying vec4 vP;', vert: 'vP=aP;', pars: 'varying vec4 vP;' }, CARGLOSS = { roughness: .32, metalness: .25 };
export const CAR = { ...PAINTED, albedo: 'float k=vP.w; diffuseColor.rgb=(k<.5?diffuseColor.rgb:vec3(1.))*vP.rgb;', emit: 'if(vP.w>2.5) totalEmissiveRadiance+=vP.w<3.5?vec3(1.,.93,.80)*uLamp*4.:vec3(1.,.03,.02)*(.12+uLamp*2.2); else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLamp*.30*(.4+.6*vN0.y*step(0.,vN0.y));' };

// ── 그림자. 그림자 지도는 시각이나 시점이 바뀔 때만 다시 그리므로, 움직이는 차는 여기에 넣지 않는다.
// 대신 차와 같은 행렬을 쓰는 1×1 판을 노면에 깔고 해 쪽으로 광선을 쏘아 계산한다. 이미 그늘인 곳에서는 바퀴 밑 어둠만 남는다
//   at: 정점 셰이더에서 끼워 넣을 자리   lift: 판의 높이   reach: 그림자의 최대 길이   units: 깊이 밀기   ao, dark: 바퀴 밑 어둠과 그림자의 세기
//   near: 이 거리까지만 그린다(안개도 입히지 않는다)   vpars, vert, pars, cut: 노면 밖으로 나간 그림자를 자르는 코드(vP: 차에서 본 자리)
const BOX = [[[-2.35, 2.35, .22, .97, .91], [-1.5, .7, .9, 1.44, .71]], [[-2.32, 2.32, .28, 1.27, .91], [-1.98, .7, 1.2, 1.76, .79]], [[-5.4, 5.4, .40, 3.1, 1.24]], [[-3.4, 1.7, .70, 3.2, 1.2], [1.8, 3.7, .45, 2.45, 1.03]]], f1 = v => v.toFixed(3);
export const uSunK = { value: 0 };      // 햇빛의 세기. 0이면 바퀴 밑 어둠만 그린다
export function carShadow(patch, t, { at = '#include <begin_vertex>', lift = '', reach = '30.', units = -16, ao = '.62', dark = '', near, vpars = '', vert = '', pars = vpars.replace(/attribute[^;]*;/g, ''), cut = '', opt } = {}) {
  const B = BOX[t], hl = Math.max(...B.map(b => Math.max(-b[0], b[1]))), hw = B[0][4], H = Math.max(...B.map(b => b[3])), m = patch(new THREE.ShadowMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: units }), { ...opt, vpars: `${vpars} uniform vec3 uSun; varying vec3 vL,vP; //${t}\n` }), was = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    was(s, r); s.uniforms.uSunK = uSunK;
    s.vertexShader = s.vertexShader.replace(at, `${at}
      vL=normalize(uSun*mat3(instanceMatrix)); ${vert} { vec2 o=vL.y>.01?-vL.xz/vL.y*${f1(H)}:vec2(0.); o*=min(1.,${reach}/max(length(o),.01)); vec2 h=vec2(${f1(hl)},${f1(hw)}), a=min(-h,o-h)-.7, b=max(h,o+h)+.7; transformed.xz=mix(a,b,position.xz+.5); ${lift} vP=transformed; }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uSunK; varying vec3 vL,vP; ${pars}
      float hit(vec3 a, vec3 b){ vec3 q=1./(vL+vec3(1e-5)), u=(a-vP)*q, v=(b-vP)*q, n=min(u,v), f=max(u,v); float t0=max(max(n.x,n.y),max(n.z,0.)), t1=min(min(f.x,f.y),f.z); float h=smoothstep(0.,.22+t0*.05,t1-t0); return h>=0.?h:0.; }
      void main() { ${cut}`).replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `float s=0.; if(uSunK>.001){ ${B.map(b => `s=max(s,hit(vec3(${f1(b[0])},${f1(b[2])},${f1(-b[4])}),vec3(${f1(b[1])},${f1(b[3])},${f1(b[4])})));`).join(' ')} s*=getShadowMask()*uSunK; }
      vec2 d=abs(vP.xz)-vec2(${f1(hl)},${f1(hw)}); float ao=${ao}*smoothstep(.45,-.55,length(max(d,0.))+min(max(d.x,d.y),0.)); gl_FragColor=vec4(0.,0.,0.,(1.-(1.-s${dark})*(1.-ao))${near ? `*smoothstep(${f1(near)},${f1(near * .7)},distance(vW,cameraPosition))` : ''});`);
    if (near) s.fragmentShader = s.fragmentShader.replace('gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);', '');
  }; return m;
}
// 전조등이 노면을 비추는 빛. shadowPlate에 입힌다. k: 세기, near: 이 거리까지만 그린다
export const carBeam = (std, { k = '.17', units = -16, near, opt }) => std({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: units }, { ...opt, vpars: 'varying vec2 vB;', vert: 'vB=uv;', pars: 'varying vec2 vB;', albedo: 'diffuseColor=vec4(0.,0.,0.,1.);', emit: `float x=vB.x*15., w=abs(vB.y-.5)*5.6, sp=.9+x*.14; totalEmissiveRadiance+=vec3(1.,.92,.78)*uLamp*${k}*smoothstep(.2,2.4,x)*exp(-x*.21)*exp(-w*w/(sp*sp))*smoothstep(${f1(near)},${f1(near * .6)},distance(vW,cameraPosition));` });
export const shadowPlate = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// i번째 차의 전조등 둘과 후미등 둘. (x, y)는 지도의 자리, z는 높이, h는 방향, head와 tail은 [빛깔, 반지름]
export function carLights(g, i, type, x, y, z, h, head = [[1.5, 1.35, 1.1], .55], tail = [[1.3, .04, .02], .38]) {
  const f = [2.4, 2.4, 5.5, 3.8][type], hx = Math.cos(h), hy = Math.sin(h); for (let k = 0; k < 4; k++) { const e = k < 2 ? f : -f, l = k % 2 ? .66 : -.66, [c, R] = k < 2 ? head : tail; setGlow(g, i * 4 + k, x + hx * e - hy * l, z, -(y + hy * e + hx * l), ...c, 0, R); }
}
