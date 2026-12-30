import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import glb from '../../namsan_tower.glb?gz';
import lockRaw from './locks.bin.gz?b64';
import { loadGlb, gunzip, bytes } from '../../../../shared/stage.js';
import { thicken } from '../../../../shared/shader.js';
import { U, patch, std } from './look.js';
import { ROOM, FLOOR } from './room.js';
// 탑과 정상부: Blender에서 만든 모델에 밤 조명을 입히고, 자물쇠를 건다
const WARM = 'vec3(1.,.80,.56)', pool = k => `totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.74,.46)*lamps(vW)*${k}+uTw*.22*exp(-length(vW.xz)/40.)+vec3(.05,.07,.13)*.5)*uLamp;`;
const EMIT = {
  Concrete: `float y=vW.y, up=smoothstep(41.2,42.8,y)*(.30+exp((42.-y)/24.)), lo=step(y,28.6)*(.14+.8*exp((10.5-y)/8.)); float groove=smoothstep(.10,.0,abs(fract(y/1.5)-.03)); totalEmissiveRadiance+=mix(vec3(1.,.80,.52),uTw,step(34.,y))*(up+lo)*(.62+groove*1.1)*uLamp*.62;`,
  Dark: 'totalEmissiveRadiance+=uTw*(.02+.30*exp((5.5-length(vW.xz))*.2))*step(90.,vW.y)*uLamp;',
  Glass: 'vec2 c=floor(vec2(atan(vW.z,vW.x)*30./3.14159+.5,(vW.y-101.9)/3.1)); float k=h21(c+40.); totalEmissiveRadiance+=mix(vec3(1.,.60,.26),vec3(1.,.82,.55),k)*step(k,uLamp*.88)*(.30+.65*h21(c+7.));',
  GlassBlue: 'vec2 gp=vec2((abs(vN0.x)>abs(vN0.z)?vW.z:vW.x)/1.9,vW.y/2.05), gc=floor(gp); float gh=h21(gc+3.), gy=fract(gp.y); totalEmissiveRadiance+=mix(vec3(1.,.66,.34),vec3(1.,.86,.62),h21(gc+9.))*uLamp*step(gh,.72)*(.16+.42*h21(gc+5.))*(.55+.65*smoothstep(.2,1.,gy));',
  Lamp: 'totalEmissiveRadiance+=vec3(1.,.8,.52)*uLamp*9.;', Globe: `totalEmissiveRadiance+=${WARM}*uLamp*4.;`, RoomLamp: 'totalEmissiveRadiance+=vec3(1.,.9,.74)*(.5+3.*uLamp);', Beacon: 'totalEmissiveRadiance+=vec3(1.,.05,.02)*uBeacon;',
  Red: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.7)*uLamp*.42;`, MastWhite: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.7)*uLamp*.20;', Cladding: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.8,.6)*.10+uTw*.5*exp((101.-vW.y)*.35))*uLamp;',
  Steel: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.82,.58)*.1+uTw*.25)*uLamp;', Tile: pool('1.6'), RedWood: pool('4.5') + `totalEmissiveRadiance+=diffuseColor.rgb*${WARM}*uLamp*.35;`, Green: pool('4.5') + `totalEmissiveRadiance+=diffuseColor.rgb*${WARM}*uLamp*.45;`, Rampart: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.40)*uLamp*(.55+.8*exp(-abs(fract((vW.x+vW.z)/9.)-.5)*9.));`, Rope: ''
};
EMIT.DeckGlass = EMIT.Glass; for (const n of ['White']) EMIT[n] = `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.58)*uLamp*(.16+.8*lamps(vW));`;
// 가까이에서 보이는 무늬: 돌, 널마루, 성돌, 기와, 콘크리트
const PL = 'vec2 an=abs(normalize(vN0).xz); float su=an.x>an.y?vW.z:vW.x; float cd=distance(vW,cameraPosition), nr=smoothstep(60.,14.,cd), n1=texture2D(uN,vec2(su,vW.y)*.11).r, n2=texture2D(uN,vW.xz*.13+vW.y*.07).g; bool topf=abs(vN0.y)>.6;';
const SKIN = {
  Concrete: 'float cn=texture2D(uN,vec2(atan(vW.z,vW.x)*5.,vW.y*.10)).r, cs=texture2D(uN,vec2(atan(vW.z,vW.x)*14.,vW.y*.018)).g; diffuseColor.rgb*=.80+.20*cn+.16*cs;',
  Deck: `${PL} vec2 dq=vec2(dot(vW.xz,vec2(.965,-.262)),dot(vW.xz,vec2(.262,.965))); float bd=dq.y/.145, bi=floor(bd); vec2 bj=vec2(fract(bd),fract(dq.x/3.6+h21(vec2(bi,3.)))); if(topf) diffuseColor.rgb*=mix(1.,(.80+.42*h21(vec2(bi,floor(dq.x/3.6+h21(vec2(bi,3.))))))*mix(.35,1.,step(.06,bj.x)*step(.004,bj.y))*(.8+.4*texture2D(uN,vec2(dq.x*.22,dq.y*2.4)).b),mix(.0,1.,smoothstep(70.,20.,cd))); diffuseColor.rgb*=.85+.3*n2;`,
  Paving: `${PL} vec2 tl=vW.xz/vec2(.6,.3); tl.x+=.5*mod(floor(tl.y),2.); vec2 tf=fract(tl); if(topf) diffuseColor.rgb*=(.78+.42*n2)*(1.+.22*(h21(floor(tl))-.5)*nr)*mix(1.,step(.025,tf.x)*step(.05,tf.y)*.35+.65,nr);`,
  Stone: `${PL} diffuseColor.rgb*=.78+.42*(topf?n2:n1)+.10*(texture2D(uN,vec2(su,vW.y)*1.9).b-.5);`,
  Rampart: `${PL} vec2 sq=vec2(su/.85,vW.y/.52); sq.x+=.5*mod(floor(sq.y),2.)+.35*h21(vec2(floor(sq.y),1.)); vec2 sf=abs(fract(sq)-.5); if(!topf) diffuseColor.rgb*=(.68+.62*h21(floor(sq)))*mix(1.,1.-.6*max(smoothstep(.44,.49,sf.x),smoothstep(.41,.49,sf.y)),smoothstep(90.,25.,cd)); diffuseColor.rgb*=.80+.35*n1;`,
  Basalt: `${PL} diffuseColor.rgb*=.55+.9*n1; vec2 sq=vec2(su/.42,vW.y/.26); sq.x+=h21(vec2(floor(sq.y),2.)); diffuseColor.rgb*=.75+.5*h21(floor(sq));`,
  Tile: `${PL} diffuseColor.rgb*=.75+.5*n2;`, Wood: `${PL} diffuseColor.rgb*=.70+.6*texture2D(uN,vec2(su*.5+vW.y*.4,vW.y*1.7+su*.1)).r;`, Asphalt: `${PL} diffuseColor.rgb*=.75+.5*n2;`, White: `${PL} diffuseColor.rgb*=.90+.16*n1;`, Plank: `${PL} diffuseColor.rgb*=.7+.6*n1;`
};
const POOLED = ['Paving', 'Stone', 'Deck', 'Wood', 'Basalt', 'Asphalt', 'Iron', 'Plank', 'RoofMetal', 'RoofBlue', 'Yellow', 'Leaf', 'Bench', 'Ridge', 'Soil', 'Joint', 'Frame', 'RoomDark', 'SignGreen'];
const lamp3 = m => { const p = m.geometry.attributes.position, seen = new Map(), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const k = Math.round(v.x / 1.2) + ',' + Math.round(v.z / 1.2); const e = seen.get(k) || seen.set(k, [0, 0, 0, 0]).get(k); e[0] += v.x; e[1] += v.y; e[2] += v.z; e[3]++; } const L = [...seen.values()].map(e => [e[0] / e[3], e[1] / e[3], e[2] / e[3]]), out = []; for (const a of L) if (out.every(b => Math.hypot(a[0] - b[0], a[2] - b[2], a[1] - b[1]) > 1.6)) out.push(a); return out; };

