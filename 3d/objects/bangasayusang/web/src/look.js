import * as THREE from 'three';
import { noiseTex } from '../../../../shared/noise.js';
import { makePatch, relief } from '../../../../shared/shader.js';
import { gridTex, GRID } from './pack.js';
// 모든 재질이 함께 쓰는 값
export const U = { uN: { value: noiseTex }, uGilt: { value: 0 }, uSplit: { value: -1 }, uMode: { value: 0 }, uPour: { value: 9 }, uT: { value: 0 }, uCut: { value: new THREE.Vector4(0, 0, 0, 9) }, uG: { value: gridTex }, uGlo: { value: GRID.lo }, uGsz: { value: GRID.size }, uKey: { value: new THREE.Vector3(0, 1, 0) }, uAmb: { value: new THREE.Color() } };
const HEAD = `uniform sampler2D uN; uniform float uGilt,uSplit,uMode,uPour,uT; uniform vec4 uCut; uniform vec3 uKey,uAmb;
vec3 hazed(vec3 c, vec3 w){ return c; }
vec4 tri(vec3 p){ vec3 w=pow(abs(vN0),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(uN,p.zy)*w.x+texture2D(uN,p.xz+.37)*w.y+texture2D(uN,p.xy+.71)*w.z; }
vec4 trr(vec3 p){ vec3 w=pow(abs(vN0),vec3(4.)); w/=w.x+w.y+w.z; const mat2 R=mat2(.80,.60,-.60,.80); return texture2D(uN,R*p.zy)*w.x+texture2D(uN,R*p.xz+.37)*w.y+texture2D(uN,R*p.xy+.71)*w.z; }\n`;
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying vec2 vS;', vhead: '' });
const CUT = 'if(dot(vW,uCut.xyz)>uCut.w) discard;', shine = `{ float a=clamp(vS.x*1.06,0.,1.); vec3 m=mix(vec3(a),vec3(sqrt(a)),diffuseColor.rgb*.55); reflectedLight.indirectDiffuse*=m; float nv=saturate(dot(normal,normalize(vViewPosition))); reflectedLight.indirectSpecular*=mix(m,vec3(1.),.10)*clamp(pow(nv+a,exp2(-16.*roughnessFactor-1.))-1.+a,0.,1.); }`;

