import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { loadGlb } from '../../../../shared/stage.js';
import { FACS, POND, wallAt } from './data.js';
import { U, HEAD, patch } from './look.js';
import { parts, groundMaterial } from './land.js';
import glb from '../../suwon_hwaseong.glb?gz';
// 성곽과 시설: Blender에서 만든 모델. 같은 조각은 묶어서 한 번에 그리고, 밤에는 시설마다 자리와 크기를 알려 주어 셰이더가 올려비춘다
// aF0: 시설의 가운데 x, z, 반폭 둘   aF1: 방향, 땅 높이, 처마까지의 높이, 빛깔(-1이면 비추지 않는다). 여장은 aF1.y에 성벽의 길이 좌표를 넣는다
const PARS = 'varying vec4 vF; varying vec2 vO;', LIT = `vec3 nn=normalize(vN0)*(gl_FrontFacing?1.:-1.); vec2 lm=lamps(vW); vec3 lt=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15)))*1.1+.015,.35); vec3 lc=vF.w<.5?AMBER:vF.w<1.5?vec3(.42,.62,1.05):vF.w<2.5?vec3(1.05,.42,.62):vec3(.35,.95,.60); lc=mix(lc,wl(vO.x*3.+vF.y*6.+300.),max(uShow.x,uShow.y));
  float on=step(-.5,vF.w), up=max(vF.y,0.), pool=.58+.42*cos(vO.x*2.1);`;
const AMB = 'vec3(.05,.07,.12)*.7', STREET = `(wl((vW.x-vW.z)*.7)*lm.r*1.5+vec3(1.,.74,.46)*lm.g*1.3+${AMB})`;
const EMIT = {
  // 나무와 단청: 처마 밑을 아래에서 비춘 빛. 밑을 보는 면이 가장 밝다
  Deco: `totalEmissiveRadiance+=uLamp*(lt*lc*on*(.42+1.15*max(-nn.y,0.)+.30*pool*(1.-abs(nn.y)))*(.55+.6*exp(-up*.06))+diffuseColor.rgb*${STREET});`,
  Stone: `totalEmissiveRadiance+=uLamp*(lt*mix(lc,AMBER,.45)*on*pool*(1.35*exp(-up*.30)+.10)*(1.-.6*abs(nn.y))+diffuseColor.rgb*${STREET});`,
  Tile: `totalEmissiveRadiance+=uLamp*diffuseColor.rgb*(lc*on*(.35+.5*max(-nn.y,0.))+vec3(.16,.20,.32)*.55+wl(0.)*lm.r*.4);`,
  Ground: `totalEmissiveRadiance+=uLamp*diffuseColor.rgb*(${STREET}*1.5+lc*on*.35);`
};
EMIT.Door = EMIT.Deco + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.26)*uLamp*smoothstep(.12,.5,diffuseColor.r)*.4;'; EMIT.Wall = EMIT.Deco + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.32)*uLamp*smoothstep(.18,.55,diffuseColor.r)*.30;';
for (const k of ['Brick', 'Seong', 'Yeo', 'Sago', 'Granite', 'Plaster']) EMIT[k] = EMIT.Stone; EMIT.TileF = EMIT.Tile; for (const k of ['Paving', 'Slab', 'Grass', 'Reed', 'Asphalt', 'Soil', 'White']) EMIT[k] = EMIT.Ground; EMIT.Gold = EMIT.Deco; EMIT.Dark = '';
// 성벽: 벽 밑 등에서 부챗살로 퍼지는 빛. s: 길이 좌표, y: 윗면에서 잰 높이
const FAN = 'float fan(float s, float up){ float d=abs(fract(s/9.)-.5)*9., w=1.0+up*.50; return exp(-d*d/(w*w))*(1.75*exp(-up*.36)+.16)+.05; }\n';
const WALL = LIT + `float s=vMapUv.x*4.8, wu=(1.-vMapUv.y)*4.8+5.1; float f=step(s,2400.)*fan(s,max(wu,0.)); totalEmissiveRadiance+=uLamp*diffuseColor.rgb*(wl(s)*f*2.5+${AMB}+vec3(1.,.74,.46)*lm.g*.6);`;
const YEO = LIT + `float s=vO.x, f=fan(s,5.4+vF.y); totalEmissiveRadiance+=uLamp*diffuseColor.rgb*(wl(s)*(f*3.6*smoothstep(-.2,.5,vO.y)+.20)+${AMB});`;
const TINT = { Granite: 'diffuseColor.rgb*=vec3(1.05,1.02,1.)*(.84+.3*texture2D(uN,vW.xz*.07+vW.y*.05).g);', Slab: 'diffuseColor.rgb*=.8+.4*texture2D(uN,vW.xz*.05).g;', Tile: 'diffuseColor.rgb*=.80+.42*texture2D(uN,vW.xz*.23).r;', TileF: 'diffuseColor.rgb*=.80+.42*texture2D(uN,vW.xz*.23).r;', Plaster: 'diffuseColor.rgb*=.78+.4*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.31).r;', Paving: 'diffuseColor.rgb*=vec3(.96,.92,.86)*(.70+.40*texture2D(uN,vW.xz*.09).g);',
  Reed: 'float rn=texture2D(uN,vec2(vW.x*.8+vW.z*.5,vW.z*.7-vW.x*.6)*.31).r*.6+texture2D(uN,vW.xz*.83).b*.4, rm=texture2D(uN,vW.xz*.047).g; diffuseColor.rgb=mix(vec3(.050,.075,.020),vec3(.19,.17,.075),smoothstep(.35,.7,rm*.6+rn*.4))*(.6+.7*rn);', Grass: 'float gn=texture2D(uN,vW.xz*.4).r; diffuseColor.rgb=mix(vec3(.040,.062,.018),vec3(.11,.115,.04),gn);', Asphalt: 'diffuseColor.rgb=vec3(.055)*(.7+.6*texture2D(uN,vW.xz*.3).r);' };
