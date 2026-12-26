import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
// 화면은 재질을 셰이더로 새로 그리므로 모형에 구워 넣은 그림을 덜어 낸다. 재워 둔 화살 100발은 전시대의 것을 다시 쓰므로 뺀다
const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, c)]);
function slim(d) {
  const n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), bin = d.subarray(28 + n), av = new Map(), bv = new Map(), acc = [], views = [], out = []; let at = 0;
  const view = i => { if (!bv.has(i)) { const v = j.bufferViews[i], b = pad(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), 0); bv.set(i, views.length); views.push({ ...v, byteOffset: at }); out.push(b); at += b.length; } return bv.get(i); }, take = i => { if (!av.has(i)) { const a = j.accessors[i]; av.set(i, acc.length); acc.push({ ...a, bufferView: view(a.bufferView) }); } return av.get(i); };
  j.nodes.forEach(o => { if (o.name.startsWith('Loaded')) delete o.mesh; }); { const use = [...new Set(j.nodes.filter(o => o.mesh !== undefined).map(o => o.mesh))]; j.nodes.forEach(o => { if (o.mesh !== undefined) o.mesh = use.indexOf(o.mesh); }); j.meshes = use.map(i => j.meshes[i]); } for (const m of j.meshes) for (const p of m.primitives) { delete p.attributes.TANGENT; for (const k in p.attributes) p.attributes[k] = take(p.attributes[k]); p.indices = take(p.indices); }
  j.materials = j.materials.map(m => ({ name: m.name })); delete j.textures; delete j.images; delete j.samplers; delete j.extensionsUsed; Object.assign(j, { accessors: acc, bufferViews: views, buffers: [{ byteLength: at }] });
  const js = pad(Buffer.from(JSON.stringify(j)), 32), h = Buffer.alloc(20), b = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + at, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); b.writeUInt32LE(at, 0); b.write('BIN\0', 4); return Buffer.concat([h, js, b, ...out]);
}
export default page(viteSingleFile, { slim });
