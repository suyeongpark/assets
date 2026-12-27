import * as THREE from 'three';
import glb from '../../ddp.glb?gz';
import { loadGlb } from '../../../../shared/stage.js';
import { patch, kit, SHOW } from './look.js';
import { paint } from './city.js';
import { light, POOL } from './town.js';
import { lit } from '../../../../shared/street.js';
import { G } from './site.js';
// 건물과 공원: Blender에서 만든 모델에 표면 무늬와 밤 조명을 입힌다. 점 색(vColor)은 ddp.py가 구운 '하늘이 보이는 정도'다
const UVS = { vpars: 'varying vec2 vA;', vert: 'vA=uv;', pars: 'varying vec2 vA;' }; // vA.x가 500보다 크면 벽을 따라간 거리(+1000)다. ddp.py의 grid() 참고
const AO = 'float ao=clamp(vColor.r,0.,1.); diffuseColor.rgb/=max(vColor.rgb,vec3(.02)); float cd=distance(vW,cameraPosition);';
// 돌과 콘크리트의 그늘: 파란 하늘빛을 눌러 돌빛을 살린다
const OCC = 'reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=mix(ao*ao,ao,.35);';
// 면을 따라 편 좌표: 얼룩이 벽에서 비스듬히 늘어나지 않게 한다
const FLAT = 'vec2 t9=normalize(vec2(-vN0.z,vN0.x)+1e-4), gp=abs(vN0.y)>.6?vW.xz:vec2(vA.x>500.?vA.x:dot(vW.xz,t9),vW.y);';
const WARM = k => `vec3 wt=mix(vec3(1.),vec3(1.34,.97,.70),${k}*(1.+.4*max(vN0.y,0.))*(1.-uNight)); reflectedLight.indirectDiffuse*=wt; reflectedLight.indirectSpecular*=wt;` + OCC;
// 외피의 패널: 한 칸 1.42 x 1.18m. 어떤 칸은 넷으로 나뉘고, 모여 있는 몇몇 칸은 구멍 뚫린 패널이다
// dm은 그 자리에서 잰 한 칸의 실제 크기[m]다. 칸이 늘어난 곳에서도 이음선의 굵기를 지킨다
const PANEL = `vec2 P=vMapUv*8., id=floor(P), pf=P-id; float r0=h21(id), seamK=vX.x, low=texture2D(uN,id*.0131).r, mid=texture2D(uN,id*.047+.3).g; bool sub=seamK<.02&&h21(id+31.)<.20+.35*smoothstep(.5,.75,mid); bool perf=seamK<.02&&h21(id+77.)<smoothstep(.44,.80,low*.55+mid*.45)*.75;
  vec3 wx=dFdx(vW), wy=dFdy(vW); float m0=dot(wx,wx), m1=dot(wx,wy), m2=dot(wy,wy), mk=max(m0*m2-m1*m1,1e-14); vec2 jx=dFdx(P), jy=dFdy(P), dm=clamp(1./sqrt(max((jx*jx*m2-2.*jx*jy*m1+jy*jy*m0)/mk,vec2(1e-4))),vec2(.7,.7),vec2(3.,2.)), sc=vec2(1.); if(sub){ sc=vec2(2.); vec2 q=floor(pf*2.); r0=h21(id*2.+q+.5); pf=pf*2.-q; if(h21(id+13.)<.4) perf=perf&&r0<.6; } vec2 e=(.5-abs(pf-.5))*dm/sc; float ed=min(e.x,e.y), px=length(fwidth(vW))*.72, lw=max(.011,px*.55), seam=(1.-smoothstep(lw*.55,lw*1.45,ed))*min(1.,.018/lw+.25);
  vec2 hg=pf*dm/sc/.054, hf=fract(hg)-.5; float hv=smoothstep(.022,.006,px)*step(.05,ed), hole=perf?mix(.24*smoothstep(.6,.1,px),1.-smoothstep(.24,.32,length(hf)),hv)*step(.05,ed):0.;`;
