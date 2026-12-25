import { glow as points, setGlow } from '../../../../shared/glow.js';
import { U, HEAD } from './look.js';
// 빛점: 가로등, LED, 전조등. aC.w > 0 이면 외벽 연출 색을 쓴다
export const glow = (n, dynamic) => points(n, { uniforms: U, head: HEAD, dynamic, light: 'vec3 c=(aC.w>0.?led(position)*aC.w:aC.rgb)*uLamp;' });
export { setGlow };