// 모델의 재질 예순여 가지를 셰이더 몇 개에 나눠 담고, 어느 재질인지는 재질마다의 값(uPart)으로 고른다. 화면을 채우는 콘크리트 몸통과 전망층 바닥은 따로 둔다. uThin은 가는 부재의 반지름
const THICK = thicken(9, .4).replaceAll('9.0000', 'uThin').replace('vThin=1.;', 'vThin=1.; if(uThin>0.)');
function kit(L) {
  const pick = k => { const C = new Map(); L.forEach(([, o], i) => { if (o[k]) C.set(o[k], [...(C.get(o[k]) ?? []), i]); }); return [...C].map(([c, I]) => `if(${I.map(i => 'uPart==' + i).join('||')}){ ${c} }`).join('\n else '); };
  const one = L.length === 1, code = one ? L[0][1] : { pars: 'uniform int uPart;\n', vpars: 'uniform float uThin;\n', pre: THICK, albedo: pick('albedo'), emit: pick('emit'), occ: pick('occ') }, edit = L.find(([, o]) => o.edit)?.[1].edit; if (edit && !one) Object.assign(code, { edit, occ: 'vec3 rl=vec3(0.);\n' + code.occ.replace('vec3 rl=', 'rl=') });      // 방의 빛(rl)은 맨 끝에 더한다. 등과 표지에는 없다
  L.forEach(([t, o], i) => { patch(t, { ...code }); if (one) return; const was = t.onBeforeCompile; t.onBeforeCompile = s => { was(s); Object.assign(s.uniforms, { uPart: { value: i }, uThin: { value: o.thin ?? 0 } }); }; });
}