const SKIN = {
  vpars: 'attribute vec2 uv1; varying vec2 vX;', vert: 'vX=uv1;', pars: 'varying vec2 vX;' + SHOW,
  albedo: AO + PANEL + `diffuseColor.rgb=vec3(.655,.668,.682)*(.955+.09*r0)*(.96+.08*texture2D(uN,vW.xz*.03+vW.y*.02).r); diffuseColor.rgb*=1.-.68*seam; diffuseColor.rgb*=1.-.86*hole; if(perf) diffuseColor.rgb*=.93;`,
  rough: 'roughnessFactor=.30+.10*r0+.30*seam+.35*hole;', metal: 'metalnessFactor=mix(.92,.2,max(seam,hole));',
  bump: 'normal=normalize(normal+(vec3(h21(id+3.),h21(id+5.),h21(id+9.))-.5)*.010);', occ: 'ao=.3+.7*ao;' + OCC,
  emit: `float hh=(1.-vX.y)*40., side=1.-abs(vN0.y), up=max(vN0.y,0.);
    float ph=h21(id+floor(vec2(uT*.05+r0*7.))); float leak=perf?(.35+.65*ph)*(.55+.45*sin(uT*.35+r0*40.)):0.; vec3 lc=mix(vec3(1.,.84,.62),vec3(.86,.93,1.),smoothstep(.55,.9,r0)*.7);
    float glowL=mix(.24,hole*2.6,hv)*step(.03,ed);
    vec3 E=lc*leak*glowL*(1.-.35*uShow)*1.35;
    float wash=exp(-hh*.15)*(.30+.70*side)*1.35+.05*exp(-hh*.05)*side+smoothstep(0.,-.8,vN0.y)*.16*exp(-hh*.045); float spot=.72+.28*cos(P.x*.92); E+=diffuseColor.rgb*vec3(1.,.77,.47)*wash*mix(1.,spot,exp(-hh*.35))*(1.-.84*uShow)*1.25;
    if(uShow>.003){ vec3 s=show(P,vW); E+=s*diffuseColor.rgb*1.75*(1.-seam*.6)*(1.-.62*smoothstep(.55,.98,up))*(.62+.38*side)*mix(1.,.55,smoothstep(-.3,-.95,vN0.y))*uShow; }
    totalEmissiveRadiance+=E*uLamp;` };
