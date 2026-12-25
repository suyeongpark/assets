import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
// 모델까지 HTML 하나에 넣어 더블클릭만으로 열리게 한다. `x.glb?gz` 는 압축해서 base64 문자열로 넣는다.
// 다리 상판, 도로, 건물은 화면에서 직접 그리므로 모델에서 덜어 낸다(DROP)
const DROP = /^(Deck_|Roads|CityTall)/, pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, c)]);
function slim(d) {
  const n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), bin = d.subarray(28 + n), av = new Map(), bv = new Map(), acc = [], views = [], out = []; let at = 0;
  const view = i => { if (!bv.has(i)) { const v = j.bufferViews[i], b = pad(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), 0); bv.set(i, views.length); views.push({ ...v, byteOffset: at }); out.push(b); at += b.length; } return bv.get(i); }, take = i => { if (!av.has(i)) { const a = j.accessors[i]; av.set(i, acc.length); acc.push({ ...a, bufferView: view(a.bufferView) }); } return av.get(i); };
  j.meshes.forEach(m => { if (DROP.test(m.name)) { m.primitives = null; return; } m.primitives.forEach(p => { for (const k in p.attributes) p.attributes[k] = take(p.attributes[k]); p.indices = take(p.indices); }); });
  const mi = []; let c = 0; j.meshes.forEach((m, i) => mi[i] = m.primitives ? c++ : -1); j.nodes.forEach(o => { if (o.mesh === undefined) return; if (mi[o.mesh] < 0) delete o.mesh; else o.mesh = mi[o.mesh]; }); j.meshes = j.meshes.filter(m => m.primitives);
  Object.assign(j, { accessors: acc, bufferViews: views, buffers: [{ byteLength: at }] }); const js = pad(Buffer.from(JSON.stringify(j)), 32), h = Buffer.alloc(20), b = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + at, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); b.writeUInt32LE(at, 0); b.write('BIN\0', 4); return Buffer.concat([h, js, b, ...out]);
}
const gz = { name: 'gz', enforce: 'pre', async resolveId(s, from) { if (s.endsWith('?gz')) return '\0' + (await this.resolve(s.slice(0, -3), from, { skipSelf: true })).id + '.gzb'; }, load(id) { if (!id.endsWith('.gzb')) return; const f = id.slice(1, -4), d = readFileSync(f); return `export default ${JSON.stringify(gzipSync(f.endsWith('.glb') ? slim(d) : d, { level: 9 }).toString('base64'))}`; } };
export default defineConfig({ plugins: [gz, viteSingleFile()], server: { fs: { allow: ['../../..'] } }, build: { target: 'esnext', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 3e4 } });
