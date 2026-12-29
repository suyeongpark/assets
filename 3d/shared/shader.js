import * as THREE from 'three';
import { noiseTex } from './noise.js';
// 재질과 하늘의 셰이더. 모든 재질이 같은 값(U)을 함께 쓰고, 시각이 바뀌면 그 값만 고친다.
export const baseUniforms = S => ({ uN: { value: noiseTex }, uSun: { value: S.sun }, uHor: { value: S.hor }, uZen: { value: S.zen }, uGlow: { value: S.glow }, uCloudCol: { value: new THREE.Vector3() }, uNight: { value: 0 }, uLamp: { value: 0 }, uCity: { value: 0 }, uT: { value: 0 } });
// 시각에 따른 공통 값과 햇빛 색. glow: 구름에 물드는 노을빛의 양
export function follow(U, S, sun, glow = .4) {
  U.uNight.value = S.night; U.uLamp.value = S.lamp; U.uCity.value = S.city; U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, glow).addScaledVector(S.hor, .35).addScalar(.01);
  sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace);
}

// ── GLSL 조각. 숫자는 셰이더에 그대로 들어가므로 '.85'처럼 문자열로 넘긴다
export const H21 = 'float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }\n';
// 먼 공기의 빛깔: 해 쪽일수록 노을빛이 돈다. uLow는 해가 낮은 정도. dim: 노을빛에 곱할 값
export const air = (dim = '') => `vec3 airCol(vec3 v){ vec2 sh=normalize(uSun.xz+1e-5), vh=normalize(v.xz+1e-5); float a=max(dot(vh,sh),0.); return mix(uHor,uGlow,(pow(a,5.)*.34+pow(a,40.)*.22)*(.35+.65*uLow)${dim})*.90; }\n`;
// 거리[단위]에 따라 하늘빛에 묻히는 안개
export const haze = (range, pow, dim = '.85') => `vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/${range},${pow})); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*${dim},f); }\n`;
// 넓이가 없는 면에서 나온 잘못된 값이 빛 번짐을 타고 화면 전체로 퍼지지 않게 막는다
export const FINITE = 'vec3 finite(vec3 c){ return c.r>=0.&&c.g>=0.&&c.b>=0.&&c.r<1e4&&c.g<1e4&&c.b<1e4?min(c,8.):vec3(.04); }\n', useFinite = f => f.replace('clamp(gl_FragColor.rgb,0.,8.)', 'finite(gl_FragColor.rgb)');
// 요철: 높이 hg를 계산하는 code의 기울기로 법선을 흔든다. hs로 세기를 줄일 수도 있다. patch의 bump에 넣는다
//   limit: 두 방향의 기울기 dh(vec2)를 정하는 코드. dg는 hg의 기울기, dpx와 dpy는 이웃한 화소까지의 거리다   flip: 뒷면에서 뒤집을지
export const relief = (code, limit = 'vec2 dh=clamp(dg,-1.5,1.5);', flip = true) => code ? `{ float hg=0., hs=1.; ${code} vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); vec2 dg=vec2(dFdx(hg),dFdy(hg)); ${limit} vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr${flip ? '*(gl_FrontFacing?1.:-1.)' : ''}+1e-9*normal); }` : '';
// 뭉게구름의 짙기
export const cloud = (lo, hi) => `float den(vec2 p){ float a=texture2D(uN,p*.055).r,b=texture2D(uN,p*.19+.3).g,c=texture2D(uN,p*.6+.7).b,d=texture2D(uN,p*1.9).r; return smoothstep(${lo},${hi},a*.55+b*.27+c*.13+d*.07); }\n`;
// 은하수: c에 더한다. 은하 북극과 은하 중심 방향은 공개된 값
export const milkyWay = k => `vec3 e=d*uEq, gp=vec3(-.8676,-.1981,.4560), gc=vec3(-.0549,-.8734,-.4839), gx=cross(gp,gc); float b=dot(e,gp), l=atan(dot(e,gx),dot(e,gc)), cen=exp(-l*l*.55);
    vec2 gu=vec2(l,b)*1.05+.13; float m0=texture2D(uN,gu*.5).r, m1=texture2D(uN,gu*1.3+.2).g, m2=texture2D(uN,gu*3.7+.5).b, wid=.10+.09*cen; float band=exp(-pow(abs(b+(m0-.5)*.06)/wid,1.7)); float rift=smoothstep(.10,.0,abs(b-.015-(m1-.5)*.13))*smoothstep(.30,.62,m1*.6+m2*.4)*(.35+.65*smoothstep(1.7,.2,abs(l-.35)));
    c+=mix(vec3(.50,.60,.86),vec3(.86,.80,.78),cen)*band*(.25+1.3*m1*m2+.6*m2*m2*texture2D(uN,gu*9.).r)*(1.-.85*rift)*(.26+.16*cen)*${k}*uNight*smoothstep(.0,.34,y);`;