// ── 금동. 지금: 닳은 청동 위에 도금이 얼룩으로 남고 깊은 곳은 검붉고 드문드문 녹이 옅게 앉았다. uGilt가 1에 가까울수록 처음의 온전한 도금이다
//   vS.x: 하늘이 보이는 정도, vS.y: 볼록함(.5가 평평함)
const METAL = `float hot=0.; vec3 P=vW; vec4 n1=tri(P*vec3(2.3,1.5,2.3)), n2=trr(P*5.3+.2), n3=tri(P*13.7+.4), n4=trr(P*41.);
float gilt=uSplit<0.?uGilt:gl_FragCoord.x<uSplit?1.:0., wear=smoothstep(.54,.78,vS.y), pit=smoothstep(.46,.22,vS.y), shade=smoothstep(.60,.10,vS.x);
vec4 n5=trr(P*17.+.6); float f=n1.r*.26+n2.g*.24+n3.b*.18+n5.a*.16+n4.r*.16, streak=texture2D(uN,vec2(P.x*4.1+P.z*2.7,P.y*.9)).g;
float low=smoothstep(.02,.50,P.y), keep=f+(streak-.5)*.14-wear*.05-pit*.16-shade*.12-(1.-low)*.07, t0=mix(.36-.06*smoothstep(.55,.8,P.y),-.75,pow(gilt,.75)), film=smoothstep(t0-.10,t0+.42,keep), chip=smoothstep(.52,.86,n4.g*.62+n5.b*.38); film*=1.-chip*.8*(1.-gilt);
vec3 br=mix(vec3(.070,.043,.025),vec3(.150,.096,.050),smoothstep(.28,.74,n2.r*.45+n3.r*.35+n1.b*.2)); br=mix(br,vec3(.36,.225,.110),wear*(.30+.4*n3.g)); br=mix(br,vec3(.040,.016,.010),max(pit*.75,shade*.55)*(1.-.4*n3.b)); br=mix(br,vec3(.115,.040,.022),smoothstep(.46,.80,n3.a*.5+n5.g*.5)*.5);
float vg=smoothstep(.58,.74,n2.a*.30+n5.r*.40+n4.b*.30+shade*.05+.05*smoothstep(.45,.05,P.y)-.08*smoothstep(.55,.8,P.y))*(1.-wear)*(1.-gilt); br=mix(br,mix(vec3(.055,.066,.046),vec3(.110,.128,.088),n4.b),vg*.42);
vec3 au=mix(vec3(.375,.232,.092),vec3(.74,.475,.165),gilt); au*=.86+.28*mix(n4.a,n2.a,.6); au=mix(au,vec3(.30,.13,.045),pit*.40*(1.-.4*gilt)); float gold=mix(.24,.80,film)*(1.-chip*.3)*(1.-gilt)+film*gilt; vec3 col=mix(br,au,gold); col*=mix(mix(vec3(.66,.70,.70),vec3(1.),smoothstep(.10,.50,P.y)),vec3(1.),gilt); float rf=.40+.16*n3.a+.10*n4.r-.08*wear, me=mix(.92,.35,vg*.62);
rf=mix(rf,mix(.385,.31,gilt)+.12*n3.g,gold); rf=mix(rf,.72,(1.-gilt)*max(pit,shade)*.5); me=mix(me,1.,gold);
if(uMode>.5&&uMode<1.5){ col=mix(vec3(.26,.135,.040),vec3(.36,.205,.066),n2.r); col*=.9+.2*n3.g; rf=.44+.1*n3.r; me=0.; }
if(uMode>1.5){ col=mix(vec3(.40,.22,.12),vec3(.62,.38,.20),n2.r*.6+n3.g*.4); col=mix(col,vec3(.13,.09,.07),smoothstep(.5,.7,n2.b*.6+n4.r*.4)*.7); rf=.60; me=.85; }
if(P.y>uPour+.004*sin(P.x*60.+uT*2.)+.003*sin(P.z*73.-uT*1.7)) discard; hot=uPour<8.?exp(-(uPour-P.y)/.16):0.; diffuseColor.rgb=col;`;
// 그림자의 가장자리를 넓고 고르게 번지게 한다. 기본 5번 대신 16번 읽어, 코 밑처럼 좁은 자리에서 그림자 지도의 결이 톱니로 보이지 않는다
const SM = 'shadowmap_pars_fragment', C5 = /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/; if (!C5.test(THREE.ShaderChunk[SM])) console.warn('그림자를 읽는 자리를 찾지 못했다');
THREE.ShaderChunk[SM] = THREE.ShaderChunk[SM].replace(C5, 'shadow=0.; for(int i=0;i<16;i++) shadow+=texture(shadowMap,vec3(shadowCoord.xy+vogelDiskSample(i,16,phi)*radius,shadowCoord.z)); shadow=smoothstep(0.,1.,shadow*.0625);');
// 아주 센 반짝임은 화면에 옮기기 전에 눌러 둔다(그대로 두면 가장자리에서 여러 표본을 평균 내도 밝은 쪽이 이겨 계단이 남는다)
const calm = f => f.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,1.4+1.8*(1.-exp(-(outgoingLight-1.4)/1.8)),step(1.4,outgoingLight));\n#include <opaque_fragment>');
export const bronze = patch(new THREE.MeshStandardMaterial({ metalness: 1, roughness: .5, side: THREE.DoubleSide }), {
  vpars: 'attribute vec2 aS;', vert: 'vS=aS;', pars: '', albedo: CUT + METAL, rough: 'roughnessFactor=rf;', occ: shine, emit: 'totalEmissiveRadiance+=vec3(1.5,.36,.05)*hot*hot*1.7+vec3(.45,.05,.005)*hot;',
  bump: relief('hg=(n4.r*.00012+n3.g*.00026)*(1.-.5*gilt*(1.-step(.5,uMode)))-chip*.00005*(1.-gilt);', 'vec2 dh=clamp(dg,-.0008,.0008);'), edit: f => calm(f).replace('#include <metalnessmap_fragment>', 'float metalnessFactor=me;') });
