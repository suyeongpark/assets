import { viteSingleFile } from 'vite-plugin-singlefile';
import page from '../../../shared/vite.js';
const conf = page(viteSingleFile); conf.resolve.dedupe.push('three-mesh-bvh');
export default conf;
