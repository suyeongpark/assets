import { glow as points, setGlow } from '../../../../shared/glow.js';
import { U, HEAD } from './look.js';
// 빛점: 가로등, 바닥등, 전조등. aC.w = 1 이면 낮에도 켜져 있다
export const glow = (n, dynamic) => points(n, { uniforms: U, head: HEAD, dynamic, light: 'vec3 c=aC.rgb*(aC.w>.5?1.:uLamp);', fade: ['4500.', '1.4'] });
export { setGlow };
