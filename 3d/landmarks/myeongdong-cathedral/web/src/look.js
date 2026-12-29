import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, makePatch, thicken } from '../../../../shared/shader.js';
import { lightField, lit } from '../../../../shared/street.js';
import { bytes, gunzip } from '../../../../shared/stage.js';
import raw from './light.bin.gz?b64';
export const V3 = (...a) => new THREE.Vector3(...a);
// ── 성당 안의 간접광: 1.25m마다 여섯 방향에서 오는 빛. light.py가 미리 셈한 것
async function probes() {
  const buf = await gunzip(bytes(raw)), n0 = new Uint32Array(buf, 0, 1)[0], D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), [, o, c] = D.e, [nx, ny, nz] = D.n, t = new THREE.Data3DTexture(new Uint8Array(buf, 4 + n0 + o, c), nx, ny, nz * 6); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return { t, D };
}
export const { t: probe, D: PD } = await probes();
// 모든 재질이 함께 쓰는 값. uSunC 햇빛, uSnow 겨울에 쌓인 눈, uGM 색유리를 해 쪽에서 본 그림, uSM 그 그림의 자리, uW 간접광 네 갈래의 세기, uDry (마름, 단풍, 겨울), uIn 카메라가 성당 안에 있는지, uCat 고양이가 되어 걷는 동안 1, uCut 단면을 자르는 자리, uBuild 짓는 정도, uXmas 성탄
export const U = { ...baseUniforms(S), uCat: { value: 0 }, uSunC: { value: V3() }, uPx: { value: .001 }, uDry: { value: V3() }, uSnow: { value: 0 }, uGM: { value: null }, uSM: { value: new THREE.Matrix4() }, uPr: { value: probe }, uWa: { value: V3() }, uWb: { value: V3() }, uWc: { value: V3() }, uWd: { value: V3() }, uIn: { value: 0 }, uCut: { value: 99 }, uBuild: { value: 99 }, uXmas: { value: 0 }, uGlass: { value: null }, uHour: { value: 12 } };
const mx = PD.mx.map(v => v.toFixed(3)), [nx, ny, nz] = PD.n;
// 점 p에서 방향 n으로 받는 간접광
export const AMB = `uniform highp sampler3D uPr; uniform vec3 uWa,uWb,uWc,uWd;
vec4 prb(vec3 q, float d){ return texture(uPr,vec3(q.xy,(clamp(q.z,.5,${nz}.-.5)+d*${nz}.)/${nz * 6}.)); }
vec3 amb(vec3 p, vec3 n){ vec3 m=vec3(p.x,-p.z,p.y), q=(m-vec3(${PD.o.join('.,').replace(/(\.\d+)\./g, '$1')}))/${PD.st}+.5; q.xy=clamp(q.xy,vec2(.5),vec2(${nx}.-.5,${ny}.-.5))/vec2(${nx}.,${ny}.); vec3 u=vec3(n.x,-n.z,n.y), w=u*u;
  vec4 a=prb(q,u.x>0.?0.:1.), b=prb(q,u.y>0.?2.:3.), c=prb(q,u.z>0.?4.:5.); vec4 e=(a*a*w.x+b*b*w.y+c*c*w.z)*vec4(${mx.join(',')})+vec4(.0022,.0022,.001,.004); return uWa*e.x+uWb*e.y+uWc*e.z+uWd*e.w; }
uniform sampler2D uGM; uniform mat4 uSM;
vec3 stain(vec3 w, float l){ vec4 c=uSM*vec4(w,1.); if(c.x<0.||c.y<0.||c.x>1.||c.y>1.) return vec3(1.); return textureLod(uGM,c.xy,l).rgb; }
`;
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uDry; uniform float uSnow,uNight,uLamp,uCity,uT,uPx,uIn,uXmas;
${H21}${haze('5200.', '1.3')}`;
// 그늘진 곳이 남색으로 가라앉지 않게 둘레에서 되비친 햇빛을 조금 더한다. 밤에는 언덕의 등불이 은은하게 든다
const LIGHT = '{ float up=normalize(vN0).y; totalEmissiveRadiance+=diffuseColor.rgb*(uSunC*vec3(1.1,.98,.76)*(.055+.03*max(up,0.))+vec3(1.,.72,.44)*uLamp*.05+uGlow*max(dot(normalize(vN0),normalize(vec3(uSun.x,.15,uSun.z))),0.)*.16*(1.-uNight)*smoothstep(.45,.05,uSun.y)); }';
// 성당 안: 하늘빛 대신 미리 셈한 간접광을 쓰고, 햇빛에는 색유리의 빛깔을 입힌다
const ROOM = `{ vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz), vv=normalize(cameraPosition-vW), rr=reflect(-vv,wn); vec3 dc=diffuseColor.rgb*(1.-metalnessFactor); float fr=pow(1.-max(dot(vv,wn),0.),5.); vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
  totalEmissiveRadiance+=dc*amb(vW+wn*.45,wn)+amb(vW+rr*1.2,rr)*(f0+(vec3(1.-roughnessFactor)-f0*(1.-roughnessFactor))*fr)*(1.1-.55*roughnessFactor); }`;
// 바깥 벽이 방 안으로 드러난 곳은 안의 빛으로 비춘다
const SHELL = 'bool shIn=uIn>.5&&vW.x>9.2&&vW.x<61.&&abs(vW.z)<12.95&&vW.y>.6&&vW.y<17.4; if(shIn){ vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz); totalEmissiveRadiance=diffuseColor.rgb*amb(vW+wn*.45,wn); }';
const TINT = 'if(uSunC.r>.001){ vec3 st=stain(vW,1.7); reflectedLight.directDiffuse*=st; reflectedLight.directSpecular*=st; } else { reflectedLight.directDiffuse*=0.; reflectedLight.directSpecular*=0.; } reflectedLight.indirectDiffuse*=0.; reflectedLight.indirectSpecular*=0.;';
// 자르기와 짓기(CUT). uStep: 짓는 동안 x에서 y까지의 때에 높이 z에서 w까지 올라온다. 잘린 벽의 속은 빗금으로 채운다
export const POCHE = '#if defined(CUT)&&!defined(PANE)\n if(!gl_FrontFacing&&uCut<90.){ gl_FragColor.rgb=mix(vec3(.30,.085,.05),vec3(.36,.11,.065),step(.5,fract((gl_FragCoord.x+gl_FragCoord.y)*.09)))*(.35+.65*uNight+.9*(1.-uNight)); }\n#endif\n';
const SLICE = '#ifdef CUT\n if(uCut<90.&&-vW.z<uCut) discard; if(uBuild<90.&&(uBuild<uStep.x||vW.y>mix(uStep.z,uStep.w,clamp((uBuild-uStep.x)/max(uStep.y-uStep.x,.001),0.,1.))+.3*h21(floor(vec2(vW.x+vW.z,vW.x-vW.z)*2.2)))) discard;\n#endif\n';
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 부풀리고 그만큼 옅게 한다   room: 성당 안   raw: 빛을 더하지 않는다
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin; varying vec2 vQm;', vhead: 'uniform float uPx,uT; uniform sampler2D uN;', wrap: ({ thin = 0, px = .5, most, room, shell, pars = '', slice, edit, ...o }) => ({
  ...o, pars: (room || shell ? AMB : '') + (slice ? 'uniform float uCut,uBuild; uniform vec4 uStep;\n' : '') + pars, emit: (room ? ROOM : LIGHT) + (o.emit || '') + (shell ? SHELL : ''), occ: (room ? TINT : shell ? 'if(shIn){ reflectedLight.directDiffuse*=0.; reflectedLight.directSpecular*=0.; reflectedLight.indirectDiffuse*=0.; reflectedLight.indirectSpecular*=0.; }' : '') + (o.occ || ''), pre: 'vQm=uv; ' + (o.pre || '') + thicken(thin, px, most),
  edit: f => { if (slice) f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + SLICE).replace('#include <tonemapping_fragment>', '#include <tonemapping_fragment>\n' + POCHE); return edit ? edit(f) : f; }
}) });
export const plain = (o, p) => patch(new THREE.MeshStandardMaterial(o), p), light = lightField(), std = lit(plain, light);
// 밤의 사람: 바닥에서 되비친 빛을 받아 검은 머리와 옷도 조금은 보인다
export const folk = (o, p = {}) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=max(diffuseColor.rgb,vec3(.10,.095,.10))*vec3(1.,.82,.62)*uLamp*(.16+.08*normalize(vN0).y);' });
export const folkIn = (o, p = {}) => plain(o, { ...p, room: true });
// 고양이: 밖에서는 사람과 같은 빛을, 안에서는 방의 간접광을 받는다
export const fur = (o, p = {}) => folk(o, { ...p, shell: true });
export const road = (o, p = {}) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=(diffuseColor.rgb+.012)*vec3(1.,.80,.58)*uLamp*.14;' });
export const leaf = (o, p = {}) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.66)*uLamp*.20*(.65-.25*normalize(vN0).y)*exp(-distance(vW,cameraPosition)*.002);' });
