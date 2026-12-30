import * as THREE from 'three';
import { loadGlb } from '../../../../shared/stage.js';
import { patch } from './look.js';
import { ROOMS } from './room.js';
import templeGlb from './temple.glb.gz?inline';
import aroundGlb from './around.glb.gz?inline';
import insideGlb from './inside.glb.gz?inline';
// Blender에서 만든 모델: 같은 형상은 묶어서 한 번에 그린다
const STONE = `{ vec3 an=abs(vN0); vec2 su=an.y>.6?vW.xz:(an.x>an.z?vW.zy:vW.xy); float a=texture2D(uN,su*.045).r, b=texture2D(uN,su*.31+.4).g, c=texture2D(uN,vec2(su.x*.8,su.y*.07)).b; diffuseColor.rgb*=(.84+.32*b)*mix(vec3(1.),vec3(.62,.60,.56),smoothstep(.52,.80,a*.6+c*.5)*(an.y>.6?.35:.7))*mix(vec3(1.),vec3(1.10,.98,.80),smoothstep(.45,.75,b)*.6); }`;
const SHADE = {
  Stone: { albedo: STONE }, Paint: { albedo: 'diffuseColor.rgb*=.86+.28*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.5).r;' }, Dan: {}, Gold: { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.55;' },
  Tile: { roof: true, albedo: '{ float a=texture2D(uN,vW.xz*.035).r, b=texture2D(uN,vW.xz*.5).g; diffuseColor.rgb*=mix(vec3(.88,.90,.94),vec3(1.12,1.06,.94),a)*(.80+.4*b); }' },
  Lantern: { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*mix(.25,2.6,uLamp)*(1.+.5*uLotus);' }, Paper: { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(inH>.5?uDay*.55:uCan*.8*uLamp);' },
  Lamp: { emit: 'totalEmissiveRadiance+=vec3(1.,.62,.28)*uLamp*4.;' },
  Ground: { albedo: '{ float a=texture2D(uN,vW.xz*.021).r, b=texture2D(uN,vW.xz*.23).g, c=texture2D(uN,vW.xz*.41+a).b*.6+texture2D(uN,vW.zx*.093).a*.4, gr=step(diffuseColor.r,diffuseColor.g); diffuseColor.rgb*=mix((.80+.26*a)*(.88+.24*b),(.55+.9*c)*(.7+.6*b),gr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.13,.035)*(.5+c),gr*smoothstep(.60,.85,c*.7+b*.3)*.4); }' },
};
const INNER = { Gold: { emit: '' }, Wood: { rough: 'roughnessFactor*=.85+.3*texture2D(uN,vW.xz*.9).g;' } };
const mats = {};
function material(src, inn) {
  const n = src.name.split('.')[0]; let k = n; if (inn) k += '#'; if (mats[k]) return mats[k];
  const m = src.clone(); m.side = THREE.DoubleSide; m.emissive.set(0); m.emissiveMap = null; m.transparent = false; m.depthWrite = true; if (m.map) m.map.anisotropy = 8;
  m.userData.inn = !!inn; patch(m, { ...SHADE[n], ...INNER[n], inn });
  return mats[k] = m;
}
const box = new Map(), slab = g => { if (!box.has(g)) { g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); box.set(g, new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z)); } return box.get(g); };      // 막돌 벽과 난간은 판 하나로 부딪힌다
const leaves = new Map(), shelf = g => { if (!leaves.has(g)) { const q = slab(g); q.computeBoundingBox(); const b = q.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), n = Math.ceil(s.y / .14); leaves.set(g, Array.from({ length: n - 1 }, (_, i) => new THREE.PlaneGeometry(s.x, s.z).rotateX(-Math.PI / 2).translate(c.x, b.min.y + s.y * (i + 1) / n, c.z))); } return leaves.get(g); };      // 공포를 대신하는 상자는 속이 비어 고양이가 들어앉으므로 14cm마다 판을 넣어 메운다
const BLOCK = /^(Terrace|Corridor|Jahamun|Anyangmun|Beomyeongnu|Jwagyeongnu|Museoljeon|Dabotap|Seokgatap|StoneLantern|Pillar|Fence|Rubble|BackTerrace|YardStones|Terrain|Birojeon|Gwaneumjeon|Daeungjeon|Geungnakjeon|InDae|InGe|Bracket)(?!.*(Lantern\d*$|Figures))|^StoneLantern/;      // 고양이가 부딪힐 것의 이름

