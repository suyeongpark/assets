import { glow as points, setGlow } from '../../../../shared/glow.js';
import { U, HEAD } from './look.js';
// 빛점: 가로등, 전조등, 배와 비행기의 등. aC.w > 0 이면 그만큼 낮에도 켜져 있고, 해무에 묻힌다
export const glow = (n, dynamic) => points(n, { uniforms: U, head: HEAD, dynamic, light: 'vec3 fv=(modelMatrix*vec4(position,1.)).xyz-cameraPosition, c=aC.rgb*max(uLamp,aC.w)*(1.-fogK(cameraPosition,normalize(fv),length(fv))*.92);', fade: ['9500.', '1.4'] });
export { setGlow };