// 기본 재질에 GLSL을 끼워 넣고 안개를 바꾸는 함수를 만든다. vW: 월드 위치, vN0: 월드 법선
//   patch(재질, { pars, vpars: 선언   pre: 정점을 옮기기 전, vert: 옮긴 뒤   albedo: 색, emit: 발광, occ: 가려짐, rough: 거칠기, bump: 법선 })
//   vary: 두 셰이더가 나누는 varying   vhead: 정점 셰이더의 선언   at: 끼워 넣을 자리 바꾸기   wrap: 페이지만의 옵션을 위의 옵션으로 푼다. inst(인스턴스일 때), edit(조각 셰이더 고치기)도 돌려줄 수 있다
export const makePatch = ({ uniforms, head, vary = '', vhead = '', at = {}, wrap = o => o }) => {
  const AT = { albedo: 'color_fragment', bump: 'normal_fragment_maps', rough: 'roughnessmap_fragment', emit: 'emissivemap_fragment', occ: 'aomap_fragment', ...at }, after = (src, chunk, code) => src.replace(`#include <${chunk}>`, () => `#include <${chunk}>\n${code}`), both = 'varying vec3 vW; varying vec3 vN0; ' + vary;
  return (m, opt = {}) => {
    const { pars = '', vpars = '', pre = '', vert = '', inst = '', edit, ...code } = wrap(opt);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = after(after(after(s.vertexShader, 'common', both + vhead + '\n' + vpars), 'begin_vertex', pre), 'project_vertex', `{ vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n; ${inst}
      #endif
      vW=(modelMatrix*w).xyz; vN0=normalize(mat3(modelMatrix)*n); ${vert} }`);
      let f = after(s.fragmentShader, 'common', both + '\n' + head + pars); for (const k in code) f = after(f, AT[k], code[k]);
      f = f.replace('#include <fog_fragment>', 'gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);'); s.fragmentShader = edit ? edit(f) : f;
    }; m.customProgramCacheKey = () => JSON.stringify(opt); return m;
  };
};
// 멀리서 한 화소보다 가늘어지는 부재를 법선 쪽으로 부풀려 깜박임을 막는다. pre에 넣고 vary에 'varying float vThin;', vhead에 uPx를 둔다. 재질에서는 부풀린 만큼(vThin) 옅게 한다
//   thin: 부재 반지름, px: 지킬 굵기 [화소], most: 가장 굵게 부풀릴 반지름
export const thicken = (thin, px, most) => 'vThin=1.;' + (thin ? `{ vec4 q=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;
    #endif
    float w=${px.toFixed(2)}*uPx*distance((modelMatrix*q).xyz,cameraPosition), e=max(0.,${most ? `min(w,${most.toFixed(4)})` : 'w'}-${thin.toFixed(4)}); transformed+=normal*e; vThin=${thin.toFixed(4)}/(${thin.toFixed(4)}+e); }` : '');
// 크기를 바꿔 가며 그린 상자(건물)의 면. aS = 가로, 높이, 세로, 난수 -> vB = 면 위의 자리(가로, 높이)와 윗면인지, vR = 난수
export const FACES = { vpars: 'attribute vec4 aS; varying vec3 vB; varying float vR;', vert: 'vB=vec3(abs(normal.x)>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x,(position.y+.5)*aS.y,abs(normal.y)); vR=aS.w;', pars: 'varying vec3 vB; varying float vR;' };

