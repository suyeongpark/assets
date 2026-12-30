import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { D, P, height, way } from './data.js';
import { U, HEAD, std } from './look.js';
import { floor } from './site.js';
import { rowsIn } from './tea.js';
import { People, crowd } from '../../../../shared/people.js';
import { giveWay } from '../../../../shared/character/index.js';
// 탐방객, 찻잎 따는 사람, 새, 꽃잎과 눈, 길의 등불, 빛축제
const CP = [[.55, .30, .36], [.70, .66, .58], [.28, .34, .50], [.60, .45, .20]];
// 둘레의 이랑: .5m마다 [x, y, 다리가 닿지 않을 거리, 줄의 방향]. inBush: 그 자리에 서면 이랑에 얼마나 들어가는지
const bush = (() => { let G; const key = (x, y) => Math.floor(x / 4) * 4096 + Math.floor(y / 4); return (x, y) => {
  if (!G) { G = new Map(); for (const f of rowsIn()) for (let t = 0, o; (o = f(t)); t += .5) { const q = key(o.x, o.y); (G.get(q) ?? G.set(q, []).get(q)).push([o.x, o.y, .76 * o.w + .22, o.dx, o.dy]); } }
  const S = []; for (let m = -1; m < 2; m++) for (let k = -1; k < 2; k++) S.push(...G.get(key(x + m * 4, y + k * 4)) ?? []); return S;
}; })(), inBush = (S, x, y) => { let d = 0; for (const [u, v, w] of S) d = Math.max(d, w - Math.hypot(x - u, y - v)); return d; };
// 새가 내려앉기에 좁은 고랑이면 true: 이랑의 옆면까지 50cm가 안 되는 땅. 이랑 위나 넓은 길은 괜찮다
export const tight = (x, z, y) => y < height(x, -z) + .2 && bush(x, -z).some(([u, v, w]) => w - Math.hypot(x - u, -z - v) > -.28);
// 찻잎 따는 사람의 자리: 이랑 사이가 좁아 묻히는 사람은 가까운 고랑의 넓은 데로 옮기고, 그곳 이랑과 나란히 선다. 좌우로 .5m씩 오간다
function furrow(list) {
  const c = Math.cos, s = Math.sin, deep = (x, y, a) => { const S = bush(x, y); return Math.max(inBush(S, x, y), inBush(S, x + c(a) * .5, y + s(a) * .5), inBush(S, x - c(a) * .5, y - s(a) * .5)); }, out = list.map(p => [...p]);
  out.forEach((p, i) => { const [x, y, a] = p; if (deep(x, y, a) < .13) return; let b = 1e9; for (let e = -10; e <= 10; e++) for (let o = -2.4; o <= 2.4; o += .15) {
    const u = x + c(a) * e - s(a) * o, v = y + s(a) * e + c(a) * o; if (Math.abs(e) + Math.abs(o) * .5 > b || out.some((q, j) => j !== i && Math.hypot(q[0] - u, q[1] - v) < 1.5)) continue;
    const S = bush(u, v), n = S.reduce((m, q) => Math.hypot(q[0] - u, q[1] - v) < Math.hypot(m[0] - u, m[1] - v) ? q : m, S[0] ?? [0, 0, 0, c(a), s(a)]); let g = Math.atan2(n[4], n[3]); if (c(g - a) < 0) g += Math.PI; const k = Math.abs(e) + Math.abs(o) * .5 + 60 * Math.max(0, deep(u, v, g) - .08); if (k < b) { b = k; p[0] = u; p[1] = v; p[2] = g; } } });
  return out;
}
// 차나무 이랑의 끝이 길 위로 나온 데가 있다. 길을 따라 원하는 만큼(want, 앞을 보고 오른쪽이 +) 비켜 걷되 이랑에 다리가 닿지 않는 줄을 구한다. e: 비켜설 수 있는 끝
const lanes = (path, e) => {
  const n = Math.round(e / .1) * 2 + 1, O = Array.from({ length: n }, (_, j) => (j - (n - 1) / 2) * .1), deep = path.map((p, i) => {   // 자리마다 이랑에 얼마나 들어가 있는지
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, S = bush(p[0], -p[2]);
    return O.map(o => inBush(S, p[0] - (b[2] - a[2]) / l * o, -p[2] - (b[0] - a[0]) / l * o));
  });
  const M = {}; return w => M[w.toFixed(1)] ??= (want => { let c = O.map(() => 0); const from = deep.map(D => { const f = [], q = D.map((d, j) => { let b = 1e9; for (let k = Math.max(0, j - 3); k <= Math.min(n - 1, j + 3); k++) { const v = c[k] + (j - k) ** 2 * .02; if (v < b) { b = v; f[j] = k; } } return b + d * 40 + Math.abs(O[j] - want) * .1; }); c = q; return f; }); let j = c.indexOf(Math.min(...c)); const out = []; for (let i = path.length - 1; i >= 0; i--) { out[i] = O[j]; j = from[i][j]; } return out; })(+w.toFixed(1));
};
export function folk(scene, kits) {
  // 탐방객: 길 [이름, 묶음 수]. 매표소와 전망대에 닿는 길 끝은 조금 잘라 낸다. 오른쪽으로 걷고, 열에 넷은 둘이 함께다. 길이 넓으면 나란히, 좁으면 앞뒤로 간다
  const r = rng(17), L = [], step = new Set(), kind = (() => { const k = crowd(200, { man: 4, woman: 4, dress: 1.2, child: 1, hiker: 2 }, 6); let i = 0; return alone => { const v = k[i++].kind; return alone && v === 'child' ? 'woman' : v; }; })();
  for (const [w, n] of [['cedar', 13], ['stair', 11], ['mid', 12], ['east', 9], ['rim', 7], ['low', 6], ['plaza', 7], ['zig', 4], ['north', 3], ['south', 3]]) {
    const c = way(w), len = c.getLength(), W = D.ways[w].w, path = c.getSpacedPoints(Math.ceil(len / .75)).slice({ cedar: 14, zig: 6 }[w] ?? 0).map(p => [p.x, 0, p.z]); if (w === 'stair' || w === 'zig') for (const p of c.getSpacedPoints(Math.ceil(len * 2))) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) step.add(Math.round(p.x + i) + ',' + Math.round(p.z + j));
    const e = W / 2 - .22, lane = lanes(path, e), edge = [lane(-e), lane(e)], put = q => { q.lane = [lane(-q.off0), lane(q.off0)]; q.near = 0; L.push(q); return q; }; for (let i = 0; i < n; i++) { const two = r() < .4, wide = W > 2.1, speed = (r() < .5 ? -1 : 1) * (.75 + .35 * r()), q = put({ kind: kind(true), path, speed, s: r() * len, off0: two && wide ? .28 : W * (.12 + .18 * r()), edge, off: 0 }); if (two) put({ ...q, kind: kind(false), mate: q, off0: wide ? q.off0 + .62 : q.off0, lag: 0 }); }
  }
  const still = (act, x, y, a, z) => L.push({ kind: kind(true), act, at: [x, z ?? floor(x, y), -y], face: a + Math.PI / 2 }), S = D.spot, on = (n, u, v, a, act) => { const [x, y, z, q] = S[n]; still(act, x + u * Math.cos(q) - v * Math.sin(q), y + u * Math.sin(q) + v * Math.cos(q), q + a, z); };
  on('DeckCenter', -4.2, 1.9, .3, 'photo'); on('DeckCenter', -3.2, 1.6, -.2, 'stand'); on('DeckCenter', 4.2, 1.8, -.6, 'stand'); on('DeckSea', -2.7, .9, .3, 'stand'); on('DeckTea', -2.0, .6, .2, 'photo'); still('stand', -86, -110, 2.2); still('photo', -87.4, -108.6, .4); still('stand', -72, -112, 1.); still('stand', 143, -127.5, 2.9); still('stand', 138.4, -128.6, -.4);
  const G = new People(scene, std, L, { ground: (x, z) => floor(x, -z) + (step.has(Math.round(x) + ',' + Math.round(z)) ? .10 : 0), near: 24, far: 700, cast: false, seed: 9 }); G.root.traverse(m => { m.renderOrder = 45; });
  // 찻잎 따는 사람: 허리를 굽히고 두 손을 번갈아 놀리는 동작과 삿갓, 바구니가 공용 모듈에 없어 모델의 것을 쓴다
  const o = new THREE.Object3D(), col = new THREE.Color(), MOVE = { vpars: 'attribute float aM;', pre: '{ float y=position.y, sd=sign(position.x), b=sin(uT*2.6+aM); if(y>.95) transformed.x+=b*.012*(y-.95); if(position.z<-.18&&y>.7) transformed.y+=sin(uT*5.2+aM+sd*1.4)*.045; }' }, mp = std({ vertexColors: true, roughness: .8 }, MOVE), mc = std({ vertexColors: true, roughness: .92 }, MOVE);
  const spots = furrow(D.pick), picks = ['PickA', 'PickB'].map((n, k) => { const list = spots.filter((_, i) => i % 2 === k).map(([x, y, a]) => ({ x, y, a, ph: r() * 6, k: .94 + .1 * r() })), at = new THREE.InstancedBufferAttribute(new Float32Array(list.map(p => p.ph)), 1), ms = kits[n].map(([g, m]) => { const q = g.clone(); q.setAttribute('aM', at); const I = new THREE.InstancedMesh(q, m === 'Cloth' ? mc : mp, list.length); I.frustumCulled = false; I.castShadow = I.receiveShadow = true; I.renderOrder = 45; if (m === 'Cloth') list.forEach((_, i) => I.setColorAt(i, col.setRGB(...CP[r() * 4 | 0]))); scene.add(I); return I; }); for (const I of ms.slice(1)) I.instanceMatrix = ms[0].instanceMatrix; return [list, ms]; });
  // 밤에는 돌아가고, 따는 사람은 해가 있는 동안만 일한다. far: 카메라에 이만큼 가까운 사람은 숨긴다. walk: 카메라가 길을 걷는 동안에는 숨기지 않고 길가로 비켜선다
  // bird: 새가 되어 날 때 새의 자리. 길을 막으면 걷던 사람이 멈춰 선다
  const act = Object.assign((dt, T, share, picking, cold, cam, far, walk, bird) => {
    giveWay(L, bird); act.busy = picking; G.share = share; G.keep = walk ? 1.2 : far; const soft = k => 1 - Math.exp(-dt * k);
    for (const q of L) { if (!q.path) continue; q.hide = cold && q.kind === 'dress'; const near = walk && Math.hypot(q.at[0] - cam.x, q.at[2] - cam.z) < 16; q.near += (near - q.near) * soft(1.5); const g = q.dir > 0 ? 1 : 0, out = (l, m = 0) => { const n = l.length - 1, u = Math.min(n, Math.max(0, q.s / q.long * n + m)), i = Math.min(n - 1, u | 0); return (l[i] + (l[i + 1] - l[i]) * (u - i)) * q.dir; }; q.off = out(q.lane[g]) * (1 - q.near) + out(q.edge[g]) * q.near;
      if (q.mate) { const thin = near || Math.min(Math.abs(out(q.lane[g]) - out(q.mate.lane[g])), Math.abs(out(q.lane[g], q.dir * 4) - out(q.mate.lane[g], q.dir * 4))) < .5; q.lag += ((thin ? .95 : 0) - q.lag) * soft(1.2); q.dir = q.mate.dir; q.s = Math.min(q.long, Math.max(0, q.mate.s - q.dir * q.lag)); } } G.update(dt, cam);
    for (const [list, ms] of picks) { list.forEach((p, i) => { const e = Math.sin(T * .05 + p.ph) * .5, x = p.x + Math.cos(p.a) * e, y = p.y + Math.sin(p.a) * e; o.position.set(x, height(x, y), -y); o.rotation.y = p.a; o.scale.setScalar(picking && o.position.distanceTo(cam) >= far ? p.k : 0); o.updateMatrix(); ms[0].setMatrixAt(i, o.matrix); }); ms[0].instanceMatrix.needsUpdate = true; }
  }, { G, spots, busy: false, pickers: () => { const T = U.uT.value; return picks.flatMap(([l]) => l).map(p => { const e = Math.sin(T * .05 + p.ph) * .5, x = p.x + Math.cos(p.a) * e, y = p.y + Math.sin(p.a) * e; return [x, height(x, y), -y]; }); } }); return act;
}
// 카메라 둘레의 상자 안을 끝없이 떨어진다: 벚꽃잎, 낙엽, 눈 (장경판전의 life.js에서 가져와 고침)
export function flakes(scene, N = 2200) {
  const r = rng(12), g = new THREE.InstancedBufferGeometry(), a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uKind: { value: 2 }, uLit: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() } }, side: THREE.DoubleSide, vertexShader: `attribute vec4 aR; uniform float uT,uKind; uniform vec3 uC; varying vec2 vU; varying float vR; varying vec3 vW;
    void main(){ vU=position.xy; vR=aR.w; float fall=uKind>2.5?1.0:.55; vec3 B=vec3(44.,22.,44.), p=aR.xyz*B; p.y-=uT*fall*(.6+aR.w*.7); p.x+=uT*.35+sin(uT*.8+aR.w*40.)*.7; p.z+=uT*.12+cos(uT*.7+aR.w*70.)*.6; p=uC+mod(p-uC,B)-B*.5; vW=p; float s=uKind>2.5?.016+.016*aR.x:uKind>1.5?.024+.020*aR.x:.014+.009*aR.x;
      float a=uT*(1.+aR.x*2.)+aR.w*60., b=uT*(1.3+aR.y)+aR.z*50.; vec3 u=vec3(cos(a),sin(b)*.6,sin(a)), v=normalize(cross(u,vec3(sin(b),cos(b),.3))); if(uKind>2.5){ u=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); v=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); }
      float d=distance(p,cameraPosition); s*=smoothstep(2.,5.,d); gl_Position=projectionMatrix*viewMatrix*vec4(p+(u*position.x+v*position.y)*s,1.); }`,
    fragmentShader: HEAD + `uniform float uKind; uniform vec3 uLit; varying vec2 vU; varying float vR; varying vec3 vW; void main(){ float k=uKind>2.5?1.-dot(vU,vU):1.-abs(vU.x)*1.7-vU.y*vU.y; if(k<0.) discard; vec3 c=uKind>2.5?vec3(.85,.88,.92):uKind>1.5?(vR<.4?vec3(.60,.12,.03):vR<.75?vec3(.66,.36,.05):vec3(.34,.20,.06)):vec3(.88,.66,.70); gl_FragColor=vec4(hazed(c*uLit,vW),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2001; scene.add(o); return { o, m };
}
export function birds(scene, n = 11) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .34, -.05, .02, -.1, .05, .02, -.1, 0, .03, .12, -.75, .04, -.06, 0, .02, -.12, 0, .03, .12, 0, .02, -.12, .75, .04, -.06, 0, 0, -.05, -.09, 0, -.38, .09, 0, -.38], 3)); g.computeVertexNormals(); const m = std({ color: 0x15161a, side: THREE.DoubleSide, roughness: .8 }, { pre: 'float fl=sin(uT*9.+instanceMatrix[3].y*3.)*step(-.3,sin(uT*.7+instanceMatrix[3].y)); transformed.y+=abs(position.x)*fl*.75;' });
  const o = new THREE.InstancedMesh(g, m, n), q = new THREE.Object3D(), r = rng(3), B = Array.from({ length: n }, () => [r() * 1.6, 60 + r() * 60, 52 + r() * 26, r() * 6]); o.frustumCulled = false; scene.add(o);
  return (t, show) => { o.visible = show; if (!show) return; B.forEach(([p, R, h, s], i) => { const a = t * .09 + p, f = u => new THREE.Vector3(Math.cos(u) * R * 1.6 - 120, h + 26 + Math.sin(u * 2.3 + s) * 6, Math.sin(u) * R - 10); q.position.copy(f(a)); q.lookAt(f(a + .05)); q.updateMatrix(); o.setMatrixAt(i, q.matrix); }); o.instanceMatrix.needsUpdate = true; };
}
// 길의 등불이 바닥에 놓는 빛과 등의 둥근 빛. 한 장씩 겹쳐 그린다
export function lamps(scene) {
  const L = D.lamps, g = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 vU; void main(){ vU=position.xz; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uLamp; varying vec2 vU; void main(){ float d=length(vU); gl_FragColor=vec4(vec3(1.,.56,.22)*(.30/(1.+d*d*9.)-.03)*uLamp*smoothstep(1.,.6,d),1.); }' }), o = new THREE.InstancedMesh(g, m, L.length), q = new THREE.Object3D(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  L.forEach(([x, y], i) => { const e = 1.2; n.set(-(height(x + e, y) - height(x - e, y)) / (2 * e), 1, (height(x, y + e) - height(x, y - e)) / (2 * e)).normalize(); q.position.copy(P(x, y, height(x, y) + .10)); q.quaternion.setFromUnitVectors(up, n); q.scale.setScalar(4.2); q.updateMatrix(); o.setMatrixAt(i, q.matrix); }); o.frustumCulled = false; o.renderOrder = 1500; scene.add(o); return () => { o.visible = U.uLamp.value > .01; };
}
// 삼나무 사이로 비껴드는 빛줄기. 그림자의 틈(gap)과 같은 자리에만 놓는다
export function shafts(scene, n = 260) {
  const r = rng(31), c = way('cedar'), a = new Float32Array(n * 4), g = new THREE.InstancedBufferGeometry(); for (let i = 0; i < n; i++) { const p = c.getPointAt(r()), x = p.x + (r() - .5) * 26, y = -p.z + (r() - .5) * 26; a.set([x, height(x, y), -y, r()], i * 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const S = { value: 0 };
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uS: S }, vertexShader: HEAD + 'attribute vec4 aP; uniform float uS; varying vec3 vP; varying float vA; void main(){ vec3 p=aP.xyz+uSun*(position.y*(13.+9.*aP.w)-.5), v=cameraPosition-p, s=normalize(cross(uSun,v)); float d=length(aP.xyz+uSun*6.-cameraPosition); p+=s*position.x*(.22+.5*fract(aP.w*7.)); vP=vec3(position.xy,aP.w); vA=uS*gap(aP.xyz)*smoothstep(4.,11.,d)*smoothstep(95.,55.,d); gl_Position=vA<.002?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: HEAD + 'varying vec3 vP; varying float vA; void main(){ float k=1.-vP.x*vP.x, n=texture2D(uN,vec2(vP.x*.10+vP.z*9.,vP.y*.22-uT*.006)).r; gl_FragColor=vec4(uSunC*k*k*smoothstep(0.,.12,vP.y)*smoothstep(1.,.45,vP.y)*(.35+1.1*n)*vA,1.); }' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1700; scene.add(o); return v => { S.value = v; o.visible = v > .001; };
}
// 빛축제: 이랑을 따라 두 뼘 남짓마다 전구를 단다. 멀리서 깜박이지 않게, 한 화소보다 작아지면 크기 대신 밝기를 줄인다
export function festival(scene) {
  const p = [], r = rng(9); for (const f of rowsIn()) { for (let t = r() * 1.8; ; t += 1.9) { const o = f(t); if (!o) break; if (o.x < -305 || o.x > 76 || o.y < -152 || o.y > 136) continue; p.push(o.x + (r() - .5) * .5, height(o.x, o.y) + .86 * o.h, -(o.y + (r() - .5) * .5), r()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Float32Array(p), 4), 3, 0)); g.setAttribute('aR', new THREE.InterleavedBufferAttribute(g.attributes.position.data, 1, 3)); const S = { value: 1 };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uS: S }, vertexShader: HEAD + 'attribute float aR; uniform float uS; varying vec3 vC; void main(){ vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; float d=-v.z, s=.20/(d*uPx), q=clamp(s,2.6*uS,46.*uS); gl_PointSize=q; float tw=.72+.28*sin(uT*(1.5+aR*3.)+aR*60.); vec2 w=vec2(position.x,-position.z); vC=fest(w)*festAt(w)*tw*min(1.,pow(s/q,1.15)*1.6+.16)*2.0; if(max(vC.r,vC.b)<.004) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.0,r); gl_FragColor=vec4(vC*(k*k*.7+smoothstep(.45,.1,r)),1.); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 1600; scene.add(o); return ratio => { S.value = ratio; o.visible = U.uFest.value > .004; };
}