// 돌려주는 것   inner: 집 안의 것 [물체, 방 번호]   walls: 고양이가 부딪힐 벽, 계단, 담장, 마루 [도형, 행렬]   tiles: 올라설 지붕의 기와   holy: 타지 않을 석탑과 석등의 상자. 모두 load()가 끝나야 찬다
export function makeTemple(scene) {
  const inner = [], back = [[], []], walls = [], tiles = [], holy = []; let seen = -2;      // back: 그 방 안에서는 보이지 않는 뒤쪽
  // kind: 0 절집, 1 둘레, 2 집 안(In 으로 시작하는 것은 가까이에서만 그린다)
  async function load(data, kind) {
    const around = kind === 1;
    const g = await loadGlb(data, true), bins = new Map(), c = new THREE.Vector3(); g.scene.updateMatrixWorld(true);
    g.scene.traverse(m => {
      if (!m.isMesh) return; c.setFromMatrixPosition(m.matrixWorld); const near = !around;
      let top = m; for (let o = m; o; o = o.parent) if (/^In(Dae|Ge)/.test(o.name)) top = o;
      const room = kind === 2 && /^In(Dae|Ge)/.exec(top.name), part = room ? -1 : -c.z > 45 ? 1 : c.x < -28 ? 2 : 0;
      let own = m; while (own.parent?.parent && own.parent.parent !== g.scene) own = own.parent;
      if (BLOCK.test(own.name)) {
        const M = m.matrixWorld.clone(), n = own.name;
        if (/^Tile/.test(m.material.name)) tiles.push([m.geometry, M]);
        else if (!/^(Lantern|Gold|Taeng)/.test(m.material.name) && !/^In.*Bracket/.test(n)) {
          const g = /^(Rubble|Fence|Bracket)/.test(n) ? slab(m.geometry) : m.geometry; walls.push(/^(Rubble|Fence)/.test(n) ? [g, M, Infinity, m.geometry] : [g, M]);
          if (/^Bracket/.test(n)) for (const p of shelf(m.geometry)) walls.push([p, M]);
          if (/^(Dabotap|Seokgatap|StoneLantern)/.test(n)) { g.computeBoundingBox(); holy.push(g.boundingBox.clone().applyMatrix4(M).expandByScalar(.1)); }
        }
      }
      const k = part + m.geometry.uuid + near;
      if (!bins.has(k)) bins.set(k, { g: m.geometry, m: material(m.material, kind === 2 && !!m.geometry.attributes.uv1), l: [], near, room, part });
      bins.get(k).l.push(m.matrixWorld.clone());
    });
    for (const { g, m, l, near, room, part } of bins.values()) {
      const o = new THREE.InstancedMesh(g, m, l.length); l.forEach((x, i) => o.setMatrixAt(i, x)); o.computeBoundingSphere();
      o.castShadow = near && !room; o.receiveShadow = true; o.renderOrder = around ? 3 : 0; scene.add(o);
      if (room) inner.push([o, room[1] === 'Dae' ? 0 : 1]); else if (part) { back[0].push(o); if (part === 1) back[1].push(o); }
    }
  }
  return {
    inner, walls, tiles, holy, load: () => Promise.all([load(templeGlb, 0), load(aroundGlb, 1), load(insideGlb, 2)]),
    // 집 안의 것은 안에서나 앞마당에서만, 안에서는 문으로 보이지 않는 뒤쪽을 그리지 않는다. within: 카메라가 있는 방(-1이면 바깥)
    cull(p, within, renderer) {
      const x = p.x, y = -p.z;
      for (const [o, i] of inner) { const R = ROOMS[i]; o.visible = within === i || within < 0 && y < R.y - 2 && Math.hypot(x - R.x, y - R.y) < 58; }
      if (within === seen) return;
      if (seen >= 0) back[seen].forEach(o => { o.visible = true; });
      if (within >= 0) back[within].forEach(o => { o.visible = false; });
      seen = within; renderer.shadowMap.needsUpdate = within < 0;
      for (const [o] of inner) o.renderOrder = within < 0 ? 2 : /Gold|Face|Skin/.test(o.material.name) ? -2 : -1;      // 가까운 것부터 그려 가려진 곳의 계산을 줄인다
    }
  };
}
