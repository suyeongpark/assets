import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadGlb } from '../../../../shared/stage.js';
import { slab } from '../../../../shared/character/chunks.js';
import { NN, RINGF, V3, patch } from './look.js';
import { ROOM, ROOM_EMIT, ROOM_OCC } from './room.js';
import { makePonds } from './water.js';
import glb from '../../gyeongbokgung.glb?gz';
import farGlb from './data/far.glb?gz';
// 궁궐: Blender 에서 만든 모델. 같은 조각은 묶어서 한 번에 그리고, 밤에는 등줄로 비춘다
// ── 재질마다 밤에 내는 빛
const GOLDEN = 'vec3 lt=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15)))*1.15+.02,.42);';
const LIT = GOLDEN + 'totalEmissiveRadiance+=lt*uTw*(ul*2.5+.07)*uLamp;';
const EMIT = {
  White: LIT + 'totalEmissiveRadiance+=lt*vec3(1.,.72,.42)*uLamp*.05;',
  Door: GOLDEN + 'totalEmissiveRadiance+=lt*uTw*min(ul,1.1)*1.35*uLamp+diffuseColor.rgb*vec3(1.,.62,.26)*uLamp*smoothstep(.12,.5,diffuseColor.r)*.30;',
  Tile: 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*ul*1.6+vec3(.16,.20,.32)*.55)*uLamp;',
  Lamp: 'totalEmissiveRadiance+=mix(vec3(1.,.8,.52),uTw,.35)*uLamp*5.;',
  Water: '',
  Gold: LIT + 'totalEmissiveRadiance+=vec3(1.,.62,.18)*uLamp*.22;'
};
EMIT.TileF = EMIT.TileB = EMIT.TileBF = EMIT.Tile;
EMIT.Door2 = EMIT.Door;
EMIT.Wall = GOLDEN + 'totalEmissiveRadiance+=lt*uTw*(ul*1.6+.34)*uLamp+diffuseColor.rgb*vec3(1.,.66,.32)*uLamp*smoothstep(.18,.55,diffuseColor.r)*.22;';   // 창호지로 새어 나오는 불빛
// 바닥과 돌: 등줄, 어도 양옆 등불의 동그란 빛, 등불 사이 품계석, 마당에 고루 퍼진 은은한 빛
const GROUND = `float gy=-vW.z; vec2 ld=vec2(abs(vW.x)-6.,(fract(gy*.1)-.5)*10.); float lan=exp(-dot(ld,ld)*.16)*step(10.,gy)*step(gy,250.)*step(vW.y,.7)*(1.-step(100.,gy)*step(gy,124.))*(1.-step(190.,gy)*step(gy,211.));
  if(abs(vW.x)<8.2&&abs(vW.x)>7.&&gy>208.&&gy<251.&&vW.y>.05&&vW.y<1.2) lan=.55+.35*abs(nn.x)+.25*nn.y;
  totalEmissiveRadiance+=diffuseColor.rgb*(uTw*(ul*2.0+lan*.75+.15)+vec3(.05,.07,.12)*.9)*uLamp;`;
for (const k of ['Granite', 'Stone', 'Sago', 'Soil', 'Paving', 'Grass', 'Slab', 'WhiteG']) EMIT[k] = GROUND;
// 국립민속박물관의 큰 계단: 돌의 얼룩을 고르게 하고, 단마다 앞면을 어둡게, 디딤면 앞 모서리를 밝게 해서 멀리서도 단이 보이게 한다
const STEPS = `if(vW.y>.74&&vW.y<15.05&&vW.z<-559.7&&vW.z>-608.5){ bool lo=vW.z>-575.1; float sx=abs(vW.x-158.);
  if(lo?abs(sx-6.12)<2.81:(vW.z<-583.9&&sx<3.11)){ float sh=lo?.173611:.170213, v=(vW.y-(lo?.75:7.))/sh, d=(-vW.z-(lo?559.8:584.))/(lo?.422222:.519149), k=1.-smoothstep(.20,.55,fwidth(v)), up=abs(normalize(vN0).y);
    diffuseColor.rgb=mix(diffuseColor.rgb,textureLod(map,vMapUv,9.).rgb*diffuse,.8);
    if(up<.5){ float t=fract(v+.002); diffuseColor.rgb*=mix(.70,t>.70?1.06:mix(.62,.40,t/.70),k); } else diffuseColor.rgb*=mix(1.,mix(1.05,.74,smoothstep(.45,1.,fract(d+.09))),k); } }`;
