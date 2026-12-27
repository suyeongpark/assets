import * as THREE from 'three';
import glb from '../../cheonggyecheon.glb?gz';
import { loadGlb } from '../../../../shared/stage.js';
import { std, U, lanternLight } from './look.js';
import { ST, WATER, at } from './geo.js';
// 모델 파일의 재질을 화면의 재질로 바꾼다. 같은 모양을 여러 번 쓴 바위와 난간, 등은 한데 묶어 그린다
const dirt = (k = .22) => `{ float n1=texture2D(uN,vW.xz*.021+vW.y*.05).r, n2=texture2D(uN,vec2(vW.x+vW.z,vW.y*.35)*.23).g; diffuseColor.rgb*=1.+${k.toFixed(2)}*(n1-.5)+${(k * .8).toFixed(2)}*(n2-.5); }`;
// 석축: 아래쪽은 물기로 어둡고 줄기 진 물때가 있다
const wall = { albedo: `${dirt(.34)} { float p=vW.y+4.6, n=texture2D(uN,vec2((vW.x+vW.z)*.09,vW.y*.02)).b; diffuseColor.rgb*=mix(.74,1.,smoothstep(-.4,1.3,p+n*1.2-.4)); diffuseColor.rgb*=1.-.20*smoothstep(.52,.78,n)*smoothstep(-5.,-1.6,vW.y); }` };
// 물밑: 물결에 흔들려 보이는 바닥과 일렁이는 빛무늬
export const wave = `vec2 wv(vec2 p){ return texture2D(uWN,p*.21+vec2(uT*.031,-uT*.017)).xy+texture2D(uWN,p.yx*.47+vec2(-uT*.043,uT*.029)).yx-1.; }
float caus(vec2 p){ vec2 a=texture2D(uWN,p*.105+vec2(uT*.021,uT*.013)).xy, b=texture2D(uWN,p.yx*.133+vec2(-uT*.019,uT*.023)).xy; float v=1.-abs(a.x+b.x-1.)*3.1, w=1.-abs(a.y+b.y-1.)*3.1; return pow(max(max(v,w),0.),5.); }\n`;
const MAKE = {
  Ashlar: { rough: .9, ...wall }, Granite: { rough: .82, color: 0xe8e6e0, albedo: dirt(.26) }, White: { rough: .8, color: 0xf2f0ea, albedo: dirt(.18) }, Pave: { rough: .86, color: 0xdedbd4, albedo: dirt(.30) }, Flag: { rough: .82, albedo: dirt(.3) }, Rock: { rough: .9, albedo: dirt(.4) }, Old: { rough: .92, albedo: dirt(.34) }, OldSlab: { rough: .88, color: 0xccc9c0, albedo: dirt(.3) },
  Dark: { rough: .30, color: 0x595c62 }, Concrete: { rough: .92, color: 0xc4c4c2, albedo: dirt(.2) }, RedEarth: { rough: .95, color: 0xcfc4ba, albedo: dirt(.4) + 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.68)*(.8+.4*texture2D(uN,vW.xz*3.1).g);' }, Soil: { rough: 1, color: 0x9a9770 }, Asphalt: { rough: .92, albedo: dirt(.3) },
  Bank: { rough: 1, albedo: '{ float n=texture2D(uN,vW.xz*.11).r, m=texture2D(uN,vW.xz*.9).g, k=texture2D(uN,vW.xz*4.3).b; diffuseColor.rgb=mix(vec3(.105,.082,.055),vec3(.058,.088,.028),smoothstep(.40,.66,n*.7+k*.3))*(.30+.75*m+.65*k); }' },
  Bed: { rough: .5, pars: wave, edit: f => f.replace('#include <map_fragment>', '{ float d=distance(vW,cameraPosition); vec2 k=wv(vW.xz)*.055*exp(-d*.03); vec4 t=texture2D(map,vMapUv+k); float cc=caus(vW.xz); diffuseColor*=t; diffuseColor.rgb*=vec3(.86,.80,.60)*(.80+1.15*cc*exp(-d*.02)); }') },
  Rail: { rough: .5, metal: .5, thin: .013, px: .42, most: .07 }, Metal: { rough: .5, metal: .55 }, Steel: { rough: .34, metal: .8 }, Wood: { rough: .75, albedo: dirt(.4) }, Spiral: { rough: .42, metal: .1, emit: 'totalEmissiveRadiance+=mix(vec3(1.,.80,.55),uTw,.45)*uLamp*(.10+.55*pow(max(0.,1.-vW.y/21.),1.6));' },
  Lamp: { rough: .4, emit: 'totalEmissiveRadiance+=vec3(1.,.74,.42)*uLamp*3.;' }, Globe: { rough: .4, emit: 'totalEmissiveRadiance+=vec3(1.,.78,.48)*uLamp*.85;' }, Warm: { rough: .4, emit: 'totalEmissiveRadiance+=vec3(1.,.46,.12)*uLamp*3.2;' }, Cool: { rough: .4, emit: 'totalEmissiveRadiance+=vec3(.55,.75,1.)*uLamp*2.6;' }, Tile: { rough: .28, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.62)*uLamp*.34*(.55+.45*smoothstep(-3.6,-1.9,vW.y));' }, Figure: { rough: .4, cut: true, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.62)*uLamp*.34;' },
  Lantern: { rough: .7, side: THREE.DoubleSide, emit: '{ vec3 c=pow(vColor.rgb,vec3(1.55)); float f=.94+.06*sin(uT*5.+vW.x*3.1+vW.z*1.7); totalEmissiveRadiance+=c*uLamp*uFes*.62*f; }' }
};
// 비슷한 재질은 셰이더 하나를 나눠 쓰고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 처음 열 때 만들 셰이더가 줄어든다. 같은 묶음은 그림(map, normalMap)이 있는지가 같아야 한다
const KITS = [['Ashlar', 'Pave', 'Flag', 'Old', 'OldSlab'], ['Dark', 'Granite', 'White', 'Concrete', 'RedEarth', 'Soil', 'Tile'], ['Metal', 'Steel', 'Asphalt', 'Wood', 'Spiral', 'Lamp', 'Globe', 'Warm', 'Cool']];
const pick = (kit, key) => kit.map((n, i) => MAKE[n][key] && `if(uPart==${i}){ ${MAKE[n][key]} }`).filter(Boolean).join(' else ');
export async function loadStream(scene) {
  const g = await loadGlb(glb, true), mats = {}, sets = new Map(), groups = {}, R = { groups, bed: [], glass: [], fes: new THREE.Group(), floats: [], all: [] }; g.scene.updateMatrixWorld(true); scene.add(R.fes);
  const mat = m => { const n = m.name; if (mats[n]) return mats[n]; const { rough = .8, metal = 0, color, cut, side, ...o } = MAKE[n] || {}, q = { name: n, roughness: rough, metalness: metal, map: m.map || null, normalMap: m.normalMap || null, color: color ?? (m.map ? 0xffffff : m.color), side: side ?? THREE.FrontSide, vertexColors: n === 'Lantern' }; for (const t of [q.map, q.normalMap]) if (t) t.anisotropy = 8; if (cut) Object.assign(q, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); const kit = KITS.find(L => L.includes(n)); if (!kit) return mats[n] = std(q, o); const M = mats[n] = std(q, { pars: 'uniform int uPart;\n', albedo: pick(kit, 'albedo'), emit: pick(kit, 'emit') }), was = M.onBeforeCompile, part = { value: kit.indexOf(n) }; M.onBeforeCompile = s => { was(s); s.uniforms.uPart = part; }; return M; };
  g.scene.traverse(o => { if (!o.isMesh) return; const top = o.parent.name, k = top + '|' + o.geometry.uuid; if (!sets.has(k)) sets.set(k, { top, geo: o.geometry, m: o.material, L: [] }); sets.get(k).L.push(o.matrixWorld.clone()); });
  for (const { top, geo, m, L } of sets.values()) {
    const M = mat(m), fes = top === 'Festival', into = fes ? R.fes : (groups[top] ||= new THREE.Group()); if (!into.parent) scene.add(into); let o;
    if (L.length === 1) { o = new THREE.Mesh(geo, M); o.applyMatrix4(L[0]); } else { o = new THREE.InstancedMesh(geo, M, L.length); L.forEach((q, i) => o.setMatrixAt(i, q)); o.computeBoundingSphere(); }
    const n = m.name; o.castShadow = !['Bed', 'Bank', 'Pave', 'Flag', 'Figure', 'Tile', 'Lamp', 'Globe', 'Warm', 'Cool', 'Soil', 'RedEarth', 'Asphalt', 'Lantern'].includes(n) && top !== 'Far'; o.receiveShadow = true; if (n === 'Figure') o.renderOrder = 1; into.add(o); o.userData.n = n; if (n === 'Bed') R.bed.push(o); R.all.push(o);
    if (fes && n === 'Lantern') { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, ball = b.min.y < -.5; R.floats.push({ o, L, ball, w: L.map((q, i) => { const p = new THREE.Vector3().setFromMatrixPosition(q); return [p.x, p.y, p.z, i * 1.7 + p.x]; }) }); }
  }
  // 등불이 둘레를 비추는 빛
  const glow = []; for (const f of R.floats) for (const [x, y, z] of f.w) { const a = f.o.geometry.attributes.color, i = f.o.geometry.index?.getX(0) ?? 0; let c = [0, 0, 0]; for (let k = 0; k < a.count; k += 5) { c[0] += a.getX(k); c[1] += a.getY(k); c[2] += a.getZ(k); } const m = Math.max(...c); c = c.map(v => .25 + .75 * v / m); glow.push([x, z, f.ball ? 5.5 : 7, [c[0], c[1] * .82, c[2] * .75], f.ball ? .30 : .85]); } lanternLight(glow);
  const q = new THREE.Matrix4(), e = new THREE.Matrix4(), eu = new THREE.Euler();
  // 물에 뜬 등은 흔들리고, 매단 등은 바람에 조금 돈다
  R.update = (T, eye) => { if (!R.fes.visible) return; for (const f of R.floats) { for (let i = 0; i < f.L.length; i++) { const w = f.w[i]; if (Math.abs(w[0] - eye.x) > 170) continue; q.copy(f.L[i]); const a = w[3]; f.ball ? eu.set(.05 * Math.sin(T * 1.1 + a), 0, .06 * Math.sin(T * .9 + a * 1.3)) : eu.set(.035 * Math.sin(T * 1.3 + a), .10 * Math.sin(T * .31 + a), .03 * Math.sin(T * 1.7 + a * 1.1)); q.multiply(e.makeRotationFromEuler(eu)); q.elements[13] += f.ball ? 0 : .025 * Math.sin(T * 1.9 + a); q.elements[12] += f.ball ? 0 : .09 * Math.sin(T * .4 + a); f.o.setMatrixAt(i, q); } f.o.instanceMatrix.needsUpdate = true; } };
  return R;
}
