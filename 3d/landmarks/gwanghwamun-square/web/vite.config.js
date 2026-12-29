import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
const conf = page(viteSingleFile);
conf.resolve.dedupe.push('three-mesh-bvh');      // 고양이의 부딪힘(3d/shared/character.js)
export default conf;