export async function loadTower(scene) {
  const g = (await loadGlb(glb, true)).scene, made = new Map(), lampPos = [], KIT = { tower: [], floor: [], room: [], rest: [] }; g.updateMatrixWorld(true); const cabin = g.getObjectByName('Cabin'), deck = g.getObjectByName('Deck'), hide = [];
  g.traverse(m => {
    if (!m.isMesh) return; const [grp] = m.name.split('_'), n = m.material.name.split('.')[0], key = (grp === 'Deck' || grp === 'Cabin' ? grp : 'Out') + n; m.castShadow = m.receiveShadow = true;
    if (/^(Pane|CabinGlass|DeckGlass|Lamp|Globe|Rope|Joint|Mesh)$/.test(n)) m.castShadow = n === 'Mesh' ? false : n === 'DeckGlass'; if (n === 'DeckGlass') hide.push(m); if (grp === 'Deck') m.castShadow = !/Lamp|Sign|Chrome/.test(n);
    if (grp === 'Summit' && /^(Lamp|Globe)$/.test(n)) lampPos.push(...lamp3(m));
    if (made.has(key)) { m.material = made.get(key); return; } const t = m.material.clone(); t.name = n; t.userData.part = grp; made.set(key, t); m.material = t; t.emissive.set(0); t.side = THREE.DoubleSide;
    if (/^(Glass|DeckGlass)$/.test(n)) { t.roughness = .06; t.metalness = .6; t.color.set(0x24343c); } if (n === 'GlassBlue') { t.roughness = .07; t.metalness = .55; }
    if (/^(Pane|CabinGlass)$/.test(n)) { t.transparent = true; t.depthWrite = false; m.renderOrder = 8; }
    const opt = grp === 'Deck' ? n === 'Floor' ? FLOOR : ROOM(n) : grp === 'Cabin' ? { emit: n === 'RoomLamp' ? EMIT.RoomLamp : n === 'Lamp' ? EMIT.Lamp : n === 'CabinGlass' ? '' : `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.62)*(.02+.20*uLamp)*(.62+.38*vN0.y);`, ...(n === 'CabinIn' || n === 'CabinFloor' || n === 'Bench' ? { occ: 'reflectedLight.indirectDiffuse*=.55;' } : {}) } : { emit: (EMIT[n] ?? '') + (POOLED.includes(n) ? pool('3.2') : ''), albedo: SKIN[n] ?? '' };
    if (/^(Steel|Rope|Mesh)$/.test(n)) opt.thin = { Steel: .03, Rope: .05, Mesh: .006 }[n]; KIT[key === 'OutConcrete' ? 'tower' : key === 'DeckFloor' ? 'floor' : grp === 'Deck' ? 'room' : 'rest'].push([t, opt]);
  }); scene.add(g);
  // 조명 띠: 전망대 위아래와 몸통 끝
  const led = (r, y, w, code) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 160).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x555555, side: THREE.DoubleSide })); KIT.rest.push([m.material, { emit: `totalEmissiveRadiance+=${code}*uLamp;` }]); m.position.y = y; scene.add(m); }; led(13.32, 126.1, .13, 'vec3(1.,.10,.05)*5.'); led(6.35, 97.2, .16, 'uTw*6.'); led(16.05, 100.4, .13, 'uTw*2.5'); Object.values(KIT).forEach(kit);
  const cab2 = cabin.clone(); g.add(cab2); return { g, deck, hide, cabins: [cabin, cab2], lamps: lampPos.filter(p => p[1] < 9), locks: await locks(scene) };
}

