import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const v3 = () => new THREE.Vector3();
export const U = { ...baseUniforms(S), uC1: { value: v3() }, uC2: { value: v3() }, uC3: { value: v3() }, uPatA: { value: 0 }, uPatB: { value: 0 }, uPatMix: { value: 1 }, uShow: { value: 0 }, uPx: { value: .001 }, uRose: { value: null } };
export const HEAD = `uniform sampler2D uN,uRose; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uC1,uC2,uC3; uniform float uNight,uLamp,uCity,uT,uPx,uPatA,uPatB,uPatMix,uShow;
${H21}${haze('5200.', '1.35')}
vec3 hue(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return mix(c*c,vec3(1.),.05); }
vec3 pal(float t){ t=fract(t)*3.; return t<1.?mix(uC1,uC2,t):t<2.?mix(uC2,uC3,t-1.):mix(uC3,uC1,t-2.); }
// 장미밭의 빛이 둘레로 번진 정도(life.js에서 채운다)
vec3 rose(vec3 w){ vec2 q=(vec2(w.x,-w.z)-vec2(52.,62.))/96.; return any(greaterThan(abs(q-.5),vec2(.5)))||w.y>1.5?vec3(0.):vec3(.92,.96,1.)*texture2D(uRose,q).r*uLamp*.42; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
`;
// 외벽 영상. p: 외피를 따라 센 패널 번호(u 옆으로, v 위로), w: 월드 위치, c: 패널 하나의 가운데. 빛 무늬는 모두 여기서 계산한다
export const SHOW = `
vec3 wave(vec2 p, vec3 w){ vec2 q=w.xz*.012+vec2(w.y*.02,-w.y*.015); float a=texture2D(uN,q*.55+uT*.006).r, b=texture2D(uN,q*1.1-uT*.009+a*.35).g; float s=sin((a*2.2+b*1.3+w.y*.045-uT*.05)*6.2832*1.6); float k=smoothstep(-.35,1.,s); return pal(a*1.4+b*.6+uT*.02)*(.10+1.15*k*k)+vec3(1.)*pow(max(s,0.),14.)*.55; }
vec3 rain(vec2 p, vec3 w){ vec2 c=floor(p*vec2(.5,1.)); vec3 o=vec3(0.); for(int i=0;i<2;i++){ float f=float(i), r=h21(vec2(c.x,f*17.+3.)), sp=2.2+r*5., L=26.+20.*h21(vec2(c.x,f+9.)), h=mod(uT*sp-c.y+r*200.,L); float tr=exp(-h*.26)*step(.35,r); o+=pal(r*.9+uT*.015+c.y*.006)*tr*1.5+vec3(1.)*step(h,1.)*step(.35,r)*.8; } vec2 g=smoothstep(vec2(.0),vec2(.07,.05),.5-abs(fract(p*vec2(.5,1.))-.5)); return o*g.x*g.y+uC1*.035; }
vec3 aurora(vec2 p, vec3 w){ float a=atan(w.z-20.,w.x)*2.2+dot(w.xz,vec2(.010,-.006)), n=texture2D(uN,vec2(a*.17+uT*.004,uT*.006)).r, m=texture2D(uN,vec2(a*.71-uT*.011,.3+uT*.003)).g; float foot=3.+16.*n, h=(w.y-foot)/(5.+12.*m); float c=smoothstep(-.12,.03,h)*exp(-max(h,0.)*1.5), ray=.45+1.1*pow(texture2D(uN,vec2(a*2.9+uT*.012,.7)).b,1.6); return mix(uC1,mix(uC2,uC3,smoothstep(.3,1.2,h)),smoothstep(0.,.6,h))*c*ray*2.1+uC3*.03; }
vec3 bloomP(vec2 p, vec3 w){ vec3 o=uC3*.03; for(int i=0;i<3;i++){ float f=float(i), z=7.+f*4.5; vec2 q=p*vec2(1.42,1.18)/z+vec2(f*3.7,uT*.012*(f-1.)), id=floor(q); vec2 r=vec2(h21(id+f*31.),h21(id+f*31.+77.)); vec2 d=fract(q)-.5-(r-.5)*.34; float ph=fract(uT*.045+r.x*3.+r.y), sz=.34*smoothstep(0.,.35,ph)*smoothstep(1.,.75,ph), t=atan(d.y,d.x)+uT*.12*(r.x-.5), l=length(d), np=5.+floor(r.y*4.);
  float pe=sz*(.62+.38*abs(cos(t*np*.5))), in_=smoothstep(pe,pe-.025,l); float vein=.65+.35*cos(l/max(sz,.01)*14.-uT*.6); vec3 c=pal(r.x+f*.27+l*.9); o=mix(o,c*vein*1.05+vec3(1.,.85,.5)*smoothstep(sz*.24,sz*.16,l)*1.1,in_*step(.12,r.y)); } return o; }
vec3 lines(vec2 p, vec3 w){ vec3 q=w*.0085; float n=texture2D(uN,q.xz+vec2(q.y*.8,uT*.0045)).r*.7+texture2D(uN,q.zx*2.1-vec2(uT*.006,q.y)).g*.3; float k=n*17.+uT*.10, f=abs(fract(k)-.5), wd=fwidth(k); float a=smoothstep(.10+wd,.03,f), g=smoothstep(.5,.0,f); return pal(floor(k)*.137+n*.6)*(a*1.7+g*g*.16)+vec3(1.)*a*.18; }
vec3 tiles(vec2 p, vec3 w){ vec2 q=p*vec2(.236,.196), id=floor(q), f=fract(q)-.5; float r=h21(id), t=uT*.22+r*9., st=floor(t), e=smoothstep(.62,1.,fract(t)); f*=rot((st+e)*1.5708*(r<.5?-1.:1.)); float k=floor(h21(id+5.)*4.), l=length(f), sh; if(k<1.) sh=step(length(f-.5),.94)*step(.52,length(f-.5)); else if(k<2.) sh=step(l,.40)-step(l,.24)+step(l,.12); else if(k<3.) sh=step(f.x+f.y,0.); else sh=step(.0,sin((f.x)*25.1)); vec2 g=smoothstep(vec2(0.),vec2(.03),.5-abs(fract(q)-.5)); return (mix(pal(r*2.+floor(uT*.05)*.3+.35)*.16,pal(r*2.+floor(uT*.05)*.3)*1.15,sh))*g.x*g.y; }
vec3 showP(float k, vec2 p, vec3 w){ if(k<.5) return vec3(0.); if(k<1.5) return wave(p,w); if(k<2.5) return rain(p,w); if(k<3.5) return aurora(p,w); if(k<4.5) return bloomP(p,w); if(k<5.5) return lines(p,w); return tiles(p,w); }
vec3 show(vec2 p, vec3 w){ vec3 b=showP(uPatB,p,w); return uPatMix<.999?mix(showP(uPatA,p,w),b,uPatMix):b; }
`;
export const patch = makePatch({ uniforms: U, head: HEAD }), std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 여러 재질을 셰이더 하나에 담는다(셰이더가 적을수록 페이지가 빨리 열린다). L: 이름마다의 조각, all: 모두가 함께 쓰는 조각. 어느 것인지는 재질마다의 값(uPart)으로 고른다
export function kit(L, all = {}) {
  const N = Object.keys(L), pick = k => { const C = new Map(); N.forEach((n, i) => { const c = L[n][k]; if (c) C.set(c, [...(C.get(c) ?? []), i]); }); return [...C].map(([c, I]) => `if(${I.map(i => 'uPart==' + i).join('||')}){ ${c} }`).join('\n else '); };
  const code = { ...all, pars: 'uniform int uPart;\n' + (all.pars ?? '') }; for (const k of ['albedo', 'rough', 'emit', 'occ']) code[k] = (all[k] ?? '') + pick(k);
  return (m, n) => { patch(m, code); const was = m.onBeforeCompile, i = N.indexOf(n); m.onBeforeCompile = s => { was(s); s.uniforms.uPart = { value: i }; }; return m; };
}