const lampy = 'vec3(1.,.80,.54)*uLamp';
// 외벽에서 번져 나온 빛이 바닥에 비친다
const SPILL = 'vec3 spill=(mix(vec3(1.,.82,.56)*.5,pal(uT*.02+vW.x*.004+vW.z*.003)*.9,uShow*.8)*smoothstep(.98,.45,ao)+vec3(1.,.80,.56)*.10)*uLamp+rose(vW);';
const GRASS = k => AO + `float g0=texture2D(uN,vW.xz*.021).r, g1=texture2D(uN,vW.xz*.19).g, g2=texture2D(uN,rot(.7)*vW.xz*.83).b, g3=texture2D(uN,rot(1.9)*vW.xz*2.3).r, nr=smoothstep(60.,6.,cd); diffuseColor.rgb=mix(${k ? 'vec3(.150,.135,.050),vec3(.075,.105,.032)' : 'vec3(.110,.150,.036),vec3(.052,.098,.020)'},smoothstep(.3,.72,g0*.5+g1*.5))*(.74+.36*g2)*(1.+(g3-.5)*.4*nr); ao=min(ao+.08,1.);`;
const PAVE = (sx, sy, a) => `vec2 bq=${a ? `rot(${a})*` : ''}vW.xz/vec2(${sx},${sy}); float bp=length(fwidth(bq)); bq.x+=.5*mod(floor(bq.y),2.); vec2 bi=floor(bq), bf=fract(bq); float jl=1.-smoothstep(.0,.03+bp,min(min(bf.x,1.-bf.x)*${sx}/${sy},min(bf.y,1.-bf.y))); float jf=smoothstep(.40,.10,bp); jl*=jf; float br=mix(.5,h21(bi),jf);`;
const LOOK = {
  Skin: SKIN, SkinRim: { albedo: AO, occ: OCC, emit: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.62)*uLamp*.10;` },
  Grass: { albedo: GRASS(1), occ: OCC, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.5,.6,.9)*uLamp*.16+diffuseColor.rgb*vec3(1.,.85,.6)*uLamp*.10;' }, Lawn: { albedo: GRASS(0), occ: OCC, emit: SPILL + 'totalEmissiveRadiance+=diffuseColor.rgb*(spill*.8+rose(vW)*1.6+vec3(1.,.80,.52)*uLamp*.42);' },
  // 노출콘크리트: 거푸집 이음선, 콘 구멍, 물 자국
  Concrete: { ...UVS, albedo: AO + FLAT + `vec2 t2=t9; float al=vA.x>500.?vA.x:dot(vW.xz,t2), wl=vA.x>500.?smoothstep(.12,.3,1.-abs(vN0.y)):smoothstep(.45,.8,1.-abs(vN0.y)); vec2 cq=wl>.5?vec2(al/3.6,vW.y/1.8+.1):vW.xz/3.6, cf=fract(cq); float cp=length(fwidth(cq)), cj=(1.-smoothstep(.004,.010+cp,min(min(cf.x,1.-cf.x),min(cf.y,1.-cf.y)*.5)))*smoothstep(.5,.06,cp); vec2 hq=fract(cq*vec2(3.,2.))-.5; float tie=smoothstep(.055,.035,length(hq*vec2(1.2,.9)))*smoothstep(.10,.02,cp)*wl; float s0=texture2D(uN,vec2(al*.11,vW.y*.02)).r, s1=texture2D(uN,gp*.04).g, s2=texture2D(uN,gp*.29).b; diffuseColor.rgb=vec3(.445,.425,.395)*(.70+.30*s1+.18*s2+.16*s0*wl)*(1.-.36*cj)*(1.-.5*tie);`, rough: 'roughnessFactor=.78;', occ: WARM('.55'), emit: SPILL + `totalEmissiveRadiance+=diffuseColor.rgb*(spill*.9+vec3(1.,.78,.48)*uLamp*.55*smoothstep(-2.,-8.,vW.y));` },
  Paving: { albedo: AO + PAVE('1.2', '.6', '.55') + 'float p0=texture2D(uN,vW.xz*.05).r; diffuseColor.rgb=mix(vec3(.315,.307,.293),vec3(.235,.231,.224),step(.74,br)*jf*.8)*(.78+.20*br+.24*p0)*(1.-.60*jl);', rough: 'roughnessFactor=.80-.12*p0;', occ: WARM('.45'), emit: SPILL + 'totalEmissiveRadiance+=diffuseColor.rgb*(spill+vec3(1.,.76,.46)*uLamp*.16)*1.3;' + POOL },
  Plaza: { albedo: AO + PAVE('1.2', '1.2', '-.42') + 'float p0=texture2D(uN,vW.xz*.05).r; diffuseColor.rgb=vec3(.50,.495,.48)*(.82+.12*br+.2*p0)*(1.-.34*jl);', rough: 'roughnessFactor=.62-.14*p0;', occ: WARM('.45'), emit: SPILL + 'totalEmissiveRadiance+=diffuseColor.rgb*(spill*1.15+vec3(1.,.80,.54)*uLamp*.20);' },
  // 성돌: 켜마다 높이와 길이가 다른 돌
  Stone: { ...UVS, albedo: AO + `${FLAT} float wl=step(500.,vA.x); vec2 sq=vA-vec2(1000.,0.); float yy=sq.y/.52+.16*sin(sq.y*2.3+1.), row=floor(yy), wd=.62+.45*h21(vec2(row,3.)), xx=sq.x/wd+h21(vec2(row,8.))*7.; xx+=.13*sin(xx*2.1+row); vec2 si=vec2(floor(xx),row), sf=vec2(fract(xx),fract(yy)); float sp=length(fwidth(sq))/.5; sf+=(texture2D(uN,vA*.21).rg-.5)*.05; float sj=(1.-smoothstep(.015,.055+sp,min(min(sf.x,1.-sf.x)*wd/.5,min(sf.y,1.-sf.y))))*smoothstep(1.,.15,sp)*wl, sr=mix(.5,h21(si),smoothstep(1.4,.3,sp)*wl), s1=texture2D(uN,gp*.045).g, s2=texture2D(uN,gp*.27).b; diffuseColor.rgb=mix(vec3(.47,.43,.355),vec3(.60,.58,.54),sr)*(.60+.34*s1+.30*s2)*(1.-.50*sj);`, occ: WARM('1.'), emit: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.44)*uLamp*(.16+.75*(1.-abs(vN0.y))*exp(-max(vW.y+4.6,0.)*.22))+diffuseColor.rgb*rose(vW-vec3(vN0.x,0.,vN0.z)*-2.5)*exp(-max(vW.y+3.4,0.)*.5);` },
  StoneFloor: { albedo: AO + `vec2 q=vW.xz/vec2(1.05,.82)+.10*vec2(texture2D(uN,vW.xz*.031).r,texture2D(uN,vW.xz*.027).g); q.y+=.12*sin(q.y*2.1); q.x+=.37*floor(q.y); vec2 sf=fract(q), si=floor(q); float sp=length(fwidth(q)), sj=1.-smoothstep(.02,.055+sp,min(min(sf.x,1.-sf.x),min(sf.y,1.-sf.y))); diffuseColor.rgb=mix(vec3(.42,.375,.30),vec3(.56,.53,.47),h21(si))*(.62+.55*texture2D(uN,vW.xz*.7).g)*(1.-.6*sj);`, occ: WARM('1.'), emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.44)*uLamp*.30;' },
  Soil: { albedo: AO + 'diffuseColor.rgb*=.55+.7*texture2D(uN,vW.xz*.16).r+.2*texture2D(uN,vW.xz*1.3).g;', occ: OCC, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.44)*uLamp*.35;' },
  Granite: { ...UVS, albedo: AO + '' + FLAT + ' float q0=texture2D(uN,gp*.06).g, q1=texture2D(uN,gp*.31).b; diffuseColor.rgb=mix(vec3(.50,.465,.395),vec3(.625,.60,.545),vA.x>1.?.5:clamp(vA.x,0.,1.))*(.66+.36*q0+.22*q1);', occ: WARM('1.'), emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.78,.48)*uLamp*.32;' },
  White: { albedo: AO + 'diffuseColor.rgb*=.80+.28*texture2D(uN,vW.xz*.4+vW.y*.13).r;', occ: OCC, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.58)*uLamp*.13;' },
  // 유리: 세로 살은 벽을 따라간 거리로 그린다. 밤에는 안쪽이 밝다
  Glass: { ...UVS, albedo: AO + `float al=vA.x>500.?vA.x:0., gm=vA.x>500.?1.-smoothstep(.035,.05+fwidth(al),abs(fract(al/1.5)-.5)*1.5):0., gr=h21(vec2(floor(al/1.5),2.)); diffuseColor.rgb=mix(vec3(.21,.25,.275)*(.9+.2*gr)*mix(.7,1.,ao),vec3(.33),gm);`, rough: 'roughnessFactor=mix(.06,.4,gm);', occ: 'reflectedLight.indirectSpecular*=mix(.65,1.,ao);', emit: `float fl=.35+.65*texture2D(uN,vec2(al*.037,vW.y*.09)).r; totalEmissiveRadiance+=vec3(1.,.82,.56)*fl*(.75+.5*gr)*(1.-.85*gm)*uLamp*.62;` },
  Steel: { albedo: AO, occ: OCC, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.85,.65)*uLamp*.10;' }, Lamp: { albedo: AO, emit: 'totalEmissiveRadiance+=vec3(1.,.93,.80)*uLamp*1.6;' }, Dark: { albedo: AO }, Tactile: { albedo: AO }
};
// 외피와 잔디 지붕은 따로, 가로등 빛을 받는 바닥 셋과 나머지는 셰이더 하나씩에 담는다. 여러 자리에서 쓰는 값은 고르기 전에 만들어 둔다
const FLOORS = ['Paving', 'Plaza', 'Lawn'], ALONE = ['Skin', 'Grass'], SHARED = { ...UVS, albedo: AO + 'float p0=0., al=0., gm=0., gr=0.;\n' }, strip = c => c.replace(AO, '').replace('float p0=', 'p0=').replace(/^float al=(.*), gm=/, 'al=$1, gm=');
const set = f => kit(Object.fromEntries(Object.entries(LOOK).filter(([n]) => f(n)).map(([n, o]) => [n, { ...o, albedo: strip(o.albedo) }])), SHARED), floorKit = set(n => FLOORS.includes(n)), restKit = set(n => !FLOORS.includes(n) && !ALONE.includes(n));
export async function loadBuilding(scene) {
  const g = await loadGlb(glb, true), inner = [];
  g.scene.traverse(m => {
    if (!m.isMesh) return; const t = m.material, n = t.name.split('.')[0]; if (n.startsWith('In')) { inner.push(m); return; } m.castShadow = !/Paving|Plaza|Grass|Lawn|Soil|Floor/.test(n); m.receiveShadow = true; t.emissive.set(0); t.side = n === 'Skin' || n === 'Grass' ? THREE.FrontSide : THREE.DoubleSide; t.shadowSide = THREE.DoubleSide;
    if (n === 'Glass') { t.roughness = .07; t.metalness = .92; } if (/Lawn|Grass/.test(n)) t.envMapIntensity = .7;
    if (n !== 'Skin') { t.map = null; } if (FLOORS.includes(n)) { floorKit(t, n); lit(() => t, light)(); return; } if (LOOK[n] && !ALONE.includes(n)) { restKit(t, n); return; }      // 바닥은 가로등 빛도 받는다
    const { metal = '', ...o } = LOOK[n] ?? {}; patch(t, metal ? { ...o, edit: f => f.replace('#include <map_fragment>', '').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + metal) } : o);
  }); inner.forEach(m => m.removeFromParent()); scene.add(g.scene);
  // 안을 그리지 않을 때 두 문을 막는 어두운 유리
  const shut = new THREE.Group(); for (const k of [7, 5]) { const [x, y, nx, ny, z, w, h] = G.doors[k], m = new THREE.Mesh(new THREE.PlaneGeometry(w - .3, h), paint({ color: 0x1a2226, roughness: .07, metalness: .9 }, 'door')); m.position.set(x - nx * .52, z + h / 2, -(y - ny * .52)); m.rotation.y = Math.atan2(nx, -ny); shut.add(m); } scene.add(shut); return { root: g.scene, inner, shut };
}