// ── 자물쇠: 네모와 하트. 고리는 쇠빛, 몸통은 저마다의 빛깔
const COLS = [[.60, .03, .04], [.70, .10, .24], [.66, .46, .05], [.42, .31, .13], [.60, .60, .58], [.04, .16, .48], [.09, .36, .12], [.68, .26, .40], [.52, .10, .36], [.30, .22, .12]];
async function locks(scene) {
  const d = new Int16Array(await gunzip(bytes(lockRaw))), n = d.length / 7, kinds = [[], []]; for (let i = 0; i < n; i++) kinds[d[i * 7 + 5] % 10 ? 1 : 0].push(i);
  const tag = (g, k) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.setAttribute('aK', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; }, ring = tag(new THREE.TorusGeometry(.024, .0055, 4, 6, Math.PI).translate(0, .038, 0), 1);
  const sh = new THREE.Shape(); for (let i = 0; i <= 14; i++) { const t = i / 14 * 6.2832, x = .0024 * 16 * Math.sin(t) ** 3, y = .0026 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); sh[i ? 'lineTo' : 'moveTo'](x, y); }
  const body = [new THREE.BoxGeometry(.075, .062, .024), new THREE.ExtrudeGeometry(sh, { depth: .022, bevelEnabled: false }).translate(0, 0, -.011)], o = new THREE.Object3D(), c = new THREE.Color(), out = [];
  const mat = std({ roughness: .38, metalness: .35 }, { vpars: 'attribute float aK; varying float vK;', vert: 'vK=aK;', pars: 'varying float vK;', albedo: 'if(vK>.5) diffuseColor.rgb=vec3(.55,.55,.56);', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.78,.52)*(.14+1.1*lamps(vW))*uLamp*(.7+.5*vN0.y);' });
  kinds.forEach((L, k) => { const m = new THREE.InstancedMesh(mergeGeometries([tag(body[k], 0), ring]), mat, L.length); L.forEach((i, j) => { const [x, y, z, a, b, q, s] = d.subarray(i * 7, i * 7 + 7); o.position.set(x / 100, z / 100, -y / 100); o.rotation.set(0, a / 1000, b / 1000, 'YXZ'); o.scale.setScalar(s / 100 * 1.15); o.updateMatrix(); m.setMatrixAt(j, o.matrix); const v = COLS[Math.floor(q / 10)]; m.setColorAt(j, c.setRGB(v[0], v[1], v[2])); }); m.receiveShadow = true; scene.add(m); out.push(m); }); return out;
}
