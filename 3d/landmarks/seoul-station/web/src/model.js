import * as THREE from 'three';
import glb from '../../seoul_station.glb?gz';
import { loadGlb } from '../../../../shared/stage.js';
import { std, plain, patch, U, HEAD } from './look.js';
import { nav } from './geo.js';
// 모델 파일의 재질을 화면의 재질로 바꾼다. 같은 모양을 여러 번 쓴 것은 한데 묶어 그린다
// 때의 세기(uM)와 스스로 내는 빛(uE: 늘, uF: 밤, uB: 밤에 제 빛깔로 받는 빛)은 값으로 넘겨, 수식이 같은 재질끼리 프로그램을 함께 쓴다
const DIRT = 'if(uM>0.){ float n1=texture2D(uN,vW.xz*.021+vW.y*.05).r, n2=texture2D(uN,vec2(vW.x+vW.z,vW.y*.35)*.23).g; diffuseColor.rgb*=1.+uM*(n1-.5)+uM*.8*(n2-.5); }';
const GLOW = 'totalEmissiveRadiance+=uE+uF*uLamp+diffuseColor.rgb*uB*uLamp;', PARS = 'uniform float uM; uniform vec3 uE,uF,uB; uniform vec2 uGA; uniform int uPart;\n', V = (a = [0, 0, 0]) => ({ value: new THREE.Vector3(...a) });
// 역사를 비추는 바닥 등: 처마 밑과 벽 아래가 밝고 위로 갈수록 옅다
const FLOOD = 'if(vW.x>66.&&vW.x<97.&&vW.z>-216.&&vW.z<-72.){ float h=vW.y, u=abs(vW.z+131.), up=h>12.?exp(-(h-12.)*.10)*.75:.35+.75*exp(-h*.20)+.45*smoothstep(8.,11.,h); float sp=.72+.28*cos(vW.z*.92+vW.x*.4); vec3 n=normalize(vN0); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.30)*uLamp*up*sp*.86*(.55+.45*max(0.,n.x+.6*abs(n.z))); }';
const PIPE = { thin: .03, px: .45, most: .12 }, GLASS = '{ float fr=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),3.); diffuseColor.a=mix(uGA.x,uGA.y,fr); }';
const room = (c, k, w = '2.1', h = '2.6') => `{ vec2 q=floor(vec2((vW.x+vW.z)/${w},vW.y/${h})); float r=h21(q); totalEmissiveRadiance+=${c}*uLamp*${k}*step(.34,r)*(.35+.65*fract(r*17.)); }`;
// 지붕: 해를 받는 흰 판이 하얗게 타지 않게 낮추고 물때를 조금 넣는다
const TOP = 'diffuseColor.rgb*=vN0.y>.3&&vW.y>7.?vec3(.41,.43,.45)*(.82+.28*texture2D(uN,vW.xz*vec2(.013,.05)).r):vec3(.90);';
// 맞이방 바닥에 비친 유리벽의 하늘과 천장의 등
const SHINE = `if(vN0.y>.5&&pl.x<.9){ vec3 V=normalize(cameraPosition-vW), R=vec3(-V.x,V.y,-V.z); float dc=distance(cameraPosition,vW), f=.05+.55*pow(1.-V.y,4.); R.xz+=(texture2D(uN,vW.xz*.9).rg-.5)*.03; float t=((vW.y>8.?19.:16.8)-vW.y)/max(R.y,.02); vec2 h=vW.xz+R.xz*t; float ed=95.6-.0033*(h.x-2.)*(h.x-2.), tg=(ed-vW.z)/max(R.z,1e-3); vec3 c;
  if(R.z>0.&&tg<t){ float gx=vW.x+R.x*tg, gy=vW.y+R.y*tg, w=.2+tg*.004; c=mix(uHor,uZen,.35)*1.05+uSunC*.05; c*=1.-.55*smoothstep(w,w*.4,abs(fract(gx/3.)-.5)*3.)-.3*smoothstep(w,w*.4,abs(fract(gy/2.7)-.5)*2.7); }
  else { vec2 g=abs(fract(h/vec2(6.,5.))-.5)*vec2(6.,5.); c=vec3(1.,.96,.88)*(.26+.06*uLamp)+vec3(1.,.97,.9)*.55*smoothstep(1.9,.2,g.x)*smoothstep(1.3,.0,g.y); } totalEmissiveRadiance+=c*min(f,.42)*.8*smoothstep(260.,40.,dc); }`;
