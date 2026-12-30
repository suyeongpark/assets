import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { locale } from '../../shared/vite.js';
// 모델까지 HTML 하나에 넣어 더블클릭만으로 열리게 한다. 공용 모듈(3d/shared)이 쓰는 three도 이 페이지의 것을 쓴다(dedupe).
export default defineConfig({ plugins: [locale(), viteSingleFile()], resolve: { dedupe: ['three'] }, assetsInclude: ['**/*.gz'], server: { fs: { allow: ['../..'] } }, build: { assetsInlineLimit: 1e8, chunkSizeWarningLimit: 4e4 } });
