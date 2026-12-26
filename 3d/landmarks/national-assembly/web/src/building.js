import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, HEAD, POOL, patch, std } from './look.js';
import { loadGlb } from '../../../../shared/stage.js';
import glb from '../../national_assembly.glb?gz';
const PI2 = Math.PI * 2;
// ── 본관: Blender 에서 만든 모델에 돌결과 밤 조명을 입힌다
const FACE = 'float face=smoothstep(-7.,-6.,max(abs(vW.x)-61.,abs(vW.z)-40.5))*step(5.,vW.y);';
const STONE = k => `float s0=texture2D(uN,vec2(vW.x+vW.z,vW.y)*.9).r, s1=texture2D(uN,vec2((vW.x+vW.z)*.22,vW.y*.028)).g, s2=texture2D(uN,vec2(vW.x+vW.z,vW.y)*.043).b; diffuseColor.rgb*=(.74+.10*s0+.30*s1)*mix(vec3(1.02,.99,.95),vec3(.97,1.,1.02),s2)*${k};`;
const ALB = {
  Soffit: 'diffuseColor.rgb*=vW.y>39.6?.50:mix(1.05,.55,smoothstep(37.6,39.7,vW.y))*(abs(vN0.x)>.5?.82:1.);',
  Granite: STONE('1.0'), DrumWhite: STONE('.98'), PodiumStone: `${STONE('1.')} diffuseColor.rgb*=.78+.45*h21(floor(vec2((vW.x+vW.z)/2.1,vW.y/.62)));`, Kerb: STONE('1.'), Haetae: `${STONE('1.')} diffuseColor.rgb*=.75+.3*smoothstep(-.6,.5,vN0.y);`,
  ColumnStone: `${STONE('1.02')} float cj=smoothstep(.0,.04,abs(fract((vW.y-5.)/3.16*2.)-.5)-.0); diffuseColor.rgb*=.90+.16*h21(vec2(floor((vW.y-5.)/3.16),floor((atan(vN0.z,vN0.x)+3.3)*1.274)+floor(vW.x/9.)*7.));`,
  FasciaPanel: `${STONE('1.')} diffuseColor.rgb*=.95+.08*h21(floor(vec2((vW.x+vW.z)/1.28,vW.y/1.16)));`, Paving: 'float s0=texture2D(uN,vW.xz*.12).r, s1=texture2D(uN,vW.xz*.9).g; diffuseColor.rgb*=.72+.32*s0+.24*s1;', PathStone: 'float s0=texture2D(uN,vW.xz*.05).r, s1=texture2D(uN,vW.xz*.8).g; diffuseColor.rgb*=.7+.4*s0+.25*s1;', RoofDeck: 'float s0=texture2D(uN,vW.xz*.018).r, s1=texture2D(uN,vW.xz*.2).g; diffuseColor.rgb*=.78+.3*s0+.14*s1;',
  Grass: 'float s0=texture2D(uN,vW.xz*.012).r, s1=texture2D(uN,vW.xz*.09).g, s2=texture2D(uN,vW.xz*.8).b; float mow=step(.5,fract(vW.x/9.)); diffuseColor.rgb*=(.58+.34*s0+.26*s1+.16*s2)*(.96+.08*mow); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.15,1.0,.9),uSeason.x*.7); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb.g*vec3(1.35,1.0,.42),uSeason.z*.75);',
  Hedge: 'float s1=texture2D(uN,(vW.xz+vW.y)*.5).g, s2=texture2D(uN,vec2(vW.x+vW.y,vW.z-vW.y)*1.9).b; diffuseColor.rgb*=.35+.9*s1+.8*s2;',
  Bronze: 'float b0=texture2D(uN,vec2(vW.x+vW.z,vW.y*.30)*.55).r, b1=texture2D(uN,vW.xz*.7+vW.y*.5).g; diffuseColor.rgb=mix(diffuseColor.rgb*(.75+.6*b1),vec3(.085,.165,.135),smoothstep(.46,.80,b0)*.55);', BronzeBright: 'float b1=texture2D(uN,vW.xz*.7+vW.y*.5).g, b2=texture2D(uN,vec2(vW.x+vW.z,vW.y*.22)*.6).r; diffuseColor.rgb*=(.72+.45*b1)*mix(vec3(1.),vec3(.62,.66,.60),smoothstep(.5,.85,b2)*.6);',
  Copper: `float an=atan(vW.z,vW.x), c0=texture2D(uN,vec2(an*7.,vW.y*.012)).r, c1=texture2D(uN,vec2(an*1.3,vW.y*.06)).g, c2=texture2D(uN,vec2(an*24.,vW.y*.10)).b; diffuseColor.rgb*=.80+.42*c0*c2+.22*c1; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.085,.055),smoothstep(.70,.95,c0)*.22);`
};
const W = 'vec3(1.,.62,.31)', LAMPLIT = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.40)*uLamp*pool(vW)*1.5;';
const WIN = `float sd=step(.5,abs(vN0.x)); float sx=vN0.z>0.?(vW.x<0.?(vW.x+60.2)/2.6:(vW.x-8.2)/2.6+50.):(vW.x+59.8)/2.6+100.; vec2 wc=vec2(floor(mix(sx,(vW.z+39.)/2.6+(vN0.x>0.?200.:300.),sd)),floor((vW.y-5.)/4.95)); float wk=h21(wc+7.), wl=h21(wc*1.7+31.);`;
// 조형물의 밤 조명: 앞쪽 아래에서 비추는 따뜻한 등
const BRONZE_LIT = k => `float key=max(dot(normalize(vN0),normalize(vec3(.28,-.42,.86))),0.); totalEmissiveRadiance+=(diffuseColor.rgb*${k}+vec3(.012,.010,.007))*vec3(1.,.80,.54)*uLamp*(.10+.85*key*key+.22*max(-vN0.y,0.));`;
const EMIT = {
  // 처마 밑 등이 벽을 위에서 아래로 적신다(실제 야경의 호박색 벽)
  Granite: `${FACE} float al=mix(vW.x,vW.z,step(.5,abs(vN0.x)))+68.95; float sc=fract(al/19.7); float bl=.62+.5*(exp(-pow((sc-.375)*5.5,2.))+exp(-pow((sc-.625)*5.5,2.)))*smoothstep(24.,39.,vW.y); float up=.40+.75*exp((vW.y-39.)/11.); totalEmissiveRadiance+=diffuseColor.rgb*${W}*face*bl*up*uLamp*1.75; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*(1.-face)*uLamp*.05;`,
  Soffit: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.36)*uLamp*(vW.y>39.6?.34:mix(1.15,.45,smoothstep(37.6,39.7,vW.y))*(vN0.y<-.5?.55:1.));`,
  ColumnStone: `vec2 oc=vec2(step(68.,abs(vW.x))*sign(vW.x),step(48.,abs(vW.z))*sign(vW.z)); vec2 on=normalize(oc+1e-4); float ff=max(dot(normalize(vN0.xz+1e-5),on),0.); totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.92,.97,1.),uTw,.6)*pow(ff,1.6)*(.10+1.5*exp((vW.y-37.)/7.5))*uLamp*1.7+diffuseColor.rgb*${W}*(1.-ff)*.30*uLamp;`,
  FasciaPanel: `float fz=step(38.6,vW.y)*step(vW.y,43.2)*step(abs(vN0.y),.6); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.83,.58)*uLamp*(fz*(.16+1.5*exp((vW.y-42.5)/1.5))+(1.-fz)*.05); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.4)*step(vW.y,8.)*uLamp*.25;`,
  DrumWhite: `float dr=step(41.,vW.y)*step(length(vW.xz),33.); totalEmissiveRadiance+=diffuseColor.rgb*(mix(vec3(1.,.85,.62),uTw,.5)*dr*(.32+.7*exp((44.-vW.y)*.35))+${W}*(1.-dr)*step(vW.y,16.)*.8*step(-60.,-abs(vW.z)))*uLamp;`,
  Copper: `float ch=(vW.y-51.7)/17.2; float ga=fract((atan(vW.z,vW.x)+1.5708)/6.28318*24.); float fan=.62+.6*exp(-pow((ga-.5)*3.6,2.)); totalEmissiveRadiance+=(diffuseColor.rgb*.55+.10)*uTw*uLamp*(.20+1.15*exp(-ch*2.3)*fan)*1.1;`,
  Glass: `${WIN} ${FACE} float dw=step(41.5,vW.y); float on=step(wk,.30-.20*uLate)*face; totalEmissiveRadiance+=mix(vec3(1.,.80,.52),vec3(.95,.97,1.),step(.45,wl))*on*uCity*(.75+.7*wl)*(.8+.3*fract(vW.y*1.7)); totalEmissiveRadiance+=vec3(1.,.74,.42)*uLamp*dw*.75;`,
  CopperRib: 'totalEmissiveRadiance+=diffuseColor.rgb*uTw*uLamp*.55*exp(-(vW.y-51.7)/14.);', LatticeBack: `totalEmissiveRadiance+=vec3(1.,.55,.18)*uLamp*(.10+.22*exp(-(38.-vW.y)/9.));`, Lattice: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.38)*uLamp*(.55+1.4*exp((vW.y-38.)/8.)+.7*exp((16.-vW.y)/4.));`,
  Globe: 'totalEmissiveRadiance+=vec3(1.,.78,.48)*uLamp*4.2;', Downlight: 'totalEmissiveRadiance+=vec3(1.,.74,.42)*uLamp*6.;', Bronze: BRONZE_LIT('2.6'), BronzeBright: BRONZE_LIT('1.5'),
  Haetae: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.52)*uLamp*(.28+.75*max(vN0.z*.6-vN0.y*.5+.25,0.));', Water: 'float r0=length(vW.xz-vec2(0.,223.)); totalEmissiveRadiance+=mix(vec3(.10,.55,.75),uTw*.7,.35)*uLamp*(.25+.5*exp(-abs(r0-7.5)*.5))*(.7+.6*texture2D(uN,vW.xz*.11+uT*.03).r);',
  Paving: LAMPLIT + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.32)*uLamp*.55*step(4.5,vW.y)*step(abs(vW.x),78.)*step(abs(vW.z),58.);', PodiumStone: LAMPLIT + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.42)*uLamp*.13;', PathStone: LAMPLIT, Kerb: LAMPLIT, Grass: LAMPLIT.replace('1.5', '1.3'), Hedge: LAMPLIT.replace('1.5', '1.6'), Joint: '', RoofDeck: 'totalEmissiveRadiance+=diffuseColor.rgb*uTw*uLamp*.35*exp(-max(length(vW.xz)-32.,0.)*.16);',
  FlagWhite: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;', FlagRed: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;', FlagBlue: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;', FlagNavy: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.45;', Steel: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.08;'
};
EMIT.GlassPale = EMIT.Glass;
// 재질 서른을 셰이더 넷에 나눠 담고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 처음 열 때 만들 셰이더가 31개에서 7개로 준다
const KITS = [['Granite', 'Soffit', 'FasciaPanel', 'DrumWhite', 'ColumnStone'], ['Grass', 'Paving', 'PathStone', 'Kerb', 'Hedge', 'PodiumStone'], ['Glass', 'GlassPale']], KIT = {};
const WAVE = 'float fx=max(abs(position.x+(position.x>0.?-27.12:27.12)),0.); float fw=sin(uT*3.2-fx*1.5)*.10*fx+sin(uT*2.1-fx*.8)*.05*fx; transformed.z+=fw; transformed.y+=.35*fw;';      // 깃발의 펄럭임
const kit = n => { const L = KITS.find(k => k.includes(n)) ?? [...new Set([...Object.keys(EMIT), ...Object.keys(ALB), 'FlagBlack'])].filter(n => !KITS.flat().includes(n)), pick = C => L.map((n, i) => C[n] ? `if(uPart==${i}){ ${C[n]} }` : '').filter(Boolean).join('\n else '), flags = Object.fromEntries(L.filter(n => n.startsWith('Flag')).map(n => [n, WAVE])), pre = pick(flags);
  return KIT[L[0]] ??= { L, code: { pars: 'uniform int uPart;\n' + (L.some(n => /pool\(/.test(EMIT[n] ?? '')) ? POOL : ''), vpars: pre ? 'uniform int uPart; uniform float uT;' : '', pre, emit: pick(EMIT), albedo: pick(ALB) } }; };
export async function loadHall(scene) {
  const g = await loadGlb(glb, true), seen = new Set(), inside = []; g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; if (/^In[A-Z]/.test(m.material.name)) return inside.push(m); const t = m.material, n = t.name.split('.')[0].replace(/^Copper[ABC]$/, 'Copper'); m.castShadow = !/^(Grass|PathStone|Water|RedKerb)$/.test(n); m.receiveShadow = true; if (seen.has(t)) return; seen.add(t); t.emissive.set(0); t.side = THREE.FrontSide; if (/^Flag/.test(n)) t.side = THREE.DoubleSide;
    if (n === 'Glass') { t.roughness = .07; t.metalness = .55; t.color.set(0x1d2b30); } if (n === 'GlassPale') { t.roughness = .15; t.metalness = .3; } if (n === 'Copper') { t.roughness = .55; t.metalness = .12; } if (n === 'Water') t.roughness = .06; if (n === 'EntryGlass') { Object.assign(t, { roughness: .04, metalness: 0, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }); t.color.set(0x0c1412); m.castShadow = false; }
    const { L, code } = kit(n); patch(t, code); const was = t.onBeforeCompile; t.onBeforeCompile = s => { was(s); s.uniforms.uPart = { value: L.indexOf(n) }; }; }); inside.forEach(m => m.removeFromParent()); scene.add(g.scene);
  // 처마 윗단에 숨은 띠 조명
  const st = std({ color: 0x777777 }, { emit: 'totalEmissiveRadiance+=mix(vec3(1.,.86,.62),uTw,.25)*uLamp*3.4;' }), e = .55; for (const [w, d, x, z] of [[2 * (77 - e), .10, 0, 57 - e], [2 * (77 - e), .10, 0, -57 + e], [.10, 2 * (57 - e), 77 - e, 0], [.10, 2 * (57 - e), -77 + e, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .10, d), st); m.position.set(x, 42.57, z); scene.add(m); }
  // 앞마당에만 있는 것(분수, 해태, 울타리, 가로등): 강 쪽에서는 본관에 가려 그리지 않는다
  const yard = [], bb = new THREE.Box3(); g.scene.traverse(m => { if (m.isMesh && bb.setFromObject(m).min.z > 60) yard.push(m); });
  yard.push(fountain(scene)); return { root: g.scene, inside, yard };
}
// ── 분수 물줄기
function fountain(scene) {
  const wm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `varying vec2 vU; varying vec3 vW;\n${HEAD} void main(){ float a=texture2D(uN,vec2(vU.y*.5+vW.x*.03,vU.x*1.4-uT*.35)).r, b=texture2D(uN,vec2(vU.y*1.7,vU.x*4.-uT*.8)).g; float k=smoothstep(.34,.78,a*.5+b*.6)*(.35+.65*smoothstep(0.,.1,vU.x)); vec3 c=mix(uHor*.9+uCloudCol*.45+.03,vec3(.75,.95,1.)*mix(vec3(1.),uTw,.5),uLamp*.75); gl_FragColor=vec4(c,k*k*(vU.y>1.001||(abs(length(vW.xz-vec2(0.,223.))-2.6)<.3)?.22:.62)); }` });
  const jets = []; const arc = (r0, y0, r1, y1, h, a, w) => { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(r0 * Math.cos(a), y0, r0 * Math.sin(a)), new THREE.Vector3((r0 + r1) / 2 * Math.cos(a), h, (r0 + r1) / 2 * Math.sin(a)), new THREE.Vector3(r1 * Math.cos(a), y1, r1 * Math.sin(a))); const g = new THREE.TubeGeometry(c, 22, w, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 7) / 22, ct = c.getPoint(t), s = 1 + t * 2.4; p.setXYZ(i, ct.x + (p.getX(i) - ct.x) * s, ct.y + (p.getY(i) - ct.y) * s, ct.z + (p.getZ(i) - ct.z) * s); } jets.push(g); };
  for (let i = 0; i < 16; i++) arc(11.3, .7, 6.2, 1.2, 9.6, i / 16 * PI2, .055); for (let i = 0; i < 8; i++) { arc(5.2, 2.6, 9.4, .6, 9.2, (i + .5) / 8 * PI2, .065); arc(6.5, 1.3, 8.0, .6, 1.4, (i + .5) / 8 * PI2, .06); }
  const cur = new THREE.CylinderGeometry(2.42, 2.75, 5.6, 48, 1, true); { const uv = cur.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i) * 6); } jets.push(cur.translate(0, 5.9, 0)); const m = new THREE.Mesh(mergeGeometries(jets), wm); m.position.set(0, 0, 223); m.renderOrder = 2; scene.add(m); return m;
}