// ── 하늘
export const skyShader = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: 'varying vec3 vD;\n' + fragmentShader });
// 노을, 해, 달, 별, 흐르는 구름. clouds: 구름의 문턱 둘, wind: 흐르는 빠르기, stars: 별의 밝기, moon: 달의 방향, disc: 해와 달의 가장자리(cos)와 달의 밝기, more: c에 더할 빛, below: 지평선 아래
export const skyMaterial = (uniforms, head, { clouds = ['.47', '.76'], wind = 'uT*.010,uT*.004', stars = '5.', moon, disc = ['.99972', '.99988', '.99985', '.99990', '1.6'], more = '', below = 'c=mix(c,uHor*.85,smoothstep(0.,-.03,d.y));' }) => skyShader(uniforms, head + cloud(...clouds) + `
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,sqrt(y));
    c=mix(c,uGlow,(pow(s,4.)*.5+pow(s,40.)*.4)*(.3+.7*exp(-5.*y)));
    vec2 p=d.xz/(y+.13)+vec2(${wind}); float k=den(p), lit=clamp(k-den(p+normalize(uSun.xz+1e-4)*.13)*.75,0.,1.), a=k*smoothstep(0.,.2,d.y)*.85;
    vec3 g=floor(d*210.), f=fract(d*210.)-.5; float r=h21(g.xy+g.z*17.3); float st=step(.985,r)*smoothstep(.34,.0,length(f))*(.7+.3*sin(uT*2.+r*900.))*pow(h21(g.yz+g.x*3.1),3.); c+=vec3(.9,.95,1.)*st*uNight*smoothstep(.04,.35,y)*${stars}*(1.-a);
    c=mix(c,mix(mix(uZen,uHor,.55),uCloudCol,clamp(lit*1.5+.12,0.,1.)),a);
    c+=(uGlow+vec3(.3))*9.*smoothstep(${disc[0]},${disc[1]},s)*smoothstep(-.012,.004,d.y)*(1.-a);
    vec3 mo=normalize(vec3(${moon})); float m=dot(d,mo), q=texture2D(uN,(d.xz+d.y)*7.).r; c+=(vec3(.95,.93,.85)*(.55+q*.6)*smoothstep(${disc[2]},${disc[3]},m)*${disc[4]}+vec3(.10,.12,.18)*pow(max(m,0.),900.))*uNight*(1.-a);
    ${more} ${below} gl_FragColor=vec4(c,1.); }`);
// 가까운 것부터 그리려면 order를 크게 준다: 가려질 하늘은 계산하지 않는다
export const skyMesh = (mat, order = -1, w = 48, h = 32) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, w, h), mat); m.frustumCulled = false; m.renderOrder = order; return m; };
// 고양이의 눈높이에서 보는 풀밭의 밝기(평균 1쯤). 칸마다 끝이 가늘어지는 잎 하나를 두고, 방향과 크기가 다른 다섯 겹을 겹친다. 4m보다 멀면 세 겹만 그린다. 잎은 뿌리가 어둡고 끝이 밝다. 재질의 pars에 넣고, 페이지의 uniforms에 uCat(고양이가 되어 걷는 동안 1)을 둔다. turf(땅의 자리 xz, 카메라와의 거리)
export const TURF = `uniform float uCat; float turf(vec2 p, float cd){
  float v=.46; vec3 z=texture2D(uN,p*.47).rgb; float clump=z.b; vec2 w=(z.rg-.5)*.18;
  for(int i=0;i<5;i++){ float n=float(i); if(n>2.&&cd>4.) break; float a=n*2.4+.5, c=cos(a), s=sin(a); vec2 q=(mat2(c,-s,s,c)*(p+w)+n*vec2(3.7,1.9))*vec2(40.-n*2.6,11.5-n*.9); q.y+=h21(vec2(floor(q.x),n))*7.; vec2 k=floor(q), f=fract(q)-.5; float h=h21(k+n*17.), j=h21(k+n*31.+5.), t=f.y+.5;
    f.x-=(h-.5)*.45+(j-.5)*.8*t*t; float wd=.17*(1.-t*t*.9), e=.05+.035*cd; v=mix(v,(.50+.85*t)*(.72+.56*j),smoothstep(wd+e,wd-e,abs(f.x))*step(.30-.25*clump,h)*smoothstep(0.,.05,t)); }
  return v * 1.12; }`;
