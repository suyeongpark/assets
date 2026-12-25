import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// 모델까지 HTML 하나에 넣어 더블클릭만으로 열리게 한다.
export default defineConfig({ plugins: [viteSingleFile()], assetsInclude: ['**/*.glb'], server: { fs: { allow: ['../../..'] } }, build: { assetsInlineLimit: 1e8, chunkSizeWarningLimit: 2e4 } });
