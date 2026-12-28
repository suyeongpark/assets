import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
// 땅, 이랑, 걷거나 서 있는 사람(people.js), 자동차의 자리는 화면에서 직접 그리므로 모델에서 덜어 낸다. 같은 모양이 여러 번 놓인 것은 하나만 남긴다. (한강의 slim을 고쳐 씀)
const DROP = /^(Ground|Tea\d|Walk|Stand|Photo)/, ONE = /^(Cedar|Broad|Pine|Cherry|Lone|Bush|Bamboo|Pick)/, pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, c)]);
function slim(d) {
  const n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), bin = d.subarray(28 + n), av = new Map(), bv = new Map(), acc = [], views = [], out = []; let at = 0;
  const seen = new Set(), base = s => s.replace(/_(g?\d+)$/, '').replace(/\.\d+$/, ''), drop = j.meshes.map(m => { const b = base(m.name); if (DROP.test(b)) return true; if (!ONE.test(b)) return false; if (seen.has(b)) return true; seen.add(b); return false; });
  const view = i => { if (!bv.has(i)) { const v = j.bufferViews[i], b = pad(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), 0); bv.set(i, views.length); views.push({ ...v, byteOffset: at }); out.push(b); at += b.length; } return bv.get(i); }, take = i => { if (!av.has(i)) { const a = j.accessors[i]; av.set(i, acc.length); acc.push({ ...a, bufferView: view(a.bufferView) }); } return av.get(i); };
  j.meshes.forEach((m, i) => { if (drop[i]) { m.primitives = null; return; } m.primitives.forEach(p => { for (const k in p.attributes) p.attributes[k] = take(p.attributes[k]); p.indices = take(p.indices); }); });
  const mi = []; let c = 0; j.meshes.forEach((m, i) => mi[i] = m.primitives ? c++ : -1); const used = new Set(), nodes = j.nodes.filter(o => { if (o.mesh === undefined || mi[o.mesh] < 0) return false; if (ONE.test(j.meshes[o.mesh].name) && used.has(o.mesh)) return false; used.add(o.mesh); o.mesh = mi[o.mesh]; return true; });
  j.meshes = j.meshes.filter(m => m.primitives); j.nodes = nodes; j.scenes[0].nodes = nodes.map((_, i) => i); delete j.textures; delete j.images; delete j.samplers; j.materials.forEach(m => { delete m.pbrMetallicRoughness.baseColorTexture; delete m.normalTexture; });
  Object.assign(j, { accessors: acc, bufferViews: views, buffers: [{ byteLength: at }] }); const js = pad(Buffer.from(JSON.stringify(j)), 32), h = Buffer.alloc(20), b = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + at, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); b.writeUInt32LE(at, 0); b.write('BIN\0', 4); return Buffer.concat([h, js, b, ...out]);
}
const conf = page(viteSingleFile, { slim }); conf.resolve.dedupe.push('three-mesh-bvh');      // 공용 모듈(character.js)이 이 페이지에 설치한 것을 쓰게 한다
export default conf;