// 재질마다의 값과 수식. d: 때, e: 빛, alpha: 유리를 똑바로 볼 때와 비스듬히 볼 때의 짙기, albedo는 때(DIRT) 앞, over는 뒤에 놓는다
const MAKE = {
  Brick: { d: .22, rough: .9, emit: FLOOD }, Granite: { d: .24, rough: .84, emit: FLOOD }, Slate: { d: .3, rough: .72 }, Copper: { d: .4, rough: .62, metal: .15, e: [0, 0, [.50, .59, .47]] }, Lead: { d: .3, rough: .65, metal: .2 },
  GraniteIn: { d: .10, rough: .70, albedo: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.555,.455),.62);', over: ' if(abs(vN0.y)<.3&&vW.y>.5){ float a=abs(vN0.x)>.5?vW.z:vW.x, y=vW.y/.72, x=a/1.45+.5*mod(floor(y),2.), fw=max(fwidth(x)*1.45,fwidth(y)*.72); vec2 f=abs(fract(vec2(x,y))-.5); float j=max(smoothstep(.5-.010-fw*.4,.5-.003,f.x),smoothstep(.5-.018-fw*.8,.5-.006,f.y)); diffuseColor.rgb*=1.-.34*j*clamp(1.2-fw*14.,0.,1.); diffuseColor.rgb*=.94+.12*h21(floor(vec2(x,y))); }' }, OldFloor: { d: .16, rough: .30, color: 0xd6d0c6 },
  InlayRed: { rough: .3 }, InlayBlack: { rough: .28 }, InlayPale: { rough: .3 }, Green: { rough: .5 }, Dark: { rough: .42 }, Iron: { rough: .5, metal: .4, ...PIPE, thin: .012 }, Brass: { rough: .32, metal: .85 }, Awning: { rough: .15, alpha: [.30, .75] },
  Pane: { rough: .08, metal: .1, env: 1.3 }, PaneWarm: { rough: .1, e: [0, [.75, .525, .27]] }, PaneArch: { rough: .08, env: 1.2, emit: 'totalEmissiveRadiance+=vec3(1.,.66,.32)*uLamp*(.42+.30*smoothstep(13.5,8.,vW.y));' }, PaneDome: { rough: .1, e: [0, [.50, .37, .21]] }, PaneIn: { rough: .3, emit: 'totalEmissiveRadiance+=vec3(1.,.90,.74)*(.16+uLamp*.42)*(.75+.5*texture2D(uN,vec2(vW.x+vW.z,vW.y)*.11).r);' }, PaneSky: { rough: .3, emit: 'totalEmissiveRadiance+=(uZen*.9+uHor*1.1+uSunC*.10)*.9*(.7+.3*smoothstep(8.,13.,vW.y));' },
  Dial: { rough: .5, e: [0, [.85, .765, .595]] }, Ink: { rough: .6 }, Joint: { rough: .9 }, White: { rough: .74, albedo: TOP }, Lamp: { rough: .35, emit: 'totalEmissiveRadiance+=vec3(1.,.76,.44)*(uLamp*2.6+.55*step(71.,vW.x)*step(vW.x,93.4)*step(abs(vW.z+131.),10.6));' }, Tube: { rough: .4, emit: 'totalEmissiveRadiance+=vec3(.93,.97,1.)*(.55+1.5*max(uLamp,step(vW.y,4.)*.6));' },
  Stained: { rough: .3, vcol: true, emit: 'totalEmissiveRadiance+=vColor.rgb*vColor.rgb*(.95+.75*uLamp)*(uSunC*.05+vec3(.55))*(.82+.36*texture2D(uN,vW.xz*1.7).g);' },
  Hall: { d: .1, rough: .20, emit: SHINE }, Pave: { d: .30, rough: .84, albedo: 'diffuseColor.rgb*=vec3(.50,.485,.46);' }, Plat: { d: .22, rough: .72 }, Concrete: { d: .24, rough: .92, albedo: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.385,.36),.66);' }, Wall: { d: .14, rough: .74, albedo: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.55,.52),vW.y>5.?.72:.35);' }, Panel: { d: .10, rough: .48, metal: .15, albedo: TOP }, PanelDark: { rough: .45, metal: .3 }, Steel: { rough: .38, metal: .6, ...PIPE }, Paint: { rough: .48, albedo: TOP, ...PIPE }, Rubber: { rough: .75 },
  Glass: { rough: .06, metal: .1, env: 1.35, emit: room('vec3(1.,.84,.58)', '.55*(vW.x>226.&&vW.x<232.&&vW.z<-38.&&vW.z>-139.&&uShow>.5?.10:1.)', '3.05', '3.55') }, GlassClear: { rough: .05, color: 0x7fa8a8, env: 1.2, alpha: [.15, .72] }, GlassRoof: { rough: .08, color: 0x9fbcc0, alpha: [.26, .8] }, Track: { d: .3, rough: .95 }, Ballast: { d: .4, rough: .96 }, Rail: { rough: .34, metal: .8, ...PIPE },
  Yellow: { rough: .7 }, Navy: { rough: .5 }, Blue: { rough: .45 }, Red: { rough: .45 }, Letter: { rough: .5, e: [[.12, .12, .115], [.85, .85, .816]] }, Screen: { rough: .25 }, Wood: { rough: .55 }, Seat: { rough: .55 }, Tint: { rough: .6, vcol: true }, Bronze: { rough: .45, metal: .7, e: [0, 0, [1.2, .936, .6]] }, Tactile: { rough: .8 },
  Planter: { d: .2, rough: .78 }, Soil: { rough: 1 }, BlueLight: { rough: .4, emit: 'totalEmissiveRadiance+=uTw*uLamp*4.2;' }, Tower: { d: .16, rough: .66, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.46)*uLamp*(.07+.55*exp(-vW.y*.10));' }
};
// 서울로 바닥: 난간 밑과 화분 둘레의 푸른 등이 번진다
const DECKGLOW = '{ float d=abs(vMapUv.y*3.), up=max(0.,normalize(vN0).y); totalEmissiveRadiance+=(diffuseColor.rgb*.8+.03)*uTw*uLamp*up*(.22+1.5*exp(-(5.1-min(d,5.1))*1.1)); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.66)*uLamp*up*.22; }';
MAKE['Wall@deck'] = { ...MAKE.Wall, emit: DECKGLOW };
const STEP = { Down: [.4311, .2111, 1], Up: [.3852, .2074, -1], GrandEsc4: [.4308, .2077, 1], GrandEsc34: [.4308, .2077, -1] };      // 에스컬레이터 한 단의 길이와 높이, 도는 쪽
const HIDE = new Set(['Trains']), FLAT = new Set(['Pave', 'Hall', 'OldFloor', 'InlayRed', 'InlayBlack', 'InlayPale', 'Ballast', 'Track', 'Tactile', 'Letter', 'Pane', 'PaneIn', 'PaneSky', 'PaneArch', 'PaneWarm', 'PaneDome', 'GlassClear', 'GlassRoof', 'Awning', 'Stained', 'Screen', 'Ink', 'Dial', 'Joint', 'Lamp', 'Tube', 'BlueLight', 'Soil', 'Rail', 'Frost']);
export async function loadModel(scene) {
  const g = await loadGlb(glb, true), mats = {}, sets = new Map(), R = { groups: {}, cars: {}, all: [] }; g.scene.updateMatrixWorld(true);
  // 재질 마흔여덟을 셰이더 여덟에 나눠 담고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 처음 열 때 만들 셰이더가 그만큼 준다
  const mapped = new Set(), KIT = {}; g.scene.traverse(o => o.isMesh && o.material.map && mapped.add(o.material.name));
  const sort = id => { const q = MAKE[id] ?? {}; return (q.alpha ? 'glass' : q.vcol ? 'vcol' : q.thin ? 'pipe' + q.thin : '') + (mapped.has(id.split('@')[0]) ? 'M' : ''); };
  const kit = id => { const k = sort(id); if (KIT[k]) return KIT[k]; const L = Object.keys(MAKE).filter(n => sort(n) === k), { alpha, thin, px, most } = MAKE[L[0]] ?? {}, pick = f => { const C = new Map(); L.forEach((n, i) => { const c = MAKE[n][f]; if (c) C.set(c, [...(C.get(c) ?? []), i]); }); return [...C].map(([c, I]) => `if(${I.map(i => 'uPart==' + i).join('||')}){ ${c} }`).join('\n else '); };
    return KIT[k] = { L, code: { pars: PARS, vpars: 'uniform vec3 uStep;', pre: 'transformed+=uStep*fract(uT*1.15);', thin, px, most, albedo: pick('albedo') + '\n' + DIRT + pick('over') + (alpha ? GLASS : ''), emit: GLOW + pick('emit') } }; };
  const mat = (m, tag) => { const n = m.name, id = n + (tag ?? ''); if (mats[id]) return mats[id]; const at = MAKE[id] ? id : n, { rough = .8, metal = 0, color, vcol, alpha, env, d = 0, e = [] } = MAKE[at] ?? {}, q = { name: id, roughness: rough, metalness: metal, map: m.map || null, normalMap: m.normalMap || null, color: color ?? (m.map ? 0xffffff : m.color), vertexColors: !!vcol, envMapIntensity: env ?? 1, shadowSide: THREE.DoubleSide }; for (const t of [q.map, q.normalMap]) if (t) t.anisotropy = 8; if (m.map && !color) q.color = m.color; if (alpha) Object.assign(q, { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    const [t, h, s] = STEP[tag] ?? [0, 0, 0], { L, code } = kit(at), T = mats[id] = std(q, code), f = T.onBeforeCompile, own = { uM: { value: d }, uE: V(e[0] || undefined), uF: V(e[1] || undefined), uB: V(e[2]), uGA: { value: new THREE.Vector2(...(alpha ?? [0, 0])) }, uPart: { value: L.indexOf(at) }, uStep: V([t * s, -h * s, 0]) }; T.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, own); }; return T; };
  g.scene.traverse(o => { if (!o.isMesh) return; const top = o.parent.name, nm = o.name.replace(/[._]?\d+$/, ''); if (HIDE.has(top)) { const c = /^Car([a-zA-Z]+?)_(\w+?)$/.exec(nm); if (c) (R.cars[c[1]] ??= {})[o.material.name + (o.geometry.uuid)] = { geo: o.geometry, m: o.material }; return; } const k = top + '|' + o.geometry.uuid; if (!sets.has(k)) sets.set(k, { top, nm: o.name, geo: o.geometry, m: o.material, L: [] }); sets.get(k).L.push(o.matrixWorld.clone()); });
  for (const { top, nm, geo, m, L } of sets.values()) {
    const st = /^(Down|Up|GrandEsc4|GrandEsc34)_(PanelDark|Yellow)/.exec(nm), tag = st ? st[1] : top === 'Seoullo' && /^Seoullo_Wall/.test(nm) ? '@deck' : undefined, M = mat(m, tag); let into = R.groups[top]; if (!into) { into = R.groups[top] = new THREE.Group(); into.name = top; scene.add(into); }
    let o; if (L.length > 40 && /^(Pot|Pole|Pillar|Fluor|PlatBench|Canopy)/.test(nm)) {      // 여러 곳에 흩어진 것은 자리를 나눠 묶어 보이는 것만 그린다
      const B = new Map(); for (const q of L) { const e = q.elements, k = Math.floor(e[12] / 120) + ',' + Math.floor(e[14] / 120); B.has(k) ? B.get(k).push(q) : B.set(k, [q]); } o = new THREE.Group(); for (const l of B.values()) { const i = new THREE.InstancedMesh(geo, M, l.length); l.forEach((q, j) => i.setMatrixAt(j, q)); i.computeBoundingSphere(); i.receiveShadow = true; i.castShadow = !FLAT.has(m.name); o.add(i); } }
    else {      // 하나뿐인 것도 묶음으로 만들어 같은 셰이더를 쓴다
      o = new THREE.InstancedMesh(geo, M, L.length); L.forEach((q, i) => o.setMatrixAt(i, q)); o.computeBoundingSphere(); }
    o.castShadow = !FLAT.has(m.name); o.receiveShadow = true; if (M.transparent) o.renderOrder = m.name === 'GlassRoof' ? 3 : 4; o.userData.n = m.name; o.name = nm; into.add(o); R.all.push(o);
  }
  // 시곗바늘: 옛 역사의 앞과 안쪽에 있는 시계 둘
  const hg = new THREE.BoxGeometry(1, 1, 1).translate(0, .38, 0), hm = std({ color: 0x15161a, roughness: .5 }); R.hands = nav.clocks.map(([[x, y, z], a, r]) => { const c = new THREE.Group(); c.position.set(x, z, -y); c.rotation.y = a; scene.add(c); const mk = (l, w, d) => { const h = new THREE.Mesh(hg, hm); h.scale.set(d, l, w); c.add(h); return h; }; return [mk(r * .62, r * .085, .012), mk(r * .92, r * .055, .016), c]; });
  R.time = h => { const m = h * 60; for (const [a, b] of R.hands) { a.rotation.x = -(m / 720) * Math.PI * 2; b.rotation.x = -(m / 60) * Math.PI * 2; } };
  return R;
}
