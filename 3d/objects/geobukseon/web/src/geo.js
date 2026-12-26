import SHIP from './ship.json';
// 배의 모양을 적은 식. hull.py, upper.py와 같다. 배의 좌표는 x 앞, y 위(0은 밑판의 아랫면), z 오른쪽
export { SHIP };
export const H = 2.2725, DRAFT = 1.22, DECK = H + .32, XF = 9.75, XA = -10.45, BEAMS = Array.from({ length: 13 }, (_, i) => -9 + 1.5 * i);
export const sheer = x => .55 * (Math.abs(x) / 11) ** 2.4, deck = x => DECK + sheer(x), half = x => 4.35 * (1 - .36 * (Math.abs(x + .3) / 11.3) ** 2.6), gun = x => half(x) - .72, base = x => H + .46 + sheer(x), eave = x => base(x) + 1.3029 + .08;
export const LIFT = 1.52;       // 3층설에서 덮개를 높이는 배율
export const roof = (x, z, k = 1) => eave(x) + k * 1.70 * (1 - .9 * Math.min(1, Math.abs(x + .55) / 10.9) ** 2.7) * (1 - Math.min(1, Math.abs(z) / (half(x) + .05)) ** 2.15);
// 뱃전 안쪽의 반너비. 높이 y가 뱃전보다 높거나 앞뒤로 벗어나면 0
export function hullB(x, y) {
  let v = Math.min(1, Math.max(0, y / H)), s = 0; for (let i = 0; i < 3; i++) { const xb = 10.05 + 2.1 * v ** .85, xt = -9.55 - 2.25 * v; s = Math.max(-1, Math.min(1, ((xb + xt) / 2 - x) / ((xb - xt) / 2))); const g = Math.abs(s) ** 2.9; v = Math.min(1, Math.max(0, s < 0 ? (y - .40 * g) / (H + .1775 * g) : (y - .30 * g) / (H + .2475 * g))); }
  const f = Math.abs(s) ** 2.6, m = 2.2 + 1.42 * v ** .8; return Math.abs(s) >= 1 ? 0 : m + ((s < 0 ? 1.82 + .62 * v : 1.6 + .6 * v) - m) * f;
}
export const GEO = `
float sheerY(float x){ return .55*pow(abs(x)/11.,2.4); }
float halfW(float x){ return 4.35*(1.-.36*pow(abs(x+.3)/11.3,2.6)); }
float eaveY(float x){ return 4.1154+sheerY(x); }
float roofY(float x, float z, float k){ return eaveY(x)+k*1.7*(1.-.9*pow(min(1.,abs(x+.55)/10.9),2.7))*(1.-pow(min(1.,abs(z)/(halfW(x)+.05)),2.15)); }
// 뱃전까지 남은 거리: 배 안이면 양수
float hullIn(vec3 p){ float v=clamp(p.y/2.2725,0.,1.), s=0., g=0.; for(int i=0;i<2;i++){ float xb=10.05+2.1*pow(v,.85), xt=-9.55-2.25*v; s=((xb+xt)*.5-p.x)/((xb-xt)*.5); g=pow(min(abs(s),1.),2.9); v=clamp(s<0.?(p.y-.40*g)/(2.2725+.1775*g):(p.y-.30*g)/(2.2725+.2475*g),0.,1.); }
  float m=2.2+1.42*pow(v,.8), e=s<0.?1.82+.62*v:1.6+.6*v, z=mix(m,e,pow(min(abs(s),1.),2.6)); float yb=(s<0.?.40:.30)*g; return min(min(z-abs(p.z),(1.-abs(s))*11.),(p.y-yb)*2.); }
`;
