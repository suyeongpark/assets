import * as THREE from 'three';
import { std, plain, PAVE, BOUNCE } from './look.js';
import { pack, land, hill, GRID, PAL, inside, G } from './geo.js';
const F32 = (a, k) => new THREE.Float32BufferAttribute(a, k);
// 광장 밖의 땅과 먼 산
export function buildGround(scene) {
  const { A } = pack, gv = A('gv'), gk = A('gk'), gi = A('gi'), n = gk.length, p = new Float32Array(n * 3), k = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = gv[i * 2] / 20, z = -gv[i * 2 + 1] / 20; k[i] = gk[i]; p.set([x, (gk[i] === 3 ? G.gate : land(x, z)) - (gk[i] === 4 ? .5 : .012), z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(p, 3)); g.setAttribute('aK', F32(k, 1)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(gi), 1)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, std({ roughness: .9 }, { vpars: 'attribute float aK; varying float vK;', vert: 'vK=aK;', pars: PAVE + 'varying float vK;', albedo: `
    float k=floor(vK+.5), a0=texture2D(uN,vW.xz*.013).r, a1=texture2D(uN,vW.xz*.11).g, a2=texture2D(uN,vW.xz*1.7).b; vec3 col;
    if(k<.5){ vec3 pv=pave(sq(vW),vec2(.6,.3)); col=vec3(.33,.32,.30)*pv.x*(1.-.3*pv.y)*(.72+.26*a0+.22*a1+.12*a2); }
    else if(k<1.5){ col=vec3(.075,.077,.081)*(.7+.35*a0+.3*a1+.2*a2); }
    else if(k<2.5){ col=mix(vec3(.050,.095,.022),vec3(.125,.165,.050),a1*.6+a0*.5)*(.6+.6*a2); col=mix(col,vec3(.20,.165,.085)*(.6+.6*a2),uDry.x); }
    else if(k<3.5){ col=mix(vec3(.42,.35,.26),vec3(.52,.45,.34),a0)*(.72+.3*a1+.2*a2); }
    else col=vec3(.03,.05,.045);
    diffuseColor.rgb=col;`, rough: 'if(vK>3.5) roughnessFactor=.08;', emit: BOUNCE.replace('*.16', '*(vK>.5&&vK<1.5?.16:.05)') + 'if(vK<.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.48)*uLamp*.03; if(vK>2.5&&vK<3.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uLamp*.05;' })); m.receiveShadow = true; m.name = m.material.name = 'Ground'; scene.add(m);
  // 산: 화강암이 드러난 봉우리와 숲
  { const { tx, ty, tz, W } = GRID, P = [], id = [], H = ty.length; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const h = tz[j * W + i] / 10, flat = tx[i] > -930 && tx[i] < 930 && ty[j] > -1330 && ty[j] < 930 && h < 2; P.push(tx[i], flat ? -7 : h - .6, -ty[j]); }
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; id.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } const q = new THREE.BufferGeometry(); q.setAttribute('position', F32(P, 3)); q.setIndex(id); q.computeVertexNormals();
    const t = new THREE.Mesh(q, plain({ roughness: 1 }, { albedo: `float a0=texture2D(uN,vW.xz*.0021).r, a1=texture2D(uN,vW.xz*.013).g, a2=texture2D(uN,vW.xz*.061).b, a3=texture2D(uN,vW.xz*.23).r, d=distance(vW,cameraPosition), hi=smoothstep(34.,70.,vW.y);
      vec3 tr=mix(vec3(.028,.052,.018),vec3(.075,.105,.032),a1*.5+a2*.5)*(.45+.55*a2+.45*a3); tr=mix(tr,mix(vec3(.16,.075,.025),vec3(.17,.12,.035),a2)*(.45+.55*a2+.45*a3),uDry.y*.6); tr=mix(tr,vec3(.105,.088,.066)*(.45+.55*a2+.45*a3),uDry.z*.8); vec3 st=vec3(.36,.335,.30)*(.6+.35*a1+.35*a2); float slope=1.-normalize(vN0).y, rk=smoothstep(.34,.52,slope*.9+(a1-.5)*.5+(a2-.5)*.22+smoothstep(150.,330.,vW.y)*.16); vec3 town=vec3(.20,.195,.185)*(.5+.7*a2+.3*a3); diffuseColor.rgb=mix(town,mix(tr,st,rk*hi),max(hi,smoothstep(.10,.2,slope)));`, emit: 'totalEmissiveRadiance+=vec3(1.,.72,.42)*uCity*.05*smoothstep(40.,20.,vW.y)*step(.62,texture2D(uN,vW.xz*.09).r);' })); t.receiveShadow = false; t.name = t.material.name = 'Hills'; scene.add(t); }
}