// 재질마다 무늬를 더하는 식
const TINT = {
  Grass: 'float gn=texture2D(uN,vW.xz*.06).r, gm=texture2D(uN,vW.xz*.011).g; diffuseColor.rgb=mix(vec3(.040,.062,.018),vec3(.098,.105,.036),gn*.5+gm*.5);',
  Soil: 'diffuseColor.rgb*=.78+.36*texture2D(uN,vW.xz*.017).g;',
  WhiteG: 'diffuseColor.rgb*=.84+.30*texture2D(uN,vec2(vW.x+vW.z,vW.y*.35)*.07).g;',
  Paving: 'diffuseColor.rgb*=.80+.40*texture2D(uN,vW.xz*.021).g;',
  Slab: 'vec2 sv=vW.xz/vec2(1.2,.6); sv.x+=.5*mod(floor(sv.y),2.); vec2 sf=fract(sv); float sn=smoothstep(170.,60.,distance(vW,cameraPosition)); diffuseColor.rgb=vec3(.29,.275,.25)*(.86+.24*mix(.5,h21(floor(sv)),sn)+.12*texture2D(uN,vW.xz*.03).g)*mix(1.,step(.015,sf.x)*step(.03,sf.y)*.4+.6,sn);',
  Granite: 'diffuseColor.rgb*=vec3(1.05,1.02,1.);' + STEPS,
  Stone: 'diffuseColor.rgb*=vec3(1.12,1.07,1.02)*(.90+.28*texture2D(uN,vec2(vW.x+vW.z,vW.y)*.05).b*.8);' + STEPS,
  Tile: 'diffuseColor.rgb*=.80+.42*texture2D(uN,vW.xz*.23).r;',
  TileF: 'diffuseColor.rgb*=.80+.42*texture2D(uN,vW.xz*.23).r;',
  Plaster: 'diffuseColor.rgb*=.78+.4*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.31).r;'
};
// 비슷한 재질은 셰이더 하나를 나눠 쓰고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 처음 열 때 만들 셰이더가 줄어든다. 같은 묶음은 그림(map)이 있는지가 같아야 한다
export const KITS = [['Deco', 'Deco2', 'Tile', 'TileF', 'TileB', 'TileBF', 'Wall', 'Door', 'Door2', 'Maru', 'Jeondol'], ['Stone', 'Granite', 'Paving', 'WhiteG', 'Sago', 'Soil'], ['Dark', 'Plaster', 'White', 'Gold', 'Lamp'], ['Grass', 'Slab']];
const which = L => '(' + L.map(i => 'uPart==' + i).join('||') + ')';
const pick = (kit, code) => { const by = new Map(); kit.forEach((n, i) => { const c = code(n); if (c) by.set(c, [...by.get(c) ?? [], i]); }); return kit.length < 2 ? [...by.keys()][0] ?? '' : [...by].map(([c, L]) => `if${which(L)}{ ${c} }`).join(' else '); };
// 재질 하나를 다듬는다. n: 재질의 이름
function finish(t, n) {
  t.emissive.set(0); t.side = THREE.DoubleSide; t.envMapIntensity = .9; if (t.map) t.map.anisotropy = 8;
  if (n === 'Maru') t.roughness = .72; if (n.startsWith('Tile')) { t.roughness = .6; t.color.setScalar(n.startsWith('TileB') ? .95 : .80); } if (n === 'Water') { t.roughness = .05; t.color.set(0x0b1a17); }
  const kit = KITS.find(L => L.includes(n)) ?? [n], is = re => { const L = kit.flatMap((k, i) => re.test(k) ? [i] : []); return L.length === kit.length ? 'true' : L.length ? which(L) : 'false'; },
    part = { value: kit.indexOf(n) }, glow = pick(kit, k => EMIT[k] ?? LIT);
  const tint = pick(kit, k => TINT[k]);
  // 처마 밑과 건물 안쪽은 하늘빛이 덜 닿는다
  const ao = `{ vec3 an=normalize(vN0)*(gl_FrontFacing?1.:-1.); float a=mix(.52,1.,smoothstep(-1.,.55,an.y)); if(an.y<.5&&!${is(/Tile|Plaster|Granite|Stone/)}) for(int i=0;i<10;i++){ vec4 A=uRA[i]; vec2 d=A.zw+2.4-abs(vW.xz-A.xy); if(vW.y>uRB[i].x-.6&&vW.y<uRB[i].y&&min(d.x,d.y)>0.) { a*=.78; break; } } reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a; }`;
  patch(t, { pars: 'uniform int uPart;\n' + RINGF + ROOM, albedo: tint, emit: (glow && NN + glow) + ROOM_EMIT(is), occ: ao + ROOM_OCC }); const was = t.onBeforeCompile; t.onBeforeCompile = s => { was(s); s.uniforms.uPart = part; };
}