// 돌과 벽돌: 물때와 얼룩으로 무늬가 되풀이되는 느낌을 지운다
for (const k of ['Stone', 'Seong', 'Brick', 'Yeo', 'Sago']) TINT[k] = `{ float a0=texture2D(uN,vec2((vW.x+vW.z)*.021,vW.y*.05)).r, a1=texture2D(uN,vec2((vW.x-vW.z)*.13,vW.y*.028)).g, a2=texture2D(uN,vec2(vW.x+vW.z*.7,vW.y)*.011).b; diffuseColor.rgb*=(.62+.48*a0+.28*a1)*mix(vec3(.93,.95,.98),vec3(1.10,1.02,.90),a2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.072,.058),smoothstep(.62,.85,a1*.6+a0*.4)*.42); diffuseColor.rgb*=1.+.45*smoothstep(200.,900.,distance(vW,cameraPosition)); }`;
TINT.Brick = '{ float a0=texture2D(uN,vW.xz*.017+vW.y*.02).r, a1=texture2D(uN,vec2((vW.x-vW.z)*.05,vW.y*.03)).g; diffuseColor.rgb*=(.80+.22*a0+.16*a1)*vec3(1.05,1.,.93); diffuseColor.rgb*=1.+.30*smoothstep(200.,900.,distance(vW,cameraPosition)); }';      // 벽돌은 켜가 잘 보이게 얼룩을 옅게
let pond = null, pondFlat = null;
export async function buildModel(scene) {
  const [g, ground] = await Promise.all([loadGlb(glb, true), groundMaterial()]), groups = new Map(), mats = new Map(), flip = new THREE.Matrix4().makeScale(-1, 1, 1), p = new THREE.Vector3(); g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; const neg = m.matrixWorld.determinant() < 0, e = m.matrixWorld.elements, nm = m.parent.name + '|' + m.name, k = m.geometry.uuid + m.material.uuid + neg + Math.round(e[12] / 120) + ',' + Math.round(e[14] / 120); if (!groups.has(k)) groups.set(k, { m, neg, nm, list: [] }); groups.get(k).list.push(neg ? m.matrixWorld.clone().multiply(flip) : m.matrixWorld.clone()); });
  const flipped = new Map(), fac = (x, y) => { let b = null, d0 = 7; for (const f of FACS) { const c = Math.cos(f.r), s = Math.sin(f.r), dx = x - f.p[0], dy = y - f.p[1], u = Math.abs(dx * c + dy * s) - f.h[0], v = Math.abs(dy * c - dx * s) - f.h[1], d = Math.max(u, v); if (d < d0) { d0 = d; b = f; } } return b; };
  const material = (t, kind) => {
    const n = t.name.split('.')[0], id = n + kind; if (mats.has(id)) return mats.get(id); if (n === 'Ground') return ground; const c = t.clone(); mats.set(id, c); c.emissive.set(0); c.side = THREE.DoubleSide; c.envMapIntensity = .9; if (c.map) c.map.anisotropy = 8; if (n.startsWith('Tile')) { c.roughness = .6; c.color.setScalar(.80); }
    if (n === 'Water') { c.roughness = .07; c.color.set(0x16231c); c.metalness = 0; c.envMapIntensity = .55; }
    const w = n === 'Water', ao = /Tile|Plaster|Granite|Stone|Seong|Brick|Yeo|Paving/.test(n) ? '' : '{ vec3 an=normalize(vN0)*(gl_FrontFacing?1.:-1.); float a=mix(.46,1.,smoothstep(-1.,.4,an.y)); reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a; }';
    patch(c, { pars: PARS + (kind ? FAN : ''), vpars: 'attribute vec4 aF0,aF1; ' + PARS,
      vert: kind === 'y' ? 'vF=vec4(0.,position.y,0.,0.); vO=vec2(aF1.y-position.x*aF1.z,normal.z);' : '{ float c=cos(aF1.x), s=sin(aF1.x); vec2 d=vec2(vW.x-aF0.x,aF0.y-vW.z); vec2 l=vec2(d.x*c+d.y*s,d.y*c-d.x*s), m=vec2(vN0.x*c-vN0.z*s,-vN0.z*c-vN0.x*s); vF=vec4(l.x,vW.y-aF1.y,l.y,aF1.w); vO=vec2(abs(m.x)>abs(m.y)?l.y:l.x,0.); }',
      albedo: w ? 'float fall=1.-smoothstep(.80,.97,abs(normalize(vN0).y)); float wn=texture2D(uN,vec2(vW.x*.23,vW.z*.045+vW.y*.05+uT*.09)).r*.6+texture2D(uN,vec2(vW.x*.61+.3,vW.z*.12+uT*.21)).g*.4; float foam=exp(-pow((vW.z+268.)/7.,2.))*step(abs(vW.x-318.),18.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.60,.60),clamp(fall*smoothstep(.34,.60,wn)*.8+foam*smoothstep(.50,.72,wn)*.7,0.,1.));' : TINT[n] ?? '',
      bump: w ? 'vec2 r0=texture2D(uN,vW.xz*.11+vec2(uT*.012,uT*.02)).rg-.5, r1=texture2D(uN,vW.xz*.42-vec2(uT*.02,uT*.011)).gb-.5; normal=normalize(normal+(viewMatrix*vec4((r0.x*.5+r1.x)*.12,0.,(r0.y*.5+r1.y)*.12,0.)).xyz);' : '', occ: w ? 'reflectedLight.indirectSpecular*=.55; reflectedLight.directSpecular*=.5;' : ao,
      emit: w ? 'vec2 lm=lamps(vW); totalEmissiveRadiance+=uLamp*(wl((vW.x-vW.z)*.7)*lm.r*.10+vec3(1.,.74,.46)*lm.g*.007+vec3(.9,.75,.55)*fall*.035);' : kind === 'w' && n === 'Seong' ? WALL : kind === 'y' ? (n === 'Dark' ? '' : YEO) : LIT + (EMIT[n] ?? EMIT.Stone) }); return c;
  };
  for (const { m, neg, nm, list } of groups.values()) {
    const n = m.material.name.split('.')[0]; let geo = m.geometry;
    if (neg && flipped.has(m.geometry)) geo = flipped.get(m.geometry); else if (neg) { geo = geo.clone(); flipped.set(m.geometry, geo); for (const a of ['position', 'normal']) { const q = geo.attributes[a]; for (let i = 0; i < q.count; i++) q.setX(i, -q.getX(i)); } const x = geo.index.array; for (let i = 0; i < x.length; i += 3) { const s = x[i]; x[i] = x[i + 1]; x[i + 1] = s; } }
    const kind = /Wall\d/.test(nm) ? 'w' : /Yeojang/.test(nm) ? 'y' : '', gg = new THREE.BufferGeometry(); for (const a in geo.attributes) gg.setAttribute(a, geo.attributes[a]); gg.setIndex(geo.index); geo.boundingSphere || geo.computeBoundingSphere(); gg.boundingSphere = geo.boundingSphere.clone();
    const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 4); list.forEach((x, i) => {
      p.setFromMatrixPosition(x); if (kind === 'y') { const w = wallAt(p.x, -p.z), e = x.elements; B.set([0, w?.s ?? 0, Math.hypot(e[0], e[2]), 0], i * 4); return; }
      const f = p.lengthSq() < 1 ? null : fac(p.x, -p.z); if (!f) { B[i * 4 + 3] = -1; return; } A.set([f.p[0], -f.p[1], ...f.h], i * 4); B.set([f.r, f.p[2] + Math.max(f.z[0], -7), f.z[1], f.c], i * 4); });
    if (/Haenggung/.test(nm)) B[3] = 0, B[1] = 62; gg.setAttribute('aF0', new THREE.InstancedBufferAttribute(A, 4)); gg.setAttribute('aF1', new THREE.InstancedBufferAttribute(B, 4));
    const im = new THREE.InstancedMesh(gg, material(m.material, kind), list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = !/Ground|Grass|Water|Reed|Asphalt/.test(n); im.receiveShadow = true; im.name = nm; im.computeBoundingSphere(); const e0 = list[0].elements; parts.push({ im, c: im.boundingSphere.center, R: im.boundingSphere.radius, r: geo.boundingSphere.radius * Math.hypot(e0[0], e0[1], e0[2]) }); scene.add(im);
    if (n === 'Ground') im.renderOrder = 890, parts.pop(); else if (Math.hypot(im.boundingSphere.center.x - POND[0], im.boundingSphere.center.z + POND[1]) - im.boundingSphere.radius > 130) im.layers.set(1); if (/(^|\|)(River|Bridge|Haeng|Jang|Paldal|BigGate|Seojang|Yeonmu|Bongdon)/.test(nm)) im.layers.set(1); if (n === 'Water' && /Yongyeon/.test(nm)) { im.layers.set(1); pondFlat = im; }
  }
  // 용연: 방화수류정이 거꾸로 비치는 물 (gyeongbokgung/web/src/main.js의 경회루 연못을 고쳤다)
  const sh = new THREE.Shape(); for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, s = Math.sin(a); sh[i ? 'lineTo' : 'moveTo'](POND[2] * Math.cos(a), POND[3] * s / (s < 0 ? 1.12 : 1)); }
  pond = new Reflector(new THREE.ShapeGeometry(sh), { textureWidth: 896, textureHeight: 640, clipBias: .003, multisample: 2, shader: { name: 'Pond', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...U }, vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vW; void main(){ vU=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vU; varying vec3 vW;\n${HEAD}
      void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 p=vW.xz; float a=texture2D(uN,p*vec2(.05,.11)+vec2(uT*.006,uT*.004)).r-.5, b=texture2D(uN,p*vec2(.23,.31)-vec2(uT*.010,-uT*.013)).g-.5;
        vec2 rp=(vec2(a,b)*.9+vec2(b,a)*.6)*mix(.030,.012,smoothstep(10.,120.,dist)); vec3 r=texture2D(tDiffuse,vU.xy/vU.w+vec2(rp.x*.6,rp.y*1.6)).rgb; float f=.14+.80*pow(1.-max(V.y,0.),3.2);
        float day=clamp(uHor.g*1.5,.03,1.); vec3 body=vec3(.030,.050,.030)*day*(.8+.8*texture2D(uN,p*.02).b); gl_FragColor=vec4(hazed(mix(body,r*vec3(.88,.94,.90),clamp(f,0.,.88)),vW),1.); }` } });
  const mirror = pond.onBeforeRender; let k = 0; pond.onBeforeRender = (...a) => { if (k++ % 2 === 0) mirror.apply(pond, a); };      // 비친 모습은 두 번에 한 번만 다시 그린다
  pond.rotation.x = -Math.PI / 2; pond.position.set(POND[0], POND[4] + .02, -POND[1]); scene.add(pond);
}
export function showPond(camera) { pond.visible = camera.position.distanceTo(pond.position) < 330; pondFlat.visible = !pond.visible; }
