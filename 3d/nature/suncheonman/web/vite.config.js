import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
// 땅, 물, 갈대, 나무, 사람, 백로와 오리는 화면에서 직접 그리므로 모델에서 덜어 낸다(DROP). slim은 인천대교 페이지에서 가져왔다
const DROP = /^(Landform|Water|ReedBeds|ReedClumps|Pines|Person|Egret|Duck)/, pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, c)]);
function slim(d) {
  const n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), bin = d.subarray(28 + n), av = new Map(), bv = new Map(), acc = [], views = [], out = []; let at = 0;
  const view = i => { if (!bv.has(i)) { const v = j.bufferViews[i], b = pad(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), 0); bv.set(i, views.length); views.push({ ...v, byteOffset: at }); out.push(b); at += b.length; } return bv.get(i); }, take = i => { if (!av.has(i)) { const a = j.accessors[i]; av.set(i, acc.length); acc.push({ ...a, bufferView: view(a.bufferView) }); } return av.get(i); };
  j.meshes = j.meshes.filter(m => !DROP.test(m.name)); j.meshes.forEach(m => m.primitives.forEach(p => { for (const k in p.attributes) p.attributes[k] = take(p.attributes[k]); p.indices = take(p.indices); }));
  j.nodes = []; j.scenes = [{ nodes: [] }];       // 놓는 자리는 화면에서 정한다
  Object.assign(j, { accessors: acc, bufferViews: views, buffers: [{ byteLength: at }] }); const js = pad(Buffer.from(JSON.stringify(j)), 32), h = Buffer.alloc(20), b = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + at, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); b.writeUInt32LE(at, 0); b.write('BIN\0', 4); return Buffer.concat([h, js, b, ...out]);
}
const conf = page(viteSingleFile, { slim }); conf.resolve.dedupe.push('three-mesh-bvh');      // 공용 모듈(character.js)이 이 페이지에 설치한 것을 쓰게 한다
export default conf;