// parts: 화면에서 작으면 그리지 않을 조각을 모으는 곳(시가지도 함께 담는다)
// 돌려주는 것   walls: 고양이가 부딪힐 벽, 계단, 담장, 마루 [도형, 행렬, 쓸 높이]   tiles: 기와. 매끈한 판으로 만든다   lanterns: 어도와 전각의 등불 [x, y, z, 세기]   ponds: 거울처럼 비치는 못(water.js). 모두 load()가 끝나야 찬다
export function makePalace(scene, parts) {
  const walls = [], tiles = [], lanterns = [], lods = new Map(), water = [[], []];      // water: 비치지 않을 때 보이는 수면 [경회루 연못, 향원지]
  // 고양이가 부딪힐 것. 돌난간과 공포는 상자로 바꾼다
  const wall = (nm, n, geo, list) => {
    if (/^Tile/.test(n)) return void list.forEach(M => tiles.push([geo, M])); if (/^(Lamp|Gold|Water)/.test(n) || /^InBracket|InStaff|Sign|Beast|Finial/.test(nm)) return;
    const top = /^(H\d|W\d|Corridor|InnerWall|PalaceWall)/.test(nm) ? 5 : /^In/.test(nm) ? 9 : Infinity, g = /^Lotus|^Bracket/.test(nm) ? slab(geo) : geo;
    for (const M of list) walls.push([g, M, top]);
  };
  // 모델을 읽어 놓는다. 돌려주는 것은 모델에 담긴 배치도
  async function load() {
    const [g, fg] = await Promise.all([loadGlb(glb, true), loadGlb(farGlb, true)]), groups = new Map(), seen = new Set(), flip = new THREE.Matrix4().makeScale(-1, 1, 1), nameOf = m => m.parent.name + '|' + m.name;
    g.scene.updateMatrixWorld(true); fg.scene.updateMatrixWorld(true);
    // 전각과 담(H번호_, W번호_)은 80m 칸으로 묶어, 가까우면 부품으로 짠 모양을, 멀면 far.glb의 가벼운 모양을 그린다
    const home = new Map(), box = new THREE.Box3(), mid = V3(), farParts = new Map();
    fg.scene.traverse(m => {
      const t = /F([HW]\d+)_/.exec(m.name || '')?.[1]; if (!t || home.has(t)) return; box.setFromObject(m).getCenter(mid);
      const k = Math.round(mid.x / 80) + ',' + Math.round(mid.z / 80); home.set(t, k);
      if (!lods.has(k)) lods.set(k, { box: new THREE.Box3(), near: [], far: [], on: true }); lods.get(k).box.union(box);
    });
    fg.scene.traverse(m => {
      if (!m.isMesh) return; const t = /F([HW]\d+)_/.exec(nameOf(m))[1], k = home.get(t) + '/' + m.material.name.split('.')[0]; if (!farParts.has(k)) farParts.set(k, []);
      farParts.get(k).push(m.geometry.clone().applyMatrix4(m.matrixWorld));
    });
    g.scene.traverse(m => {
      if (!m.isMesh) return;
      const neg = m.matrixWorld.determinant() < 0, e = m.matrixWorld.elements, lod = home.get(/([HW]\d+)_/.exec(nameOf(m))?.[1]), k = m.geometry.uuid + m.material.uuid + neg + (lod ?? Math.round(e[12] / 90) + ',' + Math.round((e[14] + 30) / 90));
      if (!groups.has(k)) groups.set(k, { m, neg, lod, list: [] }); groups.get(k).list.push(neg ? m.matrixWorld.clone().multiply(flip) : m.matrixWorld.clone());
    });
    const flipped = new Map();      // 넓은 땅은 먼저 그린다(renderOrder -1). 멀리서 깊이가 같아지는 박석과 길이 땅을 덮는다
    const mats = {};
    for (const { m, neg, list, lod } of groups.values()) {
      const t = m.material, n = t.name.split('.')[0]; let geo = m.geometry;
      if (neg && flipped.has(m.geometry)) geo = flipped.get(m.geometry);
      else if (neg) {
        geo = geo.clone(); flipped.set(m.geometry, geo);
        for (const a of ['position', 'normal']) { const p = geo.attributes[a]; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); } const x = geo.index.array;
        for (let i = 0; i < x.length; i += 3) { const s = x[i]; x[i] = x[i + 1]; x[i + 1] = s; } geo.computeBoundingBox();
      }
      wall(m.name && !/^mesh/i.test(m.name) ? nameOf(m) : m.parent.name, n, geo, list); if (!seen.has(t)) { seen.add(t); mats[n] = t; finish(t, n); }
      const nm = nameOf(m), hall = /In(Hall|Bracket|Throne|Stand|Staff|Bench|Tables)/.test(nm), loft = /InGyeong|GyeonghoeruFloor/.test(nm), im = new THREE.InstancedMesh(geo, t, list.length);
      list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = !/Soil|Grass|Slab|Water|Paving/.test(n) && !/InBracket|InStaff|InTables/.test(nm);
      im.receiveShadow = true; im.renderOrder = /Soil|Grass/.test(n) ? -1 : 0; im.name = nm; im.computeBoundingSphere();
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const e0 = list[0].elements, c = im.boundingSphere.center, R = im.boundingSphere.radius, p = { im, c, R, r: geo.boundingSphere.radius * Math.hypot(e0[0], e0[1], e0[2]), near: hall ? 95 : loft ? 210 : 0, lod: lods.get(lod) };
      parts.push(p); p.lod?.near.push(im); scene.add(im);
      if (n === 'Lamp') {
        if (!geo.boundingBox) geo.computeBoundingBox();
        for (const x of list) { const a = geo.boundingBox.getCenter(V3()).applyMatrix4(x); lanterns.push([a.x, a.y, a.z, .5]); }
      }
      if (n === 'Water') { if (/Pond/.test(nm)) water[0] = [im]; else if (/Hyangwonji/.test(nm)) water[1].push(im); }
      if (n === 'Water' || !(Math.max(Math.abs(c.x + 118) - 100, Math.abs(c.z + 425) - 100) < R || /^(Geunj|Gyeongh|SignGyeongh)/.test(nm))) im.layers.set(1);
      else if (/^(Gyeongh|SignGyeongh|InGyeongh)/.test(nm)) im.layers.set(2); else if (p.r < 1.3) im.layers.set(1);      // 연못에 비칠 만한 것만 0번 층에 둔다
      if (n !== 'Water' && (/^(Hyang|Chwi)/.test(nm) || p.r > 1.3 && Math.hypot(c.x + 11, c.z + 712) < R + 95 || /^FolkTower/.test(nm))) im.layers.enable(3);
    }
    for (const [k, L] of farParts) {
      const [c, n] = k.split('/'), geo = mergeGeometries(L), im = new THREE.Mesh(geo, mats[n]); geo.computeBoundingSphere(); im.castShadow = im.receiveShadow = true;
      im.visible = false; const l = lods.get(c); l.far.push(im);
      parts.push({ im, c: geo.boundingSphere.center, R: geo.boundingSphere.radius, r: 20, lod: l, isFar: true });
      if (Math.max(Math.abs(geo.boundingSphere.center.x + 118), Math.abs(geo.boundingSphere.center.z + 425)) > 170) im.layers.set(1);
      if (Math.hypot(geo.boundingSphere.center.x + 11, geo.boundingSphere.center.z + 712) < 130) im.layers.enable(3); scene.add(im);
    }
    palace.ponds = makePonds(scene, water);
    let plan; g.scene.traverse(m => { if (m.userData.plan) plan = JSON.parse(m.userData.plan); });
    return plan;
  }
  // 가까운 전각은 부품으로, 먼 전각은 가벼운 모양으로 그리고, 화면에서 두 픽셀이 안 되는 조각은 그리지 않는다. room: 카메라가 있는 방   ratio: 화소 비율
  function sort(camera, room, ratio, renderer) {
    const ppu = innerHeight * ratio / 2 / Math.tan(camera.fov * Math.PI / 360), P = camera.position;
    for (const l of lods.values()) { const d = l.box.distanceToPoint(P), on = d < (l.on ? 118 : 104); if (on !== l.on) { l.on = on; renderer.shadowMap.needsUpdate = true; } }
    for (const { im, c, R, r, near, lod, isFar } of parts) { const d = Math.max(1, P.distanceTo(c) - R); if (im !== water[0][0] && !water[1].includes(im)) im.visible = r * ppu / d > (room === 'hall' && d > 30 ? 7 : 1.6) && !(near && d > near) && !(lod && lod.on === !!isFar); }
  }
  const palace = { walls, tiles, lanterns, ponds: null, load, sort }; return palace;
}
