import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';
// 지형 자료까지 HTML 하나에 넣어 더블클릭만으로 열리게 한다. `x.bin.gz?b64` 는 base64 문자열로 넣는다.
const b64 = { name: 'b64', enforce: 'pre', async resolveId(s, from) { if (s.endsWith('?b64')) return '\0' + (await this.resolve(s.slice(0, -4), from, { skipSelf: true })).id + '.b64'; }, load(id) { if (id.endsWith('.b64')) return `export default ${JSON.stringify(readFileSync(id.slice(1, -4)).toString('base64'))}`; } };
export default defineConfig({ plugins: [b64, viteSingleFile()], server: { fs: { allow: ['../../..'] } }, build: { target: 'esnext', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 3e4 } });
