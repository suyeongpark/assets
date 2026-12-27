import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
const conf = page(viteSingleFile);
conf.resolve.dedupe.push('three-mesh-bvh');      // shared/character.js가 쓰는 부딪힘 찾기
export default conf;
