import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
// 페이지 공통 빌드 설정. 모델과 자료까지 HTML 하나에 넣어 더블클릭만으로 열리게 한다.
// `x?gz`는 압축해서, `x?b64`는 그대로 base64 문자열로 넣는다.
const text = slim => ({ name: 'text', enforce: 'pre',
  async resolveId(s, from) { const m = s.match(/^(.*)\?(gz|b64)$/); if (m) return '\0' + (await this.resolve(m[1], from, { skipSelf: true })).id + '.as-' + m[2]; },
  load(id) { const m = id.match(/^\0(.*)\.as-(gz|b64)$/); if (m) { const f = readFileSync(m[1]), d = m[1].endsWith('.glb') ? slim(f) : f; return `export default ${JSON.stringify((m[2] === 'gz' ? gzipSync(d, { level: 9 }) : d).toString('base64'))}`; } } });
// slim(glb): 화면에 쓰지 않는 것을 모델에서 덜어 낸다
// 플러그인은 페이지의 node_modules에 있으므로 넘겨받고, 공용 모듈이 쓰는 three도 페이지의 것을 쓰게 한다(dedupe)
export default (singleFile, { slim = d => d } = {}) => ({ plugins: [text(slim), singleFile()], resolve: { dedupe: ['three'] }, assetsInclude: ['**/*.glb', '**/*.gz'], server: { fs: { allow: ['../../..'] } }, build: { target: 'esnext', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 3e4 } });
