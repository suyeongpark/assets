import * as THREE from 'three';
import { loadGlb } from '../../../../shared/stage.js';
import LAY from './layout.json';
import { POOLV, patch, std } from './look.js';
import { GY } from './land.js';
import glb from '../../cheomseongdae.glb?gz';
import props from './props.glb?gz';
// Blender에서 만든 모델: 첨성대, 나무, 울타리, 가로등, 투광기, 한옥, 동네
const PI2 = Math.PI * 2, load = async data => (await loadGlb(data, true)).scene;
export const floodPos = LAY.floods.map(([x, y]) => new THREE.Vector3(x, .45, -y));
// 같은 형상을 여러 곳에 한 번에 놓는다. inst: 한 덩이로   sectors: 가운데에서 본 방향으로 나누어, 화면 밖의 덩이는 그리지 않는다
export const o = new THREE.Object3D();      // 놓을 자리를 셈하는 빈 물체
export const placer = scene => {
  const inst = (g, m, list, set, cast) => {
    const I = new THREE.InstancedMesh(g, m, list.length); list.forEach((v, i) => { set(v); o.updateMatrix(); I.setMatrixAt(i, o.matrix); });
    I.castShadow = !!cast; I.receiveShadow = true; I.frustumCulled = false; scene.add(I); return I;
  };
  const sectors = (g, m, list, set, n = 14, cast = false) => {
    const b = Array.from({ length: n }, () => []); list.forEach(v => b[Math.floor((Math.atan2(v[1], v[0]) / PI2 + 1) % 1 * n)].push(v));
    return b.filter(l => l.length).map(l => { const I = inst(g, m, l, set, cast); I.computeBoundingSphere(); I.frustumCulled = true; I.renderOrder = cast ? 0 : 1; return I; });
  };
  return { inst, sectors };
};
// 130m 밖의 나무는 잎을 1/2로, 270m 밖은 1/4로 줄이고 그만큼 크게
const thin = (g, e, w) => {
  const c = g.clone(), a = g.index.array, q = []; for (let i = 0; i < a.length; i += 3 * e) q.push(a[i], a[i + 1], a[i + 2]); c.setIndex(q);
  if (w) {
    const p = c.attributes.position = g.attributes.position.clone();
    for (let i = 0; i < q.length; i += 3) {
      const [x, y, z] = [0, 1, 2].map(j => (p.getComponent(q[i], j) + p.getComponent(q[i + 1], j) + p.getComponent(q[i + 2], j)) / 3);
      for (let j = 0; j < 3; j++) { const n = q[i + j]; p.setXYZ(n, x + (p.getX(n) - x) * w, y + (p.getY(n) - y) * w, z + (p.getZ(n) - z) * w); }
    }
  }
  return c;
};