const depthMat = test => { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uCut = U.uCut; s.uniforms.uPour = U.uPour; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform vec4 uCut; uniform float uPour;').replace('void main() {', `void main() {\nif(${test}) discard;`); }; m.customProgramCacheKey = () => test; return m; };
export const depth = depthMat('dot(vW,uCut.xyz)>uCut.w||vW.y>uPour'), moldDepth = depthMat('vW.z>.012');

// ── 내형토와 거푸집의 흙: 굵은 모래와 짧게 자른 짚이 섞였다
const CLAY = `vec4 n2=trr(P*5.3), n3=tri(P*15.), n4=trr(P*47.); vec3 col=mix(vec3(.052,.034,.022),vec3(.100,.070,.045),n2.r*.6+n3.g*.4); vec4 n5=tri(P*29.3+.7); col*=.72+.56*(n4.g*.5+n5.r*.5); col=mix(col,vec3(.17,.145,.11),smoothstep(.60,.78,n4.r*.45+n5.b*.35+n3.a*.2)*.28); vec2 q=vec2(P.y+P.x*.6+P.z*.3,P.x-P.y*.4+P.z*.7)*vec2(12.,64.); float st=smoothstep(.62,.80,texture2D(uN,q*vec2(.13,.19)+n2.r*.12).b)*smoothstep(.45,.62,n2.a*.5+n3.b*.5); col=mix(col,vec3(.135,.10,.05),st*.4);`;
export const clay = patch(new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }), { vert: 'vS=vec2(1.);', albedo: CUT + 'vec3 P=vW;' + CLAY + 'diffuseColor.rgb=col;', bump: relief('hg=n4.g*.0006+n3.r*.0008+st*.0003;') });
export const mold = patch(new THREE.MeshStandardMaterial({ roughness: .97, side: THREE.DoubleSide }), { vert: 'vS=vec2(1.);', albedo: 'if(vW.z>.012) discard; vec3 P=vW;' + CLAY + 'diffuseColor.rgb=col*vec3(.92,.86,.80);', bump: relief('hg=n4.g*.0012+n3.r*.0022+n2.g*.004;', 'vec2 dh=clamp(dg,-.004,.004);') });
export const iron = patch(new THREE.MeshStandardMaterial({ roughness: .6, metalness: .75 }), { vert: 'vS=vec2(1.);', albedo: 'vec3 P=vW; vec4 n3=tri(P*13.), n4=trr(P*43.); vec3 col=mix(vec3(.085,.082,.084),vec3(.125,.062,.034),smoothstep(.44,.68,n3.r*.6+n4.g*.4)); diffuseColor.rgb=col;', rough: 'roughnessFactor=.5+.35*n3.r;' });
export const cord = patch(new THREE.MeshStandardMaterial({ roughness: .95 }), { vert: 'vS=vec2(1.);', albedo: 'diffuseColor.rgb=vec3(.20,.145,.080)*(.6+.8*tri(vW*90.).r);' });

// ── 자른 면. 거리 그림에서 겉면까지의 거리를 읽어 청동, 내형토, 쇠심을 칠한다. uR: 쇠심 토막들(앞의 셋이 자리, 넷째가 반굵기)
export const NR = 34; U.uRa = { value: Array.from({ length: NR }, () => new THREE.Vector4(0, -9, 0, 0)) }; U.uRb = { value: Array.from({ length: NR }, () => new THREE.Vector4(0, -9, 0, 0)) }; U.uThick = { value: .01 }; U.uSolid = { value: 0 }; U.uSx = { value: 1 };
const FACE = (move = '') => `vec3 P=vW${move}; vec3 g=(P-uGlo)/uGsz; if(g.x<0.||g.y<0.||g.z<0.||g.x>1.||g.y>1.||g.z>1.) discard; float d=(texture(uG,g).r*255.-128.)/127.*.016; if(d>-.0002) discard; float me=0., rf=.95;`;
export const face = patch(new THREE.MeshStandardMaterial({ metalness: 1, side: THREE.DoubleSide }), { vert: 'vS=vec2(1.);', pars: `precision highp sampler3D; uniform sampler3D uG; uniform vec3 uGlo,uGsz; uniform vec4 uRa[${NR}],uRb[${NR}]; uniform float uThick,uSolid;`,
  albedo: FACE() + CLAY + `float iro=1.; for(int i=0;i<${NR};i++){ vec3 a=uRa[i].xyz, b=uRb[i].xyz-a, q=P-a; float t=clamp(dot(q,b)/max(dot(b,b),1e-8),0.,1.); vec3 o=abs(q-b*t); float r=uRa[i].w; iro=min(iro,(uRb[i].w>.5?max(o.x,o.z):length(o))-r); }
  if(d>-uThick||uSolid>.5){ float s=texture2D(uN,P.xy*vec2(6.,60.)+P.z*31.).r; col=mix(vec3(.42,.235,.110),vec3(.62,.38,.19),s*.6+n4.r*.4); col=mix(col,vec3(.09,.05,.03),smoothstep(.72,.92,n4.b)*.5); me=1.; rf=.34+.2*s; if(d>-.0004) col=vec3(.66,.44,.16); } else { col*=.62; col*=.55+.45*smoothstep(uThick,uThick+.004,-d); if(iro<0.){ col=mix(vec3(.115,.112,.115),vec3(.17,.078,.036),smoothstep(-.0016,0.,iro)); me=.8; rf=.45; } else col*=.6+.4*smoothstep(0.,.0022,iro); } diffuseColor.rgb=col;`,
  rough: 'roughnessFactor=rf;', edit: f => f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=me;'), bump: relief('hg=me>.5?0.:n4.g*.0004;') });
