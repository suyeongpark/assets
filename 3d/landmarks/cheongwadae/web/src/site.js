import * as THREE from 'three';
import raw from './scene.bin.gz?b64';
import M from './meta.json';
import { readPack } from '../../../../shared/stage.js';
import { mats, inner, P } from './look.js';
// 건물과 마당: 건물마다 몸체는 늘 그리고, 지붕은 거리에 따라 자세한 것과 간단한 것을 바꾼다. 공포와 난간 같은 되풀이 조각은 하나씩 거리를 본다
export const pack = await readPack(raw); const { A } = pack;
const V3 = THREE.BufferAttribute;
// 묶음의 도형을 읽는다. 축을 화면 좌표로 돌리고, mirror면 4분의 1 지붕을 네 번 거울처럼 놓아 하나로 잇는다. 기와 줄 번호(uv의 정수)는 네 조각이 겹치지 않게 128씩 띄운다
export function geo(key, [m, sp, su], mirror) {
  const k = `${key}|${m}`, p = A(k + '|p'), n = A(k + '|n'), u = A(k + '|u'), ix = A(k + '|i'), c = p.length / 3, r = mirror ? 4 : 1, tile = /^B?Tile/.test(m) ? 128 : 0, q = new Float32Array(c * 3 * r), w = new Int8Array(c * 4 * r), t = new Float32Array(c * 2 * r), I = new (c * r > 65535 ? Uint32Array : Uint16Array)(ix.length * r);
  for (let j = 0; j < r; j++) { const a = j & 1 ? -1 : 1, b = j & 2 ? -1 : 1, o = j * c; for (let i = 0; i < c; i++) { q[(o + i) * 3] = p[i * 3] * sp * a; q[(o + i) * 3 + 1] = p[i * 3 + 2] * sp; q[(o + i) * 3 + 2] = -p[i * 3 + 1] * sp * b; w[(o + i) * 4] = n[i * 3] * a; w[(o + i) * 4 + 1] = n[i * 3 + 2]; w[(o + i) * 4 + 2] = -n[i * 3 + 1] * b; t[(o + i) * 2] = u[i * 2] * su + j * tile; t[(o + i) * 2 + 1] = u[i * 2 + 1] * su; } const f = a * b < 0; for (let i = 0; i < ix.length; i += 3) { const e = j * ix.length + i; I[e] = ix[i] + o; I[e + 1] = ix[i + (f ? 2 : 1)] + o; I[e + 2] = ix[i + (f ? 1 : 2)] + o; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new V3(q, 3)); g.setAttribute('normal', new V3(w, 4, true)); g.setAttribute('uv', new V3(t, 2)); g.setIndex(new V3(I, 1)); return g;
}
export const chunks = {}, O = new THREE.Object3D(), ROOMS = ['in_main', 'in_ybg'];
export function buildSite(scene) {
  for (const c of M.chunks) {
    const [x, y, z, r] = c.at, G = new THREE.Group(), inn = c.id.startsWith('in_'), open = c.id === 'main' || c.id === 'porch'; G.position.copy(P(x, y, z)); G.rotation.y = r; G.updateMatrixWorld(); scene.add(G); const e = chunks[c.id] = { at: G.position, r: c.r, group: G, inn, hi: [], lo: [], body: [] };
    for (const k in c.parts) for (const d of c.parts[k]) { const n = open && d[0] === 'Deco' && k === 'body' ? 'DecoM' : d[0], o = new THREE.Mesh(geo(`${c.id}|${k}`, d, k !== 'body'), (inn ? inner : mats)[n] ?? mats[n]); o.castShadow = !inn && !n.startsWith('Glass'); o.receiveShadow = !inn; o.matrixAutoUpdate = false; G.add(o); o.updateMatrixWorld(true); e[k].push(o); o.name = n; if (k === 'hi') o.visible = false; if (inn) { o.renderOrder = -1; o.visible = false; } if (n.startsWith('Glass')) o.renderOrder = 6; }
    G.matrixAutoUpdate = false;
  }
}
// 되풀이 조각. near: 자세한 것을 그리는 거리, far: 이보다 멀면 그리지 않는다
const RANGE = { railb: [46, 700], railw: [42, 420], railm: [42, 320], railr: [120, 120], bks: [52, 760], bkw: [52, 760], bkp: [46, 520], bkc: [50, 620], bko: [40, 420], bk0: [36, 300], bk: [36, 300], seokdeung: [240, 240], lamp: [420, 420], lampb: [420, 420], lampl: [110, 110], bench: [150, 150], bollard: [150, 150], dam: [620, 620], chair: [60, 60] };
export class Pieces {
  constructor(scene) {
    this.sets = []; const ids = M.chunks.map(c => c.id);
    for (const k in M.inst) {
      const a = A('inst|' + k), n = a.length / 6, X = new Float32Array(n * 3), Q = new Float32Array(n * 16), [hi, lo] = M.lib[k], isIn = ids[a[0]].startsWith('in_');
      for (let i = 0; i < n; i++) { const [, x, y, z, r, s] = a.subarray(i * 6, i * 6 + 6); O.position.copy(P(x, y, z)); O.rotation.set(0, r, 0); if (k.startsWith('rock')) O.scale.set(s, s * .8, s); else O.scale.set(s, 1, 1); O.updateMatrix(); O.matrix.toArray(Q, i * 16); X.set([x, z, -y], i * 3); }
      const make = L => L?.map(d => { const g = geo(`lib|${k}|${L === hi ? 'hi' : 'lo'}`, d), o = new THREE.InstancedMesh(g, (isIn ? inner[d[0]] : null) ?? mats[d[0]], n); o.frustumCulled = false; o.castShadow = !isIn; o.receiveShadow = !isIn; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; });
      const rg = RANGE[k] ?? [150, 320]; this.sets.push({ k, n, X, Q, isIn, hi: make(hi), lo: make(lo), near: rg[0], far: rg[1] });
    }
    this.p = new THREE.Vector3(1e9, 0, 0); this.d = new THREE.Vector3();
  }
  update(cam, zoom, near, force) {
    const p = cam.position, d = this.v ??= new THREE.Vector3(); cam.getWorldDirection(d); if (!force && p.distanceTo(this.p) < 1.2 && d.dot(this.d) > .985) return; this.p.copy(p); this.d.copy(d);
    for (const s of this.sets) {
      let a = 0, b = 0; if (s.isIn && near !== 1) { for (const m of s.hi) this.send(m, 0); continue; }
      for (let i = 0; i < s.n; i++) { const x = s.X[i * 3] - p.x, y = s.X[i * 3 + 1] - p.y, z = s.X[i * 3 + 2] - p.z, l = Math.hypot(x, y, z) / zoom; if (l > s.far) continue; if (l > 14 && x * d.x + y * d.y + z * d.z < l * .30) continue; const h = l < s.near || !s.lo, T = h ? s.hi : s.lo, j = h ? a++ : b++; for (const m of T) m.instanceMatrix.array.set(s.Q.subarray(i * 16, i * 16 + 16), j * 16); }
      for (const m of s.hi) this.send(m, a); if (s.lo) for (const m of s.lo) this.send(m, b);
    }
  }
  send(m, n) { m.count = n; m.visible = n > 0; if (!n) return; const q = m.instanceMatrix; q.clearUpdateRanges(); q.addUpdateRange(0, n * 16); q.needsUpdate = true; }
}
// 지붕의 자세한 정도를 고른다. 바뀌면 true. skip: 기와를 얹는 중이라 건드리지 않을 건물
export function lod(p, zoom, near, skip) {
  let ch = false; for (const id in chunks) { const c = chunks[id]; if (c.inn) { const v = id === ROOMS[near]; for (const o of c.body) { if (o.visible !== v) ch = true; o.visible = v; } continue; } if (!c.hi.length || id === skip) continue; const on = c.on, d = (p.distanceTo(c.at) - c.r) / zoom, v = d < (on ? 62 : 54); if (v !== on) { c.on = v; ch = true; for (const o of c.hi) o.visible = v; for (const o of c.lo) o.visible = !v; } } return ch;
}
// 걸을 수 있는 높이: 1m 격자의 땅과 마루, 계단, 다리
const [gx, gy, nx, ny] = M.walk, H = A('walk|h'), KD = A('walk|k');
export const kindAt = (x, y) => { const i = Math.round(x - gx), j = Math.round(y - gy); return i < 0 || j < 0 || i >= nx || j >= ny ? 0 : KD[j * nx + i]; };
export const soil = (x, y) => { const u = Math.min(nx - 1.001, Math.max(0, x - gx)), v = Math.min(ny - 1.001, Math.max(0, y - gy)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = (a, b) => H[(j + b) * nx + i + a] / 100 - 100; return (h(0, 0) * (1 - f) + h(1, 0) * f) * (1 - g) + (h(0, 1) * (1 - f) + h(1, 1) * f) * g; };
const at = Object.fromEntries(M.chunks.map(c => [c.id, c.at])), to = ([a, b, , t], x, y) => { const c = Math.cos(t), s = Math.sin(t), dx = x - a, dy = y - b; return [dx * c + dy * s, dy * c - dx * s]; };
export const local = (id, x, y) => to(at[id], x, y), front = (id, u, v, z = 0) => { const [x, y, h, r] = at[id], c = Math.cos(r), s = Math.sin(r); return [x + u * c - v * s, y + u * s + v * c, h + z]; }, facing = id => at[id][3] + Math.PI / 2;
const FL = M.floors.map(f => { if (f[0] === 'stair') { const [, x, y, z, r, hw, hl, z0, z1] = f; return (X, Y) => { const [u, v] = to([x, y, 0, r], X, Y); return Math.abs(u) < hw && Math.abs(v) < hl + .3 ? z + z1 + (z0 - z1) * Math.min(1, Math.max(0, (v / hl + 1) / 2)) : -1e9; }; } const q = at[f[0]], [, x0, x1, y0, y1, z] = f; return (X, Y) => { const [u, v] = to(q, X, Y); return u > x0 && u < x1 && v < y1 && v > y0 ? q[2] + z : -1e9; }; });
// 높이 h 근처에서 딛고 설 바닥. 머리 위의 마루는 빼고 고른다
export function floorAt(x, y, h) { let b = soil(x, y); for (const f of FL) { const z = f(x, y); if (z > b && z < h + .9) b = z; } return b; }
const SOLID = M.solid.map(([id, x0, x1, y0, y1, z0, z1]) => { const q = at[id]; return [q, x0, x1, y0, y1, z0, z1, Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(y0), Math.abs(y1)))]; });
export function solid(x, y, h) {
  for (const [q, x0, x1, y0, y1, z0, z1, r] of SOLID) { if (Math.abs(x - q[0]) > r || Math.abs(y - q[1]) > r) continue; const [u, v] = to(q, x, y), z = h - q[2]; if (u > x0 && u < x1 && v > y0 && v < y1 && z > z0 && z < z1) return true; }
  for (const [a, b, c, d] of M.fence) { const X = c - a, Y = d - b, t = Math.max(0, Math.min(1, ((x - a) * X + (y - b) * Y) / (X * X + Y * Y))); if (Math.hypot(x - a - X * t, y - b - Y * t) < .55 && h < soil(x, y) + 2.9) return true; } return false;
}
// 어느 방 안인지: 0 본관 홀, 1 영빈관 연회장, -1 바깥
export function roomAt(p) { const [u, v] = to(at.in_main, p.x, -p.z), z = p.y - at.in_main[2]; if (Math.abs(u) < 13.6 && v > -11.1 && v < (z > 6 ? 10.95 : 12.7) && z > -.1 && z < 12.2) return 0; const [a, b] = to(at.in_ybg, p.x, -p.z), c = p.y - at.in_ybg[2]; return Math.abs(a) < 15 && b > -13 && b < 7 && c > -.1 && c < 6.8 ? 1 : -1; }
// 본관 현관 앞에서는 유리 너머로 홀이 들여다보인다
export function nearRoom(p) { const [u, v] = to(at.in_main, p.x, -p.z), z = p.y - at.in_main[2]; return Math.abs(u) < 42 && v > 8 && v < 64 && z > -5 && z < 12 ? 0 : -1; }
export { M };