// spots: 투광기 빛을 담을 곳
// 돌려주는 것   hard: 고양이가 부딪힐 것   tile: 올라설 기와지붕   crowns: 가까운 활엽수의 잎. 겨울에는 거의 지므로 눈을 가리지 않는다   kit: 소품의 형상. 모두 load()가 끝나야 찬다
export function makeModel(scene, spots) {
  const { inst, sectors } = placer(scene), hard = [], tile = [], crowns = [], kit = {};
  // 첨성대: 가까이서도 돌의 결이 보이게 지의류와 알갱이를 더하고, 속은 바깥빛이 들지 않게 어둡게 한다
  function tower(root) {
    const seen = new Set(),
      RAD = [2.585, 2.575, 2.555, 2.53, 2.49, 2.435, 2.375, 2.3, 2.22, 2.15, 2.08, 2.01, 1.94, 1.875, 1.82, 1.75, 1.68, 1.61, 1.545, 1.505, 1.485, 1.475, 1.475, 1.475, 1.47, 1.46, 1.445, 1.445];
    const rad = `float rad(float y){ float R[28]=float[28](${RAD.map(v => v.toFixed(3)).join(',')}); float k=clamp((y-.435)/.299-.5,0.,26.99); int i=int(k); return mix(R[i],R[min(i+1,27)],k-float(i)); } float inw(){ return length(vW.xz+vec2(0.,(vW.y-.04)*.0257)); }`;
    root.traverse(m => {
      if (!m.isMesh) return; m.renderOrder = -2; m.castShadow = m.receiveShadow = true; if (m.name === 'Yard') return; const t = m.material;
      if (seen.has(t)) return; seen.add(t);
      if (t.map) for (const x of [t.map, t.normalMap]) x.anisotropy = 8; if (t.normalScale) t.normalScale.setScalar(.8);
      t.side = t.name === 'Core' ? THREE.DoubleSide : THREE.FrontSide; if (t.name === 'Rubble') t.roughness = 1;
      patch(t, { pars: rad, albedo: t.name === 'Granite' ? `{ vec2 a=vec2(atan(vW.z,vW.x)*2.2,vW.y); if(abs(vN0.y)>.7) a=vW.xz; a+=vec2(texture2D(uN,a.yx*.23).g,texture2D(uN,a*.27).b)*.9; vec2 a1=mat2(.8,.6,-.6,.8)*a, a2=mat2(.28,.96,-.96,.28)*a; float s0=texture2D(uN,a*.31).r, s1=texture2D(uN,a1*.83).g, s2=texture2D(uN,a2*2.1).b, low=smoothstep(6.6,4.2,vW.y);
        float li=smoothstep(.60,.70,s2*.65+s1*.35)*smoothstep(.45,.65,s0); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.44,.42,.33),vec3(.50,.27,.08),step(.55,texture2D(uN,a*.9).r)*low),li*.42); float dk=smoothstep(.58,.76,texture2D(uN,a1*1.47+.4).r); diffuseColor.rgb*=1.-.26*dk; diffuseColor.rgb*=.97+.16*s1; }` : '',
        emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*.030+vec3(.010,.011,.013))*uLamp*uDim;',
        occ: `{ float d=rad(vW.y)-inw(), in0=smoothstep(.05,.15,d)*step(vW.y,8.75); float o=mix(1.,.13+.5*smoothstep(6.8,8.5,vW.y)+.45*exp(-2.2*distance(vW,vec3(.45,5.2,1.55))),in0); reflectedLight.indirectDiffuse*=o*mix(.55,1.,smoothstep(-.1,1.3,vW.y+max(0.,abs(d)-.5))); reflectedLight.indirectSpecular*=o*.6; }` });
    }); root.getObjectByName('Yard')?.removeFromParent(); scene.add(root);
  }
  function trees(G) {
    const bark = std({ vertexColors: true, roughness: 1 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.62,.28)*pools(vW)*.8+vec3(1.,.55,.2)*1.1*smoothstep(75.,30.,length(vW.xz))*exp(-vW.y*.22))*uLamp*uDim;', far: true });
    const leafP = (tint, near) => ({ far: true, vpars: 'varying float vK;' + POOLV, pre: tint ? 'if(fract(sin(float(gl_VertexID/3)*12.9898)*43758.5453)>uLeafN) transformed=vec3(0.,1.,0.);' : '', vert: '\n#ifdef USE_INSTANCING\n vK=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);\n#endif\n vP=pools(vW);', pars: 'varying float vK,vP;',
      albedo: tint ? 'diffuseColor.rgb*=mix(uLeafA,uLeafB,smoothstep(.15,.85,vK*.75+.35*texture2D(uN,vW.xz*.05+vW.y*.03).r));' : 'diffuseColor.rgb*=1.25+.35*vK;',
      emit: `totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.66,.32)*vP*.55${near ? '+vec3(1.,.60,.24)*1.3*smoothstep(80.,32.,length(vW.xz))*exp(-max(vW.y-2.,0.)*.26)*(1.1-.8*vN0.y)' : ''})*uLamp*uDim;`,
      occ: 'reflectedLight.indirectDiffuse*=.55+.45*smoothstep(-.6,.8,vN0.y); totalEmissiveRadiance+=diffuseColor.rgb*uGlow*.10*pow(max(dot(normalize(vW-cameraPosition),uSun),0.),3.)*(1.-uNight);' }), LM = {};
    const leaf = (t, n) => LM[t + '' + n] ??= std({ name: 'Leaf', vertexColors: true, roughness: .8, side: THREE.DoubleSide, envMapIntensity: .8 }, leafP(t, n));
    const put = ([x, y, z, s, a]) => { o.position.set(x, z, -y); o.rotation.set(0, a, 0); o.scale.setScalar(s); };
    for (const [k, list] of Object.entries(LAY.trees)) {
      const near = !k.startsWith('Far'), dec = k.includes('Leaf'), f = near ? (...a) => sectors(...a, 6, true) : sectors;
      if (near) { hard.push(...f(G[k + '_bark'].geometry, bark, list, put)); const T = f(G[k + '_leaf'].geometry, leaf(dec, near), list, put); if (dec) crowns.push(...T); continue; }
      const D = t => Math.hypot(t[0], t[1]), mid = list.filter(t => D(t) < 130), mid2 = list.filter(t => D(t) >= 130 && D(t) < 270), far = list.filter(t => Math.hypot(t[0], t[1]) >= 270);
      hard.push(...f(G[k + '_bark'].geometry, bark, mid.concat(mid2), put)); f(G[k + '_leaf'].geometry, leaf(dec, near), mid, put);
      f(thin(G[k + '_leaf'].geometry, 2, 1.42), leaf(dec, near), mid2, put); f(thin(G[k + '_leaf'].geometry, 4, 2), leaf(dec, near), far, put);
    }
  }
  // 울타리, 가로등, 투광기, 한옥, 동네
  function town(G) {
    const glow = (c, k) => std({ color: c, roughness: .5 }, { far: true, emit: `totalEmissiveRadiance+=${k}*uLamp;` }), spill = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*pools(vW)*uLamp*uDim*1.2;';
    const face = ([x, y, a]) => { o.position.set(x, 0, -y); o.rotation.set(0, a, 0); o.scale.setScalar(1); };
    const mk = n => { const c = G[n].material.color; return std({ color: c, roughness: .85, side: THREE.DoubleSide }, { emit: spill, far: n !== 'Flood' }); };
    hard.push(inst(G.Fence.geometry, mk('Fence'), LAY.fence, face, true), inst(G.LampPost.geometry, mk('LampPost'), LAY.lamps, ([x, y]) => face([x, y, 0]), true));
    inst(G.LampGlow.geometry, glow(0xe8dcc4, 'vec3(1.,.70,.38)*4.5'), LAY.lamps, ([x, y]) => face([x, y, 0]));
    inst(G.Flood.geometry, mk('Flood'), LAY.floods, face); inst(G.FloodGlow.geometry, glow(0x9aa4ac, 'uTw*7.*uDim'), LAY.floods, face);
    for (const n of ['plinth', 'wall', 'post', 'win', 'roof']) (n === 'roof' ? tile : hard).push(inst(G['Hanok_' + n].geometry, n === 'win' ? glow(0xcdb892, 'vec3(1.,.58,.24)*1.25') : mk('Hanok_' + n), LAY.hanok, face, n !== 'win'));
    const list = LAY.houses, body = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), roof = new THREE.ConeGeometry(.78, .34, 4).rotateY(Math.PI / 4).translate(0, 1.17, 0);
    const set = ([x, y, w, d, h, a]) => { o.position.set(x, GY(x, -y) - .2, -y); o.rotation.set(0, a, 0); o.scale.set(w, h, d); };
    sectors(body, std({ color: 0xa3957f, roughness: .9 }, { far: true, emit: `vec2 c=vec2(vW.x+vW.z,vW.y)/vec2(3.1,2.7), f=fract(c); float wn=step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.75)*step(abs(vN0.y),.5), k=h21(floor(c)+floor(vW.xz/14.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.07,.08),wn*.8); totalEmissiveRadiance+=mix(vec3(1.,.62,.28),vec3(.9,.9,.85),step(.8,k))*wn*step(k,uCity*.42)*1.3;` }), list, set);
    sectors(roof, std({ color: 0x3a3c42, roughness: .8 }, { far: true }), list, set);
  }
  // 투광기 빛: 네 무리가 돌을 비스듬히 올려 비춘다
  function floods() {
    floodPos.forEach(p => {
      const l = new THREE.SpotLight(0xffffff, 0, 60, .72, .75, 1.6); l.position.copy(p).multiplyScalar(.985); l.position.y = .5; l.target.position.set(0, 5.4, 0);
      l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.distance = 24; l.shadow.camera.near = 2; l.shadow.camera.far = 40; l.shadow.bias = -.0012; l.shadow.normalBias = .02;
      scene.add(l, l.target); spots.push(l);
    });
  }
  return {
    hard, tile, crowns, kit,
    async load() { const [main, parts] = await Promise.all([load(glb), load(props)]); parts.traverse(m => { if (m.isMesh) kit[m.name] = m; }); tower(main); trees(kit); town(kit); floods(); }
  };
}
