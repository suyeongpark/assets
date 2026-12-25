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
// 거리[단위]에 따라 하늘빛에 묻히는 안개
export const haze = (range, pow, dim = '.85') => `vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/${range},${pow})); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*${dim},f); }\n`;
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
