import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
// 화면에서 다시 그리는 땅(Air…)과, 같은 모양을 여러 번 놓은 물체는 하나만 남긴다. 놓을 자리는 src/site.json에 있다
function slim(f) {
  const n = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + n)), D = f.subarray(28 + n), name = i => j.nodes[i].name ?? '', roots = j.scenes[0].nodes.filter(i => !/^Air|^(Plane|Gs|Island|Kiosk|Seat|Suit|Cart|TreeIn|Shrub).*\.\d+$/.test(name(i)));
  const nodes = [], mesh = new Map(), meshes = [], acc = new Map(), A = [], V = [], out = []; let at = 0; const put = i => { if (acc.has(i)) return acc.get(i); const a = { ...j.accessors[i] }, v = { ...j.bufferViews[a.bufferView] }, b = D.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); v.byteOffset = at; out.push(b); at += b.length; const pad = -at & 3; if (pad) { out.push(Buffer.alloc(pad)); at += pad; } a.bufferView = V.push(v) - 1; acc.set(i, A.push(a) - 1); return A.length - 1; };
  const keep = i => { const q = { ...j.nodes[i] }, k = nodes.push(q) - 1; if (q.mesh !== undefined) { if (!mesh.has(q.mesh)) { const m = j.meshes[q.mesh]; mesh.set(q.mesh, meshes.push({ ...m, primitives: m.primitives.map(p => ({ ...p, indices: put(p.indices), attributes: Object.fromEntries(Object.entries(p.attributes).map(([k, a]) => [k, put(a)])) })) }) - 1); } q.mesh = mesh.get(q.mesh); } if (q.children) q.children = q.children.map(keep); return k; };
  const scene = roots.map(keep); Object.assign(j, { nodes, meshes, accessors: A, bufferViews: V, scenes: [{ nodes: scene }], buffers: [{ byteLength: at }] }); let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc(-t.length & 3, 32)]); const h = Buffer.alloc(20), c = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + at, 8); h.writeUInt32LE(t.length, 12); h.write('JSON', 16); c.writeUInt32LE(at, 0); c.write('BIN\0', 4); return Buffer.concat([h, t, c, ...out]);
}
const conf = page(viteSingleFile, { slim });
conf.resolve.dedupe.push('three-mesh-bvh');      // 새의 부딪힘(3d/shared/character.js)
export default conf;
