import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
const conf = page(viteSingleFile); conf.resolve.dedupe.push('three-mesh-bvh');      // 공용 모듈(character.js)이 이 페이지에 설치한 것을 쓰게 한다
export default conf;
