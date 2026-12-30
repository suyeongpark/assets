import * as THREE from 'three';
import glb from '../../sungnyemun.glb?gz';
import { loadGlb } from '../../../../shared/stage.js';
import { RINGF, patch } from './look.js';
import { ROOM, RIN, ROCC } from './room.js';
import { keep } from './solid.js';
// ── 문: Blender에서 만든 모델. 같은 조각은 묶어 한 번에 그리고, 밤에는 등줄로 비춘다
const GOLDEN = 'vec3 lt=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15)))*1.15+.02,.30);', NN = 'vec3 nn=normalize(vN0)*(gl_FrontFacing?1.:-1.); float ul=upl(vW,nn);', DAY = 'totalEmissiveRadiance+=diffuseColor.rgb*uHor*(1.-uNight)*', LIT = NN + GOLDEN + 'totalEmissiveRadiance+=lt*uTw*(ul*2.7+.06)*uLamp;';
// 홍예 안과 용 그림은 천장 밑 등이 비춘다
const INSIDE = 'float ih=step(abs(vW.x),3.1)*step(abs(vW.z),6.4)*step(vW.y,6.2);', STONE = NN + GOLDEN + INSIDE + 'totalEmissiveRadiance+=lt*uTw*(ul*2.2+.05+ih*(.22+.30*exp(-pow(vW.z*.5,2.))))*uLamp;' + DAY + '.16*ih;', FLOOR = NN + 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*(ul*1.7+.10)+vec3(.05,.07,.12)*.8)*uLamp;';
const EMIT = { Tile: NN + 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*ul*1.7+vec3(.16,.20,.32)*.5)*uLamp;', Lamp: 'totalEmissiveRadiance+=mix(vec3(1.,.8,.52),uTw,.35)*uLamp*(vW.y>7.4&&vW.y<13.2&&abs(vW.x)<9.?1.1:5.);', Deco: LIT + DAY + '.10;', Ceiling: 'totalEmissiveRadiance+=diffuseColor.rgb*mix(uTw,vec3(1.,.85,.62),.5)*uLamp*1.35;' + DAY + '.85;', Blocks: STONE, Brick: STONE, Granite: STONE, Sand: FLOOR, Paver: FLOOR, Grass: FLOOR };
const TINT = { Grass: 'float gn=texture2D(uN,vW.xz*.043).r, gm=texture2D(uN,vW.zx*.171+.3).g, gk=texture2D(uN,mat2(.8,.6,-.6,.8)*vW.xz*.37).b*.5+texture2D(uN,mat2(.6,-.8,.8,.6)*vW.xz*.59).r*.5, gd=smoothstep(60.,12.,distance(vW,cameraPosition)); diffuseColor.rgb=mix(vec3(.050,.074,.020),vec3(.130,.140,.048),gn*.55+gm*.45)*mix(1.,.45+1.1*gk,gd);', Sand: 'diffuseColor.rgb*=.74+.34*texture2D(uN,vW.xz*.05).g+.18*mix(.5,texture2D(uN,vW.xz*1.3).r,smoothstep(50.,12.,distance(vW,cameraPosition)));',
  Paver: 'vec2 sv=vW.xz/vec2(1.2,.6); sv.x+=.5*mod(floor(sv.y),2.); vec2 sf=fract(sv); float sn=smoothstep(110.,40.,distance(vW,cameraPosition)); diffuseColor.rgb=vec3(.30,.285,.262)*(.86+.24*mix(.5,h21(floor(sv)),sn)+.12*texture2D(uN,vW.xz*.03).g)*mix(1.,step(.015,sf.x)*step(.03,sf.y)*.4+.6,sn);', Tile: 'diffuseColor.rgb*=.74+.52*texture2D(uN,vW.xz*.23).r;', Plaster: 'diffuseColor.rgb*=.78+.4*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.31).r;',
  // 여러 돌에 걸친 얼룩: 넓은 때, 여장 밑에서 흘러내린 빗물 자국, 땅에서 올라온 습기. 되살린 성벽은 새 돌이라 옅다
  Blocks: `{ float bu=abs(vN0.x)>.75?vW.z:abs(vN0.z)>.75?vW.x:(vW.x+vW.z)*.72, old=mix(.42,1.,step(abs(vW.x),14.3)), gd=smoothstep(34.,7.,distance(vW,cameraPosition)); vec2 bp=vec2(bu,vW.y); float side=1.-smoothstep(.6,.9,abs(vN0.y));
    float s0=texture2D(uN,bp*.021+.17).g, s1=texture2D(uN,bp*.075).b, s2=texture2D(uN,bp*vec2(.31,.27)+.4).r, run=smoothstep(.44,.66,texture2D(uN,vec2(bu*.21,vW.y*.017)+.63).r*.65+texture2D(uN,vec2(bu*.83,vW.y*.05)).g*.35)*(.35+.65*smoothstep(1.,7.4,vW.y))*side, damp=smoothstep(1.7,0.,vW.y+(s1-.5)*2.2)*side;
    float grime=smoothstep(.36,.68,s0*.45+s1*.35+s2*.20); diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.10,1.09,1.07),vec3(.66,.63,.58),grime),old); diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.525,.50),run*.85*old); diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.68,.61),damp*.7*old);
    diffuseColor.rgb*=1.+gd*(texture2D(uN,bp*1.9).g*.6+texture2D(uN,bp*6.3).r*.4-.5)*.34; }` };
