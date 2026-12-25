import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
// 모델까지 HTML 하나에 넣어 더블클릭만으로 열리게 한다. `x.glb?gz` 는 압축해서 base64 문자열로 넣는다.
const gz = { name: 'gz', enforce: 'pre', async resolveId(s, from) { if (s.endsWith('?gz')) return '\0' + (await this.resolve(s.slice(0, -3), from, { skipSelf: true })).id + '.gzb'; }, load(id) { if (id.endsWith('.gzb')) return `export default ${JSON.stringify(gzipSync(readFileSync(id.slice(1, -4)), { level: 9 }).toString('base64'))}`; } };
export default defineConfig({ plugins: [gz, viteSingleFile()], server: { fs: { allow: ['../../..'] } }, build: { target: 'esnext', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 3e4 } });
