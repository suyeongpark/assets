import * as THREE from 'three';
import raw from './burner.bin.gz?b64';
import { bytes, gunzip } from '../../../../shared/stage.js';
import { metal, cutDepth, bandTex, U, CUT } from './metal.js';
import { sortCells, thin, culler } from './cull.js';
import { noiseTex } from '../../../../shared/noise.js';
// sculpt.py가 묶은 네 부분(봉황, 뚜껑, 몸체, 용)을 푼다. 숫자는 앞 값과의 차이를 자리수마다 나누어 담았다
export async function makeBurner() {
  U.uBand.value = bandTex(); const buf = new Uint8Array(await gunzip(bytes(raw))), n0 = new DataView(buf.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + n0))), group = new THREE.Group(), parts = {}; group.scale.setScalar(.001);
  H.parts.forEach((h, pi) => {
    const b = buf.subarray(4 + n0 + h.at, 4 + n0 + h.at + h.len), n = h.nv; let k = 0;
    const rd = by => { const o = new Int32Array(n), mask = by === 1 ? 255 : 65535; let v = 0; if (by === 1) for (let i = 0; i < n; i++) { const z = b[k + i]; v = v + (z & 1 ? -(z >> 1) - 1 : z >> 1) & mask; o[i] = v; } else for (let i = 0; i < n; i++) { const z = b[k + i] | b[k + n + i] << 8; v = v + (z & 1 ? -(z >> 1) - 1 : z >> 1) & mask; o[i] = v; } k += by * n; return o; };
    const q = [rd(2), rd(2), rd(2)], ox = rd(2), oy = rd(2), ao = rd(1), c1 = rd(1), c2 = rd(1), eu = h.eng ? rd(2) : null, ev = h.eng ? rd(2) : null, ext = h.hi.map((v, i) => v - h.lo[i]), S = Math.max(...ext);
    const pos = new Uint16Array(n * 4), nor = new Int16Array(n * 4), as = new Uint8Array(n * 4), e = h.eng ? new Float32Array(n * 2) : null;
    for (let i = 0; i < n; i++) {
      const i4 = i * 4; for (let j = 0; j < 3; j++) pos[i4 + j] = q[j][i] * ext[j] / S + .5; let x = ox[i] / 2047.5 - 1, y = oy[i] / 2047.5 - 1; const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0); x -= Math.sign(x) * t; y -= Math.sign(y) * t; const l = 32767 / Math.hypot(x, y, z); nor[i4] = x * l; nor[i4 + 1] = y * l; nor[i4 + 2] = z * l;
      as[i4] = ao[i]; as[i4 + 1] = c1[i]; as[i4 + 2] = c2[i]; if (e) { e[i * 2] = (eu[i] << 16 >> 16) / 32; e[i * 2 + 1] = ev[i] ? (ev[i] - 1) / 512 : -9; }
    }
    const m = h.nt * 3, idx = new Uint32Array(m); let high = 0; for (let i = 0; i < m; i++) { const c = b[k + i] | b[k + m + i] << 8 | b[k + 2 * m + i] << 16; idx[i] = high - c; if (!c) high++; }
    h.items.forEach((it, id) => { it.part = h.name; it.id = id; it.key = pi * 256 + id; it.c = new THREE.Vector3(...it.c).multiplyScalar(.001); it.r *= .001; const ride = { 코끼리: .53, '말 탄 활': .50, '말 탄 무사': .50 }[it.name]; let y0 = 1e9, y1 = -1e9, ys = 1e9; if (ride) { for (let i = it.i; i < it.i + it.n; i++) { const y = pos[idx[i] * 4 + 1]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } ys = y0 + (y1 - y0) * ride; }   // 탄 사람의 옷에는 털을 새기지 않는다
      for (let i = it.i; i < it.i + it.n; i++) { as[idx[i] * 4 + 3] = id; if (e && it.group) e[idx[i] * 2] = pos[idx[i] * 4 + 1] > ys ? 20 : ({ 짐승: 1, 사람: 2, 새: 3, 산: 4, 물: 5 }[it.group] || 6) * 10; } });
    const P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = pos[(i / 3 | 0) * 4 + i % 3] / 65535 * S + h.lo[i % 3]; const cells = sortCells(P, idx, h.items, h.y), far = thin(P, nor, as, idx, cells);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(as, 4, true)); if (e) g.setAttribute('aE', new THREE.BufferAttribute(e, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(...ext.map(v => v / S))); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mk = cut => { const t = metal(h.name, { cut }); t.userData.own.uLo.value.set(...h.lo); t.userData.own.uSc.value = S; t.userData.own.uPart.value = pi; return t; }, mesh = new THREE.Mesh(g, mk(false)); mesh.scale.setScalar(S); mesh.position.set(h.lo[0], h.y + h.lo[1], h.lo[2]); mesh.castShadow = mesh.receiveShadow = true; mesh.name = h.name;
    const o = new THREE.Group(); o.add(mesh); group.add(o); parts[h.name] = { o, mesh, h, S, lo: h.lo, whole: mesh.material, cut: mk(true), depth: cutDepth(), pos, idx, items: h.items, cull: culler(mesh, cells, o, far) };
  });

  // 재와 숯, 향. 자르면 함께 잘린다
  const coal = new THREE.Group(); parts.bowl.o.add(coal); const sec = (m, body, rough) => { m.side = THREE.DoubleSide; m.onBeforeCompile = s => { Object.assign(s.uniforms, { uN: { value: noiseTex }, uT: U.uT, uHeat: U.uHeat, uCut: U.uCut, uCutY: U.uCutY, uOn: ashOn }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vP;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz; vP=transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vP; uniform sampler2D uN; uniform float uT,uHeat,uOn;' + CUT.pars).replace('#include <clipping_planes_fragment>', 'if(uOn>.5){ ' + CUT.discard + ' } bool capf=!gl_FrontFacing;').replace('#include <color_fragment>', 'vec3 P=vP; ' + body).replace('#include <normal_fragment_maps>', 'if(capf) normal=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz);'); }; m.customProgramCacheKey = () => body; return m; };
  const ash = sec(new THREE.MeshStandardMaterial({ roughness: 1 }), 'float n=texture2D(uN,P.xz*.013).r, f=texture2D(uN,P.xz*.11+P.y*.07).g, h=texture2D(uN,P.xz*.5+P.y*.3).b; diffuseColor.rgb=mix(vec3(.30,.285,.265),vec3(.56,.54,.51),f*.6+h*.4)*(.75+.5*n); if(capf) diffuseColor.rgb*=vec3(.62,.56,.49); diffuseColor.rgb*=1.-.6*smoothstep(26.,8.,length(P.xz));');
  const yA = 337 - 34, pr = [[0, -58]]; for (const [r, y] of [[10, -57.6], [24, -55], [40, -49.6], [55, -41], [68, -28], [78, -13], [82.5, 0], [70, 2.2], [48, 3.6], [30, 5.0], [16, 3.2], [0, 2.6]]) pr.push([r, y]);
  const ashG = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(...p)), 72), ap = ashG.attributes.position; for (let i = 0; i < ap.count; i++) if (ap.getY(i) > 1) { const x = ap.getX(i), z = ap.getZ(i); ap.setY(i, ap.getY(i) + Math.sin(x * .13 + 1) * Math.cos(z * .16) * 1.1 + Math.sin(x * .31 + z * .27) * .5); } ashG.computeVertexNormals(); { const s = new THREE.Mesh(ashG, ash); s.position.y = yA; s.castShadow = s.receiveShadow = true; coal.add(s); }
  const ember = sec(new THREE.MeshStandardMaterial({ roughness: .95 }), 'float n=texture2D(uN,(P.xz+P.y*.7)*.045).r, f=texture2D(uN,(P.xy+P.z*.6)*.16).g, b=.75+.25*sin(uT*1.7+P.x*.4+n*9.); float hot=smoothstep(.40,.66,n*.6+f*.4+.08*b)*uHeat; diffuseColor.rgb=mix(vec3(.030,.028,.027),vec3(.42,.40,.38),smoothstep(.52,.7,f)*.8); totalEmissiveRadiance+=vec3(1.,.20,.025)*hot*(2.8*b)+vec3(1.,.5,.12)*pow(hot,4.)*2.;');
  const R = [[0, 0, 7.5, .3], [11, 5, 6.5, 1.2], [-9, 7, 7, 2.2], [3, -11, 6.5, .8], [-10, -6, 6, 2.9], [13, -5, 5.5, 1.9], [1, 12, 5.5, 3.4]]; for (const [x, z, r, a] of R) { const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + .10 * Math.sin(v[0] * 1.1 + a * 5) * Math.cos(v[2] * .9 + a) + .06 * Math.sin(v[1] * 2 + a); p.setXYZ(i, v[0] * k, v[1] * k * .62, v[2] * k * .85); } g.computeVertexNormals(); g.rotateY(a); const e = new THREE.Mesh(g, ember); e.position.set(x, yA + 5.4, z); e.castShadow = true; coal.add(e); }
  const inc = sec(new THREE.MeshStandardMaterial({ roughness: .8 }), 'float n=texture2D(uN,P.xy*.12+P.z*.08).r; diffuseColor.rgb=mix(vec3(.10,.045,.020),vec3(.30,.16,.07),n);'); for (const [x, z, r, h] of [[2, 3, 2.6, 13.4], [-4, 1, 2.1, 12.2], [5, -3, 1.9, 11.6], [-1, -4, 1.7, 11.4]]) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), inc); m.position.set(x, yA + h - 2, z); m.rotation.set(r, h, x); m.castShadow = true; coal.add(m); }

  // ── 겉을 어림한 통: 높이와 각도마다 가장 먼 반지름. 카메라가 안으로 들어가지 않게 할 때 쓴다
  const NY = 96, NA = 48, TOP = 640, bins = {}; for (const k in parts) { const p = parts[k], B = bins[k] = new Float32Array(NY * NA); for (let i = 0; i < p.h.nv; i += 3) { const x = p.pos[i * 4] / 65535 * p.S + p.lo[0], y = p.pos[i * 4 + 1] / 65535 * p.S + p.lo[1] + p.h.y, z = p.pos[i * 4 + 2] / 65535 * p.S + p.lo[2], j = Math.min(NY - 1, Math.max(0, y / TOP * NY | 0)), a = (Math.atan2(x, z) / Math.PI * .5 + 1) % 1 * NA | 0; B[j * NA + a] = Math.max(B[j * NA + a], Math.hypot(x, z)); } }
  const reach = (k, y, a) => { const j = Math.floor(y / TOP * NY); let m = 0; for (let v = -1; v <= 1; v++) if (j + v >= 0 && j + v < NY) for (let w = -2; w <= 2; w++) m = Math.max(m, bins[k][(j + v) * NA + (a + w + NA) % NA]); return m; };
  const inside = (p, gap = .012) => { const r = Math.hypot(p.x, p.z) * 1000, a = (Math.atan2(p.x, p.z) / Math.PI * .5 + 1) % 1 * NA | 0; if (r > 200) return false; for (const k in parts) { const y = p.y * 1000 - parts[k].o.position.y; if (y < -20 || y > TOP + 10) continue; if (U.uCut.value < .11 && k !== 'dragon' && p.x > U.uCut.value + gap) continue; const m = reach(k, y, a); if (m > 0 && r < m + gap * 1000) return true; } return false; };

  // ── 가리킨 인물 찾기: 가까운 무리의 삼각형만 살핀다
  const ray = new THREE.Raycaster(), A = new THREE.Vector3(), B = A.clone(), C = A.clone(), X = A.clone(), sp = new THREE.Sphere(), lr = new THREE.Ray();
  function pick(ndc, camera) {
    ray.setFromCamera(ndc, camera); let best = null, bd = 1e9; for (const k in parts) { const p = parts[k]; p.mesh.updateWorldMatrix(true, false); lr.copy(ray.ray).applyMatrix4(p.mesh.matrixWorld.clone().invert()); const at = (v, i) => v.set(p.pos[i * 4], p.pos[i * 4 + 1], p.pos[i * 4 + 2]).divideScalar(65535);
      for (const it of p.items) { sp.center.copy(it.c); sp.center.y += p.o.position.y * .001; sp.radius = it.r; if (!ray.ray.intersectsSphere(sp)) continue; const step = it.n > 2e5 ? 3 : 3; for (let i = it.i; i < it.i + it.n; i += step) { if (!lr.intersectTriangle(at(A, p.idx[i]), at(B, p.idx[i + 1]), at(C, p.idx[i + 2]), true, X)) continue; const d = X.applyMatrix4(p.mesh.matrixWorld).distanceTo(ray.ray.origin); if (U.uCut.value < .11 && X.x > U.uCut.value && X.y > U.uCutY.value) continue; if (d < bd) { bd = d; best = it; } } } }
    return best;
  }
  const setCut = v => { for (const k in parts) { parts[k].mesh.material = v ? parts[k].cut : parts[k].whole; parts[k].mesh.customDepthMaterial = v ? parts[k].depth : undefined; } ashOn.value = v ? 1 : 0; };
  const cull = (camera, full, rows) => { const px = 2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(.02, Math.hypot(camera.position.x, camera.position.z) - .1) / rows; for (const k in parts) parts[k].cull(camera, full, px); };
  return { group, parts, H, coal, cull, inside, pick, setCut, items: H.parts.flatMap(p => p.items), tris: H.parts.reduce((s, p) => s + p.nt, 0) };
}
const ashOn = { value: 0 };