const IN = /^(Deco|Inner|Board|Earth|Granite|Iron|Void|Brick)$/;      // 문루 안에서 보이는 재질
const BUMP = { Blocks: .55, Granite: .4, Sand: .5 };
// 비슷한 재질은 셰이더 하나를 나눠 쓰고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 처음 열 때 만들 셰이더가 줄어든다. 같은 묶음은 모두 IN에 들거나 모두 들지 않아야 한다
const KITS = [['Deco', 'Inner', 'Board', 'Earth'], ['Grass', 'Paver'], ['Tile', 'Ceiling', 'Cloth'], ['Lamp', 'Plaster', 'Dark']], kitOf = n => KITS.find(k => k.includes(n)) ?? [n], pick = (L, f) => L.length < 2 ? f(L[0]) : L.map((n, i) => f(n) && `if(uPart==${i}){ ${f(n)} }`).filter(Boolean).join(' else ');
const UP = 1.5;      // 널문이 열리는 각
// 문을 장면에 놓는다. 돌려주는 값: door(k) 판문을 연 정도를 바꾼다, inner 안쪽 조각들
export async function loadGate(scene, parts) {
  const g = await loadGlb(glb, true), groups = new Map(), seen = new Set(), flip = new THREE.Matrix4().makeScale(-1, 1, 1), man = { body: [[], []], leg: [[], []] }, flipped = new Map(), doors = [], inner = { 1: [], 2: [] }; g.scene.updateMatrixWorld(true);
  const dress = t => {
    const n = t.name.split('.')[0]; if (seen.has(t)) return n; seen.add(t); t.emissive.set(0); t.side = n === 'Void' ? THREE.FrontSide : THREE.DoubleSide; t.envMapIntensity = .9; if (t.map) t.map.anisotropy = 8;
    const kit = kitOf(n), own = { uPart: { value: kit.indexOf(n) }, uSn: { value: { Cloth: .0, Flag: 0, Lamp: 0, Deco: .7 }[n] ?? 1 }, uEave: { value: +!/Tile|Plaster|Granite|Blocks/.test(n) }, uGrey: { value: /Sand|Paver/.test(n) ? .34 : /Blocks|Granite|Brick|Plaster/.test(n) ? .62 : 0 } };      // 눈이 쌓이는 정도, 처마 그늘을 받는지, 푸른빛을 누르는 정도
    // 처마 밑과 홍예 안은 하늘빛이 덜 닿는다. 돌벽과 마당의 낮 그늘은 마당에서 되비친 빛으로 푸른빛을 누른다
    const occ = `{ vec3 an=normalize(vN0)*(gl_FrontFacing?1.:-1.); float a=mix(.50,1.,smoothstep(-1.,.55,an.y)); if(uEave>.5) for(int i=0;i<2;i++){ vec4 A=uRA[i]; vec2 d=A.zw+2.4-abs(vW.xz-A.xy); if(vW.y>uRB[i].x-.6&&vW.y<uRB[i].y&&min(d.x,d.y)>0.&&an.y<.5) { a*=.74; break; } } if(abs(vW.x)<3.1&&abs(vW.z)<6.4&&vW.y<6.2) a*=mix(.28,1.,smoothstep(2.5,6.4,abs(vW.z))); reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a; if(uGrey>0.){ float l=dot(reflectedLight.indirectDiffuse,vec3(.3,.55,.15)); reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,l*vec3(1.05,1.,.92)*mix(vec3(1.),diffuseColor.rgb/max(dot(diffuseColor.rgb,vec3(.3,.55,.15)),.01),.8),uGrey*(1.-uNight)); } }`;
    t.userData.gate = true; patch(t, { pars: 'uniform int uPart; uniform float uSn,uEave,uGrey;\n' + RINGF + ROOM, albedo: pick(kit, n => TINT[n] ?? ''), emit: pick(kit, n => EMIT[n] ?? LIT) + (IN.test(n) ? RIN : ''), occ: occ + (IN.test(n) ? ROCC : ''), ...(BUMP[n] ? { bump: `{ float bs=smoothstep(26.,5.,distance(vW,cameraPosition))*${BUMP[n].toFixed(2)}; vec3 bp=vW*2.1; vec2 bu=abs(vN0.y)>.6?bp.xz:abs(vN0.x)>.6?bp.zy:bp.xy; float e=.012, h0=texture2D(uN,bu).r+texture2D(uN,bu*3.1).g*.6, hx=texture2D(uN,bu+vec2(e,0.)).r+texture2D(uN,(bu+vec2(e,0.))*3.1).g*.6, hy=texture2D(uN,bu+vec2(0.,e)).r+texture2D(uN,(bu+vec2(0.,e))*3.1).g*.6; vec2 gb=vec2(hx-h0,hy-h0)*bs*1.6; vec3 bw=abs(vN0.y)>.6?vec3(gb.x,0.,gb.y):abs(vN0.x)>.6?vec3(0.,gb.y,gb.x):vec3(gb,0.); normal=normalize(normal-(viewMatrix*vec4(bw,0.)).xyz); }` } : {}),
      ...(n === 'Flag' ? { vpars: 'uniform float uT;', pre: '{ float k=smoothstep(.0,.42,position.x), p=float(gl_InstanceID)*1.7+instanceMatrix[3].x; transformed.z+=k*(sin(position.x*7.-uT*3.2+p+position.y)*.075+sin(uT*.9+p)*.10+.05); transformed.x-=k*.05*(1.+sin(uT*1.3+p)); }' } : {}) });
    const was = t.onBeforeCompile; t.onBeforeCompile = s => { was(s); Object.assign(s.uniforms, own); }; return n;
  };
  g.scene.traverse(m => {
    if (!m.isMesh) return; const id = /^(guard_|flag_|leaf_|In\d)/.test(m.name) ? m.name : m.parent.name, w = m.matrixWorld, mt = dress(m.material); keep(id, mt, m.geometry, w, m.name);
    const gd = id.match(/^guard_(body|leg)([LR]?)_(\d)$/); if (gd) { const k = +(gd[3] === '2'); if ((gd[3] === '0' || gd[3] === '2') && gd[2] !== 'R') man[gd[1]][k].push([m.geometry, m.material]); return; }
    const lf = id.match(/^leaf_([LR])/); const neg = w.determinant() < 0, k = m.geometry.uuid + m.material.uuid + neg; if (!groups.has(k)) groups.set(k, { m, neg, id, list: [], lf: lf && (lf[1] === 'L' ? 1 : -1) }); groups.get(k).list.push(neg ? w.clone().multiply(flip) : w.clone());
  });
  for (const { m, neg, list, id, lf } of groups.values()) {
    const t = m.material, n = t.name.split('.')[0]; let geo = m.geometry;
    if (neg && flipped.has(m.geometry)) geo = flipped.get(m.geometry); else if (neg) { geo = geo.clone(); flipped.set(m.geometry, geo); for (const a of ['position', 'normal']) { const p = geo.attributes[a]; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); } const x = geo.index.array; for (let i = 0; i < x.length; i += 3) { const s = x[i]; x[i] = x[i + 1]; x[i + 1] = s; } }
    const im = new THREE.InstancedMesh(geo, t, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = !/^(Sand|Grass|Paver|Lamp)$/.test(n) && id !== 'Fences'; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); const io = id.match(/^In([12])/); if (n === 'Void') im.castShadow = false; geo.computeBoundingSphere(); const e0 = list[0].elements; const part = { im, id, c: im.boundingSphere.center, R: im.boundingSphere.radius, r: Math.max(.35, geo.boundingSphere.radius * Math.hypot(e0[0], e0[1], e0[2])) }; if (lf) doors.push({ im, list, s: lf }); if (io) inner[io[1]].push(part); parts.push(part);
  }
  const Q = new THREE.Matrix4(), M = new THREE.Matrix4(), door = k => { for (const { im, list, s } of doors) { Q.makeRotationY(s * k * UP); list.forEach((x, i) => im.setMatrixAt(i, M.multiplyMatrices(x, Q))); im.instanceMatrix.needsUpdate = true; } }; return { man, door, inner, doors, stone: parts.find(p => p.id === 'Podium' && p.im.material.name.startsWith('Granite')).im.material };
}

