import * as THREE from 'three';
import raw from './scene.bin.gz?b64';
import M from './meta.json';
import { readPack } from '../../../../shared/stage.js';
import { mats, inner, LANTERN, P } from './look.js';
// 전각과 마당: 건물마다 몸체는 늘 그리고, 지붕은 거리에 따라 자세한 것과 간단한 것을 바꾼다. 공포와 난간 같은 되풀이 조각은 하나씩 거리를 본다
export const pack = await readPack(raw); const { A } = pack;
const V3 = THREE.BufferAttribute;
// 묶음의 도형을 읽는다. 축을 화면 좌표로 돌리고, mirror면 4분의 1 지붕을 네 번 거울처럼 놓아 하나로 잇는다
function geo(key, [m, sp, su], mirror) {
  const k = `${key}|${m}`, p = A(k + '|p'), n = A(k + '|n'), u = A(k + '|u'), ix = A(k + '|i'), c = p.length / 3, r = mirror ? 4 : 1, q = new Float32Array(c * 3 * r), w = new Int8Array(c * 4 * r), t = new Float32Array(c * 2 * r), I = new (c * r > 65535 ? Uint32Array : Uint16Array)(ix.length * r);
  for (let j = 0; j < r; j++) { const a = j & 1 ? -1 : 1, b = j & 2 ? -1 : 1, o = j * c; for (let i = 0; i < c; i++) { q[(o + i) * 3] = p[i * 3] * sp * a; q[(o + i) * 3 + 1] = p[i * 3 + 2] * sp; q[(o + i) * 3 + 2] = -p[i * 3 + 1] * sp * b; w[(o + i) * 4] = n[i * 3] * a; w[(o + i) * 4 + 1] = n[i * 3 + 2]; w[(o + i) * 4 + 2] = -n[i * 3 + 1] * b; t[(o + i) * 2] = u[i * 2] * su; t[(o + i) * 2 + 1] = u[i * 2 + 1] * su; } const f = a * b < 0; for (let i = 0; i < ix.length; i += 3) { const e = j * ix.length + i; I[e] = ix[i] + o; I[e + 1] = ix[i + (f ? 2 : 1)] + o; I[e + 2] = ix[i + (f ? 1 : 2)] + o; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new V3(q, 3)); g.setAttribute('normal', new V3(w, 4, true)); g.setAttribute('uv', new V3(t, 2)); g.setIndex(new V3(I, 1)); return g;
}
export const chunks = {}, O = new THREE.Object3D();
export function buildSite(scene) {
  for (const c of M.chunks) {
    const [x, y, z, r] = c.at, G = new THREE.Group(), inn = c.id.startsWith('in_'); G.position.copy(P(x, y, z)); G.rotation.y = r; G.updateMatrixWorld(); scene.add(G); const e = chunks[c.id] = { at: G.position, r: c.r, group: G, inn, hi: [], lo: [], body: [] };
    for (const k in c.parts) for (const d of c.parts[k]) { const o = new THREE.Mesh(geo(`${c.id}|${k}`, d, k !== 'body'), (inn ? inner : mats)[d[0]] ?? mats[d[0]]); o.castShadow = !inn; o.receiveShadow = !inn; o.matrixAutoUpdate = false; o.userData.mat = d[0]; G.add(o); o.updateMatrixWorld(true); e[k].push(o); if (k === 'hi') o.visible = false; if (inn) { o.renderOrder = -1; o.visible = false; } }
    G.matrixAutoUpdate = false;
  }
}
const LANT = [[1, .10, .26], [1, .60, .07], [.12, .60, .20], [.10, .26, .86], [1, .16, .06]], col = new THREE.Color();
// 되풀이 조각. near: 자세한 것을 그리는 거리, far: 이보다 멀면 그리지 않는다
const RANGE = { railr: [42, 520], railw: [42, 520], bk0: [36, 300], bk1: [40, 420], bk2: [46, 520], bk3: [50, 520], bk2g: [55, 520], jar: [60, 330], seokdeung: [240, 240], stele: [260, 260], lamp: [330, 330], bollard: [150, 150], dam: [320, 320], cushion0: [60, 60], cushion1: [60, 60], lantern: [70, 70] };
export class Pieces {
  constructor(scene) {
    this.sets = []; const ids = M.chunks.map(c => c.id);
    for (const k in M.inst) {
      const a = A('inst|' + k), n = a.length / 6, X = new Float32Array(n * 3), Q = new Float32Array(n * 16), inn = new Uint8Array(n), [hi, lo] = M.lib[k];
      for (let i = 0; i < n; i++) { const [c, x, y, z, r, s] = a.subarray(i * 6, i * 6 + 6); O.position.copy(P(x, y, z)); O.rotation.set(0, r, 0); if (/^(jar|rock|lantern)/.test(k)) O.scale.setScalar(s); else O.scale.set(s, 1, 1); if (k.startsWith('rock')) O.scale.y *= .8; O.updateMatrix(); O.matrix.toArray(Q, i * 16); X.set([x, z, -y], i * 3); inn[i] = ids[c].startsWith('in_') ? 1 : 0; }
      const isIn = inn[0], make = L => L?.map(d => { const g = geo(`lib|${k}|${L === hi ? 'hi' : 'lo'}`, d), m = d[0] === 'Lantern' ? LANTERN({ emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.6)*1.5;', inner: true }) : (isIn ? inner[d[0]] : null) ?? mats[d[0]], o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = !isIn; o.receiveShadow = !isIn; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (d[0] === 'Lantern') { o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); } scene.add(o); return o; });
      const rg = RANGE[k] ?? [200, 420]; this.sets.push({ k, n, X, Q, isIn, hi: make(hi), lo: make(lo), near: rg[0], far: rg[1] });
    }
    this.p = new THREE.Vector3(1e9, 0, 0); this.d = new THREE.Vector3();
  }
  update(cam, zoom, inside, near, force) {
    const p = cam.position, d = this.v ??= new THREE.Vector3(); cam.getWorldDirection(d); if (!force && p.distanceTo(this.p) < 1.2 && d.dot(this.d) > .985) return; this.p.copy(p); this.d.copy(d);
    for (const s of this.sets) {
      let a = 0, b = 0; if (s.isIn && near < 0) { for (const m of s.hi) m.count = 0; continue; } if (!s.isIn && inside >= 0 && !/rail|bk|stele|seok|lamp/.test(s.k)) { for (const m of [...s.hi, ...(s.lo ?? [])]) m.count = 0; continue; }
      for (let i = 0; i < s.n; i++) { const x = s.X[i * 3] - p.x, y = s.X[i * 3 + 1] - p.y, z = s.X[i * 3 + 2] - p.z, l = Math.hypot(x, y, z) / zoom; if (l > s.far) continue; if (l > 14 && x * d.x + y * d.y + z * d.z < l * .30) continue; const h = l < s.near || !s.lo, T = h ? s.hi : s.lo, j = h ? a++ : b++; for (const m of T) { m.instanceMatrix.array.set(s.Q.subarray(i * 16, i * 16 + 16), j * 16); if (m.instanceColor) { const c = LANT[i % 5]; m.instanceColor.array.set(c, j * 3); } } }
      for (const m of s.hi) this.send(m, a); if (s.lo) for (const m of s.lo) this.send(m, b);
    }
  }
  send(m, n) { m.count = n; m.visible = n > 0; const q = m.instanceMatrix; q.clearUpdateRanges(); q.addUpdateRange(0, n * 16); q.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
// 지붕의 자세한 정도를 고른다. 바뀌면 true
export function lod(p, zoom, near) {
  let ch = false; for (const id in chunks) { const c = chunks[id]; if (c.inn) { const v = near >= 0 && id === ['in_daejo', 'in_seolbeop'][near]; for (const o of c.body) o.visible = v; continue; } if (!c.hi.length) continue; const on = c.on, d = (p.distanceTo(c.at) - c.r) / zoom, v = d < (on ? 62 : 54); if (v !== on) { c.on = v; ch = true; for (const o of c.hi) o.visible = v; for (const o of c.lo) o.visible = !v; } } return ch;
}
// 걸을 수 있는 높이: 1m 격자의 땅과 마루, 계단, 옥상 마당
const [gx, gy, nx, ny] = M.walk, H = A('walk|h'), KD = A('walk|k');
export const kindAt = (x, y) => { const i = Math.round(x - gx), j = Math.round(y - gy); return i < 0 || j < 0 || i >= nx || j >= ny ? 0 : KD[j * nx + i]; };
export const soil = (x, y) => { const u = Math.min(nx - 1.001, Math.max(0, x - gx)), v = Math.min(ny - 1.001, Math.max(0, y - gy)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = (a, b) => H[(j + b) * nx + i + a] / 100 - 100; return (h(0, 0) * (1 - f) + h(1, 0) * f) * (1 - g) + (h(0, 1) * (1 - f) + h(1, 1) * f) * g; };
const at = Object.fromEntries(M.chunks.map(c => [c.id, c.at])), to = ([a, b, , t], x, y) => { const c = Math.cos(t), s = Math.sin(t), dx = x - a, dy = y - b; return [dx * c + dy * s, dy * c - dx * s]; };
const FL = M.floors.map(f => { if (f[0] === 'stair') { const [, x, y, z, r, hw, hl, z0, z1] = f; return (X, Y) => { const [u, v] = to([x, y, 0, r], X, Y); return Math.abs(u) < hw && Math.abs(v) < hl + .3 ? z + z1 + (z0 - z1) * Math.min(1, Math.max(0, (v / hl + 1) / 2)) : -1e9; }; } const q = at[f[0]], [, hx, hy, z, y0 = -f[2]] = f; return (X, Y) => { const [u, v] = to(q, X, Y); return Math.abs(u) < hx && v < hy && v > y0 ? q[2] + z : -1e9; }; });
const ROOMF = [['daejo', 18.6, 14.4, .42], ['seolbeop', 32.2, 16.2, .37]]; for (const [id, l, w, z] of ROOMF) FL.push((X, Y) => { const [u, v] = to(at[id], X, Y); return Math.abs(u) < l / 2 + .4 && Math.abs(v) < w / 2 + .4 ? at[id][2] + z : -1e9; });
// 높이 y 근처에서 딛고 설 바닥. 머리 위의 마루는 빼고 고른다
export function floorAt(x, y, h) { let b = soil(x, y); for (const f of FL) { const z = f(x, y); if (z > b && z < h + .9) b = z; } return b; }
const SOLID = M.solid.map(([id, a, b, z0, z1]) => [at[id], ...(Array.isArray(a) ? a : [-a, a]), ...(Array.isArray(b) ? b : [-b, b]), z0, z1]);
export function solid(x, y, h) { for (const [q, x0, x1, y0, y1, z0, z1] of SOLID) { if (Math.abs(x - q[0]) > 34 || Math.abs(y - q[1]) > 34) continue; const [u, v] = to(q, x, y), z = h - q[2]; if (u > x0 && u < x1 && v > y0 && v < y1 && z > z0 && z < z1) return true; } return false; }
// 두 집 가운데 어느 안인지
export function roomAt(p) { for (let i = 0; i < 2; i++) { const [id, l, w] = ROOMF[i], q = at[id], [u, v] = to(q, p.x, -p.z), z = p.y - q[2]; if (Math.abs(u) < l / 2 - .1 && Math.abs(v) < w / 2 - .1 && z > 0 && z < (i ? 7.6 : 14.6)) return i; } return -1; }
// 문 앞 마당에서는 열린 문으로 안이 들여다보인다
export function nearRoom(p) { for (let i = 0; i < 2; i++) { const [id, l] = ROOMF[i], q = at[id], [u, v] = to(q, p.x, -p.z); if (Math.abs(u) < l / 2 + 12 && v > 0 && v < 46 && p.y - q[2] > -4 && p.y - q[2] < 24) return i; } return -1; }
export { M };
